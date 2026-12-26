// 走法生成、特殊兵種、天氣、護甲、將軍判定（純函式，零 React/Three 依賴）
import type { Cell, Color, GameState, Move, Piece, WeatherType, WeatherZone } from './types';
import { HAND_LIMIT } from './cards';

export const sqOf = (col: number, row: number): number => row * 8 + col;
export const colOf = (s: number): number => s & 7;
export const rowOf = (s: number): number => s >> 3;
/** 4 個雙排戰區：A=Row1-2(0) B=Row3-4(1) C=Row5-6(2) D=Row7-8(3) */
export const zoneOf = (s: number): number => s >> 4;
export const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const squareName = (s: number): string => 'abcdefgh'[colOf(s)] + String(rowOf(s) + 1);

export type Weather = (WeatherZone | null)[];

const DIAG: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL8: [number, number][] = [...ORTH, ...DIAG];
const KNIGHT: [number, number][] = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];

/** 死靈法師召喚順序 (dRow, dCol)，v1.2 §3.7-3 */
export const NECRO_OFFSETS: Record<Color, [number, number][]> = {
  w: [[1, 0], [0, -1], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1]],
  b: [[-1, 0], [0, -1], [0, 1], [1, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]],
};

export function weatherAt(weather: Weather, s: number): WeatherType | null {
  return weather[zoneOf(s)]?.type ?? null;
}

/** 對 side 的回合開始結算：該方施放的天氣 -1，歸 0 消散 */
export function tickWeather(weather: Weather, side: Color): Weather {
  if (!weather.some((z) => z && z.caster === side)) return weather;
  return weather.map((z) => {
    if (!z || z.caster !== side) return z;
    return z.turnsLeft <= 1 ? null : { ...z, turnsLeft: z.turnsLeft - 1 };
  });
}

// ---------- 護甲 ----------

function auraNear(board: Cell[], weather: Weather, s: number, color: Color): boolean {
  const r = rowOf(s), c = colOf(s);
  for (const [dr, dc] of ALL8) {
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
    const n = nr * 8 + nc;
    const q = board[n];
    if (q && q.unitId === 'u_matriarch' && q.color === color && weatherAt(weather, n) !== 'rain') return true;
  }
  return false;
}

/** 有效護甲 = hasBaseArmor || (!matriarchAuraConsumed && 相鄰存活且未淋雨之血月女爵) */
export function hasArmor(board: Cell[], weather: Weather, s: number): boolean {
  const p = board[s];
  if (!p) return false;
  if (p.hasBaseArmor) return true;
  return p.type === 'p' && !p.matriarchAuraConsumed && auraNear(board, weather, s, p.color);
}

/** 擊破護甲（v1.2 §3.7-2） */
export function breakArmor(board: Cell[], weather: Weather, s: number): Piece {
  const p = board[s]!;
  if (p.hasBaseArmor) {
    const aura = p.type === 'p' && !p.matriarchAuraConsumed && auraNear(board, weather, s, p.color);
    return { ...p, hasBaseArmor: false, matriarchAuraConsumed: p.matriarchAuraConsumed || aura };
  }
  return { ...p, matriarchAuraConsumed: true };
}

// ---------- 走法生成 ----------

