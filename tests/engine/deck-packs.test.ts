import { describe, it, expect } from 'vitest';
import {
  STARTER_COLLECTION, STARTER_GOLD, autoFillSpellDeck, defaultSpellDeck, dominionUsed, validateLoadout, validateSpellDeck,
  validateUnitSlots,
} from '../../src/engine/deck';
import { openPack, PACK_PRICE } from '../../src/engine/packs';
import { ALL_CARDS, UNIT_CARDS, SPELL_CARDS } from '../../src/engine/cards';
import { createRng } from '../../src/engine/rng';
import { OPPONENTS } from '../../src/engine/opponents';
import { SLOT_KEYS, emptyLoadout } from '../../src/engine/game';

const units = (m: Record<string, string>) => ({ ...emptyLoadout([]).unitSlots, ...m });
const FULL: Record<string, number> = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c.rarity === 'legendary' ? 1 : c.id === 'u_vanguard' || c.id === 'u_pikeman' ? 4 : 2]));

describe('卡池', () => {
  it('22 張：10 特殊兵種 + 12 魔法／天氣；普通 10、稀有 8、傳說 4', () => {
    expect(UNIT_CARDS).toHaveLength(10);
    expect(SPELL_CARDS).toHaveLength(12);
    const n = (r: string) => ALL_CARDS.filter((c) => c.rarity === r).length;
    expect([n('common'), n('rare'), n('legendary')]).toEqual([10, 8, 4]);
  });
});

describe('統御點數與兵種編隊', () => {
  it('合計 20 點可存；21 點阻擋', () => {
    // 5(necro)+6(matriarch)+3(sovereign)+4(golem)+2(pikeman) = 20
    const ok = units({ rook_a: 'u_necromancer', queen_d: 'u_matriarch', king_e: 'u_sovereign', rook_h: 'u_golem', pawn_a: 'u_pikeman' });
    expect(dominionUsed(ok)).toBe(20);
    expect(validateUnitSlots(ok, FULL).ok).toBe(true);
    const over = units({ ...ok, pawn_b: 'u_vanguard' });
    expect(dominionUsed(over)).toBe(21);
    const r = validateUnitSlots(over, FULL);
    expect(r.ok).toBe(false);
    expect(r.errors.map((e) => e.key)).toContain('deck.err.dominion');
  });
  it('槽位類型必須相符', () => {
    expect(validateUnitSlots(units({ pawn_a: 'u_gryphon' })).ok).toBe(false);
    expect(validateUnitSlots(units({ knight_b: 'u_gryphon' })).ok).toBe(true);
    expect(validateUnitSlots(units({ queen_d: 'u_sovereign' })).ok).toBe(false);
  });
  it('不可超過實際收藏；非傳說騎士／主教／城堡系最多 2 張；士兵系最多 4 張', () => {
    expect(validateUnitSlots(units({ pawn_a: 'u_vanguard', pawn_b: 'u_vanguard' }), { u_vanguard: 1 }).ok).toBe(false);
    expect(validateUnitSlots(units({ knight_b: 'u_gryphon', knight_g: 'u_gryphon' }), { u_gryphon: 2 }).ok).toBe(true);
    expect(validateUnitSlots(units({ pawn_a: 'u_vanguard', pawn_b: 'u_vanguard', pawn_c: 'u_vanguard', pawn_d: 'u_vanguard', pawn_e: 'u_vanguard' })).ok).toBe(false);
    expect(validateUnitSlots(units({ pawn_a: 'u_vanguard', pawn_b: 'u_vanguard', pawn_c: 'u_vanguard', pawn_d: 'u_vanguard' }), { u_vanguard: 4 }).ok).toBe(true);
  });
  it('傳說兵種全編隊最多 1 張（槽位限制外，亦受收藏上限 1）', () => {
    expect(validateUnitSlots(units({ rook_a: 'u_necromancer', rook_h: 'u_necromancer' }), { u_necromancer: 1 }).ok).toBe(false);
    expect(validateUnitSlots(units({ rook_a: 'u_necromancer', rook_h: 'u_necromancer' })).ok).toBe(false);
  });
  it('預設 16 槽全標準、統御 0', () => {
    expect(SLOT_KEYS).toHaveLength(16);
    expect(dominionUsed(emptyLoadout([]).unitSlots)).toBe(0);
  });
});

