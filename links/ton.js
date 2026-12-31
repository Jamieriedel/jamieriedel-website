/* Spielgeräusche für Peak Time, bewusst ohne Musik. Alles entsteht im Browser, keine Samples, keine fremden Rechte. */
const rnd = (a, b) => a + Math.random() * (b - a), hz = (n) => 174.6 * 2 ** (n / 12);
export class Sound {
  constructor(ctx) {
    this.c = ctx; const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; lim.connect(ctx.destination);
    const soft = ctx.createBiquadFilter(); soft.type = "highshelf"; soft.frequency.value = 5000; soft.gain.value = -5; soft.connect(lim); this.dry = g(0.8, soft);
    const len = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(1, len, ctx.sampleRate), b = ir.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l += ((Math.random() * 2 - 1) * (1 - i / len) ** 3 - l) * 0.3; b[i] = l; }
    const rv = ctx.createConvolver(); rv.buffer = ir; rv.connect(this.dry); this.wet = g(1, this.dry); this.wet.connect(g(0.35, rv));   // ein Hauch Raum
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const w = this.noise.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
  }
  env(at, len, vol, atk, bus) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + atk); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(this[bus]); return g; }
  tone(f, to, len, vol, { at = 0, bus = "dry", type = "sine" } = {}) { const t = this.c.currentTime + at, o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len * 0.7); o.connect(this.env(t, len, vol, 0.004, bus)); o.start(t); o.stop(t + len + 0.02); }
  air(f, to, len, vol, atk = 0.002, bus = "dry") { const t = this.c.currentTime, s = this.c.createBufferSource(), q = this.c.createBiquadFilter(); s.buffer = this.noise; s.loop = true; q.type = "bandpass"; q.Q.value = 0.8; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(q); q.connect(this.env(t, len, vol, atk, bus)); s.start(t, Math.random() * 0.8); s.stop(t + len + 0.02); }
  bell(n, vol, at = 0) { this.tone(hz(n), hz(n), 0.45, vol, { at, bus: "wet" }); this.tone(hz(n) * 2.76, hz(n) * 2.76, 0.12, vol * 0.2, { at, bus: "wet" }); }
  land() { const p = rnd(0.95, 1.06); this.tone(310 * p, 150 * p, 0.09, 0.11); }                            // jeder Sprung: kurz, weich, leise
  boost() { this.air(500, 3200, 0.38, 0.12, 0.1); this.tone(200, 520, 0.28, 0.12); }
  shot() { this.tone(720, 300, 0.05, 0.06); }
  crack() { this.air(1500, 900, 0.07, 0.14); }
  kill() { this.air(900, 400, 0.13, 0.16); this.tone(260, 90, 0.16, 0.16); }
  item(k) { this.bell(24 + [0, 3, 7, 10][k], 0.1); }
  j() { [24, 27, 31, 34, 36].forEach((n, i) => this.bell(n, 0.09, i * 0.06)); this.boost(); }
  pass() { this.bell(31, 0.08); this.bell(36, 0.08, 0.09); }
  level() { this.air(400, 1800, 0.6, 0.07, 0.3, "wet"); this.bell(19, 0.07, 0.12); this.bell(26, 0.06, 0.2); }     // neue Stufe
  fall() { this.tone(340, 75, 0.5, 0.17); }
}
