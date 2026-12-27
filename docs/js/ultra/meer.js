/* Nebelholm – Grafikstufe „Ultra“, Teil 7: das Meer.
   Zwei Wellenkacheln aus je 36 überlagerten Wellen, daraus echte Lichtnetze am Grund, eine kleine Simulation für Kielwasser
   und Ringe, Brechung über dem sichtbaren Meeresgrund, Spiegelung, Sonnenglitzern, Brandung und Schaum. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, U = B?.ultra;
  if (!U) return;
  const { werte: w, KOPF, WERTE, LICHT, NR, durchgang, male, ziel, MEER } = U, { zufall } = B.teile;
  const GROSS = 5.3, KLEIN = 1.6129, W = 36; // Kantenlängen der Kacheln in Brett-Einheiten

  /** Wellen auswählen: ganze Schwingungen je Kachel, bevorzugt in Windrichtung */
  const spektrum = (saat, kante, von, bis, steil) => {
    const r = zufall(saat), liste = [], wind = [0.88, 0.47];
    for (let i = 0; i < 4000 && liste.length < W; i++) {
      const l = von * (bis / von) ** (r() ** 0.8), a = Math.atan2(wind[1], wind[0]) + (r() + r() + r() - 1.5) * 1.5, k = kante / l, x = Math.round(Math.cos(a) * k), z = Math.round(Math.sin(a) * k);
      if ((!x && !z) || liste.some((q) => q.x === x && q.y === z)) continue;
      const kl = (Math.hypot(x, z) * Math.PI * 2) / kante, richt = Math.max(0.15, (x * wind[0] + z * wind[1]) / Math.hypot(x, z)); liste.push(new T.Vector4(x, z, (richt * (0.6 + r() * 0.8)) / kl, r() * 6.283));
    }
    const s = Math.sqrt(liste.reduce((a, q) => a + (q.z * ((Math.hypot(q.x, q.y) * Math.PI * 2) / kante)) ** 2 / 2, 0)); liste.forEach((q) => { q.z *= steil / s; });
    return liste;
  };
  const KACHEL = `uniform vec4 uW[${W}]; uniform float uKante; out vec4 aus;
    void main() { vec2 g = vec2(0.); float h = 0., j = 0.; for (int i = 0; i < ${W}; i++) { vec2 k = uW[i].xy * 6.2831853 / uKante; float l = length(k), ph = dot(uW[i].xy, vUv) * 6.2831853 - sqrt(1.15 * l) * uUhr + uW[i].w, s = sin(ph), c = cos(ph), e = exp(s - 1.) * 1.55; h += uW[i].z * (e - .72) * 1.1; g += k * (uW[i].z * c * e * 1.1); j += uW[i].z * l * s; } aus = vec4(g, h, j); }`;

  /** Wellen, Lichtnetz und Ringe: läuft vor jedem Bild */
  class See {
    constructor(r) {
      this.r = r;
      const k = (g) => ziel(g, g, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
      this.gross = k(256); this.klein = k(256); this.gross.texture.anisotropy = this.klein.texture.anisotropy = 4;
      this.sg = durchgang('uniform float uUhr;' + KACHEL, { uW: { value: spektrum(5, GROSS, 0.34, 2.2, 0.115) }, uKante: { value: GROSS } });
      this.sk = durchgang('uniform float uUhr;' + KACHEL, { uW: { value: spektrum(9, KLEIN, 0.075, 0.5, 0.15) }, uKante: { value: KLEIN } });
      w.uWellen.value = this.gross.texture; w.uKraeusel.value = this.klein.texture;
      // Lichtnetz: ein Gitter aus Lichtstrahlen, an den Wellen gebrochen und auf den Grund geworfen
      this.netz = k(256); const g = new T.PlaneGeometry(1.3, 1.3, 150, 150); g.translate(0.5, 0.5, 0);
      this.strahlen = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, uniforms: { uKraeusel: w.uKraeusel },
        vertexShader: 'precision highp float; precision highp sampler2D; in vec3 position; uniform sampler2D uKraeusel; out vec2 alt, neu; void main() { vec2 u = position.xy; vec2 s = textureLod(uKraeusel, u, 1.5).xy; alt = u; neu = u - s * .062; gl_Position = vec4(neu * 2. - 1., 0., 1.); }',
        fragmentShader: 'precision highp float; in vec2 alt, neu; out vec4 a; void main() { vec2 x = dFdx(alt), y = dFdy(alt), p = dFdx(neu), q = dFdy(neu); float v = abs(x.x * y.y - x.y * y.x), n = abs(p.x * q.y - p.y * q.x); a = vec4(min(v / max(n, 1e-9), 6.) * .92, 0., 0., 1.); }' }));
      this.strahlen.frustumCulled = false; this.s1 = new T.Scene(); this.s1.add(this.strahlen); this.kam = new T.Camera(); w.uKaustik.value = this.netz.texture;
      // Ringe und Kielwasser: Wellengleichung auf einem Gitter über der ganzen Insel. Höhe, Tempo, Schaum
      const z = () => ziel(512, 512, { magFilter: T.LinearFilter }); this.a = z(); this.b = z(); this.tropfen = [];
      this.sim = durchgang(`uniform sampler2D uAlt, uGelaende; uniform vec4 uTropfen[12]; uniform vec4 uInsel; uniform float uSchaumT[12]; out vec4 aus;
        void main() { vec2 e = vec2(1. / 512., 0.); vec4 m = texture(uAlt, vUv), l = texture(uAlt, vUv - e), r = texture(uAlt, vUv + e), u = texture(uAlt, vUv - e.yx), o = texture(uAlt, vUv + e.yx);
          float h = m.r, v = m.g; v += ((l.r + r.r + u.r + o.r) * .25 - h) * 1.35; v *= .986; h += v; h *= .9985; float s = mix(m.b, (l.b + r.b + u.b + o.b) * .25, .16) * .988;
          vec2 p = uInsel.xy + (vUv * 2. - 1.) * uInsel.z; for (int i = 0; i < 12; i++) { vec4 t = uTropfen[i]; if (t.w == 0. && uSchaumT[i] == 0.) continue; float d = length(p - t.xy) / t.z; float g = exp(-d * d * 2.5); h += t.w * g; s = max(s, uSchaumT[i] * g); }
          vec2 r2 = abs(vUv - .5); float rand = smoothstep(.5, .47, max(r2.x, r2.y)), tief = smoothstep(-.02, .06, ${MEER.toFixed(3)} - texture(uGelaende, vUv).r); aus = vec4(h * rand * tief, v * rand * tief, s * rand, 1.); }`, { uAlt: { value: null }, uTropfen: { value: Array.from({ length: 12 }, () => new T.Vector4()) }, uSchaumT: { value: new Array(12).fill(0) } });
      this.uRinge = { value: this.a.texture }; this.rest = 0; this.leer = true;
    }
    /** Störung an einer Stelle: Stärke der Welle und Schaum */
    tropfe(x, z, radius, stark, schaum = 0) { if (this.tropfen.length < 12) this.tropfen.push([x, z, radius, stark, schaum]); }
    /** im Bild sichtbar: { netz: true } rechnet auch das Lichtnetz */
    laufe(dt) {
      const r = this.r; male(r, this.sg, this.gross); male(r, this.sk, this.klein);
      const alt = r.autoClear; r.setRenderTarget(this.netz); r.setClearColor('#000000', 0); r.autoClear = true; r.render(this.s1, this.kam); r.autoClear = alt;
      if (this.leer) { for (const q of [this.a, this.b]) { r.setRenderTarget(q); r.clear(); } this.leer = false; }
      this.rest = Math.min(this.rest + dt * 60, 4);
      while (this.rest >= 1) {
        this.rest--; const u = this.sim.uniforms;
        u.uTropfen.value.forEach((t, i) => { const q = this.tropfen[i]; if (q) { t.set(q[0], q[1], q[2], q[3]); u.uSchaumT.value[i] = q[4]; } else { t.set(0, 0, 1, 0); u.uSchaumT.value[i] = 0; } }); this.tropfen.length = 0;
        u.uAlt.value = this.a.texture; male(r, this.sim, this.b); [this.a, this.b] = [this.b, this.a];
      }
      this.uRinge.value = this.a.texture;
    }
    raeume() { for (const t of [this.gross, this.klein, this.netz, this.a, this.b, this.strahlen.geometry, this.strahlen.material]) t.dispose(); }
  }

  /** Brandung: Wellen laufen von draußen auf den Strand und heben dort den Wasserstand. Gleich in Ecke und Bildpunkt */
  const BRANDUNG = `float welle(float d, float n, float i, out float z) { z = fract(uUhr * .075 + i * .5 + n * .9); return mix(1.22, .5, pow(z, .85)); }
    float brandung(vec2 p, float d) { float n = textureLod(uRausch, p * .09, 0.).g, h = 0.; for (int i = 0; i < 2; i++) { float z, o = welle(d, n, float(i), z), x = d - o; h += exp(-x * x * (x > 0. ? 160. : 620.)) * smoothstep(0., .35, z) * (1. - smoothstep(.93, 1., z)) * .017; } return h * smoothstep(1.7, 1., d); }`;
  const ECKE = `precision highp float; precision highp sampler2D; in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uWellen, uRausch, uGelaende, uRinge; uniform vec4 uInsel, uMeer; uniform float uUhr; out vec3 vWelt; out float vHoch;
    vec2 inselUv(vec2 p) { return (p - uInsel.xy) / (2. * uInsel.z) + .5; }
    ${BRANDUNG}
    void main() { vec3 p = position + vec3(uInsel.x, uMeer.x, uInsel.y); vec2 iu = inselUv(p.xz); vec2 q = abs(iu - .5); float innen = smoothstep(.5, .46, max(q.x, q.y)), d = mix(9., textureLod(uGelaende, iu, 0.).g, innen);
      float h = textureLod(uWellen, p.xz / ${GROSS.toFixed(3)}, 1.).b * smoothstep(.55, 1.8, d) * .75; h += textureLod(uRinge, iu, 0.).r * innen * .8 + brandung(p.xz, d) * innen; p.y += h; vHoch = h; vWelt = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
  const BILD = `${KOPF}${WERTE}${LICHT}
    uniform sampler2D uBild, uTiefe, uWellen, uKraeusel, uRinge, uSpiegel; uniform vec4 uMass; uniform mat4 uZurueck, uVor, uSpiegelVor; uniform float uSpiegelt; in vec3 vWelt; in float vHoch; out vec4 aus;
    ${BRANDUNG}
    const ivec2 NEBEN[8] = ivec2[8](ivec2(0, 1), ivec2(0, -1), ivec2(1, 0), ivec2(-1, 0), ivec2(0, 2), ivec2(0, -2), ivec2(2, 0), ivec2(-2, 0));
    vec3 welt(vec2 u, float z) { vec4 q = uZurueck * vec4(vec3(u, z) * 2. - 1., 1.); return q.xyz / q.w; }
    void main() {
      ivec2 hier = ivec2(gl_FragCoord.xy); vec2 u = gl_FragCoord.xy * uMass.xy; float z0 = texelFetch(uTiefe, hier, 0).r; bool vorn = gl_FragCoord.z > z0; vec3 tr = uTruebe * (uLicht * max(uRichtung.y, .05) * .45 + uSH[0] * 1.2);
      // Ränder von allem, was vor dem Wasser steht: Der vierte Kanal verrät, wie viele der vier Proben darüber liegen. Nur der Rest des Bildpunkts wird zu Wasser, sein Grund kommt von nebenan
      vec4 eigen = texelFetch(uBild, hier, 0); vec3 grund = stauche(tr); float deckt = eigen.a > .755 ? 0. : ceil(eigen.a * 4. - .02) * .25, ueber = -1., ab = 0.;
      if (deckt > 0. && z0 < 1.) { vec3 o = welt(u, z0); ueber = o.y - uMeer.x; if (vorn) ab = length(o - cameraPosition) + .12; else if (ueber > -.015) deckt = 0.; }
      if (vorn && deckt == 0.) discard;
      if (deckt > 0.) { bool da = false;
        for (int i = 0; i < 8 && !da; i++) { ivec2 q = clamp(hier + NEBEN[i], ivec2(0), ivec2(uMass.zw) - 1); vec4 c = texelFetch(uBild, q, 0); if (c.a > .01) continue; float z = texelFetch(uTiefe, q, 0).r; vec2 k = (vec2(q) + .5) * uMass.xy; if (z < 1.) { vec3 o = welt(k, z); if (o.y > uMeer.x - .012 || length(o - cameraPosition) < ab) continue; } u = k; z0 = z; grund = c.rgb; da = true; }
        if (vorn && !da) { if (ueber < .03) discard; z0 = 1.; } }
      vec3 p = vWelt, v = cameraPosition - p; float weg = length(v); v /= weg; vec2 iu = inselUv(p.xz), q = abs(iu - .5); float innen = smoothstep(.5, .46, max(q.x, q.y)); vec4 ge = texture(uGelaende, iu); float d = mix(9., ge.g, innen);
      vec4 w1 = texture(uWellen, p.xz / ${GROSS.toFixed(3)}), w2 = texture(uKraeusel, p.xz / ${KLEIN.toFixed(4)}), w3 = texture(uKraeusel, (p.zx * vec2(1., -1.) + 1.7) / ${(KLEIN * 0.31).toFixed(4)});
      float ruhig = smoothstep(.45, 1.6, d), fern = exp(-weg * .012); vec2 ne = w1.xy * mix(.16, 1., ruhig) + (w2.xy * mix(.32, .85, ruhig) + w3.xy * .34) * fern;
      vec2 e = vec2(1. / 512., 0.); vec4 rg = texture(uRinge, iu); vec2 rn = vec2(texture(uRinge, iu + e).r - texture(uRinge, iu - e).r, texture(uRinge, iu + e.yx).r - texture(uRinge, iu - e.yx).r) * innen * 512. / (4. * uInsel.z); ne += rn * 1.1;
      vec3 n = normalize(vec3(-ne.x, 1., -ne.y)); float nv = max(dot(n, v), .03);
      // Brechung: Bild des Grundes verschieben, aber nichts vom Land hereinziehen
      vec3 p0 = z0 < 1. ? welt(u, z0) : p - v * 3.; float dick = length(p0 - p); vec3 kn = p0 + (refract(-v, n, .75) - refract(-v, vec3(0., 1., 0.), .75)) * min(dick, 1.1) * .92; vec4 s = uVor * vec4(kn, 1.); vec2 u2 = s.xy / s.w * .5 + .5; u2 = mix(u, clamp(u2, .001, .999), smoothstep(0., .03, dick));
      float z2 = textureLod(uTiefe, u2, 0.).r; if (welt(u2, z2).y > p.y + .004) { u2 = u; z2 = z0; }
      vec2 ax = dFdx(u2), ay = dFdy(u2); float al = min(1., 6. * uMass.y / max(max(length(ax), length(ay)), 1e-6)); ax *= al; ay *= al; // vier Blicke statt eines, sonst zerfallen die Lichtlinien auf dem Grund in Punkte
      vec3 c = z2 >= 1. ? tr : dehne((textureLod(uBild, u2 + ax * .375 + ay * .125, 0.).rgb + textureLod(uBild, u2 - ax * .125 + ay * .375, 0.).rgb + textureLod(uBild, u2 + ax * .125 - ay * .375, 0.).rgb + textureLod(uBild, u2 - ax * .375 - ay * .125, 0.).rgb) * .25);
      float sch = schatten(p, vec3(0., 1., 0.));
      // Licht, das durch die Kämme schimmert
      c += uTruebe * vec3(.7, 1.5, 1.2) * uLicht * (max(w1.b, 0.) * 7. + max(vHoch, 0.) * 3.) * (.25 + .75 * pow(clamp(dot(-v, uRichtung) * .5 + .5, 0., 1.), 2.)) * smoothstep(.02, .3, dick) * .55 * (.5 + .5 * sch);
      // Spiegelung
      float fre = .02 + .98 * blende(nv); vec3 r = reflect(-v, n); r.y = abs(r.y) + .01; vec3 sp = himmel(normalize(r), .1);
      if (uSpiegelt > 0.) { vec4 sv = uSpiegelVor * vec4(vec3(p.x, uMeer.x, p.z) + r * .55, 1.); vec4 sb = texture(uSpiegel, clamp(sv.xy / sv.w * .5 + .5, .002, .998), .8); sp = mix(sp, dehne(sb.rgb / max(sb.a, .004)), sb.a * uSpiegelt); }
      float rand = smoothstep(0., .009, dick * max(v.y, .3)); c = mix(c, sp, fre * .92 * rand); // am Ufer läuft das Wasser weich aus
      // Sonne und Mond glitzern
      vec3 h = normalize(v + uRichtung); float nh = clamp(dot(n, h), 0., 1.), a = mix(.055, .13, 1. - fern) + min(fwidth(ne.x) * .4, .12) + uNacht * .05, a2 = a * a, qq = nh * nh * (a2 - 1.) + 1.; float gl = min(a2 / (qq * qq) * .25 / max(nv, .25), 90.) * (.02 + .98 * blende(clamp(dot(uRichtung, h), 0., 1.)));
      c += uLicht * sch * gl * mix(1.5, .36, uNacht) * rand;
      // Schaum: Saum am Ufer und an allem, was im Wasser steht, Brandungswellen, Kielwasser, Kämme
      float tief = p.y - ge.r, n0 = texture(uRausch, p.xz * .09).g, muster = mix(texture(uKacheln, vec3(p.xz * .62 + w1.xy * .05, ${NR.schaum}.)).r, texture(uKacheln, vec3(p.zx * 1.45 - w2.xy * .03 + .4, ${NR.schaum}.)).r, .45), schaum = 0.;
      for (int i = 0; i < 2; i++) { float z, o = welle(d, n0, float(i), z), x = d - o, st = smoothstep(.08, .4, z) * (1. - smoothstep(.94, 1., z)); float front = smoothstep(-.018, .004, x) * smoothstep(.075 + z * .05, .0, x), schleier = smoothstep(-.01, .03, x) * smoothstep(.42, .03, x) * .55; schaum = max(schaum, st * max(front * (.55 + .7 * muster), schleier * smoothstep(.34, .8, muster + .12))); }
      schaum *= innen; float saum = smoothstep(.026, .0, dick * v.y + (muster - .5) * .024); schaum = max(schaum, saum * smoothstep(.3, .78, muster + saum * .42) * .95);
      schaum = max(schaum, rg.b * innen * smoothstep(.62 - rg.b * .75, .95 - rg.b * .5, muster + .15)); schaum = max(schaum, smoothstep(.27, .5, w1.a + w2.a * .16) * smoothstep(.3, .75, muster) * .35 * ruhig * fern);
      schaum = clamp(schaum, 0., 1.) * rand; vec3 weiss = vec3(.86, .93, .94) * (uLicht * sch * max(uRichtung.y, .1) * .82 + streulicht(vec3(0., 1., 0.)));
      if (uLampe > .001) { vec3 la = texture(uLampen, iu).rgb * uLampe * innen; weiss += la * .8; c += la * (.05 + fre * 1.6 + max(ne.x + ne.y, 0.) * .5); }
      c = mix(c, weiss, schaum * .93);
      c = mix(c, uDunst.rgb, 1. - exp(-max(weg - uMeer.w, 0.) * uDunst.w)); c = stauche(max(c, 0.)); if (deckt > 0.) c = max(eigen.rgb + (1. - deckt) * (c - grund), 0.); aus = vec4(c, 0.);
    }`;
  /** Oberfläche: feines Gitter rund um die Insel, das bis zum Horizont immer gröber wird */
  const oberflaeche = (see) => {
    const n = U.guete.wasser, g = new T.BufferGeometry(), p = [], i = [], f = (k) => { const t = (k / n) * 2 - 1, a = Math.abs(t), s = Math.sign(t); return s * (a < 0.86 ? (a / 0.86) * 8.2 : 8.2 + ((a - 0.86) / 0.14) ** 3 * 150 + ((a - 0.86) / 0.14) * 2); };
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) p.push(f(a), 0, f(b));
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = b * (n + 1) + a; i.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(new T.Uint32BufferAttribute(i, 1));
    const u = { ...w, uBild: { value: null }, uTiefe: { value: null }, uRinge: see.uRinge, uMass: { value: new T.Vector4() }, uZurueck: { value: new T.Matrix4() }, uVor: { value: new T.Matrix4() }, uSpiegel: { value: null }, uSpiegelVor: { value: new T.Matrix4() }, uSpiegelt: { value: 0 } };
    const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: ECKE, fragmentShader: BILD, uniforms: u, toneMapped: false })); m.frustumCulled = false; m.layers.set(3); return m;
  };
  Object.assign(U, { See, oberflaeche });
})();
