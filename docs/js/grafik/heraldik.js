/* Nebelholm – eigene Wappen und die Bilder der schnellen Reaktionen
   Wappen sind reine Pfadlisten. Dieselben Pfade zeichnen das SVG der Oberfläche und das Canvas für die Fahnen am 3D-Brett.
   Welche Schlüssel es gibt, legt NH.WAPPEN in der Engine fest, damit auch der Server sie prüfen kann. */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const { F } = G;

  const FARBEN = {
    rot: ['Rot', '#D8402B'], orange: ['Orange', '#EE8A2A'], gold: ['Gold', '#F0B93A'], gruen: ['Grün', '#3B8A55'], petrol: ['Petrol', '#157A83'],
    blau: ['Blau', '#2C62A8'], violett: ['Violett', '#7E4A93'], schwarz: ['Schwarz', '#1B2C33'], weiss: ['Weiß', '#F7F3E6'],
  };
  const FORMEN = {
    schild: ['Schild', 'M8 5H92V48C92 73 74 88 50 97C26 88 8 73 8 48Z'],
    rund: ['Rund', 'M50 4A46 46 0 1 1 50 96A46 46 0 1 1 50 4Z'],
    raute: ['Raute', 'M50 1L98 50L50 99L2 50Z'],
    banner: ['Banner', 'M8 4H92V97L50 80L8 97Z'],
    turnier: ['Turnier', 'M8 10Q30 16 50 5Q70 16 92 10Q84 30 90 50Q90 82 50 97Q10 82 10 50Q16 30 8 10Z'],
  };
  /** Muster im Quadrat 0 bis 100, gezeichnet in der zweiten Farbe */
  const MUSTER = {
    voll: ['Einfarbig', ''],
    gespalten: ['Gespalten', 'M50 0H100V100H50Z'],
    geteilt: ['Geteilt', 'M0 50H100V100H0Z'],
    schraeg: ['Schrägband', 'M0 0H26L100 74V100H74L0 26Z'],
    geviert: ['Geviert', 'M50 0H100V50H50ZM0 50H50V100H0Z'],
    streifen: ['Streifen', 'M14 0H29V100H14ZM43 0H57V100H43ZM71 0H86V100H71Z'],
    sparren: ['Sparren', 'M0 78L50 34L100 78V104L50 60L0 104Z'],
    rand: ['Rand', 'M0 0H100V100H0ZM19 17V48C19 67 32 78 50 85C68 78 81 67 81 48V17Z'],
    schach: ['Schach', [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].filter((x) => (x + y) % 2).map((x) => `M${x * 25} ${y * 25}h25v25h-25Z`)).join('')],
    wellen: ['Wellen', 'M0 62Q12.5 52 25 62T50 62T75 62T100 62V74Q87.5 84 75 74T50 74T25 74T0 74ZM0 86Q12.5 76 25 86T50 86T75 86T100 86V100H0Z'],
  };
  /* Zeichen um die Mitte (0,0), Kasten -26 bis 26. f = Fläche, s = Strich (mit Breite), a = Aussparung in der Feldfarbe, as = Strich darin */
  const kr = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const ZEICHEN = {
    distel: ['Distel', [['s', 'M0 4V25M0 20C-7 19 -13 14 -15 7M0 20C7 19 13 14 15 7', 4], ['f', 'M-10 -3C-10 -9 10 -9 10 -3C11 5 6 10 0 10C-6 10 -11 5 -10 -3Z'], ['f', 'M-9 -7L-15 -23L-7.5 -17L-5 -26L0 -18L5 -26L7.5 -17L15 -23L9 -7Z'], ['as', 'M-8 -4H8M-7.5 1H7.5M-5.5 6H5.5', 1.8]]],
    laterne: ['Laterne', [['s', 'M-7 -17C-7 -27 7 -27 7 -17', 3.4], ['f', 'M-13 -10L-7 -18H7L13 -10ZM-11 -8H11V16H-11ZM-14 17H14V23H-14Z'], ['a', 'M-7 -5H7V13H-7Z'], ['f', 'M0 -4C5 2 5.5 5 4 8.5C2.6 11.6 -2.6 11.6 -4 8.5C-5.5 5 -3 3 0 -4Z']]],
    anker: ['Anker', [['s', 'M0 -12V22M-10 -7H10M-19 6C-17 18 -8 22 0 22C8 22 17 18 19 6', 5], ['s', kr(0, -18, 5), 4], ['f', 'M-25 9L-19 -1L-12 8ZM25 9L19 -1L12 8Z']]],
    fisch: ['Fisch', [['f', 'M-25 1C-17 -13 3 -15 13 -2L25 -12C22 -4 22 5 25 13L13 4C3 16 -17 15 -25 1Z'], ['a', kr(-15, -1, 2.4)], ['as', 'M-8 -8C-4 -3 -4 5 -8 10M0 -5C3 -1 3 3 0 7', 2.2]]],
    tanne: ['Tanne', [['f', 'M-3.5 15H3.5V26H-3.5ZM0 -27L11 -11H6L16 3H9L21 18H-21L-9 3H-16L-6 -11H-11Z'], ['as', 'M-4 -13L3 -10M-7 1L5 5M-10 13L2 11', 2]]],
    aehre: ['Ähre', [['s', 'M0 26V-10', 3.6], ['f', 'M0 -27C5 -21 5 -15 0 -10C-5 -15 -5 -21 0 -27Z'], ['f', [-8, 1, 10].map((y) => `M2 ${y + 5}C3 ${y - 4} 9 ${y - 8} 15 ${y - 8}C15 ${y - 1} 10 ${y + 5} 2 ${y + 5}ZM-2 ${y + 5}C-3 ${y - 4} -9 ${y - 8} -15 ${y - 8}C-15 ${y - 1} -10 ${y + 5} -2 ${y + 5}Z`).join('')]]],
    turm: ['Turm', [['f', 'M-15 -25H-8V-19H-3.5V-25H3.5V-19H8V-25H15V-9L11 -5V18H16V25H-16V18H-11V-5L-15 -9Z'], ['a', 'M-5 25V14C-5 7 5 7 5 14V25ZM-2 -4H2V4H-2Z']]],
    mond: ['Mond', [['f', 'M6 -25A25 25 0 1 0 23 12A20 20 0 1 1 6 -25Z'], ['f', 'M14 -13L16.6 -6.6L23 -4L16.6 -1.4L14 5L11.4 -1.4L5 -4L11.4 -6.6Z']]],
    schluessel: ['Schlüssel', [['s', kr(0, -15, 8), 5.4], ['s', 'M0 -7V24', 5.4], ['f', 'M2 9H13V15H9V18H2ZM2 20H11V26H2Z']]],
    hammer: ['Hammer', [['f', 'M-3.6 -6H3.6V26H-3.6ZM-20 -22H10C17 -22 22 -17 24 -9L10 -5H-20Z'], ['as', 'M-13 -22V-5', 2.4]]],
    feder: ['Feder', [['f', 'M20 -26C-4 -24 -18 -8 -14 12L-4 14C14 10 22 -6 20 -26Z'], ['s', 'M-20 25L-8 8', 4], ['as', 'M-9 9L12 -17M-6 3L-11 -2M1 -4L-4 -11M-1 8L8 6M5 0L14 -3', 2]]],
    pilz: ['Pilz', [['f', 'M-24 -1C-23 -17 -11 -24 0 -24C11 -24 23 -17 24 -1C12 4 -12 4 -24 -1Z'], ['f', 'M-7 5H7C6 13 8 19 11 25H-11C-8 19 -6 13 -7 5Z'], ['a', kr(-11, -9, 3.6) + kr(2, -15, 3.8) + kr(13, -7, 3)]]],
  };

  const farbe = (f) => FARBEN[f][1];
  /** Zeichenschritte eines Wappens: [Pfad, Füllung, Strichfarbe, Strichbreite, um die Mitte?] */
  const schritte = (w) => {
    const rand = w.fz === 'schwarz' ? farbe('weiss') : F.tinte;
    const l = [['M0 0H100V100H0Z', farbe(w.f1)]];
    if (MUSTER[w.muster][1]) l.push([MUSTER[w.muster][1], farbe(w.f2)]);
    const teile = ZEICHEN[w.zeichen][1];
    for (const [art, d, b] of teile) if (art === 'f') l.push([d, null, rand, 6, true]); else if (art === 's') l.push([d, null, rand, b + 6, true]);
    for (const [art, d, b] of teile) {
      if (art === 'f') l.push([d, farbe(w.fz), null, 0, true]);
      else if (art === 's') l.push([d, null, farbe(w.fz), b, true]);
      else if (art === 'a') l.push([d, rand, null, 0, true]);
      else l.push([d, null, rand, b, true]);
    }
    return l;
  };
  const MITTE = { x: 50, y: 49, s: 1.08 };
  const flaeche = (w) => schritte(w).map(([d, f, st, b, mitte]) => `<path d="${d}" fill="${f || 'none'}" fill-rule="evenodd"${st ? ` stroke="${st}" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round"` : ''}${mitte ? ` transform="translate(${MITTE.x} ${MITTE.y}) scale(${w.form === 'raute' ? 0.9 : MITTE.s})"` : ''}/>`).join('');

  /** Wappen als SVG-Text im Kasten 0 bis 100 */
  const wappenschild = (w) => {
    const d = FORMEN[w.form][1];
    return G.schnitt(d, flaeche(w)) + `<path d="${d}" fill="none" stroke="${F.tinte}" stroke-width="5" stroke-linejoin="round"/>`;
  };

  /** Banner als Quadrat, zum Beispiel für die Fahnen am 3D-Brett. null, wenn nichts gestaltet ist. */
  const fertig = new Map();
  NH.wappenBild = (spieler) => {
    const w = NH.wappenLesen(spieler?.wappen);
    if (!w) return null;
    const schl = JSON.stringify(w);
    if (!fertig.has(schl)) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d');
      x.lineCap = x.lineJoin = 'round';
      for (const [d, f, st, b, mitte] of schritte(w)) {
        x.save();
        x.scale(1.28, 1.28);
        if (mitte) { x.translate(MITTE.x, 50); x.scale(1.25, 1.25); }
        const pfad = new Path2D(d);
        if (f) { x.fillStyle = f; x.fill(pfad, 'evenodd'); }
        if (st) { x.strokeStyle = st; x.lineWidth = b; x.stroke(pfad); }
        x.restore();
      }
      if (fertig.size > 40) fertig.clear();
      fertig.set(schl, c);
    }
    return fertig.get(schl);
  };

  /** kleine Fahne am flachen Brett, Mastfuß bei (0,0) */
  const fahne = (w) => `<path d="M0 0V-40" stroke="${F.tinte}" stroke-width="4" stroke-linecap="round"/><g class="fahne"><g transform="translate(1 -41) scale(.29)">${G.schnitt('M0 0H100V100L50 84L0 100Z', flaeche({ ...w, form: 'schild' }))}<path d="M0 0H100V100L50 84L0 100Z" fill="none" stroke="${F.tinte}" stroke-width="8" stroke-linejoin="round"/></g></g>`;

  /* ---------- Schnelle Reaktionen (Kasten -20 bis 20) ---------- */
  const { p, l, k, e, setze } = G;
  const T = F.tinte;
  const RUFE = {
    jubel: ['Juhu!', () => p('M-14 6L6 -8V12L-14 9Z', F.messing) + p('M6 -8L13 -13V17L6 12Z', F.rot) + l('M-14 6L6 -8L13 -13V17L6 12L-14 9Z', T, 2) + l('M-6 9C-6 16 1 16 1 11', T, 2.4) + l('M-10 -8L-13 -13M-3 -12L-4 -18M16 -15L19 -18M17 2H20', F.rot, 2.6)],
    fluch: ['Verflixt!', () => p('M-15 3C-20 -4 -13 -10 -9 -9C-8 -17 5 -18 7 -10C14 -12 19 -3 14 3Z', '#48626A') + l('M-15 3C-20 -4 -13 -10 -9 -9C-8 -17 5 -18 7 -10C14 -12 19 -3 14 3Z', T, 2) + p('M-3 2L-9 11H-4L-7 19L4 8H-1L3 2Z', F.messing) + l('M-3 2L-9 11H-4L-7 19L4 8H-1L3 2Z', T, 1.6) + l('M10 8L8 14M-13 8L-15 13', F.lagune[0], 2.6)],
    tausch: ['Komm schon, tausch!', () => `<g transform="rotate(-10 -7 0)">${G.re(-16, -13, 15, 21, F.papier, `rx="2.4" stroke="${T}" stroke-width="2"`)}${setze(G.zeichen.holz(F.hain[0], F.papier), -8.5, -2.5, 0.5)}</g><g transform="rotate(10 7 0)">${G.re(1, -8, 15, 21, F.papier, `rx="2.4" stroke="${T}" stroke-width="2"`)}${setze(G.zeichen.stroh(F.klippe[1], F.papier), 8.5, 2.5, 0.5)}</g>` + l('M4 -16H16L12.5 -19.4M-4 17H-16L-12.5 20', F.rot, 2.6)],
    lob: ['Stark gespielt!', () => l('M-7 14C-17 8 -18 -4 -11 -13M7 14C17 8 18 -4 11 -13', F.hain[0], 2.4) + p('M-16 -2C-20 -4 -20 -8 -18 -10C-15 -8 -14 -5 -16 -2ZM-14 7C-19 7 -20 3 -19 1C-16 1 -14 4 -14 7ZM16 -2C20 -4 20 -8 18 -10C15 -8 14 -5 16 -2ZM14 7C19 7 20 3 19 1C16 1 14 4 14 7ZM-9 13C-13 16 -16 14 -17 12C-14 10 -11 11 -9 13ZM9 13C13 16 16 14 17 12C14 10 11 11 9 13Z', F.hain[2]) + p('M0 -14L3.8 -5L13 -4.4L5.8 1.6L8.2 11L0 5.8L-8.2 11L-5.8 1.6L-13 -4.4L-3.8 -5Z', F.messing) + l('M0 -14L3.8 -5L13 -4.4L5.8 1.6L8.2 11L0 5.8L-8.2 11L-5.8 1.6L-13 -4.4L-3.8 -5Z', T, 1.8)],
    danke: ['Danke!', () => p('M0 15C-20 3 -17 -13 -8 -13C-3 -13 0 -9 0 -6C0 -9 3 -13 8 -13C17 -13 20 3 0 15Z', F.rot) + l('M0 15C-20 3 -17 -13 -8 -13C-3 -13 0 -9 0 -6C0 -9 3 -13 8 -13C17 -13 20 3 0 15Z', T, 2) + p(G.kerbe(-11, -7, 9, 1.9, 1.6) + G.kerbe(-6, -9, 6, 2.2, 1.2), F.rotHell)],
    eile: ['Na los!', () => p('M-10 -15H10C10 -6 3 -3 3 0C3 3 10 6 10 15H-10C-10 6 -3 3 -3 0C-3 -3 -10 -6 -10 -15Z', F.gischt) + p('M-7 -9H7C6 -5 2 -3 0 0C-2 -3 -6 -5 -7 -9ZM-9 15C-8 9 -4 8 0 6C4 8 8 9 9 15Z', F.messing) + l('M-10 -15C-10 -6 -3 -3 -3 0C-3 3 -10 6 -10 15M10 -15C10 -6 3 -3 3 0C3 3 10 6 10 15', T, 2) + l('M-13 -16H13M-13 16H13', F.moor[1], 4) + l('M17 -8L20 -10M17 0H20.4M17 8L20 10', F.rot, 2.4)],
    staunen: ['Oha!', () => e(0, 0, 18, 13, F.papier, `stroke="${T}" stroke-width="2.2"`) + k(0, 0, 8.4, F.meerHell) + k(0, 0, 4.4, T) + k(-2.6, -3, 2, '#fff') + l('M-14 -14L-17 -18M0 -17V-20M14 -14L17 -18', F.rot, 2.6)],
    lachen: ['Haha!', () => p('M-18 -1C-17 -13 -8 -18 0 -18C8 -18 17 -13 18 -1Z', F.rot, `stroke="${T}" stroke-width="2.2" stroke-linejoin="round"`) + k(-9, -9, 2.4, F.papier) + k(1, -13, 2.6, F.papier) + k(10, -8, 2.2, F.papier) + p('M-11 -1H11C10 5 12 10 13 17H-13C-12 10 -10 5 -11 -1Z', F.sand[0], `stroke="${T}" stroke-width="2.2" stroke-linejoin="round"`) + l('M-7.4 5C-6.6 2 -4 2 -3.2 5M3.2 5C4 2 6.6 2 7.4 5', T, 2) + p('M-6 8H6C5.4 13.6 2.6 15 0 15C-2.6 15 -5.4 13.6 -6 8Z', T) + l('M-18 6L-20 4M-17 12L-20 13M18 6L20 4M17 12L20 13', F.messing, 2.4)],
  };

  Object.assign(G, { wappenschild, wappenFahne: fahne, wappenteile: { form: FORMEN, muster: MUSTER, zeichen: ZEICHEN, farbe: FARBEN } });
  G.ruf = (r) => RUFE[r][1]();
  G.rufe = Object.fromEntries(Object.entries(RUFE).map(([id, [text]]) => [id, text]));
})();
