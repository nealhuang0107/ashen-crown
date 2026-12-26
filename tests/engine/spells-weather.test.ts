import { describe, it, expect } from 'vitest';
import { build, at, mv, sq } from './helpers';
import { legalMoves, hasArmor } from '../../src/engine/rules';
import { playMove, playSpell } from '../../src/engine/game';
import { isCastLegal, legalCasts, rawTargets } from '../../src/engine/spells';
import type { GameState } from '../../src/engine/types';

const to = (s: GameState, from: string, kind: 'move' | 'shoot' = 'move') =>
  legalMoves(s).filter((m) => m.from === sq(from) && m.kind === kind).map((m) => m.to).sort((a, b) => a - b);
const names = (xs: string[]) => xs.map(sq).sort((a, b) => a - b);
const tg = (s: GameState, id: string) => rawTargets(s, id).map((t) => t.square ?? t.zone).sort((a, b) => a! - b!);
const K = ['wk@h1', 'bk@h8'];
const cast = (s: GameState, cardId: string, target: { square?: string; square2?: string; zone?: number } = {}) =>
  playSpell(s, { cardId, target: { square: target.square ? sq(target.square) : undefined, square2: target.square2 ? sq(target.square2) : undefined, zone: target.zone } });

describe('施法通則', () => {
  it('每回合限 1 張、需手牌與足夠魔力、打牌須在走棋前', () => {
    const s = build([...K, 'wp@a2'], { hand: { w: ['s_frost', 's_fog', 's_clear'] }, mana: { w: 3 } });
    const s1 = cast(s, 's_frost', { zone: 3 });
    expect(s1.sides.w.mana).toBe(1);
    expect(s1.sides.w.hand).toEqual(['s_fog', 's_clear']);
    expect(isCastLegal(s1, { cardId: 's_clear', target: {} })).toBe(false); // 同回合第 2 張
    expect(() => cast(s, 's_fog', { zone: 0 }) && cast(s, 's_rain', { zone: 0 })).toThrow(); // 不在手牌
    const poor = build(K, { hand: { w: ['s_frost'] }, mana: { w: 1 } });
    expect(isCastLegal(poor, { cardId: 's_frost', target: { zone: 0 } })).toBe(false);
    const moved = playMove(s1, mv('a2', 'a3'));
    expect(moved.turn).toBe('b'); // 走棋後自動換手，無法再打牌
    expect(legalCasts(moved).every((c) => moved.sides.b.hand.includes(c.cardId))).toBe(true);
  });
  it('施放魔法會重置 50 半回合計數', () => {
    const s = build(K, { hand: { w: ['s_gambit'] }, halfmoveClock: 40, deck: { w: ['s_frost', 's_fog'] } });
    expect(cast(s, 's_gambit').halfmoveClock).toBe(0);
  });
});

