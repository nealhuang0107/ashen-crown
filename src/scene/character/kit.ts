// 角色建構工具：低面數基本體、共享幾何／材質快取、依關節合併（頂點色烘焙）、油畫筆觸貼圖。
// 不依賴 React／主題；Node（Vitest）下可建立幾何並計算三角形數（貼圖僅在有 DOM 時建立）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Color as Faction } from '../../engine/types';

export type V3 = [number, number, number];
export type MatKind = 'metal' | 'cloth' | 'matte' | 'glow' | 'stone';
/** 實際渲染材質分組（減少每個關節的 draw call）：布料／皮革／岩石共用 soft */
export type Bucket = 'metal' | 'soft' | 'glow';
export const bucketOf = (m: MatKind): Bucket => (m === 'metal' ? 'metal' : m === 'glow' ? 'glow' : 'soft');
export type AttackStyle = 'slash' | 'thrust' | 'smash' | 'dual' | 'cast' | 'bow';

export interface Part {
  g: THREE.BufferGeometry;
  m: MatKind;
  c: string;
  p?: V3;
  r?: V3;
  s?: V3;
}
export interface JointDef {
  name: string;
  parent: string | null;
  pos: V3;
  rot?: V3;
  parts: Part[];
  /** 預設隱藏（例如搭上弓弦的箭） */
  hidden?: boolean;
}
export interface CharacterDef {
  key: string;
  kind: 'humanoid' | 'mounted' | 'golem' | 'assassin';
  attack: AttackStyle;
  /** 整體縮放 */
  scale: number;
  /** 持盾（格擋時舉盾；否則交叉護臂） */
  shield: boolean;
  joints: JointDef[];
}

// ---------- 共享幾何快取 ----------
const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
}
export const box = (w: number, h: number, d: number) => cached(`box:${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cyl = (rt: number, rb: number, h: number, seg = 5, open = false) =>
  cached(`cyl:${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
export const sph = (r: number, w = 6, h = 4) => cached(`sph:${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
export const cone = (r: number, h: number, seg = 5) => cached(`cone:${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg, 1));
export const dodeca = (r: number) => cached(`dod:${r}`, () => new THREE.DodecahedronGeometry(r, 0));
export const octa = (r: number) => cached(`oct:${r}`, () => new THREE.OctahedronGeometry(r, 0));

/** 上端為關節原點、向下延伸 len 的肢段 */
export const limb = (len: number, rTop: number, rBot: number, m: MatKind, c: string, seg = 5): Part => ({ g: cyl(rTop, rBot, len, seg, true), m, c, p: [0, -len / 2, 0] });

// ---------- 材質（依陣營、類別共享） ----------
const matCache = new Map<string, THREE.Material>();
let paintTex: THREE.CanvasTexture | null | undefined;

/** 油畫筆觸貼圖：灰階明暗筆刷，與頂點色相乘（單張共享）；無 DOM（Node）時回傳 null */
export function paintTexture(): THREE.CanvasTexture | null {
  if (paintTex !== undefined) return paintTex;
  if (typeof document === 'undefined') return (paintTex = null);
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!g) return (paintTex = null);
  g.fillStyle = '#d8d8d8';
  g.fillRect(0, 0, S, S);
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 260; i++) {
    const v = 150 + Math.floor(rnd() * 105);
    g.strokeStyle = `rgba(${v},${v},${v},0.55)`;
    g.lineWidth = 1 + rnd() * 3;
    g.beginPath();
    const x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI;
    const l = 4 + rnd() * 10;
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + rnd() * 3, y + Math.sin(a) * l * 0.5 + rnd() * 3, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return (paintTex = t);
}

const MAT_PARAMS: Record<Bucket, { rough: number; metal: number }> = {
  metal: { rough: 0.42, metal: 0.7 },
  soft: { rough: 0.88, metal: 0.03 },
  glow: { rough: 0.3, metal: 0 },
};

export function charMaterial(kind: Bucket, fade = false): THREE.Material {
  const key = `${kind}:${fade ? 'fade' : 'solid'}`;
  let m = matCache.get(key);
  if (!m) {
    if (kind === 'glow') {
      m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: fade, toneMapped: false });
    } else {
      const p = MAT_PARAMS[kind];
      m = new THREE.MeshStandardMaterial({ vertexColors: true, map: paintTexture(), roughness: p.rough, metalness: p.metal, transparent: fade });
    }
    if (fade) m.depthWrite = false;
    matCache.set(key, m);
  }
  return m;
}
/** 淡出材質（死亡／召喚）：不透明度由動作系統逐幀設定 */

// ---------- 合併與實例化 ----------
const mergedCache = new Map<string, Map<string, Partial<Record<Bucket, THREE.BufferGeometry>>>>();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();

function mergeJoint(parts: Part[]): Partial<Record<Bucket, THREE.BufferGeometry>> {
  const by: Partial<Record<Bucket, THREE.BufferGeometry[]>> = {};
  for (const p of parts) {
    // 統一為 non-indexed：indexed 與 non-indexed 幾何混合時 mergeGeometries 會失敗
    const src = p.g.clone();
    const g = src.index ? src.toNonIndexed() : src;
    if (g !== src) src.dispose();
    tmpE.set(...(p.r ?? [0, 0, 0]));
    tmpQ.setFromEuler(tmpE);
    tmpV.set(...(p.p ?? [0, 0, 0]));
    tmpS.set(...(p.s ?? [1, 1, 1]));
    tmpM.compose(tmpV, tmpQ, tmpS);
    g.applyMatrix4(tmpM);
    const col = new THREE.Color(p.c);
    const n = g.getAttribute('position').count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    (by[bucketOf(p.m)] ??= []).push(g);
  }
  const out: Partial<Record<Bucket, THREE.BufferGeometry>> = {};
  for (const k of Object.keys(by) as Bucket[]) {
    const list = by[k]!;
    const merged = mergeGeometries(list, false);
    if (!merged) throw new Error(`mergeGeometries failed for bucket ${k}`);
    out[k] = merged;
    list.forEach((g) => g.dispose());
  }
  return out;
}

