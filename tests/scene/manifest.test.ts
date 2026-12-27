import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { parseManifest, resolveClipName, resolveEntry } from '../../src/scene/modelManifest';
import { AnimationDirector, CROSSFADE_SECONDS, createGlbParts, glbFallbackPose } from '../../src/scene/character/glb';
import { combatParticleBudget, COMBAT_POOL_CAP, MAX_PARTICLES, totalParticles } from '../../src/scene/perf';
import repoManifest from '../../public/assets/models/manifest.json';

describe('manifest.json v2 解析與 fallback', () => {
  it('v1 格式（無 animations／draco）仍可解析，glbUrl 為 null 時 resolveEntry 回傳 null（回退程式化人形）', () => {
    const p = parseManifest({ version: 1, models: { std_pawn: { glbUrl: null, scale: 1, yOffset: 0, rotationY: 0 }, u_golem: { glbUrl: '/assets/models/golem.glb', scale: 1.2, yOffset: -0.1, rotationY: 3.14 } } });
    expect(p.dracoDecoderPath).toBeNull();
    expect(p.models.std_pawn.glbUrl).toBeNull();
    expect(resolveEntry(p.models, null, 'p')).toBeNull();
    expect(resolveEntry(p.models, 'u_golem', 'r')?.glbUrl).toBe('/assets/models/golem.glb');
    expect(p.models.u_golem.animations).toBeUndefined();
  });
  it('v2：animations 映射表與 draco.decoderPath；只保留合法狀態名稱', () => {
    const p = parseManifest({ version: 2, draco: { decoderPath: '/assets/draco/' }, models: { u_ranger: { glbUrl: '/a.glb', scale: 1, yOffset: 0, rotationY: 0, animations: { idle: 'Idle', walk: 'Walk', attack_ranged: 'Shoot', fly: 'Nope', block: 5 } } } });
    expect(p.dracoDecoderPath).toBe('/assets/draco/');
    expect(p.models.u_ranger.animations).toEqual({ idle: 'Idle', walk: 'Walk', attack_ranged: 'Shoot' });
  });
  it('損壞或缺欄位的輸入不會丟例外：回傳空清單／預設值', () => {
    for (const bad of [null, undefined, 5, 'x', [], { models: 3 }, { models: { a: null, b: 'x' } }]) expect(() => parseManifest(bad)).not.toThrow();
    expect(parseManifest({ models: { a: { glbUrl: '/x.glb' } } }).models.a).toMatchObject({ scale: 1, yOffset: 0, rotationY: 0 });
  });
  it('特殊兵種 key 優先於標準 key；特殊 key 的 glbUrl 為 null 時改用標準 key', () => {
    const m = parseManifest({ models: { std_knight: { glbUrl: '/k.glb' }, u_gryphon: { glbUrl: '/g.glb' }, u_assassin: { glbUrl: null } } }).models;
    expect(resolveEntry(m, 'u_gryphon', 'n')?.glbUrl).toBe('/g.glb');
    expect(resolveEntry(m, 'u_assassin', 'n')?.glbUrl).toBe('/k.glb');
    expect(resolveEntry(m, null, 'n')?.glbUrl).toBe('/k.glb');
  });
  it('專案內附的 manifest.json 皆為 null（不附外部素材），解析後全部回退程式化人形', () => {
    const p = parseManifest(repoManifest);
    expect(Object.keys(p.models)).toHaveLength(16);
    for (const e of Object.values(p.models)) expect(e.glbUrl).toBeNull();
  });
});

describe('clip 解析與回退', () => {
  const avail = ['Idle_A', 'Walk_A', 'Hit'];
  it('映射存在且 clip 存在 → 使用；未定義或缺 clip 的狀態回退 idle；idle 也沒有 → null', () => {
    const map = { idle: 'Idle_A', walk: 'Walk_A', block: 'Missing' };
    expect(resolveClipName(map, 'walk', avail)).toBe('Walk_A');
    expect(resolveClipName(map, 'attack_melee', avail)).toBe('Idle_A');
    expect(resolveClipName(map, 'block', avail)).toBe('Idle_A');
    expect(resolveClipName(map, 'idle', avail)).toBe('Idle_A');
    expect(resolveClipName({ walk: 'Walk_A' }, 'death', avail)).toBeNull();
    expect(resolveClipName(undefined, 'walk', avail)).toBeNull();
  });
  it('無 clip 時的程式位移動畫：死亡逐步後仰、揮擊前衝', () => {
    expect(glbFallbackPose('death', 1, 0.4).rx).toBeLessThan(-1);
    expect(glbFallbackPose('attack_melee', 0.5, 0.1).z).toBeGreaterThan(0.1);
    expect(glbFallbackPose('idle', 0, 0)).toEqual({ y: 0, z: 0, rx: 0 });
  });
});

