import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { WeatherZone } from '../engine/types';
import { zoneCenterZ } from './coords';

/** 每個戰區的粒子預算：4 區 × 70 = 280 ≤ 300（規格 §6.3） */
export const PARTICLES_PER_ZONE = 70;
export const MAX_PARTICLES = PARTICLES_PER_ZONE * 4;

const TINT: Record<WeatherZone['type'], string> = { frost: '#9fd8ff', fog: '#b7bcc4', rain: '#4a6fa5' };

function fogTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grd.addColorStop(0, 'rgba(220,224,230,0.55)');
  grd.addColorStop(1, 'rgba(220,224,230,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function rnd(a: number, b: number) {
  return a + Math.random() * (b - a);
}

function Zone({ zone, type, eco }: { zone: number; type: WeatherZone['type']; eco: boolean }) {
  const n = eco ? Math.floor(PARTICLES_PER_ZONE / 2) : PARTICLES_PER_ZONE;
  const z0 = zoneCenterZ(zone);
  const data = useMemo(() => {
    const verts = type === 'rain' ? 2 : 1;
    const pos = new Float32Array(n * verts * 3);
    const seed = Array.from({ length: n }, () => ({ x: rnd(-4, 4), y: rnd(0, 3.2), z: rnd(-1, 1), v: rnd(0.4, 1) }));
    return { pos, seed };
  }, [n, type]);
  const geoRef = useRef<THREE.BufferGeometry>(null);
  const fogTex = useMemo(() => (type === 'fog' ? fogTexture() : null), [type]);
  const puffs = useRef<THREE.Sprite[]>([]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (type === 'fog') {
      puffs.current.forEach((s, i) => {
        if (!s) return;
        s.position.x = data.seed[i].x + Math.sin(t * 0.15 * data.seed[i].v + i) * 0.8;
        s.material.opacity = 0.45 + 0.15 * Math.sin(t * 0.5 + i);
      });
      return;
    }
    const arr = data.pos;
    data.seed.forEach((p, i) => {
      if (type === 'frost') {
        p.y -= dt * 0.45 * p.v;
        p.x += Math.sin(t + i) * dt * 0.15;
        if (p.y < 0) p.y = 3.2;
        arr[i * 3] = p.x;
        arr[i * 3 + 1] = p.y;
        arr[i * 3 + 2] = z0 + p.z;
      } else {
        p.y -= dt * 9 * p.v;
        p.x -= dt * 1.5 * p.v;
        if (p.y < 0) {
          p.y = 3.4;
          p.x = rnd(-4, 4);
        }
        const o = i * 6;
        arr[o] = p.x;
        arr[o + 1] = p.y;
        arr[o + 2] = z0 + p.z;
        arr[o + 3] = p.x + 0.07;
        arr[o + 4] = p.y + 0.3;
        arr[o + 5] = z0 + p.z;
      }
    });
    const g = geoRef.current;
    if (g) g.attributes.position.needsUpdate = true;
  });

  return (
    <group>
      {/* 覆蓋層：半透明戰區色帶 */}
      <mesh position={[0, 0.045, z0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[8, 2]} />
        <meshBasicMaterial color={TINT[type]} transparent opacity={type === 'fog' ? 0.1 : 0.14} depthWrite={false} />
      </mesh>
      {type === 'fog' &&
        data.seed.slice(0, n).map((p, i) => (
          <sprite
            key={i}
            ref={(s) => void (s && (puffs.current[i] = s))}
            position={[p.x, 0.25 + (i % 3) * 0.35, z0 + p.z]}
            scale={[2.4, 1.3, 1]}
          >
            <spriteMaterial map={fogTex} transparent opacity={0.5} depthWrite={false} />
          </sprite>
        ))}
      {type === 'frost' && (
        <points>
          <bufferGeometry ref={geoRef}>
            <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
          </bufferGeometry>
          <pointsMaterial color="#e8f6ff" size={0.09} transparent opacity={0.9} depthWrite={false} />
        </points>
      )}
      {type === 'rain' && (
        <lineSegments>
          <bufferGeometry ref={geoRef}>
            <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color="#8fb3e8" transparent opacity={0.6} />
        </lineSegments>
      )}
    </group>
  );
}

export function WeatherEffects({ weather, eco }: { weather: (WeatherZone | null)[]; eco: boolean }) {
  return (
    <group>
      {weather.map((w, i) => (w ? <Zone key={`${i}-${w.type}`} zone={i} type={w.type} eco={eco} /> : null))}
    </group>
  );
}
