// 外部骨骼 .glb 管線：SkeletonUtils.clone ＋ AnimationMixer（0.15s cross-fade）。無對應 clip 時回退為程式位移動畫。
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { resolveClipName, type AnimationMap, type ModelEntry } from '../modelManifest';
import type { AnimState } from '../animation/types';

export const CROSSFADE_SECONDS = 0.15;
const ONE_SHOT: AnimState[] = ['attack_melee', 'attack_ranged', 'block', 'death'];

/** 無 clip 時的簡易程式動畫（位移／傾倒），確保外部模型沒有動畫也看得出動作 */
export function glbFallbackPose(state: AnimState, p: number, t: number): { y: number; z: number; rx: number } {
  const k = Math.min(1, Math.max(0, p));
  switch (state) {
    case 'walk': return { y: Math.abs(Math.sin(t * Math.PI * 5)) * 0.05, z: 0, rx: 0.08 };
    case 'attack_melee': return { y: 0, z: 0.14 * Math.sin(k * Math.PI), rx: 0.25 * Math.sin(k * Math.PI) };
    case 'attack_ranged': return { y: 0, z: -0.04 * Math.sin(k * Math.PI), rx: -0.1 * Math.sin(k * Math.PI) };
    case 'block': return { y: 0, z: -0.08 * Math.sin(k * Math.PI), rx: -0.15 * Math.sin(k * Math.PI) };
    case 'death': return { y: 0.08 * k, z: -0.15 * k, rx: -1.4 * k * k };
    default: return { y: 0, z: 0, rx: 0 };
  }
}

/** 以 AnimationMixer 驅動外部模型；與 WebGL 無關，可於 Node 測試 */
export class AnimationDirector {
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private currentState: AnimState | null = null;
  currentClipName: string | null = null;

  constructor(root: THREE.Object3D, private clips: THREE.AnimationClip[], private map: AnimationMap | undefined) {
    this.mixer = new THREE.AnimationMixer(root);
  }

  get clipNames(): string[] {
    return this.clips.map((c) => c.name);
  }

  /** 切換狀態；回傳實際使用的 clip 名稱（null = 無 clip，改用程式位移動畫） */
  setState(state: AnimState, segmentSeconds = 0): string | null {
    if (state === this.currentState) return this.currentClipName;
    this.currentState = state;
    const name = resolveClipName(this.map, state, this.clipNames);
    this.currentClipName = name;
    if (!name) {
      this.current?.fadeOut(CROSSFADE_SECONDS);
      this.current = null;
      return null;
    }
    let next = this.actions.get(name);
    if (!next) {
      const clip = this.clips.find((c) => c.name === name)!;
      next = this.mixer.clipAction(clip);
      this.actions.set(name, next);
    }
    const oneShot = ONE_SHOT.includes(state) && this.map?.[state] === name;
    next.reset();
    next.setLoop(oneShot ? THREE.LoopOnce : THREE.LoopRepeat, oneShot ? 1 : Infinity);
    next.clampWhenFinished = oneShot;
    next.timeScale = oneShot && segmentSeconds > 0 ? next.getClip().duration / segmentSeconds : 1;
    if (this.current && this.current !== next) {
      next.fadeIn(CROSSFADE_SECONDS).play();
      this.current.fadeOut(CROSSFADE_SECONDS);
    } else next.play();
    this.current = next;
    return name;
  }

  update(dt: number) {
    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
  }
}

export interface GlbPuppetParts {
  root: THREE.Group;
  director: AnimationDirector;
}

/** 複製（含 SkinnedMesh／骨架）並套用 manifest 的 scale／yOffset／rotationY */
export function createGlbParts(scene: THREE.Object3D, clips: THREE.AnimationClip[], entry: ModelEntry): GlbPuppetParts {
  const model = cloneSkinned(scene);
  model.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
    (o as THREE.Mesh).frustumCulled = false;
  });
  const pivot = new THREE.Group();
  model.scale.setScalar(entry.scale);
  model.position.y = entry.yOffset;
  model.rotation.y = entry.rotationY;
  pivot.add(model);
  const root = new THREE.Group();
  root.add(pivot);
  return { root, director: new AnimationDirector(model, clips, entry.animations) };
}
