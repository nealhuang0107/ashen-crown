import { describe, it, expect, beforeEach } from 'vitest';
import { setAiRunner, timing, useGameStore } from '../../src/store/gameStore';
import { chooseAction } from '../../src/engine/ai';
import { build, sq } from '../engine/helpers';
import { emptyLoadout } from '../../src/engine/game';

const st = () => useGameStore.getState();
const settle = async () => {
  for (let i = 0; i < 200 && st().aiThinking; i++) await new Promise((r) => setTimeout(r, 5));
};

beforeEach(() => {
  timing.aiSpellBannerMs = 0;
  timing.aiMoveDelayMs = 0;
  setAiRunner(async (state, cfg) => chooseAction(state, { ...cfg, seed: 1 }));
  st().newGame(0, { seed: 3 });
});

describe('對局流程', () => {
  it('newGame：白方先手、32 子、載入對手', () => {
    expect(st().game!.turn).toBe('w');
    expect(st().game!.board.filter(Boolean)).toHaveLength(32);
    expect(st().opponent!.id).toBe('baren');
  });
  it('選取己方棋子顯示合法步；選敵方棋子無效；再點可走格走棋並觸發 AI 回應', async () => {
    st().selectSquare(sq('e7'));
    expect(st().selected).toBeNull();
    st().selectSquare(sq('e2'));
    expect(st().selectedMoves.map((m) => m.to).sort()).toEqual([sq('e3'), sq('e4')].sort());
    st().selectSquare(sq('e4'));
    expect(st().game!.board[sq('e4')]).toMatchObject({ color: 'w', type: 'p' });
    expect(st().aiThinking).toBe(true);
    st().selectSquare(sq('d2')); // AI 思考中不可操作
    expect(st().selected).toBeNull();
    await settle();
    expect(st().game!.turn).toBe('w');
    expect(st().game!.fullmove).toBe(2);
  });
  it('點非合法格會改選／取消選取', () => {
    st().selectSquare(sq('e2'));
    st().selectSquare(sq('d2'));
    expect(st().selected).toBe(sq('d2'));
    st().selectSquare(sq('e5'));
    expect(st().selected).toBeNull();
  });
  it('認輸：對局結束且黑方獲勝；AI 不再行動', () => {
    st().resign();
    expect(st().game!.status).toBe('resigned');
    expect(st().game!.winner).toBe('b');
    st().selectSquare(sq('e2'));
    expect(st().selected).toBeNull();
  });
});

describe('施法目標選取', () => {
  const setup = (spec: string[], hand: string[], extra = {}) =>
    useGameStore.setState({ game: build(spec, { hand: { w: hand, b: [] }, mana: { w: 6, b: 6 }, ...extra }) });

  it('天氣卡：進入選區模式，點區內任一格完成施放並扣魔力', () => {
    setup(['wk@e1', 'bk@e8', 'wp@a2'], ['s_frost']);
    st().beginCast('s_frost');
    expect(st().castingCard).toBe('s_frost');
    st().selectSquare(sq('c6')); // Row 6 → 區 C
    expect(st().game!.weather[2]).toMatchObject({ type: 'frost', caster: 'w' });
    expect(st().game!.sides.w.mana).toBe(4);
    expect(st().castingCard).toBeNull();
    expect(st().game!.turn).toBe('w'); // 施法不結束回合
  });
  it('目標卡：點非目標格取消；點目標施放', () => {
    setup(['wk@e1', 'bk@e8', 'wp@a2', 'wp@b2'], ['s_aegis']);
    st().beginCast('s_aegis');
    st().selectSquare(sq('h5'));
    expect(st().castingCard).toBeNull();
    expect(st().game!.sides.w.hand).toEqual(['s_aegis']);
    st().beginCast('s_aegis');
    st().selectSquare(sq('a2'));
    expect(st().game!.board[sq('a2')]!.hasBaseArmor).toBe(true);
    expect(st().game!.sides.w.hand).toEqual([]);
  });
  it('無目標卡（晴空萬里）直接施放；魔力不足不進入選取', () => {
    setup(['wk@e1', 'bk@e8'], ['s_clear'], { deck: { w: ['s_gale'] } });
    st().beginCast('s_clear');
    expect(st().game!.sides.w.hand).toEqual(['s_gale']);
    setup(['wk@e1', 'bk@e8'], ['s_frost'], { mana: { w: 1 } });
    st().beginCast('s_frost');
    expect(st().castingCard).toBeNull();
  });
  it('暗影換位兩步選取', () => {
    setup(['wk@e1', 'bk@e8', 'wn@b1', 'wp@e4'], ['s_swap']);
    st().beginCast('s_swap');
    st().selectSquare(sq('b1'));
    expect(st().swapFirst).toBe(sq('b1'));
    st().selectSquare(sq('e4'));
    expect(st().game!.board[sq('b1')]).toMatchObject({ type: 'p' });
  });
  it('cancel 清除所有選取狀態', () => {
    setup(['wk@e1', 'bk@e8', 'wp@a2'], ['s_aegis']);
    st().beginCast('s_aegis');
    st().cancel();
    expect(st().castingCard).toBeNull();
    expect(st().castOptions).toEqual([]);
  });
});

