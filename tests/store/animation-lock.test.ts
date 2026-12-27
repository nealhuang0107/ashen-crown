import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setAiRunner, timing, useGameStore } from '../../src/store/gameStore';
import { setStorage, useMetaStore } from '../../src/store/metaStore';
import { memoryStorage } from '../../src/storage/saveStore';
import { legalCasts } from '../../src/engine/spells';
import { build, sq } from '../engine/helpers';
import type { AiAction } from '../../src/engine/ai';

const g = () => useGameStore.getState();
const flush = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
};

beforeEach(() => {
  vi.useFakeTimers();
  setStorage(memoryStorage());
  timing.animate = true;
  timing.aiSpellBannerMs = 900;
  timing.aiMoveDelayMs = 0;
  timing.holdMs = 0;
  setAiRunner(null);
  g().backToMenu();
  g().newGame(0, { seed: 3 });
});
afterEach(() => {
  vi.useRealTimers();
  timing.animate = false;
  timing.aiSpellBannerMs = 0;
  setAiRunner(null);
});

/** 載入自訂盤面（白方 a1 車吃 a4 黑馬等） */
const load = (spec: string[], opts: Parameters<typeof build>[1] = {}) => useGameStore.setState({ game: build(spec, opts) });

describe('isAnimating 鎖定與解除（規格 §3.5-1）', () => {
  it('走棋後 isAnimating 為 true，棋盤落子與手牌施法被鎖定；演出結束後自動解除', async () => {
    load(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4', 'bp@h7'], { hand: { w: ['s_gambit'], b: [] } });
    setAiRunner(async (): Promise<AiAction> => ({ spell: null, move: null }));
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4'));
    expect(g().isAnimating).toBe(true);
    expect(g().anim?.plan.duration).toBeGreaterThan(0.6);
    // 鎖定：選棋、施法無效
    g().selectSquare(sq('e1'));
    expect(g().selected).toBeNull();
    g().beginCast('s_gambit');
    expect(g().castingCard).toBeNull();
    await flush(1100);
    expect(g().isAnimating).toBe(false);
    expect(g().anim).toBeNull();
  });
  it('鎖定期間設定、語系、畫質、動畫速度、認輸仍可用', async () => {
    load(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4']);
    setAiRunner(async (): Promise<AiAction> => ({ spell: null, move: null }));
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4'));
    expect(g().isAnimating).toBe(true);
    useMetaStore.getState().setLocale('ja');
    g().setQuality('eco');
    g().setAnimationSpeed('fast');
    g().toggleMute();
    expect(useMetaStore.getState().save.settings).toMatchObject({ locale: 'ja', quality: 'eco', animationSpeed: 'fast', muted: true });
    g().resign();
    expect(g().game!.status).toBe('resigned');
    expect(g().isAnimating).toBe(false);
  });
  it('AI 等待玩家演出結束後才行動', async () => {
    load(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4', 'bp@h7']);
    const aiMove = { from: sq('h7'), to: sq('h6'), kind: 'move' as const };
    setAiRunner(async (): Promise<AiAction> => ({ spell: null, move: aiMove }));
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4'));
    expect(g().aiThinking).toBe(true);
    await flush(300);
    expect(g().game!.turn).toBe('b'); // 玩家演出尚未結束，AI 還沒走
    await flush(900);
    expect(g().game!.board[sq('h6')]).toBeTruthy();
    expect(g().game!.turn).toBe('w');
  });
  it('速度倍率：fast 為 2×，演出鎖定時間減半', async () => {
    load(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4']);
    setAiRunner(async (): Promise<AiAction> => ({ spell: null, move: null }));
    g().setAnimationSpeed('fast');
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4'));
    expect(g().anim!.speed).toBe(2);
    await flush(300);
    expect(g().isAnimating).toBe(true);
    await flush(250);
    expect(g().isAnimating).toBe(false); // 0.74s / 2 ≈ 0.37s
  });
  it('prefers-reduced-motion：有效倍率 2.5×（即使設定為 normal）', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('prefers-reduced-motion'), media: q }));
    load(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4']);
    setAiRunner(async (): Promise<AiAction> => ({ spell: null, move: null }));
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4'));
    expect(g().anim!.speed).toBe(2.5);
    vi.unstubAllGlobals();
  });
});

describe('中途認輸／離開對局：作廢進行中的動畫回呼（matchSessionId＝epoch）', () => {
  it('認輸後不會被舊計時器回寫，AI 不再行動', async () => {
    load(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4', 'bp@h7']);
    setAiRunner(async (): Promise<AiAction> => ({ spell: null, move: { from: sq('h7'), to: sq('h6'), kind: 'move' as const } }));
    const e0 = g().epoch;
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4'));
    g().resign();
    expect(g().epoch).toBe(e0 + 1);
    await flush(3000);
    expect(g().game!.status).toBe('resigned');
    expect(g().game!.board[sq('h6')]).toBeNull();
    expect(g().isAnimating).toBe(false);
    expect(g().anim).toBeNull();
  });
  it('離開對局後新開一局：舊演出的計時器不會清掉新局的演出狀態', async () => {
    load(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4']);
    setAiRunner(async (): Promise<AiAction> => ({ spell: null, move: null }));
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4'));
    g().backToMenu();
    expect(g().game).toBeNull();
    g().newGame(1, { seed: 9 });
    useGameStore.setState({ game: build(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4']) });
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a4')); // 新局的演出
    const id = g().anim!.id;
    await flush(100);
    expect(g().anim?.id).toBe(id);
    expect(g().isAnimating).toBe(true);
    await flush(2000);
    expect(g().isAnimating).toBe(false);
  });
});

describe('AI 破壞魔法串列演出（規格 §3.5-1）', () => {
  it('先 0.9s 卡牌彈窗＋目標高亮（最後 0.15s 與 death／block 重疊），演出完成後才走棋', async () => {
    // 黑方回合：烈焰焚燒 e4 白兵，之後走 h7-h6
    const game = build(['wk@e1', 'bk@e8', 'wp@e4', 'bp@h7'], { turn: 'b', hand: { b: ['s_pyre'], w: [] }, mana: { b: 6 } });
    useGameStore.setState({ game });
    const cast = legalCasts(game).find((c) => c.cardId === 's_pyre' && c.target.square === sq('e4'))!;
    expect(cast).toBeTruthy();
    const action: AiAction = { spell: cast, move: { from: sq('h7'), to: sq('h6'), kind: 'move' } };
    setAiRunner(async () => action);
    // 手動觸發 AI（玩家剛走完棋的情境）：借用 epoch 與 aiTurn 入口 —— 透過玩家走一步引發
    useGameStore.setState({ game: build(['wk@e1', 'bk@e8', 'wp@e4', 'bp@h7', 'wr@a1'], { turn: 'w', hand: { b: ['s_pyre'], w: [] }, mana: { b: 6 } }) });
    g().selectSquare(sq('a1'));
    g().selectSquare(sq('a2'));
    for (let i = 0; i < 200 && !g().aiBanner; i++) await flush(5); // 玩家的 0.3s 演出結束，AI 取得行動並顯示卡牌彈窗（T0）
    expect(g().isAnimating).toBe(false);
    expect(g().aiBanner?.cardId).toBe('s_pyre');
    expect(g().game!.board[sq('e4')]).toBeTruthy(); // 彈窗期間目標仍在
    await flush(700);
    expect(g().game!.board[sq('e4')]).toBeTruthy(); // T0+0.7s：魔法尚未生效
    await flush(80); // 越過 T0+0.75s：魔法生效並開始目標 death 演出（與彈窗最後 0.15s 重疊）
    expect(g().game!.board[sq('e4')]).toBeNull();
    expect(g().aiBanner).not.toBeNull();
    expect(g().isAnimating).toBe(true);
    expect(g().anim!.plan.tracks.some((t) => t.segments[0]?.state === 'death')).toBe(true);
    expect(g().game!.board[sq('h6')]).toBeNull(); // 走棋尚未開始
    await flush(140); // 彈窗滿 0.9s 收起
    expect(g().aiBanner).toBeNull();
    await flush(400); // 目標演出（0.35s）完成後才走棋
    expect(g().game!.board[sq('h6')]).toBeTruthy();
    expect(g().game!.turn).toBe('w');
  });
});
