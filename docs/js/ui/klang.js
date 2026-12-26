/* Nebelholm – Klang: Spielgeräusche, Meer und Musik mit getrennten Reglern
   Ersetzt NH.ui.ton aus basis.js. Die dort live erzeugten Töne bleiben als Reserve, falls eine Datei fehlt.
   Alle Dateien in klang/ sind selbst berechnet, siehe werkzeug/klang/.
   Browser erlauben Ton erst nach einer Berührung, bis dahin wird auch nichts geladen. */
(() => {
  const NH = globalThis.NH;
  const { h, merk, blatt, sym, leere } = NH.ui;
  const reserve = NH.ui.ton;
  const PFAD = 'klang/';
  const DATEIEN = ['wurf', 'steg', 'siedlung', 'stadt', 'ritt', 'kampf', 'raub', 'abwurf', 'ernte_holz', 'ernte_lehm', 'ernte_schafe', 'ernte_stroh', 'ernte_stein', 'handel', 'kontor', 'karte', 'tippen', 'sturmhorn', 'dran', 'angebot', 'orden', 'sieg', 'nein', 'wal', 'moewen', 'rakete', 'feuerwerk', 'ruf'];
  const NAME = { zug: 'dran', bau: 'siedlung', nebel: 'kampf', ertrag: 'karte' };           // Namen aus basis.js
  const RESERVE = { dran: 'zug', steg: 'bau', siedlung: 'bau', stadt: 'bau', kampf: 'nebel', sturmhorn: 'nebel', handel: 'karte', kontor: 'karte', tippen: 'karte', raub: 'karte', orden: 'sieg' };

  const altAn = merk.lies('ton');
  const wahl = { an: altAn !== false, effekte: 0.8, musik: 0.5, meer: 0.4, ...merk.lies('klang') };
  const sichern = () => merk.schreib('klang', wahl);

  let ctx = null, wege = null, frei = false;
  const puffer = new Map(), fehlt = new Set();
  const imSpiel = () => document.body.dataset.ansicht === 'spiel';
  /** Regler 0 bis 1 auf Lautstärke, unten feiner als oben */
  const kurve = (v) => v * v;
  const MUSIK = 2.4;                  // die Stücke sind leise abgemischt, das hebt sie auf das Maß der Geräusche
  const blende = (knoten, ziel, s = 0.3) => { const g = knoten.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(ziel, t + s); };

  /* ---------- Start nach der ersten Berührung ---------- */
  const baue = () => {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* nur Safari: Stummschalter am Handy gilt, fremde Musik läuft weiter */ }
    ctx = new AC();
    const g = (ziel, v = 1) => { const k = ctx.createGain(); k.gain.value = v; k.connect(ziel); return k; };
    const grenze = ctx.createDynamicsCompressor();
    grenze.threshold.value = -8; grenze.ratio.value = 8; grenze.connect(ctx.destination);
    const alles = g(grenze, wahl.an ? 1 : 0);
    const musik = g(alles, kurve(wahl.musik) * MUSIK);
    wege = { alles, effekte: g(alles, kurve(wahl.effekte)), musik, ducken: g(musik), meer: g(alles, 0) };
    return true;
  };
  const beruehrt = () => {
    if (!wahl.an || !baue()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!frei) { frei = true; musik.entsperre(); }
    lade(); umgebung.pruefe(); musik.pruefe();
  };
  for (const art of ['pointerup', 'touchend', 'keydown']) document.addEventListener(art, beruehrt, { capture: true, passive: true });

  let geladen = false;
  const lade = () => {
    if (geladen || !ctx || !wahl.an || ['start', 'karten', 'regeln'].includes(document.body.dataset.ansicht)) return; // schon beim Einrichten einer Partie
    geladen = true;
    for (const n of DATEIEN) fetch(`${PFAD}${n}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => new Promise((ja, nein) => ctx.decodeAudioData(b, ja, nein))).then((b) => puffer.set(n, b)).catch((e) => { fehlt.add(n); console.warn('Klang fehlt', n, e); });
  };

  /* ---------- Einzelne Klänge ---------- */
  /** art spielen. warte: Sekunden bis zum Start, ende: nach so vielen Sekunden ausblenden. Gibt die Dauer zurück. */
  const klinge = (art, { warte = 0, laut = 1, ende = 0, streu = 0.04, weg = 'effekte' } = {}) => {
    const n = NAME[art] || art;
    if (!wahl.an || !ctx || !wahl[weg]) return 0;
    if (document.hidden && n !== 'dran') return 0;
    const b = puffer.get(n);
    if (!b && !fehlt.has(n)) return 0;                             // lädt noch
    if (!b) { const r = RESERVE[n] || (n.startsWith('ernte_') ? 'ertrag' : art); if (weg === 'effekte' && !document.hidden) { reserve.an = true; setTimeout(() => wahl.an && reserve.spiel(r), warte * 1000); } return 0.4; }
    const q = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + warte;
    q.buffer = b;
    q.playbackRate.value = 1 + (Math.random() * 2 - 1) * streu;    // jedes Mal ein wenig anders
    g.gain.value = laut;
    q.connect(g).connect(wege[weg]);
    q.start(t);
    if (ende && ende < b.duration) { g.gain.setValueAtTime(laut, t + ende); g.gain.linearRampToValueAtTime(0, t + ende + 0.35); q.stop(t + ende + 0.4); }
    return ende || b.duration;
  };

  let belegt = 0;                     // bis zu dieser Zeit (ctx) läuft eine Folge von Ereignissen
  let losAm = -1e9;
  const ueberfall = (sek, warte = 0) => {
    klinge('ritt', { warte, ende: sek });
    klinge('kampf', { warte: warte + sek });
    musik.ducke(warte + sek + 1.6);
    if (ctx) belegt = Math.max(belegt, ctx.currentTime + warte + sek + 1.2);
    musik.reiter(warte + sek + 1.2);
  };
  /* Am 3D-Brett geben die Reiter selbst den Takt vor */
  document.addEventListener('nebelholm:brett', (e) => {
    const d = e.detail || {};
    if (d.was === 'reiter-los') { losAm = performance.now(); ueberfall(Math.min(3, Math.max(0.8, (d.dauer || 1200) / 1000))); }
    else if (d.was === 'wal-auf') klinge('wal', { weg: 'meer', laut: 1.6 });
    else if (d.was === 'abend') umgebung.nacht = true;
    else if (d.was === 'morgen') umgebung.nacht = false;
  });

  const BAUTEN = { steg: 'steg', huette: 'siedlung', turm: 'stadt' };
  /** Welcher Klang gehört zu einem Protokolleintrag? [Name, Abstand zum nächsten, Rang, Lautstärke] */
  const klangZu = (e, s, ich) => {
    switch (e.t) {
      case 'bau': case 'gruendung': return [[BAUTEN[e.was] || 'siedlung', 0.9, 6]];
      case 'ertrag': {
        const da = new Set(Object.values(e.karten || {}).flatMap((k) => Object.keys(k).filter((r) => k[r] > 0)));
        const meins = e.karten?.[ich] || {};
        return [...new Set((e.felder || []).map((f) => NH.LAND[s.karte.felder[f].land]?.rohstoff))].filter((r) => r && da.has(r)).map((r) => [`ernte_${r}`, 0.5, 3, meins[r] ? 1 : 0.5]);
      }
      case 'nebel': return [['nebel', 1.2, 9]];
      case 'raub': return [['raub', 0.5, 7]];
      case 'abwurf': return [['abwurf', 0.5, 4]];
      case 'handel': return [['handel', 0.6, 5]];
      case 'kontor': return [['kontor', 0.6, 5]];
      case 'logbuch': return [[e.art === 'nebelhorn' ? 'sturmhorn' : 'karte', 0.6, 7]];
      case 'logbuchKauf': return [['karte', 0.4, 4]];
      case 'laengster': case 'lautestes': return e.p == null ? [] : [['orden', 1, 8]];
      default: return [];
    }
  };
  /** Neue Einträge hörbar machen. Die Spielansicht reicht jeden Eintrag genau einmal herein, beim Neuladen keinen alten. */
  const protokoll = (neue, { s, ich, gerollt }) => {
    musik.stand(s);
    if (!ctx || !wahl.an || document.hidden) return;
    let folge = neue.flatMap((e) => (e.t === 'wurf' ? (gerollt ? [] : [['wurf', 0.7, 5]]) : klangZu(e, s, ich)));
    if (folge.length > 4) { const besten = new Set([...folge].sort((a, b) => b[2] - a[2]).slice(0, 3)); folge = folge.filter((x) => besten.has(x)); } // nach einer Pause nicht alles nachholen
    let t = folge[0]?.[0] === 'raub' ? Math.min(3.5, Math.max(0, belegt - ctx.currentTime)) : 0; // der Griff in die Tasche kommt nach dem Kampf
    for (const [n, abstand, , laut = 1] of folge) {
      if (n === 'nebel') { const w = t; belegt = Math.max(belegt, ctx.currentTime + w + 2.4); setTimeout(() => { if (performance.now() - losAm > 900) ueberfall(1, w); }, 350); } // flaches Brett, dort reitet niemand
      else klinge(n, { warte: t, laut });
      t += abstand;
    }
    if (folge.length) belegt = Math.max(belegt, ctx.currentTime + t);
  };
  const spiel = (art) => {
    if (!ctx || !wahl.an) return;
    if (art === 'zug') return klinge('dran', { streu: 0, warte: document.hidden ? 0 : Math.min(3.5, Math.max(0, belegt - ctx.currentTime)) });
    if (art === 'sieg') musik.ducke(7, 0);
    if (art === 'feuerwerk') return klinge(art, { streu: 0.22, laut: 0.45 + Math.random() * 0.55 }); // viele kurz hintereinander, keines wie das andere
    klinge(art, { streu: art === 'sieg' ? 0 : 0.04 });
  };

  /* ---------- Meer und Wind, im Browser erzeugt ---------- */
  const umgebung = {
    nacht: false, laeuft: false, uhr: null,
    pruefe() {
      if (!ctx) return;
      const soll = wahl.an && wahl.meer > 0 && imSpiel() && !document.hidden;
      if (soll && !umgebung.laeuft) umgebung.starte();
      if (umgebung.laeuft) blende(wege.meer, soll ? kurve(wahl.meer) : 0, soll ? 1.5 : 0.4);
      clearTimeout(umgebung.uhr);
      if (soll) umgebung.moewe();
    },
    starte() {
      umgebung.laeuft = true;
      const n = ctx.sampleRate * 7, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      let tief = 0;
      for (let i = 0; i < n; i++) { tief = 0.985 * tief + 0.015 * (Math.random() * 2 - 1); d[i] = tief * 4 + (Math.random() * 2 - 1) * 0.12; }
      for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[n - 4000 + i] * (1 - i / 4000); // Nahtstelle
      const schicht = (art, f, guete, laut, hub, takt) => {
        const q = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain();
        q.buffer = b; q.loop = true; q.loopEnd = (n - 4000) / ctx.sampleRate; q.playbackRate.value = 0.9 + Math.random() * 0.2;
        k.type = art; k.frequency.value = f; k.Q.value = guete; g.gain.value = laut; o.frequency.value = takt; og.gain.value = hub;
        o.connect(og).connect(g.gain); q.connect(k).connect(g).connect(wege.meer); q.start(0, Math.random() * 5); o.start();
      };
      schicht('lowpass', 420, 0.3, 0.30, 0.16, 0.11);  // Dünung
      schicht('bandpass', 1500, 0.5, 0.16, 0.12, 0.077); // Brandung
      schicht('bandpass', 520, 2.5, 0.10, 0.07, 0.043);  // Wind
    },
    moewe() { umgebung.uhr = setTimeout(() => { if (!umgebung.nacht) klinge('moewen', { weg: 'meer', laut: 0.5 + Math.random() * 0.4, streu: 0.12 }); umgebung.moewe(); }, 22000 + Math.random() * 38000); },
  };

  /* ---------- Musik: ruhig, dunkel nach einem Überfall, festlich kurz vor dem Sieg ---------- */
  const musik = {
    spieler: [], jetzt: null, letztes: null, lage: 'ruhig', letzterRitt: -1e9, uhr: null, ritt: null,
    /** Zwei Abspieler schon in der ersten Berührung freischalten, sonst dürfen sie auf dem iPhone später nicht wechseln */
    entsperre() {
      musik.spieler = [0, 1].map(() => {
        const a = new Audio(); a.preload = 'none'; a.src = PFAD + 'tippen.mp3';
        const g = ctx.createGain(); g.gain.value = 0;
        ctx.createMediaElementSource(a).connect(g).connect(wege.ducken);
        const p = { a, g, name: null };
        a.addEventListener('ended', () => { if (musik.jetzt === p && p.name) { musik.jetzt = null; clearTimeout(musik.uhr); musik.uhr = setTimeout(musik.pruefe, 5000); } });
        const v = a.play(); if (v) v.then(() => { if (!p.name) a.pause(); }).catch(() => {});
        return p;
      });
    },
    soll: () => wahl.an && wahl.musik > 0 && imSpiel() && !document.hidden && frei,
    naechstes() {
      if (musik.lage === 'dunkel') { musik.lage = musik.danach || 'ruhig'; return 'reiter'; }
      if (musik.lage === 'fest' && musik.letztes !== 'fest') return 'fest';
      return musik.letztes === 'hafen' ? 'glut' : 'hafen';
    },
    pruefe() {
      if (!ctx || !frei) return;
      if (!musik.soll()) { clearTimeout(musik.uhr); if (musik.jetzt) musik.jetzt.a.pause(); return; }
      if (!musik.jetzt) musik.wechsle(musik.naechstes(), 1.5);
      else if (musik.jetzt.a.paused && !musik.jetzt.a.ended) musik.jetzt.a.play().catch(() => {});
    },
    wechsle(name, s = 2.5) {
      clearTimeout(musik.uhr);
      const alt = musik.jetzt, neu = musik.spieler.find((p) => p !== alt);
      if (alt) { blende(alt.g, 0, s); setTimeout(() => { if (musik.jetzt !== alt) alt.a.pause(); }, s * 1000 + 50); }
      neu.name = name; musik.letztes = name; musik.jetzt = neu;
      neu.a.src = `${PFAD}musik/${name}.mp3`;
      blende(neu.g, 1, s);
      neu.a.play().catch((e) => { if (musik.jetzt === neu && e.name !== 'AbortError') { console.warn('Musik nicht möglich', e); musik.jetzt = null; } });
    },
    reiter(sek) {
      if (!frei || performance.now() - musik.letzterRitt < 90000) return;
      musik.letzterRitt = performance.now();
      clearTimeout(musik.ritt);
      musik.ritt = setTimeout(() => { if (!musik.soll()) return; musik.danach = musik.lage === 'dunkel' ? 'ruhig' : musik.lage; musik.lage = 'dunkel'; musik.wechsle(musik.naechstes(), 2); }, sek * 1000);
    },
    /** Zwei Punkte vor dem Ziel wird es festlich. Es zählen nur die offenen Punkte, damit die Musik nichts verrät. */
    stand(s) {
      const nah = s.phase !== 'ende' && s.spieler.some((_, p) => NH.punkte(s, p).offen >= s.opt.ziel - 2);
      const lage = nah ? 'fest' : 'ruhig';
      if (lage === musik.lage) return;
      musik.lage = lage;
      if (nah && musik.jetzt && musik.jetzt.name !== 'reiter' && musik.soll()) musik.wechsle('fest', 3);
    },
    ducke(sek, auf = 0.35) {
      if (!ctx) return;
      const g = wege.ducken.gain, t = ctx.currentTime;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(auf, t + 0.4); g.setValueAtTime(auf, t + sek); g.linearRampToValueAtTime(1, t + sek + 2);
    },
  };

  /* ---------- Einstellungen ---------- */
  const stelle = () => {
    sichern();
    if (wahl.an) beruehrt();
    if (ctx) {
      blende(wege.alles, wahl.an ? 1 : 0, 0.15);
      blende(wege.effekte, kurve(wahl.effekte), 0.08); blende(wege.musik, kurve(wahl.musik) * MUSIK, 0.08);
      umgebung.pruefe(); musik.pruefe();
      if (!wahl.an) setTimeout(() => { if (!wahl.an) ctx.suspend(); }, 400);
    }
    ton.beiWechsel?.();
  };
  const schalte = (v) => { wahl.an = v; stelle(); if (v) klinge('dran', { warte: 0.1 }); };
  const fenster = () => {
    const innen = h('div.klangfenster');
    const mal = () => {
      const regler = (k, name, probe) => {
        const zahl = h('output', null, `${Math.round(wahl[k] * 100)}`);
        return h('div.klangzeile', null, h('label', { for: `klang-${k}` }, name), zahl,
          h('input', { id: `klang-${k}`, type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(wahl[k] * 100)), oninput: (ev) => { wahl[k] = +ev.target.value / 100; zahl.textContent = ev.target.value; if (!wahl.an) { wahl.an = true; taste.replaceWith((taste = schalter())); } stelle(); }, onchange: () => probe && klinge(probe) }));
      };
      const schalter = () => h('button.knopf.voll', { type: 'button', klasse: wahl.an ? 'hell' : 'rot', onclick: () => { schalte(!wahl.an); mal(); innen.querySelector('button').focus(); } }, h('i', { html: wahl.an ? sym.ton : sym.stumm }), wahl.an ? 'Alles stumm schalten' : 'Ton einschalten');
      let taste = schalter();
      leere(innen, taste, regler('effekte', 'Geräusche', 'steg'), regler('musik', 'Musik'), regler('meer', 'Meer und Wind'),
        h('a.klangquellen', { href: `${PFAD}quellen.txt`, target: '_blank', rel: 'noopener' }, 'Woher die Aufnahmen stammen'));
    };
    mal();
    blatt({ titel: 'Klang', klasse: 'klein', inhalt: innen });
  };
  document.addEventListener('keydown', (ev) => {
    if (ev.key.toLowerCase() !== 'm' || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat || !imSpiel() || ev.target.closest?.('input, textarea, dialog')) return;
    schalte(!wahl.an);
  });

  const umschalten = () => { lade(); umgebung.pruefe(); musik.pruefe(); };
  document.addEventListener('visibilitychange', umschalten);
  new MutationObserver(umschalten).observe(document.body, { attributes: true, attributeFilter: ['data-ansicht'] });

  const ton = { get an() { return wahl.an; }, beiWechsel: null, schalte, spiel, protokoll, fenster };
  NH.ui.ton = ton;
})();
