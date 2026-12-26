# 抽換 `.glb` 棋子模型

1. 將模型放進 `public/assets/models/`（例如 `knight.glb`）。模型原點置於棋格中心的底面，高度約 0.6～1.4 單位（棋格寬 1）。
2. 編輯 `manifest.json`：把對應 key（`std_knight` 或特殊兵種 `u_gryphon` 等）的 `glbUrl` 改成 `"/assets/models/knight.glb"`，必要時調整 `scale`、`yOffset`、`rotationY`（弧度）。
3. 重新整理頁面即生效，不需改任何程式碼。特殊兵種 key 優先於標準 key。
4. `glbUrl` 為 `null`、檔案不存在或載入失敗時，會自動回退程式化 PBR 棋子（`src/scene/proceduralPieces.ts`）。
5. 本專案不附任何外部下載素材；請自行確認 `.glb` 的授權。
