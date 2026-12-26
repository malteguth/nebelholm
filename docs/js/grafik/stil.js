/* Nebelholm – Zeichenbaukasten
   Alles ist Vektorgrafik im Stil eines mehrfarbigen Linolschnitts:
   flache Flächen, Licht von links oben, eingeschnittene Kerben als Textur.
   Jede Funktion gibt einen SVG-Text zurück. */
(() => {
  const NH = (globalThis.NH = globalThis.NH || {});

  /* ---------- Farben (Druckfarben) ---------- */
  const F = {
    tinte: '#12262B', papier: '#FBFAF4', grau: '#8E9A97',
    meer: '#0E5A66', meerTief: '#0A4450', meerHell: '#2A8C93', gischt: '#CFEBE3',
    rot: '#E4432D', rotTief: '#B02D1E', rotHell: '#F47B5E',
    messing: '#E3A92B',
    // je Land: Grundton, Schatten, Licht, Spitzlicht
    hain: ['#2E7D4F', '#1B5537', '#62B06C', '#B4DB92'],
    moor: ['#8C4C2E', '#5A2D1C', '#B9764D', '#E7B086'],
    klippe: ['#EDB22F', '#B97C12', '#F8D469', '#FFF0B5'],
    lagune: ['#1F9DBB', '#0F6C88', '#67C9D5', '#C6EEEB'],
    kluft: ['#7862C2', '#493889', '#A996E2', '#E2DAF9'],
    geysir: ['#CBD2CB', '#8F9C98', '#E7EBE4', '#FFFFFF'],
    sand: ['#F0DBA5', '#D2B270', '#FBF0CF'],
  };
  F.holz = F.hain; F.lehm = F.moor; F.schafe = F.lagune; F.stroh = F.klippe; F.stein = F.kluft;

  /* ---------- Hilfen ---------- */
  let nr = 0;
  const uid = (v = 'g') => `${v}${++nr}`;
  const z = (n) => Math.round(n * 100) / 100;
  const zufall = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const p = (d, fill, mehr = '') => `<path d="${d}" fill="${fill}" ${mehr}/>`;
  const l = (d, farbe, breite = 2, mehr = '') =>
    `<path d="${d}" fill="none" stroke="${farbe}" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round" ${mehr}/>`;
  const k = (x, y, r, fill, mehr = '') => `<circle cx="${z(x)}" cy="${z(y)}" r="${z(r)}" fill="${fill}" ${mehr}/>`;
  const e = (x, y, rx, ry, fill, mehr = '') =>
    `<ellipse cx="${z(x)}" cy="${z(y)}" rx="${z(rx)}" ry="${z(ry)}" fill="${fill}" ${mehr}/>`;
  const re = (x, y, w, h, fill, mehr = '') =>
    `<rect x="${z(x)}" y="${z(y)}" width="${z(w)}" height="${z(h)}" fill="${fill}" ${mehr}/>`;
  const g = (inhalt, mehr = '') => `<g ${mehr}>${inhalt}</g>`;
  const setze = (inhalt, x, y, s = 1, dreh = 0, flip = false) =>
    `<g transform="translate(${z(x)} ${z(y)}) rotate(${z(dreh)}) scale(${z(flip ? -s : s)} ${z(s)})">${inhalt}</g>`;
  /** Inhalt auf die Form d zuschneiden */
  const schnitt = (d, inhalt) => {
    const id = uid('c');
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inhalt}</g>`;
  };
  const verlauf = (von, bis, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => {
    const id = uid('v');
    return {
      def: `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${von}"/><stop offset="1" stop-color="${bis}"/></linearGradient>`,
      url: `url(#${id})`,
    };
  };

  /* ---------- Linolschnitt-Textur ---------- */
  /** eine Kerbe: an beiden Enden spitz zulaufender Schnitt */
  const kerbe = (x, y, laenge, winkel, breite) => {
    const c = Math.cos(winkel), s = Math.sin(winkel);
    const x2 = x + c * laenge, y2 = y + s * laenge;
    const mx = x + (c * laenge) / 2, my = y + (s * laenge) / 2;
    return `M${z(x)} ${z(y)}Q${z(mx - s * breite)} ${z(my + c * breite)} ${z(x2)} ${z(y2)}Q${z(mx + s * breite)} ${z(my - c * breite)} ${z(x)} ${z(y)}Z`;
  };
  /** Feld aus Kerben in gestaffelten Reihen */
  const kerben = ({ x, y, w, h, winkel = 0, abstand = 7, laenge = 16, breite = 1.3, luecke = 9, farbe, seed = 1, dichte = 1, mehr = '' }) => {
    const r = zufall(seed);
    let d = '';
    const c = Math.cos(winkel), s = Math.sin(winkel);
    const diag = Math.hypot(w, h), cx = x + w / 2, cy = y + h / 2;
    for (let v = -diag / 2; v < diag / 2; v += abstand) {
      for (let u = -diag / 2 + r() * laenge; u < diag / 2; ) {
        const lg = laenge * (0.55 + r() * 0.9);
        if (r() < dichte) {
          const vv = v + (r() - 0.5) * abstand * 0.45;
          const px = cx + c * u - s * vv, py = cy + s * u + c * vv;
          if (px > x - lg && px < x + w + lg && py > y - 6 && py < y + h + 6) d += kerbe(px, py, lg, winkel + (r() - 0.5) * 0.09, breite * (0.6 + r() * 0.8));
        }
        u += lg + luecke * (0.5 + r());
      }
    }
    return p(d, farbe, mehr);
  };
  /** Kerben, die von einem Punkt ausstrahlen */
  const strahlen = ({ x, y, von, bis, n = 28, farbe, breite = 2.2, seed = 3, a0 = 0, a1 = Math.PI * 2, mehr = '' }) => {
    const r = zufall(seed);
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
      const v = von + (i % 2 ? 7 : 0) + r() * 4;
      const lg = (bis - von) * (i % 2 ? 0.55 : 1) * (0.75 + r() * 0.35);
      d += kerbe(x + Math.cos(a) * v, y + Math.sin(a) * v, lg, a, breite);
    }
    return p(d, farbe, mehr);
  };
  /** Wellenlinie, nach unten gefüllt bis yu */
  const welle = (x0, x1, y, amp, len, yu, phase = 0) => {
    let d = `M${z(x0)} ${z(yu)}L${z(x0)} ${z(y)}`;
    let x = x0 - phase * len, erste = true;
    while (x < x1) {
      if (x + len > x0) {
        const a = Math.max(x, x0);
        if (erste && a > x) { erste = false; }
        d += `Q${z(x + len * 0.5)} ${z(y - amp * 2)} ${z(x + len)} ${z(y)}`;
      }
      x += len;
    }
    return d + `L${z(x1)} ${z(yu)}Z`;
  };
  /** Hügelkette: Punkte [x,y] werden weich verbunden, nach unten gefüllt */
  const huegel = (punkte, yu) => {
    let d = `M${punkte[0][0]} ${yu}L${punkte[0][0]} ${punkte[0][1]}`;
    for (let i = 1; i < punkte.length; i++) {
      const [ax, ay] = punkte[i - 1], [bx, by] = punkte[i];
      const mx = (ax + bx) / 2;
      d += `C${z(mx)} ${z(ay)} ${z(mx)} ${z(by)} ${z(bx)} ${z(by)}`;
    }
    return d + `L${punkte[punkte.length - 1][0]} ${yu}Z`;
  };
  /** leicht unregelmäßiger Rand einer Druckplatte */
  const platte = (x, y, w, h, seed = 5, ab = 1.6, ecke = 5) => {
    const r = zufall(seed), j = () => (r() - 0.5) * 2 * ab;
    let d = `M${z(x + ecke)} ${z(y + j() * 0.6)}`;
    const kante = (x1, y1, x2, y2) => {
      const n = Math.max(4, Math.round(Math.hypot(x2 - x1, y2 - y1) / 26));
      let t = '';
      for (let i = 1; i <= n; i++) {
        const u = i / n, px = x1 + (x2 - x1) * u, py = y1 + (y2 - y1) * u;
        const nx = Math.sign(y2 - y1), ny = Math.sign(x2 - x1);
        const a = i === n ? 0 : j() * 0.7;
        t += `L${z(px + nx * a)} ${z(py + ny * a)}`;
      }
      return t;
    };
    d += kante(x + ecke, y, x + w - ecke, y) + `Q${z(x + w)} ${z(y)} ${z(x + w)} ${z(y + ecke)}`;
    d += kante(x + w, y + ecke, x + w, y + h - ecke) + `Q${z(x + w)} ${z(y + h)} ${z(x + w - ecke)} ${z(y + h)}`;
    d += kante(x + w - ecke, y + h, x + ecke, y + h) + `Q${z(x)} ${z(y + h)} ${z(x)} ${z(y + h - ecke)}`;
    d += kante(x, y + h - ecke, x, y + ecke) + `Q${z(x)} ${z(y)} ${z(x + ecke)} ${z(y)}`;
    return d + 'Z';
  };

  /* ---------- Bausteine der Landschaft ---------- */
  /** Kiefer mit Etagen, Fuß bei (x,y) */
  const kiefer = (x, y, h, { grund = F.hain[0], schatten = F.hain[1], licht = F.hain[2], stamm = F.moor[1], etagen = 4, seed = 1, breite = 0.42 } = {}) => {
    const r = zufall(seed * 97 + 13);
    const b = h * breite;
    let a = re(-h * 0.026, -h * 0.13, h * 0.052, h * 0.14, stamm);
    let voll = '', dunkel = '', hell = '';
    for (let i = 0; i < etagen; i++) {
      const t = i / etagen;
      const yb = -h * (0.1 + t * 0.72), yt = yb - h * (0.42 - t * 0.12);
      const bb = b * (1 - t * 0.72) * (0.94 + r() * 0.12);
      const n = 5 - Math.min(2, i);
      let d = `M0 ${z(yt)}L${z(bb / 2)} ${z(yb)}`;
      for (let j = 1; j <= n * 2; j++) {
        const px = bb / 2 - (bb * j) / (n * 2);
        d += `L${z(px)} ${z(yb + (j % 2 ? -h * 0.03 : h * 0.006))}`;
      }
      d += 'Z';
      voll += d;
      dunkel += `M0 ${z(yt)}L${z(bb / 2)} ${z(yb)}L${z(bb * 0.08)} ${z(yb - h * 0.03)}Z`;
      const m = 3;
      for (let j = 0; j < m; j++) {
        const u = 0.35 + (j / m) * 0.55;
        hell += kerbe(-bb * 0.5 * u * 0.98, yt + (yb - yt) * u, h * 0.1 * (0.7 + r() * 0.5), 0.95 + r() * 0.2, h * 0.012);
      }
    }
    return setze(a + p(voll, grund) + p(dunkel, schatten) + p(hell, licht), x, y);
  };
  /** Wolke oder Nebelbank mit flacher Unterseite, Breite w */
  const wolke = (x, y, w, farbe, { seed = 2, linie = null, hoehe = 0.28 } = {}) => {
    const r = zufall(seed * 31 + 7);
    const n = Math.max(3, Math.round(w / 26));
    const h = w * hoehe;
    let d = `M0 0`;
    let px = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, hh = h * Math.sin(Math.PI * (0.16 + t * 0.7)) * (0.75 + r() * 0.5);
      const nx = (w * (i + 1)) / n;
      const ye = i === n - 1 ? 0 : -hh * 0.45;
      d += `C${z(px - w * 0.01)} ${z(-hh * 1.25)} ${z(nx + w * 0.01)} ${z(-hh * 1.25)} ${z(nx)} ${z(ye)}`;
      px = nx;
    }
    d += `Q${z(w * 0.5)} ${z(h * 0.12)} 0 0Z`;
    let t = p(d, farbe);
    if (linie) {
      let q = '';
      for (let i = 0; i < Math.round(w / 15); i++) q += kerbe(w * (0.12 + r() * 0.55), -h * (0.08 + r() * 0.38), w * (0.1 + r() * 0.16), 0, 1.1);
      t += p(q, linie);
    }
    return setze(t, x, y);
  };
  /** Möwe im Flug (Silhouette) */
  const moewe = (x, y, s, farbe = F.papier, dreh = 0) =>
    setze(p('M-22 -4C-15 -13 -6 -10 0 -1C6 -10 15 -13 23 -6C15 -7 7 -4 1 5C-4 0 -12 -7 -22 -4Z', farbe), x, y, s, dreh);

  /* ---------- Bauwerke ---------- */
  /** Leuchtturm, Fuß Mitte bei (0,0), Höhe 100 */
  const leuchtturm = ({ farbe = F.rot, tief = F.rotTief, weiss = F.papier, weissTief = '#CBD8D2', licht = '#FFE58A', fels = true } = {}) => {
    const wand = 'M-15 0L-9.5 -66L9.5 -66L15 0Z';
    let t = '';
    if (fels) t += p('M-30 4C-26 -4 -18 -5 -14 -3L14 -3C20 -6 27 -3 31 4C20 8 -18 8 -30 4Z', F.tinte, 'opacity=".28"');
    t += p(wand, weiss);
    t += schnitt(wand, p('M-16 0L-14.6 -16L14.6 -16L16 0ZM-13.6 -32L13.6 -32L12.6 -48L-12.6 -48Z', farbe) +
      p('M4 0L3 -66L12 -66L17 0Z', F.tinte, 'opacity=".22"') +
      p(kerbe(-10, -8, 9, 0, 0.7) + kerbe(-9, -40, 8, 0, 0.7) + kerbe(-11, -24, 7, 0, 0.6), F.papier, 'opacity=".55"'));
    t += p('M-3.4 0L-3.4 -8.5A3.4 3.4 0 0 1 3.4 -8.5L3.4 0Z', F.tinte);
    t += re(-2, -28, 4, 6, F.tinte, 'rx="1.6"') + re(-1.8, -57, 3.6, 5.4, F.tinte, 'rx="1.5"');
    t += p('M-14 -66L14 -66L12 -71L-12 -71Z', F.tinte);
    t += re(-7.5, -84, 15, 13, licht) + p('M-7.5 -84h2v13h-2ZM-1 -84h2v13h-2ZM5.5 -84h2v13h-2Z', F.tinte) + p('M1 -84h6.5v13H1Z', F.tinte, 'opacity=".16"');
    t += p('M-10.5 -84C-9 -92 -4 -96 0 -97C4 -96 9 -92 10.5 -84Z', farbe) + p('M2 -96.4C6 -95 9.4 -91 10.5 -84L3.4 -84C4 -89 3.4 -93 2 -96.4Z', tief);
    t += re(-0.9, -103, 1.8, 7, F.tinte) + k(0, -103.5, 1.9, F.tinte);
    return t;
  };
  /** Hütte mit Grasdach, Fuß Mitte bei (0,0), Breite rund 60 */
  const huette = ({ farbe = F.rot, tief = F.rotTief, dach = F.hain[0], dachTief = F.hain[1], dachHell = F.hain[2], licht = '#FFE58A' } = {}) => {
    let t = '';
    t += p('M-26 0L-26 -20L-4 -40L18 -20L18 0Z', farbe); // Giebelwand
    t += p('M18 0L18 -20L30 -24L30 -3Z', tief); // Seitenwand
    t += l('M-19 -1V-25M-12 -1V-31M-4 -1V-37M4 -1V-31M11 -1V-25', tief, 1.1, 'opacity=".75"');
    t += p('M-31 -16L-4 -42L-4 -49C-6 -49 -8 -48 -10 -46L-34 -22Z', dach);
    t += p('M-4 -42L22 -17L36 -22L12 -46C8 -49 2 -50 -4 -49Z', dachTief);
    t += p(kerbe(0, -46, 16, 0.75, 1) + kerbe(8, -44, 20, 0.75, 1) + kerbe(16, -38, 14, 0.75, 0.9) + kerbe(-9, -44, 14, 2.4, 0.9) + kerbe(-17, -36, 12, 2.4, 0.9), dachHell);
    t += re(13, -58, 6.5, 14, F.tinte) + re(12, -60, 8.5, 3.4, F.tinte);
    t += re(-9, -17, 10, 17, F.papier, 'rx="1"') + re(-7.4, -15.4, 6.8, 15.4, F.tinte, 'rx=".6"');
    t += re(6, -16, 8, 8, F.papier) + re(7.2, -14.8, 5.6, 5.6, licht) + l('M10 -15V-9M7 -12H13', F.papier, 1);
    t += re(-22, -16, 8, 8, F.papier) + re(-20.8, -14.8, 5.6, 5.6, licht) + l('M-18 -15V-9M-21 -12H-15', F.papier, 1);
    return t;
  };
  /** Segelboot, Wasserlinie bei y=0, Breite rund 70 */
  const boot = ({ segel = F.rot, segelTief = F.rotTief, rumpf = F.moor[1], rumpfHell = F.moor[2] } = {}) =>
    p('M-1.4 -70H1.4V-8H-1.4Z', F.tinte) +
    p('M4 -66C22 -52 30 -34 31 -16L4 -13Z', segel) + p('M4 -66C22 -52 30 -34 31 -16L22 -15C20 -34 14 -52 4 -66Z', segelTief) +
    p('M-4 -58C-14 -44 -22 -28 -25 -15L-4 -13Z', F.papier) + p(kerbe(-18, -20, 12, 0.1, 0.8) + kerbe(-15, -30, 9, 0.1, 0.8) + kerbe(8, -26, 14, 0.05, 0.9) + kerbe(8, -38, 11, 0.05, 0.9), F.tinte, 'opacity=".3"') +
    p('M-34 -9C-12 -6 14 -6 36 -11C33 -1 27 5 20 7L-20 7C-28 4 -32 -2 -34 -9Z', rumpf) +
    p('M-34 -9C-12 -6 14 -6 36 -11L35 -7C14 -2 -12 -2 -33 -5Z', rumpfHell);

  /* ---------- Rohstoff-Zeichen (Kasten -12..12) ---------- */
  const zeichen = {
    holz: (a = F.papier, b = F.hain[1]) =>
      g(p('M-10.5 3.2L5.2 -8.2L9.8 -2L-5.8 9.4Z', a) + e(-8.2, 6.3, 3.9, 3.9, a) + e(-8.2, 6.3, 2.5, 2.5, b) + e(-8.2, 6.3, 1.1, 1.1, a) + l('M-2.4 1.4L5.6 -4.4M-1 4L3.4 .8', b, 1.2) + p('M2.4 -6.2L1.8 -11L6 -10.4L5.2 -8.2Z', a)),
    lehm: (a = F.papier, b = F.moor[1]) =>
      g(re(-11, 2, 10.4, 7, a, 'rx="1.4"') + re(0.6, 2, 10.4, 7, a, 'rx="1.4"') + re(-5.4, -6.4, 10.8, 7, a, 'rx="1.4"') + l('M-8.4 5.4H-4M3 5.4H7.6M-2.6 -3H2.4', b, 1.3)),
    schafe: (a = F.papier, b = F.lagune[1]) =>
      g(re(-5.6, 3, 2.4, 7.4, a, 'rx="1"') + re(4.2, 3, 2.4, 7.4, a, 'rx="1"') + k(-4.4, -2.6, 4.6, a) + k(0.6, -4.6, 4.8, a) + k(5.4, -2.8, 4.6, a) + k(7, 1, 3.8, a) + re(-6.4, -2, 13.4, 7.4, a, 'rx="3.6"') + e(-8.4, -1.4, 3.6, 4.6, b) + e(-8.6, -1.2, 2.5, 3.6, a) + k(-9.2, -2, 0.8, b) + l('M-1.4 -3.6C0 -5 1.6 -4.6 2 -3.2M3 1C4.4 -0.2 6 0.2 6.2 1.6', b, 1.1)),
    stroh: (a = F.papier, b = F.klippe[1]) =>
      g(p('M-3 1L-9.4 -9L-5.6 -8L-4.6 -11.4L-1.4 -8.6L0 -12L1.6 -8.6L4.8 -11.4L5.6 -8L9.4 -9L3 1L8 10.4H-8Z', a) + re(-4.4, -1, 8.8, 3.6, b, 'rx="1.4"') + l('M-1.2 -3L-3.6 -7.6M1.2 -3L3.6 -7.6M0 -3V-8M-1.4 5L-3 9M1.4 5L3 9', b, 1.1)),
    stein: (a = F.papier, b = F.kluft[1]) =>
      g(p('M-4 -8.6L0 -11L4 -8.6V10H-4Z', a) + p('M-11 -1.6L-7.8 -3.6L-5 -1.8V10H-11Z', a) + p('M5 -4.6L8 -6.4L11 -4.6V10H5Z', a) + l('M-4 -8.6L0 -6.4L4 -8.6M0 -6.4V9M-11 -1.6L-8 0L-5 -1.8M5 -4.6L8 -2.8L11 -4.6', b, 1.1)),
  };

  /** Sechseck, Spitze oben, Radius r */
  const hex = (r) => {
    let d = '';
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 90);
      d += (i ? 'L' : 'M') + z(r * Math.cos(a)) + ' ' + z(r * Math.sin(a));
    }
    return d + 'Z';
  };

  NH.g = { F, uid, z, zufall, p, l, k, e, re, g, setze, schnitt, verlauf, kerbe, kerben, strahlen, welle, huegel, platte, kiefer, wolke, moewe, leuchtturm, huette, boot, zeichen, hex };
})();
