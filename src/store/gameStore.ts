// 對局 UI 狀態（Zustand）。UI 只透過 playMove / playSpell / legalMoves / legalCasts 操作引擎。
import { create } from 'zustand';
import type { AiAction, AiConfig } from '../engine/ai';
import { OPPONENTS, type OpponentConfig } from '../engine/opponents';
import { createGame, playMove, playSpell, resign as engineResign } from '../engine/game';
import { useMetaStore } from './metaStore';
import type { BattleContext, Reward } from '../meta/progress';
import { legalMoves, squareName, zoneOf } from '../engine/rules';
import { legalCasts } from '../engine/spells';
import { msg, type I18nMsg } from '../i18n/types';
import { planMove, planSpell } from '../scene/animation/plan';
import { effectiveSpeed, prefersReducedMotion, type AnimationSpeed } from '../scene/animation/timing';
import type { AnimPlan } from '../scene/animation/types';
import type { GameState, Loadout, Move, SpellCast, SpellTarget } from '../engine/types';

export type AiRunner = (state: GameState, config: AiConfig) => Promise<AiAction>;

export interface ActiveAnim {
  id: number;
  plan: AnimPlan;
  /** performance.now() 起點（毫秒） */
  startedAt: number;
  /** 有效倍率（含 prefers-reduced-motion） */
  speed: number;
  /** 除錯／截圖：凍結在計畫時間軸的指定秒數 */
  freezeAt?: number;
}

/** 目前演出在計畫時間軸（1× 秒數）上的位置 */
export const animClock = (a: ActiveAnim): number => a.freezeAt ?? ((performance.now() - a.startedAt) / 1000) * a.speed;

export interface AiBanner {
  cardId: string;
  target: SpellTarget;
}

export interface UiState {
  game: GameState | null;
  opponent: OpponentConfig | null;
  playerLoadout: Loadout | null;
  ctx: BattleContext | null;
  reward: Reward | null;
  settled: boolean;
  selected: number | null;
  selectedMoves: Move[];
  /** 手牌選取（檢視放大） */
  inspectCard: string | null;
  /** 施法目標選取模式 */
  castingCard: string | null;
  castOptions: SpellTarget[];
  swapFirst: number | null;
  aiThinking: boolean;
  aiBanner: AiBanner | null;
  /** 結構化播報：只存 { key, params }（ID／座標／數值），渲染時才翻譯 */
  log: I18nMsg | null;
  /** 演出鎖定：true 時禁止落子與施法（設定、語系、畫質、認輸等仍可用） */
  isAnimating: boolean;
  /** HUD 上下遮擋高度（px）：3D 鏡頭據此把棋盤置於兩者之間 */
  hudInsets: { top: number; bottom: number };
  setHudInsets: (top: number, bottom: number) => void;
  /** 系統「減少動態效果」偏好（動畫以 2.5× 播放） */
  reducedMotion: boolean;
  anim: ActiveAnim | null;
  animationSpeed: AnimationSpeed;
  quality: 'high' | 'eco';
  muted: boolean;
  contextLost: boolean;
  /** 每次對局遞增，用來丟棄過期的 AI 結果 */
  epoch: number;

  newGame: (opponentIdx?: number, opts?: { seed?: number; playerLoadout?: Loadout; mode?: BattleContext['mode']; tier?: BattleContext['tier'] }) => void;
  /** 對局結束後結算獎勵（每場只結算一次） */
  settle: () => void;
  selectSquare: (sq: number) => void;
  inspect: (cardId: string | null) => void;
  beginCast: (cardId: string) => void;
  cancel: () => void;
  resign: () => void;
  backToMenu: () => void;
  setQuality: (q: 'high' | 'eco') => void;
  setAnimationSpeed: (v: AnimationSpeed) => void;
  toggleMute: () => void;
  setContextLost: (v: boolean) => void;
}

let aiRunner: AiRunner | null = null;
/** 注入 AI 執行器（瀏覽器用 Web Worker；測試用同步 chooseAction） */
export function setAiRunner(r: AiRunner | null) {
  aiRunner = r;
}
/** animate：瀏覽器內才播放演出（Node／Vitest 預設關閉，測試可開啟並搭配假計時器） */
export const timing = { aiSpellBannerMs: 950, aiMoveDelayMs: 250, animate: typeof window !== 'undefined', /** 除錯／截圖用：演出結束後額外保持鎖定的毫秒數 */ holdMs: 0 };
/** AI 施放破壞魔法：卡牌彈窗最後這段時間與目標演出重疊（規格 §3.5-1） */
export const SPELL_OVERLAP_MS = 150;

const sleep = (ms: number) => (ms > 0 ? new Promise<void>((r) => setTimeout(r, ms)) : Promise.resolve());

