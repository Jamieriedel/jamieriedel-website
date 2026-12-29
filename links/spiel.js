/* ═══════════════════════════════════════════════
   AUF LINIE – das Spiel zum J-Icon.
   Vier Linien, ein Funke: Linie wechseln, bevor sie abreißt,
   Sterne sammeln, das J bauen. Jede Runde wird neu gewürfelt.

   Wird erst geladen, wenn jemand spielt (import() in index.html).
   Aufbau: Game = Regeln ohne Bild · Sound · open() = Bild und Bedienung.
   Stellschrauben: SPEED, NEED, HOP.
   ═══════════════════════════════════════════════ */
const COL = ["#FFB224", "#D3B386", "#F0563F", "#C8FF2E"];          // Linien von links nach rechts, wie im Icon
const NEED = 5;                                                     // Sterne pro Linie bis sie voll ist
const HOP = 0.13;                                                   // Sekunden pro Sprung
const SPEED = (t, js) => Math.min(0.92, 0.4 + t * 0.0065 + js * 0.03); // Bildschirmhöhen pro Sekunde
const PY = 0.72;                                                    // Höhe des Funkens im Bild

/* ───────── Regeln (d = Strecke in Bildschirmhöhen) ───────── */
export class Game {
  constructor(on = {}, rnd = Math.random) {
    Object.assign(this, { on, rnd, d: 0, t: 0, v: SPEED(0, 0), lane: 1, lx: 1, from: 1, hop: 0, fly: 0, off: 0, pts: 0, js: 0, got: [0, 0, 0, 0], dead: false, safe: 1, gen: 1 });
    this.segs = [0, 1, 2, 3].map(() => [[-1, 1]]);
    this.stars = [];
  }
  r(a, b) { return a + this.rnd() * (b - a); }
  add(k, a, b) {
    const s = this.segs[k], l = s[s.length - 1];
    if (l && a - l[1] < 0.07) l[1] = Math.max(l[1], b); else s.push([a, b]);
  }
  // Ein Stück Strecke: eine sichere Linie, die immer an die nächste anschließt, dazu Lockvögel
  chunk() {
    const v = this.v, a = this.gen, L = this.r(0.8, 1.35) * v, b = a + L, s = this.safe;
    this.add(s, a, b + v * Math.max(0.4, 0.64 - this.t * 0.003));
    for (const f of [0.38, 0.76]) this.stars.push({ k: s, d: a + L * (f + this.r(-0.08, 0.08)) });
    for (let k = 0; k < 4; k++) {
      if (k === s || this.rnd() > Math.max(0.36, 0.6 - this.t * 0.004)) continue;
      const q = a + L * this.r(0, 0.45), e = q + L * this.r(0.4, 0.8);
      this.add(k, q, e);
      if (this.rnd() < 0.55) this.stars.push({ k, d: (q + e) / 2 });
    }
    const opt = [s - 1, s + 1].filter((k) => k >= 0 && k < 4);
    let n = opt[Math.floor(this.rnd() * opt.length)];
    if (opt.length > 1 && this.rnd() < 0.65) {                      // lieber dahin, wo noch Sterne fehlen
      const miss = (dir) => [0, 1, 2, 3].filter((k) => (k - s) * dir > 0).reduce((m, k) => m + Math.max(0, NEED - this.got[k]), 0);
      n = miss(-1) > miss(1) ? s - 1 : s + 1;
    }
    this.safe = n; this.gen = b;
  }
  solid(k, d) { return this.segs[k].some((s) => d >= s[0] && d <= s[1]); }
  move(dir) {
    const n = this.lane + dir;
    if (this.dead || n < 0 || n > 3) return false;
    this.from = this.lx; this.lane = n; this.hop = HOP; return true;
  }
  step(dt) {
    if (this.dead) return;
    this.t += dt; this.v = SPEED(this.t, this.js); this.d += this.v * dt; this.pts += dt * 10;
    while (this.gen < this.d + 1.5) this.chunk();
    this.hop = Math.max(0, this.hop - dt);
    const p = 1 - this.hop / HOP; this.lx = this.from + (this.lane - this.from) * (1 - (1 - p) * (1 - p));
    const d = this.d, ground = this.hop <= 0 && this.solid(this.lane, d);
    if (this.hop <= 0) this.from = this.lane;
    if (ground || this.solid(this.lane, d)) this.fly = this.off = 0;
    else { this.fly += dt; if (this.hop <= 0) this.off += dt; if (this.off > 0.06 || this.fly > 0.42) { this.dead = true; this.on.dead && this.on.dead(); return; } }
    for (const s of this.stars) {
      if (s.x || s.k !== this.lane || Math.abs(this.lx - s.k) > 0.45 || s.d > d + 0.022 || s.d < d - 0.03) continue;
      s.x = true; this.pts += 10; this.on.star && this.on.star(s.k);
      if (this.got[s.k] < NEED && ++this.got[s.k] === NEED) {
        if (this.got.every((g) => g >= NEED)) { this.js++; this.pts += 100; this.got = [0, 0, 0, 0]; this.on.j && this.on.j(); }
        else this.on.line && this.on.line(s.k);
      }
    }
    if (this.stars.length > 60) this.stars = this.stars.filter((s) => s.d > d - 0.4);
    for (const s of this.segs) while (s.length > 1 && s[0][1] < d - 0.5) s.shift();
  }
  get score() { return Math.floor(this.pts); }
}

