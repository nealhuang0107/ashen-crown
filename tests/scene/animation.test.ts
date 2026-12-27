import { describe, it, expect } from 'vitest';
import { build, mv, sq } from '../engine/helpers';
import { playMove, playSpell, createGame, emptyLoadout } from '../../src/engine/game';
import { legalMoves } from '../../src/engine/rules';
import { legalCasts } from '../../src/engine/spells';
import { defaultSpellDeck } from '../../src/engine/deck';
import { createRng } from '../../src/engine/rng';
import { planMove, planSpell } from '../../src/scene/animation/plan';
import { sampleAll, sampleProjectile, sampleTrack, stateSequence } from '../../src/scene/animation/sample';
import { MAX_SEQUENCE_SECONDS, effectiveSpeed, approachBlock, approachMelee, retreatDuration, walkDuration } from '../../src/scene/animation/timing';
import { squareToWorld } from '../../src/scene/coords';
import type { AnimPlan } from '../../src/scene/animation/types';
import type { GameState, Move } from '../../src/engine/types';

const run = (g: GameState, m: Move) => {
  const after = playMove(g, m);
  return { after, plan: planMove(g, m, after) };
};
const track = (plan: AnimPlan, id: number) => plan.tracks.find((t) => t.pieceId === id)!;
const xz = (name: string): [number, number] => {
  const [x, , z] = squareToWorld(sq(name));
  return [x, z];
};

describe('動作狀態機：純移動 walk', () => {
  it('單格移動：walk 0.30s；長距離：不超過 0.65s', () => {
    const g = build(['wk@e1', 'bk@e8', 'wr@a1']);
    const a = run(g, mv('a1', 'a2'));
    const t = track(a.plan, g.board[sq('a1')]!.id);
    expect(stateSequence(t)).toEqual(['walk']);
    expect(a.plan.duration).toBeCloseTo(0.3, 5);
    const b = run(g, mv('a1', 'a7'));
    expect(b.plan.duration).toBeGreaterThanOrEqual(0.3);
    expect(b.plan.duration).toBeLessThanOrEqual(0.65);
  });
  it('walk 起點為出發格、終點為目標格，並面向移動方向', () => {
    const g = build(['wk@e1', 'bk@e8', 'wr@a1']);
    const { plan } = run(g, mv('a1', 'a5'));
    const s = track(plan, g.board[sq('a1')]!.id).segments[0];
    expect(s.from).toEqual(xz('a1'));
    expect(s.to).toEqual(xz('a5'));
    expect(s.heading).toBeCloseTo(Math.atan2(0, -4), 5); // 朝 -z（黑方底線）
  });
  it('取樣：起點、中點、終點；到達後平滑轉回面向敵陣（白方 yaw = π）', () => {
    const g = build(['wk@e1', 'bk@e8', 'wn@b1']);
    const { plan } = run(g, mv('b1', 'c3'));
    const t = track(plan, g.board[sq('b1')]!.id);
    const s0 = sampleTrack(t, 0, 'w');
    expect([s0.x, s0.z]).toEqual(xz('b1'));
    expect(s0.state).toBe('walk');
    const mid = sampleTrack(t, plan.duration / 2, 'w');
    expect(mid.state).toBe('walk');
    const fin = sampleTrack(t, plan.duration + 0.5, 'w');
    expect(fin.state).toBe('idle');
    expect(fin.x).toBeCloseTo(xz('c3')[0], 5);
    expect(fin.z).toBeCloseTo(xz('c3')[1], 5);
    expect(Math.cos(fin.yaw)).toBeCloseTo(-1, 3);
  });
});

