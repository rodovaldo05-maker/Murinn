// Áudio sintetizado com Web Audio (sem arquivos externos). Desbloqueado no primeiro toque.
export class AudioBus {
  constructor() {
    this.ctx = null;
    this.volume = 0.6;
    this.lastPlay = {};
    const unlock = () => {
      if (!this.ctx) {
        try {
          this.ctx = new (window.AudioContext || window.webkitAudioContext)();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.volume;
          this.master.connect(this.ctx.destination);
        } catch {
          this.ctx = null;
        }
      }
      this.ctx?.resume?.();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  suspend() { this.ctx?.suspend?.(); }

  resume() { this.ctx?.resume?.(); }

  play(name) {
    if (!this.ctx || this.volume <= 0 || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Limite de vozes: o mesmo som no máximo a cada 40 ms.
    if (now - (this.lastPlay[name] ?? 0) < 0.04) return;
    this.lastPlay[name] = now;
    const S = SOUNDS[name];
    if (S) S(this.ctx, this.master, now);
  }
}

function noise(ctx, dur) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

function env(ctx, out, t, attack, dur, peak) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
}

const SOUNDS = {
  golpe(ctx, out, t) {
    const n = noise(ctx, 0.18);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(700, t + 0.16);
    n.connect(f).connect(env(ctx, out, t, 0.01, 0.18, 0.35));
    n.start(t);
  },
  impacto(ctx, out, t) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    o.connect(env(ctx, out, t, 0.005, 0.14, 0.25));
    o.start(t);
    o.stop(t + 0.15);
    const n = noise(ctx, 0.08);
    n.connect(env(ctx, out, t, 0.002, 0.08, 0.3));
    n.start(t);
  },
  bloqueio(ctx, out, t) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1400, t);
    o.connect(env(ctx, out, t, 0.002, 0.25, 0.2));
    o.start(t);
    o.stop(t + 0.26);
  },
  tecnica(ctx, out, t) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.2);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    o.connect(f).connect(env(ctx, out, t, 0.02, 0.3, 0.18));
    o.start(t);
    o.stop(t + 0.32);
  },
  ruptura(ctx, out, t) {
    for (const [i, fr] of [523, 659, 784, 1046].entries()) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = fr;
      o.connect(env(ctx, out, t + i * 0.12, 0.02, 0.9, 0.2));
      o.start(t + i * 0.12);
      o.stop(t + i * 0.12 + 1);
    }
  },
  item(ctx, out, t) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(660, t);
    o.frequency.exponentialRampToValueAtTime(990, t + 0.1);
    o.connect(env(ctx, out, t, 0.01, 0.2, 0.2));
    o.start(t);
    o.stop(t + 0.22);
  },
  ui(ctx, out, t) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 880;
    o.connect(env(ctx, out, t, 0.005, 0.06, 0.12));
    o.start(t);
    o.stop(t + 0.07);
  },
};