/* ───────── Musik: 140 BPM, mit jeder vollen Linie kommt eine Spur dazu ───────── */
export class Sound {
  constructor(ctx) {
    this.c = ctx; this.layers = 0; this.step = 0; this.next = 0; this.timer = 0;
    const comp = ctx.createDynamicsCompressor(); this.out = ctx.createGain(); this.out.gain.value = 0.55;
    this.out.connect(comp); comp.connect(ctx.destination);
    const n = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), b = n.getChannelData(0);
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
    const s = i % 16, bar = Math.floor(i / 16) % 4, L = this.layers;
    if (s % 4 === 0) this.tone("sine", 155, at, 0.24, 0.85, { to: 44 });
    if (L >= 1 && s % 4 === 2) this.hiss(at, 0.07, 0.16, 7500);
    if (L >= 2 && s % 4 !== 0) this.tone("sawtooth", [43.65, 43.65, 51.91, 38.89][bar], at, 0.11, 0.3, { lp: 260 });
    if (L >= 3 && [0, 3, 6, 10, 13].includes(s)) this.tone("square", [349.2, 415.3, 523.3, 622.3, 523.3][[0, 3, 6, 10, 13].indexOf(s)] * (bar === 3 ? 0.891 : 1), at, 0.16, 0.055, { lp: 1900 });
    if (L >= 4 && (s === 4 || s === 12)) this.hiss(at, 0.15, 0.22, 1600);
  }
  start() {
    this.stop(); this.step = 0; this.next = this.c.currentTime + 0.06;
    this.timer = setInterval(() => { while (this.next < this.c.currentTime + 0.14) { this.play16(this.step++, this.next); this.next += 60 / 140 / 4; } }, 40);
  }
  stop() { clearInterval(this.timer); this.timer = 0; }
  star(k) { const t = this.c.currentTime; this.tone("triangle", [698.5, 830.6, 1046.5, 1244.5][k], t, 0.22, 0.2); }
  line() { const t = this.c.currentTime; [698.5, 1046.5, 1397].forEach((f, i) => this.tone("triangle", f, t + i * 0.06, 0.3, 0.18)); }
  j() { const t = this.c.currentTime; [523.3, 698.5, 830.6, 1046.5, 1397].forEach((f, i) => this.tone("triangle", f, t + i * 0.07, 0.5, 0.2)); }
  fall() { this.stop(); this.tone("sawtooth", 330, this.c.currentTime, 0.6, 0.22, { to: 40, lp: 900 }); }
}

