import { test } from '@playwright/test';
import { startGame } from './helpers';
test('scratch', async ({ page }) => {
  await startGame(page, 'morgan');
  await page.waitForTimeout(1200);
  const cam = async (pos: number[], look: number[], name: string) => {
    await page.evaluate(([p, l]) => {
      const c = (window as never as { __ashenCamera: { position: { set: (...a: number[]) => void }; lookAt: (...a: number[]) => void; updateProjectionMatrix: () => void } }).__ashenCamera;
      c.position.set(p[0], p[1], p[2]); c.lookAt(l[0], l[1], l[2]); c.updateProjectionMatrix();
    }, [pos, look]);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `doc/screenshots/v2/_scratch-${name}.png` });
  };
  await cam([0, 1.6, 6.2], [0, 0.5, 3.2], 'white');
  await cam([0, 1.6, -0.5], [0, 0.5, -3.0], 'black');
});
