import { test, expect } from '@playwright/test';

test('­º­¶¥i¸ü¤J', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#root')).toContainText('¦ÇÂu¤ý®y');
});
