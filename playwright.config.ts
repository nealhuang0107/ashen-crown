import { defineConfig } from '@playwright/test';

const launchOptions = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle'] };
const desktop = { browserName: 'chromium' as const, viewport: { width: 1280, height: 800 }, launchOptions };
// iPad（橫向 1024×768）：使用 Chromium + 觸控模擬（此 Windows 環境無 WebKit）
const ipad = { browserName: 'chromium' as const, viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, launchOptions };

// iPhone 直向 390×844（Chromium 觸控模擬）
const iphone = { browserName: 'chromium' as const, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, launchOptions };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  workers: 1,
  webServer: [
    { command: 'npm run dev -- --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: true },
    // 離線／PWA 測試需要正式建置（service worker 只在 build 產物中）
    { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 180_000 },
  ],
  use: { baseURL: 'http://localhost:5173', launchOptions, locale: 'zh-TW' },
  projects: [
    { name: 'desktop', use: desktop, testIgnore: /offline/ },
    { name: 'ipad', use: ipad, testIgnore: /offline/ },
    { name: 'iphone', use: iphone, testIgnore: /offline/ },
    { name: 'offline-desktop', use: { ...desktop, baseURL: 'http://localhost:4173' }, testMatch: /offline/ },
    { name: 'offline-ipad', use: { ...ipad, baseURL: 'http://localhost:4173' }, testMatch: /offline/ },
  ],
});
