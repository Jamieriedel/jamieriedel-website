/* ═══════════════════════════════════════════════
   PEAK TIME – das Spiel zum J-Icon.
   Die Figur springt von selbst, man lenkt nur nach links und rechts.
   Kippen, Finger oder Pfeiltasten. Kurz tippen = schießen.
   Mit der Höhe kommen neue Stufen: schmaler, weiter, beweglich, Störer, Laser.

   Wird erst geladen, wenn jemand spielt (import() in index.html).
   Aufbau: Game = Regeln ohne Bild · Sound (GENRE = Musik je Stufe) · Rangliste · open() = Bild und Bedienung.
   Bestenliste: server/peak-time. Ist der Server nicht erreichbar, zählt die Liste auf dem Gerät.
   Maße: Das Feld ist immer 400 breit, y zeigt nach oben, 10 Einheiten = 1 Punkt.
   ═══════════════════════════════════════════════ */
const COL = ["#FFB224", "#D3B386", "#F0563F", "#C8FF2E"];           // die vier Linien des J
const W0 = 400, G = 1700, JUMP = 880, BOOST = 1520, FLY = 1350;      // Sprunghöhe rund 228
const NEED = 2;                                                      // Teile pro Farbe bis zum fertigen J
/* Stufen: ab Punkten · Tempo der Musik · Anteil beweglich / einmalig / brüchig · Abstand Störer · Abstand Laser
   bg = Verlauf oben/unten · hue, hue2 = Licht · pal = Plattformen
   loop = eigene Musik statt der eingebauten, z. B. "sound/schranz.mp3" (sauber geschnittene Schleife, nur eigene oder lizenzierte Sounds) */
export const STAGES = [
  { at: 0, name: "Warm-up", bpm: 126, mov: 0, once: 0, crack: 0, foe: 0, laser: 0, bg: ["#04100F", "#0E4A41"], hue: "#5BF0C0", hue2: "#C8FF2E", pal: ["#C8FF2E", "#5BF0C0", "#F4F7E8"], loop: "" },
  { at: 300, name: "Groove", bpm: 132, mov: 0.22, once: 0, crack: 0.22, foe: 0, laser: 0, bg: ["#1A0708", "#93351A"], hue: "#FF7A3D", hue2: "#FFC24A", pal: ["#FFC24A", "#FF7F4D", "#FFEBC7"], loop: "" },
  { at: 800, name: "Bounce", bpm: 142, mov: 0.3, once: 0.12, crack: 0.28, foe: 1500, laser: 0, bg: ["#17061A", "#7A1B66"], hue: "#FF6FD0", hue2: "#FFB224", pal: ["#FF7AD4", "#FFC24A", "#FFE3F5"], loop: "" },
  { at: 1500, name: "Hard Techno", bpm: 148, mov: 0.36, once: 0.24, crack: 0.3, foe: 1150, laser: 2300, bg: ["#100304", "#6A0D14"], hue: "#FF5A3C", hue2: "#FFB38A", pal: ["#FFF1E6", "#FFB061", "#D9CFC6"], loop: "" },
  { at: 2500, name: "Schranz", bpm: 156, mov: 0.44, once: 0.34, crack: 0.32, foe: 850, laser: 1600, bg: ["#070420", "#33208C"], hue: "#8F7BFF", hue2: "#4DE3FF", pal: ["#4DE3FF", "#B0A0FF", "#EEEBFF"], loop: "" },
  { at: 4000, name: "Afterhour", bpm: 160, mov: 0.52, once: 0.44, crack: 0.34, foe: 640, laser: 1150, bg: ["#0A1E3F", "#D9688A"], hue: "#FFC59E", hue2: "#8FD6FF", pal: ["#FFE2A8", "#8FE0FF", "#FFFFFF"], loop: "" },
];
const BAD = "#FF2F55";                                              // Gefahr sieht in jeder Stufe gleich aus
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

/* ───────── Regeln ───────── */
export class Game {
  constructor(vh, on = {}, rnd = Math.random) {
    Object.assign(this, { vh, on, rnd, t: 0, cam: -120, maxY: 0, bonus: 0, stage: 0, fly: 0, js: 0, got: [0, 0, 0, 0], dead: 0, aim: 0, shift: 0, cool: 0, lands: 0, n: 0 });
    this.p = { x: 200, y: 0, vx: 0, vy: JUMP, sq: 0 };
    this.plats = [{ x: 200, y: 0, w: 460, k: 3, type: "floor", hit: 0 }];
    this.items = []; this.foes = []; this.lasers = []; this.shots = [];
    // Der Anfang ist fest: Man sieht sofort, dass es nach oben geht und man lenken muss
    [[300, 120], [120, 235], [270, 345]].forEach(([x, y], i) => this.plats.push({ x, y, w: 92, k: i, type: "solid", hit: 0 }));
    this.items.push({ x: 120, y: 290, k: 0 }); this.genY = 345; this.lastFoe = 0; this.lastLaser = 0; this.gen();
  }
  r(a, b) { return a + this.rnd() * (b - a); }
  get score() { return Math.floor(this.maxY / 10) + this.bonus; }
  gen() {
    while (this.genY < this.cam + this.vh + 260) {
      const y0 = this.genY, d = clamp(y0 / 42000, 0, 1), s = STAGES[this.stageAt(y0 / 10)], w = lerp(86, 54, Math.sqrt(d));
      this.genY += this.r(lerp(62, 112, d), lerp(112, 192, Math.sqrt(d)));
      const y = this.genY, x = this.r(w / 2 + 6, W0 - w / 2 - 6), q = this.rnd(), pl = { x, y, w, k: this.n++ % 4, type: "solid", hit: 0 };
      if (q < s.mov) Object.assign(pl, { type: "move", cx: 200, amp: 200 - w / 2 - 6, sp: this.r(0.55, 0.8) + d * 0.7, ph: this.r(0, 6.28) });
      else if (q < s.mov + s.once) pl.type = "once";
      if (pl.type === "solid" && this.rnd() < 0.085) pl.amp0 = this.r(-w / 2 + 16, w / 2 - 16);       // Box zum Abheben
      this.plats.push(pl);
      if (this.rnd() < s.crack) this.plats.push({ x: this.r(40, 360), y: y - this.r(28, 52), w, k: 0, type: "crack", hit: 0 });
      if (this.rnd() < 0.34 && pl.amp0 === undefined) { const low = Math.min(...this.got), k = [0, 1, 2, 3].filter((i) => this.got[i] <= low || this.rnd() < 0.25); this.items.push({ x: pl.type === "move" ? this.r(60, 340) : x, y: y + this.r(52, 78), k: k[Math.floor(this.rnd() * k.length)] }); }
      if (s.foe && y - this.lastFoe > s.foe * this.r(0.8, 1.25)) { this.lastFoe = y; const fx = x > 200 ? this.r(50, 130) : this.r(270, 350); this.foes.push({ x: fx, cx: fx, y: y + 62, r: 19, amp: 24 + 46 * d, sp: 1.3 + d, ph: this.r(0, 6.28) }); }
      else if (s.laser && y - this.lastLaser > s.laser * this.r(0.85, 1.2)) { this.lastLaser = y; this.lasers.push({ y: y + 70, ph: this.r(0, 2), sp: 0.5 + d * 0.22 }); pl.type = "solid"; pl.x = clamp(pl.x, 60, 340); }
    }
  }
  stageAt(p) { let i = 0; while (STAGES[i + 1] && p >= STAGES[i + 1].at) i++; return i; }
  emit(n, ...a) { this.on[n] && this.on[n](...a); }
  shoot() { if (this.dead || this.cool > 0 || this.fly > 0) return false; this.cool = 0.16; this.shots.push({ x: this.p.x, y: this.p.y + 44 }); this.emit("shot"); return true; }
  // Laser: Phase 0–2, je Hälfte erst Warnung, dann Strahl. Eine Seite ist immer frei
  beam(l) { const f = (this.t * l.sp + l.ph) % 2, side = f < 1 ? 0 : 1, u = f % 1; return { side, on: u > 0.34 }; }
  die(why) { if (this.dead) return; this.dead = 0.0001; if (why !== "fall") this.p.vy = 420; this.emit("dead", why); }
  step(dt) {
    const p = this.p;
    if (this.dead) { this.dead += dt; p.vy -= G * dt; p.y += p.vy * dt; return; }
    dt *= Math.min(1.24, 1 + this.stage * 0.045); this.t += dt; this.cool -= dt;
    p.vx += (this.aim - p.vx) * Math.min(1, dt * 13); const mv = this.shift * Math.min(1, dt * 26); this.shift -= mv; p.x += p.vx * dt + mv; p.run = p.vx + mv / dt;
    if (p.x < -16) { p.x += W0 + 32; p.wrap = true; } else if (p.x > W0 + 16) { p.x -= W0 + 32; p.wrap = true; }
    if (this.fly > 0) { this.fly -= dt; p.vy = FLY; if (this.fly <= 0) p.vy = 820; } else p.vy -= G * dt;
    const y0 = p.y; p.y += p.vy * dt; p.sq = Math.max(0, p.sq - dt * 5);
    for (const q of this.plats) { if (q.type === "move") q.x = q.cx + Math.sin(this.t * q.sp + q.ph) * q.amp; q.hit = Math.max(0, q.hit - dt * 3.4); if (q.fall !== undefined) q.fall += dt; }
    if (p.vy < 0) {
      let best = null;
      for (const q of this.plats) if (q.fall === undefined && y0 >= q.y && p.y <= q.y && Math.abs(p.x - q.x) < q.w / 2 + 12) {
        if (q.type === "crack") { q.fall = 0; this.emit("crack", q); } else if (!best || q.y > best.y) best = q;
      }
      if (best) {
        p.y = best.y; p.sq = 1; best.hit = 1; this.lands++; const up = best.amp0 !== undefined && Math.abs(p.x - best.x - best.amp0) < 27;
        p.vy = up ? BOOST : JUMP; if (best.type === "once") best.fall = 0; this.emit(up ? "boost" : "land", best);
      }
    }
    const mid = p.y + 23;
    for (const i of this.items) if (!i.x0 && Math.abs(i.x - p.x) < 29 && Math.abs(i.y - mid) < 38) {
      i.x0 = 1; this.bonus += 10; if (this.got[i.k] < NEED) this.got[i.k]++; this.emit("item", i);
      if (this.got.every((g) => g >= NEED)) { this.js++; this.bonus += 100; this.got = [0, 0, 0, 0]; this.fly = 1.7; this.emit("j"); }
    }
    for (const f of this.foes) {
      f.x = f.cx + Math.sin(this.t * f.sp + f.ph) * f.amp; if (f.off) continue;
      for (const b of this.shots) if (!b.off && !f.off && Math.abs(b.x - f.x) < f.r + 7 && Math.abs(b.y - f.y) < f.r + 14) { b.off = f.off = 1; this.bonus += 25; this.emit("kill", f); }
      if (f.off || Math.abs(f.x - p.x) > f.r + 11 || Math.abs(f.y - mid) > f.r + 20) continue;
      if (this.fly > 0) { f.off = 1; this.emit("kill", f); } else if (p.vy < 0 && y0 > f.y + 2) { f.off = 1; this.bonus += 25; p.vy = JUMP * 1.12; p.sq = 1; this.emit("kill", f); } else return this.die("foe");
    }
    if (this.fly <= 0) for (const l of this.lasers) { const b = this.beam(l); if (b.on && Math.abs(l.y - mid) < 21 && (b.side ? p.x > 214 : p.x < 186)) return this.die("laser"); }
    for (const b of this.shots) b.y += 980 * dt;
    if (p.y > this.maxY) this.maxY = p.y;
    this.cam = Math.max(this.cam, p.y - this.vh * 0.47);
    const st = this.stageAt(this.maxY / 10); if (st !== this.stage) { this.stage = st; this.emit("stage", st); }
    if (p.y < this.cam - 50) return this.die("fall");
    this.gen(); const lo = this.cam - 60;
    this.plats = this.plats.filter((q) => q.y > lo && !(q.fall > 0.7));
    this.items = this.items.filter((i) => i.y > lo && !i.x0); this.foes = this.foes.filter((f) => f.y > lo && !f.off); this.lasers = this.lasers.filter((l) => l.y > lo); this.shots = this.shots.filter((b) => !b.off && b.y < this.cam + this.vh + 40);
  }
}

