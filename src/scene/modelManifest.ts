// 外部 .glb 模型清單（public/assets/models/manifest.json）v2：向下相容 v1，新增 animations 映射表與 Draco 路徑。
import { useEffect, useState } from 'react';
import type { PieceType } from '../engine/types';
import type { AnimState } from './animation/types';

/** 自託管 Draco 解碼器目錄（public/draco/）；絕不使用外部 CDN */
export const DEFAULT_DRACO_PATH = `${import.meta.env.BASE_URL}draco/`;

export type AnimationMap = Partial<Record<AnimState, string>>;

export interface ModelEntry {
  glbUrl: string | null;
  scale: number;
  yOffset: number;
  rotationY: number;
  /** 動作狀態 → glb 內 AnimationClip 名稱；未定義的狀態回退 idle 或程式位移動畫 */
  animations?: AnimationMap;
}
export type ModelManifest = Record<string, ModelEntry>;
export interface ParsedManifest {
  models: ModelManifest;
  /** Draco 解碼器路徑（可選）；未設定時使用自託管的 DEFAULT_DRACO_PATH（僅在實際載入 .glb 時才會請求） */
  dracoDecoderPath: string | null;
}

const TYPE_KEY: Record<PieceType, string> = {
  p: 'std_pawn', n: 'std_knight', b: 'std_bishop', r: 'std_rook', q: 'std_queen', k: 'std_king',
};
const STATES: AnimState[] = ['idle', 'walk', 'attack_melee', 'attack_ranged', 'block', 'death'];

const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

/** 解析 manifest（v1／v2）。非法欄位以預設值取代；animations 只保留合法狀態名稱與字串 */
export function parseManifest(json: unknown): ParsedManifest {
  const out: ParsedManifest = { models: {}, dracoDecoderPath: null };
  if (typeof json !== 'object' || json === null) return out;
  const j = json as { models?: unknown; draco?: unknown };
  const draco = j.draco as { decoderPath?: unknown } | undefined;
  if (draco && typeof draco.decoderPath === 'string' && draco.decoderPath) out.dracoDecoderPath = draco.decoderPath;
  if (typeof j.models !== 'object' || j.models === null) return out;
  for (const [key, raw] of Object.entries(j.models as Record<string, unknown>)) {
    if (typeof raw !== 'object' || raw === null) continue;
    const e = raw as Record<string, unknown>;
    const entry: ModelEntry = {
      glbUrl: typeof e.glbUrl === 'string' && e.glbUrl ? e.glbUrl : null,
      scale: num(e.scale, 1), yOffset: num(e.yOffset, 0), rotationY: num(e.rotationY, 0),
    };
    if (typeof e.animations === 'object' && e.animations !== null) {
      const a: AnimationMap = {};
      for (const s of STATES) {
        const v = (e.animations as Record<string, unknown>)[s];
        if (typeof v === 'string' && v) a[s] = v;
      }
      if (Object.keys(a).length) entry.animations = a;
    }
    out.models[key] = entry;
  }
  return out;
}

let cache: Promise<ParsedManifest> | null = null;

export function loadManifest(): Promise<ParsedManifest> {
  cache ??= fetch(`${import.meta.env.BASE_URL}assets/models/manifest.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .then(parseManifest)
    .catch(() => parseManifest({}));
  return cache;
}

/** 特殊兵種 key 優先，其次標準棋子 key；glbUrl 為 null 視為未設定（回退程式化人形） */
export function resolveEntry(m: ModelManifest, unitId: string | null, type: PieceType): ModelEntry | null {
  const u = unitId ? m[unitId] : undefined;
  const e = u && u.glbUrl ? u : m[TYPE_KEY[type]];
  return e && e.glbUrl ? e : null;
}

/**
 * 依狀態挑選 clip：映射存在且 glb 內確有該 clip → 使用；否則非 idle 狀態回退 idle clip；idle 也沒有 → null（程式位移動畫）
 */
export function resolveClipName(animations: AnimationMap | undefined, state: AnimState, available: readonly string[]): string | null {
  const has = (n: string | undefined): n is string => !!n && available.includes(n);
  if (has(animations?.[state])) return animations![state]!;
  if (state !== 'idle' && has(animations?.idle)) return animations!.idle!;
  return null;
}

export function useManifest(): ParsedManifest {
  const [m, setM] = useState<ParsedManifest>({ models: {}, dracoDecoderPath: null });
  useEffect(() => {
    let alive = true;
    void loadManifest().then((x) => alive && setM(x));
    return () => {
      alive = false;
    };
  }, []);
  return m;
}