describe('天氣卡：刺骨冰霜／蔽日濃霧／傾盆大雨', () => {
  it('施放於指定戰區、持續 3 回合、同區覆蓋重設、多區共存', () => {
    let s = build(K, { hand: { w: ['s_frost', 's_fog'], b: ['s_rain'] }, mana: { w: 6, b: 6 } });
    s = cast(s, 's_frost', { zone: 1 });
    expect(s.weather[1]).toEqual({ type: 'frost', turnsLeft: 3, caster: 'w' });
    s = playMove(s, mv('h1', 'g1'));
    s = cast(s, 's_rain', { zone: 2 });
    s = playMove(s, mv('h8', 'g8'));
    expect(s.weather[1]).toMatchObject({ turnsLeft: 2 }); // 白方回合開始 -1
    expect(s.weather[2]).toMatchObject({ type: 'rain', caster: 'b', turnsLeft: 3 });
    s = cast(s, 's_fog', { zone: 1 }); // 覆蓋並重設
    expect(s.weather[1]).toEqual({ type: 'fog', turnsLeft: 3, caster: 'w' });
    expect(s.weather[2]).not.toBeNull(); // 多區共存
  });
  it('3 個施法者完整回合後消散（第 4 次施法者回合開始歸 0 消失）', () => {
    let s = build(K, { hand: { w: ['s_frost'] } });
    s = cast(s, 's_frost', { zone: 3 });
    const path = [['h1', 'g1'], ['h8', 'g8'], ['g1', 'h1'], ['g8', 'h8'], ['h1', 'g1'], ['h8', 'g8'], ['g1', 'h1']] as const;
    const seen: (number | undefined)[] = [];
    for (const [a, b] of path.slice(0, 1)) s = playMove(s, mv(a, b));
    for (let i = 1; i < path.length; i++) {
      seen.push(s.weather[3]?.turnsLeft);
      s = playMove(s, mv(path[i][0], path[i][1]));
    }
    // 黑回合開始(不變)3 → 白回合開始 2 → 黑 2 → 白 1 → 黑 1 → 白 0 消散
    expect(seen).toEqual([3, 2, 2, 1, 1, undefined]);
  });

  describe('刺骨冰霜', () => {
    const f = { A: { type: 'frost' as const } };
    it('起始位置在區內：皇后／城堡／主教最大 1 格；士兵不可雙步；騎士改為 8 向 1 格；國王不變', () => {
      let s = build([...K, 'wq@d1'], { weather: f });
      expect(to(s, 'd1')).toEqual(names(['c1', 'e1', 'c2', 'd2', 'e2']));
      s = build([...K, 'wp@e2'], { weather: f });
      expect(to(s, 'e2')).toEqual(names(['e3']));
      s = build([...K, 'wn@b1'], { weather: f });
      expect(to(s, 'b1')).toEqual(names(['a1', 'c1', 'a2', 'b2', 'c2']));
    });
    it('區外起始不受影響（以起始位置判定，可移入冰霜區）', () => {
      const s = build([...K, 'wq@d3'], { weather: f });
      expect(to(s, 'd3')).toContain(sq('d1'));
      expect(to(s, 'd3')).toContain(sq('d7'));
    });
    it('荒原獵手於冰霜中無法遠程射擊；攻城石魔免疫', () => {
      const s = build([...K, 'wb:u_ranger@d2', 'bp@d4'], { weather: f });
      expect(to(s, 'd2', 'shoot')).toEqual([]);
      const g = build([...K, 'wr:u_golem*@a1'], { weather: f });
      expect(to(g, 'a1')).toContain(sq('a5'));
    });
    it('冰霜中的棋子無法遠距離將軍', () => {
      const s = build(['wk@e1', 'bk@h8', 'br@e5'], { weather: { C: { type: 'frost' } } });
      expect(s.status).toBe('playing');
      expect(legalMoves(s).some((m) => m.from === sq('e1') && m.to === sq('e2'))).toBe(true);
    });
  });

  describe('蔽日濃霧', () => {
    it('起點／終點／途經濃霧區：滑行棋子最遠 2 格', () => {
      // 皇后 a1（區 A）；濃霧在區 B：途經/終點在霧中 → d>2 的格不可達
      let s = build([...K, 'wq@a1'], { weather: { B: { type: 'fog' } } });
      expect(to(s, 'a1')).toContain(sq('a3'));
      expect(to(s, 'a1')).not.toContain(sq('a4'));
      expect(to(s, 'a1')).not.toContain(sq('a6'));
      expect(to(s, 'a1')).toContain(sq('g1')); // 完全不經過濃霧
      s = build([...K, 'wr@a5'], { weather: { C: { type: 'fog' } } });
      expect(to(s, 'a5')).toContain(sq('a7'));
      expect(to(s, 'a5')).not.toContain(sq('a8'));
    });
    it('不影響騎士、國王、士兵雙步與荒原獵手剛好 2 格射擊', () => {
      const w = { A: { type: 'fog' as const } };
      expect(to(build([...K, 'wn@b1'], { weather: w }), 'b1')).toEqual(names(['a3', 'c3', 'd2']));
      expect(to(build([...K, 'wp@e2'], { weather: w }), 'e2')).toEqual(names(['e3', 'e4']));
      expect(to(build([...K, 'wb:u_ranger@d2', 'bp@d4'], { weather: w }), 'd2', 'shoot')).toEqual(names(['d4']));
    });
    it('[v1.2-§3.7-5] 攻城石魔不免疫濃霧，降至最遠 2 格', () => {
      const s = build([...K, 'wr:u_golem*@a1'], { weather: { A: { type: 'fog' } } });
      expect(to(s, 'a1')).toEqual(names(['a2', 'a3', 'b1', 'c1']));
    });
  });

  describe('傾盆大雨', () => {
    const r = { A: { type: 'rain' as const } };
    it('區內特殊兵種回歸基礎走法：長矛手不可直吃、刺客無斜前、獵手無射擊、石魔無 4 格限制且失去冰霜免疫', () => {
      expect(to(build([...K, 'wp:u_pikeman@a2', 'bp@a3'], { weather: r }), 'a2')).toEqual([]);
      expect(to(build([...K, 'wn:u_assassin@d2'], { weather: r }), 'd2')).not.toContain(sq('c3'));
      expect(to(build([...K, 'wb:u_ranger@d2', 'bp@d4'], { weather: r }), 'd2', 'shoot')).toEqual([]);
      expect(to(build([...K, 'wr:u_golem*@a1'], { weather: r }), 'a1')).toContain(sq('a7'));
    });
    it('hasBaseArmor 仍生效；不觸發吃子加甲／加魔／召喚', () => {
      let s = build([...K, 'wn:u_gryphon@d2', 'bp@e4'], { weather: r });
      s = playMove(s, mv('d2', 'e4'));
      expect(at(s, 'e4')!.hasBaseArmor).toBe(false);
      s = build([...K, 'wb:u_arcanist@c1', 'bp@e3'], { weather: r, mana: { w: 2 }, deck: { w: ['s_gale'] } });
      s = playMove(s, mv('c1', 'e3'));
      expect(s.sides.w.mana).toBe(2);
      expect(s.sides.w.hand).toEqual([]);
      s = build([...K, 'wr:u_necromancer@d1', 'bn@d2'], { weather: r, hand: { b: [] } });
      s = playMove(s, mv('d1', 'd2'));
      expect(s.sides.w.necroUsed).toBe(0);
      const armored = build([...K, 'wp:u_vanguard*@a2'], { weather: r });
      expect(hasArmor(armored.board, armored.weather, sq('a2'))).toBe(true);
    });
    it('區外特殊兵種不受影響（以起始位置判定）', () => {
      expect(to(build([...K, 'wp:u_pikeman@a3', 'bp@a4'], { weather: r }), 'a3')).toEqual(names(['a4']));
    });
  });
});

