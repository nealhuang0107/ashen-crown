# M3 驗收重點與已知限制（給測試工程師）

## 驗收重點
1. **存檔**：DevTools 手動改壞 `ashen_crown_save_v1`（亂碼、負金幣、未知卡 ID、version=2、舊欄位 coins/cards）→ 重新整理不崩潰，行為見 `tests/meta/save.test.ts`。
2. **戰役**：新存檔只有第 1、2 位可點；勝利後解鎖下一位；首勝只發一次卡＋金幣；重複勝場金幣；落敗 25；開局 3 回合內認輸 0；和局 40。
3. **編隊**：統御 21 點、牌組 9／11 張、超過收藏、槽位型別不符皆無法儲存；重新整理後保留；新對局棋盤即生效，HUD 統御同步。
4. **酒館**：金幣 <100 按鈕停用；開包扣 100、卡片入庫、重複卡折算（20／35／60）；`pityCounter` 持久化；第 6 包第 3 張必為未擁有傳說。
5. **音效開關**：HUD「音效」按鈕寫入存檔；靜音後不產生任何聲音（含酒館翻牌）。
6. **PWA**：`npm run build && npm run preview` 後，Application 面板可見 manifest 與 service worker；離線重新載入可開局並與 AI 對弈。
7. **效能護欄**：畫質切換「省電」→ dpr ≤1.25、關閉即時陰影、粒子減半；四區同時天氣粒子 ≤ 300。
8. **捕獲動畫**：被吃棋子縮小上浮消失（約 0.55 秒）。

## 已知限制
- iPad 以 Chromium 觸控模擬驗證，**未在真機 Safari 驗證**（含 Add to Home Screen、Safe Area、Web Audio 首次手勢解鎖、24 FPS 目標），需人工實測。
- three.js 本體 chunk 約 755 kB（minified，無法再細分；僅在進入對局時才載入），故 `chunkSizeWarningLimit` 設為 800。
- Playwright 在軟體 WebGL（SwiftShader）下執行，iPad 專案較慢，偶發逾時屬環境負載（首次跑曾有 1 次 iPad 選子測試逾時，重跑通過）。
- 酒館折算與首勝獎勵不經過編隊自動裝備；新卡需到編隊頁手動換上。
- 沒有 Capacitor／原生打包、雲端同步（Non-goals）。