const TXT = {
  de: {
    name: "Auf <em>Linie</em>", how: "Tippe links oder rechts, um die Linie zu wechseln, bevor sie abreißt. Sammle Sterne und bau das J.",
    go: "Los geht's", again: "Nochmal", share: "Teilen", best: "Bestwert", fresh: "Neuer Bestwert", pts: "Punkte", built: (n) => (n ? `${n} × J gebaut` : "Das J wartet noch"),
    j: "J komplett", pause: "Pause", cont: "Weiter", close: "Schließen", sound: "Ton", save1: "Lust auf mehr?", save2: "Leg dir das J auf den Homebildschirm und spiel jederzeit weiter.", saveBtn: "Speichern",
    msg: (n) => `Ich hab ${n} Punkte bei „Auf Linie“. Schaffst du mehr?`, copied: "Link kopiert",
  },
  en: {
    name: "Stay on <em>line</em>", how: "Tap left or right to switch lines before yours breaks off. Collect stars and build the J.",
    go: "Let's go", again: "Again", share: "Share", best: "Best", fresh: "New best", pts: "points", built: (n) => (n ? `Built ${n} × J` : "The J is still waiting"),
    j: "J complete", pause: "Paused", cont: "Continue", close: "Close", sound: "Sound", save1: "Want more?", save2: "Put the J on your home screen and play any time.", saveBtn: "Save",
    msg: (n) => `I scored ${n} in “Stay on line”. Can you beat it?`, copied: "Link copied",
  },
};
const CSS = `
.sp{position:fixed;inset:0 0 calc(-1*var(--gap,0px));z-index:35;background:#0B0A09;color:#F1ECE4;font-family:var(--sans);opacity:0;transition:opacity .3s;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}
.sp.on{opacity:1}
.sp canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sp-top{position:absolute;inset:calc(env(safe-area-inset-top) + 14px) 18px auto;display:flex;align-items:center;justify-content:space-between;pointer-events:none}
.sp-n{font-size:30px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums;min-width:96px;transition:opacity .25s}
.sp-b{display:flex;gap:8px;pointer-events:auto}
.sp-b button{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgba(241,236,228,.09)}
.sp-b svg{width:20px;height:20px}
.sp-say{position:absolute;left:0;right:0;top:23%;text-align:center;font-family:var(--serif);font-style:italic;font-size:42px;opacity:0;pointer-events:none;text-shadow:0 2px 24px #0B0A09}
.sp-say.go{animation:spsay 1.3s ease-out}
@keyframes spsay{0%{opacity:0;transform:scale(.8)}18%{opacity:1;transform:scale(1.04)}70%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-14px)}}
.sp-p{position:absolute;inset:auto 0 0;max-width:460px;margin:0 auto;padding:0 22px calc(env(safe-area-inset-bottom) + 24px + var(--gap,0px));text-align:center;transition:opacity .3s,transform .45s var(--ease)}
.sp-p[data-off]{opacity:0;transform:translateY(24px);pointer-events:none;visibility:hidden;transition:opacity .2s,transform .2s,visibility 0s .2s}
.sp-p h2{font-weight:500;font-size:clamp(38px,11vw,50px);letter-spacing:-.03em;line-height:1}
.sp-p h2 em{font-family:var(--serif);font-weight:400;letter-spacing:-.01em}
.sp-p .big{font-size:clamp(64px,20vw,88px);font-weight:500;letter-spacing:-.05em;line-height:.95;font-variant-numeric:tabular-nums}
.sp-p p{font-size:16px;line-height:1.5;opacity:.82;margin:12px auto 0;max-width:32ch;text-wrap:balance}
.sp-p .meta{font-size:14.5px;margin-top:8px;opacity:.75;max-width:none}
.sp-p .meta b{color:#C8FF2E;font-weight:500}
.sp-row{display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:20px}
.sp-row button{height:54px;border-radius:18px;font-size:16.5px;font-weight:500;padding:0 22px}
.sp-row .m{background:#F1ECE4;color:#0B0A09}
.sp-row .m:only-child{grid-column:1/-1}
.sp-row .s{box-shadow:inset 0 0 0 1px rgba(241,236,228,.22)}
.sp-row button:active,.sp-save:active{opacity:.8}
.sp-save{width:100%;display:grid;grid-template-columns:46px 1fr auto;gap:13px;align-items:center;text-align:left;margin-top:10px;padding:12px 14px 12px 12px;border-radius:20px;background:rgba(241,236,228,.07);box-shadow:inset 0 0 0 1px rgba(241,236,228,.1)}
.sp-save img{width:46px;height:46px;border-radius:11px;display:block}
.sp-save b{display:block;font-size:15px;font-weight:500}
.sp-save small{display:block;font-size:12.5px;line-height:1.35;opacity:.7;margin-top:2px}
.sp-save i{font-style:normal;font-size:13.5px;font-weight:500;color:#C8FF2E}
@media (max-height:620px){.sp-p p{margin-top:8px;font-size:15px}.sp-row{margin-top:14px}.sp-p .big{font-size:60px}}
`;

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
export const best = () => Math.max(+store.get("jr-linie") || 0, Math.min(99999, parseInt(new URLSearchParams(location.search).get("best"), 10) || 0));

