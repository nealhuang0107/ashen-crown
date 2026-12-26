import { test, expect } from '@playwright/test';

test('首頁可載入', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toContainText('灰燼王座');
});
