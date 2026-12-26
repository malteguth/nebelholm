/* Nebelholm – Bausteine der Oberfläche: Elemente, Symbole, Dialoge, Meldungen, Töne, Merkzettel */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;

  /** Element bauen. Texte landen immer als Textknoten, nur `html` nimmt eigene SVG-Texte entgegen. */
  const h = (art, attr, ...kinder) => {
    const [tag, ...klassen] = art.split('.');
    const el = document.createElement(tag || 'div');
    if (klassen.length) el.className = klassen.join(' ');
    for (const [k, v] of Object.entries(attr || {})) {
      if (v == null || v === false) continue;
      if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') for (const [a, b] of Object.entries(v)) a.startsWith('--') ? el.style.setProperty(a, b) : (el.style[a] = b);
      else if (k === 'klasse') el.className = (el.className + ' ' + v).trim();
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const x of kinder.flat(3)) if (x != null && x !== false) el.append(x);
    return el;
  };
  const leere = (el, ...neu) => { el.replaceChildren(...neu.flat(3).filter((x) => x != null && x !== false)); return el; };

  /* ---------- Symbole ---------- */
  const linie = (d, mehr = '') => `<svg viewBox="0 0 24 24" class="sym" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>${mehr}</svg>`;
  const sym = {
    menue: linie('M4 7H20M4 12H20M4 17H20'),
    zurueck: linie('M14.5 5L7.5 12L14.5 19'),
    zu: linie('M6 6L18 18M18 6L6 18'),
    haken: linie('M5 12.6L10 17.4L19.4 7'),
    plus: linie('M12 5V19M5 12H19'),
    minus: linie('M5 12H19'),
    buch: linie('M5 5.6C7.6 4.4 10 4.6 12 6C14 4.6 16.4 4.4 19 5.6V18.4C16.4 17.2 14 17.4 12 18.8C10 17.4 7.6 17.2 5 18.4ZM12 6V18.8'),
    ton: linie('M4 9.6V14.4H7.4L12 18.4V5.6L7.4 9.6ZM15.4 9C16.8 10.6 16.8 13.4 15.4 15M18 6.6C20.8 9.6 20.8 14.4 18 17.4'),
    stumm: linie('M4 9.6V14.4H7.4L12 18.4V5.6L7.4 9.6ZM16 9.6L21 14.6M21 9.6L16 14.6'),
    frage: linie('M9 9.2C9 5.4 15.2 5.6 15 9.2C14.9 11.4 12 11.6 12 14', '<circle cx="12" cy="18" r="1.5" fill="currentColor"/>'),
    tausch: linie('M4 8.6H18L14.4 5M20 15.4H6L9.6 19'),
    karten: linie('M8 6.4L16.6 5L18.8 17.4L10.2 18.8ZM8 6.4L5 7.4L7.6 19.2L10.2 18.8'),
    leute: linie('M4 19C4 15.6 6 14 9 14C12 14 14 15.6 14 19M9 11A3 3 0 1 0 9 5A3 3 0 0 0 9 11M16 5.4C18.6 6 18.6 10 16 10.6M17 14C19 14.4 20 16 20 19'),
    geraet: linie('M8 3.6H16A1.4 1.4 0 0 1 17.4 5V19A1.4 1.4 0 0 1 16 20.4H8A1.4 1.4 0 0 1 6.6 19V5A1.4 1.4 0 0 1 8 3.6ZM11 17.6H13'),
    blitz: linie('M13 3.6L5.6 13.4H11.4L10.6 20.4L18.4 10.2H12.4Z'),
    lupe: linie('M10.6 17A6.4 6.4 0 1 0 10.6 4.2A6.4 6.4 0 0 0 10.6 17M15.4 15.4L20 20'),
    ziel: linie('M9 20V4M9 5H18L15.6 8.6L18 12.2H9'),
    uhr: linie('M12 20A8 8 0 1 0 12 4A8 8 0 0 0 12 20M12 7.6V12.4L15 14.2'),
    stift: linie('M5 19L6 14.8L15.6 5.2L18.8 8.4L9.2 18Z'),
    muell: linie('M5.6 7H18.4M9.6 7V4.8H14.4V7M7 7L8 19.4H16L17 7'),
    teilen: linie('M12 14V4M8.4 7.4L12 3.8L15.6 7.4M6 11.4V19.4H18V11.4'),
  };
  /** Rohstoffzeichen als kleines Sechseck */
  const marke = (r, groesse = 24) => `<svg viewBox="-15 -16.5 30 33" width="${groesse}" height="${Math.round(groesse * 1.1)}" class="marke" aria-hidden="true">${G.p(G.hex(16), G.F[r][1])}${G.setze(G.zeichen[r](G.F.papier, G.F[r][1]), 0, 0, 0.86)}</svg>`;
  const wappen = (crew, groesse = 28) => {
    const c = G.crews[crew];
    return `<svg viewBox="-16 -16 32 32" width="${groesse}" height="${groesse}" class="wappen" aria-hidden="true"><circle r="15.4" fill="${c.farbe}" stroke="${G.F.tinte}" stroke-width="1.2"/>${G.wappen[crew](c.schrift, c.farbe)}</svg>`;
  };
  const figur = (art, crew, groesse = 40) => {
    const box = { steg: '-36 -22 72 44', huette: '-36 -40 74 66', turm: '-38 -72 78 98' }[art];
    return `<svg viewBox="${box}" height="${groesse}" class="figur" aria-hidden="true">${G.figur[art](crew)}</svg>`;
  };
  const logbuchZeichen = (groesse = 40) => `<svg viewBox="-24 -32 48 62" height="${groesse}" class="figur" aria-hidden="true">${G.re(-20, -29, 40, 57, G.F.tinte, 'rx="6"')}${G.re(-17.4, -26.4, 34.8, 51.8, G.F.rot, 'rx="4"')}${G.k(0, -1, 12.4, G.F.messing)}${G.k(0, -1, 9.4, G.F.meerHell)}${G.setze(G.distelwappen(), 0, -1, 0.36)}</svg>`;
  const siegel = (n, groesse = 26) => `<svg viewBox="-16 -16 32 32" width="${groesse}" height="${groesse}" class="siegel" aria-hidden="true"><circle r="15" fill="${G.F.messing}" stroke="${G.F.klippe[1]}" stroke-width="1.8" stroke-dasharray="2.4 2.3"/><text y="6.6" text-anchor="middle" font-family="Skranji" font-weight="700" font-size="${String(n).length > 1 ? 17 : 20}" fill="${G.F.tinte}">${n}</text></svg>`;

  /** Kartenbild als Bilddatei (ohne Schrift), wird nur einmal gezeichnet */
  const bilder = new Map();
  const szenenbild = (id, box = '11 11 278 330') => {
    const schl = id + box;
    if (!bilder.has(schl)) {
      const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="278" height="330" preserveAspectRatio="xMidYMid slice">${G.szenen[id] ? G.szenen[id]() : ''}</svg>`;
      bilder.set(schl, URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })));
    }
    return bilder.get(schl);
  };

  /* ---------- Merkzettel im Browser (darf fehlen) ---------- */
  const merk = {
    lies(k, sonst = null) { try { const v = localStorage.getItem('nebelholm.' + k); return v == null ? sonst : JSON.parse(v); } catch { return sonst; } },
    schreib(k, v) { try { v == null ? localStorage.removeItem('nebelholm.' + k) : localStorage.setItem('nebelholm.' + k, JSON.stringify(v)); } catch { /* ohne Merkzettel geht es auch */ } },
  };

  /* ---------- Meldungen ---------- */
  let kasten;
  const meldung = (text, art = '') => {
    if (!kasten || !kasten.isConnected) document.body.append((kasten = h('div.meldungen', { 'aria-live': 'polite' })));
    const el = h('div.meldung', { klasse: art }, text);
    kasten.append(el);
    while (kasten.children.length > 3) kasten.firstChild.remove();
    setTimeout(() => { el.classList.add('weg'); setTimeout(() => el.remove(), 260); }, 2600 + text.length * 28);
  };

  /* ---------- Dialoge ---------- */
  /** Blatt von unten (Handy) oder Fenster (breit). inhalt darf ein Element oder eine Funktion(zu) sein. */
  const blatt = ({ titel, inhalt, klasse = '', schliessbar = true, beimSchliessen, fuss }) => {
    let offen = true;
    const zu = (wert) => {
      if (!offen) return;
      offen = false;
      d.classList.add('geht');
      setTimeout(() => { if (d.open) d.close(); d.remove(); }, 170);
      beimSchliessen && beimSchliessen(wert);
    };
    const d = h('dialog.blatt', { klasse, 'aria-label': titel || 'Dialog' });
    const kopf = titel || schliessbar ? h('header', null, h('h2', null, titel || ''), schliessbar && h('button.rund', { type: 'button', 'aria-label': 'Schließen', html: sym.zu, onclick: () => zu() })) : null;
    const teil = typeof inhalt === 'function' ? inhalt(zu) : inhalt;
    d.append(h('div.blatt-innen', { tabindex: '-1', autofocus: true }, kopf, h('div.blatt-inhalt', null, teil), fuss && h('footer', null, typeof fuss === 'function' ? fuss(zu) : fuss)));
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); if (schliessbar) zu(); });
    d.addEventListener('click', (ev) => { if (ev.target === d && schliessbar) zu(); });
    document.body.append(d);
    d.showModal();
    return { el: d, zu, offen: () => offen };
  };
  /** Ja-Nein-Frage im Seitenstil */
  const frage = (titel, text, ja = 'Ja', nein = 'Abbrechen') =>
    new Promise((fertig) => blatt({
      titel, klasse: 'klein', beimSchliessen: (w) => fertig(w === true),
      inhalt: h('p', null, text),
      fuss: (zu) => [h('button.knopf.hell', { type: 'button', onclick: () => zu(false) }, nein), h('button.knopf.rot', { type: 'button', onclick: () => zu(true) }, ja)],
    }));

  /* ---------- Töne, live erzeugt ---------- */
  let ctx = null;
  const ton = {
    an: merk.lies('ton', false),
    schalte(v) { ton.an = v; merk.schreib('ton', v); if (v) ton.spiel('zug'); },
    spiel(art) {
      if (!ton.an) return;
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        const t0 = ctx.currentTime + 0.01;
        const klang = (typ, f, von, dauer, laut, f2) => {
          const o = ctx.createOscillator(), a = ctx.createGain();
          o.type = typ; o.frequency.setValueAtTime(f, t0 + von);
          if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + von + dauer);
          a.gain.setValueAtTime(0.0001, t0 + von);
          a.gain.exponentialRampToValueAtTime(laut, t0 + von + Math.min(0.03, dauer / 4));
          a.gain.exponentialRampToValueAtTime(0.0001, t0 + von + dauer);
          o.connect(a).connect(ctx.destination); o.start(t0 + von); o.stop(t0 + von + dauer + 0.02);
        };
        const klack = (von, laut = 0.2, f = 1800) => {
          const n = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate), d = n.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 5);
          const q = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain();
          q.buffer = n; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.4; a.gain.value = laut;
          q.connect(b).connect(a).connect(ctx.destination); q.start(t0 + von);
        };
        if (art === 'wurf') for (const [i, v] of [0, 0.07, 0.13, 0.22, 0.34, 0.5].entries()) klack(v, 0.5 - i * 0.05, 1500 + (i % 3) * 500);
        else if (art === 'bau') { klack(0, 0.6, 900); klack(0.13, 0.55, 1000); klack(0.27, 0.7, 760); }
        else if (art === 'karte') { klack(0, 0.35, 3200); klang('sine', 520, 0.03, 0.16, 0.05, 700); }
        else if (art === 'ertrag') { klang('triangle', 660, 0, 0.16, 0.07); klang('triangle', 880, 0.09, 0.22, 0.07); }
        else if (art === 'nebel') { klang('sawtooth', 92, 0, 1.25, 0.11, 88); klang('sine', 184, 0.02, 1.2, 0.1, 176); klang('sine', 61, 0, 1.3, 0.14); }
        else if (art === 'zug') { klang('sine', 587, 0, 0.18, 0.08); klang('sine', 784, 0.12, 0.3, 0.08); }
        else if (art === 'sieg') for (const [i, f] of [392, 494, 587, 784, 988].entries()) klang('triangle', f, i * 0.13, 0.5, 0.09);
        else if (art === 'nein') klang('sine', 196, 0, 0.18, 0.09, 160);
      } catch { /* ohne Ton weiterspielen */ }
    },
  };

  /** etwas von A nach B fliegen lassen (Bildschirmkoordinaten) */
  const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mitte = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const flug = (html, von, nach, { dauer = 620, verzug = 0, groesse = 34 } = {}) => {
    if (ruhig() || !von || !nach || document.hidden) return Promise.resolve();
    const el = h('div.flieger', { html, style: { left: von.x - groesse / 2 + 'px', top: von.y - groesse / 2 + 'px', width: groesse + 'px' } });
    document.body.append(el);
    const dx = nach.x - von.x, dy = nach.y - von.y;
    const a = el.animate([
      { transform: 'translate(0,0) scale(.3)', opacity: 0 },
      { transform: 'translate(0,-14px) scale(1.15)', opacity: 1, offset: 0.22 },
      { transform: `translate(${dx * 0.55}px,${dy * 0.5 - 26}px) scale(1.05)`, opacity: 1, offset: 0.62 },
      { transform: `translate(${dx}px,${dy}px) scale(.6)`, opacity: 0.2 },
    ], { duration: dauer, delay: verzug, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' });
    return a.finished.catch(() => {}).then(() => el.remove());
  };

  const NAMEN = { holz: 'Holz', lehm: 'Lehm', schafe: 'Schafe', stroh: 'Stroh', stein: 'Stein' };
  /** {holz:2,stroh:1} als „2 Holz und 1 Stroh“ */
  const mengeText = (m) => {
    const t = Object.entries(m || {}).filter(([, n]) => n > 0).map(([r, n]) => `${n} ${r === 'schafe' && n === 1 ? 'Schaf' : NAMEN[r]}`);
    return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' und ' + t[t.length - 1];
  };
  const mengeZeichen = (m, groesse = 22) => Object.entries(m || {}).filter(([, n]) => n > 0).map(([r, n]) => h('span.menge', { title: NAMEN[r] }, h('b', null, String(n)), h('i', { html: marke(r, groesse) }), h('span.nur-vorlesen', null, NAMEN[r])));

  NH.ui = Object.assign(NH.ui || {}, { h, leere, sym, marke, wappen, figur, logbuchZeichen, siegel, szenenbild, merk, meldung, blatt, frage, ton, flug, mitte, ruhig, NAMEN, mengeText, mengeZeichen });
})();
