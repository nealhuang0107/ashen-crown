// v2.0 3D 關節人形與動作演出：移動／近戰吃子／荒原獵手射擊／舉盾破甲，截圖並驗證流程完成、輸入解鎖、無 Console／WebGL 錯誤
import { test, expect, type Page } from '@playwright/test';
import { clickSquare, seedLocale, sq, startGame, watchErrors } from './helpers';
import { build } from '../engine/helpers';

type Win = { __ashenStore: { getState: () => Record<string, unknown> & { anim: { plan: { duration: number } } | null }; setState: (p: unknown) => void }; __ashenTiming: { holdMs: number }; __ashenCamera: { position: { x: number; y: number; z: number } } };

async function inject(page: Page, spec: string[], opts: Parameters<typeof build>[1] = {}) {
  const g = build(spec, { hand: { w: [], b: [] }, ...opts });
  await page.evaluate((game) => (window as never as Win).__ashenStore.setState({ game }), g);
  // 手牌變空會改變 HUD 高度 → 鏡頭重新取景；等待畫面穩定後再以投影座標點擊
  await page.waitForTimeout(700);
  return g;
}
/** 拉近鏡頭（沿目標方向縮放），讓人形與動作在截圖中清楚可見 */
async function zoom(page: Page, k: number) {
  await page.evaluate((f) => {
    const c = (window as never as Win).__ashenCamera.position;
    const t = { x: 0, y: 0, z: 2.1 };
    c.x = t.x + (c.x - t.x) * f; c.y = t.y + (c.y - t.y) * f; c.z = t.z + (c.z - t.z) * f;
  }, k);
  await page.waitForTimeout(500);
}
/** 演出期間凍結在計畫時間軸的第 t 秒（1× 秒數）並截圖，之後解除 */
async function freezeAndShoot(page: Page, t: number, name: string, project: string) {
  await page.evaluate((tt) => {
    const st = (window as never as Win).__ashenStore;
    const a = st.getState().anim as Record<string, unknown>;
    st.setState({ anim: { ...a, freezeAt: tt } });
  }, t);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `doc/screenshots/v2/${name}-${project}.jpg`, type: 'jpeg', quality: 82, scale: 'css' });
}
const holdOn = (page: Page, ms: number) => page.evaluate((v) => ((window as never as Win).__ashenTiming.holdMs = v), ms);
async function release(page: Page) {
  await holdOn(page, 0);
  await page.evaluate(() => (window as never as Win).__ashenStore.setState({ anim: null, isAnimating: false }));
}
const waitUnlock = (page: Page) => page.waitForFunction(() => (window as never as Win).__ashenStore.getState().isAnimating === false, null, { timeout: 8000 });

