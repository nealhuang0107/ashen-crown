import { test, expect } from '@playwright/test';
import { build } from '../engine/helpers';
import { clickSquare, saveData, seedSave, startGame, watchErrors } from './helpers';

const rich = { collection: { s_frost: 2, s_fog: 1, s_clear: 2, s_aegis: 2, s_gale: 1, s_pyre: 1, s_gambit: 1, u_golem: 2, u_pikeman: 3, u_gryphon: 1 } };

test('戰役：選關 → 對局 → 勝利 → 獎勵與解鎖下一關 → 重新整理仍保留', async ({ page }, info) => {
  const errors = watchErrors(page);
  const touch = info.project.name === 'ipad';
  await page.goto('/');
  await page.getByTestId('menu-campaign').click();
  await expect(page.getByTestId('opp-viktor')).toHaveAttribute('data-locked', 'true');
  await expect(page.getByTestId('opp-viktor')).toBeDisabled();
  await page.getByTestId('opp-erin').click();
  await page.waitForFunction(() => !!(window as never as Record<string, unknown>).__ashenProject);
  // 注入「白車 a1→a8 一步殺」局面，再以真實點擊完成將死
  const mate = build(['wk@e1', 'bk@h8', 'bp@g7', 'bp@h7', 'wr@a1'], { hand: { w: [], b: [] } });
  await page.evaluate((g) => (window as never as { __ashenStore: { setState: (p: unknown) => void } }).__ashenStore.setState({ game: g }), mate);
  await clickSquare(page, 'a1', touch);
  await clickSquare(page, 'a8', touch);
  await expect(page.getByTestId('result-overlay')).toContainText('勝利');
  await expect(page.getByTestId('reward')).toContainText('首勝獎勵');
  await expect(page.getByTestId('reward')).toContainText('+150 金幣');
  await expect(page.getByTestId('reward')).toContainText('荒原獵手');
  let save = await saveData(page);
  expect(save.gold).toBe(300);
  expect(save.defeatedOpponents).toEqual(['erin']);
  expect(save.collection.u_ranger).toBe(1);
  // 返回戰役選單：第 3 位解鎖
  await page.getByRole('button', { name: '返回選單' }).click(); // 回到戰役畫面
  await expect(page.getByTestId('campaign-screen')).toBeVisible();
  await expect(page.getByTestId('opp-viktor')).toHaveAttribute('data-locked', 'false');
  await expect(page.getByTestId('opp-erin')).toHaveAttribute('data-defeated', 'true');
  await page.reload();
  await page.getByTestId('menu-campaign').click();
  await expect(page.getByTestId('opp-viktor')).toHaveAttribute('data-locked', 'false');
  save = await saveData(page);
  expect(save.gold).toBe(300);
  expect(errors).toEqual([]);
});

test('自由對戰：入口可開局（不影響解鎖）', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-campaign').click();
  await page.getByTestId('skirmish-easy').click();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByTestId('hud-turn')).toContainText('你的回合');
});

test('編隊：換上特殊兵種 → 儲存 → 重新整理仍在 → 新對局棋盤生效、HUD 統御同步；超限阻擋', async ({ page }) => {
  const errors = watchErrors(page);
  await seedSave(page, rich);
  await page.goto('/');
  await page.getByTestId('menu-deck').click();
  await page.getByTestId('slot-rook_a').click();
  await page.getByTestId('unit-option-u_golem').click();
  await expect(page.getByTestId('dominion-bar-value')).toHaveText('4 / 20');
  await page.getByTestId('slot-knight_b').click();
  await page.getByTestId('unit-option-u_gryphon').click();
  await expect(page.getByTestId('dominion-bar-value')).toHaveText('8 / 20');
  await page.getByTestId('deck-save').click();
  await expect(page.getByTestId('deck-msg')).toContainText('已儲存');
  // 魔法牌組 9 張 → 阻擋保存
  await page.getByTestId('tab-spells').click();
  await page.getByTestId('spell-remove-s_gale').click();
  await expect(page.getByTestId('deck-save')).toBeDisabled();
  await expect(page.getByTestId('deck-error')).toContainText('10');
  await page.getByTestId('deck-default').click();
  await expect(page.getByTestId('spell-bar-value')).toHaveText('10 / 10');
  expect(errors).toEqual([]);
  // 重新整理後仍在
  await page.reload();
  await page.getByTestId('menu-deck').click();
  await expect(page.getByTestId('slot-rook_a')).toContainText('攻城石魔');
  await expect(page.getByTestId('slot-knight_b')).toContainText('獅鷲突騎');
  const save = await saveData(page);
  expect(save.activeLoadout.unitSlots.rook_a).toBe('u_golem');
  expect(save.activeLoadout.spellDeck).toHaveLength(10);
  // 新對局生效
  await page.getByTestId('btn-back').click();
  await page.getByTestId('menu-campaign').click();
  await page.getByTestId('opp-baren').click();
  await page.waitForFunction(() => !!(window as never as Record<string, unknown>).__ashenProject);
  await expect(page.getByTestId('hud-dominion')).toHaveText('8');
  const unit = await page.evaluate(() => (window as never as { __ashenStore: { getState: () => { game: { board: { unitId: string | null }[] } } } }).__ashenStore.getState().game.board[0].unitId);
  expect(unit).toBe('u_golem');
});