describe('動作狀態機：近戰吃子 attack_melee → death', () => {
  const g = build(['wk@e1', 'bk@e8', 'wr@a1', 'bn@a4']);
  it('攻擊方 walk → attack_melee → walk（踏入目標格）；敵方 death 於揮擊約 50% 並行啟動', () => {
    const { plan, after } = run(g, mv('a1', 'a4'));
    const atk = track(plan, g.board[sq('a1')]!.id);
    const vic = track(plan, g.board[sq('a4')]!.id);
    expect(stateSequence(atk)).toEqual(['walk', 'attack_melee', 'walk']);
    expect(stateSequence(vic)).toEqual(['death']);
    expect(vic.ghost).toMatchObject({ color: 'b', type: 'n' });
    const swing = atk.segments[1];
    expect(swing.dur).toBeCloseTo(0.28, 5);
    expect(vic.segments[0].start).toBeCloseTo(swing.start + swing.dur * 0.5, 5);
    expect(vic.segments[0].dur).toBeCloseTo(0.35, 5);
    // 與收招、踏入格位重疊
    expect(atk.segments[2].start).toBeLessThan(vic.segments[0].start + vic.segments[0].dur);
    expect(atk.segments[2].to).toEqual(xz('a4'));
    expect(after.board[sq('a4')]?.color).toBe('w');
    expect(plan.fx.some((f) => f.kind === 'spark')).toBe(true);
  });
  it('停在目標前約 0.7 格處揮擊', () => {
    const { plan } = run(g, mv('a1', 'a4'));
    const stop = track(plan, g.board[sq('a1')]!.id).segments[0].to;
    expect(Math.hypot(stop[0] - xz('a4')[0], stop[1] - xz('a4')[1])).toBeCloseTo(0.7, 5);
  });
  it('死亡取樣：結束時不可見（化灰消散），alpha 遞減', () => {
    const { plan } = run(g, mv('a1', 'a4'));
    const vic = track(plan, g.board[sq('a4')]!.id);
    const early = sampleTrack(vic, vic.segments[0].start + 0.01, 'b');
    expect(early.state).toBe('death');
    expect(early.alpha).toBe(1);
    const late = sampleTrack(vic, vic.segments[0].start + vic.segments[0].dur - 0.01, 'b');
    expect(late.alpha).toBeLessThan(0.1);
    expect(sampleTrack(vic, plan.duration + 1, 'b').visible).toBe(false);
  });
  it('各格距總長落在 0.68–0.90s', () => {
    for (let d = 1; d <= 7; d++) {
      const gg = build(['wk@e1', 'bk@e8', 'wr@a1', `bn@a${1 + d}`]);
      const { plan } = run(gg, mv('a1', `a${1 + d}`));
      expect(plan.duration, `d=${d}`).toBeGreaterThanOrEqual(0.68);
      expect(plan.duration, `d=${d}`).toBeLessThanOrEqual(0.9 + 1e-9);
    }
  });
});

describe('動作狀態機：有甲敵棋 attack_melee → block ＋ 攻擊方退回原格', () => {
  const g = build(['wk@e1', 'bk@e8', 'wr@a1', 'bp:u_vanguard*@a4']);
  it('防守方 block 0.25s；攻擊方揮擊後撤退回出發格；吃子未發生', () => {
    const { plan, after } = run(g, mv('a1', 'a4'));
    const atk = track(plan, g.board[sq('a1')]!.id);
    const vic = track(plan, g.board[sq('a4')]!.id);
    expect(stateSequence(atk)).toEqual(['walk', 'attack_melee', 'walk']);
    expect(stateSequence(vic)).toEqual(['block']);
    expect(vic.ghost).toBeUndefined();
    expect(vic.segments[0].dur).toBeCloseTo(0.25, 5);
    expect(atk.segments[2].to).toEqual(xz('a1')); // 退回原格
    expect(after.board[sq('a1')]).toBeTruthy();
    expect(after.board[sq('a4')]?.color).toBe('b');
    expect(plan.fx.some((f) => f.kind === 'shield')).toBe(true);
  });
  it('各格距總長 0.69–0.95s（嚴格 ≤ 0.95）', () => {
    for (let d = 1; d <= 7; d++) {
      const gg = build(['wk@e1', 'bk@e8', 'wr@a1', `bp:u_vanguard*@a${1 + d}`]);
      const { plan } = run(gg, mv('a1', `a${1 + d}`));
      expect(plan.duration, `d=${d}`).toBeGreaterThanOrEqual(0.69);
      expect(plan.duration, `d=${d}`).toBeLessThanOrEqual(MAX_SEQUENCE_SECONDS);
    }
  });
});

