/* Bestenliste für "Peak Time". Ohne Konto: Ein Name gehört dem Gerät, das ihn zuerst nimmt (zufälliger Schlüssel).
   Gespeichert werden nur Name, Punkte, Stufe, Tag und ein Hash des Schlüssels. Keine IP, keine Kennungen.
   GET  /top?n=NAME            Liste, dazu die eigene Umgebung
   POST /score {n,k,s,st,d}    Punkte eintragen (nur wenn höher), d = Dauer der Runde in Sekunden
   POST /delete {n,k}          eigenen Eintrag löschen
   POST /back {n,k,s,st}       eigenen Eintrag auf einen niedrigeren Stand zurücksetzen (0 = weg), wenn jemand anderes gespielt hat
   Zähler für die Website, nur Summen je Tag, Seite und Ereignis:
   POST /z {p,e}               eins hochzählen (e leer = Aufruf)
   GET  /zahlen?t=TAGE         Auswertung, nur mit Schlüssel (Authorization: Bearer …) */
import { DurableObject } from "cloudflare:workers";

const ORIGINS = ["https://jamieriedel.com", "https://www.jamieriedel.com"];
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,18}[\p{L}\p{N}.]$/u;                 // 2 bis 20 Zeichen, gleich wie in links/spiel.js
const BAD = /h[i1]tl|naz[i1]|he[i1]lh|s[i1]egh|f[i1]ck|f[o0]tz|hure|nutte|schlamp|wichs|n[i1]gg|neger|fuck|cunt|bitch|whore|rap[e3]|porn|kanak|schwuchtel|faggot|judensau|jamieriedel/;
const GESPERRT = [];                                                  // Namen, die du raushaben willst, z. B. ["Blöder Name"]
export const fold = (n) => n.normalize("NFKC").toLowerCase().replace(/[ ._-]/g, "");
export const cleanName = (n) => { n = String(n ?? "").normalize("NFKC").trim().replace(/\s+/g, " "); return NAME.test(n) && !BAD.test(fold(n)) && !GESPERRT.some((g) => fold(g) === fold(n)) ? n : null; };
// Grob plausibel: mehr als rund 95 Punkte pro Sekunde schafft auch der beste Lauf nicht
export const plausible = (s, d) => Number.isInteger(s) && s > 0 && s <= 60000 && Number.isFinite(d) && d > 0 && s <= 250 + d * 95;
const hash = async (k) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("peak:" + k)))].map((b) => b.toString(16).padStart(2, "0")).join("");

const ZAHLEN_HASH = "ead67a1aa5a2873941ddf2bc7b9d4b25af625c481033e6f5676a6b018b94135a";   // SHA-256 des Schlüssels zur Auswertung, der Schlüssel selbst steht nirgends im Code
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const tag = (ms = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(ms);

export default {
  async fetch(req, env) {
    const o = req.headers.get("Origin") || "", ok = ORIGINS.includes(o) || (env.LOKAL && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o));
    const H = { Vary: "Origin", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...(ok ? { "Access-Control-Allow-Origin": o } : {}) };
    const out = (b, s = 200) => Response.json(b, { status: s, headers: H });
    const url = new URL(req.url), db = () => env.SCORES.get(env.SCORES.idFromName("alle"), { locationHint: "weur" }), zd = () => env.ZAHLEN.get(env.ZAHLEN.idFromName("alle"), { locationHint: "weur" });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...H, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Max-Age": "86400" } });
    try {
      if (req.method === "GET" && url.pathname === "/top") return out(await db().top(url.searchParams.get("n") || ""));
      if (req.method === "GET" && url.pathname === "/zahlen") {
        const k = (req.headers.get("Authorization") || "").replace(/^Bearer /, ""); if ((await sha("zahlen:" + k)) !== ZAHLEN_HASH) return out({ err: "schluessel" }, 401);
        return out(await zd().lesen(Math.max(1, Math.min(366, parseInt(url.searchParams.get("t"), 10) || 30))));
      }
      if (req.method !== "POST" || !ok) return out({ err: "nein" }, req.method === "POST" ? 403 : 404);
      if (Number(req.headers.get("Content-Length") || 0) > 500) return out({ err: "zu gross" }, 413);
      const raw = await req.text(); if (raw.length > 500) return out({ err: "zu gross" }, 413);
      let b; try { b = JSON.parse(raw); } catch { b = null; }
      if (url.pathname === "/z") {
        if (!b || !/^[a-z0-9\/-]{1,40}$/.test(b.p) || typeof b.e !== "string" || !/^(|(von|Karte|Klick|Anfrage) [\p{L}\p{N} ().-]{1,40})$/u.test(b.e)) return out({ err: "form" }, 400);
        await zd().plus(await hash(req.headers.get("CF-Connecting-IP") || "?"), b.p, b.e); return new Response(null, { status: 204, headers: H });
      }
      const n = b && cleanName(b.n), k = b && typeof b.k === "string" && /^[\w-]{16,64}$/.test(b.k) ? b.k : null;
      if (!n) return out({ err: "name" }, 400); if (!k) return out({ err: "key" }, 400);
      const who = await hash(req.headers.get("CF-Connecting-IP") || "?"), h = await hash(k);
      if (url.pathname === "/delete") return out(await db().remove(n, h));
      if (url.pathname === "/back") { if (!Number.isInteger(b.s) || b.s < 0) return out({ err: "punkte" }, 400); return out(await db().back(n, h, b.s, Math.max(0, Math.min(9, b.st | 0)))); }
      if (url.pathname !== "/score") return out({ err: "nein" }, 404);
      if (!plausible(b.s, b.d)) return out({ err: "punkte" }, 400);
      const r = await db().add(who, n, h, b.s, Math.max(0, Math.min(9, b.st | 0))); return out(r, r.err === "vergeben" ? 409 : r.err ? 429 : 200);
    } catch (e) { console.error("peak-time", e && e.message); return out({ err: "server" }, 500); }
  },
};

