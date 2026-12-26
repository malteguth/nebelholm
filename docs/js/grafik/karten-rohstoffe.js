/* Nebelholm – Bilder der fünf Rohstoffkarten
   Jede Szene füllt die Fläche x 11..289, y 11..350 einer Karte (300 x 420).
   Bildidee: auf jeder Karte ist genau ein Gegenstand rot, nämlich das Werkzeug der Ernte. */
(() => {
  const NH = globalThis.NH;
  const { F, p, l, k, e, re, g, setze, schnitt, verlauf, kerbe, kerben, strahlen, welle, huegel, kiefer, wolke, moewe, boot, zufall, tiere, z } = NH.g;
  const T = F.tinte;

  /* ---------- kleine Requisiten ---------- */
  const scheibe = (r, s = 1) => {
    const q = zufall(s * 41 + 5);
    let t = k(0, 0, r, '#5A2D1C') + k(0, 0, r * 0.88, '#EFC993') + k(r * 0.05, r * 0.04, r * 0.66, 'none', `stroke="#C98F56" stroke-width="${r * 0.07}"`) + k(r * 0.03, 0, r * 0.42, 'none', `stroke="#C98F56" stroke-width="${r * 0.07}"`) + k(0, 0, r * 0.16, '#B9764D');
    let d = '';
    for (let i = 0; i < 3; i++) d += kerbe(0, 0, r * 0.8, q() * 6.28, r * 0.035);
    return t + p(d, '#A8693E');
  };
  const stamm = (x, y, r, dx, dy) =>
    l(`M${x} ${y}L${x + dx} ${y + dy}`, '#4A2416', r * 2 + 1.4) + l(`M${x} ${y}L${x + dx} ${y + dy}`, '#5F3120', r * 2 - 1) + l(`M${x + 1} ${y - r * 0.5}L${x + dx} ${y + dy - r * 0.5}`, '#8C4C2E', r * 0.62) +
    p([0.15, 0.42, 0.7].map((u, i) => kerbe(x + dx * u, y + dy * u - r * (i % 2 ? 0.62 : 0.3), r * 1.2, Math.atan2(dy, dx), 1)).join(''), '#C98F56') +
    p([0.2, 0.55].map((u) => kerbe(x + dx * u, y + dy * u + r * 0.35, r * 1.3, Math.atan2(dy, dx), 1)).join(''), '#3B1B10');
  const axt = () =>
    p('M-3 0C-4 -30 -2 -60 4 -92L10 -91C5 -60 4 -30 5 0Z', F.rot) + p('M2 0C2 -30 4 -62 8.4 -91.4L10 -91C5 -60 4 -30 5 0Z', F.rotTief) +
    p('M-2 -94L18 -96L18 -80L-1 -78C-8 -74 -16 -70 -26 -69C-29 -80 -28 -92 -24 -102C-16 -98 -8 -95 -2 -94Z', '#8FA6AB') + p('M-24 -102C-28 -92 -29 -80 -26 -69L-19 -71C-22 -80 -21 -90 -18 -99.4Z', F.papier) + p('M18 -96L18 -80L6 -79L6 -95Z', '#43616B');
  const spaten = () =>
    re(-3, -96, 6, 70, F.rot, 'rx="2"') + re(0.4, -96, 2.6, 70, F.rotTief) + p('M-13 -106C-13 -112 13 -112 13 -106L13 -100C13 -95 3 -95 3 -92L-3 -92C-3 -95 -13 -95 -13 -100Z', F.rot) + re(-8, -105, 16, 5, '#FBE7C2', 'rx="2.4"') +
    p('M-14 -30L14 -30L12.6 4C8 11 -8 11 -12.6 4Z', '#8FA6AB') + p('M2 -30L14 -30L12.6 4C10 8 6 9.6 2 9.8Z', '#43616B') + l('M-9 -25L-8 1', F.papier, 1.8) + re(-4.4, -36, 8.8, 9, '#43616B', 'rx="1.6"');
  const sode = (w = 40, h = 17, s = 1) => {
    const q = zufall(s * 17 + 3);
    let d = '', h2 = '';
    for (let i = 0; i < 5; i++) d += kerbe(4 + q() * w * 0.55, 3 + q() * (h - 6), 8 + q() * 12, (q() - 0.5) * 0.12, 1);
    for (let i = 0; i < 3; i++) h2 += kerbe(3 + q() * w * 0.4, 1.8 + q() * 2, 10 + q() * 10, 0, 0.9);
    return p(`M0 2Q0 0 3 0L${w - 2} 1Q${w} 1 ${w} 3L${w - 0.6} ${h - 2}Q${w - 0.6} ${h} ${w - 3} ${h}L2 ${h - 0.6}Q0 ${h - 0.6} 0 ${h - 3}Z`, '#A2623B') + p(`M0 ${h * 0.62}L${w} ${h * 0.66}L${w - 0.6} ${h - 2}Q${w - 0.6} ${h} ${w - 3} ${h}L2 ${h - 0.6}Q0 ${h - 0.6} 0 ${h - 3}Z`, '#7D4428') + p(d, '#6A351E') + p(h2, '#E2AC78') + p(`M0 2Q0 0 3 0L${w - 2} 1Q${w} 1 ${w} 3L${w} 4.4L0 3.4Z`, '#C9885A');
  };
  const wollgras = (x, y, h, neig = 0, s = 1) =>
    l(`M${x} ${y}Q${x + neig * 0.3} ${y - h * 0.6} ${x + neig} ${y - h}`, '#6F7A35', 1.8) +
    setze(p('M0 4C-7 5 -10 -1 -7 -7C-5 -12 4 -13 7 -8C10 -3 7 4 0 4Z', F.papier) + p('M2 4C7 3 9 -3 7 -8C5 -11 2 -12 0 -11.6C4 -7 4 -1 2 4Z', '#DCD2C0') + p(kerbe(-3, -6, 7, 1.3, 0.7) + kerbe(0, -7, 8, 1.5, 0.7), '#C6B79E'), x + neig, y - h, s, neig * 0.6);
  const feder = ({ farbe = F.papier, tief = '#D5DED6', kiel = '#A9884C' } = {}) =>
    p('M0 0C-10 -8 -13 -24 -5 -40C-1 -46 5 -48 8 -46C12 -32 11 -12 0 0Z', farbe) + p('M0 0C8 -10 11 -28 8 -46C6 -34 4 -18 0 0Z', tief) + p('M-9 -13L-3 -13L-9.6 -18ZM-10 -25L-4 -24L-9.4 -30Z', tief) + l('M-1.4 7C-1 -8 2 -26 7 -44', kiel, 1.3);
  const hering = ({ ruecken = '#1C5E7D', seite = '#DCEBE6', bauch = F.papier, flosse = '#124A63' } = {}) => {
    const koerper = 'M-50 0C-38 -15 -8 -20 18 -9C28 -5 34 -2 40 0C34 3 28 6 18 9C-8 19 -38 14 -50 0Z';
    return p('M34 0L58 -15C54 -5 54 5 58 15Z', flosse) + p('M-8 -15C0 -24 10 -24 16 -20L12 -9Z', flosse) + p('M-2 13L10 21L14 9Z', flosse) + p(koerper, seite) +
      schnitt(koerper, p('M-52 0C-38 -10 -4 -8 44 -1L44 -24L-52 -24Z', ruecken) + p('M-52 3C-34 12 0 14 44 1L44 24L-52 24Z', bauch) + p(kerbe(-24, -11, 20, 0.05, 1) + kerbe(-2, -9, 20, 0.2, 1) + kerbe(-30, -7, 14, 0, 0.8), '#6FB3C4') +
        p([-20, -8, 4, 16].map((x, i) => kerbe(x, -2 + i * 0.4, 8, 1.25, 0.9)).join('') + [-14, -2, 10].map((x) => kerbe(x, 2, 7, 1.25, 0.8)).join(''), '#8DB4B8')) +
      l('M-30 -8C-26 -3 -26 3 -30 9', '#6C98A0', 1.4) + k(-39, -2.6, 3.6, F.papier) + k(-39.4, -2.6, 2.2, T) + l('M-49 1C-46 3 -43 3.6 -41 3', T, 1.2);
  };
  /** Kristall: Fuß (0,0), Höhe h, Breite b, Spitze leicht versetzt */
  const kristall = (h, b, v = 0.1, pal = F.kluft) => {
    const s = h * 0.24;
    const sx = b * v;
    return p(`M${-b / 2} 0L${-b / 2 - b * 0.06} ${-h + s}L${sx} ${-h}L${b / 2 + b * 0.05} ${-h + s * 1.25}L${b / 2} 0Z`, pal[0]) +
      p(`M${-b / 2} 0L${-b / 2 - b * 0.06} ${-h + s}L${-b * 0.16} ${-h + s * 1.5}L${-b * 0.14} 0Z`, pal[2]) +
      p(`M${b / 2} 0L${b / 2 + b * 0.05} ${-h + s * 1.25}L${b * 0.2} ${-h + s * 1.5}L${b * 0.2} 0Z`, pal[1]) +
      p(`M${-b / 2 - b * 0.06} ${-h + s}L${sx} ${-h}L${-b * 0.16} ${-h + s * 1.5}Z`, '#FFFFFF') + p(`M${sx} ${-h}L${b * 0.2} ${-h + s * 1.5}L${-b * 0.16} ${-h + s * 1.5}Z`, pal[3]) + p(`M${sx} ${-h}L${b / 2 + b * 0.05} ${-h + s * 1.25}L${b * 0.2} ${-h + s * 1.5}Z`, pal[2]) +
      p(kerbe(-b * 0.32, -h * 0.62, h * 0.3, 1.57, b * 0.03) + kerbe(0, -h * 0.55, h * 0.36, 1.57, b * 0.025), F.papier, 'opacity=".75"') + p(kerbe(b * 0.34, -h * 0.5, h * 0.34, 1.57, b * 0.025), '#2C2260', 'opacity=".5"');
  };
  const funkeln = (x, y, r, farbe = '#FFFFFF') => p(`M${x} ${y - r}Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y}Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r}Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y}Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r}Z`, farbe);
  /** Basaltsäule: Fuß (0,0), Höhe h, Breite b, sechseckige Deckfläche */
  const saeule = (h, b, pal = F.kluft) => {
    const d = b * 0.2;
    return p(`M${z(-b / 2)} 0V${z(-h)}L${z(-b / 4)} ${z(-h + d)}V${z(d * 0.6)}Z`, pal[2]) + p(`M${z(-b / 4)} ${z(d * 0.6)}V${z(-h + d)}H${z(b / 4)}V${z(d * 0.6)}Z`, pal[0]) + p(`M${z(b / 4)} ${z(d * 0.6)}V${z(-h + d)}L${z(b / 2)} ${z(-h)}V0Z`, pal[1]) +
      p(`M${z(-b / 2)} ${z(-h)}L${z(-b / 4)} ${z(-h - d)}H${z(b / 4)}L${z(b / 2)} ${z(-h)}L${z(b / 4)} ${z(-h + d)}H${z(-b / 4)}Z`, pal[3]) +
      p([0.34, 0.68].map((u) => kerbe(-b * 0.25, -h * u, b * 0.5, 0.06, b * 0.03) + kerbe(b * 0.26, -h * (u + 0.1), b * 0.22, -0.3, b * 0.03)).join(''), '#2C2260', 'opacity=".55"');
  };
  /** Schaf von der Seite, Füße bei y = 0, Breite rund 90, Blick nach links */
  const schaf = ({ grast = false } = {}) => {
    const beine = re(-22, -16, 6, 16, T, 'rx="2"') + re(-11, -14, 6, 14, '#24474F', 'rx="2"') + re(14, -16, 6, 16, T, 'rx="2"') + re(24, -14, 6, 14, '#24474F', 'rx="2"');
    const wolle = 'M-28 -18C-38 -22 -38 -36 -29 -39C-31 -51 -16 -57 -9 -51C-4 -61 12 -61 17 -52C27 -57 39 -49 36 -39C45 -34 43 -21 34 -18C29 -9 17 -10 12 -14C4 -8 -8 -8 -13 -14C-18 -9 -26 -11 -28 -18Z';
    const kopf = p('M4 -14C-6 -16 -17 -10 -20 0C-21 6 -14 9 -8 7C2 5 9 -2 9 -8Z', '#24474F') + p('M4 -14C-4 -16 -10 -12 -13 -8C-6 -8 2 -8 9 -8Z', F.papier) + p('M5 -8C13 -10 18 -6 19 -1C12 1 6 -1 5 -8Z', T) + k(-7, -3, 1.9, F.papier) + k(-7.4, -3, 1, T);
    return beine + p(wolle, F.papier) + schnitt(wolle, p('M-40 -20C-20 -14 16 -14 46 -34V0H-40Z', '#D3E0DA')) + l('M-17 -40C-12 -46 -6 -44 -5 -38M5 -44C10 -50 17 -47 17 -41M20 -30C25 -35 31 -32 31 -27M-6 -26C-1 -31 5 -29 6 -23M-24 -29C-20 -33 -15 -31 -14 -26', '#A5BDB8', 2) + setze(kopf, grast ? -31 : -29, grast ? -12 : -38, 1, grast ? -28 : 0);
  };
  /** Rundballen aus Stroh, Mitte unten bei (0,0), Radius r */
  const ballen = (r) => {
    let t = p(`M0 0H${z(r * 1.15)}A${z(r * 0.62)} ${r} 0 0 0 ${z(r * 1.15)} ${-2 * r}H0Z`, F.klippe[1]) + p(Array.from({ length: 6 }, (_, i) => kerbe(r * 0.5, -r * (0.25 + i * 0.3), r * 1.05, 0, r * 0.03)).join(''), F.klippe[2]);
    t += e(0, -r, r * 0.86, r, F.klippe[1]) + e(0, -r, r * 0.78, r * 0.91, F.klippe[2]);
    for (const u of [0.72, 0.5, 0.28]) t += e(0, -r, r * u * 0.86, r * u, 'none', `stroke="${F.klippe[1]}" stroke-width="${z(r * 0.06)}"`);
    return t + k(0, -r, r * 0.09, F.klippe[1]);
  };
  /** aufgestellte Garbe, Fuß (0,0), Höhe h */
  const garbe = (h) => setze(p('M-5 -44L-22 -92L-14 -88L-12 -99L-5 -90L0 -102L5 -90L12 -99L14 -88L22 -92L5 -44L19 0H-19Z', F.klippe[2]) + p('M2 -44L10 -90L12 -99L14 -88L22 -92L5 -44L19 0H6Z', F.klippe[1]) + l('M-3 -50L-12 -86M0 -50V-92M-4 -34L-11 -4M0 -34V-4', '#A66D0C', 1.8) + re(-8, -48, 16, 8, '#8C4C2E', 'rx="3"'), 0, 0, h / 100);
  const gabel = () => re(-3, -76, 6, 78, F.rot, 'rx="2.6"') + re(0.6, -76, 2.4, 78, F.rotTief) + l('M0 -76V-112M-14 -110V-92C-14 -80 14 -80 14 -92V-110', '#43616B', 4.4) + l('M-15 -110V-92', '#8FA6AB', 1.6);
  const schere = () => l('M-3 -30C-24 -22 -24 4 -8 6C2 7 4 -6 2 -30M3 -30C24 -22 24 4 8 6C-2 7 -4 -6 -2 -30', F.rot, 6) + p('M-8 -28L-3 -84L4 -30Z', '#8FA6AB') + p('M8 -28L3 -84L-3 -30Z', '#43616B') + l('M-5 -32L-3 -76', F.papier, 1.4);
  const krug = () => p('M-9 -46H9L7 -38C22 -30 22 -8 10 0H-10C-22 -8 -22 -30 -7 -38Z', '#B9764D') + p('M3 -46H9L7 -38C22 -30 22 -8 10 0H1C12 -10 12 -28 1 -38Z', '#7D4428') + l('M-15 -24C-6 -20 8 -20 16 -24', '#FBE7C2', 2.4) + e(0, -46, 9, 2.6, '#5A2D1C');
  const hacke = () =>
    p('M-3 0C-4 -34 -3 -70 0 -100L7 -100C4 -70 3 -34 4 0Z', F.rot) + p('M1.4 0C1 -34 2 -70 4.4 -100L7 -100C4 -70 3 -34 4 0Z', F.rotTief) +
    p('M-44 -84C-30 -102 -10 -110 4 -109C22 -108 38 -100 50 -84C36 -94 20 -98 4 -97.6C-12 -97 -28 -94 -44 -84Z', '#8FA6AB') + p('M4 -109C22 -108 38 -100 50 -84C36 -94 20 -98 4 -97.6Z', '#43616B') + p(kerbe(-32, -96, 28, -0.36, 1.2), F.papier) + re(-3, -111, 12, 16, '#43616B', 'rx="2"');

  /* ---------- Szenen ---------- */
  const holz = () => {
    const h = verlauf('#FCE7A6', '#D7EBB4');
    let t = h.def + re(8, 8, 284, 350, h.url);
    t += strahlen({ x: 98, y: 86, von: 38, bis: 190, n: 38, farbe: '#FFF8DC', breite: 3, seed: 4 }) + k(98, 86, 29, '#FFF8DC');
    t += p(huegel([[8, 196], [64, 158], [126, 184], [196, 146], [292, 178]], 360), '#B5D8A0');
    for (const [x, y, s] of [[150, 178, 30], [166, 170, 36], [183, 162, 34], [198, 156, 40], [216, 158, 34], [232, 164, 30], [40, 176, 32], [56, 168, 30]]) t += kiefer(x, y, s, { grund: '#7FBC82', schatten: '#5FA36D', licht: '#A5D29A', stamm: '#5FA36D', etagen: 3, seed: x });
    t += p(huegel([[8, 232], [70, 206], [150, 226], [230, 196], [292, 210]], 360), '#62B06C') + kerben({ x: 12, y: 206, w: 276, h: 60, winkel: -0.12, abstand: 8, laenge: 16, farbe: '#8CCB86', seed: 9, dichte: 0.6 });
    for (const [x, y, s] of [[86, 226, 58], [108, 228, 70], [130, 232, 54], [176, 226, 60], [200, 216, 74], [222, 214, 56]]) t += kiefer(x, y, s, { grund: '#3F9259', schatten: '#286B44', licht: '#83C47C', stamm: '#3B2A1C', etagen: 4, seed: x });
    t += p(huegel([[8, 262], [90, 250], [180, 262], [292, 244]], 360), F.hain[0]) + kerben({ x: 8, y: 252, w: 284, h: 100, winkel: 0.04, abstand: 8, laenge: 20, farbe: F.hain[2], seed: 12, dichte: 0.55 }) + kerben({ x: 8, y: 270, w: 284, h: 90, winkel: 0.04, abstand: 11, laenge: 18, farbe: F.hain[1], seed: 15, dichte: 0.7 });
    t += kiefer(238, 300, 150, { etagen: 5, seed: 5 }) + kiefer(26, 372, 326, { etagen: 7, seed: 3, breite: 0.33, stamm: '#1B5537' }) + kiefer(280, 380, 356, { etagen: 7, seed: 8, breite: 0.34, grund: '#256B43', schatten: '#164A2E', stamm: '#164A2E' });
    t += e(158, 344, 104, 9, '#123D27', 'opacity=".55"');
    const r = 19;
    const stapel = [[205, 326], [167, 326], [129, 326], [91, 326], [186, 293], [148, 293], [110, 293], [167, 260], [129, 260]];
    t += stapel.map(([x, y]) => stamm(x, y, r, 50, -26)).join('') + stapel.map(([x, y], i) => setze(scheibe(r, i + 1), x, y)).join('');
    t += setze(axt(), 58, 344, 1.12, 13);
    t += l('M40 344L44 332M50 346L52 336M66 346L69 333M246 344L250 331M256 346L257 336', F.hain[2], 2.6);
    return t;
  };

  const lehm = () => {
    const h = verlauf('#F6B98C', '#FCE9C4');
    let t = h.def + re(8, 8, 284, 350, h.url);
    t += strahlen({ x: 200, y: 122, von: 36, bis: 190, n: 36, farbe: '#FFF3D6', breite: 2.8, seed: 7 }) + k(200, 122, 27, '#FFF3D6');
    t += wolke(34, 72, 92, '#FBD9B8', { seed: 3, linie: '#EDB891' }) + wolke(196, 58, 66, '#FBD9B8', { seed: 5, linie: '#EDB891', hoehe: 0.22 });
    t += p(huegel([[8, 172], [72, 142], [140, 162], [220, 138], [292, 160]], 360), '#C08DA6');
    t += p(huegel([[8, 190], [90, 170], [180, 188], [292, 166]], 360), '#93587D') + kerben({ x: 8, y: 172, w: 284, h: 40, winkel: 0.05, abstand: 6, laenge: 9, breite: 1.5, farbe: '#D48FB4', seed: 21, dichte: 0.75 });
    t += p(huegel([[8, 206], [100, 200], [200, 208], [292, 198]], 360), '#A9683F') + kerben({ x: 8, y: 204, w: 284, h: 56, winkel: 0, abstand: 7, laenge: 18, farbe: '#D09A63', seed: 22, dichte: 0.6 });
    t += e(212, 222, 46, 6.5, '#FCE9C4') + e(224, 221, 20, 2.6, '#FFF9EA') + e(96, 232, 40, 5.4, '#FCE9C4') + e(84, 231, 16, 2.2, '#FFF9EA') + e(262, 242, 34, 4.6, '#F6C79C');
    t += p('M8 262C60 246 110 252 150 262C200 274 250 262 292 254L292 360L8 360Z', '#5A2D1C') + p('M8 262C60 246 110 252 150 262C200 274 250 262 292 254L292 264C250 272 200 284 150 272C110 262 60 256 8 272Z', '#8A9040') +
      kerben({ x: 8, y: 280, w: 284, h: 84, winkel: 0.02, abstand: 8, laenge: 24, breite: 1.6, farbe: '#8C4C2E', seed: 31, dichte: 0.8 }) + kerben({ x: 8, y: 280, w: 284, h: 84, winkel: 0.02, abstand: 12, laenge: 20, breite: 1.4, farbe: '#3B1B10', seed: 33, dichte: 0.6 });
    t += l('M24 260L20 248M30 258L31 245M62 253L58 242M68 253L70 240M246 264L243 252M252 262L254 250M278 258L276 247', '#8A9040', 2.4);
    t += setze(spaten(), 232, 300, 1.22, 9);
    const w = 47, hh = 19;
    const reihe = (n, x, y, s) => { let q = ''; for (let i = 0; i < n; i++) q += setze(sode(w - 3, hh, s + i), x + i * w, y, 1, i % 2 ? 1 : -1.4); return q; };
    t += e(116, 340, 92, 8, '#2A130A', 'opacity=".6"');
    t += reihe(3, 46, 318, 1) + reihe(3, 40, 297, 5) + reihe(2, 70, 276, 9) + reihe(2, 64, 255, 13) + setze(sode(w - 3, hh, 17), 92, 233, 1, -3);
t += setze(krug(), 34, 350, 1.1) + setze(krug(), 268, 352, 0.86);
    t += moewe(108, 104, 0.62, '#5A2D1C', -8) + moewe(134, 92, 0.44, '#5A2D1C', 6);
    return t;
  };

  const stroh = () => {
    const h = verlauf('#A9DEE2', '#EAF6E4');
    let t = h.def + re(8, 8, 284, 350, h.url);
    t += wolke(18, 88, 96, F.papier, { seed: 4, linie: '#BFE0DD' }) + wolke(214, 60, 84, F.papier, { seed: 8, linie: '#BFE0DD', hoehe: 0.24 });
    t += re(8, 150, 284, 100, F.meerHell) + kerben({ x: 8, y: 152, w: 284, h: 82, winkel: 0, abstand: 6, laenge: 22, farbe: '#8FD0CE', seed: 41, dichte: 0.6 });
    t += p('M8 118L30 112L52 118L62 112L78 124L84 168L8 172Z', '#C98B2B') + p('M52 118L62 112L78 124L84 168L58 170Z', '#8F5E17') + p('M8 118L30 112L52 118L62 112L78 124L74 128L52 124L30 119L8 125Z', '#8DBB5A') + p(kerbe(16, 130, 26, 1.5, 1.6) + kerbe(30, 128, 34, 1.5, 1.6) + kerbe(42, 130, 28, 1.6, 1.6), '#EFC36A') + k(24, 139, 1.8, F.papier) + k(36, 146, 1.8, F.papier) + k(45, 137, 1.8, F.papier) + k(20, 154, 1.8, F.papier) + k(33, 158, 1.6, F.papier);
    t += moewe(96, 112, 0.6, F.papier, -10) + moewe(118, 128, 0.42, F.papier, 8) + moewe(262, 112, 0.5, F.papier, 5);
    t += p(huegel([[8, 236], [80, 214], [170, 232], [292, 200]], 360), F.klippe[2]) + kerben({ x: 8, y: 212, w: 284, h: 60, winkel: -0.9, abstand: 9, laenge: 13, farbe: F.klippe[0], seed: 44, dichte: 0.8 });
    t += p(huegel([[8, 274], [100, 262], [200, 276], [292, 256]], 360), F.klippe[0]) + kerben({ x: 8, y: 268, w: 284, h: 90, winkel: -1.1, abstand: 10, laenge: 17, breite: 1.7, farbe: F.klippe[2], seed: 47, dichte: 0.85 }) + kerben({ x: 8, y: 280, w: 284, h: 80, winkel: -1.0, abstand: 14, laenge: 14, breite: 1.6, farbe: F.klippe[1], seed: 49, dichte: 0.7 });
    for (const [x, y, q] of [[120, 250, 13], [160, 246, 12], [226, 240, 14], [264, 238, 11]]) t += e(x + 6, y, q * 1.6, 3, '#8F5E17', 'opacity=".4"') + setze(ballen(q), x, y);
    t += e(48, 294, 24, 5, '#8F5E17', 'opacity=".45"') + setze(garbe(78), 48, 294) + e(256, 296, 24, 5, '#8F5E17', 'opacity=".45"') + setze(garbe(84), 256, 296);
    t += e(150, 344, 96, 10, '#8F5E17', 'opacity=".5"') + setze(ballen(46), 126, 344) + setze(tiere.taucher(), 142, 254, 0.72);
    return t + setze(gabel(), 226, 348, 1.24, 12) + p(Array.from({ length: 16 }, (_, i) => kerbe(18 + i * 17, 346 + (i % 3) * 3, 15, ((i % 5) - 2) * 0.25, 1.6)).join(''), F.klippe[3]);
  };

  const schafe = () => {
    const h = verlauf('#FBE6C4', '#D9F0E4');
    let t = h.def + re(8, 8, 284, 350, h.url);
    t += k(214, 78, 24, '#FFF8E4') + strahlen({ x: 214, y: 78, von: 32, bis: 120, n: 28, farbe: '#FFF8E4', breite: 2.2, seed: 6 }) + wolke(24, 92, 90, F.papier, { seed: 4, linie: '#BFE0DD' });
    t += re(8, 138, 284, 40, F.lagune[2]) + kerben({ x: 8, y: 140, w: 284, h: 30, winkel: 0, abstand: 7, laenge: 20, farbe: F.papier, seed: 51, dichte: 0.45 }) + setze(boot(), 96, 142, 0.62);
    t += p(huegel([[8, 178], [90, 166], [190, 176], [292, 160]], 360), '#A9DCC0') + p(huegel([[8, 232], [100, 216], [200, 228], [292, 212]], 360), '#7CC7AE') + p(huegel([[8, 292], [110, 276], [292, 286]], 360), '#4FA898');
    t += kerben({ x: 8, y: 174, w: 284, h: 60, winkel: -1.2, abstand: 10, laenge: 9, farbe: '#7CC7AE', seed: 52, dichte: 0.7 }) + kerben({ x: 8, y: 226, w: 284, h: 60, winkel: -1.2, abstand: 11, laenge: 12, farbe: '#C5EAD0', seed: 53, dichte: 0.6 }) + kerben({ x: 8, y: 290, w: 284, h: 66, winkel: -1.2, abstand: 12, laenge: 15, breite: 1.7, farbe: '#8AD0BC', seed: 54, dichte: 0.65 });
    // Priel, der sich zum Meer schlängelt
    const priel = 'M172 168C150 184 214 192 196 208C176 224 116 220 126 240C138 260 250 254 256 280C260 306 214 318 206 360H284C276 330 292 316 292 288C290 246 178 246 176 234C178 222 234 218 232 200C228 186 190 184 196 167Z';
    t += p(priel, F.sand[0], `stroke="${F.sand[0]}" stroke-width="7" stroke-linejoin="round"`) + p(priel, F.lagune[0]) + p(kerbe(140, 236, 30, 0.3, 1.4) + kerbe(206, 256, 36, 0.25, 1.6) + kerbe(262, 290, 34, 1.7, 1.8) + kerbe(236, 330, 26, 1.8, 1.8), F.lagune[3]);
    t += setze(schaf({ grast: true }), 66, 216, 0.48) + setze(schaf(), 262, 214, 0.42, 0, true) + setze(schaf({ grast: true }), 74, 262, 0.62, 0, true);
    for (const [x, y] of [[28, 262], [40, 272], [22, 344], [36, 350], [186, 300]]) t += l(`M${x} ${y}V${y - 13}`, '#2F7F70', 1.8) + k(x, y - 15, 4.4, '#C884C4') + k(x - 1, y - 16.4, 1.8, '#F1CDEB');
    return t + e(122, 344, 82, 9, '#1F6F6C', 'opacity=".45"') + setze(schaf(), 124, 342, 1.62) + setze(schere(), 244, 340, 0.98, 14);
  };

  const stein = () => {
    let t = re(8, 8, 284, 350, '#2C2260');
    const h = verlauf('#FCE1CE', '#CBB9F2');
    t += h.def;
    const off = 'M62 206L46 160L58 120L48 84L82 48L112 40L138 24L176 34L204 28L236 62L228 96L250 128L238 172L250 210L250 280L52 280Z';
    t += schnitt(off, re(8, 8, 284, 300, h.url) + strahlen({ x: 150, y: 92, von: 30, bis: 180, n: 34, farbe: '#FFF6EC', breite: 3, seed: 9 }) + k(150, 92, 22, '#FFF6EC') +
      p('M40 220L78 166L104 190L140 140L176 188L204 160L262 224L262 300L40 300Z', '#A58FDE') + p('M140 140L176 188L160 184L150 204L142 176Z', '#8A72CC') + p('M78 166L104 190L90 192L84 210Z', '#8A72CC') + p('M204 160L262 224L226 200L214 212Z', '#8A72CC') + p('M140 140L130 154L138 158L143 150L150 156L152 156Z', F.papier) + p('M78 166L71 176L78 179L83 174L88 176Z', F.papier) + p('M204 160L197 168L204 172L209 168L216 173Z', F.papier));
    t += l(off, '#1C153F', 5, 'opacity=".55"');
    t += kerben({ x: 8, y: 8, w: 284, h: 40, winkel: 0.5, abstand: 9, laenge: 18, breite: 1.6, farbe: '#5846A0', seed: 61, dichte: 0.6, mehr: 'opacity=".9"' }) + kerben({ x: 8, y: 40, w: 34, h: 250, winkel: 1.4, abstand: 9, laenge: 20, breite: 1.6, farbe: '#5846A0', seed: 62, dichte: 0.7 }) + kerben({ x: 256, y: 40, w: 34, h: 250, winkel: 1.7, abstand: 9, laenge: 20, breite: 1.6, farbe: '#5846A0', seed: 63, dichte: 0.7 });
    t += p('M84 8L98 62L108 8ZM176 8L186 48L198 8ZM206 8L212 32L220 8ZM52 8L60 34L70 8Z', '#1C153F') + p('M84 8L98 62L95 8ZM176 8L186 48L186 8Z', '#493889');
    t += p('M8 276L52 254L104 272L160 256L222 270L292 248L292 360L8 360Z', '#392B78') + kerben({ x: 8, y: 270, w: 284, h: 90, winkel: 0.25, abstand: 10, laenge: 18, breite: 1.6, farbe: '#6B57B8', seed: 65, dichte: 0.55 });
    const S = (x, y, hh, b, hell) => setze(saeule(hh, b, hell ? ['#8F86BF', '#5F558F', '#B9B2DB', '#ECE8F8'] : ['#6A6199', '#443B70', '#8E86BC', '#CFC9E8']), x, y);
    for (const [x, hh, q] of [[64, 82, 1], [98, 136, 0], [132, 176, 1], [166, 204, 0], [200, 158, 1], [234, 108, 0]]) t += S(x, 312, hh, 38, q);
    for (const [x, hh, q] of [[47, 40, 0], [81, 72, 1], [115, 104, 0], [149, 126, 1], [183, 94, 0], [217, 60, 1], [251, 34, 0]]) t += S(x, 328, hh, 38, q);
    for (const [x, hh, q] of [[98, 30, 0], [132, 52, 1], [166, 38, 0]]) t += S(x, 344, hh, 38, q);
    t += p('M8 340L34 326L66 338L104 330L150 342L198 332L238 344L292 326L292 362L8 362Z', '#241B52') + kerben({ x: 8, y: 334, w: 284, h: 26, winkel: 0.1, abstand: 8, laenge: 16, farbe: '#5846A0', seed: 67, dichte: 0.5 });
    t += setze(hacke(), 232, 346, 1.02, 9);
    return t;
  };

  NH.g.requisiten = Object.assign(NH.g.requisiten || {}, { scheibe, stamm, axt, spaten, sode, wollgras, feder, hering, kristall, funkeln, saeule, schaf, ballen, garbe, krug, gabel, schere, hacke });
  NH.g.szenen = Object.assign(NH.g.szenen || {}, { holz, lehm, schafe, stroh, stein });
})();
