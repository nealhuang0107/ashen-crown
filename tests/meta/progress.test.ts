import { describe, it, expect } from 'vitest';
import { buyPack, eligibleUnits, isUnlocked, pickSkirmishOpponent, saveLoadout, settleBattle } from '../../src/meta/progress';
import { defaultSave } from '../../src/storage/saveStore';
import { OPPONENTS } from '../../src/engine/opponents';
import { createRng } from '../../src/engine/rng';
import { openPack } from '../../src/engine/packs';

const win = { winner: 'w' as const, status: 'checkmate', fullmove: 20 };
const loss = { winner: 'b' as const, status: 'checkmate', fullmove: 20 };

describe('戰役解鎖', () => {
  it('初始開放第 1、2 位；擊敗第 N 位解鎖第 N+1 位', () => {
    const s = defaultSave();
    expect([0, 1, 2, 3, 4].map((i) => isUnlocked(s, i))).toEqual([true, true, false, false, false]);
    const r = settleBattle(s, { mode: 'campaign', opponentId: 'erin' }, win).save;
    expect([0, 1, 2, 3, 4].map((i) => isUnlocked(r, i))).toEqual([true, true, true, false, false]);
    const all = { ...s, defeatedOpponents: OPPONENTS.slice(0, 4).map((o) => o.id) };
    expect(isUnlocked(all, 4)).toBe(true);
  });
});

describe('對局獎勵結算', () => {
  it('首勝：招牌卡 ×1 ＋金幣；只發一次，之後為重複勝場金幣', () => {
    let s = defaultSave();
    const r1 = settleBattle(s, { mode: 'campaign', opponentId: 'baren' }, win);
    expect(r1.reward).toMatchObject({ firstWin: true, gold: 100, unitCardId: 'u_vanguard' });
    expect(r1.save.gold).toBe(250);
    expect(r1.save.collection.u_vanguard).toBe(1);
    expect(r1.save.defeatedOpponents).toEqual(['baren']);
    s = r1.save;
    const r2 = settleBattle(s, { mode: 'campaign', opponentId: 'baren' }, win);
    expect(r2.reward).toMatchObject({ firstWin: false, gold: 80, unitCardId: null });
    expect(r2.save.collection.u_vanguard).toBe(1);
    expect(r2.save.defeatedOpponents).toEqual(['baren']);
  });
  it('5 位頭目的首勝／重複獎勵與規格一致', () => {
    const expected = [['u_vanguard', 100, 80], ['u_ranger', 150, 100], ['u_arcanist', 200, 120], ['u_golem', 250, 140], ['u_matriarch', 400, 180]] as const;
    OPPONENTS.forEach((o, i) => {
      const a = settleBattle(defaultSave(), { mode: 'campaign', opponentId: o.id }, win);
      expect([a.reward.unitCardId, a.reward.gold]).toEqual([expected[i][0], expected[i][1]]);
      const b = settleBattle({ ...defaultSave(), defeatedOpponents: [o.id] }, { mode: 'campaign', opponentId: o.id }, win);
      expect(b.reward.gold).toBe(expected[i][2]);
    });
  });
  it('首勝獎勵卡已達收藏上限 → 折算金幣', () => {
    const s = { ...defaultSave(), collection: { ...defaultSave().collection, u_matriarch: 1 } };
    const r = settleBattle(s, { mode: 'campaign', opponentId: 'morgan' }, win);
    expect(r.reward.unitCardId).toBeNull();
    expect(r.reward.gold).toBe(400 + 60);
  });
  it('自由對戰勝場 80／110／150；落敗 25；開局 3 回合內認輸 0；和局 40', () => {
    const s = defaultSave();
    for (const [tier, g] of [['easy', 80], ['normal', 110], ['hard', 150]] as const) {
      expect(settleBattle(s, { mode: 'skirmish', opponentId: 'baren', tier }, win).reward.gold).toBe(g);
    }
    expect(settleBattle(s, { mode: 'campaign', opponentId: 'baren' }, loss).reward.gold).toBe(25);
    expect(settleBattle(s, { mode: 'campaign', opponentId: 'baren' }, { winner: 'b', status: 'resigned', fullmove: 3 }).reward.gold).toBe(0);
    expect(settleBattle(s, { mode: 'campaign', opponentId: 'baren' }, { winner: 'b', status: 'resigned', fullmove: 4 }).reward.gold).toBe(25);
    expect(settleBattle(s, { mode: 'campaign', opponentId: 'baren' }, { winner: null, status: 'draw', fullmove: 100 }).reward.gold).toBe(40);
  });
  it('落敗不會標記擊敗；自由對戰不解鎖', () => {
    const s = defaultSave();
    expect(settleBattle(s, { mode: 'campaign', opponentId: 'erin' }, loss).save.defeatedOpponents).toEqual([]);
    expect(settleBattle(s, { mode: 'skirmish', opponentId: 'erin', tier: 'easy' }, win).save.defeatedOpponents).toEqual([]);
  });
  it('自由對戰依難度抽主題對手', () => {
    const rng = createRng(5);
    for (let i = 0; i < 20; i++) {
      expect(['baren', 'erin']).toContain(pickSkirmishOpponent('easy', rng).id);
      expect(pickSkirmishOpponent('normal', rng).id).toBe('viktor');
      expect(['hagen', 'morgan']).toContain(pickSkirmishOpponent('hard', rng).id);
    }
  });
});

