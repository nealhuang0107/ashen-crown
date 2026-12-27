// i18n 型別（零依賴：引擎、store、UI 皆可 import）
export const LOCALES = ['en', 'zh-TW', 'ja', 'ko', 'vi'] as const;
export type LocaleCode = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: LocaleCode = 'en';

/** 選單固定顯示原語（完整名稱與縮寫） */
export const LOCALE_NAMES: Record<LocaleCode, { full: string; short: string }> = {
  en: { full: 'English', short: 'EN' },
  'zh-TW': { full: '繁體中文', short: '繁中' },
  ja: { full: '日本語', short: '日本語' },
  ko: { full: '한국어', short: '한국어' },
  vi: { full: 'Tiếng Việt', short: 'VI' },
};

/**
 * 結構化訊息：只保存 key 與參數，絕不保存已翻譯文字。
 * params 僅存 ID（卡牌／對手／天氣／槽位…）、座標字串或數值；
 * 名稱為 card／opponent／weather／slot／tier／zone／rarity／kind／opponentTitle 的參數，會在 t() 內依語系解析成譯名。
 */
export interface I18nMsg {
  key: string;
  params?: Record<string, string | number>;
}

export const msg = (key: string, params?: Record<string, string | number>): I18nMsg => (params ? { key, params } : { key });
