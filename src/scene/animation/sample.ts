// 時間軸取樣：給定計畫與時間，回傳每顆棋子的狀態（純函式）
import { TURN_FRACTION } from './timing';
import type { AnimPlan, PieceSample, PieceTrack, Segment } from './types';
import { restYaw } from './plan';

const TAU = Math.PI * 2;
export function lerpAngle(a: number, b: number, k: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * k;
}
export const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 軌道起點座標（盤面上原本的位置） */
export function trackOrigin(track: PieceTrack): [number, number] | null {
  return track.segments[0] ? track.segments[0].from : null;
}

export function sampleTrack(track: PieceTrack, t: number, color: 'w' | 'b'): PieceSample {
  const rest = restYaw(color);
  const segs = track.segments;
  if (track.appearAt !== undefined && segs.length === 0) {
    const a = clamp01((t - track.appearAt) / 0.2);
    return { state: 'idle', p: 0, t, dur: 0, x: 0, z: 0, yaw: rest, alpha: a, visible: a > 0 };
  }
  if (segs.length === 0) return { state: 'idle', p: 0, t, dur: 0, x: 0, z: 0, yaw: rest, alpha: 1, visible: true };
  let yaw = rest;
  let prevHeading = rest;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (t < s.start) {
      // 段與段之間的空檔：停在前一段終點，朝向前一段 heading
      const prev = segs[i - 1];
      if (prev) return rest_(prev.to, prevHeading, t, prev.start + prev.dur);
      return { state: 'idle', p: 0, t: 0, dur: 0, x: s.from[0], z: s.from[1], yaw: rest, alpha: 1, visible: true };
    }
    if (t < s.start + s.dur) return inSegment(s, t, prevHeading, rest, track);
    prevHeading = s.heading ?? prevHeading;
    yaw = prevHeading;
  }
  const last = segs[segs.length - 1];
  if (last.state === 'death') return { state: 'death', p: 1, t: last.dur, dur: last.dur, x: last.to[0], z: last.to[1], yaw, alpha: 0, visible: false };
  return rest_(last.to, yaw, t, last.start + last.dur, rest);

  function rest_(to: [number, number], from: number, now: number, since: number, target = rest): PieceSample {
    const k = smooth(clamp01((now - since) / 0.2));
    return { state: 'idle', p: 0, t: now, dur: 0, x: to[0], z: to[1], yaw: lerpAngle(from, target, k), alpha: 1, visible: true };
  }
}

function inSegment(s: Segment, t: number, prevHeading: number, rest: number, track: PieceTrack): PieceSample {
  const p = clamp01((t - s.start) / s.dur);
  const heading = s.heading ?? prevHeading;
  const turn = smooth(clamp01(p / TURN_FRACTION));
  const yaw = s.state === 'death' || s.state === 'block' ? heading : lerpAngle(prevHeading, heading, turn);
  const k = s.state === 'walk' ? smooth(p) : 0;
  let alpha = 1;
  if (s.state === 'death') alpha = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
  if (track.appearAt !== undefined) alpha = clamp01((t - track.appearAt) / 0.2);
  return {
    state: s.state, p, t: t - s.start, dur: s.dur,
    x: s.from[0] + (s.to[0] - s.from[0]) * k, z: s.from[1] + (s.to[1] - s.from[1]) * k,
    yaw: s.state === 'death' ? lerpAngle(rest, heading, 1) : yaw, alpha, visible: alpha > 0.001,
  };
}

/** 某一時刻的所有棋子取樣（供測試與場景使用） */
export function sampleAll(plan: AnimPlan, t: number, colorOf: (id: number) => 'w' | 'b'): Map<number, PieceSample> {
  const out = new Map<number, PieceSample>();
  for (const tr of plan.tracks) out.set(tr.pieceId, sampleTrack(tr, t, tr.ghost?.color ?? colorOf(tr.pieceId)));
  return out;
}

/** 箭矢位置（0..1 進度；不在飛行中回傳 null） */
export function sampleProjectile(plan: AnimPlan, t: number): { x: number; z: number; yaw: number; p: number }[] {
  const out: { x: number; z: number; yaw: number; p: number }[] = [];
  for (const pr of plan.projectiles) {
    const p = (t - pr.start) / pr.dur;
    if (p < 0 || p > 1) continue;
    out.push({ x: pr.from[0] + (pr.to[0] - pr.from[0]) * p, z: pr.from[1] + (pr.to[1] - pr.from[1]) * p, yaw: Math.atan2(pr.to[0] - pr.from[0], pr.to[1] - pr.from[1]), p });
  }
  return out;
}

/** 某棋子在計畫結束後的所在格座標（無軌道回傳 null） */
export function stateSequence(track: PieceTrack): string[] {
  return track.segments.map((s) => s.state);
}
