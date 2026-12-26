// 回合狀態機：建局、回合開始/結束、走棋、施法、勝負和局判定
import type { Cell, Color, GameEvent, GameState, Loadout, Move, Piece, SpellCast } from './types';
import { MAX_MANA, SLOT_PIECE_TYPE, getCard, isUnitCard } from './cards';
import { createRng, shuffle, type Rng } from './rng';
import { drawCards, findKing, inCheckDuringEnemyTurn, isInCheck, legalMoves, opp, resolveMove, tickWeather } from './rules';
import { isCastLegal, legalCasts, resolveSpell } from './spells';

/** 16 個固定槽位 → 棋盤欄位（col）與列（以白方為準，黑方鏡射列） */
export const SLOT_LAYOUT: Record<string, { col: number; rank: 'back' | 'pawn' }> = {
  rook_a: { col: 0, rank: 'back' }, knight_b: { col: 1, rank: 'back' }, bishop_c: { col: 2, rank: 'back' },
  queen_d: { col: 3, rank: 'back' }, king_e: { col: 4, rank: 'back' }, bishop_f: { col: 5, rank: 'back' },
  knight_g: { col: 6, rank: 'back' }, rook_h: { col: 7, rank: 'back' },
  ...Object.fromEntries('abcdefgh'.split('').map((f, i) => [`pawn_${f}`, { col: i, rank: 'pawn' as const }])),
};
export const SLOT_KEYS = Object.keys(SLOT_LAYOUT);

const SLOT_TYPE = (key: string) => key.split('_')[0] as 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';

export function emptyLoadout(spellDeck: string[]): Loadout {
  return { unitSlots: Object.fromEntries(SLOT_KEYS.map((k) => [k, null])), spellDeck };
}

export interface CreateGameOptions {
  white: Loadout;
  black: Loadout;
  seed?: number;
  rng?: Rng;
}

export function createGame(opts: CreateGameOptions): GameState {
  const rng = opts.rng ?? createRng(opts.seed ?? 1);
  const board: Cell[] = new Array(64).fill(null);
  let id = 1;
  const place = (color: Color, loadout: Loadout) => {
    for (const key of SLOT_KEYS) {
      const { col, rank } = SLOT_LAYOUT[key];
      const row = rank === 'pawn' ? (color === 'w' ? 1 : 6) : color === 'w' ? 0 : 7;
      const unitId = loadout.unitSlots[key] ?? null;
      const slot = SLOT_TYPE(key);
      let armor = false;
      if (unitId) {
        const card = getCard(unitId);
        if (!isUnitCard(card) || card.slot !== slot) throw new Error(`${unitId} 不可裝備於 ${key}`);
        armor = card.startsWithArmor;
      }
      const piece: Piece = {
        id: id++, color, type: SLOT_PIECE_TYPE[slot], unitId, hasBaseArmor: armor,
        matriarchAuraConsumed: false, snared: false,
      };
      board[row * 8 + col] = piece;
    }
  };
  place('w', opts.white);
  place('b', opts.black);
  const mkSide = (l: Loadout) => {
    const deck = shuffle(l.spellDeck, rng);
    const d = drawCards({ hand: [], deck }, 3);
    return { mana: 0, maxMana: 0, hand: d.hand, deck: d.deck, necroUsed: 0 };
  };
  const state: GameState = {
    board, turn: 'w', fullmove: 1, halfmoveClock: 0,
    sides: { w: mkSide(opts.white), b: mkSide(opts.black) },
    weather: [null, null, null, null], warhorn: [], spellCast: false,
    status: 'playing', winner: null, drawReason: null, rescueAvailable: false, nextPieceId: id, events: [],
  };
  return refreshStatus(startTurn(state));
}

/** 回合開始階段：天氣結算 → 魔力 → 抽牌 */
export function startTurn(state: GameState): GameState {
  const me = state.turn;
  const side = state.sides[me];
  const maxMana = Math.min(MAX_MANA, side.maxMana + 1);
  const d = drawCards(side, 1);
  return {
    ...state,
    weather: tickWeather(state.weather, me),
    sides: { ...state.sides, [me]: { ...side, maxMana, mana: maxMana, hand: d.hand, deck: d.deck } },
  };
}

/**
 * 結算走棋（不驗證合法性，供 AI 搜尋使用）：走棋 → 回合結束 → 切換行動方 → 下一方回合開始。
 * 不做勝負判定（見 refreshStatus）。
 */