describe('魔法牌組（固定 10 張）', () => {
  it('9 或 11 張阻擋', () => {
    expect(validateSpellDeck(defaultSpellDeck().slice(0, 9), STARTER_COLLECTION).ok).toBe(false);
    expect(validateSpellDeck([...defaultSpellDeck(), 's_gale'], FULL).ok).toBe(false);
  });
  it('普通／稀有同名最多 2；傳說最多 1；不超過收藏', () => {
    const base = ['s_frost', 's_fog', 's_clear', 's_aegis', 's_gale', 's_pyre', 's_gambit'];
    expect(validateSpellDeck([...base, 's_frost', 's_frost', 's_fog'], FULL).ok).toBe(false);
    expect(validateSpellDeck([...base, 's_scorch', 's_scorch', 's_snare'], FULL).ok).toBe(false);
    expect(validateSpellDeck([...base, 's_scorch', 's_snare', 's_snare'], FULL).ok).toBe(true);
    expect(validateSpellDeck([...base, 's_frost', 's_fog', 's_clear'], { ...FULL, s_frost: 1 }).ok).toBe(false);
  });
  it('不可放入兵種卡', () => {
    expect(validateSpellDeck([...defaultSpellDeck().slice(0, 9), 'u_vanguard']).ok).toBe(false);
  });
  it('新手初始牌組（§5.1）合法：冰霜×2、濃霧×1、晴空×2、護壁×2、衝擊×1、烈焰×1、密謀×1', () => {
    const d = defaultSpellDeck();
    expect(d).toHaveLength(10);
    expect(validateSpellDeck(d, STARTER_COLLECTION).ok).toBe(true);
    expect(d.filter((x) => x === 's_frost')).toHaveLength(2);
    expect(STARTER_GOLD).toBe(150);
  });
  it('一鍵補齊：保留合法卡並補滿 10 張，結果合法', () => {
    const d = autoFillSpellDeck(['s_frost', 's_scorch', 's_frost', 's_frost'], STARTER_COLLECTION);
    expect(d).toHaveLength(10);
    expect(d.filter((x) => x === 's_frost')).toHaveLength(2);
    expect(d).not.toContain('s_scorch');
    expect(validateSpellDeck(d, STARTER_COLLECTION).ok).toBe(true);
    expect(validateSpellDeck(autoFillSpellDeck([], STARTER_COLLECTION), STARTER_COLLECTION).ok).toBe(true);
  });
  it('5 位對手配置皆為合法編隊與牌組', () => {
    expect(OPPONENTS).toHaveLength(5);
    for (const o of OPPONENTS) {
      expect(validateLoadout(o.loadout), o.id).toEqual({ ok: true, errors: [] });
      expect(o.depth).toBeGreaterThanOrEqual(1);
      expect(o.depth).toBeLessThanOrEqual(3);
    }
  });
});

