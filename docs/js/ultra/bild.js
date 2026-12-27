/* Nebelholm – Grafikstufe „Ultra“, Teil 8: der Bildaufbau.
   Ein Bild entsteht in Schichten: Schattenkarte, alles Feste mit vierfacher Kantenglättung, Raumdunkel in Ecken, Meer,
   Rauch und Funken, Überstrahlen, Tiefenunschärfe und zuletzt Belichtung, Farbstimmung und Schärfe.
   Schafft das Gerät die volle Auflösung nicht flüssig, zeichnet es innen etwas kleiner und schärft beim Vergrößern nach. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, U = B?.ultra;
  if (!U) return;
  const { werte: w, KOPF, WERTE, HIMMEL, durchgang, male, ziel, v3, stufe, klemme, misch } = U;

  /* ---------- Tageslauf: Sonnenhöhe, Richtung (0 = von vorn, 90 = von rechts), Licht, Himmel ---------- */
  const STUNDEN = [
    { t: 0, h: 37, a: 58, licht: [2.02, 1.72, 1.28], zenit: [0.15, 0.34, 0.76], rand: [0.62, 0.8, 0.98], glut: [0.9, 0.78, 0.55], hell: 0.74, satt: 1.05 },
    { t: 105, h: 56, a: 12, licht: [2.02, 1.86, 1.56], zenit: [0.13, 0.34, 0.82], rand: [0.6, 0.82, 1.02], glut: [0.9, 0.82, 0.65], hell: 0.71, satt: 1.05 },
    { t: 196, h: 40, a: -50, licht: [2.08, 1.76, 1.28], zenit: [0.14, 0.33, 0.76], rand: [0.7, 0.82, 0.92], glut: [1, 0.8, 0.5], hell: 0.74, satt: 1.06 },
    { t: 230, h: 23, a: -72, licht: [2.3, 1.42, 0.72], zenit: [0.15, 0.27, 0.6], rand: [1.02, 0.74, 0.52], glut: [1.5, 0.8, 0.35], hell: 0.82, satt: 1.08 },
    { t: 250, h: 11, a: -86, licht: [1.9, 0.84, 0.3], zenit: [0.14, 0.19, 0.46], rand: [1.12, 0.54, 0.3], glut: [1.7, 0.66, 0.2], hell: 1.02, satt: 1.12 },
    { t: 264, h: 4, a: -94, licht: [0.42, 0.13, 0.05], zenit: [0.075, 0.11, 0.31], rand: [0.56, 0.27, 0.26], glut: [0.8, 0.26, 0.1], hell: 1.3, satt: 1.08 },
    { t: 267, h: 3, a: -95, licht: [0, 0, 0], zenit: [0.055, 0.085, 0.26], rand: [0.38, 0.2, 0.24], glut: [0.4, 0.14, 0.08], hell: 1.45, satt: 1.06 },
    { t: 267.1, h: 30, a: 122, licht: [0, 0, 0], zenit: [0.055, 0.085, 0.26], rand: [0.38, 0.2, 0.24], glut: [0.02, 0.03, 0.05], hell: 1.45, satt: 1.06 },
    { t: 286, h: 35, a: 126, licht: [0.19, 0.3, 0.55], zenit: [0.012, 0.03, 0.1], rand: [0.03, 0.075, 0.18], glut: [0.1, 0.14, 0.22], hell: 1.85, satt: 1.0 },
    { t: 360, h: 46, a: 146, licht: [0.19, 0.3, 0.55], zenit: [0.012, 0.03, 0.1], rand: [0.03, 0.075, 0.18], glut: [0.1, 0.14, 0.22], hell: 1.85, satt: 1.0 },
    { t: 375, h: 48, a: 149, licht: [0, 0, 0], zenit: [0.05, 0.08, 0.24], rand: [0.34, 0.24, 0.34], glut: [0.02, 0.03, 0.05], hell: 1.5, satt: 1.05 },
    { t: 375.1, h: 3, a: 96, licht: [0, 0, 0], zenit: [0.05, 0.08, 0.24], rand: [0.34, 0.24, 0.34], glut: [0.3, 0.14, 0.1], hell: 1.5, satt: 1.05 },
    { t: 391, h: 13, a: 86, licht: [1.72, 0.94, 0.55], zenit: [0.13, 0.24, 0.55], rand: [1.02, 0.66, 0.56], glut: [1.5, 0.72, 0.4], hell: 1.0, satt: 1.1 },
    { t: 420, h: 37, a: 58, licht: [2.02, 1.72, 1.28], zenit: [0.15, 0.34, 0.76], rand: [0.62, 0.8, 0.98], glut: [0.9, 0.78, 0.55], hell: 0.74, satt: 1.05 },
  ];
  const stunde = (uhr) => {
    const t = ((uhr % 420) + 420) % 420; let i = 1; while (STUNDEN[i].t < t) i++; const a = STUNDEN[i - 1], b = STUNDEN[i], u = (t - a.t) / (b.t - a.t), aus = {};
    for (const k in a) aus[k] = Array.isArray(a[k]) ? a[k].map((x, n) => misch(x, b[k][n], u)) : misch(a[k], b[k], u);
    return aus;
  };
  const RICHTUNGEN = Array.from({ length: 200 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 200, q = Math.sqrt(1 - y * y), a = i * 2.39996323; return [Math.cos(a) * q, y, Math.sin(a) * q]; });
  /** Licht und Himmel nach der Uhr stellen. Aus dem Himmel entsteht das weiche Umgebungslicht */
  const beleuchte = (uhr, nacht) => {
    const s = stunde(uhr), h = (s.h * Math.PI) / 180, a = (s.a * Math.PI) / 180;
    w.uRichtung.value.set(Math.cos(h) * Math.sin(a), Math.sin(h), Math.cos(h) * Math.cos(a)); w.uLicht.value.set(...s.licht); w.uZenit.value.set(...s.zenit); w.uHorizont.value.set(...s.rand); w.uGlut.value.set(...s.glut);
    const auf = Math.max(0.05, Math.sin(h)), grund = [0, 1, 2].map((k) => [0.13, 0.17, 0.14][k] * (s.licht[k] * auf + 0.5 * (s.zenit[k] + s.rand[k]) * 0.8)); w.uGrund.value.set(...grund);
    const sh = Array.from({ length: 9 }, () => [0, 0, 0]), d = w.uRichtung.value;
    for (const [x, y, z] of RICHTUNGEN) {
      const u = klemme((y + 0.3) / 0.6), v = u * u * (3 - 2 * u), hoch = klemme(y * 0.85 + 0.075) ** 0.55, sp = Math.max(0, x * d.x + y * d.y + z * d.z), g = (sp ** 40 * 0.5 + sp ** 6 * 0.12) * klemme((y + 0.12) / 0.22);
      const k = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
      for (let c = 0; c < 3; c++) { const l = misch(grund[c], misch(s.rand[c], s.zenit[c], hoch), v) + s.glut[c] * g; for (let i = 0; i < 9; i++) sh[i][c] += l * k[i]; }
    }
    const f = (4 * Math.PI) / RICHTUNGEN.length, m = [0.282095, 0.325735, 0.325735, 0.325735, 0.273137, 0.273137, 0.078848, 0.273137, 0.136569];
    sh.forEach((c, i) => w.uSH.value[i].set(...c.map((x) => x * f * m[i])));
    w.uNacht.value = nacht; w.uLampe.value = stufe(0.3, 0.75, nacht);
    w.uDunst.value.set(misch(s.rand[0], s.zenit[0], 0.18) * 0.92, misch(s.rand[1], s.zenit[1], 0.18) * 0.92, misch(s.rand[2], s.zenit[2], 0.18) * 0.92, 0.016);
    U.stimmung.value.set(s.hell, s.satt, nacht, stufe(24, 6, s.h) * (1 - nacht));
    return s;
  };
  U.stimmung = { value: new T.Vector4(0.9, 1.1, 0, 0) };

  /* ---------- Schatten ---------- */
  const HOCH = v3(0, 1, 0);
  /** Zeichnet eine Liste von Netzen mit ihren Schattenstoffen, ohne sie umzuhängen */
  const tiefen = (r, liste, kam, stoffVon = (m) => m.userData.tiefe) => {
    liste = liste.filter((m) => stoffVon(m.material)); // nur Ultra-Stoffe können Schatten werfen
    const b = (tiefen.b ||= Object.assign(new T.Scene(), { matrixWorldAutoUpdate: false })), alt = liste.map((m) => [m.material, m.geometry]); b.children = liste; liste.forEach((m) => { m.material = stoffVon(m.material); if (m.userData.stufen) m.geometry = m.userData.stufen[0]; });
    r.render(b, kam); liste.forEach((m, i) => { [m.material, m.geometry] = alt[i]; }); b.children = [];
  };
  class Schatten {
    constructor(r, n) {
      Object.assign(this, { r, n, gl: r.getContext(), lauf: null });
      const z = () => { const t = new T.WebGLRenderTarget(n, n, { format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, depthTexture: new T.DepthTexture(n, n, T.UnsignedShortType) }); r.setRenderTarget(t); r.clear(); return t; };
      this.fest = z(); this.neu = z(); this.jetzt = z(); this.vergleich(true); const grob = { format: T.RedFormat, type: T.HalfFloatType }; this.klein = ziel(n / 4, n / 4, { ...grob, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.winzig = ziel(n / 16, n / 16, grob);
      // das Nächste in jedem Block von 4 × 4 Punkten, zweimal hintereinander
      this.min = durchgang(`uniform sampler2D uKarte; out vec4 a; void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 4; float m = 1.; for (int y = 0; y < 4; y += 1) for (int x = 0; x < 4; x += 1) m = min(m, texelFetch(uKarte, p + ivec2(x, y), 0).r); a = vec4(m); }`, { uKarte: { value: null } });
      w.uSchatten.value = this.jetzt.depthTexture; w.uSchattenTiefe.value = this.winzig.texture;
    }
    /** Dieselbe Karte mal als Vergleichskarte mit weicher Kante, mal als gewöhnliches Bild lesen */
    vergleich(an) {
      const { r, gl } = this, t = r.properties.get(this.jetzt.depthTexture).__webglTexture; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, an ? gl.COMPARE_REF_TO_TEXTURE : gl.NONE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, an ? gl.LINEAR : gl.NEAREST);
    }
    /** Blick der Sonne auf einen Kreis der Insel */
    blick(x, z, R) {
      const d = w.uRichtung.value, weit = R + 2.4, k = new T.OrthographicCamera(-R, R, R, -R, 0, weit * 2); k.position.set(x, 0.1, z).addScaledVector(d, weit); k.up.copy(HOCH); k.lookAt(x, 0.1, z); k.updateMatrixWorld();
      const m = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
      return { kam: k, matrix: m, d: d.clone(), x, z, R, mass: [1 / this.n, (2 * R) / this.n, 0.16 / (2 * R), (weit * 2 * 0.05) / (2 * R)] };
    }
    /** fest: alles Unbewegte, lebt: was sich gerade regt. sofort: in einem Zug, sonst auf mehrere Bilder verteilt */
    laufe(fest, lebt, wo, sofort) {
      const { r, gl } = this;
      if (wo) this.lauf = { ...wo, rest: fest(), i: 0 };
      const l = this.lauf;
      if (l) {
        const n = sofort || !this.lage ? l.rest.length : Math.max(4, Math.ceil(l.rest.length / 7)); r.setRenderTarget(this.neu); if (!l.i) r.clear(true, true, false); l.i = 1;
        tiefen(r, l.rest.splice(0, n), l.kam); if (!l.rest.length) { this.lage = l; this.lauf = null; this.alter = 9; [this.fest, this.neu] = [this.neu, this.fest]; }
      }
      const fb = (t) => r.properties.get(t).__webglFramebuffer, n = this.n;
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(this.fest)); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(this.jetzt)); gl.disable(gl.SCISSOR_TEST); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); r.resetState();
      if (lebt.length) { r.setRenderTarget(this.jetzt); tiefen(r, lebt, this.lage.kam); }
      if ((this.alter = (this.alter ?? 9) + 1) > 6) { this.alter = 0; const k = this.min.uniforms.uKarte; k.value = this.jetzt.depthTexture; this.vergleich(false); male(r, this.min, this.klein); this.vergleich(true); k.value = this.klein.texture; male(r, this.min, this.winzig); }
      w.uSchattenMatrix.value.copy(this.lage.matrix); w.uSchattenMass.value.set(...this.lage.mass);
    }
    raeume() { for (const t of [this.fest, this.neu, this.jetzt]) { t.depthTexture.dispose(); t.dispose(); } this.klein.dispose(); this.winzig.dispose(); }
  }

  /* ---------- Karten von oben: Höhe der Dinge, Dunkel unter ihnen, Licht der Laternen ---------- */
  class Karten {
    constructor(r, n = 1024) {
      this.r = r; this.tief = new T.WebGLRenderTarget(n, n, { format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: new T.DepthTexture(n, n, T.UnsignedIntType) });
      const mips = { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }; this.a = ziel(n, n, mips); this.b = ziel(n, n, mips); this.licht = ziel(768, 768); w.uLampen.value = this.licht.texture; w.uHoehen.value = this.b.texture;
      this.kam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 4); this.uTiefe = { value: this.tief.depthTexture }; this.uBewuchs = { value: null };
      this.hoehe = durchgang('uniform sampler2D uTiefe, uGelaende; out vec4 a; void main() { a = vec4(max(3. - texture(uTiefe, vec2(vUv.x, 1. - vUv.y)).r * 4., texture(uGelaende, vUv).r), 1., 0., 1.); }', { uTiefe: this.uTiefe });
      this.dunkel = durchgang(`uniform sampler2D uAlt, uGelaende, uBewuchs; uniform vec4 uInsel; out vec4 a;
        void main() { vec4 m = texture(uAlt, vUv); float h0 = texture(uGelaende, vUv).r + .004, s = 0., k = 1. / (2. * uInsel.z), dreh = ign(gl_FragCoord.xy) * .3927;
          for (int i = 0; i < 16; i++) { float w = float(i) * .392699 + dreh, best = 0.; vec2 d = vec2(cos(w), sin(w)); for (int j = 1; j <= 7; j++) { float l = .012 + .42 * pow(float(j) / 7., 1.8); float t = (textureLod(uAlt, vUv + d * l * k, l > .12 ? 1.5 : 0.).r - h0) / l; best = max(best, t * (1. - l * 1.6)); } s += best / sqrt(1. + best * best); }
          vec4 be = texture(uBewuchs, vUv); float o = 1. - s / 16.; o *= o * .35 + .65; a = vec4(m.r, o * (1. - be.g * .42) * (1. - be.r * .22), 0., 1.); }`, { uAlt: { value: this.a.texture }, uBewuchs: this.uBewuchs });
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      this.ort = new T.InstancedBufferAttribute(new Float32Array(400), 4); this.farbe = new T.InstancedBufferAttribute(new Float32Array(400), 4); g.setAttribute('ort', this.ort); g.setAttribute('ton', this.farbe); g.instanceCount = 0;
      this.lampen = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...w, uAlt: { value: this.a.texture } }, depthTest: false, depthWrite: false, side: T.DoubleSide, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation,
        vertexShader: 'in vec3 position; in vec4 ort, ton; uniform vec4 uInsel; out vec2 p; flat out vec4 o, f; void main() { o = ort; f = ton; p = position.xy * ton.w; gl_Position = vec4((ort.xy + p - uInsel.xy) / uInsel.z, 0., 1.); }',
        fragmentShader: `precision highp float; precision highp sampler2D; uniform sampler2D uAlt, uGelaende; uniform vec4 uInsel; in vec2 p; flat in vec4 o, f; out vec4 a;
          void main() { float d = length(p) / f.w; if (d > 1.) discard; vec2 q = o.xy + p; float h0 = textureLod(uGelaende, (q - uInsel.xy) / (2. * uInsel.z) + .5, 0.).r + .012, frei = 1., l = length(p) + 1e-4; float dr = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
            for (int i = 0; i < 14; i++) { float u = (float(i) + dr) / 14.; vec2 r = o.xy + p * u; float st = mix(o.z, h0, u), h = textureLod(uAlt, (r - uInsel.xy) / (2. * uInsel.z) + .5, 0.).r; if (l * u > o.w) frei = min(frei, 1. - smoothstep(0., .02 + u * .05, h - st) * .88); }
            float r2 = l * l + (o.z - h0) * (o.z - h0) * .6; float g = pow(1. - d, 1.5) / (1. + r2 * 17.); a = vec4(f.rgb * g * frei, 1.); }` })); this.lampen.frustumCulled = false;
    }
    /** nach jedem Umbau: Dinge von oben aufnehmen */
    baue(liste, bewuchs) {
      const { r, kam } = this, i = w.uInsel.value; Object.assign(kam, { left: -i.z, right: i.z, top: i.z, bottom: -i.z }); kam.position.set(i.x, 3, i.y); kam.up.set(0, 0, -1); kam.lookAt(i.x, 0, i.y); kam.updateProjectionMatrix(); kam.updateMatrixWorld();
      r.setRenderTarget(this.tief); r.clear(true, true, false); tiefen(r, liste, kam); this.uBewuchs.value = bewuchs; male(r, this.hoehe, this.a); male(r, this.dunkel, this.b);
    }
    /** lampen: [{x, z, y, r (Reichweite), f: [r,g,b], frei (Abstand, ab dem Wände Schatten werfen)}] */
    leuchte(lampen) {
      const n = Math.min(100, lampen.length); lampen.slice(0, n).forEach((l, i) => { this.ort.setXYZW(i, l.x, l.z, l.y, l.frei ?? 0.05); this.farbe.setXYZW(i, ...l.f, l.r); }); this.ort.needsUpdate = this.farbe.needsUpdate = true; this.lampen.geometry.instanceCount = n;
      const { r } = this, b = (this.szene ||= Object.assign(new T.Scene(), { matrixWorldAutoUpdate: false })); b.children = [this.lampen]; r.setRenderTarget(this.licht); r.setClearColor('#000000', 1); r.clear(); r.setClearColor('#000000', 0); if (n) r.render(b, this.kam);
    }
    raeume() { for (const t of [this.tief, this.a, this.b, this.licht]) t.dispose(); }
  }

  /* ---------- Durchgänge auf dem fertigen Bild ---------- */
  const ORTE = `uniform mat4 uZurueck; uniform vec4 uMass, uTiefen; vec3 ort(vec2 u, float z) { vec4 q = uZurueck * vec4(vec3(u, z) * 2. - 1., 1.); return q.xyz / q.w; } float linear1(float z) { return uTiefen.x * uTiefen.y / (uTiefen.y - z * (uTiefen.y - uTiefen.x)); }`;
  const ECKENDUNKEL = `${ORTE} uniform sampler2D uTiefe; uniform vec3 uAuge; uniform float uWeite; out vec4 a;
    vec3 P(ivec2 k) { return ort((vec2(k) + .5) * uMass.xy, texelFetch(uTiefe, k, 0).r); } // Tiefe und Ort stets aus demselben Bildpunkt, sonst entstehen Streifen
    void main() { ivec2 k = ivec2(gl_FragCoord.xy) * 2, m4 = ivec2(gl_FragCoord.xy) & 3, x = ivec2(1, 0), y = ivec2(0, 1); if (texelFetch(uTiefe, k, 0).r >= 1.) { a = vec4(1., 1e4, 0., 1.); return; }
      vec3 p = P(k), r = P(k + x) - p, l = p - P(k - x), o = P(k + y) - p, u = p - P(k - y), dx = dot(r, r) < dot(l, l) ? r : l, dy = dot(o, o) < dot(u, u) ? o : u, n = normalize(cross(dx, dy)); float weg = length(p - uAuge);
      // 16 Drehungen in jeder Kachel aus 4 x 4 Punkten, das Verwischen danach mittelt genau eine Kachel
      float s = 0., muster = float((m4.x * 4 + m4.y * 7 + (m4.x & 1) * (m4.y & 1) * 8) & 15), dreh = muster * .3926991, gr = clamp(uWeite * uTiefen.z / weg, 4. * uMass.y, .12); vec2 seite = vec2(uMass.x / uMass.y, 1.) * gr;
      for (int i = 0; i < 12; i++) { float f = (float(i) + fract(muster * .6180340 + .25)) / 12., w = float(i) * 2.39996 + dreh; vec2 q = vUv + vec2(cos(w), sin(w)) * seite * f; vec3 v = P(clamp(ivec2(q * uMass.zw), ivec2(0), ivec2(uMass.zw) - 1)) - p; float d = length(v); s += max(dot(v, n) - .0025 * weg * .08, 0.) / (d + 1e-4) * smoothstep(uWeite * 1.6, uWeite * .5, d); }
      a = vec4(clamp(1. - s / 12. * 1.75, 0., 1.), weg, 0., 1.); }`;
  const VERWISCHE = `uniform sampler2D uAlt; uniform vec2 uSchritt; out vec4 a; void main() { vec4 m = texture(uAlt, vUv); float s = m.r, g = 1.; for (int i = -2; i <= 2; i++) { if (i == 0) continue; vec4 q = texture(uAlt, vUv + uSchritt * float(i)); float k = exp(-abs(q.g - m.g) * 40. / max(m.g * .1, .5)) * (abs(i) == 2 ? .5 : 1.); s += q.r * k; g += k; } a = vec4(s / g, m.g, 0., 1.); }`;
  /** Der Himmel mit Sonne, Mond, Sternen und Wolken */
  const HIMMELSBILD = `uniform vec3 uZenit, uHorizont, uGrund, uGlut, uRichtung, uLicht; uniform float uNacht, uUhr; uniform vec4 uDunst; ${ORTE} ${HIMMEL} uniform sampler2D uRausch; uniform vec3 uAuge; out vec4 a;
    /* lichte Schönwetterwolken, nur in flachen Blicken zu sehen */
    float dichte(vec2 q) { return textureLod(uRausch, q, 0.).r * .56 + textureLod(uRausch, q * 2.7 + .31, 0.).g * .27 + textureLod(uRausch, q * 7.3 + .77, 0.).b * .12 + textureLod(uRausch, q * 17., 0.).a * .05; }
    vec4 wolken(vec3 r) { vec2 q = r.xz / (r.y + .13) * vec2(.034, .05) + vec2(uUhr * .00042, .37); float d = dichte(q), k = smoothstep(.5, .74, d); if (k < .004 || r.y < .004) return vec4(0.); vec2 z = normalize(uRichtung.xz + 1e-4) * .011; float hell = clamp(.42 + (d - dichte(q + z)) * 5.5, 0., 1.), gegen = pow(max(dot(r, uRichtung), 0.), 5.);
      vec3 c = mix(mix(uZenit, uHorizont, .72) * .86, uLicht * .5 + uHorizont * .52, hell) + uGlut * gegen * (1. - k) * 1.1; return vec4(c, k * smoothstep(.004, .1, r.y) * mix(.92, .5, uNacht)); }
    vec3 himmelsbild(vec3 r) { vec3 c = himmel(r, .0); float s = max(dot(r, uRichtung), 0.); c += uLicht * mix(28., 14., uNacht) * smoothstep(mix(.99985, .9997, uNacht), mix(.99992, .99976, uNacht), s) * smoothstep(-.01, .02, r.y); c = mix(uDunst.rgb, c, smoothstep(.0, .16, r.y) * .8 + .2 * step(.0, r.y));
      if (uNacht > .3 && r.y > .02) { vec3 q = r * 210.; vec2 k = floor(q.xz / max(q.y, 20.) * 60.); float t = h12(k); vec2 f = fract(q.xz / max(q.y, 20.) * 60.) - .5; c += vec3(.8, .9, 1.) * step(.992, t) * smoothstep(.16, .0, length(f)) * (uNacht - .3) * (.5 + .5 * sin(uUhr * 2. + t * 900.)) * .8; }
      vec4 wo = wolken(r); return mix(c, wo.rgb, wo.a); }`;
  // Steht schon im ersten Durchgang hinter allem. So glättet die Grafikkarte Äste, Masten und Seile gegen den Himmel
  const HIMMELSECKE = 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }', HIMMELSFELD = `${HIMMELSBILD} void main() { vec3 r = normalize(ort(vUv, .9) - uAuge); if (r.y <= 0.) discard; a = vec4(stauche(himmelsbild(r)), 0.); }`;
  /** Farbe des Festen mit Eckendunkel, dahinter der Himmel */
  const FUEGE = `${HIMMELSBILD} uniform sampler2D uBild, uTiefe, uEcken; uniform float uEckenAn;
    void main() { ivec2 p = ivec2(gl_FragCoord.xy); float z = texelFetch(uTiefe, p, 0).r; vec4 c = texelFetch(uBild, p, 0);
      if (z >= 1.) { vec3 r = normalize(ort(vUv, .9) - uAuge); a = vec4(r.y > 0. ? c.rgb : stauche(himmelsbild(r)), 1.); return; }
      if (uEckenAn > .5) { float weg = length(ort(vUv, z) - uAuge), s = 0., g = 0.; vec2 e = uMass.xy * 2.; for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec4 q = texture(uEcken, vUv + (vec2(x, y) - .5) * e); float k = 1. / (.002 + abs(q.g - weg)); s += q.r * k; g += k; } float o = s / g; c.rgb = stauche(dehne(c.rgb) * mix(1. - (1. - o) * .25, o, clamp((c.a - .76) / .24, 0., 1.))); }
      a = vec4(c.rgb, 1.); }`;
  const HALB = `uniform sampler2D uAlt; uniform vec2 uSchritt; uniform float uErst; out vec4 a; vec3 L(vec2 o) { vec3 c = texture(uAlt, vUv + o * uSchritt).rgb; return uErst > .5 ? min(dehne(c), vec3(60.)) : c; }
    void main() { vec3 m = L(vec2(0.)), i = L(vec2(-1., -1.)) + L(vec2(1., -1.)) + L(vec2(-1., 1.)) + L(vec2(1., 1.)), o = L(vec2(-2., -2.)) + L(vec2(2., -2.)) + L(vec2(-2., 2.)) + L(vec2(2., 2.)), k = L(vec2(-2., 0.)) + L(vec2(2., 0.)) + L(vec2(0., -2.)) + L(vec2(0., 2.)); vec3 c = m * .125 + i * .125 + o * .03125 + k * .0625; if (uErst > .5) { float h = hell(c); c *= smoothstep(.55, 2.2, h) * .85 + .15; } a = vec4(c, 1.); }`;
  const DOPPELT = `uniform sampler2D uAlt, uDazu; uniform vec2 uSchritt; uniform float uAnteil; out vec4 a; void main() { vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uAlt, vUv + vec2(x, y) * uSchritt).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); a = vec4(texture(uDazu, vUv).rgb + s / 16. * uAnteil, 1.); }`;
  /** Tiefenunschärfe in zwei Schritten bei halber Auflösung. Erst Farbe und Unschärfe (nah kleiner 0, fern größer 0) zusammenfassen, dann eine Scheibe aus 64 Proben mitteln. Alpha sagt, wie stark Verschwommenes im Vordergrund das scharfe Bild verdeckt */
  const KREIS = `${ORTE} uniform sampler2D uTiefe; uniform vec4 uLinse; float kreis(float z) { float d = linear1(z); return clamp((d - uLinse.x) / d * uLinse.y, -1., 1.); }`;
  const LINSENVOR = `${KREIS} uniform sampler2D uBild; out vec4 a;
    void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2; vec3 s = vec3(0.); float g = 0., nah = 0., fern = 0.;
      for (int i = 0; i < 4; i++) { ivec2 q = p + ivec2(i & 1, i >> 1); float k = kreis(texelFetch(uTiefe, q, 0).r); vec3 c = min(dehne(texelFetch(uBild, q, 0).rgb), vec3(40.)); float m = (abs(k) + .002) / (1. + hell(c) * .2); s += c * m; g += m; nah = min(nah, k); fern = max(fern, k); }
      a = vec4(s / g, -nah > fern ? nah : fern); }`;
  const LINSE = `uniform sampler2D uVor; uniform vec4 uLinse, uMass; out vec4 a;
    void main() { float R = uLinse.z, weit = max(R * uMass.w * .5, 1.), rand = max(1.3 / weit, .07), stufe = clamp(log2(weit * .24), 0., 3.), deckt = 0.; vec4 mitte = textureLod(uVor, vUv, 0.), f = vec4(mitte.rgb, 1.) * .02, v = vec4(0.); vec2 e = vec2(uMass.x / uMass.y, 1.) * R;
      for (int i = 0; i < 64; i++) { float r = sqrt((float(i) + .5) / 64.), w = float(i) * 2.39996323; vec4 q = textureLod(uVor, vUv + vec2(cos(w), sin(w)) * r * e, stufe); float l = 1. + min(hell(q.rgb), 5.) * .55;
        // Liegt der Bildpunkt selbst zu nah, zählt hier nur, was dahinter zu sehen wäre
        float um = mitte.a < 0. ? -mitte.a : max(min(mitte.a, q.a), 0.), dahinter = mitte.a < 0. ? smoothstep(.25, .75, (q.a - mitte.a) / max(-mitte.a, 1e-3)) : 1.;
        f += vec4(q.rgb, 1.) * l * dahinter * clamp((um - r) / rand + 1., 0., 1.); float n = clamp((-q.a - r) / rand + 1., 0., 1.) * smoothstep(1., 2.5, -q.a * weit); v += vec4(q.rgb, 1.) * l * n; deckt += n / max(q.a * q.a, .03); }
      deckt = clamp(deckt / 64., 0., 1.); a = vec4(stauche(mix(f.rgb / f.a, v.rgb / max(v.a, 1e-4), deckt)), deckt); }`;
  const TON = `vec3 ton(vec3 c, vec4 st) { c *= st.x; float h = hell(c); c = max(mix(vec3(h), c, st.y), 0.);
      vec3 a = c * (c * 2.43 + .05) / (c * (c * 2.36 + .62) + .13); float l = h * (h * 2.43 + .05) / (h * (h * 2.36 + .62) + .13); vec3 b = c * (l / max(h, 1e-4)); b /= max(1., max(b.r, max(b.g, b.b))); b = mix(b, vec3(1.), smoothstep(.7, 1.5, h) * .5); a = mix(a, b, .4);
      a = mix(a, a * vec3(1.05, 1., .93) + vec3(.012, .002, .0), st.w * .8); a = mix(a, a * vec3(.93, 1., 1.08) + vec3(0., .003, .012) * (1. - a), st.z * .7); return clamp(a, 0., 1.); }
    vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;
  const SCHLUSS = `${TON} ${KREIS} uniform sampler2D uBild, uGlanz, uUnscharf; uniform vec4 uStimmung; uniform float uUhr, uSchaerfe, uLinseAn, uBlende; out vec4 a; float weich(ivec2 p) { return smoothstep(.7, 3., abs(kreis(texelFetch(uTiefe, p, 0).r)) * uLinse.z * uMass.w); }
    void main() { vec2 e = uMass.xy; vec3 m = texture(uBild, vUv).rgb, o = texture(uBild, vUv + vec2(0., e.y)).rgb, u = texture(uBild, vUv - vec2(0., e.y)).rgb, l = texture(uBild, vUv - vec2(e.x, 0.)).rgb, r = texture(uBild, vUv + vec2(e.x, 0.)).rgb;
      // gezackte Kanten am Wasser glätten, sonst nachschärfen
      vec3 lo = min(m, min(min(o, u), min(l, r))), ho = max(m, max(max(o, u), max(l, r))); vec3 am = clamp(sqrt(min(lo, 1. - ho) / max(ho, 1e-4)), 0., 1.); vec3 k = am * -mix(.05, .19, uSchaerfe); vec3 c = clamp((m + (o + u + l + r) * k) / (1. + 4. * k), 0., .996);
      if (uLinseAn > .5) { ivec2 p = ivec2(vUv * uMass.zw), y = ivec2(0, 1); vec4 q = (texture(uUnscharf, vUv + e) + texture(uUnscharf, vUv - e) + texture(uUnscharf, vUv + vec2(e.x, -e.y)) + texture(uUnscharf, vUv + vec2(-e.x, e.y))) * .25; float f = weich(p) * .5 + (weich(p + y) + weich(p - y) + weich(p + y.yx) + weich(p - y.yx)) * .125; c = mix(c, q.rgb, f + q.a - f * q.a); }
      c = dehne(c) + texture(uGlanz, vUv).rgb * .055; c = ton(c, uStimmung); vec2 v = vUv - .5; c *= 1. - dot(v, v) * .34 * uBlende; c = srgb(c); c += (h12(gl_FragCoord.xy + fract(uUhr) * 91.) - .5) / 160.; a = vec4(c, 1.); }`;

  /* ---------- das Ganze ---------- */
  class Bild {
    constructor(r) {
      this.r = r; r.shadowMap.enabled = false; U.kachelBau(r, U.guete.kacheln); U.melde('Kacheln');
      this.see = new U.See(r); this.schatten = new Schatten(r, Math.min(U.guete.schatten, r.capabilities.maxTextureSize)); this.karten = new Karten(r, U.guete.karten);
      this.uMass = { value: new T.Vector4() }; this.uTiefen = { value: new T.Vector4() }; this.uZurueck = { value: new T.Matrix4() }; this.uAuge = { value: v3() }; this.uBild = { value: null }; this.uTiefe = { value: null };
      const g = { uMass: this.uMass, uTiefen: this.uTiefen, uZurueck: this.uZurueck, uAuge: this.uAuge, uTiefe: this.uTiefe };
      this.dEcken = durchgang(ECKENDUNKEL, { ...g, uWeite: { value: 0.16 } }); this.dWisch = durchgang(VERWISCHE, { uAlt: { value: null }, uSchritt: { value: new T.Vector2() } });
      this.dFuege = durchgang(FUEGE, { ...g, uBild: this.uBild, uEcken: { value: null }, uEckenAn: { value: 1 } });
      this.himmelsfeld = new T.Mesh(new T.BufferGeometry(), durchgang(HIMMELSFELD, { ...g }, { vertexShader: HIMMELSECKE, depthTest: true })); this.himmelsfeld.geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.himmelsfeld.frustumCulled = false; this.himmelsfeld.renderOrder = 1e4;
      this.dHalb = durchgang(HALB, { uAlt: { value: null }, uSchritt: { value: new T.Vector2() }, uErst: { value: 0 } }); this.dDoppelt = durchgang(DOPPELT, { uAlt: { value: null }, uDazu: { value: null }, uSchritt: { value: new T.Vector2() }, uAnteil: { value: 0.8 } });
      this.uLinse = { value: new T.Vector4() }; this.dLinsenvor = durchgang(LINSENVOR, { ...g, uBild: { value: null }, uLinse: this.uLinse }); this.dLinse = durchgang(LINSE, { uMass: this.uMass, uLinse: this.uLinse, uVor: { value: null } });
      this.dSchluss = durchgang(SCHLUSS, { ...g, uLinse: this.uLinse, uBild: { value: null }, uGlanz: { value: null }, uUnscharf: { value: null }, uStimmung: U.stimmung, uSchaerfe: { value: 0.28 }, uLinseAn: { value: 0 }, uBlende: { value: 1 } });
      this.skala = 1; this.linse = 0; this.steil = 2.1; this.ecken = true; this.spiegel = 0; this.breite = this.hoehe = 0; this.wasser = U.oberflaeche(this.see); this.gl = r.getContext();
      // Grafik von Apple stellt sonst bei jedem Zug die Ecken um, damit die letzte eines Dreiecks zählt. Hier tragen alle drei dieselben Werte, also darf es die erste sein
      const ecke = this.gl.getExtension('WEBGL_provoking_vertex'); ecke?.provokingVertexWEBGL(ecke.FIRST_VERTEX_CONVENTION_WEBGL);
    }
    /** Zwischenbilder in der passenden Größe */
    masse(b, h) {
      b = Math.max(16, Math.round(b * this.skala)); h = Math.max(16, Math.round(h * this.skala)); if (b === this.breite && h === this.hoehe) return; this.raeumeBilder(); this.breite = b; this.hoehe = h;
      const tief = () => new T.DepthTexture(b, h, T.UnsignedIntType);
      this.fest = ziel(b, h, { samples: 4, depthBuffer: true, depthTexture: tief(), minFilter: T.LinearFilter, magFilter: T.LinearFilter }); this.voll = ziel(b, h, { depthBuffer: true });
      const b2 = b >> 1, h2 = h >> 1; this.e1 = ziel(b2, h2, { format: T.RGFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.e2 = ziel(b2, h2, { format: T.RGFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.unscharf = this.vorlinse = null;
      this.glanz = []; for (let i = 1, x = b2, y = h2; i < 8 && Math.min(x, y) > 6; i++, x >>= 1, y >>= 1) this.glanz.push([ziel(x, y), ziel(x, y)]);
      this.uMass.value.set(1 / b, 1 / h, b, h); this.uTiefe.value = this.fest.depthTexture; this.uBild.value = this.fest.texture;
    }
    raeumeBilder() { for (const t of [this.fest, this.voll, this.e1, this.e2, this.unscharf, this.vorlinse, this.sp, ...(this.glanz || []).flat()]) if (t) { t.depthTexture?.dispose(); t.dispose(); } this.sp = this.unscharf = this.vorlinse = null; }
    raeume() { this.raeumeBilder(); this.schatten.raeume(); this.karten.raeume(); this.see.raeume(); U.kachelZiel?.dispose(); U.rauschZiel?.dispose(); this.wasser.geometry.dispose(); this.himmelsfeld.geometry.dispose(); }
    /** Spiegelbild der Insel für flache Blicke übers Wasser */
    spiegele(szene, kam) {
      const { r } = this, b = this.breite >> 1, h = this.hoehe >> 1; if (!this.sp) this.sp = ziel(b, h, { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
      const k = (this.spKam ||= new T.PerspectiveCamera()), m = w.uMeer.value.x, S = new T.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * m, 0, 0, 1, 0, 0, 0, 0, 1); k.matrixAutoUpdate = k.matrixWorldAutoUpdate = false;
      k.matrixWorld.multiplyMatrices(S, kam.matrixWorld); k.matrixWorldInverse.copy(k.matrixWorld).invert(); k.projectionMatrix.copy(kam.projectionMatrix);
      // schräge Schnittebene: nur was über dem Wasser liegt, darf ins Spiegelbild
      const e = new T.Plane(HOCH.clone(), -(m + 0.004)).applyMatrix4(k.matrixWorldInverse), c = new T.Vector4(e.normal.x, e.normal.y, e.normal.z, e.constant), p = k.projectionMatrix.elements, q = new T.Vector4((Math.sign(c.x) + p[8]) / p[0], (Math.sign(c.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); c.multiplyScalar(2 / c.dot(q)); p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
      // seitenverkehrt gezeichnet bleiben Vorder- und Rückseiten richtig herum
      k.projectionMatrix.premultiply(new T.Matrix4().makeScale(-1, 1, 1)); k.projectionMatrixInverse.copy(k.projectionMatrix).invert();
      this.wasser.material.uniforms.uSpiegelVor.value.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); k.layers.mask = 1;
      this.siebe?.(k, true); r.setRenderTarget(this.sp); r.clear(); w.uMeer.value.y = 1; r.render(szene, k); w.uMeer.value.y = 0; this.wasser.material.uniforms.uSpiegel.value = this.sp.texture;
    }
    /** szene: alles auf Ebene 0 ist fest, Ebene 3 Wasser, Ebene 4 Rauch und Funken, Ebene 2 Markierungen */
    zeichne(szene, kam, { dt = 0, weit = 20, danach } = {}) {
      const { r } = this, u = this.wasser.material.uniforms, auto = r.autoClear, alt = kam.layers.mask; r.autoClear = false; r.setClearColor('#000000', 0);
      this.see.laufe(dt);
      this.uTiefen.value.set(kam.near, kam.far, 1 / Math.tan((kam.fov * Math.PI) / 360) / 2, 0); this.uAuge.value.setFromMatrixPosition(kam.matrixWorld); w.uMeer.value.w = weit + 3;
      const vor = u.uVor.value.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse); this.uZurueck.value.copy(vor).invert(); u.uZurueck.value.copy(this.uZurueck.value);
      u.uSpiegelt.value = this.spiegel; if (this.spiegel > 0) this.spiegele(szene, kam); this.siebe?.(kam, false);
      const tr = w.uTruebe.value, li = w.uLicht.value, sh = w.uSH.value[0], ly = Math.max(0.05, w.uRichtung.value.y) * 0.45, g = ['x', 'y', 'z'].map((k) => tr[k] * (li[k] * ly + sh[k] * 1.2)), hell = g[0] * 0.2126 + g[1] * 0.7152 + g[2] * 0.0722;
      kam.layers.mask = 1; r.setRenderTarget(this.fest); this.gl.clearColor(...g.map((x) => x / (1 + hell)), 0); this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT); r.setClearColor('#000001', 0); r.setClearColor('#000000', 0);
      const oben = [-1, 1].some((x) => [-1, 1].some((y) => v3(x, y, 0.9).applyMatrix4(this.uZurueck.value).y > this.uAuge.value.y)); if (oben) szene.add(this.himmelsfeld); r.render(szene, kam); if (oben) szene.remove(this.himmelsfeld); // Festes, dahinter der Himmel oder die Farbe tiefen Wassers
      if (this.ecken) { this.dEcken.uniforms.uTiefe = this.uTiefe; male(r, this.dEcken, this.e1); const s = this.dWisch.uniforms; s.uAlt.value = this.e1.texture; s.uSchritt.value.set(1 / this.e1.width, 0); male(r, this.dWisch, this.e2); s.uAlt.value = this.e2.texture; s.uSchritt.value.set(0, 1 / this.e1.height); male(r, this.dWisch, this.e1); this.dFuege.uniforms.uEcken.value = this.e1.texture; }
      this.dFuege.uniforms.uEckenAn.value = this.ecken ? 1 : 0; r.setRenderTarget(this.voll); r.clear(false, true, false); male(r, this.dFuege, this.voll);
      u.uBild.value = this.fest.texture; u.uTiefe.value = this.fest.depthTexture; u.uMass.value.copy(this.uMass.value);
      kam.layers.mask = 1 << 3; r.setRenderTarget(this.voll); r.render(szene, kam); kam.layers.mask = 1 << 4; r.render(szene, kam); // Wasser, dann Rauch
      // Überstrahlen
      const h = this.dHalb.uniforms; this.glanz.forEach(([z], i) => { const q = i ? this.glanz[i - 1][0] : this.voll; h.uAlt.value = q.texture; h.uSchritt.value.set(1 / q.width, 1 / q.height); h.uErst.value = i ? 0 : 1; male(r, this.dHalb, z); });
      const d = this.dDoppelt.uniforms, n = this.glanz.length - 1; for (let i = n - 1; i >= 0; i--) { const q = i === n - 1 ? this.glanz[n][0] : this.glanz[i + 1][1]; d.uAlt.value = q.texture; d.uDazu.value = this.glanz[i][0].texture; d.uSchritt.value.set(1 / q.width, 1 / q.height); male(r, this.dDoppelt, this.glanz[i][1]); }
      const s = this.dSchluss.uniforms; s.uGlanz.value = this.glanz[0][1].texture; s.uBild.value = this.voll.texture; s.uLinseAn.value = 0;
      if (this.linse > 0.0005) { const b2 = this.breite >> 1, h2 = this.hoehe >> 1; this.unscharf ||= ziel(b2, h2); this.vorlinse ||= ziel(b2, h2, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.uLinse.value.set(this.schaerfe || weit, this.steil, this.linse, 0); this.dLinsenvor.uniforms.uBild.value = this.voll.texture; male(r, this.dLinsenvor, this.vorlinse); this.dLinse.uniforms.uVor.value = this.vorlinse.texture; male(r, this.dLinse, this.unscharf); s.uUnscharf.value = this.unscharf.texture; s.uLinseAn.value = 1; }
      male(r, this.dSchluss, null); // auf die Leinwand
      kam.layers.mask = 1 << 2; r.setRenderTarget(null); r.clear(false, true, false); r.render(szene, kam); danach?.(); // Markierungen
      kam.layers.mask = alt; r.autoClear = auto; this.siebe?.(null);
    }
  }
  Object.assign(U, { Bild, Schatten, Karten, tiefen, beleuchte, stunde, TON, ORTE });
})();
