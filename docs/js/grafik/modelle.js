/* Nebelholm – 3D-Modelle. Braucht THREE (r147). Ein Landfeld hat den Radius 1, Spitze zeigt nach hinten.
   Jedes Modell wird am Ende zu wenigen Netzen verschmolzen, damit später das ganze Brett flüssig läuft. */
(() => {
  const T = globalThis.THREE;
  if (!T) return; // ohne three.js bleibt es beim flachen Brett
  T.ColorManagement.legacyMode = false;
  const F = {
    tinte: '#16303a', papier: '#fbfaf4', grau: '#8fa6ab', dunkelgrau: '#43616b', rot: '#e4432d', rotTief: '#a52a1b', messing: '#e3a92b', licht: '#ffd968',
    holz: '#8c5a32', holzHell: '#ddA76c', holzTief: '#4a2416', gruen: '#46985c', gruenTief: '#1f6a42', gruenHell: '#62b06c',
    moor: '#a9683f', torf: '#6b3521', torfHell: '#a2623b', heide: '#93587d', gold: '#edb22f', goldTief: '#c98b2b', goldHell: '#f8d469',
    wasser: '#23a0bd', wasserHell: '#7fd3dc', wasserTief: '#0f6c88', sand: '#f0dba5', violett: '#5e4ba8', violettHell: '#a996e2', violettWeiss: '#e2daf9', rosa: '#d58fcd',
    stein: '#cbd2cb', steinTief: '#8f9c98', meer: '#0e5a66', meerHell: '#1f8089', gischt: '#cfebe3',
  };
  const CREWS = {
    krabbe: ['Krabbe', '#e4432d', '#a52a1b'], wal: ['Wal', '#2469b3', '#154478'], moewe: ['Möwe', '#f7f5ec', '#aeb9b4'],
    krake: ['Krake', '#8a3f86', '#5b2459'], otter: ['Otter', '#f08a24', '#b35c0d'], robbe: ['Robbe', '#3a5561', '#1c2f37'],
  };
  const zufall = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ---------- Bausteine: farbe, geometrie, lage ---------- */
  const teil = (geo, farbe, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, weich = false, leuchtet = false } = {}) => {
    const m = new T.Mesh(geo);
    m.userData = { farbe, weich, leuchtet };
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
    return m;
  };
  const gruppe = (kinder, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1 } = {}) => { const g = new T.Group(); [kinder].flat(5).forEach((k) => k && g.add(k)); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s); return g; };
  const quader = (b, h, t, f, o) => teil(new T.BoxGeometry(b, h, t), f, o);
  const rohr = (r1, r2, h, f, o = {}) => teil(new T.CylinderGeometry(r1, r2, h, o.n || 10), f, o);
  const kegel = (r, h, f, o = {}) => teil(new T.ConeGeometry(r, h, o.n || 8), f, o);
  const kugel = (r, f, o = {}) => ((n) => teil(new T.SphereGeometry(r, n, Math.round(n * 0.65)), f, { weich: true, ...o }))(Math.min(o.n || 18, r < 0.012 ? 5 : r < 0.025 ? 7 : r < 0.095 ? 9 : r < 0.16 ? 12 : 99));
  const brocken = (r, f, o = {}) => teil(new T.IcosahedronGeometry(r, 0), f, o);
  const ring = (r, d, f, o = {}) => teil(new T.TorusGeometry(r, d, 6, o.n || 28), f, { rx: Math.PI / 2, ...o });
  const formen = (punkte, tiefe, f, o) => { const s = new T.Shape(punkte.map(([x, y]) => new T.Vector2(x, y))); const g = new T.ExtrudeGeometry(s, { depth: tiefe, bevelEnabled: false }); g.translate(0, 0, -tiefe / 2); return teil(g, f, o); };

  const weich01 = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  /** alle Teile zu höchstens zwei Netzen verschmelzen: matt und leuchtend */
  /** Uhr für den Wind, gemeinsam für alle Stoffe */
  const wind = { value: 0 };
  /** Warmer Lichtsaum an den Kanten, Wind für alles mit zusatz.y und eigenes Leuchten für zusatz.x */
  const saum = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.wind = wind;
      s.vertexShader = 'attribute vec2 zusatz; varying float glut; uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        glut = zusatz.x;
        if (zusatz.y > 0.) {
          vec4 ort = vec4(position, 1.);
          #ifdef USE_INSTANCING
          ort = instanceMatrix * ort;
          #endif
          ort = modelMatrix * ort;
          transformed.x += zusatz.y * (.35 + sin(wind * 1.4 + ort.x * 1.5 + ort.z * .9) + .4 * sin(wind * 3.1 + ort.x * 5. + ort.z * 3.));
          transformed.z += zusatz.y * .5 * sin(wind * 1.1 + ort.z * 1.7 + ort.x * .6);
        }`);
      s.fragmentShader = 'varying float glut;\n' + s.fragmentShader.replace('#include <output_fragment>', `float kante = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
        outgoingLight += (diffuseColor.rgb * .55 + .05) * kante * clamp(dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.6)), 0., 1.);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb, glut);
        #include <output_fragment>`);
    };
    m.customProgramCacheKey = () => 'saum'; return m;
  };
  const matt = saum(new T.MeshLambertMaterial({ vertexColors: true }));
  /** Alle Teile eines Modells zu einem Netz verschmelzen.
      fuss: Höhe des Bodens. Nah am Boden werden aufragende Teile dunkler, wie in Ecken, in die kaum Licht fällt.
      steht: Das Modell kippt nie, also fallen alle Flächen weg, die nach unten zeigen. */
  const verschmelze = (g, fuss = null, steht = fuss != null) => {
    const wuerfle = zufall(7), liste = [], rest = [], a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), f = new T.Color(), grund = new T.Color();
    g.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(g.matrixWorld).invert(), p = [], no = [], c = [], z = [];
    g.traverse((m) => { if (m.isMesh) (m.userData.farbe ? liste : rest).push(m); });
    for (const m of liste) {
      const { farbe, weich, leuchtet, biegt = 0, krone, auslauf, halm } = m.userData;
      const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      q.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      if (!weich) q.computeVertexNormals();
      q.computeBoundingBox();
      const { min, max } = q.boundingBox, o = q.attributes.position, n = q.attributes.normal, boden = fuss ?? 0;
      const dunkel = fuss != null && !leuchtet && !auslauf && max.y - min.y > 0.03 && max.y > fuss + 0.03, hell = dunkel ? 0.95 + wuerfle() * 0.1 : 1;
      f.set(farbe); if (auslauf) grund.set(auslauf);
      for (let i = 0; i < o.count; i += 3) {
        a.fromBufferAttribute(o, i); b.fromBufferAttribute(o, i + 1).sub(a); d.fromBufferAttribute(o, i + 2).sub(a); b.cross(d);
        const flaeche = b.length();
        if (flaeche < 1e-9 || (steht && b.y / flaeche < -0.8)) continue; // entartet oder nie zu sehen
        for (let k = i; k < i + 3; k++) {
          const y = o.getY(k), hoch = Math.max(0, y - boden);
          let s = dunkel ? hell * (0.6 + 0.4 * weich01(hoch / 0.17)) : 1, u = 1;
          if (krone && fuss != null) s = 0.62 + 0.62 * weich01(hoch / krone); // unten im eigenen Schatten, oben im Licht
          if (auslauf) u = weich01(((y - min.y) / (max.y - min.y)) * 1.25);
          p.push(o.getX(k), y, o.getZ(k)); halm ? no.push(n.getX(k) * 0.35, 0.93, n.getZ(k) * 0.35) : no.push(n.getX(k), n.getY(k), n.getZ(k)); // Halme fangen das Licht von oben
          z.push(leuchtet ? 1 : 0, biegt * hoch ** 1.4);
          c.push((grund.r + (f.r - grund.r) * u) * s, (grund.g + (f.g - grund.g) * u) * s, (grund.b + (f.b - grund.b) * u) * s);
        }
      }
      q.dispose();
    }
    const aus = new T.Group();
    if (p.length) {
      const geo = new T.BufferGeometry();
      for (const [name, werte, n] of [['position', p, 3], ['normal', no, 3], ['color', c, 3], ['zusatz', z, 2]]) geo.setAttribute(name, new T.Float32BufferAttribute(werte, n));
      const m = new T.Mesh(geo, matt); m.castShadow = m.receiveShadow = true; aus.add(m);
    }
    for (const m of rest) { const k = m.clone(); k.matrix.multiplyMatrices(inv, m.matrixWorld); k.matrix.decompose(k.position, k.quaternion, k.scale); aus.add(k); }
    return aus;
  };
  /** Eigenschaften an alle Teile hängen: biegt (Wind), krone (Höhe des Baums), auslauf (Bodenfarbe), halm (Licht von oben) */
  const mit = (kinder, mehr) => { [kinder].flat(5).forEach((k) => k?.traverse((m) => { if (m.isMesh) Object.assign(m.userData, mehr); })); return kinder; };

  /* ---------- Spielfiguren ---------- */
  const steg = (crew = 'krabbe') => {
    const [, f, tief] = CREWS[crew], r = zufall(4), k = [];
    for (let i = 0; i < 8; i++) k.push(quader(0.068, 0.03, 0.2 + r() * 0.014, i % 2 ? f : tief, { x: -0.28 + i * 0.08, y: 0.085 + r() * 0.004, ry: (r() - 0.5) * 0.06 }));
    for (const z of [-0.07, 0.07]) k.push(quader(0.64, 0.026, 0.026, F.holzTief, { y: 0.058, z }));
    for (const x of [-0.26, 0, 0.26]) for (const z of [-0.105, 0.105]) k.push(rohr(0.015, 0.018, 0.15, F.holzTief, { x, y: 0.075, z, n: 7 }), rohr(0.017, 0.017, 0.014, F.papier, { x, y: 0.156, z, n: 7 }));
    return k;
  };
  /** Fachwerkhaus: Breite b, Tiefe t, Wandhöhe w, First längs z */
  const fachwerk = (b, t, w, f, tief, { kamin = false } = {}) => {
    const k = [], g = b * 0.78, spitze = w + g, s = Math.hypot(b / 2 + 0.018, g), wi = Math.atan2(g, b / 2 + 0.018), d = 0.009;
    k.push(quader(b * 1.02, 0.03, t * 1.02, F.steinTief, { y: 0.015 }), formen([[-b / 2, 0], [b / 2, 0], [b / 2, w], [0, spitze], [-b / 2, w]], t, '#f3e8d0'));
    for (const v of [-1, 1]) {
      for (let j = 0; j < 4; j++) { const u = (j + 0.5) / 4; k.push(quader(s * 0.33, 0.014, t + 0.05 + (j % 2) * 0.006, j % 2 ? '#' + new T.Color(f).lerp(new T.Color(tief), 0.3).getHexString() : f, { x: v * (b / 2 + 0.018) * u, y: w + g * (1 - u) + 0.008, rz: -v * (wi - 0.07) })); }
      k.push( quader(s * 1.1, 0.026, 0.014, tief, { x: v * (b / 4 + 0.012), y: w + g / 2 - 0.002, z: t / 2 + 0.024, rz: -v * wi }));
      for (const z of [-1, 0, 1]) k.push(quader(d, w, d * 1.4, F.holzTief, { x: v * b / 2, y: w / 2, z: z * (t / 2 - 0.006) }));
      k.push(quader(d, d * 1.3, t, F.holzTief, { x: v * b / 2, y: w * 0.96, z: 0 }), quader(d, w * 1.05, d, F.holzTief, { x: v * b / 2, y: w * 0.5, z: t / 4, rx: 0.75 }));
      const z = v * (t / 2 + 0.002);
      k.push(quader(b, d * 1.4, d, F.holzTief, { y: w, z }), quader(d, g * 0.8, d, F.holzTief, { y: w + g * 0.4, z }), quader(d, w, d, F.holzTief, { x: -b / 2 + 0.006, y: w / 2, z }), quader(d, w, d, F.holzTief, { x: b / 2 - 0.006, y: w / 2, z }), quader(b * 0.44, d, d, F.holzTief, { x: b * 0.16, y: w + g * 0.3, z, rz: -0.8 }), quader(b * 0.44, d, d, F.holzTief, { x: -b * 0.16, y: w + g * 0.3, z, rz: 0.8 }));
    }
    k.push(quader(b * 0.26, w * 0.72, 0.012, F.holz, { x: -b * 0.16, y: w * 0.36, z: t / 2 + 0.002 }), quader(b * 0.2, w * 0.34, 0.012, F.licht, { x: b * 0.22, y: w * 0.58, z: t / 2 + 0.002, leuchtet: true }));
    k.push(quader(0.02, 0.016, t + 0.056, tief, { y: spitze + 0.014 }));
    if (kamin) k.push(quader(0.034, 0.1, 0.034, F.steinTief, { x: b * 0.24, y: spitze - 0.01, z: -t * 0.22 }), quader(0.044, 0.012, 0.044, F.tinte, { x: b * 0.24, y: spitze + 0.042, z: -t * 0.22 }));
    return k;
  };
  /** Siedlung: drei Fachwerkhäuser um einen Ziehbrunnen, dahinter ein Flechtzaun */
  const huette = (crew = 'krabbe') => {
    const [, f, tief] = CREWS[crew], k = [teil(new T.CylinderGeometry(0.235, 0.25, 0.024, 11), '#b98d5a', { y: 0.012 })], y = 0.022;
    k.push(gruppe(fachwerk(0.15, 0.2, 0.1, f, tief, { kamin: true }), { x: -0.03, y, z: -0.09, ry: 1.35 }), gruppe(fachwerk(0.115, 0.14, 0.075, f, tief), { x: -0.135, y, z: 0.075, ry: 0.5 }), gruppe(fachwerk(0.11, 0.13, 0.07, f, tief), { x: 0.14, y, z: 0.03, ry: -0.45 }));
    k.push(rohr(0.034, 0.038, 0.04, F.stein, { x: 0.015, y: 0.042, z: 0.14, n: 10 }), rohr(0.025, 0.025, 0.006, F.wasserTief, { x: 0.015, y: 0.062, z: 0.14, n: 10 }), quader(0.006, 0.075, 0.006, F.holzTief, { x: -0.02, y: 0.08, z: 0.14 }), quader(0.006, 0.075, 0.006, F.holzTief, { x: 0.05, y: 0.08, z: 0.14 }), kegel(0.055, 0.035, tief, { x: 0.015, y: 0.132, z: 0.14, n: 4, ry: 0.785 }));
    for (let i = 0; i < 11; i++) { const a = 3.55 + i * 0.24; k.push(rohr(0.009, 0.011, 0.075 + (i % 2) * 0.012, i % 2 ? F.holz : F.holzTief, { x: Math.cos(a) * 0.222, y: 0.05, z: Math.sin(a) * 0.222, n: 5 })); }
    return k;
  };
  /** Stadt: sechseckige Mauer mit Tor und Ecktürmen, innen Fachwerkhäuser und ein hoher Hallenbau mit Laterne */
  const turm = (crew = 'krabbe') => {
    const [, f, tief] = CREWS[crew], k = [teil(new T.CylinderGeometry(0.3, 0.32, 0.03, 6), F.steinTief, { y: 0.015 })], R = 0.27, hw = 0.13;
    const e = Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return [Math.cos(a) * R, Math.sin(a) * R]; });
    e.forEach(([x, z], i) => {
      const [x2, z2] = e[(i + 1) % 6], mx = (x + x2) / 2, mz = (z + z2) / 2, ry = -Math.atan2(z2 - z, x2 - x), c = [quader(R, hw, 0.034, F.stein, { y: hw / 2 })];
      for (let j = -2; j <= 2; j++) c.push(quader(0.028, 0.026, 0.036, F.stein, { x: j * 0.052, y: hw + 0.012 }));
      for (let j = 0; j < 4; j++) c.push(quader(0.045, 0.014, 0.038, F.steinTief, { x: -0.09 + j * 0.055, y: 0.03 + (j * 37 % 5) * 0.018 }));
      k.push(gruppe(c, { x: mx, y: 0.028, z: mz, ry }));
      const hoch = i % 2 ? 0.2 : 0.165;
      k.push(rohr(0.044, 0.05, hoch, F.stein, { x, y: 0.028 + hoch / 2, z, n: 10 }), rohr(0.054, 0.048, 0.022, F.steinTief, { x, y: 0.03 + hoch, z, n: 10 }), kegel(0.062, i % 2 ? 0.12 : 0.09, f, { x, y: hoch + (i % 2 ? 0.1 : 0.085), z, n: 10 }), quader(0.012, 0.03, 0.012, F.tinte, { x: x * 1.17, y: hoch * 0.75, z: z * 1.17 }));
    });
    // Torhaus vorn
    const z = R * 0.866;
    k.push(quader(0.12, 0.2, 0.07, F.stein, { y: 0.128, z }), quader(0.138, 0.02, 0.086, F.steinTief, { y: 0.232, z }), quader(0.056, 0.08, 0.076, F.holzTief, { y: 0.07, z }), rohr(0.028, 0.028, 0.076, F.holzTief, { y: 0.11, z, rx: Math.PI / 2, n: 12 }), quader(0.05, 0.07, 0.006, f, { y: 0.182, z: z + 0.038 }), quader(0.05, 0.01, 0.008, tief, { y: 0.215, z: z + 0.038 }));
    for (const x of [-0.05, 0, 0.05]) k.push(quader(0.028, 0.026, 0.086, F.stein, { x, y: 0.254, z }));
    // Häuser und Halle
    k.push(gruppe(fachwerk(0.12, 0.13, 0.13, f, tief), { x: -0.13, y: 0.028, z: 0.03, ry: 0.4 }), gruppe(fachwerk(0.11, 0.13, 0.12, f, tief, { kamin: true }), { x: 0.13, y: 0.028, z: 0.05, ry: -0.3 }), gruppe(fachwerk(0.1, 0.12, 0.1, f, tief), { x: 0.12, y: 0.028, z: -0.12, ry: 0.9 }));
    k.push(gruppe([formen([[-0.075, 0], [0.075, 0], [0.075, 0.27], [0.05, 0.27], [0.05, 0.31], [0.025, 0.31], [0.025, 0.35], [-0.025, 0.35], [-0.025, 0.31], [-0.05, 0.31], [-0.05, 0.27], [-0.075, 0.27]], 0.02, '#e9e2d0', { z: 0.09 }), quader(0.14, 0.26, 0.17, '#f3e8d0', { y: 0.13 }),
      ...[-1, 1].map((v) => quader(0.105, 0.016, 0.18, tief, { x: v * 0.037, y: 0.296, rz: -v * 0.78 })), ...[-0.04, 0, 0.04].map((x) => quader(0.018, 0.09, 0.012, F.licht, { x, y: 0.18, z: 0.098, leuchtet: true })),
      rohr(0.036, 0.04, 0.14, F.stein, { y: 0.38, z: -0.03, n: 8 }), rohr(0.026, 0.026, 0.05, F.licht, { y: 0.47, z: -0.03, n: 8, leuchtet: true }), ...[0, 1, 2, 3].map((i) => rohr(0.005, 0.005, 0.056, F.tinte, { x: Math.cos(i * 1.571 + 0.785) * 0.032, y: 0.472, z: -0.03 + Math.sin(i * 1.571 + 0.785) * 0.032, n: 4 })), kegel(0.052, 0.1, f, { y: 0.545, z: -0.03, n: 8 }), rohr(0.003, 0.003, 0.11, F.tinte, { y: 0.63, z: -0.03, n: 4 }), formen([[0, 0], [0.09, 0.02], [0.06, 0.03], [0.09, 0.055], [0, 0.055]], 0.005, f, { y: 0.625, z: -0.03 })], { x: -0.02, y: 0.028, z: -0.07, ry: 0.15 }));
    return k;
  };
  /* Die Distelbande: vier schwer bewaffnete Raubritter mit eigenem Wappen, einer Distel auf Giftgrün */
  const GIFT = '#a5c22f', STAHL = '#3f4d57', STAHLHELL = '#8d9ca4', DISTEL = '#b04fa0';
  const distel = (s = 1) => [rohr(0.004 * s, 0.004 * s, 0.05 * s, F.tinte, { y: -0.012 * s, n: 5 }), kugel(0.017 * s, '#4d6b24', { y: 0.016 * s, s: [1, 1, 0.5], n: 8 }), kegel(0.021 * s, 0.034 * s, DISTEL, { y: 0.036 * s, rx: Math.PI, n: 7, s: [1, 1, 0.5] })];
  const ritter = ({ helm = 'schnabel', links, rechts, umhang = false, breit = 1 }) => {
    const k = [];
    for (const v of [-1, 1]) k.push(rohr(0.026, 0.022, 0.13, STAHL, { x: v * 0.036, y: 0.085, n: 8 }), quader(0.042, 0.03, 0.075, F.tinte, { x: v * 0.038, y: 0.015, z: 0.012 }), kugel(0.024, STAHLHELL, { x: v * 0.036, y: 0.1, z: 0.014, n: 9 }), kugel(0.042, STAHLHELL, { x: v * 0.088 * breit, y: 0.292, s: [1, 0.8, 1], n: 11 }), kegel(0.014, 0.04, STAHLHELL, { x: v * 0.108 * breit, y: 0.325, rz: -v * 0.5, n: 5 }));
    k.push(teil(new T.CylinderGeometry(0.078, 0.058, 0.15, 10), STAHL, { y: 0.225, s: [breit, 1, 0.8] }), teil(new T.CylinderGeometry(0.062, 0.085, 0.09, 10), GIFT, { y: 0.142, s: [breit, 1, 0.85] }), quader(0.055, 0.12, 0.01, GIFT, { y: 0.225, z: 0.06 }), gruppe(distel(0.9), { y: 0.22, z: 0.068 }), quader(0.125 * breit, 0.016, 0.105, F.holzTief, { y: 0.178 }));
    if (umhang) k.push(formen([[-0.07, 0], [0.07, 0], [0.1, -0.25], [0.03, -0.23], [-0.02, -0.26], [-0.1, -0.24]], 0.012, '#6f1d2c', { y: 0.31, z: -0.075, rx: 0.12 }));
    const kopf = [];
    if (helm === 'schnabel') kopf.push(kugel(0.052, STAHLHELL, { n: 12, s: [0.95, 1.12, 1] }), kegel(0.04, 0.09, STAHL, { y: -0.006, z: 0.055, rx: 1.75, n: 6 }), quader(0.07, 0.009, 0.012, F.tinte, { y: 0.018, z: 0.045 }), ...[0, 1, 2, 3].map((i) => kugel(0.024 - i * 0.003, DISTEL, { y: 0.07 + 0.012 * Math.sin(i), z: -0.005 - i * 0.026, n: 8 })));
    else if (helm === 'topf') kopf.push(rohr(0.05, 0.056, 0.105, STAHL, { n: 8 }), teil(new T.CylinderGeometry(0.012, 0.05, 0.03, 8), STAHLHELL, { y: 0.066 }), quader(0.078, 0.01, 0.014, F.tinte, { y: 0.014, z: 0.05 }), quader(0.012, 0.09, 0.014, F.messing, { y: -0.005, z: 0.052 }), ...[-1, 1].map((v) => kegel(0.014, 0.1, F.papier, { x: v * 0.062, y: 0.06, rz: -v * 0.75, n: 6 })));
    else kopf.push(kugel(0.042, '#d9a27c', { y: -0.008, n: 12 }), kugel(0.036, '#4a2416', { y: -0.032, z: 0.014, n: 10 }), kugel(0.05, STAHLHELL, { y: 0.016, s: [1, 0.75, 1], n: 12 }), rohr(0.086, 0.09, 0.01, STAHL, { y: 0.012, n: 14 }), quader(0.07, 0.008, 0.01, F.tinte, { y: -0.001, z: 0.04 }));
    k.push(gruppe(kopf, { y: 0.362 }));
    for (const [v, d] of [[-1, links], [1, rechts]]) k.push(rohr(0.02, 0.018, 0.1, STAHL, { x: v * 0.1 * breit, y: 0.245, z: 0.028, rx: -0.7, n: 8 }), kugel(0.022, F.holzTief, { x: v * 0.104 * breit, y: 0.21, z: 0.07, n: 8 }), d && gruppe(d, { x: v * 0.108 * breit, y: 0.21, z: 0.078 }));
    return k;
  };
  const waffe = {
    schild: () => [formen([[-0.062, 0.075], [0, 0.09], [0.062, 0.075], [0.056, -0.02], [0, -0.1], [-0.056, -0.02]], 0.016, F.tinte, { z: 0.018 }), formen([[-0.052, 0.066], [0, 0.078], [0.052, 0.066], [0.047, -0.016], [0, -0.084], [-0.047, -0.016]], 0.02, GIFT, { z: 0.02 }), gruppe(distel(1.5), { y: -0.012, z: 0.034 })],
    schwert: () => [formen([[-0.015, 0.03], [0.015, 0.03], [0.013, 0.31], [0, 0.35], [-0.013, 0.31]], 0.008, '#dfe7e8'), quader(0.1, 0.014, 0.018, F.messing, { y: 0.026 }), rohr(0.008, 0.008, 0.06, F.holzTief, { y: -0.01, n: 6 }), kugel(0.014, F.messing, { y: -0.045, n: 8 })],
    helmbarte: () => [rohr(0.008, 0.008, 0.62, F.holz, { y: 0.1, n: 6 }), kegel(0.014, 0.11, '#dfe7e8', { y: 0.46, n: 4 }), formen([[0, 0.02], [0.075, 0.055], [0.09, 0], [0.075, -0.055], [0, -0.02]], 0.009, '#dfe7e8', { y: 0.36 }), formen([[0, 0.016], [-0.065, -0.012], [0, -0.012]], 0.009, STAHLHELL, { y: 0.365 })],
    morgenstern: () => [rohr(0.01, 0.01, 0.2, F.holzTief, { y: 0.05, n: 6 }), kugel(0.036, STAHLHELL, { y: 0.18, n: 10 }), ...[[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0]].map(([a, b, c]) => kegel(0.01, 0.034, '#dfe7e8', { x: a * 0.045, y: 0.18 + b * 0.045, z: c * 0.045, rz: -Math.atan2(a, b || 1e-6), rx: c * 1.57, n: 4 }))],
    armbrust: () => [quader(0.02, 0.022, 0.17, F.holz, { z: 0.05 }), quader(0.17, 0.012, 0.014, STAHLHELL, { z: 0.11, y: 0.008 }), ...[-1, 1].map((v) => quader(0.1, 0.003, 0.003, F.papier, { x: v * 0.042, y: 0.01, z: 0.078, ry: v * 0.65 })), rohr(0.004, 0.004, 0.13, F.papier, { y: 0.018, z: 0.08, rx: Math.PI / 2, n: 5 }), kegel(0.009, 0.022, STAHL, { y: 0.018, z: 0.155, rx: Math.PI / 2, n: 4 })],
  };
  /** Ein Raubritter zu Pferd, Blick nach +z. Die Beinpaare sind einzeln, damit das Pferd galoppieren kann */
  const FELL = ['#2b211f', '#5a3424', '#75706c'];
  const reiter = (i = 0) => {
    const f = FELL[i % 3], k = [kugel(0.085, f, { y: 0.21, s: [0.8, 0.85, 1.75], n: 14 }), kugel(0.05, f, { y: 0.3, z: 0.155, s: [0.62, 1.7, 0.85], rx: 0.6, n: 10 }), kugel(0.04, f, { y: 0.375, z: 0.225, s: [0.72, 0.75, 1.65], rx: 0.5, n: 10 }), kugel(0.03, F.tinte, { y: 0.34, z: 0.125, s: [0.35, 2.2, 0.7], rx: 0.6, n: 8 }), kegel(0.026, 0.17, F.tinte, { y: 0.2, z: -0.18, rx: 2.5, n: 6 })];
    for (const v of [-1, 1]) k.push(kegel(0.011, 0.034, f, { x: v * 0.018, y: 0.42, z: 0.195, n: 4 }), quader(0.012, 0.11, 0.2, GIFT, { x: v * 0.069, y: 0.19, z: -0.01 }), gruppe(distel(1.2), { x: v * 0.077, y: 0.185, z: -0.01, ry: Math.PI / 2 }));
    k.push(quader(0.12, 0.014, 0.2, GIFT, { y: 0.283, z: -0.01 }));
    const mann = [{ helm: 'schnabel', links: gruppe(waffe.schild(), { ry: -0.5 }), rechts: gruppe(waffe.schwert(), { rz: -0.25, rx: 0.5 }), umhang: true }, { helm: 'topf', links: gruppe(waffe.schild(), { ry: -0.5 }), rechts: gruppe(waffe.morgenstern(), { rz: -0.4 }), breit: 1.15 }, { helm: 'hut', links: null, rechts: gruppe(waffe.helmbarte(), { rx: 0.5 }) }][i % 3];
    k.push(gruppe(ritter(mann), { y: 0.16, z: -0.02, s: 0.86 }));
    return k;
  };
  const pferdebein = (i = 0) => [-1, 1].flatMap((v) => [rohr(0.018, 0.013, 0.17, FELL[i % 3], { x: v * 0.036, y: -0.085, n: 6 }), quader(0.026, 0.022, 0.034, F.tinte, { x: v * 0.036, y: -0.165, z: 0.004 })]);
  /** Bockwindmühle, das Flügelkreuz ist einzeln */
  const muehle = () => [quader(0.05, 0.16, 0.05, F.holzTief, { y: 0.08 }), quader(0.3, 0.03, 0.04, F.holzTief, { y: 0.02, ry: 0.785 }), quader(0.3, 0.03, 0.04, F.holzTief, { y: 0.02, ry: -0.785 }), ...[0, 1, 2, 3, 4].map((i) => quader(0.23 + (i % 2) * 0.006, 0.066, 0.21, i % 2 ? F.holzHell : '#cf9660', { y: 0.18 + i * 0.062 })), ...[-1, 1].flatMap((v) => [0, 1, 2].map((j) => quader(0.075, 0.014, 0.26, j % 2 ? F.rotTief : F.rot, { x: v * (0.028 + j * 0.05), y: 0.545 - j * 0.047, rz: -v * 0.78 }))), formen([[-0.115, 0], [0.115, 0], [0, 0.12]], 0.2, F.holzHell, { y: 0.455 }), quader(0.05, 0.08, 0.01, F.licht, { y: 0.33, z: 0.106, leuchtet: true }), rohr(0.014, 0.014, 0.09, F.holzTief, { y: 0.44, z: 0.13, rx: Math.PI / 2, n: 7 }), quader(0.07, 0.012, 0.2, F.holz, { x: -0.02, y: 0.09, z: 0.17, rx: 0.75 })];
  const windrad = () => { const k = [kugel(0.024, F.messing, { n: 9 })]; for (let i = 0; i < 4; i++) { const t = [quader(0.012, 0.34, 0.012, F.holzTief, { y: 0.17 }), quader(0.07, 0.24, 0.006, F.papier, { x: 0.04, y: 0.21 })]; for (let j = 0; j < 4; j++) t.push(quader(0.078, 0.006, 0.01, F.holz, { x: 0.036, y: 0.1 + j * 0.073 })); k.push(gruppe(t, { rz: i * Math.PI / 2 + 0.3 })); } return k; };
  /** Baugerüst um einen Platz mit Halbmesser q und Höhe h */
  const geruest = (q = 0.3, h = 0.42) => {
    const k = [], n = 6, ort = (i) => [Math.cos((i / n) * 6.2832 + 0.5) * q, Math.sin((i / n) * 6.2832 + 0.5) * q];
    for (let i = 0; i < n; i++) {
      const [x, z] = ort(i), [a, b] = ort(i + 1), l = Math.hypot(a - x, b - z), ry = -Math.atan2(b - z, a - x), mx = (x + a) / 2, mz = (z + b) / 2;
      k.push(rohr(0.009, 0.011, h + 0.06, F.holzHell, { x, y: h / 2, z, n: 6 }));
      for (const y of [0.4, 0.85]) if (i !== 1 || y > 0.5) k.push(quader(l, 0.012, 0.05, i % 2 ? F.holz : F.holzHell, { x: mx, y: h * y, z: mz, ry }));
      k.push(gruppe([quader(Math.hypot(l, h * 0.42), 0.009, 0.009, F.holz, { rz: (i % 2 ? 1 : -1) * Math.atan2(h * 0.42, l) })], { x: mx, y: h * 0.62, z: mz, ry }));
    }
    const l = [quader(0.009, h * 1.02, 0.009, F.holzTief, { x: -0.025 }), quader(0.009, h * 1.02, 0.009, F.holzTief, { x: 0.025 })]; for (let j = 0; j < 6; j++) l.push(quader(0.05, 0.007, 0.007, F.holzTief, { y: (j / 6 - 0.42) * h })); const [x, z] = ort(1.5);
    k.push(gruppe([gruppe(l, { rx: -0.25 })], { x: x * 1.12, y: h * 0.45, z: z * 1.12 }));
    return k;
  };
  /** Marktstand mit gestreiftem Dach, drei Sorten Ware */
  const marktstand = (i = 0) => {
    const [a, b] = [[F.rot, F.papier], ['#2f7f8c', F.papier], [F.gold, F.torf]][i % 3], k = [];
    for (const x of [-0.07, 0.07]) for (const z of [-0.045, 0.045]) k.push(rohr(0.006, 0.007, z > 0 ? 0.13 : 0.16, F.holzTief, { x, y: z > 0 ? 0.065 : 0.08, z, n: 5 }));
    for (let j = 0; j < 5; j++) k.push(quader(0.037, 0.008, 0.135, j % 2 ? b : a, { x: -0.074 + j * 0.037, y: 0.15, rx: 0.3 }));
    k.push(quader(0.15, 0.05, 0.06, F.holz, { y: 0.026, z: 0.012 }), quader(0.16, 0.008, 0.07, F.holzHell, { y: 0.054, z: 0.012 }));
    const w = [[F.rot, '#7bbf4a', F.gold], ['#e9d3a0', F.holzHell, '#e9d3a0'], [F.torfHell, F.rosa, F.papier]][i % 3];
    for (let j = 0; j < 6; j++) k.push(kugel(0.014, w[j % 3], { x: -0.055 + j * 0.022, y: 0.067, z: 0.014 + (j % 2) * 0.016, n: 7 }));
    k.push(rohr(0.026, 0.022, 0.05, F.holz, { x: 0.115, y: 0.025, z: 0.02, n: 9 }), rohr(0.028, 0.028, 0.006, F.dunkelgrau, { x: 0.112, y: 0.034, z: 0.02, n: 9 }));
    return k;
  };
  /** Gemüsegarten mit Zaun für junge Siedlungen */
  const garten = () => { const k = [quader(0.2, 0.012, 0.14, '#7a4d2c', { y: 0.006 })]; for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) k.push(kugel(0.015, ['#7bbf4a', '#4f9b45', '#e98a3a'][i], { x: -0.076 + j * 0.038, y: 0.022, z: -0.045 + i * 0.045, n: 7 })); for (let j = 0; j < 7; j++) k.push(quader(0.01, 0.05, 0.008, F.holzHell, { x: -0.105 + j * 0.035, y: 0.025, z: 0.078 })); k.push(quader(0.22, 0.008, 0.006, F.holz, { y: 0.034, z: 0.082 })); return k; };
  /** Bewohner, Blick nach +z */
  const mensch = (i = 0) => { const [rock, hut] = [['#3f7f9a', '#7a4d2c'], ['#b5533c', '#f3e8d0'], ['#7d8f3a', '#4a2416']][i % 3]; return [teil(new T.CylinderGeometry(0.014, 0.03, 0.08, 8), rock, { y: 0.045 }), quader(0.034, 0.007, 0.03, F.holzTief, { y: 0.05 }), kugel(0.018, '#e2b08a', { y: 0.098, n: 9 }), i % 3 === 1 ? kugel(0.021, hut, { y: 0.103, z: -0.005, n: 8 }) : teil(new T.CylinderGeometry(0.01, 0.026, 0.02, 8), hut, { y: 0.115 }), ...[-1, 1].map((v) => rohr(0.006, 0.006, 0.045, rock, { x: v * 0.026, y: 0.063, z: 0.006, rz: v * 0.4, n: 5 }))]; };
  /** Ochsenkarren, Blick nach +z, mit Ladung je Rohstoff */
  const karren = (art = 'holz') => {
    const k = [kugel(0.06, '#8a5a3c', { y: 0.11, z: 0.2, s: [0.8, 0.85, 1.45], n: 12 }), kugel(0.036, '#8a5a3c', { y: 0.135, z: 0.3, s: [0.85, 0.9, 1.1], n: 10 }), kugel(0.02, '#e8c9a8', { y: 0.122, z: 0.33, n: 8 }), ...[-1, 1].flatMap((v) => [kegel(0.008, 0.045, F.papier, { x: v * 0.036, y: 0.165, z: 0.3, rz: -v * 0.9, n: 5 }), rohr(0.012, 0.01, 0.08, '#5f3a26', { x: v * 0.03, y: 0.04, z: 0.25, n: 6 }), rohr(0.012, 0.01, 0.08, '#5f3a26', { x: v * 0.03, y: 0.04, z: 0.15, n: 6 }), quader(0.009, 0.009, 0.24, F.holzTief, { x: v * 0.055, y: 0.11, z: 0.14 })])];
    k.push(quader(0.13, 0.014, 0.2, F.holz, { y: 0.09, z: -0.04 })); for (const v of [-1, 1]) k.push(quader(0.01, 0.045, 0.2, F.holzHell, { x: v * 0.066, y: 0.115, z: -0.04 })); k.push(quader(0.13, 0.04, 0.01, F.holzHell, { y: 0.112, z: -0.14 }));
    const l = { holz: () => [[-0.035, 0.115], [0.035, 0.115], [0, 0.165]].flatMap(([x, y]) => [rohr(0.03, 0.03, 0.22, F.holz, { x, y, z: -0.04, rx: Math.PI / 2, n: 9 }), rohr(0.024, 0.024, 0.226, F.holzHell, { x, y, z: -0.04, rx: Math.PI / 2, n: 9 })]), lehm: () => [0, 1, 2, 3, 4, 5].map((i) => quader(0.052, 0.034, 0.075, i % 2 ? F.torfHell : '#c98455', { x: (i % 2) * 0.056 - 0.028, y: 0.116 + (i > 3 ? 0.036 : 0), z: i > 3 ? -0.04 : -0.085 + Math.floor(i / 2) * 0.085 })), stein: () => [[-0.03, 0.125, -0.09], [0.03, 0.12, -0.03], [-0.025, 0.12, 0.02], [0.005, 0.165, -0.04]].map(([x, y, z], i) => brocken(0.042, i % 2 ? '#8f86bf' : '#aaa3d3', { x, y, z, ry: i })), stroh: () => [rohr(0.06, 0.06, 0.12, F.gold, { y: 0.155, z: -0.04, rz: Math.PI / 2, n: 14 }), rohr(0.045, 0.045, 0.124, F.goldTief, { y: 0.155, z: -0.04, rz: Math.PI / 2, n: 14 })], schafe: () => [gruppe(schaf(), { y: 0.09, z: -0.06, s: 0.42 })] }[art];
    return l ? [...k, ...l()] : k;
  };
  const radachse = () => [-1, 1].flatMap((v) => [teil(new T.TorusGeometry(0.048, 0.008, 5, 14), F.holzTief, { x: v * 0.082, ry: Math.PI / 2 }), ...[0, 1, 2].map((i) => quader(0.008, 0.09, 0.009, F.holzHell, { x: v * 0.082, rx: i * 1.047 }))]);
  /** Kleinzeug am Strand */
  const strandgut = {
    halme: () => { const r = zufall(9), k = []; for (let i = 0; i < 9; i++) k.push(kegel(0.009, 0.1 + r() * 0.06, i % 3 ? '#8fae5c' : '#b9c06a', { x: (r() - 0.5) * 0.09, y: 0.05, z: (r() - 0.5) * 0.09, rz: (r() - 0.5) * 0.8, rx: (r() - 0.5) * 0.8, n: 3 })); return mit(k, { biegt: 0.35, halm: true }); },
    steine: () => [brocken(0.06, '#9aa39a', { y: 0.02 }), brocken(0.04, '#b7bdb0', { x: 0.075, y: 0.012, z: 0.03, ry: 1 }), brocken(0.028, '#848f8a', { x: 0.02, y: 0.01, z: 0.075 })],
    muschel: () => [kugel(0.02, F.rosa, { y: 0.008, s: [1, 0.5, 0.8], n: 7 }), kugel(0.014, F.papier, { x: 0.05, y: 0.006, z: 0.03, s: [1, 0.5, 1], n: 7 })],
    treibholz: () => [rohr(0.014, 0.02, 0.24, '#b79a78', { y: 0.016, rz: 1.57, ry: 0.4, n: 6 }), rohr(0.008, 0.011, 0.1, '#b79a78', { x: 0.04, y: 0.03, z: 0.03, rz: 0.9, n: 5 })],
    fass: () => [rohr(0.036, 0.036, 0.09, F.holz, { y: 0.045, n: 10 }), rohr(0.038, 0.038, 0.01, F.dunkelgrau, { y: 0.025, n: 10 }), rohr(0.038, 0.038, 0.01, F.dunkelgrau, { y: 0.066, n: 10 }), quader(0.07, 0.06, 0.07, F.holzHell, { x: 0.09, y: 0.03, z: 0.02, ry: 0.4 })],
    klippe: () => [brocken(0.15, '#7f8a8c', { y: 0.0, s: [1, 0.9, 0.85] }), brocken(0.1, '#98a3a2', { x: 0.13, y: -0.02, z: 0.07, ry: 1 }), brocken(0.07, '#6d787c', { x: -0.12, y: -0.02, z: 0.08, ry: 2 })],
  };
  const nebel = () => {
    const k = [teil(new T.CylinderGeometry(0.4, 0.43, 0.05, 9), '#5b4a3c', { y: 0.025 }), teil(new T.CylinderGeometry(0.37, 0.39, 0.012, 9), '#7d6a52', { y: 0.054 })], y = 0.056;
    k.push(gruppe(ritter({ helm: 'schnabel', links: gruppe(waffe.schild(), { ry: -0.25 }), rechts: gruppe(waffe.schwert(), { rz: -0.2, rx: -0.12 }), umhang: true, breit: 1.12 }), { y, z: 0.13, s: 1.18 }));
    k.push(gruppe(ritter({ helm: 'hut', links: null, rechts: gruppe(waffe.helmbarte(), { rz: -0.06 }) }), { x: 0.24, y, z: -0.02, ry: 0.45, s: 1.05 }));
    k.push(gruppe(ritter({ helm: 'topf', links: gruppe(waffe.morgenstern(), { rz: 0.35 }), rechts: gruppe(waffe.schild(), { ry: 0.2 }), breit: 1.2 }), { x: -0.24, y, z: -0.03, ry: -0.45, s: 1.1 }));
    k.push(gruppe(ritter({ helm: 'hut', links: null, rechts: gruppe(waffe.armbrust(), { ry: -0.35 }) }), { x: 0.06, y: y + 0.06, z: -0.17, ry: -0.1 }), brocken(0.1, '#6b6259', { x: 0.06, y: y - 0.005, z: -0.17, s: [1.3, 0.8, 1] }));
    // Banner
    k.push(rohr(0.01, 0.012, 0.86, F.holzTief, { x: -0.1, y: 0.48, z: -0.2, n: 7 }), quader(0.2, 0.014, 0.014, F.holzTief, { x: -0.1, y: 0.86, z: -0.19 }), formen([[-0.09, 0], [0.09, 0], [0.09, -0.24], [0.045, -0.19], [0, -0.26], [-0.045, -0.19], [-0.09, -0.24]], 0.01, GIFT, { x: -0.1, y: 0.855, z: -0.183 }), gruppe(distel(2.5), { x: -0.1, y: 0.74, z: -0.172 }), kegel(0.018, 0.05, F.messing, { x: -0.1, y: 0.93, z: -0.2, n: 5 }));
    return k;
  };

  /* ---------- Bewohner und Beiwerk ---------- */
  const taucher = () => {
    const k = [], s = F.tinte;
    k.push(kugel(0.2, s, { y: 0.3, s: [0.94, 1.22, 0.92] }), kugel(0.185, F.papier, { y: 0.27, z: 0.045, s: [0.84, 1.13, 0.86] }));
    k.push(kugel(0.145, s, { y: 0.565, z: 0.01 }));
    for (const v of [-1, 1]) {
      k.push(kugel(0.098, '#edf1ea', { x: v * 0.066, y: 0.562, z: 0.045, s: [0.78, 0.92, 0.95] }));
      k.push(kugel(0.024, F.rot, { x: v * 0.13, y: 0.585, z: 0.078, s: [0.7, 1, 1], n: 12 }), kugel(0.017, s, { x: v * 0.138, y: 0.585, z: 0.082, s: [0.7, 1, 1], n: 10 }), kugel(0.006, F.papier, { x: v * 0.148, y: 0.592, z: 0.09, n: 6 }));
      k.push(kugel(0.15, '#24474f', { x: v * 0.172, y: 0.31, z: -0.035, s: [0.28, 1.06, 0.72], rz: v * 0.16, rx: 0.16 }));
      k.push(rohr(0.014, 0.014, 0.08, F.rot, { x: v * 0.07, y: 0.06, z: 0.02, n: 7 }));
      for (const a of [-0.45, 0, 0.45]) k.push(quader(0.024, 0.016, 0.105, F.rot, { x: v * 0.07 + Math.sin(a) * 0.045, y: 0.01, z: 0.058, ry: a }));
      k.push(quader(0.07, 0.012, 0.06, F.rot, { x: v * 0.07, y: 0.008, z: 0.05 }));
    }
    const schnabel = (z1, z2, h1, h2, f) => { const g = new T.CylinderGeometry(h2, h1, z2 - z1, 12); return teil(g, f, { y: 0.545, z: (z1 + z2) / 2, rx: Math.PI / 2, s: [0.46, 1, 1], weich: true }); };
    k.push(schnabel(0.12, 0.165, 0.088, 0.084, F.dunkelgrau), schnabel(0.165, 0.18, 0.086, 0.082, F.goldHell), schnabel(0.18, 0.23, 0.082, 0.062, F.rot), schnabel(0.23, 0.282, 0.062, 0.02, F.rot), kugel(0.02, F.rot, { y: 0.545, z: 0.282, s: [0.46, 1, 1], n: 10 }));
    k.push(kegel(0.07, 0.16, s, { y: 0.17, z: -0.2, rx: -2.1, n: 6, s: [1, 1, 0.5] }));
    return k;
  };
  const boot = (f = F.rot) => {
    const rumpf = new T.CylinderGeometry(0.13, 0.085, 0.09, 16);
    return [teil(rumpf, F.torf, { y: 0.045, s: [1.75, 1, 0.8] }), teil(new T.CylinderGeometry(0.137, 0.131, 0.018, 16), F.holzHell, { y: 0.094, s: [1.75, 1, 0.8] }), teil(new T.CylinderGeometry(0.112, 0.112, 0.006, 16), F.holz, { y: 0.102, s: [1.75, 1, 0.8] }),
      rohr(0.007, 0.009, 0.46, F.holzTief, { y: 0.31, n: 7 }), formen([[0.015, 0], [0.2, 0.02], [0.13, 0.2], [0.015, 0.36]], 0.012, f, { y: 0.15, ry: -0.16 }), formen([[-0.015, 0], [-0.16, 0.01], [-0.015, 0.3]], 0.012, F.papier, { y: 0.15, ry: 0.14 }), quader(0.06, 0.03, 0.004, f, { x: 0.03, y: 0.525 })];
  };
  /** Kogge der Insel: bauchiger Rumpf, zwei Kastelle, ein Rahsegel mit Tannenwappen. Bug zeigt nach -x */
  const kogge = () => {
    const k = [], halb = (x) => 0.15 * Math.sqrt(Math.max(0.06, 1 - (x / 0.47) ** 2)), bord = (x) => 0.15 + 0.42 * x * x;
    for (let i = 0; i < 9; i++) { // Spanten, zum Bug und zum Heck hin schmaler und höher
      const x = -0.4 + i * 0.1, b = halb(x), o = bord(x);
      k.push(quader(0.102, o + 0.05, b * 1.7, F.torf, { x, y: (o - 0.05) / 2 }));
      for (const v of [-1, 1]) for (let j = 0; j < 3; j++) k.push(quader(0.104, 0.03, 0.014, j % 2 ? F.holzHell : F.holz, { x, y: o - 0.018 - j * 0.045, z: v * (b * 0.85 + 0.006 - j * 0.006) }));
    }
    k.push(quader(0.7, 0.012, 0.21, F.holzHell, { y: 0.14 }), quader(0.03, 0.3, 0.03, F.holzTief, { x: -0.47, y: 0.13, rz: 0.4 }), quader(0.03, 0.26, 0.03, F.holzTief, { x: 0.46, y: 0.12 }), rohr(0.009, 0.013, 0.26, F.holzTief, { x: -0.56, y: 0.31, rz: 1.05, n: 7 }));
    for (const [x, b, y] of [[-0.34, 0.17, 0.235], [0.34, 0.22, 0.25]]) { // Kastelle mit Zinnen
      k.push(quader(b, 0.02, 0.25, F.holz, { x, y }));
      for (const v of [-1, 1]) { k.push(quader(b, 0.035, 0.014, F.holzHell, { x, y: y + 0.026, z: v * 0.118 })); for (const u of [-0.4, 0, 0.4]) k.push(quader(b * 0.2, 0.03, 0.016, F.holzHell, { x: x + u * b, y: y + 0.056, z: v * 0.118 })); }
      for (const u of [-0.42, 0.42]) k.push(quader(0.014, 0.045, 0.24, F.holzHell, { x: x + u * b, y: y + 0.03 }));
    }
    k.push(rohr(0.012, 0.018, 0.78, F.holzTief, { x: 0.02, y: 0.5, n: 8 }), rohr(0.011, 0.011, 0.6, F.holzTief, { x: 0, y: 0.76, rx: Math.PI / 2, n: 7 }), rohr(0.045, 0.034, 0.06, F.holz, { x: 0.02, y: 0.86, n: 10 }));
    for (const v of [-1, 1]) for (const x of [-0.24, 0.26]) k.push(rohr(0.0035, 0.0035, Math.hypot(0.62, x, 0.11), F.holzTief, { x: x / 2 + 0.01, y: 0.51, z: v * 0.055, rz: Math.atan2(x, 0.62), rx: v * 0.17, n: 4 }));
    // geblähtes Segel in Bahnen, vorne und hinten sichtbar
    const bahnen = 7, hoch = 8, b = 0.56, hh = 0.46;
    const ort = (i, j) => { const u = i / bahnen - 0.5, v = j / hoch; return [-0.02 - Math.sin(v * Math.PI * 0.86) * 0.13 * (1 - 2.2 * u * u), 0.75 - v * hh, u * b * (1 - 0.08 * v)]; };
    for (let i = 0; i < bahnen; i++) {
      const p = [];
      for (let j = 0; j < hoch; j++) { const [a, c, d, e] = [ort(i, j), ort(i + 1, j), ort(i + 1, j + 1), ort(i, j + 1)]; p.push(...a, ...e, ...d, ...a, ...d, ...c); for (const q of [a, d, e, a, c, d]) p.push(q[0] + 0.007, q[1], q[2]); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
      k.push(teil(g, i % 2 ? F.rot : F.papier));
    }
    k.push(formen([[0, 0], [0.17, 0.02], [0.12, 0.035], [0.17, 0.06], [0, 0.07]], 0.006, F.gold, { x: 0.02, y: 0.87, ry: Math.PI }));
    for (const x of [-0.18, -0.06, 0.06, 0.18]) for (const v of [-1, 1]) k.push(teil(new T.CylinderGeometry(0.036, 0.036, 0.012, 12), Math.abs(x) > 0.1 ? F.gold : F.papier, { x, y: bord(x) - 0.02, z: v * (halb(x) * 0.85 + 0.022), rx: Math.PI / 2 }), kugel(0.012, F.rot, { x, y: bord(x) - 0.02, z: v * (halb(x) * 0.85 + 0.03), n: 8 }));
    return k;
  };
  /** Möwe, Schnabel nach -x, Flügel einzeln: v = -1 oder 1 */
  const moewe = () => [kugel(0.05, F.papier, { s: [1.9, 0.72, 0.72], n: 12 }), kugel(0.034, F.papier, { x: -0.1, y: 0.018, n: 10 }), kegel(0.012, 0.045, F.gold, { x: -0.148, y: 0.012, rz: Math.PI / 2, n: 5 }), formen([[0.07, -0.03], [0.17, -0.045], [0.17, 0.045], [0.07, 0.03]], 0.008, F.papier, { rx: -Math.PI / 2 })];
  const fluegel = (v) => [formen([[-0.05, 0], [0.045, 0], [0.05, 0.13], [-0.03, 0.14]], 0.009, F.papier, { rx: v * Math.PI / 2 }), formen([[-0.03, 0.14], [0.05, 0.13], [0.085, 0.27]], 0.008, '#8b9aa0', { rx: v * Math.PI / 2 })];
  /** Atemfontäne des Wals, Ursprung am Blasloch */
  const fontaene = () => {
    const k = [rohr(0.018, 0.026, 0.13, F.wasserHell, { y: 0.06, n: 9 }), kugel(0.042, F.papier, { y: 0.165, n: 10 })];
    for (let i = 0; i < 6; i++) { const a = i * 1.047; k.push(kugel(0.034, F.gischt, { x: Math.cos(a) * 0.075, y: 0.14 - (i % 2) * 0.02, z: Math.sin(a) * 0.075, n: 10 })); }
    return k;
  };
  const wal = () => [...walLeib(), gruppe(fontaene(), { x: -0.1, y: 0.4 })];
  const walLeib = () => {
    const f = '#3c84a0', k = [];
    k.push(kugel(0.3, f, { y: 0.17, s: [1.5, 0.82, 0.95], n: 26 }), kugel(0.285, F.papier, { x: -0.04, y: 0.115, s: [1.46, 0.6, 0.94], n: 24 }));
    k.push(kugel(0.16, f, { x: 0.43, y: 0.18, s: [1.4, 0.78, 0.7], rz: 0.35 }), kugel(0.09, f, { x: 0.62, y: 0.29, s: [1.3, 0.8, 0.7], rz: 0.85 }));
    for (const v of [-1, 1]) k.push(kugel(0.11, f, { x: 0.7, y: 0.4, z: v * 0.1, s: [0.72, 0.2, 1.1], ry: v * 0.5, rz: 0.4 }), kugel(0.1, '#1c4a5c', { x: -0.12, y: 0.09, z: v * 0.28, s: [0.9, 0.2, 1.1], ry: v * 0.7, rx: v * 0.4 }), kugel(0.02, F.tinte, { x: -0.33, y: 0.2, z: v * 0.2, n: 10 }), kugel(0.007, F.papier, { x: -0.342, y: 0.208, z: v * 0.215, n: 6 }));
    return k;
  };
  const kiefer = (h, r, n = 5) => mit((() => { const k = [rohr(h * 0.04, h * 0.055, h * 0.24, F.holzTief, { y: h * 0.12, n: 7 })]; const ton = ['#2f8453', '#277347', '#3b8f58'][Math.floor(r() * 3)]; for (let i = 0; i < n; i++) { const t = i / n, a = r() * 3; k.push(kegel(h * 0.29 * (1 - t * 0.72), h * 0.32, i % 2 ? ton : F.gruenTief, { y: h * (0.3 + t * 0.64), n: 9, ry: a, rx: (r() - 0.5) * 0.08 }), kegel(h * 0.2 * (1 - t * 0.72), h * 0.16, '#5aa765', { y: h * (0.375 + t * 0.64), n: 9, ry: a + 0.3 })); } return k; })(), { biegt: 0.05, krone: h });
  const laubbaum = (h, r) => mit((() => { const f = ['#6fae4c', '#86bb52', '#5c9d49'][Math.floor(r() * 3)], k = [rohr(h * 0.05, h * 0.075, h * 0.5, F.holzTief, { y: h * 0.25, n: 7 })]; for (const [x, y, z, q] of [[0, 0.72, 0, 0.27], [0.17, 0.6, 0.07, 0.2], [-0.17, 0.62, 0.05, 0.2], [0.02, 0.6, -0.16, 0.2], [0.03, 0.56, 0.17, 0.17]]) k.push(brocken(h * q, f, { x: x * h, y: y * h, z: z * h, ry: r() * 3, rx: r() * 3 })); return k; })(), { biegt: 0.04, krone: h });
  const pilz = (s = 1) => [rohr(0.01 * s, 0.013 * s, 0.045 * s, F.papier, { y: 0.022 * s, n: 6 }), teil(new T.SphereGeometry(0.03 * s, 9, 5, 0, 6.2832, 0, 1.5708), F.rot, { y: 0.036 * s })];
  /** Schaf, Blick nach vorn (+z) */
  const schaf = (grast = false) => [...schafLeib(), gruppe(schafKopf(), grast ? { y: 0.1, z: 0.25, rx: 0.8 } : { y: 0.31, z: 0.21, rx: 0.15 })];
  const schafLeib = () => {
    const k = [kugel(0.15, F.papier, { y: 0.2, s: [0.92, 0.86, 1.2] })], w = '#f3f4ec';
    for (const [x, y, z, r] of [[0, 0.3, 0.06, 0.09], [0, 0.3, -0.08, 0.09], [0.09, 0.24, 0.08, 0.085], [-0.09, 0.24, 0.08, 0.085], [0.095, 0.23, -0.07, 0.09], [-0.095, 0.23, -0.07, 0.09], [0.08, 0.15, 0.1, 0.075], [-0.08, 0.15, 0.1, 0.075], [0, 0.22, -0.18, 0.07], [0, 0.24, 0.16, 0.08]]) k.push(kugel(r, w, { x, y, z, n: 12 }));
    for (const x of [-0.07, 0.07]) for (const z of [-0.09, 0.1]) k.push(rohr(0.02, 0.017, 0.13, F.tinte, { x, y: 0.06, z, n: 7 }));
    return k;
  };
  const schafKopf = () => {
    const kopf = [kugel(0.07, '#24474f', { z: 0.05, s: [0.82, 0.95, 1.25], n: 14 }), kugel(0.055, F.papier, { y: 0.05, z: 0.005, n: 10 })];
    for (const v of [-1, 1]) kopf.push(kugel(0.035, F.tinte, { x: v * 0.08, y: 0.015, s: [1.3, 0.5, 0.7], rz: -v * 0.4, n: 10 }), kugel(0.013, F.papier, { x: v * 0.045, y: 0.02, z: 0.095, n: 8 }), kugel(0.007, F.tinte, { x: v * 0.049, y: 0.021, z: 0.106, n: 6 }));
    return kopf;
  };
  const ballen = (r) => { const k = [teil(new T.CylinderGeometry(r, r, r * 1.5, 20), F.gold, { y: r, rz: Math.PI / 2 })]; for (const v of [-1, 1]) for (const [u, f] of [[0.86, F.goldHell], [0.6, F.goldTief], [0.5, F.goldHell], [0.24, F.goldTief]]) k.push(teil(new T.CylinderGeometry(r * u, r * u, 0.008, 18), f, { x: v * (r * 0.75 + (1 - u) * 0.012), y: r, rz: Math.PI / 2 })); for (const x of [-0.4, 0.4]) k.push(teil(new T.TorusGeometry(r * 1.005, 0.007, 5, 24), F.holz, { x: r * x, y: r, ry: Math.PI / 2 })); return k; };
  const garbe = () => { const k = [kegel(0.1, 0.24, F.gold, { y: 0.12, n: 9 }), teil(new T.CylinderGeometry(0.105, 0.035, 0.15, 9), F.goldHell, { y: 0.24 }), rohr(0.048, 0.048, 0.03, F.holz, { y: 0.17, n: 9 })]; for (let i = 0; i < 9; i++) { const a = i * 0.698; k.push(kegel(0.022, 0.09, i % 2 ? F.goldHell : F.gold, { x: Math.cos(a) * 0.085, y: 0.345, z: Math.sin(a) * 0.085, n: 5 })); } k.push(kegel(0.03, 0.1, F.goldHell, { y: 0.35, n: 5 })); return k; };
  const krug = () => [kugel(0.1, F.torfHell, { y: 0.09, s: [1, 0.95, 1] }), rohr(0.06, 0.05, 0.07, F.torfHell, { y: 0.2, n: 14 }), rohr(0.045, 0.045, 0.008, F.torf, { y: 0.234, n: 14 }), ring(0.1, 0.008, '#f6d3a6', { y: 0.1 })];

  /* ---------- Landfelder ---------- */
  const H = 0.16;
  const platte = (r, h, f, y) => teil(new T.CylinderGeometry(r, r * 1.012, h, 6), f, { y });
  const boden = (f, seite) => [platte(0.955, H * 0.62, seite, H * 0.31), platte(0.955, H * 0.38, f, H * 0.81)];
  /** Hügel, der weich in die Farbe des Bodens ausläuft */
  const huegel = (x, z, r, h, f, auslauf) => mit(teil(new T.SphereGeometry(r, 16, 5, 0, 6.2832, 0, 1.5708), f, { x, y: H - 0.004, z, s: [1, h / r, 1], weich: true }), { auslauf });
  /** Standplätze der Schafe auf der Wiese */
  const HERDE = [{ x: -0.38, y: H + 0.08, z: -0.38, s: 0.9, ry: 0.5, grast: false }, { x: 0.08, y: H, z: -0.22, s: 0.75, ry: -0.5, grast: true }, { x: -0.46, y: H + 0.03, z: 0.3, s: 0.62, ry: 2.6, grast: true }];
  /** Lauf des Baches über die Wiese: x, z und halbe Breite */
  const PRIEL = [[0.3, -0.72, 0.13], [0.36, -0.56, 0.14], [0.47, -0.42, 0.15], [0.52, -0.26, 0.15], [0.47, -0.1, 0.15], [0.5, 0.06, 0.15], [0.6, 0.2, 0.14], [0.7, 0.32, 0.11]];
  /** brett: Fassung für das Spielbrett, dort liefert das Bodenbild den Rest. 'grob' spart Halme */
  const land = {
    hain: () => { const r = zufall(12), k = boden(F.gruen, F.torf); k.push(huegel(-0.4, -0.3, 0.42, 0.07, F.gruenHell, F.gruen), huegel(0.38, -0.12, 0.4, 0.06, F.gruenHell, F.gruen)); for (const [x, z, h, laub] of [[-0.46, -0.36, 0.62], [-0.18, -0.6, 0.5], [0.1, -0.42, 0.72], [0.42, -0.42, 0.5, 1], [0.62, 0.02, 0.46], [-0.68, -0.04, 0.5], [-0.3, -0.12, 0.42, 1], [0.32, -0.08, 0.46], [-0.74, 0.24, 0.32], [0.6, 0.36, 0.36, 1], [-0.12, -0.28, 0.5], [0.66, -0.24, 0.36], [0.22, -0.7, 0.36]]) k.push(gruppe((laub ? laubbaum : kiefer)(h, r), { x, y: H, z, rz: (r() - 0.5) * 0.06 }));
      for (const [x, z, s] of [[-0.3, 0.2, 1], [-0.34, 0.24, 0.7], [0.44, 0.52, 0.9]]) k.push(gruppe(pilz(s), { x, y: H, z }));
      for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = 0.35 + r() * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x, z - 0.42) < 0.3) continue; for (const v of [-1, 0, 1]) k.push(mit(kegel(0.013, 0.075, '#7cc276', { x: x + v * 0.014, y: H + 0.03, z, rz: -v * 0.4, n: 3 }), { biegt: 0.5, halm: true })); }
      k.push(rohr(0.055, 0.065, 0.06, F.holz, { x: -0.36, y: H + 0.03, z: 0.7, n: 10 }), rohr(0.047, 0.047, 0.006, F.holzHell, { x: -0.36, y: H + 0.062, z: 0.7, n: 10 }), rohr(0.007, 0.007, 0.15, F.holzHell, { x: -0.32, y: H + 0.12, z: 0.7, rz: -0.7, n: 6 }), quader(0.045, 0.035, 0.012, F.dunkelgrau, { x: -0.365, y: H + 0.075, z: 0.7, rz: -0.7 }));
      for (const [i, [x, z]] of [[-0.52, 0.5], [-0.42, 0.52], [-0.47, 0.5]].entries()) k.push(rohr(0.045, 0.045, 0.24, F.holz, { x, y: H + (i === 2 ? 0.125 : 0.045), z, rx: Math.PI / 2, ry: 0.4, n: 10 }), rohr(0.036, 0.036, 0.25, F.holzHell, { x, y: H + (i === 2 ? 0.125 : 0.045), z, rx: Math.PI / 2, ry: 0.4, n: 10 })); return k; },
    grube: () => { const r = zufall(8), k = boden(F.moor, F.torf); k.push(huegel(-0.34, -0.5, 0.4, 0.1, F.heide, F.moor), huegel(0.34, -0.54, 0.34, 0.08, '#a9709a', F.moor)); for (let i = 0; i < 16; i++) k.push(brocken(0.028 + r() * 0.018, r() > 0.5 ? '#d48fb4' : F.heide, { x: -0.62 + r() * 1.24, y: H + 0.07 * r() + 0.02, z: -0.72 + r() * 0.34 })); k.push(teil(new T.CylinderGeometry(0.2, 0.2, 0.012, 14), '#f6d3a6', { x: 0.5, y: H + 0.002, z: 0.1, s: [1, 1, 0.62] }), teil(new T.CylinderGeometry(0.15, 0.15, 0.012, 14), '#f6d3a6', { x: -0.52, y: H + 0.002, z: 0.46, s: [1.1, 1, 0.6] })); const st = [[0, 0, 3], [1, 0.08, 2], [2, 0.16, 1]]; for (const [e, , n] of st) for (let i = 0; i < n; i++) for (const z of e < 2 ? [-0.055, 0.055] : [0]) k.push(quader(0.17, 0.075, 0.1, (i + e) % 2 ? F.torfHell : '#b9764d', { x: -0.34 + (i - (n - 1) / 2) * 0.18, y: H + 0.04 + e * 0.078, z: -0.12 + z, ry: (r() - 0.5) * 0.1 })); k.push(gruppe([teil(new T.SphereGeometry(0.17, 12, 7, 0, 6.2832, 0, 1.5708), '#b9683f', { s: [1, 1.05, 1] }), rohr(0.045, 0.06, 0.12, '#8c4c2e', { y: 0.21, n: 9 }), rohr(0.052, 0.052, 0.02, F.torf, { y: 0.27, n: 9 }), quader(0.11, 0.1, 0.06, '#8c4c2e', { y: 0.05, z: 0.15 }), quader(0.065, 0.07, 0.064, F.licht, { y: 0.04, z: 0.151, leuchtet: true }), ...[0, 1, 2, 3, 4].map((i) => quader(0.05, 0.03, 0.015, '#d08a5c', { x: Math.sin(i * 1.3 - 2.4) * 0.166, y: 0.06 + (i % 2) * 0.05, z: Math.cos(i * 1.3 - 2.4) * 0.166, ry: i * 1.3 - 2.4 }))], { x: 0.36, y: H, z: -0.28, ry: -0.25 }));
      for (const [q, h, f] of [[0.25, 0.002, '#8c4c2e'], [0.19, 0.004, '#7a3f26'], [0.12, 0.006, '#5f301d']]) k.push(teil(new T.CylinderGeometry(q, q, 0.012, 11), f, { x: -0.5, y: H + h, z: 0.2, s: [1, 1, 0.7] }));
      k.push(gruppe(krug(), { x: 0.62, y: H, z: 0.4 }), gruppe(krug(), { x: 0.44, y: H, z: 0.52, s: 0.7 }), gruppe(krug(), { x: -0.7, y: H, z: -0.12, s: 0.8 })); k.push(gruppe([rohr(0.012, 0.012, 0.3, F.rot, { y: 0.25, n: 7 }), quader(0.09, 0.018, 0.02, F.rot, { y: 0.4 }), quader(0.085, 0.13, 0.014, F.grau, { y: 0.06 })], { x: 0.1, y: H, z: -0.02, rz: -0.2, ry: 0.4 })); return k; },
    wiese: (brett = false) => {
      const r = zufall(21), k = boden('#74c39c', '#4f9f80');
      for (const [x, z, ry, n] of [[-0.18, 0.02, 0.35, 3], [0.2, -0.6, -0.25, 2]]) { const z0 = []; for (let i = 0; i <= n; i++) z0.push(quader(0.018, 0.12, 0.018, F.holz, { x: i * 0.15, y: 0.055, rz: (r() - 0.5) * 0.12 })); for (const y of [0.05, 0.09]) z0.push(quader(n * 0.15 + 0.04, 0.014, 0.01, F.holzHell, { x: n * 0.075, y, z: 0.01 })); k.push(gruppe(z0, { x: x - n * 0.075, y: H, z, ry })); }
      k.push(huegel(-0.42, -0.42, 0.4, 0.09, '#a3dca6', '#74c39c'), huegel(-0.5, 0.36, 0.34, 0.05, '#a3dca6', '#74c39c'));
      // Priel, der sich durch die Wiese schlängelt
      const lauf = PRIEL.slice(1).flatMap((b, i) => [0, 0.2, 0.4, 0.6, 0.8].map((u) => PRIEL[i].map((v, j) => v + (b[j] - v) * u)));
      if (!brett) for (const [x, z, q] of lauf) k.push(teil(new T.CylinderGeometry(q + 0.045, q + 0.045, 0.012, 16), F.sand, { x, y: H + 0.001, z }), teil(new T.CylinderGeometry(q, q, 0.012, 16), F.wasser, { x, y: H + 0.007, z }), teil(new T.CylinderGeometry(q * 0.4, q * 0.4, 0.012, 14), F.wasserHell, { x, y: H + 0.01, z }));
      if (!brett) for (const { grast, ...o } of HERDE) k.push(gruppe(schaf(grast), o));
      if (brett) for (const [i, [x, z, q]] of lauf.entries()) if (i % 4 === 1) for (let j = 0; j < 4; j++) { // Schilf und Kiesel am Ufer
        const v = i % 8 === 1 ? 1 : -1, xx = x + v * (q + 0.035) + (r() - 0.5) * 0.05, zz = z + (r() - 0.5) * 0.09;
        if (Math.abs(xx) * 0.58 + Math.abs(zz) < 0.86) k.push(j ? mit(kegel(0.011, 0.13 + r() * 0.05, j % 2 ? '#8fae5c' : '#5f9a55', { x: xx, y: H + 0.06, z: zz, rz: (r() - 0.5) * 0.3, n: 3 }), { biegt: 0.35, halm: true }) : brocken(0.026, '#b9beb2', { x: x + v * (q + 0.02), y: H + 0.008, z: z + 0.05 }));
      }
      for (let i = 0; i < 26; i++) { const x = -0.75 + r() * 1.5, z = -0.7 + r() * 1.4; if (Math.abs(x) * 0.58 + Math.abs(z) > 0.86 || Math.hypot(x, z - 0.42) < 0.3 || lauf.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + 0.08)) continue; k.push(mit([-1, 0, 1].map((v) => kegel(0.013, 0.1, v ? '#4ba383' : '#7cc99a', { x: x + v * 0.016, y: H + 0.04, z, rz: -v * 0.35, n: 3 })), { biegt: 0.45, halm: true })); if (i % 2 === 0) k.push(kugel(0.02, [F.rosa, F.papier, F.goldHell][i % 3], { x: x + 0.03, y: H + 0.07, z, n: 8 })); }
      return k;
    },
    halm: (brett = false) => {
      const r = zufall(5), k = boden(F.gold, F.goldTief), eng = brett === 'grob' ? 1.45 : 1;
      if (brett) { // stehendes Korn in Reihen, dazwischen Platz für Ballen, Garben, Mühle und Zahl
        const frei = [[-0.32, -0.3, 0.27], [0.2, -0.55, 0.2], [0.42, -0.22, 0.24], [0.62, 0.12, 0.13], [-0.66, 0.22, 0.13], [0.14, -0.14, 0.13], [0, 0.42, 0.3]];
        for (let z = -0.76; z < 0.8; z += 0.068 * eng) for (let x = -0.8; x < 0.82; x += 0.058 * eng) {
          const a = x + (r() - 0.5) * 0.035, b = z + (r() - 0.5) * 0.02, h = 0.12 + r() * 0.05;
          if (Math.abs(a) * 0.58 + Math.abs(b) > 0.8 || Math.abs(a) > 0.77 || frei.some(([u, v, q]) => Math.hypot(a - u, b - v) < q)) continue;
          k.push(mit(kegel(0.022 * eng, h, ['#f8d469', '#edb22f', '#f3c84e'][Math.floor(r() * 3)], { x: a, y: H + h / 2 - 0.005, z: b, ry: r() * 6, rz: (r() - 0.5) * 0.25, n: 3 }), { biegt: 0.42, krone: 0.13, halm: true }));
        }
      } else for (let z = -0.68; z < 0.72; z += 0.115) for (let x = -0.74; x < 0.76; x += 0.095) { if (Math.abs(x) * 0.58 + Math.abs(z) > 0.8 || Math.hypot(x, z - 0.42) < 0.28) continue; k.push(kegel(0.014, 0.05 + r() * 0.03, r() > 0.5 ? F.goldHell : F.goldTief, { x: x + r() * 0.03, y: H + 0.03, z, n: 4 })); }
      k.push(gruppe(ballen(0.2), { x: -0.32, y: H, z: -0.3, ry: 0.5 }), gruppe(ballen(0.14), { x: 0.2, y: H, z: -0.55, ry: -0.4 }));
      k.push(gruppe(taucher(), { x: -0.32, y: H + 0.39, z: -0.3, s: 0.46, ry: 0.4 }));
      for (const [x, z, q] of [[0.42, -0.22, 1], [0.62, 0.12, 0.8], [-0.66, 0.22, 0.85], [0.14, -0.14, 0.7]]) k.push(gruppe(garbe(), { x, y: H, z, s: q, ry: r() * 3 }));
      return k;
    },
    basalt: () => {
      const r = zufall(31), k = boden('#5f5794', '#3a3268'), q = 0.098;
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 2; b++) {
        const x = (a + (b & 1) / 2) * q * 1.76, z = b * q * 1.53 - 0.1, d = Math.hypot(x * 1.05, (z + 0.32) * 1.35);
        if (d > 0.62 || Math.abs(x) * 0.58 + Math.abs(z) > 0.76 || Math.hypot(x, z - 0.42) < 0.34) continue;
        const h = Math.max(0.05, 0.62 * (1 - d / 0.68) + r() * 0.14), f = r(); if (x > 0.36 && z > -0.2) continue;
        k.push(teil(new T.CylinderGeometry(q, q, h, 6), f > 0.6 ? '#8f86bf' : f > 0.3 ? '#6f669f' : '#554b86', { x, y: H + h / 2 - 0.01, z }), teil(new T.CylinderGeometry(q * 0.93, q, 0.014, 6), '#c6bfe2', { x, y: H + h - 0.004, z }));
      }
      k.push(gruppe([quader(0.022, 0.44, 0.022, F.holz, { y: 0.22, rz: 0.12 }), quader(0.022, 0.44, 0.022, F.holz, { x: 0.1, y: 0.22, rz: -0.12 }), quader(0.024, 0.024, 0.4, F.holzHell, { x: 0.05, y: 0.43, z: 0.12, rx: -0.3 }), rohr(0.035, 0.035, 0.1, F.holzTief, { x: 0.05, y: 0.16, rz: Math.PI / 2, n: 9 }), rohr(0.004, 0.004, 0.26, F.papier, { x: 0.05, y: 0.33, z: 0.29, n: 4 }), quader(0.1, 0.07, 0.08, '#b5accf', { x: 0.05, y: 0.18, z: 0.29 })], { x: 0.5, y: H, z: -0.02, ry: -0.5, s: 0.9 }));
      for (const [x, z, y, ry] of [[0.34, 0.66, 0, 0.3], [0.45, 0.6, 0, 0.5], [0.4, 0.63, 0.07, 0.1], [-0.36, 0.66, 0, -0.3]]) k.push(quader(0.11, 0.07, 0.08, y ? '#c6bfe2' : '#a59bc9', { x, y: H + 0.035 + y, z, ry }));
      for (const [x, z, s] of [[0.62, 0.3, 0.08], [0.5, 0.46, 0.055], [-0.62, 0.3, 0.09], [-0.48, 0.48, 0.05]]) k.push(brocken(s, '#8f86bf', { x, y: H + s * 0.4, z }));
      return k;
    },
    geysir: () => {
      const r = zufall(41), k = boden('#ecd2ad', '#b98863'), duene = (x, z, a, b, h, ry, f) => k.push(mit(teil(new T.SphereGeometry(1, 16, 5, 0, 6.2832, 0, 1.5708), f, { x, y: H - 0.004, z, ry, s: [a, h, b], weich: true }), { auslauf: '#ecd2ad' }));
      duene(-0.42, -0.42, 0.42, 0.2, 0.13, 0.4, '#e2b68e'); duene(0.38, -0.56, 0.4, 0.17, 0.1, -0.3, '#d9a37c'); duene(0.6, 0.2, 0.2, 0.32, 0.09, 0.2, '#e2b68e'); duene(-0.62, 0.3, 0.2, 0.3, 0.08, -0.35, '#d9a37c');
      // Gerippe eines gestrandeten Wals, längst vom Sand überweht
      const kn = '#fbf4e2', g = [];
      for (let i = 0; i < 8; i++) { const x = -0.34 + i * 0.1, q = 0.2 - Math.abs(i - 2.5) * 0.022; g.push(kugel(0.03, kn, { x, y: 0.05, n: 8 })); if (i < 7) g.push(teil(new T.TorusGeometry(q, 0.013, 6, 14, Math.PI), kn, { x, y: 0.02, ry: Math.PI / 2 })); }
      g.push(kugel(0.1, kn, { x: -0.52, y: 0.07, s: [1.5, 0.7, 0.9], n: 12 }), kugel(0.034, '#8a6a4c', { x: -0.53, y: 0.085, z: 0.076, s: [1, 0.8, 0.45], n: 10 }), kugel(0.034, '#8a6a4c', { x: -0.53, y: 0.085, z: -0.076, s: [1, 0.8, 0.45], n: 10 }));
      k.push(gruppe(g, { x: 0.02, y: H + 0.02, z: -0.42, ry: 0.22 }));
      // Felsnadeln und dürre Büsche
      for (const [x, z, h, b] of [[0.68, -0.18, 0.34, 0.08], [0.6, -0.3, 0.22, 0.07], [-0.74, 0.02, 0.24, 0.08]]) k.push(teil(new T.CylinderGeometry(b * 0.55, b, h, 6), '#b5694a', { x, y: H + h / 2, z, ry: r() * 3 }), teil(new T.CylinderGeometry(b * 0.8, b * 0.55, h * 0.16, 6), '#cf8a63', { x, y: H + h, z }));
      for (const [x, z] of [[-0.4, 0.62], [0.42, 0.56], [0.72, 0.02], [-0.7, -0.2]]) for (let i = 0; i < 6; i++) { const a = i * 1.05; k.push(rohr(0.003, 0.006, 0.11, '#7a5a34', { x: x + Math.cos(a) * 0.025, y: H + 0.05, z: z + Math.sin(a) * 0.025, rx: Math.sin(a) * 0.6, rz: -Math.cos(a) * 0.6, n: 4 })); }
      return k;
    },
  };

  const bildflaeche = (zeichne, g = 256) => { const c = document.createElement('canvas'); c.width = c.height = g; zeichne(c.getContext('2d'), g); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const zahl = (n) => {
    const rot = n === 6 || n === 8, d = 6 - Math.abs(7 - n);
    const t = bildflaeche((c, g) => { c.fillStyle = F.papier; c.fillRect(0, 0, g, g); c.fillStyle = rot ? '#d83a26' : F.tinte; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${n > 9 ? 128 : 146}px Skranji, sans-serif`; c.fillText(n, g / 2, g * 0.47); for (let i = 0; i < d; i++) { c.beginPath(); c.arc(g / 2 + (i - (d - 1) / 2) * 25, g * 0.8, 9, 0, 7); c.fill(); } });
    const deckel = new T.Mesh(new T.CircleGeometry(0.215, 32), new T.MeshLambertMaterial({ map: t }));
    deckel.rotation.x = -Math.PI / 2; deckel.position.y = 0.0515; deckel.receiveShadow = true;
    return [teil(new T.CylinderGeometry(0.235, 0.235, 0.05, 32), F.tinte, { y: 0.025 }), deckel];
  };
  const wuerfel = (oben = 6, rot = true) => {
    const f = rot ? F.rot : F.papier, p = rot ? F.papier : F.tinte, k = [], b = 0.17;
    for (const [x, y, z] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) k.push(quader(b * 2 + (x ? 0.06 : 0), b * 2 + (y ? 0.06 : 0), b * 2 + (z ? 0.06 : 0), f));
    for (const a of [-1, 1]) for (const c of [-1, 1]) { k.push(rohr(0.03, 0.03, b * 2, f, { x: a * b, z: c * b, weich: true }), rohr(0.03, 0.03, b * 2, f, { x: a * b, y: c * b, rx: Math.PI / 2, weich: true }), rohr(0.03, 0.03, b * 2, f, { y: a * b, z: c * b, rz: Math.PI / 2, weich: true })); for (const d of [-1, 1]) k.push(kugel(0.03, f, { x: a * b, y: c * b, z: d * b, n: 10 })); }
    const muster = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
    const q = 0.1, w = 0.2015, vorn = oben === 6 || oben === 1 ? 2 : 6, seite = [1, 2, 3, 4, 5, 6].find((n) => ![oben, 7 - oben, vorn, 7 - vorn].includes(n));
    const auge = (o) => teil(new T.CylinderGeometry(0.036, 0.036, 0.004, 16), p, o);
    for (const [u, v] of muster[oben]) k.push(auge({ x: u * q, y: w, z: v * q }));
    for (const [u, v] of muster[7 - oben]) k.push(auge({ x: u * q, y: -w, z: v * q }));
    for (const [n, z] of [[vorn, w], [7 - vorn, -w]]) for (const [u, v] of muster[n]) k.push(auge({ x: u * q, y: v * q, z, rx: Math.PI / 2 }));
    for (const [n, x] of [[seite, w], [7 - seite, -w]]) for (const [u, v] of muster[n]) k.push(auge({ x, y: u * q, z: v * q, rz: Math.PI / 2 }));
    return gruppe(k, { y: 0.2 });
  };

  /** fertiges Landfeld mit Zahlenscheibe */
  const feld = (art, n) => [land[art](), n ? gruppe(zahl(n), { y: H, z: 0.42 }) : null];

  /** kleine Beispielinsel mit Bauten aller vier Mannschaften */
  const insel = () => {
    const W = Math.sqrt(3), k = [], cache = {};
    if (insel.fertig) return insel.fertig.clone();
    const klein = [['halm', 'hain'], ['wiese', 'geysir', 'basalt'], ['grube', 'wiese']], zz = [[9, 6], [10, 0, 8], [5, 4]];
    const mitten = [];
    klein.forEach((z, r) => z.forEach((art, c) => { const x = (c - (z.length - 1) / 2) * W, y = (r - 1) * 1.5; mitten.push([x, y]); k.push(gruppe([feld(art, zz[r][c])], { x, z: y })); }));
    for (const [x, z] of mitten) k.push(teil(new T.CylinderGeometry(1.17, 1.26, 0.1, 6), F.sand, { x, y: 0.0, z }), teil(new T.CylinderGeometry(1.42, 1.42, 0.02, 6), F.gischt, { x, y: -0.045, z }), teil(new T.CylinderGeometry(1.66, 1.66, 0.02, 6), F.meerHell, { x, y: -0.052, z }));
    k.push(teil(new T.CylinderGeometry(4.6, 4.6, 0.16, 56), F.meer, { y: -0.14 }), teil(new T.CylinderGeometry(4.75, 4.6, 0.12, 56), F.holz, { y: -0.2 }));
    const ecke = (cx, cz, i) => { const a = (Math.PI / 180) * (60 * i - 90); return [cx + Math.cos(a), cz + Math.sin(a)]; };
    const aufEcke = (was, crew, m, i, ry = 0) => { const [x, z] = ecke(...mitten[m], i); k.push(gruppe((was === 'turm' ? turm : huette)(crew), { x, y: H - 0.03, z, s: was === 'turm' ? 1 : 1.05, ry })); };
    const aufKante = (crew, m, i) => { const a = ecke(...mitten[m], i), b = ecke(...mitten[m], (i + 1) % 6); k.push(gruppe(steg(crew), { x: (a[0] + b[0]) / 2, y: H - 0.03, z: (a[1] + b[1]) / 2, ry: -Math.atan2(b[1] - a[1], b[0] - a[0]) })); };
    aufEcke('turm', 'krabbe', 3, 0); aufEcke('huette', 'krabbe', 0, 4, 0.2); aufKante('krabbe', 3, 5); aufKante('krabbe', 0, 3);
    aufEcke('turm', 'wal', 4, 3); aufEcke('huette', 'wal', 6, 2, -0.2); aufKante('wal', 4, 2); aufKante('wal', 6, 1); aufEcke('huette', 'otter', 1, 1, -0.3); aufKante('otter', 1, 1); aufKante('otter', 1, 2);
    aufEcke('huette', 'krake', 5, 3, 0.1); aufKante('krake', 5, 3); aufKante('krake', 5, 4);
    k.push(gruppe(nebel(), { x: mitten[3][0], y: H, z: mitten[3][1] + 0.3, s: 1.05 }));
    k.push(gruppe(wal(), { x: -3.35, y: -0.07, z: 1.95, s: 0.95, ry: 0.4 }), gruppe(boot(), { x: 3.4, y: -0.07, z: 1.9, s: 1.5, ry: -0.5 }), gruppe(boot(F.gold), { x: -3.1, y: -0.07, z: -2.2, s: 1.3, ry: 0.7 }));
    return (insel.fertig = verschmelze(gruppe(k))).clone();
  };

  const M = {
    insel: { name: 'Insel', text: 'So sähe das Brett in 3D aus', bau: insel, nah: 0.66, hoch: 0.78 },
    stadt: { name: 'Stadt', text: '2 Punkte, doppelte Ernte', bau: turm, crew: true, dreh: 0.35, hoch: 0.5 },
    siedlung: { name: 'Siedlung', text: '1 Punkt, einfache Ernte', bau: huette, crew: true, dreh: 0.35, hoch: 0.5 },
    steg: { name: 'Steg', text: 'verbindet eure Bauten', bau: steg, crew: true, dreh: 0.6 },
    raubritter: { name: 'Raubritter', text: 'Die Distelbande plündert das Feld, auf dem sie lagert', bau: nebel, hoch: 0.3, dreh: 0.15 },
    taucher: { name: 'Papageitaucher', text: 'sitzt am liebsten auf Strohballen', bau: taucher, dreh: 0.6, hoch: 0.2 },
    wal: { name: 'Wal', text: 'zieht seine Runden um die Insel', bau: wal, dreh: 0.4 },
    kogge: { name: 'Kogge', text: 'umrundet die Insel', bau: kogge, dreh: 0.4 },
    boot: { name: 'Boot', text: 'liegt vor der Küste', bau: () => boot(), dreh: 0.4 },
    hain: { name: 'Kiefernhain', text: 'liefert Holz', bau: () => feld('hain', 8), hoch: 0.72 },
    grube: { name: 'Lehmgrube', text: 'liefert Lehm', bau: () => feld('grube', 5), hoch: 0.72 },
    basalt: { name: 'Basaltkluft', text: 'liefert Stein', bau: () => feld('basalt', 6), hoch: 0.72 },
    halm: { name: 'Halmfeld', text: 'liefert Stroh', bau: () => feld('halm', 9), hoch: 0.72 },
    wiese: { name: 'Salzwiese', text: 'liefert Schafe', bau: () => feld('wiese', 10), hoch: 0.72 },
    schaf: { name: 'Schaf', text: 'weidet auf der Salzwiese', bau: () => schaf(), dreh: 0.7, hoch: 0.24 },
    wueste: { name: 'Wüste', text: 'liefert nichts, hier lagern anfangs die Raubritter', bau: () => feld('geysir'), hoch: 0.72 },
    wuerfel: { name: 'Würfel', text: 'einer rot, einer weiß', bau: () => [gruppe([wuerfel(5, true)], { x: -0.3, ry: 0.4 }), gruppe([wuerfel(3, false)], { x: 0.3, z: 0.12, ry: -0.3 })], hoch: 0.6 },
  };
  globalThis.NH3D = { F, H, CREWS, M, teile: { CREWS, land, boden, zahl, PRIEL, wind, steg, huette, turm, nebel, wal, walLeib, fontaene, boot, kogge, moewe, fluegel, saum, muehle, windrad, geruest, marktstand, garten, mensch, karren, radachse, strandgut, fachwerk, schafLeib, schafKopf, HERDE, reiter, pferdebein, teil, quader, rohr, kugel, gruppe, verschmelze, zufall }, baue: (id, crew) => { const k = M[id].bau(crew); return k.isObject3D ? k : verschmelze(gruppe(k)); } };
})();
