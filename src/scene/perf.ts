// 效能護欄（規格 §6.3）：集中常數，方便測試
export const PARTICLES_PER_ZONE = 70;
export const MAX_PARTICLES = 300;
export const ZONES = 4;

/** 單一戰區粒子數；省電模式減半。4 區同時存在仍 ≤ 300。 */
export const zoneParticleCount = (eco: boolean): number => (eco ? Math.floor(PARTICLES_PER_ZONE / 2) : PARTICLES_PER_ZONE);
export const totalParticles = (activeZones: number, eco: boolean): number => activeZones * zoneParticleCount(eco);

export type Quality = 'high' | 'eco';
export const dprFor = (q: Quality): [number, number] => (q === 'high' ? [1, 2] : [1, 1.25]);
export const shadowsFor = (q: Quality): boolean => q === 'high';

// ---- 鏡頭自適應（BUG-05）：直向視窗需拉遠才能在水平方向容納完整 8 欄 ----
export const CAMERA_FOV = 40;
/** 預設（橫向）鏡頭相對目標的偏移，與初始 Canvas camera 一致 */
export const CAMERA_OFFSET: [number, number, number] = [0, 10, 9];
export const CAMERA_TARGET: [number, number, number] = [0, 0, 2.1];
/** 棋盤＋桌緣水平半寬（世界單位）與近側透視放大係數 */
const HALF_WIDTH = 5.4;
const NEAR_EDGE_FACTOR = 1.18;

/** 回傳相對於預設偏移的距離倍率（≥1）。aspect = 寬/高。 */
export function cameraDistanceScale(aspect: number, fovDeg = CAMERA_FOV): number {
  const base = Math.hypot(...CAMERA_OFFSET);
  const need = (HALF_WIDTH * NEAR_EDGE_FACTOR) / (Math.tan((fovDeg * Math.PI) / 360) * Math.max(0.2, aspect));
  return Math.max(1, need / base);
}

/** 戰鬥特效粒子池大小：全場（天氣＋戰鬥）總粒子 ≤ MAX_PARTICLES；天氣區越多，戰鬥池越小 */
export const COMBAT_POOL_CAP = 48;
export const combatParticleBudget = (activeZones: number, eco: boolean): number =>
  Math.max(0, Math.min(COMBAT_POOL_CAP, MAX_PARTICLES - totalParticles(activeZones, eco)));
