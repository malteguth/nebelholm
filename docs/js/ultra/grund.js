/* Nebelholm – Grafikstufe „Ultra“, Teil 1: gemeinsame Werte, Rauschen und Materialkacheln.
   Die Dateien in js/ultra/ lädt brett3d.js erst, wenn jemand „Ultra“ wählt. Alles entsteht im Gerät:
   Die Kacheln für Holz, Stein, Erde und so weiter rechnet die Grafikkarte beim ersten Aufbau aus Rauschen. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D;
  if (!T || !B) return;
  const U = (B.ultra = {});
  /** Feinheit der Zwischenschritte. Für schnelle Prüfläufe lässt sie sich vor dem Laden über NHULTRA senken */
  // Handys und Tablets bekommen dieselbe Welt mit kleineren Karten und lichterem Grün, sonst reicht dort der Speicher nicht
  U.guete = { ...(matchMedia('(pointer: coarse)').matches ? { schatten: 2048, karten: 768, kacheln: 256, gitter: 380, wasser: 200, richtungen: 20, dichte: 0.45 } : { schatten: 4096, karten: 1024, kacheln: 512, gitter: 560, wasser: 300, richtungen: 40, dichte: 1 }), ...globalThis.NHULTRA };
  U.melde = (was) => { if (U.guete.laut) console.log('# ' + Math.round(performance.now()) + ' ' + was); };

  /* ---------- Werte, die sich alle Stoffe teilen ---------- */
  const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const w = {
    uUhr: { value: 0 }, uNacht: { value: 0 }, uLampe: { value: 0 },
    uRichtung: { value: v3(0.4, 0.8, 0.3).normalize() }, uLicht: { value: v3(3, 2.8, 2.4) },
    uSH: { value: Array.from({ length: 9 }, () => v3()) },
    uZenit: { value: v3(0.3, 0.5, 0.9) }, uHorizont: { value: v3(0.8, 0.9, 1) }, uGrund: { value: v3(0.1, 0.2, 0.2) }, uGlut: { value: v3(1, 0.8, 0.5) },
    uSchatten: { value: null }, uSchattenTiefe: { value: null }, uSchattenMatrix: { value: new T.Matrix4() }, uSchattenMass: { value: new T.Vector4(1 / 4096, 0.003, 0.01, 1) },
    uKacheln: { value: null }, uRausch: { value: null },
    uInsel: { value: new T.Vector4(0, 0, 8, 1) }, uGelaende: { value: null }, uHoehen: { value: null }, uLampen: { value: null }, uBodenfarbe: { value: null }, uFelder: { value: null }, uBelegt: { value: null },
    uKaustik: { value: null }, uWellen: { value: null }, uKraeusel: { value: null },
    uMeer: { value: new T.Vector4(-0.06, 0, 0, 0) }, uSchluck: { value: v3(5.2, 1.05, 0.8) }, uTruebe: { value: v3(0.02, 0.2, 0.25) },
    uDunst: { value: new T.Vector4(0.6, 0.8, 0.9, 0.004) },
  };

  /* ---------- Bausteine für alle Schattierer ---------- */
  const KOPF = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;
    #define PI 3.14159265359
    float hell(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
    vec3 linear3(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    float h11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
    float h12(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
    vec2 h22(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
    // Vor der Kantenglättung gestaucht, damit einzelne grelle Punkte keine Treppen ziehen
    vec3 stauche(vec3 c) { c = clamp(c, 0., 6e4); return c / (1. + hell(c)); }
    vec3 dehne(vec3 c) { return c / max(1. - hell(c), .004); }`;

  /* ---------- Vollbild-Durchgänge ---------- */
  const dreieck = new T.BufferGeometry(); dreieck.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const flaeche = new T.Mesh(dreieck), buehne = new T.Scene(), auge = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  flaeche.frustumCulled = false; buehne.add(flaeche); buehne.matrixWorldAutoUpdate = false;
  const VOLL = 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
  /** Stoff für einen Vollbild-Durchgang. uniforms werden mit den gemeinsamen Werten verbunden */
  const durchgang = (fragment, uniforms = {}, mehr = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VOLL, fragmentShader: KOPF + '\nin vec2 vUv;\n' + fragment, uniforms: { ...w, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...mehr });
  const male = (r, stoff, ziel, ebene) => {
    flaeche.material = stoff; r.setRenderTarget(ziel || null, ebene || 0); r.render(buehne, auge);
  };
  const ziel = (b, h, mehr = {}) => new T.WebGLRenderTarget(b, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...mehr });

  /* ---------- Materialkacheln ---------- */
  // Rot: Helligkeit (0,5 = unverändert), Grün und Blau: Neigung, Alpha: Rauheit (0,5 = unverändert)
  const LAGEN = ['glatt', 'holz', 'rinde', 'mauer', 'putz', 'ziegel', 'metall', 'tuch', 'stroh', 'fell', 'fels', 'gras', 'waldboden', 'lehm', 'acker', 'sand', 'duene', 'weg', 'kies', 'schaum', 'pflaster', 'wolle', 'blatt', 'heide'];
  const NR = Object.fromEntries(LAGEN.map((n, i) => [n, i]));
  const KACHEL = `
    uniform float uLage, uSchritt; out vec4 aus;
    float saat = 0.;
    float n2(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
      #define W(o) h12(mod(i + o, per) + saat)
      return mix(mix(W(vec2(0, 0)), W(vec2(1, 0)), u.x), mix(W(vec2(0, 1)), W(vec2(1, 1)), u.x), u.y); }
    float fbm(vec2 p, vec2 per, int o) { float s = 0., a = .5, g = 0.; for (int i = 0; i < o; i++) { s += a * n2(p, per); g += a; p *= 2.; per *= 2.; a *= .5; } return s / g; }
    float grat(vec2 p, vec2 per, int o) { float s = 0., a = .5, g = 0.; for (int i = 0; i < o; i++) { float n = 1. - abs(n2(p, per) * 2. - 1.); s += a * n * n; g += a; p *= 2.; per *= 2.; a *= .5; } return s / g; }
    vec4 zellen(vec2 p, vec2 per, float streu) { // Abstand zum nächsten und zweitnächsten Punkt, Zufallszahl, Richtung
      vec2 i = floor(p), f = fract(p), best = vec2(0.); float a = 9., b = 9., id = 0.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), c = mod(i + o, per), q = o + .5 + (h22(c + saat) - .5) * streu - f; float d = dot(q, q);
        if (d < a) { b = a; a = d; id = h12(c + 7.7 + saat); best = q; } else if (d < b) b = d; }
      return vec4(sqrt(a), sqrt(b), id, atan(best.y, best.x)); }
    float fuge(vec2 p, vec2 per, float streu) { // Abstand zur Zellgrenze
      vec2 i = floor(p), f = fract(p), mg = vec2(0.), mr = vec2(0.); float md = 9.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + .5 + (h22(mod(i + g, per) + saat) - .5) * streu - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
      md = 9.;
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y), r = g + .5 + (h22(mod(i + g, per) + saat) - .5) * streu - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); }
      return md; }
    // lauter kurze Striche: Nadeln, Halme, Fasern
    float striche(vec2 p, vec2 per, float lang, float dick, float drall, out float wer) {
      vec2 i = floor(p), f = fract(p); float h = 0.; wer = .5;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) for (int k = 0; k < 2; k++) {
        vec2 o = vec2(x, y), c = mod(i + o, per) + float(k) * 31.7 + saat; vec2 z = h22(c); float a = (h12(c + 3.3) - .5) * drall; vec2 q = f - o - z; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
        float d = max(abs(q.x) / lang, abs(q.y) / dick), t = h12(c + 9.1), g = (1. - smoothstep(.6, 1., d)) * (.4 + .6 * t); if (g > h) { h = g; wer = t; } }
      return h; }
    // liefert Höhe (0 bis 1), dazu Helligkeit und Rauheit
    float hoehe(vec2 u, out float ton, out float rau) {
      ton = .5; rau = .5; int l = int(uLage + .5); saat = uLage * 17.; float h = .5, z;
      if (l == 1) { // Holz, Maserung entlang x
        float y = u.y + (fbm(u * vec2(2., 5.), vec2(2., 5.), 3) - .5) * .06; float g = fbm(vec2(u.x * 3., y * 34.), vec2(3., 34.), 3), f = n2(vec2(u.x * 9., u.y * 190.), vec2(9., 190.)), k = smoothstep(.8, .97, n2(vec2(u.x * 5., u.y * 70.), vec2(5., 70.)));
        float ring = .5 + .5 * sin((y * 9. + g * 1.4) * 6.2831853); h = .55 + (g - .5) * .5 + (f - .5) * .22 - k * .45 + (ring - .5) * .16; ton = .5 + (g - .5) * .5 + (f - .5) * .16 - k * .26 + (ring - .5) * .14; rau = .5 + (g - .5) * .2; }
      else if (l == 2) { // Rinde, Schuppen entlang y
        vec2 q = vec2(u.x * 8., u.y * 5.) + (vec2(fbm(u * 6., vec2(6.), 3), fbm(u * 6. + 9., vec2(6.), 3)) - .5) * 1.1; float f = fuge(q, vec2(8., 5.), .95); h = smoothstep(0., .3, f) * .75 + fbm(u * vec2(40., 14.), vec2(40., 14.), 3) * .35; ton = .28 + h * .3; rau = .6; }
      else if (l == 3) { // Mauerwerk mit unregelmäßigen Steinen
        float rei = 8., y = u.y * rei, r = floor(y), v = h11(r + 3.) * .7, br = 5. + floor(h11(r + 11.) * 2.); vec2 q = vec2(u.x * br + v + (fbm(u * 8., vec2(8.), 2) - .5) * .12, y + (fbm(u * 7. + 3., vec2(7.), 2) - .5) * .16); vec2 c = vec2(mod(floor(q.x), br), mod(floor(q.y), rei)); vec2 f = fract(q); float b = br / rei;
        float d = min(min(f.x, 1. - f.x) / b, min(f.y, 1. - f.y)); float st = smoothstep(.03, .16, d); z = h12(c + 5.); float o = fbm(u * 26., vec2(26.), 4); h = st * (.62 + z * .2) + (o - .5) * .3 * (.5 + st * .5) + .06; ton = mix(.34, .4 + z * .2, st) + (o - .5) * .22; rau = .56; }
      else if (l == 4) { float a = fbm(u * 5., vec2(5.), 4), b = fbm(u * vec2(22., 34.), vec2(22., 34.), 3), r = smoothstep(.012, .0, fuge(u * 3. + (a - .5) * .5, vec2(3.), .9)) * smoothstep(.5, .7, a); h = .5 + (a - .5) * .5 + (b - .5) * .3 - r * .3; ton = .5 + (a - .5) * .16 + (b - .5) * .07 - r * .12; rau = .56; }
      else if (l == 5) { float a = fbm(u * vec2(6., 9.), vec2(6., 9.), 4), b = n2(u * 90., vec2(90.)); h = .5 + (a - .5) * .5 + (b - .5) * .12; ton = .5 + (a - .5) * .34 - smoothstep(.62, .8, n2(u * vec2(14., 5.), vec2(14., 5.))) * .1; rau = .5 + (a - .5) * .3; }
      else if (l == 6) { vec4 c = zellen(u * 11., vec2(11.), .9); float s = n2(u * vec2(12., 220.), vec2(12., 220.)); h = .45 + c.x * .35 + (s - .5) * .06; ton = .5 + (fbm(u * 5., vec2(5.), 3) - .5) * .2; rau = .5 + (fbm(u * 7., vec2(7.), 3) - .5) * .5; }
      else if (l == 7) { vec2 q = u * 46.; float a = sin(q.x * PI), b = sin(q.y * PI), s = mod(floor(q.x) + floor(q.y), 2.); h = .5 + (s > .5 ? abs(a) : abs(b)) * .35 + (fbm(u * 8., vec2(8.), 3) - .5) * .3; ton = .46 + (h - .5) * .18 + (fbm(u * 6., vec2(6.), 3) - .5) * .12; rau = .6; }
      else if (l == 8) { float t; h = striche(u * vec2(7., 40.), vec2(7., 40.), 1.0, .42, .16, t); float t2, h2 = striche(u * vec2(9., 52.) + 5., vec2(9., 52.), .9, .4, .2, t2); if (h2 > h) { h = h2; t = t2; } ton = .3 + h * .16 + t * .18; rau = .55; }
      else if (l == 9) { float t; h = striche(u * vec2(12., 60.), vec2(12., 60.), .9, .5, .35, t); ton = .38 + h * .12 + t * .1 + (fbm(u * 4., vec2(4.), 3) - .5) * .16; rau = .52; }
      else if (l == 10) { vec2 q = u * 4. + (vec2(fbm(u * 5., vec2(5.), 4), fbm(u * 5. + 7., vec2(5.), 4)) - .5) * 1.2; vec4 c = zellen(q, vec2(4.), 1.); float f = fuge(q, vec2(4.), 1.), o = grat(u * 7., vec2(7.), 5); h = c.z * .35 + smoothstep(0., .1, f) * .22 + o * .42; ton = .36 + o * .16 + c.z * .1 + smoothstep(0., .05, f) * .06; rau = .55; }
      else if (l == 11) { float t, a = striche(u * vec2(22.), vec2(22.), .75, .1, 6.3, t); float b = fbm(u * 7., vec2(7.), 4); vec4 c = zellen(u * 16., vec2(16.), 1.); h = a * .45 + (1. - c.x) * .3 + b * .25; ton = .32 + a * (.08 + t * .16) + b * .16; rau = .56; }
      else if (l == 12) { float t, a = striche(u * vec2(26.), vec2(26.), .8, .055, 6.3, t), t2, a2 = striche(u * vec2(20.) + 3., vec2(20.), .8, .05, 6.3, t2); a = max(a, a2 * .8); float b = fbm(u * 5., vec2(5.), 5), m = smoothstep(.52, .66, fbm(u * 3. + 4., vec2(3.), 3)); h = b * .4 + a * .35 + m * (.25 + n2(u * 60., vec2(60.)) * .2); ton = .3 + b * .14 + a * (.05 + t * .2) - m * .02; rau = .58; }
      else if (l == 13) { vec2 q = u * 5. + (vec2(fbm(u * 6., vec2(6.), 3), fbm(u * 6. + 3., vec2(6.), 3)) - .5) * .7; float f = fuge(q, vec2(5.), .95), f2 = fuge(u * 13. + (fbm(u * 9., vec2(9.), 2) - .5) * .5, vec2(13.), .9), o = fbm(u * 18., vec2(18.), 4); h = smoothstep(0., .09, f) * .55 + smoothstep(0., .07, f2) * .16 + o * .3; ton = .28 + smoothstep(0., .06, f) * .16 + o * .16; rau = .5 + (o - .5) * .4; }
      else if (l == 14) { vec4 c = zellen(u * 11. + (fbm(u * 8., vec2(8.), 2) - .5), vec2(11.), 1.), d = zellen(u * 27., vec2(27.), 1.); float o = fbm(u * 14., vec2(14.), 4); h = (1. - c.x) * .45 * (.5 + c.z * .5) + (1. - d.x) * .2 + o * .35; ton = .3 + h * .3; rau = .6; }
      else if (l == 15) { float a = fbm(u * 6., vec2(6.), 4), g = n2(u * 170., vec2(170.)), g2 = n2(u * 90. + 5., vec2(90.)), w2 = sin((u.y * 9. + (fbm(u * 3., vec2(3.), 3) - .5) * 2.4) * 6.2831853) * .5 + .5; h = .4 + (a - .5) * .4 + (g - .5) * .16 + (g2 - .5) * .12 + w2 * w2 * .1; ton = .48 + (a - .5) * .12 + (g - .5) * .16 + (g2 - .5) * .08; rau = .56; }
      else if (l == 16) { float v = (fbm(u * 3., vec2(3.), 2) - .5) * 1.7 + (n2(u * 9., vec2(9.)) - .5) * .22, p = fract(u.y * 12. + v), r = p < .72 ? smoothstep(0., .72, p) : 1. - smoothstep(.72, 1., p); float g = n2(u * 180., vec2(180.)); h = r * .62 + (g - .5) * .14 + .14; ton = .42 + r * .12 + (g - .5) * .12; rau = .56; }
      else if (l == 17) { float o = fbm(u * 8., vec2(8.), 5); vec4 c = zellen(u * 17., vec2(17.), 1.); float gr = .16 + c.z * .26, k = step(.45, c.z) * smoothstep(gr, gr * .45, c.x); vec4 d = zellen(u * 41., vec2(41.), 1.); float k2 = step(.5, d.z) * smoothstep(.4, .2, d.x); h = o * .4 + k * .5 + k2 * .16; ton = .36 + o * .2 + k * (.04 + fract(c.z * 7.) * .16) + k2 * .06; rau = .58 - k * .1; }
      else if (l == 18) { vec4 c = zellen(u * 9., vec2(9.), 1.); float f = fuge(u * 9., vec2(9.), 1.), o = fbm(u * 30., vec2(30.), 3), d2 = fuge(u * 23., vec2(23.), 1.); float k = smoothstep(0., .26, f); h = k * (.55 + c.z * .3) + (1. - k) * smoothstep(0., .2, d2) * .3 + (o - .5) * .14; ton = .24 + k * (.12 + fract(c.z * 5.) * .24) + (o - .5) * .14; rau = .5; }
      else if (l == 19) { vec2 q = u + (vec2(fbm(u * 4., vec2(4.), 3), fbm(u * 4. + 6., vec2(4.), 3)) - .5) * .18; float a = fuge(q * 7., vec2(7.), 1.), b = fuge(q * 17. + 3., vec2(17.), 1.), c = fuge(q * 37. + 1., vec2(37.), 1.); h = smoothstep(.16, .0, a) * .62 + smoothstep(.2, 0., b) * .46 + smoothstep(.26, 0., c) * .28; ton = clamp(h, 0., 1.); rau = fbm(u * 6., vec2(6.), 4); }
      else if (l == 20) { float rei = 9., r = floor(u.y * rei); vec2 q = vec2(u.x * 9. + mod(r, 2.) * .5 + (h11(r) - .5) * .3, u.y * rei) + (vec2(n2(u * 9., vec2(9.)), n2(u * 9. + 4., vec2(9.))) - .5) * .3; vec2 f = abs(fract(q) - .5); float d = length(max(f - .22, 0.)); float k = smoothstep(.3, .1, d); z = h12(vec2(mod(floor(q.x), 9.), mod(floor(q.y), rei))); float o = fbm(u * 24., vec2(24.), 3); h = k * (.6 + z * .16) + (o - .5) * .2 + .1; ton = .28 + k * (.14 + z * .16) + (o - .5) * .12; rau = .54 - k * .08; }
      else if (l == 21) { vec4 c = zellen(u * 9. + (fbm(u * 7., vec2(7.), 2) - .5) * .8, vec2(9.), 1.), d = zellen(u * 21., vec2(21.), 1.); float sp = .5 + .5 * sin(c.x * 15. - c.w * 2. + c.z * 6.); h = (1. - c.x) * .5 + sp * .2 + (1. - d.x) * .24; ton = .38 + h * .16; rau = .62; }
      else if (l == 22) { float m = abs(u.y - .5), ad = abs(fract(u.x * 7. + m * 3.) - .5); h = .5 + smoothstep(.03, 0., m) * .3 + smoothstep(.1, 0., ad) * .16; ton = .5 + smoothstep(.02, 0., m) * .1 + (fbm(u * 5., vec2(5.), 3) - .5) * .2; rau = .45; }
      else if (l == 23) { vec4 c = zellen(u * 24., vec2(24.), 1.), d = zellen(u * 11., vec2(11.), 1.); float b = fbm(u * 6., vec2(6.), 4); h = (1. - c.x) * .4 + (1. - d.x) * .3 + b * .3; ton = .28 + (1. - c.x) * .14 + c.z * .14 + b * .12; rau = .58; }
      return h; }
    void main() { float t, r, a, b, e = uSchritt; float h = hoehe(vUv, t, r), hx = hoehe(fract(vUv + vec2(e, 0.)), a, b), hy = hoehe(fract(vUv + vec2(0., e)), a, b);
      vec2 n = clamp(vec2(h - hx, h - hy) / e * .024, -1., 1.); if (int(uLage + .5) == 19) aus = vec4(t, h, r, 1.); else aus = vec4(t, n * .5 + .5, r); }`;
  /** Wie steil die Neigung der Kachel gemeint ist, je Lage */
  const RAUSCH = `out vec4 aus;
    float n2(vec2 p, float per, float s) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
      #define W(o) h12(mod(i + o, per) + s)
      return mix(mix(W(vec2(0, 0)), W(vec2(1, 0)), u.x), mix(W(vec2(0, 1)), W(vec2(1, 1)), u.x), u.y); }
    float f(vec2 p, float per, float s) { float a = .5, r = 0., g = 0.; for (int i = 0; i < 5; i++) { r += a * n2(p * per, per, s); g += a; per *= 2.; a *= .55; s += 5.; } return clamp((r / g - .5) * 1.7 + .5, 0., 1.); }
    void main() { aus = vec4(f(vUv, 4., 1.), f(vUv, 4., 40.), f(vUv, 8., 80.), f(vUv, 16., 120.)); }`;

  const kachelBau = (r, g = 512) => {
    const gl = r.getContext(), feld = new T.WebGLArrayRenderTarget(g, g, LAGEN.length);
    Object.assign(feld.texture, { format: T.RGBAFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: false });
    feld.depthBuffer = false;
    const s = durchgang(KACHEL, { uLage: { value: 0 }, uSchritt: { value: 1 / 512 } });
    LAGEN.forEach((_, i) => { s.uniforms.uLage.value = i; male(r, s, feld, i); });
    // three r147 kennt für solche Stapel keine Verkleinerungsstufen, deshalb von Hand
    const t = r.properties.get(feld.texture).__webglTexture, anis = r.extensions.get('EXT_texture_filter_anisotropic');
    r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (anis) gl.texParameterf(gl.TEXTURE_2D_ARRAY, anis.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, r.capabilities.getMaxAnisotropy()));
    r.state.unbindTexture(); s.dispose();
    w.uKacheln.value = feld.texture; U.kachelZiel = feld;
    const ra = ziel(256, 256, { type: T.UnsignedByteType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }), rs = durchgang(RAUSCH);
    male(r, rs, ra); rs.dispose(); w.uRausch.value = ra.texture; U.rauschZiel = ra;
    r.setRenderTarget(null);
  };

  Object.assign(U, { werte: w, KOPF, durchgang, male, ziel, LAGEN, NR, kachelBau, v3 });
})();
