// 16 種兵種的關節人形定義（程式化、零外部素材）。
// 座標：+z 為面向、+x 為角色右側；原點在棋格中心地面。關節樹：hips → torso → head / cape / armL→foreL / armR→foreR；hips → legL→shinL / legR→shinR。
// 騎兵：hips 為戰馬軀幹（四條馬腿、頸、頭、尾），torso 為馬上騎士；石魔、刺客沿用同名關節。
import type { Color as Faction, PieceType } from '../../engine/types';
import {
  box, cone, cyl, dodeca, limb, octa, sph,
  type AttackStyle, type CharacterDef, type JointDef, type Part, type V3,
} from './kit';

export type CharacterKey = string;

const PAL: Record<'w' | 'b', Record<'steel' | 'steelD' | 'cloth' | 'cloth2' | 'trim' | 'leather' | 'skin' | 'dark' | 'wood' | 'bone', string>> = {
  w: { steel: '#b8bec8', steelD: '#8a909b', cloth: '#e6d5b8', cloth2: '#b9a37c', trim: '#c89b3c', leather: '#6b4a2f', skin: '#d6a984', dark: '#4a4036', wood: '#6a4a2a', bone: '#e9e2cf' },
  b: { steel: '#33343d', steelD: '#1d1e24', cloth: '#4a1419', cloth2: '#2a2a31', trim: '#b06a3b', leather: '#2b1d16', skin: '#a8826c', dark: '#121216', wood: '#33231a', bone: '#cfc8b4' },
} as const;
type Pal = (typeof PAL)['w'] & { tint?: string };
type PalT = Pal;
const GLOW = { blue: '#5aa2ff', green: '#6dff9a', red: '#e0301f', gold: '#ffcf5a', purple: '#b35aff', ember: '#ff8a2a' };

const REST_FORE = -0.9;
const part = (g: Part['g'], m: Part['m'], c: string, p?: V3, r?: V3, s?: V3): Part => ({ g, m, c, p, r, s });

type Helm = 'kettle' | 'visor' | 'hood' | 'mitre' | 'crown' | 'spike' | 'pointed' | 'bone' | 'winged' | 'war' | 'cowl';
type Weapon = 'spear' | 'pike' | 'sword' | 'greatsword' | 'halberd' | 'mace' | 'staff' | 'scythe' | 'rapier' | 'dagger' | 'lance' | 'none';
type Offhand = 'round' | 'tower' | 'kite' | 'orb' | 'bow' | 'dagger' | 'none';

interface Style {
  key: string;
  attack: AttackStyle;
  scale?: number;
  width?: number;
  helm: Helm;
  torso: 'plate' | 'mail' | 'robe' | 'leather';
  pauldrons?: boolean;
  cape?: 'short' | 'long';
  capeC?: 'cloth' | 'cloth2' | 'trim';
  right: Weapon;
  left: Offhand;
  quiver?: boolean;
  glow?: string;
  crouch?: boolean;
  mounted?: boolean;
  /** 披風／長袍的醒目色 */
  tint?: string;
}