let live = null;
/* opts: lang, standalone, ios, onSave(button), onClose() */
export function open(opts = {}) {
  if (live) return live;
  const T = TXT[opts.lang] || TXT.de, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, back = document.activeElement;
  if (!document.getElementById("spCss")) { const st = document.createElement("style"); st.id = "spCss"; st.textContent = CSS; document.head.append(st); }
  const el = document.createElement("div"); el.className = "sp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", T.name.replace(/<[^>]+>/g, ""));
  el.innerHTML = `<canvas></canvas>
    <div class="sp-top"><span class="sp-n" aria-hidden="true"></span><div class="sp-b">
      <button type="button" data-a="sound" aria-label="${T.sound}"></button>
      <button type="button" data-a="close" aria-label="${T.close}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>
    <div class="sp-say" aria-live="polite"></div><div class="sp-p"></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s), cv = $("canvas"), x = cv.getContext("2d"), num = $(".sp-n"), say = $(".sp-say"), panel = $(".sp-p"), sndBtn = $('[data-a="sound"]');

  let W = 0, H = 0, state = "menu", m = 0, st = 0, g = null, last = 0, raf = 0, clock = 0, tint = 1, bits = [], trail = [], shown = -1, flash = 0, hudY = 14;
  let top = best(), ac = null, snd = null, mute = store.get("jr-linie-ton") === "0";
  const size = () => { const r = Math.min(2, devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; hudY = parseFloat(getComputedStyle($(".sp-top")).top) || 14; cv.width = W * r; cv.height = H * r; x.setTransform(r, 0, 0, r, 0, 0); };

  // ── Ton ──
  const paintSnd = () => {
    sndBtn.setAttribute("aria-pressed", String(!mute));
    sndBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${mute ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'}</svg>`;
  };
  const wake = () => {
    if (mute) return;
    try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); snd = new Sound(ac); } if (ac.state !== "running") ac.resume(); } catch { snd = null; }
  };
  const layers = () => (g ? (g.js ? 4 : g.got.filter((n) => n >= NEED).length) : 0);
  const hum = (n) => { try { navigator.vibrate && navigator.vibrate(n); } catch {} };

  // ── Runde ──
  const shout = (t) => { say.textContent = t; say.classList.remove("go"); void say.offsetWidth; say.classList.add("go"); };
  const burst = (k, n) => { const px = X(g.lx, g.d), py = PY * H; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 190; bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: COL[k] }); } };
  const begin = () => {
    wake(); bits = []; trail = []; shown = -1;
    g = new Game({
      star: (k) => { burst(k, 9); if (snd && !mute) snd.star(k); hum(8); },
      line: () => { if (snd) { snd.layers = layers(); if (!mute) snd.line(); } hum(20); },
      j: () => { flash = 1; for (let k = 0; k < 4; k++) burst(k, 14); shout(T.j); if (snd) { snd.layers = 4; if (!mute) snd.j(); } hum([20, 40, 60]); },
      dead: () => { burst(g.lane, 16); if (snd && !mute) snd.fall(); else if (snd) snd.stop(); hum(90); to("fall"); },
    });
    if (snd) { snd.layers = 0; if (!mute) snd.start(); }
    panel.dataset.off = ""; to("out");
  };
  const to = (s) => { state = s; st = 0; };
  const finish = () => {
    const n = g.score, fresh = n > top; if (fresh) { top = n; store.set("jr-linie", String(n)); }
    if (opts.ios && !opts.standalone) carry(top);
    panel.innerHTML = `<div class="big">${n}</div><p class="meta">${fresh ? `<b>${T.fresh}</b>` : `${T.best} ${top}`} · ${T.built(g.js)}</p>
      <div class="sp-row"><button type="button" class="m" data-a="go">${T.again}</button><button type="button" class="s" data-a="share">${T.share}</button></div>
      ${opts.standalone ? "" : `<button type="button" class="sp-save" data-a="save"><img src="icon-192.png?v=2" alt=""><span><b>${T.save1}</b><small>${T.save2}</small></span><i>${T.saveBtn}</i></button>`}`;
    delete panel.dataset.off; panel.style.pointerEvents = "none"; setTimeout(() => { panel.style.pointerEvents = ""; const b = panel.querySelector(".m"); if (b && state === "over") b.focus({ preventScroll: true }); }, 350);
    to("over");
  };
  // Auf dem iPhone hat die gespeicherte App einen eigenen Speicher: Der Bestwert reist in der Startadresse mit
  const carry = (n) => {
    const l = document.querySelector("link[rel=manifest]"), abs = (p) => new URL(p, location.origin + "/links/").href; if (!l) return;
    l.href = "data:application/manifest+json," + encodeURIComponent(JSON.stringify({ name: "Jamie-Lee Riedel", short_name: "Jamie", id: abs("./"), start_url: abs("./?best=" + n), scope: abs("./"), display: "standalone", background_color: "#0B0A09", theme_color: "#0B0A09",
      icons: [192, 512].map((s) => ({ src: abs(`icon-${s}.png?v=2`), sizes: `${s}x${s}`, type: "image/png" })) }));
  };
  const menu = () => {
    panel.innerHTML = `<h2>${T.name}</h2><p>${T.how}</p>${top ? `<p class="meta">${T.best} ${top}</p>` : ""}<div class="sp-row"><button type="button" class="m" data-a="go">${T.go}</button></div>`;
    delete panel.dataset.off; panel.querySelector(".m").focus({ preventScroll: true });
  };
  const pause = () => {
    if (state !== "run" && state !== "ready" && state !== "out") return;
    if (snd) snd.stop(); m = 1; to("pause");
    panel.innerHTML = `<h2>${T.pause}</h2><div class="sp-row"><button type="button" class="m" data-a="cont">${T.cont}</button></div>`; delete panel.dataset.off; panel.querySelector(".m").focus({ preventScroll: true });
  };
  const share = async (b) => {
    const url = location.origin + "/links/#spiel", text = T.msg(g.score);
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + " " + url); b.textContent = T.copied; } } catch {}
  };

  // ── Zeichnen ──
  const lerp = (a, b, t) => a + (b - a) * t, ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const gap = () => Math.min(W * 0.2, 104);
  const sway = (d) => (calm || !g ? 0 : Math.min(1, g.t * 0.012 + g.js * 0.25) * gap() * 0.62 * (Math.sin(d * 2.3) + 0.45 * Math.sin(d * 4.1 + 1)));
  const X = (k, d) => W / 2 + (k - 1.5) * gap() + sway(d) - sway(g ? g.d : 0);
  // Punkt auf Linie k des J, u = 0 (oben) bis 1 (Hakenende)
  const J = (k, u, cx, cy, s) => { const R = (94 + 56 * k) * s, S = 370 * s, l = u * (S + Math.PI * R), yt = cy - 316 * s; if (l < S) return [cx + R, yt + l]; const a = (l - S) / R; return [cx + R * Math.cos(a), yt + S + R * Math.sin(a)]; };
  const jPath = (k, to1, cx, cy, s, mm = 0) => {
    x.beginPath(); const n = Math.max(2, Math.ceil(64 * to1));
    for (let i = 0; i <= n; i++) { const u = (i / n) * to1; let [a, b] = J(k, u, cx, cy, s); if (mm) { a = lerp(a, X(k, g ? g.d : 0), mm); b = lerp(b, u * (H + 60) - 30, mm); } i ? x.lineTo(a, b) : x.moveTo(a, b); }
  };
  const star = (px, py, r, c, a = 1) => {
    x.globalAlpha = a * 0.28; x.fillStyle = c; x.beginPath(); x.arc(px, py, r * 1.9, 0, 6.29); x.fill();
    x.globalAlpha = a; x.fillStyle = "#FFFDF6"; x.beginPath();
    for (let i = 0; i < 8; i++) { const q = (i * Math.PI) / 4 - Math.PI / 2, R = i % 2 ? r * 0.4 : r * 1.25; x.lineTo(px + Math.cos(q) * R, py + Math.sin(q) * R); }
    x.closePath(); x.fill(); x.globalAlpha = 1;
  };
  const drawJ = () => {
    const e = ease(m), s = Math.min(W * 0.66, H * 0.36) / 690, cx = W / 2, cy = H * (state === "menu" || state === "out" ? 0.33 : 0.31);
    const full = !g || state === "out" || g.js > 0; x.lineCap = "round";
    for (let k = 0; k < 4; k++) {
      x.strokeStyle = COL[k]; x.lineWidth = lerp(40 * s, 9, e);
      const f = full ? 1 : g.got[k] / NEED;
      if (f < 1) { x.globalAlpha = 0.17; jPath(k, 1, cx, cy, s, e); x.stroke(); x.globalAlpha = 1; }
      if (f > 0) { jPath(k, f, cx, cy, s, e); x.stroke(); }
    }
    if (m === 0 && !calm) for (let k = 0; k < 4; k++) { const u = (clock * 0.32 + k * 0.23) % 1.25; if (u <= 1) { const [a, b] = J(k, u, cx, cy, s); x.fillStyle = "#FFFDF6"; x.globalAlpha = Math.min(1, u * 8, (1 - u) * 8); x.beginPath(); x.arc(a, b, 11 * s, 0, 6.29); x.fill(); x.globalAlpha = 1; } }
  };
  const drawTrack = (dt) => {
    const d0 = g.d - (1 - PY) - 0.05, d1 = g.d + PY + 0.05, Y = (d) => (PY - (d - g.d)) * H, beat = snd && !mute && !calm ? Math.pow(1 - ((ac.currentTime * 140) / 60) % 1, 2) : 0;
    x.lineCap = "round"; x.lineJoin = "round";
    const line = (k, a, b) => { x.beginPath(); for (let d = a, i = 0; ; d += 0.014, i++) { const q = Math.min(d, b); i ? x.lineTo(X(k, q), Y(q)) : x.moveTo(X(k, q), Y(q)); if (q >= b) break; } };
    for (let k = 0; k < 4; k++) {
      x.strokeStyle = COL[k]; x.globalAlpha = 0.09; x.lineWidth = 2; line(k, d0, d1); x.stroke();
      for (const s of g.segs[k]) {
        if (s[1] < d0 || s[0] > d1) continue; line(k, Math.max(s[0], d0), Math.min(s[1], d1));
        x.globalAlpha = 0.13 + 0.07 * beat; x.lineWidth = 24; x.stroke(); x.globalAlpha = 1; x.lineWidth = 9; x.stroke();
      }
    }
    for (const s of g.stars) if (!s.x && s.d > d0 && s.d < d1) star(X(s.k, s.d), Y(s.d), 10 + Math.sin(clock * 6 + s.d * 9) * 1.3, COL[s.k]);
    // Funke mit Schweif
    const px = X(g.lx, g.d), fall = state === "fall" ? Math.min(1, st / 0.5) : 0;
    if (state === "run") trail.push([g.d, g.lx]); while (trail.length && trail[0][0] < g.d - 0.2) trail.shift();
    x.strokeStyle = "#FFFDF6"; x.lineCap = "butt";
    for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i], f = i / trail.length; x.globalAlpha = f * f * 0.75 * (1 - fall); x.lineWidth = 2 + f * 13; x.beginPath(); x.moveTo(X(a[1], a[0]), Y(a[0])); x.lineTo(X(b[1], b[0]), Y(b[0])); x.stroke(); }
    const r = (12 + (g.hop > 0 ? 5 * Math.sin((g.hop / HOP) * Math.PI) : 0)) * (1 - fall), py = PY * H + fall * 40;
    if (r > 0.4) { x.globalAlpha = 0.3; x.fillStyle = COL[g.lane]; x.beginPath(); x.arc(px, py, r * 2.1, 0, 6.29); x.fill(); x.globalAlpha = 1; x.fillStyle = "#FFFDF6"; x.beginPath(); x.arc(px, py, r, 0, 6.29); x.fill(); }
    x.globalAlpha = 1;
  };
  const drawMini = () => {                                         // kleines J oben in der Mitte: Fortschritt
    const cx = W / 2 - 1, cy = hudY + 24, s = 46 / 690, h = cy + 74; x.lineCap = "round";
    const f = x.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "#0B0A09"); f.addColorStop(0.56, "#0B0A09F2"); f.addColorStop(1, "#0B0A0900"); x.fillStyle = f; x.fillRect(0, 0, W, h);
    if (!top && g.t < 2.6) {                                       // erste Runde: zeigen, wo man tippt
      x.globalAlpha = Math.min(1, (2.6 - g.t) * 2) * (0.45 + 0.3 * Math.sin(clock * 7)); x.strokeStyle = "#F1ECE4"; x.lineWidth = 3; x.lineJoin = "round";
      for (const q of [-1, 1]) { const a = W / 2 + q * Math.min(W * 0.41, 230), b = H * 0.85; x.beginPath(); x.moveTo(a - q * 6, b - 13); x.lineTo(a + q * 6, b); x.lineTo(a - q * 6, b + 13); x.stroke(); }
      x.globalAlpha = 1;
    }
    for (let k = 0; k < 4; k++) { x.strokeStyle = COL[k]; x.lineWidth = 2.9; x.globalAlpha = 0.22; jPath(k, 1, cx, cy, s); x.stroke(); x.globalAlpha = 1; if (g.got[k]) { jPath(k, g.got[k] / NEED, cx, cy, s); x.stroke(); } }
    if (g.js) { x.fillStyle = "#F1ECE4"; x.font = "500 14px 'Space Grotesk',sans-serif"; x.textBaseline = "middle"; x.fillText("×" + g.js, cx + 30, cy); }
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.034, Math.max(0, (now - last) / 1000)); last = now; clock += dt; st += dt;
    if (state === "out") { m = Math.min(1, st / (calm ? 0.2 : 0.75)); if (m >= 1) to("run"); }
    else if (state === "ready") { if (st > 0.7) { to("run"); if (snd && !mute) snd.start(); } }
    else if (state === "run") g.step(dt);
    else if (state === "fall") { if (st > 0.6) { m = 1; to("back"); } }
    else if (state === "back") { m = Math.max(0, 1 - st / (calm ? 0.2 : 0.7)); if (m <= 0) finish(); }
    x.clearRect(0, 0, W, H);
    tint = lerp(tint, g ? g.lx : 1.5, 0.12); flash = Math.max(0, flash - dt * 1.4);
    const gl = x.createRadialGradient(W / 2, H * 1.02, 0, W / 2, H * 1.02, H * 0.62); gl.addColorStop(0, COL[Math.round(tint)] + "26"); gl.addColorStop(1, COL[Math.round(tint)] + "00"); x.fillStyle = gl; x.fillRect(0, 0, W, H);
    if (flash) { x.globalAlpha = flash * 0.2; x.fillStyle = "#FFFDF6"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
    const track = g && ["run", "fall", "pause", "ready"].includes(state);
    if (track) { if (state === "pause") x.globalAlpha = 0.3; drawTrack(dt); drawMini(); } else drawJ();
    for (const b of bits) { b.l -= dt * 2.2; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.95; b.vy *= 0.95; if (b.l > 0) { x.globalAlpha = b.l; x.fillStyle = b.c; x.beginPath(); x.arc(b.x, b.y, 2.6 * b.l + 0.6, 0, 6.29); x.fill(); } }
    x.globalAlpha = 1; bits = bits.filter((b) => b.l > 0);
    if (track && shown !== g.score) num.textContent = shown = g.score; num.style.opacity = track ? 1 : 0;
  };

  // ── Bedienung ──
  const act = { go: begin, cont: () => { panel.dataset.off = ""; wake(); last = performance.now(); to("ready"); }, close: () => close(), save: (b) => opts.onSave && opts.onSave(b), share,
    sound: () => { mute = !mute; store.set("jr-linie-ton", mute ? "0" : "1"); paintSnd(); if (mute) { if (snd) snd.stop(); } else { wake(); if (snd && (state === "run" || state === "out")) { snd.layers = layers(); snd.start(); } } } };
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) act[b.dataset.a](b); });
  const go = (dir) => { if (state === "run" && g.move(dir)) hum(5); };
  el.addEventListener("pointerdown", (e) => { if (!e.target.closest("[data-a]")) { e.preventDefault(); go(e.clientX < W / 2 ? -1 : 1); } });
  el.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  const key = (e) => {
    if (document.querySelector("#inst.open")) return;                // Anleitung liegt darüber
    const k = e.key, dir = k === "ArrowLeft" || k === "a" ? -1 : k === "ArrowRight" || k === "d" ? 1 : 0;
    if (dir) { e.stopPropagation(); e.preventDefault(); if (!e.repeat) go(dir); }
    else if (k === "Escape") { e.stopPropagation(); if (state === "run") pause(); else close(); }
    else if (k === "Tab") { const f = [...el.querySelectorAll("button")].filter((b) => !b.closest("[data-off]")), i = f.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    else if (k.startsWith("Arrow") || k === "Home" || k === "End" || k === "PageUp" || k === "PageDown") { e.stopPropagation(); e.preventDefault(); }
  };
  const hide = () => { if (document.hidden) { pause(); if (ac) ac.suspend(); } };
  const close = () => {
    cancelAnimationFrame(raf); if (snd) snd.stop(); if (ac) ac.close(); live = null;
    removeEventListener("keydown", key, true); removeEventListener("resize", size); document.removeEventListener("visibilitychange", hide);
    el.classList.remove("on"); setTimeout(() => el.remove(), 320); opts.onClose && opts.onClose(top); if (back && back.focus) back.focus({ preventScroll: true });
  };
  addEventListener("keydown", key, true); addEventListener("resize", size); document.addEventListener("visibilitychange", hide);

  size(); paintSnd(); menu(); last = performance.now(); raf = requestAnimationFrame(frame); requestAnimationFrame(() => el.classList.add("on"));
  live = { close, pause, go, begin, get game() { return g; }, get state() { return state; } };
  return live;
}
