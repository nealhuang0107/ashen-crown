import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import type { Piece } from '../engine/types';
import { buildPiece } from './proceduralPieces';
import { resolveEntry, useManifest, type ModelEntry } from './modelManifest';

function Procedural({ piece }: { piece: Piece }) {
  const obj = useMemo(() => buildPiece(piece.type, piece.unitId, piece.color), [piece.type, piece.unitId, piece.color]);
  return <primitive object={obj} rotation={[0, piece.color === 'w' ? 0 : Math.PI, 0]} />;
}

function Glb({ entry, piece }: { entry: ModelEntry; piece: Piece }) {
  const gltf = useGLTF(entry.glbUrl!, false);
  const obj = useMemo(() => {
    const c = gltf.scene.clone(true);
    c.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    return c;
  }, [gltf]);
  return (
    <primitive
      object={obj}
      scale={entry.scale}
      position={[0, entry.yOffset, 0]}
      rotation={[0, entry.rotationY + (piece.color === 'w' ? 0 : Math.PI), 0]}
    />
  );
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

/** 先嘗試 manifest 指定的 .glb；為 null／不存在／載入失敗時回退程式化棋子 */
export function PieceModel({ piece }: { piece: Piece }) {
  const manifest = useManifest();
  const entry = resolveEntry(manifest, piece.unitId, piece.type);
  const fallback = <Procedural piece={piece} />;
  if (!entry) return fallback;
  return (
    <Boundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <Glb entry={entry} piece={piece} />
      </Suspense>
    </Boundary>
  );
}