export class Scores extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.rate = new Map();   // Bremse nur im Arbeitsspeicher
    this.sql.exec("CREATE TABLE IF NOT EXISTS s (f TEXT PRIMARY KEY, n TEXT NOT NULL, k TEXT NOT NULL, s INTEGER NOT NULL, st INTEGER NOT NULL, t TEXT NOT NULL)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS s_s ON s (s DESC, t)");
    for (const g of GESPERRT) this.sql.exec("DELETE FROM s WHERE f = ?", fold(g));
  }
  top(name) {
    const top = this.sql.exec("SELECT n, s, st FROM s ORDER BY s DESC, t LIMIT 50").toArray(), total = this.sql.exec("SELECT COUNT(*) c FROM s").one().c;
    const me = name ? this.sql.exec("SELECT n, s FROM s WHERE f = ?", fold(String(name).slice(0, 40))).toArray()[0] : null;
    return { top, total, me: me ? { n: me.n, s: me.s, r: this.sql.exec("SELECT COUNT(*) c FROM s WHERE s > ?", me.s).one().c + 1 } : null };
  }
  add(who, n, k, s, st) {
    const now = Date.now(), hits = (this.rate.get(who) || []).filter((t) => now - t < 60000);
    if (hits.length >= 20) return { err: "langsam" }; hits.push(now); this.rate.set(who, hits); if (this.rate.size > 2000) this.rate.clear();
    const f = fold(n), old = this.sql.exec("SELECT k, s, st FROM s WHERE f = ?", f).toArray()[0], day = new Date(now).toISOString().slice(0, 10);
    if (old && old.k !== k) return { err: "vergeben" };
    if (!old) this.sql.exec("INSERT INTO s (f, n, k, s, st, t) VALUES (?, ?, ?, ?, ?, ?)", f, n, k, s, st, day);
    else if (s > old.s) this.sql.exec("UPDATE s SET n = ?, s = ?, st = ?, t = ? WHERE f = ?", n, s, st, day, f);
    // Aufräumen: nach zwei Jahren weg, höchstens 5000 Einträge
    this.sql.exec("DELETE FROM s WHERE t < ?", new Date(now - 730 * 864e5).toISOString().slice(0, 10));
    this.sql.exec("DELETE FROM s WHERE f IN (SELECT f FROM s ORDER BY s DESC, t LIMIT -1 OFFSET 5000)");
    return { ...this.top(n), prev: old ? { s: old.s, st: old.st } : null };
  }
  back(n, k, s, st) {
    const f = fold(n), old = this.sql.exec("SELECT k, s FROM s WHERE f = ?", f).toArray()[0]; if (!old || old.k !== k || s >= old.s) return { ok: false };
    if (s) this.sql.exec("UPDATE s SET s = ?, st = ? WHERE f = ?", s, st, f); else this.sql.exec("DELETE FROM s WHERE f = ?", f); return { ok: true };
  }
  remove(n, k) { const f = fold(n), old = this.sql.exec("SELECT k FROM s WHERE f = ?", f).toArray()[0]; if (!old || old.k !== k) return { ok: false }; this.sql.exec("DELETE FROM s WHERE f = ?", f); return { ok: true }; }
}

/* Zähler: eine Zeile je Tag, Seite und Ereignis. Keine IP, keine Kennung, keine Uhrzeit */
export class Zahlen extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.rate = new Map(); this.min = 0;
    this.sql.exec("CREATE TABLE IF NOT EXISTS z (d TEXT NOT NULL, p TEXT NOT NULL, e TEXT NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (d, p, e)) WITHOUT ROWID");
  }
  plus(who, p, e) {
    const m = Math.floor(Date.now() / 60000); if (m !== this.min) { this.min = m; this.rate.clear(); }   // Bremse: 60 je Minute, nur im Arbeitsspeicher
    const n = (this.rate.get(who) || 0) + 1; this.rate.set(who, n); if (n > 60) return;
    const d = tag(), da = this.sql.exec("SELECT 1 FROM z WHERE d = ? AND p = ? AND e = ?", d, p, e).toArray().length;
    if (!da) { if (this.sql.exec("SELECT COUNT(*) c FROM z WHERE d = ?", d).one().c >= 400) return; this.sql.exec("DELETE FROM z WHERE d < ?", tag(Date.now() - 730 * 864e5)); }
    this.sql.exec("INSERT INTO z (d, p, e, c) VALUES (?, ?, ?, 1) ON CONFLICT (d, p, e) DO UPDATE SET c = c + 1", d, p, e);
  }
  lesen(t) { const ab = tag(Date.now() - (t - 1) * 864e5); return { heute: tag(), ab, z: this.sql.exec("SELECT d, p, e, c FROM z WHERE d >= ? ORDER BY d", ab).toArray() }; }
}
