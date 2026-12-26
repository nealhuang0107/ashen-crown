// localStorage 版本化存檔（v1）：遷移、驗證修復、損毀安全回退
import { ALL_CARDS, collectionLimit, getCard, isSpellCard, isUnitCard } from '../engine/cards';
import { STARTER_COLLECTION, STARTER_GOLD, autoFillSpellDeck, validateUnitSlots } from '../engine/deck';
import { OPPONENTS } from '../engine/opponents';
import { SLOT_KEYS } from '../engine/game';

export const SAVE_KEY = 'ashen_crown_save_v1';
export const CORRUPT_KEY = 'ashen_crown_save_v1_corrupt';
export const SAVE_VERSION = 1;

export interface SaveData {
  version: 1;
  gold: number;
  collection: Record<string, number>;
  activeLoadout: { unitSlots: Record<string, string | null>; spellDeck: string[] };
  defeatedOpponents: string[];
  pityCounter: number;
  settings: { quality: 'high' | 'eco'; muted: boolean };
}

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

export function defaultSave(): SaveData {
  const collection = { ...STARTER_COLLECTION };
  return {
    version: 1,
    gold: STARTER_GOLD,
    collection,
    activeLoadout: {
      unitSlots: Object.fromEntries(SLOT_KEYS.map((k) => [k, null])),
      spellDeck: autoFillSpellDeck([], collection),
    },
    defeatedOpponents: [],
    pityCounter: 0,
    settings: { quality: 'high', muted: false },
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const nonNegInt = (x: unknown, fallback: number, max = 1_000_000) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(0, Math.floor(x))) : fallback;

/** 遷移：舊版／缺欄位 → v1 形狀。回傳 null 表示無法辨識（交由呼叫端回退預設）。 */
export function migrate(raw: unknown): Record<string, unknown> | null {
  if (!isObj(raw)) return null;
  const v = raw.version;
  if (v === 1) return raw;
  if (v === undefined || v === 0) {
    // v0（開發期草稿）：欄位名稱為 coins / cards / deck / beaten
    return {
      ...raw,
      version: 1,
      gold: raw.gold ?? raw.coins,
      collection: raw.collection ?? raw.cards,
      activeLoadout: raw.activeLoadout ?? (raw.deck ? { unitSlots: {}, spellDeck: raw.deck } : undefined),
      defeatedOpponents: raw.defeatedOpponents ?? raw.beaten,
    };
  }
  return null; // 未知（更新版本）存檔：不嘗試讀取，避免覆寫
}

/** 逐欄位驗證修復，永遠回傳合法 SaveData */
export function sanitize(input: Record<string, unknown>): SaveData {
  const d = defaultSave();
  const out = defaultSave();
  out.gold = nonNegInt(input.gold, d.gold);
  if (isObj(input.collection)) {
    const col: Record<string, number> = {};
    for (const [id, n] of Object.entries(input.collection)) {
      if (!ALL_CARDS.some((c) => c.id === id)) continue;
      const k = nonNegInt(n, 0);
      if (k > 0) col[id] = Math.min(k, collectionLimit(id));
    }
    out.collection = col;
  }
  // 對 STARTER_COLLECTION 逐項取 max：玩家永遠至少擁有起始 10 張魔法卡，牌組修復後必為合法 10 張
  for (const [id, n] of Object.entries(STARTER_COLLECTION)) out.collection[id] = Math.max(out.collection[id] ?? 0, n);
  const lo = isObj(input.activeLoadout) ? input.activeLoadout : {};
  const slots: Record<string, string | null> = Object.fromEntries(SLOT_KEYS.map((k) => [k, null]));
  if (isObj(lo.unitSlots)) {
    for (const k of SLOT_KEYS) {
      const id = (lo.unitSlots as Record<string, unknown>)[k];
      if (typeof id === 'string') {
        try {
          if (isUnitCard(getCard(id))) slots[k] = id;
        } catch {
          /* 未知卡牌：視為標準 */
        }
      }
    }
  }
  // 編隊不合法（統御超限、槽位錯誤、超過收藏）則重置為標準陣容
  out.activeLoadout.unitSlots = validateUnitSlots(slots, out.collection).ok ? slots : d.activeLoadout.unitSlots;
  const deck = Array.isArray(lo.spellDeck) ? lo.spellDeck.filter((x): x is string => typeof x === 'string') : [];
  out.activeLoadout.spellDeck = autoFillSpellDeck(
    deck.filter((id) => { try { return isSpellCard(getCard(id)); } catch { return false; } }),
    out.collection,
  );
  out.defeatedOpponents = Array.isArray(input.defeatedOpponents)
    ? [...new Set(input.defeatedOpponents.filter((x): x is string => typeof x === 'string' && OPPONENTS.some((o) => o.id === x)))]
    : [];
  out.pityCounter = nonNegInt(input.pityCounter, 0, 5);
  if (isObj(input.settings)) {
    out.settings = {
      quality: input.settings.quality === 'eco' ? 'eco' : 'high',
      muted: input.settings.muted === true,
    };
  }
  return out;
}

export interface LoadResult {
  save: SaveData;
  /** 'ok' | 'fresh' | 'repaired'（欄位修復或遷移）| 'corrupt'（JSON 損毀，已備份並重置）| 'future'（版本過新，不覆寫） */
  status: 'ok' | 'fresh' | 'repaired' | 'corrupt' | 'future';
}

export function loadSave(storage: StorageLike): LoadResult {
  let text: string | null;
  try {
    text = storage.getItem(SAVE_KEY);
  } catch {
    return { save: defaultSave(), status: 'fresh' };
  }
  if (text === null) return { save: defaultSave(), status: 'fresh' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    safeSet(storage, CORRUPT_KEY, text);
    return { save: defaultSave(), status: 'corrupt' };
  }
  const migrated = migrate(raw);
  if (!migrated) {
    if (isObj(raw) && typeof raw.version === 'number' && raw.version > SAVE_VERSION) return { save: defaultSave(), status: 'future' };
    safeSet(storage, CORRUPT_KEY, text);
    return { save: defaultSave(), status: 'corrupt' };
  }
  const save = sanitize(migrated);
  const same = JSON.stringify(save) === JSON.stringify(migrated);
  return { save, status: same ? 'ok' : 'repaired' };
}

function safeSet(storage: StorageLike, k: string, v: string): boolean {
  try {
    storage.setItem(k, v);
    return true;
  } catch {
    return false;
  }
}

export function writeSave(storage: StorageLike, save: SaveData): boolean {
  return safeSet(storage, SAVE_KEY, JSON.stringify(save));
}

export function getDefaultStorage(): StorageLike {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* Safari 私密模式等 */
  }
  return memoryStorage();
}
