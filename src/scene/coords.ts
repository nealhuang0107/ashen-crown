export const squareToWorld = (sq: number): [number, number, number] => [(sq & 7) - 3.5, 0, 3.5 - (sq >> 3)];
/** 戰區 z 範圍（每區 2 排）中心 */
export const zoneCenterZ = (zone: number): number => 3.5 - (zone * 2 + 0.5);
