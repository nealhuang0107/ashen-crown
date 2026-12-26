import type { PieceType, Rarity, SlotType, WeatherType } from './types';

export interface UnitCard {
  kind: 'unit';
  id: string;
  nameZh: string;
  nameEn: string;
  slot: SlotType;
  rarity: Rarity;
  dominion: number;
  startsWithArmor: boolean;
  desc: string;
}
export interface SpellCard {
  kind: 'spell' | 'weather';
  id: string;
  nameZh: string;
  nameEn: string;
  rarity: Rarity;
  mana: number;
  weather?: WeatherType;
  desc: string;
}
export type Card = UnitCard | SpellCard;

const u = (
  id: string, nameZh: string, nameEn: string, slot: SlotType, rarity: Rarity, dominion: number,
  startsWithArmor: boolean, desc: string,
): UnitCard => ({ kind: 'unit', id, nameZh, nameEn, slot, rarity, dominion, startsWithArmor, desc });
const s = (
  id: string, nameZh: string, nameEn: string, kind: 'spell' | 'weather', rarity: Rarity, mana: number,
  desc: string, weather?: WeatherType,
): SpellCard => ({ kind, id, nameZh, nameEn, rarity, mana, desc, weather });

export const UNIT_CARDS: UnitCard[] = [
  u('u_vanguard', '重甲盾兵', 'Ironclad Vanguard', 'pawn', 'common', 1, true, '標準士兵走法；開局自帶 1 層護甲。'),
  u('u_pikeman', '狂熱長矛手', 'Pike Zealot', 'pawn', 'rare', 2, false, '額外可向前直吃 1 格敵棋。'),
  u('u_assassin', '幽影刺客', 'Shade Assassin', 'knight', 'common', 3, false, '騎士走法，額外可向斜前左右 1 格空格移動。'),
  u('u_gryphon', '獅鷲突騎', 'Gryphon Lancer', 'knight', 'rare', 4, false, '每次成功吃子後獲得 1 層護甲。'),
  u('u_ranger', '荒原獵手', 'Mire Ranger', 'bishop', 'rare', 3, false, '可遠程射擊直線剛好 2 格外的敵方非王棋子。'),
  u('u_arcanist', '黑曜術士', 'Obsidian Arcanist', 'bishop', 'rare', 4, false, '每吃 1 顆敵棋回復 2 魔力並抽 1 張牌。'),
  u('u_golem', '攻城石魔', 'Siege Golem', 'rook', 'rare', 4, true, '直線最遠 4 格；自帶護甲；免疫刺骨冰霜。'),
  u('u_necromancer', '死靈法師', 'Crypt Necromancer', 'rook', 'legendary', 5, false, '吃非士兵棋子時於相鄰空格召喚士兵（每局最多 2 次）。'),
  u('u_matriarch', '血月女爵', 'Crimson Matriarch', 'queen', 'legendary', 6, false, '光環：相鄰己方士兵視為持有護甲。'),
  u('u_sovereign', '灰燼領主', 'Ashen Sovereign', 'king', 'legendary', 3, true, '不滅護甲：護甲尚存期間免疫將死。'),
];

export const SPELL_CARDS: SpellCard[] = [
  s('s_frost', '刺骨冰霜', 'Biting Frost', 'weather', 'common', 2, '戰區內棋子最大移動距離降為 1 格。', 'frost'),
  s('s_fog', '蔽日濃霧', 'Impenetrable Fog', 'weather', 'common', 2, '經過戰區的滑行與遠程最遠 2 格。', 'fog'),
  s('s_rain', '傾盆大雨', 'Torrential Rain', 'weather', 'common', 2, '戰區內特殊兵種技能失效。', 'rain'),
  s('s_clear', '晴空萬里', 'Clear Skies', 'spell', 'common', 1, '清除全場天氣並抽 1 張牌。'),
  s('s_aegis', '護壁印記', 'Aegis Sign', 'spell', 'common', 2, '賦予己方非王無護甲棋子 1 層護甲。'),
  s('s_gale', '衝擊印記', 'Gale Sign', 'spell', 'common', 2, '將敵方非王棋子往敵方底線方向擊退 1 格。'),
  s('s_snare', '束縛印記', 'Snare Sign', 'spell', 'rare', 2, '敵方非王棋子下 1 個對手回合無法行動。'),
  s('s_pyre', '烈焰焚燒', 'Pyre', 'spell', 'common', 3, '摧毀敵方士兵類棋子（限定列範圍；護甲抵擋）。'),
  s('s_scorch', '焦土審判', 'Scorch', 'spell', 'legendary', 5, '摧毀敵方階級最高的非王棋子（護甲抵擋）。'),
  s('s_warhorn', '戰爭號角', 'Warhorn', 'spell', 'rare', 3, '己方非王棋子獲得護甲，本回合無視冰霜與濃霧。'),
  s('s_swap', '暗影換位', 'Shadow Swap', 'spell', 'rare', 3, '交換 2 顆己方非王棋子位置。'),
  s('s_gambit', '酒館密謀', 'Tavern Gambit', 'spell', 'common', 1, '抽 2 張牌。'),
];

export const ALL_CARDS: Card[] = [...UNIT_CARDS, ...SPELL_CARDS];
export const CARD_BY_ID: Record<string, Card> = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c]));

export const SLOT_PIECE_TYPE: Record<SlotType, PieceType> = {
  pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k',
};

export function getCard(id: string): Card {
  const c = CARD_BY_ID[id];
  if (!c) throw new Error(`未知卡牌：${id}`);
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