/** 生成單一棋子的偽合法步（不含自身王安全過濾）。被束縛的棋子不產生任何步。 */
export function genMoves(board: Cell[], weather: Weather, warhorn: number[], from: number, out: Move[]): void {
  const p = board[from];
  if (!p || p.snared) return;
  const color = p.color;
  const fromWeather = weatherAt(weather, from);
  const rain = fromWeather === 'rain';
  const uid = rain ? null : p.unitId;
  const horn = warhorn.length > 0 && warhorn.includes(p.id);
  const frost = fromWeather === 'frost' && !horn && uid !== 'u_golem';
  const fogActive = !horn;
  const r0 = rowOf(from), c0 = colOf(from);

  const push = (to: number, kind: 'move' | 'shoot' = 'move') => out.push({ from, to, kind });
  const enemyAt = (t: number) => {
    const q = board[t];
    return !!q && q.color !== color;
  };

  const slide = (dirs: [number, number][], maxDist: number) => {
    const limit = frost ? 1 : maxDist;
    for (const [dr, dc] of dirs) {
      let fog = fogActive && fromWeather === 'fog';
      for (let d = 1; d <= limit; d++) {
        const nr = r0 + dr * d, nc = c0 + dc * d;
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) break;
        const t = nr * 8 + nc;
        if (fogActive && weatherAt(weather, t) === 'fog') fog = true;
        if (fog && d > 2) break;
        const q = board[t];
        if (!q) push(t);
        else {
          if (q.color !== color) push(t);
          break;
        }
      }
    }
  };
  const step = (dirs: [number, number][], emptyOnly = false) => {
    for (const [dr, dc] of dirs) {
      const nr = r0 + dr, nc = c0 + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
      const t = nr * 8 + nc;
      const q = board[t];
      if (!q) push(t);
      else if (!emptyOnly && q.color !== color) push(t);
    }
  };

  switch (p.type) {
    case 'k':
      step(ALL8);
      break;
    case 'n': {
      if (frost) step(ALL8);
      else step(KNIGHT);
      if (uid === 'u_assassin') {
        const f = color === 'w' ? 1 : -1;
        step([[f, -1], [f, 1]], true);
      }
      break;
    }
    case 'b':
      slide(DIAG, 7);
      if (uid === 'u_ranger' && !frost) {
        for (const [dr, dc] of ORTH) {
          const mr = r0 + dr, mc = c0 + dc, tr = r0 + dr * 2, tc = c0 + dc * 2;
          if (tr < 0 || tr > 7 || tc < 0 || tc > 7) continue;
          if (board[mr * 8 + mc]) continue;
          const t = tr * 8 + tc;
          const q = board[t];
          if (q && q.color !== color && q.type !== 'k') push(t, 'shoot');
        }
      }
      break;
    case 'r':
      slide(ORTH, uid === 'u_golem' ? 4 : 7);
      break;
    case 'q':
      slide(ALL8, 7);
      break;
    case 'p': {
      const f = color === 'w' ? 1 : -1;
      const nr = r0 + f;
      if (nr < 0 || nr > 7) break;
      const t1 = nr * 8 + c0;
      if (!board[t1]) {
        push(t1);
        const startRow = color === 'w' ? 1 : 6;
        if (r0 === startRow && !frost && !board[t1 + f * 8]) push(t1 + f * 8);
      } else if (uid === 'u_pikeman' && enemyAt(t1)) push(t1);
      for (const dc of [-1, 1]) {
        const nc = c0 + dc;
        if (nc < 0 || nc > 7) continue;
        const t = nr * 8 + nc;
        if (enemyAt(t)) push(t);
      }
      break;
    }
  }
}

// ---------- 走棋結算 ----------

export interface MoveResult {
  board: Cell[];
  /** 實際吃掉（移除）的敵方棋子 */
  captured: Piece | null;
  /** 打中護甲（破盾退回／遠程擊破護甲），不視為吃子 */
  armorBroken: boolean;
  promoted: boolean;
  arcanistTrigger: boolean;
  gryphonArmor: boolean;
  summonSquare: number | null;
}

export function necroSummonSquare(board: Cell[], at: number, color: Color): number | null {
  const enemyBack = color === 'w' ? 7 : 0;
  const r = rowOf(at), c = colOf(at);
  for (const [dr, dc] of NECRO_OFFSETS[color]) {
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
    if (nr === enemyBack) continue;
    const t = nr * 8 + nc;
    if (!board[t]) return t;
  }
  return null;
}

export function promote(p: Piece): Piece {
  return { ...p, type: 'q', unitId: null, hasBaseArmor: false, matriarchAuraConsumed: false };
}
export const isPromotionRow = (color: Color, s: number): boolean => rowOf(s) === (color === 'w' ? 7 : 0);

export function resolveMove(board: Cell[], weather: Weather, move: Move, necroUsed: number, nextId = -1): MoveResult {
  const nb = board.slice();
  const res: MoveResult = {
    board: nb, captured: null, armorBroken: false, promoted: false,
    arcanistTrigger: false, gryphonArmor: false, summonSquare: null,
  };
  const p = board[move.from]!;
  const target = board[move.to];
  if (target && hasArmor(board, weather, move.to)) {
    nb[move.to] = breakArmor(board, weather, move.to);
    res.armorBroken = true;
    return res;
  }
  if (move.kind === 'shoot') {
    nb[move.to] = null;
    res.captured = target;
    return res;
  }
  const rain = weatherAt(weather, move.from) === 'rain';
  const uid = rain ? null : p.unitId;
  let moved: Piece = p;
  nb[move.from] = null;
  res.captured = target;
  if (p.type === 'p' && isPromotionRow(p.color, move.to)) {
    moved = promote(p);
    res.promoted = true;
  }
  if (target) {
    if (uid === 'u_gryphon' && !moved.hasBaseArmor) {
      moved = { ...moved, hasBaseArmor: true };
      res.gryphonArmor = true;
    }
    if (uid === 'u_arcanist') res.arcanistTrigger = true;
  }
  nb[move.to] = moved;
  if (target && uid === 'u_necromancer' && target.type !== 'p' && necroUsed < 2) {
    const s = necroSummonSquare(nb, move.to, p.color);
    if (s !== null) {
      res.summonSquare = s;
      nb[s] = { id: nextId, color: p.color, type: 'p', unitId: null, hasBaseArmor: false, matriarchAuraConsumed: false, snared: false };
    }
  }
  return res;
}

