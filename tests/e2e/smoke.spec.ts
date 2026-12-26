import { test, expect } from '@playwright/test';

test('首頁可載入', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#root')).toContainText('灰燼王座');
});
