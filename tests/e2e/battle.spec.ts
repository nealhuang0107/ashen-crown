import { test, expect } from '@playwright/test';
import { clickSquare, startGame, storeState, watchErrors } from './helpers';

test.describe('對局（真實 WebGL 畫布）', () => {
  test('開局載入：主畫面 → 進入對局、HUD 與手牌顯示、零未處理錯誤', async ({ page }) => {
    const errors = watchErrors(page);
    await startGame(page);
    await expect(page.getByTestId('hud-turn')).toContainText('你的回合');
    await expect(page.getByTestId('opponent-name')).toContainText('巴倫');
    expect(await storeState<number>(page, '(s)=>s.game.board.filter(Boolean).length')).toBe(32);
    await expect(page.getByTestId('hand').locator('button')).toHaveCount(4);
    // 手牌與 HUD 都在視窗內（不被裁切）
    const vp = page.viewportSize()!;
    for (const id of ['hand', 'hud-top']) {
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 1);
      expect(b.x + b.width).toBeLessThanOrEqual(vp.width + 1);
    }
    expect(errors).toEqual([]);
  });

  test('選子 → 顯示合法步 → 走一步 → AI 回應 → 回到玩家回合', async ({ page }, info) => {
    const errors = watchErrors(page);
    const touch = info.project.name === 'ipad';
    await startGame(page);
    await clickSquare(page, 'e2', touch);
    expect(await storeState<number>(page, '(s)=>s.selected')).toBe(12);
    expect(await storeState<number[]>(page, '(s)=>s.selectedMoves.map(m=>m.to)')).toEqual([20, 28]);
    await clickSquare(page, 'e4', touch);
    expect(await storeState<string>(page, "(s)=>s.game.board[28].type+s.game.board[28].color")).toBe('pw');
    // AI 回應：回到白方回合，第 2 回合
    await page.waitForFunction(() => {
      const s = (window as never as { __ashenStore: { getState: () => { game: { turn: string; fullmove: number } } } }).__ashenStore.getState();
      return s.game.turn === 'w' && s.game.fullmove === 2;
    }, null, { timeout: 30000 });
    expect(await storeState<number>(page, "(s)=>s.game.board.filter(p=>p&&p.color==='b').length")).toBe(16);
    expect(errors).toEqual([]);
  });

  test('施放一張魔法（晴空萬里）→ 手牌與魔力變化 → 再走棋', async ({ page }, info) => {
    const errors = watchErrors(page);
    const touch = info.project.name === 'ipad';
    await startGame(page);
    // 以固定牌組開局，確保手牌有晴空萬里
    await page.evaluate(() => {
      const st = (window as never as { __ashenStore: { getState: () => { newGame: (i: number, o: unknown) => void } } }).__ashenStore.getState();
      const empty = Object.fromEntries(['pawn_a','pawn_b','pawn_c','pawn_d','pawn_e','pawn_f','pawn_g','pawn_h','rook_a','rook_h','knight_b','knight_g','bishop_c','bishop_f','queen_d','king_e'].map((k) => [k, null]));
      st.newGame(0, { seed: 5, playerLoadout: { unitSlots: empty, spellDeck: Array(10).fill('s_clear') } });
    });
    await page.getByTestId('hand-card-s_clear').first().click();
    await expect(page.getByTestId('btn-cast')).toBeEnabled();
    await page.getByTestId('btn-cast').click();
    await expect(page.getByTestId('hud-log')).toContainText('晴空萬里');
    await expect(page.getByTestId('mana-me')).toContainText('0 / 1');
    expect(await storeState<number>(page, '(s)=>s.game.sides.w.hand.length')).toBe(4); // 4 - 1 + 1
    await clickSquare(page, 'd2', touch);
    await clickSquare(page, 'd4', touch);
    await page.waitForFunction(() => (window as never as { __ashenStore: { getState: () => { game: { turn: string; fullmove: number } } } }).__ashenStore.getState().game.fullmove === 2, null, { timeout: 30000 });
    expect(errors).toEqual([]);
  });

  test('天氣施法：選取天氣卡 → 高亮戰區 → 點棋盤完成 → 天氣標籤出現', async ({ page }, info) => {
    const touch = info.project.name === 'ipad';
    await startGame(page);
    await page.evaluate(() => {
      const w = window as never as { __ashenStore: { getState: () => { game: unknown }; setState: (p: unknown) => void } };
      const g = w.__ashenStore.getState().game as { sides: { w: { hand: string[]; mana: number } } };
      w.__ashenStore.setState({ game: { ...g, sides: { ...g.sides, w: { ...g.sides.w, hand: ['s_frost'], mana: 6 } } } });
    });
    await page.getByTestId('hand-card-s_frost').click();
    await page.getByTestId('btn-cast').click();
    expect(await storeState<string>(page, '(s)=>s.castingCard')).toBe('s_frost');
    await clickSquare(page, 'd5', touch);
    await expect(page.getByTestId('hud-weather')).toContainText('刺骨冰霜');
    expect(await storeState<number>(page, '(s)=>s.game.weather[2].turnsLeft')).toBe(3);
  });

  test('認輸顯示結果並可再戰', async ({ page }) => {
    await startGame(page);
    await page.getByTestId('btn-resign').click();
    await expect(page.getByTestId('result-overlay')).toContainText('落敗');
    await page.getByTestId('btn-rematch').click();
    await expect(page.getByTestId('hud-turn')).toContainText('你的回合');
  });
});

test('[BUG-V2-02] 戰役第 4 關哈根（2 隻石魔）：零 Console／Page error', async ({ page }) => {
  const errors = watchErrors(page);
  await startGame(page, 'hagen');
  await page.waitForTimeout(2500);
  const golems = await page.evaluate(() => (window as never as { __ashenStore: { getState: () => { game: { board: ({ unitId: string | null } | null)[] } } } }).__ashenStore.getState().game.board.filter((p) => p?.unitId === 'u_golem').length);
  expect(golems).toBe(2);
  expect(errors).toEqual([]);
});