describe('AnimationMixer 導演（0.15s cross-fade）', () => {
  const mk = () => {
    const root = new THREE.Object3D();
    root.name = 'Root';
    const clip = (name: string) => new THREE.AnimationClip(name, 1, [new THREE.VectorKeyframeTrack('Root.position', [0, 1], [0, 0, 0, 0, 1, 0])]);
    return { root, clips: [clip('Idle_A'), clip('Walk_A'), clip('Slash')] };
  };
  it('依 animations 映射選 clip，並以 0.15s 交叉淡入淡出', () => {
    const { root, clips } = mk();
    const d = new AnimationDirector(root, clips, { idle: 'Idle_A', walk: 'Walk_A', attack_melee: 'Slash' });
    expect(d.setState('idle')).toBe('Idle_A');
    d.update(0.5);
    expect(d.setState('walk')).toBe('Walk_A');
    d.update(CROSSFADE_SECONDS / 2);
    const idleW = d.mixer.clipAction(clips[0]).getEffectiveWeight();
    const walkW = d.mixer.clipAction(clips[1]).getEffectiveWeight();
    expect(idleW).toBeGreaterThan(0.2);
    expect(idleW).toBeLessThan(0.8);
    expect(walkW).toBeGreaterThan(0.2);
    d.update(CROSSFADE_SECONDS);
    expect(d.mixer.clipAction(clips[1]).getEffectiveWeight()).toBeCloseTo(1, 1);
    expect(d.mixer.clipAction(clips[0]).getEffectiveWeight()).toBeCloseTo(0, 1);
    expect(CROSSFADE_SECONDS).toBe(0.15);
  });
  it('未定義 clip 的狀態自動回退 idle；單次動作（攻擊）為 LoopOnce 並依段落時長調整速度', () => {
    const { root, clips } = mk();
    const d = new AnimationDirector(root, clips, { idle: 'Idle_A', attack_melee: 'Slash' });
    expect(d.setState('block')).toBe('Idle_A');
    expect(d.setState('attack_melee', 0.28)).toBe('Slash');
    const a = d.mixer.clipAction(clips[2]);
    expect(a.loop).toBe(THREE.LoopOnce);
    expect(a.timeScale).toBeCloseTo(1 / 0.28, 5);
  });
  it('沒有任何映射：回傳 null（交給程式位移動畫）', () => {
    const { root, clips } = mk();
    const d = new AnimationDirector(root, clips, undefined);
    expect(d.setState('walk')).toBeNull();
  });
});

describe('SkeletonUtils.clone：同兵種多顆不共用骨架', () => {
  it('兩次 clone 的 SkinnedMesh 擁有各自的骨架與骨頭', () => {
    const bone = new THREE.Bone();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const n = geo.getAttribute('position').count;
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(0).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    const sm = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
    sm.add(bone);
    sm.bind(new THREE.Skeleton([bone]));
    const scene = new THREE.Group();
    scene.add(sm);
    const a = createGlbParts(scene, [], { glbUrl: 'x', scale: 2, yOffset: 0.1, rotationY: 0 });
    const b = createGlbParts(scene, [], { glbUrl: 'x', scale: 2, yOffset: 0.1, rotationY: 0 });
    const skin = (o: THREE.Object3D) => { let r: THREE.SkinnedMesh | null = null; o.traverse((c) => { if ((c as THREE.SkinnedMesh).isSkinnedMesh) r = c as THREE.SkinnedMesh; }); return r as THREE.SkinnedMesh | null; };
    const sa = skin(a.root)!, sb = skin(b.root)!;
    expect(sa).toBeTruthy();
    expect(sa.skeleton).not.toBe(sm.skeleton);
    expect(sa.skeleton).not.toBe(sb.skeleton);
    expect(sa.skeleton.bones[0]).not.toBe(sb.skeleton.bones[0]);
    expect(sa.parent!.scale.x).toBe(2);
  });
});

describe('粒子預算（全場天氣＋戰鬥 ≤ 300）', () => {
  it('任何天氣區數與畫質下，天氣粒子＋戰鬥粒子池皆 ≤ 300', () => {
    for (const eco of [false, true]) {
      for (let zones = 0; zones <= 4; zones++) {
        const combat = combatParticleBudget(zones, eco);
        expect(combat).toBeGreaterThanOrEqual(0);
        expect(combat).toBeLessThanOrEqual(COMBAT_POOL_CAP);
        expect(totalParticles(zones, eco) + combat, `zones=${zones} eco=${eco}`).toBeLessThanOrEqual(MAX_PARTICLES);
      }
    }
  });
});
