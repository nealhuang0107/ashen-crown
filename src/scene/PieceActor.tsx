import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Color, PieceType } from '../engine/types';
import { animClock, useGameStore, type ActiveAnim } from '../store/gameStore';
import { characterKey, getCharacterDef } from './character/defs';
import { instantiate, setFade, type Rig } from './character/kit';
import { createGlbParts, glbFallbackPose, type GlbPuppetParts } from './character/glb';
import { applyPose } from './animation/poses';
import { sampleTrack } from './animation/sample';
import { restYaw } from './animation/plan';
import type { PieceSample, PieceTrack } from './animation/types';
import { DEFAULT_DRACO_PATH, resolveEntry, useManifest, type ModelEntry } from './modelManifest';
import { squareToWorld } from './coords';

/** 將目前演出中的軌道以 pieceId 快速索引 */
let lookup: { id: number; map: Map<number, PieceTrack> } = { id: -1, map: new Map() };
export function trackFor(a: ActiveAnim, pieceId: number): PieceTrack | undefined {
  if (lookup.id !== a.id) lookup = { id: a.id, map: new Map(a.plan.tracks.map((t) => [t.pieceId, t])) };
  return lookup.map.get(pieceId);
}

interface Puppet {
  root: THREE.Object3D;
  update(sample: PieceSample | null, dt: number, time: number, eco: boolean): void;
}

function proceduralPuppet(rig: Rig): Puppet {
  let fadeState = 1;
  return {
    root: rig.root,
    update(sample, _dt, time, eco) {
      applyPose(rig, sample ?? { state: 'idle', p: 0, t: 0 }, { time, eco });
      const a = sample ? sample.alpha : 1;
      if (a !== fadeState) {
        setFade(rig, a);
        fadeState = a;
      }
    },
  };
}

function glbPuppet(parts: GlbPuppetParts): Puppet {
  const { root, director } = parts;
  return {
    root,
    update(sample, dt) {
      const state = sample?.state ?? 'idle';
      const clip = director.setState(state, (sample?.dur ?? 0));
      director.update(dt);
      if (!clip && sample) {
        const f = glbFallbackPose(state, sample.p, sample.t);
        root.position.set(0, f.y, f.z);
        root.rotation.x = f.rx;
      } else {
        root.position.set(0, 0, 0);
        root.rotation.x = 0;
      }
    },
  };
}

export interface ActorProps {
  pieceId: number;
  color: Color;
  type: PieceType;
  unitId: string | null;
  /** 靜止時所在格；陣亡殘影為 null */
  sq: number | null;
  armored: boolean;
  snared: boolean;
  selected: boolean;
  eco: boolean;
  onSquare?: (sq: number) => void;
}

function Shell({ puppet, p }: { puppet: Puppet; p: ActorProps }) {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const rest = useMemo(() => (p.sq === null ? null : squareToWorld(p.sq)), [p.sq]);
  const yawRest = restYaw(p.color);
  useEffect(() => {
    const g = inner.current;
    if (!g) return;
    g.add(puppet.root);
    return () => {
      g.remove(puppet.root);
    };
  }, [puppet]);
  useFrame(({ clock }, dt) => {
    const g = outer.current, ig = inner.current;
    if (!g || !ig) return;
    const a = useGameStore.getState().anim;
    const tr = a ? trackFor(a, p.pieceId) : undefined;
    let s: PieceSample | null = null;
    if (a && tr) s = sampleTrack(tr, animClock(a), p.color);
    if (s && tr && tr.segments.length > 0) {
      g.position.set(s.x, p.selected ? 0.05 : 0, s.z);
      ig.rotation.y = s.yaw;
    } else if (rest) {
      g.position.set(rest[0], p.selected ? 0.05 : 0, rest[2]);
      ig.rotation.y = s ? s.yaw : yawRest;
    }
    g.visible = s ? s.visible : p.sq !== null;
    puppet.update(s, dt, clock.elapsedTime, p.eco);
  });
  const sq = p.sq;
  return (
    <group ref={outer} onClick={sq === null ? undefined : (e) => { if (e.delta > 6) return; e.stopPropagation(); p.onSquare?.(sq); }} raycast={sq === null ? () => null : undefined}>
      <group ref={inner} />
      {sq !== null && (
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.12, 0.38, 1.0, 8]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      )}
      {p.armored && (
        <mesh position={[0, 0.5, 0]} raycast={() => null}>
          <sphereGeometry args={[0.55, 16, 12]} />
          <meshBasicMaterial color="#c89b3c" transparent opacity={0.13} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      )}
      {p.armored && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.46, 0.022, 6, 28]} />
          <meshStandardMaterial color="#ffcf5a" emissive="#ffb300" emissiveIntensity={2.2} />
        </mesh>
      )}
      {p.snared && (
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.3, 0.02, 6, 20]} />
          <meshStandardMaterial color="#a64bd1" emissive="#a64bd1" emissiveIntensity={1.2} />
        </mesh>
      )}
    </group>
  );
}

function ProceduralActor(p: ActorProps) {
  const puppet = useMemo(() => {
    const key = characterKey(p.type, p.unitId);
    return proceduralPuppet(instantiate(getCharacterDef(key, p.color), p.color, p.pieceId * 0.77));
  }, [p.type, p.unitId, p.color, p.pieceId]);
  return <Shell puppet={puppet} p={p} />;
}

function GlbActor({ entry, dracoPath, ...p }: ActorProps & { entry: ModelEntry; dracoPath: string | null }) {
  const gltf = useGLTF(entry.glbUrl!, dracoPath ?? DEFAULT_DRACO_PATH);
  const puppet = useMemo(() => glbPuppet(createGlbParts(gltf.scene, gltf.animations, entry)), [gltf, entry]);
  useEffect(() => () => void puppet.root.clear(), [puppet]);
  return <Shell puppet={puppet} p={p} />;
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** 優先使用 manifest 指定的骨骼 .glb（SkeletonUtils.clone＋AnimationMixer）；null／缺檔／載入失敗時回退程式化關節人形 */
export function PieceActor(p: ActorProps) {
  const { models, dracoDecoderPath } = useManifest();
  const entry = resolveEntry(models, p.unitId, p.type);
  const fallback = <ProceduralActor {...p} />;
  if (!entry) return fallback;
  return (
    <Boundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbActor {...p} entry={entry} dracoPath={dracoDecoderPath} />
      </Suspense>
    </Boundary>
  );
}
