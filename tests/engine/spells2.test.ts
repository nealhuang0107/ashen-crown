import { describe, it, expect } from 'vitest';
import { build, at, mv, sq } from './helpers';
import { legalMoves, isInCheck } from '../../src/engine/rules';
import { playMove, playSpell } from '../../src/engine/game';
import { isCastLegal, legalCasts, rawTargets } from '../../src/engine/spells';
import type { GameState } from '../../src/engine/types';

const tg = (s: GameState, id: string) => rawTargets(s, id).map((t) => t.square ?? t.zone).sort((a, b) => a! - b!);
const sqs = (...n: string[]) => n.map(sq).sort((a, b) => a - b);
const cast = (s: GameState, cardId: string, target: { square?: string; square2?: string; zone?: number } = {}) =>
  playSpell(s, { cardId, target: { square: target.square ? sq(target.square) : undefined, square2: target.square2 ? sq(target.square2) : undefined, zone: target.zone } });
const K = ['wk@h1', 'bk@h8'];

describe('s_gale 衝擊印記', () => {
  it('白方施放朝 Row 8 擊退 1 格；後方有子、出界不可指定；國王不可指定', () => {
    let s = build([...K.slice(0, 1), 'bk@a8', 'bp@d5', 'bp@e5', 'wp@e6', 'bb@f8', 'bn@g8', 'bp@c4'], { hand: { w: ['s_gale'] } });
    expect(tg(s, 's_gale')).toEqual(sqs('d5', 'c4')); // e5 被擋；f8、g8 出界；a8 為王
    s = cast(s, 's_gale', { square: 'd5' });
    expect(at(s, 'd6')).toMatchObject({ type: 'p', color: 'b' });
    expect(at(s, 'd5')).toBeNull();
  });
  it('黑方（AI）施放朝 Row 1 擊退', () => {
    let s = build([...K, 'wp@d5'], { turn: 'b', hand: { b: ['s_gale'] } });
    expect(tg(s, 's_gale')).toEqual(sqs('d5'));
    s = cast(s, 's_gale', { square: 'd5' });
    expect(at(s, 'd4')).toMatchObject({ color: 'w' });
  });
  it('擊退後不可令己方國王新暴露於將軍', () => {
    // 黑騎士 f2 → 被白方擊退到 f3 會攻擊 h1? 騎士 f3 攻擊 h2/g1/e1/d2…；白王在 g1 時暴露
    const s = build(['wk@g1', 'bk@a8', 'bn@f2'], { hand: { w: ['s_gale'] } });
    expect(isInCheck(s)).toBe(false);
    expect(tg(s, 's_gale')).toEqual(sqs('f2'));
    expect(isCastLegal(s, { cardId: 's_gale', target: { square: sq('f2') } })).toBe(false);
  });
});

describe('s_snare 束縛印記', () => {
  it('敵方非王；被束縛棋子下一個對手回合無法移動，其回合結束自動解除', () => {
    let s = build([...K, 'wr@a1', 'br@a8', 'bp@g7'], { hand: { w: ['s_snare'] } });
    expect(tg(s, 's_snare')).toEqual(sqs('a8', 'g7'));
    s = cast(s, 's_snare', { square: 'a8' });
    s = playMove(s, mv('a1', 'a7'));
    expect(legalMoves(s).filter((m) => m.from === sq('a8'))).toEqual([]);
    s = playMove(s, mv('g7', 'g6'));
    expect(at(s, 'a8')!.snared).toBe(false);
    s = playMove(s, mv('h1', 'g1'));
    expect(legalMoves(s).some((m) => m.from === sq('a8'))).toBe(true);
  });
  it('束縛期間該棋子不構成將軍威脅', () => {
    let s = build(['wk@e1', 'bk@h8', 'br@e8'], { hand: { w: ['s_snare'] } });
    expect(isInCheck(s)).toBe(true);
    s = cast(s, 's_snare', { square: 'e8' });
    expect(isInCheck(s)).toBe(false);
  });
});

describe('s_pyre 烈焰焚燒', () => {
  it('白方：敵方士兵類於 Row 1–6；Row 7–8 與非士兵不可；護甲則消耗護甲', () => {
    let s = build([...K, 'bp@a6', 'bp@a7', 'bn@c3', 'bp*@e4'], { hand: { w: ['s_pyre'] } });
    expect(tg(s, 's_pyre')).toEqual(sqs('a6', 'e4'));
    s = cast(s, 's_pyre', { square: 'e4' });
    expect(at(s, 'e4')).toMatchObject({ type: 'p', hasBaseArmor: false });
    s = build([...K, 'bp@a6'], { hand: { w: ['s_pyre'] } });
    expect(at(cast(s, 's_pyre', { square: 'a6' }), 'a6')).toBeNull();
  });
  it('黑方（AI）：Row 3–8 的白方士兵類', () => {
    const s = build([...K, 'wp@a2', 'wp@a3', 'wp@a7'], { turn: 'b', hand: { b: ['s_pyre'] }, mana: { b: 6 } });
    expect(tg(s, 's_pyre')).toEqual(sqs('a3', 'a7'));
  });
});

