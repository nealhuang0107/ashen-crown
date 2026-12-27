import { describe, it, expect, beforeEach } from 'vitest';
import { useMetaStore, setStorage } from '../../src/store/metaStore';
import { useGameStore, setAiRunner, timing } from '../../src/store/gameStore';
import { memoryStorage, SAVE_KEY } from '../../src/storage/saveStore';
import { build, sq } from '../engine/helpers';

const m = () => useMetaStore.getState();
const g = () => useGameStore.getState();
let st = memoryStorage();

beforeEach(() => {
  st = memoryStorage();
  setStorage(st);
  timing.aiMoveDelayMs = 0;
  timing.aiSpellBannerMs = 0;
  setAiRunner(null);
  g().backToMenu();
});

describe('metaStore 持久化', () => {
  it('買包、存編隊、設定變更都會即時寫入 localStorage', () => {
    expect(m().buyPack()).not.toBeNull();
    expect(JSON.parse(st.getItem(SAVE_KEY)!).gold).toBeLessThanOrEqual(150);
    m().setSettings({ muted: true, quality: 'eco' });
    expect(JSON.parse(st.getItem(SAVE_KEY)!).settings).toMatchObject({ quality: 'eco', muted: true });
    const r = m().applyLoadout(m().save.activeLoadout.unitSlots, m().save.activeLoadout.spellDeck.slice(0, 9));
    expect(r.ok).toBe(false);
  });
  it('重新載入（模擬重新整理）後保留存檔', () => {
    m().settle({ mode: 'campaign', opponentId: 'baren' }, { winner: 'w', status: 'checkmate', fullmove: 10 });
    const snapshot = m().save;
    setStorage(st);
    expect(m().save).toEqual(snapshot);
    expect(m().save.defeatedOpponents).toEqual(['baren']);
  });
  it('音效／畫質設定透過 gameStore 寫入存檔', () => {
    g().toggleMute();
    expect(JSON.parse(st.getItem(SAVE_KEY)!).settings.muted).toBe(true);
    g().setQuality('eco');
    expect(m().save.settings.quality).toBe('eco');
  });
});

describe('對局結算（gameStore.settle）', () => {
  const finish = (winner: 'w' | 'b' | null, ctxMode: 'campaign' | 'free' = 'campaign', idx = 0) => {
    g().newGame(idx, { mode: ctxMode, seed: 1 });
    const game = build(['wk@e1', 'bk@e8'], { hand: { w: [], b: [] } });
    useGameStore.setState({ game: { ...game, status: winner ? 'checkmate' : 'draw', winner, fullmove: 12 } });
  };
  it('勝利：發獎勵一次（重複呼叫不重複發放），HUD 讀得到 reward', () => {
    finish('w');
    g().settle();
    g().settle();
    expect(m().save.gold).toBe(250);
    expect(m().save.collection.u_vanguard).toBe(1);
    expect(g().reward?.firstWin).toBe(true);
  });
  it('自由練習（free）不發獎勵；進行中不結算', () => {
    finish('w', 'free');
    g().settle();
    expect(m().save.gold).toBe(150);
    g().newGame(0, { mode: 'campaign', seed: 1 });
    g().settle();
    expect(g().settled).toBe(false);
  });
  it('落敗得 25 金幣', () => {
    finish('b');
    g().settle();
    expect(m().save.gold).toBe(175);
  });
  it('HUD 統御顯示來自實際編隊', () => {
    const slots = { ...m().save.activeLoadout.unitSlots };
    g().newGame(0, { playerLoadout: { unitSlots: { ...slots, rook_a: 'u_golem' }, spellDeck: m().save.activeLoadout.spellDeck }, seed: 2 });
    expect(g().game!.board[sq('a1')]).toMatchObject({ unitId: 'u_golem' });
    expect(g().playerLoadout!.unitSlots.rook_a).toBe('u_golem');
  });
});
