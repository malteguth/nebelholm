/* Nebelholm – Grafikstufe „Ultra“, Teil 5: alles, was wächst.
   Bäume mit einzelnen Zweigen und Blättern, Gras, Blumen, Korn mit Ähren und Grannen, Farn, Schilf, Dünengras.
   Gleiche Pflanzen stehen je Feld in einem Netz; Größe, Drehung, Farbton und Feld stecken in jeder Kopie, und der
   Schattierer liest daraus, ob das Feld gerade Ertrag bringt oder geplündert ist. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, U = B?.ultra;
  if (!U) return;
  const { Bau, stoffe, farbton, klemme, stufe, misch, werte: w } = U, { zufall } = B.teile, PI2 = Math.PI * 2;
  const mix3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], mal3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

  /** Sammler für viele kleine Blättchen: eigene Normalen und Farben je Punkt */
  const laub = () => ({ p: [], n: [], uv: [], i: [], c: [], punkt(p, n, c, u = 0, v = 0) { this.p.push(...p); this.n.push(...n); this.c.push(...c); this.uv.push(u, v); return this.p.length / 3 - 1; }, drei(a, b, c) { this.i.push(a, b, c); }, in(b, o) { b.roh(this.p, this.n, this.uv, this.i, o, this.c); } });

  /* ---------- Nadelbaum ---------- */
  /** fein: jeder Zweig trägt schmale Nadelbüschel. Sonst genügen wenige größere, aus der Ferne sieht beides gleich aus */
  const fichte = (saat, h, { dicht = 1, ton = 0, fein = false } = {}) => {
    const b = new Bau(saat), r = b.r, lagen = Math.round(13 * dicht); b.mal('#5a4230', 'rinde').schlauch([[0, -0.02, 0], [h * 0.006, h * 0.45, h * 0.004], [0, h * 0.98, 0]], (u) => h * 0.032 * (1 - u) + 0.0022, { n: fein ? 9 : 6, kappen: false });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * PI2 + r(); b.schlauch([[Math.cos(a) * h * 0.02, h * 0.035, Math.sin(a) * h * 0.02], [Math.cos(a) * h * 0.075, -0.004, Math.sin(a) * h * 0.075]], (u) => h * 0.016 * (1 - u * 0.7), { n: 5, kappen: false }); }
    const dunkel = mix3(farbton('#1f4229'), farbton('#35521f'), ton), hell = mix3(farbton('#5c8a4c'), farbton('#93a64a'), ton), l = laub(), z = zufall(saat * 7 + 1);
    const nadel = (p, d, q, n, lang, breit, f0, f1) => { const m = plus(p, d, lang * 0.4), i0 = l.punkt(p, n, f0), i1 = l.punkt(plus(m, q, breit), norm(plus(n, q, 0.55)), f1), i2 = l.punkt(plus(m, q, -breit), norm(plus(n, q, -0.55)), f1), i3 = l.punkt(plus(plus(p, d, lang), [0, -lang * 0.1, 0]), n, mal3(f1, 1.14)); l.drei(i0, i2, i1); l.drei(i1, i2, i3); };
    const ast = (a, y, L, fall) => {
      const c = Math.cos(a), s = Math.sin(a), quer = [-s, 0, c], m = fein ? Math.max(6, Math.round(4 + (L / h) * 24)) : Math.max(4, Math.round(3 + (L / h) * 13)), dr = (r() - 0.5) * 0.3, ort = (u) => { const q = u * L, w2 = Math.sin(u * 2.5 + dr * 9) * L * 0.03; return [c * q + quer[0] * w2, y - L * fall * u ** 1.4 + L * 0.13 * u * u, s * q + quer[2] * w2]; }, r1 = r(), hang = 0.18 + r() * 0.12;
      for (let k = 0; k <= m; k++) {
        const u = 0.1 + (k / m) * 0.9, p = ort(u), ende = k === m, breit = L * (0.44 * Math.sin(Math.PI * (u * 0.78 + 0.2)) + 0.08), n = norm([c * 0.5, 0.86, s * 0.5]), f0 = mal3(mix3(dunkel, hell, u * 0.4), 0.62), f1 = mix3(dunkel, hell, klemme(0.18 + u * 0.62 + (r1 - 0.5) * 0.3));
        for (const v of ende ? [0] : [-1, 1]) for (let j = 0, zahl = fein ? 4 : 2; j < zahl; j++) { const w2 = v * (0.62 + (j / zahl) * 0.55 + (z() - 0.5) * 0.3) + (ende ? (j - (zahl - 1) / 2) * 0.4 : 0), lang = (ende ? L * 0.17 + h * 0.012 : breit) * (0.72 + z() * 0.5), d = norm([c * Math.cos(w2) + quer[0] * Math.sin(w2), -hang - fall * 0.3 + (z() - 0.42) * 0.42, s * Math.cos(w2) + quer[2] * Math.sin(w2)]), q = norm(kreuz(d, [z() - 0.5, 1.2, z() - 0.5])), ne = norm(plus(n, [z() - 0.5, z() * 0.3, z() - 0.5], 0.5)); nadel(plus(p, d, -lang * 0.04), d, q, ne, lang, fein ? lang * 0.065 + h * 0.0022 : lang * 0.11 + h * 0.0042, f0, mal3(f1, 0.86 + z() * 0.28)); }
      }
    };
    for (let i = 0; i < lagen; i++) { const t = i / (lagen - 1), y = h * (0.13 + 0.81 * t), L = h * (0.29 * (1 - t) ** 0.8 + 0.035), n = Math.max(5, Math.round((10 - t * 5) * (0.7 + dicht * 0.3))); for (let k = 0; k < n; k++) ast((k / n) * PI2 + i * 2.1 + (r() - 0.5) * 0.35, y + (r() - 0.5) * h * 0.03, L * (0.76 + r() * 0.4), 0.5 - t * 0.72); }
    for (let k = 0; k < 4; k++) ast(k * 1.57 + 0.4, h * 0.94, h * 0.045, -1.1);
    b.mal('#ffffff', 'blatt', { durch: 0.34, rau: 0.82, tief: 0 }); l.in(b); b.windig(0, (x, y, q) => 0.035 * (klemme(y / h) ** 1.6 + Math.hypot(x, q) / h * 0.8)); b.umfang = h * 0.33;
    return b;
  };
  /** Waldkiefer: rötlicher Stamm, Nadelbüschel wie Wolken übereinander */
  const kiefer = (saat, h) => {
    const b = new Bau(saat), r = b.r, bieg = (r() - 0.5) * h * 0.16, l = laub(), stamm = (u) => [bieg * u * u, h * 0.93 * u, bieg * 0.5 * Math.sin(u * 3)];
    b.mal('#8a5433', 'rinde').schlauch([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => { const p = stamm(u); return u ? p : [0, -0.02, 0]; }), (u) => h * 0.036 * (1 - u * 0.75), { n: 8, stufen: 9, kappen: false }); b.faerbe(0, (x, y, z, c) => mix3(mal3(c, 0.75), [196, 112, 66], stufe(0.3, 0.75, y / h) * 0.75));
    const dunkel = farbton('#2c4d2a'), hell = farbton('#86a554');
    const busch = (m, R) => { const n = 46; for (let i = 0; i < n; i++) { const y = 1 - (1.25 * (i + 0.5)) / n, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + r() * 0.4, d = [Math.cos(a) * q, y * 0.62, Math.sin(a) * q], o = plus(m, d, R * (0.72 + r() * 0.25)), aus = norm(plus(d, [0, 0.45, 0])), quer = norm(kreuz(aus, [Math.sin(a * 3), 0.3, Math.cos(a * 5)])), L = R * 0.5, n0 = norm(plus(d, [0, 0.55, 0])), f = mix3(dunkel, hell, klemme(0.25 + d[1] * 0.9 + r() * 0.3)); for (let k = 0; k < 3; k++) { const w2 = (k - 1) * 0.55, s = norm(plus(aus, quer, w2)), i0 = l.punkt(plus(o, quer, -0.02 * R), n0, mal3(f, 0.7)), i1 = l.punkt(plus(plus(o, s, L * 0.6), quer, R * 0.07), n0, f), i2 = l.punkt(plus(o, s, L), n0, mal3(f, 1.12)), i3 = l.punkt(plus(plus(o, s, L * 0.6), quer, -R * 0.07), n0, f); l.drei(i0, i1, i2); l.drei(i0, i2, i3); } } };
    const aeste = 8; for (let i = 0; i < aeste; i++) { const u = 0.5 + (i / aeste) * 0.46, s = stamm(u), a = i * 2.4 + r(), L = h * (0.3 - (u - 0.5) * 0.34) * (0.8 + r() * 0.3), e = [s[0] + Math.cos(a) * L, s[1] + L * 0.28, s[2] + Math.sin(a) * L]; b.schlauch([s, [misch(s[0], e[0], 0.55), misch(s[1], e[1], 0.35), misch(s[2], e[2], 0.55)], e], (v) => h * 0.012 * (1 - v * 0.6), { n: 5, stufen: 4 }); busch(plus(e, [0, h * 0.02, 0]), h * (0.12 + r() * 0.045)); }
    busch(plus(stamm(1), [0, h * 0.02, 0]), h * 0.135);
    b.mal('#ffffff', 'blatt', { durch: 0.4, rau: 0.72, tief: 0 }); l.in(b); b.windig(0, (x, y, z) => 0.04 * klemme(y / h) ** 1.7 * (1 + Math.hypot(x, z) / h)); b.umfang = h * 0.36; return b;
  };
  /** Laubbaum: Äste, darüber Blätter auf gewölbten Kronen */
  const BIRKE = { birke: true, stamm: '#e9e4d8', farben: ['#688a38', '#bccb6a'], blaetter: 900 };
  const laubbaum = (saat, h, { farben = ['#456f2c', '#9ab553'], stamm = '#6d5038', birke = false, blaetter = 1180, fein = false } = {}) => {
    const b = new Bau(saat), r = b.r, l = laub(), d0 = farbton(farben[0]), d1 = farbton(farben[1]);
    b.mal(stamm, 'rinde', { tief: birke ? 0.5 : 1 }).schlauch([[0, -0.02, 0], [h * 0.012, h * 0.2, -h * 0.01], [-h * 0.01, h * 0.42, h * 0.01], [0, h * 0.7, 0]], (u) => h * (birke ? 0.024 : 0.044) * (1 - u * 0.72) + (u < 0.05 ? h * 0.012 : 0), { n: 8, stufen: 7, kappen: false });
    if (birke) b.faerbe(0, (x, y, z, c) => { const s = Math.sin(y * 190 + Math.sin(x * 400) * 2) * Math.sin(y * 73 + z * 200); return s > 0.62 ? [52, 46, 44] : c; });
    const kronen = birke ? [[0, 0.66, 0, 0.17], [0.09, 0.52, 0.05, 0.13], [-0.09, 0.54, -0.03, 0.13], [0.02, 0.84, 0.01, 0.12], [0, 0.46, -0.09, 0.11]] : [[0, 0.72, 0, 0.24], [0.2, 0.58, 0.06, 0.18], [-0.19, 0.6, 0.08, 0.185], [0.02, 0.57, -0.2, 0.18], [0.05, 0.55, 0.2, 0.165], [-0.1, 0.5, -0.12, 0.14]];
    for (const [x, y, z, q] of kronen.slice(1)) b.schlauch([[0, h * (y - q * 1.3) * 0.8, 0], [x * h * 0.55, h * (y - q * 0.7), z * h * 0.55], [x * h, h * y, z * h]], (u) => h * (birke ? 0.009 : 0.016) * (1 - u * 0.6), { n: 5, stufen: 4 });
    const summe = kronen.reduce((s, k) => s + k[3] ** 2, 0);
    for (const [x, y, z, q] of kronen) { // innen eine dunkle Füllung, damit man nicht hindurchsieht
      b.mal(farben[0], 'blatt', { durch: 0.1, rau: 0.9, tief: 0 }); const ab = b.punkte; b.kugel(h * q * (fein ? 0.46 : 0.64), { x: x * h, y: y * h, z: z * h, nx: 10, ny: 6, s: [1, 0.86, 1] }); b.faerbe(ab, (a, c, e, f) => mal3(f, fein ? 0.4 : 0.74));
      const n = Math.round((blaetter * (fein ? 2.7 : 1) * q * q) / summe);
      for (let i = 0; i < n; i++) {
        const cy = 1 - (1.86 * (i + 0.5)) / n, cq = Math.sqrt(Math.max(0, 1 - cy * cy)), a = i * 2.39996 + r() * 0.8, d = [Math.cos(a) * cq, cy, Math.sin(a) * cq], innen = r() < (fein ? 0.48 : 0.22), beule = innen ? (fein ? 0.5 + r() * 0.32 : 0.62 + r() * 0.2) : 0.86 + r() * 0.24, o = [x * h + d[0] * h * q * beule, y * h + d[1] * h * q * beule * 0.88, z * h + d[2] * h * q * beule];
        if (kronen.some(([X, Y, Z, Q]) => Q !== q && Math.hypot(o[0] - X * h, (o[1] - Y * h) / 0.88, o[2] - Z * h) < Q * h * 0.7)) continue;
        const L = h * (0.052 + r() * 0.026) * (fein ? 0.8 : 1), ax = norm(plus(plus(d, [0, -0.35, 0]), [r() - 0.5, r() - 0.5, r() - 0.5], 0.9)), qu = norm(kreuz(ax, d)), n0 = norm(plus(plus(d, [0, 0.35, 0]), [r() - 0.5, r() - 0.5, r() - 0.5], 0.35)), hoch = klemme((o[1] / h - 0.35) / 0.6), f = mix3(d0, d1, klemme(0.12 + hoch * 0.55 + r() * 0.38 + d[1] * 0.12 - (innen ? 0.3 : 0)));
        const m = plus(o, ax, L * 0.45), i0 = l.punkt(plus(o, ax, -L * 0.1), n0, mal3(f, 0.86)), i1 = l.punkt(plus(plus(m, qu, L * 0.36), d, -L * 0.05), n0, f), i2 = l.punkt(plus(plus(o, ax, L), d, -L * 0.16), n0, mal3(f, 1.06)), i3 = l.punkt(plus(plus(m, qu, -L * 0.36), d, -L * 0.05), n0, f); l.drei(i0, i1, i2); l.drei(i0, i2, i3);
      }
    }
    b.mal('#ffffff', 'blatt', { durch: 0.62, rau: 0.55, tief: 0 }); l.in(b); b.windig(0, (x, y, z) => 0.05 * klemme(y / h) ** 1.5 * (1 + Math.hypot(x, z) / h)); b.umfang = h * 0.38; return b;
  };

  /* ---------- Kleines ---------- */
  /** Büschel aus gebogenen Halmen. fein: mehr Glieder für die Nähe */
  const halme = (saat, { n = 7, h = 0.05, breit = 0.0058, weit = 0.02, farben = ['#3f7a3a', '#8fc25c'], glieder = 2, neig = 0.5, wind = 1, durch = 0.55 } = {}) => {
    const b = new Bau(saat), r = b.r, l = laub(), f0 = farbton(farben[0]), f1 = farbton(farben[1]);
    for (let i = 0; i < n; i++) {
      const a = r() * PI2, q = Math.sqrt(r()) * weit, x = Math.cos(a) * q, z = Math.sin(a) * q, w2 = r() * PI2, H = h * (0.62 + r() * 0.6), lehn = neig * (0.35 + r() * 0.9) * H, dx = Math.cos(w2), dz = Math.sin(w2), s = [-dz, 0, dx], B2 = breit * (0.75 + r() * 0.5), t = r() * 0.4; let alt = null;
      for (let k = 0; k <= glieder; k++) { const u = k / (glieder + 1), p = [x + dx * lehn * u * u, H * u, z + dz * lehn * u * u], n0 = norm([dx * 0.3 * u, 1, dz * 0.3 * u]), f = mal3(mix3(f0, f1, klemme(u * 0.9 + t)), 0.62 + 0.38 * u), b2 = B2 * (1 - u * u * 0.55), e = [l.punkt(plus(p, s, b2 / 2), norm(plus(n0, s, 0.45)), f, 0, u), l.punkt(plus(p, s, -b2 / 2), norm(plus(n0, s, -0.45)), f, 1, u)]; if (alt) { l.drei(alt[0], alt[1], e[0]); l.drei(alt[1], e[1], e[0]); } alt = e; }
      const sp = l.punkt([x + dx * lehn, H * 0.98, z + dz * lehn], norm([dx * 0.35, 1, dz * 0.35]), mix3(f0, f1, 0.9 + t * 0.4)); l.drei(alt[0], alt[1], sp);
    }
    b.mal('#ffffff', 'glatt', { durch, rau: 0.62, tief: 0 }); l.in(b); b.windig(0, (x, y) => wind * 0.3 * klemme(y / h) ** 1.5); const g = b.fertig(), f = g.attributes.farbe.array, p = g.attributes.position; for (let i = 0; i < p.count; i++) f[i * 4 + 3] = 255 * misch(0.45, 1, klemme(p.getY(i) / h / 0.8)); g.userData.gebacken = true; return g;
  };
  /** Korn: Halme mit Blatt, Ähre aus Körnern und Grannen */
  const korn = (saat, { n = 4, h = 0.155, fein = true } = {}) => {
    const b = new Bau(saat), r = b.r, l = laub(), gold = farbton('#c98f30'), hell = farbton('#efc566'), gruen = farbton('#a8964a');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI2 + r(), q = 0.004 + r() * 0.013, x = Math.cos(a) * q, z = Math.sin(a) * q, H = h * (0.84 + r() * 0.26), w2 = r() * PI2, dx = Math.cos(w2), dz = Math.sin(w2), lehn = 0.012 + r() * 0.02, s = [-dz, 0, dx], ort = (u) => [x + dx * lehn * u ** 2.4, H * (u - 0.1 * u ** 6), z + dz * lehn * u ** 2.4], t = 0.88 + r() * 0.2;
      let alt = null; for (const u of [0, 0.5, 0.8]) { const p = ort(u), f = mal3(mix3(gruen, gold, 0.3 + u * 0.7), 0.5 + u * 0.5), e = [0, 1, 2].map((k) => { const w3 = k * 2.094, c = [Math.cos(w3), 0.35, Math.sin(w3)]; return l.punkt(plus(p, [c[0], 0, c[2]], 0.0019), norm(c), f); }); if (alt) for (let k = 0; k < (fein ? 3 : 2); k++) { const m = (k + 1) % 3; l.drei(alt[k], e[k], alt[m]); l.drei(alt[m], e[k], e[m]); } alt = e; }
      if (fein) { // ein schmales Blatt, das sich nach außen biegt und an der Spitze hängt
        const p = ort(0.38 + r() * 0.24), v = r() * PI2, d = [Math.cos(v), 0, Math.sin(v)], qu = [-d[2], 0, d[0]], f = mix3(gruen, gold, 0.65), g = 0.8 + ((v * 7.3) % 1) * 0.5; let alt = null;
        for (const [weg, hoch, breit, hell2] of [[0, 0, 0.0013, 0.85], [0.011, 0.012, 0.0021, 1], [0.026, 0.011, 0.0016, 1.12]]) { const m = plus(plus(p, d, weg * g), [0, hoch * g, 0]), c = mal3(f, hell2), e = [l.punkt(plus(m, qu, breit), [0, 1, 0], c), l.punkt(plus(m, qu, -breit), [0, 1, 0], c)]; if (alt) { l.drei(alt[0], alt[1], e[0]); l.drei(alt[1], e[1], e[0]); } alt = e; }
        l.drei(alt[0], alt[1], l.punkt(plus(plus(p, d, 0.041 * g), [0, -0.003 * g, 0]), [0, 1, 0], mal3(f, 1.15)));
      }
      // Ähre: zwei versetzte Reihen dicker Körner
      const zeilen = fein ? 7 : 3, start = ort(0.76), oben = ort(1), ax = norm([oben[0] - start[0], oben[1] - start[1], oben[2] - start[2]]), L = H * 0.31;
      for (let k = 0; k < zeilen; k++) for (const v of [-1, 1]) {
        const u = (k + (v > 0 ? 0.5 : 0)) / zeilen, dick = 0.0066 * Math.sin(Math.PI * (0.22 + u * 0.68)) * (fein ? 1 : 1.35), m = plus(plus(start, ax, L * u), s, v * dick * 0.62), aus = norm(plus(mal3(s, v), ax, 1.1)), hoch = (q) => norm(plus(q, [0, 1, 0], 0.9)), f = mal3(mix3(gold, hell, 0.25 + u * 0.55 + r() * 0.2), t), kl = L / zeilen * 0.95, vor = norm(kreuz(ax, s));
        const i0 = l.punkt(plus(m, ax, -kl * 0.4), hoch(aus), mal3(f, 0.78)), i1 = l.punkt(plus(m, vor, dick), hoch(vor), f), i2 = l.punkt(plus(m, vor, -dick), hoch(mal3(vor, -1)), f), i3 = l.punkt(plus(m, s, v * dick * 1.1), hoch(aus), f), i4 = l.punkt(plus(m, aus, kl * 1.15), hoch(ax), mal3(f, 1.12));
        l.drei(i0, i1, i3); l.drei(i0, i3, i2); l.drei(i1, i4, i3); l.drei(i3, i4, i2); if (fein) { const g0 = l.punkt(plus(m, aus, kl * 0.9), [0, 1, 0], hell), g1 = l.punkt(plus(plus(m, aus, kl), vor, 0.0011), [0, 1, 0], hell), g2 = l.punkt(plus(plus(m, aus, kl * 1.2), norm(plus(ax, s, v * 0.32)), L * 0.62), [0, 1, 0], mal3(hell, 1.1)); l.drei(g0, g1, g2); }
      }
    }
    b.mal('#ffffff', 'glatt', { durch: 0.5, rau: 0.55, tief: 0 }); l.in(b); b.windig(0, (x, y) => 0.24 * klemme(y / h) ** 1.6); const g = b.fertig(), f = g.attributes.farbe.array, p = g.attributes.position; for (let i = 0; i < p.count; i++) f[i * 4 + 3] = 255 * misch(0.3, 1, klemme(p.getY(i) / h / 0.8) ** 1.1); g.userData.gebacken = true; return g;
  };
  /* Blüten für die Nähe. zahl, lang, breit: Blütenblätter, form: ihre Breite an drei Stellen, hoch: Anstieg innen und außen, kerbe: Einschnitt an der Spitze (kleiner als 0: spitz),
     farben: von innen nach außen, mitte: Farbe, Halbmesser und Höhe des Köpfchens, staub: Zahl der Staubfäden */
  const BLUETEN = {
    rosa: { zahl: 5, lang: 1.2, breit: 0.45, form: [0.52, 1, 0.8], hoch: [0.6, 0.02], kerbe: 0.17, farben: ['#fff6fa', '#e07ab9', '#ef9bcf'], mitte: ['#e5cf5a', 0.15, 0.8], staub: 8 },
    weiss: { zahl: 16, lang: 1.25, breit: 0.13, form: [0.85, 1, 0.72], hoch: [0.24, -0.18], kerbe: -0.05, farben: ['#e6e4cf', '#fbfaf6', '#ffffff'], mitte: ['#f2b41e', 0.36, 0.55] },
    gelb: { zahl: 5, lang: 1.02, breit: 0.52, form: [0.7, 1, 0.6], hoch: [0.95, 0.3], kerbe: -0.05, farben: ['#c98608', '#ffcb1f', '#ffe05a'], mitte: ['#a9b23c', 0.17, 1], staub: 13, rau: 0.35 },
    blau: { zahl: 5, lang: 1.15, breit: 0.38, form: [0.8, 1, 0.55], hoch: [1.3, 0.2], kerbe: -0.2, farben: ['#d9dcff', '#7a80ea', '#8f94f4'], mitte: ['#f4f0d8', 0.13, 1.2] },
    mohn: { zahl: 5, lang: 1.12, breit: 0.82, form: [0.66, 1, 0.62], hoch: [0.95, 0.35], kerbe: -0.06, kraus: 0.16, farben: ['#2b1214', '#e2301f', '#fb5f3d'], mitte: ['#5c6b3a', 0.19, 1], staub: 15, faden: '#1d1418' },
    korb: { zahl: 9, lang: 1.35, breit: 0.28, form: [0.35, 0.72, 1], hoch: [0.65, 0.2], kerbe: 0.24, farben: ['#3a48b8', '#4f6fe8', '#7390f8'], mitte: ['#5b3a94', 0.2, 1.1], staub: 12, faden: '#6a3fb0', kelch: 0.34 },
  }, STIELBLATT = { lang: 1.9, breit: 0.2, form: [0.9, 1, 0.62], hoch: [1.3, 0.1], kerbe: -0.45, farben: ['#41692f', '#587f3a', '#86a552'] };
  /** Ein gewölbtes Blatt in Richtung w: von der Wurzel über drei Reihen bis zur Spitze, die Mitte liegt tiefer als die Ränder */
  const blatt = (l, r, w, gross, o, wo = [0, 0, 0]) => {
    const d = [Math.cos(w), 0, Math.sin(w)], q = [-d[2], 0, d[0]], [f0, f1, f2] = o.farben.map(farbton), reihen = []; let x = 0, y = 0;
    const i0 = l.punkt(wo, [0, 1, 0], f0); o.form.forEach((form, k) => {
      const u = [0.36, 0.72, 1][k], steil = Math.atan(misch(...o.hoch, u)), weit = (k < 2 ? 0.36 : 0.28) * o.lang * gross, b = o.breit * gross * form, n = [-d[0] * Math.sin(steil), Math.cos(steil), -d[2] * Math.sin(steil)]; x += Math.cos(steil) * weit; y += Math.sin(steil) * weit;
      const f = k < 2 ? mix3(f1, f2, k * 0.5) : f2, ort = (v, vor) => plus(plus(plus(wo, d, x * vor), q, v * b), [0, 1, 0], y + (v ? b * (0.16 + (r() - 0.3) * (o.kraus || 0) * 2) : 0));
      reihen.push([l.punkt(ort(-1, 1), norm(plus(n, q, 0.4)), f), l.punkt(ort(0, k < 2 ? 1 : 1.08 - o.kerbe), n, mal3(f, 0.88)), l.punkt(ort(1, 1), norm(plus(n, q, -0.4)), f)]);
    });
    const [a] = reihen; l.drei(i0, a[1], a[0]); l.drei(i0, a[2], a[1]); for (let k = 1; k < 3; k++) for (const e of [0, 1]) { const [u, v, s, t] = [reihen[k - 1][e], reihen[k - 1][e + 1], reihen[k][e], reihen[k][e + 1]]; l.drei(u, v, s); l.drei(v, t, s); }
  };
  /** Drei Stiele mit Blüte. art: Fassung für die Nähe, sonst einfache Sterne. Die Köpfe stehen in beiden am selben Ort */
  const blume = (saat, farbe, mitte = '#f3c33c', { h = 0.052, blaetter = 6, gross = 0.0105, art } = {}) => {
    const b = new Bau(saat), r = b.r, o = BLUETEN[art], koepfe = [0, 1, 2].map((j) => { const a = j * 2.1 + r(); return { x: Math.cos(a) * 0.013, z: Math.sin(a) * 0.013, H: h * (0.75 + r() * 0.45), nx: (r() - 0.5) * 0.7, nz: (r() - 0.5) * 0.7 }; });
    for (const { x, z, H, nx, nz } of koepfe) {
      const stiel = [[x * 0.4, 0, z * 0.4], [x, H * 0.6, z], [x + nx * 0.01, H, z + nz * 0.01]], kopf = { x: stiel[2][0], y: H, z: stiel[2][2], rx: nz * 0.8, rz: -nx * 0.8 }, l = laub(); b.mal(o ? '#567f3c' : '#4c8a3c', 'glatt', { durch: 0.4, tief: 0 }).schlauch(stiel, o ? (u) => 0.0013 - u * 0.0005 : 0.0012, { n: o ? 5 : 3, stufen: o ? 5 : 0, kappen: false });
      if (!o) {
        const f = farbton(farbe); for (let k = 0; k < blaetter; k++) { const w2 = (k / blaetter) * PI2, d = [Math.cos(w2), 0.28, Math.sin(w2)], q = [-Math.sin(w2), 0, Math.cos(w2)], n0 = [0, 1, 0], i0 = l.punkt([0, 0, 0], n0, mal3(f, 0.8)), i1 = l.punkt(plus(mal3(d, gross * 0.62), q, gross * 0.36), n0, f), i2 = l.punkt(mal3(d, gross), n0, mal3(f, 1.08)), i3 = l.punkt(plus(mal3(d, gross * 0.62), q, -gross * 0.36), n0, f); l.drei(i0, i2, i1); l.drei(i0, i3, i2); }
        b.mal('#ffffff', 'glatt', { durch: 0.5, rau: 0.7, tief: 0 }); l.in(b, kopf); b.mal(mitte, 'glatt', { rau: 0.8, tief: 0 }).kugel(gross * 0.3, { x: kopf.x, y: H + gross * 0.1, z: kopf.z, nx: 5, ny: 3 }); continue;
      }
      const w0 = r() * PI2, gruen = laub(); for (let k = 0; k < o.zahl; k++) blatt(l, r, w0 + ((k + (r() - 0.5) * 0.22) / o.zahl) * PI2, gross * (0.92 + r() * 0.16), o, [0, (k % 2) * gross * 0.03, 0]);
      for (let k = 0; k < 3; k++) { const u = [0, 0.3, 0.62][k], w = w0 + k * 2.4; blatt(gruen, r, w, gross * (1.15 - u * 0.7), STIELBLATT, k < 2 ? mix3(stiel[0], stiel[1], u / 0.6) : stiel[1]); }
      b.mal('#ffffff', 'glatt', { durch: 0.5, rau: o.rau || 0.7, tief: 0 }); l.in(b, kopf); b.mal('#ffffff', 'glatt', { durch: 0.4, rau: 0.6, tief: 0 }); gruen.in(b);
      b.in(kopf, () => {
        const [f, dick, hoch] = o.mitte; b.mal('#5d8f45', 'glatt', { rau: 0.75, tief: 0 }).kugel(gross * (o.kelch || 0.19), { y: -gross * (o.kelch || 0.19) * 0.7, nx: 7, ny: 4 }); b.mal(f, 'glatt', { rau: 0.8, tief: 0 }).kugel(gross * dick, { y: gross * 0.08, nx: 9, ny: 5, s: [1, hoch, 1] });
        b.mal(o.faden || '#f0bd34', 'glatt', { rau: 0.8, tief: 0 }); for (let k = 0; k < (o.staub || 0); k++) { const w = k * 2.4 + r() * 0.4, weit = gross * (0.2 + (k % 3) * 0.07), auf = gross * (0.44 - (k % 3) * 0.08), e = [Math.cos(w) * weit, auf, Math.sin(w) * weit]; b.schlauch([[e[0] * 0.4, gross * 0.05, e[2] * 0.4], e], gross * 0.022, { n: 3, kappen: false }).kugel(gross * 0.05, { x: e[0], y: e[1], z: e[2], nx: 4, ny: 3 }); }
      });
    }
    b.windig(0, (x, y) => 0.22 * klemme(y / h) ** 1.5); const g = b.fertig(); if (o) { const f = g.attributes.farbe.array, p = g.attributes.position; for (let i = 0; i < p.count; i++) f[i * 4 + 3] = 255 * misch(0.35, 1, klemme(p.getY(i) / h / 0.6)); } g.userData.gebacken = true; return g; // zwischen den Halmen ist es dunkler
  };
  const farn = (saat, h = 0.075) => {
    const b = new Bau(saat), r = b.r, l = laub(), f0 = farbton('#2f7038'), f1 = farbton('#86bd4c');
    for (let k = 0; k < 8; k++) { const a = (k / 8) * PI2 + r() * 0.5, c = Math.cos(a), s = Math.sin(a), q = [-s, 0, c], L = h * (1.1 + r() * 0.5), ort = (u) => [c * L * u, h * (Math.sin(u * 2.3) * 0.85), s * L * u]; for (let i = 1; i <= 8; i++) { const u = i / 8.4, p = ort(u), br = L * 0.3 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.13)); for (const v of [-1, 1]) { const e = plus(plus(p, q, v * br), [c * br * 0.35, -br * 0.18, s * br * 0.35]), f = mix3(f0, f1, 0.2 + u * 0.5 + r() * 0.2), n0 = norm([c * 0.2, 1, s * 0.2]), i0 = l.punkt(ort(u - 0.05), n0, mal3(f, 0.8)), i1 = l.punkt(ort(u + 0.05), n0, f), i2 = l.punkt(e, n0, f); v > 0 ? l.drei(i0, i2, i1) : l.drei(i0, i1, i2); } } }
    b.mal('#ffffff', 'glatt', { durch: 0.55, rau: 0.6, tief: 0 }); l.in(b); b.windig(0, (x, y, z) => 0.1 * Math.hypot(x, z) / h); b.umfang = h; return b;
  };
  /** Strauch aus Blättern um eine dunkle Füllung */
  const busch = (saat, h, farben = ['#41652f', '#8fa94e'], bluete, fein = false) => {
    const b = new Bau(saat), r = b.r, l = laub(), f0 = farbton(farben[0]), f1 = farbton(farben[1]), fb = bluete && farbton(bluete);
    for (const [x, y, z, q] of [[0, 0.45, 0, 0.5], [0.42, 0.32, 0.12, 0.36], [-0.38, 0.34, 0.16, 0.38], [0.06, 0.3, -0.4, 0.34]]) { b.mal(farben[0], 'blatt', { durch: 0.1, rau: 1, tief: 0 }).kugel(h * q * (fein ? 0.5 : 0.62), { x: x * h, y: y * h, z: z * h, nx: 7, ny: 4, s: [1, 0.9, 1] }); b.faerbe(b.punkte - 40, (a, c, e, f) => mal3(f, fein ? 0.3 : 0.55)); const n = (fein ? 470 : 190) * q; for (let i = 0; i < n; i++) { const cy = 1 - (1.7 * (i + 0.5)) / n, cq = Math.sqrt(Math.max(0, 1 - cy * cy)), a = i * 2.4 + r(), d = [Math.cos(a) * cq, cy, Math.sin(a) * cq], innen = fein && i % 3 === 0 ? 0.52 + r() * 0.26 : 1, o = [x * h + d[0] * h * q * 0.95 * innen, y * h + d[1] * h * q * 0.88 * innen, z * h + d[2] * h * q * 0.95 * innen], ist = fb && r() < 0.34 && cy > -0.1 && innen === 1, L = h * (ist ? 0.12 : 0.21) * (fein ? 0.74 + r() * 0.3 : 1), ax = norm(plus(d, [r() - 0.5, r() * 0.5, r() - 0.5], 1.2)), qu = norm(kreuz(ax, d)), n0 = norm(plus(d, [0, 0.4, 0])), f = ist ? fb : mal3(mix3(f0, f1, klemme(0.2 + cy * 0.4 + r() * 0.4)), innen < 1 ? 0.62 : 1);
      if (fein && !ist) { // aus der Nähe: spitzes, an der Mittelrippe gefaltetes Blatt
        const ort = (u, s, tief) => plus(plus(plus(o, ax, L * u), qu, L * s), n0, L * tief), links = norm(plus(n0, qu, -0.45)), rechts = norm(plus(n0, qu, 0.45));
        const p = [[0, 0, 0, n0, 0.8], [0.52, 0, 0.02, n0, 0.9], [1, 0, -0.1, n0, 1.08], [0.3, 0.25, 0.07, links, 0.98], [0.66, 0.2, 0.05, links, 1.04], [0.3, -0.25, 0.07, rechts, 0.98], [0.66, -0.2, 0.05, rechts, 1.04]].map(([u, s, tief, nn, hell]) => l.punkt(ort(u, s, tief), nn, mal3(f, hell)));
        for (const [a1, a2, a3] of [[0, 3, 1], [3, 4, 1], [4, 2, 1], [0, 1, 5], [5, 1, 6], [6, 1, 2]]) l.drei(p[a1], p[a2], p[a3]); continue;
      }
      const m = plus(o, ax, L * 0.45), i0 = l.punkt(o, n0, mal3(f, 0.85)), i1 = l.punkt(plus(m, qu, L * 0.38), n0, f), i2 = l.punkt(plus(o, ax, L), n0, f), i3 = l.punkt(plus(m, qu, -L * 0.38), n0, f); l.drei(i0, i1, i2); l.drei(i0, i2, i3); } }
    b.mal('#ffffff', 'blatt', { durch: 0.55, rau: 0.6, tief: 0 }); l.in(b); b.windig(0, (x, y) => 0.04 * klemme(y / h)); b.umfang = h * 0.8; return b;
  };
  const schilf = (saat) => { const b = new Bau(saat), r = b.r; for (let i = 0; i < 5; i++) { const a = r() * PI2, q = r() * 0.022, x = Math.cos(a) * q, z = Math.sin(a) * q, h = 0.12 + r() * 0.06, nx = (r() - 0.5) * 0.03; b.mal('#7f9a4a', 'glatt', { durch: 0.4, tief: 0 }).schlauch([[x, 0, z], [x + nx * 0.4, h * 0.6, z], [x + nx, h, z]], 0.0018, { n: 4, kappen: false }); b.mal('#6b3f22', 'stroh', { tief: 0.5 }).walze(0.0049, 0.0053, 0.031, { x: x + nx * 0.86, y: h * 0.92, z, n: 9, fase: 0.0024, boden: true }); } b.windig(0, (x, y) => 0.16 * klemme(y / 0.15) ** 1.6); return b; };

  /* ---------- Verteilen ---------- */
  const lager = new Map();
  /** Netz aus dem Vorrat, bei Bedarf bauen und das Dunkel im Inneren einrechnen */
  const netz = (welt, name, bau) => { if (!lager.has(name)) { let g = bau(); if (g instanceof Bau) g = g.fertig(); if (!g.userData.gebacken) U.backe(welt.r, g, { boden: 0, richtungen: Math.max(10, U.guete.richtungen >> 1) }); lager.set(name, g); } return lager.get(name); };
  /** Kopien eines Netzes hinstellen. liste: [x, y, z, Größe, Drehung, Farbton, Feldnummer] */
  const setze = (welt, insel, geo, liste, { stoff = stoffe.streu, schatten = true, nah, ab = 1, name = '' } = {}) => {
    if (!liste.length) return null; const n = liste.length, ort = new Float32Array(n * 4), art = new Float32Array(n * 4), k = new T.Box3(), v = new T.Vector3();
    liste.forEach((q, i) => { ort.set([q[0], q[1], q[2], q[3]], i * 4); art.set([q[4], q[5], q[6], (i * 0.618) % 1], i * 4); k.expandByPoint(v.set(q[0], q[1], q[2])); });
    const o = new T.InstancedBufferAttribute(ort, 4), a = new T.InstancedBufferAttribute(art, 4), kugel = k.getBoundingSphere(new T.Sphere()); kugel.radius += Math.max(...liste.map((q) => q[3])) * geo.boundingSphere.radius * 1.6;
    const mach = (g) => { const x = new T.InstancedBufferGeometry(); x.index = g.index; for (const s in g.attributes) x.setAttribute(s, g.attributes[s]); x.setAttribute('ort', o); x.setAttribute('art', a); x.instanceCount = n; x.boundingSphere = kugel; return x; };
    const m = new T.Mesh(mach(geo), stoff); m.name = name; m.castShadow = schatten; m.userData.gross = stoff === stoffe.laub; if (nah) Object.assign(m.userData, { stufen: [m.geometry, mach(nah)], ab }); insel.add(m); welt.neueWerfer.push(m); return m;
  };
  const feldpunkte = (f, r, n, tu) => { for (let i = 0; i < n; i++) { const x = (r() * 2 - 1) * 0.8660254, z = r() * 2 - 1; if (Math.abs(x) * 0.57735 + Math.abs(z) < 1) tu(x, z, f.x + x, f.y + z); } };

  /** Alles Grün der Insel */
  U.pflanze = (welt, brett, insel) => {
    const { gel, land, art, spiegel } = welt, dicht = U.guete.dichte, r0 = zufall(77), frei = (x, z, q = 0.3) => Math.hypot(x, z - 0.42) > q;
    const gras = ['#486a2c', '#a9b85c'], wald = ['#3d612a', '#87a54a'], g = {
      wiese: netz(welt, 'gras-w', () => halme(3, { n: 6, h: 0.05, farben: ['#4f7a33', '#b4c66a'], breit: 0.0066, weit: 0.022 })), wieseN: netz(welt, 'gras-wn', () => halme(3, { n: 13, h: 0.052, farben: ['#4f7a33', '#bccb70'], breit: 0.0046, weit: 0.023, glieder: 3 })),
      wald: netz(welt, 'gras-h', () => halme(4, { n: 6, h: 0.046, farben: wald, breit: 0.006 })), waldN: netz(welt, 'gras-hn', () => halme(4, { n: 12, h: 0.048, farben: wald, breit: 0.0044, glieder: 3 })),
      wild: netz(welt, 'gras-x', () => halme(5, { n: 7, h: 0.058, farben: gras, breit: 0.0052, neig: 0.7 })), duene: netz(welt, 'gras-d', () => halme(6, { n: 12, h: 0.105, farben: ['#7d8a4c', '#cfc67c'], breit: 0.0042, weit: 0.026, neig: 0.75, glieder: 3 })),
      korn: netz(welt, 'korn', () => korn(8, { n: 4, fein: false })), kornN: netz(welt, 'kornn', () => korn(8, { n: 5, fein: true })),
      farn: netz(welt, 'farn', () => farn(5)), schilf: netz(welt, 'schilf', () => schilf(6)),
    };
    for (const [art, saat, farbe, mitte, mehr] of [['rosa', 1, '#e98fc6'], ['weiss', 2, '#fbfaf4'], ['gelb', 3, '#ffd23f', '#e08a1c'], ['blau', 4, '#7d86f0'], ['mohn', 5, '#f0442f', '#2b1a16', { h: 0.15, blaetter: 5, gross: 0.014 }], ['korb', 6, '#4f6fe8', '#25346e', { h: 0.145, blaetter: 7, gross: 0.011 }]]) { g[art] = netz(welt, 'blume-' + art, () => blume(saat, farbe, mitte, mehr)); g[art + 'N'] = netz(welt, 'blume-' + art + 'n', () => blume(saat, farbe, mitte, { ...mehr, art })); }
    const baum = { a: netz(welt, 'fichte-a', () => fichte(11, 0.62)), aN: netz(welt, 'fichte-an', () => fichte(11, 0.62, { fein: true })), b: netz(welt, 'fichte-b', () => fichte(12, 0.5, { ton: 0.45 })), bN: netz(welt, 'fichte-bn', () => fichte(12, 0.5, { ton: 0.45, fein: true })), c: netz(welt, 'fichte-c', () => fichte(13, 0.32, { dicht: 0.75, ton: 0.8 })), cN: netz(welt, 'fichte-cn', () => fichte(13, 0.32, { dicht: 0.75, ton: 0.8, fein: true })), k: netz(welt, 'kiefer-a', () => kiefer(14, 0.6)), k2: netz(welt, 'kiefer-b', () => kiefer(18, 0.48)), l: netz(welt, 'laub-a', () => laubbaum(15, 0.46)), lN: netz(welt, 'laub-an', () => laubbaum(15, 0.46, { fein: true })), l2: netz(welt, 'laub-b', () => laubbaum(19, 0.4, { farben: ['#627a2c', '#c6bf58'] })), l2N: netz(welt, 'laub-bn', () => laubbaum(19, 0.4, { farben: ['#627a2c', '#c6bf58'], fein: true })), i: netz(welt, 'birke', () => laubbaum(16, 0.52, BIRKE)), iN: netz(welt, 'birke-n', () => laubbaum(16, 0.52, { ...BIRKE, fein: true })) };
    const strauch = {}; for (const [k, ...wie] of [['gruen', 21, 0.085, undefined, undefined], ['heide', 22, 0.06, ['#5d5a34', '#87804c'], '#a8699c'], ['ginster', 23, 0.085, ['#4d6430', '#869148'], '#f2c33a'], ['duerr', 24, 0.06, ['#8a6a3c', '#c2a062'], undefined]]) { strauch[k] = netz(welt, 'busch-' + k, () => busch(...wie)); strauch[k + 'N'] = netz(welt, 'busch-' + k + 'n', () => busch(...wie, true)); }
    U.wo = new Map(); let halme2 = 0;
    for (const f of land) {
      const a = art(f.i), r = zufall(f.i * 977 + 13), nr = gel.nr(f), l = {}, sx = spiegel(f.i) ? -1 : 1, dazu = (k, X, Z, s, ton = 1, tiefer = 0.004) => (l[k] ||= []).push([X, gel.hoehe(X, Z) - tiefer, Z, s, r() * PI2, ton, nr]), ton = () => 0.86 + r() * 0.28;
      const sperr = []; U.wo.set(f.i, sperr); (U.sperren?.(a, a === 'halm' && halme2++ % 2 === 0) || []).forEach(([x, z, q]) => sperr.push([f.x + x * sx, f.y + z, q])); const platz = (X, Z, q = 0) => sperr.every(([x, z, k]) => Math.hypot(x - X, z - Z) > k + q);
      if (a === 'hain') { // erst die großen Bäume mit Abstand, dann Jungwuchs, Farn und Gras
        const steht = []; for (let i = 0; i < 900 && steht.length < 34; i++) { const x = (r() * 2 - 1) * 0.72, z = r() * 1.5 - 0.84, rand = 0.866 - Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866), X = f.x + x, Z = f.y + z, gr = steht.length < 15 ? 0.17 : steht.length < 25 ? 0.12 : 0.085; if (rand < (steht.length < 15 ? 0.15 : 0.12) || !frei(x, z, z > 0.42 ? 0.3 : 0.33) || !platz(X, Z, gr * 0.6) || gel.nahEcke(X, Z) < 0.4 || steht.some((q) => Math.hypot(q[0] - x, q[1] - z) < (q[2] + gr) * 0.72)) continue; if (z > 0.1 && Math.abs(x) < 0.42 && steht.length < 25) continue; steht.push([x, z, gr]); const w2 = r(), g1 = steht.length <= 15, vorn = 1 - stufe(-0.2, 0.55, z) * 0.4, k = g1 ? (w2 < 0.42 ? 'a' : w2 < 0.66 ? 'b' : w2 < 0.84 ? 'k' : w2 < 0.93 ? 'l' : 'i') : steht.length <= 25 ? (w2 < 0.4 ? 'b' : w2 < 0.6 ? 'k2' : w2 < 0.78 ? 'l' : w2 < 0.9 ? 'l2' : 'i') : w2 < 0.75 ? 'c' : 'l2'; dazu('baum-' + k, X, Z, (g1 ? 0.92 : steht.length <= 25 ? 0.72 : 0.66) * vorn * (0.86 + r() * 0.3), 0.88 + r() * 0.26, 0.008); }
        feldpunkte(f, r, 260 * dicht, (x, z, X, Z) => { if (gel.dichte(X, Z, 0) > 0.2 && platz(X, Z) && r() < 0.5) dazu(r() < 0.55 ? 'farn' : 'busch-gruen', X, Z, 0.6 + r() * 0.6, ton()); });
        feldpunkte(f, r, 5600 * dicht, (x, z, X, Z) => { if (r() < gel.dichte(X, Z, 0) && platz(X, Z, -0.02)) dazu('wald', X, Z, 0.7 + r() * 0.6, ton()); }); feldpunkte(f, r, 220 * dicht, (x, z, X, Z) => { if (gel.dichte(X, Z, 0) > 0.6 && platz(X, Z) && gel.fbm(X * 3 + 7, Z * 3, 2) > 0.52) dazu(r() < 0.6 ? 'blau' : 'weiss', X, Z, 0.7 + r() * 0.4); });
      } else if (a === 'wiese') {
        feldpunkte(f, r, 7600 * dicht, (x, z, X, Z) => { if (r() < gel.dichte(X, Z, 0) * 1.1 && platz(X, Z, -0.02)) dazu('wiese', X, Z, (0.6 + r() * 0.55) * (0.72 + 0.6 * gel.fbm(X * 2.7, Z * 2.7, 2)), 0.88 + r() * 0.24); });
        feldpunkte(f, r, 900 * dicht, (x, z, X, Z) => { const d = gel.dichte(X, Z, 2); if (r() < d * 0.9 && platz(X, Z)) dazu(['rosa', 'weiss', 'gelb'][Math.floor(gel.fbm(X * 1.9 + 3, Z * 1.9, 2) * 5.9) % 3], X, Z, 0.75 + r() * 0.5); });
        feldpunkte(f, r, 2600, (x, z, X, Z) => { const d = gel.bach(x * sx, z); if (d > -0.012 && d < 0.04 && r() < 0.34 && platz(X, Z) && gel.fbm(X * 5, Z * 5, 2) > 0.42) dazu(r() < 0.5 ? 'schilf' : 'wild', X, Z, 0.7 + r() * 0.45, ton(), 0.01); });
        for (const [x, z, k] of [[-0.6, -0.42, 'l'], [0.12, -0.74, 'i'], [-0.12, -0.62, 'busch-ginster'], [0.68, -0.02, 'busch-gruen'], [-0.62, 0.02, 'busch-gruen']]) if (platz(f.x + x * sx, f.y + z)) dazu(k.startsWith('busch') ? k : 'baum-' + k, f.x + x * sx, f.y + z, 0.7 + r() * 0.25, 1);
      } else if (a === 'halm') { // Korn in Reihen
        for (let z = -0.95; z < 0.95; z += 0.047) for (let x = -0.85; x < 0.85; x += 0.0215 / dicht) { const X = f.x + x + (r() - 0.5) * 0.016, Z = f.y + z + (r() - 0.5) * 0.011; if (gel.dichte(X, Z, 1) > 0.35 + r() * 0.3 && platz(X, Z)) dazu('korn', X, Z, 0.88 + r() * 0.2, 0.86 + gel.fbm(X * 2.2, Z * 2.2, 2) * 0.22 + r() * 0.08, 0.002); }
        feldpunkte(f, r, 1500 * dicht, (x, z, X, Z) => { if (r() < gel.dichte(X, Z, 0) && gel.dichte(X, Z, 1) < 0.2) dazu('wild', X, Z, 0.6 + r() * 0.5, ton()); if (gel.dichte(X, Z, 1) > 0.5 && gel.fbm(X * 3.1 + 20, Z * 3.1, 2) > 0.58 && r() < 0.32 && platz(X, Z)) dazu(r() < 0.62 ? 'mohn' : 'korb', X, Z, 0.95 + r() * 0.2); });
      } else if (a === 'grube') {
        feldpunkte(f, r, 5200 * dicht, (x, z, X, Z) => { const d = gel.dichte(X, Z, 0); if (r() < d && platz(X, Z)) dazu('wild', X, Z, 0.5 + r() * 0.5, ton()); }); feldpunkte(f, r, 640 * dicht, (x, z, X, Z) => { if (z < -0.34 && gel.dichte(X, Z, 0) > 0.25 && platz(X, Z, 0.02)) dazu(r() < 0.8 ? 'busch-heide' : 'busch-ginster', X, Z, 0.45 + r() * 0.85, 0.85 + r() * 0.3); });
      } else if (a === 'basalt') feldpunkte(f, r, 240 * dicht, (x, z, X, Z) => { const e = 0.866 - Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866); if (e > 0.04 && (e < 0.16 || r() < 0.2) && frei(x, z) && platz(X, Z, 0.02) && r() < 0.6 && gel.nahEcke(X, Z) > 0.3) dazu(r() < 0.75 ? 'wild' : r() < 0.6 ? 'busch-heide' : 'blau', X, Z, 0.55 + r() * 0.5, ton()); });
      else if (a === 'geysir') feldpunkte(f, r, 60 * dicht, (x, z, X, Z) => { const e = 0.866 - Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866); if (e > 0.06 && platz(X, Z, 0.04) && r() < 0.5 && gel.nahEcke(X, Z) > 0.36) dazu(r() < 0.55 ? 'busch-duerr' : 'duene', X, Z, 0.6 + r() * 0.6, ton()); });
      // Unter der Zahlenscheibe wächst alles weiter. Zu sehen ist es nur, solange Kamerafahrt oder Foto-Modus die Zahlen wegräumen. Ein negativer Farbton kennzeichnet diese Pflanzen
      const r2 = zufall(f.i * 131 + 29), unten = {}, dort = (n, tu) => { for (let i = 0; i < n; i++) { const w = r2() * PI2, q = Math.sqrt(r2()) * 0.32; tu(f.x + Math.cos(w) * q, f.y + 0.42 + Math.sin(w) * q, q); } }, hin = (k, X, Z, s, ton) => (unten[k] ||= []).push([X, gel.hoehe(X, Z) - 0.004, Z, s, r2() * PI2, -ton, nr]);
      if (a === 'wiese') { dort(960 * dicht, (X, Z, q) => { if (r2() > stufe(0.235, 0.29, q) && gel.bach((X - f.x) * sx, Z - f.y) > 0.02) hin('wiese', X, Z, (0.6 + r2() * 0.55) * (0.72 + 0.6 * gel.fbm(X * 2.7, Z * 2.7, 2)), 0.88 + r2() * 0.24); }); dort(90 * dicht, (X, Z, q) => { if (q < 0.27 && gel.fbm(X * 2.3 + 40, Z * 2.3, 3) > 0.55) hin(['rosa', 'weiss', 'gelb'][Math.floor(gel.fbm(X * 1.9 + 3, Z * 1.9, 2) * 5.9) % 3], X, Z, 0.75 + r2() * 0.5, 1); }); }
      else if (a === 'hain') dort(700 * dicht, (X, Z, q) => { if (r2() > stufe(0.24, 0.32, q) && r2() < 0.35 + 0.65 * stufe(0.4, 0.62, gel.fbm(X * 3, Z * 3, 3))) hin('wald', X, Z, 0.7 + r2() * 0.6, 0.86 + r2() * 0.28); });
      else if (a === 'halm') for (let z = -0.95; z < 0.95; z += 0.047) for (let x = -0.32; x < 0.32; x += 0.0215 / dicht) { const X = f.x + x + (r2() - 0.5) * 0.016, Z = f.y + z + (r2() - 0.5) * 0.011, q = Math.hypot(X - f.x, Z - f.y - 0.42); if (q < 0.31 && r2() > stufe(0.275, 0.3, q)) hin('korn', X, Z, 0.88 + r2() * 0.2, 0.86 + gel.fbm(X * 2.2, Z * 2.2, 2) * 0.22 + r2() * 0.08); }
      for (const [k, liste] of Object.entries(unten)) { const m = setze(welt, insel, g[k], liste, { name: k + '-scheibe', nah: g[k + 'N'], stoff: stoffe.zart, schatten: false }); if (m) m.userData.scheibe = k === 'korn' ? 2 : 1; }
      for (const [k, liste] of Object.entries(l)) {
        const [was, wer] = k.split('-'), geo = was === 'baum' ? baum[wer] : was === 'busch' ? strauch[wer] : g[k], nah = was === 'baum' ? baum[wer + 'N'] : was === 'busch' ? strauch[wer + 'N'] : g[k + 'N'], klein = !['baum', 'busch'].includes(was) && k !== 'korn';
        // zufällige Reihenfolge, damit aus der Ferne ein Teil genügt
        for (let i = liste.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [liste[i], liste[j]] = [liste[j], liste[i]]; }
        setze(welt, insel, geo, liste, { name: k, nah, ab: was === 'busch' ? 2 : BLUETEN[k] ? 1.4 : 1, stoff: klein || k === 'korn' ? stoffe.zart : stoffe.laub, schatten: !klein || k === 'schilf' });
      }
    }
    // Feldraine und Strand: Büschel, Sträucher und Dünengras auf neutralem Boden (Feldnummer 0 kennt keinen Ertrag)
    const l = { wild: [], duene: [], strauch: [], gelb: [] }, E = gel.E, n = 15000 * dicht;
    for (let i = 0; i < n; i++) { const x = brett.mitte.x + (r0() * 2 - 1) * E, z = brett.mitte.z + (r0() * 2 - 1) * E, d = gel.kueste(x, z); if (d > 0.42 || gel.nahEcke(x, z) < 0.4) continue; const q = gel.feld(x, z); if (q.f && q.rand > 0.03 && d < 0) continue; const b = gel.fbm(x * 2.1 + 31, z * 2.1, 3); if (d < 0.02 ? r0() < gel.dichte(x, z, 0) * 0.8 : false) l.wild.push([x, gel.hoehe(x, z) - 0.004, z, 0.5 + r0() * 0.45, r0() * PI2, 0.9 + r0() * 0.2, 0]); else if (d > 0.05 && d < 0.3 && b > 0.5 && r0() < 0.75) l.duene.push([x, gel.hoehe(x, z) - 0.006, z, 0.65 + r0() * 0.6, r0() * PI2, 0.85 + r0() * 0.3, 0]); else if (d > 0.06 && d < 0.2 && b > 0.56 && r0() < 0.06) l.strauch.push([x, gel.hoehe(x, z) - 0.004, z, 0.6 + r0() * 0.5, r0() * PI2, 0.9 + r0() * 0.2, 0]); }
    setze(welt, insel, g.wild, l.wild, { stoff: stoffe.zart, schatten: false }); setze(welt, insel, g.duene, l.duene, { stoff: stoffe.zart }); setze(welt, insel, strauch.ginster, l.strauch, { stoff: stoffe.laub, nah: strauch.ginsterN, ab: 2 });
  };
  U.raeumePflanzen = () => { lager.forEach((g) => g.dispose()); lager.clear(); };
  Object.assign(U, { laub, setze, blume, netzAus: netz, mix3, mal3, norm3: norm, kreuz3: kreuz, plus3: plus, busch, halme });
})();
