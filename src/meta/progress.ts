// 戰役解鎖、獎勵結算、酒館開包、編隊編輯（純函式；輸入輸出皆為 SaveData）
import { REFUND_GOLD, collectionLimit, getCard, isUnitCard, UNIT_CARDS } from '../engine/cards';
import { OPPONENTS, SKIRMISH_REWARD, LOSS_CONSOLATION_GOLD, DRAW_GOLD, type OpponentConfig } from '../engine/opponents';
import { validateLoadout, validateSpellDeck, validateUnitSlots, autoFillSpellDeck, type ValidationResult } from '../engine/deck';
import { openPack, type PackResult } from '../engine/packs';
import type { Rng } from '../engine/rng';
import { msg, type I18nMsg } from '../i18n/types';
import type { SaveData } from '../storage/saveStore';

export type Tier = 'easy' | 'normal' | 'hard';
export interface BattleContext {
  mode: 'campaign' | 'skirmish' | 'free';
  opponentId: string;
  tier?: Tier;
}
export interface Reward {
  gold: number;
  firstWin: boolean;
  unitCardId: string | null;
  /** 獎勵單位已達收藏上限時折算的金幣（含於 gold） */
  unitRefund: number;
  /** 結構化獎勵說明（i18n key） */
  note: I18nMsg;
}

export const TIER_POOL: Record<Tier, number[]> = { easy: [0, 1], normal: [2], hard: [3, 4] };

export const oppIndex = (id: string) => OPPONENTS.findIndex((o) => o.id === id);

/** 初始開放第 1、2 位；擊敗第 N 位解鎖第 N+1 位 */
export function isUnlocked(save: SaveData, idx: number): boolean {
  if (idx <= 1) return true;
  return save.defeatedOpponents.includes(OPPONENTS[idx - 1].id);
}

export function pickSkirmishOpponent(tier: Tier, rng: Rng): OpponentConfig {
  const pool = TIER_POOL[tier];
  return OPPONENTS[pool[Math.floor(rng() * pool.length)]];
}

export type BattleResult = { winner: 'w' | 'b' | null; status: string; fullmove: number };

/** 結算對局：回傳新存檔與獎勵。每場對局只應呼叫一次（由呼叫端保證）。 */
export function settleBattle(save: SaveData, ctx: BattleContext, res: BattleResult): { save: SaveData; reward: Reward } {
  const s: SaveData = { ...save, collection: { ...save.collection }, defeatedOpponents: [...save.defeatedOpponents] };
  const reward: Reward = { gold: 0, firstWin: false, unitCardId: null, unitRefund: 0, note: msg('reward.draw') };
  const opp = OPPONENTS.find((o) => o.id === ctx.opponentId)!;
  if (res.winner === 'w') {
    if (ctx.mode === 'campaign') {
      if (!s.defeatedOpponents.includes(opp.id)) {
        s.defeatedOpponents.push(opp.id);
        reward.firstWin = true;
        reward.gold = opp.firstWinGold;
        const have = s.collection[opp.firstWinUnit] ?? 0;
        if (have < collectionLimit(opp.firstWinUnit)) {
          s.collection[opp.firstWinUnit] = have + 1;
          reward.unitCardId = opp.firstWinUnit;
        } else {
          reward.unitRefund = REFUND_GOLD[getCard(opp.firstWinUnit).rarity];
          reward.gold += reward.unitRefund;
        }
        reward.note = msg('reward.firstWin');
      } else {
        reward.gold = opp.repeatWinGold;
        reward.note = msg('reward.repeat');
      }
    } else {
      reward.gold = SKIRMISH_REWARD[ctx.tier ?? 'easy'];
      reward.note = msg('reward.skirmish');
    }
  } else if (res.winner === 'b') {
    // 完整對局落敗（非開局 3 回合內秒退）仍得 25 金幣
    const quick = res.status === 'resigned' && res.fullmove <= 3;
    reward.gold = quick ? 0 : LOSS_CONSOLATION_GOLD;
    reward.note = msg(quick ? 'reward.quitEarly' : 'reward.loss');
  } else {
    reward.gold = DRAW_GOLD;
    reward.note = msg('reward.draw');
  }
  s.gold += reward.gold;
  return { save: s, reward };
}

// ---------- 酒館 ----------

export function buyPack(save: SaveData, rng: Rng): { save: SaveData; result: PackResult } | null {
  try {
    const result = openPack({ gold: save.gold, collection: save.collection, pityCounter: save.pityCounter }, rng);
    return { save: { ...save, gold: result.gold, collection: result.collection, pityCounter: result.pityCounter }, result };
  } catch {
    return null; // not enough gold
  }
}

// ---------- 編隊 ----------

export function slotType(key: string): string {
  return key.split('_')[0];
}

/** 某槽位可選的已擁有特殊兵種（尚有未裝備張數、且裝備後仍合法） */
export function eligibleUnits(save: SaveData, slots: Record<string, string | null>, key: string) {
  return UNIT_CARDS.filter((u) => u.slot === slotType(key) && (save.collection[u.id] ?? 0) > 0).map((u) => {
    const trial = { ...slots, [key]: u.id };
    const v = validateUnitSlots(trial, save.collection);
    return { card: u, ok: v.ok, errors: v.errors };
  });
}

/** 保存編隊：任一驗證不通過則整體阻擋 */
export function saveLoadout(save: SaveData, unitSlots: Record<string, string | null>, spellDeck: string[]): { save: SaveData; validation: ValidationResult } {
  const validation = validateLoadout({ unitSlots, spellDeck }, save.collection);
  if (!validation.ok) return { save, validation };
  return { save: { ...save, activeLoadout: { unitSlots: { ...unitSlots }, spellDeck: [...spellDeck] } }, validation };
}

export const spellDeckValidation = validateSpellDeck;
export const fillDeck = autoFillSpellDeck;
export const isUnit = isUnitCard;
