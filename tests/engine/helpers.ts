import type { Cell, Color, GameState, Piece, PieceType, WeatherType } from '../../src/engine/types';
import { SPELL_CARDS } from '../../src/engine/cards';
import { createGame, emptyLoadout, refreshStatus } from '../../src/engine/game';
import { defaultSpellDeck } from '../../src/engine/deck';

/** 'e4' → 格位 index */
export const sq = (name: string): number => (name.charCodeAt(0) - 97) + (Number(name[1]) - 1) * 8;

export interface BuildOpts {
  turn?: Color;
  weather?: Partial<Record<'A' | 'B' | 'C' | 'D', { type: WeatherType; turnsLeft?: number; caster?: Color }>>;
  hand?: { w?: string[]; b?: string[] };
  mana?: { w?: number; b?: number };
  deck?: { w?: string[]; b?: string[] };
  necroUsed?: { w?: number; b?: number };
  halfmoveClock?: number;
  fullmove?: number;
  warhorn?: number[];
  /** 預設 true：建構後執行 refreshStatus */
  refresh?: boolean;
}

/**
 * 以字串描述盤面：'wk@e1'、'wb:u_ranger@c1'、'wp:u_vanguard*@a2'（* = hasBaseArmor）
 * 例外旗標：'~' = snared，'!' = matriarchAuraConsumed（置於 * 之後）
 */
export function build(spec: string[], opts: BuildOpts = {}): GameState {
  const base = createGame({ white: emptyLoadout(defaultSpellDeck()), black: emptyLoadout(defaultSpellDeck()), seed: 7 });
  const board: Cell[] = new Array(64).fill(null);
  let id = 1;
  for (const e of spec) {
    const m = /^([wb])([pnbrqk])(?::(\w+))?([*~!]*)@([a-h][1-8])$/.exec(e);
    if (!m) throw new Error(`bad spec ${e}`);
    const piece: Piece = {
      id: id++, color: m[1] as Color, type: m[2] as PieceType, unitId: m[3] ?? null,
      hasBaseArmor: m[4].includes('*'), snared: m[4].includes('~'), matriarchAuraConsumed: m[4].includes('!'),
    };
    board[sq(m[5])] = piece;
  }
  const zones = ['A', 'B', 'C', 'D'] as const;
  const weather = zones.map((z) => {
    const w = opts.weather?.[z];
    return w ? { type: w.type, turnsLeft: w.turnsLeft ?? 3, caster: w.caster ?? 'w' } : null;
  });
  const side = (c: Color) => ({
    mana: opts.mana?.[c] ?? 6, maxMana: 6, hand: opts.hand?.[c] ?? [], deck: opts.deck?.[c] ?? [],
    necroUsed: opts.necroUsed?.[c] ?? 0,
  });
  const st: GameState = {
    ...base, board, turn: opts.turn ?? 'w', weather, warhorn: opts.warhorn ?? [], spellCast: false,
    sides: { w: side('w'), b: side('b') }, halfmoveClock: opts.halfmoveClock ?? 0, fullmove: opts.fullmove ?? 1,
    status: 'playing', winner: null, drawReason: null, rescueAvailable: false, nextPieceId: id, events: [],
  };
  return opts.refresh === false ? st : refreshStatus(st);
}

export const ALL_SPELL_IDS = SPELL_CARDS.map((c) => c.id);
export const at = (s: GameState, name: string) => s.board[sq(name)];
export const mv = (from: string, to: string, kind: 'move' | 'shoot' = 'move') => ({ from: sq(from), to: sq(to), kind });
