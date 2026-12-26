// 對局 UI 狀態（Zustand）。UI 只透過 playMove / playSpell / legalMoves / legalCasts 操作引擎。
import { create } from 'zustand';
import type { AiAction, AiConfig } from '../engine/ai';
import { OPPONENTS, type OpponentConfig } from '../engine/opponents';
import { createGame, playMove, playSpell, resign as engineResign } from '../engine/game';
import { useMetaStore } from './metaStore';
import type { BattleContext, Reward } from '../meta/progress';
import { legalMoves, squareName, zoneOf } from '../engine/rules';
import { legalCasts } from '../engine/spells';
import { getCard } from '../engine/cards';
import type { GameState, Loadout, Move, SpellCast, SpellTarget } from '../engine/types';

export type AiRunner = (state: GameState, config: AiConfig) => Promise<AiAction>;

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
  log: string;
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
  toggleMute: () => void;
  setContextLost: (v: boolean) => void;
}

let aiRunner: AiRunner | null = null;
/** 注入 AI 執行器（瀏覽器用 Web Worker；測試用同步 chooseAction） */
export function setAiRunner(r: AiRunner | null) {
  aiRunner = r;
}
export const timing = { aiSpellBannerMs: 950, aiMoveDelayMs: 250 };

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

  async function aiTurn(epoch: number) {
    const s0 = get();
    if (!s0.game || !s0.opponent || !aiRunner || s0.game.status !== 'playing' || s0.game.turn !== 'b') return;
    set({ aiThinking: true });
    try {
      const action = await aiRunner(s0.game, { depth: s0.opponent.depth });
      if (get().epoch !== epoch) return;
      let g = get().game!;
      if (action.spell) {
        const card = getCard(action.spell.cardId);
        set({ aiBanner: { cardId: action.spell.cardId, target: action.spell.target }, log: `${s0.opponent.name}施放【${card.nameZh}】` });
        await sleep(timing.aiSpellBannerMs);
        if (get().epoch !== epoch) return;
        g = playSpell(g, action.spell);
        set({ game: g, aiBanner: null });
      }
      if (action.move && g.status === 'playing') {
        await sleep(timing.aiMoveDelayMs);
        if (get().epoch !== epoch) return;
        g = playMove(g, action.move);
        set({ game: g, log: `${s0.opponent.name}：${squareName(action.move.from)} → ${squareName(action.move.to)}` });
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
    castOptions: [], swapFirst: null, aiThinking: false, aiBanner: null, log: '', quality: useMetaStore.getState().save.settings.quality, muted: useMetaStore.getState().save.settings.muted,
    contextLost: false, epoch: 0,

    newGame: (opponentIdx = 0, opts = {}) => {
      const opponent = OPPONENTS[opponentIdx];
      const player = opts.playerLoadout ?? useMetaStore.getState().save.activeLoadout;
      const game = createGame({ white: player, black: opponent.loadout, seed: opts.seed ?? Math.floor(Math.random() * 2 ** 31) });
      set({ game, opponent, playerLoadout: player, ctx: { mode: opts.mode ?? 'free', opponentId: opponent.id, tier: opts.tier }, reward: null, settled: false, ...clearSel(), aiThinking: false, aiBanner: null, epoch: get().epoch + 1, log: `對手：${opponent.name}` });
    },

    selectSquare: (sq) => {
      const s = get();
      const g = s.game;
      if (!g || g.status !== 'playing' || g.turn !== 'w' || s.aiThinking) return;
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
        set({ game: g2, ...clearSel(), log: `你施放【${getCard(id).nameZh}】` });
        return;
      }
      const mv = s.selectedMoves.find((m) => m.to === sq);
      if (s.selected !== null && mv) {
        const g2 = playMove(g, mv);
        set({ game: g2, ...clearSel(), log: `你：${squareName(mv.from)} → ${squareName(mv.to)}` });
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
      const { game, aiThinking } = get();
      if (!game || game.status !== 'playing' || game.turn !== 'w' || aiThinking) return;
      const casts = legalCasts(game).filter((c) => c.cardId === cardId);
      if (casts.length === 0) return set({ log: '目前沒有合法目標或魔力不足' });
      // 無目標卡牌（晴空萬里、酒館密謀）直接施放
      if (casts.every((c) => Object.keys(c.target).length === 0)) {
        set({ game: playSpell(game, casts[0]), ...clearSel(), log: `你施放【${getCard(cardId).nameZh}】` });
        return;
      }
      set({ castingCard: cardId, castOptions: casts.map((c) => c.target), inspectCard: null, selected: null, selectedMoves: [], swapFirst: null });
    },

    cancel: () => set({ ...clearSel() }),

    resign: () => {
      const g = get().game;
      if (g && g.status === 'playing') set({ game: engineResign(g, 'w'), ...clearSel(), epoch: get().epoch + 1, aiThinking: false });
    },
    settle: () => {
      const { game, ctx, settled } = get();
      if (!game || !ctx || settled || game.status === 'playing') return;
      const reward = ctx.mode === 'free' ? null : useMetaStore.getState().settle(ctx, { winner: game.winner, status: game.status, fullmove: game.fullmove });
      set({ settled: true, reward });
    },
    backToMenu: () => set({ game: null, opponent: null, ctx: null, ...clearSel(), epoch: get().epoch + 1, aiThinking: false }),
    setQuality: (quality) => {
      useMetaStore.getState().setSettings({ quality });
      set({ quality });
    },
    toggleMute: () => {
      const muted = !get().muted;
      useMetaStore.getState().setSettings({ muted });
      set({ muted });
    },
    setContextLost: (contextLost) => set({ contextLost }),
  };
});
