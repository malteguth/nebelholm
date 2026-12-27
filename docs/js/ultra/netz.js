/* Nebelholm – Grafikstufe „Ultra“, Teil 2: Netze bauen.
   Bau sammelt Kisten, Walzen, Drehkörper, Schläuche und Flächen in ein einziges Netz. Jeder Punkt trägt Farbe,
   Material, Rauheit, Wind und Leuchten, deshalb genügt später ein Stoff für die ganze Welt.
   backe() rechnet auf der Grafikkarte aus, wie viel Himmel jeder Punkt sieht (weiche Schatten in Ecken und unter Dächern). */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, U = B?.ultra;
  if (!U) return;
  const { NR } = U, { zufall } = B.teile;
  const farbwerte = new Map(), farbe = (f) => { if (Array.isArray(f)) return f; if (!farbwerte.has(f)) { const c = new T.Color(f).convertLinearToSRGB(); farbwerte.set(f, [c.r * 255, c.g * 255, c.b * 255]); } return farbwerte.get(f); };
  /** Größe einer Kachel in Brett-Einheiten, dazu übliche Rauheit und Glanz je Material */
  const ART = {
    glatt: [0.3, 0.6], holz: [0.16, 0.72], rinde: [0.13, 0.9], mauer: [0.15, 0.85], putz: [0.22, 0.88], ziegel: [0.1, 0.62], metall: [0.12, 0.34, 1], tuch: [0.07, 0.92, 0, 0.35], stroh: [0.08, 0.85, 0, 0.15], fell: [0.07, 0.8],
    fels: [0.24, 0.8], gras: [0.2, 0.85, 0, 0.3], waldboden: [0.25, 0.9], lehm: [0.3, 0.75], acker: [0.2, 0.92], sand: [0.3, 0.9], duene: [0.3, 0.9], weg: [0.3, 0.92], kies: [0.2, 0.8], pflaster: [0.14, 0.75], wolle: [0.07, 0.95, 0, 0.25], blatt: [0.05, 0.55, 0, 0.8], heide: [0.1, 0.9, 0, 0.3],
  };

  const ORT = new T.Vector3(), DREH = new T.Quaternion(), EUL = new T.Euler(), MASS = new T.Vector3(), LAGE = new T.Matrix4(), WELT = new T.Matrix4();
  /** Kistenvorlage: je Seite vier Punkte, dazwischen schmale Fasen, die das Licht rund laufen lassen */
  const KISTE = (() => {
    const ort = [], norm = [], id = (k, s, a, b) => k * 8 + s * 4 + a * 2 + b, i = [], j = [], F = 0.8;
    for (let k = 0; k < 3; k++) for (let s = 0; s < 2; s++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const [u, v] = [0, 1, 2].filter((x) => x !== k), p = [0, 0, 0], q = [0, 0, 0]; p[k] = s * 2 - 1; p[u] = (a * 2 - 1) * F; p[v] = (b * 2 - 1) * F; q[k] = s * 2 - 1; ort.push(p); norm.push(q); }
    const drei = (l, a, b, c) => { const [p, q, r] = [ort[a], ort[b], ort[c]], e = q.map((x, n) => x - p[n]), f = r.map((x, n) => x - p[n]), k = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], m = p.map((x, n) => x + q[n] + r[n]); k[0] * m[0] + k[1] * m[1] + k[2] * m[2] > 0 ? l.push(a, b, c) : l.push(a, c, b); };
    const vier = (l, a, b, c, d) => { drei(l, a, b, c); drei(l, a, c, d); };
    for (let k = 0; k < 3; k++) for (let s = 0; s < 2; s++) vier(i, id(k, s, 0, 0), id(k, s, 1, 0), id(k, s, 1, 1), id(k, s, 0, 1));
    const auf = (k, s) => { const [u, v] = [0, 1, 2].filter((x) => x !== k); return id(k, s[k], s[u], s[v]); };
    for (const [x, y, z] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const s = [0, 0, 0], t = [0, 0, 0]; s[x] = t[x] = a; s[y] = t[y] = b; t[z] = 1; vier(j, auf(x, s), auf(x, t), auf(y, t), auf(y, s)); }
    for (let n = 0; n < 8; n++) { const s = [n & 1, (n >> 1) & 1, n >> 2]; drei(j, auf(0, s), auf(1, s), auf(2, s)); }
    return { seiten: i, fasen: j };
  })();

  class Bau {
    constructor(saat = 1) {
      Object.assign(this, { p: [], n: [], f: [], s: [], e: [], u: [], i: [], teile: [], offen: -1, straehnen: [], keller: [], m: new T.Matrix4(), r: zufall(saat), schwankt: 0 });
      this.mal('#999999');
    }
    get punkte() { return this.p.length / 3; }
    /** Farbe und Material für alles Folgende. o: rau, metall, durch (Licht scheint durch), glut (leuchtet), wind, kachel, tief (Stärke der Struktur), schwankt */
    mal(f, stoff = 'glatt', o = {}) {
      const [g, r, m = 0, d = 0] = ART[stoff] || ART.glatt;
      this.stoff = stoff; this.ton = Array.isArray(f) ? f : farbe(f); this.kachel = o.kachel || g; this.schwankt = o.schwankt || 0;
      this.cs = [NR[stoff] || 0, (o.rau ?? r) * 255, (o.metall ?? m) * 255, (o.durch ?? d) * 255];
      this.ce = [(o.wind || 0) * 255, (o.glut || 0) * 255, (o.tief ?? 1) * 127, 0];
      return this;
    }
    /** Kinder in einer verschobenen Lage bauen */
    in(o, tu) { this.keller.push(this.m.clone()); this.m.multiply(this.lage(o)); tu(this); this.m.copy(this.keller.pop()); return this; }
    /** Wie in(), nur bleibt das Gebaute ein eigenes Teil, das sich später bewegen lässt. Der Ursprung der Lage ist sein Gelenk */
    teil(name, o, tu) {
      const t = { name, ab: this.punkte, eltern: this.offen }; this.offen = this.teile.push(t) - 1;
      this.in(o, () => { t.lage = this.m.clone(); tu(this); }); t.bis = this.punkte; this.offen = t.eltern; return this;
    }
    lage(o = {}) {
      if (o.isMatrix4) return o; const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, reihe = 'XYZ' } = o; return LAGE.compose(ORT.set(x, y, z), DREH.setFromEuler(EUL.set(rx, ry, rz, reihe)), Array.isArray(s) ? MASS.set(...s) : MASS.set(s, s, s));
    }
    /** Rundliche Form anhängen, die Kachel liegt je Dreieck von der Seite auf, zu der es schaut. An den Nähten gibt es die
        Ecken doppelt, sonst würde sie dort zerknittern. wohin: Richtungen für diese Wahl, sonst geglättete Normalen.
        strich: je Ecke die Richtung, in der das Haar liegt. Danach dreht sich die Kachel, in Schritten von 15 Grad */
    huelle(p, n, i, o, ton, wohin, strich) {
      let w = wohin; if (!w) { w = n; for (let t = 0; t < 2; t++) { const m = new Float32Array(n.length); for (let k = 0; k < i.length; k += 3) for (let q = 0; q < 3; q++) { const s = w[i[k] * 3 + q] + w[i[k + 1] * 3 + q] + w[i[k + 2] * 3 + q]; for (let e = 0; e < 3; e++) m[i[k + e] * 3 + q] += s; } w = m; } }
      const neu = new Map(), P = [], N = [], V = [], C = [], I = [];
      for (let k = 0; k < i.length; k += 3) {
        const [a, b, c] = [0, 1, 2].map((q) => Math.abs(w[i[k] * 3 + q] + w[i[k + 1] * 3 + q] + w[i[k + 2] * 3 + q])), achse = a > b && a > c ? 0 : b > c ? 1 : 2;
        let dreh = 0; if (strich) { const [x, y, z] = [0, 1, 2].map((q) => strich[i[k] * 3 + q] + strich[i[k + 1] * 3 + q] + strich[i[k + 2] * 3 + q]); dreh = (Math.round((Math.atan2(achse === 1 ? z : y, achse ? x : z) * 12) / Math.PI) + 24) % 12; }
        for (let e = 0; e < 3; e++) { const j = i[k + e], name = (j * 3 + achse) * 12 + dreh; let q = neu.get(name); if (q === undefined) { neu.set(name, (q = P.length / 3)); const x = p[j * 3], y = p[j * 3 + 1], z = p[j * 3 + 2], u = achse ? x : z, v = achse === 1 ? z : y, co = Math.cos((dreh * Math.PI) / 12), si = Math.sin((dreh * Math.PI) / 12); P.push(x, y, z); N.push(n[j * 3], n[j * 3 + 1], n[j * 3 + 2]); V.push(u * co + v * si, v * co - u * si); if (ton) C.push(ton[j * 3], ton[j * 3 + 1], ton[j * 3 + 2]); } I.push(q); }
      }
      return this.roh(P, N, V, I, o, ton && C);
    }
    /** Rohdaten anhängen: Orte und Normalen als [x,y,z,…], uv in Einheiten (wird durch die Kachelgröße geteilt) */
    roh(p, n, uv, i, o, ton) {
      const m = WELT.copy(this.m); if (o) m.multiply(this.lage(o));
      const e = m.elements, ab = this.punkte, z = p.length / 3;
      // Normalen mit der Kofaktormatrix, das stimmt auch bei ungleicher Streckung und Spiegelung
      const c = [e[5] * e[10] - e[6] * e[9], e[6] * e[8] - e[4] * e[10], e[4] * e[9] - e[5] * e[8], e[2] * e[9] - e[1] * e[10], e[0] * e[10] - e[2] * e[8], e[1] * e[8] - e[0] * e[9], e[1] * e[6] - e[2] * e[5], e[2] * e[4] - e[0] * e[6], e[0] * e[5] - e[1] * e[4]];
      const kehrt = e[0] * c[0] + e[1] * c[1] + e[2] * c[2] < 0, hell = this.schwankt ? 1 + (this.r() * 2 - 1) * this.schwankt : 1, k = 1 / this.kachel, ox = this.r() * 7, oy = this.r() * 7, zuf = this.r() * 255, t = this.ton;
      for (let a = 0; a < z; a++) {
        const x = p[a * 3], y = p[a * 3 + 1], w = p[a * 3 + 2], nx = n[a * 3], ny = n[a * 3 + 1], nz = n[a * 3 + 2];
        this.p.push(e[0] * x + e[4] * y + e[8] * w + e[12], e[1] * x + e[5] * y + e[9] * w + e[13], e[2] * x + e[6] * y + e[10] * w + e[14]);
        let u = c[0] * nx + c[3] * ny + c[6] * nz, v = c[1] * nx + c[4] * ny + c[7] * nz, q = c[2] * nx + c[5] * ny + c[8] * nz; const l = (kehrt ? -1 : 1) / (Math.hypot(u, v, q) || 1); this.n.push(u * l, v * l, q * l);
        if (ton) this.f.push(ton[a * 3] * hell, ton[a * 3 + 1] * hell, ton[a * 3 + 2] * hell, 255); else this.f.push(t[0] * hell, t[1] * hell, t[2] * hell, 255);
        this.s.push(this.cs[0], this.cs[1], this.cs[2], this.cs[3]); this.e.push(this.ce[0], this.ce[1], this.ce[2], zuf); this.u.push(uv[a * 2] * k + ox, uv[a * 2 + 1] * k + oy);
      }
      for (let a = 0; a < i.length; a += 3) kehrt ? this.i.push(ab + i[a], ab + i[a + 2], ab + i[a + 1]) : this.i.push(ab + i[a], ab + i[a + 1], ab + i[a + 2]);
      return this;
    }
    /** Kiste mit Fase. Mitte im Ursprung */
    kiste(b, h, t, o = {}) {
      const a = [b / 2, h / 2, t / 2], f = Math.min(o.fase ?? Math.min(0.004, Math.min(b, h, t) * 0.18), Math.min(...a) * 0.9), p = [], n = [], uv = [], lang = a[0] >= a[1] ? (a[0] >= a[2] ? 0 : 2) : a[1] >= a[2] ? 1 : 2, wand = this.stoff !== 'holz' && this.stoff !== 'rinde';
      for (let k = 0; k < 3; k++) for (let s = 0; s < 2; s++) for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) {
        const v = k === 0 ? 1 : 0, w = k === 2 ? 1 : 2, q = [0, 0, 0], r = [0, 0, 0]; q[k] = (s * 2 - 1) * a[k]; q[v] = (x * 2 - 1) * (a[v] - f); q[w] = (y * 2 - 1) * (a[w] - f); r[k] = s * 2 - 1; p.push(...q); n.push(...r);
        if (wand) uv.push(...(k === 1 ? [q[0], q[2]] : [k === 0 ? q[2] : q[0], q[1]])); else uv.push(...(v === lang ? [q[v], q[w] + k * 0.3] : w === lang ? [q[w], q[v] + k * 0.3] : [q[v], q[w]]));
      }
      return this.roh(p, n, uv, f > 0 ? KISTE.seiten.concat(KISTE.fasen) : KISTE.seiten, o);
    }
    /** Balken von a nach c. breit quer zu „oben“, dick entlang „oben“ */
    strebe(a, c, breit, dick = breit, { oben = [0, 0, 1], ...o } = {}) {
      const A = new T.Vector3(...a), C = new T.Vector3(...c), y = C.clone().sub(A), l = y.length(); y.normalize(); const z = new T.Vector3(...oben); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-6) z.set(1, 0, 0).addScaledVector(y, -y.x); z.normalize(); const x = new T.Vector3().crossVectors(y, z);
      return this.in(new T.Matrix4().makeBasis(x, y, z).setPosition((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2), (b) => b.kiste(breit, l, dick, o));
    }
    /** Walze oder Kegelstumpf entlang y, Mitte im Ursprung. r1 oben, r2 unten */
    walze(r1, r2, h, o = {}) {
      const { n = 12, deckel = true, boden = false, fase = 0, von = 0, bogen = Math.PI * 2 } = o, prof = [];
      if (boden) prof.push([0, -h / 2]);
      if (fase && boden) prof.push([r2 - fase, -h / 2], [r2, -h / 2 + fase]); else prof.push([r2, -h / 2]);
      if (fase && deckel) prof.push([r1, h / 2 - fase], [r1 - fase, h / 2]); else prof.push([r1, h / 2]);
      if (deckel && r1 > 0) prof.push([0, h / 2]);
      return this.dreh(prof, { ...o, n, von, bogen, kante: fase ? 60 : 30 });
    }
    kugel(r, o = {}) {
      const { nx = Math.max(6, Math.min(28, Math.round(10 + r * 90))), ny = Math.max(4, Math.round((o.nx || Math.min(28, 10 + r * 90)) * 0.6)), bis = Math.PI } = o, prof = [];
      for (let i = 0; i <= ny; i++) { const a = Math.PI - (i / ny) * bis; prof.push([Math.max(0, Math.sin(a) * r), Math.cos(a) * r]); }
      if (bis < Math.PI) { prof.length = 0; for (let i = 0; i <= ny; i++) { const a = bis * (1 - i / ny); prof.push([Math.max(0, Math.sin(a) * r), Math.cos(a) * r]); } }
      return this.dreh(prof, { ...o, n: nx, kante: 181 });
    }
    /** Drehkörper um y. profil von unten nach oben: [[Halbmesser, Höhe], …]. Knicke über „kante“ Grad bleiben scharf */
    dreh(profil, o = {}) {
      const { n = 16, kante = 35, von = 0, bogen = Math.PI * 2 } = o, p = [], no = [], uv = [], i = [], l = profil.length, st = [];
      const seg = []; for (let a = 0; a + 1 < l; a++) { const dr = profil[a + 1][0] - profil[a][0], dy = profil[a + 1][1] - profil[a][1], q = Math.hypot(dr, dy) || 1; seg.push([dy / q, -dr / q, q]); }
      let weg = 0; const mitte = profil.reduce((s, [r]) => Math.max(s, r), 0), quer = this.stoff === 'holz';
      for (let a = 0; a < l; a++) { // je Ring ein oder zwei Normalen
        const v = seg[a - 1], w = seg[a], auf = (q) => st.push([profil[a][0], profil[a][1], q[0], q[1], weg]);
        if (!v) auf(w); else if (!w) auf(v);
        else if (v[0] * w[0] + v[1] * w[1] < Math.cos((kante * Math.PI) / 180)) { auf(v); st[st.length - 1].ende = true; auf(w); }
        else { const s = [v[0] + w[0], v[1] + w[1]], q = Math.hypot(...s) || 1; auf([s[0] / q, s[1] / q]); }
        if (w) weg += w[2];
      }
      st.forEach(([r, y, nr, ny, g], a) => {
        for (let k = 0; k <= n; k++) { const t = von + (k / n) * bogen, c = Math.cos(t), s = Math.sin(t); p.push(c * r, y, s * r); no.push(c * nr, ny, s * nr); const um = (k / n) * bogen * mitte; uv.push(...(quer ? [g, um] : [um, g])); }
        if (a + 1 < st.length && !st[a].ende) for (let k = 0; k < n; k++) { const x = a * (n + 1) + k, z = x + n + 1; if (st[a][0] > 1e-6) i.push(x, z, x + 1); if (st[a + 1][0] > 1e-6) i.push(x + 1, z, z + 1); }
      });
      return this.roh(p, no, uv, i, o);
    }
    /** Schlauch entlang einer Punktfolge [[x,y,z],…]. r: Zahl oder Funktion(u) */
    schlauch(orte, r, o = {}) {
      const { n = 6, stufen = 0, kappen = true, platt = 1 } = o; let q = orte.map((a) => new T.Vector3(...a));
      if (stufen) q = new T.CatmullRomCurve3(q, false, 'centripetal').getPoints(stufen);
      const p = [], no = [], uv = [], i = [], rad = typeof r === 'function' ? r : () => r, t = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), quer = this.stoff === 'holz'; let weg = 0;
      q.forEach((k, j) => {
        t.copy(q[Math.min(j + 1, q.length - 1)]).sub(q[Math.max(j - 1, 0)]).normalize();
        if (!j) a.set(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0); a.addScaledVector(t, -a.dot(t)).normalize(); b.crossVectors(t, a);
        if (j) weg += k.distanceTo(q[j - 1]); const R = rad(j / (q.length - 1));
        for (let x = 0; x <= n; x++) { const w = (x / n) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w) * platt; p.push(k.x + (a.x * c + b.x * s) * R, k.y + (a.y * c + b.y * s) * R, k.z + (a.z * c + b.z * s) * R); const l = Math.hypot(c, s / platt / platt); no.push((a.x * c + (b.x * s) / platt / platt) / l, (a.y * c + (b.y * s) / platt / platt) / l, (a.z * c + (b.z * s) / platt / platt) / l); uv.push(...(quer ? [weg, (x / n) * 6.28 * R] : [(x / n) * 6.28 * R, weg])); }
        if (j) for (let x = 0; x < n; x++) { const c = (j - 1) * (n + 1) + x, d = c + n + 1; i.push(c, c + 1, d, c + 1, d + 1, d); }
      });
      if (kappen) for (const [j, v] of [[0, -1], [q.length - 1, 1]]) { t.copy(q[Math.min(j + 1, q.length - 1)]).sub(q[Math.max(j - 1, 0)]).normalize().multiplyScalar(v); const m = p.length / 3; p.push(q[j].x, q[j].y, q[j].z); no.push(t.x, t.y, t.z); uv.push(0, 0); for (let x = 0; x <= n; x++) { const c = (j * (n + 1) + x) * 3; p.push(p[c], p[c + 1], p[c + 2]); no.push(t.x, t.y, t.z); uv.push(p[c] - q[j].x, p[c + 2] - q[j].z); if (x < n) v > 0 ? i.push(m, m + 1 + x, m + 2 + x) : i.push(m, m + 2 + x, m + 1 + x); } }
      return this.roh(p, no, uv, i, o);
    }
    /** Umriss [[x,y],…] in der xy-Ebene mit Dicke entlang z und angefasten Kanten */
    platte(umriss, dicke, o = {}) {
      const f = Math.min(o.fase ?? Math.min(0.003, dicke * 0.3), dicke * 0.45), q = umriss.map(([x, y]) => new T.Vector2(x, y)); if (T.ShapeUtils.area(q) < 0) q.reverse();
      const l = q.length, innen = q.map((k, j) => { const a = q[(j + l - 1) % l], b = q[(j + 1) % l], u = new T.Vector2().subVectors(k, a).normalize(), v = new T.Vector2().subVectors(b, k).normalize(), n = new T.Vector2(-(u.y + v.y), u.x + v.x), c = Math.max(0.35, n.length() / 2); n.normalize(); return [k.x + (n.x * f) / c, k.y + (n.y * f) / c]; });
      const p = [], no = [], uv = [], i = [], d = dicke / 2, netz = T.ShapeUtils.triangulateShape(q, []);
      for (const v of [1, -1]) { const ab = p.length / 3; innen.forEach(([x, y]) => { p.push(x, y, v * d); no.push(0, 0, v); uv.push(x, y); }); netz.forEach(([a, b, c]) => (v > 0 ? i.push(ab + a, ab + b, ab + c) : i.push(ab + a, ab + c, ab + b))); }
      let weg = 0;
      for (let j = 0; j < l; j++) {
        const a = q[j], b = q[(j + 1) % l], g = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / g, ny = -(b.x - a.x) / g, ab = p.length / 3, k = (j + 1) % l;
        for (const [c, w] of [[a, weg], [b, weg + g]]) for (const z of [d - f, f - d]) { p.push(c.x, c.y, z); no.push(nx, ny, 0); uv.push(w, z); }
        i.push(ab, ab + 1, ab + 2, ab + 2, ab + 1, ab + 3, j, ab, k, k, ab, ab + 2, l + j, l + k, ab + 1, l + k, ab + 3, ab + 1); weg += g;
      }
      return this.roh(p, no, uv, i, o);
    }
    /** Gewölbte Fläche ort(u, v) → [x,y,z]. beidseitig legt eine zweite Lage mit umgekehrter Normale an */
    flaeche(ort, nu, nv, o = {}) {
      const p = [], no = [], uv = [], i = [], e = 1e-3, W = o.breit || 0.1, L = o.lang || 0.1, dick = o.dick || 0;
      for (const v of o.beidseitig === false ? [1] : [1, -1]) {
        const ab = p.length / 3;
        for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) {
          const x = a / nu, y = b / nv, q = ort(x, y), c = ort(Math.min(1, x + e), y), d = ort(x, Math.min(1, y + e)), c0 = ort(Math.max(0, x - e), y), d0 = ort(x, Math.max(0, y - e));
          const s = [c[0] - c0[0], c[1] - c0[1], c[2] - c0[2]], t = [d[0] - d0[0], d[1] - d0[1], d[2] - d0[2]], n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], g = (Math.hypot(...n) || 1) * v;
          no.push(n[0] / g, n[1] / g, n[2] / g); p.push(q[0] + (n[0] / g) * dick, q[1] + (n[1] / g) * dick, q[2] + (n[2] / g) * dick); uv.push(x * W, y * L);
          if (a < nu && b < nv) { const m = ab + b * (nu + 1) + a, k = m + nu + 1; v > 0 ? i.push(m, m + 1, k, m + 1, k + 1, k) : i.push(m, k, m + 1, m + 1, k, k + 1); }
        }
      }
      return this.roh(p, no, uv, i, o);
    }
    /** Fertiges THREE-Netz übernehmen */
    form(geo, o) {
      const g = geo.index ? geo : geo, z = g.attributes.position.count, i = g.index ? Array.from(g.index.array) : Array.from({ length: z }, (_, k) => k), uv = g.attributes.uv ? Array.from(g.attributes.uv.array, (x) => x * 0.2) : new Array(z * 2).fill(0);
      return this.roh(Array.from(g.attributes.position.array), Array.from(g.attributes.normal.array), uv, i, o);
    }
    /** Eigenschaft nachträglich je Punkt setzen, ab Punkt „ab“: tu({x,y,z,nx,ny,nz}, setze) */
    faerbe(ab, tu) { for (let k = ab; k < this.punkte; k++) { const c = tu(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2], [this.f[k * 4], this.f[k * 4 + 1], this.f[k * 4 + 2]]); if (c) { this.f[k * 4] = c[0]; this.f[k * 4 + 1] = c[1]; this.f[k * 4 + 2] = c[2]; } } return this; }
    verschiebe(x, y, z, ab = 0) { for (let k = ab; k < this.punkte; k++) { this.p[k * 3] += x; this.p[k * 3 + 1] += y; this.p[k * 3 + 2] += z; } return this; }
    windig(ab, tu) { for (let k = ab; k < this.punkte; k++) this.e[k * 4] = Math.min(255, Math.max(0, tu(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]) * 255)); return this; }
    fertig() {
      const g = new T.BufferGeometry(), z = this.punkte, n = new Int16Array(z * 4), kl = (l) => Uint8ClampedArray.from(l);
      for (let k = 0; k < z; k++) for (let a = 0; a < 3; a++) n[k * 4 + a] = Math.round(this.n[k * 3 + a] * 32767);
      const byte = (l) => new T.BufferAttribute(new Uint8Array(kl(l).buffer), 4, true);
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 4, true));
      g.setAttribute('farbe', byte(this.f)); g.setAttribute('stoff', new T.BufferAttribute(new Uint8Array(kl(this.s).buffer), 4, true)); g.setAttribute('extra', byte(this.e)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
      g.setIndex(z > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      if (this.straehnen.length) { g.userData.straehnen = this.straehnen; g.userData.locken = this.straehnen.reduce((s, x) => s + (x.teil < 0 ? x.n : 0), 0); }
      return g;
    }
  }

  /** Fertiges, gebackenes Netz in seine beweglichen Teile trennen. So behalten Achseln und Hüften ihre weichen Schatten.
      Die Teile hängen als Kinder am ersten Netz und kennen ihre Ruhelage: userData.ruhe = { o: Ort, r: Drehung, s: Größe } */
  const zerlege = (geo, teile, stoff) => {
    const z = geo.attributes.position.count, wem = new Int16Array(z).fill(-1), stelle = new Uint32Array(z), ecken = geo.index.array; teile.forEach((t, k) => wem.fill(k, t.ab, t.bis));
    const netz = (k) => {
      const wer = [], i = []; for (let a = 0; a < z; a++) if (wem[a] === k) stelle[a] = wer.push(a) - 1; for (let a = 0; a < ecken.length; a += 3) if (wem[ecken[a]] === k) i.push(stelle[ecken[a]], stelle[ecken[a + 1]], stelle[ecken[a + 2]]);
      const g = new T.BufferGeometry(); for (const [name, { array, itemSize: n, normalized }] of Object.entries(geo.attributes)) { const l = new array.constructor(wer.length * n); wer.forEach((a, q) => { for (let e = 0; e < n; e++) l[q * n + e] = array[a * n + e]; }); g.setAttribute(name, new T.BufferAttribute(l, n, normalized)); }
      g.setIndex(wer.length > 65535 ? new T.Uint32BufferAttribute(i, 1) : new T.Uint16BufferAttribute(i, 1)); g.userData.locken = (geo.userData.straehnen || []).reduce((s, x) => s + (x.teil === k ? x.n : 0), 0); return new T.Mesh(g, stoff);
    };
    const erstes = netz(-1), netze = teile.map((t, k) => {
      const m = netz(k), weg = t.lage.clone().invert(), oben = teile[t.eltern]; m.geometry.attributes.position.applyMatrix4(weg);
      const e = t.lage.elements, l = Math.hypot(e[0], e[1], e[2]), n = m.geometry.attributes.normal.array; for (let a = 0; a < n.length; a += 4) { const [x, y, q] = [n[a], n[a + 1], n[a + 2]]; for (let c = 0; c < 3; c++) n[a + c] = Math.round((x * e[c * 4] + y * e[c * 4 + 1] + q * e[c * 4 + 2]) / l); }
      m.name = t.name; m.rotation.order = 'YXZ'; (oben ? oben.lage.clone().invert().multiply(t.lage) : t.lage).decompose(m.position, m.quaternion, m.scale);
      m.userData.ruhe = { o: m.position.toArray(), r: m.rotation.toArray().slice(0, 3), s: m.scale.y }; m.userData.regt = m.geometry.userData.teil = true; return m;
    });
    netze.forEach((m, k) => (netze[teile[k].eltern] || erstes).add(m)); return erstes;
  };

  /* ---------- alte Modelle übernehmen ---------- */
  const raten = (f, m) => {
    const F = B.F, k = f.toLowerCase(), gleich = (...l) => l.some((x) => x.toLowerCase() === k);
    if (m.leuchtet) return ['glatt', { glut: 1, rau: 0.2 }];
    if (m.halm) return ['glatt', { durch: 0.7, rau: 0.6 }];
    if (gleich(F.holz, F.holzHell, F.holzTief, F.torf, '#b79a78', '#cf9660')) return ['holz'];
    if (gleich(F.stein, F.steinTief, '#e9e2d0')) return ['mauer']; if (gleich('#f3e8d0')) return ['putz'];
    if (gleich(F.messing, '#3f4d57', '#8d9ca4', '#dfe7e8', F.dunkelgrau)) return ['metall'];
    if (gleich('#8f86bf', '#6f669f', '#554b86', '#c6bfe2', '#a59bc9', '#9aa39a', '#b7bdb0', '#848f8a', '#7f8a8c', '#98a3a2', '#6d787c', '#6b6259')) return ['fels'];
    return ['glatt', { rau: 0.7 }];
  };
  /** Teilelisten aus modelle.js in ein Ultra-Netz verwandeln */
  const uebernimm = (gr) => {
    const b = new Bau(7); gr.updateMatrixWorld(true); const inv = new T.Matrix4().copy(gr.matrixWorld).invert();
    gr.traverse((m) => {
      if (!m.isMesh || !m.userData.farbe) return;
      const [stoff, o] = raten(m.userData.farbe, m.userData), g = m.userData.weich || m.geometry.type !== 'BufferGeometry' ? m.geometry : m.geometry; b.mal(m.userData.farbe, stoff, o); b.m.multiplyMatrices(inv, m.matrixWorld);
      const ab = b.punkte; b.form(g); const bg = m.userData.biegt; if (bg) b.windig(ab, (x, y) => bg * Math.max(0, y - B.H) ** 1.4 * 4);
    });
    b.m.identity(); return b.fertig();
  };

  /* ---------- Wie viel Himmel sieht jeder Punkt? ---------- */
  let ofen = null;
  const N = 256;
  const backe = (r, geo, { boden = null, richtungen = U.guete.richtungen, kraft = 1, zerlegt = false } = {}) => {
    const z = geo.attributes.position.count, hoch = Math.ceil(z / N); if (!z) return geo;
    ofen ||= (() => {
      const tiefe = new T.WebGLRenderTarget(384, 384, { depthTexture: new T.DepthTexture(384, 384, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter });
      const mat = { uProj: { value: new T.Matrix4() } };
      const schreibe = new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: mat, vertexShader: 'in vec3 position; uniform mat4 uProj; void main() { gl_Position = uProj * vec4(position, 1.); }', fragmentShader: 'precision mediump float; out vec4 a; void main() { a = vec4(1.); }' });
      const zaehle = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: true,
        uniforms: { ...mat, uTiefe: { value: tiefe.depthTexture }, uWeg: { value: U.v3() }, uZeilen: { value: 1 }, uVersatz: { value: 0.01 } },
        vertexShader: `precision highp float; precision highp sampler2D; in vec3 position; in vec4 normal; uniform mat4 uProj; uniform sampler2D uTiefe; uniform vec3 uWeg; uniform float uZeilen, uVersatz; out vec2 wert;
          void main() { vec3 n = normalize(normal.xyz); float w = max(dot(n, uWeg), 0.); vec4 q = uProj * vec4(position + (n + uWeg) * uVersatz, 1.); vec3 c = q.xyz * .5 + .5; float t = textureLod(uTiefe, c.xy, 0.).r; float frei = t < c.z - .0008 ? 0. : 1.; w = w + .06; wert = vec2(frei * w, w);
            float i = float(gl_VertexID); gl_Position = vec4((mod(i, ${N}.) + .5) / ${N}. * 2. - 1., (floor(i / ${N}.) + .5) / uZeilen * 2. - 1., 0., 1.); gl_PointSize = 1.; }`,
        fragmentShader: 'precision highp float; in vec2 wert; out vec4 a; void main() { a = vec4(wert, 0., 1.); }' });
      const lies = U.durchgang('uniform sampler2D uSumme; out vec4 a; void main() { vec4 s = texture(uSumme, vUv); a = vec4(s.g > 0. ? s.r / s.g : 1., 0., 0., 1.); }', { uSumme: { value: null } });
      const netz = new T.Mesh(new T.BufferGeometry(), schreibe), punkte = new T.Points(new T.BufferGeometry(), zaehle), s1 = new T.Scene(), s2 = new T.Scene(); netz.frustumCulled = punkte.frustumCulled = false; s1.add(netz); s2.add(punkte);
      return { tiefe, mat, zaehle, lies, netz, punkte, s1, s2, kam: new T.Camera(), blick: new T.OrthographicCamera(-1, 1, 1, -1, 0, 2), summe: new Map() };
    })();
    const o = ofen, c = geo.boundingSphere.center, R = geo.boundingSphere.radius * 1.02;
    // unter Modellen, die stehen, liegt eine Bodenscheibe
    let g = geo;
    if (boden != null) { const q = new T.BufferGeometry(), p = new Float32Array(z * 3 + 12); p.set(geo.attributes.position.array); const s = R * 3; p.set([c.x - s, boden, c.z - s, c.x + s, boden, c.z - s, c.x + s, boden, c.z + s, c.x - s, boden, c.z + s], z * 3); q.setAttribute('position', new T.BufferAttribute(p, 3)); q.setIndex([...geo.index.array, z, z + 2, z + 1, z, z + 3, z + 2]); g = q; }
    if (!o.summe.has(hoch)) o.summe.set(hoch, [U.ziel(N, hoch, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), U.ziel(N, hoch, { type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter })]);
    const [summe, bild] = o.summe.get(hoch), alt = r.autoClear, frei = r.getClearAlpha();
    const pg = new T.BufferGeometry(); pg.setAttribute('position', geo.attributes.position); pg.setAttribute('normal', geo.attributes.normal);
    o.netz.geometry = g; o.punkte.geometry = pg; o.zaehle.uniforms.uZeilen.value = hoch; o.zaehle.uniforms.uVersatz.value = Math.min(0.006, R * 0.02);
    r.autoClear = false; r.setClearAlpha(0); r.setRenderTarget(summe); r.clear(true, false, false);
    const d = U.v3(), k = o.blick; Object.assign(k, { left: -R, right: R, top: R, bottom: -R, near: 0, far: R * 2 }); k.updateProjectionMatrix();
    for (let i = 0; i < richtungen; i++) { // gleichmäßig über den Himmel verteilt, ein paar knapp unter dem Horizont
      const y = 0.985 - (i / richtungen) * (boden == null ? 1.6 : 1.02), a = i * 2.39996323, q = Math.sqrt(Math.max(0, 1 - y * y)); d.set(Math.cos(a) * q, y, Math.sin(a) * q);
      k.position.copy(c).addScaledVector(d, R); k.up.set(Math.abs(y) > 0.95 ? 1 : 0, Math.abs(y) > 0.95 ? 0 : 1, 0); k.lookAt(c); k.updateMatrixWorld(); o.mat.uProj.value.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); o.zaehle.uniforms.uWeg.value.copy(d);
      r.setRenderTarget(o.tiefe); r.clear(); r.render(o.s1, o.kam); r.setRenderTarget(summe); r.render(o.s2, o.kam);
    }
    o.lies.uniforms.uSumme.value = summe.texture; U.male(r, o.lies, bild); const aus = new Uint8Array(N * hoch * 4); r.readRenderTargetPixels(bild, 0, 0, N, hoch, aus);
    const f = geo.attributes.farbe.array; for (let i = 0; i < z; i++) f[i * 4 + 3] = 255 * (1 - kraft + kraft * (aus[i * 4] / 255));
    for (const { von, bis } of geo.userData.straehnen || []) for (let i = von; i < bis; i++) f[i * 4 + 3] = 255 - (255 - f[i * 4 + 3]) * 0.55; // unter den Locken nicht zu dunkel, aus der Ferne fehlen die meisten
    geo.attributes.farbe.needsUpdate = true; r.autoClear = alt; r.setClearAlpha(frei); r.setRenderTarget(null); if (g !== geo) g.dispose(); if (zerlegt) geo.dispose(); else { pg.deleteAttribute('position'); pg.deleteAttribute('normal'); } pg.dispose(); // wird es noch zerlegt, braucht die Grafikkarte das Ganze nicht mehr
    return geo;
  };

  Object.assign(U, { Bau, uebernimm, backe, zerlege, farbton: farbe });
})();