// ---------- 將軍 ----------

const SCRATCH: Move[] = [];

/** 敵方 byColor 是否有任何（未被束縛的）棋子能吃到 target 格 */
export function isAttacked(board: Cell[], weather: Weather, warhorn: number[], target: number, by: Color): boolean {
  const tr = rowOf(target), tc = colOf(target);
  const verify = (from: number): boolean => {
    SCRATCH.length = 0;
    genMoves(board, weather, warhorn, from, SCRATCH);
    for (const m of SCRATCH) if (m.to === target && m.kind === 'move') return true;
    return false;
  };
  for (const [dr, dc] of ALL8) {
    let r = tr + dr, c = tc + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const s = r * 8 + c;
      const q = board[s];
      if (q) {
        if (q.color === by && verify(s)) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  for (const [dr, dc] of KNIGHT) {
    const r = tr + dr, c = tc + dc;
    if (r < 0 || r > 7 || c < 0 || c > 7) continue;
    const q = board[r * 8 + c];
    if (q && q.color === by && q.type === 'n' && verify(r * 8 + c)) return true;
  }
  return false;
}

export function findKing(board: Cell[], color: Color): number {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.type === 'k' && p.color === color) return i;
  }
  return -1;
}

/** 王處於「有效被將軍」狀態？持有護甲的王（灰燼領主）不視為被將軍（§3.3） */
export function kingInCheck(board: Cell[], weather: Weather, warhorn: number[], color: Color): boolean {
  const k = findKing(board, color);
  if (k < 0) return false;
  if (board[k]!.hasBaseArmor) return false;
  return isAttacked(board, weather, warhorn, k, opp(color));
}

export function isInCheck(state: GameState, color: Color = state.turn): boolean {
  return kingInCheck(state.board, state.weather, state.warhorn, color);
}

/**
 * 無合法步時用於區分將死／逼和：目前被將軍，或依 v1.3 §3.8-4（敵方下一個 Start Phase
 * 結算天氣後）受到將軍威脅。所有「無步可走」判定必須統一使用此函式。
 */
export function inCheckForMate(state: GameState, color: Color = state.turn): boolean {
  return isInCheck(state, color) || inCheckDuringEnemyTurn(state.board, state.weather, color);
}

/** 目前行動方（或指定方）的所有合法走法 */
export function legalMoves(state: GameState, color: Color = state.turn): Move[] {
  const out: Move[] = [];
  const pseudo: Move[] = [];
  // 走棋後對手回合進行時的天氣：對手施放的天氣已在其回合開始結算
  const after = tickWeather(state.weather, opp(color));
  const necroUsed = state.sides[color].necroUsed;
  // v1.3 §3.8 統一護欄：施法後的同回合走棋，不可直接吃掉無護甲的敵方國王（持甲領主仍可攻擊破盾）
  const noKingCapture = state.spellCast && color === state.turn;
  for (let i = 0; i < 64; i++) {
    const p = state.board[i];
    if (!p || p.color !== color) continue;
    pseudo.length = 0;
    genMoves(state.board, state.weather, state.warhorn, i, pseudo);
    for (const m of pseudo) {
      if (noKingCapture) {
        const t = state.board[m.to];
        if (t && t.type === 'k' && !t.hasBaseArmor) continue;
      }
      const res = resolveMove(state.board, state.weather, m, necroUsed);
      if (kingInCheck(res.board, after, [], color)) continue;
      out.push({ from: m.from, to: m.to, kind: m.kind });
    }
  }
  return out;
}

/** 施法後（或走棋後）預測對手回合時，指定方的王是否被將軍 */
export function inCheckDuringEnemyTurn(board: Cell[], weather: Weather, color: Color): boolean {
  return kingInCheck(board, tickWeather(weather, opp(color)), [], color);
}

export function drawCards(side: { hand: string[]; deck: string[] }, n: number): { hand: string[]; deck: string[]; drawn: number } {
  const hand = side.hand.slice();
  let deck = side.deck;
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (hand.length >= HAND_LIMIT || deck.length === 0) break;
    hand.push(deck[0]);
    deck = deck.slice(1);
    drawn++;
  }
  return { hand, deck, drawn };
}
