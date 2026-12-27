# 抽換骨骼 `.glb` 角色模型（v2.0）

預設情況下，16 種兵種都使用程式產生的**關節人形**（`src/scene/character/`），不需要任何外部檔案。
若你有自己的骨骼動畫 `.glb`，可以零改碼套用：編輯本資料夾的 `manifest.json` 即可。

> 本專案**不附任何外部下載的素材**。請自行確認 `.glb` 的授權（Mixamo、Meshy、Tripo 等服務各有使用條款）。

## 1. 放入模型

1. 將 `.glb` 放進 `public/assets/models/`（例如 `knight.glb`）。
2. 模型原點置於棋格中心的**地面**，面向 **+Z**，高度約 0.9～1.4 單位（棋格寬 = 1）。騎兵、石魔可略大。
3. 帶骨骼蒙皮（SkinnedMesh）的模型會以 `SkeletonUtils.clone` 複製，同場多顆相同兵種不會共用骨架。

## 2. 編輯 `manifest.json`

```jsonc
{
  "version": 2,
  "draco": { "decoderPath": "/draco/" },   // 可選：自託管 Draco 解碼器目錄（預設 /draco/，內含 draco_decoder.js / .wasm）
  "models": {
    "u_gryphon": {
      "glbUrl": "/assets/models/gryphon.glb",     // null = 使用程式化關節人形
      "scale": 1, "yOffset": 0, "rotationY": 0,   // rotationY 單位為弧度
      "animations": {                             // 動作狀態 → glb 內 AnimationClip 名稱（可省略）
        "idle": "Idle",
        "walk": "Run",
        "attack_melee": "Thrust",
        "attack_ranged": "Shoot",
        "block": "ShieldBlock",
        "death": "Death"
      }
    }
  }
}
```

- key：特殊兵種 ID（`u_vanguard`…`u_sovereign`）或標準棋子 key（`std_pawn`…`std_king`）。**特殊兵種 key 優先**於標準 key。
- 六個動作狀態：`idle`、`walk`、`attack_melee`、`attack_ranged`、`block`、`death`。
- 狀態切換使用 `THREE.AnimationMixer`，**0.15 秒 cross-fade**；`attack_*`、`block`、`death` 為單次播放（LoopOnce、停在最後一格），播放速度會依該段演出時長自動調整。
- 沒有定義的狀態會回退到 `idle` clip；連 `idle` 也沒有時，改用程式位移動畫（前衝、後仰、倒地），仍然看得出動作。
- `glbUrl` 為 `null`、檔案不存在或載入失敗 → 無縫回退程式化關節人形（不會報錯）。
- 沒有任何 `.glb` 時**零額外網路請求**（含 Draco 解碼器）。Draco 解碼器**自託管**在 `public/draco/`（`manifest.json` 的 `draco.decoderPath` 預設為 `/draco/`），程式不使用任何外部 CDN；解碼器**不進 Service Worker 預快取**，而是 runtime CacheFirst（第一次實際載入 `.glb` 時才快取，之後離線可用）。若要改放別處，修改 `draco.decoderPath`。

## 3. 從 Mixamo / Meshy / Tripo 匯出

**Mixamo**（建議流程）
1. 上傳人形角色，選取動畫（如 *Idle*、*Walking*、*Sword And Shield Slash*、*Standing Draw Arrow*、*Shield Block*、*Dying*）。
2. 每個動畫以 **FBX → Without Skin**（第一個動畫 *With Skin*）下載；在 Blender 匯入後，把各動作整理成 NLA／Action 並命名，匯出為單一 `.glb`（勾選「Animation」→ 包含所有 Action）。
3. 在 `manifest.json` 的 `animations` 填入各 Action 名稱。

**Meshy / Tripo**：使用其「Rig / Animate」功能產生骨骼與預設動作，匯出 `.glb` 後同上。若動作名稱為 `Armature|Walk` 之類，請原樣填入 `animations`。

**檢查**：開發模式（`npm run dev`）進入對局，該兵種的棋子應立即換成你的模型；Console 不應有錯誤。

## 4. 程式碼位置

| 項目 | 檔案 |
|---|---|
| manifest 解析、clip 回退 | `src/scene/modelManifest.ts` |
| `SkeletonUtils.clone`、`AnimationMixer` 導演 | `src/scene/character/glb.ts` |
| 程式化關節人形（16 種） | `src/scene/character/defs.ts`、`kit.ts` |
| 動作狀態機（純邏輯） | `src/scene/animation/` |