/* ───────── Musik: alles im Browser erzeugt, keine Samples, keine fremden Rechte ─────────
   Jede Stufe hat ihr eigenes Muster. a = Sound, s = Sechzehntel 0–15, b = Takt 0–3, t = Zeit, i = laufende Sechzehntel */
const F = 43.65, ROOT = [F, F, F * 1.189, F * 0.891];
const GENRE = [
  (a, s, b, t) => {                                                 // Warm-up: tief und reduziert
    if (s % 4 === 0) a.kick(t, 0.72); if (s % 4 === 2) a.hiss(t, 0.09, 0.07, 8000); if ([3, 6, 11, 14].includes(s)) a.tone("triangle", ROOT[b], t, 0.17, 0.5, { lp: 240 });
    if ((b % 2 === 0 && s === 6) || (b === 3 && s === 10)) for (const f of [174.6, 207.7, 261.6, 311.1]) a.tone("sawtooth", f, t, 0.26, 0.05, { lp: 1000, to: f, bus: "echo" }); if (s === 12) a.tone("sine", 820, t, 0.05, 0.12);
  },
  (a, s, b, t) => {                                                 // Groove: rollender Bass, Percussion
    if (s % 4 === 0) a.kick(t, 0.8); a.hiss(t, 0.035, [0.05, 0.03, 0.1, 0.04][s % 4], 8500); if (s === 4 || s === 12) a.hiss(t, 0.14, 0.2, 1500);
    if (s % 4) a.tone("sawtooth", ROOT[b], t, 0.1, 0.34, { lp: 320 }); const c = { 2: 220, 5: 180, 7: 262, 10: 220, 13: 294, 15: 180 }[s]; if (c) a.tone("sine", c * 1.5, t, 0.11, 0.2, { to: c });
  },
  (a, s, b, t) => {                                                 // Bounce: federnder Offbeat-Bass
    if (s % 4 === 0) a.kick(t, 0.85); if (s === 4 || s === 12) a.hiss(t, 0.13, 0.22, 1700);
    if (s % 4 === 2) { const f = ROOT[b] * (s === 14 ? 3 : 2); a.tone("sine", f * 5, t, 0.15, 0.42, { to: f }); a.tone("triangle", f, t, 0.13, 0.25); a.hiss(t, 0.09, 0.12, 7500); }
    if (b % 2 && [0, 3, 6, 11].includes(s)) a.tone("square", [523.3, 622.3, 698.5, 622.3][[0, 3, 6, 11].indexOf(s)], t, 0.11, 0.06, { lp: 2600, bus: "echo" }); if (b === 3 && s > 11) a.hiss(t, 0.06, 0.09 + (s - 12) * 0.03, 2200);
  },
  (a, s, b, t) => {                                                 // Hard Techno: verzerrte Kick, Rumble
    if (s % 4 === 0) a.kick(t, 1, 1); else a.tone("sine", F * 1.06, t, 0.1, 0.5, { to: F * 0.8, bus: "drive" }); if (s % 4 === 2) a.hiss(t, 0.12, 0.12, 6200); if (s === 4 || s === 12) a.hiss(t, 0.18, 0.26, 1200);
    if (b === 3 && [0, 3, 6, 8, 11, 14].includes(s)) a.tone("sawtooth", 349.2, t, 0.13, 0.12, { to: s > 7 ? 415 : 370, lp: 2300, q: 11, bus: "echo" });
  },
  (a, s, b, t) => {                                                 // Schranz: Loops, Blech, kein Atemholen
    if (s % 4 === 0) a.kick(t, 1, 1); a.tone("sine", [110, 98, 131, 98, 110, 147, 98, 131][s % 8] * 1.25, t, 0.07, 0.26, { to: 82, bus: "drive" }); a.hiss(t, 0.05, [0.06, 0.05, 0.15, 0.08][s % 4], 5200);
    if ([3, 11, 14].includes(s)) for (const f of [1480, 2217]) a.tone("square", f, t, 0.045, 0.05); if (s === 4 || s === 12 || (b % 2 && s === 15)) a.hiss(t, 0.12, 0.26, 1500);
  },
  (a, s, b, t, i) => {                                              // Afterhour: hypnotisch, Acid-Linie, Morgenlicht
    if (s % 4 === 0) a.kick(t, 0.82); if (s % 4 === 2) { a.tone("sawtooth", ROOT[b], t, 0.13, 0.4, { lp: 420 }); a.hiss(t, 0.1, 0.1, 7800); } if (s === 4 || s === 12) a.hiss(t, 0.12, 0.13, 2000);
    a.tone("sawtooth", [174.6, 207.7, 261.6, 174.6, 349.2, 261.6, 207.7, 311.1][i % 8], t, 0.12, 0.09, { lp: 500 + 1500 * (0.5 + 0.5 * Math.sin((i / 128) * 6.283)), q: 13, bus: "echo" });
    if (i % 32 === 0) for (const f of [349.2, 415.3, 523.3, 622.3]) a.tone("triangle", f, t, 3.1, 0.05, { atk: 0.9 });
  },
];
const HOOK = [0, 2, 4, 3, 5, 4, 2, 1], SCALE = [349.2, 415.3, 466.2, 523.3, 622.3, 698.5];   // Töne der Sprünge, passen immer zur Musik
export class Sound {
  constructor(ctx) {
    this.c = ctx; this.stage = 0; this.bpm = 126; this.step = 0; this.next = 0; this.timer = 0; this.hop = 0; this.loops = {}; this.src = null;
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; }, comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.out = g(0.62); this.out.connect(comp); comp.connect(ctx.destination);
    const sh = ctx.createWaveShaper(), n = 512, cv = new Float32Array(n); for (let i = 0; i < n; i++) cv[i] = Math.tanh(((i / (n - 1)) * 2 - 1) * 5); sh.curve = cv; const dg = g(0.52); this.drive = g(1); this.drive.connect(sh); sh.connect(dg); dg.connect(this.out);
    const dl = ctx.createDelay(1), fb = g(0.36), wet = g(0.45); dl.delayTime.value = 0.3; this.dl = dl; this.echo = g(1); this.echo.connect(this.out); this.echo.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const b = this.noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
  }
  tone(type, f, at, len, vol, { to, lp, q = 5, bus, atk = 0.004 } = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + Math.min(len * 0.6, 0.09 + len * 0.2));
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + atk); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    let last = o; if (lp) { const l = c.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = lp; l.Q.value = q; o.connect(l); last = l; }
    last.connect(g); g.connect(bus ? this[bus] : this.out); o.start(at); o.stop(at + len + 0.02);
  }
  hiss(at, len, vol, hp) {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = "highpass"; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f); f.connect(g); g.connect(this.out); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02);
  }
  kick(at, vol, hard) { this.tone("sine", hard ? 190 : 150, at, hard ? 0.27 : 0.25, vol, { to: 43, bus: hard ? "drive" : undefined }); if (hard) this.hiss(at, 0.02, 0.25, 3000); }
  play16(i, at) { GENRE[this.stage](this, i % 16, Math.floor(i / 16) % 4, at, i); }
  async load() { for (let n = 0; n < STAGES.length; n++) if (STAGES[n].loop && !this.loops[n]) try { const r = await fetch(STAGES[n].loop); if (r.ok) this.loops[n] = await new Promise((ok, no) => r.arrayBuffer().then((b) => this.c.decodeAudioData(b, ok, no))); if (n === this.stage && this.timer) this.set(n); } catch {} }
  set(n, hit) {
    this.stage = n; this.bpm = STAGES[n].bpm; this.dl.delayTime.value = (60 / this.bpm) * 0.75; if (this.src) { this.src.stop(); this.src = null; }
    if (this.loops[n] && this.timer) { const s = (this.src = this.c.createBufferSource()); s.buffer = this.loops[n]; s.loop = true; s.connect(this.out); s.start(); }
    if (hit) { this.hiss(this.now(), 1.3, 0.2, 3200); this.tone("sine", 90, this.now(), 0.7, 0.5, { to: 30 }); }
  }
  start() {
    this.stop(); this.step = 0; this.next = this.c.currentTime + 0.06;
    this.timer = setInterval(() => { if (this.next < this.c.currentTime - 0.3) this.next = this.c.currentTime + 0.05; while (this.next < this.c.currentTime + 0.14) { if (!this.src) this.play16(this.step, this.next); this.step++; this.next += 60 / this.bpm / 4; } }, 40);
    this.set(this.stage);
  }
  stop() { clearInterval(this.timer); this.timer = 0; if (this.src) { this.src.stop(); this.src = null; } }
  now() { return this.c.currentTime; }
  // Jeder Sprung spielt den nächsten Ton einer kleinen Melodie, der Klang wechselt mit dem Genre
  land() {
    const f = SCALE[HOOK[this.hop++ % 8]], t = this.now(), n = this.stage;
    if (n === 0) this.tone("sine", f, t, 0.3, 0.2, { bus: "echo" }); else if (n === 1) this.tone("sine", f * 1.5, t, 0.13, 0.3, { to: f * 0.75 }); else if (n === 2) this.tone("sine", f * 2.5, t, 0.16, 0.34, { to: f / 2 });
    else if (n === 3) this.tone("sawtooth", f, t, 0.12, 0.16, { to: f / 2, lp: 2000, bus: "drive" }); else if (n === 4) { this.tone("square", f * 2, t, 0.07, 0.1); this.tone("square", f * 3.01, t, 0.05, 0.07); } else this.tone("triangle", f * 2, t, 0.34, 0.18, { bus: "echo" });
  }
  boost() { this.tone("sawtooth", 110, this.now(), 0.5, 0.2, { to: 880, lp: 1600 }); this.hiss(this.now(), 0.35, 0.14, 2500); }
  shot() { this.tone("square", 1200, this.now(), 0.08, 0.08, { to: 500 }); }
  kill() { this.hiss(this.now(), 0.16, 0.25, 1200); this.tone("square", 220, this.now(), 0.14, 0.12, { to: 60 }); }
  crack() { this.hiss(this.now(), 0.08, 0.22, 2600); }
  item(k) { this.tone("triangle", [698.5, 830.6, 1046.5, 1244.5][k], this.now(), 0.24, 0.24, { bus: "echo" }); }
  j() { const t = this.now(); [523.3, 698.5, 830.6, 1046.5, 1397].forEach((f, i) => this.tone("triangle", f, t + i * 0.07, 0.5, 0.22, { bus: "echo" })); this.boost(); }
  pass() { const t = this.now(); [698.5, 1046.5].forEach((f, i) => this.tone("square", f, t + i * 0.08, 0.12, 0.08, { lp: 3000 })); }
  fall() { this.stop(); this.tone("sawtooth", 330, this.now(), 0.7, 0.24, { to: 40, lp: 900 }); }
}

