import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { sampleProjectile } from './animation/sample';
import type { FxKind } from './animation/types';

const COLORS: Record<FxKind, [number, number, number]> = {
  spark: [1, 0.62, 0.2], shield: [1, 0.8, 0.3], ash: [0.55, 0.52, 0.5], dust: [0.7, 0.62, 0.5],
};
const COUNT: Record<FxKind, number> = { spark: 8, shield: 12, ash: 10, dust: 6 };

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; c: [number, number, number] }

/** 戰鬥特效：命中火花、破盾碎片、灰燼、箭矢與刀光弧線。粒子池大小受全場 ≤ 300 預算限制（見 perf.ts） */
export function CombatFx({ budget, eco }: { budget: number; eco: boolean }) {
  const pts = useRef<THREE.Points>(null);
  const arrow = useRef<THREE.Mesh>(null);
  const arc = useRef<THREE.Mesh>(null);
  const pool = useRef<P[]>([]);
  const spawned = useRef<{ id: number; done: Set<number> }>({ id: -1, done: new Set() });
  const arcAge = useRef(1);

  const { geo, pos, col } = useMemo(() => {
    const pos = new Float32Array(Math.max(1, budget) * 3);
    const col = new Float32Array(Math.max(1, budget) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setDrawRange(0, 0);
    return { geo, pos, col };
  }, [budget]);
  useEffect(() => () => geo.dispose(), [geo]);

  const arrowGeo = useMemo(() => {
    const shaft = new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4);
    shaft.rotateX(Math.PI / 2);
    const tip = new THREE.ConeGeometry(0.03, 0.09, 4);
    tip.rotateX(Math.PI / 2);
    tip.translate(0, 0, 0.29);
    const fl = new THREE.BoxGeometry(0.06, 0.003, 0.08);
    fl.translate(0, 0, -0.22);
    const g = mergeSimple([shaft, tip, fl]);
    return g;
  }, []);

  useFrame((_, dt) => {
    const a = useGameStore.getState().anim;
    // 新演出：重置已發射事件
    if (a && spawned.current.id !== a.id) spawned.current = { id: a.id, done: new Set() };
    const t = a ? ((performance.now() - a.startedAt) / 1000) * a.speed : 0;
    if (a && budget > 0) {
      a.plan.fx.forEach((fx, i) => {
        if (spawned.current.done.has(i) || t < fx.time) return;
        spawned.current.done.add(i);
        if (eco && (fx.kind === 'spark' || fx.kind === 'dust')) return;
        if (fx.kind === 'spark') arcAge.current = 0;
        if (fx.kind === 'spark' && arc.current) arc.current.position.set(fx.at[0], 0.55, fx.at[1]);
        const n = COUNT[fx.kind];
        for (let k = 0; k < n; k++) {
          const ang = Math.random() * Math.PI * 2;
          const sp = fx.kind === 'ash' ? 0.25 : fx.kind === 'dust' ? 0.3 : 1.6;
          const q: P = {
            x: fx.at[0], y: fx.kind === 'dust' ? 0.05 : 0.45, z: fx.at[1],
            vx: Math.cos(ang) * sp * (0.4 + Math.random()), vy: (fx.kind === 'ash' ? 0.5 : 0.8) * Math.random() + 0.2, vz: Math.sin(ang) * sp * (0.4 + Math.random()),
            life: 0, max: fx.kind === 'ash' ? 0.9 : 0.5, c: COLORS[fx.kind],
          };
          if (pool.current.length >= budget) pool.current.shift();
          pool.current.push(q);
        }
      });
    }
    // 更新粒子
    const list = pool.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.life += dt;
      if (q.life >= q.max) { list.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      q.vy -= (q.c === COLORS.ash ? -0.1 : 3.2) * dt;
    }
    for (let i = 0; i < list.length && i < budget; i++) {
      const q = list[i];
      const f = 1 - q.life / q.max;
      pos[i * 3] = q.x; pos[i * 3 + 1] = Math.max(0.02, q.y); pos[i * 3 + 2] = q.z;
      col[i * 3] = q.c[0] * f; col[i * 3 + 1] = q.c[1] * f; col[i * 3 + 2] = q.c[2] * f;
    }
    geo.setDrawRange(0, Math.min(list.length, budget));
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    // 箭矢
    const ar = arrow.current;
    if (ar) {
      const f = a ? sampleProjectile(a.plan, t)[0] : undefined;
      ar.visible = !!f;
      if (f) {
        ar.position.set(f.x, 0.55 + Math.sin(f.p * Math.PI) * 0.06, f.z);
        ar.rotation.y = f.yaw;
      }
    }
    // 刀光弧線
    const am = arc.current;
    if (am) {
      arcAge.current += dt;
      const k = arcAge.current / 0.18;
      am.visible = !eco && k < 1;
      if (am.visible) {
        (am.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
        am.rotation.set(0.3, 0.8, -0.6 + k * 1.2);
        am.scale.setScalar(0.8 + k * 0.4);
      }
    }
  });

  return (
    <group>
      <points ref={pts} geometry={geo} frustumCulled={false}>
        <pointsMaterial vertexColors size={0.07} transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
      <mesh ref={arrow} geometry={arrowGeo} visible={false} raycast={() => null}>
        <meshBasicMaterial color="#ffd98a" toneMapped={false} />
      </mesh>
      <mesh ref={arc} visible={false} raycast={() => null}>
        <ringGeometry args={[0.28, 0.36, 12, 1, 0, Math.PI * 0.9]} />
        <meshBasicMaterial color="#fff2cf" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

function mergeSimple(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  let off = 0;
  for (const g of list) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out;
}
