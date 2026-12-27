/* Nebelholm – Grafikstufe „Ultra“, Teil 3: Licht und Stoffe.
   Ein Schattierer für alles: Sonne oder Mond mit weichen Schatten, deren Rand mit dem Abstand wächst, Himmelslicht,
   farbiges Licht vom Boden, Fensterlicht bei Nacht, durchscheinende Blätter und Halme, Metall, nasser Sand und Wasser über dem Meeresgrund. */
(() => {
  const T = globalThis.THREE, U = globalThis.NH3D?.ultra;
  if (!U) return;
  const { werte: w, KOPF } = U;
  /** Punkte gleichmäßig auf einer Scheibe. zuerst: welche am Anfang stehen sollen */
  const scheibe = (n, zuerst = []) => [...new Set([...zuerst, ...Array(n).keys()])].map((i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.39996323; return `vec2(${(r * Math.cos(a)).toFixed(4)}, ${(r * Math.sin(a)).toFixed(4)})`; }).join(', ');

  const WERTE = `uniform float uUhr, uNacht, uLampe; uniform vec3 uRichtung, uLicht, uSH[9], uZenit, uHorizont, uGrund, uGlut;
    uniform sampler2DShadow uSchatten; uniform sampler2D uSchattenTiefe; uniform mat4 uSchattenMatrix; uniform vec4 uSchattenMass;
    uniform sampler2DArray uKacheln; uniform sampler2D uRausch, uGelaende, uHoehen, uLampen, uBodenfarbe, uFelder, uKaustik;
    uniform vec4 uInsel, uMeer, uDunst; uniform vec3 uSchluck, uTruebe; uniform vec3 cameraPosition;`;

  /** Wind: Böen ziehen als Feld über die Insel, dazu ein leichtes Zittern */
  const WIND = `vec3 wind(vec3 p, float g) {
      float b = texture(uRausch, p.xz * .055 - uUhr * vec2(.03, .016)).r; b *= b;
      float z = sin(uUhr * 2.1 + p.x * 4.3 + p.z * 3.1) * .6 + sin(uUhr * 4.7 + p.x * 11. - p.z * 8.) * .3;
      float s = g * (b * 1.9 + .12 + z * (.18 + b * .5)); return vec3(s * .88, -s * s * 1.6, s * .47); }`;

  /** Himmel aus einer Formel: für Spiegelungen, je rauer desto verwaschener */
  const HIMMEL = `vec3 himmel(vec3 r, float rau) {
      float h = r.y, u = rau * .55 + .02; vec3 c = mix(uHorizont, uZenit, pow(clamp(h * (1. - rau * .3) + rau * .15, 0., 1.), .55));
      c = mix(uGrund, c, smoothstep(-u, u, h)); float s = max(dot(r, uRichtung), 0.);
      return c + uGlut * (pow(s, mix(90., 5., rau)) * mix(.9, .12, rau) + pow(s, 6.) * .12) * smoothstep(-.12, .1, h); }`;

  /** Ganz nah am Boden oder an einer Mauer reicht eine Kachel nicht mehr aus. Dann legt sich eine viel feinere darüber: welche, steht je Lage in FEIN */
  const feiner = { mauer: 'fels', putz: 'sand', ziegel: 'sand', tuch: 'fell', lehm: 'sand', duene: 'sand', weg: 'sand', kies: 'fels', pflaster: 'fels', wolle: 'fell' };
  const LUPE = `const float FEIN[${U.LAGEN.length}] = float[](${U.LAGEN.map((n) => U.NR[feiner[n] || n].toFixed(1)).join(', ')});
    float lupe(vec2 a, vec2 b) { return smoothstep(1., .3, sqrt(max(dot(a, a), dot(b, b))) * float(textureSize(uKacheln, 0).x)); }`; // 0: ein Kachelpunkt je Bildpunkt, 1: über drei Bildpunkte gestreckt

  const LICHT = `
    const vec2 P12[12] = vec2[12](${scheibe(12)});
    const vec2 P32[32] = vec2[32](${scheibe(32, [31, 30, 29, 28, 27, 2, 8, 16])}); // vorn fünf Punkte am Rand und drei in der Mitte
    ${HIMMEL}
    vec3 streulicht(vec3 n) { return max(uSH[0] + uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x + uSH[4] * (n.x * n.y) + uSH[5] * (n.y * n.z) + uSH[6] * (3. * n.z * n.z - 1.) + uSH[7] * (n.x * n.z) + uSH[8] * (n.x * n.x - n.y * n.y), 0.); }
    // Schatten: erst schauen, wie weit weg das Hindernis ist, dann passend weich abtasten
    float schatten(vec3 p, vec3 g) {
      float gl = dot(g, uRichtung); vec3 c = (uSchattenMatrix * vec4(p + g * uSchattenMass.y * (1.2 + 2.5 * (1. - clamp(gl, 0., 1.))), 1.)).xyz;
      if (c.x < .003 || c.y < .003 || c.x > .997 || c.y > .997 || c.z > 1.) return 1.;
      float a = ign(gl_FragCoord.xy) * 6.2831853, cs = cos(a), sn = sin(a), such = uSchattenMass.z, s = 0.; mat2 d = mat2(cs, sn, -sn, cs);
      // Neigung der Fläche zum Licht: Ohne sie beschattet sich alles selbst, was die Sonne nur streift
      vec2 hang = (mat3(uSchattenMatrix) * g).xy * .008 / (uSchattenMass.w * such * (gl < 0. ? min(gl, -.15) : max(gl, .15)));
      #ifndef HART
      // Die Suche läuft ohne Zufall über eine grobe, weiche Karte. So finden Nachbarpunkte dieselbe Weite, und nichts körnt
      float eigen = (abs(hang.x) + abs(hang.y)) * 16. * uSchattenMass.x, z = 0., n = .05, je = 0.;
      for (int i = 0; i < 12; i++) { vec2 o = P12[i] * such; float t = c.z + dot(hang, o) - .0012 - textureLod(uSchattenTiefe, c.xy + o, 0.).r, m = clamp((t - eigen) * 300., 0., 1.); je = max(je, t); z += t * m; n += m; }
      if (je <= 0.) return 1.;
      float weit = clamp(z / n * uSchattenMass.w, uSchattenMass.x * 1.3, such); c.z -= .0004 + weit * .03;
      vec3 dx = vec3(d[0], dot(hang, d[0])) * weit, dy = vec3(d[1], dot(hang, d[1])) * weit;
      for (int i = 0; i < 8; i++) s += texture(uSchatten, c + dx * P32[i].x + dy * P32[i].y);
      if (s > 7.99 || (s < .01 && n > 12.)) return s / 8.;
      for (int i = 8; i < 32; i++) s += texture(uSchatten, c + dx * P32[i].x + dy * P32[i].y); // im Halbschatten genauer hinsehen
      return s / 32.;
      #else
      for (int i = 0; i < 12; i += 3) { vec2 o = d * P12[i] * uSchattenMass.x * 3.5; s += texture(uSchatten, vec3(c.xy + o, c.z + dot(hang, o) - .0006)); }
      return s / 4.;
      #endif
    }
    struct Flaeche { vec3 farbe, n, g; float rau, metall, durch, ao, glut, hoch, flaum; };
    vec2 inselUv(vec2 p) { return (p - uInsel.xy) / (2. * uInsel.z) + .5; }
    float blende(float x) { x = 1. - x; float y = x * x; return y * y * x; }

    vec4 beleuchte(Flaeche f, vec3 p) {
      vec3 v = normalize(cameraPosition - p), l = uRichtung; float nv = max(dot(f.n, v), .02), nl = dot(f.n, l), gl = dot(f.g, l);
      float tief = uMeer.x - p.y; vec2 iu = inselUv(p.xz);
      // Blätter, Halme und Segel werden von der Sonnenseite her abgetastet, sonst beschatten sie sich selbst
      bool duenn = f.durch > .3 && gl < 0.; float s = gl > -.35 || f.durch > .1 ? schatten(p, duenn ? -f.g : f.g) : 0.; vec3 sonne = uLicht * s;
      if (tief > -.02) { // Lichtnetz auf dem Meeresgrund
        float k = texture(uKaustik, (p.xz + l.xz / max(l.y, .3) * tief) * .62).r; float tiefe = max(tief, 0.);
        sonne *= mix(1., k, smoothstep(.0, .07, tief) * exp(-tiefe * 1.1) * (.95 - .55 * uNacht));
      }
      vec3 matt = f.farbe * (1. - f.metall), glanz = mix(vec3(.04), f.farbe, f.metall);
      float wr = f.durch * .45, dif = clamp((nl + wr) / (1. + wr), 0., 1.) * smoothstep(-.06 - wr, .1, gl + wr * .5);
      vec3 c = matt * sonne * dif;
      // Licht, das von hinten durch Blatt, Halm oder Segel scheint
      if (f.durch > .02) { float ge = clamp(-dot(v, l) * .5 + .5, 0., 1.); c += matt * (f.farbe * .7 + .3) * sonne * f.durch * (.22 + .9 * ge * ge * ge) * smoothstep(.55, -.6, nl); }
      // Glanzlicht. Dreht sich die Fläche innerhalb eines Bildpunkts, wird es breiter und schwächer, sonst funkeln dünne Masten und ferne Kanten
      vec3 nx = dFdx(f.n), ny = dFdy(f.n); float streuung = min(.5 * (dot(nx, nx) + dot(ny, ny)), .18);
      vec3 h = normalize(v + l); float nh = clamp(dot(f.n, h), 0., 1.), lh = clamp(dot(l, h), 0., 1.), a = max(f.rau * f.rau, .015), a2 = min(a * a + streuung, 1.), q = nh * nh * (a2 - 1.) + 1.;
      float ver = a2 / (q * q), geo = .5 / mix(2. * max(nl, .0) * nv + .001, max(nl, 0.) + nv, a); vec3 fr = glanz + (1. - glanz) * blende(lh);
      c += sonne * fr * min(ver * geo, 60.) * max(nl, 0.) * smoothstep(-.02, .12, gl);
      // Himmel und Umgebung. In Ecken wird es dunkler, aber farbig, weil sich die Flächen gegenseitig anleuchten
      vec4 hk = texture(uHoehen, iu, 3. * (1. - abs(f.g.y))); float ao = clamp(f.ao * mix(hk.g, 1., clamp(f.hoch * 4.5, 0., 1.)), 0., 1.); vec3 fao = pow(vec3(ao), 1. - .42 * f.farbe);
      vec3 umg = streulicht(f.n) * matt * fao;
      vec3 bd = texture(uBodenfarbe, iu).rgb * (uLicht * max(l.y, 0.) * .5 + uSH[0]); umg += matt * bd * (.5 - .5 * f.n.y) * (.35 + .65 * ao) * exp(-max(f.hoch, 0.) * 1.6) * .85;
      vec3 r = reflect(-v, f.n); float fre = blende(nv); vec3 sg = glanz + (max(vec3(1. - f.rau), glanz) - glanz) * fre;
      umg += himmel(r, f.rau) * sg * clamp(ao * 1.3 - .15 + f.metall * .1, 0., 1.) * mix(1., .55, f.rau * (1. - f.metall));
      // Von Fell, Wolle und Tuch stehen feine Härchen ab. Am Rand der Form fangen sie das Licht, das macht die Fläche weich
      if (f.flaum > 0.) { float x = 1. - nv; vec3 fl = mix(f.farbe, vec3(hell(f.farbe)), .3) * f.flaum * x * x * x; c += fl * sonne * clamp(nl * .7 + .3, 0., 1.); umg += fl * streulicht(f.n) * fao; }
      // Laternen und Fenster: Lichtkarte von oben, die Richtung steckt in ihrem Gefälle
      if (uLampe > .001) {
        vec3 la = texture(uLampen, iu).rgb; float e = .006, m0 = hell(la), mx = hell(texture(uLampen, iu + vec2(e, 0.)).rgb) - m0, mz = hell(texture(uLampen, iu + vec2(0., e)).rgb) - m0;
        vec3 ld = normalize(vec3(mx, m0 * .16 + .002, mz)); c += matt * la * uLampe * 2.3 * (.3 + .7 * clamp(dot(f.n, ld) * .75 + .25, 0., 1.)) * exp(-max(f.hoch - .1, 0.) * 5.) * (.4 + .6 * ao);
      }
      float anteil = hell(umg) / max(hell(umg + c), 1e-4); c += umg;
      if (tief > 0.) { // über dem Meeresgrund liegt Wasser: Rot verschwindet zuerst
        float vy = sqrt(1. - (1. - v.y * v.y) * .565), weg = tief / max(vy, .35) + tief * .9; vec3 durch = exp(-uSchluck * weg);
        vec3 tr = uTruebe * (uLicht * max(l.y, .05) * .45 + uSH[0] * 1.2); c = c * durch + tr * (1. - exp(-uSchluck.bbb * 1.25 * weg));
      }
      float d = length(cameraPosition - p), nebel = 1. - exp(-max(d - uMeer.w, 0.) * uDunst.w); c = mix(c, uDunst.rgb, nebel);
      // Vierter Kanal: 0 unter Wasser, darüber .76 und mehr, je nach Anteil des Umgebungslichts. Bei vier Proben je Bildpunkt lässt sich daran abzählen, wie viele davon über dem Wasser liegen
      return vec4(c, max(tief > 0. ? 0. : .76 + .24 * clamp(anteil, 0., 1.), uMeer.y)); }`;

  /* ---------- Ecken: gemeinsam für Farbe und Schattenwurf ---------- */
  const ECKE = `precision highp float; precision highp int; precision highp sampler2D;
    in vec3 position; in vec4 normal, farbe, stoff, extra; in vec2 uv;
    #ifdef INSTANZ
    in mat4 instanceMatrix;
    #endif
    #ifdef STREU
    in vec4 ort, art; uniform sampler2D uBelegt; uniform vec4 uInsel;
    #endif
    uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uUhr; uniform sampler2D uRausch, uFelder;
    centroid out vec3 vWelt, vNormal; centroid out vec4 vFarbe; flat out vec4 vStoff, vExtra; out vec2 vUv; // centroid: an Kanten sonst Werte von außerhalb des Dreiecks
    vec3 linear3(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
    ${WIND}
    void main() {
      vec3 n = normal.xyz; vec4 p = vec4(position, 1.);
      #ifdef FAHNE
      float fx = p.x * 5., fw = p.x * 26. - uUhr * 5.2 + instanceMatrix[3].x * 3.; p.z += (sin(fw) * .022 + sin(fw * .53 + p.y * 9.) * .012) * fx; p.y -= fx * fx * .012; n = normalize(vec3(-(cos(fw) * .57 + cos(fw * .53 + p.y * 9.) * .165) * fx - sin(fw) * .11, 0., 1.));
      #endif
      vFarbe = vec4(linear3(farbe.rgb), farbe.a); vStoff = stoff; vExtra = extra; vUv = uv; float gross = 1.; mat3 m3; vec4 o;
      #ifdef STREU
        float c = cos(art.x), s = sin(art.x); int nr = int(art.z + .5); vec4 z = texelFetch(uFelder, ivec2(nr & 15, nr >> 4), 0);
        float u = z.b, a = pow(max(1. - u, 0.), 1.5), hoch = (1. + sin(u * 15.708) * .2 * a) * (1. - z.g * .96), quer = sin(u * 21.99) * .22 * a; gross = ort.w * (art.y < 0. ? uInsel.w : 1.) * (1. - z.g * .55) * (1. - smoothstep(.25, .75, textureLod(uBelegt, (ort.xz - uInsel.xy) / (2. * uInsel.z) + .5, 0.).r));
        vec3 q = position * vec3(gross, gross * hoch, gross); q = vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s); q.x += q.y * quer; m3 = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
        o = vec4(q + ort.xyz, 1.); vFarbe.rgb *= abs(art.y); vFarbe.rgb = mix(vFarbe.rgb, vec3(hell0(vFarbe.rgb)) * vec3(.13, .092, .058), z.g * .95); // zertreten und angekohlt
        vNormal = m3 * n;
      #else
        #ifdef INSTANZ
        mat4 m = modelMatrix * instanceMatrix;
        #else
        mat4 m = modelMatrix;
        #endif
        m3 = mat3(m); o = m * p; gross = length(m3[1]); vNormal = m3 * (n / vec3(dot(m3[0], m3[0]), dot(m3[1], m3[1]), dot(m3[2], m3[2])));
      #endif
      if (extra.x > 0.) o.xyz += wind(o.xyz, extra.x * .25 * gross);
      vWelt = o.xyz; gl_Position = projectionMatrix * viewMatrix * o;
      #ifdef KLEBT
      gl_Position.z -= .0002 * gl_Position.w;
      #endif
    }`.replace('void main() {', 'float hell0(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }\n    void main() {');

  const MODELL = `${KOPF}${WERTE}${LUPE}${LICHT}
    centroid in vec3 vWelt, vNormal; centroid in vec4 vFarbe; flat in vec4 vStoff, vExtra; in vec2 vUv; out vec4 aus;
    #ifdef KARTE
    uniform sampler2D uKarte; uniform float uSchein;
    #endif
    vec3 beule(vec3 n, vec2 k) { vec3 dx = dFdx(vWelt), dy = dFdy(vWelt), r1 = cross(dy, n), r2 = cross(n, dx); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
      vec3 t = r1 * ux.x + r2 * uy.x, b = r1 * ux.y + r2 * uy.y; float m = max(dot(t, t), dot(b, b)); return m < 1e-20 ? n : normalize(n + (t * k.x + b * k.y) * inversesqrt(m) * sign(dot(dx, r1))); }
    void main() {
      // An Kanten rechnet die Grafikkarte über das Dreieck hinaus, dort wären Farbe und Schatten sonst kleiner als null
      vec3 grund = clamp(vFarbe.rgb, 0., 1.5); Flaeche f; f.g = normalize(vNormal);
      #ifndef LAUB
      if (!gl_FrontFacing) f.g = -f.g;
      #endif
      float lage = floor(vStoff.x * 255. + .5), stark = vExtra.z * 2.; vec4 k = vec4(.5); f.n = f.g;
      #ifdef KARTE
      vec4 bild = texture(uKarte, vUv); f.farbe = bild.rgb * grund;
      #else
      f.farbe = grund;
      #endif
      if (lage > .5) { k = texture(uKacheln, vec3(vUv, lage)); vec2 ux = dFdx(vUv), uy = dFdy(vUv); float nah = lupe(ux, uy);
        if (nah > 0.) k += (textureGrad(uKacheln, vec3(vUv * 5.7 + .31, FEIN[int(lage)]), ux * 5.7, uy * 5.7) - .5) * vec4(.6, .8, .8, .5) * nah;
        f.n = beule(f.g, (k.gb * 2. - 1.) * 1.5 * stark); f.farbe *= mix(1., k.r * 2., min(stark, 1.)); }
      f.rau = clamp(vStoff.y + (k.a - .5) * .5, .05, 1.); f.metall = vStoff.z; f.durch = vStoff.w; f.ao = clamp(vFarbe.a, 0., 1.); f.glut = vExtra.y; f.flaum = lage == ${U.NR.fell}. ? .9 : lage == ${U.NR.wolle}. ? .8 : lage == ${U.NR.tuch}. ? .35 : 0.;
      vec4 ge = texture(uGelaende, inselUv(vWelt.xz)); f.hoch = vWelt.y - ge.r;
      float nass = smoothstep(.05, .0, vWelt.y - uMeer.x); f.farbe *= 1. - nass * .35; f.rau *= 1. - nass * .5;
      float fenster = step(.75, f.glut), feuer = f.glut * (1. - fenster); vec3 licht = f.farbe; if (fenster > .5) { f.farbe *= mix(.16, .5, uLampe); f.rau = .12; }
      aus = beleuchte(f, vWelt);
      if (f.glut > .01) { float fl = .82 + .18 * sin(uUhr * 7. + vExtra.w * 90.) * sin(uUhr * 3.1 + vExtra.w * 40.); vec3 gl = licht * (fenster * uLampe * 4.6 * step(.12, vExtra.w) + feuer * 7. * fl); aus.rgb += gl; aus.a = max(mix(aus.a, min(aus.a, .76), min(1., hell(gl))), uMeer.y); }
      #ifdef KARTE
      aus.rgb = mix(aus.rgb, f.farbe * .82, uSchein * uNacht);
      #endif
      aus.rgb = stauche(aus.rgb);
    }`;
  const TIEFE = 'precision highp float; out float aus; void main() { aus = gl_FragCoord.z; }';

  const roh = (defs, fragment, mehr = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: mehr.ecke || ECKE, fragmentShader: fragment, uniforms: { ...w, ...(mehr.uniforms || {}) }, defines: defs, toneMapped: false, side: mehr.side ?? T.FrontSide });
  /** Farbstoff samt Schattenstoff. Beide hängen zusammen am Netz */
  const paar = (defs, mehr = {}) => { const f = roh(defs, MODELL, mehr); f.userData.tiefe = roh({ ...defs }, TIEFE, { ...mehr, side: T.DoubleSide }); f.userData.tiefe.colorWrite = false; f.userData.ultra = true; return f; };
  /** Vorschau beim Bauen: wird nach der Belichtung gezeichnet und bringt ihre Farbstimmung deshalb selbst mit */
  const geist = () => { const g = roh({ INSTANZ: 1 }, MODELL.replace('void main() {', `uniform vec4 uStimmung; ${U.TON} void main() {`).replace(/aus\.rgb = stauche\(aus\.rgb\);\s*}$/, 'aus = vec4(srgb(ton(aus.rgb, uStimmung)), 1.); }'), { uniforms: { uStimmung: U.stimmung } }); g.userData.ultra = true; return g; };
  const stoffe = {
    modell: paar({ INSTANZ: 1 }), einzeln: paar({}), streu: paar({ STREU: 1 }), zart: paar({ STREU: 1, HART: 1, LAUB: 1 }, { side: T.DoubleSide }), laub: paar({ STREU: 1, LAUB: 1 }, { side: T.DoubleSide }), beidseitig: paar({ INSTANZ: 1 }, { side: T.DoubleSide }),
  };
  /** Stoff mit eigenem Bild, etwa Zahlen, Hafenschilder und Fahnen. schein: wie stark das Bild nachts von selbst zu sehen ist */
  const mitBild = (bild, { schein = 0, side, instanz = true, fahne } = {}) => paar({ KARTE: 1, ...(instanz && { INSTANZ: 1 }), ...(fahne && { FAHNE: 1 }) }, { uniforms: { uKarte: { value: bild }, uSchein: { value: schein } }, side });

  Object.defineProperty(stoffe, 'geist', { get: () => (U.geistStoff ||= geist()) });
  Object.assign(U, { WERTE, WIND, HIMMEL, LUPE, LICHT, ECKE, TIEFE, roh, paar, stoffe, mitBild });
})();
