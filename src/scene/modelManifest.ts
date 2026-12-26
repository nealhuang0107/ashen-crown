import { useEffect, useState } from 'react';
import type { PieceType } from '../engine/types';

export interface ModelEntry {
  glbUrl: string | null;
  scale: number;
  yOffset: number;
  rotationY: number;
}
export type ModelManifest = Record<string, ModelEntry>;

const TYPE_KEY: Record<PieceType, string> = {
  p: 'std_pawn', n: 'std_knight', b: 'std_bishop', r: 'std_rook', q: 'std_queen', k: 'std_king',
};

let cache: Promise<ModelManifest> | null = null;

export function loadManifest(): Promise<ModelManifest> {
  cache ??= fetch(`${import.meta.env.BASE_URL}assets/models/manifest.json`)
    .then((r) => (r.ok ? r.json() : { models: {} }))
    .then((j: { models?: ModelManifest }) => j.models ?? {})
    .catch(() => ({}));
  return cache;
}

/** 特殊兵種 key 優先，其次標準棋子 key */
export function resolveEntry(m: ModelManifest, unitId: string | null, type: PieceType): ModelEntry | null {
  const e = (unitId && m[unitId]) || m[TYPE_KEY[type]];
  return e && e.glbUrl ? e : null;
}

export function useManifest(): ModelManifest {
  const [m, setM] = useState<ModelManifest>({});
  useEffect(() => {
    let alive = true;
    void loadManifest().then((x) => alive && setM(x));
    return () => {
      alive = false;
    };
  }, []);
  return m;
}
