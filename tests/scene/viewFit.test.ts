import { describe, it, expect } from 'vitest';
import { fitScale } from '../../src/scene/viewFit';
import { cameraDistanceScale } from '../../src/scene/perf';

/** BUG-V2-03：上下 HUD 高度納入取景，第 1～8 列完整位於兩者之間 */
describe('鏡頭取景 fitScale', () => {
  const cases: [string, number, number, number, number][] = [
    ['desktop 0 天氣＋播報', 1280, 800, 118, 300],
    ['desktop 3 天氣', 1280, 800, 150, 300],
    ['desktop 展開天氣說明', 1280, 800, 190, 300],
    ['ipad 3 天氣', 1024, 768, 150, 290],
    ['ipad 展開說明', 1024, 768, 195, 290],
    ['iphone', 390, 844, 250, 230],
    ['iphone 手牌空', 390, 844, 180, 100],
  ];
  for (const [name, w, h, top, bottom] of cases) {
    it(name, () => {
      const r = fitScale(w, h, top, bottom, cameraDistanceScale(w / h));
      expect(r.far, 'far 第 8 列').toBeGreaterThanOrEqual(top);
      expect(r.near, 'near 第 1 列').toBeLessThanOrEqual(h - bottom);
      expect(r.k).toBeLessThan(2.6);
    });
  }
  it('HUD 遮擋增加時只會拉遠不會拉近', () => {
    const base = cameraDistanceScale(1280 / 800);
    expect(fitScale(1280, 800, 190, 300, base).k).toBeGreaterThanOrEqual(fitScale(1280, 800, 118, 300, base).k);
  });
});
