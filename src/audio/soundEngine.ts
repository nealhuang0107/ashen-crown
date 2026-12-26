// Web Audio API 程式合成音效（零外部音檔）。靜音時完全不建立音源節點。
export type Sfx = 'click' | 'move' | 'capture' | 'armor' | 'spell' | 'weather' | 'check' | 'flip' | 'rare' | 'legend' | 'win' | 'lose' | 'coin';

/** 測試可注入的最小 AudioContext 介面 */
export interface AudioCtxLike {
  currentTime: number;
  sampleRate: number;
  state: string;
  destination: unknown;
  resume(): Promise<void> | void;
  createOscillator(): { type: string; frequency: { value: number; setValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void }; connect(n: unknown): void; start(t?: number): void; stop(t?: number): void };
  createGain(): { gain: { value: number; setValueAtTime(v: number, t: number): void; linearRampToValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void }; connect(n: unknown): void };
  createBuffer(ch: number, len: number, rate: number): { getChannelData(c: number): Float32Array };
  createBufferSource(): { buffer: unknown; connect(n: unknown): void; start(t?: number): void; stop(t?: number): void };
  createBiquadFilter(): { type: string; frequency: { value: number }; connect(n: unknown): void };
}

export function createSoundEngine(factory: () => AudioCtxLike | null) {
  let ctx: AudioCtxLike | null = null;
  let muted = false;
  let started = 0;

  const ensure = (): AudioCtxLike | null => {
    if (!ctx) ctx = factory();
    return ctx;
  };

  function tone(c: AudioCtxLike, t0: number, freq: number, dur: number, type: string, vol: number, slideTo?: number) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
    started++;
  }
  function noise(c: AudioCtxLike, t0: number, dur: number, cutoff: number, vol: number) {
    const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur);
    started++;
  }

  const recipes: Record<Sfx, (c: AudioCtxLike, t: number) => void> = {
    click: (c, t) => tone(c, t, 880, 0.06, 'triangle', 0.08),
    move: (c, t) => { tone(c, t, 180, 0.09, 'sine', 0.2, 90); noise(c, t, 0.05, 900, 0.12); },
    capture: (c, t) => { tone(c, t, 140, 0.18, 'sawtooth', 0.16, 50); noise(c, t, 0.14, 2200, 0.2); },
    armor: (c, t) => { tone(c, t, 1200, 0.25, 'square', 0.07, 600); tone(c, t + 0.03, 1800, 0.2, 'triangle', 0.06); },
    spell: (c, t) => { [440, 554, 659, 880].forEach((f, i) => tone(c, t + i * 0.06, f, 0.3, 'sine', 0.1)); },
    weather: (c, t) => { noise(c, t, 0.6, 600, 0.18); tone(c, t, 120, 0.6, 'sine', 0.1, 70); },
    check: (c, t) => { tone(c, t, 330, 0.12, 'square', 0.1); tone(c, t + 0.14, 330, 0.2, 'square', 0.1); },
    flip: (c, t) => { noise(c, t, 0.08, 3000, 0.1); tone(c, t, 700, 0.08, 'triangle', 0.06, 1100); },
    rare: (c, t) => { [523, 659, 784].forEach((f, i) => tone(c, t + i * 0.08, f, 0.35, 'triangle', 0.1)); },
    legend: (c, t) => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(c, t + i * 0.09, f, 0.6, 'sine', 0.12)); },
    win: (c, t) => { [392, 494, 587, 784].forEach((f, i) => tone(c, t + i * 0.13, f, 0.5, 'triangle', 0.13)); },
    lose: (c, t) => { [294, 262, 220, 165].forEach((f, i) => tone(c, t + i * 0.18, f, 0.5, 'sawtooth', 0.09)); },
    coin: (c, t) => { tone(c, t, 1318, 0.08, 'square', 0.06); tone(c, t + 0.07, 1760, 0.18, 'square', 0.06); },
  };

  return {
    setMuted(m: boolean) { muted = m; },
    isMuted: () => muted,
    /** 使用者手勢後呼叫以啟用 AudioContext（iOS Safari 需求） */
    unlock() {
      const c = muted ? ctx : ensure();
      if (c && c.state === 'suspended') void c.resume();
    },
    play(name: Sfx) {
      if (muted) return;
      const c = ensure();
      if (!c) return;
      if (c.state === 'suspended') void c.resume();
      recipes[name](c, c.currentTime);
    },
    /** 已建立的音源節點數（測試用） */
    get nodesStarted() { return started; },
  };
}

const browserCtx = (): AudioCtxLike | null => {
  const AC = (globalThis as unknown as { AudioContext?: new () => AudioCtxLike; webkitAudioContext?: new () => AudioCtxLike });
  const Ctor = AC.AudioContext ?? AC.webkitAudioContext;
  return Ctor ? new Ctor() : null;
};

export const sound = createSoundEngine(browserCtx);
