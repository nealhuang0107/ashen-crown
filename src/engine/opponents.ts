// 5 位酒館 AI 對手設定與預設牌組
import type { Loadout } from './types';
import { SLOT_KEYS, emptyLoadout } from './game';

export interface OpponentConfig {
  id: string;
  name: string;
  title: string;
  /** AI 搜尋深度 1~3 */
  depth: number;
  loadout: Loadout;
  firstWinUnit: string;
  firstWinGold: number;
  repeatWinGold: number;
}

const mk = (slots: Record<string, string>, spells: Record<string, number>): Loadout => {
  const l = emptyLoadout(Object.entries(spells).flatMap(([id, n]) => Array<string>(n).fill(id)));
  for (const k of SLOT_KEYS) l.unitSlots[k] = slots[k] ?? null;
  return l;
};

export const OPPONENTS: OpponentConfig[] = [
  {
    id: 'baren', name: '酒館老兵・巴倫', title: '入門', depth: 1,
    loadout: mk({ pawn_d: 'u_vanguard', pawn_e: 'u_vanguard' }, { s_aegis: 2, s_gale: 2, s_pyre: 1, s_gambit: 2, s_clear: 1, s_frost: 2 }),
    firstWinUnit: 'u_vanguard', firstWinGold: 100, repeatWinGold: 80,
  },
  {
    id: 'erin', name: '霜原獵人・艾琳', title: '初階', depth: 2,
    loadout: mk({ bishop_c: 'u_ranger', bishop_f: 'u_ranger' }, { s_frost: 2, s_gale: 2, s_clear: 2, s_aegis: 1, s_gambit: 1, s_fog: 1, s_pyre: 1 }),
    firstWinUnit: 'u_ranger', firstWinGold: 150, repeatWinGold: 100,
  },
  {
    id: 'viktor', name: '黑曜學徒・維克托', title: '中階', depth: 2,
    loadout: mk({ bishop_c: 'u_arcanist', bishop_f: 'u_arcanist' }, { s_fog: 2, s_snare: 2, s_swap: 2, s_aegis: 1, s_clear: 1, s_gambit: 1, s_frost: 1 }),
    firstWinUnit: 'u_arcanist', firstWinGold: 200, repeatWinGold: 120,
  },
  {
    id: 'hagen', name: '鐵壁將軍・哈根', title: '高階', depth: 3,
    loadout: mk({ rook_a: 'u_golem', rook_h: 'u_golem', knight_b: 'u_gryphon', knight_g: 'u_gryphon' }, { s_aegis: 2, s_warhorn: 2, s_pyre: 2, s_gale: 1, s_frost: 1, s_clear: 1, s_gambit: 1 }),
    firstWinUnit: 'u_golem', firstWinGold: 250, repeatWinGold: 140,
  },
  {
    id: 'morgan', name: '灰燼女爵・莫瑞甘', title: '最終頭目', depth: 3,
    loadout: mk({ queen_d: 'u_matriarch', rook_a: 'u_necromancer', king_e: 'u_sovereign' }, { s_frost: 2, s_fog: 2, s_rain: 2, s_scorch: 1, s_clear: 1, s_snare: 1, s_warhorn: 1 }),
    firstWinUnit: 'u_matriarch', firstWinGold: 400, repeatWinGold: 180,
  },
];

export const SKIRMISH_REWARD = { easy: 80, normal: 110, hard: 150 } as const;
export const LOSS_CONSOLATION_GOLD = 25;
export const DRAW_GOLD = 40;