export function mergedFor(def: CharacterDef, faction: Faction): Map<string, Partial<Record<Bucket, THREE.BufferGeometry>>> {
  const ck = `${def.key}:${faction}`;
  let m = mergedCache.get(ck);
  if (!m) {
    m = new Map();
    for (const j of def.joints) m.set(j.name, mergeJoint(j.parts));
    mergedCache.set(ck, m);
  }
  return m;
}

/** 只有主體關節投射陰影（手臂、武器、披風省略以降低陰影 pass 的 draw call） */
const SHADOW_JOINTS = new Set(['hips', 'torso', 'head', 'legL', 'legR', 'legFL', 'legFR', 'legBL', 'legBR', 'neck']);

/** 單一角色（不含陣營環）的三角形數 */
export function triangleCount(def: CharacterDef, faction: Faction = 'w'): number {
  let n = 0;
  for (const geos of mergedFor(def, faction).values())
    for (const g of Object.values(geos)) if (g) n += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  return n;
}

export interface Rig {
  key: string;
  def: CharacterDef;
  faction: Faction;
  root: THREE.Group;
  /** 騎兵／人形的內層（供 lunge、倒地） */
  body: THREE.Group;
  joints: Record<string, THREE.Object3D>;
  meshes: { mesh: THREE.Mesh; kind: Bucket }[];
  phase: number;
}

const RING = { w: { c: '#d9c58a', e: '#c89b3c' }, b: { c: '#7a1a14', e: '#a8281c' } };
let ringGeo: THREE.BufferGeometry | null = null;
export function ringGeometry(): THREE.BufferGeometry {
  if (ringGeo) return ringGeo;
  const parts: THREE.BufferGeometry[] = [];
  const ring = new THREE.RingGeometry(0.34, 0.42, 14);
  ring.rotateX(-Math.PI / 2);
  parts.push(ring);
  for (let i = 0; i < 6; i++) {
    const q = new THREE.PlaneGeometry(0.05, 0.1);
    q.rotateX(-Math.PI / 2);
    q.translate(0, 0, -0.5);
    q.rotateY((i / 6) * Math.PI * 2);
    parts.push(q);
  }
  ringGeo = mergeGeometries(parts, false)!;
  return ringGeo;
}
export const RING_TRIANGLES = 14 * 2 + 6 * 2;
const ringMats = new Map<Faction, THREE.Material>();
export function ringMaterial(f: Faction): THREE.Material {
  let m = ringMats.get(f);
  if (!m) ringMats.set(f, (m = new THREE.MeshBasicMaterial({ color: RING[f].c, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })));
  return m;
}

/** 建立一個角色實例：共享幾何與材質，只建立 Object3D 樹與 Mesh 殼 */
export function instantiate(def: CharacterDef, faction: Faction, phase = 0): Rig {
  const merged = mergedFor(def, faction);
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(def.scale);
  root.add(body);
  const joints: Record<string, THREE.Object3D> = {};
  const meshes: Rig['meshes'] = [];
  for (const j of def.joints) {
    const o = new THREE.Group();
    o.name = j.name;
    o.position.set(...j.pos);
    if (j.rot) o.rotation.set(...j.rot);
    o.userData.base = { px: j.pos[0], py: j.pos[1], pz: j.pos[2], rx: j.rot?.[0] ?? 0, ry: j.rot?.[1] ?? 0, rz: j.rot?.[2] ?? 0 };
    if (j.hidden) o.visible = false;
    joints[j.name] = o;
    const geos = merged.get(j.name)!;
    for (const k of Object.keys(geos) as Bucket[]) {
      const mesh = new THREE.Mesh(geos[k]!, charMaterial(k));
      mesh.castShadow = SHADOW_JOINTS.has(j.name) && k !== 'glow';
      mesh.receiveShadow = false;
      mesh.userData.kind = k;
      o.add(mesh);
      meshes.push({ mesh, kind: k });
    }
  }
  for (const j of def.joints) (j.parent ? joints[j.parent] : body).add(joints[j.name]);
  const ring = new THREE.Mesh(ringGeometry(), ringMaterial(faction));
  ring.position.y = 0.012;
  ring.raycast = () => null;
  root.add(ring);
  return { key: def.key, def, faction, root, body, joints, meshes, phase };
}

/** 場景中某個 Object3D 子樹的三角形數（含共享幾何的每個 Mesh） */
export function countObjectTriangles(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3;
  });
  return n;
}

/** 切換淡出材質（死亡／召喚時使用） */
export function setFade(rig: Rig, alpha: number) {
  const fading = alpha < 0.999;
  for (const { mesh, kind } of rig.meshes) {
    mesh.material = charMaterial(kind, fading);
    if (fading) (mesh.material as THREE.Material).opacity = Math.max(0, alpha);
  }
}