describe('s_scorch 焦土審判', () => {
  it('只能指定敵方最高階非王棋子（后>車>象=馬>兵），並列由施法者任選', () => {
    let s = build([...K, 'bq@d8', 'br@a8', 'bn@b8', 'bp@a7'], { hand: { w: ['s_scorch'] } });
    expect(tg(s, 's_scorch')).toEqual(sqs('d8'));
    s = build([...K, 'bb@c8', 'bn@b8', 'bp@a7'], { hand: { w: ['s_scorch'] } });
    expect(tg(s, 's_scorch')).toEqual(sqs('c8', 'b8'));
    s = cast(s, 's_scorch', { square: 'b8' });
    expect(at(s, 'b8')).toBeNull();
  });
  it('目標有護甲則消耗護甲；敵方只剩王時無法施放；不可摧毀國王', () => {
    let s = build([...K, 'bq*@d8'], { hand: { w: ['s_scorch'] } });
    s = cast(s, 's_scorch', { square: 'd8' });
    expect(at(s, 'd8')).toMatchObject({ type: 'q', hasBaseArmor: false });
    s = build(K, { hand: { w: ['s_scorch'] } });
    expect(legalCasts(s)).toEqual([]);
  });
});

describe('s_warhorn 戰爭號角', () => {
  it('無護甲則賦予護甲；已有護甲不疊加；不可指定國王', () => {
    let s = build([...K, 'wn@b1', 'wp:u_vanguard*@a2'], { hand: { w: ['s_warhorn'] } });
    expect(tg(s, 's_warhorn')).toEqual(sqs('b1', 'a2'));
    s = cast(s, 's_warhorn', { square: 'b1' });
    expect(at(s, 'b1')!.hasBaseArmor).toBe(true);
    s = build([...K, 'wp:u_vanguard*@a2'], { hand: { w: ['s_warhorn'] } });
    s = cast(s, 's_warhorn', { square: 'a2' });
    expect(at(s, 'a2')!.hasBaseArmor).toBe(true);
    expect(s.warhorn).toHaveLength(1);
  });
});

describe('s_swap 暗影換位', () => {
  it('交換任意 2 顆己方非王棋子；不可指定國王或敵棋', () => {
    let s = build([...K, 'wn@b1', 'wp@e4', 'bp@a7'], { hand: { w: ['s_swap'] } });
    expect(rawTargets(s, 's_swap')).toHaveLength(1);
    s = cast(s, 's_swap', { square: 'b1', square2: 'e4' });
    expect(at(s, 'b1')).toMatchObject({ type: 'p' });
    expect(at(s, 'e4')).toMatchObject({ type: 'n' });
  });
  it('換位不會讓被牽制的己方棋子暴露王（換位後原格仍有己方棋子遮擋）', () => {
    const s = build(['wk@e1', 'bk@h8', 'br@e8', 'wr@e3', 'wp@a2'], { hand: { w: ['s_swap'] } });
    expect(isCastLegal(s, { cardId: 's_swap', target: { square: sq('a2'), square2: sq('e3') } })).toBe(true);
    const after = cast(s, 's_swap', { square: 'e3', square2: 'a2' });
    expect(isInCheck(after)).toBe(false);
  });
  it('[v1.2-§3.7-6] 士兵換至敵方底線立即升變為標準皇后', () => {
    let s = build(['wk@h1', 'bk@h7', 'wp:u_pikeman@c3', 'wn@a8'], { hand: { w: ['s_swap'] } });
    s = cast(s, 's_swap', { square: 'c3', square2: 'a8' });
    expect(at(s, 'a8')).toMatchObject({ type: 'q', unitId: null, color: 'w' });
    expect(at(s, 'c3')).toMatchObject({ type: 'n' });
  });
  it('[v1.2-§3.7-6] 被束縛的己方棋子可作為換位目標，束縛保留至本回合 End Phase', () => {
    let s = build(['wk@h1', 'bk@h8', 'wn~@b1', 'wp@e4'], { hand: { w: ['s_swap'] } });
    expect(rawTargets(s, 's_swap')).toHaveLength(1);
    s = cast(s, 's_swap', { square: 'b1', square2: 'e4' });
    expect(at(s, 'e4')).toMatchObject({ type: 'n', snared: true });
    expect(legalMoves(s).some((m) => m.from === sq('e4'))).toBe(false); // 本回合仍不可主動移動
    s = playMove(s, mv('b1', 'b2'));
    expect(at(s, 'e4')!.snared).toBe(false);
  });
});

