import { describe, it, expect, beforeEach } from 'vitest';
import { SAVE_KEY, defaultSave, loadSave, memoryStorage, sanitize, withV2Settings, writeSave } from '../../src/storage/saveStore';
import { setStorage, useMetaStore } from '../../src/store/metaStore';
import { getLocale, setLocale } from '../../src/i18n';
import { setAiRunner, timing, useGameStore } from '../../src/store/gameStore';
import { chooseAction } from '../../src/engine/ai';
import { tm } from '../../src/i18n';

/** 以 v1.3 時代的形狀組出存檔（settings 只有 quality／muted，之後依需求附加欄位） */
const v1Legacy = (settings: unknown) => {
  const d = defaultSave();
  d.gold = 777;
  d.collection.u_golem = 1;
  d.defeatedOpponents = ['baren'];
  d.pityCounter = 2;
  return JSON.stringify({ ...d, settings });
};

describe('存檔向後相容（ashen_crown_save_v1，settings.locale 為可選）', () => {
  it('舊版 v1 存檔（無 locale／animationSpeed）照常載入：金幣、卡庫、進度完整保留，並補上偵測語系', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, v1Legacy({ quality: 'eco', muted: true }));
    const r = loadSave(st, () => 'ja');
    expect(r.status).toBe('ok');
    expect(r.save.gold).toBe(777);
    expect(r.save.collection.u_golem).toBe(1);
    expect(r.save.defeatedOpponents).toEqual(['baren']);
    expect(r.save.pityCounter).toBe(2);
    expect(r.save.settings).toEqual({ quality: 'eco', muted: true, locale: 'ja', animationSpeed: 'normal' });
  });
  it('完全沒有 settings 的舊存檔也可載入', () => {
    const st = memoryStorage();
    const o = JSON.parse(v1Legacy({}));
    delete o.settings;
    st.setItem(SAVE_KEY, JSON.stringify(o));
    const r = loadSave(st, () => 'vi');
    expect(r.save.gold).toBe(777);
    expect(r.save.settings.locale).toBe('vi');
  });
  it('合法 locale 與 animationSpeed 原樣保留', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, v1Legacy({ quality: 'high', muted: false, locale: 'ko', animationSpeed: 'fast' }));
    const r = loadSave(st, () => 'en');
    expect(r.status).toBe('ok');
    expect(r.save.settings).toMatchObject({ locale: 'ko', animationSpeed: 'fast' });
  });
  it('非法 locale（fr、zh-CN、數字）一律回退偵測值；非法 animationSpeed 回退 normal', () => {
    for (const bad of ['fr', 'zh-CN', 'EN', '', 5, null]) {
      const st = memoryStorage();
      st.setItem(SAVE_KEY, v1Legacy({ quality: 'high', muted: false, locale: bad, animationSpeed: 'turbo' }));
      const r = loadSave(st, () => 'zh-TW');
      expect(r.save.settings.locale, String(bad)).toBe('zh-TW');
      expect(r.save.settings.animationSpeed).toBe('normal');
    }
  });
  it('損壞修復（其他欄位錯誤）時仍保留合法 locale', () => {
    const st = memoryStorage();
    const o = JSON.parse(v1Legacy({ quality: 'high', muted: false, locale: 'vi', animationSpeed: 'fast' }));
    o.gold = -5;
    o.pityCounter = 99;
    st.setItem(SAVE_KEY, JSON.stringify(o));
    const r = loadSave(st, () => 'en');
    expect(r.status).toBe('repaired');
    expect(r.save.settings.locale).toBe('vi');
    expect(r.save.settings.animationSpeed).toBe('fast');
  });
  it('JSON 損毀 → 重置存檔但語系仍為偵測值', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, '{oops');
    expect(loadSave(st, () => 'ko').save.settings.locale).toBe('ko');
  });
  it('寫回後再讀取：語系持久化，且不改鍵名', () => {
    const st = memoryStorage();
    const s = withV2Settings(defaultSave(), () => 'en');
    s.settings.locale = 'ja';
    writeSave(st, s);
    expect(JSON.parse(st.getItem(SAVE_KEY)!).settings.locale).toBe('ja');
    expect(loadSave(st, () => 'en').save.settings.locale).toBe('ja');
  });
  it('sanitize 只保留合法 locale（非法值由 loadSave 補偵測值）', () => {
    expect(sanitize({ version: 1, settings: { locale: 'fr' } }).settings.locale).toBeUndefined();
    expect(sanitize({ version: 1, settings: { locale: 'ja' } }).settings.locale).toBe('ja');
  });
});

describe('metaStore：語系切換即時生效並持久化', () => {
  let st = memoryStorage();
  beforeEach(() => {
    st = memoryStorage();
    setStorage(st);
  });
  it('setLocale 更新 i18n 與存檔；重新載入後仍是該語系', () => {
    useMetaStore.getState().setLocale('vi');
    expect(getLocale()).toBe('vi');
    expect(JSON.parse(st.getItem(SAVE_KEY)!).settings.locale).toBe('vi');
    setLocale('en');
    setStorage(st); // 模擬重新整理
    expect(getLocale()).toBe('vi');
  });
});

describe('結構化播報：只存 key＋ID／座標／數值，不存譯文；切換語系後完整重譯', () => {
  beforeEach(() => {
    timing.aiSpellBannerMs = 0;
    timing.aiMoveDelayMs = 0;
    setAiRunner(async (state, cfg) => chooseAction(state, { ...cfg, seed: 1 }));
    setStorage(memoryStorage());
    useGameStore.getState().newGame(0, { seed: 3 });
  });
  it('對局開始與走棋的 log 為 { key, params }，params 僅含 ID／座標', () => {
    const log = useGameStore.getState().log!;
    expect(log).toEqual({ key: 'log.vs', params: { opponent: 'baren' } });
    useGameStore.getState().selectSquare(12); // e2
    useGameStore.getState().selectSquare(28); // e4
    const mv = useGameStore.getState().log!;
    expect(mv.key).toBe('log.you.move');
    expect([...JSON.stringify(mv)].every((c) => c.charCodeAt(0) < 128)).toBe(true);
    expect(mv.params).toEqual({ from: 'e2', to: 'e4' });
  });
  it('同一則 log 在不同語系渲染不同文字，且無雙語混雜', () => {
    const log = useGameStore.getState().log!;
    setLocale('en');
    const a = tm(log);
    setLocale('ja');
    const b = tm(log);
    expect(a).toBe('Opponent: Baren, Tavern Veteran');
    expect(b).toBe('対戦相手：酒場の古参兵・バレン');
    setLocale('en');
  });
});
