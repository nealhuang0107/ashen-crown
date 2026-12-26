// AI：Minimax（negamax）+ Alpha-Beta + 施法啟發式。單步預設時限 450ms（硬上限 ≤ 500ms）。
import type { Cell, GameState, Move, SpellCast } from './types';
import { HAND_LIMIT, getCard } from './cards';
import { createRng, type Rng } from './rng';
import { applyCast, applyMove, findRescueCasts } from './game';
import { hasArmor, inCheckForMate, legalMoves, rowOf, colOf, weatherAt } from './rules';
import { legalCasts } from './spells';

export interface AiConfig {
  depth: number;
  /** 單步時間上限（毫秒），預設 450 */
  timeMs?: number;
  seed?: number;
}
export interface AiAction {
  spell: SpellCast | null;
  move: Move | null;
}

const PIECE_VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 } as const;
/** 特殊兵種加權 */
const SPECIAL_BONUS: Record<string, number> = {
  u_vanguard: 10, u_pikeman: 25, u_assassin: 15, u_gryphon: 45, u_ranger: 85,
  u_arcanist: 65, u_golem: 40, u_necromancer: 130, u_matriarch: 110, u_sovereign: 0,
};
const ARMOR_BASE = 50;
const MATE = 100000;

function pstBonus(p: NonNullable<Cell>, s: number): number {
  const r = rowOf(s), c = colOf(s);
  const adv = p.color === 'w' ? r : 7 - r;
  const centre = 3.5 - Math.max(Math.abs(c - 3.5), Math.abs(r - 3.5)) / 1; // 0..3.5
  switch (p.type) {
    case 'p': return adv * 7 + (c >= 2 && c <= 5 ? adv * 2 : 0);
    case 'n': return centre * 9 - (adv === 0 ? 10 : 0);
    case 'b': return centre * 5;
    case 'r': return adv === 6 ? 15 : 0;
    case 'q': return centre * 2;
    case 'k': return adv === 0 ? 8 : -adv * 6;
  }
}

/** 白方視角靜態評分（子力、特殊兵種、護甲、位置、天氣懲罰） */
export function evaluateWhite(state: GameState): number {
  let score = 0;
  const { board, weather } = state;
  for (let s = 0; s < 64; s++) {
    const p = board[s];
    if (!p) continue;
    const wz = weatherAt(weather, s);
    const rain = wz === 'rain';
    let v = PIECE_VALUE[p.type] + pstBonus(p, s);
    if (p.unitId && !rain) v += SPECIAL_BONUS[p.unitId] ?? 0;
    if (hasArmor(board, weather, s)) v += ARMOR_BASE + PIECE_VALUE[p.type] * 0.08;
    if (wz === 'frost' && p.unitId !== 'u_golem') {
      if (p.type === 'q' || p.type === 'r' || p.type === 'b') v -= 24;
      else if (p.type === 'n') v -= 14;
    } else if (wz === 'fog') {
      if (p.type === 'q' || p.type === 'r' || p.type === 'b') v -= 14;
    }
    if (p.snared) v -= 25;
    score += p.color === 'w' ? v : -v;
  }
  return score;
}

const evaluate = (state: GameState): number => (state.turn === 'w' ? 1 : -1) * evaluateWhite(state);

class Timeout extends Error {}

interface Ctx {
  deadline: number;
  nodes: number;
}

function orderScore(state: GameState, m: Move): number {
  const t = state.board[m.to];
  let sc = 0;
  if (t) sc += 10 * PIECE_VALUE[t.type] - PIECE_VALUE[state.board[m.from]!.type] / 10 + 1000;
  if (m.kind === 'shoot') sc += 500;
  return sc;
}

/** 無合法步的終局評分（行動方視角）：將死 -MATE+ply，逼和 0；與 game.refreshStatus 判定一致 */
export function terminalScore(state: GameState, ply: number): number {
  return inCheckForMate(state) ? -MATE + ply : 0;
}

