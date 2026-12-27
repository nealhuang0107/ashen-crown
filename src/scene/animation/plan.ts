// 由「走棋前後的局面」產生動畫時間軸（純邏輯，可於 Node 單獨測試）
import type { GameState, Move, Piece } from '../../engine/types';
import { squareToWorld } from '../coords';
import {
  ARROW_FLIGHT, BLOCK_DURATION, DEATH_DURATION, MELEE_SWING, RANGED_DRAW, STRIKE_GAP,
  approachBlock, approachMelee, retreatDuration, walkDuration,
} from './timing';
import type { AnimPlan, FxEvent, PieceTrack, Projectile, Segment, Vec2 } from './types';

const xz = (sq: number): Vec2 => {
  const [x, , z] = squareToWorld(sq);
  return [x, z];
};
const dist = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const headingOf = (a: Vec2, b: Vec2) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const lerp2 = (a: Vec2, b: Vec2, k: number): Vec2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** 白方朝 -z（敵陣），黑方朝 +z */
export const restYaw = (color: 'w' | 'b') => (color === 'w' ? Math.PI : 0);

const snapshot = (p: Piece) => ({ color: p.color, type: p.type, unitId: p.unitId });

const finish = (tracks: PieceTrack[], projectiles: Projectile[], fx: FxEvent[]): AnimPlan => {
  let duration = 0;
  for (const t of tracks) for (const s of t.segments) duration = Math.max(duration, s.start + s.dur);
  for (const p of projectiles) duration = Math.max(duration, p.start + p.dur);
  return { duration: Math.round(duration * 1000) / 1000, tracks, projectiles, fx };
};

/** 一般差異：盤面上位移、消失、新增、護甲消失（用於魔法與走棋附帶效果） */
function diffTracks(before: GameState, after: GameState, skip: Set<number>, tracks: PieceTrack[], fx: FxEvent[], t0 = 0) {
  const afterSq = new Map<number, number>();
  after.board.forEach((p, sq) => p && afterSq.set(p.id, sq));
  before.board.forEach((p, sq) => {
    if (!p || skip.has(p.id)) return;
    const to = afterSq.get(p.id);
    if (to === undefined) {
      tracks.push({ pieceId: p.id, ghost: snapshot(p), segments: [{ state: 'death', start: t0, dur: DEATH_DURATION, from: xz(sq), to: xz(sq) }] });
      fx.push({ kind: 'ash', at: xz(sq), time: t0 + DEATH_DURATION * 0.3 });
    } else if (to !== sq) {
      const a = xz(sq), b = xz(to);
      tracks.push({ pieceId: p.id, segments: [{ state: 'walk', start: t0, dur: 0.35, from: a, to: b, heading: headingOf(a, b) }] });
    } else {
      const q = after.board[to]!;
      if (p.hasBaseArmor && !q.hasBaseArmor) {
        tracks.push({ pieceId: p.id, segments: [{ state: 'block', start: t0, dur: BLOCK_DURATION, from: xz(sq), to: xz(sq) }] });
        fx.push({ kind: 'shield', at: xz(sq), time: t0 });
      }
    }
  });
  after.board.forEach((p, sq) => {
    if (!p || skip.has(p.id)) return;
    if (!before.board.some((b) => b?.id === p.id)) {
      tracks.push({ pieceId: p.id, appearAt: t0 + 0.1, segments: [] });
      fx.push({ kind: 'dust', at: xz(sq), time: t0 + 0.1 });
    }
  });
}

/** 魔法（含 AI）造成的盤面變化：陣亡 death、護甲抵擋 block、位移 walk、召喚淡入 */
export function planSpell(before: GameState, after: GameState): AnimPlan {
  const tracks: PieceTrack[] = [];
  const fx: FxEvent[] = [];
  diffTracks(before, after, new Set(), tracks, fx);
  return finish(tracks, [], fx);
}

