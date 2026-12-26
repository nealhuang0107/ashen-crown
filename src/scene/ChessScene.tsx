import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useGameStore, targetSquares } from '../store/gameStore';
import { hasArmor, findKing, isInCheck } from '../engine/rules';
import type { Piece } from '../engine/types';
import { BoardMesh, Candles, type Highlight } from './BoardMesh';
import { PieceModel } from './PieceModel';
import { WeatherEffects } from './WeatherEffects';
import { squareToWorld } from './coords';
import { CAMERA_FOV, CAMERA_OFFSET, CAMERA_TARGET, cameraDistanceScale, dprFor, shadowsFor } from './perf';

const CAST_COLOR: Record<string, string> = {
  s_frost: '#7fd6ff', s_fog: '#aab4c0', s_rain: '#4f7fd8', s_gale: '#c24bd1', s_swap: '#c24bd1', s_snare: '#a64bd1',
  s_pyre: '#ff7a1a', s_scorch: '#ff5a1a', s_aegis: '#e0b84a', s_warhorn: '#e0b84a',
};

function PieceNode({ piece, sq, armored, selected, onSquare }: { piece: Piece; sq: number; armored: boolean; selected: boolean; onSquare: (s: number) => void }) {
  const ref = useRef<THREE.Group>(null);
  const target = useMemo(() => new THREE.Vector3(...squareToWorld(sq)), [sq]);
  const first = useRef(true);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    if (first.current) {
      g.position.copy(target);
      first.current = false;
    }
    const dx = target.x - g.position.x, dz = target.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    const k = 1 - Math.exp(-dt * 10);
    g.position.x += dx * k;
    g.position.z += dz * k;
    g.position.y = Math.min(0.6, dist * 0.35) + (selected ? 0.08 : 0);
  });
  return (
    <group ref={ref} onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); onSquare(sq); }}>
      <PieceModel piece={piece} />
      {armored && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.45, 0.03, 8, 40]} />
          <meshStandardMaterial color="#ffcf5a" emissive="#ffb300" emissiveIntensity={2.2} />
        </mesh>
      )}
      {armored && (
        <mesh position={[0, 0.5, 0]} raycast={() => null}>
          <sphereGeometry args={[0.55, 16, 12]} />
          <meshBasicMaterial color="#c89b3c" transparent opacity={0.13} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      )}
      {piece.snared && (
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.3, 0.02, 8, 24]} />
          <meshStandardMaterial color="#a64bd1" emissive="#a64bd1" emissiveIntensity={1.2} />
        </mesh>
      )}
    </group>
  );
}

/** 被吃棋子的捕獲動畫：縮小、上浮、旋轉後消失 */
function Ghost({ piece, sq, onDone }: { piece: Piece; sq: number; onDone: () => void }) {
  const ref = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  const [x, , z] = squareToWorld(sq);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    t0.current ??= clock.elapsedTime;
    const k = Math.min(1, (clock.elapsedTime - t0.current) / 0.55);
    g.scale.setScalar(Math.max(0.001, 1 - k));
    g.position.y = k * 0.9;
    g.rotation.y = k * 6;
    if (k >= 1) onDone();
  });
  return (
    <group ref={ref} position={[x, 0, z]} raycast={() => null}>
      <PieceModel piece={piece} />
    </group>
  );
}

function Env() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.22;
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** 供 e2e 與除錯：把棋格投影成螢幕座標 */
function Bridge({ resetTick }: { resetTick: number }) {
  const { camera, gl, size } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  // 依長寬比拉遠鏡頭，確保直向視窗也能完整看到 8 欄；resize 時重新套用並記錄為「重置視角」基準
  const scale = cameraDistanceScale(size.width / size.height);
  useEffect(() => {
    camera.position.set(CAMERA_TARGET[0] + CAMERA_OFFSET[0] * scale, CAMERA_TARGET[1] + CAMERA_OFFSET[1] * scale, CAMERA_TARGET[2] + CAMERA_OFFSET[2] * scale);
    camera.lookAt(...CAMERA_TARGET);
    camera.updateProjectionMatrix();
    const c = controls.current;
    if (c) {
      c.target.set(...CAMERA_TARGET);
      c.update();
      c.saveState();
    }
  }, [camera, scale]);
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__ashenProject = (sq: number) => {
      const [x, y, z] = squareToWorld(sq);
      const v = new THREE.Vector3(x, y + 0.2, z).project(camera);
      const r = gl.domElement.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    };
    w.__ashenStore = useGameStore;
    w.__ashenCamera = camera;
  }, [camera, gl]);
  useEffect(() => {
    controls.current?.reset();
  }, [resetTick]);
  return (
    <OrbitControls
      ref={controls as never}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.12}
      minPolarAngle={THREE.MathUtils.degToRad(15)}
      maxPolarAngle={THREE.MathUtils.degToRad(65)}
      minDistance={6}
      maxDistance={Math.max(18, 14 * scale * 1.3)}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      target={CAMERA_TARGET}
    />
  );
}

