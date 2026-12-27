import type { PieceType, Rarity, SlotType, WeatherType } from './types';

export interface UnitCard {
  kind: 'unit';
  id: string;
  slot: SlotType;
  rarity: Rarity;
  dominion: number;
  startsWithArmor: boolean;
}
export interface SpellCard {
  kind: 'spell' | 'weather';
  id: string;
  rarity: Rarity;
  mana: number;
  weather?: WeatherType;
}
export type Card = UnitCard | SpellCard;

// 顯示名稱與效果說明不在引擎內：以 id 對應 i18n 字典 cards.<id>.name / cards.<id>.desc
const u = (
  id: string, slot: SlotType, rarity: Rarity, dominion: number, startsWithArmor: boolean,
): UnitCard => ({ kind: 'unit', id, slot, rarity, dominion, startsWithArmor });
const s = (
  id: string, kind: 'spell' | 'weather', rarity: Rarity, mana: number, weather?: WeatherType,
): SpellCard => ({ kind, id, rarity, mana, weather });

export const UNIT_CARDS: UnitCard[] = [
  u('u_vanguard', 'pawn', 'common', 1, true),
  u('u_pikeman', 'pawn', 'rare', 2, false),
  u('u_assassin', 'knight', 'common', 3, false),
  u('u_gryphon', 'knight', 'rare', 4, false),
  u('u_ranger', 'bishop', 'rare', 3, false),
  u('u_arcanist', 'bishop', 'rare', 4, false),
  u('u_golem', 'rook', 'rare', 4, true),
  u('u_necromancer', 'rook', 'legendary', 5, false),
  u('u_matriarch', 'queen', 'legendary', 6, false),
  u('u_sovereign', 'king', 'legendary', 3, true),
];

export const SPELL_CARDS: SpellCard[] = [
  s('s_frost', 'weather', 'common', 2, 'frost'),
  s('s_fog', 'weather', 'common', 2, 'fog'),
  s('s_rain', 'weather', 'common', 2, 'rain'),
  s('s_clear', 'spell', 'common', 1),
  s('s_aegis', 'spell', 'common', 2),
  s('s_gale', 'spell', 'common', 2),
  s('s_snare', 'spell', 'rare', 2),
  s('s_pyre', 'spell', 'common', 3),
  s('s_scorch', 'spell', 'legendary', 5),
  s('s_warhorn', 'spell', 'rare', 3),
  s('s_swap', 'spell', 'rare', 3),
  s('s_gambit', 'spell', 'common', 1),
];

export const ALL_CARDS: Card[] = [...UNIT_CARDS, ...SPELL_CARDS];
export const CARD_BY_ID: Record<string, Card> = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c]));

export const SLOT_PIECE_TYPE: Record<SlotType, PieceType> = {
  pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k',
};

export function getCard(id: string): Card {
  const c = CARD_BY_ID[id];
  if (!c) throw new Error(`Unknown card: ${id}`);
  return c;
}
export const isUnitCard = (c: Card): c is UnitCard => c.kind === 'unit';
export const isSpellCard = (c: Card): c is SpellCard => c.kind !== 'unit';

/** 收藏張數上限（§5.3）：傳說 1、士兵系 4、其餘非傳說 2 */
export function collectionLimit(cardId: string): number {
  const c = getCard(cardId);
  if (c.rarity === 'legendary') return 1;
  if (c.kind === 'unit' && c.slot === 'pawn') return 4;
  return 2;
}

export const REFUND_GOLD: Record<Rarity, number> = { common: 20, rare: 35, legendary: 60 };
export const MAX_MANA = 6;
export const HAND_LIMIT = 5;
export const COMMAND_CAP = 20;
export const SPELL_DECK_SIZE = 10;
