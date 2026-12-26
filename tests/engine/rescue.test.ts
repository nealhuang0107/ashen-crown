import { describe, it, expect } from 'vitest';
import { build, mv, sq } from './helpers';
import { legalMoves } from '../../src/engine/rules';
import { findRescueCasts, playMove, playSpell, refreshStatus } from '../../src/engine/game';

// 白王 g1 被黑車 a1 將軍，f2/g2/h2 己方士兵 → 無合法步
const mate = ['wk@g1', 'wp@f2', 'wp@g2', 'wp@h2', 'br@a1', 'bk@a8'];

describe('魔法解圍判定（§3.3 / v1.2 §3.7-5）', () => {
  it('無手牌／魔力不足 → 直接將死', () => {
    expect(build(mate, { hand: { w: [] } }).status).toBe('checkmate');
    expect(build(mate, { hand: { w: ['s_snare'] }, mana: { w: 1 } }).status).toBe('checkmate');
  });
  it('酒館密謀（純抽牌）恆無法單獨解圍', () => {
    const s = build(mate, { hand: { w: ['s_gambit'] }, deck: { w: ['s_snare'] } });
    expect(s.status).toBe('checkmate');
    expect(s.winner).toBe('b');
  });
  it('存在可解圍魔法（束縛將軍棋子）→ 不判負，提示魔法解圍', () => {
    const s = build(mate, { hand: { w: ['s_snare'] } });
    expect(s.status).toBe('playing');
    expect(s.rescueAvailable).toBe(true);
    expect(findRescueCasts(s).map((c) => c.cardId)).toEqual(['s_snare']);
    const after = playSpell(s, { cardId: 's_snare', target: { square: sq('a1') } });
    expect(legalMoves(after).length).toBeGreaterThan(0);
    expect(after.status).toBe('playing');
  });
  it('解圍成功後可走棋並繼續對局', () => {
    let s = build(mate, { hand: { w: ['s_snare'] } });
    s = playSpell(s, { cardId: 's_snare', target: { square: sq('a1') } });
    s = playMove(s, mv('g1', 'f1'));
    expect(s.turn).toBe('b');
    expect(s.status).toBe('playing');
  });
  it('施放其他未能解圍的魔法 → 施放後立即判負', () => {
    const s = build(mate, { hand: { w: ['s_snare', 's_gambit'] }, deck: { w: ['s_fog'] } });
    expect(s.rescueAvailable).toBe(true);
    const lost = playSpell(s, { cardId: 's_gambit', target: {} });
    expect(lost.status).toBe('checkmate');
    expect(lost.winner).toBe('b');
  });
  it('晴空萬里可藉清除天氣解圍', () => {
    // 白后 d5 在冰霜區 C，只能走 1 格，無法擋／吃 → 將死；清除天氣後可 d5-h1 吃車或 d1 擋
    const spec = ['wk@a1', 'br@h1', 'br@h2', 'wq@d5', 'bk@a8'];
    expect(build(spec, { weather: { C: { type: 'frost' } }, hand: { w: [] } }).status).toBe('checkmate');
    const s = build(spec, { weather: { C: { type: 'frost' } }, hand: { w: ['s_clear'] }, mana: { w: 1 }, deck: { w: ['s_gale'] } });
    expect(s.rescueAvailable).toBe(true);
    expect(findRescueCasts(s).map((c) => c.cardId)).toEqual(['s_clear']);
  });
  it('逼和：有解圍魔法時不立即和局；無則逼和', () => {
    const spec = ['wk@a1', 'bq@b3', 'bk@h8'];
    expect(build(spec, { hand: { w: [] } }).status).toBe('stalemate');
    const s = build(spec, { hand: { w: ['s_snare'] } });
    expect(s.status).toBe('playing');
    expect(s.rescueAvailable).toBe(true);
  });
  it('refreshStatus 對進行中對局不變更', () => {
    const s = build(['wk@e1', 'bk@e8', 'wp@a2']);
    expect(refreshStatus(s)).toEqual(s);
  });
});
