// 輕量 i18n：字典查詢、插值、自動偵測、即時切換（zustand）。不依賴引擎、場景或主題檔。
import { create } from 'zustand';
import { useCallback } from 'react';
import { DEFAULT_LOCALE, LOCALES, type I18nMsg, type LocaleCode } from './types';
import { en, type MessageKey } from './locales/en';
import { zhTW } from './locales/zh-TW';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { vi } from './locales/vi';

export * from './types';
export type { MessageKey } from './locales/en';

export const DICTS: Record<LocaleCode, Record<MessageKey, string>> = { en, 'zh-TW': zhTW, ja, ko, vi };

export const isLocale = (x: unknown): x is LocaleCode => typeof x === 'string' && (LOCALES as readonly string[]).includes(x);

/** navigator.language → 支援語系（zh*→zh-TW、ja*、ko*、vi*，其餘 en） */
export function detectLocale(lang?: string | null): LocaleCode {
  const l = (lang ?? (typeof navigator !== 'undefined' ? navigator.language : '') ?? '').toLowerCase();
  if (l.startsWith('zh')) return 'zh-TW';
  if (l.startsWith('ja')) return 'ja';
  if (l.startsWith('ko')) return 'ko';
  if (l.startsWith('vi')) return 'vi';
  return DEFAULT_LOCALE;
}

/** 參數名稱 → 字典鍵模板：讓 params 只需存 ID */
const PARAM_KEYS: Record<string, (v: string | number) => string> = {
  card: (v) => `cards.${v}.name`,
  opponent: (v) => `opponents.${v}.name`,
  opponentTitle: (v) => `opponents.${v}.title`,
  weather: (v) => `weather.${v}.name`,
  slot: (v) => `slot.${v}`,
  tier: (v) => `tier.${v}`,
  rarity: (v) => `rarity.${v}`,
  kind: (v) => `card.kind.${v}`,
  piece: (v) => `piece.${v}`,
};
const ZONES = ['A', 'B', 'C', 'D'];

export function translate(locale: LocaleCode, key: string, params?: I18nMsg['params']): string {
  const dict = DICTS[locale] as Record<string, string>;
  const raw = dict[key] ?? (DICTS.en as Record<string, string>)[key];
  if (raw === undefined) return key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => {
    const v = params[name];
    if (v === undefined) return m;
    if (name === 'zone') return typeof v === 'number' ? (ZONES[v] ?? String(v)) : String(v);
    const mk = PARAM_KEYS[name];
    if (mk && typeof v === 'string') return translate(locale, mk(v));
    return String(v);
  });
}

interface LocaleState {
  locale: LocaleCode;
}
export const useLocaleStore = create<LocaleState>(() => ({ locale: detectLocale() }));

export const getLocale = (): LocaleCode => useLocaleStore.getState().locale;

export function setLocale(locale: LocaleCode) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    document.title = translate(locale, 'menu.title');
  }
  if (useLocaleStore.getState().locale !== locale) useLocaleStore.setState({ locale });
}

/** 非 React 情境使用目前語系 */
export const t = (key: string, params?: I18nMsg['params']): string => translate(getLocale(), key, params);
export const tm = (m: I18nMsg): string => translate(getLocale(), m.key, m.params);

/** React hook：語系變動時元件自動重繪 */
export function useT() {
  const locale = useLocaleStore((s) => s.locale);
  const tt = useCallback((key: string, params?: I18nMsg['params']) => translate(locale, key, params), [locale]);
  const ttm = useCallback((m: I18nMsg) => translate(locale, m.key, m.params), [locale]);
  return { t: tt, tm: ttm, locale };
}
