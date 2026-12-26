import { describe, it, expect } from 'vitest';
import { build, at, mv, sq } from './helpers';
import { hasArmor, legalMoves } from '../../src/engine/rules';
import { playMove, playSpell } from '../../src/engine/game';
import { isCastLegal, rawTargets } from '../../src/engine/spells';

const cast = (s: ReturnType<typeof build>, cardId: string, square?: string, zone?: number) =>
  playSpell(s, { cardId, target: { square: square ? sq(square) : undefined, zone } });

describe('[v1.3-§3.8-1] 護欄：施法後走棋不可直接吃無護甲敵王', () => {
  // 白后 d5 被冰霜限制，原本攻擊不到黑王 a8；晴空後攻擊 a8
  const spec = ['wk@h1', 'bk@a8', 'wq@d5', 'bp@h7'];
  const opts = { weather: { C: { type: 'frost' as const } }, hand: { w: ['s_clear'] } };
  it('晴空萬里仍可施放；施放後禁止吃王，但可走其他合法步', () => {
    let s = build(spec, opts);
    expect(legalMoves(s).some((m) => m.to === sq('a8'))).toBe(false);
    s = cast(s, 's_clear');
    const ms = legalMoves(s);
    expect(ms.some((m) => m.from === sq('d5') && m.to === sq('a8'))).toBe(false);
    expect(ms.some((m) => m.from === sq('d5'))).toBe(true);
    expect(() => playMove(s, mv('d5', 'a8'))).toThrow();
  });
  it('未施法的同一局面則允許吃王（無天氣）', () => {
    const s = build(spec, { hand: { w: [] } });
    expect(legalMoves(s).some((m) => m.from === sq('d5') && m.to === sq('a8'))).toBe(true);
  });
  it('戰爭號角可施放，同回合不可吃無護甲敵王', () => {
    let s = build(['wk@h1', 'bk@a8', 'wq@d5'], { weather: { C: { type: 'frost' } }, hand: { w: ['s_warhorn'] } });
    s = cast(s, 's_warhorn', 'd5');
    expect(legalMoves(s).some((m) => m.to === sq('a8'))).toBe(false);
    expect(legalMoves(s).length).toBeGreaterThan(0);
  });
  it('敵王為持甲灰燼領主：施法後仍可攻擊破盾（退回原格）', () => {
    let s = build(['wk@h1', 'bk:u_sovereign*@a8', 'wq@a3', 'bp@h7'], { hand: { w: ['s_clear'] } });
    s = cast(s, 's_clear');
    expect(legalMoves(s).some((m) => m.from === sq('a3') && m.to === sq('a8'))).toBe(true);
    s = playMove(s, mv('a3', 'a8'));
    expect(at(s, 'a3')).toMatchObject({ type: 'q' });
    expect(at(s, 'a8')).toMatchObject({ type: 'k', hasBaseArmor: false });
  });
  it('位移／摧毀類魔法造成對無護甲敵王的直接攻擊 → 禁止；對持甲領主 → 不禁止', () => {
    const blocked = build(['wk@h1', 'bk@e8', 'wr@e1', 'bp@e6'], { hand: { w: ['s_pyre'] } });
    expect(isCastLegal(blocked, { cardId: 's_pyre', target: { square: sq('e6') } })).toBe(false);
    const armored = build(['wk@h1', 'bk:u_sovereign*@e8', 'wr@e1', 'bp@e6'], { hand: { w: ['s_pyre'] } });
    expect(isCastLegal(armored, { cardId: 's_pyre', target: { square: sq('e6') } })).toBe(true);
  });
  it('一般施法後的走棋不受影響', () => {
    const s = cast(build(['wk@h1', 'bk@e8', 'wp@a2'], { hand: { w: ['s_frost'] } }), 's_frost', undefined, 3);
    expect(legalMoves(s).length).toBeGreaterThan(0);
  });
});

describe('[v1.3-§3.8-2] 灰燼領主持甲無步可走 → 逼和（不論是否被將軍）', () => {
  const stuck = (armor: boolean) => [`wk:u_sovereign${armor ? '*' : ''}~@a1`, 'br@h1', 'bk@h8'];
  it('持甲且被將軍（飛車攻擊）：逼和', () => {
    const s = build(stuck(true), { hand: { w: [] } });
    expect(s.status).toBe('stalemate');
  });
  it('持甲且未被將軍：逼和', () => {
    const s = build(['wk:u_sovereign*~@a1', 'bk@h8'], { hand: { w: [] } });
    expect(s.status).toBe('stalemate');
  });
  it('對照：無護甲且被將軍 → 將死', () => {
    expect(build(stuck(false), { hand: { w: [] } }).status).toBe('checkmate');
  });
  it('手牌中沒有任何魔法能創造合法步（束縛只能指定敵方）→ 仍逼和', () => {
    expect(build(stuck(true), { hand: { w: ['s_snare', 's_clear'] } }).status).toBe('stalemate');
  });
});

describe('[v1.3-§3.8-3] 升變後即為皇后類', () => {
  it('升變得到全新標準皇后：失去原護甲與特殊兵種', () => {
    const s = playMove(build(['wk@h1', 'bk@h7', 'wp:u_vanguard*@a7']), mv('a7', 'a8'));
    expect(at(s, 'a8')).toMatchObject({ type: 'q', unitId: null, hasBaseArmor: false });
  });
  it('烈焰焚燒不能指定升變後的皇后', () => {
    const s = build(['wk@h1', 'bk@h7', 'bq@a2'], { hand: { w: ['s_pyre'] } });
    expect(rawTargets(s, 's_pyre')).toEqual([]);
  });
  it('升變皇后相鄰血月女爵時不吃士兵光環', () => {
    const s = build(['wk@h1', 'bk@h7', 'wq:u_matriarch@d4', 'wq@d5', 'wp@e5']);
    expect(hasArmor(s.board, s.weather, sq('e5'))).toBe(true);
    expect(hasArmor(s.board, s.weather, sq('d5'))).toBe(false);
  });
  it('剛升變的棋子（相鄰己方血月女爵）沒有光環護甲', () => {
    const s = playMove(build(['wk@h1', 'bk@h6', 'wp@a7', 'wq:u_matriarch@b7']), mv('a7', 'a8'));
    expect(hasArmor(s.board, s.weather, sq('a8'))).toBe(false);
  });
});
