// 程式化中世紀 PBR 棋子（零外部素材）。幾何與材質共用快取。
import * as THREE from 'three';
import type { Color, PieceType } from '../engine/types';

const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();

function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
}
function mat(key: string, make: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = matCache.get(key);
  if (!m) matCache.set(key, (m = make()));
  return m;
}

const lathe = (key: string, pts: [number, number][], seg = 24) =>
  geo(`lathe:${key}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));

export function materials(color: Color) {
  const white = color === 'w';
  return {
    body: mat(`body:${color}`, () =>
      new THREE.MeshStandardMaterial({
        color: white ? '#e6d5b8' : '#1c1d25', roughness: white ? 0.55 : 0.32, metalness: white ? 0.05 : 0.65,
      })),
    trim: mat(`trim:${color}`, () =>
      new THREE.MeshStandardMaterial({ color: white ? '#c89b3c' : '#b06a3b', roughness: 0.28, metalness: 0.92 })),
    glow: mat(`glow:${color}`, () =>
      new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 1.6, roughness: 0.2 })),
    blood: mat('blood', () =>
      new THREE.MeshStandardMaterial({ color: '#8c1d18', emissive: '#8c1d18', emissiveIntensity: 0.8, roughness: 0.3 })),
    stone: mat('stone', () => new THREE.MeshStandardMaterial({ color: '#6d675d', roughness: 0.95, metalness: 0 })),
  };
}

type M = ReturnType<typeof materials>;

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
};

function base(g: THREE.Group, m: M, r = 0.32) {
  g.add(mesh(lathe(`base${r}`, [[0, 0], [r + 0.06, 0], [r + 0.06, 0.05], [r, 0.09], [r - 0.04, 0.14], [0, 0.14]]), m.trim));
}

const PROFILES: Record<PieceType, [number, number][]> = {
  p: [[0.0, 0.12], [0.26, 0.14], [0.2, 0.22], [0.12, 0.4], [0.16, 0.46], [0.1, 0.5], [0.17, 0.58], [0.15, 0.68], [0.09, 0.74], [0, 0.76]],
  r: [[0.0, 0.12], [0.3, 0.14], [0.22, 0.25], [0.19, 0.55], [0.27, 0.62], [0.27, 0.78], [0, 0.78]],
  n: [[0.0, 0.12], [0.28, 0.14], [0.2, 0.25], [0.16, 0.5], [0.2, 0.55], [0, 0.55]],
  b: [[0.0, 0.12], [0.28, 0.14], [0.2, 0.26], [0.12, 0.55], [0.22, 0.65], [0.2, 0.82], [0.08, 0.98], [0, 1.02]],
  q: [[0.0, 0.12], [0.3, 0.14], [0.21, 0.26], [0.13, 0.6], [0.26, 0.76], [0.2, 0.9], [0.12, 1.0], [0, 1.02]],
  k: [[0.0, 0.12], [0.3, 0.14], [0.22, 0.26], [0.14, 0.62], [0.27, 0.8], [0.2, 0.96], [0.1, 1.04], [0, 1.06]],
};

function accent(g: THREE.Group, unitId: string, m: M, type: PieceType) {
  const top = type === 'p' ? 0.76 : type === 'r' ? 0.78 : type === 'n' ? 0.95 : type === 'b' ? 1.02 : type === 'q' ? 1.02 : 1.06;
  switch (unitId) {
    case 'u_vanguard': { // 大盾與長矛
      g.add(mesh(geo('shield', () => new THREE.BoxGeometry(0.34, 0.4, 0.05)), m.trim, 0, 0.42, 0.2));
      g.add(mesh(geo('spear', () => new THREE.CylinderGeometry(0.015, 0.015, 0.95, 6)), m.trim, 0.22, 0.5, 0));
      break;
    }
    case 'u_pikeman':
      g.add(mesh(geo('pike', () => new THREE.CylinderGeometry(0.012, 0.012, 1.2, 6)), m.trim, 0.22, 0.6, 0));
      g.add(mesh(geo('pikeTip', () => new THREE.ConeGeometry(0.045, 0.16, 6)), m.trim, 0.22, 1.28, 0));
      break;
    case 'u_assassin':
      g.add(mesh(geo('dagger', () => new THREE.ConeGeometry(0.035, 0.34, 4)), m.trim, -0.2, 0.6, 0.05)).rotation.z = Math.PI;
      break;
    case 'u_gryphon':
      for (const s of [-1, 1]) {
        const w = mesh(geo('wing', () => new THREE.ConeGeometry(0.12, 0.5, 4)), m.trim, s * 0.2, 0.7, -0.05);
        w.rotation.z = -s * 0.9;
        g.add(w);
      }
      break;
    case 'u_ranger': { // 長弓
      const bow = mesh(geo('bow', () => new THREE.TorusGeometry(0.3, 0.012, 6, 16, Math.PI)), m.trim, 0.2, 0.62, 0);
      bow.rotation.z = -Math.PI / 2;
      g.add(bow);
      break;
    }
    case 'u_arcanist': // 發光法杖
      g.add(mesh(geo('staff', () => new THREE.CylinderGeometry(0.014, 0.014, 1.2, 6)), m.trim, 0.22, 0.6, 0));
      g.add(mesh(geo('orb', () => new THREE.SphereGeometry(0.075, 12, 12)), m.glow, 0.22, 1.25, 0));
      break;
    case 'u_golem': { // 粗獷岩石
      const r = mesh(geo('rock', () => new THREE.DodecahedronGeometry(0.2, 0)), m.stone, 0, 0.82, 0);
      r.scale.set(1.3, 0.9, 1.3);
      g.add(r);
      break;
    }
    case 'u_necromancer':
      g.add(mesh(geo('skull', () => new THREE.IcosahedronGeometry(0.1, 1)), m.glow, 0, top + 0.1, 0));
      break;
    case 'u_matriarch':
      g.add(mesh(geo('gem', () => new THREE.OctahedronGeometry(0.09)), m.blood, 0, top + 0.12, 0));
      break;
    case 'u_sovereign': // 棘刺王冠
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const s = mesh(geo('thorn', () => new THREE.ConeGeometry(0.03, 0.22, 4)), m.trim, Math.cos(a) * 0.13, top + 0.08, Math.sin(a) * 0.13);
        s.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
        g.add(s);
      }
      break;
  }
}

/** 建立一顆棋子（原點在棋格中心底面） */
export function buildPiece(type: PieceType, unitId: string | null, color: Color): THREE.Group {
  const g = new THREE.Group();
  const m = materials(color);
  base(g, m);
  g.add(mesh(lathe(`prof:${type}`, PROFILES[type]), m.body));
  switch (type) {
    case 'r':
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        g.add(mesh(geo('merlon', () => new THREE.BoxGeometry(0.1, 0.1, 0.1)), m.body, Math.cos(a) * 0.2, 0.83, Math.sin(a) * 0.2));
      }
      break;
    case 'n': {
      const head = mesh(geo('horse', () => new THREE.BoxGeometry(0.2, 0.42, 0.34)), m.body, 0, 0.74, 0.04);
      head.rotation.x = 0.35;
      g.add(head);
      const snout = mesh(geo('snout', () => new THREE.BoxGeometry(0.16, 0.16, 0.22)), m.body, 0, 0.84, 0.24);
      g.add(snout);
      for (const s of [-1, 1]) g.add(mesh(geo('ear', () => new THREE.ConeGeometry(0.04, 0.12, 4)), m.trim, s * 0.06, 1.0, -0.08));
      break;
    }
    case 'b':
      g.add(mesh(geo('mitre', () => new THREE.SphereGeometry(0.05, 8, 8)), m.trim, 0, 1.06, 0));
      break;
    case 'q':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(mesh(geo('spike', () => new THREE.ConeGeometry(0.03, 0.14, 5)), m.trim, Math.cos(a) * 0.17, 1.0, Math.sin(a) * 0.17));
      }
      break;
    case 'k':
      g.add(mesh(geo('crossV', () => new THREE.BoxGeometry(0.06, 0.24, 0.06)), m.trim, 0, 1.2, 0));
      g.add(mesh(geo('crossH', () => new THREE.BoxGeometry(0.18, 0.06, 0.06)), m.trim, 0, 1.22, 0));
      break;
  }
  if (unitId) accent(g, unitId, m, type);
  return g;
}
