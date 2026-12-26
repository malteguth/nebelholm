/* Nebelholm – alles, was auf dem Tisch liegt
   Landfelder sind Sechsecke mit Radius 100 um (0,0), Spitze oben.
   Die Zahlenscheibe liegt bei (0, 38), deshalb stehen die Motive in der oberen Hälfte. */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const { F, p, l, k, e, re, g, setze, schnitt, kerbe, kerben, kiefer, wolke, zeichen, hex, zufall, tiere, z } = G;
  const T = F.tinte;
  const TITEL = 'font-family="Skranji, \'Trebuchet MS\', sans-serif" font-weight="700"';

  /** Sechseck mit gerundeten Ecken */
  const hexRund = (r, rund = 9) => {
    const e6 = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 90); return [r * Math.cos(a), r * Math.sin(a)]; });
    let d = '';
    for (let i = 0; i < 6; i++) {
      const v = e6[(i + 5) % 6], c = e6[i], n = e6[(i + 1) % 6];
      const f = rund / r;
      const a = [c[0] + (v[0] - c[0]) * f, c[1] + (v[1] - c[1]) * f], b = [c[0] + (n[0] - c[0]) * f, c[1] + (n[1] - c[1]) * f];
      d += `${i ? 'L' : 'M'}${z(a[0])} ${z(a[1])}Q${z(c[0])} ${z(c[1])} ${z(b[0])} ${z(b[1])}`;
    }
    return d + 'Z';
  };

  /* ---------- Landschaften ---------- */
  const land = {
    hain: (v) => {
      let t = re(-100, -100, 200, 200, '#46985C') + p('M-100 -30C-60 -46 -20 -34 20 -44C56 -52 80 -40 100 -46L100 -100L-100 -100Z', '#62B06C') + p('M-100 34C-50 18 0 34 46 22C70 16 90 22 100 18L100 100L-100 100Z', F.hain[0]);
      t += kerben({ x: -90, y: -84, w: 180, h: 60, winkel: -0.1, abstand: 9, laenge: 15, farbe: '#8CCB86', seed: 70 + v, dichte: 0.5 }) + kerben({ x: -90, y: -10, w: 180, h: 110, winkel: 0.08, abstand: 11, laenge: 17, breite: 1.5, farbe: '#62B06C', seed: 72 + v, dichte: 0.55 });
      const b = v ? [[-34, -30, 44], [30, -36, 46], [0, -24, 58], [-62, -4, 60], [58, -6, 62], [-30, 6, 70], [30, 4, 66], [-74, 34, 46], [74, 34, 48]] : [[-20, -36, 42], [40, -30, 50], [12, -34, 46], [-50, -14, 60], [66, 0, 58], [-8, -6, 74], [34, 6, 60], [-68, 28, 60], [72, 40, 40], [-36, 10, 52]];
      for (const [x, y, h] of b) t += e(x + 5, y + 1, h * 0.2, h * 0.05, '#143D28', 'opacity=".4"') + kiefer(x, y, h, { seed: x + 90, breite: 0.5, grund: '#2A7549', stamm: '#3B2A1C' });
      t += setze(G.requisiten.scheibe(6.5, 2), -58, 62) + setze(G.requisiten.scheibe(6.5, 3), 60, 66);
      return t;
    },
    grube: (v) => {
      let t = re(-100, -100, 200, 200, '#A9683F') + p('M-100 -34C-60 -50 -24 -36 10 -46C50 -58 76 -42 100 -50L100 -100L-100 -100Z', '#93587D') + p('M-100 30C-54 16 -10 36 40 24C66 18 90 26 100 20L100 100L-100 100Z', F.moor[0]);
      t += kerben({ x: -90, y: -90, w: 180, h: 54, winkel: 0.05, abstand: 7, laenge: 9, breite: 1.7, farbe: '#D48FB4', seed: 80 + v, dichte: 0.75 }) + kerben({ x: -90, y: -34, w: 180, h: 130, winkel: 0, abstand: 11, laenge: 18, breite: 1.5, farbe: '#CB8F5F', seed: 82 + v, dichte: 0.45 }) + kerben({ x: -90, y: 30, w: 180, h: 70, winkel: 0, abstand: 12, laenge: 17, breite: 1.5, farbe: F.moor[1], seed: 84 + v, dichte: 0.6 });
      const pf = (x, y, w) => e(x, y, w, w * 0.3, '#6B3521') + e(x, y + 1.6, w * 0.94, w * 0.25, '#F6D3A6') + e(x - w * 0.24, y + 0.6, w * 0.4, w * 0.07, '#FFF6E2');
      t += v ? pf(-56, -20, 25) + pf(66, 44, 22) : pf(58, -16, 27) + pf(-66, 48, 21);
      const S = G.requisiten.sode;
      const stapel = (x, y, s) => { let q = e(33, 20, 50, 7, '#3B1B10', 'opacity=".5"'); q += setze(S(30, 14, 1), -12, 5) + setze(S(30, 14, 2), 20, 5) + setze(S(30, 14, 3), 52, 5) + setze(S(30, 14, 4), 4, -9.6) + setze(S(30, 14, 5), 36, -9.6) + setze(S(30, 14, 6), 20, -24); return setze(q, x, y, s); };
      t += v ? stapel(8, -20, 1.0) : stapel(-74, -20, 1.04);
      const K = G.requisiten.krug;
      t += v ? setze(K(), -72, 50, 0.6) + setze(K(), -54, 56, 0.44) : setze(K(), 70, 52, 0.6) + setze(K(), 53, 58, 0.44);
      return t;
    },
    halm: (v) => {
      let t = re(-100, -100, 200, 200, F.klippe[0]) + p('M-100 -28C-60 -44 -20 -30 20 -42C56 -52 80 -40 100 -44L100 -100L-100 -100Z', F.klippe[2]) + p('M-100 36C-50 22 0 38 46 26C70 20 90 26 100 22L100 100L-100 100Z', '#DD9F22');
      t += kerben({ x: -90, y: -90, w: 180, h: 60, winkel: -0.9, abstand: 10, laenge: 11, breite: 1.4, farbe: F.klippe[0], seed: 90 + v, dichte: 0.7 }) + kerben({ x: -90, y: -30, w: 180, h: 130, winkel: -1.05, abstand: 12, laenge: 13, breite: 1.7, farbe: F.klippe[2], seed: 92 + v, dichte: 0.65 }) + kerben({ x: -90, y: 0, w: 180, h: 100, winkel: -0.95, abstand: 17, laenge: 12, breite: 1.6, farbe: F.klippe[1], seed: 94 + v, dichte: 0.6 });
      const { ballen, garbe } = G.requisiten, sch = (x, y, w) => e(x, y, w, w * 0.2, '#8F5E17', 'opacity=".45"');
      const m = v ? -1 : 1;
      t += sch(-34 * m + 8, 2, 38) + setze(ballen(22), -34 * m, 2) + sch(38 * m + 6, -30, 26) + setze(ballen(14), 38 * m, -30) + setze(tiere.taucher(), -28 * m, -41, 0.3, 0, m < 0);
      return t + sch(44 * m, 10, 16) + setze(garbe(46), 44 * m, 10) + sch(-70 * m, 46, 15) + setze(garbe(42), -70 * m, 46) + sch(70 * m, 52, 13) + setze(garbe(36), 70 * m, 52);
    },
    wiese: (v) => {
      let t = re(-100, -100, 200, 200, '#7CC7AE') + p('M-100 -34C-60 -48 -20 -34 20 -46C56 -54 80 -42 100 -48V-100H-100Z', '#A9DCC0') + p('M-100 40C-50 26 0 42 46 30C70 24 90 30 100 26V100H-100Z', '#58B09D');
      t += kerben({ x: -90, y: -90, w: 180, h: 180, winkel: -1.2, abstand: 13, laenge: 10, breite: 1.5, farbe: '#C5EAD0', seed: 100 + v, dichte: 0.55 }) + kerben({ x: -90, y: 0, w: 180, h: 90, winkel: -1.15, abstand: 15, laenge: 11, breite: 1.5, farbe: '#3B9384', seed: 102 + v, dichte: 0.5 });
      const m = v ? -1 : 1, S = G.requisiten.schaf;
      const priel = 'M34 -100C10 -78 66 -66 62 -46C56 -28 40 -26 52 -6C62 10 88 8 100 20V-8C84 -14 74 -14 74 -24C80 -36 92 -46 86 -62C80 -76 52 -80 62 -100Z';
      t += `<g transform="scale(${m} 1)">${p(priel, F.sand[0], `stroke="${F.sand[0]}" stroke-width="7" stroke-linejoin="round"`)}${p(priel, F.lagune[0])}${p(kerbe(48, -84, 22, 0.7, 1.4) + kerbe(72, -52, 20, 1.9, 1.4) + kerbe(62, -14, 24, 0.6, 1.4), F.lagune[3])}</g>`;
      const sf = (x, y, s, o, f) => e(x, y, 36 * s, 6 * s, '#1F6F6C', 'opacity=".4"') + setze(S(o), x, y, s, 0, f);
      t += sf(-2 * m, -46, 0.5, { grast: true }, m < 0) + sf(-26 * m, 0, 0.8, {}, m < 0) + sf(-62 * m, 54, 0.46, { grast: true }, m > 0);
      for (const [x, y] of [[-74, -22], [66, 56], [74, 48], [-52, -62]]) t += l(`M${x * m} ${y}V${y - 8}`, '#2F7F70', 1.6) + k(x * m, y - 10, 3.6, '#C884C4');
      return t;
    },
    basalt: (v) => {
      let t = re(-100, -100, 200, 200, '#5E4BA8') + p('M-100 -40L-60 -62L-20 -44L24 -66L62 -46L100 -60L100 -100L-100 -100Z', '#8F7BD6') + p('M-100 26L-56 12L-10 30L36 14L72 28L100 16L100 100L-100 100Z', '#493889');
      t += kerben({ x: -90, y: -92, w: 180, h: 50, winkel: 0.5, abstand: 9, laenge: 13, breite: 1.6, farbe: '#BBAAEC', seed: 110 + v, dichte: 0.55 }) + kerben({ x: -90, y: -40, w: 180, h: 60, winkel: 0.35, abstand: 11, laenge: 16, breite: 1.7, farbe: '#8370CB', seed: 112 + v, dichte: 0.55 }) + kerben({ x: -90, y: 20, w: 180, h: 80, winkel: 0.2, abstand: 11, laenge: 16, breite: 1.7, farbe: '#6B57B8', seed: 114 + v, dichte: 0.6 });
      const s = v ? 1 : -1, S = G.requisiten.saeule, A = ['#8F86BF', '#5F558F', '#B9B2DB', '#ECE8F8'], B = ['#6A6199', '#443B70', '#8E86BC', '#CFC9E8'];
      const reihe = (y, l5) => l5.map(([x, h, q]) => setze(S(h, 24, q ? A : B), x * s, y)).join('');
      t += e(0, 6, 72, 10, '#2C2260', 'opacity=".55"') + reihe(-12, [[-43, 26, 1], [-21, 44, 0], [0, 62, 1], [21, 50, 0], [43, 34, 1]]) + reihe(-2, [[-54, 14, 0], [-32, 26, 1], [-10, 40, 0], [11, 32, 1], [32, 22, 0], [54, 12, 1]]) + reihe(6, [[-21, 12, 0], [0, 18, 1], [21, 9, 0]]);
      t += setze(S(12, 17, A), 66 * s, 56) + setze(S(18, 17, B), -66 * s, 54) + setze(S(7, 15, A), -52 * s, 61);
      return t;
    },
    geysir: (v) => {
      let t = re(-100, -100, 200, 200, '#ECD2AD') + p('M-100 -30C-60 -58 -30 -56 -4 -34C24 -60 62 -62 100 -36V-100H-100Z', '#F8E7C9') + p('M-100 -26C-60 -54 -30 -52 -4 -30C-30 -34 -64 -28 -100 -8ZM-4 -30C24 -56 62 -58 100 -32V-14C70 -34 32 -38 -4 -30Z', '#E2B68E') + p('M-100 44C-60 22 -20 30 10 46C40 28 74 26 100 38V100H-100Z', '#E2B68E') + p('M10 46C40 28 74 26 100 38V52C70 42 40 44 10 46Z', '#D09468');
      t += kerben({ x: -95, y: -95, w: 190, h: 190, winkel: 0.12, abstand: 13, laenge: 20, breite: 1.6, farbe: '#D9AB84', seed: 120 + v, dichte: 0.5 });
      // Felsnadeln und Walgerippe
      const nadel = (x, y, h, b) => p(`M${x - b} ${y}L${x - b * 0.6} ${y - h}L${x - b * 1.1} ${y - h - 6}H${x + b * 1.1}L${x + b * 0.6} ${y - h}L${x + b} ${y}Z`, '#B5694A') + p(`M${x + b * 0.1} ${y}L${x} ${y - h - 6}H${x + b * 1.1}L${x + b * 0.6} ${y - h}L${x + b} ${y}Z`, '#8E4A33');
      t += nadel(64, -16, 34, 9) + nadel(50, -10, 18, 7) + nadel(-76, 6, 18, 7);
      const kn = '#FBF4E2', kt = '#CDB48F';
      for (let i = 0; i < 6; i++) { const x = -34 + i * 12, h = 26 - Math.abs(i - 1.5) * 4; t += l(`M${x} -20C${x - 9} ${-22 - h} ${x + 9} ${-24 - h} ${x + 9} -14`, kt, 5) + l(`M${x} -21C${x - 9} ${-23 - h} ${x + 9} ${-25 - h} ${x + 9} -15`, kn, 3.4); }
      return t + p('M-70 -16C-72 -32 -52 -38 -42 -30C-36 -26 -36 -18 -40 -14C-50 -10 -62 -10 -70 -16Z', kn) + p('M-70 -16C-60 -14 -50 -16 -39 -20C-38 -17 -39 -15 -40 -14C-50 -10 -62 -10 -70 -16Z', kt) + k(-52, -25, 4, T);
    },
    meer: () => re(-100, -100, 200, 200, F.meer) + kerben({ x: -90, y: -90, w: 180, h: 180, winkel: 0, abstand: 17, laenge: 24, breite: 1.7, farbe: '#1B7480', seed: 130, dichte: 0.6 }),
  };

  /** fertiges Landfeld. art aus NH.LAND, v = Variante 0 oder 1 */
  const feld = (art, v = 0) => {
    const d = hexRund(95.5, 10);
    return p(hexRund(95.5, 10), T, 'opacity=".5" transform="translate(0 4.5)"') + schnitt(d, land[art](v)) + p(d, 'none', `stroke="${T}" stroke-opacity=".38" stroke-width="2.6"`);
  };

  /** Zahlenscheibe um (0,0), Radius 32 */
  const zahl = (n) => {
    const rot = n === 6 || n === 8, f = rot ? F.rot : T;
    const punkte = 6 - Math.abs(7 - n);
    let t = k(0, 2.6, 32.5, T, 'opacity=".45"') + k(0, 0, 32.5, T) + k(0, 0, 30, F.papier);
    t += `<text x="0" y="${n > 9 ? 9 : 9.6}" text-anchor="middle" ${TITEL} font-size="${n > 9 ? 35 : 39}" ${n > 9 ? 'letter-spacing="-1.5"' : ''} fill="${f}">${n}</text>`;
    for (let i = 0; i < punkte; i++) t += k((i - (punkte - 1) / 2) * 7.4, 18.6, 2.7, f);
    return t;
  };

  /** Hafenschild um (0,0), Radius 35 */
  const hafen = (art) => {
    const rand = k(0, 2.6, 35, T, 'opacity=".4"') + k(0, 0, 35, F.papier);
    if (art === 'alle') return rand + k(0, 0, 31.4, F.meerTief) + `<text x="0" y="11" text-anchor="middle" ${TITEL} font-size="31" letter-spacing="-.6" fill="${F.papier}">3:1</text>`;
    return rand + k(0, 0, 31.4, F[art][1]) + setze(zeichen[art](F.papier, F[art][1]), 0, -7.4, 1.42) + `<text x="0" y="24.6" text-anchor="middle" ${TITEL} font-size="18" fill="${F.papier}">2:1</text>`;
  };

  /* ---------- Spielfiguren ---------- */
  const steg = (crew, laenge = 60) => {
    const c = G.crews[crew], h = laenge / 2;
    let t = re(-h - 2.6, -10.6, laenge + 5.2, 21.2, T, 'rx="5"') + re(-h, -8, laenge, 16, c.farbe, 'rx="3"') + re(-h, 2.6, laenge, 5.4, c.tief, 'rx="2.4"');
    for (let i = 1; i < 7; i++) t += l(`M${z(-h + (laenge * i) / 7)} -7.4V7.4`, T, 1.7, 'opacity=".62"');
    return t + l(`M${-h + 3} -5.4H${h - 3}`, c.hell, 1.6, 'opacity=".9"');
  };
  /** kleines Fachwerkhaus, Fuß Mitte bei (0,0), Breite 24 */
  const fachwerk = (c, w = 11) => p(`M-10 0V${-w}L0 ${-w - 13}L10 ${-w}V0Z`, '#F3E8D0') + l(`M-9.4 0V${-w}M9.4 0V${-w}M-10 ${-w}H10M0 ${-w}V${-w - 11}M-9 ${-w}L-3 ${-w - 6}M9 ${-w}L3 ${-w - 6}`, '#4A2416', 1.7) + p(`M-14 ${-w + 1}L0 ${-w - 17}L0 ${-w - 11.5}L-10.6 ${-w + 2.6}Z`, c.farbe) + p(`M14 ${-w + 1}L0 ${-w - 17}L0 ${-w - 11.5}L10.6 ${-w + 2.6}Z`, c.tief) + p(`M-6 0V-7.4H-1V0Z`, '#4A2416') + re(2.4, -8, 4.6, 4.6, '#FFD968');
  /** Siedlung: drei Fachwerkhäuser hinter einem Flechtzaun */
  const haus = (crew) => {
    const c = G.crews[crew], um = 'M-31 15V-3L-19 -21L-11 -14L1 -34L13 -14L20 -20L32 -3V15Z';
    return e(2, 16, 32, 6, T, 'opacity=".3"') + p(um, T, `stroke="${T}" stroke-width="6" stroke-linejoin="round"`) + p('M-31 15V2H32V15Z', '#B98D5A') + setze(fachwerk(c, 13), 1, 5, 1.12) + setze(fachwerk(c, 9), -18, 11, 0.92) + setze(fachwerk(c, 9), 20, 11, 0.92) + p(Array.from({ length: 11 }, (_, i) => `M${-30 + i * 5.7} 15V9.4L${-28.2 + i * 5.7} 7.4L${-26.4 + i * 5.7} 9.4V15Z`).join(''), '#6B3F22');
  };
  /** Stadt: Mauerring mit Tor und Türmen, dahinter Häuser und die Halle mit Laterne */
  const turm = (crew) => {
    const c = G.crews[crew], S = '#CBD2CB', D = '#8F9C98';
    const um = 'M-31 16V-20L-24 -36L-17 -22L-9 -36V-44L0 -66L9 -44V-36L17 -22L24 -36L31 -20V16Z';
    const wehr = (x, h) => re(x - 6, -h, 12, h + 14, S) + re(x + 1.4, -h, 4.6, h + 14, D) + p(`M${x - 8.4} ${-h}L${x} ${-h - 16}L${x + 8.4} ${-h}Z`, c.farbe) + p(`M${x} ${-h - 16}L${x + 8.4} ${-h}H${x + 1.6}Z`, c.tief) + re(x - 1.4, -h + 5, 2.8, 6, T);
    return e(3, 17, 34, 6, T, 'opacity=".3"') + p(um, T, `stroke="${T}" stroke-width="6" stroke-linejoin="round"`) +
      re(-8, -38, 16, 40, '#F3E8D0') + p('M-10.6 -36L-6 -44H6L10.6 -36Z', c.tief) + re(-4, -53, 8, 9, '#FFE27A') + p('M-1 -53h2v9h-2Z', T) + p('M-6.6 -52.6L0 -66L6.6 -52.6Z', c.farbe) + re(-5, -32, 3, 8, '#FFD968') + re(2, -32, 3, 8, '#FFD968') +
      setze(fachwerk(c, 11), -13, 1, 0.8) + setze(fachwerk(c, 11), 13, 1, 0.8) + p('M-28 15V-3H-23V-6H-18V-3H-13V-6H-8V-3H8V-6H13V-3H18V-6H23V-3H28V15Z', S) + p(kerbe(-19, 3, 7, 0, 0.9) + kerbe(-16, 9, 7, 0, 0.9) + kerbe(12, 4, 7, 0, 0.9) + kerbe(15, 10, 6, 0, 0.9), D) + re(-8.6, -9, 17.2, 24, S) + p('M-8.6 -9V-12.6H-4.4V-9H-2V-12.6H2V-9H4.4V-12.6H8.6V-9Z', S) + p('M-5 15V4A5 5 0 0 1 5 4V15Z', '#4A2416') + wehr(-25, 18) + wehr(25, 18);
  };

  /** Wappen der Distelbande: Distel auf Giftgrün, um (0,0), Höhe rund 44 */
  const distelwappen = () => p('M-18 -20Q0 -26 18 -20V2C17 13 8 20 0 24C-8 20 -17 13 -18 2Z', T) + p('M-15 -17.6Q0 -22.6 15 -17.6V2C14 11 7 17 0 20.4C-7 17 -14 11 -15 2Z', '#A5C22F') + l('M0 14V2M0 11C-4 11 -8 8 -9 4M0 11C4 11 8 8 9 4', '#33491A', 2) + e(0, -1, 5.4, 5, '#4D6B24') + p('M-5 -4L-9.6 -15L-4.6 -11.6L-3 -17L0 -12L3 -17L4.6 -11.6L9.6 -15L5 -4Z', '#B04FA0');
  /** Ritter von vorn, Fuß bei (0,0), Höhe rund 78 */
  const ritter = (helm, links = '', rechts = '') => {
    const S = '#3F4D57', L = '#8D9CA4', N = '#A5C22F';
    let q = p('M-13 0V-22H-2V0ZM2 0V-22H13V0Z', S) + p('M-16 0V-5H-1V0ZM1 0V-5H16V0Z', T) + p('M-18 -48C-10 -53 10 -53 18 -48L14 -24H-14Z', S) + p('M-9 -50H9L12 -14L5 -18L0 -13L-5 -18L-12 -14Z', N) + re(-15, -29, 30, 4, '#4A2416') + setze(distelwappen(), 0, -38, 0.36) + e(-19, -46, 8, 6.6, L) + e(19, -46, 8, 6.6, L) + p('M-24 -50L-31 -57L-19 -52ZM24 -50L31 -57L19 -52Z', L);
    if (helm === 'schnabel') q += p('M-4 -76C2 -92 20 -90 24 -74C17 -80 10 -78 4 -72Z', '#B04FA0') + p('M-11 -53C-14 -70 -8 -77 0 -77C8 -77 14 -70 11 -53L0 -47Z', L) + p('M-11 -61L0 -45L11 -61L0 -65Z', S) + re(-9.6, -68, 19.2, 3, T);
    else if (helm === 'topf') q += p('M-10 -70L-24 -83L-13 -79L-5 -74ZM10 -70L24 -83L13 -79L5 -74Z', F.papier) + p('M-11 -52L-12 -72L0 -78L12 -72L11 -52Z', S) + re(-9.6, -67, 19.2, 3, T) + re(-1.6, -75, 3.2, 23, F.messing);
    else q += p('M-9 -66H9V-56C6 -48 -6 -48 -9 -56Z', '#D9A27C') + p('M-9 -59C-4 -62 4 -62 9 -59C9 -46 -9 -46 -9 -59Z', '#4A2416') + p('M-19 -64C-8 -69 -10 -78 0 -78C10 -78 8 -69 19 -64Z', L) + re(-19, -65.4, 38, 3.2, S);
    return q + links + rechts;
  };
  /** Die Raubritter als Bande, um (0,0), Breite rund 170 */
  const nebel = () => {
    const st = '#DFE7E8', holz = '#8C5A32';
    const schwert = p('M-2.6 0L-3.6 -52L0 -60L3.6 -52L2.6 0Z', st) + p('M0 0V-60L3.6 -52L2.6 0Z', '#8D9CA4') + re(-9, -1, 18, 4, F.messing) + re(-2, 3, 4, 10, '#4A2416');
    const barte = re(-2, -66, 4, 98, holz) + p('M0 -92L4 -66H-4Z', st) + p('M1 -66C12 -68 20 -60 21 -50C14 -52 8 -50 1 -48Z', st) + p('M-1 -62L-13 -54L-1 -52Z', '#8D9CA4');
    const stern = re(-2.4, -26, 4.8, 40, '#4A2416') + p(Array.from({ length: 8 }, (_, i) => { const a = i * 0.785; return `M${z(Math.cos(a - 0.3) * 8)} ${z(-34 + Math.sin(a - 0.3) * 8)}L${z(Math.cos(a) * 16)} ${z(-34 + Math.sin(a) * 16)}L${z(Math.cos(a + 0.3) * 8)} ${z(-34 + Math.sin(a + 0.3) * 8)}Z`; }).join(''), st) + k(0, -34, 9.4, '#8D9CA4');
    return e(0, 42, 84, 13, T, 'opacity=".4"') + `<g class="nebel-hinten">${re(-8, -72, 4, 100, '#4A2416') + p('M-34 -70H22V-22L8 -32L-6 -20L-20 -32L-34 -22Z', T) + p('M-31 -67H19V-28L8 -36L-6 -24L-20 -36L-31 -28Z', '#A5C22F') + setze(distelwappen(), -6, -50, 0.62)}</g>` +
      setze(ritter('topf', setze(stern, -26, -28, 1, -24), ''), -46, 40, 0.92) + setze(ritter('hut', '', setze(barte, 27, -30, 1, 5)), 46, 40, 0.92) + setze(ritter('schnabel', '', setze(schwert, 30, -32, 1, 20)), 0, 47, 1.06) + setze(distelwappen(), -23, 22, 0.86, -5);
  };

  /** Würfel, Kantenlänge 60 */
  const wuerfel = (n, rot = false) => {
    const f = rot ? F.rot : F.papier, a = rot ? F.papier : T, o = [];
    const q = 15.5;
    if (n % 2) o.push([0, 0]);
    if (n > 1) o.push([-q, -q], [q, q]);
    if (n > 3) o.push([q, -q], [-q, q]);
    if (n === 6) o.push([-q, 0], [q, 0]);
    return re(-30, -27, 60, 60, T, 'rx="13" opacity=".35"') + re(-30, -30, 60, 60, T, 'rx="13"') + re(-27.4, -27.4, 54.8, 54.8, f, 'rx="11"') + p('M-27.4 14C-10 20 12 20 27.4 14V16.4Q27.4 27.4 16.4 27.4H-16.4Q-27.4 27.4 -27.4 16.4Z', rot ? F.rotTief : '#DDE3DB') + o.map(([x, y]) => k(x, y, 5.7, a)).join('');
  };

  G.hexRund = hexRund;
  G.feld = feld;
  G.zahl = zahl;
  G.hafen = hafen;
  G.figur = { steg, huette: haus, turm };
  G.nebel = nebel;
  G.distelwappen = distelwappen;
  G.wuerfel = wuerfel;
})();