describe('動作狀態機：荒原獵手 attack_ranged ＋ 箭矢', () => {
  it('原地拉弓 → 箭矢飛行 0.2s → 目標 death；總長 0.75s；射手不移動', () => {
    const g = build(['wk@e1', 'bk@e8', 'wb:u_ranger@c1', 'bn@c3']);
    const { plan } = run(g, mv('c1', 'c3', 'shoot'));
    const sh = track(plan, g.board[sq('c1')]!.id);
    const vic = track(plan, g.board[sq('c3')]!.id);
    expect(stateSequence(sh)).toEqual(['attack_ranged']);
    expect(sh.segments[0].from).toEqual(sh.segments[0].to);
    expect(plan.projectiles).toHaveLength(1);
    expect(plan.projectiles[0]).toMatchObject({ start: 0.2, dur: 0.2 });
    expect(plan.projectiles[0].to).toEqual(xz('c3'));
    expect(vic.segments[0]).toMatchObject({ state: 'death', start: 0.4 });
    expect(plan.duration).toBeCloseTo(0.75, 5);
  });
  it('箭矢取樣：飛行期間有位置，之前／之後沒有', () => {
    const g = build(['wk@e1', 'bk@e8', 'wb:u_ranger@c1', 'bn@c3']);
    const { plan } = run(g, mv('c1', 'c3', 'shoot'));
    expect(sampleProjectile(plan, 0.1)).toHaveLength(0);
    const mid = sampleProjectile(plan, 0.3);
    expect(mid).toHaveLength(1);
    expect(mid[0].z).toBeLessThan(xz('c1')[1]);
    expect(mid[0].z).toBeGreaterThan(xz('c3')[1]);
    expect(sampleProjectile(plan, 0.5)).toHaveLength(0);
  });
  it('射擊有甲敵棋：目標 block、不死；總長 0.65s', () => {
    const g = build(['wk@e1', 'bk@e8', 'wb:u_ranger@c1', 'bp:u_vanguard*@c3']);
    const { plan } = run(g, mv('c1', 'c3', 'shoot'));
    expect(stateSequence(track(plan, g.board[sq('c3')]!.id))).toEqual(['block']);
    expect(plan.duration).toBeCloseTo(0.65, 5);
  });
});

