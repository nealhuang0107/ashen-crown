import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { squareToWorld } from './coords';

function noiseTexture(base: string, spread: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = Math.floor(Math.random() * spread);
    g.fillStyle = `rgba(${v},${v},${v},0.08)`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Highlight {
  color: string;
  kind: 'select' | 'move' | 'capture' | 'cast' | 'check';
}

interface Props {
  onSquare: (sq: number) => void;
  highlights: Map<number, Highlight>;
  wetZones: boolean[];
  eco: boolean;
}

export function BoardMesh({ onSquare, highlights, wetZones, eco }: Props) {
  const { light, dark, wood } = useMemo(
    () => ({
      light: noiseTexture('#8d867a', 120),
      dark: noiseTexture('#2b2824', 90),
      wood: noiseTexture('#241a13', 60),
    }),
    [],
  );
  const pulse = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(({ clock }) => {
    const o = 0.55 + 0.25 * Math.sin(clock.elapsedTime * 3.2);
    for (const m of pulse.current) if (m) m.opacity = o;
  });
  pulse.current = [];

  return (
    <group>
      {Array.from({ length: 64 }, (_, sq) => {
        const [x, , z] = squareToWorld(sq);
        const isLight = ((sq & 7) + (sq >> 3)) % 2 === 1;
        const wet = wetZones[sq >> 4];
        return (
          <mesh
            key={sq}
            position={[x, -0.1, z]}
            receiveShadow={!eco}
            onClick={(e) => {
              if (e.delta > 6) return;
              e.stopPropagation();
              onSquare(sq);
            }}
          >
            <boxGeometry args={[1, 0.2, 1]} />
            <meshStandardMaterial
              map={isLight ? light : dark}
              roughness={wet ? 0.18 : isLight ? 0.8 : 0.55}
              metalness={wet ? 0.35 : 0.08}
            />
          </mesh>
        );
      })}
      {Array.from(highlights.entries()).map(([sq, h]) => {
        const [x, , z] = squareToWorld(sq);
        return (
          <mesh key={`h${sq}`} position={[x, 0.03, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            {h.kind === 'select' || h.kind === 'check' ? <ringGeometry args={[0.34, 0.47, 40]} /> : <planeGeometry args={[0.92, 0.92]} />}
            <meshBasicMaterial
              ref={(m) => {
                if (m) pulse.current.push(m);
              }}
              color={h.color}
              transparent
              opacity={0.6}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        );
      })}
      {/* 雕紋木石桌緣 */}
      {[
        [0, 4.35, 9, 0.7], [0, -4.35, 9, 0.7],
      ].map(([, z, w, d], i) => (
        <mesh key={`fz${i}`} position={[0, -0.05, z]} receiveShadow castShadow={!eco}>
          <boxGeometry args={[w, 0.3, d]} />
          <meshStandardMaterial map={wood} roughness={0.7} metalness={0.1} />
        </mesh>
      ))}
      {[-4.35, 4.35].map((x) => (
        <mesh key={`fx${x}`} position={[x, -0.05, 0]} receiveShadow castShadow={!eco}>
          <boxGeometry args={[0.7, 0.3, 8]} />
          <meshStandardMaterial map={wood} roughness={0.7} metalness={0.1} />
        </mesh>
      ))}
      <mesh position={[0, -0.3, 0]} receiveShadow>
        <boxGeometry args={[10.2, 0.2, 10.2]} />
        <meshStandardMaterial color="#14100c" roughness={0.9} />
      </mesh>
      {/* 地面（桌面）*/}
      <mesh position={[0, -0.45, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#0c0a09" roughness={0.95} />
      </mesh>
    </group>
  );
}

export const CANDLES: [number, number][] = [[-4.35, 4.35], [4.35, 4.35], [-4.35, -4.35], [4.35, -4.35]];

/** 四角燭台：PointLight 微幅閃爍 */
export function Candles({ eco }: { eco: boolean }) {
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const flames = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    lights.current.forEach((l, i) => {
      if (!l) return;
      const f = 1 + 0.12 * Math.sin(t * 11 + i * 2.1) + 0.06 * Math.sin(t * 23 + i);
      l.intensity = 9 * f;
      const fl = flames.current[i];
      if (fl) fl.scale.set(1, 0.9 + 0.25 * f, 1);
    });
  });
  return (
    <group>
      {CANDLES.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.2, 0]} castShadow={!eco}>
            <cylinderGeometry args={[0.1, 0.14, 0.4, 12]} />
            <meshStandardMaterial color="#c89b3c" metalness={0.9} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.25, 10]} />
            <meshStandardMaterial color="#e6d5b8" roughness={0.8} />
          </mesh>
          <mesh ref={(m) => void (flames.current[i] = m)} position={[0, 0.7, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshBasicMaterial color="#ffb347" />
          </mesh>
          <pointLight ref={(l) => void (lights.current[i] = l)} position={[0, 0.85, 0]} color="#ff9d4a" intensity={9} distance={11} decay={2} />
        </group>
      ))}
    </group>
  );
}
