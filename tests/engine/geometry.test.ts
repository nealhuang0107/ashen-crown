import { describe, it, expect } from 'vitest';
import { build, sq } from './helpers';
import { NECRO_OFFSETS, necroSummonSquare, zoneOf, weatherAt, tickWeather } from '../../src/engine/rules';
import type { Cell } from '../../src/engine/types';

describe('[v1.2-§3.7-3] 死靈法師 8 格召喚順序', () => {
  it('偏移表與規格完全一致', () => {
    expect(NECRO_OFFSETS.w).toEqual([[1, 0], [0, -1], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1]]);
    expect(NECRO_OFFSETS.b).toEqual([[-1, 0], [0, -1], [0, 1], [1, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]);
  });
  it.each(['w', 'b'] as const)('%s 方：依序佔滿前面的格後取下一格（以中央 d4 驗證全部 8 個）', (c) => {
    const board: Cell[] = new Array(64).fill(null);
    const occupant = (n: number): NonNullable<Cell> => ({ id: n, color: 'b', type: 'p', unitId: null, hasBaseArmor: false, matriarchAuraConsumed: false, snared: false });
    const at = sq('d4');
    NECRO_OFFSETS[c].forEach(([dr, dc], i) => {
      expect(necroSummonSquare(board, at, c)).toBe(at + dr * 8 + dc);
      board[at + dr * 8 + dc] = occupant(i + 1);
    });
    expect(necroSummonSquare(board, at, c)).toBeNull();
  });
  it('跳過敵方底線：白在 Row 7、黑在 Row 2 時，底線三格皆被跳過', () => {
    const empty: Cell[] = new Array(64).fill(null);
    expect(necroSummonSquare(empty, sq('d7'), 'w')).toBe(sq('c7'));
    expect(necroSummonSquare(empty, sq('d2'), 'b')).toBe(sq('c2'));
  });
});

describe('4 個雙排戰區', () => {
  it('Row 1–2=A、3–4=B、5–6=C、7–8=D', () => {
    const rows = [0, 0, 1, 1, 2, 2, 3, 3];
    rows.forEach((z, r) => expect(zoneOf(r * 8 + 3)).toBe(z));
  });
  it('天氣依格位所屬戰區判定；tickWeather 只結算該方施放的天氣', () => {
    const s = build(['wk@e1', 'bk@e8'], { weather: { B: { type: 'fog', caster: 'w', turnsLeft: 1 }, C: { type: 'rain', caster: 'b', turnsLeft: 2 } } });
    expect(weatherAt(s.weather, sq('a3'))).toBe('fog');
    expect(weatherAt(s.weather, sq('h4'))).toBe('fog');
    expect(weatherAt(s.weather, sq('a5'))).toBe('rain');
    expect(weatherAt(s.weather, sq('a1'))).toBeNull();
    const t = tickWeather(s.weather, 'w');
    expect(t[1]).toBeNull();
    expect(t[2]).toMatchObject({ turnsLeft: 2 });
  });
});
