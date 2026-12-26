import { describe, it, expect } from 'vitest';
import { build, at, mv, sq } from './helpers';
import { legalMoves, isInCheck } from '../../src/engine/rules';
import { playMove, createGame, emptyLoadout } from '../../src/engine/game';
import { defaultSpellDeck } from '../../src/engine/deck';

const targets = (s: ReturnType<typeof build>, from: string) =>
  legalMoves(s).filter((m) => m.from === sq(from)).map((m) => m.to).sort((a, b) => a - b);
const names = (xs: string[]) => xs.map(sq).sort((a, b) => a - b);

describe('開局與回合流程', () => {
  const g = () => createGame({ white: emptyLoadout(defaultSpellDeck()), black: emptyLoadout(defaultSpellDeck()), seed: 1 });
  it('32 顆棋子、白先、玩家白方在 Row1-2', () => {
    const s = g();
    expect(s.board.filter(Boolean)).toHaveLength(32);
    expect(at(s, 'e1')).toMatchObject({ color: 'w', type: 'k' });
    expect(at(s, 'd8')).toMatchObject({ color: 'b', type: 'q' });
    expect(at(s, 'a2')).toMatchObject({ color: 'w', type: 'p' });
    expect(at(s, 'h7')).toMatchObject({ color: 'b', type: 'p' });
    expect(s.turn).toBe('w');
  });
  it('[v1.2-§3.7-4] 開局各抽 3 張，進入第 1 回合再抽 1：白第 1 回合手牌 4，黑第 1 回合手牌 4', () => {
    const s = g();
    expect(s.sides.w.hand).toHaveLength(4);
    expect(s.sides.b.hand).toHaveLength(3);
    const s2 = playMove(s, mv('e2', 'e4'));
    expect(s2.turn).toBe('b');
    expect(s2.sides.b.hand).toHaveLength(4);
  });
  it('魔力上限每回合 +1，最高 6，並回滿', () => {
    let s = g();
    expect([s.sides.w.maxMana, s.sides.w.mana]).toEqual([1, 1]);
    const seq: [string, string][] = [['a2', 'a3'], ['a7', 'a6'], ['b2', 'b3'], ['b7', 'b6'], ['c2', 'c3'], ['c7', 'c6'],
      ['d2', 'd3'], ['d7', 'd6'], ['e2', 'e3'], ['e7', 'e6'], ['f2', 'f3'], ['f7', 'f6']];
    for (const [a, b] of seq) s = playMove(s, mv(a, b));
    expect(s.sides.w.maxMana).toBe(7 > 6 ? 6 : 7);
    expect(s.sides.w.mana).toBe(6);
  });
  it('手牌上限 5：已滿則跳過抽牌，牌庫抽空不再抽也不扣血', () => {
    let s = build(['wk@e1', 'bk@e8', 'wp@a2', 'bp@a7'], { hand: { b: ['s_frost', 's_fog', 's_rain', 's_clear', 's_aegis'] }, deck: { b: ['s_gale'] } });
    s = playMove(s, mv('a2', 'a3'));
    expect(s.sides.b.hand).toHaveLength(5);
    expect(s.sides.b.deck).toEqual(['s_gale']);
    s = build(['wk@e1', 'bk@e8', 'wp@a2', 'bp@a7'], { hand: { b: [] }, deck: { b: [] } });
    s = playMove(s, mv('a2', 'a3'));
    expect(s.sides.b.hand).toHaveLength(0);
  });
});

