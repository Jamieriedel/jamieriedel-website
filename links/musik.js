/* Musik für Peak Time. Alles entsteht live im Browser: keine Samples, keine fremden Rechte.
   Aufbau wie ein Set statt Schleife: 16 Takte = Aufbau, voll, Break, Steigerung. Alle 4 Takte wechseln Muster,
   jede Runde hat eine eigene Tonart und Akkordfolge. Sprünge sind ein leiser Bounce, Töne kommen nur ab und zu.
   Eigene Musik: in spiel.js bei der Stufe unter loop eintragen. */
const pick = (a) => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a), odds = (p) => Math.random() < p;
const euclid = (k, r = 0, n = 16) => Array.from({ length: n }, (_, i) => ((i + r) * k) % n < k);           // k Schläge gleichmäßig auf n verteilt
const has = (l, s) => l.includes(s);
const PROG = [[0, 0, -4, -2], [0, -4, 3, -2], [0, 0, 5, 3], [0, 3, -4, -2], [0, 5, -4, 0]], QUAL = { 0: [0, 3, 7, 10], 5: [0, 3, 7, 10], "-4": [0, 4, 7, 11], "-2": [0, 4, 7, 9], 3: [0, 4, 7, 11] };
const SWING = [0.16, 0.12, 0.05, 0, 0.04, 0.02];