export function applyMove(state: GameState, move: Move): GameState {
  const me = state.turn;
  const p = state.board[move.from]!;
  const res = resolveMove(state.board, state.weather, move, state.sides[me].necroUsed, state.nextPieceId);
  const events: GameEvent[] = [];
  let side = state.sides[me];
  let nextPieceId = state.nextPieceId;
  const board = res.board;

  if (res.armorBroken) events.push({ type: 'armorBreak', square: move.to });
  if (res.captured) events.push({ type: 'capture', square: move.to, pieceId: res.captured.id, color: me });
  if (res.promoted) events.push({ type: 'promote', square: move.to });
  if (res.gryphonArmor) events.push({ type: 'armorGain', square: move.to });
  if (res.arcanistTrigger) {
    const d = drawCards(side, 1);
    side = { ...side, mana: Math.min(MAX_MANA, side.mana + 2), hand: d.hand, deck: d.deck };
    events.push({ type: 'arcanist', color: me });
  }
  if (res.summonSquare !== null) {
    nextPieceId++;
    side = { ...side, necroUsed: side.necroUsed + 1 };
    events.push({ type: 'summon', square: res.summonSquare });
  }
  // 回合結束：清除己方（剛行動方）束縛
  for (let i = 0; i < 64; i++) {
    const q = board[i];
    if (q && q.color === me && q.snared) board[i] = { ...q, snared: false };
  }
  const reset = p.type === 'p' || !!res.captured || res.armorBroken;
  const kingDead = res.captured?.type === 'k';
  const next: GameState = {
    ...state,
    board,
    sides: { ...state.sides, [me]: side },
    turn: opp(me),
    fullmove: me === 'b' ? state.fullmove + 1 : state.fullmove,
    halfmoveClock: reset ? 0 : state.halfmoveClock + 1,
    warhorn: [],
    spellCast: false,
    nextPieceId,
    rescueAvailable: false,
    events,
    ...(kingDead ? { status: 'king_captured' as const, winner: me } : {}),
  };
  return kingDead ? next : startTurn(next);
}

/** 施法（不驗證，供內部/AI 使用）：付費並結算效果，不換手 */
export function applyCast(state: GameState, cast: SpellCast): GameState {
  return { ...resolveSpell(state, cast, state.turn), rescueAvailable: false, halfmoveClock: 0 };
}

/** 以「施放後仍有合法步」為準，列出可解圍（或可恢復行動）的施法 */
export function findRescueCasts(state: GameState): SpellCast[] {
  return legalCasts(state).filter((c) => legalMoves(applyCast(state, c)).length > 0);
}

/** 判定當前行動方的勝負／和局狀態 */
export function refreshStatus(state: GameState): GameState {
  if (state.status !== 'playing') return state;
  const me = state.turn;
  if (findKing(state.board, me) < 0) return { ...state, status: 'king_captured', winner: opp(me) };
  if (legalMoves(state).length === 0) {
    if (!state.spellCast && findRescueCasts(state).length > 0) return { ...state, rescueAvailable: true };
    return isInCheck(state)
      ? { ...state, status: 'checkmate', winner: opp(me), rescueAvailable: false }
      : { ...state, status: 'stalemate', rescueAvailable: false };
  }
  if (state.halfmoveClock >= 50) return { ...state, status: 'draw', drawReason: 'fifty_moves' };
  if (state.fullmove > 100) return { ...state, status: 'draw', drawReason: 'turn_limit' };
  return { ...state, rescueAvailable: false };
}

export function playMove(state: GameState, move: Move): GameState {
  if (state.status !== 'playing') throw new Error('對局已結束');
  const ok = legalMoves(state).some((m) => m.from === move.from && m.to === move.to && m.kind === move.kind);
  if (!ok) throw new Error(`非法走法：${move.from}->${move.to}`);
  return refreshStatus(applyMove(state, move));
}

export function playSpell(state: GameState, cast: SpellCast): GameState {
  if (!isCastLegal(state, cast)) throw new Error(`非法施法：${cast.cardId}`);
  const next = applyCast(state, cast);
  if (legalMoves(next).length === 0) {
    // 施放後仍無合法步：被將軍則判負（魔法解圍失敗），否則逼和
    const me = state.turn;
    return inCheckDuringEnemyTurn(next.board, next.weather, me) || isInCheck(next)
      ? { ...next, status: 'checkmate', winner: opp(me), rescueAvailable: false }
      : { ...next, status: 'stalemate', rescueAvailable: false };
  }
  return next;
}

export function resign(state: GameState, color: Color = state.turn): GameState {
  return { ...state, status: 'resigned', winner: opp(color), rescueAvailable: false };
}
