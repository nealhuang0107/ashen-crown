// 動畫節奏與速度規則（規格 §3.2、§3.5）
export type AnimationSpeed = 'normal' | 'fast';

export const SPEED_FACTOR: Record<AnimationSpeed, number> = { normal: 1, fast: 2 };
export const REDUCED_MOTION_FACTOR = 2.5;
/** 單次完整吃子／破盾演出（1× 速度）的總鎖定時長上限（秒） */
export const MAX_SEQUENCE_SECONDS = 0.95;

/** 有效倍率 = Math.max(speedFactor, prefersReducedMotion ? 2.5 : 1) */
export function effectiveSpeed(speed: AnimationSpeed | undefined, reducedMotion: boolean): number {
  return Math.max(SPEED_FACTOR[speed === 'fast' ? 'fast' : 'normal'], reducedMotion ? REDUCED_MOTION_FACTOR : 1);
}

export function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 純移動：0.30s–0.65s，依格距 */
export const walkDuration = (cells: number): number => clamp(0.3 + 0.05 * (cells - 1), 0.3, 0.65);
/** 近戰吃子：前進 0.25–0.42s */
export const approachMelee = (cells: number): number => clamp(0.25 + 0.025 * (cells - 1), 0.25, 0.41);
/** 破盾：前進 0.22–0.34s */
export const approachBlock = (cells: number): number => clamp(0.22 + 0.02 * (cells - 1), 0.22, 0.34);
/** 破盾後撤退 0.22–0.30s */
export const retreatDuration = (cells: number): number => clamp(0.22 + 0.015 * (cells - 1), 0.22, 0.3);

export const MELEE_SWING = 0.28;
export const DEATH_DURATION = 0.35;
export const BLOCK_DURATION = 0.25;
export const RANGED_DRAW = 0.2;
export const ARROW_FLIGHT = 0.2;
/** 前進停在目標前的距離（格） */
export const STRIKE_GAP = 0.7;
/** 步行段轉身占比 */
export const TURN_FRACTION = 0.3;
