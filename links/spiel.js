/* ═══════════════════════════════════════════════
   PEAK TIME – das Spiel zum J-Icon.
   Die Figur springt von selbst, man lenkt nur nach links und rechts.
   Kippen, Finger oder Pfeiltasten. Kurz tippen = schießen.
   Mit der Höhe kommen neue Stufen: schmaler, weiter, beweglich, Störer, Laser.

   Wird erst geladen, wenn jemand spielt (import() in index.html).
   Aufbau: Game = Regeln ohne Bild · Sound · open() = Bild und Bedienung.
   Maße: Das Feld ist immer 400 breit, y zeigt nach oben, 10 Einheiten = 1 Punkt.
   ═══════════════════════════════════════════════ */
const COL = ["#FFB224", "#D3B386", "#F0563F", "#C8FF2E"];           // die vier Linien des J
const W0 = 400, G = 1700, JUMP = 880, BOOST = 1520, FLY = 1350;      // Sprunghöhe rund 228
const NEED = 2;                                                      // Teile pro Farbe bis zum fertigen J
/* Stufen: ab Punkten · Tempo der Musik · Anteil beweglich / einmalig / brüchig · Abstand Störer · Abstand Laser · Farbe im Hintergrund */
export const STAGES = [
  { at: 0, name: "Warm-up", bpm: 128, mov: 0, once: 0, crack: 0, foe: 0, laser: 0, hue: "#C8FF2E" },
  { at: 300, name: "Groove", bpm: 134, mov: 0.22, once: 0, crack: 0.22, foe: 0, laser: 0, hue: "#FFB224" },
  { at: 800, name: "Bounce", bpm: 140, mov: 0.3, once: 0.12, crack: 0.28, foe: 1500, laser: 0, hue: "#F0563F" },
  { at: 1500, name: "Hard Techno", bpm: 146, mov: 0.36, once: 0.24, crack: 0.3, foe: 1150, laser: 2300, hue: "#FF3D6E" },
  { at: 2500, name: "Schranz", bpm: 152, mov: 0.44, once: 0.34, crack: 0.32, foe: 850, laser: 1600, hue: "#9B6BFF" },
  { at: 4000, name: "Afterhour", bpm: 158, mov: 0.52, once: 0.44, crack: 0.34, foe: 640, laser: 1150, hue: "#5BB8FF" },
];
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

/* ───────── Musik: jede Stufe bringt eine Spur dazu und zieht das Tempo an ───────── */
export class Sound {
  constructor(ctx) {
    this.c = ctx; this.layers = 0; this.bpm = 128; this.step = 0; this.next = 0; this.timer = 0;
    const comp = ctx.createDynamicsCompressor(); this.out = ctx.createGain(); this.out.gain.value = 0.55;
    this.out.connect(comp); comp.connect(ctx.destination);
    const n = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate), b = n.getChannelData(0);
    for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    this.noise = n;
  }
  tone(type, f, at, len, vol, { to, lp } = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + len * 0.6);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    let last = o; if (lp) { const q = c.createBiquadFilter(); q.type = "lowpass"; q.frequency.value = lp; q.Q.value = 6; o.connect(q); last = q; }
    last.connect(g); g.connect(this.out); o.start(at); o.stop(at + len + 0.02);
  }
  hiss(at, len, vol, hp) {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = "highpass"; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f); f.connect(g); g.connect(this.out); s.start(at); s.stop(at + len + 0.02);
  }
  play16(i, at) {
    const s = i % 16, bar = Math.floor(i / 16) % 4, L = this.layers, lead = [0, 3, 6, 10, 13].indexOf(s);
    if (s % 4 === 0) this.tone("sine", 155, at, 0.24, 0.85, { to: 44 });
    if (s % 4 === 2) this.hiss(at, 0.07, 0.1 + Math.min(L, 2) * 0.03, 7500);
    if (L >= 1 && s % 4 !== 0) this.tone("sawtooth", [43.65, 43.65, 51.91, 38.89][bar], at, 0.11, 0.3, { lp: 260 + L * 70 });
    if (L >= 2 && (s === 4 || s === 12)) this.hiss(at, 0.15, 0.2, 1600);
    if (L >= 3 && lead >= 0) this.tone("square", [349.2, 415.3, 523.3, 622.3, 523.3][lead] * (bar === 3 ? 0.891 : 1), at, 0.16, 0.05, { lp: 1500 + L * 300 });
    if (L >= 4) this.hiss(at, 0.03, s % 2 ? 0.05 : 0.03, 9500);
  }
  start() {
    this.stop(); this.step = 0; this.next = this.c.currentTime + 0.06;
    this.timer = setInterval(() => { while (this.next < this.c.currentTime + 0.14) { this.play16(this.step++, this.next); this.next += 60 / this.bpm / 4; } }, 40);
  }
  stop() { clearInterval(this.timer); this.timer = 0; }
  now() { return this.c.currentTime; }
  land() { this.tone("sine", 210, this.now(), 0.09, 0.16, { to: 330 }); }
  boost() { this.tone("sawtooth", 110, this.now(), 0.5, 0.16, { to: 880, lp: 1600 }); this.hiss(this.now(), 0.35, 0.12, 2500); }
  shot() { this.tone("square", 1200, this.now(), 0.08, 0.07, { to: 500 }); }
  kill() { this.hiss(this.now(), 0.16, 0.25, 1200); this.tone("square", 220, this.now(), 0.14, 0.1, { to: 60 }); }
  crack() { this.hiss(this.now(), 0.08, 0.2, 2600); }
  item(k) { this.tone("triangle", [698.5, 830.6, 1046.5, 1244.5][k], this.now(), 0.22, 0.2); }
  j() { const t = this.now(); [523.3, 698.5, 830.6, 1046.5, 1397].forEach((f, i) => this.tone("triangle", f, t + i * 0.07, 0.5, 0.2)); this.boost(); }
  fall() { this.stop(); this.tone("sawtooth", 330, this.now(), 0.7, 0.22, { to: 40, lp: 900 }); }
}