describe('6 種基礎棋子走法', () => {
  it('國王：8 向 1 格，無王車易位', () => {
    const s = build(['wk@e1', 'wr@h1', 'bk@e8']);
    expect(targets(s, 'e1')).toEqual(names(['d1', 'd2', 'e2', 'f1', 'f2']));
  });
  it('皇后：直斜滑行並被阻擋、可吃敵不可吃己', () => {
    const s = build(['wk@h1', 'wq@d4', 'wp@d6', 'bp@b6', 'bk@h8']);
    const t = targets(s, 'd4');
    expect(t).toContain(sq('b6'));
    expect(t).not.toContain(sq('d6'));
    expect(t).not.toContain(sq('d7'));
    expect(t).toContain(sq('d5'));
    expect(t).toContain(sq('a1'));
  });
  it('城堡：僅直線', () => {
    const s = build(['wk@h1', 'wr@a1', 'bk@h8']);
    const t = targets(s, 'a1');
    expect(t).toContain(sq('a8'));
    expect(t).toContain(sq('g1'));
    expect(t).not.toContain(sq('b2'));
  });
  it('主教：僅斜線', () => {
    const s = build(['wk@h1', 'wb@c1', 'bk@h8']);
    const t = targets(s, 'c1');
    expect(t).toContain(sq('h6'));
    expect(t).not.toContain(sq('c2'));
  });
  it('騎士：L 型可跳過棋子', () => {
    const s = build(['wk@h1', 'wn@b1', 'wp@b2', 'wp@c2', 'bk@h8']);
    expect(targets(s, 'b1')).toEqual(names(['a3', 'c3', 'd2']));
  });
  it('士兵：首步可走 2 格、被擋不可、斜吃、不能直吃、無過路兵', () => {
    let s = build(['wk@h1', 'wp@e2', 'bp@d3', 'bp@e3', 'bk@h8']);
    expect(targets(s, 'e2')).toEqual(names(['d3']));
    s = build(['wk@h1', 'wp@e2', 'bk@h8']);
    expect(targets(s, 'e2')).toEqual(names(['e3', 'e4']));
    // 過路兵：白兵 e5，黑兵 d7→d5 後不可斜吃 d6
    s = build(['wk@h1', 'wp@e5', 'bp@d7', 'bk@h8'], { turn: 'b' });
    s = playMove(s, mv('d7', 'd5'));
    expect(targets(s, 'e5')).toEqual(names(['e6']));
  });
  it('士兵到敵方底線自動升變為標準皇后', () => {
    let s = build(['wk@h1', 'wp:u_pikeman@a7', 'bk@h8']);
    s = playMove(s, mv('a7', 'a8'));
    expect(at(s, 'a8')).toMatchObject({ type: 'q', unitId: null });
    s = build(['wk@e1', 'bk@h8', 'bp@a2'], { turn: 'b' });
    s = playMove(s, mv('a2', 'a1'));
    expect(at(s, 'a1')).toMatchObject({ type: 'q', color: 'b' });
  });
});

describe('將軍、將死、逼和', () => {
  it('不可走出讓己方王被將軍的步', () => {
    const s = build(['wk@e1', 'wr@e2', 'br@e8', 'bk@a8']);
    expect(targets(s, 'e2').every((t) => (t & 7) === 4)).toBe(true); // 被釘住只能沿 e 線
  });
  it('被將軍時必須解圍', () => {
    const s = build(['wk@e1', 'br@e8', 'bk@a8', 'wr@a1']);
    expect(isInCheck(s)).toBe(true);
    const ms = legalMoves(s);
    expect(ms.every((m) => m.from === sq('e1'))).toBe(true);
    expect(ms.map((m) => m.to).sort((x, y) => x - y)).toEqual(names(['d1', 'd2', 'f1', 'f2']));
  });
  it('愚者將死', () => {
    let s = createGame({ white: emptyLoadout(defaultSpellDeck()), black: emptyLoadout(defaultSpellDeck()), seed: 3 });
    // 先清空手牌避免魔法解圍
    s = { ...s, sides: { w: { ...s.sides.w, hand: [], deck: [] }, b: { ...s.sides.b, hand: [], deck: [] } } };
    for (const [a, b] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) s = playMove(s, mv(a, b));
    expect(s.status).toBe('checkmate');
    expect(s.winner).toBe('b');
  });
  it('逼和：未被將軍且無合法步（且無魔法）', () => {
    const s = build(['wk@a1', 'bq@b3', 'bk@h8'], { turn: 'w' });
    expect(s.status).toBe('stalemate');
  });
  it('50 半回合無吃子／兵移動／魔法 → 和局；總回合數 >100 → 和局', () => {
    let s = build(['wk@a1', 'bk@h8', 'wr@a2'], { halfmoveClock: 49, hand: { b: [] } });
    s = playMove(s, mv('a2', 'b2'));
    expect(s.status).toBe('draw');
    expect(s.drawReason).toBe('fifty_moves');
    s = build(['wk@a1', 'bk@h8', 'wr@a2'], { turn: 'b', fullmove: 100 });
    s = playMove(s, mv('h8', 'g8'));
    expect(s.status).toBe('draw');
    expect(s.drawReason).toBe('turn_limit');
  });
});
