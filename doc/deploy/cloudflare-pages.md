# 部署到 Cloudflare Pages

專案為純靜態 SPA（無前端路由，不需 `_redirects`）；Vite `base` 為 `/`，輸出目錄 `dist/`。

## 步驟

1. Cloudflare 後台 → Workers & Pages → Create → Pages → Connect to Git → 選 `nealhuang0107/ashen-crown`。
2. 建置設定：
   - Production branch：`main`
   - Framework preset：Vite
   - Build command：`npm run build`
   - Build output directory：`dist`
   - 環境變數：`NODE_VERSION` = `22`
3. 部署完成後，在 iPad Safari 開啟網址 → 分享 → 「加入主畫面」，即可離線遊玩。

## 快取標頭（`public/_headers`）

- `/sw.js`、`/manifest.webmanifest`：`Cache-Control: no-cache`，讓 Service Worker 與 manifest 能更新。
- `/manifest.webmanifest`：`Content-Type: application/manifest+json`。
- 未對 `/assets/*` 設長快取：`public/assets/models/`（未雜湊檔名，可被抽換）也在此路徑下，沿用 Pages 預設（ETag 重新驗證）。雜湊檔名由 Service Worker 預快取。

## 本機驗證

```
npm run build && npm run preview   # http://localhost:4173
npm run test:e2e -- --project=offline-desktop
```

`dist/` 應含 `_headers`、`sw.js`、`manifest.webmanifest`、`assets/models/manifest.json`。
