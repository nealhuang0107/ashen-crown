import { describe, it, expect } from 'vitest';
import { createSoundEngine, type AudioCtxLike, type Sfx } from '../../src/audio/soundEngine';
import { MAX_PARTICLES, PARTICLES_PER_ZONE, dprFor, shadowsFor, totalParticles, zoneParticleCount } from '../../src/scene/perf';

function fakeCtx() {
  let created = 0;
  const node = () => ({ connect() {}, start() { created++; }, stop() {}, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: '', buffer: null, getChannelData: () => new Float32Array(8) });
  const ctx = {
    currentTime: 0, sampleRate: 8000, state: 'running', destination: {},
    resume() {}, createOscillator: node, createGain: node, createBufferSource: node, createBiquadFilter: node,
    createBuffer: () => ({ getChannelData: () => new Float32Array(8) }),
  } as unknown as AudioCtxLike;
  return { ctx, created: () => created };
}

describe('Web Audio 音效', () => {
  const all: Sfx[] = ['click', 'move', 'capture', 'armor', 'spell', 'weather', 'check', 'flip', 'rare', 'legend', 'win', 'lose', 'coin'];
  it('開啟時每種音效都會建立音源', () => {
    for (const s of all) {
      const f = fakeCtx();
      const e = createSoundEngine(() => f.ctx);
      e.play(s);
      expect(f.created(), s).toBeGreaterThan(0);
    }
  });
  it('靜音真的生效：不建立 AudioContext、不產生任何音源；取消靜音後恢復', () => {
    let factoryCalls = 0;
    const f = fakeCtx();
    const e = createSoundEngine(() => { factoryCalls++; return f.ctx; });
    e.setMuted(true);
    for (const s of all) e.play(s);
    e.unlock();
    expect(factoryCalls).toBe(0);
    expect(f.created()).toBe(0);
    e.setMuted(false);
    e.play('move');
    expect(f.created()).toBeGreaterThan(0);
  });
  it('無 Web Audio 環境時不拋例外', () => {
    expect(() => createSoundEngine(() => null).play('win')).not.toThrow();
  });
  it('suspended 狀態會嘗試 resume', () => {
    const f = fakeCtx();
    let resumed = 0;
    (f.ctx as unknown as { state: string }).state = 'suspended';
    f.ctx.resume = () => { resumed++; };
    createSoundEngine(() => f.ctx).play('click');
    expect(resumed).toBe(1);
  });
});

describe('效能護欄', () => {
  it('4 個戰區同時存在粒子總數 ≤ 300（高畫質與省電）', () => {
    expect(PARTICLES_PER_ZONE * 4).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(totalParticles(4, false)).toBeLessThanOrEqual(300);
    expect(totalParticles(4, true)).toBeLessThan(totalParticles(4, false));
    expect(zoneParticleCount(true)).toBeGreaterThan(0);
  });
  it('dpr：高畫質 [1,2]、省電 [1,1.25]；省電關閉即時陰影', () => {
    expect(dprFor('high')).toEqual([1, 2]);
    expect(dprFor('eco')).toEqual([1, 1.25]);
    expect(shadowsFor('high')).toBe(true);
    expect(shadowsFor('eco')).toBe(false);
  });
});

import { cameraDistanceScale, CAMERA_FOV } from '../../src/scene/perf';
describe('[BUG-05] 鏡頭自適應', () => {
  it('橫向視窗維持預設距離；直向視窗（iPhone 390×844）需拉遠至能容納 8 欄', () => {
    expect(cameraDistanceScale(1280 / 800)).toBe(1);
    expect(cameraDistanceScale(1024 / 768)).toBe(1);
    const s = cameraDistanceScale(390 / 844);
    expect(s).toBeGreaterThan(2);
    // 以倍率換算後，近側邊緣的水平可視半寬 ≥ 棋盤半寬 5.4
    const dist = Math.hypot(0, 10, 9) * s;
    const halfWidthAtDist = dist * Math.tan((CAMERA_FOV * Math.PI) / 360) * (390 / 844);
    expect(halfWidthAtDist).toBeGreaterThanOrEqual(5.4 * 1.15);
  });
  it('越窄倍率越大且單調', () => {
    expect(cameraDistanceScale(0.4)).toBeGreaterThan(cameraDistanceScale(0.6));
    expect(cameraDistanceScale(0.6)).toBeGreaterThan(cameraDistanceScale(0.9));
  });
});
