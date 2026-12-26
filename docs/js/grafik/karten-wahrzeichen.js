/* Nebelholm – Bilder der fünf Wahrzeichen
   Jede Szene füllt das Bildfeld einer Logbuchkarte (sichtbar x 11..289, y 11..245).
   Bildidee: Das Gebäude ist der Star, ein Bewohner bringt den Witz hinein.
   Jede Karte hat ihre eigene Tageszeit und Hauptfarbe. */
(() => {
  const NH = globalThis.NH;
  const { F, uid, z, zufall, p, l, k, e, re, g, setze, schnitt, verlauf, kerbe, kerben, strahlen, welle, huegel, kiefer, wolke, moewe, boot, tiere, requisiten } = NH.g;
  const { funkeln } = requisiten;
  const T = F.tinte;

  /* ---------- Zeichenhelfer ---------- */
  const vieleck = (pts) => 'M' + pts.map(([x, y]) => z(x) + ' ' + z(y)).join('L') + 'Z';
  /** weiche Kurve durch alle Punkte (Catmull-Rom als Bezier) */
  const kurve = (pts, start = 'M') => {
    let d = `${start}${z(pts[0][0])} ${z(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], f = pts[Math.min(pts.length - 1, i + 2)];
      d += `C${z(b[0] + (c[0] - a[0]) / 6)} ${z(b[1] + (c[1] - a[1]) / 6)} ${z(c[0] - (f[0] - b[0]) / 6)} ${z(c[1] - (f[1] - b[1]) / 6)} ${z(c[0])} ${z(c[1])}`;
    }
    return d;
  };
  /** Punkte einer Catmull-Rom-Kurve abtasten, jede Koordinate (auch die Breite) wird mitgeführt */
  const abtasten = (pts, n) => {
    const aus = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], f = pts[Math.min(pts.length - 1, i + 2)];
      for (let j = 0; j < n || (i === pts.length - 2 && j === n); j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        aus.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - f[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + f[q]) * t3)));
      }
    }
    return aus;
  };
  /** Band mit wechselnder Breite: Punkte [x, y, breite]. versatz schiebt die Mitte seitlich (in Anteilen der Breite) */
  const band = (pts, { n = 3, versatz = 0, faktor = 1 } = {}) => {
    const s = abtasten(pts, n), li = [], rr = [];
    s.forEach(([x, y, b], i) => {
      const v = s[Math.max(0, i - 1)], w = s[Math.min(s.length - 1, i + 1)];
      const dx = w[0] - v[0], dy = w[1] - v[1], q = Math.hypot(dx, dy) || 1, nx = -dy / q, ny = dx / q;
      const h = (Math.max(0, b) * faktor) / 2, m = versatz * b;
      li.push([x + nx * (m - h), y + ny * (m - h)]);
      rr.unshift([x + nx * (m + h), y + ny * (m + h)]);
    });
    return kurve(li) + kurve(rr, 'L') + 'Z';
  };
  /** gebogene Kerbe durch drei oder mehr Punkte, an beiden Enden spitz */
  const bogenkerbe = (pts, breite = 2) => band(pts.map(([x, y], i) => [x, y, i === 0 || i === pts.length - 1 ? 0 : breite]), { n: 3 });
  /** Verlauf mit beliebig vielen Stufen: [anteil, farbe] */
  const stufen = (liste, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => {
    const id = uid('v');
    return { def: `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${liste.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`, url: `url(#${id})` };
  };

  /** Pfad verlustarm kürzen: relative Befehle, eine Nachkommastelle. Der Rundungsfehler wird mitgeführt und wächst nicht an */
  const LAENGE = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  const kurz = (d) => {
    const tk = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) || [];
    let i = 0, c = 'M', vor = '', x = 0, y = 0, sx = 0, sy = 0, aus = '';
    const r1 = (v) => Math.round(v * 10) / 10;
    const text = (v) => String(v).replace(/^(-?)0\./, '$1.');
    while (i < tk.length) {
      if (/[a-zA-Z]/.test(tk[i])) c = tk[i++];
      const C = c.toUpperCase(), rel = c !== C, n = LAENGE[C];
      if (C === 'Z') { aus += 'z'; x = sx; y = sy; vor = 'z'; continue; }
      const w = tk.slice(i, i + n).map(Number);
      i += n;
      const o = C === 'A' ? w.slice(0, 5).map(r1) : [];
      const punkte = C === 'A' ? w.slice(5) : w;
      const ab = punkte.map((v, j) => { const quer = C === 'H' ? true : C === 'V' ? false : j % 2 === 0; return rel ? r1(v) : r1(v - (quer ? x : y)); });
      if (C === 'H') x += ab[0]; else if (C === 'V') y += ab[0]; else { x += ab[ab.length - 2]; y += ab[ab.length - 1]; }
      x = r1(x); y = r1(y);
      if (C === 'M') { sx = x; sy = y; }
      const b = C === 'M' ? (aus ? 'm' : 'M') : C.toLowerCase();
      aus += (b === vor && b !== 'm' ? ' ' : b) + o.concat(ab).map(text).join(' ');
      vor = b;
      if (c === 'M') c = 'L'; else if (c === 'm') c = 'l';
    }
    return aus.replace(/ -/g, '-');
  };
  const knapp = (svg) => svg.replace(/ d="([^"]*)"/g, (_, d) => ` d="${kurz(d)}"`);
  const feld = kerben;
  /** Inhalt einmal ablegen und beliebig oft einsetzen, spart Text bei Wiederholungen */
  const vorlage = (inhalt) => {
    const id = uid('m');
    return { def: `<defs><g id="${id}">${inhalt}</g></defs>`, hier: (x, y, s = 1, dreh = 0, flip = false) => `<use href="#${id}" transform="translate(${z(x)} ${z(y)}) rotate(${z(dreh)}) scale(${z(flip ? -s : s)} ${z(s)})"/>` };
  };
  /** Nebelbank mit weich gebuckelter Oberkante, nach unten gefüllt bis yu */
  const bank = (x0, x1, y, hoehe, yu, seed = 1, weite = 34) => {
    const r = zufall(seed * 53 + 11);
    let x = x0, yy = y, d = `M${x0} ${yu}L${x0} ${z(y)}`;
    while (x < x1) {
      const w = weite * (0.6 + r() * 0.8), hh = hoehe * (0.55 + r() * 0.9), ny = y + (r() - 0.5) * hoehe * 0.7;
      d += `C${z(x + w * 0.02)} ${z(yy - hh * 1.2)} ${z(x + w * 0.9)} ${z(ny - hh * 1.2)} ${z(x + w)} ${z(ny)}`;
      x += w; yy = ny;
    }
    return d + `L${z(x)} ${yu}Z`;
  };

  /* ================================================================
     Sternwarte
     ================================================================ */
  /** Möwe wie tiere.moewe(), aber mit zurückgelegtem Kopf (blick = Grad nach oben) und staunend offenem Schnabel.
      waerme färbt den Lichtsaum an der Bauchseite, wenn von rechts Licht kommt */
  const moeweSchaut = ({ blick = 46, schal = F.rot, waerme = null } = {}) => {
    const rumpf = 'M-23 -62C-20 -72 0 -74 7 -65C20 -58 34 -44 56 -34C44 -28 34 -26 26 -20C14 -10 -8 -10 -17 -24C-27 -40 -25 -54 -23 -62Z';
    let t = l('M-6 -14V-1M8 -14V-1', F.klippe[1], 3) + p('M-6 -3L-17 2H1ZM8 -3L-3 2H15Z', F.klippe[0]);
    t += p(rumpf, F.papier) + schnitt(rumpf, p('M-24 -30C-10 -14 14 -15 32 -27L58 -35L44 0L-28 0Z', '#CBD8D2') + p('M8 -13.4C18 -16 25 -21 34 -27L60 -36.4L58 -18L10 -4Z', waerme || '#CBD8D2') + p(kerbe(-20, -44, 10, 1.2, 0.8) + kerbe(-13, -34, 10, 1.1, 0.8) + kerbe(-16, -52, 7, 1.3, 0.7), '#A9BDB8'));
    t += p('M2 -62C20 -56 38 -44 62 -34C46 -26 20 -28 6 -40C0 -48 -1 -56 2 -62Z', '#8FA6AB') + p('M34 -46C46 -40 54 -37 62 -34C54 -30 46 -29 38 -29.6C44 -33 40 -40 34 -46Z', T) + p(kerbe(8, -52, 22, 0.5, 1.1) + kerbe(9, -44, 22, 0.4, 1.1), '#C3D3D4');
    const kopf = p('M-20 -72C-28 -71.4 -35 -69.6 -41 -66.4C-34 -64.4 -26 -64.6 -19 -66.4Z', F.klippe[1]) + p('M-20 -75L-38 -71.6C-33 -70 -26 -69.4 -20 -70Z', '#8E2A1E') +
      p('M-14 -86C0 -87 8 -78 7 -66C4 -57 -18 -57 -23 -66C-28 -76 -24 -85 -14 -86Z', F.papier) + p('M-4 -85C4 -82 8 -76 7 -66C5 -60 -2 -58 -9 -58.4C0 -64 1 -76 -4 -85Z', '#D3DFD9') +
      p('M-22 -80C-32 -82.6 -41 -80.4 -48 -74.4C-39 -72.4 -31 -72.2 -23 -72.8Z', F.klippe[0]) + p('M-48 -74.4C-39 -72.4 -31 -72.2 -23 -72.8L-23 -75.4C-31 -74.6 -39 -74.4 -48 -74.4Z', F.klippe[1]) + k(-42, -76, 1.7, F.rot) +
      k(-12.6, -76.4, 3.7, T) + k(-14.4, -77.8, 1.4, F.papier) + l('M-17.6 -83.2C-15 -84.8 -11.4 -84.6 -9 -83', T, 1.5);
    t += `<g transform="rotate(${blick} -7 -65)">${kopf}</g>`;
    t += p('M-24.6 -66C-14 -59 0 -59 9 -67L10 -58.6C0 -51 -16 -51 -25.4 -57.6Z', schal) + p('M1 -57L12 -33L2.4 -31L-6 -55Z', F.rotTief) + l('M-14 -61.6L-15 -54.2M-4 -61.2L-4 -54', F.papier, 1.6);
    return t;
  };

  /** Fernrohr: Drehpunkt (0,0), Rohr zeigt nach links, Länge rund 86 */
  const fernrohr = () =>
    p('M12 -6.5L-30 -7.6L-30 7.6L12 6.5Z', F.klippe[0]) + p('M12 1.6L-30 1.8L-30 7.6L12 6.5Z', F.klippe[1]) + // Auszug
    p('M-28 -9.4L-66 -10.4L-66 10.4L-28 9.4Z', '#EEF3E8') + p('M-28 2.6L-66 3L-66 10.4L-28 9.4Z', '#9DB9BB') + // Haupttubus
    p('M-64 -12.6L-82 -13.6L-82 13.6L-64 12.6Z', F.klippe[0]) + p('M-64 3.6L-82 4L-82 13.6L-64 12.6Z', F.klippe[1]) + // Taukappe
    e(-82, 0, 3.8, 13.6, '#8A5A0C') + e(-82.5, 0, 2.7, 11, '#CFEBE3') + p('M-83.8 -9.4C-85.6 -5 -85.4 1 -84.6 6L-82.8 -1Z', '#FFFFFF') +
    re(-31, -10.6, 5, 21.2, F.rot, 'rx="1"') + re(-31, 2.8, 5, 7.8, F.rotTief) + re(-50, -10.8, 2.6, 21, '#43616B') +
    p(kerbe(-48, -6.6, 15, 0.02, 1) + kerbe(-24, -4, 22, 0.02, 0.9) + kerbe(-80, -9.6, 13, 0.05, 1.1), '#FFFFFF') +
    re(-62, -17.4, 30, 5, F.klippe[1], 'rx="2.2"') + re(-62, -17.4, 30, 2.4, F.klippe[2], 'rx="1.1"') + re(-56, -13, 3, 4, '#43616B') + re(-40, -13, 3, 4, '#43616B'); // Sucher

  /** Sternwarte mit offener Kuppel und Fernrohr, Fuß Mitte bei (0,0), Höhe rund 160, Breite rund 110 */
  const sternwarteBau = ({ winkel = 47 } = {}) => {
    const R = 48, ky = -62; // Kuppelradius, Höhe des Kuppelrings
    let t = '';
    // Mauer
    const mauer = 'M-45 -4L-43 -60L43 -60L45 -4Z';
    t += p(mauer, '#C4DAD1') + schnitt(mauer,
      p('M8 -62C14 -40 14 -20 10 0L50 0L50 -62Z', '#83ADB0') + p('M28 -62C34 -40 34 -20 30 0L50 0L50 -62Z', '#54858E') + p('M-46 -62L-33 -62L-35 0L-46 0Z', '#EFF5E6') +
      p('M-46 -62H46V-52C20 -48 -20 -48 -46 -52Z', '#173F4B', 'opacity=".42"') +
      p(kerbe(-40, -40, 12, 1.55, 1) + kerbe(-41, -24, 12, 1.55, 1) + kerbe(-2, -40, 9, 0, 0.9) + kerbe(4, -14, 8, 0, 0.9), '#93B9B6') + p(kerbe(13, -20, 12, 0, 1) + kerbe(24, -14, 15, 0, 1) + kerbe(14, -47, 9, 0, 1) + kerbe(34, -30, 9, 0, 1), '#3A6B77'));
    // Tür mit Licht
    t += p('M-32 -4V-33C-32 -46 -9 -46 -9 -33V-4Z', '#5A2D1C') + p('M-29.6 -4V-32.6C-29.6 -43 -11.4 -43 -11.4 -32.6V-4Z', '#FFE694') +
      p('M-29.6 -4V-13C-24 -17 -17 -17 -11.4 -13V-4Z', '#FFF6D2') + p('M-11.4 -4H-22V-7.4H-19V-10.8H-16V-14.2H-13V-17.6H-11.4Z', '#E39A3A') + p('M-22 -7.4H-19V-6.2H-22ZM-19 -10.8H-16V-9.6H-19ZM-16 -14.2H-13V-13H-16Z', '#FFF6D2') +
      p('M-9 -36C-3 -37 3 -36 5 -34V-1L-9 -4Z', '#8C4C2E') + p('M-9 -36C-6 -36.6 -3 -36.8 -1 -36.6V-2.4L-9 -4Z', '#D9843F') + l('M-1 -36V-2.6', '#5A2D1C', 1) + k(1.8, -18, 1.2, F.klippe[2]);
    // Rundes Fenster in der Schattenseite
    t += k(24, -33, 8.4, '#2C5561') + k(24, -33, 6.2, '#FFDF85') + p('M24 -39.2A6.2 6.2 0 0 1 24 -26.8Z', '#F2B24A') + l('M24 -39V-27M18 -33H30', '#2C5561', 1.5);
    // Sockel
    t += p('M-49 0L-48 -8L48 -8L50 0Z', '#5F8389') + p('M10 -8H48L50 0H8Z', '#325763') + p('M-48 -8H10L9.6 -5.6H-48.4Z', '#93B4B2') + l('M-39 -5V-1M12 -6L13 -1M28 -6L29 -1M40 -6L41 -1', '#264853', 1.2);
    // Kuppel
    const kuppel = `M${-R} ${ky}A${R} ${R} 0 0 1 ${R} ${ky}Z`;
    const meridian = (a) => `M${z(a)} ${ky}A${z(Math.abs(a))} ${R} 0 0 ${a < 0 ? 1 : 0} 0 ${ky - R}`;
    const schatten = (u, farbe) => p(`M0 ${ky - R}A${z(R * u)} ${R} 0 0 1 ${z(R * u)} ${ky}L60 ${ky}L60 ${ky - R}Z`, farbe);
    t += p(kuppel, '#C9794A') + schnitt(kuppel,
      p(`M${-R - 2} ${ky + 2}L${-R - 2} ${ky - R - 2}L0 ${ky - R}A${R * 0.78} ${R} 0 0 0 ${-R * 0.78} ${ky}Z`, '#F4BC8E') + schatten(0.44, '#9C5331') + schatten(0.8, '#6E3823') +
      l([0.44, 0.8].map((u) => meridian(R * u)).join(''), '#4F2517', 1.1, 'opacity=".6"') + l(`M${-R} ${ky - 7}H${R}`, '#7A4129', 1.2, 'opacity=".7"') +
      p(bogenkerbe([[7, -106], [13, -96], [17, -82]], 1.6) + bogenkerbe([[11, -104], [18, -90]].concat([[21, -76]]), 1.4) + kerbe(8, -80, 9, 1.5, 0.9), '#E9A171') + p(bogenkerbe([[24, -101], [32, -89], [35, -76]], 1.4) + bogenkerbe([[38, -86], [42, -78], [44, -70]], 1.2), '#C9794A'));
    // Spalt: echte Projektion eines Schlitzes, der nach vorn links zeigt
    const spalt = (w, t0, t1) => {
      const phi = 0.98, rr = Math.sqrt(R * R - w * w), aus = [];
      for (let i = 0; i <= 8; i++) { const a = t0 + ((t1 - t0) * i) / 8; aus.push([-Math.cos(phi) * rr * Math.cos(a) + w * Math.sin(phi), ky - rr * Math.sin(a)]); }
      return aus;
    };
    const vorn = spalt(13, 0.12, 1.62), hinten = spalt(-13, 0.12, 1.4);
    const loch = kurve(hinten) + kurve(vorn.slice().reverse(), 'L') + 'Z';
    t += p(loch, '#F2A33A') + schnitt(loch, p('M-40 -58L-4 -58L-2 -100L-22 -104Z', '#FFD367') + e(-18, -70, 17, 16, '#FFF0B8') + p('M-23 -58L-20 -80L-10 -80L-7 -58Z', '#5A2D1C') + p('M-16 -58L-15 -80L-10 -80L-7 -58Z', '#3B1B10'));
    const links = kurve(vorn) + `L${z(vorn[8][0])} -260L-260 -260L-260 ${z(vorn[0][1])}Z`;
    t += l(kurve(hinten), '#6E3823', 3.4) + l(kurve(hinten.map(([x, y]) => [x - 0.6, y])), '#FBD7B4', 1.5);
    t += schnitt(links, setze(fernrohr(), -12, -84, 1, winkel));
    t += l(kurve(vorn), '#6E3823', 3.8) + l(kurve(vorn.map(([x, y]) => [x - 0.7, y])), '#FBD7B4', 1.7);
    // Kuppelring mit Laufrollen
    t += p('M-51 -63.5H51L50 -56.5H-50Z', '#2C5561') + p('M-51 -63.5H20L19.6 -61.6H-50.8Z', '#8FB9B8') + [-40, -24, -8, 8, 24, 40].map((x) => k(x, -58.6, 1.7, x < 10 ? '#C4DAD1' : '#5F8389')).join('');
    return t;
  };

  /** Milchstraße: Kerben, die zur Bandmitte hin dichter und heller werden */
  const milchstrasse = (mitte, frei) => {
    const s = abtasten(mitte, 8), r = zufall(77), lagen = ['', '', ''];
    for (let i = 0; i < 190; i++) {
      const u = r() * (s.length - 2), j = Math.floor(u), [x, y, b] = s[j], [x2, y2] = s[j + 1];
      const w = Math.atan2(y2 - y, x2 - x), v = (r() + r() + r() - 1.5) / 1.5; // -1..1, mittig gehäuft
      const px = x - Math.sin(w) * v * b * 0.62, py = y + Math.cos(w) * v * b * 0.62, a = Math.abs(v), lg = 5 + r() * 12;
      if (frei && frei(px, py)) continue;
      lagen[a < 0.26 ? (r() < 0.62 ? 0 : 1) : a < 0.55 ? (r() < 0.35 ? 0 : 1) : 2] += kerbe(px, py, lg, w + (r() - 0.5) * 0.16, 0.6 + r() * (a < 0.4 ? 1.1 : 0.5));
    }
    return p(lagen[2], '#2F8590') + p(lagen[1], '#83CBC8') + p(lagen[0], '#FFF3D0');
  };

  const sternwarte = () => {
    const h = stufen([[0, '#062634'], [0.4, '#0B3F52'], [0.75, '#1C6E7C'], [1, '#55AFAB']]);
    let t = h.def + re(8, 8, 284, 200, h.url);
    // Milchstraße
    const weg = [[302, -26, 66], [246, 10, 74], [186, 44, 82], [122, 78, 74], [62, 112, 66], [-6, 146, 58]];
    t += p(band(weg.map(([x, y, b], i) => [x, y, b * [0.9, 1.12, 0.92, 1.16, 0.9, 1.1][i]]), { n: 3 }), '#0F4A5D') + p(band(weg.map(([x, y, b], i) => [x + (i % 2 ? 4 : -4), y, b * (i % 2 ? 0.42 : 0.62)]), { n: 3 }), '#18606F');
    t += milchstrasse(weg, (x, y) => Math.abs((x - 150) * 0.731 - (y - 76) * 0.682) < 15 && x > 118 && x < 190);
    // Sterne
    const r = zufall(12);
    for (let i = 0; i < 34; i++) t += k(12 + r() * 276, 13 + r() * 130, 0.5 + r() * 0.8, '#FFF3D0');
    t += funkeln(28, 28, 6, '#FFF9E4') + funkeln(150, 20, 5, '#FFF9E4') + funkeln(266, 62, 7, '#FFF9E4') + funkeln(24, 100, 4.4, '#FFF9E4') + funkeln(270, 118, 4, '#CFEBE3') + funkeln(108, 118, 4.4, '#CFEBE3');
    // Sternschnuppe
    t += p(band([[44, 66, 9], [78, 45, 7], [126, 14, 0]], { n: 2 }), '#5FB6B9') + p(band([[44, 66, 5], [74, 47.4, 3.4], [110, 24.4, 0]], { n: 2 }), '#FFF3D0') + p(kerbe(60, 45, 34, -0.56, 1) + kerbe(66, 62, 24, -0.56, 0.9), '#CFEBE3') + funkeln(44, 66, 13, '#FFFFFF') + k(44, 66, 3.6, '#FFFFFF');
    // Ferne Berge, Nebel im Tal, Kiefern bis zum Bauch im Nebel
    t += p(huegel([[8, 184], [40, 164], [90, 182], [136, 160], [186, 178], [250, 154], [292, 174]], 250), '#2F8790') + feld({ x: 8, y: 166, w: 284, h: 24, winkel: 0.45, abstand: 8, laenge: 9, farbe: '#55AFAB', seed: 5, dichte: 0.35 });
    t += p(bank(8, 292, 188, 7, 250, 4, 38), '#74BDB8');
    for (const [x, y, s] of [[20, 214, 46], [36, 216, 34], [122, 212, 36], [136, 211, 28], [268, 210, 50], [284, 212, 40]]) t += kiefer(x, y, s, { grund: '#1D6A72', schatten: '#124E59', licht: '#4FA39F', stamm: '#124E59', etagen: 3, seed: x });
    t += p(bank(8, 292, 206, 7, 250, 9, 30), '#A6DAD0') + feld({ x: 8, y: 204, w: 150, h: 14, winkel: 0, abstand: 4, laenge: 18, farbe: '#E3F5EA', seed: 8, dichte: 0.6 }) + feld({ x: 246, y: 202, w: 46, h: 10, winkel: 0, abstand: 4, laenge: 14, farbe: '#E3F5EA', seed: 9, dichte: 0.6 });
    // Hügel
    const schein = 'M165 206L192 206C186 220 176 234 164 252L70 252C104 236 140 222 165 206Z';
    const kuppe = 'M8 219C40 211 78 217 112 210C146 203 158 197 190 197C236 195 262 201 292 213L292 250L8 250Z';
    t += p(kuppe, '#0E4146') + schnitt(kuppe, p('M8 219C40 211 78 217 112 210C146 203 158 197 190 197C236 195 262 201 292 213L292 216C262 204 236 198 190 200C158 200 146 206 112 213C78 220 40 214 8 222Z', '#2F8079') +
      feld({ x: 8, y: 212, w: 284, h: 38, winkel: -0.08, abstand: 7, laenge: 15, breite: 1.4, farbe: '#1F6B69', seed: 12, dichte: 0.62 }) + feld({ x: 8, y: 216, w: 284, h: 36, winkel: -0.08, abstand: 10, laenge: 13, breite: 1.4, farbe: '#08292F', seed: 14, dichte: 0.6 }) +
      p(schein, '#C98F3A') + p('M167 206L188 206C178 220 160 236 140 252L88 252C116 238 146 222 167 206Z', '#F2C362') + schnitt(schein, feld({ x: 96, y: 212, w: 88, h: 38, winkel: 2.5, abstand: 7, laenge: 13, breite: 1.5, farbe: '#FFE9A8', seed: 15, dichte: 0.55 }) + feld({ x: 96, y: 214, w: 88, h: 36, winkel: 2.5, abstand: 12, laenge: 11, breite: 1.4, farbe: '#A86F27', seed: 17, dichte: 0.5 })));
    t += e(206, 205, 60, 4.4, '#08292F', 'opacity=".55"') + setze(sternwarteBau(), 200, 203, 1.08);
    t += p('M163 199H191L193 204H160Z', '#93B4B2') + p('M160 204H193L195 209.4H156Z', '#C4DAD1') + p('M181 199H191L193 204H184ZM184 204H193L195 209.4H187Z', '#5F8389') + p('M163 199H188L187 200.8H162ZM160 204H189L188 206H159Z', '#FFE9A8');
    t += e(66, 222.6, 34, 3.6, '#08292F', 'opacity=".6"') + setze(moeweSchaut({ waerme: '#F6CF86' }), 78, 222, 0.88);
    return knapp(t);
  };

  /* ================================================================
     Räucherei
     ================================================================ */
  const { hering } = requisiten;
  /** Otter wie tiere.otter(), aber mit geschlossenen Augen, erhobener Nase, Serviette und Gabel */
  const otterSchnuppert = ({ nase = 15, tuch = F.rot } = {}) => {
    const [A, B, C, D] = ['#8A5636', '#5E3722', '#B98054', '#F0D6B0'];
    let t = p('M18 -16C36 -16 54 -10 70 2C56 6 34 5 14 -2Z', B) + p(kerbe(34, -9, 24, 0.24, 1.2), A);
    t += p('M-16 -3C-22 -1 -28 0 -31 3L-4 3L-2 -5ZM8 -4C4 -1 0 1 -3 4L24 4L22 -6Z', B);
    const rumpf = 'M-18 -78C-28 -58 -30 -26 -20 -6C-10 2 16 2 26 -8C34 -30 24 -62 14 -80Z';
    t += p(rumpf, A) + schnitt(rumpf,
      p('M8 -84C22 -60 20 -24 8 4L40 4L40 -84Z', B) + p('M-16 -72C-27 -52 -27 -24 -18 -6C-10 0 0 0 5 -4C9 -26 5 -54 -4 -74Z', D) +
      p(kerbe(-22, -40, 9, 1.4, 0.8) + kerbe(-15, -30, 9, 1.4, 0.8) + kerbe(-6, -34, 9, 1.4, 0.8) + kerbe(-8, -18, 9, 1.4, 0.8) + kerbe(-18, -18, 8, 1.4, 0.8), '#D0A678') + p(kerbe(14, -46, 13, 1.4, 1) + kerbe(12, -26, 12, 1.5, 1) + kerbe(20, -34, 12, 1.4, 1), C));
    t += e(-3, -78, 17, 9, A) + p('M4 -87C14 -86 16 -76 12 -70L2 -70Z', B);
    // Kopf
    const kopf = e(13, -110, 5.6, 6, B) + e(-19, -109, 4.6, 5.4, B) + e(-19.6, -108.6, 2.4, 3, C) +
      p('M-24 -92C-27 -106 -15 -115 -2 -115C12 -115 20 -105 18 -92C16 -80 6 -74 -5 -74C-17 -74 -23 -80 -24 -92Z', A) + p('M4 -114.4C14 -112 20 -103 18 -92C16 -80 6 -74 -5 -74C6 -80 12 -98 4 -114.4Z', B) +
      p('M-27 -90C-28 -98 -18 -101 -11 -97C-3 -98 1 -92 -1 -86C-3 -79 -11 -76 -17 -77C-23 -78 -26 -83 -27 -90Z', D) + p('M-23 -97C-20 -99.6 -15 -99.6 -12.6 -97C-13 -93 -16 -91.6 -18 -91.6C-20 -91.6 -22.6 -93 -23 -97Z', T) + p(kerbe(-21, -96.6, 5, -0.1, 0.7), '#8FA6AB') +
      l('M-18 -91C-18 -86 -13.6 -82.6 -7.6 -85.6M-18 -91C-18 -87.6 -21 -85.6 -24 -86.4', T, 1.5) + l('M-5 -90L10 -93M-5 -87L10 -86', D, 0.9) + l('M-25 -88L-36 -91M-24 -85L-34 -84', B, 0.9) +
      l('M-24 -102.4C-22.6 -105.4 -19 -105.6 -17 -103M-7.6 -102.6C-6 -106 -1.6 -106 0.4 -102.6', T, 1.9) + p(kerbe(-10, -112, 9, 0.1, 0.9) + kerbe(8, -100, 8, 1.3, 0.9), C);
    t += `<g transform="rotate(${nase} -4 -76)">${kopf}</g>`;
    // Serviette
    t += p('M-19 -80C-10 -72 8 -72 17 -81L20 -74C10 -64 -12 -64 -22 -72Z', tuch) + p('M8 -74C12 -76 15 -78.6 17 -81L20 -74C17 -71 13 -68.8 8 -67.4Z', F.rotTief) +
      p('M-20 -72C-22 -62 -20 -52 -11 -42C-2 -50 4 -58 6 -67C-2 -65 -12 -66.4 -20 -72Z', tuch) + p('M6 -67C4 -58 -2 -50 -11 -42L-12 -44C-6 -52 -2 -60 -1 -66Z', F.rotTief) +
      [[-15, -66.5], [-8.4, -64], [-1.6, -64.6], [-16.4, -59], [-9.6, -57], [-3, -57.6], [-13.4, -51], [-7, -50.4], [-13, -73.6], [-4, -71.6], [5.4, -72.6]].map(([x, y]) => k(x, y, 1.25, F.papier)).join('') + p('M17 -80L30 -84L29 -76L19 -76Z', tuch) + p('M18 -78L28 -70L22 -67L16 -75Z', F.rotTief);
    // Gabel und Arm
    t += l('M-40 -30L-41.6 -66', '#EEF3E8', 2.6) + p('M-46.6 -80L-45.4 -80L-44.8 -72L-43 -72L-42.8 -81L-41.2 -81L-41 -72L-39.2 -72L-39.4 -81L-37.8 -81L-37 -70C-37 -66 -45.6 -65.6 -46 -69.6Z', '#EEF3E8');
    t += p('M8 -62C2 -52 -14 -47 -34 -48C-39 -48 -40 -41 -35 -40C-16 -37 8 -40 19 -52Z', B) + p(kerbe(-10, -45, 18, -0.2, 1.2), A) + p('M-36 -49C-42 -50 -46 -46 -44 -41.6C-41 -38 -35 -39 -34 -43Z', C);
    return t;
  };

  /** Fischkiste mit Eis und Heringen, Fuß links bei (0,0), 50 breit */
  const kiste = ({ breite = 50, hoehe = 19, voll = true, seed = 1 } = {}) => {
    const w = breite, h = hoehe, r = zufall(seed * 19 + 3);
    let t = '';
    if (voll) {
      t += p(`M3 ${-h + 2}C8 ${-h - 6} 14 ${-h - 4} 18 ${-h - 5}C24 ${-h - 9} 32 ${-h - 7} 35 ${-h - 5}C42 ${-h - 7} 46 ${-h - 3} ${w - 3} ${-h + 2}Z`, '#E8F2EA');
      const fisch = vorlage(hering({ ruecken: '#3B6C80', seite: '#DCEBE6', flosse: '#2B5265' }));
      t += fisch.def;
      // Kopf nach oben (drehung um 60) und Schwanz nach oben (drehung um -80) wechseln sich ab
      [[0.17, 62, -3], [0.36, -72, -1], [0.5, 78, -5], [0.68, -100, -2], [0.86, 104, -3]].forEach(([u, d, v]) => { t += fisch.hier(w * u, -h + v + 2, 0.27, d + (r() - 0.5) * 12); });
    }
    t += p(`M0 ${-h}L${w} ${-h}L${w - 1} 0L1 0Z`, '#7A4129') + p(`M0 ${-h}H${w}V${-h + 7}H0ZM0.6 ${-h + 9}H${w - 0.6}L${w - 0.8} ${-1.4}H0.8Z`, '#D08A50') + p(`M${w * 0.62} ${-h}H${w}V${-h + 7}H${w * 0.6}ZM${w * 0.6} ${-h + 9}H${w - 0.6}L${w - 0.8} ${-1.4}H${w * 0.57}Z`, '#A9633A') +
      p(`M0 ${-h}H${w}V${-h + 1.6}H0ZM0.6 ${-h + 9}H${w - 0.6}V${-h + 10.4}H0.6Z`, '#F2BC82') + p(kerbe(7, -h + 4.4, 13, 0, 0.8) + kerbe(24, -h + 5, 14, 0.03, 0.7) + kerbe(8, -h + 14, 16, 0, 0.8) + kerbe(28, -h + 13, 12, 0, 0.7), '#8C4C2E') +
      p(`M2 ${-h - 1}H7V0H2.4Z`, '#E7A566') + p(`M${w - 7} ${-h - 1}H${w - 2}L${w - 2.4} 0H${w - 7}Z`, '#8C4C2E') + [[4.5, -h + 3.4], [4.5, -4], [w - 4.5, -h + 3.4], [w - 4.5, -4]].map(([x, y]) => k(x, y, 0.8, '#4A2416')).join('');
    return t;
  };

  /** kühle Schuppenlinien des Herings gegen warme tauschen */
  const warm = (svg) => svg.replaceAll('#6FB3C4', '#8C4C2E').replaceAll('#8DB4B8', '#7A3A1E').replaceAll('#6C98A0', '#5A2415').replaceAll(`3.6" fill="${F.papier}"`, '3.6" fill="#FFE6A6"');
  /** Räucherhütte, Fuß Mitte der Giebelwand bei (0,0), Höhe rund 165 */
  const raeucherhuette = () => {
    const H = ['#5E3020', '#3A1A14', '#86492D', '#D98246'];
    let t = '';
    t += p('M36 0L36 -98L57 -103L57 -5Z', '#2E1412') + l('M43 -2V-98M50 -3V-100', '#1E0C0C', 1.1) + p(kerbe(40, -70, 16, 1.55, 0.8) + kerbe(47, -40, 18, 1.55, 0.8) + kerbe(53, -80, 16, 1.55, 0.8), '#5A2D1C');
    // Schornstein
    t += p('M8 -128L8 -166L26 -166L26 -136Z', '#7A3F2B') + p('M18 -132L18 -166L26 -166L26 -136Z', '#4A2018') + l('M8 -158H26M8 -150H26M8 -142H26M14 -166V-158M20 -158V-150M14 -150V-142', '#3A1A14', 1) + p('M5 -172H29V-165H5Z', '#9C5436') + p('M19 -172H29V-165H19Z', '#5A2A20') + p('M5 -172H20V-170H5Z', '#E7A566');
    // Dach rechts
    const dach = 'M0 -147L36 -92L46 -90L67 -97L22 -155L0 -150Z';
    t += p(dach, '#3F1C1C') + schnitt(dach, p('M8 -137L34 -143.6L35.6 -141L10 -134.4ZM20 -121.6L46 -128.2L47.6 -125.6L22 -119ZM32 -106.4L60 -113.4L61.6 -110.8L34 -103.8Z', '#260E12') + p(kerbe(8, -147, 11, 0.9, 1.2) + kerbe(27, -139, 11, 0.9, 1.2) + kerbe(26, -128, 10, 0.9, 1.1) + kerbe(41, -122, 12, 0.9, 1.2) + kerbe(38, -112, 10, 0.9, 1.1) + kerbe(54, -108, 9, 0.9, 1.1), '#7A3F2B'));
    // Giebelwand
    const wand = 'M-36 0L-36 -98L0 -143L36 -98L36 0Z';
    t += p(wand, H[0]) + schnitt(wand, p('M-27 0V-150H-18V0ZM0 0V-150H9V0ZM18 0V-150H27V0Z', '#6B3822') + p('M20 -150H40V0H20Z', '#2A1012', 'opacity=".34"') + p('M-36 0V-110H-32V0Z', H[3]) + l('M-27 0V-150M-18 0V-150M-9 0V-150M0 0V-150M9 0V-150M18 0V-150M27 0V-150', H[1], 1.3) +
      p([[-30, -84, 20], [-23, -104, 16], [-13, -118, 14], [-4, -128, 12], [5, -122, 14], [13, -100, 15], [23, -88, 22], [31, -60, 24], [31, -26, 18], [-31, -40, 22], [-22, -92, 12]].map(([x, y, lg]) => kerbe(x, y, lg, 1.56, 0.9)).join(''), H[2]));
    // Ortgang
    t += p('M-44 -90L0 -146L0 -137L-37 -90Z', '#A85C35') + p('M-44 -90L0 -146L0 -143.6L-42 -90Z', '#F0A864') + p('M0 -146L46 -91L38 -90L0 -137Z', '#6E3823') + p('M0 -150L-5 -142L0 -134L5 -142Z', '#C9703C');
    // Fisch als Zunftzeichen
    t += l('M-10 -112V-118M10 -112V-118', T, 1) + setze(warm(hering({ ruecken: F.klippe[1], seite: F.klippe[0], bauch: F.klippe[2], flosse: '#8A5A0C' })), 0, -106, 0.36);
    // Öffnung mit Glut und Fischen
    const tor = 'M-21 0V-86H21V0Z';
    t += p('M-25 0V-91H25V0H21V-87H-21V0Z', '#9C5436') + p('M-25 0V-91H25V-89H-23V0Z', '#E7A566') + p(tor, '#C9542A') + schnitt(tor, e(0, -14, 34, 62, '#EE8A35') + e(0, -8, 27, 44, '#FAB24A') + e(0, -2, 20, 26, '#FFD873') + e(0, 2, 13, 12, '#FFF3C4'));
    const fisch = vorlage(warm(hering({ ruecken: '#5A2415', seite: '#BD6630', bauch: '#F9BE66', flosse: '#5A2415' })));
    t += fisch.def;
    // Türblatt, nach links aufgeschlagen, von der Glut beschienen
    t += p('M-25 -89L-43 -83L-43 7L-25 1Z', '#B9653A') + p('M-25 -89L-31 -87L-31 3L-25 1Z', '#E08A4A') + l('M-31 -87V3M-37 -85V5', '#6E3823', 1.1) + p('M-25 -76L-43 -70.6V-64.6L-25 -70ZM-25 -14L-43 -8.6V-2.6L-25 -8Z', '#7A3F2B') + p('M-25 -76L-43 -70.6V-69L-25 -74.4ZM-25 -14L-43 -8.6V-7L-25 -12.4Z', '#F0A864') + l('M-43 -83V7', '#F0A864', 1.2);
    const reihe = (y, n, x0, dx, s) => {
      let q = re(-21, y - 1.2, 42, 2.2, '#3A1A14');
      for (let i = 0; i < n; i++) q += fisch.hier(x0 + i * dx, y + 15.6, s, 90 + (i % 2 ? 2 : -2));
      return q;
    };
    t += schnitt(tor, reihe(-79, 4, -15.6, 10.4, 0.265) + reihe(-46, 4, -15.6, 10.4, 0.265));
    t += p('M-14 0L-10 -5L10 -8L14 -4L16 0Z', '#3A1A14') + p('M-12 0L-2 -6L4 -4L12 -7L15 -1Z', '#7A2A18') + p('M-6 -5C-8 -11 -3 -13 -3 -18C2 -14 3 -10 1 -5ZM5 -6C4 -10 7 -12 8 -15C11 -11 11 -8 9 -5Z', '#F47B3C') + p('M-4 -5C-5 -8 -2 -10 -2 -13C1 -10 1 -8 0 -5Z', '#FFF3C4');
    return t;
  };

  /** Rauch oder Dampf als breites Band mit Schattenseite, Lichtrand und Schnitten, die der Strömung folgen.
      mitte und locken sind Punktlisten [x, y, breite], linien [von, bis, lage, breite, ton] zählt in Sechstelschritten je Abschnitt */
  const rauch = (mitte, { locken = [], hell = '#FFF1D6', schatten = '#F3C79C', tief = '#DF9C73', licht = '#FFFFFF', linien = [], seite = 1 } = {}) => {
    const strom = (c) => {
      const form = band(c, { n: 4 });
      return p(form, hell) + schnitt(form, p(band(c, { n: 4, versatz: 0.33 * seite, faktor: 0.42 }), schatten) + p(band(c, { n: 4, versatz: 0.46 * seite, faktor: 0.16 }), tief));
    };
    const s = abtasten(mitte, 6);
    const zug = (von, bis, v, b) => {
      const pts = [];
      for (let i = von; i <= Math.min(bis, s.length - 1); i += 2) {
        const [x, y, w] = s[i], [x0, y0] = s[Math.max(0, i - 1)], [x1, y1] = s[Math.min(s.length - 1, i + 1)], q = Math.hypot(x1 - x0, y1 - y0) || 1;
        pts.push([x - ((y1 - y0) / q) * v * w, y + ((x1 - x0) / q) * v * w]);
      }
      return bogenkerbe(pts, b);
    };
    return locken.map(strom).join('') + strom(mitte) + linien.map(([von, bis, v, b, f]) => p(zug(von, bis, v, b), f === 'hell' ? licht : f === 'tief' ? tief : schatten)).join('');
  };

  const raeucherei = () => {
    const h = stufen([[0, '#DC5F38'], [0.45, '#EE934C'], [0.8, '#FBC46F'], [1, '#FFE6A6']]);
    let t = h.def + re(8, 8, 284, 150, h.url);
    const berg = huegel([[96, 156], [160, 128], [226, 144], [292, 116]], 160);
    t += strahlen({ x: 54, y: 140, von: 34, bis: 215, n: 40, farbe: '#FFDB98', breite: 2.6, seed: 5, a0: -3.3, a1: 0.1 }) + k(54, 140, 25, '#FFF3CF');
    t += p(berg, '#D9775A') + schnitt(berg, feld({ x: 200, y: 118, w: 92, h: 34, winkel: -0.34, abstand: 7, laenge: 11, farbe: '#EFA070', seed: 4, dichte: 0.55 })) + p(huegel([[180, 158], [240, 142], [292, 148]], 160), '#A84F55');
    // See mit Sonnenspur
    t += re(8, 152, 284, 98, '#CF6A41') + p(welle(8, 292, 168, 1.6, 26, 250, 0.4), '#B9523A') + p(welle(8, 292, 192, 2.4, 34, 250, 0.1), '#96403A') + p(welle(8, 292, 222, 3, 40, 250, 0.6), '#722E34');
    t += p([[54, 154.6, 46], [46, 158, 34], [60, 161.6, 40], [40, 165.6, 26], [62, 169, 30], [48, 174, 40], [34, 180, 24], [60, 184, 24], [40, 191, 34], [26, 199, 22], [30, 208, 26], [20, 217, 16]].map(([x, y, w]) => kerbe(x - w / 2, y, w, 0, 1.7)).join(''), '#FFE0A0') + feld({ x: 8, y: 156, w: 110, h: 90, winkel: 0, abstand: 9, laenge: 14, farbe: '#E88A50', seed: 23, dichte: 0.45 });
    t += setze(boot({ segel: '#B9483A', segelTief: '#8E3136', rumpf: '#4F2030', rumpfHell: '#A85040' }).replaceAll(F.papier, '#FFE0B0').replaceAll(T, '#4F2030'), 27, 184, 0.56) + p(kerbe(8, 189, 40, 0, 1.6) + kerbe(14, 193, 24, 0, 1.2), '#4F2030');
    // Kai
    t += p('M58 205L292 200L292 250L26 250L30 240Z', '#8A4A35') + p('M58 205L30 240L26 250L19 250L22 239L53 205Z', '#3F1C1C') + p('M58 205L292 200L292 203L56.4 208Z', '#D98A50');
    t += l('M50 215L292 211M42 225.6L292 222.6M33 237L292 235.6', '#5E2D25', 1.3) + l('M92 214L88 225M150 212.4L149 223.6M210 212L212 223M118 225L113 236.4M176 224L177 236M250 223L255 235.6M80 237L76 250M140 236.6L139 250M205 236L208 250', '#5E2D25', 1.1);
    t += feld({ x: 60, y: 206, w: 232, h: 42, winkel: -0.02, abstand: 7, laenge: 16, breite: 1.2, farbe: '#B5663F', seed: 26, dichte: 0.45 });
    // Festmacherpfähle
    const pfahl = (x, y, h, b) => p(`M${x - b / 2} ${y}V${y - h}H${x + b / 2}V${y}Z`, '#6E3823') + p(`M${x + b * 0.1} ${y}V${y - h}H${x + b / 2}V${y}Z`, '#42201C') + e(x, y - h, b / 2, b * 0.2, '#D98A50') + p(`M${x - b / 2} ${y - h + 5}H${x + b / 2}V${y - h + 9}H${x - b / 2}Z`, '#F2D7A4') + p(`M${x + b * 0.1} ${y - h + 5}H${x + b / 2}V${y - h + 9}H${x + b * 0.1}Z`, '#C9935A');
    t += pfahl(52, 214, 20, 6.4) + pfahl(34, 250, 34, 9);
    // Lichtschein der Glut, Schlagschatten der Hütte
    t += e(150, 211.6, 54, 4, '#3A1A14', 'opacity=".5"') + p('M186 208L206 203L292 214L292 232L236 226Z', '#4F2324', 'opacity=".5"') + p('M126 211H168L190 250H92Z', '#E48A45') + p('M133 211H161L174 250H112Z', '#FABD63') + p([[128, 216, 12, 2.0], [140, 218, 16, 1.7], [152, 216, 14, 1.4], [163, 220, 14, 1.1], [120, 230, 14, 2.0], [146, 232, 12, 1.6]].map(([x, y, lg, w]) => kerbe(x, y, lg, w, 1)).join(''), '#FFE6A6');
    // Rauch steigt hinter dem Schornsteinkopf auf
    t += rauch([[161.6, 56, 12], [159, 44, 14], [157, 32, 18], [167, 22, 22], [189, 23, 28], [211, 38, 33], [237, 51, 39], [266, 42, 47], [308, 8, 60]], { locken: [[[222, 46, 26], [215, 64, 17], [201, 74, 12.5], [188, 70, 9], [186, 60, 6], [193, 56, 3], [198, 60, 0]]], linien: [[10, 24, -0.24, 2, 'hell'], [28, 42, -0.28, 2.6, 'hell'], [18, 32, 0.02, 2.2, 'schatten'], [34, 46, 0.0, 2.4, 'schatten']] });
    // Hütte mit offenem Türblatt
    t += setze(raeucherhuette(), 146, 211, 0.96);
    // Fischkisten
    t += e(86, 227, 34, 4, '#3A1A14', 'opacity=".5"') + setze(kiste({ seed: 1, voll: false }), 58, 227) + setze(kiste({ seed: 2 }), 62, 208);
    // Otter und Duft
    t += p(bogenkerbe([[163, 163], [172, 149], [184, 148], [193, 153], [203, 149], [209, 140]], 3.8), '#FFF1D6');
    t += e(230, 228, 34, 4, '#3A1A14', 'opacity=".5"') + setze(otterSchnuppert(), 226, 228, 0.88);
    return knapp(t);
  };

  /* ================================================================
     Bootswerft
     ================================================================ */
  const HOLZ = ['#D99F62', '#A96C3C', '#F3CB92', '#7A4A2C']; // Grundton, Schatten, Licht, Tiefe
  const STAHL = ['#8FA6AB', '#43616B', '#EEF3E8'];
  /** Hammer, Griffmitte bei (0,0), Kopf oben, Länge rund 58 */
  const hammer = ({ griff = '#9C5A34', griffTief = '#6B3822' } = {}) =>
    p('M-2.8 16C-3.6 0 -2.6 -20 -2.2 -36L3.2 -36C3.6 -20 4 0 3.2 16C2 18.4 -2 18.4 -2.8 16Z', griff) + p('M0.8 17.6C1.4 0 1 -20 0.8 -36L3.2 -36C3.6 -20 4 0 3.2 16C2.6 17 1.8 17.6 0.8 17.6Z', griffTief) +
    p('M-15 -47H-6L-4 -45H6C11 -45 15 -42 19 -36C13 -38 9 -37 6 -35H-4L-6 -33H-15Z', STAHL[0]) + p('M-15 -39H-5L-4 -38.6H6C11 -39 15 -39 19 -36C13 -38 9 -37 6 -35H-4L-6 -33H-15Z', STAHL[1]) + p('M-15 -47H-12V-33H-15Z', STAHL[2]) + p(kerbe(-10, -44.4, 14, 0, 0.9), '#FFFFFF');
  /** Handsäge, Griff bei (0,0), Blatt zeigt nach unten, Länge rund 66 */
  const saege = () => {
    let zahn = 'M-8 8L7 8L4.4 62L-3 62Z', kante = 'M7 8';
    for (let i = 0; i < 13; i++) kante += `L${z(9.6 - i * 0.2)} ${z(10 + i * 4.1)}L${z(6.8 - i * 0.2)} ${z(12.1 + i * 4.1)}`;
    return p(kante + 'L4.4 62L2 62L4 8Z', STAHL[1]) + p(zahn, '#C9D8D6') + p('M-8 8L-3 8L-1 62L-3 62Z', '#FFFFFF') + p('M3 8L7 8L4.4 62L2.4 62Z', '#93A9AC') +
      p('M-11 10C-13 -2 -10 -13 0 -13C9 -13 12 -4 10 4L8 11ZM-5 2C-1 4 4 3 5 0C6 -4 4 -7 0 -7C-5 -7 -6 -2 -5 2Z', '#B9764D', 'fill-rule="evenodd"') + p('M0 -13C9 -13 12 -4 10 4L8 11L2 10.8C7 6 8 -8 0 -13Z', '#8C4C2E');
  };
  /** Pinsel mit Farbe, Griffmitte bei (0,0), Borsten unten */
  const pinsel = ({ farbe = F.rot, tief = F.rotTief } = {}) =>
    p('M-2 -26C-3.4 -16 -4 -6 -4.4 6H4.4C4 -6 3.4 -16 2 -26C1 -28 -1 -28 -2 -26Z', F.klippe[0]) + p('M0.6 -27C1.4 -14 1.4 -4 1 6H4.4C4 -6 3.4 -16 2 -26Z', F.klippe[1]) +
    p('M-6.4 5H6.4L7 13H-7Z', STAHL[0]) + p('M1.4 5H6.4L7 13H1.6Z', STAHL[1]) + p('M-7 13H7C8 20 7 27 5 31C3 28 2 32 0 33C-2 30 -3 33 -5 30C-7 26 -8 20 -7 13Z', farbe) + p('M1.6 13H7C8 20 7 27 5 31C3 28 2 32 0 33C2 26 2.4 20 1.6 13Z', tief) + p(kerbe(-4, 15, 12, 1.5, 0.9), F.rotHell);

  /** Farbeimer, Boden Mitte bei (0,0) */
  const eimer = ({ farbe = F.rot } = {}) =>
    l('M-11 -20C-12 -36 12 -36 11 -20', STAHL[1], 1.8) + p('M-12 -20L-9.4 0C-4 2 4 2 9.4 0L12 -20Z', '#C9D8D6') + p('M3 -20L2.4 1.2C5 1 8 0.6 9.4 0L12 -20Z', '#7F989E') + p('M-12 -20L-11.4 -15.4C-4 -12.6 4 -12.6 11.4 -15.4L12 -20Z', STAHL[1], 'opacity=".4"') + e(0, -20, 12, 3.4, STAHL[1]) + e(0, -19.6, 10.4, 2.6, farbe) + p('M-9 -18.4C-9 -12 -6.6 -14 -6.4 -9C-6 -5 -3 -6 -3.4 -10C-3.6 -14 -1 -13 -0.6 -17.2Z', farbe);

  /** Krake wie tiere.krake(), aber mit frei geführten Armen: Kopf und Arme einzeln */
  const KR = ['#8C4C7E', '#5F2F57', '#B97AAB', '#D9A6CB'];
  /** Arm entlang der Punkte [x, y, breite]; seite = 1 oder -1 legt fest, wo die Saugnäpfe sitzen */
  const krakenarm = (pts, { seite = 1, napf = true } = {}) => {
    const s = abtasten(pts, 2);
    const parallel = (v) => s.map(([x, y, b], i) => { const [x0, y0] = s[Math.max(0, i - 1)], [x1, y1] = s[Math.min(s.length - 1, i + 1)], h = Math.hypot(x1 - x0, y1 - y0) || 1; return [x - ((y1 - y0) / h) * b * v, y + ((x1 - x0) / h) * b * v]; });
    let t = p(band(pts, { n: 2 }), KR[1]) + p(band(pts, { n: 2, faktor: 0.74, versatz: -0.08 }), KR[0]) + l(kurve(parallel(-0.29).slice(0, -3)), KR[2], 1.3);
    if (napf) t += l(kurve(parallel(0.2 * seite).slice(1, -1)), KR[3], 2.3, 'stroke-dasharray="0 5.4"');
    return t;
  };
  const krakenkopf = () => {
    const kopf = 'M-26 -34C-34 -58 -26 -90 0 -90C26 -90 34 -58 26 -34C22 -14 -22 -14 -26 -34Z';
    let t = p(kopf, KR[0]) + schnitt(kopf, p('M8 -92C24 -70 22 -36 8 -12L40 -12L40 -92Z', KR[1]) + p(kerbe(-19, -68, 15, -1, 1.7) + kerbe(-12, -78, 11, -0.6, 1.5), KR[2]) + k(-17, -55, 2.4, KR[2]) + k(-7, -62, 1.5, KR[2]) + k(17, -66, 2.6, KR[0]) + k(21, -30, 1.8, KR[0]) + k(-20.6, -31, 2, F.rot) + k(-17, -27, 1.2, F.rot));
    // Bleistift hinter dem Auge
    t += setze(p('M-2.2 -15H2.2V11L0 17L-2.2 11Z', F.klippe[0]) + p('M0.6 -15H2.2V11L0.6 15.6Z', F.klippe[1]) + p('M-2.2 11L0 17L2.2 11Z', '#F3DDB4') + p('M-0.9 14.6L0 17L0.9 14.6Z', T) + re(-2.2, -18, 4.4, 4, F.rotHell, 'rx="1.2"'), 25, -58, 1, 24);
    t += k(-10, -42, 7.4, F.papier) + k(10, -42, 7.4, F.papier) + k(-12, -40, 3.8, T) + k(8, -40, 3.8, T) + k(-13.4, -41.4, 1.2, F.papier) + k(6.6, -41.4, 1.2, F.papier);
    t += p('M2 -26.6C3 -21 9 -21.4 8.4 -27.4Z', '#F2867A') + l('M-7 -29C-3 -25 5 -25 9.6 -29', T, 2);
    return t;
  };
  /** Arm, der ein Werkzeug umschlingt: erst Arm, dann Werkzeug, dann das Armende noch einmal, beschnitten auf vorn */
  const umschlingt = (pts, werkzeug, vorn, o = {}) => krakenarm(pts, o) + werkzeug + schnitt(vieleck(vorn), krakenarm(pts.slice(-7), { ...o, napf: false }));

  /* Bootsrumpf als Fläche zwischen vier Randkurven (Coons-Fläche): u läuft vom Bug zum Heck, v vom Kiel zur Bordkante */
  const bez = (a, b, c, d, t) => { const m = 1 - t; return [0, 1].map((i) => m * m * m * a[i] + 3 * m * m * t * b[i] + 3 * m * t * t * c[i] + t * t * t * d[i]); };
  const rumpfflaeche = ({ kiel, bord, bug, heck }) => (u, v) => {
    const K = bez(...kiel, u), S = bez(...bord, u), L = bez(...bug, v), R = bez(...heck, v);
    const [a, b, c, d] = [kiel[0], kiel[3], bord[0], bord[3]];
    return [0, 1].map((i) => (1 - v) * K[i] + v * S[i] + (1 - u) * L[i] + u * R[i] - ((1 - u) * (1 - v) * a[i] + u * (1 - v) * b[i] + (1 - u) * v * c[i] + u * v * d[i]));
  };
  /** Holzboot im Bau, 240 breit: unten beplankt, oben Spanten, links rot gestrichen. mitte = was im Boot sitzt */
  const bootImBau = (mitte = '') => {
    const P = rumpfflaeche({
      kiel: [[70, 207], [118, 213], [190, 213], [232, 207]], bord: [[32, 108], [84, 161], [212, 165], [262, 114]],
      bug: [[70, 207], [46, 194], [34, 156], [32, 108]], heck: [[232, 207], [252, 194], [262, 158], [262, 114]],
    });
    const linie = (v, u0, u1, n = 4) => Array.from({ length: n + 1 }, (_, i) => P(u0 + ((u1 - u0) * i) / n, v));
    const streifen = (v0, v1, u0, u1, n = 4) => kurve(linie(v1, u0, u1, n)) + kurve(linie(v0, u0, u1, n).reverse(), 'L') + 'Z';
    const spant = (u, v0, v1, b) => [0, 0.5, 1].map((i) => [...P(u, v0 + (v1 - v0) * i), b]);
    const holzspant = (u, v1, b = 7.6) => { const q = spant(u, 0.06, v1, b); return p(band(q, { n: 1 }), HOLZ[1]) + p(band(q, { n: 1, faktor: 0.62, versatz: -0.19 }), HOLZ[0]) + p(band(q, { n: 1, faktor: 0.2, versatz: -0.4 }), HOLZ[2]); };
    let t = '';
    // Innenseite der fernen Bordwand
    t += p(streifen(0, 0.88, 0.03, 0.97), '#6B3F26') + l([0.34, 0.52, 0.7].map((v) => kurve(linie(v, 0.4, 0.88, 3))).join(''), '#4F2C1B', 1.3) + p([0.505, 0.595, 0.685, 0.775, 0.865].map((u) => band(spant(u, 0.08, 0.88, 5), { n: 1 })).join(''), '#8C5A34');
    t += mitte;
    // Spanten und Straklatte
    for (const u of [0.1, 0.19, 0.28, 0.37]) t += p(band(spant(u, 0.9, 1.1, 7.6), { n: 1 }), HOLZ[1]) + p(band(spant(u, 0.9, 1.1, 7.6), { n: 1, faktor: 0.62, versatz: -0.19 }), HOLZ[0]);
    for (const u of [0.46, 0.55, 0.64, 0.73, 0.82, 0.91]) t += holzspant(u, u === 0.82 ? 1.34 : 1.1);
    t += p(streifen(0.96, 1.02, 0, 1, 6), HOLZ[1]) + p(streifen(0.99, 1.02, 0, 1, 6), HOLZ[2]);
    // Planken in Klinkerbauweise
    const v = [0, 0.18, 0.36, 0.53, 0.69, 0.85, 1.0], ende = [1, 1, 0.84, 0.66, 0.565, 0.36], rot = [0.5, 0.47, 0.52, 0.45, 0.42, 0.36];
    for (let i = 5; i >= 0; i--) {
      const e1 = ende[i], r1 = Math.min(rot[i], e1), m = v[i], n = v[i + 1];
      if (r1 < e1) t += p(streifen(m, n, r1 - 0.06, e1), HOLZ[0]) + p(streifen(m, m + 0.05, r1 - 0.06, e1), HOLZ[1]) + p(streifen(n - 0.03, n, r1 - 0.06, e1), HOLZ[2]);
      if (e1 > 0.7) t += p(streifen(m, n, 0.76, e1, 3), HOLZ[1], 'opacity=".5"');
      // roter Anstrich mit ausgefranstem Pinselrand
      const q = r1 < e1 ? [P(r1 + 0.05, n), P(r1 - 0.01, m + (n - m) * 0.74), P(r1 + 0.035, m + (n - m) * 0.56), P(r1 - 0.02, m + (n - m) * 0.3), P(r1 + 0.02, m)] : [P(r1, n), P(r1, m)];
      t += p(kurve(linie(n, 0, r1)) + q.map(([x, y]) => `L${z(x)} ${z(y)}`).join('') + kurve(linie(m, 0, r1).reverse(), 'L') + 'Z', F.rot) + p(streifen(m, m + 0.055, 0, r1 - 0.01), F.rotTief) + p(streifen(n - 0.03, n - 0.004, 0, r1), F.rotHell);
    }
    // Nägel an den Plankenenden
    t += [[0.545, 0.62], [0.545, 0.92 - 0.14], [0.64, 0.61], [0.82, 0.45], [0.73, 0.27], [0.91, 0.27], [0.64, 0.27], [0.73, 0.45], [0.91, 0.1], [0.73, 0.1], [0.82, 0.1]].map(([u, w]) => { const [x, y] = P(u, w); return k(x, y, 0.9, HOLZ[3]); }).join('');
    // Kiel und Steven aus einem Stück
    const rand = [1.16, 0.9, 0.62, 0.34, 0.12].map((w, i) => [...P(0, w), 6.6 + i * 0.6]).concat([0.1, 0.35, 0.65, 0.9].map((u) => { const [x, y] = P(u, 0); return [x, y + 1.6, 8.6]; }), [0.12, 0.34, 0.62, 0.9, 1.12].map((w, i) => [...P(1, w), 9 - i * 0.6]));
    t += p(band(rand, { n: 1 }), HOLZ[3]) + p(band(rand, { n: 1, faktor: 0.6, versatz: 0.2 }), '#B9764D') + p(band(rand, { n: 1, faktor: 0.2, versatz: 0.4 }), HOLZ[2]);
    return { t, P };
  };

  /** Flaschenzug, hängt bei (0,0), Länge rund h */
  const flaschenzug = (h = 40) => {
    const rolle = (y, r) => k(0, y, r, '#7A4A2C') + p(`M0 ${y - r}A${r} ${r} 0 0 1 0 ${y + r}Z`, '#4F2C1B') + k(0, y, r * 0.62, STAHL[0]) + k(0, y, r * 0.24, STAHL[1]);
    return l(`M-3.4 8V${h - 8}M3.4 8V${h - 8}`, '#E9D3A4', 1.6) + l('M0 0V4', STAHL[1], 2.4) + rolle(8, 5.4) + rolle(h - 8, 6.4) + l(`M0 ${h - 2}V${h + 4}C0 ${h + 12} -8 ${h + 11} -7 ${h + 5}`, STAHL[1], 2.6);
  };
  /** Hobelspan */
  const span = (x, y, s = 1, flip = false) => setze(l('M-7 3C-4 -5 4 -6 5 0C5 4 -1 4 -1 0C-1 -3 3 -3 3.4 -1', '#A9743F', 2.6) + l('M-7 2.4C-4 -5.6 4 -6.6 5 -0.6C5 3.4 -1 3.4 -1 -0.6C-1 -3.6 3 -3.6 3.4 -1.6', '#FBE3B6', 1.7), x, y, s, 0, flip);

  const bootswerft = () => {
    const h = stufen([[0, '#9FD6DD'], [1, '#FBF3D6']]);
    let t = h.def + re(8, 8, 284, 170, h.url);
    // Blick durch die offene Halle aufs Wasser
    t += wolke(92, 78, 40, '#FFFFFF', { seed: 6, linie: '#CFE8E2' }) + wolke(200, 84, 66, '#FFFFFF', { seed: 9, linie: '#CFE8E2', hoehe: 0.24 });
    t += p(huegel([[8, 134], [50, 116], [104, 132], [170, 118], [226, 130], [292, 108]], 170), '#A5CDBB') + p(huegel([[8, 142], [70, 134], [150, 142], [292, 130]], 170), '#7DB6A6') + re(8, 142, 284, 32, '#54AEB4') + feld({ x: 8, y: 146, w: 284, h: 22, winkel: 0, abstand: 7, laenge: 15, farbe: '#A9DEDA', seed: 31, dichte: 0.45 });
    // Halle: Dach, Zugbalken, Pfosten, Streben
    t += re(8, 8, 284, 18, '#5E3722') + l('M40 8L30 26M84 8L78 26M128 8L126 26M172 8L174 26M216 8L222 26M260 8L270 26', '#3F2315', 1.4) + p('M8 22H292V36H8Z', '#9A6236') + p('M8 22H292V25H8Z', '#D39A5C') + p('M8 32H292V36H8Z', '#6E4227') + p(kerbe(40, 28, 34, 0, 0.9) + kerbe(92, 30, 26, 0, 0.8) + kerbe(134, 28, 40, 0, 0.9) + kerbe(196, 29.4, 30, 0, 0.8) + kerbe(238, 28, 30, 0, 0.9), '#6E4227');
    t += p('M24 66L52 36H62L24 77Z', '#9A6236') + p('M24 73L59 36H62L24 77Z', '#6E4227') + p('M24 66L52 36H54.6L24 69Z', '#D39A5C') + p('M276 66L248 36H238L276 77Z', '#6E4227') + p('M276 66L248 36H245L276 69Z', '#9A6236');
    t += re(8, 22, 17, 170, '#9A6236') + re(20, 36, 5, 156, '#6E4227') + re(8, 22, 5.4, 170, '#C48A52') + re(275, 22, 17, 170, '#7A4A2C') + re(275, 36, 4, 156, '#B47A46') + p(kerbe(16, 56, 34, 1.57, 1) + kerbe(15.4, 110, 40, 1.57, 1) + kerbe(284, 60, 40, 1.57, 1) + kerbe(283, 120, 36, 1.57, 1), '#5E3722');
    t += setze(flaschenzug(38), 236, 34);
    // Boden aus Bohlen
    const flucht = (x, y) => 150 + ((x - 150) * (y - 96)) / 75; // Dielen laufen auf einen Punkt über dem Boot zu
    t += re(8, 168, 284, 84, '#E6C08A') + p('M8 168H292V171.4H8Z', '#F8E2B6');
    let fugen = '', hell = '';
    for (let i = -11; i <= 11; i++) {
      const x = 150 + i * 13;
      fugen += `M${z(flucht(x, 171))} 171L${z(flucht(x, 250))} 250`;
      if (i % 2 === 0) hell += vieleck([[flucht(x, 171), 171], [flucht(x + 13, 171), 171], [flucht(x + 13, 250), 250], [flucht(x, 250), 250]]);
      const y1 = 178 + ((i * 37 + 500) % 58);
      fugen += `M${z(flucht(x, y1))} ${y1}H${z(flucht(x + 13, y1))}`;
    }
    t += p(hell, '#EDCB99') + l(fugen, '#BF8D55', 1.2);
    t += p('M66 212C100 222 200 222 236 212L262 222C250 236 60 240 40 226Z', '#A8713F', 'opacity=".55"');
    // Stapelholz
    const stapel = (x) => p(`M${x - 17} 225H${x + 17}V234H${x - 17}Z`, '#8C5A34') + p(`M${x + 6} 225H${x + 17}V234H${x + 6}Z`, '#5E3722') + p(`M${x - 17} 225H${x + 17}V227H${x - 17}Z`, '#C98F56') + p(`M${x - 12} 214H${x + 12}V225H${x - 12}Z`, '#B9764D') + p(`M${x + 4} 214H${x + 12}V225H${x + 4}Z`, '#7A4A2C') + p(`M${x - 12} 214H${x + 4}V216H${x - 12}Z`, '#EFC993');
    t += stapel(92) + stapel(212) + stapel(152);
    // Krake im Boot
    const rumpf = p('M122 146C116 188 128 206 150 208C174 206 184 190 178 146Z', KR[0]) + p('M156 146L152 208C174 206 184 190 178 146Z', KR[1]);
    const { t: boot1, P } = bootImBau(rumpf);
    t += boot1;
    // Stützen
    t += p('M46 234L70 178L75.6 180L54 234Z', '#9A6236') + p('M51 234L73 179L75.6 180L54 234Z', '#5E3722') + p('M254 234L232 180L237.4 178L262 234Z', '#7A4A2C') + p('M254 234L232 180L234 179.2L257 234Z', '#B47A46');
    // Arme bei der Arbeit
    t += umschlingt([[146, 130, 13], [124, 131, 13.6], [104, 130, 12.6], [88, 123, 11], [79, 112.6, 9], [70, 106.2, 7.6], [65.4, 98.6, 7], [71.6, 91.8, 6.6], [80.4, 93.4, 5.6], [82.8, 99.6, 3.4], [79.6, 102, 0.6]],
      setze(hammer(), 74, 100, 1, -18), [[62, 82], [94, 82], [94, 107], [80, 107], [71, 101], [62, 101]]);
    t += setze(saege(), 203, 110, 0.86, -80, true) + krakenarm([[156, 128, 13], [172, 132, 13], [183, 125, 11], [189, 114, 9], [195.6, 105.6, 7.6], [202, 107, 5.8], [201.4, 112, 3], [198.4, 111.6, 0.6]], { seite: -1 });
    t += umschlingt([[158, 131, 13], [176, 135, 14], [191, 144, 13], [201, 157, 11.4], [204.4, 169, 9.6], [204.6, 180, 8.2], [202.4, 190.4, 7.4], [195.4, 193.4, 6.8], [190.6, 186.4, 5.6], [192.4, 180.4, 3.4], [195.4, 180, 0.6]],
      setze(hammer({ griff: '#F3CB92', griffTief: '#D99F62' }), 200, 184, 0.92, 52, true), [[182, 174], [198.4, 174], [198.4, 200], [182, 200]], { seite: -1 });
    t += umschlingt([[144, 131, 13], [126, 135, 14], [109, 143, 13], [98.4, 157, 12], [97.4, 173, 10.6], [106, 186.4, 9], [117.4, 188, 7.8], [125.4, 180.6, 7.2], [123.6, 172.6, 6.6], [116, 173.6, 6], [113.4, 179.6, 4.4], [116.4, 182.4, 0.8]],
      setze(pinsel(), 124, 181, 0.92, -62), [[106, 164], [125, 164], [121.4, 176], [117.6, 185], [106, 184]]);
    const ueber = kurve([0.2, 0.35, 0.5, 0.65, 0.8].map((u) => P(u, 1.02))) + 'L230 20L70 20Z';
    t += schnitt(ueber, setze(krakenkopf(), 150, 169, 1.12));
    // Sägemehl, Späne, Eimer
    t += [[231, 126, 1.2], [235, 130, 1], [228, 132, 0.9], [233, 137, 1.1], [229, 143, 0.9], [236, 146, 0.8]].map(([x, y, r]) => k(x, y, r, '#FBE3B6')).join('');
    t += span(184, 226, 1) + span(270, 206, 0.9, true) + span(240, 240, 1.1) + span(34, 206, 0.9) + span(274, 238, 0.8);
    t += e(182, 241, 15, 2.6, '#7A4A2C', 'opacity=".55"') + setze(eimer(), 180, 240);
    return knapp(t);
  };

  /* ================================================================
     Badehaus
     ================================================================ */
  /** Robbe wie tiere.robbe(), aber mit seligem Gesicht: Augen zu, rote Wangen, gefaltetes Handtuch */
  const robbeSelig = () => {
    const H = ['#7C959C', '#4F6A73', '#A9BEC2', '#E4ECEA'];
    const r = 'M-34 0C-34 -26 -28 -40 -22 -52C-26 -72 -12 -84 4 -83C22 -82 30 -68 26 -52C32 -38 38 -22 38 0Z';
    let t = p(r, H[0]) + schnitt(r, p('M12 -86C22 -60 20 -30 14 4L44 4L44 -86Z', H[1]) + p('M-22 -40C-30 -26 -30 -12 -30 2L2 2C4 -16 2 -32 -4 -42Z', H[3]) + p('M-2 -40C4 -30 6 -14 4 2L-4 2C-1 -14 -1 -28 -2 -40Z', '#C6D5D5') +
      p(kerbe(16, -50, 9, 1.3, 1.6) + kerbe(8, -30, 9, 1.4, 1.5) + kerbe(20, -26, 10, 1.4, 1.4), H[2]) + p(kerbe(-22, -28, 9, 1.5, 1) + kerbe(-12, -20, 10, 1.5, 1), '#C6D5D5'));
    t += p('M-28 -56C-30 -64 -20 -68 -12 -64C-4 -66 2 -60 -1 -53C-4 -46 -12 -44 -18 -45C-24 -46 -27 -50 -28 -56Z', H[3]);
    t += p('M-25 -62C-22 -65 -16 -65 -13.6 -62C-14 -58.4 -17 -57 -19 -57C-21 -57 -24.6 -58.4 -25 -62Z', T) + p(kerbe(-23, -62, 6, -0.1, 0.8), H[2]) + l('M-19 -57C-19 -51.4 -12.6 -49.6 -6.6 -53.4M-19 -57C-19 -53.4 -22 -51.6 -25 -52.4', T, 1.7);
    t += l('M-26 -69.6C-24.4 -73 -20 -73.2 -18 -70M-7 -69.6C-5 -73.6 0.6 -73.6 3 -69.4', T, 2.3);
    t += e(4.6, -59.4, 4.6, 3, '#E79C8E') + l('M2 -56L15 -59M2 -53L15 -52M-26 -55L-38 -58.6M-25.4 -52L-37 -51', H[1], 1);
    // Handtuch, doppelt gefaltet, ein Ende hängt mit Streifen und Fransen herunter
    t += setze(
      p('M14 -13L25 -11C29 -2 31 8 31 17L17 19C17 8 16 -3 14 -13Z', '#E3ECE6') + p('M23 -11.4L25 -11C29 -2 31 8 31 17L26 17.8C26 7 25 -3 23 -11.4Z', '#B9CCCB') + p('M16.8 4.4L30.4 2.6L30.9 6.6L17 8.6ZM17 11L31 9.2L31 12L17 14Z', F.rot) + l('M18 19V22.4M21 18.6V22M24 18.2V21.6M27 17.8V21.2M30 17.4V20.6', '#E3ECE6', 1.4) +
      p('M-23 -1C-26 -9 -24 -14.6 -17 -15.4L14 -17C22 -17.4 27 -13.6 26 -6C25 -1 21 1 16 1.2L-14 3C-19 3 -22 2 -23 -1Z', F.papier) + p('M14 -17C22 -17.4 27 -13.6 26 -6C25 -1 21 1 16 1.2L9 1.6C18 -3 19 -11 14 -17Z', '#C6D8D6') + l('M-23.6 -6.4C-10 -4.6 8 -5.4 17 -7.4', '#B9CCCB', 1.5) + p(kerbe(-17, -11.4, 24, -0.04, 1), '#D5E2DD'), 2, -78, 1, -6);
    return t;
  };

  /** Badehaus auf Pfählen. (0,0) ist die Mitte der Giebelwand auf Höhe des Stegs, Breite rund 190, Pfähle bis y = 38 */
  const badehausBau = () => {
    const W = F.papier, WT = '#C6D8D6', D = ['#2C5561', '#1B3C47', '#5F8F97'];
    let t = '';
    // Pfähle und Streben
    const pfahl = (x, y0, y1, b, vorn) => p(`M${x - b / 2} ${y0}H${x + b / 2}V${y1}H${x - b / 2}Z`, vorn ? '#8A6248' : '#3B4A4E') + (vorn ? p(`M${x + b * 0.1} ${y0}H${x + b / 2}V${y1}H${x + b * 0.1}Z`, '#553C35') + p(`M${x - b / 2} ${y0}H${x - b * 0.2}V${y1}H${x - b / 2}Z`, '#C49A73') : '');
    t += p('M-60 4H114V20H-60Z', '#1D4A52', 'opacity=".75"') + [-34, 16, 62, 98].map((x) => pfahl(x, 6, 29, 5, false)).join('') + l('M-54 32L-8 10M38 32L84 10', '#5B4A44', 3.2);
    t += [-56, -8, 38, 84, 112].map((x) => pfahl(x, 8, 38, 7.4, true)).join('');
    // Dachreiter, aus dem der Dampf kommt (liegt hinter dem First)
    t += p('M42 -92V-112H60V-98Z', F.rot) + p('M52 -96V-112H60V-98Z', F.rotTief) + l('M44 -108H58M44 -103.6H58M44 -99.2H58', W, 1.5) + p('M38 -111L51 -121L64 -111Z', D[0]) + p('M51 -121L64 -111H52Z', D[1]) + p('M38 -111L51 -121L53 -119.4L42 -111Z', W);
    // Seitenwand
    t += p('M38 0L38 -48L98 -54L98 -5Z', F.rotTief) + l('M47 -1V-48M56 -2V-49M65 -3V-50M74 -3V-51M83 -4V-52M92 -5V-53', '#7E1F16', 1.1) + p('M94 -5V-53.6L98 -54V-5.4Z', WT);
    t += p('M56 -14V-38L78 -40V-15.6Z', WT) + p('M58.4 -16.4V-35.8L75.6 -37.4V-17.6Z', '#FFDF85') + p('M66 -17V-36.6L75.6 -37.4V-17.6Z', '#F2B24A') + l('M67 -17V-36.4M58.4 -26.2L75.6 -27.4', WT, 1.6);
    // Giebel
    const giebel = 'M-38 0V-48L0 -88L38 -48V0Z';
    t += p(giebel, F.rot) + schnitt(giebel, l('M-28 0V-90M-18 0V-90M-8 0V-90M2 0V-90M12 0V-90M22 0V-90M31 0V-90', F.rotTief, 1.1, 'opacity=".7"') + p('M-40 -50L0 -90L40 -50V-38L0 -78L-40 -38Z', F.rotTief) + p(kerbe(-33, -34, 20, 1.57, 0.9) + kerbe(-23, -40, 16, 1.57, 0.9) + kerbe(17, -52, 12, 1.57, 0.9) + kerbe(27, -36, 18, 1.57, 0.9), F.rotHell)) + p('M-38 0V-46H-34V0Z', W) + p('M34 0V-46H38V0Z', WT);
    // Rundfenster, Tür, Fenster
    t += k(0, -58, 9, W) + k(0, -58, 6.8, '#FFDF85') + p('M0 -64.8A6.8 6.8 0 0 1 0 -51.2Z', '#F2B24A') + l('M0 -64V-52M-6 -58H6', W, 1.6);
    t += p('M-13 0V-34C-13 -44 11 -44 11 -34V0Z', W) + p('M-10.4 0V-33C-10.4 -40.6 8.4 -40.6 8.4 -33V0Z', D[0]) + p('M0 -38.6C5 -38.4 8.4 -36.6 8.4 -33V0H0Z', D[1]) + p('M-6 -24C-6 -30.6 4 -30.6 4 -24V-18H-6Z', '#FFE694') + l('M-1 -29V-18', D[0], 1.4) + k(5.4, -13, 1.3, F.klippe[0]);
    // Dach mit Schnee
    t += p('M0 -94L46 -45L107 -52L62 -102Z', D[0]) + p('M46 -45L107 -52L104.4 -55L43 -48.2Z', D[1]) + p(kerbe(52, -62, 26, -0.12, 1.2) + kerbe(80, -60, 18, -0.12, 1.1) + kerbe(60, -54, 30, -0.12, 1.1) + kerbe(38, -58, 9, 0.8, 1.2), D[2]);
    t += p('M-3 -97C10 -100 40 -105 63 -106C72 -96 82 -84 90 -72C88 -66 84 -65 80 -69C77 -62 70 -62 68 -68C63 -60 57 -60 55 -67C50 -60 44 -61 41 -66C37 -58 30 -60 28 -66Z', W) + p('M28 -66C30 -60 37 -58 41 -66C44 -61 50 -60 55 -67C57 -60 63 -60 68 -68C70 -62 77 -62 80 -69C84 -65 88 -66 90 -72L87.6 -75.4C83 -71 79 -75 77 -76C74 -69 69 -70 66 -74C61 -67 56 -67 53 -73C48 -67 43 -68 40 -72C36 -66 29 -67 24 -71Z', '#C3DDE0') + p(kerbe(22, -92, 26, -0.1, 1) + kerbe(50, -90, 20, -0.1, 1) + kerbe(32, -82, 18, -0.1, 0.9), '#C3DDE0');
    t += p('M-47 -42L0 -96L0 -86L-40 -40Z', W) + p('M0 -96L47 -44L40 -42L0 -86Z', WT) + p('M-50 -44C-46 -54 -20 -84 -2 -100C2 -101 5 -98 2 -94L-44 -41C-48 -39 -51 -41 -50 -44Z', '#FFFFFF') + p('M-46 -42L0 -95L2 -94L-44 -41Z', '#C3DDE0');
    // Steg
    t += p('M-64 0H118L122 8H-68Z', '#E2C196') + p('M-68 8H122V13H-68Z', '#8A6248') + p('M-68 8H122V9.6H-68Z', '#F3DDB6') + l('M-44 0L-46 8M-20 0L-21 8M4 0L4 8M28 0L29 8M52 0L54 8M76 0L79 8M100 0L104 8', '#B08A64', 1.1);
    // Leiter ins Wasser
    t += l('M-10 6V39M6 6V39', '#553C35', 3.6) + l('M-10.6 6V39M5.4 6V39', '#E2C196', 1.8) + l('M-10 17H6M-10 24.6H6M-10 32H6', '#E2C196', 2.2);
    // Geländer
    const pf = (x) => p(`M${x - 1.6} 7V-16H${x + 1.6}V7Z`, W) + p(`M${x + 0.4} 7V-16H${x + 1.6}V7Z`, WT);
    t += [-64, -46, -28].map(pf).join('') + p('M-66 -18H-26V-14.6H-66Z', W) + p('M-66 -7H-26V-4.8H-66Z', WT) + [24, 47, 70, 93, 117].map(pf).join('') + p('M22 -18H119V-14.6H22Z', W) + p('M22 -7H119V-4.8H22Z', WT);
    // Badetuch über dem Geländer
    t += p('M80 -19H102L103 4L81 5Z', F.klippe[0]) + p('M95 -19H102L103 4L96 4.4Z', F.klippe[1]) + p('M80.2 -13H102.2V-9.6H80.4ZM80.6 -5H102.6L102.8 -1.6H80.8Z', W);
    return t;
  };

  /** Findling mit Schneehaube, Fuß Mitte bei (0,0), Breite rund 50 */
  const findling = ({ schnee = true } = {}) =>
    p('M-26 0C-28 -8 -24 -18 -15 -23L4 -27L18 -20C25 -14 27 -6 25 0Z', '#6F8D96') + p('M4 -27L18 -20C25 -14 27 -6 25 0H8L12 -14Z', '#3E5D68') + p('M-26 0C-28 -8 -24 -18 -15 -23L-8 -10L-14 0Z', '#9DB8BD') + p(kerbe(-6, -8, 13, 0.2, 1) + kerbe(-2, -16, 10, 0.15, 1), '#A9C4C7') +
    (schnee ? p('M-19 -20C-14 -28 -2 -32 7 -29C15 -28 21 -21 22 -16C18 -18 15 -15 12 -18C8 -21 5 -16 0 -19C-4 -22 -8 -16 -12 -18C-15 -19 -17 -17 -19 -20Z', '#FFFFFF') + p('M7 -29C15 -28 21 -21 22 -16C18 -18 15 -15 12 -18C13 -23 11 -27 7 -29Z', '#C3DDE0') : '');

  /** Dampf aus Kreisen [x, y, r, innen], die zu einer Form verschmelzen: Schattensaum rechts unten, innen nur einzelne Schnitte
      (innen = Winkel, um den die Schnittlinie sitzt). boden: gerade Unterkante, auf der der Dampf liegt */
  const schwaden = (ballen, { hell = '#FFFFFF', schatten = '#CDEBE8', tief = '#9FD5D6', boden = null } = {}) => {
    const kreise = (dx, f) => ballen.map(([x, y, r]) => { const q = r * f, cx = x - r * dx, cy = y - r * dx * 1.15; return `M${z(cx - q)} ${z(cy)}A${z(q)} ${z(q)} 0 1 1 ${z(cx + q)} ${z(cy)}A${z(q)} ${z(q)} 0 1 1 ${z(cx - q)} ${z(cy)}Z`; }).join('');
    const schnitte = ballen.filter((c) => c[3] !== undefined).map(([x, y, r, w]) => bogenkerbe([-1, -0.5, 0, 0.5, 1].map((d) => [x - r * 0.2 + Math.cos(w + d) * r * 0.74, y - r * 0.2 + Math.sin(w + d) * r * 0.74]), 2.1)).join('');
    const t = p(kreise(0, 1), tief) + p(kreise(0.09, 0.95), schatten) + p(kreise(0.24, 0.84), hell) + p(schnitte, tief);
    return boden === null ? t : schnitt(`M0 0H300V${boden}H0Z`, t);
  };

  const badehaus = () => {
    const h = stufen([[0, '#4E9FB0'], [0.55, '#93CACF'], [1, '#D3EDE6']]);
    let t = h.def + re(8, 8, 284, 170, h.url);
    // Berge
    t += p('M8 118L40 92L84 38L118 84L138 70L176 112L292 96V170H8Z', '#8FBECB') + p('M84 38L118 84L138 70L176 112V160H104L92 110L100 84L86 64Z', '#6296A9') + p('M84 38L52 77L60 76L66 86L76 70L86 66L98 57Z', '#FFFFFF') + p('M84 38L112 76L104 80L98 70L90 72L86 64ZM138 70L150 83L143 86L137 81L128 77Z', '#C9E1E6') +
      p('M212 108L258 66L292 96V170H200Z', '#8FBECB') + p('M258 66L292 96V160H268L256 104Z', '#6296A9') + p('M258 66L232 90L242 92L248 88L256 96L264 86L274 90L280 85Z', '#FFFFFF');
    t += p(kerbe(36, 108, 22, -0.9, 1.4) + kerbe(52, 112, 26, -0.95, 1.4) + kerbe(24, 118, 14, -0.8, 1.2) + kerbe(72, 104, 20, -1.1, 1.3), '#B9DAE0') + p(kerbe(108, 92, 22, 1, 1.3) + kerbe(118, 112, 20, 1, 1.3) + kerbe(134, 92, 20, 0.95, 1.3), '#4A7F93');
    // Schneehang und Kiefern
    t += p(huegel([[8, 142], [60, 132], [130, 146], [210, 136], [292, 128]], 175), '#E9F4F1') + feld({ x: 8, y: 138, w: 284, h: 26, winkel: 0.06, abstand: 7, laenge: 16, farbe: '#B7D9DC', seed: 41, dichte: 0.5 });
    for (const [x, y, s] of [[100, 150, 46], [116, 153, 36], [62, 152, 44]]) t += kiefer(x, y, s, { grund: '#3C7480', schatten: '#27545F', licht: '#F1F8F5', stamm: '#27545F', etagen: 3, seed: x });
    // Heiße Quelle, am Ufer milchig hell, vorn tief türkis
    const dampf = { hell: '#FFFFFF', schatten: '#D6EFEC', tief: '#A6DADA', licht: '#FFFFFF' };
    t += p(welle(8, 292, 160, 1.4, 34, 250, 0.3), '#B7D9DC') + p(welle(8, 292, 163, 1.6, 30, 250, 0.3), '#A8EBDD') + p(welle(8, 292, 172, 2, 38, 250, 0.7), '#5FD0C6') + p(welle(8, 292, 192, 2.6, 46, 250, 0.2), '#2DB1B0') + p(welle(8, 292, 218, 3, 54, 250, 0.5), '#17909A');
    // Große Dampfschwaden hinter dem Haus
    const fern = { hell: '#E6F5F2', schatten: '#BFE2E2', tief: '#92C9CF' };
    t += schwaden([[96, 0, 12], [78, 8, 14, 0.8], [60, 20, 14], [71, 29, 10], [44, 34, 16, 0.9], [60, 44, 11], [31, 54, 16], [48, 63, 14, 0.6], [22, 76, 15], [38, 86, 16, 0.9], [52, 80, 8], [18, 104, 16, 0.7], [36, 109, 14], [48, 114, 7], [15, 130, 16], [30, 134, 14, 0.8], [12, 156, 18], [27, 158, 15, 0.7], [40, 167, 9], [14, 180, 18], [34, 180, 13, 0.8], [49, 183, 7.6]], { ...fern, boden: 187 });
    t += schwaden([[290, 58, 13], [277, 74, 12], [292, 88, 16, 2.4], [280, 106, 15, 1.2], [291, 124, 18], [276, 138, 13], [288, 156, 20, 2], [270, 166, 13], [288, 178, 18]], { ...fern, boden: 187 });
    t += schwaden([[296, 4, 19], [276, 11, 16, 1.2], [257, 14, 11], [264, 24, 8], [243, 21, 10.5, 1.1], [230, 28, 8], [222, 36, 6.4]], { hell: '#F4FBF9', schatten: '#CFE9E8', tief: '#9FD0D4' });
    // Spiegelbild des Hauses, in Streifen zerlegt
    const r = zufall(19);
    let rot = '', tief = '', weiss = '';
    for (let i = 0; i < 13; i++) { const y = 200 + i * 2.7, w = 78 - i * 3.6; rot += kerbe(128 + r() * 6 + i, y, w * (0.8 + r() * 0.3), 0, 1.7 - i * 0.05); if (i < 9) tief += kerbe(208 + r() * 8, y + 1, 54 - i * 3 + r() * 6, 0, 1.6); if (i % 3 === 1) weiss += kerbe(140 + r() * 60, y + 1.4, 26, 0, 1.1); }
    t += p(rot, '#D65A4B') + p(tief, '#96413F') + p(weiss, '#F2FBF6');
    t += setze(badehausBau(), 166, 156, 1.06);
    for (const [x, b] of [[158, 11], [206, 11], [255, 11], [285, 10]]) t += e(x, 197, b, 2.4, '#D8F7EE') + e(x, 196.6, b * 0.6, 1.2, '#2DB1B0');
    t += feld({ x: 8, y: 176, w: 284, h: 70, winkel: 0, abstand: 9, laenge: 18, farbe: '#B4EEE2', seed: 43, dichte: 0.36 }) + feld({ x: 8, y: 208, w: 284, h: 38, winkel: 0, abstand: 10, laenge: 16, farbe: '#0E6E7A', seed: 44, dichte: 0.4 });
    // Dampf vor den Pfählen
    t += schwaden([[184, 205, 7], [197, 199, 10], [214, 193, 12, 0.8], [231, 188, 13, 0.9], [226, 202, 12], [247, 197, 11, 0.8], [262, 203, 7]], { boden: 206 }) + schwaden([[121, 201, 9], [135, 195, 11, 0.8], [150, 200, 9], [163, 204, 5.6]], { boden: 207 });
    t += p(kerbe(176, 206, 96, 0, 1.8) + kerbe(196, 209.6, 56, 0, 1.2) + kerbe(108, 207, 70, 0, 1.8) + kerbe(122, 210.6, 40, 0, 1.2), '#FFFFFF');
    // Findlinge und Robbe
    t += setze(findling(), 274, 232, 1.12) + p('M238 233C250 229 262 236 274 233C284 230 290 234 296 233V240H238Z', '#17909A') + p(kerbe(238, 233, 30, 0.02, 1.2) + kerbe(262, 235, 30, -0.02, 1.2), '#B4EEE2');
    t += e(82, 231, 68, 9, '#6FD6CB') + e(82, 231, 57, 7, '#17909A') + schnitt('M20 90H160V228.6H126A44 7 0 0 1 38 228.6H20Z', setze(robbeSelig(), 80, 237.4, 1.16)) + p('M37.6 227.6A44.4 8 0 0 0 126.4 227.6A44.4 9.8 0 0 1 37.6 227.6Z', '#D8F7EE');
    return knapp(t);
  };

  /* ================================================================
     Glockenturm
     ================================================================ */
  /** Glocke aus Messing, Aufhängung bei (0,0), Höhe rund 66 mit Klöppel, Breite 58 */
  const glocke = ({ kloeppel = 7 } = {}) => {
    const M = F.klippe, form = 'M-11 11C-16 13 -17.4 19 -18 28C-18.6 38 -22 46 -29 53L-29 57C-14 61 14 61 29 57L29 53C22 46 18.6 38 18 28C17.4 19 16 13 11 11C6 8.6 -6 8.6 -11 11Z';
    let t = l(`M0 40L${kloeppel} 62`, '#5E3A08', 3) + k(kloeppel, 63, 5.4, '#8A5A0C') + k(kloeppel - 1.4, 61.6, 1.8, M[2]);
    t += l('M-6 11V4M6 11V4M0 11V2', M[1], 4) + l('M-6.6 10V4', M[2], 1.4);
    t += p(form, M[0]) + schnitt(form, p('M4 4C10 20 10 40 16 62L34 62V4Z', M[1]) + p('M12 4C16 20 17 40 25 62L36 62V4Z', '#8A5A0C') + p('M-12 8C-15 20 -15 38 -24 56L-32 62L-34 8Z', M[2]) +
      p('M-20 17.6C-8 20.6 8 20.6 20 17.6V20.4C8 23.4 -8 23.4 -20 20.4ZM-24 43.6C-8 47.6 8 47.6 24 43.6V47C8 51 -8 51 -24 47Z', '#8A5A0C', 'opacity=".55"') + p('M-20 16.6C-12 19 -4 19.8 2 19.8V21C-4 21 -12 20.2 -20 17.8ZM-24 42.4C-12 45.8 -4 46.4 4 46.4V47.6C-4 47.6 -12 47 -24 43.6Z', M[3]) +
      p(bogenkerbe([[-11, 14], [-13, 26], [-15, 38], [-21, 49]], 3), M[3]) + p(kerbe(-4, 26, 12, 1.5, 1) + kerbe(2, 30, 10, 1.5, 0.9), M[2]) + p(kerbe(20, 26, 12, 1.4, 0.9), M[0]));
    return t + p('M-29 53C-14 57 14 57 29 53V57C14 61 -14 61 -29 57Z', M[1]) + p('M-29 53C-18 56 -8 57 2 56.8V59.8C-10 60 -20 59 -29 57Z', M[2]);
  };

  /** Möwe im Abflug, Blick nach links, Mitte des Körpers bei (0,0), Spannweite rund 80 hoch */
  const moeweFliegt = ({ schreit = true } = {}) =>
    p('M-2 -5C-14 -18 -20 -34 -18 -52C-6 -44 6 -26 9 -7Z', '#A9BDC2') + p('M-18 -52C-6 -44 -1 -38 3 -30L-6 -34L-5 -38L-12 -40L-11 -44Z', T) + // ferner Flügel
    l('M8 6L18 12M12 5L22 9', F.klippe[1], 1.8) + p('M18 12L25 11L20 15ZM22 9L29 8L24 12Z', F.klippe[0]) +
    p('M-30 -7C-30 -14 -22 -17 -16 -13C-8 -11 6 -10 18 -6L40 -6L36 0L41 4L24 4C12 9 -6 9 -16 3C-24 3 -30 -1 -30 -7Z', F.papier) + p('M-20 1C-8 5 10 4 24 0L36 0L41 4L24 4C12 9 -6 9 -16 3Z', '#CBD8D2') +
    (schreit ? p('M-29 -11C-36 -14 -42 -13 -46 -9.4L-30 -7.4Z', F.klippe[0]) + p('M-30 -6L-43 -2.6C-39 -0.4 -33 -1 -28.6 -2.4Z', F.klippe[1]) + p('M-29.6 -7.6L-37 -7.4L-29.4 -5.4Z', '#8E2A1E') : p('M-29 -10C-36 -11 -42 -9 -46 -5L-29 -3Z', F.klippe[0])) +
    k(-22.6, -9, 2.6, T) + k(-23.4, -9.8, 0.9, F.papier) + l('M-26 -14L-20.4 -14.6', T, 1.3) +
    p('M-4 -8C2 -22 16 -38 38 -46C36 -30 26 -12 12 -4C6 -2 -2 -4 -4 -8Z', '#8FA6AB') + p('M38 -46C36 -36 32 -27 26 -19L26 -25L20 -22L22 -29L16 -27L22 -35Z', T) + p(bogenkerbe([[2, -10], [10, -20], [21, -30]], 1.4) + bogenkerbe([[7, -8], [14, -15], [21, -22]], 1.2), '#D5E2E2');

  /** Krabbe wie tiere.krabbe(), hängt mit beiden Scheren an einem Seil. Griffpunkt bei (0,0), Körper darunter */
  const krabbeHaengt = () => {
    const [A, B, C] = [F.rot, F.rotTief, F.rotHell];
    let t = l('M0 -40V40', '#F3E2BC', 4) + l('M-20 66C-30 72 -34 80 -31 90M-13 70C-20 78 -21 86 -17 95M20 66C32 70 38 77 38 87M13 70C21 76 25 84 23 94', B, 5);
    t += l('M-26 50C-42 40 -40 0 -20 -17M26 50C42 42 40 14 20 -3', A, 7);
    const panzer = 'M-34 54C-34 40 -18 34 0 34C18 34 34 40 34 54C34 68 18 74 0 74C-18 74 -34 68 -34 54Z';
    t += p(panzer, A) + schnitt(panzer, p('M-34 62C-18 72 18 72 34 60L34 78L-34 78Z', B) + p(kerbe(-25, 45, 13, -0.4, 1.3) + kerbe(14, 41, 12, 0.35, 1.2), C) + k(21, 48, 1.7, C) + k(25, 54, 1.4, C));
    t += l('M-9 40V28M9 40V28', A, 4.4) + k(-9, 24, 7, F.papier) + k(9, 24, 7, F.papier) + k(-10, 22.4, 3.2, T) + k(8, 22.4, 3.2, T) + k(-11, 21.2, 1.1, F.papier) + k(7, 21.2, 1.1, F.papier);
    t += p('M-8 55C-8 51 8 51 8 55C8 63 -8 63 -8 55Z', T) + p('M-5 59.4C-2 57 3 57 5.4 59.2C3 61.4 -3 61.4 -5 59.4Z', C); // jauchzender Mund
    // Scheren greifen das Seil versetzt übereinander, das Seil läuft durch die Kerbe
    const schere = p('M0 6C-12 2 -16 -10 -10 -22C-7 -16 -4 -13 0 -12C1 -18 4 -24 10 -27C16 -14 12 2 0 6Z', A) + p('M10 -27C16 -14 12 2 0 6C6 -4 8 -14 10 -27Z', B) + p(kerbe(-8, -8, 9, 1.2, 1.1), C);
    t += setze(schere, -15, -19, 0.86, 84) + setze(schere, 15, -5, 0.86, -84, true) + l('M0 -36V9', '#F3E2BC', 4) + l('M1 -36V9', '#C9A36B', 1.2, 'stroke-dasharray="2 3"');
    return t;
  };

  /** Hölzerner Glockenturm, Fuß Mitte bei (0,0), Höhe rund 198, Breite 150 am Dach.
      schwung = Ausschlag der Glocke in Grad. Liefert { t, seil } mit dem Punkt, an dem das Läuteseil hängt */
  const turmBau = ({ schwung = -16 } = {}) => {
    const B = ['#C98A50', '#8C5A34', '#EDBD84', '#5E3722'], D = ['#2F6673', '#1B4552', '#69A3A8'];
    let t = '';
    // hintere Pfosten, dunkle Dachunterseite
    t += p('M-34 -50V-130H-27V-50ZM27 -50V-130H34V-50Z', B[3]) + p('M-54 -128H54V-118H-54Z', '#3E2417');
    // Glocke mit Joch und Seilhebel
    const joch = p('M-20 -7H20L15 7H-15Z', B[1]) + p('M-20 -7H20L18.6 -3H-18.6Z', B[2]) + p('M-12 -8H-7V8H-12ZM7 -8H12V8H7Z', '#43616B');
    t += `<g transform="translate(0 -117) rotate(${schwung})">${glocke()}${joch}</g>`;
    // Sockel aus Brettern
    const sockel = 'M-63 0L-55 -44H55L63 0Z';
    t += p(sockel, B[0]) + schnitt(sockel, p('M14 -46H70V2H20Z', B[1], 'opacity=".62"') + p('M36 -46H70V2H44Z', B[3], 'opacity=".5"') + l('M-50 0L-44 -44M-38 0L-33 -44M-26 0L-22 -44M-13 0L-11 -44M0 0V-44M13 0L11 -44M26 0L22 -44M38 0L33 -44M50 0L44 -44', B[3], 1.3, 'opacity=".75"') +
      p('M-64 0L-56 -44H-52.6L-60 0Z', B[2]) + p(kerbe(-44, -32, 18, 1.7, 0.9) + kerbe(-30, -24, 16, 1.65, 0.9) + kerbe(6, -36, 20, 1.57, 0.9) + kerbe(-17, -40, 14, 1.6, 0.9), B[2]) + p(kerbe(32, -30, 18, 1.45, 0.9) + kerbe(19, -20, 13, 1.5, 0.9) + kerbe(45, -34, 20, 1.4, 0.9), B[3]) + p('M-56 -44H56V-39C20 -36 -20 -36 -56 -39Z', B[3], 'opacity=".45"'));
    // Tür
    t += p('M-20 0L-18.6 -30H1L2 0Z', B[3]) + p('M-17.4 0L-16.2 -27.6H-1.4L-0.6 0Z', '#2A1A12') + p('M-17.4 0L-16.2 -27.6H-9L-9.4 0Z', B[1]) + l('M-16 -20H-9.4M-16.6 -8H-9.6', B[3], 1.6);
    // Bodenbalken, Pfosten, Kopfband, Oberbalken
    t += p('M-61 -52H61V-43H-61Z', B[1]) + p('M-61 -52H61V-49H-61Z', B[2]) + p('M20 -49H61V-43H20Z', B[3], 'opacity=".5"');
    t += p('M-47 -114L-30 -128H-22L-47 -106Z', B[1]) + p('M47 -114L30 -128H22L47 -106Z', B[3]);
    t += p('M-56 -52V-129H-46.6V-52Z', B[0]) + p('M-50 -52V-129H-46.6V-52Z', B[1]) + p('M-56 -52V-129H-53.6V-52Z', B[2]) + p('M46.6 -52V-129H56V-52Z', B[1]) + p('M52 -52V-129H56V-52Z', B[3]) + p('M46.6 -52V-129H48.8V-52Z', B[0]) + p(kerbe(-51.6, -112, 24, 1.57, 0.9) + kerbe(-52, -78, 18, 1.57, 0.9) + kerbe(50.4, -106, 22, 1.57, 0.9), B[3]);
    t += p('M-62 -137H62V-126H-62Z', B[0]) + p('M-62 -137H62V-134H-62Z', B[3], 'opacity=".5"') + p('M-62 -129H62V-126H-62Z', B[1]) + p(kerbe(-50, -131.6, 30, 0, 0.9) + kerbe(-6, -132, 34, 0, 0.9) + kerbe(34, -131.6, 22, 0, 0.9), B[1]);
    // Läutehebel ragt rechts unter dem Dach hervor
    const w = ((schwung + 12) * Math.PI) / 180, hx = 16 + Math.cos(w) * 62, hy = -119 + Math.sin(w) * 62;
    t += p(band([[14, -119, 7], [46, -119 + Math.sin(w) * 32 + 1.4, 5.4], [hx, hy, 4.4]], { n: 2 }), '#2F4A54') + p(band([[14, -120, 3], [46, -120 + Math.sin(w) * 32 + 1.4, 2], [hx, hy - 1, 1.6]], { n: 2 }), STAHL[0]) + k(hx, hy + 1, 3.4, '#2F4A54') + k(hx, hy + 1, 1.3, STAHL[2]);
    // geschweiftes Schindeldach
    const dach = 'M-76 -133C-50 -141 -26 -160 -6 -187L6 -187C26 -160 50 -141 76 -133L74 -129H-74Z';
    let schindel = '';
    for (const [y, w, n] of [[-138, 62, 13], [-146, 46, 10], [-155, 33, 7], [-164, 23.6, 5], [-173, 15.6, 3]]) for (let i = 0; i < n; i++) { const x = -w + (2 * w * (i + 0.5)) / n; schindel += `M${z(x - w / n)} ${y}Q${z(x)} ${y + 5} ${z(x + w / n)} ${y}`; }
    t += p(dach, D[0]) + schnitt(dach, p('M8 -190C30 -160 46 -144 64 -128H80V-190Z', D[1]) + p('M-80 -133C-52 -141 -28 -160 -8 -188L-3 -188C-20 -160 -42 -141 -66 -130Z', D[2]) + l(schindel, D[1], 1.5) + p(kerbe(-40, -142, 14, -0.5, 1.2) + kerbe(-22, -152, 12, -0.7, 1.2) + kerbe(-10, -168, 12, -0.95, 1.1), D[2]));
    t += p('M-76 -133C-74 -130 -72 -128 -70 -126H70C72 -128 74 -130 76 -133L74 -129H-74Z', D[1]);
    // Wetterfahne: Fisch aus Messing
    const fahne = 'M-15 -201C-10 -206.4 0 -206.8 6 -202L13 -206C11.6 -202.6 11.6 -199.6 13 -196L6 -200C0 -195.4 -10 -195.8 -15 -201Z';
    t += l('M0 -186V-206', T, 2) + k(0, -189, 3.6, F.klippe[0]) + p('M0 -192.6A3.6 3.6 0 0 1 0 -185.4Z', F.klippe[1]) + p(fahne, F.klippe[0]) + schnitt(fahne, p('M-16 -201C-9 -199.8 0 -199.8 7 -201L14 -201V-192H-16Z', F.klippe[1])) + k(-9.6, -202.4, 1, T);
    return { t, seil: [hx, hy] };
  };

  const glockenturm = () => {
    const h = stufen([[0, '#5FBBDD'], [0.6, '#A9DFE8'], [1, '#EFF8E8']]);
    let t = h.def + re(8, 8, 284, 170, h.url);
    t += strahlen({ x: -14, y: -20, von: 60, bis: 340, n: 15, farbe: '#C3EBF0', breite: 8, seed: 4, a0: 0.02, a1: 1.52, mehr: 'opacity=".5"' });
    // Wolken
    t += wolke(20, 120, 104, '#FFFFFF', { seed: 4, linie: '#CBE7EE', hoehe: 0.36 }) + wolke(212, 86, 100, '#FFFFFF', { seed: 12, linie: '#CBE7EE', hoehe: 0.34 }) + wolke(96, 44, 66, '#FFFFFF', { seed: 8, linie: '#CBE7EE', hoehe: 0.26 });
    // Meer
    t += p(huegel([[8, 150], [34, 140], [70, 146], [110, 138], [160, 150]], 160), '#8CC9CF') + re(8, 148, 284, 102, '#3BA3BF') + p(welle(8, 292, 164, 1.8, 30, 250, 0.3), '#2489AB') + p(welle(8, 292, 188, 2.4, 40, 250, 0.6), '#176F92') + p(welle(8, 292, 216, 3, 50, 250, 0.1), '#0F5878');
    t += feld({ x: 8, y: 158, w: 284, h: 88, winkel: 0, abstand: 8, laenge: 16, farbe: '#8FD6E0', seed: 51, dichte: 0.45 });
    t += setze(tiere.wal(), 58, 190, 0.44) + p(kerbe(14, 190.6, 90, 0, 2) + kerbe(26, 194, 60, 0, 1.4), '#D5F1F1');
    // Kliff
    const fels = 'M92 200L98 214L90 226L96 236L86 252H292V200Z';
    t += p(fels, '#C9A878') + schnitt(fels, p('M92 200L98 214L90 226L96 236L86 252H112L118 232L110 216L116 200Z', '#E9CFA0') + p('M150 206L158 224L150 252H186L192 226L184 206ZM232 206L226 226L236 252H292V206Z', '#A07F56') + feld({ x: 86, y: 206, w: 206, h: 46, winkel: 1.5, abstand: 8, laenge: 14, breite: 1.4, farbe: '#7E6142', seed: 53, dichte: 0.5 }));
    const wiese = 'M84 202C100 192 130 196 170 193C214 190 256 196 292 188V212C280 218 268 210 254 215C240 220 226 211 210 215C194 219 180 210 164 214C150 218 136 209 122 213C108 217 92 214 84 202Z';
    t += p(wiese, '#6FB554') + schnitt(wiese, p('M84 206C100 214 112 208 122 208C136 204 150 212 164 208C180 204 194 213 210 209C226 205 240 214 254 209C268 204 280 212 292 206V224H84Z', '#3F8A4B') + feld({ x: 84, y: 190, w: 208, h: 22, winkel: -1.2, abstand: 6, laenge: 8, breite: 1.3, farbe: '#A9D66F', seed: 55, dichte: 0.7 }));
    // Klang, liegt hinter dem Turm
    const bogen = (r, a0, a1, b) => bogenkerbe([0, 0.25, 0.5, 0.75, 1].map((u) => { const a = a0 + (a1 - a0) * u; return [180 + Math.cos(a) * r, 126 + Math.sin(a) * r]; }), b);
    t += p([66, 78, 90].map((r, i) => bogen(r, Math.PI - 0.38 + i * 0.05, Math.PI + 0.38 - i * 0.05, 2.8 - i * 0.4)).join('') + bogen(63, -0.34, 0.3, 2.6), '#FFD45E');
    // Turm
    t += e(184, 201, 74, 5, '#2C6B40', 'opacity=".55"');
    const { t: bau, seil } = turmBau();
    t += setze(bau, 178, 200, 0.88);
    const sx = 178 + seil[0] * 0.88, sy = 200 + seil[1] * 0.88 + 2;
    t += e(266, 204, 15, 2.6, '#2C6B40', 'opacity=".5"') + l(`M${z(sx)} ${z(sy)}L252 126.4`, '#F3E2BC', 1.84) + setze(krabbeHaengt(), 256.4, 144, 0.46, -13);
    // Gras und Nelken vor dem Sockel
    t += p([124, 131, 158, 166, 203, 211, 229].map((x, i) => kerbe(x, 203.6, 7 + (i % 3) * 2, -1.35 - (i % 2) * 0.5, 1.3) + kerbe(x + 2.6, 203.6, 5.6, -1.1, 1.2)).join(''), '#A9D66F');
    for (const [x, y, q] of [[108, 205, 0.8], [115, 209, 0.65], [240, 208, 0.75], [284, 199, 0.8], [247, 205, 0.55]]) t += l(`M${x} ${y}L${x + 0.6} ${y - 9 * q}`, '#2C6B40', 1.3) + k(x + 0.6, y - 10.6 * q, 3.6 * q, '#F7A8B8') + k(x, y - 11.6 * q, 1.5 * q, '#FDE3E6');
    // Möwen
    t += setze(moeweFliegt(), 64, 62, 0.8, 8) + setze(moeweFliegt(), 256, 46, 0.56, -10, true) + moewe(30, 32, 0.44, F.papier, -6) + moewe(110, 62, 0.42, F.papier, -10) + moewe(206, 26, 0.4, F.papier, 8);
    return knapp(t);
  };

  NH.g.requisiten = Object.assign(NH.g.requisiten || {}, {
    // Bauwerke, Fuß Mitte bei (0,0)
    sternwarteBau, raeucherhuette, badehausBau, turmBau, bootImBau,
    // Gegenstände
    fernrohr, fischkiste: kiste, zimmermannshammer: hammer, saege, pinsel, eimer, flaschenzug, hobelspan: span, findling, glocke,
    // Bewohner in neuen Haltungen
    moeweSchaut, moeweFliegt, otterSchnuppert, robbeSelig, krabbeHaengt, krakenkopf, krakenarm, umschlingt,
    // Rauch, Dampf, Nebel und Zeichenhelfer
    rauch, schwaden, bank, band, bogenkerbe, knapp,
  });
  NH.g.szenen = Object.assign(NH.g.szenen || {}, { sternwarte, raeucherei, bootswerft, badehaus, glockenturm });
})();
