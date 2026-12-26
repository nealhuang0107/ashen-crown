import { describe, it, expect } from 'vitest';
import { build } from './helpers';
import { playSpell } from '../../src/engine/game';
import { terminalScore } from '../../src/engine/ai';
import { legalMoves } from '../../src/engine/rules';

// QA BUG-01：黑方冰霜 turnsLeft=1，下個黑方 Start Phase 到期後 a5 的車即可攻擊 a1
const spec = ['wk@a1', 'br@b8', 'br@a5', 'bk@h8'];
const weather = { C: { type: 'frost' as const, turnsLeft: 1, caster: 'b' as const } };

describe('[BUG-01] 對手天氣即將到期：將死判定必須一致', () => {
  it('情境 A：refreshStatus（無牌）判將死、黑勝，不是逼和', () => {
    const s = build(spec, { weather, hand: { w: [] } });
    expect(legalMoves(s)).toEqual([]);
    expect(s.status).toBe('checkmate');
    expect(s.winner).toBe('b');
  });
  it('情境 B：施放無法解圍的酒館密謀 → playSpell 同樣判將死、黑勝', () => {
    const s = build(spec, { weather, hand: { w: ['s_snare', 's_gambit'] }, deck: { w: ['s_fog'] } });
    expect(s.status).toBe('playing');
    expect(s.rescueAvailable).toBe(true);
    const r = playSpell(s, { cardId: 's_gambit', target: {} });
    expect(r.status).toBe('checkmate');
    expect(r.winner).toBe('b');
  });
  it('AI 終局評估：此局面為被將死（-MATE），不是和局 0 分', () => {
    const s = build(spec, { weather, hand: { w: [] }, refresh: false });
    expect(terminalScore(s, 3)).toBeLessThan(-90000);
  });
  it('對照：天氣還有 2 回合（下回合不會到期）時冰霜仍壓制 a5 的車，白王有合法步，對局繼續', () => {
    const s = build(spec, { weather: { C: { type: 'frost', turnsLeft: 2, caster: 'b' } }, hand: { w: [] } });
    expect(s.status).toBe('playing');
    expect(legalMoves(s).length).toBeGreaterThan(0);
  });
});
