import { describe, it, expect } from 'vitest';
import { sanitize } from '../../src/storage/saveStore';
import { validateLoadout, STARTER_COLLECTION } from '../../src/engine/deck';

describe('[BUG-02] 收藏只剩非魔法卡時，修復後仍須有合法 10 張魔法牌組', () => {
  it('收藏僅 u_gryphon ×1 → 補回起始收藏、牌組 10 張且通過 validateLoadout', () => {
    const s = sanitize({ version: 1, gold: 100, collection: { u_gryphon: 1 }, activeLoadout: { unitSlots: {}, spellDeck: ['s_frost'] } });
    expect(s.activeLoadout.spellDeck).toHaveLength(10);
    expect(validateLoadout(s.activeLoadout, s.collection)).toEqual({ ok: true, errors: [] });
    for (const [id, n] of Object.entries(STARTER_COLLECTION)) expect(s.collection[id]).toBeGreaterThanOrEqual(n);
    expect(s.collection.u_gryphon).toBe(1); // 保留玩家原有的卡
  });
  it('收藏只有部分魔法卡（不足 10 張）→ 逐項補到起始數量，牌組仍合法', () => {
    const s = sanitize({ version: 1, collection: { s_frost: 1, u_golem: 2 }, activeLoadout: { spellDeck: [] } });
    expect(s.collection.s_frost).toBe(2);
    expect(validateLoadout(s.activeLoadout, s.collection).ok).toBe(true);
  });
  it('收藏數量大於起始數量時不被降低', () => {
    const s = sanitize({ version: 1, collection: { s_frost: 2, s_snare: 2, s_scorch: 1 } });
    expect(s.collection.s_snare).toBe(2);
    expect(s.collection.s_scorch).toBe(1);
  });
});