describe('酒館（存檔層）', () => {
  it('扣 100 金幣、收藏入庫、保底計數持久；金幣不足不變更', () => {
    const s = defaultSave();
    const r = buyPack(s, createRng(1))!;
    expect(r.result.cards).toHaveLength(3);
    expect(r.save.gold).toBe(150 - 100 + r.result.cards.reduce((a, c) => a + c.refund, 0));
    expect(r.save.pityCounter).toBe(r.result.pityCounter);
    for (const c of r.result.cards) expect(r.save.collection[c.cardId]).toBeGreaterThanOrEqual(1);
    expect(buyPack({ ...s, gold: 99 }, createRng(1))).toBeNull();
  });
  it('第 6 包保底：pityCounter=5 時第 3 張必為尚未擁有的傳說（存檔層串接引擎）', () => {
    const s = { ...defaultSave(), gold: 1000, pityCounter: 5 };
    const tail = createRng(8);
    let n = 0;
    const rng = () => (n++ < 4 ? 0.1 : tail());
    const r = buyPack(s, rng)!;
    expect(r.result.cards[2].rarity).toBe('legendary');
    expect(r.save.pityCounter).toBe(0);
    expect(openPack({ gold: 500, collection: {}, pityCounter: 5 }, createRng(1)).cards.some((c) => c.rarity === 'legendary')).toBe(true);
  });
});

describe('編隊編輯與保存阻擋', () => {
  const owned = { ...defaultSave(), collection: { ...defaultSave().collection, u_golem: 2, u_necromancer: 1, u_matriarch: 1, u_sovereign: 1, u_pikeman: 4, u_gryphon: 2 } };
  const none = owned.activeLoadout.unitSlots;
  it('槽位只列出型別相符且已擁有的特殊兵種', () => {
    expect(eligibleUnits(owned, none, 'rook_a').map((x) => x.card.id).sort()).toEqual(['u_golem', 'u_necromancer']);
    expect(eligibleUnits(owned, none, 'pawn_c').map((x) => x.card.id)).toEqual(['u_pikeman']);
    expect(eligibleUnits(defaultSave(), none, 'queen_d')).toEqual([]);
  });
  it('統御超過 20 點 → 阻擋保存；20 點可存', () => {
    const slots20 = { ...none, rook_a: 'u_necromancer', queen_d: 'u_matriarch', king_e: 'u_sovereign', rook_h: 'u_golem', pawn_a: 'u_pikeman' };
    const ok = saveLoadout(owned, slots20, owned.activeLoadout.spellDeck);
    expect(ok.validation.ok).toBe(true);
    expect(ok.save.activeLoadout.unitSlots.rook_a).toBe('u_necromancer');
    const over = saveLoadout(owned, { ...slots20, knight_b: 'u_gryphon' }, owned.activeLoadout.spellDeck);
    expect(over.validation.ok).toBe(false);
    expect(over.save).toBe(owned);
  });
  it('魔法牌組非 10 張 → 阻擋保存', () => {
    expect(saveLoadout(owned, none, owned.activeLoadout.spellDeck.slice(0, 9)).validation.ok).toBe(false);
    expect(saveLoadout(owned, none, [...owned.activeLoadout.spellDeck, 's_frost']).validation.ok).toBe(false);
  });
  it('超過收藏張數 → 阻擋', () => {
    expect(saveLoadout(defaultSave(), { ...none, knight_b: 'u_gryphon' }, defaultSave().activeLoadout.spellDeck).validation.ok).toBe(false);
  });
});