const TXT = {
  de: {
    how: "Spring so hoch du kannst.", tilt: "Mit Kippen spielen", drag: "Mit dem Finger spielen", go: "Los geht's", again: "Nochmal", share: "Teilen", best: "Bestwert", fresh: "Neuer Bestwert",
    hTilt: "Kipp dein Handy", hDrag: "Zieh nach links und rechts", hKeys: "Pfeiltasten oder Maus", hShot: "Tippen schießt", hShotK: "Leertaste oder Klick schießt", until: "bis",
    pause: "Pause", cont: "Weiter", close: "Schließen", sound: "Ton", save1: "Lust auf mehr?", save2: "Leg das J auf deinen Homebildschirm.", saveBtn: "Speichern", noTilt: "Kippen geht hier nicht. Nimm den Finger.",
    toTilt: "Lieber kippen", toDrag: "Lieber mit dem Finger",
    board: "Bestenliste", you: "Dein Gamertag", keep: "Speichern", change: "ändern", as: "Gespeichert", rank: (r, t) => `Platz ${r} von ${t}`, taken: "Der Name ist schon vergeben.", badName: "2 bis 20 Zeichen, bitte ein netter Name.", who: "Wer hat gespielt?", plays: "Wer spielt?", other: "Neuer Name", slow: "Kurz warten, dann nochmal.", local: "Zurzeit nur auf diesem Gerät.", all: "Name und Punkte sind für alle sichtbar.", none: "Noch niemand hier. Mach den Anfang.", del: "Eintrag löschen", delSure: "Wirklich löschen?", backBtn: "Zurück", past: (n) => `An ${n} vorbei`, msg: (n) => `${n} Punkte bei „Peak Time“. Kommst du höher?`, copied: "Link kopiert",
  },
  en: {
    how: "Jump as high as you can.", tilt: "Play by tilting", drag: "Play with your finger", go: "Let's go", again: "Again", share: "Share", best: "Best", fresh: "New best",
    hTilt: "Tilt your phone", hDrag: "Slide left and right", hKeys: "Arrow keys or mouse", hShot: "Tap to shoot", hShotK: "Space or click to shoot", until: "up to",
    pause: "Paused", cont: "Continue", close: "Close", sound: "Sound", save1: "Want more?", save2: "Put the J on your home screen.", saveBtn: "Save", noTilt: "Tilting doesn't work here. Use your finger.",
    toTilt: "Tilt instead", toDrag: "Use finger instead",
    board: "Leaderboard", you: "Your gamertag", keep: "Save", change: "change", as: "Saved", rank: (r, t) => `Rank ${r} of ${t}`, taken: "That name is already taken.", badName: "2 to 20 characters, keep it nice.", who: "Who played?", plays: "Who is playing?", other: "New name", slow: "Wait a moment, then try again.", local: "Only on this device for now.", all: "Names and scores are visible to everyone.", none: "Nobody here yet. Be the first.", del: "Delete entry", delSure: "Really delete?", backBtn: "Back", past: (n) => `You passed ${n}`, msg: (n) => `${n} points in “Peak Time”. Can you get higher?`, copied: "Link copied",
  },
};
const CSS = `
.sp{position:fixed;inset:0 0 calc(-1*var(--gap,0px));z-index:35;background:#0B0A09;color:#F1ECE4;font-family:var(--sans);opacity:0;transition:opacity .3s;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}
.sp.on{opacity:1}
.sp canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sp-top{position:absolute;inset:calc(env(safe-area-inset-top) + 14px) 18px auto;display:flex;align-items:center;justify-content:space-between;pointer-events:none}
.sp-n{font-size:30px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums;min-width:96px;transition:opacity .25s}
.sp-b{display:flex;gap:8px;pointer-events:auto}
.sp-b button{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgba(241,236,228,.1)}
.sp-b svg{width:20px;height:20px}
.sp-say{position:absolute;left:0;right:0;top:24%;text-align:center;font-weight:700;font-size:clamp(38px,11vw,56px);letter-spacing:-.04em;line-height:1;opacity:0;pointer-events:none;text-shadow:0 2px 30px #0B0A09}
.sp-say.sm{top:auto;bottom:47%;left:50%;right:auto;width:max-content;max-width:88vw;translate:-50% 0;padding:11px 18px;border-radius:999px;background:#F1ECE4;color:#0B0A09;font:500 15px/1.3 var(--sans);letter-spacing:0;text-shadow:none}
.sp-say.go{animation:spsay 1.5s ease-out}
.sp-say.sm.go{animation-duration:2.6s}
@keyframes spsay{0%{opacity:0;transform:scale(.86)}14%{opacity:1;transform:none}72%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-14px)}}
.sp-tip{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 26px + var(--gap,0px));display:grid;justify-items:center;gap:10px;pointer-events:none;opacity:0;transition:opacity .3s;font-size:19px;font-weight:500;letter-spacing:-.01em}
.sp-tip.on{opacity:1}
.sp-tip span{padding:7px 14px;border-radius:999px;background:rgba(11,10,9,.78)}
.sp-tip svg{width:150px;height:62px;overflow:visible}
.sp-tip .rock{transform-box:fill-box;transform-origin:50% 60%;animation:sprock 1.7s ease-in-out infinite}
.sp-tip .slide{animation:spslide 1.7s ease-in-out infinite}
@keyframes sprock{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}
@keyframes spslide{0%,100%{transform:translateX(-34px)}50%{transform:translateX(34px)}}
.sp-p{position:absolute;inset:auto 0 0;max-width:460px;margin:0 auto;padding:0 22px calc(env(safe-area-inset-bottom) + 24px + var(--gap,0px));text-align:center;transition:opacity .3s,transform .45s var(--ease)}
.sp-p[data-off]{opacity:0;transform:translateY(24px);pointer-events:none;visibility:hidden;transition:opacity .2s,transform .2s,visibility 0s .2s}
.sp-p h2{font-weight:500;font-size:clamp(42px,12vw,56px);letter-spacing:-.035em;line-height:1}
.sp-p h2 em{font-family:var(--serif);font-weight:400;letter-spacing:-.01em}
.sp-p .big{font-size:clamp(64px,20vw,88px);font-weight:500;letter-spacing:-.05em;line-height:.95;font-variant-numeric:tabular-nums}
.sp-p p{font-size:16.5px;line-height:1.5;opacity:.82;margin:10px auto 0}
.sp-p .meta{font-size:14.5px;margin-top:8px;opacity:.78}
.sp-p .meta b{color:#C8FF2E;font-weight:500}
.sp-row{display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:20px}
.sp-row.st{grid-template-columns:1fr}
.sp-row button{height:54px;border-radius:18px;font-size:16.5px;font-weight:500;padding:0 22px;display:flex;align-items:center;justify-content:center;gap:11px}
.sp-row button svg{width:22px;height:22px}
.sp-row .m{background:#F1ECE4;color:#0B0A09}
.sp-row .s{box-shadow:inset 0 0 0 1px rgba(241,236,228,.24)}
.sp-row .m:only-child{grid-column:1/-1}
.sp-row button:active,.sp-save:active{opacity:.8}
.sp-alt{height:42px;margin-top:4px;padding:0 12px;font-size:14px;opacity:.78;text-decoration:underline;text-underline-offset:4px;text-decoration-color:rgba(241,236,228,.35)}
.sp-save{width:100%;display:grid;grid-template-columns:46px 1fr auto;gap:13px;align-items:center;text-align:left;margin-top:10px;padding:12px 14px 12px 12px;border-radius:20px;background:rgba(241,236,228,.07);box-shadow:inset 0 0 0 1px rgba(241,236,228,.1)}
.sp-save img{width:46px;height:46px;border-radius:11px;display:block}
.sp-save b{display:block;font-size:15px;font-weight:500}
.sp-save small{display:block;font-size:12.5px;line-height:1.35;opacity:.7;margin-top:2px}
.sp-save i{font-style:normal;font-size:13.5px;font-weight:500;color:#C8FF2E}
@media (max-height:620px){.sp-row{margin-top:14px}.sp-row button{height:50px}.sp-p .big{font-size:60px}.sp-p .meta{margin-top:4px}.sp-over .sp-alt,.sp-over .sp-near{display:none}}
.sp-p{bottom:var(--kb,0px)}
.sp-row.o{grid-template-columns:1fr 54px 54px}.sp-row.o .s{padding:0}
.sp-form{display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:14px}
.sp-form input{min-width:0;height:50px;border:0;border-radius:16px;padding:0 16px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);color:#fff;font:500 17px var(--sans);-webkit-user-select:text;user-select:text;touch-action:manipulation}
.sp-form input::placeholder{color:rgba(255,255,255,.62)}
.sp-form button{height:50px;padding:0 20px;border-radius:16px;font-size:16px;font-weight:500;background:#C8FF2E;color:#0B0A09}
.sp-form button:disabled{opacity:.5}
.sp-err{min-height:20px;font-size:13.5px!important;margin-top:7px!important;opacity:1!important;color:#FFB3C0}
.sp-err:empty{display:none}
.sp-as{font-size:14.5px!important;margin-top:12px!important;opacity:1!important}.sp-as b{font-weight:500;color:#C8FF2E}
.sp-as button{padding:8px 6px;margin:-8px 0;font-size:14.5px;text-decoration:underline;text-underline-offset:3px;opacity:.75}
.sp-list{display:grid;gap:3px;text-align:left}
.sp-near{margin-top:10px}
.sp-tags{display:flex;gap:7px;margin:14px -24px 0;padding:0 24px;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;overscroll-behavior:contain}.sp-tags::-webkit-scrollbar{display:none}
.sp-tags::before,.sp-tags::after{content:"";margin:auto}
.sp-tags button{flex:none;max-width:220px;height:44px;padding:0 16px;border-radius:999px;font-size:15.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}
.sp-tags [aria-pressed=true]{background:#C8FF2E;color:#0B0A09;box-shadow:none}
.sp-tags .new{background:none}
.sp-list div{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:8px;height:36px;padding:0 14px 0 12px;border-radius:11px;font-size:15.5px;background:rgba(255,255,255,.05);font-variant-numeric:tabular-nums}
.sp-list div>span:first-child{opacity:.6;font-size:14px}
.sp-list b{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sp-list .me{background:#C8FF2E;color:#0B0A09}.sp-list .me>span:first-child{opacity:.75}
.sp-board{position:absolute;inset:0;z-index:2;display:grid;grid-template-rows:auto 1fr auto;padding:calc(env(safe-area-inset-top) + 18px) 20px calc(env(safe-area-inset-bottom) + 18px + var(--gap,0px));background:rgba(11,10,9,.94);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.sp-board>*{width:100%;max-width:460px;margin:0 auto}
.sp-board h2{font-weight:500;font-size:34px;letter-spacing:-.03em;margin-bottom:16px}
.sp-board .sp-list{overflow-y:auto;align-content:start;touch-action:pan-y;overscroll-behavior:contain;gap:4px}
.sp-board .sp-list div{height:44px;grid-template-columns:34px 1fr auto auto}
.sp-board .sp-list i{font-style:normal;font-size:12.5px;opacity:.62}
.sp-board p{font-size:13.5px;opacity:.7;margin:12px auto 0;text-align:center}
.sp-board footer{display:grid;gap:4px;justify-items:center}
.sp-board footer .sp-row{width:100%;margin-top:12px}
`;
const svg = (box, w, body) => `<svg viewBox="0 0 ${box}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const IC = {
  tilt: svg("24 24", 1.8, '<rect x="8" y="4" width="9" height="16" rx="2.2" transform="rotate(18 12 12)"/><path d="M4.500 8.500a9 9 0 0 0-.6 6M20 9.500a9 9 0 0 1 0 5.500"/>'),
  list: svg("24 24", 1.8, '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4V7a3 3 0 0 0 3 3M17 5.500h3V7a3 3 0 0 1-3 3M12 14v3.500M8.500 20h7M9.500 20c0-1.500 1-2.500 2.500-2.500s2.500 1 2.500 2.500"/>'),
  share: svg("24 24", 1.8, '<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11.500H5v9h14v-9h-1"/>'),
  drag: svg("24 24", 1.8, '<circle cx="12" cy="12" r="3.2"/><path d="M6.500 8.500L3 12l3.500 3.500M17.500 8.500L21 12l-3.500 3.500"/>'),
};
const HINT = {
  tilt: svg("150 62", 2.6, '<g class="rock"><rect x="59" y="4" width="32" height="54" rx="7" fill="#0B0A09"/><path d="M71 51h8"/></g><path d="M36 20l-10 11 10 11M114 20l10 11-10 11" stroke="#C8FF2E"/>'),
  drag: svg("150 62", 2.6, '<path d="M41 31h68" stroke-dasharray="1 9" opacity=".7"/><g class="slide"><circle cx="75" cy="31" r="15" fill="#F1ECE4" fill-opacity=".22"/><circle cx="75" cy="31" r="6" fill="#F1ECE4"/></g><path d="M22 20l-10 11 10 11M128 20l10 11-10 11" stroke="#C8FF2E"/>'),
  keys: svg("150 62", 2.6, '<rect x="24" y="10" width="44" height="42" rx="10" fill="#0B0A09"/><rect x="82" y="10" width="44" height="42" rx="10" fill="#0B0A09"/><path d="M50 22l-9 9 9 9M100 22l9 9-9 9" stroke="#C8FF2E"/>'),
};

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
export const best = () => +store.get("jr-peak") || 0;

/* ───────── Rangliste: Name ohne Konto, ein zufälliger Schlüssel auf dem Gerät beweist, dass er dir gehört ───────── */
const API = globalThis.__peakApi || "https://peak-time.jamie-lee-riedel.workers.dev";
const fold = (n) => String(n).normalize("NFKC").toLowerCase().replace(/[ ._-]/g, ""), esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const J = (k, d) => { try { return JSON.parse(store.get(k)) || d; } catch { return d; } };
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,18}[\p{L}\p{N}.]$/u;                 // 2 bis 20 Zeichen, gleich wie im Server
const Rank = {
  q: Promise.resolve(), name: "", net: null,                                              // net = letzte Antwort des Servers, null = nicht erreichbar
  init() {                                                          // Spieler dieses Geräts kommen auf dem iPhone über die Startadresse in die gespeicherte App
    const q = new URLSearchParams(window.__start || ""); this.name = store.get("jr-peak-name") || ""; if (this.name || this.mine().length) return;
    let l = []; try { l = JSON.parse(q.get("pp")) || []; } catch {} if (!Array.isArray(l)) l = []; if (!l.length && q.get("pn")) l = [[q.get("pn"), q.get("pk"), 0, 0, 0]];
    l = l.filter((e) => Array.isArray(e) && NAME.test(e[0]) && /^[\w-]{16,64}$/.test(e[1] || "")).slice(0, 8); if (!l.length) return;
    this.name = l[0][0]; store.set("jr-peak-name", this.name); store.set("jr-peak-keys", JSON.stringify(Object.fromEntries(l.map((e) => [fold(e[0]), e[1]]))));
    store.set("jr-peak-list", JSON.stringify(l.filter((e) => e[2] > 0).map(([n, , s, st, d]) => ({ n, s: s | 0, st: st | 0, d: +d || 1 }))));
  },
  names() { const l = this.mine().map((e) => e.n); if (this.name && !l.some((n) => fold(n) === fold(this.name))) l.push(this.name); return l.sort((a, b) => a.localeCompare(b)); },   // alle Spieler auf diesem Gerät
  use(n) { this.name = n; store.set("jr-peak-name", n); },
  pack() { const f = fold(this.name); return JSON.stringify(this.names().sort((a, b) => (fold(b) === f) - (fold(a) === f)).slice(0, 8).map((n) => { const e = this.find(n) || {}; return [n, this.key(n), e.s | 0, e.st | 0, e.d | 0]; })); },
  find(n) { return this.mine().find((e) => fold(e.n) === fold(n)); },
  key(n) { const all = J("jr-peak-keys", {}), f = fold(n); if (!all[f]) { all[f] = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => "abcdefghijkmnpqrstuvwxyz23456789_-"[b % 34]).join(""); store.set("jr-peak-keys", JSON.stringify(all)); } return all[f]; },
  mine() { return J("jr-peak-list", []).filter((e) => e && e.n && e.s > 0); },
  keep(e) { const l = this.mine(), o = l.find((q) => fold(q.n) === fold(e.n)); if (o) { if (e.s >= o.s) { delete o.o; Object.assign(o, e); } } else l.push({ ...e }); store.set("jr-peak-list", JSON.stringify(l.sort((a, b) => b.s - a.s).slice(0, 30))); },
  drop(n) { store.set("jr-peak-list", JSON.stringify(this.mine().filter((e) => fold(e.n) !== fold(n)))); },
  async ask(path, body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
    try { const r = await fetch(API + path, { signal: c.signal, ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }), d = await r.json(); return { st: r.status, d }; } catch { return null; } finally { clearTimeout(t); }
  },
  async load() {
    const r = await this.ask("/top?n=" + encodeURIComponent(this.name)); this.net = r && r.st === 200 && Array.isArray(r.d.top) ? r.d : null;
    // Punkte nachreichen, die ohne Verbindung entstanden sind
    if (this.net) { const late = this.mine().filter((e) => e.o || (fold(e.n) === fold(this.name) && (!this.net.me || e.s > this.net.me.s))).slice(0, 8), last = this.name; for (const e of late) if ((await this.send(e)) === "") { const { o, ...c } = e; this.keep(c); } if (late.length && last) { const a = await this.ask("/top?n=" + encodeURIComponent(last)); if (a && a.st === 200) this.net = a.d; } }
    return this.net;
  },
  // Runde gehört doch jemand anderem: alten Stand dieses Namens wiederherstellen, auf dem Gerät und in der Liste
  back(rec) {
    this.drop(rec.n); if (rec.had) this.keep(rec.had);
    this.q = this.q.then(async () => { if (!rec.sent || (rec.prev && rec.prev.s >= rec.s)) return; await this.ask("/back", { n: rec.n, k: this.key(rec.n), s: rec.prev ? rec.prev.s : 0, st: rec.prev ? rec.prev.st : 0 }); const a = await this.ask("/top?n=" + encodeURIComponent(this.name)); if (a && a.st === 200) this.net = a.d; }).catch(() => {});
    return this.q;
  },
  async send(e) { const r = await this.ask("/score", { n: e.n, k: this.key(e.n), s: e.s, st: e.st, d: e.d }); if (r && r.st === 200) { this.net = r.d; return ""; } return r ? (r.d && r.d.err) || "server" : "offline"; },
  rows() {                                                          // [Platz, Name, Punkte, Stufe, ich]
    const me = fold(this.name), l = this.net ? this.net.top : this.mine(); let p = 0;
    const out = l.map((e, i) => { if (!i || l[i - 1].s !== e.s) p = i + 1; return [p, e.n, e.s, e.st, !!me && fold(e.n) === me]; });
    if (this.net && this.net.me && fold(this.net.me.n) === me && !out.some((e) => e[4])) out.push([this.net.me.r, this.net.me.n, this.net.me.s, null, true]); return out;
  },
  near() { const l = this.rows(), i = l.findIndex((e) => e[4]); return i < 0 ? l.slice(0, 3) : l.slice(Math.max(0, Math.min(i - 1, l.length - 3)), Math.max(0, Math.min(i - 1, l.length - 3)) + 3); },
};
const row = ([p, n, s, st, me], full) => `<div${me ? ' class="me"' : ""}><span>${p}</span><b>${esc(n)}</b>${full ? `<i>${STAGES[st] ? STAGES[st].name : ""}</i>` : ""}<span>${s | 0}</span></div>`;

let live = null;
/* opts: lang, standalone, ios, onSave(button), onClose(bestwert) */
export function open(opts = {}) {
  if (live) return live;
  const T = TXT[opts.lang] || TXT.de, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, back = document.activeElement;
  const touch = matchMedia("(pointer: coarse)").matches, canTilt = touch && "DeviceOrientationEvent" in window;
  if (!document.getElementById("spCss")) { const st = document.createElement("style"); st.id = "spCss"; st.textContent = CSS; document.head.append(st); }
  const el = document.createElement("div"); el.className = "sp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Peak Time");
  el.innerHTML = `<canvas></canvas><div class="sp-top"><span class="sp-n" aria-hidden="true"></span><div class="sp-b">
      <button type="button" data-a="sound" aria-label="${T.sound}"></button>
      <button type="button" data-a="close" aria-label="${T.close}">${svg("24 24", 2, '<path d="M6 6l12 12M18 6L6 18"/>')}</button></div></div>
    <div class="sp-say" aria-live="polite"></div><div class="sp-tip" aria-live="polite"></div><div class="sp-p"></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s), cv = $("canvas"), x = cv.getContext("2d"), num = $(".sp-n"), say = $(".sp-say"), tip = $(".sp-tip"), panel = $(".sp-p"), sndBtn = $('[data-a="sound"]');

  let W = 0, H = 0, S = 1, ox = 0, hudY = 14, state = "menu", st = 0, g = null, last = 0, raf = 0, clock = 0, acc = 0, bits = [], tail = [], shown = -1, flash = 0, busy = false, sA = 0, sB = 0, mix = 1, pal = null, pops = [], rivals = [], entry = null, saved = null, dust = Array.from({ length: 34 }, () => [Math.random(), Math.random(), 0.4 + Math.random() * 1.3]);
  let top = best(), ac = null, snd = null, mute = store.get("jr-linie-ton") === "0", mode = touch ? (canTilt && store.get("jr-peak-art") === "tilt" ? "tilt" : "drag") : "keys";
  let gx = 0, seen = false, drag = null, moved = 0, lock = null, turn = 1, side = 1, shotTip = store.get("jr-peak-schuss") !== "1", tipAt = 0;
  const keys = { l: 0, r: 0 };
  const size = () => {
    const r = Math.min(2, devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; hudY = parseFloat(getComputedStyle($(".sp-top")).top) || 14;
    cv.width = W * r; cv.height = H * r; x.setTransform(r, 0, 0, r, 0, 0); S = Math.min(W, H * 0.62) / W0; ox = (W - W0 * S) / 2; if (g) g.vh = H / S;
  };

  // ── Ton ──
  const paintSnd = () => {
    sndBtn.setAttribute("aria-pressed", String(!mute));
    sndBtn.innerHTML = svg("24 24", 1.8, `<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${mute ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'}`);
  };
  const wake = () => {
    if (mute) return;
    // Muss direkt im Tippen laufen, vor jeder Rückfrage. "playback": Ton auch bei stummgeschaltetem iPhone, solange das Spiel offen ist
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); snd = new Sound(ac); snd.load(); const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(0); }
      if (ac.state !== "running") ac.resume();
    } catch { snd = null; }
  };
  const sfx = (n, ...a) => { if (snd && !mute) snd[n](...a); };
  const tempo = (hit) => { if (snd) snd.set(g ? g.stage : 0, hit && !mute); };
  const hum = (n) => { try { navigator.vibrate && navigator.vibrate(n); } catch {} };
  const awake = async (on) => { try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); else if (lock) { lock.release(); lock = null; } } catch {} };   // beim Kippen berührt niemand den Bildschirm

  // ── Kippen: Anteil der Schwerkraft zur Seite, plus = rechts, egal wie steil das Handy gehalten wird ──
  const onTilt = (e) => { if (e.beta === null || e.gamma === null) return; seen = true; const q = Math.PI / 180; gx = gx * 0.35 + 0.65 * Math.cos(e.beta * q) * Math.sin(e.gamma * q); };
  const askTilt = async () => {
    try { const D = window.DeviceOrientationEvent; if (D.requestPermission && (await D.requestPermission()) !== "granted") return false; addEventListener("deviceorientation", onTilt); await new Promise((ok) => setTimeout(ok, seen ? 0 : 450)); return seen; } catch { return false; }
  };
  const setMode = async (m) => {
    if (m === "tilt" && !(await askTilt())) { shout(T.noTilt, true); m = "drag"; }
    if (m !== "tilt") removeEventListener("deviceorientation", onTilt); mode = m; if (touch) store.set("jr-peak-art", m);
  };

  // ── Runde ──
  const to = (s) => { state = s; st = 0; };
  const shout = (t, small) => { say.textContent = t; say.classList.toggle("sm", !!small); say.classList.remove("go"); void say.offsetWidth; say.classList.add("go"); };
  const hint = (k, t) => { delete tip.dataset.shot; if (!k) return tip.classList.remove("on"); tip.innerHTML = (HINT[k] || "") + `<span>${t}</span>`; tip.classList.add("on"); };
  const burst = (px, py, c, n, f = 1) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (60 + Math.random() * 190) * f; bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c }); } };
  const begin = async () => {
    wake(); if (busy) return; busy = true; if (mode === "tilt" && !seen) await setMode("tilt"); busy = false; if (!live) return;
    bits = []; tail = []; shown = -1; moved = 0; acc = 0; drag = null;
    g = new Game(H / S, {
      land: (q) => { sfx("land"); if (q.type === "once") burst(q.x, q.y, "#F1ECE4", 8, 0.6); hum(6); },
      boost: (q) => { sfx("boost"); burst(g.p.x, q.y, "#C8FF2E", 14); hum(25); },
      crack: () => sfx("crack"),
      shot: () => { sfx("shot"); if (tip.dataset.shot) { shotTip = false; store.set("jr-peak-schuss", "1"); hint(); } },
      kill: (f) => { sfx("kill"); burst(f.x, f.y, BAD, 18); hum(20); pops.push({ x: f.x, y: f.y, t: "+25", l: 1 }); },
      item: (i) => { sfx("item", i.k); burst(i.x, i.y, COL[i.k], 9); pops.push({ x: i.x, y: i.y, t: "+10", l: 1 }); },
      j: () => { flash = 1; sfx("j"); shout("Drop"); pops.push({ x: g.p.x, y: g.p.y + 70, t: "+100", l: 1.4 }); hum([20, 40, 60]); },
      stage: (n) => { sA = sB; sB = n; mix = 0; tempo(true); shout(STAGES[n].name); },
      dead: (why) => { hint(); if (snd) mute ? snd.stop() : snd.fall(); if (why !== "fall") { burst(g.p.x, g.p.y + 22, BAD, 22); flash = 0.7; } hum(90); to("fall"); },
    });
    sA = sB = 0; mix = 1; pops = []; entry = saved = null; rivals = Rank.rows().filter((e) => !e[4] && e[2] >= 40).map((e) => ({ n: e[1], s: e[2] })); tempo(); if (snd && !mute) snd.start(); awake(true);
    panel.dataset.off = ""; tip.style.visibility = ""; hint(mode, mode === "tilt" ? T.hTilt : mode === "drag" ? T.hDrag : T.hKeys); to("run");
  };
  const finish = () => {
    const n = g.score, fresh = n > top; if (fresh) { top = n; store.set("jr-peak", String(n)); } awake(false);
    entry = { s: n, st: g.stage, d: Math.ceil(g.t) }; if (opts.ios && !opts.standalone) carry(top);
    panel.className = "sp-p sp-over";
    panel.innerHTML = `<div class="big">${n}</div><p class="meta">${fresh ? `<b>${T.fresh}</b>` : `${T.best} ${top}`} · ${T.until} ${STAGES[g.stage].name}</p><div class="sp-who"></div>
      <div class="sp-row o"><button type="button" class="m" data-a="go">${T.again}</button><button type="button" class="s" data-a="board" aria-label="${T.board}">${IC.list}</button><button type="button" class="s" data-a="share" aria-label="${T.share}">${IC.share}</button></div>
      ${opts.standalone ? "" : `<button type="button" class="sp-save" data-a="save"><img src="icon-192.png?v=2" alt=""><span><b>${T.save1}</b><small>${T.save2}</small></span><i>${T.saveBtn}</i></button>`}${canTilt ? `<button type="button" class="sp-alt" data-a="swap">${mode === "tilt" ? T.toDrag : T.toTilt}</button>` : ""}`;
    delete panel.dataset.off; panel.style.pointerEvents = "none"; setTimeout(() => { panel.style.pointerEvents = ""; const b = panel.querySelector(".m"); if (b && state === "over" && !touch) b.focus({ preventScroll: true }); }, 350);
    to("over"); if (Rank.name) keepScore(Rank.name); else who(!Rank.names().length);
  };
  // Bereich unter den Punkten: alle Spieler dieses Geräts als Knöpfe, darunter Platz und Nachbarn, oder das Namensfeld
  const tags = (add) => { const l = Rank.names(); return l.length ? `<div class="sp-tags">${l.map((n) => `<button type="button" data-a="pick" data-n="${esc(n)}" aria-pressed="${fold(n) === fold(Rank.name)}">${esc(n)}</button>`).join("")}${add ? `<button type="button" class="new" data-a="rename">+ ${T.other}</button>` : ""}</div>` : ""; };
  const show = () => { const t = panel.querySelector(".sp-tags"), a = t && t.querySelector("[aria-pressed=true]"); if (!a) return; const q = a.getBoundingClientRect(), o = t.getBoundingClientRect(); if (q.left < o.left + 20 || q.right > o.right - 20) t.scrollLeft += q.left + q.width / 2 - o.left - o.width / 2; };   // aktiver Name immer im Bild
  const who = (form, err = "") => {
    const w = panel.querySelector(".sp-who"); if (!w) return; const x0 = w.querySelector(".sp-tags"), sx = x0 ? x0.scrollLeft : -1;
    if (form) w.innerHTML = `${tags(false)}<form class="sp-form"><input name="n" maxlength="20" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="${T.you}" placeholder="${T.you}"><button>${T.keep}</button></form><p class="sp-err" role="alert">${err}</p>`;
    else {
      const m = Rank.net && Rank.net.me && fold(Rank.net.me.n) === fold(Rank.name) ? Rank.net.me : null;
      w.innerHTML = `${tags(true)}${Rank.name ? `<p class="sp-as">${T.as}${m ? ` · <b>${T.rank(m.r, Rank.net.total)}</b>` : ""}</p><div class="sp-list sp-near">${Rank.near().map((e) => row(e)).join("")}</div>` : `<p class="sp-as">${T.who}</p>`}`;
    }
    const t = w.querySelector(".sp-tags"); if (t && sx >= 0) t.scrollLeft = sx;
    show();
  };
  const keepScore = async (n) => {
    const e = { n, ...entry }, mine = entry, old = saved, known = !!Rank.names().find((q) => fold(q) === fold(n)); if (e.s < 1) { Rank.use(n); return who(false); }
    let rec = null;
    const put = () => { if (old && fold(old.n) !== fold(n)) { const w = Rank.back(old); w.then(() => { if (live && entry === mine && saved === rec && !panel.querySelector("form")) who(false); }); } Rank.use(n); rec = { n, s: e.s, had: Rank.find(n) || null, sent: false, prev: null }; if (live && entry === mine) saved = rec; Rank.keep(e); if (opts.ios && !opts.standalone) carry(top); if (live && entry === mine) who(false); };
    if (known) put();                                               // sofort zeigen, Platz folgt
    let r = ""; const job = Rank.q.then(async () => { if (known && saved !== rec && entry === mine) { r = "weg"; return; } r = await Rank.send(e); if (!r && rec) { rec.sent = true; rec.prev = Rank.net.prev; } }); Rank.q = job.catch(() => {}); await job;
    if (r === "weg") return;                                        // inzwischen jemand anderen angetippt
    if (r === "vergeben" || r === "name") { if (live && entry === mine && fold(known ? Rank.name : n) === fold(n)) who(true, r === "name" ? T.badName : T.taken); return; }
    if (!known) { const prev = r ? null : Rank.net.prev; put(); rec.sent = !r; rec.prev = prev; }
    if (r) { const l = Rank.find(n); if (l && l.s === e.s) Rank.keep({ ...l, o: 1 }); if (r === "offline") Rank.net = null; }   // o = später nachreichen
    if (live && entry === mine && fold(Rank.name) === fold(n)) who(false);
  };
  el.addEventListener("submit", (e) => {
    e.preventDefault(); const i = e.target.elements.n, n = i.value.normalize("NFKC").trim().replace(/\s+/g, " ");
    if (!NAME.test(n)) { panel.querySelector(".sp-err").textContent = T.badName; return i.focus(); }
    i.blur(); e.target.querySelector("button").disabled = true; keepScore(n);
  });
  // ── Bestenliste ──
  const board = async () => {
    const b = document.createElement("div"); b.className = "sp-board"; let sure = false;
    const paint = () => {
      const l = Rank.rows(), has = Rank.name && l.some((e) => e[4]);
      b.innerHTML = `<h2>${T.board}</h2><div class="sp-list">${l.length ? l.map((e) => row(e, true)).join("") : `<p>${T.none}</p>`}</div><footer><p>${Rank.net ? T.all : T.local}</p>${has ? `<button type="button" class="sp-alt" data-a="erase">${sure ? T.delSure : `${T.del}: ${esc(Rank.name)}`}</button>` : ""}<div class="sp-row st"><button type="button" class="m" data-a="shut">${T.backBtn}</button></div></footer>`;
      const m = b.querySelector(".me"); if (m) m.scrollIntoView({ block: "center" });
    };
    act.shut = () => { b.remove(); if (state === "over" && Rank.names().length) who(false); }; act.erase = async () => {
      if (!sure) { sure = true; return paint(); } const n = Rank.name; if (Rank.net) await Rank.ask("/delete", { n, k: Rank.key(n) }); Rank.drop(n); Rank.use(""); saved = null; sure = false; await Rank.load(); if (state === "over") who(!Rank.names().length); else menu(); paint();
    };
    paint(); el.append(b); await Rank.load(); if (b.isConnected && live) paint();
  };
  // Auf dem iPhone hat die gespeicherte App einen eigenen Speicher: Der Bestwert reist in der Startadresse mit
  const carry = (n) => {
    const l = document.querySelector("link[rel=manifest]"), abs = (p) => new URL(p, location.origin + "/links/").href; if (!l) return;
    l.href = "data:application/manifest+json," + encodeURIComponent(JSON.stringify({ name: "Jamie-Lee Riedel", short_name: "Jamie", id: abs("./"), start_url: abs("./?pt=" + n + (Rank.names().length ? "&pp=" + encodeURIComponent(Rank.pack()) : "")), scope: abs("./"), display: "standalone", background_color: "#0B0A09", theme_color: "#0B0A09",
      icons: [192, 512].map((s) => ({ src: abs(`icon-${s}.png?v=2`), sizes: `${s}x${s}`, type: "image/png" })) }));
  };
  const menu = () => {
    const b = (a, c, i, t) => `<button type="button" class="${c}" data-a="${a}">${i}${t}</button>`;
    panel.className = "sp-p";
    panel.innerHTML = `<h2>Peak <em>Time</em></h2><p>${T.how}${top ? ` ${T.best}: ${top}` : ""}</p>${Rank.names().length > 1 ? tags(false) : ""}<div class="sp-row st">${canTilt ? b("tilt", "m", IC.tilt, T.tilt) + b("drag", "s", IC.drag, T.drag) : b("go", "m", "", T.go)}</div><button type="button" class="sp-alt" data-a="board">${T.board}</button>`;
    delete panel.dataset.off; show(); panel.querySelector(".m").focus({ preventScroll: true });
  };
  const pause = () => {
    if (state !== "run" && state !== "ready") return;
    if (snd) snd.stop(); tip.style.visibility = "hidden"; to("pause"); awake(false); panel.className = "sp-p";
    panel.innerHTML = `<h2>${T.pause}</h2><div class="sp-row"><button type="button" class="m" data-a="cont">${T.cont}</button></div>`; delete panel.dataset.off; panel.querySelector(".m").focus({ preventScroll: true });
  };
  const share = async (b) => {
    const url = location.origin + "/spiel/", text = T.msg(g.score);
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + " " + url); b.textContent = T.copied; } } catch {}
  };

  // ── Zeichnen ──
  const X = (v) => ox + v * S, Y = (v) => H - (v - g.cam) * S, TAU = 6.2832;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mixc = (a, b, t) => { const p = rgb(a), q = rgb(b); return "#" + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, "0")).join(""); };
  const al = (h, a) => h + Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, "0");
  const tint = () => { const a = STAGES[sA], b = STAGES[sB]; if (pal && pal.b === b && pal.m === mix) return; pal = { b, m: mix, bg: a.bg.map((c, i) => mixc(c, b.bg[i], mix)), hue: mixc(a.hue, b.hue, mix), hue2: mixc(a.hue2, b.hue2, mix), p: a.pal.map((c, i) => mixc(c, b.pal[i], mix)) }; };
  const beat = () => (snd && !mute && !calm && snd.timer ? Math.pow(1 - ((ac.currentTime * snd.bpm) / 60) % 1, 2) : 0.25);
  const bar = (a, b, y, h) => { x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.lineWidth = h; x.stroke(); };
  const disc = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };

  // Hintergrund: Farbverlauf und Licht der Stufe, Klangringe im Takt, Staub, vier feine J-Linien
  const backdrop = () => {
    const b = beat(), cam = g ? g.cam : clock * 26; tint();
    let f = x.createLinearGradient(0, 0, 0, H); f.addColorStop(0, pal.bg[0]); f.addColorStop(0.45, mixc(pal.bg[0], pal.bg[1], 0.3)); f.addColorStop(1, pal.bg[1]); x.fillStyle = f; x.fillRect(0, 0, W, H);
    f = x.createRadialGradient(W / 2, H * 1.04, 0, W / 2, H * 1.04, H * 0.7); f.addColorStop(0, al(pal.hue, 0.34 + b * 0.12)); f.addColorStop(1, al(pal.hue, 0)); x.fillStyle = f; x.fillRect(0, 0, W, H);
    for (const q of [-1, 1]) {
      const c = q < 0 ? pal.hue : pal.hue2, a = Math.sin(clock * 0.33 + q) * 0.3 + q * 0.2, bx = W / 2 + q * W * 0.36, L = H * 1.1; f = x.createLinearGradient(bx, 0, bx + Math.sin(a) * L, L); f.addColorStop(0, al(c, 0.17 + b * 0.12)); f.addColorStop(0.75, al(c, 0));
      x.fillStyle = f; x.beginPath(); x.moveTo(bx - 4, -10); x.lineTo(bx + 4, -10); x.lineTo(bx + Math.sin(a + 0.12) * L, L); x.lineTo(bx + Math.sin(a - 0.12) * L, L); x.fill();
    }
    x.strokeStyle = pal.hue2; x.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const q = (i + (clock * 0.22) % 1) / 4; x.globalAlpha = 0.16 * (1 - q) * Math.min(1, q * 6); x.beginPath(); x.arc(W / 2, H * 1.04, q * H * 0.95, Math.PI, TAU); x.stroke(); }
    x.fillStyle = pal.hue2; for (const [u, v, z] of dust) { const y = (((v * H * 1.1 + cam * S * 0.13 * z) % (H * 1.1)) + H * 1.1) % (H * 1.1); x.globalAlpha = 0.2 + 0.25 * Math.sin(clock * z + u * 30) ** 2; disc(u * W, y, z); }
    x.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      x.strokeStyle = COL[k]; x.globalAlpha = 0.13; x.beginPath();
      for (let y = -10; y <= H + 20; y += 26) { const v = (y - cam * S * 0.32) * 0.0052, px = W / 2 + (k - 1.5) * 15 + Math.sin(v) * W * 0.27 + Math.sin(v * 2.3) * W * 0.06; y < 0 ? x.moveTo(px, y) : x.lineTo(px, y); }
      x.stroke();
    }
    x.globalAlpha = 1;
  };

  /* Die Figur: schlanke Silhouette im Profil, Kapuze, Visier. Drei Posen werden gemischt: Absprung, Fall, Landung.
     px/py = Füße in Pixeln, z = Maßstab, vy > 0 = steigt, face = Blickrichtung -1 bis 1
     Reihenfolge: Hüfte, Nacken, Kopf, Knie+Fuß vorn, Knie+Fuß hinten, Ellbogen+Hand vorn, Ellbogen+Hand hinten */
  const POSE = {
    rise: [-1, -25, 4, -42, 6.6, -49.5, 10.5, -28, 7, -16, -4, -13, -10.5, -2, 11.5, -46, 14.5, -57, -4, -35, -8.5, -26],
    fall: [0, -23, 1.6, -41, 3.4, -48.5, 8, -16, 5.5, -2, -2.5, -12.5, -8, -2.5, 10.5, -43, 17, -49, -8, -44, -14.5, -50],
    land: [-3, -17, 4, -32, 7.4, -39, 9, -14, 4.5, -1, -8.5, -9.5, -8, -1, 1, -24, -5, -18, -5.5, -27, -12, -23],
  };
  const runner = (px, py, z, { lean = 0, vy = 0, sq = 0, glow = "#C8FF2E", spin = 0, face = 1 } = {}) => {
    const u = clamp(vy / 520 / 2 + 0.5, 0, 1), up = u * u * (3 - 2 * u), q = Math.min(1, sq), P = POSE.rise.map((v, i) => lerp(lerp(POSE.fall[i], v, up), POSE.land[i], q));
    const [hx, hy, nx, ny, ox0, oy0, a1, a2, a3, a4, b1, b2, b3, b4, c1, c2, c3, c4, d1, d2, d3, d4] = P, near = "#F4EFE6", far = "#A9A196";
    const limb = (w, c, ...pt) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = 0; i < pt.length; i += 2) x.lineTo(pt[i], pt[i + 1]); x.stroke(); };
    x.save(); x.translate(px, py); if (spin) { x.translate(0, -26 * z); x.rotate(spin); x.translate(0, 26 * z); }
    x.rotate(lean * 0.16); x.scale(face * z, z); x.lineCap = "round"; x.lineJoin = "round";
    limb(3.4, far, nx, ny + 3, d1, d2, d3, d4); limb(5, far, hx, hy, b1, b2); limb(4, far, b1, b2, b3, b4, b3 + 3.4, b4 + 0.6);                  // hinterer Arm, hinteres Bein
    x.fillStyle = near; const sw = Math.sin(clock * 9) * 1.6; x.beginPath(); x.moveTo(hx - 3, hy - 4); x.lineTo(hx - 11 - up * 2, hy + 6 + sw - (1 - up) * 7); x.lineTo(hx + 2.5, hy + 3); x.closePath(); x.fill();   // Mantelschoß
    limb(5.6, near, hx, hy, a1, a2); limb(4.4, near, a1, a2, a3, a4, a3 + 4, a4 + 0.6);                                                     // vorderes Bein
    x.beginPath(); x.moveTo(nx - 5, ny + 1.5); x.quadraticCurveTo(nx - 6, (ny + hy) / 2, hx - 3.8, hy + 1); x.lineTo(hx + 3.4, hy + 1); x.quadraticCurveTo(nx + 4.6, (ny + hy) / 2, nx + 4.2, ny + 1); x.closePath(); x.fill();   // Oberkörper
    x.save(); x.translate(ox0, oy0); x.rotate(0.12 + up * 0.1); x.beginPath(); x.moveTo(4.6, -3.6); x.bezierCurveTo(2.5, -8.6, -5, -8.4, -8.2, -3.4); x.bezierCurveTo(-6.6, -0.5, -6.4, 4, -5.6, 8.4); x.lineTo(1.6, 7.6); x.bezierCurveTo(5.4, 5.6, 5.8, 0, 4.6, -3.6); x.closePath(); x.fill();   // Kapuze
    x.fillStyle = "#0B0A09"; x.beginPath(); x.moveTo(5.2, -3.4); x.lineTo(-0.6, -3); x.lineTo(-0.2, 2.6); x.lineTo(5.6, 2.2); x.closePath(); x.fill();
    x.strokeStyle = glow; x.beginPath(); x.moveTo(0.9, -0.3); x.lineTo(5.6, -0.6); x.globalAlpha = 0.35; x.lineWidth = 6; x.stroke(); x.globalAlpha = 1; x.lineWidth = 2.2; x.stroke(); x.restore();       // Visier
    limb(1.5, "#0B0A09", nx + 1.4, ny + 5, c1 * 0.55 + nx * 0.45, c2 * 0.55 + (ny + 5) * 0.45); limb(3.8, near, nx, ny + 3, c1, c2, c3, c4);     // vorderer Arm
    x.restore();
  };
  // Vier Bänder in den J-Farben folgen dem Weg der letzten Augenblicke
  const ribbons = (pts, z, a = 1) => {
    if (pts.length < 3 || a <= 0) return; x.lineCap = "round"; x.lineJoin = "round"; x.lineWidth = 2.3 * z; x.globalAlpha = 0.92 * a;
    for (let k = 0; k < 4; k++) {
      x.strokeStyle = COL[k]; x.beginPath();
      pts.forEach(([u, v], i) => { const q = i / pts.length, px = u + ((k - 1.5) * (1.5 + q * 2.8) + Math.sin(clock * 11 - i * 0.55 + k * 0.7) * 5 * q) * z; i ? x.lineTo(px, v) : x.moveTo(px, v); });
      x.stroke();
    }
    x.globalAlpha = 1;
  };
  const Jp = (k, u, cx, cy, s) => { const R = (94 + 56 * k) * s, L = 370 * s, l = u * (L + Math.PI * R), yt = cy - 316 * s; if (l < L) return [cx + R, yt + l]; const a = (l - L) / R; return [cx + R * Math.cos(a), yt + L + R * Math.sin(a)]; };
  const strokeJ = (k, f, cx, cy, s) => { x.beginPath(); const n = Math.max(2, Math.ceil(56 * f)); for (let i = 0; i <= n; i++) { const [a, b] = Jp(k, (i / n) * f, cx, cy, s); i ? x.lineTo(a, b) : x.moveTo(a, b); } x.stroke(); };

  // Start und Ende: großes J, die Figur springt über die vier Linienenden
  const drawJ = () => {
    const over = state === "over", s = Math.min(W * (over ? 0.42 : 0.62), H * (over ? 0.22 : 0.34)) / 690, cx = W / 2, cy = over ? hudY + 24 + 345 * s : H * 0.33, z = Math.max(1, 2.6 * s); x.lineCap = "round"; x.lineWidth = 40 * s;
    for (let k = 0; k < 4; k++) { const f = !over || g.js ? 1 : g.got[k] / NEED; x.strokeStyle = COL[k]; if (f < 1) { x.globalAlpha = 0.17; strokeJ(k, 1, cx, cy, s); x.globalAlpha = 1; } if (f) strokeJ(k, f, cx, cy, s); }
    const ends = [0, 1, 2, 3].map((k) => Jp(k, 1, cx, cy, s)), ground = ends[0][1] - 18 * s;
    if (over || calm) return runner(ends[3][0], ground, z, { sq: 0.72 + 0.1 * Math.sin(clock * 2.2), vy: -400 });
    const order = [3, 2, 1, 0, 1, 2], q = clock / 0.62, i = Math.floor(q) % 6, u = q % 1, a = ends[order[i]][0], b = ends[order[(i + 1) % 6]][0], px = lerp(a, b, u), py = ground - 4 * u * (1 - u) * 60 * z;
    tail.unshift([px, py - 38 * z]); tail.length = Math.min(tail.length, 17);
    ribbons(tail, z * 0.9); runner(px, py, z, { vy: (0.5 - u) * 1500, sq: Math.max(0, 1 - u * 6), lean: Math.sign(b - a) * 0.5, face: Math.sign(b - a) });
  };

  const drawPlat = (q, b) => {
    const y = Y(q.y) + q.hit * 5 * S; if (y < -40 || y > H + 90) return; const a = X(q.x - q.w / 2 + 5), e = X(q.x + q.w / 2 - 5), m = (a + e) / 2, c = y + 5 * S, h = 9 * S, f = q.fall || 0; x.lineCap = "round";
    if (q.type === "floor") { for (let k = 0; k < 4; k++) { x.strokeStyle = COL[k]; bar(-20, W + 20, c + (3 - k) * 13 * S, 7 * S); } return; }
    if (q.type === "crack") {                                      // brüchig: grau, in der Mitte gerissen
      x.strokeStyle = mixc(pal.bg[1], "#FFFFFF", 0.42); x.globalAlpha = 0.85 * Math.max(0, 1 - f / 0.6); x.lineWidth = 6 * S;
      for (const s of [-1, 1]) { x.save(); x.translate(m + s * 3 * S, c + f * f * 900 * S); x.rotate(s * f * 1.6); x.beginPath(); x.moveTo(s * 3 * S, -2.5 * S); x.lineTo(s * (e - a) * 0.22, 1.5 * S); x.lineTo((s * (e - a)) / 2, 0); x.stroke(); x.restore(); }
      x.globalAlpha = 1; return;
    }
    if (q.type === "once") {                                       // hält genau einen Sprung: nur Umriss
      x.globalAlpha = Math.max(0, 1 - f * 4); x.strokeStyle = "#F1ECE4"; bar(a - f * 60, e + f * 60, c, h); x.strokeStyle = pal.bg[0]; bar(a - f * 60, e + f * 60, c, h - 4 * S); x.globalAlpha = 1; return;
    }
    const col = pal.p[q.k % 3]; x.strokeStyle = col; x.globalAlpha = 0.17 + 0.1 * b + q.hit * 0.35; bar(a, e, c, h * 2.5); x.globalAlpha = 1; bar(a, e, c, h); x.strokeStyle = "#FFFFFF"; x.globalAlpha = 0.5 + q.hit * 0.5; bar(a + 2 * S, e - 2 * S, c - 2.2 * S, 1.6 * S); x.globalAlpha = 1;
    if (q.type === "move") { x.fillStyle = "#0B0A09"; const d = Math.cos(g.t * q.sp + q.ph) > 0 ? S : -S; for (const s of [-9, 0, 9]) { const o = m + s * S; x.beginPath(); x.moveTo(o - d * 2.4, c - 3 * S); x.lineTo(o + d * 2.4, c); x.lineTo(o - d * 2.4, c + 3 * S); x.fill(); } }
    if (q.amp0 !== undefined) {                                    // Box: schießt nach oben
      const o = X(q.x + q.amp0), t = y - 24 * S, w = (clock * 1.6) % 1, r = 5 * S; x.fillStyle = "#1B1816"; x.strokeStyle = "#F1ECE4"; x.lineWidth = 1.6 * S; x.beginPath(); x.rect(o - 14 * S, t, 28 * S, 24 * S); x.fill(); x.stroke();
      x.strokeStyle = x.fillStyle = pal.hue2; x.lineWidth = 2.4 * S; x.beginPath(); x.arc(o, t + 12 * S, 7 * S * (1 + b * 0.16 + q.hit * 0.3), 0, TAU); x.stroke(); disc(o, t + 12 * S, 2.6 * S);
      x.globalAlpha = 1 - w; x.beginPath(); x.moveTo(o - 7 * S, t - r - w * 9 * S); x.lineTo(o, t - r * 2.2 - w * 9 * S); x.lineTo(o + 7 * S, t - r - w * 9 * S); x.stroke(); x.globalAlpha = 1;
    }
  };
  const drawGame = () => {
    const p = g.p, b = beat();
    // Marken: eigener Bestwert und die Namen aus der Bestenliste, genau dort, wo man sie überholt
    const now = g.score, mark = (n, s, c) => { const y = Y(g.maxY + (s - now) * 10); if (y < -10 || y > H + 10) return; x.strokeStyle = x.fillStyle = c; x.globalAlpha = 0.75; x.setLineDash([2, 9]); x.lineCap = "round"; bar(X(0), X(W0), y, 2); x.setLineDash([]); x.font = "500 13px 'Space Grotesk',sans-serif"; x.textAlign = "right"; x.globalAlpha = 1; x.fillText(`${n} ${s}`, X(W0) - 12, y - 8); x.textAlign = "start"; };
    if (top > 30) mark(T.best, top, "#FFFFFF"); for (const q of rivals) if (Math.abs(q.s - now) < 90 && q.s !== top) mark(q.n, q.s, pal.hue2);
    for (const q of g.plats) drawPlat(q, b);
    for (const l of g.lasers) {                                    // Laser: erst dünn als Warnung, dann Strahl
      const y = Y(l.y); if (y < -30 || y > H + 30) continue; const q = g.beam(l), a = X(q.side ? 208 : 8), e = X(q.side ? 392 : 192);
      x.lineCap = "round"; x.strokeStyle = BAD;
      if (q.on) { x.globalAlpha = 0.28; bar(a, e, y, 20 * S); x.globalAlpha = 1; bar(a, e, y, 6 * S); x.strokeStyle = "#FFE9E4"; bar(a, e, y, 2 * S); }
      else { x.globalAlpha = 0.35 + 0.5 * (Math.floor(clock * 14) % 2); x.setLineDash([3, 8]); bar(a, e, y, 2 * S); x.setLineDash([]); x.globalAlpha = 1; }
      x.fillStyle = "#F1ECE4"; for (const c of [0, 200, 400]) x.fillRect(X(c) - 4.5 * S, y - 10 * S, 9 * S, 20 * S);
    }
    for (const i of g.items) {                                     // J-Teile
      const a = X(i.x), c = Y(i.y) + Math.sin(clock * 3 + i.x) * 3, r = 9 * S; if (c < -30 || c > H + 30) continue; x.fillStyle = x.strokeStyle = COL[i.k]; x.globalAlpha = 0.2 + 0.1 * b; disc(a, c, r * 2); x.globalAlpha = 1;
      x.lineCap = "round"; x.lineWidth = 5 * S; x.beginPath(); x.moveTo(a + r * 0.75, c - r); x.lineTo(a + r * 0.75, c + r * 0.2); x.arc(a, c + r * 0.2, r * 0.75, 0, Math.PI); x.stroke();
    }
    for (const f of g.foes) {                                      // Störer: verzerrte Wellenringe
      const a = X(f.x), c = Y(f.y), r = f.r * S; if (c < -40 || c > H + 40) continue; x.fillStyle = BAD; x.globalAlpha = 0.3; disc(a, c, r * 1.8); x.globalAlpha = 1; x.fillStyle = "#12060A"; x.strokeStyle = BAD; x.lineWidth = 2.6 * S; x.lineJoin = "round"; x.beginPath();
      for (let i = 0; i < 40; i++) { const w = (i / 40) * TAU, z = r * (1 + (i % 2 ? 0.26 : -0.08) * (0.7 + 0.5 * Math.sin(clock * 17 + i * 1.7))); x.lineTo(a + Math.cos(w) * z, c + Math.sin(w) * z); }
      x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#FFFFFF"; disc(a, c, r * 0.28);
    }
    x.strokeStyle = "#FFFFFF"; x.lineCap = "round"; x.lineWidth = 3.6 * S; for (const s of g.shots) { x.beginPath(); x.moveTo(X(s.x), Y(s.y)); x.lineTo(X(s.x), Y(s.y + 15)); x.stroke(); }
    // Figur
    const fx = X(p.x), fy = Y(p.y), dead = state === "fall";
    if (p.wrap) { tail = []; p.wrap = false; } if (state === "run") { tail.unshift([p.x, p.y + 38 * 1.12]); tail.length = Math.min(tail.length, g.fly > 0 ? 26 : 15); }
    ribbons(tail.map(([a, c]) => [X(a), Y(c)]), S, dead ? 1 - st * 3 : 1);
    if (g.fly > 0) { const f = x.createLinearGradient(0, fy - 30 * S, 0, fy + 90 * S); f.addColorStop(0, "rgba(200,255,46,.55)"); f.addColorStop(1, "rgba(200,255,46,0)"); x.fillStyle = f; x.beginPath(); x.moveTo(fx - 13 * S, fy - 26 * S); x.lineTo(fx + 13 * S, fy - 26 * S); x.lineTo(fx + 30 * S, fy + 90 * S); x.lineTo(fx - 30 * S, fy + 90 * S); x.fill(); }
    if (Math.abs(p.run || 0) > 110) side = p.run > 0 ? 1 : -1; turn += (side - turn) * 0.4;
    const FZ = S * 1.12, o = { face: Math.max(0.5, Math.abs(turn)) * (turn < 0 ? -1 : 1), lean: clamp((p.run || 0) / 420, -1, 1), vy: p.vy, sq: p.sq, glow: dead ? BAD : g.fly > 0 ? "#FFFDF6" : pal.hue2, spin: dead ? st * 5 * (p.x < 200 ? -1 : 1) : 0 };
    runner(fx, fy, FZ, o); if (p.x < 22) runner(fx + (W0 + 32) * S, fy, FZ, o); else if (p.x > W0 - 22) runner(fx - (W0 + 32) * S, fy, FZ, o);
    if (ox > 1) { x.fillStyle = "#0B0A09"; x.fillRect(0, 0, ox, H); x.fillRect(W - ox, 0, ox, H); x.strokeStyle = "rgba(241,236,228,.13)"; x.lineCap = "butt"; x.lineWidth = 1; x.lineJoin = "miter"; x.strokeRect(ox - 0.5, -2, W0 * S + 1, H + 4); }
  };
  const drawHud = () => {                                          // oben: Verlauf für Lesbarkeit, kleines J als Fortschritt
    const cx = W / 2 - 1, cy = hudY + 24, s = 46 / 690, h = cy + 62, f = x.createLinearGradient(0, 0, 0, h); f.addColorStop(0, pal.bg[0]); f.addColorStop(0.5, al(pal.bg[0], 0.82)); f.addColorStop(1, al(pal.bg[0], 0)); x.fillStyle = f; x.fillRect(0, 0, W, h);
    x.lineCap = "round"; x.lineWidth = 2.9; for (let k = 0; k < 4; k++) { x.strokeStyle = COL[k]; x.globalAlpha = 0.24; strokeJ(k, 1, cx, cy, s); x.globalAlpha = 1; if (g.got[k]) strokeJ(k, g.got[k] / NEED, cx, cy, s); }
    if (g.js) { x.fillStyle = "#F1ECE4"; x.font = "500 14px 'Space Grotesk',sans-serif"; x.fillText("×" + g.js, cx + 30, cy + 5); }
  };

  const STEP = 1 / 120;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; clock += dt; st += dt; mix = Math.min(1, mix + dt * 0.8); flash = Math.max(0, flash - dt * 1.5);
    if (state === "ready" && st > 0.7) { to("run"); tempo(); if (snd && !mute) snd.start(); }
    else if (state === "run") {
      const k = keys.r - keys.l; g.aim = k ? k * 470 : mode === "tilt" ? clamp((Math.abs(gx) < 0.02 ? 0 : gx) / 0.36, -1, 1) * 600 : 0; moved += Math.abs(g.p.vx) * dt;
      const shows = tip.classList.contains("on");
      if (shows && !tip.dataset.shot && moved > 90 && g.maxY > 330) hint();
      else if (!shows && shotTip && g.foes.some((f) => f.y > g.p.y && f.y < g.cam + g.vh - 40)) { hint("shot", mode === "keys" ? T.hShotK : T.hShot); tip.dataset.shot = "1"; tipAt = clock; }
      else if (tip.dataset.shot && clock - tipAt > 4) { shotTip = false; hint(); }
      const sc = g.score, over = rivals.filter((q) => sc > q.s); if (over.length) { rivals = rivals.filter((q) => sc <= q.s); if (st > 1) { shout(T.past(over.sort((a, b) => b.s - a.s)[0].n), true); sfx("pass"); } }
      acc += dt; while (acc >= STEP && state === "run") { g.step(STEP); acc -= STEP; }
    } else if (state === "fall") { g.step(dt); if (st > 0.95) finish(); }
    x.clearRect(0, 0, W, H); backdrop();
    const on = !!g && ["run", "fall", "pause", "ready"].includes(state);
    if (on) {
      drawGame();
      for (const q of bits) { q.l -= dt * 2.2; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.95; q.vy = q.vy * 0.95 - 6; if (q.l > 0) { x.globalAlpha = q.l; x.fillStyle = q.c; disc(X(q.x), Y(q.y), 2.6 * q.l + 0.6); } }
      x.textAlign = "center"; x.font = `700 ${17 * S}px 'Space Grotesk',sans-serif`; x.fillStyle = "#FFFFFF"; for (const q of pops) { q.l -= dt * 1.3; q.y += 55 * dt; if (q.l > 0) { x.globalAlpha = Math.min(1, q.l * 2); x.fillText(q.t, X(q.x), Y(q.y)); } } pops = pops.filter((q) => q.l > 0); x.textAlign = "start";
      x.globalAlpha = 1; bits = bits.filter((q) => q.l > 0); drawHud(); if (state === "pause") { x.fillStyle = "rgba(11,10,9,.72)"; x.fillRect(0, 0, W, H); }
    } else drawJ();
    if (flash) { x.globalAlpha = flash * 0.22; x.fillStyle = "#FFFDF6"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
    if (on && shown !== g.score) num.textContent = shown = g.score; num.style.opacity = on ? 1 : 0;
  };

  // ── Bedienung ──
  const act = {
    go: begin, tilt: async () => { wake(); await setMode("tilt"); begin(); }, drag: async () => { wake(); await setMode("drag"); begin(); }, swap: async () => { wake(); await setMode(mode === "tilt" ? "drag" : "tilt"); begin(); },
    board, rename: () => { who(true); panel.querySelector("input").focus(); },
    pick: (b) => { const n = b.dataset.n; if (state === "over") { if (fold(n) !== fold(Rank.name) || !saved) keepScore(n); else who(false); } else { Rank.use(n); Rank.load(); panel.querySelectorAll("[data-n]").forEach((o) => o.setAttribute("aria-pressed", String(o === b))); } },
    cont: () => { panel.dataset.off = ""; tip.style.visibility = ""; wake(); awake(true); last = performance.now(); to("ready"); }, close: () => close(), save: (b) => opts.onSave && opts.onSave(b), share,
    sound: () => { mute = !mute; store.set("jr-linie-ton", mute ? "0" : "1"); paintSnd(); if (mute) { if (snd) snd.stop(); } else { wake(); if (snd && state === "run") { tempo(); snd.start(); } } },
  };
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) act[b.dataset.a](b); });
  // Ziehen verschiebt die Figur direkt, kurzes Tippen schießt. Mit der Maus reicht Bewegen, Klick schießt
  el.addEventListener("pointerdown", (e) => { if (e.target.closest("[data-a]") || state !== "run") return; e.preventDefault(); if (e.pointerType === "mouse") return g.shoot(); drag = { id: e.pointerId, x: e.clientX, far: 0, t: performance.now() }; });
  el.addEventListener("pointermove", (e) => {
    if (state !== "run") return;
    if (e.pointerType === "mouse") { if (mode === "keys" && !keys.l && !keys.r) { const t = clamp((e.clientX - ox) / S, 0, W0); moved += Math.abs(t - g.p.x - g.shift); g.shift = t - g.p.x; } return; }
    if (!drag || drag.id !== e.pointerId) return; const d = e.clientX - drag.x; drag.x = e.clientX; drag.far += Math.abs(d); if (mode !== "tilt") { g.shift += (d / S) * 1.45; moved += Math.abs(d / S); }
  });
  const lift = (e) => { if (!drag || drag.id !== e.pointerId) return; if (state === "run" && e.type === "pointerup" && drag.far < 9 && performance.now() - drag.t < 260) g.shoot(); drag = null; };
  el.addEventListener("pointerup", lift); el.addEventListener("pointercancel", lift);
  for (const t of ["pointerup", "touchend"]) el.addEventListener(t, () => { if (ac && !mute && ac.state !== "running" && !document.hidden) ac.resume(); });   // falls ein Anruf oder eine Rückfrage den Ton angehalten hat
  el.addEventListener("touchmove", (e) => { if (!e.target.closest(".sp-list,.sp-tags")) e.preventDefault(); }, { passive: false });
  // Bildschirmtastatur: Eingabe darüber schieben
  const vv = window.visualViewport, kb = () => el.style.setProperty("--kb", (vv && document.activeElement && document.activeElement.tagName === "INPUT" ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0) + "px"); if (vv) { vv.addEventListener("resize", kb); vv.addEventListener("scroll", kb); } el.addEventListener("focusout", () => setTimeout(kb, 50));
  const key = (e) => {
    if (document.querySelector("#inst.open")) return;                // Anleitung liegt darüber
    if (e.target.tagName === "INPUT" && e.key !== "Escape") return e.stopPropagation();
    if (e.type === "keydown" && e.key === "Escape" && el.querySelector(".sp-board")) { e.stopPropagation(); return act.shut(); }
    const k = e.key, down = e.type === "keydown", dir = k === "ArrowLeft" || k === "a" ? "l" : k === "ArrowRight" || k === "d" ? "r" : "";
    if (dir) { keys[dir] = down ? 1 : 0; e.stopPropagation(); e.preventDefault(); return; }
    if (!down) return;
    if (state === "run" && (k === " " || k === "ArrowUp")) { e.stopPropagation(); e.preventDefault(); g.shoot(); }
    else if (k === "Escape") { e.stopPropagation(); if (state === "run") pause(); else close(); }
    else if (k === "Tab") { const f = [...el.querySelectorAll("button")].filter((b) => !b.closest("[data-off]")), i = f.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    else if (k.startsWith("Arrow") || ["Home", "End", "PageUp", "PageDown"].includes(k)) { e.stopPropagation(); e.preventDefault(); }
  };
  const hide = () => { if (document.hidden) { pause(); if (ac) ac.suspend(); } };
  const close = () => {
    cancelAnimationFrame(raf); if (snd) snd.stop(); if (ac) ac.close(); try { if (navigator.audioSession) navigator.audioSession.type = "auto"; } catch {} if (vv) { vv.removeEventListener("resize", kb); vv.removeEventListener("scroll", kb); } awake(false); live = null;
    for (const t of ["keydown", "keyup"]) removeEventListener(t, key, true); removeEventListener("deviceorientation", onTilt); removeEventListener("resize", size); document.removeEventListener("visibilitychange", hide);
    el.classList.remove("on"); setTimeout(() => el.remove(), 320); opts.onClose && opts.onClose(top); if (back && back.focus) back.focus({ preventScroll: true });
  };
  for (const t of ["keydown", "keyup"]) addEventListener(t, key, true); addEventListener("resize", size); document.addEventListener("visibilitychange", hide);

  Rank.init(); top = Math.max(top, best()); Rank.load(); size(); paintSnd(); menu(); last = performance.now(); raf = requestAnimationFrame(frame); requestAnimationFrame(() => el.classList.add("on"));
  live = { close, pause, begin, get game() { return g; }, get state() { return state; }, get mode() { return mode; }, get audio() { return ac; }, Rank };
  return live;
}