describe('酒館抽卡包', () => {
  const rngSeq = (vals: number[]) => {
    let i = 0;
    return () => vals[i++ % vals.length];
  };
  const base = { gold: 1000, collection: {} as Record<string, number>, pityCounter: 0 };

  it('單包 100 金幣、3 張；金幣不足拋錯', () => {
    const r = openPack(base, createRng(1));
    expect(r.cards).toHaveLength(3);
    expect(r.gold).toBe(1000 - PACK_PRICE + r.cards.reduce((a, c) => a + c.refund, 0));
    expect(() => openPack({ ...base, gold: 99 }, createRng(1))).toThrow();
  });
  it('seed 相同結果相同（亂數可注入）', () => {
    expect(openPack(base, createRng(42))).toEqual(openPack(base, createRng(42)));
  });
  it('稀有度權重：第 1/2 張 70/25/5、第 3 張 85/15（大樣本）', () => {
    const rng = createRng(2024);
    const c = { s1: { common: 0, rare: 0, legendary: 0 }, s3: { common: 0, rare: 0, legendary: 0 } };
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const r = openPack({ gold: 1000, collection: {}, pityCounter: 0 }, rng);
      c.s1[r.cards[0].rarity]++;
      c.s3[r.cards[2].rarity]++;
    }
    expect(c.s1.common / N).toBeCloseTo(0.7, 1);
    expect(Math.abs(c.s1.common / N - 0.7)).toBeLessThan(0.015);
    expect(Math.abs(c.s1.rare / N - 0.25)).toBeLessThan(0.015);
    expect(Math.abs(c.s1.legendary / N - 0.05)).toBeLessThan(0.01);
    expect(c.s3.common).toBe(0);
    expect(Math.abs(c.s3.rare / N - 0.85)).toBeLessThan(0.015);
  });
  it('重複卡自動轉換：普通 20／稀有 35／傳說 60；士兵系上限 4、其餘 2、傳說 1', () => {
    // 構造：slot1 → common[0]=u_vanguard，slot2 → rare[0]=u_pikeman，slot3 → rare 85% 取 rare[0]
    const rng = rngSeq([0.0, 0.0, 0.7, 0.0, 0.0, 0.0, 0.0]);
    const r = openPack({ gold: 500, collection: { u_vanguard: 4, u_pikeman: 4 }, pityCounter: 0 }, rng);
    expect(r.cards.map((c) => [c.cardId, c.duplicate, c.refund])).toEqual([
      ['u_vanguard', true, 20], ['u_pikeman', true, 35], ['u_pikeman', true, 35],
    ]);
    expect(r.gold).toBe(500 - 100 + 90);
    expect(r.collection.u_vanguard).toBe(4);
    const r2 = openPack({ gold: 500, collection: { u_vanguard: 3 }, pityCounter: 0 }, rngSeq([0, 0.99, 0.5, 0.0, 0.0]));
    expect(r2.collection.u_vanguard).toBe(4);
    const leg = openPack({ gold: 500, collection: { u_necromancer: 1, u_matriarch: 1, u_sovereign: 1, s_scorch: 1 }, pityCounter: 5 }, rngSeq([0.0, 0.0, 0.0, 0.0, 0.0, 0.0]));
    expect(leg.cards[2].rarity).toBe('legendary');
    expect(leg.cards[2].duplicate).toBe(true);
    expect(leg.cards[2].refund).toBe(60);
  });
  it('傳說保底：第 6 包（pity=5）第 3 張必為尚未擁有的傳說並歸零', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createRng(seed);
      // 強制前兩張非傳說：以 rngSeq 控制 → 使用 rng 前兩張 0.0（普通）
      const r = openPack({ gold: 500, collection: { u_necromancer: 1 }, pityCounter: 5 }, ((): (() => number) => {
        let n = 0;
        return () => (n++ < 4 ? 0.0 : rng());
      })());
      expect(r.cards[2].rarity).toBe('legendary');
      expect(r.cards[2].cardId).not.toBe('u_necromancer');
      expect(r.pityCounter).toBe(0);
      expect(r.pityTriggered).toBe(true);
    }
  });
  it('[v1.2-§3.7-6] 保底包若第 1 或第 2 張提前開出傳說：pity 歸零且第 3 張回歸 85/15', () => {
    // slot1 rarity roll 0.99 → legendary；slot1 pick 0.0；slot2 0.0/0.0；slot3: 0.5 → rare
    const r = openPack({ gold: 500, collection: {}, pityCounter: 5 }, rngSeq([0.99, 0.0, 0.0, 0.0, 0.5, 0.0]));
    expect(r.cards[0].rarity).toBe('legendary');
    expect(r.pityTriggered).toBe(false);
    expect(r.cards[2].rarity).toBe('rare');
    expect(r.pityCounter).toBe(0);
    const r2 = openPack({ gold: 500, collection: {}, pityCounter: 5 }, rngSeq([0.0, 0.0, 0.99, 0.0, 0.5, 0.0]));
    expect(r2.cards[1].rarity).toBe('legendary');
    expect(r2.cards[2].rarity).toBe('rare');
    expect(r2.pityCounter).toBe(0);
  });
  it('[v1.2-§3.7-6] 單包任一張（含第 3 張一般 15%）開出傳說即歸零；未開出則 +1（上限 5）', () => {
    const r = openPack({ gold: 500, collection: {}, pityCounter: 2 }, rngSeq([0.0, 0.0, 0.0, 0.0, 0.9, 0.0]));
    expect(r.cards[2].rarity).toBe('legendary');
    expect(r.pityCounter).toBe(0);
    const n = openPack({ gold: 500, collection: {}, pityCounter: 2 }, rngSeq([0.0, 0.0, 0.0, 0.0, 0.5, 0.0]));
    expect(n.pityCounter).toBe(3);
  });
  it('連續模擬：任意連續 6 包必出現傳說（pityCounter 恆 ≤ 5）', () => {
    const rng = createRng(99);
    let st = { gold: 1_000_000, collection: {} as Record<string, number>, pityCounter: 0 };
    let since = 0;
    for (let i = 0; i < 3000; i++) {
      const r = openPack(st, rng);
      since = r.cards.some((c) => c.rarity === 'legendary') ? 0 : since + 1;
      expect(since).toBeLessThanOrEqual(5);
      expect(r.pityCounter).toBeLessThanOrEqual(5);
      st = { gold: r.gold, collection: r.collection, pityCounter: r.pityCounter };
    }
  });
});