describe('s_gambit 酒館密謀', () => {
  it('抽 2 張，受手牌上限 5 張限制', () => {
    let s = build(K, { hand: { w: ['s_gambit'] }, deck: { w: ['s_frost', 's_fog', 's_rain'] } });
    s = cast(s, 's_gambit');
    expect(s.sides.w.hand).toEqual(['s_frost', 's_fog']);
    s = build(K, { hand: { w: ['s_gambit', 's_aegis', 's_aegis', 's_gale'] }, deck: { w: ['s_frost', 's_fog'] } });
    s = cast(s, 's_gambit');
    expect(s.sides.w.hand).toEqual(['s_aegis', 's_aegis', 's_gale', 's_frost', 's_fog']);
  });
});

describe('國王防破格護欄', () => {
  it('任何魔法皆不可指定國王為目標', () => {
    const s = build(['wk@e1', 'bk@e8', 'wp@a2', 'bp@a7'], { hand: { w: ['s_aegis', 's_warhorn', 's_gale', 's_snare', 's_pyre', 's_scorch', 's_swap'] }, mana: { w: 6 } });
    for (const id of ['s_aegis', 's_warhorn', 's_gale', 's_snare', 's_pyre', 's_scorch', 's_swap']) {
      const ts = rawTargets(s, id);
      for (const t of ts) {
        expect([t.square, t.square2].some((q) => q === sq('e1') || q === sq('e8'))).toBe(false);
      }
    }
  });
});

describe('國王防破格護欄：魔法不可於同回合造成可直接擊殺敵王的局面（開發假設，見回報）', () => {
  it('衝擊印記擊退擋線棋子（暴露敵王）不可施放', () => {
    // 白后 a4 → 黑王 e8，黑象 b5 擋線；擊退到 b6 會讓白后能直接吃王
    const s = build(['wk@h1', 'bk@e8', 'wq@a4', 'bb@b5', 'bp@h7'], { hand: { w: ['s_gale'] } });
    expect(isCastLegal(s, { cardId: 's_gale', target: { square: sq('b5') } })).toBe(false);
    expect(legalCasts(s).some((c) => c.target.square === sq('b5'))).toBe(false);
  });
  it('烈焰焚燒／焦土審判摧毀擋線棋子造成暴露同樣不可', () => {
    const s = build(['wk@h1', 'bk@e8', 'wr@e1', 'bp@e6'], { hand: { w: ['s_pyre'] } });
    expect(isCastLegal(s, { cardId: 's_pyre', target: { square: sq('e6') } })).toBe(false);
    const s2 = build(['wk@h1', 'bk@e8', 'wr@e1', 'bq@e6'], { hand: { w: ['s_scorch'] }, mana: { w: 6 } });
    expect(legalCasts(s2)).toEqual([]);
  });
  it('一般不暴露敵王的施法不受影響', () => {
    const s = build(['wk@h1', 'bk@e8', 'wr@a1', 'bp@e6'], { hand: { w: ['s_pyre'] } });
    expect(isCastLegal(s, { cardId: 's_pyre', target: { square: sq('e6') } })).toBe(true);
  });
});

describe('護欄範圍', () => {
  it('晴空萬里等天氣類不受吃王護欄限制（以保留魔法解圍）', () => {
    const s = build(['wk@a1', 'br@h1', 'br@h2', 'wq@d5', 'bk@a8'], { weather: { C: { type: 'frost' } }, hand: { w: ['s_clear'] }, mana: { w: 1 } });
    expect(isCastLegal(s, { cardId: 's_clear', target: {} })).toBe(true);
  });
  it('暗影換位把己方皇后／車換到可直接吃王的位置不可', () => {
    const s = build(['wk@h1', 'bk@a8', 'wr@a2', 'wn@e4'], { hand: { w: ['s_swap'] } });
    expect(isCastLegal(s, { cardId: 's_swap', target: { square: sq('a2'), square2: sq('e4') } })).toBe(true); // 車到 e4 不攻擊 a8
    const s2 = build(['wk@h1', 'bk@a8', 'wr@e4', 'wn@a2'], { hand: { w: ['s_swap'] } });
    expect(isCastLegal(s2, { cardId: 's_swap', target: { square: sq('a2'), square2: sq('e4') } })).toBe(false); // 車到 a2 對 a8
  });
});
