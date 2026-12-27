// 酒館卡包：權重、傳說保底與重複卡分解
import type { Rarity } from './types';
import { ALL_CARDS, REFUND_GOLD, collectionLimit } from './cards';
import type { Rng } from './rng';

export const PACK_PRICE = 100;
export const PITY_THRESHOLD = 5;

export interface PackCard {
  cardId: string;
  rarity: Rarity;
  duplicate: boolean;
  refund: number;
}
export interface PackResult {
  cards: PackCard[];
  gold: number;
  collection: Record<string, number>;
  pityCounter: number;
  /** 本包第 3 張是否由保底強制 */
  pityTriggered: boolean;
}

const byRarity = (r: Rarity) => ALL_CARDS.filter((c) => c.rarity === r).map((c) => c.id);

function pickRarity(rng: Rng, weights: [number, number, number]): Rarity {
  const x = rng();
  if (x < weights[0]) return 'common';
  if (x < weights[0] + weights[1]) return 'rare';
  return 'legendary';
}
const pick = <T>(arr: T[], rng: Rng): T => arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];

export function openPack(
  input: { gold: number; collection: Record<string, number>; pityCounter: number },
  rng: Rng,
): PackResult {
  if (input.gold < PACK_PRICE) throw new Error('Not enough gold');
  let gold = input.gold - PACK_PRICE;
  const collection = { ...input.collection };
  const pityStart = input.pityCounter;
  let sawLegendary = false;
  let pityTriggered = false;
  const cards: PackCard[] = [];
  for (let slot = 0; slot < 3; slot++) {
    let cardId: string;
    if (slot < 2) {
      const r = pickRarity(rng, [0.7, 0.25, 0.05]);
      cardId = pick(byRarity(r), rng);
    } else if (pityStart >= PITY_THRESHOLD && !sawLegendary) {
      pityTriggered = true;
      const legends = byRarity('legendary');
      const unowned = legends.filter((id) => (collection[id] ?? 0) === 0);
      cardId = pick(unowned.length > 0 ? unowned : legends, rng);
    } else {
      const r = rng() < 0.85 ? 'rare' : 'legendary';
      cardId = pick(byRarity(r), rng);
    }
    const card = ALL_CARDS.find((c) => c.id === cardId)!;
    if (card.rarity === 'legendary') sawLegendary = true;
    const owned = collection[cardId] ?? 0;
    const duplicate = owned >= collectionLimit(cardId);
    const refund = duplicate ? REFUND_GOLD[card.rarity] : 0;
    if (duplicate) gold += refund;
    else collection[cardId] = owned + 1;
    cards.push({ cardId, rarity: card.rarity, duplicate, refund });
  }
  const pityCounter = sawLegendary ? 0 : Math.min(PITY_THRESHOLD, pityStart + 1);
  return { cards, gold, collection, pityCounter, pityTriggered };
}