function headParts(h: Helm, P: Pal, glow?: string): Part[] {
  const skin = part(sph(0.07, 6, 4), 'matte', P.skin, [0, 0.07, 0.005]);
  switch (h) {
    case 'kettle':
      return [skin, part(cyl(0.1, 0.1, 0.02, 6), 'metal', P.steel, [0, 0.12, 0]), part(sph(0.08, 6, 3), 'metal', P.steel, [0, 0.115, 0], undefined, [1, 0.85, 1])];
    case 'war':
      return [skin, part(cyl(0.1, 0.1, 0.02, 6), 'metal', P.steel, [0, 0.12, 0]), part(sph(0.08, 6, 3), 'metal', P.steel, [0, 0.115, 0], undefined, [1, 0.85, 1]), part(box(0.02, 0.09, 0.015), 'metal', P.steelD, [0, 0.07, 0.075]), part(cone(0.02, 0.1, 3), 'cloth', P.tint ?? P.trim, [0, 0.2, -0.02])];
    case 'visor':
      return [part(sph(0.085, 6, 4), 'metal', P.steel, [0, 0.085, 0]), part(box(0.11, 0.022, 0.012), 'matte', P.dark, [0, 0.085, 0.082]), part(cone(0.02, 0.1, 3), 'cloth', P.trim, [0, 0.19, -0.01])];
    case 'hood':
      return [skin, part(cone(0.115, 0.2, 6), 'cloth', P.cloth2, [0, 0.13, -0.01]), part(cyl(0.1, 0.11, 0.05, 6, true), 'cloth', P.cloth2, [0, 0.03, -0.015])];
    case 'cowl':
      return [part(sph(0.07, 6, 4), 'matte', P.dark, [0, 0.07, 0.01]), part(cone(0.12, 0.2, 6), 'cloth', P.cloth2, [0, 0.13, -0.02]), part(cyl(0.105, 0.115, 0.06, 6, true), 'cloth', P.cloth2, [0, 0.02, -0.02])];
    case 'mitre':
      return [skin, part(cone(0.08, 0.22, 4), 'cloth', P.cloth, [0, 0.19, 0]), part(cyl(0.082, 0.082, 0.03, 4, true), 'metal', P.trim, [0, 0.12, 0])];
    case 'crown':
      return [skin, part(cyl(0.082, 0.078, 0.045, 6, true), 'metal', P.trim, [0, 0.14, 0]), ...[0, 1, 2, 3, 4].map((i) => part(cone(0.016, 0.06, 3), 'metal', P.trim, [Math.sin((i / 5) * 6.283) * 0.075, 0.185, Math.cos((i / 5) * 6.283) * 0.075]))];
    case 'spike':
      return [skin, part(cyl(0.086, 0.08, 0.05, 6, true), 'metal', P.trim, [0, 0.14, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => part(cone(0.014, 0.11, 3), 'metal', P.trim, [Math.sin((i / 6) * 6.283) * 0.08, 0.2, Math.cos((i / 6) * 6.283) * 0.08], [Math.cos((i / 6) * 6.283) * 0.25, 0, -Math.sin((i / 6) * 6.283) * 0.25]))];
    case 'pointed':
      return [skin, part(cone(0.1, 0.3, 6), 'cloth', P.cloth2, [0, 0.27, -0.005], [-0.12, 0, 0]), part(cyl(0.15, 0.15, 0.015, 6), 'cloth', P.cloth2, [0, 0.125, 0])];
    case 'bone':
      return [part(sph(0.07, 6, 4), 'matte', P.bone, [0, 0.07, 0.01]), part(cone(0.12, 0.2, 6), 'cloth', P.dark, [0, 0.13, -0.02]), part(box(0.03, 0.03, 0.01), 'glow', glow ?? GLOW.green, [-0.025, 0.08, 0.075]), part(box(0.03, 0.03, 0.01), 'glow', glow ?? GLOW.green, [0.025, 0.08, 0.075])];
    case 'winged':
      return [skin, part(cyl(0.1, 0.1, 0.02, 6), 'metal', P.steel, [0, 0.12, 0]), part(sph(0.08, 6, 3), 'metal', P.steel, [0, 0.115, 0], undefined, [1, 0.85, 1]), ...[-1, 1].map((s) => part(cone(0.03, 0.16, 3), 'metal', P.trim, [s * 0.1, 0.16, -0.01], [0, 0, -s * 0.9]))];
  }
}

function weaponParts(w: Weapon, P: Pal, glow?: string): Part[] {
  const hand: V3 = [0, -0.16, 0];
  const wd = (len: number, r: number, c = P.wood): Part => part(cyl(r, r, len, 4, true), 'matte', c, [hand[0], hand[1], hand[2] + len / 2 - 0.1], [Math.PI / 2, 0, 0]);
  switch (w) {
    case 'spear':
      return [wd(0.7, 0.012), part(cone(0.025, 0.1, 4), 'metal', P.steel, [0, hand[1], 0.66], [Math.PI / 2, 0, 0])];
    case 'pike':
      return [wd(1.0, 0.012), part(cone(0.025, 0.12, 4), 'metal', P.steel, [0, hand[1], 0.96], [Math.PI / 2, 0, 0])];
    case 'lance':
      return [wd(1.0, 0.016), part(cone(0.03, 0.16, 4), 'metal', P.trim, [0, hand[1], 0.98], [Math.PI / 2, 0, 0]), part(cyl(0.05, 0.03, 0.06, 4, true), 'metal', P.trim, [0, hand[1], 0.12], [Math.PI / 2, 0, 0])];
    case 'halberd':
      return [wd(0.75, 0.013), part(box(0.1, 0.03, 0.12), 'metal', P.steel, [0, hand[1] + 0.03, 0.62]), part(cone(0.02, 0.1, 4), 'metal', P.steel, [0, hand[1], 0.74], [Math.PI / 2, 0, 0])];
    case 'sword':
      return [part(box(0.03, 0.012, 0.36), 'metal', P.steel, [0, hand[1], 0.26]), part(box(0.1, 0.02, 0.02), 'metal', P.trim, [0, hand[1], 0.07])];
    case 'rapier':
      return [part(box(0.014, 0.008, 0.42), 'metal', P.steel, [0, hand[1], 0.3]), part(sph(0.03, 4, 3), 'metal', P.trim, [0, hand[1], 0.07])];
    case 'greatsword':
      return [part(box(0.05, 0.014, 0.56), 'metal', P.steel, [0, hand[1], 0.36]), part(box(0.14, 0.024, 0.024), 'metal', P.trim, [0, hand[1], 0.08]), part(box(0.016, 0.016, 0.3), 'glow', glow ?? GLOW.ember, [0, hand[1] + 0.009, 0.38])];
    case 'mace':
      return [wd(0.4, 0.012), part(sph(0.06, 5, 3), 'metal', P.steel, [0, hand[1], 0.42]), part(cone(0.02, 0.06, 4), 'metal', P.trim, [0, hand[1] + 0.06, 0.42])];
    case 'staff':
      return [wd(0.9, 0.012), part(octa(0.055), 'glow', glow ?? GLOW.blue, [0, hand[1], 0.88])];
    case 'scythe':
      return [wd(0.9, 0.012, P.dark), part(box(0.01, 0.03, 0.2), 'metal', P.bone, [0, hand[1] + 0.12, 0.85], [0, 0.3, 0.9]), part(octa(0.03), 'glow', glow ?? GLOW.green, [0, hand[1], 0.92])];
    case 'dagger':
      return [part(cone(0.025, 0.2, 3), 'metal', P.steel, [0, hand[1], -0.12], [-Math.PI / 2, 0, 0]), part(box(0.05, 0.015, 0.015), 'metal', P.trim, [0, hand[1], 0.0])];
    case 'none':
      return [];
  }
}

function offhandParts(o: Offhand, P: Pal, glow?: string): { parts: Part[]; shield: boolean } {
  const rot: V3 = [-REST_FORE, 0, 0];
  switch (o) {
    case 'round':
      return { shield: true, parts: [part(cyl(0.15, 0.15, 0.03, 8), 'metal', P.steelD, [0, -0.05, 0.1], [Math.PI / 2 - REST_FORE - 0.0, 0, 0]), part(sph(0.04, 5, 3), 'metal', P.trim, [0, -0.05 + 0.0, 0.13], undefined, [1, 1, 0.8])] };
    case 'kite':
      return { shield: true, parts: [part(box(0.24, 0.34, 0.03), 'metal', P.steelD, [0, -0.06, 0.1], rot), part(box(0.05, 0.3, 0.012), 'metal', P.trim, [0, -0.06, 0.12], rot), part(box(0.2, 0.05, 0.012), 'metal', P.trim, [0, -0.0, 0.12], rot)] };
    case 'tower':
      return { shield: true, parts: [part(box(0.3, 0.46, 0.035), 'metal', P.steelD, [0, -0.05, 0.11], rot), part(box(0.06, 0.4, 0.012), 'metal', P.trim, [0, -0.05, 0.13], rot), part(box(0.26, 0.06, 0.012), 'metal', P.trim, [0, 0.04, 0.13], rot)] };
    case 'orb':
      return { shield: false, parts: [part(sph(0.05, 6, 4), 'glow', glow ?? GLOW.blue, [0, -0.19, 0.04])] };
    case 'bow':
      return { shield: false, parts: [part(cyl(0.012, 0.012, 0.62, 4, true), 'matte', P.wood, [0, -0.1, 0.04], [0.15, 0, 0]), part(cyl(0.004, 0.004, 0.6, 3, true), 'matte', P.cloth, [0, -0.1, 0.0], [0.0, 0, 0])] };
    case 'dagger':
      return { shield: false, parts: weaponParts('dagger', P) };
    case 'none':
      return { shield: false, parts: [] };
  }
}

function humanoid(st: Style, f: Faction): CharacterDef {
  const P: PalT = { ...PAL[f], tint: st.tint };
  const W = st.width ?? 1;
  const crouch = !!st.crouch;
  const robe = st.torso === 'robe';
  const bodyC = st.torso === 'plate' ? P.steel : st.torso === 'mail' ? P.steelD : st.torso === 'robe' ? (st.tint ?? P.cloth) : P.leather;
  const clothC = st.tint ?? P.cloth;
  const off = offhandParts(st.left, P, st.glow);
  const joints: JointDef[] = [];
  const hipY = crouch ? 0.4 : 0.46;
  joints.push({ name: 'hips', parent: null, pos: [0, hipY, 0], parts: [part(cyl(0.1 * W, 0.095 * W, 0.1, 6), 'cloth', P.leather, [0, 0, 0])] });
  const legPart = (s: number): JointDef[] => [
    { name: s < 0 ? 'legL' : 'legR', parent: 'hips', pos: [s * 0.075 * W, -0.03, 0], rot: crouch ? [-0.55, 0, 0] : undefined, parts: [limb(0.21, 0.055, 0.045, 'metal', robe ? P.cloth2 : P.steelD)] },
    { name: s < 0 ? 'shinL' : 'shinR', parent: s < 0 ? 'legL' : 'legR', pos: [0, -0.21, 0], rot: crouch ? [0.95, 0, 0] : undefined, parts: [limb(0.2, 0.045, 0.04, 'metal', robe ? P.cloth2 : P.steel), part(box(0.085, 0.06, 0.15), 'matte', P.leather, [0, -0.2, 0.03])] },
  ];
  joints.push(...legPart(-1), ...legPart(1));
  const torsoParts: Part[] = [part(cyl(0.135 * W, 0.105 * W, 0.3, 6), robe ? 'cloth' : 'metal', bodyC, [0, 0.15, 0])];
  if (st.torso === 'plate' || st.torso === 'mail') torsoParts.push(part(box(0.2 * W, 0.2, 0.05), 'metal', st.torso === 'plate' ? P.steelD : P.steel, [0, 0.17, 0.085]));
  if (st.torso !== 'robe') torsoParts.push(part(box(0.15 * W, 0.26, 0.02), 'cloth', clothC, [0, 0.0, 0.1]));
  if (robe) torsoParts.push(part(cyl(0.12, 0.2 * W, 0.44, 6, true), 'cloth', st.tint ?? P.cloth, [0, -0.12, 0]), part(box(0.14, 0.4, 0.015), 'cloth', P.trim, [0, -0.1, 0.11]));
  if (st.quiver) torsoParts.push(part(cyl(0.035, 0.03, 0.26, 5), 'matte', P.leather, [0.07, 0.2, -0.13], [0.3, 0, -0.2]), part(cone(0.012, 0.06, 3), 'matte', P.cloth, [0.1, 0.34, -0.17]));
  if (crouch) joints[0].rot = [0.0, 0, 0];
  joints.push({ name: 'torso', parent: 'hips', pos: [0, 0.04, 0], rot: crouch ? [0.5, 0, 0] : undefined, parts: torsoParts });
  joints.push({ name: 'head', parent: 'torso', pos: [0, 0.33, 0], rot: crouch ? [-0.3, 0, 0] : undefined, parts: headParts(st.helm, P, st.glow) });
  if (st.cape) {
    const len = st.cape === 'long' ? 0.52 : 0.3;
    joints.push({ name: 'cape', parent: 'torso', pos: [0, 0.29, -0.12], rot: [0.12, 0, 0], parts: [part(box(0.27 * W, len, 0.02), 'cloth', st.tint ?? P[st.capeC ?? 'cloth2'], [0, -len / 2, -0.01]), part(box(0.28 * W, 0.03, 0.025), 'metal', P.trim, [0, -0.01, -0.01])] });
  }
  const arm = (s: number): JointDef[] => {
    const L = s < 0;
    const sh: Part[] = [limb(0.15, 0.045, 0.038, 'metal', st.torso === 'robe' ? clothC : P.steel)];
    if (st.pauldrons) sh.push(part(sph(0.08, 5, 3), 'metal', P.steel, [0, 0.01, 0], undefined, [1, 0.7, 1.1]), part(box(0.14, 0.02, 0.12), 'metal', P.trim, [0, 0.045, 0]));
    const fore: Part[] = [limb(0.15, 0.038, 0.032, 'metal', P.steel), part(sph(0.035, 4, 3), 'matte', P.leather, [0, -0.16, 0])];
    fore.push(...(L ? off.parts : weaponParts(st.right, P, st.glow)));
    const j: JointDef[] = [
      { name: L ? 'armL' : 'armR', parent: 'torso', pos: [s * 0.185 * W, 0.27, 0], rot: [crouch ? 0.3 : 0.0, 0, s * 0.12], parts: sh },
      { name: L ? 'foreL' : 'foreR', parent: L ? 'armL' : 'armR', pos: [0, -0.15, 0], rot: [REST_FORE, 0, 0], parts: fore },
    ];
    if (!L && st.attack === 'bow') j.push({ name: 'arrow', parent: 'foreR', pos: [0, -0.16, 0], hidden: true, parts: [part(cyl(0.006, 0.006, 0.4, 3, true), 'matte', P.wood, [0, 0, 0.0], [Math.PI / 2, 0, 0]), part(cone(0.014, 0.05, 3), 'metal', P.steel, [0, 0, 0.22], [Math.PI / 2, 0, 0], undefined)] });
    return j;
  };
  joints.push(...arm(-1), ...arm(1));
  return { key: st.key, kind: st.crouch ? 'assassin' : 'humanoid', attack: st.attack, scale: st.scale ?? 1, shield: off.shield, joints };
}

function mounted(st: Style, f: Faction): CharacterDef {
  const P: PalT = { ...PAL[f], tint: st.tint };
  const horseC = f === 'w' ? '#d8d0c0' : '#2a2a30';
  const barding = f === 'w' ? P.steel : P.steelD;
  const clothC = st.tint ?? P.cloth;
  const joints: JointDef[] = [];
  const hipY = 0.5;
  joints.push({
    name: 'hips', parent: null, pos: [0, hipY, 0],
    parts: [
      part(cyl(0.15, 0.15, 0.6, 6), 'cloth', horseC, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(box(0.3, 0.16, 0.24), 'metal', barding, [0, 0.02, 0.2]),
      part(box(0.32, 0.03, 0.34), 'cloth', clothC, [0, 0.12, -0.02]),
      part(cyl(0.05, 0.04, 0.2, 4, true), 'metal', P.steelD, [-0.15, 0.18, -0.02], [0.3, 0, 0.5]),
      part(cyl(0.05, 0.04, 0.2, 4, true), 'metal', P.steelD, [0.15, 0.18, -0.02], [0.3, 0, -0.5]),
    ],
  });
  const leg = (name: string, x: number, z: number): JointDef[] => [
    { name, parent: 'hips', pos: [x, -0.07, z], parts: [limb(0.25, 0.055, 0.04, 'cloth', horseC)] },
    { name: name + 'Low', parent: name, pos: [0, -0.25, 0], parts: [limb(0.22, 0.04, 0.032, 'cloth', horseC), part(box(0.06, 0.04, 0.07), 'metal', P.steelD, [0, -0.22, 0.01])] },
  ];
  joints.push(...leg('legFL', -0.1, 0.22), ...leg('legFR', 0.1, 0.22), ...leg('legBL', -0.1, -0.22), ...leg('legBR', 0.1, -0.22));
  joints.push({ name: 'neck', parent: 'hips', pos: [0, 0.1, 0.3], rot: [0.55, 0, 0], parts: [part(cyl(0.07, 0.1, 0.3, 5, true), 'cloth', horseC, [0, 0.14, 0]), part(box(0.04, 0.26, 0.07), 'cloth', P.dark, [0, 0.16, -0.06])] });
  joints.push({
    name: 'horseHead', parent: 'neck', pos: [0, 0.3, 0.02], rot: [0.7, 0, 0],
    parts: [part(box(0.11, 0.1, 0.24), 'cloth', horseC, [0, 0.03, 0.08]), part(box(0.115, 0.03, 0.14), 'metal', barding, [0, 0.085, 0.1]), part(cone(0.018, 0.07, 3), 'cloth', horseC, [-0.04, 0.1, -0.03]), part(cone(0.018, 0.07, 3), 'cloth', horseC, [0.04, 0.1, -0.03])],
  });
  joints.push({ name: 'tail', parent: 'hips', pos: [0, 0.05, -0.31], rot: [0.5, 0, 0], parts: [part(cone(0.04, 0.3, 4), 'cloth', P.dark, [0, -0.15, 0], [Math.PI, 0, 0])] });
  // 騎士上半身
  const bodyC = P.steel;
  joints.push({
    name: 'torso', parent: 'hips', pos: [0, 0.14, -0.02],
    parts: [part(cyl(0.12, 0.1, 0.26, 6), 'metal', bodyC, [0, 0.13, 0]), part(box(0.18, 0.16, 0.05), 'metal', P.steelD, [0, 0.15, 0.08]), part(box(0.14, 0.2, 0.02), 'cloth', clothC, [0, 0.0, 0.09])],
  });
  joints.push({ name: 'head', parent: 'torso', pos: [0, 0.27, 0], parts: headParts(st.helm, P) });
  if (st.cape) joints.push({ name: 'cape', parent: 'torso', pos: [0, 0.24, -0.11], rot: [0.2, 0, 0], parts: [part(box(0.24, 0.4, 0.02), 'cloth', clothC, [0, -0.2, -0.01])] });
  const arm = (s: number): JointDef[] => {
    const L = s < 0;
    const fore: Part[] = [limb(0.13, 0.036, 0.03, 'metal', P.steel), part(sph(0.032, 4, 3), 'matte', P.leather, [0, -0.14, 0])];
    if (!L) fore.push(...weaponParts(st.right, P));
    else if (st.left === 'kite' || st.left === 'round') fore.push(...offhandParts(st.left, P).parts);
    return [
      { name: L ? 'armL' : 'armR', parent: 'torso', pos: [s * 0.17, 0.22, 0], rot: [0, 0, s * 0.15], parts: [limb(0.13, 0.04, 0.034, 'metal', P.steel), part(sph(0.065, 5, 3), 'metal', P.steel, [0, 0.01, 0], undefined, [1, 0.7, 1])] },
      { name: L ? 'foreL' : 'foreR', parent: L ? 'armL' : 'armR', pos: [0, -0.13, 0], rot: [REST_FORE, 0, 0], parts: fore },
    ];
  };
  joints.push(...arm(-1), ...arm(1));
  return { key: st.key, kind: 'mounted', attack: 'thrust', scale: st.scale ?? 1, shield: st.left !== 'none', joints };
}

function golem(f: Faction): CharacterDef {
  const P = PAL[f];
  const rock = f === 'w' ? '#7a756a' : '#3b3835';
  const rock2 = f === 'w' ? '#5d594f' : '#2b2927';
  const rune = f === 'w' ? GLOW.gold : GLOW.ember;
  const joints: JointDef[] = [];
  joints.push({ name: 'hips', parent: null, pos: [0, 0.4, 0], parts: [part(box(0.3, 0.14, 0.2), 'stone', rock2)] });
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'legL' : 'legR';
    joints.push({ name: n, parent: 'hips', pos: [s * 0.1, -0.05, 0], parts: [limb(0.3, 0.085, 0.075, 'stone', rock2, 5), part(box(0.17, 0.08, 0.22), 'stone', rock, [0, -0.32, 0.03])] });
  }
  joints.push({
    name: 'torso', parent: 'hips', pos: [0, 0.07, 0],
    parts: [part(box(0.4, 0.32, 0.28), 'stone', rock, [0, 0.17, 0]), part(dodeca(0.13), 'stone', rock2, [0, 0.35, -0.02]), part(box(0.1, 0.12, 0.02), 'glow', rune, [0, 0.2, 0.15]), part(box(0.3, 0.04, 0.02), 'glow', rune, [0, 0.08, 0.15])],
  });
  joints.push({ name: 'head', parent: 'torso', pos: [0, 0.42, 0.02], parts: [part(box(0.15, 0.13, 0.14), 'stone', rock2, [0, 0.05, 0]), part(box(0.1, 0.02, 0.01), 'glow', rune, [0, 0.07, 0.075])] });
  for (const s of [-1, 1]) {
    const L = s < 0;
    joints.push({ name: L ? 'armL' : 'armR', parent: 'torso', pos: [s * 0.27, 0.3, 0], rot: [0, 0, s * 0.12], parts: [part(dodeca(0.1), 'stone', rock, [0, 0.0, 0]), limb(0.2, 0.075, 0.08, 'stone', rock2, 5)] });
    joints.push({ name: L ? 'foreL' : 'foreR', parent: L ? 'armL' : 'armR', pos: [0, -0.2, 0], rot: [-0.45, 0, 0], parts: [limb(0.15, 0.08, 0.085, 'stone', rock2, 5), part(box(0.17, 0.15, 0.17), 'stone', rock, [0, -0.2, 0]), part(box(0.07, 0.03, 0.02), 'glow', rune, [0, -0.2, 0.09])] });
  }
  void P;
  return { key: 'u_golem', kind: 'golem', attack: 'smash', scale: 1, shield: false, joints };
}

const STYLES: Record<string, Style> = {
  std_pawn: { key: 'std_pawn', attack: 'thrust', helm: 'kettle', torso: 'mail', right: 'spear', left: 'round' },
  std_bishop: { key: 'std_bishop', attack: 'smash', helm: 'mitre', torso: 'robe', cape: 'short', right: 'mace', left: 'none' },
  std_rook: { key: 'std_rook', attack: 'slash', helm: 'kettle', torso: 'plate', pauldrons: true, width: 1.12, scale: 1.04, right: 'halberd', left: 'tower' },
  std_queen: { key: 'std_queen', attack: 'thrust', helm: 'crown', torso: 'robe', cape: 'long', right: 'rapier', left: 'orb', glow: GLOW.blue, scale: 1.04 },
  std_king: { key: 'std_king', attack: 'slash', helm: 'spike', torso: 'plate', pauldrons: true, cape: 'long', capeC: 'cloth', width: 1.1, scale: 1.14, right: 'greatsword', left: 'none' },
  std_knight: { key: 'std_knight', attack: 'thrust', helm: 'visor', torso: 'plate', cape: 'short', right: 'lance', left: 'kite', mounted: true },
  u_vanguard: { key: 'u_vanguard', attack: 'thrust', helm: 'visor', torso: 'plate', pauldrons: true, width: 1.08, right: 'spear', left: 'kite', scale: 1.02 },
  u_pikeman: { key: 'u_pikeman', attack: 'thrust', helm: 'war', torso: 'leather', right: 'pike', left: 'none', tint: '#8c1d18' },
  u_assassin: { key: 'u_assassin', attack: 'dual', helm: 'cowl', torso: 'leather', cape: 'short', capeC: 'cloth2', right: 'dagger', left: 'dagger', crouch: true },
  u_gryphon: { key: 'u_gryphon', attack: 'thrust', helm: 'winged', torso: 'plate', cape: 'short', right: 'lance', left: 'none', mounted: true, scale: 1.04 },
  u_ranger: { key: 'u_ranger', attack: 'bow', helm: 'cowl', torso: 'leather', cape: 'long', capeC: 'cloth2', right: 'none', left: 'bow', quiver: true, tint: '#3e5a3a' },
  u_arcanist: { key: 'u_arcanist', attack: 'cast', helm: 'pointed', torso: 'robe', cape: 'short', right: 'staff', left: 'none', glow: GLOW.blue, tint: '#2a2a4a' },
  u_necromancer: { key: 'u_necromancer', attack: 'cast', helm: 'bone', torso: 'robe', cape: 'long', right: 'scythe', left: 'none', glow: GLOW.green, tint: '#1c1a22' },
  u_matriarch: { key: 'u_matriarch', attack: 'thrust', helm: 'crown', torso: 'robe', cape: 'long', right: 'rapier', left: 'none', glow: GLOW.red, tint: '#8c1d18', scale: 1.04 },
  u_sovereign: { key: 'u_sovereign', attack: 'slash', helm: 'spike', torso: 'plate', pauldrons: true, cape: 'long', right: 'greatsword', left: 'none', glow: GLOW.ember, tint: '#5a1410', width: 1.1, scale: 1.14 },
};

export const CHARACTER_KEYS = Object.keys(STYLES).concat('u_golem');
export const STD_KEY: Record<PieceType, string> = { p: 'std_pawn', n: 'std_knight', b: 'std_bishop', r: 'std_rook', q: 'std_queen', k: 'std_king' };
export const characterKey = (type: PieceType, unitId: string | null): string => unitId ?? STD_KEY[type];
export const isMountedKey = (k: string) => k === 'std_knight' || k === 'u_gryphon';

const defCache = new Map<string, CharacterDef>();
export function getCharacterDef(key: string, faction: Faction): CharacterDef {
  const ck = `${key}:${faction}`;
  let d = defCache.get(ck);
  if (!d) {
    if (key === 'u_golem') d = golem(faction);
    else {
      const st = STYLES[key];
      if (!st) throw new Error(`Unknown character: ${key}`);
      d = st.mounted ? mounted(st, faction) : humanoid(st, faction);
    }
    defCache.set(ck, d);
  }
  return d;
}
