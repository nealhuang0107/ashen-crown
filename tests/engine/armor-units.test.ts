import { describe, it, expect } from 'vitest';
import { build, at, mv, sq } from './helpers';
import { legalMoves, hasArmor, isInCheck } from '../../src/engine/rules';
import { playMove, createGame, emptyLoadout } from '../../src/engine/game';
import { defaultSpellDeck } from '../../src/engine/deck';
import type { GameState } from '../../src/engine/types';

const to = (s: GameState, from: string, kind: 'move' | 'shoot' = 'move') =>
  legalMoves(s).filter((m) => m.from === sq(from) && m.kind === kind).map((m) => m.to).sort((a, b) => a - b);
const names = (xs: string[]) => xs.map(sq).sort((a, b) => a - b);
const NO_HAND = { w: [], b: [] };

describe('§3.2 護甲統一機制', () => {
  it('吃有護甲棋子：防守方不死、護甲消失、攻擊方退回原格，視為走棋完成並換手', () => {
    let s = build(['wk@e1', 'bk@e8', 'wr@a1', 'bp*@a5'], { hand: NO_HAND });
    s = playMove(s, mv('a1', 'a5'));
    expect(at(s, 'a1')).toMatchObject({ type: 'r', color: 'w' });
    expect(at(s, 'a5')).toMatchObject({ type: 'p', hasBaseArmor: false });
    expect(s.turn).toBe('b');
  });
  it('破盾後第二次攻擊可正常吃子', () => {
    let s = build(['wk@e1', 'bk@e8', 'wr@a1', 'bp*@a5'], { hand: NO_HAND });
    s = playMove(s, mv('a1', 'a5'));
    s = playMove(s, mv('e8', 'e7'));
    s = playMove(s, mv('a1', 'a5'));
    expect(at(s, 'a5')).toMatchObject({ color: 'w', type: 'r' });
    expect(at(s, 'a1')).toBeNull();
  });
  it('[v1.2-§3.7-1] 破盾會重置 50 半回合和局計數；一般移動則累加', () => {
    let s = build(['wk@e1', 'bk@e8', 'wr@a1', 'bn*@a5'], { halfmoveClock: 30, hand: NO_HAND });
    const quiet = playMove(s, mv('a1', 'a2'));
    expect(quiet.halfmoveClock).toBe(31);
    s = playMove(s, mv('a1', 'a5'));
    expect(s.halfmoveClock).toBe(0);
  });
});