const TXT = {
  de: {
    how: "Spring so hoch du kannst.", tilt: "Mit Kippen spielen", drag: "Mit dem Finger spielen", go: "Los geht's", again: "Nochmal", share: "Teilen", best: "Bestwert", fresh: "Neuer Bestwert",
    hTilt: "Kipp dein Handy", hDrag: "Zieh nach links und rechts", hKeys: "Pfeiltasten oder Maus", hShot: "Tippen schießt", hShotK: "Leertaste oder Klick schießt", until: "bis",
    pause: "Pause", cont: "Weiter", close: "Schließen", sound: "Ton", save1: "Lust auf mehr?", save2: "Leg das J auf deinen Homebildschirm.", saveBtn: "Speichern", noTilt: "Kippen geht hier nicht. Nimm den Finger.",
    toTilt: "Lieber kippen", toDrag: "Lieber mit dem Finger", msg: (n) => `${n} Punkte bei „Peak Time“. Kommst du höher?`, copied: "Link kopiert",
  },
  en: {
    how: "Jump as high as you can.", tilt: "Play by tilting", drag: "Play with your finger", go: "Let's go", again: "Again", share: "Share", best: "Best", fresh: "New best",
    hTilt: "Tilt your phone", hDrag: "Slide left and right", hKeys: "Arrow keys or mouse", hShot: "Tap to shoot", hShotK: "Space or click to shoot", until: "up to",
    pause: "Paused", cont: "Continue", close: "Close", sound: "Sound", save1: "Want more?", save2: "Put the J on your home screen.", saveBtn: "Save", noTilt: "Tilting doesn't work here. Use your finger.",
    toTilt: "Tilt instead", toDrag: "Use finger instead", msg: (n) => `${n} points in “Peak Time”. Can you get higher?`, copied: "Link copied",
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
@media (max-height:620px){.sp-row{margin-top:14px}.sp-row button{height:50px}.sp-p .big{font-size:60px}.sp-p .meta{margin-top:4px}.sp-over .sp-alt{display:none}}
`;
const svg = (box, w, body) => `<svg viewBox="0 0 ${box}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const IC = {
  tilt: svg("24 24", 1.8, '<rect x="8" y="4" width="9" height="16" rx="2.2" transform="rotate(18 12 12)"/><path d="M4.500 8.500a9 9 0 0 0-.6 6M20 9.500a9 9 0 0 1 0 5.500"/>'),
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
export const best = () => Math.max(+store.get("jr-peak") || 0, Math.min(99999, parseInt(new URLSearchParams(location.search).get("pt"), 10) || 0));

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

  let W = 0, H = 0, S = 1, ox = 0, hudY = 14, state = "menu", st = 0, g = null, last = 0, raf = 0, clock = 0, acc = 0, bits = [], tail = [], shown = -1, flash = 0, busy = false, hueA = STAGES[0].hue, hueB = hueA, mix = 1;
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
    try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); snd = new Sound(ac); } if (ac.state !== "running") ac.resume(); } catch { snd = null; }
  };
  const sfx = (n, ...a) => { if (snd && !mute) snd[n](...a); };
  const tempo = () => { if (snd) { snd.layers = g ? g.stage : 0; snd.bpm = STAGES[g ? g.stage : 0].bpm; } };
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
      kill: (f) => { sfx("kill"); burst(f.x, f.y, "#F0563F", 18); hum(20); },
      item: (i) => { sfx("item", i.k); burst(i.x, i.y, COL[i.k], 9); },
      j: () => { flash = 1; sfx("j"); shout("Drop"); hum([20, 40, 60]); },
      stage: (n) => { hueA = hueB; hueB = STAGES[n].hue; mix = 0; tempo(); shout(STAGES[n].name); },
      dead: (why) => { hint(); if (snd) mute ? snd.stop() : snd.fall(); if (why !== "fall") { burst(g.p.x, g.p.y + 22, "#F0563F", 22); flash = 0.7; } hum(90); to("fall"); },
    });
    hueA = hueB = STAGES[0].hue; tempo(); if (snd && !mute) snd.start(); awake(true);
    panel.dataset.off = ""; tip.style.visibility = ""; hint(mode, mode === "tilt" ? T.hTilt : mode === "drag" ? T.hDrag : T.hKeys); to("run");
  };
  const finish = () => {
    const n = g.score, fresh = n > top; if (fresh) { top = n; store.set("jr-peak", String(n)); } awake(false);
    if (opts.ios && !opts.standalone) carry(top);
    panel.className = "sp-p sp-over";
    panel.innerHTML = `<div class="big">${n}</div><p class="meta">${fresh ? `<b>${T.fresh}</b>` : `${T.best} ${top}`} · ${T.until} ${STAGES[g.stage].name}</p>
      <div class="sp-row"><button type="button" class="m" data-a="go">${T.again}</button><button type="button" class="s" data-a="share">${T.share}</button></div>
      ${opts.standalone ? "" : `<button type="button" class="sp-save" data-a="save"><img src="icon-192.png?v=2" alt=""><span><b>${T.save1}</b><small>${T.save2}</small></span><i>${T.saveBtn}</i></button>`}${canTilt ? `<button type="button" class="sp-alt" data-a="swap">${mode === "tilt" ? T.toDrag : T.toTilt}</button>` : ""}`;
    delete panel.dataset.off; panel.style.pointerEvents = "none"; setTimeout(() => { panel.style.pointerEvents = ""; const b = panel.querySelector(".m"); if (b && state === "over") b.focus({ preventScroll: true }); }, 350);
    to("over");
  };
  // Auf dem iPhone hat die gespeicherte App einen eigenen Speicher: Der Bestwert reist in der Startadresse mit
  const carry = (n) => {
    const l = document.querySelector("link[rel=manifest]"), abs = (p) => new URL(p, location.origin + "/links/").href; if (!l) return;
    l.href = "data:application/manifest+json," + encodeURIComponent(JSON.stringify({ name: "Jamie-Lee Riedel", short_name: "Jamie", id: abs("./"), start_url: abs("./?pt=" + n), scope: abs("./"), display: "standalone", background_color: "#0B0A09", theme_color: "#0B0A09",
      icons: [192, 512].map((s) => ({ src: abs(`icon-${s}.png?v=2`), sizes: `${s}x${s}`, type: "image/png" })) }));
  };
  const menu = () => {
    const b = (a, c, i, t) => `<button type="button" class="${c}" data-a="${a}">${i}${t}</button>`;
    panel.className = "sp-p";
    panel.innerHTML = `<h2>Peak <em>Time</em></h2><p>${T.how}${top ? ` ${T.best}: ${top}` : ""}</p><div class="sp-row st">${canTilt ? b("tilt", "m", IC.tilt, T.tilt) + b("drag", "s", IC.drag, T.drag) : b("go", "m", "", T.go)}</div>`;
    delete panel.dataset.off; panel.querySelector(".m").focus({ preventScroll: true });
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
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hue = (a) => { const p = rgb(hueA), q = rgb(hueB); return `rgba(${p.map((v, i) => Math.round(lerp(v, q[i], mix))).join()},${a})`; };
  const beat = () => (snd && !mute && !calm && snd.timer ? Math.pow(1 - ((ac.currentTime * snd.bpm) / 60) % 1, 2) : 0.25);
  const bar = (a, b, y, h) => { x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.lineWidth = h; x.stroke(); };
  const disc = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };

  // Hintergrund: Clublicht in der Farbe der Stufe, vier feine Linien ziehen langsam mit
  const backdrop = () => {
    const b = beat(), cam = g ? g.cam : clock * 26;
    let f = x.createRadialGradient(W / 2, H * 1.05, 0, W / 2, H * 1.05, H * 0.85); f.addColorStop(0, hue(0.17 + b * 0.07)); f.addColorStop(1, hue(0)); x.fillStyle = f; x.fillRect(0, 0, W, H);
    for (const q of [-1, 1]) {
      const a = Math.sin(clock * 0.33 + q) * 0.3 + q * 0.2, bx = W / 2 + q * W * 0.36, L = H * 1.2; f = x.createLinearGradient(bx, 0, bx + Math.sin(a) * L, L); f.addColorStop(0, hue(0.09 + b * 0.08)); f.addColorStop(0.8, hue(0));
      x.fillStyle = f; x.beginPath(); x.moveTo(bx - 4, -10); x.lineTo(bx + 4, -10); x.lineTo(bx + Math.sin(a + 0.11) * L, L); x.lineTo(bx + Math.sin(a - 0.11) * L, L); x.fill();
    }
    x.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      x.strokeStyle = COL[k]; x.globalAlpha = 0.1; x.beginPath();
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
    const over = state === "over", s = Math.min(W * 0.62, H * 0.34) / 690, cx = W / 2, cy = H * (over ? 0.31 : 0.33), z = Math.max(1, 2.6 * s); x.lineCap = "round"; x.lineWidth = 40 * s;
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
      x.strokeStyle = "#8B837A"; x.globalAlpha = 0.75 * Math.max(0, 1 - f / 0.6); x.lineWidth = 6 * S;
      for (const s of [-1, 1]) { x.save(); x.translate(m + s * 3 * S, c + f * f * 900 * S); x.rotate(s * f * 1.6); x.beginPath(); x.moveTo(s * 3 * S, -2.5 * S); x.lineTo(s * (e - a) * 0.22, 1.5 * S); x.lineTo((s * (e - a)) / 2, 0); x.stroke(); x.restore(); }
      x.globalAlpha = 1; return;
    }
    if (q.type === "once") {                                       // hält genau einen Sprung: nur Umriss
      x.globalAlpha = Math.max(0, 1 - f * 4); x.strokeStyle = "#F1ECE4"; bar(a - f * 60, e + f * 60, c, h); x.strokeStyle = "#0B0A09"; bar(a - f * 60, e + f * 60, c, h - 4 * S); x.globalAlpha = 1; return;
    }
    x.strokeStyle = COL[q.k]; x.globalAlpha = 0.15 + 0.1 * b + q.hit * 0.3; bar(a, e, c, h * 2.5); x.globalAlpha = 1; bar(a, e, c, h);
    if (q.type === "move") { x.fillStyle = "#0B0A09"; const d = Math.cos(g.t * q.sp + q.ph) > 0 ? S : -S; for (const s of [-9, 0, 9]) { const o = m + s * S; x.beginPath(); x.moveTo(o - d * 2.4, c - 3 * S); x.lineTo(o + d * 2.4, c); x.lineTo(o - d * 2.4, c + 3 * S); x.fill(); } }
    if (q.amp0 !== undefined) {                                    // Box: schießt nach oben
      const o = X(q.x + q.amp0), t = y - 24 * S, w = (clock * 1.6) % 1, r = 5 * S; x.fillStyle = "#1B1816"; x.strokeStyle = "#F1ECE4"; x.lineWidth = 1.6 * S; x.beginPath(); x.rect(o - 14 * S, t, 28 * S, 24 * S); x.fill(); x.stroke();
      x.strokeStyle = x.fillStyle = "#C8FF2E"; x.lineWidth = 2.4 * S; x.beginPath(); x.arc(o, t + 12 * S, 7 * S * (1 + b * 0.16 + q.hit * 0.3), 0, TAU); x.stroke(); disc(o, t + 12 * S, 2.6 * S);
      x.globalAlpha = 1 - w; x.beginPath(); x.moveTo(o - 7 * S, t - r - w * 9 * S); x.lineTo(o, t - r * 2.2 - w * 9 * S); x.lineTo(o + 7 * S, t - r - w * 9 * S); x.stroke(); x.globalAlpha = 1;
    }
  };
  const drawGame = () => {
    const p = g.p, b = beat();
    if (top > 30) {                                                // Bestwert-Marke
      const y = Y(top * 10); if (y > -20 && y < H + 20) { x.strokeStyle = x.fillStyle = "#F1ECE4"; x.globalAlpha = 0.5; x.setLineDash([2, 9]); x.lineCap = "round"; bar(X(0), X(W0), y, 2); x.setLineDash([]); x.font = "500 12px 'Space Grotesk',sans-serif"; x.textAlign = "right"; x.fillText(`${T.best} ${top}`, X(W0) - 12, y - 8); x.textAlign = "start"; x.globalAlpha = 1; }
    }
    for (const q of g.plats) drawPlat(q, b);
    for (const l of g.lasers) {                                    // Laser: erst dünn als Warnung, dann Strahl
      const y = Y(l.y); if (y < -30 || y > H + 30) continue; const q = g.beam(l), a = X(q.side ? 208 : 8), e = X(q.side ? 392 : 192);
      x.lineCap = "round"; x.strokeStyle = "#FF3D4A";
      if (q.on) { x.globalAlpha = 0.28; bar(a, e, y, 20 * S); x.globalAlpha = 1; bar(a, e, y, 6 * S); x.strokeStyle = "#FFE9E4"; bar(a, e, y, 2 * S); }
      else { x.globalAlpha = 0.35 + 0.5 * (Math.floor(clock * 14) % 2); x.setLineDash([3, 8]); bar(a, e, y, 2 * S); x.setLineDash([]); x.globalAlpha = 1; }
      x.fillStyle = "#F1ECE4"; for (const c of [0, 200, 400]) x.fillRect(X(c) - 4.5 * S, y - 10 * S, 9 * S, 20 * S);
    }
    for (const i of g.items) {                                     // J-Teile
      const a = X(i.x), c = Y(i.y) + Math.sin(clock * 3 + i.x) * 3, r = 9 * S; if (c < -30 || c > H + 30) continue; x.fillStyle = x.strokeStyle = COL[i.k]; x.globalAlpha = 0.2 + 0.1 * b; disc(a, c, r * 2); x.globalAlpha = 1;
      x.lineCap = "round"; x.lineWidth = 5 * S; x.beginPath(); x.moveTo(a + r * 0.75, c - r); x.lineTo(a + r * 0.75, c + r * 0.2); x.arc(a, c + r * 0.2, r * 0.75, 0, Math.PI); x.stroke();
    }
    for (const f of g.foes) {                                      // Störer: verzerrte Wellenringe
      const a = X(f.x), c = Y(f.y), r = f.r * S; if (c < -40 || c > H + 40) continue; x.fillStyle = "#F0563F"; x.globalAlpha = 0.2; disc(a, c, r * 1.8); x.globalAlpha = 1; x.fillStyle = "#0B0A09"; x.strokeStyle = "#F0563F"; x.lineWidth = 2.6 * S; x.lineJoin = "round"; x.beginPath();
      for (let i = 0; i < 40; i++) { const w = (i / 40) * TAU, z = r * (1 + (i % 2 ? 0.26 : -0.08) * (0.7 + 0.5 * Math.sin(clock * 17 + i * 1.7))); x.lineTo(a + Math.cos(w) * z, c + Math.sin(w) * z); }
      x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#F0563F"; disc(a, c, r * 0.3);
    }
    x.strokeStyle = "#C8FF2E"; x.lineCap = "round"; x.lineWidth = 3.4 * S; for (const s of g.shots) { x.beginPath(); x.moveTo(X(s.x), Y(s.y)); x.lineTo(X(s.x), Y(s.y + 15)); x.stroke(); }
    // Figur
    const fx = X(p.x), fy = Y(p.y), dead = state === "fall";
    if (p.wrap) { tail = []; p.wrap = false; } if (state === "run") { tail.unshift([p.x, p.y + 38 * 1.12]); tail.length = Math.min(tail.length, g.fly > 0 ? 26 : 15); }
    ribbons(tail.map(([a, c]) => [X(a), Y(c)]), S, dead ? 1 - st * 3 : 1);
    if (g.fly > 0) { const f = x.createLinearGradient(0, fy - 30 * S, 0, fy + 90 * S); f.addColorStop(0, "rgba(200,255,46,.55)"); f.addColorStop(1, "rgba(200,255,46,0)"); x.fillStyle = f; x.beginPath(); x.moveTo(fx - 13 * S, fy - 26 * S); x.lineTo(fx + 13 * S, fy - 26 * S); x.lineTo(fx + 30 * S, fy + 90 * S); x.lineTo(fx - 30 * S, fy + 90 * S); x.fill(); }
    if (Math.abs(p.run || 0) > 110) side = p.run > 0 ? 1 : -1; turn += (side - turn) * 0.4;
    const FZ = S * 1.12, o = { face: Math.max(0.5, Math.abs(turn)) * (turn < 0 ? -1 : 1), lean: clamp((p.run || 0) / 420, -1, 1), vy: p.vy, sq: p.sq, glow: dead ? "#F0563F" : g.fly > 0 ? "#FFFDF6" : hueB, spin: dead ? st * 5 * (p.x < 200 ? -1 : 1) : 0 };
    runner(fx, fy, FZ, o); if (p.x < 22) runner(fx + (W0 + 32) * S, fy, FZ, o); else if (p.x > W0 - 22) runner(fx - (W0 + 32) * S, fy, FZ, o);
    if (ox > 1) { x.fillStyle = "#0B0A09"; x.fillRect(0, 0, ox, H); x.fillRect(W - ox, 0, ox, H); x.strokeStyle = "rgba(241,236,228,.13)"; x.lineCap = "butt"; x.lineWidth = 1; x.lineJoin = "miter"; x.strokeRect(ox - 0.5, -2, W0 * S + 1, H + 4); }
  };
  const drawHud = () => {                                          // oben: Verlauf für Lesbarkeit, kleines J als Fortschritt
    const cx = W / 2 - 1, cy = hudY + 24, s = 46 / 690, h = cy + 62, f = x.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "#0B0A09"); f.addColorStop(0.5, "#0B0A09D0"); f.addColorStop(1, "#0B0A0900"); x.fillStyle = f; x.fillRect(0, 0, W, h);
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
      acc += dt; while (acc >= STEP && state === "run") { g.step(STEP); acc -= STEP; }
    } else if (state === "fall") { g.step(dt); if (st > 0.95) finish(); }
    x.clearRect(0, 0, W, H); backdrop();
    const on = !!g && ["run", "fall", "pause", "ready"].includes(state);
    if (on) {
      drawGame();
      for (const q of bits) { q.l -= dt * 2.2; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.95; q.vy = q.vy * 0.95 - 6; if (q.l > 0) { x.globalAlpha = q.l; x.fillStyle = q.c; disc(X(q.x), Y(q.y), 2.6 * q.l + 0.6); } }
      x.globalAlpha = 1; bits = bits.filter((q) => q.l > 0); drawHud(); if (state === "pause") { x.fillStyle = "rgba(11,10,9,.72)"; x.fillRect(0, 0, W, H); }
    } else drawJ();
    if (flash) { x.globalAlpha = flash * 0.22; x.fillStyle = "#FFFDF6"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
    if (on && shown !== g.score) num.textContent = shown = g.score; num.style.opacity = on ? 1 : 0;
  };

  // ── Bedienung ──
  const act = {
    go: begin, tilt: async () => { await setMode("tilt"); begin(); }, drag: async () => { await setMode("drag"); begin(); }, swap: async () => { await setMode(mode === "tilt" ? "drag" : "tilt"); begin(); },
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
  el.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  const key = (e) => {
    if (document.querySelector("#inst.open")) return;                // Anleitung liegt darüber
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
    cancelAnimationFrame(raf); if (snd) snd.stop(); if (ac) ac.close(); awake(false); live = null;
    for (const t of ["keydown", "keyup"]) removeEventListener(t, key, true); removeEventListener("deviceorientation", onTilt); removeEventListener("resize", size); document.removeEventListener("visibilitychange", hide);
    el.classList.remove("on"); setTimeout(() => el.remove(), 320); opts.onClose && opts.onClose(top); if (back && back.focus) back.focus({ preventScroll: true });
  };
  for (const t of ["keydown", "keyup"]) addEventListener(t, key, true); addEventListener("resize", size); document.addEventListener("visibilitychange", hide);

  size(); paintSnd(); menu(); last = performance.now(); raf = requestAnimationFrame(frame); requestAnimationFrame(() => el.classList.add("on"));
  live = { close, pause, begin, get game() { return g; }, get state() { return state; }, get mode() { return mode; } };
  return live;
}