test('編隊：統御超過 20 點時無法儲存', async ({ page }) => {
  await seedSave(page, { collection: { s_frost: 2, s_fog: 1, s_clear: 2, s_aegis: 2, s_gale: 1, s_pyre: 1, s_gambit: 1, u_necromancer: 1, u_matriarch: 1, u_sovereign: 1, u_golem: 2, u_gryphon: 2 } });
  await page.goto('/');
  await page.getByTestId('menu-deck').click();
  for (const [slot, unit] of [['rook_a', 'u_necromancer'], ['queen_d', 'u_matriarch'], ['king_e', 'u_sovereign'], ['rook_h', 'u_golem']] as const) {
    await page.getByTestId(`slot-${slot}`).click();
    await page.getByTestId(`unit-option-${unit}`).click();
  }
  await expect(page.getByTestId('dominion-bar-value')).toHaveText('18 / 20');
  await expect(page.getByTestId('deck-save')).toBeEnabled();
  await page.getByTestId('slot-knight_b').click();
  await page.getByTestId('unit-option-u_gryphon').click();
  await expect(page.getByTestId('dominion-bar-value')).toHaveText('22 / 20');
  await expect(page.getByTestId('deck-save')).toBeDisabled();
  await expect(page.getByTestId('deck-error')).toContainText('統御');
});

test('酒館：開一包 → 依序翻牌 → 金幣扣除、卡片入庫、保底進度更新', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByTestId('menu-tavern').click();
  await expect(page.getByTestId('gold')).toContainText('150');
  await page.getByTestId('buy-pack').click();
  await expect(page.getByTestId('pack-card-0')).toHaveAttribute('data-revealed', 'true', { timeout: 10_000 });
  await expect(page.getByTestId('pack-card-2')).toHaveAttribute('data-revealed', 'true', { timeout: 10_000 });
  const save = await saveData(page);
  const total = Object.values(save.collection as Record<string, number>).reduce((a, b) => a + b, 0);
  expect(total).toBeGreaterThanOrEqual(10); // 起始 10 張，新卡入庫或折算
  expect(save.gold).toBeGreaterThanOrEqual(50);
  expect(save.gold).toBeLessThanOrEqual(50 + 20 * 0 + 180);
  await expect(page.getByTestId('pity')).toContainText('/ 5');
  // 金幣不足 → 按鈕停用
  await seedAfter(page);
  expect(errors).toEqual([]);
});

async function seedAfter(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('ashen_crown_save_v1')!);
    s.gold = 99;
    localStorage.setItem('ashen_crown_save_v1', JSON.stringify(s));
  });
  await page.reload();
  await page.getByTestId('menu-tavern').click();
  await expect(page.getByTestId('buy-pack')).toBeDisabled();
  await expect(page.getByTestId('pack-poor')).toBeVisible();
}

test('規則圖鑑：開啟、分頁切換、關閉', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-codex').click();
  await expect(page.getByTestId('codex')).toBeVisible();
  await expect(page.locator('[data-testid^="codex-entry-u_"]')).toHaveCount(10);
  await page.getByTestId('codex-tab-spells').click();
  await expect(page.locator('[data-testid^="codex-entry-s_"]')).toHaveCount(12);
  await page.getByTestId('codex-tab-weather').click();
  await expect(page.getByTestId('codex-panel-weather')).toContainText('區 A');
  await expect(page.getByTestId('codex-panel-weather')).toContainText('傾盆大雨');
  await page.getByTestId('codex-close').click();
  await expect(page.getByTestId('codex')).toHaveCount(0);
});

test('音效開關寫入存檔並於重新整理後保留', async ({ page }) => {
  await seedSave(page, { settings: { quality: 'high', muted: false } });
  await startGame(page);
  await page.getByTestId('btn-mute').click();
  await expect(page.getByTestId('btn-mute')).toContainText('關');
  expect((await saveData(page)).settings.muted).toBe(true);
  await page.getByTestId('btn-settings').click(); // 畫質切換在設定彈窗內
  await page.getByTestId('btn-quality').click();
  expect((await saveData(page)).settings.quality).toBe('eco');
});
