// 純 TS 型別定義（零 React / Three 依賴）
export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type WeatherType = 'frost' | 'fog' | 'rain';
export type Rarity = 'common' | 'rare' | 'legendary';

export interface Piece {
  id: number;
  color: Color;
  type: PieceType;
  /** 特殊兵種卡 ID；標準棋子為 null */
  unitId: string | null;
  hasBaseArmor: boolean;
  matriarchAuraConsumed: boolean;
  snared: boolean;
}
export type Cell = Piece | null;

export interface WeatherZone {
  type: WeatherType;
  turnsLeft: number;
  caster: Color;
}

export interface SideState {
  mana: number;
  maxMana: number;
  hand: string[];
  deck: string[];
  /** 死靈法師本局已觸發的召喚次數（每局最多 2 次） */
  necroUsed: number;
}

export type GameStatus = 'playing' | 'checkmate' | 'stalemate' | 'draw' | 'king_captured' | 'resigned';

export interface GameEvent {
  type: string;
  square?: number;
  square2?: number;
  pieceId?: number;
  cardId?: string;
  color?: Color;
  amount?: number;
}

export interface GameState {
  /** index = row * 8 + col；row 0 = Rank 1（白方底線） */
  board: Cell[];
  turn: Color;
  fullmove: number;
  halfmoveClock: number;
  sides: Record<Color, SideState>;
  /** 4 個雙排戰區 A..D（row>>1） */
  weather: (WeatherZone | null)[];
  /** 本回合受戰爭號角影響的棋子 id */
  warhorn: number[];
  spellCast: boolean;
  status: GameStatus;
  winner: Color | null;
  drawReason: string | null;
  /** 被將軍／無步可走但存在魔法解圍可能 */
  rescueAvailable: boolean;
  nextPieceId: number;
  events: GameEvent[];
}

export interface Move {
  from: number;
  to: number;
  kind: 'move' | 'shoot';
}

export interface SpellTarget {
  square?: number;
  square2?: number;
  zone?: number;
}
export interface SpellCast {
  cardId: string;
  target: SpellTarget;
}

export type SlotType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
export interface Loadout {
  unitSlots: Record<string, string | null>;
  spellDeck: string[];
}