/* x: s = Sechzehntel 0–15, bar = Takt, E = Energie 0–1, brk = Break, up = Steigerung 0–1, c = Grundton, ch = Akkord, v = Muster dieser 4 Takte */
const GENRE = [
  (a, t, x) => {                                                    // Warm-up: Deep House
    const { s, v } = x; if (x.brk) return a.breather(t, x);
    if (s % 4 === 0) a.kick(t, 0.72); if (s % 4 === 2) a.hat(t, 0.055, 0.13); if (v.p1[s] && x.E > 0.5) a.hat(t, rnd(0.012, 0.026), 0.03); if (x.E > 0.7 && (s === 4 || s === 12)) a.clap(t, 0.1);
    if (has(v.bass, s)) a.tone("triangle", a.n(x.c + (s === 14 && odds(0.5) ? 12 : 0)), t, 0.2, 0.36, { lp: 420, q: 1, bus: "music" }); if (has(v.stab, s) && x.bar % 2 === v.r % 2) a.chord(t, x.ch, 0.22, 0.05, 1500);
    if (s === 0 && x.E === 1) a.pad(t, x, 0.014); if (x.E > 0.7 && s === v.rim) a.tone("sine", 1050, t, 0.03, 0.05, { pan: 0.4, bus: "wet" });
  },
  (a, t, x) => {                                                    // Groove: rollend, viel Percussion
    const { s, v } = x; if (x.brk) return a.breather(t, x, 1);
    if (s % 4 === 0) a.kick(t, 0.78); a.hat(t, [0.018, 0.01, 0.04, 0.014][s % 4] * rnd(0.8, 1.2), 0.03); if (s % 4 === 2 && x.E > 0.7) a.hat(t, 0.045, 0.1); if (s === 4 || s === 12) a.clap(t, 0.12);
    if (s % 4) a.tone("sawtooth", a.n(x.c + (s === v.r + 9 ? 12 : 0)), t, 0.11, s % 4 === 2 ? 0.26 : 0.17, { lp: 260, env: 2.4, q: 2, bus: "music" });
    if (v.p1[s]) a.tom(t, v.r % 2 ? 196 : 174, 0.1, -0.35); if (v.p2[s] && x.E > 0.5) a.tom(t, 262, 0.06, 0.4); if (x.E === 1 && has(v.stab, s) && x.bar % 4 > 1) a.chord(t, x.ch, 0.12, 0.045, 1900);
  },
  (a, t, x) => {                                                    // Bounce: runder, federnder Bass, Motiv nur in jeder zweiten Hälfte
    const { s, v } = x; if (x.brk) return a.breather(t, x, 1);
    if (s % 4 === 0) a.kick(t, 0.82); if (s === 4 || s === 12) a.clap(t, 0.13); if (s % 4 === 2) a.hat(t, 0.05, 0.08); if (v.p1[s]) a.hat(t, 0.016, 0.025);
    if (s % 4 === 2 || (s === 15 && v.r > 1)) { const f = a.n(x.c + 12 + (s === 14 && x.bar % 2 ? 7 : 0)); a.tone("sine", f * 2.6, t, 0.17, 0.3, { to: f, bus: "music" }); a.tone("triangle", f, t, 0.12, 0.13, { lp: 700, q: 1, bus: "music" }); }
    if (x.E > 0.7 && x.bar % 4 > 1 && v.mel[s] != null) a.tone("triangle", a.n(a.scale(v.mel[s])), t, 0.2, 0.07, { lp: 2200, q: 1, det: 7, bus: "wet" });
  },
  (a, t, x) => {                                                    // Hard Techno: Kick mit Rumble, dunkler Stab
    const { s, v } = x; if (x.brk) return a.breather(t, x, 1);
    if (s % 4 === 0) a.kick(t, 0.95, 1); else a.tone("sine", a.n(1), t, 0.11, 0.2 + (s % 4) * 0.05, { to: a.n(0), bus: "dark" });
    if (s % 4 === 2) a.hat(t, 0.06, 0.09); if (x.E === 1 && s % 2 === 0) a.ride(t, 0.018); if (s === 4 || s === 12) a.clap(t, 0.13); if (v.p2[s] && x.E > 0.7) a.hat(t, 0.018, 0.02);
    if (has(v.stab, s) && x.bar % 4 === v.r) a.chord(t, [24, 27, 31], 0.3, 0.07, 1300, 1); if (x.E > 0.7 && x.bar % 2 && s === 14) a.tone("sawtooth", a.n(25), t, 0.16, 0.05, { lp: 900, env: 3, q: 6, bus: "wet" });
  },
  (a, t, x) => {                                                    // Schranz: getriebene Loops
    const { s, v } = x; if (x.brk) return a.breather(t, x, 1);
    if (s % 4 === 0) a.kick(t, 0.95, 1); if (v.p1[s] && s % 4) a.tone("sine", [104, 92, 118, 88][(s + v.r) % 4], t, 0.09, 0.24, { to: 70, bus: "dark" });
    a.hat(t, [0.012, 0.02, 0.05, 0.026][s % 4], 0.035); if (s % 4 === 2) a.ride(t, 0.022); if (s === 4 || s === 12 || (x.bar % 2 && s === 15)) a.clap(t, 0.12);
    if (v.p2[s] && x.E > 0.5) a.hiss(t, 0.05, 0.05, 2600, { type: "bandpass", pan: s % 2 ? 0.5 : -0.5, bus: "wet" }); if (x.E === 1 && has(v.stab, s) && x.bar % 2 === 0) a.chord(t, [24, 25, 31], 0.1, 0.05, 1600, 1);
  },
  (a, t, x) => {                                                    // Afterhour: hypnotisch, Filter atmet, Morgenlicht
    const { s, v, i } = x, open = 0.5 + 0.5 * Math.sin(i / 41); if (s === 0) a.pad(t, x, 0.02);
    a.tone("sawtooth", a.n(x.ch[(v.p1[s] ? s : s + v.r) % 4] + 12 * (s % 3 === 0 ? 1 : 0)), t, 0.13, x.brk ? 0.05 : 0.04, { lp: 480 + 1500 * open, env: 1.8, q: 5, bus: "wet", pan: s % 2 ? 0.3 : -0.3 });
    if (x.brk) return a.build(t, x);
    if (s % 4 === 0) a.kick(t, 0.8); else a.tone("sawtooth", a.n(x.c), t, 0.1, 0.2, { lp: 300, env: 2, q: 2, bus: "music" }); if (s % 4 === 2) a.hat(t, 0.055, 0.11); if (s === 4 || s === 12) a.clap(t, 0.11); if (x.E === 1 && s % 2 === 0) a.ride(t, 0.014);
  },
];
const PENT = [0, 3, 5, 7, 10];
export class Sound {
  constructor(ctx, stages) {
    this.c = ctx; this.st = stages; this.stage = 0; this.bpm = stages[0].bpm; this.step = 0; this.next = 0; this.timer = 0; this.loops = {}; this.src = null; this.off = 0; this.deg = 3; this.last = 0;
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    // Ausgang: Höhen etwas zurückgenommen, "door" ist der Tiefpass, mit dem die Musik wie hinter der Clubtür klingt
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -11; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.004; lim.release.value = 0.16; const vol = g(0.8, lim); lim.connect(ctx.destination);
    const soft = ctx.createBiquadFilter(); soft.type = "highshelf"; soft.frequency.value = 6500; soft.gain.value = -2; soft.connect(vol);
    this.door = ctx.createBiquadFilter(); this.door.type = "lowpass"; this.door.Q.value = 0.8; this.door.frequency.value = 18000; this.door.connect(soft); this.mix = g(1, this.door); this.fx = g(0.8, soft); this.duck = g(1, this.mix); this.drums = g(0.8, this.mix); this.music = g(2.1, this.duck);
    // Raum und Echo
    const len = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let k = 0; k < 2; k++) { const b = ir.getChannelData(k); let l = 0; for (let i = 0; i < len; i++) { l += ((Math.random() * 2 - 1) * (1 - i / len) ** 3.2 - l) * 0.35; b[i] = l; } }
    const rv = ctx.createConvolver(); rv.buffer = ir; this.room = g(0.5); this.room.connect(rv); rv.connect(this.duck);
    this.dl = ctx.createDelay(1); const fb = g(0.42), fl = ctx.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = 1300; fl.Q.value = 0.5; this.echo = g(0.5); this.echo.connect(this.dl); this.dl.connect(fl); fl.connect(fb); fb.connect(this.dl); fl.connect(this.duck); fl.connect(this.room);
    this.wet = g(1, this.music); this.wet.connect(this.echo); this.wet.connect(this.room); this.fxwet = g(1, this.fx); this.fxwet.connect(this.room);
    // Verzerrung, danach dunkel gefiltert, damit es drückt statt sägt
    const sh = ctx.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) cv[i] = Math.tanh((i / 255.5 - 1) * 3.2); sh.curve = cv; const dk = ctx.createBiquadFilter(); dk.type = "lowpass"; dk.frequency.value = 2600; this.drive = g(1, sh); sh.connect(dk); dk.connect(g(0.6, this.drums));
    const sd = ctx.createWaveShaper(); sd.curve = cv; const dl = ctx.createBiquadFilter(); dl.type = "lowpass"; dl.frequency.value = 190; this.dark = g(0.9, sd); sd.connect(dl); dl.connect(g(0.7, this.duck));
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const b = this.noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    this.fresh();
  }
  fresh() { this.key = pick([-3, -1, 0, 2, 4]); this.prog = pick(PROG); this.vary(true); }                 // neue Runde: andere Tonart, andere Akkorde
  vary(all) {                                                       // alle vier Takte: einige Muster austauschen
    const o = this.v || {}, n = (k, f) => (all || odds(0.55) ? f() : o[k]);
    this.v = { p1: n("p1", () => euclid(pick([5, 7, 9, 11]), pick([0, 2, 3, 5]))), p2: n("p2", () => euclid(pick([3, 5]), pick([1, 3, 6, 7]))), r: n("r", () => pick([0, 1, 2, 3])), rim: n("rim", () => pick([3, 7, 10, 13])),
      bass: n("bass", () => pick([[2, 6, 9, 14], [3, 6, 10, 14], [0, 3, 6, 11, 14], [2, 5, 10, 13]])), stab: n("stab", () => pick([[6], [3, 6], [7, 10], [3, 11], [10, 13], [2, 5, 8]])),
      mel: n("mel", () => { let d = pick([2, 3, 4]); const m = Array(16).fill(null); for (const s of pick([[0, 3, 6, 10], [2, 6, 9, 12], [0, 4, 7, 11, 14], [3, 6, 11]])) { m[s] = d; d = Math.max(0, Math.min(7, d + pick([-2, -1, 1, 1, 2]))); } return m; }) };
  }
  n(x) { return 43.65 * 2 ** ((x + this.key) / 12); }                 // Halbtöne über dem tiefen F
  scale(d) { return 36 + PENT[d % 5] + 12 * Math.floor(d / 5); }
  // ── Klänge
  tone(type, f, at, len, vol, { to, lp, env = 1, q = 1, bus = "music", atk = 0.004, pan = 0, det = 0 } = {}) {
    const c = this.c, g = c.createGain(), os = [0, det].slice(0, det ? 2 : 1).map((d) => { const o = c.createOscillator(); o.type = type; o.detune.value = d; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + Math.min(len * 0.6, 0.05 + len * 0.22)); o.start(at); o.stop(at + len + 0.03); return o; });
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + atk); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    let end = g; if (lp) { const l = c.createBiquadFilter(); l.type = "lowpass"; l.Q.value = q; l.frequency.setValueAtTime(lp * env, at); if (env !== 1) l.frequency.exponentialRampToValueAtTime(lp, at + len * 0.7); os.forEach((o) => o.connect(l)); l.connect(g); } else os.forEach((o) => o.connect(g));
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p; } end.connect(this[bus]);
  }
  hiss(at, len, vol, hz, { type = "highpass", to, bus = "drums", pan = 0, atk = 0.001 } = {}) {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(hz, at); if (to) f.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + atk); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f); f.connect(g); let end = g; if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = pan; g.connect(end); } end.connect(this[bus]); s.start(at, Math.random() * 0.8); s.stop(at + len + 0.02);
  }
  kick(t, v, hard) {
    this.tone("sine", hard ? 175 : 135, t, hard ? 0.26 : 0.27, v, { to: 45, atk: 0.002, bus: hard ? "drive" : "drums" }); this.hiss(t, 0.014, 0.16, 1800);
    const d = this.duck.gain; d.setValueAtTime(0.38, t); d.linearRampToValueAtTime(1, t + (60 / this.bpm) * 0.62);   // Musik macht der Kick Platz
  }
  hat(t, v, len) { this.hiss(t, len, v * 2.3 * rnd(0.85, 1.1), 7000, { pan: 0.12 }); }
  ride(t, v) { this.hiss(t, 0.16, v * 2.4, 5600, { type: "bandpass", pan: -0.25 }); }
  clap(t, v) { for (const d of [0, 0.011, 0.023]) this.hiss(t + d, d ? 0.13 : 0.02, v * (d ? 1.3 : 0.9), 1500, { type: "bandpass" }); this.hiss(t, 0.09, v * 0.5, 1700, { type: "bandpass", bus: "room" }); }
  tom(t, f, v, pan) { this.tone("sine", f * 1.5, t, 0.12, v * rnd(0.7, 1.1), { to: f, pan, bus: "wet" }); }
  chord(t, ch, len, v, lp, dark) { ch.forEach((n, i) => this.tone("sawtooth", this.n(n), t, len, v, { lp, env: 0.5 + (dark ? 1.2 : 0.9), q: 1.5, det: 9, pan: (i - 1.5) * 0.25, bus: "wet" })); }
  pad(t, x, v) { const l = (60 / this.bpm) * 4.2; x.ch.forEach((n, i) => this.tone("sawtooth", this.n(n), t, l, v, { lp: x.brk ? 1300 : 800, q: 0.7, det: 11, atk: l * 0.35, pan: (i - 1.5) * 0.4, bus: "wet" })); }
  build(t, x) {                                                     // letzte zwei Takte vor dem Drop: Rauschen steigt, Wirbel wird dichter
    if (x.up <= 0) return; const { s } = x; if (x.up < 0.02) this.hiss(t, (60 / this.bpm) * 7.6, 0.07, 500, { type: "bandpass", to: 5200, atk: (60 / this.bpm) * 7, bus: "wet" });
    if (x.up > 0.45 ? s % 2 === 0 : s % 4 === 0) this.hiss(t, 0.07, 0.03 + x.up * 0.07, 1400, { type: "bandpass" });
  }
  breather(t, x, hard) {                                            // Break: Kick weg, Akkord offen
    const { s, v } = x; if (s === 0) this.pad(t, x, hard ? 0.026 : 0.022); if (v.p1[s]) this.hat(t, 0.014, 0.03); if (has(v.stab, s)) this.chord(t, x.ch, 0.24, 0.035, 900 + x.up * 1800); if (s === 0) this.tone("sine", this.n(x.c + 12), t, 0.9, 0.16, { bus: "music" }); this.build(t, x);
  }
  crash(t, v) { this.hiss(t, 1.5, v, 4200, { bus: "wet" }); this.tone("sine", 85, t, 0.55, 0.3, { to: 36, bus: "drums" }); }
  // ── Ablauf
  play16(i, at) {
    const s = i % 16, bar = Math.floor(i / 16), p = bar % 16, brk = p >= 12, E = brk ? 0.4 : bar >= 16 || p >= 8 ? 1 : p >= 4 ? 0.8 : 0.55, c = this.prog[Math.floor(bar / 2) % 4]; if (s === 0 && bar && bar % 4 === 0) this.vary(); if (s === 0 && p === 0 && bar) this.crash(at, 0.06);
    const ch = QUAL[c].map((q) => { const n = c + q; return ((((n - 26) % 12) + 12) % 12) + 26; }), sx = 60 / this.bpm / 4;
    if (!brk && p % 4 === 3 && s >= 12 && this.v.r > 1) { if (s % 2 === 0 || this.v.r > 2) this.tom(at, 130 + (s - 12) * 26, 0.09, (s - 13.5) * 0.25); if (s === 12) this.kick(at, 0.6); return; }   // kleiner Übergang
    GENRE[this.stage](this, at + (s % 2 ? SWING[this.stage] * sx : 0), { s, bar, i, E, brk, up: p >= 14 ? (p - 14 + s / 16) / 2 + 0.001 : 0, c, ch, v: this.v });
  }
  async load() { for (let n = 0; n < this.st.length; n++) if (this.st[n].loop && !this.loops[n]) try { const r = await fetch(this.st[n].loop); if (r.ok) this.loops[n] = await new Promise((ok, no) => r.arrayBuffer().then((b) => this.c.decodeAudioData(b, ok, no))); if (n === this.stage && this.timer) this.set(n); } catch {} }
  set(n, hit) {
    this.stage = n; this.bpm = this.st[n].bpm; this.dl.delayTime.value = (60 / this.bpm) * 0.75; if (this.src) { this.src.stop(); this.src = null; }
    if (this.loops[n] && this.timer) { const s = (this.src = this.c.createBufferSource()); s.buffer = this.loops[n]; s.loop = true; s.connect(this.mix); s.start(); }
    if (hit) { this.step = 64 + (this.step % 16); this.vary(true); this.crash(this.now(), 0.08); }
  }
  ease(p, v, sec) { const t = this.c.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + sec); }
  start() {                                                         // die Tür geht auf
    this.stop(true); this.fresh(); this.step = 0; this.next = this.c.currentTime + 0.06; const f = this.door.frequency, t = this.c.currentTime; f.cancelScheduledValues(t); f.setValueAtTime(420, t); f.exponentialRampToValueAtTime(18000, t + 1.6); this.ease(this.mix.gain, 1, 0.08);
    this.timer = setInterval(() => { if (this.next < this.c.currentTime - 0.3) this.next = this.c.currentTime + 0.05; while (this.next < this.c.currentTime + 0.17) { if (!this.src) this.play16(this.step, this.next); this.step++; this.next += 60 / this.bpm / 4; } }, 40);
    this.set(this.stage);
  }
  stop(now) { clearTimeout(this.off); clearInterval(this.timer); this.timer = 0; if (this.src) { this.src.stop(); this.src = null; } if (!now) this.ease(this.mix.gain, 0, 0.12); }
  now() { return this.c.currentTime; }
  beat() { const p = this.step - (this.next - this.c.currentTime) / (60 / this.bpm / 4); return ((p / 4) % 1 + 1) % 1; }   // Bild läuft genau auf der Kick
  // ── Spiel
  land() {
    const t = this.now(); this.tone("sine", 165, t, 0.11, 0.17, { to: 66, bus: "fx" });
    if (t - this.last < 0.9 || odds(0.45)) return; this.last = t; this.deg = Math.max(0, Math.min(8, this.deg + pick([-2, -1, 1, 1, 2])));
    this.tone("triangle", this.n(this.scale(this.deg)), t, 0.32, 0.055, { lp: 1700, q: 1, pan: rnd(-0.4, 0.4), bus: "fxwet" });
  }
  boost() { const t = this.now(); this.hiss(t, 0.42, 0.09, 500, { type: "bandpass", to: 3800, atk: 0.12, bus: "fxwet" }); this.tone("sine", 130, t, 0.34, 0.14, { to: 390, bus: "fx" }); }
  shot() { const t = this.now(); this.tone("sine", 760, t, 0.06, 0.06, { to: 260, bus: "fx" }); this.hiss(t, 0.02, 0.04, 3000, { bus: "fx" }); }
  bell(t, n, v) { const f = this.n(n); this.tone("sine", f, t, 0.5, v, { bus: "fxwet" }); this.tone("sine", f * 2.76, t, 0.14, v * 0.25, { bus: "fxwet" }); }
  kill() { const t = this.now(); this.hiss(t, 0.14, 0.12, 900, { type: "bandpass", bus: "fx" }); this.tone("sine", 210, t, 0.18, 0.22, { to: 58, bus: "fx" }); this.bell(t + 0.03, 43, 0.05); }
  crack() { this.hiss(this.now(), 0.07, 0.1, 1500, { type: "bandpass", bus: "fx" }); }
  item(k) { this.bell(this.now(), 36 + [0, 3, 7, 10][k], 0.09); }
  j() { const t = this.now(); [36, 39, 43, 46, 48].forEach((n, i) => this.bell(t + i * 0.06, n, 0.08)); this.crash(t, 0.09); this.boost(); this.step = 128 + (this.step % 16); this.vary(true); }   // alles eingesammelt: direkt in den Drop
  pass() { const t = this.now(); this.bell(t, 43, 0.07); this.bell(t + 0.09, 48, 0.07); }
  fall() {                                                          // Tür zu: Musik läuft dumpf weiter und blendet nach zehn Sekunden aus
    const t = this.now(); this.tone("sine", 240, t, 0.55, 0.16, { to: 52, bus: "fx" }); if (!this.timer) return;
    const f = this.door.frequency; f.cancelScheduledValues(t); f.setValueAtTime(Math.min(f.value, 6000), t); f.exponentialRampToValueAtTime(300, t + 0.55); this.ease(this.mix.gain, 0.5, 0.6);
    clearTimeout(this.off); this.off = setTimeout(() => { this.ease(this.mix.gain, 0, 2.5); this.off = setTimeout(() => this.stop(), 2600); }, 9000);
  }
}
