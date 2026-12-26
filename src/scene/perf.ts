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
