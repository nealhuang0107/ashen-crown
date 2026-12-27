import { describe, it, expect } from 'vitest';
import { CHARACTER_KEYS, characterKey, getCharacterDef, isMountedKey } from '../../src/scene/character/defs';
import { RING_TRIANGLES, countObjectTriangles, instantiate, triangleCount } from '../../src/scene/character/kit';
import { UNIT_CARDS } from '../../src/engine/cards';

const MAX_FOOT = 550;
const MAX_MOUNTED = 850;
const MAX_BOARD = 18000;

describe('16 種關節人形：定義完整性', () => {
  it('標準 6 ＋ 特殊 10 ＝ 16 種', () => {
    expect(CHARACTER_KEYS).toHaveLength(16);
    for (const u of UNIT_CARDS) expect(CHARACTER_KEYS, u.id).toContain(u.id);
    for (const k of ['std_pawn', 'std_knight', 'std_bishop', 'std_rook', 'std_queen', 'std_king']) expect(CHARACTER_KEYS).toContain(k);
  });
  it('characterKey：特殊兵種優先，其次標準棋子', () => {
    expect(characterKey('n', 'u_gryphon')).toBe('u_gryphon');
    expect(characterKey('n', null)).toBe('std_knight');
    expect(characterKey('p', null)).toBe('std_pawn');
  });
  for (const key of CHARACTER_KEYS) {
    for (const f of ['w', 'b'] as const) {
      it(`${key}/${f}：具備必要關節（頭、軀幹、雙臂、披風或軀幹、雙腿或四馬腿）`, () => {
        const d = getCharacterDef(key, f);
        const names = new Set(d.joints.map((j) => j.name));
        for (const n of ['hips', 'torso', 'head', 'armL', 'foreL', 'armR', 'foreR']) expect(names.has(n), `${key} 缺 ${n}`).toBe(true);
        if (isMountedKey(key)) for (const n of ['legFL', 'legFR', 'legBL', 'legBR', 'neck', 'horseHead']) expect(names.has(n), `${key} 缺 ${n}`).toBe(true);
        else for (const n of ['legL', 'legR']) expect(names.has(n), `${key} 缺 ${n}`).toBe(true);
        for (const j of d.joints) if (j.parent) expect(names.has(j.parent), `${key}.${j.name} parent`).toBe(true);
      });
    }
  }
});

describe('三角形數（規格 §3.5-5）：步兵／法師／領袖 ≤ 550、騎兵 ≤ 850、滿盤 32 顆 ≤ 18,000', () => {
  const tri = (key: string, f: 'w' | 'b' = 'w') => triangleCount(getCharacterDef(key, f), f) + RING_TRIANGLES;
  for (const key of CHARACTER_KEYS) {
    it(`${key}`, () => {
      const limit = isMountedKey(key) ? MAX_MOUNTED : MAX_FOOT;
      for (const f of ['w', 'b'] as const) expect(tri(key, f), `${key}/${f}`).toBeLessThanOrEqual(limit);
    });
  }
  it('實例化後的 Object3D 樹三角形數與定義一致（共享幾何不重複生成）', () => {
    const rig = instantiate(getCharacterDef('std_king', 'w'), 'w');
    expect(countObjectTriangles(rig.root)).toBe(tri('std_king'));
    const rig2 = instantiate(getCharacterDef('std_king', 'w'), 'w', 1);
    const g1 = rig.meshes[0].mesh.geometry;
    expect(rig2.meshes[0].mesh.geometry).toBe(g1);
    expect(rig2.meshes[0].mesh.material).toBe(rig.meshes[0].mesh.material);
  });
  it('開局標準滿盤 32 顆 ≤ 18,000，且最壞情況（全為最重的特殊兵種組合）仍 ≤ 18,000', () => {
    const setup = ['std_rook', 'std_knight', 'std_bishop', 'std_queen', 'std_king', 'std_bishop', 'std_knight', 'std_rook', ...Array(8).fill('std_pawn')];
    const total = setup.reduce((n, k) => n + tri(k, 'w') + tri(k, 'b'), 0);
    expect(total).toBeLessThanOrEqual(MAX_BOARD);
    const worstFoot = Math.max(...CHARACTER_KEYS.filter((k) => !isMountedKey(k)).map((k) => tri(k)));
    const worstMounted = Math.max(...CHARACTER_KEYS.filter(isMountedKey).map((k) => tri(k)));
    // 32 顆：4 騎兵（2 顆騎士槽 × 2 方）＋ 28 顆步行系，皆取最大值
    expect(4 * worstMounted + 28 * worstFoot).toBeLessThanOrEqual(MAX_BOARD);
  });
});
