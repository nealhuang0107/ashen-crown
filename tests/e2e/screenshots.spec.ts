import { test } from '@playwright/test';
import { clickSquare, startGame } from './helpers';

test('截圖：棋盤、天氣、HUD', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', '截圖僅於桌機專案產生');
  await startGame(page, 'hagen');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/screenshots/board.png' });

  // 天氣：三區同時（冰霜 C、濃霧 B、大雨 D）
  await page.evaluate(() => {
    const w = window as never as { __ashenStore: { getState: () => { game: Record<string, unknown> }; setState: (p: unknown) => void } };
    const g = w.__ashenStore.getState().game;
    w.__ashenStore.setState({
      game: { ...g, weather: [null, { type: 'fog', turnsLeft: 3, caster: 'w' }, { type: 'frost', turnsLeft: 2, caster: 'b' }, { type: 'rain', turnsLeft: 3, caster: 'b' }] },
    });
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/screenshots/weather.png' });

  // HUD：手牌、施法目標選取（護壁印記高亮）與選取棋子
  await page.evaluate(() => {
    const w = window as never as { __ashenStore: { getState: () => { game: Record<string, unknown> }; setState: (p: unknown) => void } };
    const g = w.__ashenStore.getState().game as { sides: { w: Record<string, unknown> } };
    w.__ashenStore.setState({
      game: { ...g, weather: [null, null, null, null], sides: { ...g.sides, w: { ...g.sides.w, hand: ['s_aegis', 's_frost', 's_scorch', 's_clear', 's_gale'], mana: 6, maxMana: 6 } } },
    });
  });
  await page.getByTestId('hand-card-s_aegis').click();
  await page.getByTestId('btn-cast').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshots/hud-casting.png' });
  await page.getByTestId('btn-cancel-cast').click();
  await clickSquare(page, 'b1');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/screenshots/hud.png' });
});
