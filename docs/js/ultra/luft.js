/* Nebelholm – Grafikstufe „Ultra“, Teil 10: was in der Luft liegt.
   Rauch und Staub als weiche Schwaden, die Sonne und Feuer annehmen, dazu Lagerfeuer, Fackeln, Funken, Gischt vom Wal,
   Kielwasser der Kogge, Falter über den Wiesen bei Tag und Glühwürmchen bei Nacht. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, U = B?.ultra;
  if (!U) return;
  const { werte: w, KOPF, WERTE, WIND, LICHT, klemme, stufe } = U, { zufall } = B.teile, H = B.H, MAX = 900;
  const VIERECK = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const TIEFENPROBE = `uniform sampler2D uTiefe; uniform vec4 uMass; uniform mat4 uZurueck; float hinter() { vec2 u = gl_FragCoord.xy * uMass.xy; float z0 = texelFetch(uTiefe, ivec2(gl_FragCoord.xy), 0).r; vec4 a = uZurueck * vec4(vec3(u, z0) * 2. - 1., 1.), b = uZurueck * vec4(vec3(u, gl_FragCoord.z) * 2. - 1., 1.); return z0 >= 1. ? 9. : length(a.xyz / a.w - cameraPosition) - length(b.xyz / b.w - cameraPosition); }`;
  const mischung = { transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation };

  // art.x: 0 Rauch und Staub, 1 Funke, 2 Gischt, 3 Flamme
  const ECKE = `precision highp float; in vec3 position; in vec4 ort, ton, art; uniform mat4 viewMatrix, projectionMatrix; uniform float uUhr; out vec2 vP; out vec3 vWelt, vRechts, vHoch; flat out vec4 vTon, vArt;
    void main() { vec3 re = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), ho = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vP = position.xy; vTon = ton; vArt = art; vec2 q = position.xy;
      if (art.x > 2.5) { ho = normalize(mix(ho, vec3(0., 1., 0.), .75)); q = vec2(q.x * .62, q.y + .82); } else if (art.x < .5) { float a = art.z * 6.28 + art.y * (art.z - .5) * 2.2; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; }
      vRechts = re; vHoch = ho; vWelt = ort.xyz + (re * q.x + ho * q.y) * ort.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWelt, 1.); }`;
  const BILD = `${KOPF}${WERTE}${LICHT}${TIEFENPROBE} in vec2 vP; in vec3 vWelt, vRechts, vHoch; flat in vec4 vTon, vArt; out vec4 aus;
    void main() { float fern = hinter(); if (fern < 0.) discard; float r = length(vP), a; vec3 c;
      if (vArt.x < .5) { // Schwade: runder Kern mit zerfranstem Rand, an der Sonnenseite hell
        if (r > 1.) discard; vec2 q = vP * .16 + vArt.zw * 3.7; vec4 n = texture(uRausch, q + vArt.y * .05), n2 = texture(uRausch, q * 2.6 - vArt.y * .09); float d = 1. - r + (n.r - .5) * .85 + (n2.g - .5) * .5; a = smoothstep(.02, .75, d) * smoothstep(1., .72, r) * vTon.a; if (a < .004) discard;
        vec2 e = vP + (vec2(n.g, n2.r) - .5) * 1.1; vec3 v = normalize(cameraPosition - vWelt), g = normalize(vRechts * e.x + vHoch * e.y + v * sqrt(max(1. - min(dot(e, e), 1.), .05))); float ge = pow(clamp(-dot(v, uRichtung) * .5 + .5, 0., 1.), 4.);
        c = vTon.rgb * (uLicht * (clamp(dot(g, uRichtung) * .55 + .45, 0., 1.) * .62 + ge * .8) + streulicht(g) * .95); if (uLampe > .001) c += vTon.rgb * texture(uLampen, inselUv(vWelt.xz)).rgb * uLampe * exp(-max(vWelt.y - .3, 0.) * 2.2) * .8; a *= smoothstep(0., .07, fern); }
      else if (vArt.x < 1.5) { a = smoothstep(1., .0, r); a *= a * vTon.a; c = vTon.rgb; if (a < .004) discard; }
      else if (vArt.x < 2.5) { a = smoothstep(1., .35, r) * vTon.a; c = vTon.rgb * (uLicht * .55 + streulicht(vec3(0., 1., 0.))); if (a < .004) discard; }
      else { // Flamme: Rauschen, das nach oben wandert und sich verjüngt
        float y = vP.y * .5 + .5, t = uUhr * (1.25 + vArt.z * .4) + vArt.z * 17.; vec4 n = texture(uRausch, vec2(vP.x * .13 + vArt.z, y * .16 - t * .34)), n2 = texture(uRausch, vec2(vP.x * .3 - vArt.z, y * .34 - t * .7)); float x = vP.x + (n.r - .5) * 1.7 * y + (n2.g - .5) * .7 * y, br = (1. - y) * .78 * smoothstep(-.02, .16, y) + .02, d = 1. - abs(x) / br + (n2.r - .5) * .7 - y * .35;
        a = smoothstep(.0, .5, d) * smoothstep(1., .82, y); if (a < .01) discard; float heiss = clamp(d * 1.15 - y * .3, 0., 1.); c = mix(vec3(.9, .1, .01), vec3(2.3, .62, .05), smoothstep(.1, .6, heiss)); c = mix(c, vec3(3.6, 1.75, .38), smoothstep(.62, 1., heiss)) * vTon.rgb; a *= vTon.a; }
      vec3 s = stauche(c); aus = vArt.x > .5 && vArt.x < 1.5 ? vec4(s * a, 0.) : vec4(s * a, a * (vArt.x > 2.5 ? .55 : 1.)); }`;

  // Glühwürmchen: wandern von selbst, die Grafikkarte kennt ihre Bahn
  const WURM = `precision highp float; in vec3 position; in vec4 ort; uniform mat4 viewMatrix, projectionMatrix; uniform float uUhr, uNacht; uniform vec4 uMass; out vec2 vP; out float vHell;
    void main() { float s = ort.w * 97.3, t = uUhr * (.35 + fract(s) * .3); vec3 p = ort.xyz + vec3(sin(t + s) + sin(t * 2.3 + s * 3.) * .4, sin(t * 1.7 + s * 5.) * .35, cos(t * .8 + s * 2.) + sin(t * 1.9 + s) * .4) * .085; float b = sin(uUhr * (.9 + fract(s * 3.) * .8) + s * 7.); vHell = smoothstep(.1, .8, b) * smoothstep(.55, .95, uNacht); vP = position.xy;
      vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.); float g = max(.0105 * projectionMatrix[1][1] / c.w, 2.6 * uMass.y); gl_Position = c + vec4(position.xy * vec2(uMass.x / uMass.y, 1.) * g * c.w, 0., 0.) * step(.01, vHell); }`;
  const WURMBILD = `${KOPF}uniform vec3 cameraPosition;${TIEFENPROBE} in vec2 vP; in float vHell; out vec4 aus; void main() { if (hinter() < 0.) discard; float r = length(vP), a = smoothstep(1., 0., r); a = a * a * .35 + smoothstep(.42, .1, r); aus = vec4(stauche(vec3(2.6, 3.4, .5)) * a * vHell, 0.); }`;
  // Falter: vier Arten mit gezeichneten Flügeln, Leib und Fühlern. Sie flattern, gleiten zwischendurch, legen sich in die Kurve und lassen sich auf ihrer Blüte nieder.
  // ort: Blüte und Saat, ton: Art, schwankt mit der Blüte, Feldnummer. teil: 0 rechter, 1 linker Flügel, 2 Leib, 3 Fühler. Sie gehören zum festen Bild, damit Kanten und Tiefenschärfe stimmen
  const FALTER = `precision highp float; precision highp int; precision highp sampler2D; in vec3 position, normal; in float teil; in vec4 ort, ton; uniform mat4 viewMatrix, projectionMatrix; uniform float uUhr, uNacht; uniform sampler2D uRausch, uFelder, uBelegt; uniform vec4 uInsel; out vec3 vWelt, vN; out vec2 vP; flat out vec3 vArt;
    ${WIND}
    vec3 weg(float t, float s) { return vec3(sin(t * .7 + s) + .5 * sin(t * 1.9 + s * 3.), .32 + .22 * sin(t * 2.7 + s * 5.) + .08 * sin(t * 7. + s), cos(t * .6 + s * 2.) + .5 * cos(t * 1.7 + s)) * vec3(.17, .16, .17); }
    void main() { float s = ort.w * 61.7, t = uUhr * .8 + s, x = position.x; int nr = int(ton.z + .5); float g = .021 * (1. - smoothstep(.15, .4, uNacht)) * (1. - texelFetch(uFelder, ivec2(nr & 15, nr >> 4), 0).g);
      float ruht = smoothstep(0., .3, sin(uUhr * .23 + s * 5.)) * (1. - smoothstep(.25, .75, textureLod(uBelegt, (ort.xz - uInsel.xy) / (2. * uInsel.z) + .5, 0.).r)), still = smoothstep(.85, 1., ruht);
      vec3 p = weg(t, s), v = weg(t + .06, s) - p, kurve = weg(t + .12, s) - p - v * 2.; vec2 d = normalize(v.xz * (1. - ruht) + vec2(cos(s * 3.), sin(s * 3.)) * .012 * ruht + 1e-5);
      vec3 vor = normalize(vec3(d.x, .3 - .2 * ruht, d.y)), re = vec3(d.y, 0., -d.x); re.y = -clamp(dot(kurve, re) * 300., -.6, .6) * (1. - ruht); vec3 ho = normalize(cross(vor, re)); re = cross(ho, vor);
      float takt = uUhr * 31. + s * 9., e = smoothstep(-.6, .1, sin(uUhr * 1.3 + s * 4.) + .5 * sin(uUhr * 2.9 + s) + ruht) * (1. - still), f = mix(mix(.32 + .05 * sin(uUhr * 11. + s), .28 + 1.05 * sin(takt), e), .2 + 1.1 * smoothstep(-.5, .9, sin(uUhr * 1.7 + s * 3.)), still);
      vec3 q; if (teil < 1.5) { float seite = 1. - 2. * teil, w = f - .32 * cos(takt) * e * x * x; q = (re * seite * cos(w) + ho * sin(w)) * x + vor * position.y; vN = ho * cos(w) - re * seite * sin(w); }
      else { q = re * x + vor * position.y + ho * position.z; vN = re * normal.x + vor * normal.y + ho * normal.z; }
      vP = position.xy; vArt = vec3(teil, ton.x, fract(s * 7.3)); vWelt = ort.xyz + p * (1. - ruht) + wind(ort.xyz, ton.y) * ruht + vec3(0., (.12 * ruht - .3 * sin(takt - .5) * e) * g, 0.) + q * g; gl_Position = projectionMatrix * viewMatrix * vec4(vWelt, 1.); }`;
  // Umriss der Flügel um ihre Wurzel, in Schattierer und Netz derselbe: vorn und hinten je eine Keule, am weitesten in Richtung mitte
  const keule = (w, mitte, vorn, hinten, e) => Math.max(0, Math.cos(Math.min(Math.abs(w - mitte) * (w > mitte ? vorn : hinten), 1.57))) ** e, umriss = (w) => Math.max(1.12 * keule(w, 0.62, 3.3, 1.55, 0.42), 0.84 * keule(w, -0.74, 1.6, 1.7, 0.36) * (1 + 0.03 * Math.cos(w * 17)));
  const FALTERBILD = `${KOPF}${WERTE}${LICHT}
    in vec3 vWelt, vN; in vec2 vP; flat in vec3 vArt; out vec4 aus;
    float keule(float w, float mitte, float vorn, float hinten, float e) { w -= mitte; return pow(max(cos(min(abs(w) * (w > 0. ? vorn : hinten), 1.57)), 0.), e); }
    float tupf(vec2 p, vec2 m, float r) { return smoothstep(r, r * .6, length(p - m)); }
    void main() { vec2 q = vP, ax = dFdx(vP), ay = dFdy(vP), m = q - vec2(0., .05); float px = sqrt(max(dot(ax, ax), dot(ay, ay))), r = length(m), w = atan(m.y, max(m.x, 1e-4));
      vec3 c, blick = normalize(cameraPosition - vWelt), n = normalize(vN); Flaeche f; f.rau = .6; f.metall = 0.; f.durch = 0.; f.ao = 1.; f.glut = 0.; f.flaum = .3; int art = int(vArt.y + .5);
      if (vArt.x < 1.5) { f.durch = .6; float saum, R1 = 1.12 * keule(w, .62, 3.3, 1.55, .42), R2 = .84 * keule(w, -.74, 1.6, 1.7, .36) * (1. + .03 * cos(w * 17.)), R = max(max(R1, R2), .02), rho = r / R; bool vorn = R1 > R2;
        if (art == 0) { c = vec3(.84, .70, .09) * (.8 + .25 * rho); c = mix(c, vec3(.85, .2, .01), tupf(q, vorn ? vec2(.46, .36) : vec2(.36, -.28), .06)); saum = 0.; } // Zitronenfalter
        else if (art == 1) { c = mix(vec3(.62, .60, .48), vec3(.82, .81, .75), smoothstep(.05, .4, r)); saum = vorn ? smoothstep(.72, .8, rho) * smoothstep(.22, .5, w) : 0.; if (vorn) saum = max(saum, max(tupf(q, vec2(.62, .3), .075), tupf(q, vec2(.56, .06), .065))); c = mix(c, vec3(.03, .027, .03), saum); } // Kohlweißling
        else if (art == 2) { c = mix(vec3(.16, .04, .01), vec3(.86, .17, .015), smoothstep(.12, vorn ? .3 : .52, r)); // Kleiner Fuchs
          if (vorn) { float k = smoothstep(.56, .68, w) * smoothstep(.2, .3, r), z = smoothstep(-.25, .25, sin(r * 25. - 1.2)); c = mix(c, mix(vec3(.85, .56, .16), vec3(.025, .015, .015), z), k); c = mix(c, vec3(.025, .015, .015), max(tupf(q, vec2(.6, .36), .06), max(tupf(q, vec2(.62, .16), .055), tupf(q, vec2(.38, .1), .1)))); }
          saum = smoothstep(.82, .87, rho); c = mix(c, vec3(.03, .018, .02), saum); c = mix(c, vec3(.10, .28, .8), smoothstep(.034, .018, length(vec2((rho - .91) * R, (fract(w * 6.5) - .5) / 6.5 * r)))); }
        else { c = mix(vec3(.05, .14, .62), vec3(.16, .36, .92), smoothstep(.1, .8, rho)); saum = smoothstep(.87, .92, rho); c = mix(c, vec3(.03, .03, .07), saum); c = mix(c, vec3(.75), smoothstep(.95, .97, rho)); } // Bläuling
        float ader = abs(fract(w * 5.2 + .5) - .5) / 5.2 * r; c *= 1. - .34 * smoothstep(px + .012, .004, ader) * smoothstep(.1, .3, r) * (1. - saum) * smoothstep(.09, .03, px); c *= mix(.6, 1., smoothstep(0., .07, abs(R1 - R2))) * (.86 + .28 * texture(uRausch, q * 1.7 + vArt.z).r);
        if (dot(n, blick) < 0.) { n = -n; c = mix(c, hell(c) * vec3(1.1, .95, .62), .5); } } // unten sind die Flügel matter
      else if (vArt.x < 2.5) c = mix(vec3(.035, .024, .018) * (1. + .5 * sin(q.y * 60.)), vec3(.13, .09, .055), smoothstep(-.08, .02, q.y) * smoothstep(.36, .3, q.y)) * (.7 + .6 * texture(uRausch, q * vec2(4., 1.6) + vArt.z).g);
      else c = vec3(.04, .028, .02);
      f.farbe = c; f.n = f.g = n; f.hoch = vWelt.y - texture(uGelaende, inselUv(vWelt.xz)).r; aus = beleuchte(f, vWelt); aus.rgb = stauche(aus.rgb); }`;
  /** Netz eines Falters, einen Flügel lang: zwei Fächer nach dem Umriss, ein Leib aus Ringen, zwei Fühler */
  const falternetz = () => {
    const p = [], no = [], te = [], i = [], punkt = (x, y, z, n, t) => { p.push(x, y, z); no.push(...n); te.push(t); return te.length - 1; };
    for (const t of [0, 1]) { let alt; for (let k = 0; k <= 30; k++) { const w = -1.42 + (k / 30) * 2.5, R = umriss(w), neu = [0.04, 0.55, 1].map((u) => punkt(Math.max(0, Math.cos(w)) * R * u, 0.05 + Math.sin(w) * R * u, 0, [0, 0, 1], t)); if (alt) for (const e of [0, 1]) i.push(alt[e], alt[e + 1], neu[e], alt[e + 1], neu[e + 1], neu[e]); alt = neu; } }
    const ei = (y, mitte, lang, dick) => dick * Math.sqrt(Math.max(0, 1 - ((y - mitte) / lang) ** 2)), N = 7, Y = [-0.61, -0.5, -0.3, -0.1, -0.02, 0.08, 0.2, 0.31, 0.36, 0.42, 0.485]; let alt;
    Y.forEach((y, k) => { const R = Math.max(ei(y, 0.16, 0.22, 0.095), ei(y, -0.25, 0.36, 0.06), ei(y, 0.41, 0.08, 0.07), 0.004), neu = []; for (let e = 0; e <= N; e++) { const w = (e / N) * Math.PI * 2, n = [Math.cos(w), k === 0 ? -1 : k === Y.length - 1 ? 1 : 0, Math.sin(w)]; neu.push(punkt(n[0] * R, y, n[2] * R, n, 2)); } if (alt) for (let e = 0; e < N; e++) i.push(alt[e], neu[e], alt[e + 1], alt[e + 1], neu[e], neu[e + 1]); alt = neu; });
    for (const v of [-1, 1]) { alt = null; for (const [u, R] of [[0, 0.012], [0.5, 0.01], [0.88, 0.01], [0.95, 0.028], [1, 0.012]]) { const neu = [0, 1, 2, 3].map((e) => { const w = (e / 3) * Math.PI * 2, n = [Math.cos(w), 0, Math.sin(w)]; return punkt(v * (0.02 + 0.25 * u) + n[0] * R, 0.45 + 0.56 * u, 0.02 + 0.26 * u + n[2] * R, n, 3); }); if (alt) for (let e = 0; e < 3; e++) i.push(alt[e], neu[e], alt[e + 1], alt[e + 1], neu[e], neu[e + 1]); alt = neu; } }
    const g = new T.InstancedBufferGeometry(); g.setIndex(i); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(no, 3)); g.setAttribute('teil', new T.Float32BufferAttribute(te, 1)); return g;
  };

  class Luft {
    constructor(welt, brett, insel) {
      const u = welt.bild.wasser.material.uniforms, g = VIERECK(), at = (n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute(n, a); return a; }; this.welt = welt; this.ort = at('ort'); this.ton = at('ton'); this.art = at('art'); g.instanceCount = 0;
      const stoff = (ecke, bild, mehr) => { const s = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: ecke, fragmentShader: bild, uniforms: { ...w, uTiefe: u.uTiefe, uMass: u.uMass, uZurueck: u.uZurueck }, ...mischung, ...mehr }); s.userData.ultra = true; return s; };
      const netz = (geo, s, ordnung) => { const m = new T.Mesh(geo, s); m.frustumCulled = false; m.layers.set(4); m.renderOrder = ordnung; insel.add(m); return m; };
      this.netz = netz(g, stoff(ECKE, BILD), 3); this.teile = []; this.funkenZeit = 0; this.reihe = [];
      // Glühwürmchen und Falter auf Wiesen, im Hain und am Bach
      const r = zufall(91), wo = [], fa = [], ft = [], { gel, art } = welt;
      for (const f of welt.land) { const a = art(f.i); if (a === 'wiese' || a === 'hain' || a === 'grube') { const n = { wiese: 26, hain: 30, grube: 8 }[a]; for (let i = 0; i < n; i++) { const x = f.x + (r() * 2 - 1) * 0.7, z = f.y + (r() * 2 - 1) * 0.68; wo.push(x, gel.hoehe(x, z) + 0.05 + r() * 0.22, z, r()); } } }
      // Jeder Falter hat seine Blüte, die er immer wieder anfliegt
      const blueten = new Map(), z = zufall(242); for (const m of insel.children) if (/^(rosa|weiss|gelb|blau)$/.test(m.name)) {
        const P = m.geometry.attributes.position, { ort, art: wie } = m.geometry.attributes; let o = 0; for (let i = 0; i < P.count; i++) if (P.getY(i) > P.getY(o)) o = i;
        let n = 0, kx = 0, kz = 0; for (let i = 0; i < P.count; i++) if (P.getY(i) > P.getY(o) - 0.004 && Math.hypot(P.getX(i) - P.getX(o), P.getZ(i) - P.getZ(o)) < 0.024) { n++; kx += P.getX(i); kz += P.getZ(i); }
        for (let i = 0; i < ort.count; i++) { const c = Math.cos(wie.getX(i)), s = Math.sin(wie.getX(i)), g = ort.getW(i), nr = wie.getZ(i), x = (kx / n) * g, y = (kz / n) * g; if (!blueten.has(nr)) blueten.set(nr, []); blueten.get(nr).push([ort.getX(i) + x * c + y * s, ort.getY(i) + P.getY(o) * g, ort.getZ(i) + y * c - x * s, g]); }
      }
      for (const f of welt.land) {
        const nr = gel.nr(f), l = blueten.get(nr) || [], da = []; for (let i = 0; i < 40 && da.length < ({ wiese: 7, hain: 2 }[art(f.i)] || 0) && l.length; i++) { const b = l[Math.floor(z() * l.length)]; if (da.every((q) => Math.hypot(q[0] - b[0], q[2] - b[2]) > 0.13)) { da.push(b); fa.push(b[0], b[1], b[2], z()); ft.push(Math.floor(z() * 4), 0.055 * b[3], nr, 0); } }
      }
      if (wo.length) { const q = VIERECK(); q.setAttribute('ort', new T.InstancedBufferAttribute(new Float32Array(wo), 4)); q.instanceCount = wo.length / 4; this.wuermer = netz(q, stoff(WURM, WURMBILD), 4); }
      if (fa.length) {
        const q = falternetz(), s = new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, toneMapped: false, vertexShader: FALTER, fragmentShader: FALTERBILD, uniforms: { ...w } }); s.userData.ultra = true;
        q.setAttribute('ort', new T.InstancedBufferAttribute(new Float32Array(fa), 4)); q.setAttribute('ton', new T.InstancedBufferAttribute(new Float32Array(ft), 4)); q.instanceCount = fa.length / 4; this.falter = netz(q, s, 0); this.falter.layers.set(0);
      }
      this.v = new T.Vector3(); void brett;
    }
    /** ein Teilchen mit eigener Flugbahn: { x, y, z, vx, vy, vz, zug, bremse, dauer, gross, waechst, art, ton: [r,g,b], a } */
    wirf(t) { if (this.teile.length < 420) this.teile.push({ t: 0, vx: 0, vy: 0, vz: 0, zug: 0, bremse: 0, waechst: 0, a: 1, saat: Math.random(), ...t }); }
    laufe(b, dt) {
      const { welt: we, teile, reihe, v } = this, r = Math.random, nacht = w.uNacht.value; reihe.length = 0;
      const dazu = (x, y, z, g, c, a, art, u, saat) => reihe.push([x, y, z, g, c[0], c[1], c[2], a, art, u, saat, (saat * 7.31) % 1]);
      // Lagerfeuer der Distelbande
      const n = b.nebelEl; if (n?.visible && U.feuerstelle) {
        const s = n.scale.x, x = n.position.x + U.feuerstelle[0], z = n.position.z + U.feuerstelle[1], y = n.position.y + 0.03 * s; for (let i = 0; i < 4; i++) dazu(x + Math.sin(i * 2.1) * 0.014, y, z + Math.cos(i * 2.1) * 0.012 + 0.004 * i, (0.062 + (i % 2) * 0.018) * s, [1, 1, 1], 1, 3, 0, i * 0.23 + 0.1);
        this.funkenZeit -= dt; if (this.funkenZeit < 0 && dt > 0) { this.funkenZeit = 0.09 + r() * 0.16; this.wirf({ x: x + (r() - 0.5) * 0.05, y: y + 0.05, z: z + (r() - 0.5) * 0.05, vx: 0.03 + (r() - 0.5) * 0.09, vy: 0.22 + r() * 0.2, vz: (r() - 0.5) * 0.09, zug: 0.05, dauer: 0.9 + r() * 1.3, gross: 0.0052 + r() * 0.003, art: 1, ton: [9, 3.2, 0.6] }); }
        if (dt > 0 && r() < dt * 3.2) this.wirf({ x, y: y + 0.13, z, vx: 0.05, vy: 0.17, dauer: 2.6, gross: 0.045, waechst: 0.075, art: 0, ton: [0.2, 0.19, 0.18], a: 0.42 });
      }
      // Fackeln am Stadttor
      if (U.fackeln && nacht > 0.02) for (const f of we.fackeln || []) dazu(f[0], f[1], f[2], 0.017, [1, 1, 1], stufe(0.02, 0.3, nacht), 3, 0, f[3]);
      // Ziegelöfen rauchen, solange das Feld nicht geplündert ist
      if (dt > 0) for (const o of we.oefen) { o.uhr = (o.uhr ?? r()) - dt; if (o.uhr < 0 && !(o.raub > 0.5)) { o.uhr = 0.3 + r() * 0.12; this.wirf({ x: o.x, y: o.y, z: o.z, vx: 0.07 + r() * 0.02, vy: 0.2, vz: 0.015, dauer: 2.8, gross: 0.042, waechst: 0.075, art: 0, ton: [0.34, 0.31, 0.29], a: 0.5 }); } }
      // Wal: Fontäne und Wellen, solange er oben ist
      const wal = b.wal; if (wal?.visible && dt > 0) {
        const { kipp, blas } = wal.userData; kipp.localToWorld(v.set(-0.1, 0.267, 0)); if (blas.visible && v.y > -0.05) for (let i = 0, k = Math.ceil(dt * 170); i < k; i++) { const a = r() * 6.283, q = r() * 0.09; this.wirf({ x: v.x, y: v.y, z: v.z, vx: Math.cos(a) * q + 0.04, vy: (0.55 + r() * 0.5) * (0.5 + blas.scale.y * 0.5), vz: Math.sin(a) * q, zug: -1.05, dauer: 0.8 + r() * 0.5, gross: 0.012 + r() * 0.012, waechst: 0.022, art: 2, ton: [0.92, 0.97, 1], a: 0.42 }); }
        const hoch = kipp.position.y; if (hoch > -0.35 && r() < dt * 14) we.bild.see.tropfe(wal.position.x + (r() - 0.5) * 0.35, wal.position.z + (r() - 0.5) * 0.22, 0.11, 0.004, 0.32);
      }
      // Kogge: Bugwelle und Kielwasser
      const sch = b.schiff; if (sch && dt > 0) { const ru = sch.userData.rumpf || sch, p = [[-0.44, 0.0, 0.05, 0.006, 0.62], [0.46, 0.05, 0.05, -0.003, 0.7], [0.46, -0.05, 0.05, -0.003, 0.7], [-0.2, 0.15, 0.035, 0.0025, 0.42], [-0.2, -0.15, 0.035, 0.0025, 0.42]]; for (const [x, z, R, h, s] of p) { ru.localToWorld(v.set(x, 0, z)); we.bild.see.tropfe(v.x, v.z, R, h * Math.min(1, dt * 60), s); } }
      // eigene Teilchen
      for (let i = teile.length - 1; i >= 0; i--) { const t = teile[i]; t.t += dt; if (t.t >= t.dauer || (t.art === 2 && t.y < -0.05)) { if (t.art === 2 && r() < 0.12) we.bild.see.tropfe(t.x, t.z, 0.04, 0.004, 0.25); teile.splice(i, 1); continue; } t.vy += t.zug * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; const u = t.t / t.dauer; dazu(t.x, t.y, t.z, t.gross + t.waechst * u, t.art === 1 ? t.ton.map((c) => c * (1 - u * u)) : t.ton, t.a * Math.min(1, u * 9) * Math.min(1, (1 - u) * 2.4), t.art, u, t.saat); }
      // Rauch der Schornsteine und Staub beim Bauen kommen vom Brett
      for (const k of b.wolken?.liste || []) { const u = k.t / k.dauer, f = k.farbe; k.saat ??= r(); dazu(k.x, k.y, k.z, k.gross * (0.75 + u * 1.45), [f.r, f.g, f.b], 0.62 * Math.min(1, u * 8) * Math.min(1, (1 - u) * 1.9), 0, u, k.saat); }
      // von hinten nach vorn
      const m = b.kam.matrixWorldInverse.elements, tief = (q) => m[2] * q[0] + m[6] * q[1] + m[10] * q[2]; reihe.sort((p, q) => tief(p) - tief(q)); const k = Math.min(MAX, reihe.length), { ort, ton, art } = this;
      for (let i = 0; i < k; i++) { const q = reihe[i], j = i * 4; for (let c = 0; c < 4; c++) { ort.array[j + c] = q[c]; ton.array[j + c] = q[4 + c]; art.array[j + c] = q[8 + c]; } }
      for (const a of [ort, ton, art]) { a.updateRange.offset = 0; a.updateRange.count = k * 4; a.needsUpdate = k > 0; } this.netz.geometry.instanceCount = k; this.netz.visible = k > 0;
      if (this.wuermer) this.wuermer.visible = nacht > 0.5; if (this.falter) this.falter.visible = nacht < 0.45; void klemme; void H;
    }
    raeume() { for (const m of [this.netz, this.wuermer, this.falter]) if (m) { m.geometry.dispose(); m.material.dispose(); } }
  }
  /** Fackeln am Stadttor, im Maß des Modells */
  U.fackeln = [[-0.0385, 0.127, 0.29], [0.0385, 0.127, 0.29]];
  U.Luft = Luft;
})();
