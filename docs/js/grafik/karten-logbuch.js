/* Nebelholm – Bilder der vier Aktionskarten (x 11..289, y 11..245)
   und der beiden Auszeichnungen (x 11..289, y 11..334).
   Bildidee wie bei den Rohstoffen: Rot bleibt der eine Akzent je Bild. */
(() => {
  const NH = globalThis.NH;
  const { F, z, p, l, k, e, re, g, setze, schnitt, verlauf, kerbe, kerben, strahlen, welle, huegel, wolke, leuchtturm, boot, zufall, tiere } = NH.g;
  const { cos, sin, PI, hypot, sqrt, max, min, atan2 } = Math;
  const T = F.tinte;
  const EISEN = ['#43616B', '#24474F', '#8FA6AB', '#D3E2E2'];
  const BOHLE = ['#C98F56', '#8C4C2E', '#E7B982', '#5A2D1C', '#3B1B10'];
  const FELL = ['#8A5636', '#5E3722', '#B98054', '#F0D6B0'];

  /** Pfadzahlen auf eine Nachkommastelle kürzen, spart rund ein Siebtel Text */
  const kurz = (svg) => svg.replace(/ d="([^"]+)"/g, (_, d) => ` d="${d.replace(/-?\d+\.\d+/g, (n) => Math.round(n * 10) / 10)}"`);

  /* ---------- Hilfen für Nebel und Schall ---------- */
  /** Kante aus Bäuschen. Im Uhrzeigersinn gelaufen beulen sie nach außen */
  const bausch = (pts, rund = 0.56) => {
    let d = `M${z(pts[0][0])} ${z(pts[0][1])}`;
    for (let i = 1; i < pts.length; i++) {
      const r = hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * rund;
      d += `A${z(r)} ${z(r)} 0 0 1 ${z(pts[i][0])} ${z(pts[i][1])}`;
    }
    return d;
  };
  /** Sichel: Bogen, der an beiden Enden spitz ausläuft (Winkel im Bogenmaß, y nach unten) */
  const sichel = (cx, cy, r, a0, a1, b) => {
    const x0 = cx + cos(a0) * r, y0 = cy + sin(a0) * r, x1 = cx + cos(a1) * r, y1 = cy + sin(a1) * r;
    const halb = hypot(x1 - x0, y1 - y0) / 2, s = r * (1 - cos((a1 - a0) / 2)) - b;
    const r2 = (halb * halb + s * s) / (2 * s), gross = a1 - a0 > PI ? 1 : 0;
    return `M${z(x0)} ${z(y0)}A${z(r)} ${z(r)} 0 ${gross} 1 ${z(x1)} ${z(y1)}A${z(r2)} ${z(r2)} 0 ${s > halb ? 1 : 0} 0 ${z(x0)} ${z(y0)}Z`;
  };
  /** eingeschnittene Schattensichel in jedem Bausch */
  const bauschKerben = (pts, breite = 1.6, innen = 0.72, rund = 0.56, von = -0.1, bis = 1.05) => {
    let d = '';
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, s = hypot(dx, dy);
      if (s < 11) continue;
      const r = s * rund, h = sqrt(max(0, r * r - (s * s) / 4));
      const a = atan2(-dx, dy);
      d += sichel((ax + bx) / 2 - (dy / s) * h, (ay + by) / 2 + (dx / s) * h, r * innen, a + von, a + bis, breite);
    }
    return d;
  };

  /* ---------- Requisiten ---------- */
  /** Großes Nebelhorn, waagerecht, Trichter nach links. Lager bei (0,0), Länge rund 150 */
  const hornrohr = () => {
    const rumpf = 'M-64 -50C-59 -36 -43 -23 -16 -17C6 -12.4 30 -10.6 56 -10L56 10C30 10.6 6 12.4 -16 17C-43 23 -59 36 -64 50Z';
    const band = (x, r1, b, r2) => {
      const d = `M${x} ${-r1}A${z(r1 * 0.32)} ${r1} 0 0 1 ${x} ${r1}L${x + b} ${r2}A${z(r2 * 0.32)} ${r2} 0 0 0 ${x + b} ${-r2}Z`;
      return p(d, F.messing) + schnitt(d, re(x - 2, r1 * 0.28, b + r1, r1, F.klippe[1]) + re(x - 2, -r1 * 0.72, b + r1, r1 * 0.2, F.klippe[3]));
    };
    let t = '';
    // Druckkammer am Ende
    t += p('M56 -16L84 -16C92 -12 92 12 84 16L56 16Z', F.messing) + p('M56 5L89 4C88.6 9 87 14 84 16L56 16Z', F.klippe[1]) + p('M58 -12.6L83 -12.6C84.6 -11.6 85.6 -10 86 -8.4L58 -8.4Z', F.klippe[3]);
    t += p('M52 -18.5L59 -18.5L59 18.5L52 18.5Z', F.messing) + p('M52 5L59 5L59 18.5L52 18.5Z', F.klippe[1]);
    // Trichter
    t += p(rumpf, F.rot);
    t += schnitt(rumpf, p('M-64 14C-34 8 10 4.6 58 3L58 12L-16 20C-43 26 -59 40 -64 54Z', F.rotTief) +
      p('M-63 -47C-56 -33 -41 -20.6 -15 -14.4C7 -9.8 30 -8 58 -7.2L58 -4.6C30 -5.4 6 -7 -16 -11C-42 -16.4 -56 -30 -63 -47Z', F.rotHell) +
      p(kerbe(-40, -8, 26, 0.12, 1.1) + kerbe(-34, 1, 22, 0.06, 1) + kerbe(8, -3, 18, 0.03, 0.9), F.rotHell) + p(kerbe(-44, 22, 20, -0.28, 1.2) + kerbe(-24, 14, 22, -0.14, 1.1) + kerbe(10, 8, 20, -0.04, 0.9), '#7E1F14'));
    t += band(-20, 18.4, 7, 16.4) + band(26, 12, 5, 11.6);
    // Öffnung
    t += e(-64, 0, 19, 51, F.klippe[1]) + e(-65, -0.6, 18.4, 50, F.messing);
    const mund = 'M-65 -44.4A14.4 44.4 0 0 1 -65 44.4A14.4 44.4 0 0 1 -65 -44.4Z';
    t += p(mund, F.rotTief) + schnitt(mund, e(-72, -8, 15, 45, '#7E1F14') + e(-57, 1, 7.6, 19, '#4A120C') + e(-55, 1.6, 4.6, 12, T) +
      p(kerbe(-56, 24, 18, 1.75, 1.1) + kerbe(-53, 18, 16, 1.4, 1) + kerbe(-61, 26, 14, 2.0, 1), F.rotHell));
    t += l('M-79 -26C-76.4 -37 -72 -46 -66 -48.4', F.klippe[3], 2.2);
    return t;
  };

  /** Bockgestell aus Balken, Oberkante bei (0,0), Boden bei y = h */
  const bock = (h = 46) => {
    const bein = (x0, x1, b, hell, dunkel) => p(`M${x0 - b / 2} 0L${x0 + b / 2} 0L${x1 + b / 2} ${h}L${x1 - b / 2} ${h}Z`, dunkel) + p(`M${x0 - b / 2} 0L${x0 + b * 0.05} 0L${x1 + b * 0.05} ${h}L${x1 - b / 2} ${h}Z`, hell);
    let t = bein(-10, -15, 6, BOHLE[3], BOHLE[4]) + bein(12, 17, 6, BOHLE[3], BOHLE[4]);
    t += p(`M-30 ${h - 11}L29 ${h - 34}L31 ${h - 29}L-28 ${h - 6}Z`, BOHLE[3]);
    t += bein(-22, -33, 9, BOHLE[1], BOHLE[3]) + bein(23, 34, 9, BOHLE[1], BOHLE[3]);
    t += p(`M-31 ${h - 18}L33 ${h - 18}L34.6 ${h - 11}L-33 ${h - 11}Z`, BOHLE[1]) + p(`M-31 ${h - 18}L33 ${h - 18}L33.4 ${h - 16}L-31.6 ${h - 16}Z`, BOHLE[0]);
    t += p('M-34 -6L36 -6L36 4L-34 4Z', BOHLE[1]) + p('M-34 -6L36 -6L36 -3L-34 -3Z', BOHLE[0]) + p(kerbe(-28, 0.6, 26, 0, 0.8) + kerbe(6, 0.2, 24, 0, 0.8), BOHLE[4]);
    t += k(-28, h - 14.5, 1.7, F.messing) + k(30, h - 14.5, 1.7, F.messing) + k(-24, 0, 1.7, F.messing) + k(26, 0, 1.7, F.messing);
    return t;
  };
  /** Kurbelrad mit Knauf, Mitte (0,0) */
  const kurbelrad = (r = 17) =>
    k(0, 0, r, 'none', `stroke="${EISEN[1]}" stroke-width="5"`) + l(sichelLinie(0, 0, r, PI * 0.95, PI * 1.6), EISEN[2], 1.6) + l(`M${-r} 0H${r}M0 ${-r}V${r}`, EISEN[1], 3) + k(0, 0, 4.4, F.messing) + k(-1, -1, 1.5, F.klippe[3]);
  const sichelLinie = (cx, cy, r, a0, a1) => `M${z(cx + cos(a0) * r)} ${z(cy + sin(a0) * r)}A${r} ${r} 0 0 1 ${z(cx + cos(a1) * r)} ${z(cy + sin(a1) * r)}`;

  /** Nebelmasse mit gerundeten Nasen am linken Rand. nasen: [x, yOben, yUnten], rechts offen bis x1 */
  const nebelbank = (nasen, x1, farbe, { kerb = null, licht = null, seed = 1 } = {}) => {
    const r = zufall(seed * 53 + 1);
    let d = `M${x1} ${nasen[0][1]}`, n = '', h = '';
    nasen.forEach(([x, a, b], i) => {
      const ry = (b - a) / 2, rx = ry * 1.25, my = (a + b) / 2;
      d += `L${z(x + rx)} ${z(a)}A${z(rx)} ${z(ry)} 0 0 0 ${z(x + rx)} ${z(b)}`;
      const nx = nasen[i + 1];
      if (nx) n += kerbe(max(x, nx[0]) + rx * 0.7, b, 34 + r() * 60, 0, 1.5);
      n += kerbe(x + rx * (1.1 + r() * 0.8), a + (b - a) * (0.42 + r() * 0.26), 18 + r() * 40, 0, 1.2);
      h += `M${z(x + 1.6)} ${z(my + ry * 0.2)}A${z(rx - 1.6)} ${z(ry - 1.6)} 0 0 1 ${z(x + rx + 4)} ${z(a + 1.6)}Q${z(x + rx * 0.5)} ${z(a + 3)} ${z(x + 1.6)} ${z(my + ry * 0.2)}Z`;
    });
    d += `L${x1} ${nasen[nasen.length - 1][2]}Z`;
    return p(d, farbe) + (kerb ? p(n, kerb) : '') + (licht ? p(h, licht) : '');
  };
  /** Schallbogen: gleichmäßig dickes Band mit angeschrägten Enden */
  const schall = (cx, cy, r, a0, a1, b, ab = 0.1) => {
    const P = (rr, a) => `${z(cx + cos(a) * rr)} ${z(cy + sin(a) * rr)}`, gross = a1 - a0 > PI ? 1 : 0, r2 = r - b;
    return `M${P(r, a0)}A${z(r)} ${z(r)} 0 ${gross} 1 ${P(r, a1)}L${P(r2, a1 - ab)}A${z(r2)} ${z(r2)} 0 ${gross} 0 ${P(r2, a0 + ab)}Z`;
  };
  /** Büschel Strandgras, Fuß (0,0) */
  const grasbueschel = (h = 16, farbe = '#8DBB8A', tief = '#2F6650') =>
    p(`M-5 1C-7 ${-h * 0.4} -10 ${-h * 0.6} -13 ${-h * 0.72}C-8 ${-h * 0.6} -4 ${-h * 0.4} -1 0C-2 ${-h * 0.5} -3 ${-h * 0.8} -5 ${-h}C-1 ${-h * 0.8} 1 ${-h * 0.4} 1.6 0Z`, farbe) + p(`M0 0C1 ${-h * 0.5} 3 ${-h * 0.8} 6 ${-h * 1.05}C5 ${-h * 0.7} 4 ${-h * 0.4} 4 0C5 ${-h * 0.4} 9 ${-h * 0.6} 13 ${-h * 0.66}C9 ${-h * 0.4} 8 ${-h * 0.2} 7 1Z`, tief);
  /** Grasnelke, Fuß (0,0) */
  const nelke = (s = 1, farbe = '#E98CA4', hell = '#F9C6D1', stiel = '#2F6650') => l(`M0 0L${z(1 * s)} ${z(-13 * s)}`, stiel, 1.6) + k(1 * s, -15 * s, 4.4 * s, farbe) + k(-0.2 * s, -16.4 * s, 1.9 * s, hell);

  /* ---------- Szene 1: Nebelhorn ---------- */
  const nebelhorn = () => {
    const himmel = verlauf('#4FA6B4', '#D3ECD9');
    let t = himmel.def + re(8, 8, 284, 240, '#8DB1BA');
    // Schneise: Himmel, Sonne, Meer
    t += re(8, 8, 160, 106, himmel.url) + k(50, 106, 19, '#FFF6DC');
    t += re(8, 106, 170, 110, '#2A8C93') + re(8, 106, 170, 9, '#8CCFC8') + p(kerbe(30, 110, 44, 0, 1.6) + kerbe(38, 116, 30, 0, 1.6) + kerbe(42, 122, 20, 0, 1.4), '#FFF6DC') + kerben({ x: 8, y: 120, w: 130, h: 80, winkel: 0, abstand: 8, laenge: 20, farbe: '#7CC7C2', seed: 71, dichte: 0.6 });
    t += setze(boot({ segel: F.klippe[2], segelTief: F.klippe[1] }), 40, 108.4, 0.23) + p(kerbe(31, 110.6, 18, 0, 1.2), F.papier);
    // Nebel oben und unten, beiseite gedrückt
    t += nebelbank([[2, -6, 18], [20, 18, 34], [38, 34, 52], [50, 52, 66], [68, 66, 84], [84, 84, 98]], 292, '#7DA5AF', { licht: '#94B8C0' });
    t += nebelbank([[30, -6, 12], [52, 12, 30], [66, 30, 44], [92, 44, 64], [104, 64, 80], [116, 80, 98], [126, 98, 152]], 292, '#94B8C0', { kerb: '#7DA5AF', licht: '#B4CFD3', seed: 3 });
    t += setze(p('M-8.4 48L-6 8L6 8L8.4 48ZM-9 8L9 8L8 4L-8 4ZM-5 4L-5 -6L5 -6L5 4ZM-7 -6C-6 -12 -2 -14 0 -14C2 -14 6 -12 7 -6Z', '#7DA5AF') + re(-3.4, -4.6, 6.8, 7.4, '#FFF6DC'), 164, 34, 0.92);
    t += nebelbank([[184, 12, 32], [206, 32, 50], [172, 50, 64], [140, 64, 90]], 292, '#A5C5CB', { kerb: '#8DB1BA', licht: '#C3D9DB', seed: 5 });
    t += nebelbank([[88, 150, 164], [58, 164, 178], [30, 178, 192], [-60, 192, 260]], 292, '#94B8C0', { kerb: '#7DA5AF', licht: '#B4CFD3', seed: 6 });
    t += nebelbank([[112, 140, 160], [84, 160, 176], [64, 176, 190], [22, 190, 206], [-60, 206, 262]], 292, '#B4CFD3', { kerb: '#94B8C0', licht: '#D3E2E2', seed: 7 });
    const C = [106, 131];
    for (const [r, b] of [[37, 6.5], [61, 7.5], [87, 8.5]]) t += p(schall(C[0], C[1], r, PI - 0.6, PI + 0.9, b), F.papier);
    // Klippe
    t += p('M44 250L58 232L82 221L112 214L200 209L292 207L292 250Z', '#34505B') + p('M44 250L58 232L82 224L96 238L84 250ZM118 226L150 224L160 238L140 250L112 250ZM206 222L240 224L250 238L228 250L196 250Z', '#22363F') + p('M150 224L186 220L206 222L196 250L170 250L160 238ZM240 224L292 214L292 230L250 238Z', '#466672');
    t += p('M54 238L58 231L82 219L112 212L200 208L292 205L292 215L262 222L236 218L206 224L176 219L146 226L112 222L88 230L72 230Z', '#4E8B6A') + p('M54 238L58 231L82 219L112 212L200 208L292 205L292 208L200 211L113 215L84 222L62 232Z', '#8DBB8A') + kerben({ x: 80, y: 212, w: 212, h: 12, winkel: -1.2, abstand: 7, laenge: 7, breite: 1.3, farbe: '#2F6650', seed: 73, dichte: 0.6 });
    // Wärter, Gestell, Horn
    t += e(240, 215, 46, 5, '#1B4738', 'opacity=".55"') + e(162, 217, 46, 4.6, '#1B4738', 'opacity=".55"');
    t += setze(tiere.taucher({ hut: true, schnabelAuf: true, fluegel: 'frei' }), 234, 214, 1.08);
    t += setze(bock(48), 158, 168) + re(146, 158, 32, 6, F.klippe[1]) + re(146, 158, 32, 2.4, F.messing);
    t += setze(hornrohr(), 164, 144, 1.04, 9);
    t += p('M155 162L155 146C155 139 169 139 169 146L169 162Z', F.messing) + p('M163 140.6C167 141 169 143 169 146L169 162L163 162Z', F.klippe[1]) + k(162, 147, 3.2, EISEN[1]) + k(161.2, 146.2, 1.1, EISEN[3]);
    t += setze(kurbelrad(19), 230, 160);
    t += k(246, 171, 4, F.rotTief) + setze(p('M6 -80C13 -87 25 -78 28 -65C30 -53 26 -42 17 -36C12 -33 5 -36 7 -42C11 -50 9 -58 6 -66C3 -72 2 -77 6 -80Z', '#24474F') + p(kerbe(12, -76, 24, 1.1, 1.1) + kerbe(13, -66, 24, 1.4, 1.1) + kerbe(21, -58, 14, 1.75, 1), '#5F8389'), 234, 214, 1.08);
    t += setze(grasbueschel(15), 100, 219) + setze(grasbueschel(12), 282, 212) + setze(nelke(0.8), 116, 219) + setze(nelke(0.65), 124, 221) + setze(nelke(0.7), 88, 224);
    return kurz(t);
  };

  /* ---------- Bohlensteg in Perspektive ---------- */
  /** geschlossener Pfad mit kurzen relativen Koordinaten */
  const eins = (v) => Math.round(v * 10) / 10;
  const zug = (P, zu = true) => {
    let x = eins(P[0][0]), y = eins(P[0][1]), d = `M${x} ${y}l`;
    for (let i = 1; i < P.length; i++) {
      const dx = eins(P[i][0] - x), dy = eins(P[i][1] - y);
      d += (i > 1 && dx >= 0 ? ' ' : '') + dx + (dy >= 0 ? ' ' : '') + dy; x = eins(x + dx); y = eins(y + dy);
    }
    return d + (zu ? 'z' : '');
  };
  /** mitte: Bildpunkte der Mittellinie von vorn nach hinten, yh: Horizont.
      Längenmaß 1 = Augenhöhe über dem Steg, an der Bildhöhe y also (y - yh) Punkte.
      ab: Strecke, ab der Bohlen liegen, davor nur Balken und Pfähle. Liefert { spiegel, steg }. */
  const bohlensteg = ({ yh, cx = 150, mitte, breite = 0.45, bohle = 0.1, dicke = 0.05, wasser = 0.22, pfahl = 0.055, alle = 5, minPx = 2, ab = 0, ueber = 0, seed = 1, feinAb = 6,
    toene = ['#D9A468', '#C98F56', '#E7B982'], fuge = '#5A2D1C', stirn = '#8C4C2E', balken = '#4A2416', pfahlton = ['#5A2D1C', '#8C4C2E'], spiegelton = '#1C5E66' } = {}) => {
    const f = 100, r = zufall(seed * 71 + 9), M = mitte, B = [], N = 60, h = breite / 2;
    const rein = (x, y) => { const Z = f / (y - yh); return [((x - cx) * Z) / f, Z]; };
    const raus = (P, q = 0) => [cx + (f * P[0]) / P[1], yh + (f * (1 + q)) / P[1]];
    for (let i = 0; i < M.length - 1; i++) {
      const a = M[max(0, i - 1)], b = M[i], c = M[i + 1], d = M[min(M.length - 1, i + 2)];
      for (let j = 0; j < N; j++) {
        const u = j / N, u2 = u * u, u3 = u2 * u;
        B.push([0, 1].map((o) => 0.5 * (2 * b[o] + (c[o] - a[o]) * u + (2 * a[o] - 5 * b[o] + 4 * c[o] - d[o]) * u2 + (3 * b[o] - a[o] - 3 * c[o] + d[o]) * u3)));
      }
    }
    B.push(M[M.length - 1]);
    const W = B.map(([x, y]) => rein(x, y));
    // Fugen setzen: gleicher Abstand in der Landschaft, in der Ferne nie enger als minPx
    const Q = []; let weg = 0, sw = 1e9, sb = 1e9;
    for (let i = 0; i < W.length; i++) {
      if (i) { const s = hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1]); weg += s; sw += s; sb += hypot(B[i][0] - B[i - 1][0], B[i][1] - B[i - 1][1]); }
      if (sw >= bohle && sb >= minPx) {
        const a = W[max(0, i - 1)], c = W[min(W.length - 1, i + 1)], L = hypot(c[0] - a[0], c[1] - a[1]) || 1;
        Q.push({ P: W[i], n: [-(c[1] - a[1]) / L, (c[0] - a[0]) / L], s: weg, y: B[i][1], px: Q.length ? sb : 99 }); sw = 0; sb = 0;
      }
    }
    const rand = (o, w) => [o.P[0] + o.n[0] * w, o.P[1] + o.n[1] * w];
    const R = (o, w, q = 0) => raus(rand(o, w), q);
    const band = (a, b, w0, w1, q0, q1) => { const v = [], u = []; for (let i = a; i <= b; i++) { v.push(R(Q[i], w0, q0)); u.unshift(R(Q[i], w1, q1)); } return zug(v.concat(u)); };
    const sicht = (o, v) => { const E = rand(o, v * h); return -(o.n[0] * v * E[0] + o.n[1] * v * E[1]) > 0; };
    const pp = (d, c) => (d ? p(d, c) : '');
    let erste = 0;
    while (erste < Q.length - 2 && Q[erste].s < ab * bohle) erste++;
    let spiegel = band(erste, Q.length - 1, h, -h, 2 * wasser, 2 * wasser), steg = '';
    const pfosten = (o, v, oben) => {
      const m = R(o, v * h * 0.86), b = pfahl * (m[1] - yh), y0 = R(o, v * h * 0.86, oben)[1], y1 = R(o, v * h * 0.86, wasser)[1], y2 = R(o, v * h * 0.86, 2 * wasser)[1];
      if (b < 0.7) return ['', ''];
      const kasten = (x, y, w, hh) => `M${eins(x)} ${eins(y)}h${eins(w)}v${eins(hh)}h${eins(-w)}z`;
      if (b > 1) spiegel += kasten(m[0] - b / 2, y1, b, y2 - y1);
      return [kasten(m[0] - b / 2, y0, b, y1 - y0), b > 1.6 ? kasten(m[0] - b / 2, y0, b * 0.36, y1 - y0) : ''];
    };
    const letzte = Q.length - 1;
    for (let e0 = letzte; e0 > 0; ) {
      const fein = Q[e0].px < feinAb; let a = max(0, e0 - alle * (fein ? 3 : 1));
      if (fein) while (a < e0 - 1 && Q[a].px >= feinAb) a++;
      const da = max(a, erste);
      const fern = ['', ''], nah = ['', '']; let bal = '', balH = '', unten = '', seite = '', fugen = '';
      const t = toene.map(() => '');
      for (let i = a; i < e0; i += alle) for (const v of [-1, 1]) { const q = pfosten(Q[i], v, i < erste ? -0.05 - r() * 0.06 : ueber), ziel = sicht(Q[i], v) ? nah : fern; ziel[0] += q[0]; ziel[1] += q[1]; }
      if (a < erste) { const b = min(e0, erste); for (const v of [-0.7, 0.7]) { bal += band(a, b, h * v, h * v, dicke, dicke * 2.6); balH += band(a, b, h * v, h * v + 0.055, dicke, dicke); } }
      if (e0 > da) {
        for (const v of [-1, 1]) if (sicht(Q[da], v) || sicht(Q[e0], v)) { unten += band(da, e0, v * h * 0.95, v * h * 0.95, 0, dicke * 2.4); if (fein) seite += band(da, e0, v * h, v * h, 0, dicke); }
        for (let i = e0 - 1; i >= da; i--) {
          const o = Q[i], q = Q[i + 1], ton = Math.floor(r() * toene.length);
          if (fein) {
            if (ton) t[ton] += zug([R(o, h), R(q, h), R(q, -h), R(o, -h)]);
            const v = sicht(o, 1) ? 1 : -1, L = [R(o, -v * h), R(o, v * h)];
            if (sicht(o, v)) L.push(R(o, v * h, dicke));
            fugen += zug(L, false);
          } else {
            const u = 0.84, mi = (A, C) => [A[0] + (C[0] - A[0]) * u, A[1] + (C[1] - A[1]) * u], wu = 1 + (r() - 0.5) * 0.07;
            const A = rand(o, h * wu), D = rand(o, -h * wu), A2 = mi(A, rand(q, h * wu)), D2 = mi(D, rand(q, -h * wu));
            t[ton] += zug([raus(A), raus(A2), raus(D2), raus(D)]);
            for (const [v, E1, E2] of [[1, A, A2], [-1, D, D2]]) if (sicht(o, v)) seite += zug([raus(E1), raus(E2), raus(E2, dicke), raus(E1, dicke)]);
          }
        }
      }
      steg += pp(fern[0], pfahlton[0]) + pp(fern[1], pfahlton[1]) + pp(bal, balken) + pp(balH, stirn) + pp(unten, balken) + pp(nah[0], pfahlton[0]) + pp(nah[1], pfahlton[1]);
      if (e0 > da) steg += pp(seite && fein ? seite : '', stirn) + p(band(da, e0, fein ? h : h * 0.97, fein ? -h : -h * 0.97, 0, 0), fein ? toene[0] : fuge) + pp(fein ? '' : seite, stirn) + t.map((d, i) => pp(d, toene[i])).join('') + (fugen ? `<path d="${fugen}" fill="none" stroke="${fuge}" stroke-width="${eins(max(0.4, min(1.1, Q[e0].px * 0.17)))}"/>` : '');
      e0 = a;
    }
    return { spiegel: p(spiegel, spiegelton), steg };
  };

  /* ---------- Otter, der eine Last auf Hüfthöhe trägt ---------- */
  /** liefert [hinter der Last, vor der Last]; Füße auf (0,0), Blick nach links, Last etwa bei y = -42 */
  const otterTraegt = ({ helm = false, weste = null, westeTief = F.klippe[1], streif = F.klippe[3], schritt = 1 } = {}) => {
    let h = '';
    h += p('M16 -24C36 -30 58 -26 76 -12C62 -5 36 -2 12 -10Z', FELL[1]) + p(kerbe(32, -20, 26, 0.12, 1.2) + kerbe(26, -15, 22, 0.08, 1), FELL[0]);
    // Beine: das ferne hinten, das nahe vorn
    h += p('M2 -18C10 -11 17 -8 25 -8C31 -8 34 -3 30 1L27 3.4C20 4 10 0 4 -4C-1 -7 -4 -10 -5 -14Z', FELL[1]);
    const rumpf = 'M-20 -84C-30 -64 -32 -34 -22 -14C-12 -6 14 -6 24 -16C32 -38 22 -68 12 -86Z';
    h += p(rumpf, FELL[0]);
    h += p('M-19 -22C-24 -13 -29 -7 -38 -4C-42 -1 -40 4 -35 4L-17 4C-12 1 -4 -8 2 -16Z', FELL[0]) + p('M-38 -4C-42 -1 -40 4 -35 4L-17 4C-14 2 -11 -1 -8 -4C-16 0 -28 -1 -38 -4Z', FELL[1]);
    h += schnitt(rumpf,
      p('M6 -90C20 -66 22 -30 6 -2L40 -2L40 -90Z', FELL[1]) + p('M-18 -78C-29 -58 -29 -32 -20 -14C-12 -8 -2 -8 3 -12C7 -34 3 -60 -6 -80Z', FELL[3]) +
      p(kerbe(-24, -52, 9, 1.4, 0.8) + kerbe(-17, -36, 9, 1.4, 0.8) + kerbe(-11, -58, 9, 1.4, 0.8) + kerbe(-10, -28, 9, 1.4, 0.8), '#D0A678') + p(kerbe(12, -34, 14, 1.5, 1) + kerbe(16, -26, 10, 1.5, 0.9), FELL[2]) +
      (weste ? p('M-34 -88L-34 -36C-26 -31 -18 -31 -11 -34L-8 -80ZM-4 -84C4 -62 7 -48 5 -31C15 -28 25 -30 36 -36L30 -92Z', weste) + p('M8 -90C20 -72 23 -52 21 -30L38 -34L34 -92Z', westeTief) + p('M-34 -52L-9.4 -50L-10 -44L-34 -46ZM5.6 -50L36 -54L36 -48L6 -44Z', streif) : ''));
    // Kopf
    h += e(11, -116, 5.6, 6, FELL[1]) + e(-21, -115, 4.6, 5.4, FELL[1]);
    h += p('M-26 -98C-29 -112 -17 -121 -4 -121C10 -121 18 -111 16 -98C14 -86 4 -80 -7 -80C-19 -80 -25 -86 -26 -98Z', FELL[0]) + p('M2 -120.4C12 -118 18 -109 16 -98C14 -86 4 -80 -7 -80C4 -86 10 -104 2 -120.4Z', FELL[1]);
    h += p('M-29 -96C-30 -104 -20 -107 -13 -103C-5 -104 -1 -98 -3 -92C-5 -85 -13 -82 -19 -83C-25 -84 -28 -89 -29 -96Z', FELL[3]) + p('M-25 -103C-22 -105.6 -17 -105.6 -14.6 -103C-15 -99 -18 -97.6 -20 -97.6C-22 -97.6 -24.6 -99 -25 -103Z', T);
    h += p('M-22.6 -93.6C-19 -90 -13 -89.6 -8.6 -93.4C-9.6 -87 -14 -85 -17.4 -86C-20.6 -87 -22.4 -90 -22.6 -93.6Z', '#7E1F14') + l('M-20 -97.6V-93', T, 1.3) + l('M-7 -96L8 -99M-7 -93L8 -92', FELL[3], 0.9) + l('M-27 -94L-38 -97M-26 -91L-36 -90', FELL[1], 0.9);
    h += k(-22.6, -109, 2.2, T) + k(-5.6, -109.4, 2.4, T) + k(-6.3, -110.2, 0.8, F.papier) + k(-23.2, -109.8, 0.7, F.papier) + p(kerbe(6, -106, 8, 1.3, 0.9), FELL[2]);
    if (helm)
      h += setze(p('M-28 0C-28 -16 -14 -24 -1 -23C14 -22 22 -12 21 1C6 -5 -14 -5 -28 0Z', F.rot) + p('M4 -22.4C15 -20 22 -11 21 1L12 -1.6C13 -10 10 -17 4 -22.4Z', F.rotTief) + p('M-33 1.8C-16 -6 8 -6 25 2.6C26 5 24 6 22 5C6 -2 -14 -2 -30 4.6C-33 5.6 -35 3.2 -33 1.8Z', F.rotTief) + p('M-3 -23C-5 -17 -5 -10 -4 -3.8L1 -3.6C1 -10 1 -17 2 -22.8Z', F.rotHell, 'opacity=".55"') + p(kerbe(-20, -9, 12, -0.7, 1.2), F.rotHell), -3, -114.6, 1.02, 5);
    else h += p(kerbe(-12, -118, 9, 0.1, 0.9), FELL[2]);
    // ferne Pfote schaut über die Last
    h += p('M-27 -50C-29 -54 -25 -57 -21 -56C-17 -55 -16 -51 -18 -46L-26 -45Z', FELL[2]);
    let v = p('M2 -76C10 -82 20 -76 22 -65C23 -54 17 -45 8 -38C4 -35 -3 -37 -2 -43C3 -49 5 -56 1 -64C-1 -69 -1 -73 2 -76Z', weste ? westeTief : FELL[1]);
    v += (weste ? p('M20 -56C17 -49 13 -43 8 -38C4 -35 -3 -37 -2 -43C1 -46 3 -50 4 -53C9 -51 15 -52 20 -56Z', FELL[1]) : '') + p('M-3 -44C-6 -42 -7 -36 -4 -33C0 -31 6 -32 9 -37C9 -42 4 -46 -3 -44Z', FELL[2]) + l('M-3.6 -39L1 -38M-2.4 -35.6L2 -35', FELL[1], 0.9);
    return [h, v];
  };

  /** Schilfbüschel mit Rohrkolben, Fuß (0,0) */
  const schilf = (h = 40, farbe = '#5E7A35', kolben = BOHLE[3], n = 4, seed = 1) => {
    const r = zufall(seed * 37 + 3);
    let t = '', b = '', st = '';
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * h * 0.1, hh = h * (0.7 + r() * 0.4), nx = x + (r() - 0.5) * h * 0.34, w = h * 0.032;
      t += `M${z(x - w)} 0Q${z(x - w * 0.6)} ${z(-hh * 0.6)} ${z(nx)} ${z(-hh)}Q${z(x + w * 2)} ${z(-hh * 0.6)} ${z(x + w)} 0Z`;
      if (kolben && i % 2 === 0) {
        const kx = x + (i - n / 2) * h * 0.05, ky = -h * (0.92 + r() * 0.3), b2 = h * 0.036;
        st += `M${z(x)} 0Q${z(x)} ${z(ky * 0.5)} ${z(kx)} ${z(ky - h * 0.26)}`;
        b += `M${z(kx - b2)} ${z(ky)}V${z(ky - h * 0.18)}Q${z(kx)} ${z(ky - h * 0.23)} ${z(kx + b2)} ${z(ky - h * 0.18)}V${z(ky)}Q${z(kx)} ${z(ky + h * 0.03)} ${z(kx - b2)} ${z(ky)}Z`;
      }
    }
    return (st ? l(st, farbe, h * 0.028) : '') + p(t, farbe) + (b ? p(b, kolben) : '');
  };
  /** Hammer, liegend, Kopf links, Mitte des Stiels bei (0,0) */
  const hammer = () => re(-20, -2.4, 46, 4.8, BOHLE[0], 'rx="2"') + re(-20, 0.6, 46, 1.8, BOHLE[1], 'rx=".9"') + p('M-30 -13L-16 -13L-16 9L-20 12L-26 12L-30 9Z', EISEN[0]) + p('M-30 -13L-24 -13L-24 11.4L-26 12L-30 9Z', EISEN[2]) + p('M-30 -13L-16 -13L-18 -16L-28 -16Z', EISEN[3]);
  /** Werkzeugkiste mit Säge, Fuß Mitte (0,0), Breite rund 56 */
  const werkzeugkiste = () =>
    p('M4 -18L30 -36L36 -31L14 -12Z', EISEN[2]) + p('M4 -18L14 -12L16 -13.6L5 -19.4Z', EISEN[0]) + p('M28 -35C32 -44 42 -43 43 -35C43.6 -29 37 -26 33 -28.4ZM33.6 -34.6C35.6 -38 39 -37 39 -34C39 -32 36.6 -31 35 -32Z', BOHLE[0], 'fill-rule="evenodd"') +
    p('M-16 -20V-33H-12V-20ZM-9 -20L-7 -36H-3.6L-4 -20Z', EISEN[0]) + p('M-18.4 -33H-9.6V-39H-18.4Z', EISEN[1]) +
    p('M-28 -20H24L22 0H-26Z', BOHLE[1]) + p('M24 -20L30 -23L28 -4L22 0Z', BOHLE[3]) + p('M-28 -20H24L23.7 -16.6H-27.6Z', BOHLE[2]) + p(kerbe(-22, -11, 26, 0, 1) + kerbe(-8, -6, 24, 0.02, 1) + kerbe(-24, -4, 14, 0, 0.8), BOHLE[3]) + k(-23, -12, 1.4, F.messing) + k(18.6, -12, 1.4, F.messing) + k(-22.4, -4, 1.4, F.messing) + k(18, -4, 1.4, F.messing);

  /* ---------- Szene 2: Bautrupp ---------- */
  const bautrupp = () => {
    const { wollgras } = NH.g.requisiten;
    const himmel = verlauf('#F9D08E', '#FDF1D2');
    let t = himmel.def + re(8, 8, 284, 100, himmel.url);
    t += strahlen({ x: 50, y: 46, von: 28, bis: 150, n: 30, farbe: '#FFF6DE', breite: 2.4, seed: 14 }) + k(50, 46, 20, '#FFF9EA');
    t += wolke(200, 46, 78, '#FFF6E2', { seed: 6, linie: '#F3D3A0', hoehe: 0.24 });
    // Ferne: Heidehügel, Leuchtturm
    t += p(huegel([[8, 90], [60, 76], [120, 92], [200, 74], [250, 86], [292, 76]], 130), '#E6B9A4') + p(huegel([[8, 99], [80, 91], [150, 100], [230, 90], [292, 98]], 130), '#C58A98') + kerben({ x: 8, y: 92, w: 284, h: 10, winkel: 0.04, abstand: 5, laenge: 9, breite: 1.2, farbe: '#E2B3C0', seed: 81, dichte: 0.4 });
    t += setze(leuchtturm({ fels: false }), 170, 102.4, 0.21);
    // Moor mit Wasserlauf, Tümpeln und Heide
    t += p(huegel([[8, 104], [90, 101], [200, 102], [292, 105]], 200), '#B7B055') + kerben({ x: 8, y: 106, w: 284, h: 54, winkel: 0, abstand: 8, laenge: 18, farbe: '#D8D07E', seed: 82, dichte: 0.4 });
    t += p('M169 103.4C174 102.4 180 102.8 184 104.4C194 108 188 111.6 176 114.4C164 117 164 121 178 124C210 130 262 128 292 130L292 172L200 172C262 156 236 152 204 147C168 142 128 134 122 124C118 114 154 111 164 107.6C169 106 171 104.8 169 103.4Z', '#8CCFC8') + p('M173 103.2C182 103.4 186 106.6 178 109.4C166 113 150 117 147 121C139 118.6 156 111.6 168 108C175 105.8 176 104.6 173 103.2Z', '#FBE9C0') + p('M8 128C24 124 46 126 58 131C62 136 40 140 8 139Z', '#8CCFC8') + p(kerbe(14, 131, 26, 0.03, 1.1) + kerbe(24, 135, 22, 0, 1) + kerbe(196, 133, 34, 0.02, 1.1) + kerbe(244, 139, 30, 0, 1.1), '#D9F0E4');
    t += p('M212 122C222 116 238 116 248 121C242 125 222 126 212 122ZM8 119C20 114 36 115 44 119C36 123 18 123 8 122ZM252 114C262 109 278 109 292 112L292 118C276 119 260 118 252 114ZM62 147C76 140 96 141 108 146C100 152 74 153 62 147ZM84 112C92 108 106 108 114 111C108 115 92 115 84 112Z', '#B5668C') + p('M216 120.6C224 117 236 117 244 120C234 120 226 120.6 216 120.6ZM12 118C22 115 32 116 39 118.4C30 118 20 118.6 12 118ZM257 113C268 110 280 110.6 290 113C278 112.6 268 113 257 113ZM68 146C78 142 93 142.6 102 146C90 144.6 78 145 68 146Z', '#E0A0BE');
    // Wasser vorn
    t += p('M8 168C40 160 70 168 104 162C150 154 182 160 220 154C250 150 270 154 292 150L292 250L8 250Z', '#8C9140') + p('M8 173C40 165 70 173 104 167C150 159 182 165 220 159C250 155 270 159 292 155L292 250L8 250Z', '#2A8C93') + kerben({ x: 8, y: 176, w: 284, h: 70, winkel: 0, abstand: 10, laenge: 24, farbe: '#6FC2C0', seed: 83, dichte: 0.45 });
    t += p('M8 176C24 170 44 172 58 178C50 184 22 186 8 185Z', '#8C9140') + p('M8 176C24 170 44 172 58 178C44 176 24 175 8 179Z', '#B7B055');
    const s = bohlensteg({ yh: 98, cx: 150, mitte: [[-10, 246], [40, 229], [84, 216], [130, 204], [186, 191], [238, 178.6], [276, 167], [287, 153], [262, 142.4], [220, 136.6], [170, 130.6], [141, 121], [160, 112.6], [178, 107], [171, 103.4]], breite: 0.42, bohle: 0.1, wasser: 0.2, ab: 4.4, alle: 5, minPx: 2.1, seed: 4 });
    t += s.spiegel + s.steg;
    t += wollgras(27, 184, 44, -4, 0.8) + wollgras(36, 183, 30, 3, 0.62) + wollgras(47, 182, 40, 5, 0.74);
    // Otter und Bohle
    t += e(118, 211, 44, 4.4, BOHLE[4], 'opacity=".45"') + e(232, 189, 38, 3.8, BOHLE[4], 'opacity=".45"');
    t += e(183, 215.4, 15, 1.8, BOHLE[4], 'opacity=".45" transform="rotate(-14 183 215)"') + setze(hammer(), 184, 211, 0.5, -15);
    const [h1, v1] = otterTraegt({ helm: true }), [h2, v2] = otterTraegt({ weste: F.messing });
    const last = p('M30 174L286 131L286 140L30 186Z', '#C98F56') + p('M30 174L286 131L286 133.6L30 177.6Z', '#F2CF9C') + p('M30 174L34 173.4L34 185.3L30 186Z', BOHLE[1]) + p(kerbe(40, 181, 40, -0.165, 1) + kerbe(130, 164, 46, -0.165, 1) + kerbe(152, 164, 30, -0.165, 0.9) + kerbe(240, 144, 34, -0.165, 0.8), BOHLE[1]);
    t += setze(h2, 226, 187, 0.86) + setze(h1, 114, 210, 0.98) + last + setze(v2, 226, 187, 0.86) + setze(v1, 114, 210, 0.98);
    // Ufer mit Werkzeug
    t += p('M168 250C180 238 200 231 224 230C250 226 270 222 292 214L292 250Z', '#5E7A35') + p('M168 250C180 238 200 231 224 230C250 226 270 222 292 214L292 217C270 226 250 230 226 233C206 234 188 240 176 250Z', '#A9B65A') + kerben({ x: 190, y: 234, w: 100, h: 14, winkel: -1.2, abstand: 7, laenge: 8, breite: 1.4, farbe: '#A9B65A', seed: 85, dichte: 0.45 });
    t += e(246, 235, 36, 4, '#2F4420', 'opacity=".5"') + setze(werkzeugkiste(), 242, 235, 0.92);
    return kurz(t);
  };

  /* ---------- Strandgut: Requisiten ---------- */
  /** weiche Linie durch Punkte, liefert dichte Stützpunkte [x, y, winkel] */
  const weich = (M, N = 14) => {
    const B = [];
    for (let i = 0; i < M.length - 1; i++) {
      const a = M[max(0, i - 1)], b = M[i], c = M[i + 1], d = M[min(M.length - 1, i + 2)];
      for (let j = 0; j < N; j++) {
        const u = j / N, u2 = u * u, u3 = u2 * u;
        B.push([0, 1].map((o) => 0.5 * (2 * b[o] + (c[o] - a[o]) * u + (2 * a[o] - 5 * b[o] + 4 * c[o] - d[o]) * u2 + (3 * b[o] - a[o] - 3 * c[o] + d[o]) * u3)));
      }
    }
    B.push(M[M.length - 1]);
    return B.map((q, i) => { const a = B[max(0, i - 1)], c = B[min(B.length - 1, i + 1)]; return [q[0], q[1], atan2(c[1] - a[1], c[0] - a[0])]; });
  };
  /** Gedrehtes Tau durch die Punkte */
  const tau = (punkte, b = 6, [grund, tief, hell] = ['#D9B777', '#8C6A34', '#F5E2B4']) => {
    const L = weich(punkte), d = L.map(([x, y], i) => (i ? 'L' : 'M') + z(x) + ' ' + z(y)).join('');
    let n = '', q = 0;
    for (let i = 1; i < L.length; i++) {
      q += hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
      if (q > b * 0.72) { q = 0; const w = L[i][2] + 0.95; n += kerbe(L[i][0] - cos(w) * b * 0.55, L[i][1] - sin(w) * b * 0.55, b * 1.1, w, b * 0.16); }
    }
    return l(d, tief, b + 1.4) + l(d, grund, b - 0.6) + `<path d="${d}" fill="none" stroke="${hell}" stroke-width="${z(b * 0.24)}" stroke-linecap="round" transform="translate(0 ${z(-b * 0.2)})" opacity=".8"/>` + p(n, tief);
  };
  /** Holzkiste in Schrägansicht, Vorderkante unten Mitte bei (0,0), Breite 104, Höhe 58 */
  const kiste = ({ zeichenauf = '' } = {}) => {
    let t = p('M52 -58L78 -76L78 -20L52 0Z', BOHLE[1]) + p('M52 -39L78 -58L78 -55.4L52 -36.4ZM52 -20L78 -39L78 -36.4L52 -17.4Z', BOHLE[4]) + p('M71 -71L78 -76L78 -20L71 -14.8Z', BOHLE[3]) + p(kerbe(56, -46, 12, -0.62, 0.9) + kerbe(55, -26, 13, -0.62, 0.9) + kerbe(57, -8, 11, -0.62, 0.9), BOHLE[4]);
    t += p('M-52 -58L-26 -76L78 -76L52 -58Z', BOHLE[2]) + p('M-43.4 -64L60.6 -64L62.6 -65.4L-41.4 -65.4ZM-34.8 -70L69.3 -70L71.3 -71.4L-32.8 -71.4Z', BOHLE[1]);
    t += re(-52, -58, 104, 58, BOHLE[0]) + re(-52, -39.6, 104, 2.2, BOHLE[3]) + re(-52, -20.4, 104, 2.2, BOHLE[3]) + re(-52, -58, 104, 2.4, '#F2CF9C');
    t += p(kerbe(-34, -50, 34, 0, 1) + kerbe(12, -46, 26, 0.02, 1) + kerbe(-20, -30, 40, 0, 1.1) + kerbe(20, -26, 18, 0, 0.9) + kerbe(-36, -10, 30, 0.01, 1) + kerbe(6, -7, 32, 0, 1) + kerbe(-6, -14, 18, 0, 0.8), BOHLE[1]);
    t += zeichenauf;
    for (const x of [-52, 39]) t += re(x, -58, 13, 58, '#D9A468') + re(x + 10.4, -58, 2.6, 58, BOHLE[1]) + re(x, -58, 13, 2.4, '#F2CF9C') + [-49, -30, -10].map((y) => k(x + 5, y, 1.5, EISEN[1])).join('');
    return t;
  };
  /** Fass, stehend, Boden Mitte (0,0), Höhe 74, Breite 58 */
  const fass = () => {
    const d = 'M-22 -72C-31 -52 -31 -22 -22 0C-12 6 12 6 22 0C31 -22 31 -52 22 -72Z';
    let t = p(d, '#B9764D');
    t += schnitt(d, p('M6 -80C16 -52 16 -20 6 8L40 8L40 -80Z', BOHLE[1]) + p('M-24 -72C-33 -52 -33 -22 -24 2L-17 4C-25 -20 -25 -52 -17 -70Z', '#E7B086') +
      l('M-13 -70C-19 -50 -19 -20 -13 4M-2 -69C-4 -48 -4 -20 -2 6M10 -70C14 -48 14 -20 10 4M19 -72C26 -50 26 -20 19 2', BOHLE[3], 1.2) + p(kerbe(-10, -44, 16, 1.5, 0.9) + kerbe(4, -30, 16, 1.55, 0.9) + kerbe(-22, -34, 14, 1.5, 0.9), BOHLE[3]));
    const reif = (y, w, b) => { const u = `M${-w} ${y}C${-w * 0.5} ${y + 6} ${w * 0.5} ${y + 6} ${w} ${y}L${w} ${y + b}C${w * 0.5} ${y + b + 6} ${-w * 0.5} ${y + b + 6} ${-w} ${y + b}Z`; return p(u, EISEN[0]) + schnitt(u, re(w * 0.2, y - 4, w, b + 14, EISEN[1]) + re(-w * 0.8, y - 4, w * 0.24, b + 14, EISEN[2])); };
    t += reif(-62, 26.4, 5) + reif(-39, 29.2, 5) + reif(-13, 27.4, 5.4);
    t += e(0, -72, 22.4, 6.6, '#8C4C2E') + e(0, -72, 19, 5, BOHLE[3]) + p('M-19 -72A19 5 0 0 1 19 -72C10 -69.6 -10 -69.6 -19 -72Z', BOHLE[4]) + l('M-21 -73C-16 -77 -4 -78.4 6 -78', '#E7B086', 1.3);
    return t;
  };
  /** Flaschenpost, liegend, Hals nach links, Mitte (0,0), Länge rund 84 */
  const flaschenpost = () => {
    const d = 'M34 -13C38 -13 40 -10 40 -6L40 6C40 10 38 13 34 13L-6 13C-14 13 -18 6 -26 5L-34 5L-34 -5L-26 -5C-18 -6 -14 -13 -6 -13Z';
    return p('M-44 -4L-34 -4.4L-34 4.4L-44 4Z', BOHLE[0]) + p('M-44 1L-34 1L-34 4.4L-44 4Z', BOHLE[1]) + p(d, '#4FB09A') +
      p('M-2 -7L28 -8.4C31 -8.4 31 7.4 28 7.4L-2 7C-4.6 7 -4.6 -7 -2 -7Z', '#FBF0CF') + p('M-2 1.6L30 1.4C30 5 29.4 7.4 28 7.4L-2 7C-3.4 7 -4 4 -4 1.6Z', '#D9C08A') + p('M28 -8.4C31 -8.4 31 7.4 28 7.4C25.6 7.4 25.6 -8.4 28 -8.4Z', '#D9C08A') + p('M9 -7.6L14 -7.8L14 7.2L9 7.2Z', '#B08A3E') +
      schnitt(d, p('M-40 6C-20 6 -10 7 44 7L44 16L-40 16Z', '#2C7A6B', 'opacity=".75"') + p('M-34 -3.2L-26 -3.2C-18 -4 -13 -10.6 -6 -10.6L30 -10.6C20 -8 0 -8 -8 -6C-16 -1.6 -24 -1.4 -34 -1.4Z', '#C9F0E2') + p(kerbe(8, 9.6, 24, 0, 0.9) + kerbe(-14, 7.6, 12, 0.3, 0.8), '#A6E0CB')) +
      p('M-36 -6.4L-32 -6.4L-32 6.4L-36 6.4Z', '#2C7A6B') + p('M-36 -6.4L-32 -6.4L-32 -2L-36 -2Z', '#A6E0CB');
  };
  /** Krabbe in stolzer Haltung mit Napfschnecke als Hut, rechte Schere hoch. last kommt in die Schere */
  const krabbeStolz = (last = '') => {
    const a = F.rot, b = F.rotTief, c = F.rotHell;
    let t = l('M-24 -14C-40 -18 -48 -12 -54 0M-22 -9C-34 -9 -40 -5 -43 2M24 -14C40 -18 48 -12 54 0M22 -9C34 -9 40 -5 43 2', b, 5.4);
    t += l('M-28 -27C-46 -34 -56 -26 -52 -17C-49 -11 -42 -10 -36 -13', a, 7.4) + l('M28 -28C44 -34 52 -48 47 -66', a, 7.6);
    const schere = p('M0 6C-12 2 -16 -10 -10 -22C-7 -16 -4 -13 0 -12C1 -18 4 -24 10 -27C16 -14 12 2 0 6Z', a) + p('M10 -27C16 -14 12 2 0 6C6 -4 8 -14 10 -27Z', b) + p(kerbe(-8, -8, 9, 1.2, 1.1), c);
    t += setze(schere, -36, -14, 0.92, 118) + last + setze(schere, 46, -66, 1.16, 4);
    t += l('M-9 -34V-47M9 -34V-47', a, 4.6) + k(-9.4, -50, 7, F.papier) + k(9.4, -50, 7, F.papier) + k(-6.8, -51.4, 3.4, T) + k(12, -51.4, 3.4, T) + k(-7.8, -52.8, 1.2, F.papier) + k(11, -52.8, 1.2, F.papier);
    const panzer = 'M-35 -21C-36 -26 -33 -29 -31 -29C-31 -33 -27 -36 -24 -35C-22 -39 -17 -41 -14 -39.4C-10 -43 -4 -43 0 -41C4 -43 10 -43 14 -39.4C17 -41 22 -39 24 -35C27 -36 31 -33 31 -29C33 -29 36 -26 35 -21C35 -6 18 0 0 0C-18 0 -35 -6 -35 -21Z';
    t += p(panzer, a) + schnitt(panzer, p('M-36 -12C-18 -2 18 -2 36 -15L36 4L-36 4Z', b) + p('M23 -44C30 -30 30 -14 20 0L40 0L40 -44Z', b) + p(kerbe(-27, -29, 14, -0.45, 1.4) + kerbe(-9, -36.4, 18, 0, 1.3), c) + k(-21, -23, 2, c) + k(-26, -18, 1.4, c));
    // Hut: Napfschnecke, schief aufgesetzt
    t += setze(p('M-15 1C-10 -9 -4 -16 2 -17.6C9 -14 12 -8 15 1C8 5 -8 5 -15 1Z', '#FBF0CF') + p('M2 -17.6C9 -14 12 -8 15 1C11 3 7 3.8 3 4C6 -3 5 -11 2 -17.6Z', '#D9C08A') + p(kerbe(1, -15, 17, 2.3, 1.4) + kerbe(1.6, -15, 17, 1.84, 1.3) + kerbe(2.4, -15, 17, 1.36, 1.3) + kerbe(3, -15, 17, 0.92, 1.3), '#B9764D') + p('M-15 1C-8 5 8 5 15 1C8 2.6 -8 2.6 -15 1Z', '#B08A3E'), -24, -35, 0.98, -26);
    for (const [x, y, r] of [[20, -32, 3], [26.4, -27.4, 2.3], [20.6, -25.4, 1.8]]) t += k(x, y, r, '#F3E4C4') + k(x + 0.4, y + 0.3, r * 0.42, '#8C4C2E');
    t += p('M-10 -18C-5 -11 6 -10.6 13 -19.4C10 -8 -5 -7 -10 -18Z', '#5A150D') + l('M-10 -18C-5 -12 6 -11.6 13 -19.4M-12 -19.6L-9 -17.4M12 -21.4L14.6 -18.4', T, 1.8);
    return t;
  };
  /** Fischernetz als Haufen mit Korkschwimmern, Boden bei y = 8, Breite rund 130 */
  const netz = ({ garn = '#2F5D57', grund = '#8FA98C' } = {}) => {
    const d = 'M-64 8C-58 -6 -46 -14 -30 -15C-16 -22 6 -24 22 -18C38 -18 54 -8 66 8C36 14 -34 14 -64 8Z';
    let a = '';
    for (let i = -9; i < 11; i++) a += `M${i * 8 - 14} 16Q${i * 8 - 2} ${-6 - (i % 3)} ${i * 8 + 22} -28M${i * 8 + 14} 16Q${i * 8 + 4} ${-8 + (i % 2) * 2} ${i * 8 - 20} -28`;
    let t = p(d, grund) + schnitt(d, p('M10 -30C40 -16 40 4 20 20L80 20L80 -30Z', garn, 'opacity=".28"') + l(a, garn, 1.25));
    t += tau([[-66, 9], [-56, -5], [-42, -13], [-28, -15], [-8, -21], [14, -20], [34, -16], [52, -7], [67, 9]], 3.6);
    const kork = (x, y, w) => setze(re(-7, -4.6, 14, 9.2, '#E39A4B', 'rx="3.4"') + p('M-7 1L7 1L7 1.4C7 3.4 5.4 4.6 3.6 4.6L-3.6 4.6C-5.4 4.6 -7 3.4 -7 1.4Z', '#B9692A') + p(kerbe(-5, -2.4, 9, 0, 0.8), '#F9CF94'), x, y, 1, w);
    return t + kork(-50, -9, -36) + kork(-19, -18.6, -14) + kork(16, -19.6, 6) + kork(45, -11, 32);
  };
  /** Seestern, Mitte (0,0), Radius 12 */
  const seestern = (farbe = '#F0A24A', tief = '#C9742A') => {
    let d = '', n = '';
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 - 1.3, q = a + PI / 5; d += `${i ? 'L' : 'M'}${z(cos(a - 0.12) * 12)} ${z(sin(a - 0.12) * 12)}L${z(cos(a + 0.12) * 12)} ${z(sin(a + 0.12) * 12)}L${z(cos(q) * 4.8)} ${z(sin(q) * 4.8)}`; n += kerbe(cos(a) * 1.5, sin(a) * 1.5, 8, a, 0.8); }
    return p(d + 'Z', tief, 'transform="translate(1 1.4)"') + p(d + 'Z', farbe) + p(n, '#FBD9A0');
  };

  /* ---------- Szene 3: Strandgut ---------- */
  const strandgut = () => {
    const { kristall, funkeln } = NH.g.requisiten;
    const himmel = verlauf('#8AD0DB', '#FBF1D0');
    let t = himmel.def + re(8, 8, 284, 80, himmel.url);
    t += strahlen({ x: 46, y: 40, von: 26, bis: 130, n: 28, farbe: '#FFF8DF', breite: 2.4, seed: 24 }) + k(46, 40, 18, '#FFF8DF');
    t += wolke(214, 36, 70, F.papier, { seed: 9, linie: '#BFE0DD', hoehe: 0.24 });
    // Wrack am Horizont
    t += p('M226 80L232 66L264 72L260 80Z', BOHLE[3]) + p('M232 66L264 72L263 75L231 69Z', BOHLE[1]) + l('M244 70L252 42M238 56L258 62', BOHLE[3], 2.2) + p('M249 48L264 56L258 64L247 61Z', '#FFF6E2') + p('M258 52.8L264 56L258 64L253 62.6Z', '#D9C8A4');
    // Meer und Brandung
    t += re(8, 78, 284, 60, '#1F7F8A') + re(8, 78, 284, 6, '#5DB6BC') + kerben({ x: 8, y: 86, w: 284, h: 26, winkel: 0, abstand: 6, laenge: 18, farbe: '#6FC2C0', seed: 91, dichte: 0.5 }) + p(kerbe(218, 81, 54, 0, 1.4), F.papier);
    const w1 = [[4, 124], [22, 117], [44, 119], [58, 114], [84, 117], [104, 121], [128, 116], [160, 120], [178, 114], [204, 118], [226, 112], [250, 116], [270, 111], [298, 116]];
    t += p('M8 114C40 104 70 108 104 112C150 106 190 110 230 104C256 102 276 104 292 106L292 130L8 130Z', '#3FA9B5') + p(bausch(w1, 0.62) + 'L298 150L4 150Z', F.papier) + p('M8 126C30 121 60 124 90 125C130 122 170 125 210 121C240 119 270 121 292 119L292 160L8 160Z', '#7ACFD0') + p(kerbe(20, 128, 40, 0, 1.6) + kerbe(80, 129, 50, 0, 1.6) + kerbe(206, 126, 46, -0.03, 1.6) + kerbe(236, 131, 40, 0, 1.4), F.papier);
    // Strand, die Flut geht zurück
    t += p('M8 141C34 131 62 145 96 138C140 130 170 141 212 134C246 128 270 137 292 130L292 250L8 250Z', F.papier) + p('M8 145C34 135 62 149 96 142C140 134 170 145 212 138C246 132 270 141 292 134L292 250L8 250Z', '#CDAE70') + p(kerbe(20, 150, 46, 0.03, 1.8) + kerbe(210, 146, 60, -0.05, 1.8) + kerbe(70, 154, 34, 0, 1.4), '#A6DEDC') + p('M8 163C40 152 70 166 110 158C160 148 190 160 230 152C254 148 276 154 292 150L292 250L8 250Z', '#F0DBA5');
    t += kerben({ x: 8, y: 164, w: 284, h: 80, winkel: 0.03, abstand: 10, laenge: 24, farbe: '#D8BC7C', seed: 93, dichte: 0.55 }) + kerben({ x: 8, y: 164, w: 284, h: 80, winkel: 0.03, abstand: 14, laenge: 18, farbe: '#FBF0CF', seed: 95, dichte: 0.55 });
    t += p('M10 180C14 172 28 175 38 172C48 168 64 170 70 176C76 183 62 186 52 184C42 189 14 190 10 180Z', '#CDAE70') + p('M13 180.6C17 174.6 30 177 40 174C50 171 62 172.4 67 177C70 182 60 183.4 51 182C40 186.4 16 187.4 13 180.6Z', '#A6DEDC') + p(kerbe(20, 180, 24, -0.04, 1.3) + kerbe(46, 176.6, 16, 0, 1), F.papier);
    let spur = '';
    for (let i = 0; i < 7; i++) for (const v of [-1, 1]) spur += kerbe(24 + i * 7.4 + v * 1.5, 160 - i * 0.9 + v * 2.6 + (i % 2), 3.4, 0.5 * v, 0.9);
    t += p(spur, '#A88748');
    // Fass, im Sand versunken
    t += p('M222 214C240 204 282 206 298 214L298 222L222 222Z', '#B99550', 'opacity=".7"') + setze(fass(), 238, 218, 1.12, 11);
    t += p('M196 222C206 212 214 208 226 210C240 214 258 214 276 208C286 206 292 208 298 212L298 236L196 236Z', '#F0DBA5') + p('M196 222C206 212 214 208 226 210C240 214 258 214 276 208C268 214 250 219 234 217C218 214 206 218 196 222Z', '#FBF0CF');
    // Kiste mit Krabbe
    t += p('M80 224L196 212C214 214 224 222 220 230L88 236Z', '#B99550', 'opacity=".7"');
    const schirm = p('M-13 -26C-13 -36 -5 -40 0 -40C5 -40 13 -36 13 -26C10 -29 7 -29 4.4 -26C2 -29 -2 -29 -4.4 -26C-7 -29 -10 -29 -13 -26Z', BOHLE[3]) + l('M0 -28V-14C0 -10.6 5 -10.6 5 -14', BOHLE[3], 2) + p('M-12 -44L-10.6 -48L-9.4 -44A1.5 1.5 0 0 1 -12 -44ZM9.4 -44L10.6 -48L12 -44A1.5 1.5 0 0 1 9.4 -44Z', BOHLE[3]);
    t += setze(kiste({ zeichenauf: setze(schirm, -6, -0.5, 1) }), 130, 222, 0.98, -5);
    t += p('M64 232C72 222 84 219 98 221C120 226 150 222 172 217C186 214 200 214 214 220L214 250L64 250Z', '#F0DBA5') + p('M64 232C72 222 84 219 98 221C120 226 150 222 172 217C186 214 200 214 214 220C196 218 184 220 170 223C146 229 118 231 98 227C84 224 74 226 64 232Z', '#FBF0CF');
    t += e(140, 160, 44, 6, BOHLE[3], 'opacity=".4" transform="rotate(-5 140 160)"') + setze(krabbeStolz(setze(kristall(42, 17, 0.08), 48, -84, 1, 6)), 136, 160, 1.06);
    t += funkeln(206, 26, 8) + funkeln(170, 44, 5) + funkeln(166, 22, 3.4);
    // Netz, Tau, Flasche, Seestern
    t += e(236, 243, 62, 5, '#B99550', 'opacity=".6"') + setze(netz(), 238, 234, 0.92, -2);
    t += tau([[140, 250], [150, 236], [168, 232], [182, 238], [174, 246], [160, 243], [164, 234], [178, 228]], 5.4);
    t += e(62, 226, 36, 4.6, '#B99550', 'opacity=".6"') + setze(flaschenpost(), 56, 212, 0.92, 13) + p('M52 234C60 224 76 222 100 228L100 236L52 236Z', '#F0DBA5') + p('M52 234C60 224 76 222 100 228C84 226 66 227 52 234Z', '#FBF0CF');
    t += setze(seestern(), 27, 229, 0.8, 10);
    return kurz(t);
  };

  /* ---------- Strandvogt: Requisiten ---------- */
  /** Sturmlaterne, hängt am Ring bei (0,0), Höhe 46 */
  const laterne = ({ schein = true } = {}) =>
    (schein ? k(0, 27, 31, '#FFE58A', 'opacity=".22"') + k(0, 27, 21, '#FFE58A', 'opacity=".3"') : '') +
    l('M-9 20C-13 6 -6 0 0 0C6 0 13 6 9 20', EISEN[1], 1.8) + re(-4, 5, 8, 5, F.klippe[1]) + p('M-7 9L7 9L10 15L-10 15Z', F.messing) + p('M1 9L7 9L10 15L1 15Z', F.klippe[1]) +
    p('M-8 15L8 15C11.4 22 11.4 31 8 37L-8 37C-11.4 31 -11.4 22 -8 15Z', '#FFE58A') + p('M3 15L8 15C11.4 22 11.4 31 8 37L3 37C5 31 5 22 3 15Z', '#F3BE4A') + p('M0 35C-6 33 -4.6 26 0 19C4.6 26 6 33 0 35Z', '#F08A24') + p('M0 35C-3 33.6 -2.6 30 0 26C2.6 30 3 33.6 0 35Z', '#FFF9EA') +
    l('M-10.6 26C-5 28 5 28 10.6 26', EISEN[1], 1.3) + p('M-6.6 17C-9 22 -9 29 -7 34', 'none', 'stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"') +
    p('M-11 37L11 37L12.6 45L-12.6 45Z', F.messing) + p('M2 37L11 37L12.6 45L2 45Z', F.klippe[1]) + re(-10.6, 38.4, 11, 1.6, F.klippe[3]);
  /** Klemmbrett mit Liste, Mitte (0,0), 34 x 46 */
  const klemmbrett = () => {
    let t = re(-17, -21, 34, 46, BOHLE[1], 'rx="2.4"') + re(-17, -21, 3, 46, BOHLE[0], 'rx="1.4"') + re(12, -19, 5, 44, BOHLE[3], 'rx="1.4"') + p('M-13 -17L13 -17L13 21L-10 21L-13 18Z', F.papier) + p('M-13 18L-10 18L-10 21Z', '#C3D0CA');
    let z1 = '';
    [-9, -3, 3, 9].forEach((y, i) => { z1 += kerbe(-4, y, 12 - (i % 2) * 3, 0, 1); });
    t += p(z1, EISEN[0]) + l('M-10.4 -9.4L-9 -7.8L-6.6 -11M-10.4 -3.4L-9 -1.8L-6.6 -5M-10.4 2.6L-9 4.2L-6.6 1', F.meer, 1.3);
    return t + k(6, 14, 4.6, F.rot) + k(6, 14, 2.9, 'none', `stroke="${F.rotHell}" stroke-width=".9"`) + p('M-7 -24L7 -24L8 -16L-8 -16Z', F.messing) + p('M1 -24L7 -24L8 -16L1 -16Z', F.klippe[1]) + k(0, -23, 2.4, F.klippe[1]);
  };
  /** Daunensack, zugebunden, Boden Mitte (0,0), Höhe 52, Breite 46 */
  const daunensack = () => {
    const d = 'M-4 -40C-16 -36 -24 -20 -22 -6C-21 1 -14 1 0 1C14 1 21 1 22 -6C24 -20 16 -36 4 -40Z';
    return p('M-5 -40C-10 -46 -12 -50 -9 -52C-5 -50 -3 -53 0 -53C4 -53 5 -50 9 -51C12 -49 9 -45 5 -40Z', '#E9DCC0') + p('M1 -53C4 -53 5 -50 9 -51C12 -49 9 -45 5 -40L1 -40Z', '#C9B48C') + p(d, '#F3EAD4') +
      schnitt(d, p('M6 -42C16 -28 18 -12 8 4L30 4L30 -42Z', '#D3C09A') + p(kerbe(-14, -26, 18, 1.75, 1.1) + kerbe(-5, -34, 20, 1.6, 1.1) + kerbe(3, -34, 16, 1.4, 1) + kerbe(-8, -14, 12, 1.6, 0.9) + kerbe(12, -24, 14, 1.4, 1), '#B59F72')) + l('M-6 -40C-2 -38 2 -38 6 -40', BOHLE[1], 2.8) + l('M5 -40C10 -38 11 -34 9 -30', BOHLE[1], 1.5);
  };
  /** Anhänger mit Siegel, Schnur bei (0,0) */
  const zettel = () => l('M0 0L2 6', BOHLE[3], 1) + p('M-4 9L2 5L8 9L8 24L-4 24Z', F.papier) + p('M5 7L8 9L8 24L5 24Z', '#CBD8D2') + k(2, 17.4, 3, F.rot) + k(2, 9, 1.1, BOHLE[3]);

  /* ---------- Szene 4: Strandvogt ---------- */
  const strandvogt = () => {
    const { scheibe, sode, kristall, feder } = NH.g.requisiten;
    const himmel = verlauf('#5A4480', '#F7A873');
    let t = himmel.def + re(8, 8, 284, 160, himmel.url);
    t += strahlen({ x: 138, y: 112, von: 70, bis: 210, n: 36, a0: PI, a1: PI * 2, farbe: '#F9C98E', breite: 3.4, seed: 34, mehr: 'opacity=".7"' });
    t += p('M34 113L-4 98L-4 128ZM34 113L96 92L96 134Z', '#FFE9A8', 'opacity=".6"') + k(138, 112, 64, '#FFE7B4');
    // Meer, Leuchtturm
    t += re(8, 152, 284, 40, '#3F5C86') + re(8, 152, 284, 5, '#F7A873') + kerben({ x: 8, y: 156, w: 284, h: 20, winkel: 0, abstand: 5, laenge: 18, farbe: '#F2A07A', seed: 101, dichte: 0.6 });
    t += p('M8 156L8 147C20 142 42 143 56 156Z', '#3A2C56') + p('M8 147C20 142 42 143 56 156C44 149 24 146 8 150Z', '#7E5A86') + setze(leuchtturm({ fels: false }), 34, 148, 0.45);
    // Kai
    t += re(8, 178, 284, 72, '#7A5264') + p('M8 178H292V182H8Z', '#C98A86') + l('M8 189H292M8 200H292M8 213H292M8 229H292', '#4F3450', 1.6) + l('M60 182V189M196 182V189M20 189V200M214 200V213M262 189V200M30 213V229M206 213V229M284 200V213M240 229V245', '#4F3450', 1.4) + kerben({ x: 8, y: 184, w: 284, h: 62, winkel: 0, abstand: 9, laenge: 18, farbe: '#A8717A', seed: 103, dichte: 0.45 });
    // Beschlagnahmte Waren
    t += p('M196 232L292 224L292 236L210 238Z', '#3A2540', 'opacity=".7"');
    for (const [x, i] of [[274, 1], [246, 2], [218, 3]]) t += setze(scheibe(14, i), x, 216, 1);
    const strohzeichen = setze(NH.g.zeichen.stroh(BOHLE[3], BOHLE[0]), -7, -29.4, 1.5);
    t += setze(kiste({ zeichenauf: strohzeichen }), 236, 202, 0.68);
    const torf = (i, x, y) => setze(schnitt('M0 0H27V11H0Z', sode(27, 11, i)), x, y);
    t += torf(3, 202, 151) + torf(4, 230, 151) + torf(5, 202, 139.4) + torf(6, 230, 139.4) + torf(7, 216, 127.8);
    t += setze(kristall(36, 14, 0.1), 224, 129, 1, -5) + setze(kristall(24, 10, 0), 237, 129, 1, 13);
    t += setze(feder(), 268, 124, 0.42, 24) + setze(daunensack(), 270, 162, 0.86) + setze(zettel(), 277, 132, 0.86, -8) + setze(zettel(), 262, 164, 0.86, 5);
    // Vogt
    const H = ['#A9705A', '#7C4B3D', '#C9937A', '#F1D3BE'], [M0, M1, M2] = [F.messing, F.klippe[1], F.klippe[3]];
    let v = tiere.walross();
    // strenger Blick: ein Auge schmal, eines hinter dem Monokel
    v += p('M-19.4 -107.2L-8 -105.2L-9 -101.2L-18.8 -104.2Z', H[0]) + l('M-19 -104.4L-9 -101.4', T, 2) + l('M-18 -98.2C-15.6 -97 -12.8 -97 -10.6 -98.2', H[1], 1.2) + p('M-27 -112C-12 -118 12 -118 27 -112C18 -103.2 -18 -103.2 -27 -112Z', '#071C22');
    v += k(14, -103, 7.2, '#F1D3BE', 'opacity=".35"') + k(14, -103, 3.4, T) + k(12.8, -104.4, 1.2, F.papier) + k(14, -103, 7.2, 'none', `stroke="${M0}" stroke-width="2"`) + l('M8.6 -106.4C9.6 -109 12 -110.4 14.6 -110.4', M2, 1.2) + `<path d="M20.6 -100C30 -92 36 -84 34 -74" fill="none" stroke="${M0}" stroke-width="1.2" stroke-dasharray="1.8 1.2"/>`;
    v += p('M-11.3 -60C-9 -58.4 -6.4 -58.4 -4 -60L-4.5 -54.6C-6.4 -53.4 -8.8 -53.4 -10.4 -54.6Z', M0) + p('M-7 -58.8C-6 -58.9 -5 -59.3 -4 -60L-4.5 -54.6L-6.6 -53.8Z', M1);
    // Orden
    for (const [x, c] of [[-39, '#F2A07A'], [-31.5, F.kluft[2]], [-24, F.gischt]]) v += re(x, -45, 5.4, 7, c) + re(x + 3.4, -45, 2, 7, T, 'opacity=".25"') + k(x + 2.7, -35.4, 3, M0) + k(x + 2, -36.2, 1, M2);
    // Schulterstücke
    const schulter = (f) => l(`M${41 * f} -62L${40 * f} -54M${45 * f} -62L${45.4 * f} -53.4M${49 * f} -63.4L${50.6 * f} -55M${53 * f} -66L${55.6 * f} -58.4`, M1, 2.4) + p(`M${37 * f} -80C${46 * f} -80 ${55 * f} -73 ${56 * f} -65C${52 * f} -60 ${43 * f} -59 ${37 * f} -61C${34 * f} -67 ${34 * f} -75 ${37 * f} -80Z`, M0) + p(`M${56 * f} -65C${52 * f} -60 ${43 * f} -59 ${37 * f} -61L${36 * f} -64C${43 * f} -62 ${50 * f} -63 ${54.6 * f} -69Z`, M1) + l(`M${39.4 * f} -77C${46 * f} -77 ${51 * f} -73 ${52.6 * f} -69`, M2, 1.3);
    // linker Arm mit Laterne
    v += strahlen({ x: -77, y: -31, von: 15, bis: 33, n: 20, farbe: '#FFE58A', breite: 1.5, seed: 6 }) + setze(laterne({ schein: false }), -77, -54, 0.84);
    v += p('M-30 -84C-46 -84 -64 -76 -74 -62L-66 -48C-58 -53 -50 -53 -44 -47L-28 -56Z', F.meerTief) + p('M-70.6 -56L-66 -48C-58 -53 -50 -53 -44 -47C-41 -44 -42 -52 -47 -56C-54 -60 -63 -60 -70.6 -56Z', '#083640') + p(kerbe(-60, -68, 18, -0.42, 1) + kerbe(-52, -64, 14, -0.2, 0.9), F.meer) + p('M-74 -62L-66 -48L-60.6 -51.6L-68.4 -66.6Z', M0) + p('M-69 -53.4L-66 -48L-60.6 -51.6L-63.4 -56.8Z', M1) + p('M-74 -62C-82 -64 -88 -57 -85 -51C-81 -46 -73 -45 -66 -48Z', H[0]) + p('M-85 -51C-81 -46 -73 -45 -66 -48L-67.4 -50.6C-74 -48.6 -81 -49 -85 -51Z', H[1]) + schulter(-1);
    // rechter Arm mit Klemmbrett
    v += setze(klemmbrett(), 25, -40, 0.96, 7) + p('M34 -80C48 -72 58 -50 56 -30C52 -22 40 -20 32 -22L30 -34C38 -36 40 -44 36 -56Z', F.meerTief) + p('M46 -70C54 -58 58 -44 56 -30C52 -22 40 -20 32 -22L31 -27C42 -26 50 -34 46 -70Z', '#083640') + p('M38 -21.6L36.6 -35C34.6 -34.4 32.4 -34.2 30 -34L32 -22C34 -21.6 36 -21.5 38 -21.6Z', M0) + p('M32 -22L30 -34C24 -34.6 17.4 -30.6 19.6 -25.4C21.6 -21 27 -20 32 -22Z', H[0]) + p('M32 -22L31.4 -25.6C27 -24 23 -24 19.8 -25C22 -21 27 -20 32 -22Z', H[1]) + schulter(1);
    t += setze(v, 138, 262, 1.42);
    return kurz(t);
  };

  /** Papageitaucher von hinten mit Rucksack und Wanderstab, Füße bei (0,0), Höhe rund 104 */
  const wanderer = () => {
    const M0 = F.messing, M1 = F.klippe[1];
    let t = l('M31 2L25 -98', BOHLE[3], 3.4) + l('M30.2 2L24.2 -98', BOHLE[0], 1.4) + l('M25 -98C27 -103 34 -103 35 -97', BOHLE[3], 2.4) + setze(laterne({ schein: false }), 35, -97, 0.44);
    t += p('M-16 -6C-20 -1 -22 1 -26 3L-6 3L-5 -6ZM16 -6C20 -1 22 1 26 3L6 3L5 -6Z', F.rot) + p('M-9 -12L0 8L9 -12Z', T);
    const d = 'M-15 -80C-30 -66 -34 -30 -24 -10C-14 -2 14 -2 24 -10C34 -30 30 -66 15 -80Z';
    t += p(d, T) + schnitt(d, p('M-24 -66C-34 -46 -34 -24 -26 -6L-17 -4C-26 -24 -26 -46 -18 -68Z', F.papier) + p('M27 -60C31 -44 30 -24 24 -6L18 -4C24 -24 25 -44 21 -64Z', '#A9BDB8'));
    t += p('M-20 -72C-32 -60 -38 -38 -34 -20C-28 -24 -20 -40 -18 -56Z', '#24474F') + p(kerbe(-24, -62, 28, 1.95, 1.2), '#5F8389') + p('M18 -72C30 -64 36 -52 30 -42C26 -38 22 -42 20 -50Z', '#1B353C');
    // Kopf im Profil
    t += p('M-20 -92C-22 -104 -12 -112 1 -111C15 -110 22 -100 20 -88C18 -76 10 -70 0 -70C-11 -70 -19 -78 -20 -92Z', T) + p('M-19 -96C-16 -104 -4 -105 2 -99C5 -93 3 -84 -4 -82C-12 -80 -19 -84 -19 -96Z', '#EDF1EA');
    t += p('M-17 -101C-27 -102 -36 -95 -39 -86C-33 -81 -25 -80 -17 -82Z', F.rot) + p('M-38 -86.6C-33 -81 -25 -80 -17 -82L-17.6 -88Z', F.rotTief) + p('M-17 -101C-20.6 -101.6 -24 -101 -27 -99.6L-25 -81C-22 -80.8 -19.4 -81.4 -17 -82Z', '#43616B') + l('M-27 -99.6L-25 -81', F.klippe[2], 2) + k(-9.6, -94, 3.6, F.rot) + k(-9.6, -94, 2.3, T);
    // Rucksack
    t += re(-17, -66, 34, 40, M1, 'rx="7"') + re(-17, -66, 27, 40, M0, 'rx="7"') + p('M-17 -58C-17 -64 -13 -66 -10 -66L10 -66C14 -66 17 -64 17 -58L17 -47C8 -43 -8 -43 -17 -47Z', M1) + p('M-17 -58C-17 -64 -13 -66 -10 -66L4 -66L4 -44.4C-4 -44 -12 -44.8 -17 -47Z', F.klippe[2]) + re(-3, -50, 5, 10, BOHLE[3], 'rx="1"') + k(-0.5, -42.4, 1.5, F.papier) + re(-11, -38, 20, 9, M1, 'rx="2"');
    t += re(-20, -76, 40, 11, F.meer, 'rx="5.5"') + re(-20, -76, 40, 4, '#5DB6BC', 'rx="2"') + re(-13, -76, 3.4, 11, BOHLE[3]) + re(9, -76, 3.4, 11, BOHLE[3]) + k(19, -70.5, 4.2, '#A9DAD2') + k(19, -70.5, 2, F.meer);
    return t;
  };

  /* ---------- Szene 5: Längster Steg ---------- */
  /** Moorinsel aus einer Umrisslinie: Spiegelung, Torfkante, Moos, helle Oberseite */
  const moor = (d, { grund = '#8C9140', ufer = '#4A3A22', spiegel = '#1C6A72', kante = 3 } = {}) =>
    p(d, spiegel, `transform="translate(0 ${eins(kante * 2.2)})"`) + p(d, ufer, `transform="translate(0 ${kante})"`) + p(d, grund);
  /** Heidepolster: flache Linsen um (x,y) */
  const heide = (x, y, s, seed = 1) => {
    const r = zufall(seed * 19 + 2); let a = '', b = '';
    for (let i = 0; i < 5; i++) { const px = x + (r() - 0.5) * 26 * s, py = y + (i - 2) * 1.7 * s, lg = (13 + r() * 9) * s; a += kerbe(px - lg / 2, py, lg, 0, 3 * s); b += kerbe(px - lg * 0.36, py - 0.9 * s, lg * 0.6, 0, 1.2 * s); }
    return p(a, '#B5668C') + p(b, '#E0A0BE');
  };
  /** Kiefer in der Ferne, schlicht */
  const fernkiefer = (x, y, h) => setze(p('M-1.4 0H1.4V-12H-1.4Z', '#5D5A38') + p('M0 -100L14 -66H8L20 -38H11L26 -8H-26L-11 -38H-20L-8 -66H-14Z', '#5F8F55') + p('M0 -100L14 -66H8L20 -38H11L26 -8H2Z', '#3E6E48'), x, y, h / 100);

  const laengster = () => {
    const { wollgras } = NH.g.requisiten;
    const himmel = verlauf('#F4A97C', '#FDEBC2'), M0 = '#B7B055', M1 = '#D8D07E';
    let t = himmel.def + re(8, 8, 284, 104, himmel.url);
    t += strahlen({ x: 112, y: 84, von: 38, bis: 200, n: 32, a0: PI * 0.96, a1: PI * 2.04, farbe: '#FFF3D2', breite: 3, seed: 44 }) + k(112, 84, 30, '#FFF9EA');
    t += p(huegel([[8, 92], [54, 78], [100, 96], [170, 84], [230, 96], [292, 82]], 110), '#D79AA0') + p(huegel([[8, 101], [70, 94], [140, 101], [220, 95], [292, 101]], 110), '#A86A92');
    // Lagune mit Sonnenbahn
    t += re(8, 104, 284, 240, '#F6D9A6') + p(welle(8, 292, 113, 0.8, 71, 344), '#A9DAD2') + p(welle(8, 292, 130, 1.6, 71, 344, 0.4), '#6CC0BE') + p(welle(8, 292, 160, 2.2, 95, 344, 0.2), '#3FA3A8') + p(welle(8, 292, 206, 3, 142, 344, 0.6), '#2A8C93') + p(welle(8, 292, 268, 4, 142, 344, 0.3), '#1C7680');
    let q = '', w = '';
    const rr = zufall(77);
    for (let y = 107; y < 214; y += 3 + (y - 100) * 0.05) q += kerbe(112 - (7 + (y - 100) * 0.1) * (0.7 + rr() * 0.6), y, 14 + rr() * 14, 0, 0.6 + (y - 100) * 0.012);
    for (const [x, y, lg, hell] of [[20, 142, 22, 1], [216, 146, 20, 1], [250, 150, 26, 1], [30, 172, 26], [246, 182, 30], [18, 226, 34], [66, 238, 30], [96, 222, 24], [250, 240, 30], [224, 262, 34], [28, 262, 40], [84, 276, 30], [214, 292, 36], [104, 300, 22], [232, 318, 30]]) w += kerbe(x, y, lg, 0, 0.7 + (y - 100) * 0.007);
    t += p(w, '#8FD3CC', 'opacity=".75"') + p(q, '#FFF3D2');
    t += p(huegel([[8, 104], [60, 101.6], [110, 103], [170, 102], [292, 104]], 107.4), '#7E8A44') + setze(leuchtturm({ fels: false }), 112, 105, 0.42);
    const fern = { grund: '#9BA85E', ufer: '#5D5A38', spiegel: '#4F9C9C', kante: 1.2 };
    t += moor('M4 119C16 117 34 118 46 119C58 118 66 121 58 123C44 125 20 124 4 125Z', fern) + moor('M206 126C218 122 238 124 252 122C268 121 282 123 296 122L296 131C278 132 262 129 246 131C230 132 202 130 206 126Z', fern) + moor('M4 146C14 142 28 145 38 145C50 144 58 148 50 151C40 154 20 153 4 155Z', { ...fern, kante: 1.8 }) + moor('M232 165C244 159 262 163 274 160C284 158 290 161 296 160L296 172C282 174 266 170 254 172C242 173 226 170 232 165Z', { ...fern, kante: 2.2 });
    t += heide(266, 126.6, 0.8, 2) + heide(26, 149, 0.8, 4) + fernkiefer(236, 126, 16) + fernkiefer(247, 127, 22) + fernkiefer(258, 125, 15) + fernkiefer(20, 148, 19) + fernkiefer(31, 150, 26);
    // Steg über das Wasser
    const welt = [[-0.13, 0.385], [-0.08, 0.5], [0, 0.63], [0.14, 0.79], [0.4, 0.92], [0.7, 1.03], [0.84, 1.18], [0.66, 1.32], [0.2, 1.4], [-0.35, 1.5], [-0.92, 1.62], [-1.28, 1.83], [-1.12, 2.12], [-0.4, 2.3], [0.6, 2.46], [1.42, 2.75], [1.55, 3.25], [0.7, 3.75], [-0.8, 4.2], [-2.2, 4.9], [-2.4, 6], [-1.2, 7.4], [0.6, 9], [0.4, 12], [-1.4, 15], [-4, 19], [-7.4, 24]];
    const s = bohlensteg({ yh: 102, cx: 150, mitte: welt.map(([X, Z]) => [150 + (100 * X) / Z, 102 + 100 / Z]), breite: 0.34, bohle: 0.078, dicke: 0.03, wasser: 0.12, pfahl: 0.04, alle: 6, minPx: 3.4, feinAb: 7, ueber: -0.08, seed: 8 });
    t += s.spiegel;
    t += moor('M4 193C16 188 34 188 48 191C58 187 72 189 78 194C90 196 92 201 82 204C72 206 66 210 52 208C36 213 18 209 4 212Z') + p('M4 193C16 188 34 188 48 191C58 187 72 189 78 194C66 195 54 194 44 197C30 199 16 196 4 199Z', M0) + heide(34, 202, 1.1, 6);
    t += moor('M214 208C226 199 246 201 262 197C276 194 286 198 296 196L296 220C282 224 268 219 256 222C238 224 208 216 214 208Z') + p('M214 208C226 199 246 201 262 197C276 194 286 198 296 196L296 203C282 206 268 203 254 206C240 207 226 206 214 208Z', M0) + heide(264, 212, 1.2, 9);
    t += s.steg;
    // Ufer vorn
    t += moor('M4 286C18 276 38 280 54 284C70 284 88 292 92 302C96 312 84 318 86 328C88 338 76 346 60 352L4 352Z', { kante: 5 }) + p('M4 286C18 276 38 280 54 284C70 284 88 292 92 302C80 300 72 296 58 298C40 300 24 294 4 302Z', M0) + heide(44, 316, 1.9, 11) + p(kerbe(12, 292, 26, 0.05, 1.5) + kerbe(46, 291, 26, 0.1, 1.5) + kerbe(20, 334, 24, 0, 1.5) + kerbe(10, 308, 18, 0, 1.3), M1);
    t += moor('M296 276C282 272 268 280 254 282C238 286 220 292 214 304C210 314 222 320 220 330C220 340 234 348 250 352L296 352Z', { kante: 5 }) + p('M296 276C282 272 268 280 254 282C238 286 220 292 214 304C228 298 240 300 254 298C270 296 282 292 296 294Z', M0) + p(kerbe(232, 294, 26, -0.12, 1.5) + kerbe(262, 288, 22, -0.1, 1.5) + kerbe(230, 322, 26, 0, 1.5) + kerbe(256, 334, 24, 0, 1.5), M1);
    t += setze(schilf(58, '#6E7F33', BOHLE[3], 6, 4), 268, 304) + setze(schilf(40, '#A9A94E', null, 5, 6), 284, 312) + setze(schilf(24, '#A9A94E', null, 4, 9), 240, 312) + p(kerbe(246, 305, 44, 0, 5) + kerbe(268, 312.6, 34, 0, 5) + kerbe(229, 312.6, 22, 0, 3.4), '#8C9140') + p(kerbe(250, 306.6, 34, 0, 1.6) + kerbe(230, 314, 20, 0, 1.4), '#6E7F33');
    t += wollgras(32, 318, 66, -7, 1.05) + wollgras(50, 322, 48, 5, 0.9) + wollgras(20, 320, 40, -3, 0.8) + wollgras(68, 320, 32, 6, 0.7) + p([[32, 319], [50, 323], [20, 321], [68, 321]].map(([x, y]) => kerbe(x - 6, y, 12, 0, 2.2)).join(''), '#6E7F33');
    t += e(157, 250, 16, 2.4, BOHLE[4], 'opacity=".5"') + setze(wanderer(), 155, 249.5, 0.52);
    return kurz(t);
  };

  /* ---------- Szene 6: Lautestes Horn ---------- */
  /** Rohr mit wachsender Dicke entlang einer weichen Linie, Licht von links oben */
  const rohr = (punkte, b0, b1, [grund, tief, hell] = [F.messing, F.klippe[1], F.klippe[3]], ringe = []) => {
    const L = weich(punkte, 10), n = L.length - 1, W = (i) => b0 + (b1 - b0) * Math.pow(i / n, 1.5);
    const lage = (br, hub) => {
      const v = [], u = [];
      L.forEach(([x, y, a], i) => { const nx = -sin(a), ny = cos(a), s = (nx * -0.7 + ny * -0.7) * hub * W(i), w = (br * W(i)) / 2; v.push([x + nx * (s + w), y + ny * (s + w)]); u.unshift([x + nx * (s - w), y + ny * (s - w)]); });
      return zug(v.concat(u));
    };
    let t = p(lage(1, 0), tief) + p(lage(0.7, 0.2), grund) + p(lage(0.14, 0.32), hell);
    for (const u of ringe) {
      const i = Math.round(u * n), [x, y, a] = L[i], w = W(i) * 0.62, br = max(3, W(i) * 0.3);
      t += setze(re(-br / 2, -w, br, w * 2, tief, 'rx="1.4"') + re(-br / 2, -w, br, w * 1.36, grund, 'rx="1.4"') + re(-br / 2, -w * 0.72, br, w * 0.3, hell), x, y, 1, (a * 180) / PI);
    }
    return t;
  };
  /** Prunktrichter von vorn: gewellter Messingrand, rote Blütenblätter, dunkler Schlund. Mitte (0,0), Radius rund 70 */
  const prunktrichter = ({ n = 14, rx = 66, ry = 71, sx = 13, sy = 12 } = {}) => {
    const P = (a, f) => [cos(a) * rx * f + sx * (1 - f), sin(a) * ry * f + sy * (1 - f)];
    const W = Array.from({ length: n + 1 }, (_, i) => (i / n) * PI * 2 - PI / 2 + 0.1);
    const rand = W.map((a) => P(a, 1)), innen = W.map((a) => P(a, 0.93));
    const N = (q) => `${z(q[0])} ${z(q[1])}`;
    let t = p(bausch(rand, 0.6) + 'Z', F.klippe[1]) + p(bausch(rand.map(([x, y]) => [x - 1.3, y - 1.5]), 0.6) + 'Z', F.messing);
    let licht = '';
    for (let i = 0; i < n; i++) {
      const [ax, ay] = rand[i], [bx, by] = rand[i + 1], dx = bx - ax, dy = by - ay, s = hypot(dx, dy), r = s * 0.6, h = sqrt(r * r - (s * s) / 4), a = atan2(-dx, dy);
      if (cos(a + 2.36) > 0.05) licht += sichel((ax + bx) / 2 - (dy / s) * h - 1.3, (ay + by) / 2 + (dx / s) * h - 1.5, r - 1.4, a - 0.62, a + 0.62, 1.5);
    }
    t += p(licht, F.klippe[3]);
    const farbe = (m) => { const v = cos(m - 0.785); return v > 0.55 ? [F.rot, '#F0563C'] : v > -0.1 ? [F.rotTief, F.rot] : v > -0.7 ? ['#97251A', F.rotTief] : ['#7E1F14', '#97251A']; };
    const teile = {};
    const dazu = (c, d) => { teile[c] = (teile[c] || '') + d; };
    for (let i = 0; i < n; i++) {
      const a = W[i], b = W[i + 1], m = (a + b) / 2, [dunkel, hell] = farbe(m), A = innen[i], Bq = innen[i + 1], r = hypot(Bq[0] - A[0], Bq[1] - A[1]) * 0.6;
      const S1 = P(a, 0.24), S2 = P(b, 0.24), K = (w, f) => N(P(w, f));
      dazu(dunkel, `M${N(S1)}Q${K(a, 0.5)} ${N(A)}A${z(r)} ${z(r)} 0 0 1 ${N(Bq)}Q${K(b, 0.5)} ${N(S2)}Z`);
      const Mi = P(m, 1.0);
      dazu(hell, `M${N(S1)}Q${K(a, 0.5)} ${N(A)}A${z(r)} ${z(r)} 0 0 1 ${N(Mi)}Q${K(m, 0.5)} ${N(P(m, 0.24))}Z`);
    }
    for (const [c, d] of Object.entries(teile)) t += p(d, c);
    let kerb = '', rippen = '';
    for (let i = 0; i < n; i++) {
      const m = (W[i] + W[i + 1]) / 2, v = cos(m - 0.785), q = P(m + 0.05, 0.58);
      if (v > 0) kerb += kerbe(q[0], q[1], 21, atan2(sin(m) * ry, cos(m) * rx), 1.2);
      const o = innen[i], s = P(W[i], 0.25), w = atan2(o[1] - s[1], o[0] - s[0]) + PI / 2;
      rippen += `M${N(s)}L${z(o[0] - cos(w) * 1.7)} ${z(o[1] - sin(w) * 1.7)}L${z(o[0] + cos(w) * 1.7)} ${z(o[1] + sin(w) * 1.7)}Z`;
    }
    t += p(kerb, F.rotHell) + p(rippen, F.messing);
    const c = P(0, 0);
    return t + e(c[0], c[1], rx * 0.29, ry * 0.29, F.klippe[1]) + e(c[0] - 0.8, c[1] - 0.8, rx * 0.27, ry * 0.27, F.messing) + e(c[0], c[1], rx * 0.215, ry * 0.215, '#4A120C') + e(c[0] + 1.8, c[1] + 1.6, rx * 0.16, ry * 0.16, T) + l(`M${z(c[0] - rx * 0.24)} ${z(c[1] - 2)}A${z(rx * 0.25)} ${z(ry * 0.25)} 0 0 1 ${z(c[0] - 2)} ${z(c[1] - ry * 0.245)}`, F.klippe[3], 1.6);
  };
  /** Möwe, vom Schall aus der Bahn geworfen, Mitte (0,0), Spannweite rund 64 */
  const moeweWirbelt = () => {
    let t = p('M4 -4C12 -18 26 -26 40 -24C34 -18 32 -14 33 -8C24 -8 14 -2 8 4Z', '#C3D3D4') + p('M40 -24C34 -18 32 -14 33 -8C38 -9 41 -10 44 -13C41 -16 40 -20 40 -24Z', T);
    t += p('M15 3L30 9L26 13L31 17L14 12Z', F.papier) + p('M15 7L31 17L14 12Z', '#CBD8D2') + l('M4 11L8 22M9 10L14 20', F.klippe[1], 1.8) + p('M8 22L3 24L9 27L13 23ZM14 20L10 23L17 25L19 20Z', F.klippe[0]);
    t += p('M-20 -8C-10 -12 6 -6 17 3C18 10 8 15 -4 12C-16 9 -24 2 -20 -8Z', F.papier) + p('M-18 3C-8 10 8 12 17 5C16 12 4 15 -4 12C-12 10 -17 7 -18 3Z', '#CBD8D2');
    t += k(-20, -9, 8.4, F.papier) + p('M-27 -13L-41 -19L-28.4 -8.4ZM-28.6 -7L-40 -3L-26 -3.4Z', F.klippe[0]) + p('M-28.6 -7L-40 -3L-26 -3.4Z', F.klippe[1]) + k(-20.6, -11.4, 3.9, T) + k(-20.6, -11.4, 2.7, F.papier) + k(-21.4, -11.2, 1.2, T) + l('M-24 -17.6L-19 -18', T, 1.3);
    t += p('M-6 -4C-14 -20 -14 -34 -4 -46C-3 -39 1 -35 6 -34C8 -22 8 -10 6 -1Z', '#8FA6AB') + p('M-4 -46C-3 -39 1 -35 6 -34C5 -39 5 -43 7 -48C3 -49 -1 -49 -4 -46Z', T) + p(kerbe(-3, -10, 20, -1.5, 1.2) + kerbe(2, -8, 18, -1.45, 1), '#D3E2E2');
    return t;
  };

  /** Papageitaucher, der mit dicker Backe bläst (Blick nach links wie alle Figuren) */
  const taucherBlaest = () =>
    tiere.taucher({ schnabelAuf: true, auge: 'zu' }) + p('M-33 -98C-34 -108 -26 -114 -15 -113C-4 -112 2 -104 1 -96C0 -87 -9 -82 -18 -83C-28 -84 -32 -90 -33 -98Z', '#EDF1EA') + p('M-6 -110.4C0 -107 2 -101 1 -96C0 -87 -9 -82 -18 -83C-6 -86 0 -98 -6 -110.4Z', '#C3D0CA') +
    e(-15, -92.6, 7, 4.6, F.rotHell, 'opacity=".55"') + l('M-25 -108L-16 -104.4L-24.6 -100.6', T, 2.2) + l('M-28 -90C-24 -88 -20 -88 -16 -89', '#A9BDB8', 1.4);
  /** Südwester einzeln, Mitte der Krempe bei (0,0), Breite 62 */
  const suedwester = () =>
    p('M-31 1C-21 -10 13 -10 29 11C33 15 31 19 26 17C17 9 3 2 -11 1C-19 1 -25 2 -29 4C-32 4 -33 3 -31 1Z', F.klippe[1]) + p('M-24 -1C-22 -20 -5 -26 8 -20C19 -15 23 -3 23 5C11 -3 -9 -7 -24 -1Z', F.klippe[0]) + p('M8 -20C19 -15 23 -3 23 5C20 3 16 1 12 -0.6C13 -8 12 -15 8 -20Z', '#CF9318') + p(kerbe(-15, -9, 14, -0.7, 1.3) + kerbe(-7, -7, 12, -0.8, 1.1), F.klippe[3]);

  const lautestes = () => {
    const { feder } = NH.g.requisiten;
    let t = re(8, 8, 284, 340, '#0E5A66');
    const B = [140, 134];
    // Schallringe, von innen kräftig nach außen heller
    [[176, '#7FC0C0'], [146, '#4FA8AE'], [120, '#2A8C93'], [98, '#17707C']].forEach(([r, c], i) => { t += k(B[0] - (4 - i) * 3, B[1] - (4 - i) * 3, r, c); });
    // Nebel mit aufgesprengtem Loch: Bäusche zeigen nach innen
    const loch = (r, seed, n = 24) => { const q = zufall(seed); return Array.from({ length: n + 1 }, (_, i) => { const a = -((i % n) / n) * PI * 2, rr = r * (0.95 + (i % n ? 0.12 * Math.abs(sin(i * 2.4 + seed)) : 0.05)) + q() * 3; return [B[0] - 8 + cos(a) * rr, B[1] - 4 + sin(a) * rr * 1.02]; }); };
    for (const [r, c, d, s, n] of [[134, '#8DB9BE', '#74A7AE', 3, 24], [153, '#B4D0D2', '#93BABF', 5, 26], [176, '#DCE8E6', '#B4D0D2', 8, 28]]) { const L = loch(r, s, n); L[L.length - 1] = L[0]; t += p('M0 0H300V350H0Z' + bausch(L, 0.6) + 'Z', c, 'fill-rule="evenodd"') + p(bauschKerben(L, 1.8, 0.7, 0.6, -0.5, 0.6), d); }
    t += strahlen({ x: B[0] - 8, y: B[1] - 4, von: 146, bis: 214, n: 34, a0: PI * 0.8, a1: PI * 2.2, farbe: '#F4F8F5', breite: 1.8, seed: 12 });
    // Schallbögen
    for (const [r, b] of [[90, 4.6], [109, 5.6], [130, 6.6]]) t += p(schall(B[0] - 4, B[1] - 3, r, PI * 0.8, PI * 1.66, b, 0.07) + schall(B[0] - 4, B[1] - 3, r, -0.3, 0.36, b, 0.07), F.papier);
    // Gestell und Fels
    t += p('M124 180L134 180L112 326L100 326ZM158 180L168 180L192 326L180 326Z', BOHLE[3]) + p('M124 180L128 180L105 326L100 326ZM158 180L162 180L185 326L180 326Z', BOHLE[1]) + p('M112 246L179 246L180.4 254L110.8 254Z', BOHLE[1]) + p('M112 246L179 246L179.4 248.4L111.6 248.4Z', BOHLE[0]);
    t += p('M4 314C20 304 44 306 66 312C84 318 100 322 120 318C140 310 168 308 196 310C222 306 256 306 296 314L296 350L4 350Z', '#34505B') + p('M4 326L40 320L58 330L40 350L4 350ZM112 326L150 320L168 332L150 350L104 350ZM222 322L258 320L276 334L262 350L214 350Z', '#22363F') + p('M58 330L84 324L112 326L104 350L62 350ZM168 332L196 320L222 322L214 350L166 350Z', '#466672');
    t += p('M4 314C20 304 44 306 66 312C84 318 100 322 120 318C140 310 168 308 196 310C222 306 256 306 296 314L296 324L268 321L240 325L214 320L184 325L156 320L122 328L92 325L60 321L30 326L4 322Z', '#4E8B6A') + p('M4 314C20 304 44 306 66 312C84 318 100 322 120 318C140 310 168 308 196 310C222 306 256 306 296 314L296 317C256 309 222 309 196 313C168 311 140 313 121 321C100 325 84 321 66 315C44 309 20 307 4 317Z', '#8DBB8A') + kerben({ x: 8, y: 314, w: 284, h: 12, winkel: -1.2, abstand: 8, laenge: 7, breite: 1.3, farbe: '#2F6650', seed: 121, dichte: 0.5 });
    t += setze(nelke(0.85), 88, 321) + setze(nelke(0.65), 97, 323) + setze(nelke(0.8), 268, 312) + setze(nelke(0.65), 277, 314) + setze(grasbueschel(13), 128, 319) + setze(grasbueschel(12), 256, 311);
    // Rohr und Trichter
    t += p('M150 322L158 300L200 300L208 320C190 318 168 318 150 322Z', BOHLE[1]) + p('M158 300L190 300L191.6 304L156.6 304Z', BOHLE[0]) + p('M190 300L200 300L208 320L196 319Z', BOHLE[3]);
    t += rohr([[86, 254], [108, 258], [130, 282], [172, 294], [218, 282], [240, 246], [226, 208], [190, 176], [160, 150]], 7, 46, undefined, [0.02, 0.26, 0.5, 0.66]);
    t += setze(prunktrichter(), B[0], B[1], 1.06);
    // Puster, Südwester, Möwen
    t += e(48, 319, 32, 3.6, '#1B4738', 'opacity=".55"') + setze(taucherBlaest(), 48, 318, 0.64, 0, true);
    t += setze(suedwester(), 30, 218, 0.62, -34) + l('M38 236L42 246M30 238L31 248M46 230L53 238', F.papier, 1.6);
    t += setze(moeweWirbelt(), 58, 56, 0.84, -10) + setze(moeweWirbelt(), 38, 156, 0.62, -84) + setze(moeweWirbelt(), 258, 146, 0.7, 34, true) + setze(moeweWirbelt(), 263, 262, 0.6, 104, true);
    t += setze(feder(), 108, 32, 0.36, 30) + setze(feder(), 264, 190, 0.38, 78) + setze(feder(), 24, 112, 0.34, -60) + setze(feder(), 196, 26, 0.3, 64) + setze(feder(), 270, 224, 0.36, 24);
    return kurz(t);
  };

  NH.g.requisiten = Object.assign(NH.g.requisiten || {}, {
    // Bauwerk und Gerät
    bohlensteg, bock, kurbelrad, hornrohr, prunktrichter, rohr, hammer, werkzeugkiste, laterne, klemmbrett,
    // Strand und Ware
    kiste, fass, flaschenpost, tau, netz, seestern, daunensack, zettel,
    // Landschaft
    nebelbank, bausch, bauschKerben, schall, moor, heide, fernkiefer, schilf, grasbueschel, nelke,
    // Figuren in besonderer Haltung
    otterTraegt, krabbeStolz, wanderer, taucherBlaest, moeweWirbelt, suedwester,
    // Werkzeug für Szenen
    kurz, weich,
  });
  NH.g.szenen = Object.assign(NH.g.szenen || {}, { nebelhorn, bautrupp, strandgut, strandvogt, laengster, lautestes });
})();