function negamax(state: GameState, depth: number, alpha: number, beta: number, ply: number, ctx: Ctx): number {
  if ((++ctx.nodes & 63) === 0 && performance.now() > ctx.deadline) throw new Timeout();
  if (state.status !== 'playing') {
    return state.winner ? (state.winner === state.turn ? MATE - ply : -MATE + ply) : 0;
  }
  if (state.halfmoveClock >= 50) return 0;
  const moves = legalMoves(state);
  if (moves.length === 0) return terminalScore(state, ply);
  if (depth === 0) return evaluate(state);
  moves.sort((a, b) => orderScore(state, b) - orderScore(state, a));
  let best = -Infinity;
  for (const m of moves) {
    const v = -negamax(applyMove(state, m), depth - 1, -beta, -alpha, ply + 1, ctx);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

interface RootResult {
  move: Move | null;
  value: number;
}

function searchRoot(state: GameState, maxDepth: number, ctx: Ctx, rng: Rng): RootResult {
  const moves = legalMoves(state);
  if (moves.length === 0) return { move: null, value: terminalScore(state, 0) };
  moves.sort((a, b) => orderScore(state, b) - orderScore(state, a));
  let best: RootResult = { move: moves[0], value: -Infinity };
  for (let d = 1; d <= maxDepth; d++) {
    try {
      const scored: { m: Move; v: number }[] = [];
      let alpha = -Infinity;
      for (const m of moves) {
        // 根節點每步使用全窗以便挑選近似同分步（維持多樣性）；Alpha-Beta 用於子樹
        const v = -negamax(applyMove(state, m), d - 1, -Infinity, -(alpha - 2), 1, ctx);
        scored.push({ m, v });
        if (v > alpha) alpha = v;
      }
      scored.sort((a, b) => b.v - a.v);
      const top = scored[0].v;
      const ties = scored.filter((x) => x.v >= top - 2);
      const pick = d === maxDepth ? ties[Math.floor(rng() * ties.length)] : scored[0];
      best = { move: pick.m, value: top };
      // 前一層最佳步優先
      moves.sort((a, b) => (a === scored[0].m ? -1 : b === scored[0].m ? 1 : 0));
    } catch (e) {
      if (e instanceof Timeout) break;
      throw e;
    }
  }
  return best;
}

function castBonus(state: GameState, cast: SpellCast): number {
  const hand = state.sides[state.turn].hand.length - 1;
  const room = Math.max(0, HAND_LIMIT - hand);
  if (cast.cardId === 's_gambit') return 28 * Math.min(2, room);
  if (cast.cardId === 's_clear') return 28 * Math.min(1, room);
  return 0;
}

/** 施法啟發式：模擬每個可施放組合，收益超過門檻（隨魔力成本提高）才施放 */
function pickSpell(state: GameState, ctx: Ctx, rescue: boolean): SpellCast | null {
  const casts = rescue ? findRescueCasts(state) : legalCasts(state);
  if (casts.length === 0) return null;
  const baseline = negamax(state, 1, -Infinity, Infinity, 0, ctx);
  let best: SpellCast | null = null;
  let bestGain = -Infinity;
  for (const c of casts) {
    if (performance.now() > ctx.deadline) break;
    const s2 = applyCast(state, c);
    if (legalMoves(s2).length === 0) continue;
    const cost = (getCard(c.cardId) as { mana: number }).mana;
    let gain = negamax(s2, 1, -Infinity, Infinity, 0, ctx) - baseline + castBonus(state, c);
    // 保護處於威脅下的己方高價值棋子
    gain -= 12 * cost;
    if (gain > bestGain) {
      bestGain = gain;
      best = c;
    }
  }
  if (!best) return null;
  return rescue || bestGain > 40 ? best : null;
}

export function chooseAction(state: GameState, config: AiConfig): AiAction {
  const start = performance.now();
  const total = Math.min(config.timeMs ?? 450, 480);
  const rng = createRng(config.seed ?? Math.floor(Math.random() * 2 ** 31));
  const hardDeadline = start + total;
  let spell: SpellCast | null;
  let s = state;
  const needRescue = legalMoves(state).length === 0;
  try {
    spell = pickSpell(state, { deadline: start + total * 0.3, nodes: 0 }, needRescue);
  } catch (e) {
    if (!(e instanceof Timeout)) throw e;
    spell = null;
  }
  if (needRescue && !spell) return { spell: null, move: null };
  if (spell) s = applyCast(state, spell);
  const ctx: Ctx = { deadline: hardDeadline, nodes: 0 };
  const r = searchRoot(s, Math.max(1, Math.min(3, config.depth)), ctx, rng);
  return { spell, move: r.move };
}

export interface AiRequest {
  id: number;
  state: GameState;
  config: AiConfig;
}
export interface AiResponse {
  id: number;
  action: AiAction;
  ms: number;
}
export function handleAiRequest(req: AiRequest): AiResponse {
  const t = performance.now();
  const action = chooseAction(req.state, req.config);
  return { id: req.id, action, ms: performance.now() - t };
}