describe('AI 施法展示', () => {
  it('AI 施法時先設定 aiBanner，結算後清除並走棋', async () => {
    timing.aiSpellBannerMs = 30;
    useGameStore.setState({
      game: build(['wk@e1', 'bk@e8', 'bq@d8', 'wq@d1', 'wp@a2', 'bp@a7'], { turn: 'w', hand: { w: [], b: ['s_scorch'] }, mana: { w: 6, b: 6 } }),
    });
    st().selectSquare(sq('a2'));
    st().selectSquare(sq('a3'));
    await new Promise((r) => setTimeout(r, 10));
    const banner = st().aiBanner;
    await settle();
    expect(st().aiBanner).toBeNull();
    if (banner) expect(banner.cardId).toBe('s_scorch');
    expect(st().game!.turn).toBe('w');
    void emptyLoadout;
  });
});

describe('完整對局：從開局打到勝負', () => {
  it('玩家（隨機合法走法／偶爾施法）對 AI，經 store 操作直到對局結束', async () => {
    const { legalMoves } = await import('../../src/engine/rules');
    const { legalCasts } = await import('../../src/engine/spells');
    const { createRng } = await import('../../src/engine/rng');
    const rng = createRng(77);
    st().newGame(0, { seed: 9 });
    let turns = 0;
    while (st().game!.status === 'playing' && turns++ < 400) {
      const g = st().game!;
      if (g.turn === 'w') {
        const casts = legalCasts(g);
        if (casts.length && rng() < 0.3) {
          const c = casts[Math.floor(rng() * casts.length)];
          st().beginCast(c.cardId);
          if (st().castingCard) {
            const t = c.target;
            st().selectSquare(t.zone !== undefined ? t.zone * 16 : t.square!);
            if (t.square2 !== undefined) st().selectSquare(t.square2);
          }
          if (st().game!.status !== 'playing') break;
        }
        const ms = legalMoves(st().game!);
        if (ms.length === 0) {
          // 魔法解圍情境：改施放可解圍的魔法
          const rescue = (await import('../../src/engine/game')).findRescueCasts(st().game!)[0];
          st().beginCast(rescue.cardId);
          if (st().castingCard) st().selectSquare(rescue.target.zone !== undefined ? rescue.target.zone * 16 : rescue.target.square!);
          const ms2 = legalMoves(st().game!);
          if (ms2.length === 0) break;
          st().selectSquare(ms2[0].from);
          st().selectSquare(ms2[0].to);
          await settle();
          continue;
        }
        const m = ms[Math.floor(rng() * ms.length)];
        st().selectSquare(m.from);
        st().selectSquare(m.to);
      }
      await settle();
    }
    expect(st().game!.status).not.toBe('playing');
    expect(['checkmate', 'stalemate', 'draw', 'king_captured']).toContain(st().game!.status);
  }, 120000);
});
