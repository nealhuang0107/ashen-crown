// 動作狀態機型別（純資料；不依賴 WebGL / React / 主題）
export type AnimState = 'idle' | 'walk' | 'attack_melee' | 'attack_ranged' | 'block' | 'death';
export const ANIM_STATES: readonly AnimState[] = ['idle', 'walk', 'attack_melee', 'attack_ranged', 'block', 'death'];

/** 世界座標平面 [x, z] */
export type Vec2 = [number, number];

export interface Segment {
  state: AnimState;
  /** 相對於計畫起點的秒數（1× 速度） */
  start: number;
  dur: number;
  from: Vec2;
  to: Vec2;
  /** 面向（弧度，atan2(dx, dz)）；省略 = 維持目前朝向 */
  heading?: number;
  /** 動作中的「命中／放箭」時間點（0..1，佔該段比例） */
  impact?: number;
}

export interface PieceTrack {
  pieceId: number;
  /** 已不在盤面上的棋子（陣亡／被破壞）：保留快照供場景繼續繪製 */
  ghost?: { color: 'w' | 'b'; type: string; unitId: string | null };
  /** 新出現的棋子（召喚）：此時間點前不可見，之後淡入 */
  appearAt?: number;
  segments: Segment[];
}

export interface Projectile {
  from: Vec2;
  to: Vec2;
  start: number;
  dur: number;
}

export type FxKind = 'spark' | 'shield' | 'dust' | 'ash';
export interface FxEvent {
  kind: FxKind;
  at: Vec2;
  time: number;
}

export interface AnimPlan {
  /** 鎖定總時長（秒，1× 速度） */
  duration: number;
  tracks: PieceTrack[];
  projectiles: Projectile[];
  fx: FxEvent[];
}

export const EMPTY_PLAN: AnimPlan = { duration: 0, tracks: [], projectiles: [], fx: [] };

export interface PieceSample {
  state: AnimState;
  /** 目前段內進度 0..1 */
  p: number;
  /** 動作中的絕對秒數（該段已進行時間） */
  t: number;
  /** 該段時長（秒，1× 速度；休止回傳 0） */
  dur: number;
  x: number;
  z: number;
  yaw: number;
  /** 0..1：death 淡出／spawn 淡入 */
  alpha: number;
  visible: boolean;
}
