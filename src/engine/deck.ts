// 統御點數與牌組合法性驗證
import type { Loadout } from './types';
import { COMMAND_CAP, SPELL_DECK_SIZE, collectionLimit, getCard, isSpellCard, isUnitCard } from './cards';
import { SLOT_KEYS } from './game';

export const STARTER_COLLECTION: Record<string, number> = {
  s_frost: 2, s_fog: 1, s_clear: 2, s_aegis: 2, s_gale: 1, s_pyre: 1, s_gambit: 1,
};
export const STARTER_GOLD = 150;

export function dominionUsed(unitSlots: Loadout['unitSlots']): number {
  let n = 0;
  for (const id of Object.values(unitSlots)) {
    if (!id) continue;
    const c = getCard(id);
    if (isUnitCard(c)) n += c.dominion;
  }
  return n;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

/** 兵種編隊驗證；collection 省略時不檢查收藏張數 */
export function validateUnitSlots(
  unitSlots: Loadout['unitSlots'],
  collection?: Record<string, number>,
): ValidationResult {
  const errors: string[] = [];
  const counts: Record<string, number> = {};
  for (const key of Object.keys(unitSlots)) {
    if (!SLOT_KEYS.includes(key)) errors.push(`未知槽位：${key}`);
  }
  for (const key of SLOT_KEYS) {
    const id = unitSlots[key];
    if (!id) continue;
    let card;
    try {
      card = getCard(id);
    } catch {
      errors.push(`未知卡牌：${id}`);
      continue;
    }
    if (!isUnitCard(card)) {
      errors.push(`${id} 不是兵種卡`);
      continue;
    }
    if (card.slot !== key.split('_')[0]) errors.push(`${id} 不可裝備於槽位 ${key}`);
    counts[id] = (counts[id] ?? 0) + 1;
  }
  for (const [id, n] of Object.entries(counts)) {
    if (n > collectionLimit(id)) errors.push(`${id} 裝備數 ${n} 超過上限 ${collectionLimit(id)}`);
    if (collection && n > (collection[id] ?? 0)) errors.push(`${id} 裝備數 ${n} 超過收藏 ${collection[id] ?? 0}`);
  }
  const used = dominionUsed(unitSlots);
  if (used > COMMAND_CAP) errors.push(`統御點數 ${used} 超過上限 ${COMMAND_CAP}`);
  return { ok: errors.length === 0, errors };
}

/** 魔法牌組驗證：固定 10 張；普通／稀有同名 ≤2；傳說 ≤1；不超過收藏 */
export function validateSpellDeck(deck: string[], collection?: Record<string, number>): ValidationResult {
  const errors: string[] = [];
  if (deck.length !== SPELL_DECK_SIZE) errors.push(`魔法牌組必須剛好 ${SPELL_DECK_SIZE} 張（目前 ${deck.length}）`);
  const counts: Record<string, number> = {};
  for (const id of deck) {
    let card;
    try {
      card = getCard(id);
    } catch {
      errors.push(`未知卡牌：${id}`);
      continue;
    }
    if (!isSpellCard(card)) {
      errors.push(`${id} 不是魔法／天氣卡`);
      continue;
    }
    counts[id] = (counts[id] ?? 0) + 1;
  }
  for (const [id, n] of Object.entries(counts)) {
    const lim = getCard(id).rarity === 'legendary' ? 1 : 2;
    if (n > lim) errors.push(`${id} 同名上限 ${lim} 張（目前 ${n}）`);
    if (collection && n > (collection[id] ?? 0)) errors.push(`${id} 超過收藏 ${collection[id] ?? 0}`);
  }
  return { ok: errors.length === 0, errors };
}

export function validateLoadout(l: Loadout, collection?: Record<string, number>): ValidationResult {
  const a = validateUnitSlots(l.unitSlots, collection);
  const b = validateSpellDeck(l.spellDeck, collection);
  return { ok: a.ok && b.ok, errors: [...a.errors, ...b.errors] };
}

/** 一鍵補齊預設牌組：保留合法的既有卡，再依序從收藏補滿 10 張 */
export function autoFillSpellDeck(current: string[], collection: Record<string, number>): string[] {
  const deck: string[] = [];
  const used: Record<string, number> = {};
  const canAdd = (id: string) => {
    const c = getCard(id);
    if (!isSpellCard(c)) return false;
    const lim = Math.min(c.rarity === 'legendary' ? 1 : 2, collection[id] ?? 0);
    return (used[id] ?? 0) < lim;
  };
  const add = (id: string) => {
    deck.push(id);
    used[id] = (used[id] ?? 0) + 1;
  };
  for (const id of current) if (deck.length < SPELL_DECK_SIZE && canAdd(id)) add(id);
  const order = [...Object.keys(STARTER_COLLECTION), ...Object.keys(collection)];
  for (let pass = 0; pass < 2 && deck.length < SPELL_DECK_SIZE; pass++) {
    for (const id of order) if (deck.length < SPELL_DECK_SIZE && canAdd(id)) add(id);
  }
  return deck;
}

export function defaultSpellDeck(): string[] {
  return autoFillSpellDeck([], STARTER_COLLECTION);
}
