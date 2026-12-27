import { describe, it, expect } from 'vitest';
import { CORRUPT_KEY, SAVE_KEY, defaultSave, loadSave, memoryStorage, migrate, sanitize, withV2Settings, writeSave } from '../../src/storage/saveStore';
import { validateLoadout } from '../../src/engine/deck';

describe('存檔 ashen_crown_save_v1', () => {
  it('無存檔 → 預設（150 金幣、起始 10 張牌組、16 槽全標準）', () => {
    const r = loadSave(memoryStorage());
    expect(r.status).toBe('fresh');
    expect(r.save.version).toBe(1);
    expect(r.save.gold).toBe(150);
    expect(r.save.activeLoadout.spellDeck).toHaveLength(10);
    expect(Object.keys(r.save.activeLoadout.unitSlots)).toHaveLength(16);
    expect(validateLoadout(r.save.activeLoadout, r.save.collection).ok).toBe(true);
  });
  it('寫入後讀回相同（含版本欄位）', () => {
    const st = memoryStorage();
    const s = defaultSave();
    s.gold = 321;
    s.collection.u_vanguard = 2;
    s.defeatedOpponents = ['baren'];
    s.pityCounter = 3;
    s.settings = { quality: 'eco', muted: true };
    expect(writeSave(st, s)).toBe(true);
    expect(JSON.parse(st.getItem(SAVE_KEY)!).version).toBe(1);
    const r = loadSave(st, () => 'en');
    expect(r.status).toBe('ok');
    // v2：載入時補齊 settings.locale（偵測值）與 animationSpeed（normal）
    expect(r.save).toEqual({ ...s, settings: { ...s.settings, locale: 'en', animationSpeed: 'normal' } });
  });
  it('JSON 損毀 → 安全回退預設並備份原文', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, '{"version":1,"gold":');
    const r = loadSave(st, () => 'en');
    expect(r.status).toBe('corrupt');
    expect(r.save).toEqual(withV2Settings(defaultSave(), () => 'en'));
    expect(st.getItem(CORRUPT_KEY)).toBe('{"version":1,"gold":');
  });
  it('非物件（陣列、數字、null）視為損毀', () => {
    for (const bad of ['[]', '42', 'null', '"x"']) {
      const st = memoryStorage();
      st.setItem(SAVE_KEY, bad);
      expect(loadSave(st).status).toBe('corrupt');
    }
  });
  it('欄位型別錯誤逐欄修復：負金幣、未知卡、超上限、保底值越界、未知對手、錯誤設定', () => {
    const fixed = sanitize({
      version: 1, gold: -50, collection: { u_gryphon: 99, zzz: 3, s_frost: 'x' }, pityCounter: 99,
      defeatedOpponents: ['baren', 'nobody', 5, 'baren'], settings: { quality: 'ultra', muted: 'yes' },
      activeLoadout: { unitSlots: { pawn_a: 'u_gryphon' }, spellDeck: ['s_frost'] },
    });
    expect(fixed.gold).toBe(0);
    expect(fixed.collection.u_gryphon).toBe(2);
    expect(fixed.collection.zzz).toBeUndefined();
    expect(fixed.pityCounter).toBe(5);
    expect(fixed.defeatedOpponents).toEqual(['baren']);
    expect(fixed.settings).toEqual({ quality: 'high', muted: false }); // locale／animationSpeed 由 loadSave 補齊
    expect(fixed.activeLoadout.unitSlots.pawn_a).toBeNull(); // 槽位型別錯誤 → 重置
  });
  it('編隊不合法（統御超限／超過收藏）→ 重置為標準陣容；牌組自動補齊為 10 張合法牌', () => {
    const s = sanitize({
      version: 1, gold: 10,
      collection: { u_necromancer: 1, u_matriarch: 1, u_sovereign: 1, u_golem: 2, u_pikeman: 4, s_frost: 2 },
      activeLoadout: {
        unitSlots: { rook_a: 'u_necromancer', queen_d: 'u_matriarch', king_e: 'u_sovereign', rook_h: 'u_golem', pawn_a: 'u_pikeman', pawn_b: 'u_pikeman' },
        spellDeck: ['s_frost'],
      },
    });
    expect(Object.values(s.activeLoadout.unitSlots).every((x) => x === null)).toBe(true);
    expect(s.activeLoadout.spellDeck.length).toBeLessThanOrEqual(10);
    const r = validateLoadout(s.activeLoadout, s.collection);
    expect(r.errors.filter((e) => e.key === 'deck.err.dominion')).toEqual([]);
  });
  it('收藏為空時回退起始收藏，確保一定有牌可打', () => {
    expect(Object.keys(sanitize({ version: 1, collection: {} }).collection).length).toBeGreaterThan(0);
    expect(sanitize({ version: 1 }).activeLoadout.spellDeck).toHaveLength(10);
  });
  it('遷移：v0（舊欄位名）→ v1', () => {
    const m = migrate({ coins: 400, cards: { s_frost: 2 }, beaten: ['baren'] })!;
    expect(m.version).toBe(1);
    const st = memoryStorage();
    st.setItem(SAVE_KEY, JSON.stringify({ coins: 400, cards: { s_frost: 2, s_gale: 1 }, deck: ['s_frost', 's_frost', 's_gale'], beaten: ['baren'] }));
    const r = loadSave(st);
    expect(r.status).toBe('repaired');
    expect(r.save.version).toBe(1);
    expect(r.save.gold).toBe(400);
    expect(r.save.defeatedOpponents).toEqual(['baren']);
    expect(r.save.collection.s_frost).toBe(2);
    expect(r.save.collection.s_gale).toBe(1);
  });
  it('更新版本（version > 1）不嘗試讀取、不覆寫、回傳預設', () => {
    const st = memoryStorage();
    const text = JSON.stringify({ version: 2, gold: 9999 });
    st.setItem(SAVE_KEY, text);
    const r = loadSave(st);
    expect(r.status).toBe('future');
    expect(r.save.gold).toBe(150);
    expect(st.getItem(SAVE_KEY)).toBe(text);
  });
  it('儲存空間拋錯（配額／私密模式）時不崩潰', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => undefined };
    expect(loadSave(bad).status).toBe('fresh');
    expect(writeSave(bad, defaultSave())).toBe(false);
  });
});
