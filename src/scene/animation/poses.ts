// 關節姿態函式：依動作狀態與進度，直接設定 Rig 的關節旋轉／位移（程式化動畫，無需外部骨骼）。
import type { Rig } from '../character/kit';
import type { PieceSample } from './types';

export interface PoseOptions {
  /** 全域秒數（idle 呼吸用） */
  time: number;
  /** Eco：關閉披風次要擺動，其餘動作完整保留 */
  eco: boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (k: number) => {
  const c = clamp01(k);
  return c * c * (3 - 2 * c);
};

function resetPose(rig: Rig) {
  for (const o of Object.values(rig.joints)) {
    const b = o.userData.base as { px: number; py: number; pz: number; rx: number; ry: number; rz: number };
    o.rotation.set(b.rx, b.ry, b.rz);
    o.position.set(b.px, b.py, b.pz);
  }
  rig.body.rotation.set(0, 0, 0);
  rig.body.position.set(0, 0, 0);
  const arrow = rig.joints.arrow;
  if (arrow) arrow.visible = false;
}

type Axis = 'rx' | 'ry' | 'rz' | 'px' | 'py' | 'pz';
function add(rig: Rig, joint: string, axis: Axis, v: number) {
  const o = rig.joints[joint];
  if (!o) return;
  switch (axis) {
    case 'rx': o.rotation.x += v; break;
    case 'ry': o.rotation.y += v; break;
    case 'rz': o.rotation.z += v; break;
    case 'px': o.position.x += v; break;
    case 'py': o.position.y += v; break;
    case 'pz': o.position.z += v; break;
  }
}

function idle(rig: Rig, o: PoseOptions) {
  const ph = rig.phase;
  const b = Math.sin(o.time * 1.7 + ph);
  add(rig, 'torso', 'rx', b * 0.015);
  add(rig, 'hips', 'py', b * 0.004);
  add(rig, 'armL', 'rz', b * 0.02);
  add(rig, 'armR', 'rz', -b * 0.02);
  add(rig, 'head', 'ry', Math.sin(o.time * 0.6 + ph) * 0.09);
  if (!o.eco) add(rig, 'cape', 'rx', Math.sin(o.time * 1.3 + ph) * 0.05);
  if (rig.def.kind === 'mounted') {
    add(rig, 'neck', 'rx', Math.sin(o.time * 1.1 + ph) * 0.04);
    if (!o.eco) add(rig, 'tail', 'rz', Math.sin(o.time * 2 + ph) * 0.15);
  }
}

function walk(rig: Rig, s: PieceSample, o: PoseOptions) {
  const kind = rig.def.kind;
  const env = Math.min(1, s.p / 0.12, (1 - s.p) / 0.12 + 0.15);
  const f = kind === 'golem' ? 1.5 : kind === 'mounted' ? 3.6 : kind === 'assassin' ? 3.4 : 2.5;
  const phi = s.t * Math.PI * 2 * f;
  const sn = Math.sin(phi);
  if (kind === 'mounted') {
    const gal = (name: string, off: number, amp: number) => {
      const v = Math.sin(phi + off);
      add(rig, name, 'rx', v * amp * env);
      add(rig, name + 'Low', 'rx', Math.max(0, -v) * 1.0 * env);
    };
    gal('legFL', 0, 0.85);
    gal('legFR', 0.7, 0.85);
    gal('legBL', Math.PI, 0.75);
    gal('legBR', Math.PI + 0.7, 0.75);
    add(rig, 'hips', 'py', Math.abs(sn) * 0.05 * env);
    add(rig, 'hips', 'rx', sn * 0.06 * env);
    add(rig, 'neck', 'rx', Math.sin(phi + 1) * 0.1 * env);
    add(rig, 'torso', 'rx', 0.18 * env);
    if (!o.eco) add(rig, 'tail', 'rx', Math.sin(phi + 2) * 0.2 * env);
    add(rig, 'cape', 'rx', 0.4 * env);
    return;
  }
  const amp = kind === 'golem' ? 0.5 : 0.75;
  add(rig, 'legL', 'rx', sn * amp * env);
  add(rig, 'legR', 'rx', -sn * amp * env);
  add(rig, 'shinL', 'rx', Math.max(0, -sn) * 0.9 * env);
  add(rig, 'shinR', 'rx', Math.max(0, sn) * 0.9 * env);
  add(rig, 'armL', 'rx', -sn * 0.5 * env);
  add(rig, 'armR', 'rx', sn * 0.5 * env);
  add(rig, 'hips', 'py', Math.abs(sn) * (kind === 'golem' ? 0.04 : 0.03) * env);
  if (kind === 'golem') add(rig, 'hips', 'rz', sn * 0.05 * env);
  add(rig, 'torso', 'rx', (kind === 'assassin' ? 0.12 : 0.08) * env);
  add(rig, 'torso', 'ry', sn * 0.1 * env);
  add(rig, 'cape', 'rx', 0.3 * env);
}

function melee(rig: Rig, s: PieceSample) {
  const p = s.p;
  const w = smooth(p / 0.45);
  const st = smooth((p - 0.4) / 0.15);
  const r = smooth((p - 0.6) / 0.4);
  const A = w * (1 - st); // 蓄力
  const S = st * (1 - r); // 打擊
  const kind = rig.def.kind;
  const style = rig.def.attack === 'bow' ? 'slash' : rig.def.attack;
  if (kind === 'mounted') {
    add(rig, 'hips', 'rx', -0.22 * A + 0.1 * S);
    add(rig, 'legFL', 'rx', -0.9 * A + 0.5 * S);
    add(rig, 'legFR', 'rx', -0.9 * A + 0.5 * S);
    add(rig, 'armR', 'rx', 0.2 * A - 0.5 * S);
    add(rig, 'torso', 'rx', 0.2 * S);
    add(rig, 'hips', 'pz', 0.12 * S);
    return;
  }
  add(rig, 'hips', 'pz', (style === 'smash' ? 0.06 : 0.12) * S);
  add(rig, 'legL', 'rx', -0.35 * S + 0.1 * A);
  add(rig, 'legR', 'rx', 0.3 * S - 0.1 * A);
  switch (style) {
    case 'slash':
      add(rig, 'armR', 'rx', -2.4 * A + 0.35 * S);
      add(rig, 'foreR', 'rx', 0.7 * S);
      add(rig, 'torso', 'ry', -0.35 * A + 0.4 * S);
      add(rig, 'torso', 'rx', 0.15 * S);
      break;
    case 'thrust':
      add(rig, 'armR', 'rx', 0.5 * A - 1.0 * S);
      add(rig, 'foreR', 'rx', 0.8 * S);
      add(rig, 'torso', 'rx', 0.2 * S);
      add(rig, 'torso', 'ry', -0.2 * A + 0.2 * S);
      break;
    case 'smash':
      add(rig, 'armR', 'rx', -2.6 * A + 0.3 * S);
      add(rig, 'armL', 'rx', -2.6 * A + 0.3 * S);
      add(rig, 'torso', 'rx', -0.25 * A + 0.4 * S);
      add(rig, 'hips', 'py', -0.05 * S);
      break;
    case 'dual':
      add(rig, 'armR', 'rz', 1.0 * A - 0.6 * S);
      add(rig, 'armL', 'rz', -1.0 * A + 0.6 * S);
      add(rig, 'armR', 'rx', -1.0 * S);
      add(rig, 'armL', 'rx', -1.0 * S);
      add(rig, 'torso', 'ry', -0.4 * A + 0.5 * S);
      break;
    case 'cast':
      add(rig, 'armR', 'rx', -2.2 * A + 0.9 * S);
      add(rig, 'foreR', 'rx', 0.6 * S);
      add(rig, 'torso', 'rx', -0.1 * A + 0.15 * S);
      break;
  }
}

function ranged(rig: Rig, s: PieceSample) {
  const impact = 0.44;
  const e = smooth(s.p / 0.12) * (1 - smooth((s.p - 0.8) / 0.2));
  const d = smooth(s.p / impact) * (s.p < impact ? 1 : 0);
  const rel = s.p >= impact ? 1 - smooth((s.p - impact) / 0.3) : 1;
  add(rig, 'torso', 'ry', 0.45 * e);
  add(rig, 'armL', 'rx', -1.5 * e);
  add(rig, 'foreL', 'rx', 0.85 * e);
  add(rig, 'armR', 'rx', -1.45 * e);
  add(rig, 'foreR', 'rx', -1.3 * d * e + 0.3 * e * (s.p >= impact ? rel : 0));
  add(rig, 'head', 'ry', -0.3 * e);
  const arrow = rig.joints.arrow;
  if (arrow) arrow.visible = s.p > 0.04 && s.p < impact;
}

function block(rig: Rig, s: PieceSample) {
  const a = Math.pow(Math.sin(clamp01(s.p) * Math.PI), 0.6);
  add(rig, 'torso', 'rx', -0.15 * a);
  add(rig, 'hips', 'pz', -0.08 * a);
  if (rig.def.kind === 'mounted') {
    add(rig, 'hips', 'rx', -0.18 * a);
    add(rig, 'legFL', 'rx', -0.6 * a);
    add(rig, 'legFR', 'rx', -0.6 * a);
    add(rig, 'armL', 'rx', -0.9 * a);
    return;
  }
  add(rig, 'legL', 'rx', 0.2 * a);
  add(rig, 'legR', 'rx', -0.2 * a);
  add(rig, 'shinL', 'rx', 0.25 * a);
  add(rig, 'shinR', 'rx', 0.25 * a);
  if (rig.def.shield) {
    add(rig, 'armL', 'rx', -1.0 * a);
    add(rig, 'foreL', 'rx', -0.5 * a);
    add(rig, 'armL', 'rz', 0.3 * a);
  } else {
    add(rig, 'armL', 'rx', -1.2 * a);
    add(rig, 'armR', 'rx', -1.2 * a);
    add(rig, 'armL', 'rz', 0.5 * a);
    add(rig, 'armR', 'rz', -0.5 * a);
    add(rig, 'foreL', 'rx', -0.6 * a);
    add(rig, 'foreR', 'rx', -0.6 * a);
  }
}

function death(rig: Rig, s: PieceSample) {
  const k = smooth(s.p);
  const stag = smooth(s.p / 0.5);
  const fall = smooth((s.p - 0.4) / 0.6);
  add(rig, 'torso', 'rx', -0.5 * stag);
  add(rig, 'head', 'rx', -0.3 * stag);
  add(rig, 'armR', 'rx', -0.8 * stag);
  add(rig, 'armL', 'rz', 0.7 * stag);
  add(rig, 'hips', 'py', -0.1 * k);
  if (rig.def.kind === 'mounted') {
    add(rig, 'hips', 'rz', 0.0);
    for (const n of ['legFL', 'legFR', 'legBL', 'legBR']) add(rig, n, 'rx', -0.9 * k);
    rig.body.rotation.z = -1.25 * fall;
    rig.body.position.y = 0.06 * fall;
  } else {
    add(rig, 'legL', 'rx', -0.2 * k);
    add(rig, 'shinL', 'rx', 0.4 * k);
    add(rig, 'legR', 'rx', -1.1 * k);
    add(rig, 'shinR', 'rx', 1.3 * k);
    rig.body.rotation.x = -1.4 * fall;
    rig.body.position.y = 0.1 * fall;
    rig.body.position.z = -0.18 * fall;
  }
}

/** 套用姿態（每幀呼叫；先還原基準姿態再疊加動作） */
export function applyPose(rig: Rig, s: Pick<PieceSample, 'state' | 'p' | 't'>, o: PoseOptions) {
  resetPose(rig);
  const sample = s as PieceSample;
  switch (s.state) {
    case 'walk': walk(rig, sample, o); break;
    case 'attack_melee': melee(rig, sample); break;
    case 'attack_ranged': ranged(rig, sample); break;
    case 'block': block(rig, sample); break;
    case 'death': death(rig, sample); break;
    default: idle(rig, o);
  }
}