describe('10 張特殊兵種卡', () => {
  it('u_vanguard 重甲盾兵：開局自帶護甲、標準士兵走法', () => {
    const l = emptyLoadout(defaultSpellDeck());
    l.unitSlots.pawn_a = 'u_vanguard';
    const s = createGame({ white: l, black: emptyLoadout(defaultSpellDeck()), seed: 1 });
    expect(at(s, 'a2')).toMatchObject({ unitId: 'u_vanguard', hasBaseArmor: true });
    expect(to(s, 'a2')).toEqual(names(['a3', 'a4']));
  });

  it('u_pikeman 狂熱長矛手：可向前直吃 1 格；無法直吃時照常前移；被己方擋住則不動', () => {
    let s = build(['wk@h1', 'wp:u_pikeman@e4', 'bp@e5', 'bk@h8']);
    expect(to(s, 'e4')).toEqual(names(['e5']));
    s = playMove(s, mv('e4', 'e5'));
    expect(at(s, 'e5')).toMatchObject({ color: 'w', unitId: 'u_pikeman' });
    s = build(['wk@h1', 'wp:u_pikeman@e4', 'bk@h8']);
    expect(to(s, 'e4')).toEqual(names(['e5']));
    s = build(['wk@h1', 'wp:u_pikeman@e4', 'wp@e5', 'bk@h8']);
    expect(to(s, 'e4')).toEqual([]);
  });

  it('u_assassin 幽影刺客：騎士 L 型＋斜前左右 1 格空格（不可吃子）', () => {
    let s = build(['wk@h1', 'wn:u_assassin@d4', 'bk@h8']);
    expect(to(s, 'd4')).toEqual(names(['c5', 'e5', 'b3', 'b5', 'c2', 'e2', 'f3', 'f5', 'c6', 'e6']));
    s = build(['wk@h1', 'wn:u_assassin@d4', 'bp@c5', 'bp@e5', 'bk@h8']);
    expect(to(s, 'd4')).not.toContain(sq('c5'));
    expect(to(s, 'd4')).not.toContain(sq('e5'));
    s = build(['bk@h1', 'bn:u_assassin@d5', 'wk@h8'], { turn: 'b' });
    expect(to(s, 'd5')).toContain(sq('c4')); // 黑方斜前 = 朝 Row 1
    expect(to(s, 'd5')).toContain(sq('e4'));
  });

  it('u_gryphon 獅鷲突騎：成功吃子後獲得護甲；移動不吃子不加甲；已有護甲不疊加', () => {
    let s = build(['wk@h1', 'wn:u_gryphon@d4', 'bp@e6', 'bk@h8']);
    s = playMove(s, mv('d4', 'e6'));
    expect(at(s, 'e6')).toMatchObject({ unitId: 'u_gryphon', hasBaseArmor: true });
    s = build(['wk@h1', 'wn:u_gryphon@d4', 'bk@h8']);
    s = playMove(s, mv('d4', 'e6'));
    expect(at(s, 'e6')!.hasBaseArmor).toBe(false);
    s = build(['wk@h1', 'wn:u_gryphon*@d4', 'bp@e6', 'bk@h8']);
    s = playMove(s, mv('d4', 'e6'));
    expect(at(s, 'e6')!.hasBaseArmor).toBe(true);
  });
  it('[v1.2-§3.7-1] 獅鷲打中護甲（破盾退回）不視為吃子、不加甲', () => {
    let s = build(['wk@h1', 'wn:u_gryphon@d4', 'bp*@e6', 'bk@h8']);
    s = playMove(s, mv('d4', 'e6'));
    expect(at(s, 'd4')).toMatchObject({ unitId: 'u_gryphon', hasBaseArmor: false });
    expect(at(s, 'e6')).toMatchObject({ color: 'b', hasBaseArmor: false });
  });

  describe('u_ranger 荒原獵手', () => {
    it('遠程射擊：直線剛好 2 格、中間無阻擋的敵方非王棋子；自身不移動、消耗走棋', () => {
      let s = build(['wk@h1', 'wb:u_ranger@d4', 'bp@d6', 'bp@f4', 'bp@g8', 'bk@h8']);
      expect(to(s, 'd4', 'shoot')).toEqual(names(['d6', 'f4']));
      s = playMove(s, mv('d4', 'd6', 'shoot'));
      expect(at(s, 'd6')).toBeNull();
      expect(at(s, 'd4')).toMatchObject({ unitId: 'u_ranger' });
      expect(s.turn).toBe('b');
    });
    it('中間被阻擋、距離 1 或 3、斜線均不可射擊；與主教斜走無重疊', () => {
      const s = build(['wk@h1', 'wb:u_ranger@d4', 'bp@d6', 'wp@d5', 'bp@d3', 'bp@d7', 'bp@f6', 'bk@h8']);
      expect(to(s, 'd4', 'shoot')).toEqual([]);
      expect(to(s, 'd4')).toContain(sq('f6'));
    });
    it('不可瞄準國王、故不構成將軍', () => {
      const s = build(['wk@h1', 'wb:u_ranger@d4', 'bk@d6']);
      expect(to(s, 'd4', 'shoot')).toEqual([]);
      expect(isInCheck(s, 'b')).toBe(false);
    });
    it('目標有護甲：擊破護甲、目標不死', () => {
      let s = build(['wk@h1', 'wb:u_ranger@d4', 'bp*@d6', 'bk@h8']);
      s = playMove(s, mv('d4', 'd6', 'shoot'));
      expect(at(s, 'd6')).toMatchObject({ color: 'b', hasBaseArmor: false });
    });
  });

  it('u_arcanist 黑曜術士：吃子回復 2 魔力（上限 6）並抽 1 張牌；打中護甲不觸發', () => {
    let s = build(['wk@h1', 'wb:u_arcanist@c1', 'bp@e3', 'bk@h8'], { mana: { w: 2 }, deck: { w: ['s_gale'] } });
    s = playMove(s, mv('c1', 'e3'));
    expect(s.sides.w.mana).toBe(4);
    expect(s.sides.w.hand).toEqual(['s_gale']);
    s = build(['wk@h1', 'wb:u_arcanist@c1', 'bp@e3', 'bk@h8'], { mana: { w: 5 }, deck: { w: ['s_gale'] } });
    expect(playMove(s, mv('c1', 'e3')).sides.w.mana).toBe(6);
    s = build(['wk@h1', 'wb:u_arcanist@c1', 'bp*@e3', 'bk@h8'], { mana: { w: 2 }, deck: { w: ['s_gale'] } });
    s = playMove(s, mv('c1', 'e3'));
    expect(s.sides.w.mana).toBe(2);
    expect(s.sides.w.hand).toEqual([]);
  });

  it('u_golem 攻城石魔：最遠 4 格、開局自帶護甲、免疫刺骨冰霜', () => {
    const l = emptyLoadout(defaultSpellDeck());
    l.unitSlots.rook_a = 'u_golem';
    const g = createGame({ white: l, black: emptyLoadout(defaultSpellDeck()), seed: 1 });
    expect(at(g, 'a1')).toMatchObject({ unitId: 'u_golem', hasBaseArmor: true });
    let s = build(['wk@h1', 'wr:u_golem*@a1', 'bk@h8']);
    expect(to(s, 'a1')).toEqual(names(['a2', 'a3', 'a4', 'a5', 'b1', 'c1', 'd1', 'e1']));
    s = build(['wk@h1', 'wr:u_golem*@a1', 'bk@h8'], { weather: { A: { type: 'frost' } } });
    expect(to(s, 'a1')).toContain(sq('a5'));
    s = build(['wk@h1', 'wr@a1', 'bk@h8'], { weather: { A: { type: 'frost' } } });
    expect(to(s, 'a1')).toEqual(names(['a2', 'b1']));
  });

  describe('u_necromancer 死靈法師', () => {
    const base = ['wk@h1', 'bk@h8'];
    it('吃非士兵棋子：依序搜尋正前→左→右→正後→前左→前右→後左→後右，召喚標準士兵', () => {
      let s = build([...base, 'wr:u_necromancer@d1', 'bn@d4', 'bp@d5', 'bp@c4', 'bp@e4'], { hand: NO_HAND });
      s = playMove(s, mv('d1', 'd4'));
      expect(at(s, 'd5')).toMatchObject({ color: 'b' }); // 正前被佔
      expect(at(s, 'd3')).toMatchObject({ color: 'w', type: 'p', unitId: null }); // 正後（左右皆被佔）
      expect(s.sides.w.necroUsed).toBe(1);
      expect(new Set(s.board.filter(Boolean).map((p) => p!.id)).size).toBe(s.board.filter(Boolean).length);
    });
    it('正前優先；正前被佔則取左（-Col）、再右（+Col）', () => {
      let s = build([...base, 'wr:u_necromancer@d1', 'bn@d4'], { hand: NO_HAND });
      expect(at(playMove(s, mv('d1', 'd4')), 'd5')).toMatchObject({ type: 'p', color: 'w' });
      s = build([...base, 'wr:u_necromancer@d1', 'bn@d4', 'bp@d5'], { hand: NO_HAND });
      expect(at(playMove(s, mv('d1', 'd4')), 'c4')).toMatchObject({ type: 'p', color: 'w' });
      s = build([...base, 'wr:u_necromancer@d1', 'bn@d4', 'bp@d5', 'bp@c4'], { hand: NO_HAND });
      expect(at(playMove(s, mv('d1', 'd4')), 'e4')).toMatchObject({ type: 'p', color: 'w' });
    });
    it('跳過敵方底線格：白方吃在 Row 7 時正前（Row 8）被跳過，改取左', () => {
      const s = playMove(build([...base, 'wr:u_necromancer@d1', 'bn@d7'], { hand: NO_HAND }), mv('d1', 'd7'));
      expect(at(s, 'd8')).toBeNull();
      expect(at(s, 'c7')).toMatchObject({ type: 'p', color: 'w' });
    });
    it('黑方方向相反：正前朝 Row 1，跳過 Row 1', () => {
      let s = build(['wk@h1', 'bk@h8', 'br:u_necromancer@d8', 'wn@d4'], { turn: 'b', hand: NO_HAND });
      expect(at(playMove(s, mv('d8', 'd4')), 'd3')).toMatchObject({ type: 'p', color: 'b' });
      s = build(['wk@h1', 'bk@h8', 'br:u_necromancer@d8', 'wn@d2'], { turn: 'b', hand: NO_HAND });
      s = playMove(s, mv('d8', 'd2'));
      expect(at(s, 'd1')).toBeNull();
      expect(at(s, 'c2')).toMatchObject({ type: 'p', color: 'b' });
    });
    it('吃士兵不召喚；每局最多 2 次；無空格不召喚且不耗次數；打中護甲不召喚且不耗次數', () => {
      let s = playMove(build([...base, 'wr:u_necromancer@d1', 'bp@d4'], { hand: NO_HAND }), mv('d1', 'd4'));
      expect(s.sides.w.necroUsed).toBe(0);
      expect(s.board.filter((p) => p?.color === 'w' && p.type === 'p')).toHaveLength(0);
      s = playMove(build([...base, 'wr:u_necromancer@d1', 'bn@d4'], { necroUsed: { w: 2 }, hand: NO_HAND }), mv('d1', 'd4'));
      expect(s.board.filter((p) => p?.color === 'w' && p.type === 'p')).toHaveLength(0);
      // 無空格：沿敵方底線吃子，Row 8 鄰格皆被跳過，Row 7 三格被佔滿
      s = playMove(build(['wk@h1', 'bk@h7', 'wr:u_necromancer@a8', 'bn@d8', 'bp@c7', 'bp@d7', 'bp@e7'], { hand: NO_HAND }), mv('a8', 'd8'));
      expect(s.sides.w.necroUsed).toBe(0);
      expect(s.board.filter((p) => p?.color === 'w' && p.type === 'p')).toHaveLength(0);
      s = playMove(build([...base, 'wr:u_necromancer@d1', 'bn*@d4'], { hand: NO_HAND }), mv('d1', 'd4'));
      expect(s.sides.w.necroUsed).toBe(0);
      expect(s.board.filter((p) => p?.color === 'w' && p.type === 'p')).toHaveLength(0);
    });
  });
});