describe('時長護欄', () => {
  it('隨機對局的每一步演出（移動／吃子／破盾／射擊）總長皆 ≤ 0.95s，且 plan 內不同棋子的段落不重疊', () => {
    const rng = createRng(11);
    const load = (extra: Record<string, string>) => ({ ...emptyLoadout(defaultSpellDeck()), unitSlots: { ...emptyLoadout([]).unitSlots, ...extra } });
    let g = createGame({ white: load({ pawn_a: 'u_vanguard', bishop_c: 'u_ranger', knight_b: 'u_gryphon', rook_a: 'u_golem' }), black: load({ pawn_h: 'u_vanguard', bishop_f: 'u_ranger' }), seed: 5 });
    let caps = 0, blocks = 0, shoots = 0;
    for (let i = 0; i < 160 && g.status === 'playing'; i++) {
      const moves = legalMoves(g);
      if (moves.length === 0) break;
      const m = moves[Math.floor(rng() * moves.length)];
      const after = playMove(g, m);
      const plan = planMove(g, m, after);
      expect(plan.duration, `step ${i}`).toBeLessThanOrEqual(MAX_SEQUENCE_SECONDS);
      for (const t of plan.tracks) for (let k = 1; k < t.segments.length; k++) expect(t.segments[k].start).toBeGreaterThanOrEqual(t.segments[k - 1].start + t.segments[k - 1].dur - 1e-9);
      if (g.board[m.to] && m.kind === 'move') {
        if (after.events.some((e) => e.type === 'armorBreak')) blocks++;
        else caps++;
      }
      if (m.kind === 'shoot') shoots++;
      g = after;
    }
    expect(caps + blocks + shoots).toBeGreaterThan(0);
  });
  it('所有段落時長常數落在規格範圍', () => {
    expect(walkDuration(1)).toBe(0.3);
    expect(walkDuration(8)).toBeCloseTo(0.65, 9);
    expect(walkDuration(20)).toBe(0.65);
    for (let d = 1; d <= 8; d++) {
      expect(approachMelee(d)).toBeGreaterThanOrEqual(0.25);
      expect(approachMelee(d)).toBeLessThanOrEqual(0.42);
      expect(approachBlock(d)).toBeGreaterThanOrEqual(0.22);
      expect(approachBlock(d)).toBeLessThanOrEqual(0.34);
      expect(retreatDuration(d)).toBeGreaterThanOrEqual(0.22);
      expect(retreatDuration(d)).toBeLessThanOrEqual(0.32);
    }
  });
});

describe('魔法造成的盤面變化（含 AI）', () => {
  it('烈焰焚燒擊殺無甲士兵 → death；護甲抵擋 → block 而非死亡', () => {
    const g = build(['wk@e1', 'bk@e8', 'wp@e4', 'wp:u_vanguard*@d4'], { turn: 'b', hand: { b: ['s_pyre'] } });
    const targets = legalCasts(g).filter((c) => c.cardId === 's_pyre');
    expect(targets.length).toBeGreaterThan(0);
    const killE4 = targets.find((c) => c.target.square === sq('e4'));
    if (killE4) {
      const after = playSpell(g, killE4);
      const plan = planSpell(g, after);
      expect(stateSequence(track(plan, g.board[sq('e4')]!.id))).toEqual(['death']);
      expect(plan.duration).toBeCloseTo(0.35, 5);
    }
    const hitArmor = targets.find((c) => c.target.square === sq('d4'));
    if (hitArmor) {
      const after = playSpell(g, hitArmor);
      expect(stateSequence(track(planSpell(g, after), g.board[sq('d4')]!.id))).toEqual(['block']);
    }
    expect(killE4 || hitArmor).toBeTruthy();
  });
  it('死靈法師吃子後召喚的士兵以淡入（appearAt）出場', () => {
    const g = build(['wk@e1', 'bk@e8', 'wr:u_necromancer@a1', 'bn@a5']);
    const { plan, after } = run(g, mv('a1', 'a5'));
    expect(after.events.some((e) => e.type === 'summon')).toBe(true);
    const appear = plan.tracks.filter((t) => t.appearAt !== undefined);
    expect(appear).toHaveLength(1);
    const s = sampleAll(plan, 0, () => 'w').get(appear[0].pieceId)!;
    expect(s.visible).toBe(false);
    expect(sampleAll(plan, 1, () => 'w').get(appear[0].pieceId)!.visible).toBe(true);
  });
});

describe('速度倍率（規格 §3.5-3）', () => {
  it('有效倍率 = max(speedFactor, reducedMotion ? 2.5 : 1)', () => {
    expect(effectiveSpeed('normal', false)).toBe(1);
    expect(effectiveSpeed('fast', false)).toBe(2);
    expect(effectiveSpeed('normal', true)).toBe(2.5);
    expect(effectiveSpeed('fast', true)).toBe(2.5);
    expect(effectiveSpeed(undefined, false)).toBe(1);
    expect(effectiveSpeed('turbo' as never, false)).toBe(1);
  });
});
