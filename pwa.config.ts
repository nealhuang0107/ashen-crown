// Workbox 設定（獨立成檔，供 vite.config.ts 與 Vitest 共用）。
// - 預快取：程式、樣式、HTML、SVG、JSON、WebP 插畫（public/assets/ui）、.glb
// - Draco 解碼器（public/draco/，約 760KB）不預快取：只有第一次實際載入 .glb 時才以 runtime CacheFirst 快取，
//   沒有外部 .glb 時零額外下載。
export const DRACO_PATH_PREFIX = '/draco/';

export const workboxOptions = {
  // png 與 webmanifest 由外掛（manifest 圖示、includeAssets）加入，這裡不再 glob，避免預快取清單重複
  globPatterns: ['**/*.{js,css,html,svg,json,glb,webp}'],
  globIgnores: ['**/draco/**'],
  maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
  navigateFallback: '/index.html',
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    {
      urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith(DRACO_PATH_PREFIX),
      handler: 'CacheFirst' as const,
      options: { cacheName: 'draco-decoders', expiration: { maxEntries: 8 }, cacheableResponse: { statuses: [0, 200] } },
    },
  ],
};
