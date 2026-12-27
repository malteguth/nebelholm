/* Nebelholm – Grafikstufe „Ultra“, Teil 4: das Gelände.
   Eine durchgehende Landschaft aus Höhen: sechseckige Felder mit eigenem Relief, ausgetretene Wege dazwischen, Strand,
   Flachwasser und Riffkante. Dazu Karten für den Schattierer: Höhe, Bewuchs, Bodenfarbe und der Zustand jedes Feldes. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, U = B?.ultra;
  if (!U) return;
  const { werte: w, KOPF, WERTE, LUPE, LICHT, NR } = U, { zufall, PRIEL } = B.teile, H = B.H, MEER = -0.06, W3 = Math.sqrt(3);
  const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), stufe = (a, b, v) => { v = klemme((v - a) / (b - a)); return v * v * (3 - 2 * v); }, misch = (a, b, u) => a + (b - a) * u;
  const ARTEN = ['', 'hain', 'grube', 'wiese', 'halm', 'basalt', 'geysir'], ARTNR = Object.fromEntries(ARTEN.map((a, i) => [a, i]));

  /* ---------- Rauschen auf der CPU ---------- */
  const N = 128, gitter = (() => { const r = zufall(4711), a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
  const rausch = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), g = (p, q) => gitter[(q & 127) * N + (p & 127)]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, g = 0; for (let i = 0; i < o; i++) { s += a * rausch(x, y); g += a; x = x * 2.03 + 17; y = y * 2.03 + 5; a *= 0.5; } return s / g; };

  /** Strandprofil: Abstand zum Landrand → Höhe */
  const PROFIL = [[-9, 0.146], [0, 0.146], [0.1, 0.137], [0.24, 0.098], [0.38, 0.035], [0.5, -0.028], [0.58, -0.062], [0.72, -0.098], [0.95, -0.15], [1.3, -0.235], [1.7, -0.42], [2.2, -0.85], [2.8, -1.3], [4, -1.7], [99, -1.7]];
  const profil = (d) => { let i = 1; while (d > PROFIL[i][0]) i++; const [a, b] = [PROFIL[i - 1], PROFIL[i]], p = PROFIL[i - 2] || a, q = PROFIL[i + 1] || b, g = b[0] - a[0], u = (d - a[0]) / g; const m = (k, l) => (l[0] === k[0] ? 0 : (l[1] - k[1]) / (l[0] - k[0])), s0 = (m(p, a) + m(a, b)) / 2, s1 = (m(a, b) + m(b, q)) / 2, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * g * klemme(s0, -0.8, 0) + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * g * klemme(s1, -0.8, 0); };
  const buckel = (x, z, a, b, r) => { const q = ((x - a) ** 2 + (z - b) ** 2) / (r * r); return q >= 1 ? 0 : (1 - q) ** 2 * (1 + q * 0.6); };
  const strecke = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], u = klemme(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u), misch(a[2], b[2], u)]; };
  /** Abstand zum Bach, von seinem Ufer an gemessen */
  const bach = (x, z) => { let best = 9; for (let i = 1; i < PRIEL.length; i++) { const [d, q] = strecke(x, z, PRIEL[i - 1], PRIEL[i]); best = Math.min(best, d - q * 0.82); } return best; };
  /** Grube: drei Stufen in den Lehm */
  const GRUBE = [-0.36, 0.1, 0.36], stollen = (x, z) => { const a = Math.atan2(z - GRUBE[1], x - GRUBE[0]), d = Math.hypot((x - GRUBE[0]) * 0.92, (z - GRUBE[1]) * 1.12) / GRUBE[2] + Math.sin(a * 3 + 1) * 0.05 + Math.sin(a * 7) * 0.02; return d; };

  const RELIEF = {
    hain: (x, z, wx, wz) => 0.075 * buckel(x, z, -0.36, -0.32, 0.55) + 0.06 * buckel(x, z, 0.4, -0.12, 0.5) + (fbm(wx * 3.1, wz * 3.1, 3) - 0.45) * 0.05,
    grube: (x, z, wx, wz) => { const d = stollen(x, z); let t = 0; for (const [r, h] of [[1, 0.034], [0.72, 0.03], [0.44, 0.026]]) t -= h * stufe(r + 0.05, r - 0.05, d); return 0.12 * buckel(x, z, -0.32, -0.6, 0.5) + 0.095 * buckel(x, z, 0.38, -0.6, 0.44) + t + (fbm(wx * 5, wz * 5, 3) - 0.5) * 0.02; },
    wiese: (x, z, wx, wz) => { const b = bach(x, z); return (0.09 * buckel(x, z, -0.42, -0.42, 0.56) + 0.055 * buckel(x, z, -0.52, 0.34, 0.42) + (fbm(wx * 2.4, wz * 2.4, 3) - 0.45) * 0.045) * stufe(0.02, 0.2, b) - 0.064 * stufe(0.035, -0.06, b); },
    halm: (x, z, wx, wz) => (fbm(wx * 1.7, wz * 1.7, 2) - 0.4) * 0.04 + 0.03 * buckel(x, z, -0.2, -0.4, 0.6),
    basalt: (x, z, wx, wz) => 0.07 * buckel(x, z, 0, -0.34, 0.75) + Math.abs(fbm(wx * 4.6, wz * 4.6, 4) - 0.5) * 0.07,
    geysir: (x, z, wx, wz) => { const v = fbm(wx * 1.3, wz * 1.3, 2), p = ((wx * 0.55 + wz * 1.15) * 1.15 + v * 1.7) % 1, q = p < 0 ? p + 1 : p; return (q < 0.68 ? stufe(0, 0.68, q) : 1 - stufe(0.68, 1, q)) * 0.07 * stufe(0.05, 0.5, Math.hypot(x, z - 0.35)) + 0.06 * buckel(x, z, -0.5, -0.5, 0.45) + 0.05 * buckel(x, z, 0.5, -0.55, 0.42); },
  };

  /** Gelände für eine Karte. land: Landfelder {i,x,y}, art(i): Name, spiegel(i): gespiegelt */
  const gelaende = (land, art, spiegel, mitte, halb, ecken, haefen = []) => {
    const E = Math.max(halb.x, halb.z) + 3.3, G = U.guete.gitter, s = (2 * E) / (G - 1), n = G * G, hoch = new Float32Array(n), weit = new Float32Array(n), kueste0 = B.kueste(land);
    const feldAn = new Map(land.map((f) => [Math.round(f.x / W3 - f.y / 3) + ',' + Math.round(f.y / 1.5), f]));
    /** Feld unter einem Punkt samt Lage im Feld und Abstand zum Rand */
    const feld = (x, z) => { const r = z / 1.5, q = x / W3 - r / 2, c = -q - r; let a = Math.round(q), b = Math.round(c), d = Math.round(r); const da = Math.abs(a - q), db = Math.abs(b - c), dd = Math.abs(d - r); if (da > db && da > dd) a = -b - d; else if (db <= dd) d = -a - b; const f = feldAn.get(a + ',' + d), mx = W3 * (a + d / 2), mz = 1.5 * d, u = x - mx, v = z - mz, au = Math.abs(u); return { f, u: f && spiegel(f.i) ? -u : u, v, rand: 0.8660254 - Math.max(au, au * 0.5 + Math.abs(v) * 0.8660254) }; };
    const kueste = (x, z) => { const d = kueste0(x, z); return d + ((fbm(x * 1.1 + 9, z * 1.1, 3) - 0.5) * 0.42 + (rausch(x * 5, z * 5) - 0.5) * 0.06) * stufe(0.08, 0.5, d) * stufe(5, 2, d); };
    const nahEcke = (x, z) => { let m = 9; for (const e of ecken) m = Math.min(m, (e.x - x) ** 2 + (e.y - z) ** 2); return Math.sqrt(m); };
    const rechne = (x, z, d = kueste(x, z)) => {
      let y = profil(d); const q = feld(x, z);
      if (q.f) {
        const a = art(q.f.i), frei = stufe(0.24, 0.4, Math.hypot(q.u, q.v - 0.42)), in1 = stufe(0.025, 0.11, q.rand);
        y += 0.016 * in1 + (RELIEF[a]?.(q.u, q.v, x, z) || 0) * stufe(0.05, 0.27, q.rand) * misch(0.06, 1, frei) + (rausch(x * 9, z * 9) - 0.5) * 0.006;
        const e = nahEcke(x, z); y = misch(0.143, y, stufe(0.24, 0.42, e));
      } else if (d > 0.5) y += (fbm(x * 1.9, z * 1.9, 4) - 0.5) * 0.24 * stufe(0.62, 1.5, d) + (rausch(x * 6, z * 6) - 0.5) * 0.03 * stufe(0.6, 0.9, d);
      else y += (rausch(x * 4, z * 4) - 0.5) * 0.02 * stufe(0.06, 0.2, d) * stufe(0.55, 0.35, d);
      return y;
    };
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = mitte.x - E + i * s, z = mitte.z - E + j * s, k = j * G + i, d = (weit[k] = kueste(x, z)); hoch[k] = rechne(x, z, d); }
    const lies = (feldR, x, z) => { const a = klemme((x - mitte.x + E) / s, 0, G - 1.001), b = klemme((z - mitte.z + E) / s, 0, G - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * G + i; return (feldR[k] * (1 - u) + feldR[k + 1] * u) * (1 - v) + (feldR[k + G] * (1 - u) + feldR[k + G + 1] * u) * v; };

    /* Netz: tief draußen, wo man den Grund nicht mehr sieht, hört es auf */
    const p = new Float32Array(n * 3), no = new Int16Array(n * 4), idx = [];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const k = j * G + i, x0 = hoch[k - (i > 0 ? 1 : 0)], x1 = hoch[k + (i < G - 1 ? 1 : 0)], z0 = hoch[k - (j > 0 ? G : 0)], z1 = hoch[k + (j < G - 1 ? G : 0)], nx = (x0 - x1) / (2 * s), nz = (z0 - z1) / (2 * s), l = 32767 / Math.hypot(nx, 1, nz);
      p[k * 3] = mitte.x - E + i * s; p[k * 3 + 1] = hoch[k]; p[k * 3 + 2] = mitte.z - E + j * s; no[k * 4] = nx * l; no[k * 4 + 1] = l; no[k * 4 + 2] = nz * l;
    }
    const block = 2; // weit draußen in doppelt so großen Schritten
    for (let j = 0; j + block < G; j += block) for (let i = 0; i + block < G; i += block) {
      const k = j * G + i, d = weit[k]; if (d > 3.1) continue;
      if (d > 1.25) { idx.push(k, k + G * 2, k + 2, k + 2, k + G * 2, k + G * 2 + 2); continue; }
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const q = k + b * G + a; (a + b) % 2 ? idx.push(q, q + G, q + 1, q + 1, q + G, q + G + 1) : idx.push(q, q + G, q + G + 1, q, q + G + 1, q + 1); }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('normal', new T.BufferAttribute(no, 4, true)); geo.setIndex(new T.Uint32BufferAttribute(idx, 1)); geo.computeBoundingSphere();

    /* Karten: Höhe und Küstenabstand, Bewuchs, Bodenfarbe, Zustand der Felder */
    const halbz = T.DataUtils.toHalfFloat, bild = (daten, g, form, typ, filter = T.LinearFilter) => { const t = new T.DataTexture(daten, g, g, form, typ); t.magFilter = t.minFilter = filter; t.needsUpdate = true; return t; };
    const d1 = new Uint16Array(n * 4), be = new Uint8Array(n * 4);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const k = j * G + i, x = p[k * 3], z = p[k * 3 + 2], q = weit[k] < 0.4 ? feld(x, z) : null, a = q?.f ? art(q.f.i) : '';
      d1[k * 4] = halbz(hoch[k]); d1[k * 4 + 1] = halbz(Math.min(weit[k], 9)); d1[k * 4 + 3] = halbz(1);
      if (!q) continue;
      const zahl = Math.hypot(q.u, q.v - 0.42), r = rausch(x * 7, z * 7), ecke = stufe(0.27, 0.36, nahEcke(x, z) + (r - 0.5) * 0.05); let gras = 0, halm = 0, blume = 0;
      if (a === 'wiese') { const b = bach(q.u, q.v); d1[k * 4 + 2] = halbz(b); gras = stufe(0.018, 0.06, q.rand + (r - 0.5) * 0.05) * stufe(0.235, 0.29, zahl) * stufe(-0.012, 0.03, b); blume = gras * stufe(0.5, 0.75, fbm(x * 2.3 + 40, z * 2.3, 3)); }
      else if (a === 'hain') gras = stufe(0.02, 0.08, q.rand + (r - 0.5) * 0.06) * stufe(0.24, 0.32, zahl) * (0.35 + 0.65 * stufe(0.4, 0.62, fbm(x * 3, z * 3, 3)));
      else if (a === 'halm') { halm = stufe(0.125, 0.145, q.rand + (r - 0.5) * 0.03) * stufe(0.27, 0.31, zahl); gras = stufe(0.03, 0.06, q.rand) * stufe(0.15, 0.12, q.rand) * 0.7; }
      else if (a === 'grube') gras = stufe(0.05, 0.1, q.rand) * stufe(-0.24, -0.36, q.v + (r - 0.5) * 0.1) * 0.85;
      else if (a === 'geysir') gras = 0;
      if (!q.f || q.rand < 0.05) gras = Math.max(gras, stufe(0.62, 0.8, fbm(x * 3.7 + 11, z * 3.7, 3)) * 0.55 * stufe(0.06, 0.02, weit[k] - 0.1));
      be[k * 4] = gras * ecke * 255; be[k * 4 + 1] = halm * ecke * 255; be[k * 4 + 2] = blume * ecke * 255; be[k * 4 + 3] = a === 'geysir' || !a ? 255 : 0;
    }
    w.uGelaende.value?.dispose(); w.uGelaende.value = bild(d1, G, T.RGBAFormat, T.HalfFloatType);
    const bewuchs = bild(be, G, T.RGBAFormat, T.UnsignedByteType);
    const FARBE = { hain: [0.09, 0.14, 0.04], grube: [0.32, 0.14, 0.07], wiese: [0.2, 0.32, 0.09], halm: [0.55, 0.33, 0.08], basalt: [0.165, 0.165, 0.185], geysir: [0.72, 0.52, 0.32], '': [0.74, 0.58, 0.34] }, g2 = 96, fb = new Float32Array(g2 * g2 * 3);
    for (let j = 0; j < g2; j++) for (let i = 0; i < g2; i++) { const x = mitte.x - E + ((i + 0.5) / g2) * 2 * E, z = mitte.z - E + ((j + 0.5) / g2) * 2 * E, q = feld(x, z), d = kueste0(x, z), c = d > 0.6 ? [0.03, 0.2, 0.22] : FARBE[q.f ? art(q.f.i) : '']; for (let k = 0; k < 3; k++) fb[(j * g2 + i) * 3 + k] = c[k]; }
    const b8 = new Uint16Array(g2 * g2 * 4);
    for (let j = 0; j < g2; j++) for (let i = 0; i < g2; i++) for (let k = 0; k < 4; k++) { let sum = 0, z = 0; if (k < 3) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= g2 || y >= g2) continue; const g = 1 / (1 + a * a + b * b); sum += fb[(y * g2 + x) * 3 + k] * g; z += g; } b8[(j * g2 + i) * 4 + k] = halbz(k < 3 ? sum / z : 1); }
    w.uBodenfarbe.value?.dispose(); w.uBodenfarbe.value = bild(b8, g2, T.RGBAFormat, T.HalfFloatType);
    const fz = new Uint8Array(1024), nr = (f) => (Math.round(f.x / W3 - f.y / 3) + 8 & 15) + ((Math.round(f.y / 1.5) + 8 & 15) << 4); fz.fill(0);
    for (const f of land) { const k = nr(f) * 4; fz[k] = ARTNR[art(f.i)] || 0; fz[k + 2] = 255; fz[k + 3] = 0; }
    const zustand = bild(fz, 16, T.RGBAFormat, T.UnsignedByteType, T.NearestFilter); w.uFelder.value?.dispose(); w.uFelder.value = zustand;
    w.uInsel.value.set(mitte.x, mitte.z, E, 0); w.uMeer.value.x = MEER; // uInsel.w: wie weit die Zahlen gerade weggeräumt sind

    const netz = new T.Mesh(geo, stoffBoden); netz.frustumCulled = false; netz.receiveShadow = true;
    return {
      netz, bewuchs, E, dichte: (x, z, k) => { const a = Math.round((x - mitte.x + E) / s), c = Math.round((z - mitte.z + E) / s); return a < 0 || c < 0 || a >= G || c >= G ? 0 : be[(c * G + a) * 4 + k] / 255; }, hoehe: (x, z) => lies(hoch, x, z), kueste: (x, z) => lies(weit, x, z), feld, bach, stollen, nahEcke, fbm, rausch, nr,
      normale: (x, z) => new T.Vector3(lies(hoch, x - s, z) - lies(hoch, x + s, z), 2 * s, lies(hoch, x, z - s) - lies(hoch, x, z + s)).normalize(),
      /** Zustand eines Feldes: geplündert 0–1, federn 0–1 (1 = ruht), leuchten 0–1 */
      setze(f, { raub, federn, leuchten }) { const k = nr(f) * 4; if (raub != null) fz[k + 1] = raub * 255; if (federn != null) fz[k + 2] = federn * 255; if (leuchten != null) fz[k + 3] = leuchten * 255; zustand.needsUpdate = true; },
      raeume() { geo.dispose(); bewuchs.dispose(); },
    };
  };

  /* ---------- Schattierer des Bodens ---------- */
  const c = (hex) => { const f = new T.Color(hex); return `vec3(${f.r.toFixed(4)}, ${f.g.toFixed(4)}, ${f.b.toFixed(4)})`; };
  const ECKE_BODEN = `precision highp float; in vec3 position; in vec4 normal; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; centroid out vec3 vWelt, vNormal; out vec2 vOrt;
    void main() { vec4 p = modelMatrix * vec4(position, 1.); vWelt = p.xyz; vOrt = p.xz; vNormal = normal.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const HEX = `vec4 hexfeld(vec2 p, out ivec2 nr) { // Mitte des Feldes, Abstand zum Rand
      float r = p.y / 1.5, q = p.x / 1.7320508 - r * .5; vec3 a = vec3(q, -q - r, r), k = floor(a + .5), d = abs(k - a); if (d.x > d.y && d.x > d.z) k.x = -k.y - k.z; else if (d.y <= d.z) k.z = -k.x - k.y;
      vec2 m = vec2(1.7320508 * (k.x + k.z * .5), 1.5 * k.z), l = abs(p - m); nr = ivec2(int(k.x) + 8, int(k.z) + 8) & 15; return vec4(m, .8660254 - max(l.x, l.x * .5 + l.y * .8660254), 0.); }`;
  const BODEN = `${KOPF}${WERTE}${LUPE}${LICHT}${HEX}
    centroid in vec3 vWelt, vNormal; in vec2 vOrt; out vec4 aus; vec2 gx, gy; // centroid: am Dünenkamm sonst Werte von weit außerhalb des Dreiecks
    vec4 K(int lage, vec2 u, float s) { return textureGrad(uKacheln, vec3(u * s, float(lage)), gx * s, gy * s); }
    vec4 dreh(int lage, vec2 u, float s, float a) { float c = cos(a), t = sin(a); mat2 m = mat2(c, t, -t, c); vec4 k = textureGrad(uKacheln, vec3(m * u * s, float(lage)), m * gx * s, m * gy * s); k.gb = ((k.gb * 2. - 1.) * m) * .5 + .5; return k; }
    struct Lage { vec3 f; vec2 n; float h, r; };
    Lage L(vec3 f, vec4 k, float tief, float r) { return Lage(f * (1. + (k.r * 2. - 1.) * tief), (k.gb * 2. - 1.) * tief, k.r, clamp(r + (k.a - .5) * .5, .05, 1.)); }
    Lage M(Lage a, Lage b, float u) { u = clamp(u, 0., 1.); return Lage(mix(a.f, b.f, u), mix(a.n, b.n, u), mix(a.h, b.h, u), mix(a.r, b.r, u)); }
    // Übergang nach Höhe: Steine und Büschel ragen zuerst durch
    float kante(float u, float ha, float hb, float w) { return smoothstep(-w, w, u * 2. - 1. + (hb - ha) * 1.6 * (1. - abs(u * 2. - 1.))); }
    void main() {
      vec2 p = vWelt.xz; gx = dFdx(vOrt); gy = dFdy(vOrt); vec4 ge = textureLod(uGelaende, inselUv(p), 0.); float d = ge.g, y = vWelt.y;
      vec4 r1 = textureGrad(uRausch, p * .11, gx * .11, gy * .11), r2 = textureGrad(uRausch, p * .47 + .3, gx * .47, gy * .47), r3 = textureGrad(uRausch, p * 1.9, gx * 1.9, gy * 1.9);
      ivec2 nr; vec2 pw = p + (r2.rg - .5) * .07 + (r3.gb - .5) * .035; vec4 hx = hexfeld(pw, nr); float rand = hx.z; vec2 lo = p - hx.xy; vec4 z = texelFetch(uFelder, nr, 0); int land = int(z.r * 255. + .5);
      vec3 ng = normalize(vNormal); float steil = 1. - ng.y;
      vec4 ks = dreh(${NR.sand}, p, 2.6, .5), kw = K(${NR.weg}, p, 2.9);
      // Sand: trocken, feucht am Saum, unter Wasser mit Rippeln, Seegras und Steinen
      Lage sand = L(mix(${c('#f2dca6')}, ${c('#e2bd80')}, smoothstep(.35, .75, r1.r + (r3.r - .5) * .3)), ks, .8, .85);
      sand.f *= 1. - .2 * smoothstep(.62, .7, r2.b) * smoothstep(.05, .3, d);
      Lage weg = L(mix(${c('#c9a26a')}, ${c('#a97c4c')}, smoothstep(.3, .7, r2.g)), kw, 1.1, .88);
      float spur = smoothstep(.02, .006, abs(rand - .016)) * step(d, .02); weg.f *= 1. - spur * .22; weg.n *= 1. - spur * .5;
      Lage o = M(weg, sand, kante(smoothstep(-.02, .13, d + (r3.r - .5) * .1), weg.h, sand.h, .5));
      if (land > 0) {
        Lage b; float u = smoothstep(.028, .1, rand + (r3.b - .5) * .04);
        if (land == 1) { // Wald: Moos, Nadeln, lichte Stellen
          vec4 k1 = K(${NR.waldboden}, p, 2.4), k2 = dreh(${NR.gras}, p, 3.1, 1.1); float m = smoothstep(.36, .6, r2.r + (r3.g - .5) * .5); vec4 hk = texture(uHoehen, inselUv(p));
          b = M(L(mix(${c('#7d6440')}, ${c('#5d5230')}, r1.g), k1, 1., .92), L(mix(${c('#566f35')}, ${c('#83924c')}, smoothstep(.3, .75, r1.b)), k2, .9, .9), kante(m * (.35 + .65 * hk.g), k1.r, k2.r, .4)); }
        else if (land == 2) { // Lehmgrube: rissig und trocken, unten nass, hinten Heide
          vec4 k1 = K(${NR.lehm}, p, 2.2), k2 = dreh(${NR.gras}, p, 3.1, .7), k3 = K(${NR.acker}, p, 3.2); float nass = smoothstep(.13, .075, y + (r3.r - .5) * .015), hei = smoothstep(-.26, -.42, lo.y + (r2.r - .5) * .25);
          b = M(L(mix(${c('#a9643e')}, ${c('#c08a60')}, smoothstep(.35, .7, r2.b)), k1, .8, .86), L(${c('#855034')}, k3, .8, .92), smoothstep(.45, .7, r1.b)); b = M(b, Lage(${c('#7c4229')} * (1. - nass * .3), b.n * .55, b.h, .34), nass);
          b = M(b, L(mix(mix(${c('#6c7a3e')}, ${c('#93874f')}, smoothstep(.3, .65, r3.g)), ${c('#a58c56')}, smoothstep(.62, .85, r2.g)), k2, 1., .92), hei); }
        else if (land == 3) { // Salzwiese
          vec4 k1 = dreh(${NR.gras}, p, 2.9, .4); vec3 g = mix(${c('#76994a')}, ${c('#a3b560')}, smoothstep(.3, .75, r1.r)); g = mix(g, ${c('#5f8a44')}, smoothstep(.55, .8, r2.g) * .6); b = L(g * .86, k1, .9, .9);
          float ufer = smoothstep(.055, -.01, ge.b); vec4 k2 = K(${NR.kies}, p, 3.4); b = M(b, L(mix(${c('#cdb88a')}, ${c('#8f9a8c')}, smoothstep(.4, .6, r3.r)), k2, 1.1, .7), kante(ufer, k1.r, k2.r, .4)); }
        else if (land == 4) { // Kornfeld: Furchen, Stoppeln, gefallene Halme
          vec4 k1 = K(${NR.acker}, p, 2.8), k2 = dreh(${NR.stroh}, p + (r1.rg - .5) * .3, 3.3, .45); float fu = sin(lo.y * 133.7) * .5 + .5; b = M(L(${c('#98693a')}, k1, 1., .94), L(${c('#d3a850')}, k2, 1., .86), smoothstep(.2, .7, r2.r + fu * .25)); b.f *= .72 + .28 * fu; b.n.y += cos(lo.y * 133.7) * .3; }
        else if (land == 5) { // Basalt: Geröll zwischen glatten Platten
          vec4 k1 = K(${NR.fels}, p, 1.9), k2 = dreh(${NR.kies}, p, 3.4, .9); b = M(L(mix(${c('#6b6a75')}, ${c('#55555f')}, r1.g), k1, 1.1, .8), L(mix(${c('#8d8c93')}, ${c('#6d6c75')}, r3.g), k2, 1.15, .86), smoothstep(.4, .62, r2.b)); b.f = mix(b.f, ${c('#7a8c52')}, smoothstep(.62, .78, r2.r) * .75); }
        else { // Wüste: vom Wind gerippter Sand, in den Senken aufgerissen
          vec4 k1 = dreh(${NR.duene}, p, 1.7, -.42), k2 = K(${NR.lehm}, p, 1.8); vec3 g = mix(${c('#f0d3a4')}, ${c('#e2ae7c')}, smoothstep(.3, .75, r1.r + steil * 2.)); b = M(L(g, k1, 1., .88), L(${c('#e6c49a')}, k2, .8, .85), smoothstep(.62, .74, r2.g) * smoothstep(.12, .03, steil)); }
        // Geplündert: zertreten, verbrannt
        float ra = z.g * smoothstep(.02, .12, rand); if (ra > .01) { vec4 k3 = K(${NR.acker}, p, 2.4); b = M(b, L(mix(${c('#5d4a38')}, ${c('#33291f')}, smoothstep(.4, .7, r2.r)), k3, 1.2, .95), ra * smoothstep(-.1, .5, .5 + (r3.r - .5) + ra * .5)); }
        o = M(o, b, kante(u, o.h, b.h, .35));
      }
      float tief = uMeer.x - y;
      if (d > .3) { // unter und nah am Wasser
        vec4 k2 = dreh(${NR.duene}, p + (r1.gb - .5) * .5, 1.3, .35), k3 = K(${NR.kies}, p, 1.6), k4 = K(${NR.gras}, p, 1.5); float un = smoothstep(.01, .12, tief);
        Lage g = L(mix(${c('#ecd6a4')}, ${c('#cdb27e')}, r2.r), k2, .7, .8); g = M(g, L(mix(${c('#7d8a86')}, ${c('#a79f8a')}, r3.g), k3, 1.2, .7), smoothstep(.6, .72, r1.b + (r3.b - .5) * .25)); g = M(g, L(mix(${c('#2f6b45')}, ${c('#5f7d35')}, r2.b), k4, 1.3, .9), smoothstep(.57, .68, r1.g + (r3.r - .5) * .3) * smoothstep(.06, .2, tief)); o = M(o, g, un);
      }
      float nah = lupe(gx * 2.6, gy * 2.6);
      if (nah > 0.) { vec4 q = dreh(land == 1 || land == 3 || land == 4 ? ${NR.gras} : land == 5 ? ${NR.fels} : ${NR.sand}, p, 14.6, 2.1) - .5; o.f *= 1. + q.r * .7 * nah; o.n += q.gb * 1.5 * nah; }
      float nass = smoothstep(.062, .012, y - uMeer.x + (r3.r - .5) * .02) * step(.2, d);
      Flaeche f; f.g = ng; f.n = normalize(vec3(ng.x + o.n.x * 1.15, ng.y, ng.z + o.n.y * 1.15)); f.farbe = o.f * (1. - nass * .42); f.rau = mix(o.r, .22, nass); f.metall = 0.; f.durch = 0.; f.ao = 1. - steil * .3; f.glut = 0.; f.hoch = 0.; f.flaum = 0.;
      f.ao *= .78 + .22 * smoothstep(.1, .55, o.h);
      aus = beleuchte(f, vWelt);
      if (z.a > .01 && land > 0) { float g = z.a * smoothstep(.0, .06, rand); aus.rgb += ${c('#ffd36a')} * g * (.35 + 2.2 * smoothstep(.09, .03, abs(rand - .08))); }
      if (d > 1.9) { float weit = smoothstep(1.9, 2.9, d + (r2.r - .5) * .5); aus = vec4(mix(aus.rgb, uTruebe * (uLicht * max(uRichtung.y, .05) * .45 + uSH[0] * 1.2), weit), aus.a * (1. - weit)); }
      aus.rgb = stauche(aus.rgb);
    }`;
  const stoffBoden = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: ECKE_BODEN, fragmentShader: BODEN, uniforms: { ...w }, toneMapped: false });
  stoffBoden.userData = { ultra: true, tiefe: new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: ECKE_BODEN, fragmentShader: U.TIEFE, toneMapped: false, side: T.DoubleSide, colorWrite: false }) };

  Object.assign(U, { gelaende, HEX, MEER, stufe, klemme, misch, rausch, fbm, ARTNR, stoffBoden, glf: c });
})();
