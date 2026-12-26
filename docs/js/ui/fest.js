/* Nebelholm – schnelle Reaktionen, Siegesfest und Rückblick auf die Partie */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const ui = NH.ui;
  const { h, ton, ruhig, emblem } = ui;

  /* ---------- Schnelle Reaktionen ---------- */
  const rufZeichen = (r, groesse = 40) => `<svg viewBox="-22 -22 44 44" width="${groesse}" height="${groesse}" aria-hidden="true">${G.ruf(r)}</svg>`;

  /** Auswahl der Reaktionen, aufgeklappt über dem Brett. taste = Knopf, der sie öffnet */
  const rufwahl = (tun, taste) => {
    let sperre = 0;
    const el = h('div.rufwahl', { hidden: true, role: 'group', 'aria-label': 'Reagieren' }, Object.keys(G.rufe).map((r) => h('button', { type: 'button', onclick: () => {
      zu();
      if (Date.now() < sperre) return ui.meldung('Kurz durchatmen, gleich darfst du wieder rufen.');
      sperre = Date.now() + 2600;
      tun(r);
    } }, h('i', { html: rufZeichen(r, 38) }), h('span', null, G.rufe[r]))));
    const daneben = (ev) => { if (!el.contains(ev.target) && !taste.contains(ev.target)) zu(); };
    const taste2 = (ev) => { if (ev.key === 'Escape') { zu(); taste.focus(); } };
    const zu = () => { el.hidden = true; taste.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', daneben, true); document.removeEventListener('keydown', taste2); };
    const auf = () => { el.hidden = false; taste.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', daneben, true); document.addEventListener('keydown', taste2); el.querySelector('button').focus({ preventScroll: true }); };
    return { el, zu, schalte: () => (el.hidden ? auf() : zu()) };
  };

  /** Sprechblase am Schild eines Spielers. Jeder Spieler hat höchstens eine. */
  const rufBlase = (ziel, spieler, r) => {
    if (!G.rufe[r] || document.hidden) return;
    document.querySelector(`.rufblase[data-crew="${spieler.crew}"]`)?.remove();
    const offen = [...document.querySelectorAll('dialog[open]')].pop(); // sonst läge die Blase unter dem Blatt
    const b = h('div.rufblase', { 'data-crew': spieler.crew, role: 'status', style: { '--crew': G.crews[spieler.crew].farbe } }, h('i', { html: rufZeichen(r, 40) }), h('span', null, h('span.nur-vorlesen', null, `${spieler.name}: `), G.rufe[r]));
    (offen || document.body).append(b);
    const z = ziel.getBoundingClientRect(), g = { width: b.offsetWidth, height: b.offsetHeight }; // ohne die Verkleinerung beim Einblenden
    const mitte = z.left + z.width / 2, links = Math.max(6, Math.min(innerWidth - g.width - 6, mitte - g.width / 2));
    b.style.left = links + 'px';
    b.style.top = Math.min(innerHeight - g.height - 6, z.bottom + 9) + 'px';
    b.style.setProperty('--spitze', Math.max(16, Math.min(g.width - 16, mitte - links)) + 'px');
    ton.spiel('ruf');
    setTimeout(() => { b.classList.add('weg'); setTimeout(() => b.remove(), 260); }, 3000);
  };

  /** Computergegner reagieren ab und zu. Die Nummer des Eintrags entscheidet, so sehen online alle dasselbe. */
  const botRuf = (e, s) => {
    const bot = (p) => s.spieler[p]?.typ === 'bot', jeder = (n) => e.nr % n === 0;
    if (e.t === 'raub' && bot(e.opfer) && jeder(3)) return { p: e.opfer, r: 'fluch' };
    if (e.t === 'handel' && bot(e.mit) && jeder(2)) return { p: e.mit, r: 'danke' };
    if (e.t === 'abwurf' && bot(e.p) && jeder(3)) return { p: e.p, r: 'staunen' };
    if (e.t === 'bau' && e.was === 'turm' && jeder(4)) { const p = s.spieler.findIndex((_, i) => i !== e.p && bot(i)); return p < 0 ? null : { p, r: 'lob' }; }
    if (e.t === 'sieg') { if (bot(e.p)) return { p: e.p, r: 'jubel' }; const p = s.spieler.findIndex((_, i) => bot(i)); return p < 0 ? null : { p, r: 'lob' }; }
    return null;
  };

  /* ---------- Siegesfest ---------- */
  const DAUER = 7600;
  /** Feuerwerk aus den Orten des Siegers, dazu sein Banner. Tippen beendet es. Liefert { fertig, zu }. */
  const siegesfest = (s, brett) => {
    let aus;
    const fertig = new Promise((f) => { aus = f; });
    if (document.hidden || ruhig()) { aus(); return { fertig, zu: () => {} }; }
    const sieger = s.spieler[s.sieger], c = G.crews[sieger.crew], w = NH.wappenLesen(sieger.wappen);
    const farben = [...new Set([...(w ? [w.f1, w.f2, w.fz].filter((f) => f !== 'schwarz').map((f) => G.wappenteile.farbe[f][1]) : [c.farbe === G.crews.robbe.farbe ? c.hell : c.farbe, c.hell]), '#FFD866', '#FFF3D6'])];
    const flaeche = h('canvas', { 'aria-hidden': 'true' });
    const tuch = h('div.festbanner', { style: { '--crew': c.farbe, '--crewschrift': c.schrift } }, h('i', { html: w ? ui.wappenBildSvg(w, 118) : ui.wappen(sieger.crew, 104) }), h('b', null, sieger.name), h('span', null, 'gewinnt!'));
    const el = h('div.fest', { role: 'status' }, flaeche, tuch, h('p', null, 'Tippen für das Ergebnis'));
    document.body.append(el);
    const x = flaeche.getContext('2d'), dichte = Math.min(1.5, devicePixelRatio || 1);
    let B, H;
    const passe = () => { B = innerWidth; H = innerHeight; flaeche.width = B * dichte; flaeche.height = H * dichte; };
    passe();
    window.addEventListener('resize', passe);

    const orte = Object.entries(s.ecken).filter(([, b]) => b.p === s.sieger).map(([e]) => brett.punkt('ecke', Number(e))).filter((o) => o && o.x > 0 && o.x < B && o.y > 0 && o.y < H);
    const zuf = (a, b) => a + Math.random() * (b - a), eins = (l) => l[Math.floor(Math.random() * l.length)];
    let raketen = [], funken = [], schnipsel = [], nr = 0, naechste = 250, lauf, alt = 0, zeit = 0, zuEnde = false;
    const starte = () => {
      const o = orte.length ? orte[nr % orte.length] : { x: zuf(B * 0.2, B * 0.8), y: H * 0.8 };
      nr++;
      const zy = Math.max(H * 0.1, Math.min(o.y - 90, zuf(H * 0.14, H * 0.6))), dauer = zuf(0.6, 0.85);
      raketen.push({ x: o.x, y: o.y, vx: ((B * ((nr % 5) + 0.5)) / 5 - o.x) / dauer * 0.8, vy: (zy - o.y) / dauer, rest: dauer, farbe: eins(farben), art: nr % 3 });
      ton.spiel('rakete');
    };
    const platze = (r) => {
      const n = B < 600 ? 46 : 74, tempo = Math.min(340, 190 + B * 0.12), zwei = eins(farben);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, v = r.art === 0 ? tempo : r.art === 1 ? tempo * (i % 2 ? 1 : 0.55) : tempo * zuf(0.25, 1.05);
        funken.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alter: 0, leben: zuf(1, 1.6), farbe: i % 2 ? r.farbe : zwei, g: zuf(2.2, 4) });
      }
      ton.spiel('feuerwerk');
    };
    for (let i = 0; i < (B < 600 ? 50 : 90); i++) schnipsel.push({ x: zuf(0, B), y: zuf(-H * 0.9, -10), vy: zuf(70, 140), dreh: zuf(0, 6), tempo: zuf(-4, 4), farbe: eins(farben), b: zuf(5, 9), h: zuf(8, 14), w: zuf(0, 6) });

    const zeichne = (jetzt) => {
      const dt = Math.min(0.05, alt ? (jetzt - alt) / 1000 : 0.016);
      alt = jetzt; zeit += dt * 1000;
      x.setTransform(dichte, 0, 0, dichte, 0, 0);
      x.clearRect(0, 0, B, H);
      if (zeit > naechste && zeit < DAUER - 2000) { starte(); if (nr % 4 === 0) starte(); naechste = zeit + zuf(330, 620); }
      x.lineCap = 'round';
      raketen = raketen.filter((r) => {
        const px = r.x, py = r.y;
        r.x += r.vx * dt; r.y += r.vy * dt; r.rest -= dt;
        x.strokeStyle = '#FFE9A8'; x.lineWidth = 2.6; x.globalAlpha = 0.9;
        x.beginPath(); x.moveTo(px - r.vx * 0.05, py - r.vy * 0.05); x.lineTo(r.x, r.y); x.stroke();
        if (r.rest <= 0) platze(r);
        return r.rest > 0;
      });
      funken = funken.filter((f) => {
        f.alter += dt;
        const bremse = Math.exp(-1.9 * dt);
        f.vx *= bremse; f.vy = f.vy * bremse + 70 * dt;
        f.x += f.vx * dt; f.y += f.vy * dt;
        const u = 1 - f.alter / f.leben;
        if (u <= 0) return false;
        x.globalAlpha = Math.min(1, u * 1.6); x.strokeStyle = f.farbe; x.lineWidth = f.g;
        x.beginPath(); x.moveTo(f.x - f.vx * 0.07, f.y - f.vy * 0.07); x.lineTo(f.x, f.y); x.stroke();
        return true;
      });
      x.globalAlpha = 1;
      for (const k of schnipsel) {
        k.y += k.vy * dt; k.dreh += k.tempo * dt; k.w += 2 * dt;
        x.save(); x.translate(k.x + Math.sin(k.w) * 16, k.y); x.rotate(k.dreh); x.scale(1, Math.cos(k.w * 1.7)); x.fillStyle = k.farbe; x.fillRect(-k.b / 2, -k.h / 2, k.b, k.h); x.restore();
      }
      if (zeit > DAUER) return zu();
      lauf = requestAnimationFrame(zeichne);
    };
    const verdeckt = () => { if (document.hidden) zu(); };
    const uhr = setTimeout(() => zu(), DAUER + 4000); // falls das Zeichnen stockt
    const zu = () => {
      if (zuEnde) return;
      zuEnde = true;
      cancelAnimationFrame(lauf); clearTimeout(uhr);
      window.removeEventListener('resize', passe); document.removeEventListener('visibilitychange', verdeckt); document.removeEventListener('keydown', zu);
      el.classList.add('weg'); setTimeout(() => el.remove(), 300);
      aus();
    };
    document.addEventListener('visibilitychange', verdeckt);
    setTimeout(() => { if (!zuEnde) { el.addEventListener('click', zu); document.addEventListener('keydown', zu); } }, 700); // nicht aus Versehen wegtippen
    lauf = requestAnimationFrame(zeichne);
    return { fertig, zu };
  };

  /* ---------- Rückblick ---------- */
  const mal = (n, eine, viele) => `${n} ${n === 1 ? eine : viele}`;
  const glueck = (x) => x.ertrag - x.erwartet / 36;
  const zahl = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });

  /** Auszeichnungen aus der Zählung. Bei Gleichstand stehen alle Namen da. */
  const ehrungen = (s) => {
    const sp = s.stat.sp;
    const beste = (wert, ab) => { const w = sp.map(wert), m = Math.max(...w); return m >= ab ? { m, wer: w.flatMap((n, p) => (n === m ? [p] : [])) } : null; };
    const l = [
      ['Bester Händler', beste((x) => x.tausch, 1), (n) => `${mal(n, 'Tausch', 'Tauschgeschäfte')} mit Mitspielern`],
      ['Größtes Würfelglück', beste(glueck, 1), (n) => `${mal(Math.round(n), 'Karte', 'Karten')} mehr geerntet als erwartet`],
      ['Größtes Würfelpech', beste((x) => -glueck(x), 1), (n) => `${mal(Math.round(n), 'Karte', 'Karten')} weniger geerntet als erwartet`],
      ['Reichste Ernte', beste((x) => x.ertrag, 1), (n) => `${mal(n, 'Karte', 'Karten')} von den Feldern`],
      ['Schreck der Insel', beste((x) => x.geraubt, 2), (n) => `${n} Karten mit den Raubrittern geholt`],
      ['Ziel der Raubritter', beste((x) => x.beraubt, 2), (n) => `${n} Karten verloren`],
      ['Stammgast im Kontor', beste((x) => x.kontor, 2), (n) => `${n} Mal dort getauscht`],
      ['Magnet für die Sieben', beste((x) => x.sieben, 3), (n) => `${n} Siebenen gewürfelt`],
    ];
    return l.filter(([, b]) => b && b.wer.length < sp.length).map(([titel, b, text]) => ({ titel, wer: b.wer, text: text(b.m) }));
  };

  const rueckblick = (s) => {
    const st = s.stat;
    if (!st || !Array.isArray(st.sp)) return null; // Partie aus der Zeit vor dem Rückblick
    const wuerfe = st.wuerfe.reduce((a, b) => a + b, 0);
    if (!wuerfe) return null;
    const summen = Array.from({ length: 11 }, (_, i) => i + 2), soll = (n) => (wuerfe * (6 - Math.abs(7 - n))) / 36;
    const hoch = Math.max(...st.wuerfe, soll(7));
    const SPALTEN = [['Geerntet', (x) => x.ertrag], ['Erwartet', (x) => zahl(x.erwartet / 36)], ['Getauscht', (x) => x.tausch], ['Kontor', (x) => x.kontor], ['Geraubt', (x) => x.geraubt], ['Beraubt', (x) => x.beraubt], ['Abgegeben', (x) => x.abgegeben], ['Logbuchkarten', (x) => x.karten], ['Stege', (x) => x.stege]];
    return h('section.rueckblick', null, h('h3', null, 'Rückblick'),
      h('div.ehrungen', null, ehrungen(s).map((e) => h('div', null, h('i', null, e.wer.slice(0, 2).map((p) => h('span', { html: emblem(s.spieler[p], 34) }))), h('div', null, h('small', null, e.titel), h('b', null, e.wer.map((p) => s.spieler[p].name).join(' und ')), h('span', null, e.text))))),
      h('h3', null, 'So fielen die Würfel'),
      h('div.wurfbild', { role: 'img', 'aria-label': `${mal(wuerfe, 'Wurf', 'Würfe')}: ${summen.map((n) => `${n} fiel ${st.wuerfe[n]} Mal`).join(', ')}` }, summen.map((n) => h('div', { title: `Summe ${n}: ${st.wuerfe[n]} Mal, erwartet ${zahl(soll(n))}` },
        h('span.saeulenplatz', null, h('span.saeule', { style: { height: `${(st.wuerfe[n] / hoch) * 100}%` } }), h('em', { style: { bottom: `${(Math.max(st.wuerfe[n], soll(n)) / hoch) * 100}%` } }, String(st.wuerfe[n])), h('span.soll', { style: { bottom: `${(soll(n) / hoch) * 100}%` } })), h('b', null, String(n))))),
      h('p.leise', null, `${mal(wuerfe, 'Wurf', 'Würfe')}. Die Striche zeigen, was zu erwarten war.`),
      h('details', null, h('summary', null, 'Alle Zahlen'), h('div.zahlentafel', { tabindex: '0', role: 'region', 'aria-label': 'Alle Zahlen' }, h('table', null, h('thead', null, h('tr', null, h('th', null, ''), s.spieler.map((q) => h('th', { scope: 'col' }, q.name)))), h('tbody', null, SPALTEN.map(([name, wert]) => h('tr', null, h('th', { scope: 'row' }, name), st.sp.map((x) => h('td', null, String(wert(x)))))))))),
      st.ab > 0 && h('p.leise', null, `Gezählt ab Runde ${Math.ceil(st.ab / s.spieler.length)}, denn die Partie begann vor dem Rückblick.`));
  };

  Object.assign(ui, { rufZeichen, rufwahl, rufBlase, botRuf, siegesfest, rueckblick });
})();
