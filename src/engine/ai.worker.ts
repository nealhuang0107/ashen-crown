// Web Worker 包裝：AI 計算不阻塞 UI / 3D 動畫
import { handleAiRequest, type AiRequest } from './ai';

self.onmessage = (e: MessageEvent<AiRequest>) => {
  (self as unknown as Worker).postMessage(handleAiRequest(e.data));
};
