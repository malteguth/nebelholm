/* Nebelholm – Meer, Strand und Böden für das 3D-Brett, alles im Gerät erzeugt.
   Abstände zur Küste kommen aus einer Formel über alle Landfelder. Daraus entstehen der Strand als
   Höhengitter und ein Tiefenbild, mit dem das Wasser seine Farbe und die Brandung findet. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D;
  if (!T || !B) return;
  const { zufall } = B.teile, H = B.H, F = B.F;
  const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const stufe = (a, b, v) => { v = klemme((v - a) / (b - a)); return v * v * (3 - 2 * v); };

  /* ---------- Rauschen ---------- */
  const N = 64, gitter = (() => { const r = zufall(99), a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
  /** weiches Rauschen 0 bis 1, wiederholt sich nach 64 Einheiten */
  const rausch = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = stufe(0, 1, x - i), v = stufe(0, 1, y - j), g = (a, b) => gitter[(((b % N) + N) % N) * N + (((a % N) + N) % N)];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };

  /* ---------- Küste ---------- */
  const RAND = 0.955 * 0.8660254;
  /** Abstand zum Landrand: innen negativ, zwischen zwei Feldern nahe null, draußen im Meer positiv */
  const kueste = (land) => (x, z) => {
    let d = 9;
    for (const f of land) { const a = Math.abs(x - f.x), b = Math.abs(z - f.y), e = Math.max(a, a * 0.5 + b * 0.8660254) - RAND, k = klemme(0.5 + (0.16 * (d - e)) / 0.0256 / 2); d = d + (e - d) * k - 0.08 * k * (1 - k); }
    return d;
  };
  /** Höhe des Strands beim Abstand d */
  const hoehe = (d, x, z) => { const e = d - (rausch(x * 1.6 + 9, z * 1.6) - 0.5) * 0.17 * stufe(0.12, 0.3, d); return 0.142 - stufe(0.03, 0.2, e) * 0.035 - stufe(0.16, 0.47, e) * 0.18 - stufe(0.4, 1.1, e) * 0.35 + (rausch(x * 7, z * 7) - 0.5) * 0.014; };

  const bild = (g, male, wdh) => { const c = document.createElement('canvas'); c.width = c.height = g; male(c.getContext('2d'), g); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (wdh) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  let sandBild = null;
  const strand = (land, mitte, halb, grob) => {
    const d = kueste(land), s = grob ? 0.125 : 0.092, bx = halb.x + 1.1, bz = halb.z + 1.1, nx = Math.ceil((2 * bx) / s), nz = Math.ceil((2 * bz) / s);
    const p = [], farben = [], uv = [], index = [], nr = new Int32Array((nx + 1) * (nz + 1)).fill(-1), da = new Float32Array(nr.length);
    const sand = new T.Color('#f3dfab'), nass = new T.Color('#b8935f'), pfad = new T.Color('#cfae78'), tief = new T.Color('#5fb7ab'), f = new T.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) da[j * (nx + 1) + i] = d(mitte.x - bx + i * s, mitte.z - bz + j * s);
    const punkt = (i, j) => {
      const k = j * (nx + 1) + i;
      if (nr[k] >= 0) return nr[k];
      const x = mitte.x - bx + i * s, z = mitte.z - bz + j * s, y = hoehe(da[k], x, z), r = rausch(x * 3, z * 3);
      f.copy(pfad).lerp(sand, stufe(0.02, 0.16, da[k] + (r - 0.5) * 0.06)).multiplyScalar(0.93 + r * 0.12).lerp(nass, stufe(0.01, -0.06, y) * 0.75).lerp(tief, stufe(-0.07, -0.3, y));
      p.push(x, y, z); farben.push(f.r, f.g, f.b); uv.push(x * 0.55, z * 0.55);
      return (nr[k] = p.length / 3 - 1);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i, w = [da[k], da[k + 1], da[k + nx + 1], da[k + nx + 2]];
      if (Math.max(...w) < -0.05 || Math.min(...w) > 1.2) continue;
      const a = punkt(i, j), b = punkt(i + 1, j), c = punkt(i, j + 1), e = punkt(i + 1, j + 1);
      index.push(a, c, b, b, c, e);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(farben, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
    sandBild ||= bild(256, (c, q) => { const r = zufall(3); c.fillStyle = '#f4f0ea'; c.fillRect(0, 0, q, q); for (let i = 0; i < 1500; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.75)' : `rgba(120,84,44,${0.12 + r() * 0.22})`; c.beginPath(); c.arc(r() * q, r() * q, 0.5 + r() * 1.2, 0, 7); c.fill(); } }, true);
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: sandBild }));
    m.receiveShadow = true;
    return m;
  };

  /* ---------- Meer ---------- */
  let wellenBild = null;
  const meer = (land, mitte, halb, ebene, fein, steine = []) => {
    const g = 224, weit = Math.max(halb.x, halb.z) + 3, d = kueste(land), a = new Uint8Array(g * g * 4);
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
      const x = mitte.x + ((i + 0.5) / g * 2 - 1) * weit, z = mitte.z + ((j + 0.5) / g * 2 - 1) * weit;
      let e = d(x, z), t = ebene - hoehe(e, x, z);
      for (const [sx, sz, r] of steine) { const q = Math.hypot(sx - x, sz - z) - r; if (q < 0.3) t = Math.min(t, Math.max(0, q) * 0.9); }
      const k = (j * g + i) * 4; a[k] = klemme(t / 0.4) * 255; a[k + 1] = klemme(e / 4) * 255; a[k + 3] = 255;
    }
    const tiefe = new T.DataTexture(a, g, g); tiefe.magFilter = tiefe.minFilter = T.LinearFilter; tiefe.needsUpdate = true;
    if (!wellenBild) { // zwei Rauschlagen, die sich nahtlos wiederholen
      const q = 128, b = new Uint8Array(q * q * 4), r = (x, y, n, v) => { const s = n / q, i = x * s, j = y * s, f = (p, o) => gitter[((Math.floor(o) + 64) % n + v) % 64 * 64 + ((Math.floor(p) + 64) % n)], u = stufe(0, 1, i % 1), w = stufe(0, 1, j % 1); return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - w) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * w; };
      for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const k = (y * q + x) * 4; b[k] = (r(x, y, 8, 0) * 0.6 + r(x, y, 16, 8) * 0.28 + r(x, y, 32, 24) * 0.12) * 255; b[k + 1] = (r(x, y, 8, 30) * 0.5 + r(x, y, 16, 40) * 0.32 + r(x, y, 32, 10) * 0.18) * 255; b[k + 3] = 255; }
      wellenBild = new T.DataTexture(b, q, q); wellenBild.wrapS = wellenBild.wrapT = T.RepeatWrapping; wellenBild.magFilter = T.LinearFilter; wellenBild.minFilter = T.LinearMipmapLinearFilter; wellenBild.generateMipmaps = true; wellenBild.needsUpdate = true;
    }
    const stoff = new T.ShaderMaterial({
      transparent: true, depthWrite: false, defines: fein ? { FEIN: 1 } : {},
      uniforms: { uhr: { value: 0 }, nacht: { value: 0 }, tiefe: { value: tiefe }, wellen: { value: wellenBild }, lage: { value: new T.Vector3(mitte.x, mitte.z, weit) }, flach: { value: new T.Color('#57c3b8') }, halbtief: { value: new T.Color('#1b8790') }, tief: { value: new T.Color('#0e5a66') }, ton: { value: new T.Color('#ffffff') }, glanz: { value: new T.Color('#fff3cf') } },
      vertexShader: 'varying vec3 o; void main(){ vec4 w = modelMatrix * vec4(position, 1.); o = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float;
        varying vec3 o; uniform float uhr, nacht; uniform sampler2D tiefe, wellen; uniform vec3 lage, flach, halbtief, tief, ton, glanz;
        void main(){
          vec2 p = o.xz; vec4 t = texture2D(tiefe, clamp((p - lage.xy) / lage.z * .5 + .5, 0., 1.));
          float tf = t.r * .4, d = t.g * 4.;
          vec2 a = texture2D(wellen, p * .085 + uhr * vec2(.0045, .003)).rg, b = texture2D(wellen, p.yx * .15 - uhr * vec2(.006, .0045)).rg;
          float w = a.r + b.g - 1.;
          vec3 f = mix(flach, halbtief, smoothstep(.12, .95, d - .2 + w * .5));
          f = mix(f * ton, tief, smoothstep(.55, 2.3, d + w * 1.1));
          f *= 1. + w * .32;
          // Flach betrachtet spiegelt das Wasser den Himmel
          vec3 blick = normalize(cameraPosition - o); float flachheit = pow(1. - clamp(blick.y + w * .22, 0., 1.), 2.2);
          f = mix(f, vec3(.1, .52, .6) * ton, flachheit * .4);
          // Kämme wie mit dem Messer geschnitten
          vec2 q = p * vec2(.16, .52) + vec2(uhr * .008 + w * .06, uhr * .011);
          float kamm = texture2D(wellen, q).r + texture2D(wellen, q * 1.7 + .4).g * .5;
          float k = smoothstep(.93, .97, kamm) * smoothstep(.35, .8, d);
          f = mix(f, f * 1.45 + .012, k * .75);
          #ifdef FEIN
          // Glitzern der Sonne, nachts des Mondes
          float g1 = texture2D(wellen, p * vec2(.9, 3.4) + uhr * vec2(.05, .03)).r, g2 = texture2D(wellen, p * vec2(.75, 2.9) - uhr * vec2(.035, .055)).g;
          float funkel = smoothstep(1.36, 1.5, g1 + g2) * smoothstep(-.1, .3, w);
          f += glanz * funkel * mix(.2, .12, nacht) * smoothstep(.3, .8, d) * smoothstep(.5, .62, b.r);
          // Lichtnetz im flachen Wasser
          float netz = 1. - abs(g1 + a.g - 1.) * 9.; f += ton * max(netz, 0.) * .12 * (1. - smoothstep(.3, 1.1, d));
          #endif
          // Brandung: fester Saum und zwei Wellen, die auf den Strand laufen
          float r = b.r * .6 + a.g * .4, saum = smoothstep(.035 + r * .035, .0, tf);
          for (int i = 0; i < 2; i++) { float z = fract(uhr * .085 + float(i) * .5 + a.r * .35), ort = mix(.3, .01, z); saum = max(saum, smoothstep(.028 * (1.2 - z), 0., abs(tf - ort)) * smoothstep(.0, .3, z) * smoothstep(.36, .56, r + z * .2) * .85); }
          saum *= 1. - smoothstep(.75, 1.15, d);
          f = mix(f, vec3(.86, .95, .92) * ton, clamp(saum, 0., 1.));
          gl_FragColor = vec4(f, max(max(smoothstep(-.005, .2, tf) * .55 + smoothstep(.1, .28, tf) * .45, smoothstep(.32, .6, d)), saum * .92)); // weiter draußen deckt das Wasser, dort endet der Meeresgrund
          #include <encodings_fragment>
        }`,
    });
    const geo = new T.PlaneGeometry(200, 200); geo.rotateX(-Math.PI / 2); // reicht auch bei flachem Blick bis zum Bildrand
    const m = new T.Mesh(geo, stoff); m.position.set(mitte.x, ebene, mitte.z); m.renderOrder = -3;
    m.userData.raeume = () => { tiefe.dispose(); stoff.dispose(); geo.dispose(); };
    return m;
  };

  /* ---------- Böden der Landfelder ---------- */
  const mische = (a, b, u) => '#' + new T.Color(a).lerp(new T.Color(b), u).getHexString();
  /** kerben: [Farbe, Anzahl, Länge, Winkel]. saat: kleine Tupfer. */
  const BODEN = {
    hain: { grund: F.gruen, seite: '#3a7a45', rand: '#8a9a55', kerben: [['#62b06c', 420, 24, 0.1], ['#2e7d4f', 420, 22, 0.1], ['#7cc276', 130, 16, 0.2]], saat: [['#8fcf7a', 90, 2.4], ['#7a5a34', 60, 2.2]] },
    grube: { grund: F.moor, seite: '#8c4c2e', rand: '#c08a5a', kerben: [['#c98455', 260, 46, 0], ['#8c4c2e', 300, 50, 0], ['#dca070', 80, 30, 0.05]], saat: [['#7a3f26', 110, 3], ['#e0b184', 70, 2.4]] },
    wiese: { grund: '#74c39c', seite: '#4f9f80', rand: '#a9c184', kerben: [['#a4dba8', 520, 18, -1.2], ['#4ba383', 460, 17, -1.15], ['#c3e6a6', 150, 14, -1.25]], saat: [['#fff7d8', 90, 2.6], ['#f2a9cf', 50, 2.6], ['#f7d65a', 60, 2.4]] },
    halm: { grund: F.gold, seite: '#c98b2b', rand: '#d8b45c', kerben: [['#f8d469', 620, 24, -1.05], ['#c98b2b', 460, 20, -0.95], ['#fbe49a', 160, 18, -1]], saat: [['#b97c1e', 90, 2]] },
    basalt: { grund: '#625a92', seite: '#463d78', rand: '#8d86a8', kerben: [['#7d74b3', 280, 32, 0.5], ['#463d78', 300, 30, 0.35], ['#9a92c8', 70, 22, 0.5]], saat: [['#aaa3d3', 120, 3], ['#3f3768', 90, 3]] },
    geysir: { grund: '#ecd2ad', seite: '#c79a6c', rand: '#f0dba5', kerben: [['#f8e7c9', 260, 50, 0.2], ['#d9ab84', 280, 48, 0.2], ['#c8946a', 80, 34, 0.2]], saat: [['#c8946a', 120, 2], ['#fff3dc', 100, 2]] },
  };
  /** Wo stehen Dinge auf dem Feld? Mitte, Halbmesser und Höhe, für weiche Schatten am Boden */
  const abdruck = (kinder) => {
    const g = B.teile.gruppe(kinder), b = new T.Box3(), aus = []; g.updateMatrixWorld(true);
    g.traverse((m) => { if (!m.isMesh) return; b.setFromObject(m); const h = b.max.y - Math.max(b.min.y, H), rx = (b.max.x - b.min.x) / 2, rz = (b.max.z - b.min.z) / 2; if (h < 0.035 || b.min.y > H + 0.32 || rx > 0.6) return; aus.push([(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, rx, rz, Math.min(1, h * 3) * (1 - klemme((b.min.y - H) / 0.32))]); });
    return aus;
  };
  const boeden = new Map();
  const boden = (art, kinder, gross) => {
    const name = art + gross;
    if (boeden.has(name)) return boeden.get(name);
    const g = gross ? 1024 : 512, m = g / 512, d = BODEN[art] || BODEN.geysir, q = zufall(art.length * 77 + 5);
    const t = bild(g, (x) => {
      x.scale(m, m); x.fillStyle = d.grund; x.fillRect(0, 0, 512, 512);
      // große, weiche Farbflecken
      for (let i = 0; i < 26; i++) { const a = q() * 512, b = q() * 512, r = 50 + q() * 90, v = x.createRadialGradient(a, b, 0, a, b, r), f = i % 2 ? d.kerben[0][0] : d.kerben[1][0]; v.addColorStop(0, f + '66'); v.addColorStop(1, f + '00'); x.fillStyle = v; x.fillRect(a - r, b - r, 2 * r, 2 * r); }
      for (const [farbe, n, lang, winkel] of d.kerben) {
        for (let i = 0; i < n; i++) {
          x.fillStyle = mische(farbe, d.grund, q() * 0.45);
          const l = lang * (0.55 + q() * 0.85), w = winkel + (q() - 0.5) * 0.35, b = 1.2 + q() * 2;
          x.save(); x.translate(q() * 512, q() * 512); x.rotate(w); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l / 2, b, l, 0); x.quadraticCurveTo(l / 2, -b, 0, 0); x.fill(); x.restore();
        }
      }
      for (const [farbe, n, r] of d.saat) { x.fillStyle = farbe; for (let i = 0; i < n; i++) { x.beginPath(); x.arc(q() * 512, q() * 512, r * (0.5 + q() * 0.6), 0, 7); x.fill(); } }
      if (art === 'wiese') { // Bach mit sandigem Ufer, tiefer Rinne und Strömung
        const lauf = B.teile.PRIEL.map(([a, b, r]) => [256 + a * 256, 256 + b * 256, r * 256]), breit = lauf.reduce((s, l) => s + l[2], 0) / lauf.length;
        const linie = (b, farbe, versatz = 0) => { x.beginPath(); lauf.forEach(([a, c], i) => { const px = a + versatz; if (!i) return x.moveTo(px + (a - lauf[1][0]) * 2, c + (c - lauf[1][1]) * 2), x.lineTo(px, c); const [va, vc] = lauf[i - 1]; x.quadraticCurveTo(va + versatz, vc, (va + a) / 2 + versatz, (vc + c) / 2); }); const [z, y] = lauf.slice(-2); x.lineTo(y[0] + versatz, y[1]); x.lineTo(y[0] * 2 - z[0], y[1] * 2 - z[1]); x.lineWidth = b * 2; x.strokeStyle = farbe; x.stroke(); };
        x.lineJoin = x.lineCap = 'round';
        for (const [b, f] of [[1.42, 'rgba(47,122,92,.35)'], [1.28, '#cdb884'], [1.16, '#f0dba5'], [1.02, '#b99a68'], [0.95, '#8fd9d6'], [0.82, '#57c3c8'], [0.6, '#2fa6bd'], [0.36, '#1f8fae']]) linie(breit * b, f);
        for (let i = 0; i < 9; i++) { x.setLineDash([10 + q() * 22, 40 + q() * 50]); x.lineDashOffset = q() * 90; linie(0.7 + q() * 0.5, 'rgba(235,252,250,.6)', (q() - 0.5) * breit * 1.3); }
        x.setLineDash([]);
        for (let i = 0; i < 34; i++) { const [a, c] = lauf[Math.floor(q() * lauf.length)], v = q() > 0.5 ? 1 : -1; x.fillStyle = ['#dfe3d6', '#a9b0a4', '#c9b58c'][i % 3]; x.beginPath(); x.ellipse(a + v * breit * (0.95 + q() * 0.25), c + (q() - 0.5) * 40, 2 + q() * 3, 1.6 + q() * 2, q() * 3, 0, 7); x.fill(); }
      }
      // Rand: ausgetretener Saum, der in die Wege zwischen den Feldern übergeht
      const eck = Array.from({ length: 6 }, (_, i) => [256 + Math.sin((i * Math.PI) / 3) * 0.952 * 256, 256 - Math.cos((i * Math.PI) / 3) * 0.952 * 256]);
      eck.forEach(([ax, ay], i) => { const [bx, by] = eck[(i + 1) % 6]; for (let k = 0; k < 90; k++) { const u = q(), nach = q() ** 2.2 * 26, px = ax + (bx - ax) * u, py = ay + (by - ay) * u, l = Math.hypot(256 - px, 256 - py); x.globalAlpha = 0.75 - nach / 45; x.fillStyle = q() > 0.35 ? d.rand : mische(d.rand, '#d8bd8a', 0.5); x.beginPath(); x.ellipse(px + ((256 - px) / l) * nach, py + ((256 - py) / l) * nach, 3 + q() * 7, 2 + q() * 4, q() * 3, 0, 7); x.fill(); } });
      x.globalAlpha = 1;
      // weiche Schatten unter allem, was auf dem Feld steht
      for (const [a, b, rx, rz, s] of abdruck(kinder)) {
        const w = Math.max(rx, 0.03) * 256 * 1.55, k = Math.max(rz, 0.03) * 256 * 1.55;
        x.save(); x.translate(256 + a * 256, 256 + b * 256); x.scale(1, k / w); const v = x.createRadialGradient(0, 0, w * 0.25, 0, 0, w); v.addColorStop(0, `rgba(22,34,58,${0.42 * s})`); v.addColorStop(1, 'rgba(22,34,58,0)'); x.fillStyle = v; x.fillRect(-w, -w, 2 * w, 2 * w); x.restore();
      }
    });
    const s = new T.MeshLambertMaterial({ map: t });
    boeden.set(name, s);
    return s;
  };
  Object.assign(B, { meer, strand, kueste, strandHoehe: hoehe, bodenBild: boden, BODEN, rausch });
})();
