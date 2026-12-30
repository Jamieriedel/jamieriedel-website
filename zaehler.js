/* Anonymer Zähler für jamieriedel.com. Schickt nur: welche Seite, welcher Knopf, optional ?von=… aus der Adresse.
   Keine Cookies, keine Kennung, keine Wiedererkennung. Server: server/peak-time, Auswertung: /zahlen/ */
(function () {
  'use strict';
  var API = window.__zaehlApi || 'https://peak-time.jamie-lee-riedel.workers.dev', q = window.__start || location.search, page = location.pathname.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/^\/+|\/+$/g, '').toLowerCase() || 'start';
  // "Nicht mitzählen": Knopf in der Datenschutzerklärung, gilt nur auf diesem Gerät
  var off = false; try { off = localStorage.getItem('jr-nz') === '1'; } catch (e) {}
  [].forEach.call(document.querySelectorAll('[data-nz]'), function (b) {
    var t = function () { b.textContent = off ? 'Du wirst nicht mitgezählt. Wieder mitzählen' : 'Nicht mitzählen'; }; t();
    b.addEventListener('click', function () { off = !off; try { off ? localStorage.setItem('jr-nz', '1') : localStorage.removeItem('jr-nz'); } catch (e) {} t(); });
  });
  var quiet = navigator.globalPrivacyControl || navigator.doNotTrack === '1' || (navigator.webdriver && !window.__zaehlApi) || navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  var seen = {};
  function send(e, once) {
    if (off || quiet || (once && seen[e])) return; seen[e] = 1;
    try { navigator.sendBeacon(API + '/z', JSON.stringify({ p: page, e: e })); } catch (x) {}
  }
  window.zaehle = send;
  send('', true);
  var von = /[?&]von=([a-z0-9-]{1,16})(?:&|$)/i.exec(q); if (von) send('von ' + von[1].toLowerCase(), true);

  // Links-Seite: welche Karte wurde angesehen (je Besuch einmal)
  var NAME = { start: 'Start', jalr: 'DJing', hinoko: 'Kaffee', foto: 'Fotografie', apps: 'Apps', kontakt: 'Kontakt' };
  if (page === 'links') {
    var look = function () { var c = NAME[document.body.dataset.card]; if (c && c !== 'Start') send('Karte ' + c, true); };
    new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ['data-card'] }); look();
  }
  var HOST = [[/^wa\.me$|whatsapp/, 'WhatsApp'], [/instagram/, 'Instagram'], [/soundcloud/, 'SoundCloud'], [/hinoko/, 'hinoko-Shop'], [/couple-app/, 'Couple-App öffnen'], [/^jamieriedel\.github\.io$/, 'Friends-App öffnen'], [/wavr/, 'WAVR öffnen'], [/github\.com/, 'GitHub']];
  var INST = { couple: 'Couple-App installieren', friends: 'Friends-App installieren', wavr: 'WAVR installieren' };
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('a,button'); if (!b) return;
    var n = '', c = page === 'links' && b.closest('.card') && NAME[b.closest('.card').id];
    if (b.hasAttribute('data-inst')) n = INST[b.getAttribute('data-inst')]; else if (b.hasAttribute('data-play')) n = 'Spiel starten'; else if (b.id === 'shareBtn' || b.id === 'instShare') n = 'Teilen'; else if (b.hasAttribute('download') || /\.vcf$|^blob:/.test(b.href || '') || b.id === 'vcf') n = 'Kontakt speichern';
    else if (b.tagName === 'A' && /^mailto:/.test(b.href)) n = c === 'DJing' ? 'Booking per E-Mail' : 'E-Mail'; else if (b.tagName === 'A' && /^tel:/.test(b.href)) n = 'Anruf';
    else if (b.tagName === 'A' && b.host && b.host !== location.host) { for (var i = 0; i < HOST.length; i++) if (HOST[i][0].test(b.hostname)) { n = HOST[i][1]; break; } }
    if (n) send('Klick ' + n + (c && /^(WhatsApp|Instagram|E-Mail)$/.test(n) ? ' (' + c + ')' : ''));
  }, true);
})();