/** 與目標選取相關的判斷集中於此，方便規格疑問定案後調整 */
export function targetSquares(options: SpellTarget[], swapFirst: number | null): number[] {
  const out = new Set<number>();
  for (const t of options) {
    if (t.square === undefined) continue;
    if (swapFirst === null) out.add(t.square);
    if (t.square2 !== undefined) {
      if (swapFirst === null) out.add(t.square2);
      else if (t.square === swapFirst) out.add(t.square2);
      else if (t.square2 === swapFirst) out.add(t.square);
    }
  }
  return [...out];
}

export const useGameStore = create<UiState>((set, get) => {
  const clearSel = () => ({ selected: null, selectedMoves: [], castingCard: null, castOptions: [], swapFirst: null, inspectCard: null });

  let animSeq = 0;
  /** 開始一段演出並鎖定輸入；回傳演出結束的 Promise（無演出回傳 null）。逾時或對局切換（epoch 變動）時作廢。 */
  function startAnim(plan: AnimPlan, epoch: number): Promise<void> | null {
    if (!timing.animate || plan.duration <= 0) return null;
    const id = ++animSeq;
    const speed = effectiveSpeed(useMetaStore.getState().save.settings.animationSpeed, prefersReducedMotion());
    if (get().reducedMotion !== (speed >= 2.5)) set({ reducedMotion: prefersReducedMotion() });
    set({ anim: { id, plan, startedAt: performance.now(), speed }, isAnimating: true });
    return sleep((plan.duration * 1000) / speed + 30 + timing.holdMs).then(() => {
      if (get().anim?.id === id && get().epoch === epoch) set({ anim: null, isAnimating: false });
    });
  }
  const abortAnim = () => ({ anim: null, isAnimating: false });

  async function aiTurn(epoch: number) {
    const s0 = get();
    if (!s0.game || !s0.opponent || !aiRunner || s0.game.status !== 'playing' || s0.game.turn !== 'b') return;
    const oppId = s0.opponent.id;
    set({ aiThinking: true });
    try {
      // 等待玩家上一步演出結束
      while (get().isAnimating && get().epoch === epoch) await sleep(15);
      if (get().epoch !== epoch) return;
      const action = await aiRunner(s0.game, { depth: s0.opponent.depth });
      if (get().epoch !== epoch) return;
      let g = get().game!;
      if (action.spell) {
        const card = action.spell.cardId;
        set({ aiBanner: { cardId: card, target: action.spell.target }, log: msg('log.foe.cast', { opponent: oppId, card }) });
        // 串列演出：卡牌彈窗＋目標高亮 timing.aiSpellBannerMs，最後 150ms 與目標 block／death 重疊
        const lead = timing.animate ? Math.max(0, timing.aiSpellBannerMs - SPELL_OVERLAP_MS) : timing.aiSpellBannerMs;
        await sleep(lead);
        if (get().epoch !== epoch) return;
        const before = g;
        g = playSpell(g, action.spell);
        const anim = startAnim(planSpell(before, g), epoch);
        set({ game: g });
        if (timing.animate) await sleep(timing.aiSpellBannerMs - lead);
        if (get().epoch !== epoch) return;
        set({ aiBanner: null });
        if (anim) await anim;
        if (get().epoch !== epoch) return;
      }
      if (action.move && g.status === 'playing') {
        await sleep(timing.aiMoveDelayMs);
        if (get().epoch !== epoch) return;
        const before = g;
        g = playMove(g, action.move);
        const anim = startAnim(planMove(before, action.move, g), epoch);
        set({ game: g, log: msg('log.foe.move', { opponent: oppId, from: squareName(action.move.from), to: squareName(action.move.to) }) });
        if (anim) await anim;
      }
    } finally {
      if (get().epoch === epoch) set({ aiThinking: false, aiBanner: null });
    }
  }

  const afterPlayerAction = () => {
    const { game, epoch } = get();
    if (game && game.status === 'playing' && game.turn === 'b') void aiTurn(epoch);
  };

  return {
    game: null, opponent: null, playerLoadout: null, ctx: null, reward: null, settled: false, selected: null, selectedMoves: [], inspectCard: null, castingCard: null,
    castOptions: [], swapFirst: null, aiThinking: false, aiBanner: null, log: null, isAnimating: false, hudInsets: { top: 0, bottom: 0 }, setHudInsets: (top, bottom) => { const h = get().hudInsets; if (h.top !== top || h.bottom !== bottom) set({ hudInsets: { top, bottom } }); }, reducedMotion: prefersReducedMotion(), anim: null, animationSpeed: useMetaStore.getState().save.settings.animationSpeed ?? 'normal', quality: useMetaStore.getState().save.settings.quality, muted: useMetaStore.getState().save.settings.muted,
    contextLost: false, epoch: 0,

    newGame: (opponentIdx = 0, opts = {}) => {
      const opponent = OPPONENTS[opponentIdx];
      const player = opts.playerLoadout ?? useMetaStore.getState().save.activeLoadout;
      const game = createGame({ white: player, black: opponent.loadout, seed: opts.seed ?? Math.floor(Math.random() * 2 ** 31) });
      set({ game, opponent, playerLoadout: player, ctx: { mode: opts.mode ?? 'free', opponentId: opponent.id, tier: opts.tier }, reward: null, settled: false, ...clearSel(), aiThinking: false, aiBanner: null, ...abortAnim(), epoch: get().epoch + 1, log: msg('log.vs', { opponent: opponent.id }) });
    },

    selectSquare: (sq) => {
      const s = get();
      const g = s.game;
      if (!g || g.status !== 'playing' || g.turn !== 'w' || s.aiThinking || s.isAnimating) return;
      // 施法目標選取
      if (s.castingCard) {
        const id = s.castingCard;
        const isWeather = s.castOptions.some((t) => t.zone !== undefined);
        let cast: SpellCast | null = null;
        if (isWeather) {
          const z = zoneOf(sq);
          if (s.castOptions.some((t) => t.zone === z)) cast = { cardId: id, target: { zone: z } };
        } else if (id === 's_swap') {
          if (s.swapFirst === null) {
            if (targetSquares(s.castOptions, null).includes(sq)) return set({ swapFirst: sq });
          } else if (sq === s.swapFirst) return set({ swapFirst: null });
          else if (targetSquares(s.castOptions, s.swapFirst).includes(sq)) cast = { cardId: id, target: { square: s.swapFirst, square2: sq } };
        } else if (s.castOptions.some((t) => t.square === sq)) cast = { cardId: id, target: { square: sq } };
        if (!cast) return set({ ...clearSel() }); // 點空白處取消
        const g2 = playSpell(g, cast);
        startAnim(planSpell(g, g2), s.epoch);
        set({ game: g2, ...clearSel(), log: msg('log.you.cast', { card: id }) });
        return;
      }
      const mv = s.selectedMoves.find((m) => m.to === sq);
      if (s.selected !== null && mv) {
        const g2 = playMove(g, mv);
        startAnim(planMove(g, mv, g2), s.epoch);
        set({ game: g2, ...clearSel(), log: msg('log.you.move', { from: squareName(mv.from), to: squareName(mv.to) }) });
        afterPlayerAction();
        return;
      }
      const p = g.board[sq];
      if (p && p.color === 'w') {
        set({ selected: sq, selectedMoves: legalMoves(g).filter((m) => m.from === sq), inspectCard: null });
      } else set({ selected: null, selectedMoves: [] });
    },

    inspect: (cardId) => set({ inspectCard: cardId, castingCard: null, castOptions: [], swapFirst: null }),

    beginCast: (cardId) => {
      const { game, aiThinking, isAnimating, epoch } = get();
      if (!game || game.status !== 'playing' || game.turn !== 'w' || aiThinking || isAnimating) return;
      const casts = legalCasts(game).filter((c) => c.cardId === cardId);
      if (casts.length === 0) return set({ log: msg('log.noTarget') });
      // 無目標卡牌（晴空萬里、酒館密謀）直接施放
      if (casts.every((c) => Object.keys(c.target).length === 0)) {
        const g2 = playSpell(game, casts[0]);
        startAnim(planSpell(game, g2), epoch);
        set({ game: g2, ...clearSel(), log: msg('log.you.cast', { card: cardId }) });
        return;
      }
      set({ castingCard: cardId, castOptions: casts.map((c) => c.target), inspectCard: null, selected: null, selectedMoves: [], swapFirst: null });
    },

    cancel: () => set({ ...clearSel() }),

    resign: () => {
      const g = get().game;
      if (g && g.status === 'playing') set({ game: engineResign(g, 'w'), ...clearSel(), ...abortAnim(), epoch: get().epoch + 1, aiThinking: false });
    },
    settle: () => {
      const { game, ctx, settled } = get();
      if (!game || !ctx || settled || game.status === 'playing') return;
      const reward = ctx.mode === 'free' ? null : useMetaStore.getState().settle(ctx, { winner: game.winner, status: game.status, fullmove: game.fullmove });
      set({ settled: true, reward });
    },
    backToMenu: () => set({ game: null, opponent: null, ctx: null, ...clearSel(), ...abortAnim(), epoch: get().epoch + 1, aiThinking: false }),
    setQuality: (quality) => {
      useMetaStore.getState().setSettings({ quality });
      set({ quality });
    },
    setAnimationSpeed: (animationSpeed) => {
      useMetaStore.getState().setSettings({ animationSpeed });
      set({ animationSpeed });
    },
    toggleMute: () => {
      const muted = !get().muted;
      useMetaStore.getState().setSettings({ muted });
      set({ muted });
    },
    setContextLost: (contextLost) => set({ contextLost }),
  };
});