/** 走棋：純移動／近戰吃子／破盾退回／遠程射擊（時間軸見規格 §3.5 第 4 點） */
export function planMove(before: GameState, move: Move, after: GameState): AnimPlan {
  const mover = before.board[move.from];
  if (!mover) return planSpell(before, after);
  const victim = before.board[move.to];
  const a = xz(move.from), b = xz(move.to);
  const heading = headingOf(a, b);
  const cells = dist(a, b);
  const tracks: PieceTrack[] = [];
  const projectiles: Projectile[] = [];
  const fx: FxEvent[] = [];
  const broke = after.events.some((e) => e.type === 'armorBreak');
  const skip = new Set<number>([mover.id]);

  if (move.kind === 'shoot' && victim) {
    skip.add(victim.id);
    const hit = RANGED_DRAW + ARROW_FLIGHT;
    tracks.push({ pieceId: mover.id, segments: [{ state: 'attack_ranged', start: 0, dur: RANGED_DRAW + ARROW_FLIGHT + 0.05, from: a, to: a, heading, impact: RANGED_DRAW / (RANGED_DRAW + ARROW_FLIGHT + 0.05) }] });
    projectiles.push({ from: a, to: b, start: RANGED_DRAW, dur: ARROW_FLIGHT });
    if (broke) {
      tracks.push({ pieceId: victim.id, segments: [{ state: 'block', start: hit, dur: BLOCK_DURATION, from: b, to: b }] });
      fx.push({ kind: 'shield', at: b, time: hit });
    } else {
      tracks.push({ pieceId: victim.id, ghost: snapshot(victim), segments: [{ state: 'death', start: hit, dur: DEATH_DURATION, from: b, to: b }] });
      fx.push({ kind: 'spark', at: b, time: hit }, { kind: 'ash', at: b, time: hit + DEATH_DURATION * 0.3 });
    }
  } else if (victim) {
    skip.add(victim.id);
    const stop = lerp2(a, b, Math.max(0, (cells - STRIKE_GAP) / cells));
    if (broke) {
      const A = approachBlock(cells);
      const R = retreatDuration(cells);
      const hit = A + MELEE_SWING * 0.5;
      const segs: Segment[] = [
        { state: 'walk', start: 0, dur: A, from: a, to: stop, heading },
        { state: 'attack_melee', start: A, dur: MELEE_SWING, from: stop, to: stop, heading, impact: 0.5 },
        { state: 'walk', start: A + MELEE_SWING, dur: R, from: stop, to: a, heading: heading + Math.PI },
      ];
      tracks.push({ pieceId: mover.id, segments: segs });
      tracks.push({ pieceId: victim.id, segments: [{ state: 'block', start: hit, dur: BLOCK_DURATION, from: b, to: b, heading: heading + Math.PI }] });
      fx.push({ kind: 'spark', at: b, time: hit }, { kind: 'shield', at: b, time: hit });
    } else {
      const A = approachMelee(cells);
      const hit = A + MELEE_SWING * 0.5;
      tracks.push({
        pieceId: mover.id,
        segments: [
          { state: 'walk', start: 0, dur: A, from: a, to: stop, heading },
          { state: 'attack_melee', start: A, dur: MELEE_SWING, from: stop, to: stop, heading, impact: 0.5 },
          { state: 'walk', start: A + MELEE_SWING, dur: 0.15, from: stop, to: b, heading },
        ],
      });
      tracks.push({ pieceId: victim.id, ghost: snapshot(victim), segments: [{ state: 'death', start: hit, dur: DEATH_DURATION, from: b, to: b, heading: heading + Math.PI }] });
      fx.push({ kind: 'spark', at: b, time: hit }, { kind: 'ash', at: b, time: hit + DEATH_DURATION * 0.3 });
    }
  } else {
    tracks.push({ pieceId: mover.id, segments: [{ state: 'walk', start: 0, dur: walkDuration(cells), from: a, to: b, heading }] });
  }
  // 附帶效果（死靈召喚、獅鷲護甲等）：其餘棋子的差異
  diffTracks(before, after, skip, tracks, fx);
  return finish(tracks, projectiles, fx);
}