describe('戰爭號角與天氣', () => {
  it('[v1.2-§3.7-5] 本回合完全解除冰霜與濃霧限制（含路徑經過濃霧的 2 格上限），回合結束後失效', () => {
    let s = build(['wk@h1', 'bk@h6', 'wq@a1', 'wn@h2'], { weather: { A: { type: 'frost' }, B: { type: 'fog' } }, hand: { w: ['s_warhorn'] } });
    expect(to(s, 'a1')).toEqual(names(['a2', 'b1', 'b2']));
    s = cast(s, 's_warhorn', { square: 'a1' });
    expect(to(s, 'a1')).toContain(sq('a8'));
    expect(to(s, 'a1')).toContain(sq('g1'));
    expect(at(s, 'a1')!.hasBaseArmor).toBe(true);
    s = playMove(s, mv('a1', 'a8'));
    expect(s.warhorn).toEqual([]);
  });
});

describe('12 張魔法／天氣卡', () => {
  it('s_clear 晴空萬里：清除全場天氣並抽 1 張；無天氣時仍可施放並純抽牌 [v1.2-§3.7-5]', () => {
    let s = build(K, { weather: { A: { type: 'frost' }, D: { type: 'fog' } }, hand: { w: ['s_clear'] }, deck: { w: ['s_gale', 's_pyre'] } });
    s = cast(s, 's_clear');
    expect(s.weather.every((z) => z === null)).toBe(true);
    expect(s.sides.w.hand).toEqual(['s_gale']);
    s = build(K, { hand: { w: ['s_clear'] }, deck: { w: ['s_gale'] } });
    expect(isCastLegal(s, { cardId: 's_clear', target: {} })).toBe(true);
    expect(cast(s, 's_clear').sides.w.hand).toEqual(['s_gale']);
  });
  it('s_aegis 護壁印記：僅己方非王、無護甲；賦予 1 層', () => {
    let s = build([...K, 'wp@a2', 'wp:u_vanguard*@b2', 'bp@c7', 'wq:u_matriarch@e4', 'wp@e5'], { hand: { w: ['s_aegis'] } });
    expect(tg(s, 's_aegis')).toEqual([sq('a2'), sq('e4')].sort((a, b) => a - b)); // 王、有護甲者、光環士兵、敵方皆不可
    s = cast(s, 's_aegis', { square: 'a2' });
    expect(at(s, 'a2')).toMatchObject({ hasBaseArmor: true });
  });
});
