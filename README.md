# 灰燼王座：秘法棋局（Ashen Crown: Arcane Gambit）

結合西洋棋與卡牌收集的 3D 網頁遊戲：在 8×8 棋盤上對弈，並以魔法卡與天氣卡改變戰局。MVP 已通過驗收。

## 遊戲特色

- **3D 關節人形棋局（v2.0）**：16 種兵種為有關節的中世紀人形／騎兵／石魔，移動轉身邁步、近戰揮砍突刺、荒原獵手拉弓射箭、舉盾破甲、倒地化灰；可旋轉／縮放視角；支援桌機、iPad 與手機直向。
- **五國語系（v2.0）**：English、繁體中文、日本語、한국어、Tiếng Việt；自動偵測瀏覽器語系，對局中可於「設定」彈窗即時切換，存檔向後相容。
- **魔法與天氣**：每局可施放魔法卡；天氣卡影響戰區，到期效果與將死判定已統一處理。
- **AI 對手**：Web Worker 內運算，三種難度，另有 5 位酒館頭目依序解鎖。
- **收集循環**：戰役／自由對戰賺金幣，酒館抽卡包（含重複折算與傳說保底），牌組編隊（16 槽位、統御 20 點、10 張魔法）。
- **本機存檔**：`localStorage` 存檔，含版本遷移與損毀回退。
- **PWA 離線**：可安裝、離線遊玩；音效為程式合成。

## v2.0 重點

- **五國語系**：English／繁體中文／日本語／한국어／Tiếng Việt。首次依瀏覽器語系自動偵測；**主選單右上角 🌐 下拉**切換，**對局中在 HUD 的 🌐「設定」彈窗**切換（即時生效，不中斷對局），偏好存入存檔。
- **3D 關節人形與動作**：16 種兵種為中世紀人形／騎兵／石魔，移動邁步、揮砍突刺、射箭、舉盾破甲、倒地化灰；動畫速度 normal／fast，支援 prefers-reduced-motion。
- **Stitch UI**：對局 HUD 與其餘 5 頁（主選單、戰役、編隊、酒館、圖鑑）採統一暗黑中世紀設計系統，權杖集中於 `src/styles/theme.css`。
- 文件：[v2 規格](doc/spec/ashen-crown-v2-design.md)、[v2 開發報告](doc/dev/v2-handoff-report.md)、[v2 QA 報告](doc/qa/v2/qa-v2-report-round2.md)。

## 需求環境

- Node.js 20 以上（開發使用 24）與 npm
- 現代瀏覽器（需支援 WebGL）

## 本機開發

```
npm install
npm run dev        # http://localhost:5173
```

## PWA 預覽

```
npm run build      # tsc --noEmit + vite build
npm run preview    # http://localhost:4173（可驗證離線／安裝）
```

## 測試

```
npm test                         # Vitest 單元／引擎／AI／存檔測試
npx playwright install chromium  # 首次執行 E2E 前安裝瀏覽器
npm run test:e2e                 # Playwright（desktop／ipad／iphone／offline）
npm run lint                     # ESLint
```

E2E 會將截圖輸出到 `doc/screenshots/`（v2.0 的五語系與 3D 人形截圖在 `doc/screenshots/v2/`）。

## UI 主題（Phase 2B 接口）

色彩、字體、邊框、稀有度權杖集中在 `src/styles/theme.css`（CSS 變數，Tailwind 以 `@theme` 引用）。引擎、i18n、3D 場景不依賴主題檔。

## 替換外部 .glb 模型

編輯 `public/assets/models/manifest.json`，把對應 key 的 `glbUrl` 指向骨骼 `.glb` 並填入 `animations` 動作對照表即可，免改程式碼；載入失敗或為 `null` 會自動回退程式化關節人形。詳見 [`public/assets/models/README.md`](public/assets/models/README.md)。

## 部署（Cloudflare Pages）

Connect to Git 選 `nealhuang0107/ashen-crown`；Production branch `main`；Framework preset Vite；Build command `npm run build`；Output `dist`；環境變數 `NODE_VERSION=22`。部署後於 iPad Safari 開網址 →分享→「加入主畫面」即可離線遊玩。詳見 [doc/deploy/cloudflare-pages.md](doc/deploy/cloudflare-pages.md)。

## 文件導覽

所有文件集中於 [`doc/`](doc/README.md)：

- [`doc/spec/`](doc/spec/ashen-crown-design-v1.3.md) 規格書 v1.3、[v2.0](doc/spec/ashen-crown-v2-design.md)
- [`doc/plans/`](doc/plans/) 開發計畫
- [`doc/dev/`](doc/dev/) 開發筆記與驗收備忘
- [`doc/deploy/`](doc/deploy/cloudflare-pages.md) 部署說明
- [`doc/qa/`](doc/qa/) 測試計畫與兩輪驗收報告
- [`doc/screenshots/`](doc/screenshots/) 畫面截圖

## 已知限制

- v2.0：外部骨骼 `.glb` 管線僅以合成模型驗證（專案不附真實 `.glb`／Draco 壓縮檔）；日／韓／越譯文建議母語者審稿；3D 人形為低面數程式造型。
- **真機 Safari（iPhone／iPad）尚未驗證**：目前僅以 Playwright 模擬視窗與觸控驗證，WebGL、PWA 安裝與音效在真機 Safari 的行為待確認。
- E2E 使用 SwiftShader 軟體 WebGL，效能數據不代表實機。
