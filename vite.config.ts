/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: '灰燼王座：秘法棋局',
        short_name: '灰燼王座',
        description: '3D 中世紀暗黑奇幻棋局：西洋棋 × 卡牌構築',
        lang: 'zh-Hant',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        background_color: '#121318',
        theme_color: '#121318',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // png 與 webmanifest 由外掛（manifest 圖示、includeAssets）加入，這裡不再 glob，避免預快取清單重複
        globPatterns: ['**/*.{js,css,html,svg,json,glb}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    // three.js 本體（核心）無法再細分，約 0.75MB（minified）；其餘依套件分包並以 lazy import 延後載入 3D 場景
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[/\\]three[/\\]/, priority: 30 },
            { name: 'r3f', test: /node_modules[/\\](@react-three|three-stdlib|meshline|camera-controls|troika|zustand|its-fine|suspend-react)[/\\]/, priority: 20 },
            { name: 'react', test: /node_modules[/\\](react|react-dom|scheduler)[/\\]/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    include: ['tests/engine/**/*.test.ts', 'tests/store/**/*.test.ts', 'tests/meta/**/*.test.ts', 'tests/i18n/**/*.test.ts', 'tests/scene/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60000,
  },
});