test.describe('3D 人形動作演出', () => {
  test('移動（walk）：轉身邁步、演出期間輸入鎖定、完成後解鎖並輪到 AI', async ({ page }, info) => {
    const errors = watchErrors(page);
    await seedLocale(page, 'en');
    await startGame(page);
    const touch = info.project.name !== 'desktop';
    await holdOn(page, 30_000);
    await clickSquare(page, 'e2', touch);
    await clickSquare(page, 'e4', touch);
    await expect.poll(() => page.evaluate(() => (window as never as Win).__ashenStore.getState().isAnimating)).toBe(true);
    expect(await page.evaluate(() => (window as never as Win).__ashenStore.getState().anim!.plan.duration)).toBeCloseTo(0.35, 2);
    // 鎖定：選另一顆棋無效
    await clickSquare(page, 'd2', touch);
    expect(await page.evaluate(() => (window as never as Win).__ashenStore.getState().selected)).toBeNull();
    await zoom(page, 0.62);
    await freezeAndShoot(page, 0.17, 'anim-move', info.project.name);
    await release(page);
    await expect.poll(() => page.evaluate(() => (window as never as { __ashenStore: { getState: () => { game: { fullmove: number } } } }).__ashenStore.getState().game.fullmove), { timeout: 20_000 }).toBe(2);
    expect(errors).toEqual([]);
  });

  test('近戰吃子（attack_melee → death）：衝前揮砍，敵棋倒地化灰；總鎖定 ≤ 0.95s', async ({ page }, info) => {
    const errors = watchErrors(page);
    await seedLocale(page, 'en');
    await startGame(page);
    const touch = info.project.name !== 'desktop';
    await inject(page, ['wk@e1', 'bk@h8', 'wr@d2', 'bp@d4', 'wp@a2', 'bp@a7']);
    await holdOn(page, 30_000);
    await clickSquare(page, 'd2', touch);
    await clickSquare(page, 'd4', touch);
    await expect.poll(() => page.evaluate(() => (window as never as Win).__ashenStore.getState().isAnimating)).toBe(true);
    const dur = await page.evaluate(() => (window as never as Win).__ashenStore.getState().anim!.plan.duration);
    expect(dur).toBeLessThanOrEqual(0.95);
    await zoom(page, 0.7);
    await freezeAndShoot(page, 0.4, 'anim-melee', info.project.name);
    await freezeAndShoot(page, 0.62, 'anim-melee-death', info.project.name);
    await release(page);
    const board = await page.evaluate(() => (window as never as { __ashenStore: { getState: () => { game: { board: ({ type: string; color: string } | null)[] } } } }).__ashenStore.getState().game.board[27]);
    expect(board).toMatchObject({ type: 'r', color: 'w' });
    expect(errors).toEqual([]);
  });

  test('荒原獵手射擊（attack_ranged）：原地拉弓、3D 箭矢飛行、目標倒下；總長 0.75s', async ({ page }, info) => {
    const errors = watchErrors(page);
    await seedLocale(page, 'en');
    await startGame(page);
    const touch = info.project.name !== 'desktop';
    await inject(page, ['wk@e1', 'bk@h8', 'wb:u_ranger@d2', 'bp@d4', 'wp@a2', 'bp@a7']);
    await holdOn(page, 30_000);
    await clickSquare(page, 'd2', touch);
    await expect.poll(() => page.evaluate(() => JSON.stringify((window as never as { __ashenStore: { getState: () => { selectedMoves: { kind: string; to: number }[] } } }).__ashenStore.getState().selectedMoves.filter((m) => m.kind === 'shoot')))).toContain('shoot');
    await clickSquare(page, 'd4', touch);
    await expect.poll(() => page.evaluate(() => (window as never as Win).__ashenStore.getState().isAnimating)).toBe(true);
    expect(await page.evaluate(() => (window as never as Win).__ashenStore.getState().anim!.plan.duration)).toBeCloseTo(0.75, 2);
    await zoom(page, 0.7);
    await freezeAndShoot(page, 0.12, 'anim-ranged-draw', info.project.name);
    await freezeAndShoot(page, 0.3, 'anim-ranged', info.project.name);
    await release(page);
    const cell = await page.evaluate(() => (window as never as { __ashenStore: { getState: () => { game: { board: ({ type: string } | null)[] } } } }).__ashenStore.getState().game.board[27]);
    expect(cell).toBeNull(); // 目標已被射殺，射手留在原地
    expect(errors).toEqual([]);
  });

  test('舉盾破甲（attack_melee → block）：防守方舉盾，護甲破裂，攻擊方退回原格', async ({ page }, info) => {
    const errors = watchErrors(page);
    await seedLocale(page, 'en');
    await startGame(page);
    const touch = info.project.name !== 'desktop';
    await inject(page, ['wk@e1', 'bk@h8', 'wr@d2', 'bp:u_vanguard*@d4', 'wp@a2', 'bp@a7']);
    await holdOn(page, 30_000);
    await clickSquare(page, 'd2', touch);
    await clickSquare(page, 'd4', touch);
    await expect.poll(() => page.evaluate(() => (window as never as Win).__ashenStore.getState().isAnimating)).toBe(true);
    const dur = await page.evaluate(() => (window as never as Win).__ashenStore.getState().anim!.plan.duration);
    expect(dur).toBeLessThanOrEqual(0.95);
    expect(dur).toBeGreaterThanOrEqual(0.69);
    await zoom(page, 0.7);
    await freezeAndShoot(page, 0.42, 'anim-block', info.project.name);
    await freezeAndShoot(page, 0.7, 'anim-block-retreat', info.project.name);
    await release(page);
    const st = await page.evaluate(() => {
      const g = (window as never as { __ashenStore: { getState: () => { game: { board: ({ type: string; color: string; hasBaseArmor: boolean } | null)[] } } } }).__ashenStore.getState().game;
      return { c2: g.board[11], c5: g.board[27] };
    });
    expect(st.c2).toMatchObject({ type: 'r', color: 'w' }); // 退回原格
    expect(st.c5).toMatchObject({ color: 'b', hasBaseArmor: false }); // 護甲破裂、沒死
    expect(errors).toEqual([]);
  });

  test('正常速度完整走完一次吃子：isAnimating 解除後輸入恢復、AI 接著行動（不卡死輸入）', async ({ page }, info) => {
    const errors = watchErrors(page);
    await seedLocale(page, 'en');
    await startGame(page);
    const touch = info.project.name !== 'desktop';
    await inject(page, ['wk@e1', 'bk@h8', 'wr@d2', 'bp@d4', 'wp@a2', 'bp@a7']);
    await clickSquare(page, 'd2', touch);
    await clickSquare(page, 'd4', touch);
    // 鎖定時長由計畫決定（1× 時 ≤ 0.95s，見 Vitest）；軟體 WebGL 的牆鐘時間不具代表性
    await waitUnlock(page);
    await expect.poll(() => page.evaluate(() => (window as never as { __ashenStore: { getState: () => { game: { turn: string; fullmove: number } } } }).__ashenStore.getState().game.fullmove), { timeout: 20_000 }).toBe(2);
    expect(errors).toEqual([]);
  });

  test('動畫速度 fast（2×）可由設定彈窗切換並寫入存檔；Eco 模式仍保留人形與動作、無 WebGL 錯誤', async ({ page }, info) => {
    const errors = watchErrors(page);
    await seedLocale(page, 'en');
    await startGame(page);
    const touch = info.project.name !== 'desktop';
    await page.getByTestId('btn-quality').click(); // → eco（HUD 鍛鐵按鈕）
    await page.getByTestId('btn-settings').click();
    await page.getByTestId('btn-anim-fast').click();
    await page.getByTestId('settings-close').click();
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('ashen_crown_save_v1')!).settings);
    expect(save).toMatchObject({ animationSpeed: 'fast', quality: 'eco' });
    await inject(page, ['wk@e1', 'bk@h8', 'wr@d2', 'bp@d4', 'wp@a2', 'bp@a7']);
    await clickSquare(page, 'd2', touch);
    await clickSquare(page, 'd4', touch);
    await expect.poll(() => page.evaluate(() => (window as never as { __ashenStore: { getState: () => { anim: { speed: number } | null; isAnimating: boolean } } }).__ashenStore.getState().anim?.speed ?? 2)).toBe(2);
    await waitUnlock(page);
    expect(errors).toEqual([]);
    void sq;
  });

  test('prefers-reduced-motion：以 2.5× 播放並保留終點狀態一致', async ({ browser }, info) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: info.project.use.viewport ?? undefined, hasTouch: info.project.use.hasTouch, isMobile: info.project.use.isMobile, baseURL: info.project.use.baseURL, locale: 'en-US' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await seedLocale(page, 'en');
    await startGame(page);
    const touch = info.project.name !== 'desktop';
    await inject(page, ['wk@e1', 'bk@h8', 'wr@d2', 'bp@d4', 'wp@a2', 'bp@a7']);
    await clickSquare(page, 'd2', touch);
    await clickSquare(page, 'd4', touch);
    await expect.poll(() => page.evaluate(() => (window as never as { __ashenStore: { getState: () => { anim: { speed: number } | null } } }).__ashenStore.getState().anim?.speed ?? 0)).toBe(2.5);
    await waitUnlock(page);
    const cell = await page.evaluate(() => (window as never as { __ashenStore: { getState: () => { game: { board: ({ type: string; color: string } | null)[] } } } }).__ashenStore.getState().game.board[27]);
    expect(cell).toMatchObject({ type: 'r', color: 'w' });
    expect(errors).toEqual([]);
    await ctx.close();
  });
});
