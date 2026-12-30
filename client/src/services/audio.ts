// Procedural sound effects synthesised with the Web Audio API – no asset files,
// and nothing plays until the browser has seen a user gesture (autoplay policy).
export type SfxName =
  | 'click'
  | 'hover'
  | 'collect'
  | 'bigCollect'
  | 'detected'
  | 'alarm'
  | 'gadget'
  | 'emp'
  | 'stun'
  | 'extract'
  | 'matchEnd'
  | 'win'
  | 'beep'
  | 'go'
  | 'door'
  | 'deny'
  | 'laser'
  | 'caught'
  | 'ability'
  | 'tick'
  | 'join'
  | 'dash'
  | 'tackle'
  | 'pin'
  | 'surprise';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private volume = 0.7;
  private muted = false;
  private last = new Map<string, number>();

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  configure(volume: number, muted: boolean) {
    this.volume = volume;
    this.muted = muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.02);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0, slideTo?: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol: number, at = 0, filterFrom = 2000, filterTo = 400, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filterFrom, t);
    f.frequency.exponentialRampToValueAtTime(filterTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Rising chime for each grab in a streak. */
  streak(n: number) {
    if (!this.ctx || this.muted) return;
    const root = 523 * 2 ** (Math.min(n, 8) / 12);
    [1, 1.26, 1.5].forEach((k, i) => this.tone(root * k, 0.14, 'triangle', 0.13, i * 0.05));
  }

  private musicLevel = -1;
  private musicTimer: number | null = null;
  private nextBeat = 0;
  private step = 0;
  /** Generative score: -1 off, 0 suspense, 1 sneaking, 2 tense, 3 full chase. */
  music(level: number) {
    this.musicLevel = level;
    if (level < 0) {
      if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
      this.musicTimer = null;
      return;
    }
    if (!this.ctx || this.musicTimer !== null) return;
    this.nextBeat = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.compose(), 90);
  }

  private compose() {
    const ctx = this.ctx!;
    const level = this.musicLevel;
    const sixteenth = 60 / (96 + Math.max(0, level) * 12) / 4;
    if (this.nextBeat < ctx.currentTime - 0.5) this.nextBeat = ctx.currentTime + 0.05; // tab was asleep
    while (this.nextBeat < ctx.currentTime + 0.25) {
      const at = this.nextBeat - ctx.currentTime;
      const s = this.step % 16;
      const bar = Math.floor(this.step / 16);
      const root = [38, 38, 41, 36][bar % 4]; // D minor-ish wander
      const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
      if (!this.muted) {
        if ([0, 3, 6, 10, 12].includes(s)) this.tone(hz(root + (s === 10 ? 7 : s === 12 ? 10 : 0)), sixteenth * 1.8, 'triangle', 0.13, at);
        if (level >= 1 && s % 4 === 2) this.noise(0.04, 0.035, at, 8000, 9000, 'highpass');
        if (level >= 1 && (s === 4 || s === 12)) this.noise(0.09, 0.05, at, 2200, 900);
        if (level >= 2 && s % 4 === 0) this.tone(120, 0.13, 'sine', 0.24, at, 42);
        if (level >= 2 && s % 2 === 1) this.noise(0.03, 0.03, at, 9000, 9500, 'highpass');
        if (level >= 3 && s % 2 === 0) this.tone(hz(root + 24 + [0, 3, 7, 10, 12, 10, 7, 3][(s / 2) % 8]), sixteenth * 1.2, 'sawtooth', 0.035, at);
        if (level === 0 && s === 0) this.tone(hz(root + 12), sixteenth * 14, 'sine', 0.05, at);
        if (level >= 1 && level < 3 && bar % 2 === 1 && [2, 5, 9].includes(s)) this.tone(hz(root + 36 + (s === 5 ? 3 : s === 9 ? 7 : 0)), 0.16, 'sine', 0.04, at);
      }
      this.nextBeat += sixteenth;
      this.step++;
    }
  }

  play(name: SfxName, minGapMs = 40) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = performance.now();
    if ((this.last.get(name) ?? 0) + minGapMs > now) return;
    this.last.set(name, now);
    switch (name) {
      case 'click':
        this.tone(880, 0.05, 'square', 0.05);
        break;
      case 'hover':
        this.tone(1400, 0.025, 'sine', 0.02);
        break;
      case 'join':
        this.tone(660, 0.08, 'triangle', 0.12);
        this.tone(990, 0.12, 'triangle', 0.12, 0.08);
        break;
      case 'collect':
        this.tone(1046, 0.09, 'triangle', 0.18);
        this.tone(1568, 0.14, 'triangle', 0.16, 0.06);
        break;
      case 'bigCollect':
        [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.16, i * 0.06));
        this.noise(0.4, 0.05, 0.1, 6000, 9000, 'highpass');
        break;
      case 'detected':
        this.tone(440, 0.25, 'sawtooth', 0.14, 0, 180);
        this.tone(660, 0.12, 'square', 0.08);
        break;
      case 'alarm':
        for (let i = 0; i < 3; i++) this.tone(620, 0.32, 'sawtooth', 0.11, i * 0.34, 980);
        break;
      case 'gadget':
        this.noise(0.35, 0.18, 0, 400, 3000);
        break;
      case 'emp':
        this.tone(180, 0.6, 'sine', 0.3, 0, 40);
        this.noise(0.5, 0.15, 0, 5000, 300, 'lowpass');
        break;
      case 'stun':
        this.tone(1200, 0.18, 'square', 0.12, 0, 200);
        this.noise(0.25, 0.12, 0, 8000, 2000, 'highpass');
        break;
      case 'extract':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.15, i * 0.08));
        break;
      case 'matchEnd':
        [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.16, i * 0.16));
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.16, i * 0.11));
        this.tone(1046, 0.8, 'sine', 0.12, 0.45);
        this.tone(1318, 0.8, 'sine', 0.1, 0.45);
        break;
      case 'beep':
        this.tone(660, 0.12, 'square', 0.08);
        break;
      case 'go':
        this.tone(990, 0.4, 'square', 0.09);
        this.tone(1320, 0.4, 'triangle', 0.08);
        break;
      case 'door':
        this.tone(90, 0.3, 'sine', 0.3, 0, 60);
        this.noise(0.5, 0.12, 0.05, 600, 200, 'lowpass');
        break;
      case 'deny':
        this.tone(160, 0.14, 'square', 0.08);
        break;
      case 'laser':
        this.tone(1800, 0.2, 'sine', 0.1, 0, 2400);
        break;
      case 'caught':
        [440, 370, 311, 262].forEach((f, i) => this.tone(f, 0.2, 'square', 0.08, i * 0.12));
        break;
      case 'ability':
        this.tone(300, 0.35, 'sine', 0.16, 0, 900);
        this.noise(0.3, 0.06, 0, 3000, 8000, 'highpass');
        break;
      case 'dash':
        this.noise(0.22, 0.16, 0, 900, 4200);
        break;
      case 'tackle':
        this.tone(140, 0.25, 'square', 0.2, 0, 45);
        this.noise(0.2, 0.25, 0, 1800, 200, 'lowpass');
        break;
      case 'pin':
        this.tone(1900, 0.05, 'square', 0.1);
        this.tone(2500, 0.12, 'triangle', 0.14, 0.04);
        break;
      case 'surprise':
        [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'sawtooth', 0.07, i * 0.055));
        this.noise(0.6, 0.06, 0.1, 3000, 9000, 'highpass');
        break;
      case 'tick':
        this.tone(1200, 0.03, 'square', 0.05);
        break;
    }
  }
}

export const audio = new AudioEngine();

if (typeof window !== 'undefined') {
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  window.addEventListener('touchstart', unlock);
}
