import { describe, it, expect } from 'vitest';
import { build, at, mv, sq } from './helpers';
import { hasArmor, isInCheck, legalMoves } from '../../src/engine/rules';
import { playMove } from '../../src/engine/game';

const NO_HAND = { w: [], b: [] };

describe('u_matriarch 血月女爵：雙旗標光環', () => {
  it('相鄰 8 格己方士兵視為持有護甲；非相鄰／非士兵／敵方不受益', () => {
    const s = build(['wk@e1', 'bk@e8', 'wq:u_matriarch@d4', 'wp@d5', 'wp@a2', 'wn@c3', 'bp@e5']);
    expect(hasArmor(s.board, s.weather, sq('d5'))).toBe(true);
    expect(hasArmor(s.board, s.weather, sq('a2'))).toBe(false);
    expect(hasArmor(s.board, s.weather, sq('c3'))).toBe(false);
    expect(hasArmor(s.board, s.weather, sq('e5'))).toBe(false);
  });
  it('光環護甲被擊破 → matriarchAuraConsumed=true，不會無限重刷，下次攻擊可吃', () => {
    let s = build(['wk@e1', 'bk@e8', 'wq:u_matriarch@d4', 'wp@e5', 'br@h5'], { turn: 'b', hand: NO_HAND });
    s = playMove(s, mv('h5', 'e5'));
    expect(at(s, 'h5')).toMatchObject({ type: 'r' });
    expect(at(s, 'e5')).toMatchObject({ color: 'w', matriarchAuraConsumed: true, hasBaseArmor: false });
    expect(hasArmor(s.board, s.weather, sq('e5'))).toBe(false);
    s = playMove(s, mv('e1', 'e2'));
    s = playMove(s, mv('h5', 'e5'));
    expect(at(s, 'e5')).toMatchObject({ color: 'b', type: 'r' });
  });
  it('女爵淋雨：光環暫停；士兵自己淋雨但女爵未淋雨時仍享有光環 [v1.2-§3.7-2]', () => {
    // 女爵在 Row 4（區 B），士兵在 Row 5（區 C）
    let s = build(['wk@e1', 'bk@e8', 'wq:u_matriarch@d4', 'wp@d5'], { weather: { B: { type: 'rain' } } });
    expect(hasArmor(s.board, s.weather, sq('d5'))).toBe(false);
    s = build(['wk@e1', 'bk@e8', 'wq:u_matriarch@d4', 'wp@d5'], { weather: { C: { type: 'rain' } } });
    expect(hasArmor(s.board, s.weather, sq('d5'))).toBe(true);
  });
  it('[v1.2-§3.7-2] 原具 hasBaseArmor 的士兵在光環內破盾：同時清 hasBaseArmor 並標記 consumed（不能擋 2 次）', () => {
    let s = build(['wk@e1', 'bk@e8', 'wq:u_matriarch@d4', 'wp:u_vanguard*@e5', 'br@h5'], { turn: 'b', hand: NO_HAND });
    s = playMove(s, mv('h5', 'e5'));
    expect(at(s, 'e5')).toMatchObject({ hasBaseArmor: false, matriarchAuraConsumed: true });
    expect(hasArmor(s.board, s.weather, sq('e5'))).toBe(false);
  });
  it('[v1.2-§3.7-2] 於光環外破掉 hasBaseArmor：不標記 consumed，之後走入光環仍可獲一次光環護甲', () => {
    let s = build(['wk@e1', 'bk@e8', 'wq:u_matriarch@d1', 'wp:u_vanguard*@h5', 'br@h8'], { turn: 'b', hand: NO_HAND });
    s = playMove(s, mv('h8', 'h5'));
    expect(at(s, 'h5')).toMatchObject({ hasBaseArmor: false, matriarchAuraConsumed: false });
    // 模擬走入光環
    const moved = { ...s, board: s.board.slice() };
    moved.board[sq('e2')] = moved.board[sq('h5')];
    moved.board[sq('h5')] = null;
    expect(hasArmor(moved.board, moved.weather, sq('e2'))).toBe(true);
  });
});

describe('u_sovereign 灰燼領主：不滅護甲', () => {
  const mateSpec = ['wk:u_sovereign*@g1', 'wp@f2', 'wp@g2', 'wp@h2', 'br@a1', 'bk@a8'];
  it('護甲尚存：不視為被將軍、不將死；移除護甲後同局面為將死', () => {
    const armored = build(mateSpec, { hand: NO_HAND });
    expect(isInCheck(armored)).toBe(false);
    expect(armored.status).toBe('playing');
    const bare = build(mateSpec.map((x) => x.replace('*', '')), { hand: NO_HAND });
    expect(bare.status).toBe('checkmate');
    expect(bare.winner).toBe('b');
  });
  it('護甲尚存：國王可停留／走入威脅格', () => {
    const s = build(mateSpec, { hand: NO_HAND });
    expect(legalMoves(s).some((m) => m.from === sq('g1') && m.to === sq('f1'))).toBe(true);
  });
  it('直接攻擊國王：破盾、國王不死、攻擊方退回原格；破盾後回歸標準將死', () => {
    let s = build(mateSpec, { turn: 'b', hand: NO_HAND });
    s = playMove(s, mv('a1', 'g1'));
    expect(at(s, 'g1')).toMatchObject({ type: 'k', color: 'w', hasBaseArmor: false });
    expect(at(s, 'a1')).toMatchObject({ type: 'r', color: 'b' });
    expect(s.status).toBe('checkmate');
    expect(s.winner).toBe('b');
  });
  it('[v1.2-§3.7-2] 領主站在雨中，hasBaseArmor 仍有效（免疫將死、破盾退回）', () => {
    let s = build(mateSpec, { hand: NO_HAND, weather: { A: { type: 'rain' } } });
    expect(s.status).toBe('playing');
    s = build(mateSpec, { turn: 'b', hand: NO_HAND, weather: { A: { type: 'rain' } } });
    s = playMove(s, mv('a1', 'g1'));
    expect(at(s, 'a1')).toMatchObject({ type: 'r' });
    expect(at(s, 'g1')!.hasBaseArmor).toBe(false);
  });
});