function Contents({ resetTick }: { resetTick: number }) {
  const size = useThree((t) => t.size);
  // 霧的距離需隨鏡頭拉遠（直向視窗）等比例放大，否則整個棋盤會被霧吞掉
  const camScale = cameraDistanceScale(size.width / size.height);
  const game = useGameStore((s) => s.game)!;
  const { selected, selectedMoves, castingCard, castOptions, swapFirst, aiBanner, quality } = useGameStore();
  const selectSquare = useGameStore((s) => s.selectSquare);
  const eco = quality === 'eco';
  const epoch = useGameStore((s) => s.epoch);
  const prev = useRef<{ epoch: number; map: Map<number, { piece: Piece; sq: number }> } | null>(null);
  const [ghosts, setGhosts] = useState<{ piece: Piece; sq: number }[]>([]);
  useEffect(() => {
    const cur = new Map<number, { piece: Piece; sq: number }>();
    game.board.forEach((p, sq) => p && cur.set(p.id, { piece: p, sq }));
    const pv = prev.current;
    if (pv && pv.epoch === epoch) {
      const gone = [...pv.map.values()].filter((x) => !cur.has(x.piece.id));
      if (gone.length) setGhosts((g) => [...g, ...gone]);
    } else setGhosts([]);
    prev.current = { epoch, map: cur };
  }, [game, epoch]);

  const highlights = useMemo(() => {
    const h = new Map<number, Highlight>();
    if (selected !== null) h.set(selected, { color: '#e0b84a', kind: 'select' });
    for (const m of selectedMoves) {
      h.set(m.to, game.board[m.to] ? { color: '#c0261c', kind: 'capture' } : { color: '#3b82f6', kind: 'move' });
    }
    const paint = (cardId: string, targets: { square?: number; square2?: number; zone?: number }[], skipFirst: number | null) => {
      const color = CAST_COLOR[cardId] ?? '#c24bd1';
      for (const sq of targetSquares(targets, skipFirst)) h.set(sq, { color, kind: 'cast' });
      for (const t of targets) if (t.zone !== undefined) for (let c = 0; c < 8; c++) for (let r = 0; r < 2; r++) h.set((t.zone * 2 + r) * 8 + c, { color, kind: 'cast' });
    };
    if (castingCard) {
      paint(castingCard, castOptions, swapFirst);
      if (swapFirst !== null) h.set(swapFirst, { color: '#e0b84a', kind: 'select' });
    }
    if (aiBanner) paint(aiBanner.cardId, [aiBanner.target], null);
    const ks = findKing(game.board, game.turn);
    if (ks >= 0 && game.status === 'playing' && isInCheck(game)) h.set(ks, { color: '#ff2a1a', kind: 'check' });
    return h;
  }, [game, selected, selectedMoves, castingCard, castOptions, swapFirst, aiBanner]);

  const wet = game.weather.map((z) => z?.type === 'rain');
  const pieces = game.board.flatMap((p, sq) => (p ? [{ p, sq }] : []));

  return (
    <>
      <color attach="background" args={['#0b0908']} />
      <fog attach="fog" args={['#0b0908', 16 * camScale, 34 * camScale]} />
      <Env />
      <hemisphereLight args={['#2a3350', '#120d09', 0.5]} />
      <directionalLight
        position={[-6, 12, 5]}
        intensity={1.1}
        color="#8fb0ff"
        castShadow={!eco}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-radius={5}
        shadow-bias={-0.0004}
      />
      <Candles eco={eco} />
      <BoardMesh onSquare={selectSquare} highlights={highlights} wetZones={wet} eco={eco} />
      {pieces.map(({ p, sq }) => (
        <PieceNode
          key={p.id}
          piece={p}
          sq={sq}
          armored={hasArmor(game.board, game.weather, sq)}
          selected={selected === sq}
          onSquare={selectSquare}
        />
      ))}
      {ghosts.map((g) => (
        <Ghost key={g.piece.id} piece={g.piece} sq={g.sq} onDone={() => setGhosts((all) => all.filter((x) => x !== g))} />
      ))}
      <WeatherEffects weather={game.weather} eco={eco} />
      <Bridge resetTick={resetTick} />
    </>
  );
}

export function ChessScene({ resetTick }: { resetTick: number }) {
  const quality = useGameStore((s) => s.quality);
  const setContextLost = useGameStore((s) => s.setContextLost);
  return (
    <Canvas
      shadows={shadowsFor(quality) ? 'variance' : false}
      dpr={dprFor(quality)}
      camera={{ position: [CAMERA_TARGET[0] + CAMERA_OFFSET[0], CAMERA_TARGET[1] + CAMERA_OFFSET[1], CAMERA_TARGET[2] + CAMERA_OFFSET[2]], fov: CAMERA_FOV, near: 0.1, far: 200 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ touchAction: 'none' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setContextLost(true);
        });
        gl.domElement.addEventListener('webglcontextrestored', () => setContextLost(false));
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.15;
      }}
    >
      <Contents resetTick={resetTick} />
    </Canvas>
  );
}
