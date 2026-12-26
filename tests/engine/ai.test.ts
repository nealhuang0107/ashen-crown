import { describe, it, expect } from 'vitest';
import { build, sq } from './helpers';
import { chooseAction, handleAiRequest } from '../../src/engine/ai';
import { createGame, playMove, playSpell } from '../../src/engine/game';
import { legalMoves } from '../../src/engine/rules';
import { isCastLegal } from '../../src/engine/spells';
import { OPPONENTS } from '../../src/engine/opponents';
import { createRng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';

const same = (m: { from: number; to: number; kind: string }, o: { from: number; to: number; kind: string }) =>
  m.from === o.from && m.to === o.to && m.kind === o.kind;

describe('AI 決策', () => {
  it('回傳的走法必為合法步', () => {
    const s = build(['wk@e1', 'bk@e8', 'wp@e2', 'bp@d7', 'bq@d8', 'wq@d1']);
    for (const depth of [1, 2, 3]) {
      const a = chooseAction({ ...s, turn: 'w' }, { depth, seed: 1 });
      expect(legalMoves(s).some((m) => same(m, a.move!))).toBe(true);
    }
  });
  it('深度 1 會吃掉無保護的皇后', () => {
    const s = build(['wk@e1', 'bk@a8', 'wr@d1', 'bq@d5', 'bp@h7'], { hand: { w: [] } });
    const a = chooseAction(s, { depth: 1, seed: 1 });
    expect(a.move).toMatchObject({ from: sq('d1'), to: sq('d5') });
  });
  it('深度 2 找到一步殺', () => {
    // 白方 Qh5-f7# 型：黑王 g8 被白后 + 兵支援；簡化為後排殺
    const s = build(['wk@g1', 'bk@g8', 'bp@f7', 'bp@g7', 'bp@h7', 'wr@a1'], { hand: { w: [] } });
    const a = chooseAction(s, { depth: 2, seed: 1 });
    expect(a.move).toMatchObject({ from: sq('a1'), to: sq('a8') });
  });
  it('深度 2/3 避免把皇后送進兵的攻擊格', () => {
    const s = build(['wk@e1', 'bk@e8', 'wq@d1', 'bp@e6'], { hand: { w: [] } });
    for (const depth of [2, 3]) {
      const a = chooseAction(s, { depth, seed: 3 });
      expect(a.move!.to).not.toBe(sq('d5'));
    }
  });
  it('施法啟發式：魔力足夠且有高價值目標時施放焦土審判', () => {
    const s = build(['wk@e1', 'bk@e8', 'bq@d8', 'wp@a2', 'bp@a7'], { hand: { w: ['s_scorch'] }, mana: { w: 5 } });
    const a = chooseAction(s, { depth: 2, seed: 1 });
    expect(a.spell).toMatchObject({ cardId: 's_scorch', target: { square: sq('d8') } });
  });
  it('施法啟發式：沒有收益不亂丟牌（手牌已滿時的抽牌卡、無目標價值的天氣）', () => {
    const s = build(['wk@e1', 'bk@e8', 'wp@a2', 'bp@a7'], {
      hand: { w: ['s_gambit', 's_clear', 's_frost', 's_fog', 's_rain'] }, mana: { w: 6 },
    });
    expect(chooseAction(s, { depth: 2, seed: 1 }).spell).toBeNull();
  });
  it('被將死邊緣：魔法解圍時 AI 會施放可解圍的卡', () => {
    const s = build(['wk@g1', 'wp@f2', 'wp@g2', 'wp@h2', 'br@a1', 'bk@a8'], { hand: { w: ['s_snare', 's_gambit'] } });
    expect(s.rescueAvailable).toBe(true);
    const a = chooseAction(s, { depth: 2, seed: 1 });
    expect(a.spell).toMatchObject({ cardId: 's_snare' });
    expect(a.move).not.toBeNull();
  });
  it('Web Worker 協定：handleAiRequest 可處理經結構化複製的狀態', () => {
    const s = createGame({ white: OPPONENTS[0].loadout, black: OPPONENTS[1].loadout, seed: 11 });
    const clone = structuredClone(s) as GameState;
    const res = handleAiRequest({ id: 7, state: clone, config: { depth: 2, seed: 1 } });
    expect(res.id).toBe(7);
    expect(legalMoves(s).some((m) => same(m, res.action.move!))).toBe(true);
    expect(JSON.parse(JSON.stringify(res.action))).toEqual(res.action);
  });
});

describe('AI 效能與壓力測試（§5.4 / §8.2）', () => {
  it('深度 3、5 位對手配置，單步 ≤ 500ms', () => {
    const times: number[] = [];
    for (let i = 0; i < OPPONENTS.length; i++) {
      let s = createGame({ white: OPPONENTS[i].loadout, black: OPPONENTS[(i + 2) % 5].loadout, seed: 100 + i });
      for (let ply = 0; ply < 40 && s.status === 'playing'; ply++) {
        const t = performance.now();
        const a = chooseAction(s, { depth: 3, seed: ply });
        times.push(performance.now() - t);
        if (a.spell) s = playSpell(s, a.spell);
        if (s.status !== 'playing') break;
        s = playMove(s, a.move!);
      }
    }
    const max = Math.max(...times);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    console.log(`[AI 基準] 深度3 步數=${times.length} 平均=${avg.toFixed(1)}ms 最大=${max.toFixed(1)}ms`);
    expect(max).toBeLessThanOrEqual(500);
  }, 300000);

  it('連續 20 局 AI vs AI：無非法步、無例外、單步 ≤ 500ms', () => {
    const rng = createRng(2026);
    let maxMs = 0;
    let steps = 0;
    const results: Record<string, number> = {};
    for (let g = 0; g < 20; g++) {
      const wo = OPPONENTS[Math.floor(rng() * 5)];
      const bo = OPPONENTS[Math.floor(rng() * 5)];
      let s = createGame({ white: wo.loadout, black: bo.loadout, seed: g + 1 });
      for (let ply = 0; ply < 160 && s.status === 'playing'; ply++) {
        const cfg = { depth: (s.turn === 'w' ? wo : bo).depth, seed: g * 1000 + ply };
        const t = performance.now();
        const a = chooseAction(s, cfg);
        maxMs = Math.max(maxMs, performance.now() - t);
        steps++;
        if (a.spell) {
          expect(isCastLegal(s, a.spell)).toBe(true);
          s = playSpell(s, a.spell);
          if (s.status !== 'playing') break;
        }
        expect(a.move).not.toBeNull();
        expect(legalMoves(s).some((m) => same(m, a.move!))).toBe(true);
        s = playMove(s, a.move!);
      }
      results[s.status] = (results[s.status] ?? 0) + 1;
    }
    console.log(`[AI 壓力] 20 局 ${steps} 步 最大單步=${maxMs.toFixed(1)}ms 結果=${JSON.stringify(results)}`);
    expect(maxMs).toBeLessThanOrEqual(500);
    expect(results.king_captured).toBeUndefined(); // 合法對局不可出現吃王
  }, 600000);
});

