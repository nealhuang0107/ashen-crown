// 鏡頭取景：找出最小的拉遠倍率，使棋盤第 8 列（含棋子高度）與第 1 列（近側）完整落在上下 HUD 之間。純數學（Three 相機投影），可於 Node 測試。
import * as THREE from 'three';
import { CAMERA_FOV, CAMERA_OFFSET, CAMERA_TARGET } from './perf';

const MARGIN = 6;
export interface FitPoints { far: number; near: number }

/** 回傳 { k, far, near }：k 為相對 baseScale 的額外倍率，far／near 為投影後的螢幕 y（CSS px） */
export function fitScale(width: number, height: number, top: number, bottom: number, baseScale: number) {
  const cam = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 200);
  const dy = Math.round((bottom - top) / 2);
  if (dy !== 0) cam.setViewOffset(width, height, 0, dy, width, height);
  const farPt = new THREE.Vector3(0, 0.95, -3.5);
  const nearPt = new THREE.Vector3(0, 0, 4.2);
  const v = new THREE.Vector3();
  const proj = (p: THREE.Vector3) => ((1 - v.copy(p).project(cam).y) / 2) * height;
  let result = { k: 1, far: 0, near: 0 };
  for (let k = 1; k <= 2.6; k += 0.02) {
    const s = baseScale * k;
    cam.position.set(CAMERA_TARGET[0] + CAMERA_OFFSET[0] * s, CAMERA_TARGET[1] + CAMERA_OFFSET[1] * s, CAMERA_TARGET[2] + CAMERA_OFFSET[2] * s);
    cam.lookAt(...CAMERA_TARGET);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    result = { k, far: proj(farPt), near: proj(nearPt) };
    if (result.far >= top + MARGIN && result.near <= height - bottom - MARGIN) break;
  }
  return result;
}
