/* Nebelholm – das Spielbrett in 3D
   Gleiche Schnittstelle wie Brett in brett.js, damit die Spielansicht nichts vom Unterschied merkt.
   Ein Finger oder die linke Maustaste dreht, zwei Finger zoomen und verschieben, Mausrad zoomt,
   rechte Maustaste verschiebt, Doppeltippen stellt die Ansicht zurück.
   Gezeichnet wird nur, wenn sich etwas ändert. Schiff, Wal, Möwen, Schafe, Rauch
   und der Wechsel von Tag und Nacht laufen mit höchstens 30 Bildern je Sekunde
   und ruhen in verdeckten Tabs, bei „weniger Bewegung“, nach drei Minuten ohne Eingabe oder Zug
   und wenn das Gerät nicht nachkommt. Für den Ton meldet das Brett 'nebelholm:brett' am Dokument,
   detail.was ist wal-auf, wal-ab, abend, morgen, reiter-los (mit dauer in ms), reiter-da,
   bau-los (mit dauer und art), bau-fertig oder karren (mit rohstoff und dauer). */
(() => {
  const NH = globalThis.NH;
  const T = globalThis.THREE, B = globalThis.NH3D;
  const G = NH.g;
  const { h, ruhig, merk } = NH.ui;
  if (!T || !B) return;
  const { teil, quader, rohr, gruppe, verschmelze, zufall } = B.teile;
  const F = B.F, H = B.H, OBEN = H + 0.004;
  const NEIGUNG = 0.68, KIPP = [0.05, 1.12], SCHWENK = 1.15, ZOOM = 3.6;
  const klemme = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Schattenkanten aus neun oder vier statt siebzehn Abfragen, die Karte wird ohnehin nur bei Änderungen neu gezeichnet */
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(/#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)/, `#if defined( SHADOWMAP_TYPE_PCF )
    vec2 stelle = shadowCoord.xy * shadowMapSize - .5, u = fract(stelle), ecke = (floor(stelle) + .5) / shadowMapSize, s = 1. / shadowMapSize;
    #define PROBE( i, j ) texture2DCompare( shadowMap, ecke + vec2( i, j ) * s, shadowCoord.z )
    if (shadowMapSize.x > 2500.) { // Stufe fein: neun Abfragen, weiche Kante
      u = fract(stelle + .5); ecke = (floor(stelle + .5) + .5) / shadowMapSize;
      vec3 a = vec3(.5 * (1. - u.x) * (1. - u.x), .75 - (u.x - .5) * (u.x - .5), .5 * u.x * u.x);
      vec3 b = vec3(.5 * (1. - u.y) * (1. - u.y), .75 - (u.y - .5) * (u.y - .5), .5 * u.y * u.y);
      shadow = b.x * dot(a, vec3(PROBE(-1., -1.), PROBE(0., -1.), PROBE(1., -1.))) + b.y * dot(a, vec3(PROBE(-1., 0.), PROBE(0., 0.), PROBE(1., 0.))) + b.z * dot(a, vec3(PROBE(-1., 1.), PROBE(0., 1.), PROBE(1., 1.)));
    } else shadow = mix(mix(PROBE(0., 0.), PROBE(1., 0.), u.x), mix(PROBE(0., 1.), PROBE(1., 1.), u.x), u.y);
  #elif defined( SHADOWMAP_TYPE_PCF_SOFT )`);

  /* ---------- ein Renderer für alle Partien ---------- */
  let r3 = null, kaputt = false;
  const zeichner = () => {
    if (r3) return r3;
    r3 = new T.WebGLRenderer({ antialias: true, alpha: true });
    r3.outputEncoding = T.sRGBEncoding;
    r3.shadowMap.enabled = true; r3.shadowMap.type = T.PCFShadowMap; r3.shadowMap.autoUpdate = false; r3.localClippingEnabled = true;
    return r3;
  };
  const geht = () => {
    if (kaputt) return false;
    try { zeichner(); return true; } catch { kaputt = true; return false; }
  };

  /* ---------- Leben auf dem Meer: an, aus, Pause ---------- */
  const WASSER = -0.06, TAKT = 33, RUHE = 180000, GEMACH = 20000, TEMPO = 0.36;
  const TAUCH = { auf: 2.6, zug: 7.5, ab: 3.4 }; // Sekunden: auftauchen, schwimmen, abtauchen
  let aktuell = null, wach = 0, bewegt = merk.lies('leben', true) !== false;
  const wecke = () => { wach = performance.now(); aktuell?.belebe(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wecke(); });
  document.addEventListener('pointerdown', wecke, { capture: true, passive: true });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', wecke);
  const melde = (was, mehr) => document.dispatchEvent(new CustomEvent('nebelholm:brett', { detail: { was, ...mehr } }));
  /** Eigener Stoff für alles im Wasser: was unter der Oberfläche liegt, wird abgeschnitten */
  const nass = new Map();
  const insWasser = (g) => {
    if (U3()) return g; // dort verschwindet alles von selbst im Wasser
    g.traverse((m) => {
      if (!m.isMesh) return;
      if (!nass.has(m.material)) { const n = m.material.clone(); if (m.material.type === 'MeshLambertMaterial' && m.material.vertexColors) B.teile.saum(n); n.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), -WASSER)]; nass.set(m.material, n); }
      m.material = nass.get(m.material); m.castShadow = false; // der Schattenwurf wird nicht laufend neu berechnet
    });
    return g;
  };
  /** Tageslauf in Sekunden: heller Tag, Abend, Nacht, Morgen */
  const TAG = { hell: 220, abend: 50, nacht: 100, morgen: 50 }, TAGLANG = TAG.hell + TAG.abend + TAG.nacht + TAG.morgen;
  const nachtUm = (uhr) => { const t = uhr % TAGLANG, a = TAG.hell, b = a + TAG.abend, c = b + TAG.nacht; return t < a ? 0 : t < b ? sanft((t - a) / TAG.abend) : t < c ? 1 : 1 - sanft((t - c) / TAG.morgen); };
  const LICHT = { himmel: ['#dcecff', '#a9b8ef'], boden: ['#7a6f58', '#27406e'], sonne: ['#ffe9c4', '#a6b9ff'], meer: ['#0e5a66', '#0a2f49'], flach: ['#ffffff', '#6f86b4'] };
  for (const k in LICHT) LICHT[k] = LICHT[k].map((f) => new T.Color(f));
  const sanft = (u) => { u = klemme(u, 0, 1); return u * u * (3 - 2 * u); };

  /* ---------- Grafikstufen ---------- */
  const STUFEN = {
    fein: { dichte: 2, punkte: 4.2e6, schatten: 3072, boden: true, glanz: true, grob: false, klein: true },
    mittel: { dichte: 1.6, punkte: 2.4e6, schatten: 2048, boden: false, glanz: true, grob: false, klein: true },
    sparsam: { dichte: 1, punkte: 1.3e6, schatten: 1024, boden: false, glanz: false, grob: true, klein: false },
  };
  STUFEN.ultra = { ...STUFEN.fein, punkte: matchMedia('(pointer: coarse)').matches ? 2.6e6 : 6.2e6 }; // nur auf Wunsch, „auto“ wählt sie nie
  let wunsch = merk.lies('grafik', 'auto'), gebremst = null, ultraDa = false, ultraWartet = false, ultraLaedt = null; // ultraDa: das Brett darf in Ultra gebaut werden
  if (wunsch !== 'auto' && !STUFEN[wunsch]) wunsch = 'auto';
  // Kam Ultra nicht zustande (Absturz, Fenster geschlossen), geht es am Handy gleich, am Computer nach dem zweiten Mal mit der vorsichtigen Wahl los
  if (wunsch === 'ultra' && merk.lies('ultraversuch', 0) > (matchMedia('(pointer: coarse)').matches ? 0 : 1)) { wunsch = 'auto'; merk.schreib('grafik', wunsch); merk.schreib('ultraversuch', 0); }
  const stufenName = () => (wunsch === 'ultra' && !ultraDa ? 'fein' : wunsch !== 'auto' ? wunsch : gebremst || (matchMedia('(pointer: coarse)').matches ? 'mittel' : 'fein'));
  /** Ultra liegt in eigenen Dateien, die erst beim Einschalten geladen werden. So lange steht die Stufe „fein“ */
  const QUELLE = document.currentScript?.src || location.href, ULTRA = ['grund', 'netz', 'stoffe', 'gelaende', 'meer', 'bild', 'luft', 'pflanzen', 'bauten', 'figuren', 'felder', 'welt', 'fahrt'];
  const ladeUltra = () => (ultraLaedt ||= (async () => {
    if (!geht() || !r3.capabilities.isWebGL2 || !(r3.extensions.get('EXT_color_buffer_float') || r3.extensions.get('EXT_color_buffer_half_float'))) throw new Error('Grafikkarte');
    for (const n of ULTRA) await new Promise((ja, nein) => { const x = document.createElement('script'); x.src = new URL('../ultra/' + n + '.js', QUELLE).href; x.onload = ja; x.onerror = nein; document.head.append(x); });
    if (!B.ultra?.bereit) throw new Error('Dateien');
  })());
  /** Die Ultra-Welt, solange die Stufe gewählt und geladen ist, sonst null */
  const U3 = () => (ultraDa && wunsch === 'ultra' ? B.ultra.oeffne(r3) : null);
  const G3 = () => STUFEN[stufenName()];

  /* ---------- Vorrat fertiger Modelle ---------- */
  const lager = new Map(), EBENE = 1;
  /** Gibt eine Kopie zurück, die selbst nicht gezeichnet wird: sammle() zeichnet alle gleichen gemeinsam */
  const modell = (name, bau, fuss, steht) => { const u = U3(); if (u) return u.modell(name, bau); if (!lager.has(name)) lager.set(name, sammelbar(verschmelze(gruppe(bau()), fuss, steht))); return lager.get(name).clone(); };
  const sammelbar = (g) => { g.traverse((m) => { if (m.isMesh) { m.layers.set(EBENE); m.geometry.computeBoundingSphere(); } }); return g; };

  const { BODEN } = B;
  const sechseck = (() => { // Spitze nach hinten, Bildkoordinaten aus der Lage
    const g = new T.CircleGeometry(0.952, 6, Math.PI / 2); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 2 + 0.5, 0.5 - p.getZ(i) / 2);
    return g;
  })();

  const RAUCH = new T.Color('#f3efe6'), STAUB = new T.Color('#d8bd92'), GLUT = new T.Color('#ff9a52');
  /** Viele gleiche Dinge in einem Zug zeichnen. setze(Liste von Matrizen) */
  const vielfach = (bau, max, schatten = true, name = '') => {
    const u = U3(); if (u) return u.vielfach(name, bau, max, schatten);
    const g = new T.Group(), netze = verschmelze(gruppe(bau()), 0).children.map((m) => { const n = new T.InstancedMesh(m.geometry, m.material, max); n.frustumCulled = false; n.count = 0; n.castShadow = schatten && m.castShadow; n.receiveShadow = m.receiveShadow; g.add(n); return n; });
    g.userData.setze = (liste) => { for (const n of netze) { n.count = Math.min(max, liste.length); for (let i = 0; i < n.count; i++) n.setMatrixAt(i, liste[i]); n.instanceMatrix.needsUpdate = true; } };
    return g;
  };
  const lage = (x, y, z, ry = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s));
  const streu = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  /** Kopf des Schafs zwischen aufrecht (0) und am Boden (1) */
  const kopfhaltung = ({ kopf, tief }, nick = 0) => { kopf.position.set(0, 0.31 - tief * 0.21, 0.21 + tief * 0.04); kopf.rotation.x = 0.15 + tief * 0.65 + nick; };
  const landfeld = (art, spiegel, mitMuehle) => {
    const g = new T.Group(), fassung = G3().grob ? 'grob' : 'brett', m = modell(fassung + '-' + art, () => B.teile.land[art](fassung), H);
    const b = new T.Mesh(sechseck, B.bodenBild(art, B.teile.land[art](), G3().boden)); b.position.y = OBEN - 0.002; b.receiveShadow = true; sammelbar(b);
    g.add(m, b);
    if (art === 'wiese') g.userData.schafe = B.teile.HERDE.map((o) => {
      const s = new T.Group(), kopf = modell('schafkopf', () => B.teile.schafKopf());
      s.add(modell('schafleib', () => B.teile.schafLeib()), kopf); s.position.set(o.x, o.y, o.z); s.rotation.y = o.ry; s.scale.setScalar(o.s); m.add(s);
      const tier = { g: s, kopf, heim: o, tief: o.grast ? 1 : 0, soll: o.grast ? 1 : 0, uhr: 0, naechste: 2 + Math.random() * 6 };
      kopfhaltung(tier); return tier;
    });
    if (mitMuehle) {
      const w = new T.Group(), rad = modell('windrad', () => B.teile.windrad());
      rad.position.set(0, 0.44, 0.18); w.add(modell('muehle', () => B.teile.muehle(), 0), rad); w.position.set(0.44, H, -0.26); w.rotation.y = spiegel ? 0.45 : -0.45; w.scale.setScalar(1.05); m.add(w); g.userData.rad = rad;
    }
    /** Ernte: das Feld federt in der Höhe, Bäume und Halme wiegen sich, der Boden bleibt liegen */
    m.matrixAutoUpdate = false;
    g.userData.wiege = (u) => { const a = (1 - u) ** 1.5, hoch = 1 + Math.sin(u * Math.PI * 5) * 0.2 * a, quer = art === 'hain' || art === 'halm' ? Math.sin(u * Math.PI * 7) * 0.22 * a : 0; m.matrix.set(1, quer, 0, -quer * H, 0, hoch, 0, H * (1 - hoch), 0, 0, 1, 0, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; };
    if (art !== 'geysir') { // so sieht das Feld aus, solange die Raubritter darauf lagern
      const leer = modell('leer-' + art, () => B.teile.boden(BODEN[art].grund, '#5b4a3c')); leer.visible = false; g.add(leer);
      g.userData.pluendere = (ja) => { m.visible = !ja; leer.visible = ja; };
    }
    if (spiegel) g.scale.x = -1;
    return g;
  };

  /** Hafenschild als Bild: Zeichen aus dem Zeichenbaukasten, Schrift aus der Leinwand */
  const schildBild = (art, fertig) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    const male = (bild) => {
      x.fillStyle = art === 'alle' ? G.F.meerTief : G.F[art][1]; x.fillRect(0, 0, 256, 256);
      x.fillStyle = G.F.papier; x.textAlign = 'center'; x.textBaseline = 'middle';
      if (art === 'alle') { x.font = '700 104px Skranji, sans-serif'; x.fillText('3:1', 128, 134); }
      else { if (bild) x.drawImage(bild, 58, 22, 140, 140); x.font = '700 66px Skranji, sans-serif'; x.fillText('2:1', 128, 196); }
      t.needsUpdate = true; fertig();
    };
    male();
    if (art !== 'alle') {
      const i = new Image();
      i.onload = () => male(i);
      i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 28 28" width="280" height="280">${G.zeichen[art](G.F.papier, G.F[art][1])}</svg>`);
    }
    return t;
  };

  const schildForm = { rand: new T.CylinderGeometry(0.33, 0.33, 0.05, 28), bild: new T.CircleGeometry(0.29, 28), papier: new T.MeshLambertMaterial({ color: F.papier }) };
  const flach = (farbe, mehr) => new T.MeshBasicMaterial({ color: farbe, ...mehr });
  const oben = { depthTest: false, depthWrite: false, transparent: true };

  const blick = new T.Frustum(), bildMatrix = new T.Matrix4(), kugel = new T.Sphere();
  class Brett3D {
    constructor({ beiWahl, beiInfo, beiAusfall } = {}) {
      Object.assign(this, { beiWahl, beiInfo, beiAusfall, raum: true, wahl: null });
      const r = zeichner();
      this.el = h('div.brett.raum', { role: 'img', 'aria-label': 'Spielbrett in 3D' }, r.domElement);
      this.szene = new T.Scene();
      this.kam = new T.PerspectiveCamera(30, 1, 0.5, 80);
      this.dreh = 0; this.neigung = NEIGUNG; this.kipp = NEIGUNG; this.k = 1; this.schub = { x: 0, z: 0 };
      this.himmel = new T.HemisphereLight('#fff6e4', '#3d7f86', 0.62); this.szene.add(this.himmel);
      this.sonne = new T.DirectionalLight('#fff0d2', 0.86);
      this.sonne.castShadow = true; this.sonne.shadow.bias = -0.0008; this.sonne.shadow.normalBias = 0.02;
      this.szene.add(this.sonne, this.sonne.target);
      this.stapel = new Map(); this.haufen = new T.Group(); this.szene.add(this.haufen); this.szene.matrixWorldAutoUpdate = false;
      this.stege = new Map(); this.bauten = new Map(); this.zahlen = new Map(); this.schilder = [];
      this.lWahl = new T.Group(); this.lGeist = new T.Group(); this.szene.add(this.lWahl, this.lGeist);
      this.finger = new Map(); this.bewegungen = new Set();
      this.groesse = new ResizeObserver(() => this.passeAn()); this.groesse.observe(this.el);
      this.verlust = (ev) => { ev.preventDefault(); kaputt = true; r3 = null; if (wunsch === 'ultra') merk.schreib('grafik', 'fein'); if (this.el.isConnected) this.beiAusfall?.(); };
      r.domElement.addEventListener('webglcontextlost', this.verlust, { once: true });
      this.verbinde();
      aktuell = this; wach = performance.now();
    }

    /* ---------- Zeichnen auf Abruf ---------- */
    male(schatten) {
      if (schatten) this.schattenNeu = true;
      if (this.bild) return;
      clearTimeout(this.pause);
      this.bild = requestAnimationFrame((zeit) => {
        this.bild = 0;
        if (!r3 || r3.domElement.parentNode !== this.el || !this.breite) return;
        for (const b of [...this.bewegungen]) {
          b.start ??= zeit + (b.warte || 0);
          const u = klemme((zeit - b.start) / b.dauer, 0, 1);
          b.tu(u);
          if (b.schatten && (u >= 1 || (!U3() && this.zaehler % (stufenName() === 'fein' ? 2 : 3) === 0))) this.schattenNeu = true;
          if (u >= 1) { this.bewegungen.delete(b); b.ende?.(); }
        }
        if (this.schattenNeu) { r3.shadowMap.needsUpdate = this.schattenJetzt = true; this.schattenNeu = false; }
        this.zaehler = (this.zaehler || 0) + 1;
        const lebt = this.lebt(), seit = Math.min(0.12, (zeit - (this.letztes || zeit)) / 1000); this.letztes = zeit;
        if (lebt) this.lebe(zeit); else this.zuletzt = 0;
        this.qualme(seit);
        const u = U3(), neu = this.schattenJetzt; u?.vor(this, seit); this.sammle(); u ? u.zeichne(this, seit, neu) : r3.render(this.szene, this.kam);
        if (this.bewegungen.size || u?.fluessig(this, lebt)) this.male();
        else if (lebt) this.pause = setTimeout(() => this.male(), this.takt() - 12);
      });
    }
    /** Millisekunden zwischen zwei Bildern: schaut gerade niemand genau hin, reichen weniger */
    takt() { return U3() && performance.now() - wach < GEMACH ? 12 : stufenName() === 'sparsam' ? 66 : performance.now() - wach > GEMACH ? 50 : TAKT; }
    /** Alle gleichen Modelle in einem Zug zeichnen: Matrizen der sichtbaren Kopien je Netz einsammeln */
    sammle() {
      const alle = this.schattenJetzt || !!U3(); this.schattenJetzt = false; // für den Schatten zählt auch, was außerhalb des Bildes steht
      this.szene.updateMatrixWorld();
      if (!alle) blick.setFromProjectionMatrix(bildMatrix.multiplyMatrices(this.kam.projectionMatrix, this.kam.matrixWorldInverse));
      for (const s of this.stapel.values()) s.n = 0;
      const suche = (o, regt) => {
        if (!o.visible) return;
        regt ||= o.userData.regt;
        if (o.isMesh && o.layers.mask === 1 << EBENE && (alle || blick.intersectsSphere(kugel.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld)))) this.lege(o, regt);
        for (const k of o.children) suche(k, regt);
      };
      suche(this.szene);
      for (const s of this.stapel.values()) { s.netz.visible = s.n > 0; s.netz.count = s.n; if (s.neu) { s.netz.instanceMatrix.needsUpdate = true; s.neu = false; } }
    }
    lege(o, regt) {
      const u = U3(), lebt = !!u && !!(regt || o.geometry.userData.lebt), geist = !!u && o.renderOrder === 20; // in Ultra getrennt: was sich regt und die Vorschau beim Bauen
      const spiegel = o.matrixWorld.determinant() < 0, name = o.geometry.id + '|' + o.material.id + '|' + o.renderOrder + (o.castShadow ? 's' : '') + (spiegel ? 'x' : '') + (lebt ? 'l' : '');
      let s = this.stapel.get(name);
      if (!s || s.n === s.platz) { // neu anlegen oder vergrößern
        const platz = s ? s.platz * 2 : 4, netz = new T.InstancedMesh(o.geometry, geist ? B.ultra.stoffe.geist : o.material, platz);
        netz.frustumCulled = false; netz.castShadow = o.castShadow; netz.receiveShadow = o.receiveShadow; netz.renderOrder = o.renderOrder; netz.matrixAutoUpdate = false;
        if (spiegel) { netz.matrix.makeScale(-1, 1, 1); netz.matrixWorld.copy(netz.matrix); } // die Spiegelung liegt am Netz, sonst wären die Flächen verkehrt herum
        if (s) { netz.instanceMatrix.array.set(s.netz.instanceMatrix.array); this.haufen.remove(s.netz); s.netz.dispose(); }
        if (geist) netz.layers.set(5);
        this.stapel.set(name, (s = { netz, platz, n: s ? s.n : 0, neu: true, lebt, geist })); this.haufen.add(netz);
      }
      const ziel = s.netz.instanceMatrix.array, e = o.matrixWorld.elements, ab = s.n++ * 16;
      for (let i = 0; i < 16; i++) { const w = Math.fround(spiegel && i % 4 === 0 ? -e[i] : e[i]); if (ziel[ab + i] !== w) { ziel[ab + i] = w; s.neu = true; } }
    }
    bewege(b) { if (ruhig()) { b.tu(1); b.ende?.(); this.male(true); return; } this.bewegungen.add(b); this.male(); }

    /* ---------- Aufbau ---------- */
    baue(s) {
      for (const b of [...this.bewegungen]) b.ende ? b.ende() : b.tu(1); // Laufendes abschließen, sonst bleiben Gerüst und Leuchtfelder auf dem neuen Brett stehen
      this.bewegungen.clear();
      const t = (this.t = NH.topo(s.karte)), felder = s.karte.felder;
      this.karte = s.karte;
      for (const s of this.stapel.values()) { this.haufen.remove(s.netz); s.netz.dispose(); } this.stapel.clear();
      if (this.insel) { this.szene.remove(this.insel); this.see?.userData.raeume?.(); }
      const insel = (this.insel = new T.Group());
      this.szene.add(insel);
      for (const m of [this.stege, this.bauten]) { for (const x of m.values()) this.szene.remove(x.el); m.clear(); }
      this.landschaft = new Map(); this.zahlen.clear(); this.schilder = [];
      const land = t.felder.filter((f) => felder[f.i].land !== 'meer');
      const xs = t.ecken.map((e) => e.x), zs = t.ecken.map((e) => e.y);
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      this.mitte = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
      this.halb = { x: (x1 - x0) / 2, z: (z1 - z0) / 2 };

      // Meer, Flachwasser, Strand
      this.flachen = []; this.scheiben = [];
      const st = G3(), u = U3(); let halme = 0;
      if (!u && B.ultra?.welt) B.ultra.schliesse();
      r3.shadowMap.enabled = this.sonne.visible = this.himmel.visible = !u;
      if (this.inUltra !== !!u) { // Lager und Reiter stammen noch aus der anderen Stufe
        this.inUltra = !!u; this.traege = false; this.schnitt = undefined; this.szene.remove(this.nebelEl, ...(this.reiter || []).map((x) => x.g)); this.nebelEl = this.reiter = null;
      }
      this.el.querySelector('.kinotaste')?.remove(); // Foto-Modus gibt es nur in Ultra
      if (u) { this.see = null; u.baue(this, s, t, land, insel); }
      else {
        insel.add(B.strand(land, this.mitte, this.halb, st.grob));
        const klippen = this.streueStrand(land, s, t, insel, st);
        this.see = B.meer(land, this.mitte, this.halb, WASSER - 0.002, st.glanz, klippen); insel.add(this.see);
        const see = new T.Mesh(new T.CircleGeometry(Math.hypot(this.halb.x, this.halb.z) + 1.2, 32), new T.ShadowMaterial({ opacity: 0.2, depthWrite: false }));
        see.rotation.x = -Math.PI / 2; see.position.set(this.mitte.x, WASSER, this.mitte.z); see.receiveShadow = true; see.renderOrder = -2; insel.add(see);
      }

      for (const f of land) { const m = u ? u.landfeld(this, f, felder[f.i].land, (f.i * 7 + 3) % 5 > 2, felder[f.i].land === 'halm' && halme++ % 2 === 0) : landfeld(felder[f.i].land, (f.i * 7 + 3) % 5 > 2, felder[f.i].land === 'halm' && halme++ % 2 === 0); m.position.set(f.x, 0, f.y); insel.add(m); this.landschaft.set(f.i, m); }
      this.haefen(s, t, insel);
      this.deko(land, insel);

      // Zahlenscheiben brauchen die Schrift
      const zahlen = () => { if (this.insel === insel) this.setzeZahlen(); };
      document.fonts.load('700 40px Skranji', '0123456789:').then(zahlen, zahlen);

      if (!this.nebelEl) { this.nebelEl = modell('nebel', () => B.teile.nebel(), null, true); this.nebelEl.scale.setScalar(1.15); this.szene.add(this.nebelEl); }
      this.nebelFeld = null; this.nebelEl.visible = true; this.ritt = null;
      for (const x of this.reiter || []) x.g.visible = false;
      const w = Math.hypot(this.halb.x, this.halb.z) + 1.2, so = this.sonne;
      so.position.set(this.mitte.x - 7, 10, this.mitte.z + 4.4); so.target.position.set(this.mitte.x, 0, this.mitte.z);
      Object.assign(so.shadow.camera, { left: -w, right: w, top: w, bottom: -w, near: 1, far: 26 }); so.shadow.camera.updateProjectionMatrix();
      u?.siebe(insel);
      if (so.shadow.mapSize.x !== st.schatten) { so.shadow.mapSize.set(st.schatten, st.schatten); so.shadow.map?.dispose(); so.shadow.map = null; }
      this.passeAn();
    }

    /** Zahlenscheiben auf die Felder legen. Bei der Sonderregel „Neue Zahlen“ ploppen sie frisch gemischt auf. */
    setzeZahlen(neu = false) {
      for (const g of this.zahlen.values()) this.insel.remove(g);
      this.zahlen.clear();
      for (const f of this.t.felder) {
        const n = this.karte.felder[f.i].zahl;
        if (!n) continue;
        const g = new T.Group().add(modell('zahlfuss', () => B.teile.zahl(n)[0], null, true), modell('zahl-' + n, () => B.teile.zahl(n)[1]));
        g.scale.setScalar(1.16); g.position.set(f.x, this.boden(f.x, f.y + 0.42), f.y + 0.42); g.rotation.y = this.dreh;
        this.insel.add(g); this.zahlen.set(f.i, g);
        g.traverse((m) => { if (m.material?.map && !this.scheiben.includes(m.material)) { m.material.emissiveMap = m.material.map; m.material.emissive.set('#ffffff'); m.material.emissiveIntensity = 0; m.material.transparent = true; m.material.needsUpdate = true; this.scheiben.push(m.material); } if (m.material?.map) m.renderOrder = 5; /* Rauch zieht hinter der Zahl vorbei */ });
      }
      if (neu) { const alle = [...this.zahlen.values()]; this.bewege({ dauer: 1100, tu: (u) => alle.forEach((g, i) => { const w = klemme(u * 2 - i / alle.length, 0, 1); g.scale.setScalar(1.16 * Math.max(0.02, w + Math.sin(w * Math.PI) * 0.3)); }), ende: () => alle.forEach((g) => g.scale.setScalar(1.16)) }); }
      this.nacht = null; this.male(true);
    }

    /** Halme, Steine, Muscheln, Treibholz und Klippen rund um die Insel, immer am selben Platz */
    streueStrand(land, s, t, insel, st) {
      const d = B.kueste(land), q = zufall(land.length * 31 + 5), dinge = { halme: [], steine: [], muschel: [], treibholz: [], fass: [], klippe: [] }, klippen = [];
      const haefen = (s.karte.haefen || []).map((hf) => { const k = t.kanten[hf.kante], mx = Math.sqrt(3) * (hf.feld[0] + hf.feld[1] / 2), mz = 1.5 * hf.feld[1], l = Math.hypot(mx - k.x, mz - k.y) || 1; return [k.x + ((mx - k.x) / l) * 0.72, k.y + ((mz - k.y) / l) * 0.72]; });
      for (let i = 0; i < 2600; i++) {
        const x = this.mitte.x + (q() * 2 - 1) * (this.halb.x + 0.9), z = this.mitte.z + (q() * 2 - 1) * (this.halb.z + 0.9), e = d(x, z), r = q(), w = q() * 6.28;
        if (e < 0.1 || e > 0.85) continue;
        if (t.ecken.some((k) => Math.hypot(k.x - x, k.y - z) < 0.42) || haefen.some(([a, b]) => Math.hypot(a - x, b - z) < 0.6)) continue;
        const y = B.strandHoehe(e, x, z);
        if (e > 0.62) { if (r < 0.05 && klippen.length < 9 && klippen.every(([a, b]) => Math.hypot(a - x, b - z) > 1.6)) { const g = 0.7 + q() * 0.6; klippen.push([x, z, 0.14 * g]); dinge.klippe.push(lage(x, WASSER - 0.02, z, w, g)); } continue; }
        if (y < 0.0) { if (y > -0.03 && r < 0.06) dinge.treibholz.push(lage(x, y, z, w, 0.8 + q() * 0.4)); continue; }
        if (!st.klein && r < 0.5) continue;
        if (r < 0.62) { if (e < 0.24) dinge.halme.push(lage(x, y - 0.005, z, w, 0.7 + q() * 0.7)); } else if (r < 0.76) dinge.steine.push(lage(x, y, z, w, 0.4 + q() * 0.6)); else if (r < 0.9) dinge.muschel.push(lage(x, y, z, w, 0.8 + q() * 0.5)); else if (r < 0.915) dinge.fass.push(lage(x, y - 0.01, z, w, 1));
      }
      for (const [was, liste] of Object.entries(dinge)) if (liste.length) { const v = vielfach(B.teile.strandgut[was], liste.length); v.userData.setze(liste); insel.add(v); }
      return klippen;
    }

    /** Höhe des Bodens an einer Stelle: sonst überall gleich, in Ultra hat das Land ein Relief */
    boden(x, z) { return U3()?.gel?.hoehe(x, z) ?? H; }
    haefen(s, t, insel) {
      const u = U3(); if (u) { u.hafen(this, s, t, insel); return; }
      const holz = [], tafeln = {};
      for (const hf of s.karte.haefen || []) {
        const ka = t.kanten[hf.kante], mx = Math.sqrt(3) * (hf.feld[0] + hf.feld[1] / 2), mz = 1.5 * hf.feld[1];
        const l = Math.hypot(mx - ka.x, mz - ka.y) || 1, x = ka.x + ((mx - ka.x) / l) * 0.72, z = ka.y + ((mz - ka.y) / l) * 0.72;
        for (const e of [t.ecken[ka.a], t.ecken[ka.b]]) {
          const dx = x - e.x, dz = z - e.y, lang = Math.hypot(dx, dz), w = -Math.atan2(dz, dx), n = Math.round(lang / 0.085);
          for (let i = 1; i < n; i++) holz.push(quader(0.066, 0.025, 0.17, i % 2 ? F.holzHell : F.holz, { x: e.x + (dx * i) / n, y: 0.1, z: e.y + (dz * i) / n, ry: w }));
          for (const u of [0.35, 0.75]) holz.push(rohr(0.022, 0.022, 0.24, F.holzTief, { x: e.x + dx * u, y: 0.02, z: e.y + dz * u, n: 6 }));
        }
        holz.push(rohr(0.24, 0.28, 0.12, F.holz, { x, y: 0.04, z, n: 12 }));
        const g = new T.Group(), neig = new T.Group();
        const rand = new T.Mesh(schildForm.rand, schildForm.papier);
        const bild = new T.Mesh(schildForm.bild, (tafeln[hf.art] ||= flach('#ffffff', { map: schildBild(hf.art, () => this.male()) })));
        bild.rotation.x = -Math.PI / 2; bild.position.y = 0.027; rand.castShadow = true;
        sammelbar(neig.add(rand, bild)); neig.position.y = 0.24; neig.rotation.x = 0.42; g.add(neig);
        g.position.set(x, 0, z); g.rotation.y = this.dreh;
        insel.add(g); this.schilder.push(g);
      }
      if (holz.length) insel.add(verschmelze(gruppe(holz), null, true));
    }

    /** Fahrrinne rund um die Insel, mit Abstand zu Küste und Hafenschildern, dazu Schiff und Wal */
    deko(land, insel) {
      const { x: mx, z: mz } = this.mitte;
      const hindernis = [...land.map((f) => [f.x - mx, f.y - mz, 1.85]), ...this.schilder.map((g) => [g.position.x - mx, g.position.z - mz, 1])];
      const N = 96, roh = [];
      for (let i = 0; i < N; i++) { // je Richtung der äußerste Punkt, an dem noch etwas im Weg ist
        const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        let r = 2;
        for (const [x, z, R] of hindernis) { const l = x * c + z * s, q = R * R - (x * x + z * z - l * l); if (q > 0) r = Math.max(r, l + Math.sqrt(q)); }
        roh.push(r);
      }
      const um = (l, i, n, f) => { const a = []; for (let k = -n; k <= n; k++) a.push(l[(i + k + N) % N]); return f(a); };
      const weit = roh.map((_, i) => um(roh, i, 4, (a) => Math.max(...a))), glatt = weit.map((_, i) => um(weit, i, 4, (a) => a.reduce((x, y) => x + y) / a.length));
      this.rinne = glatt;
      this.bahn = new T.CatmullRomCurve3(glatt.filter((_, i) => i % 3 === 0).map((r, i) => { const a = (i * 3 / N) * Math.PI * 2; return new T.Vector3(mx + Math.cos(a) * r, 0, mz + Math.sin(a) * r); }), true);
      this.bahn.arcLengthDivisions = 400; this.bahnLang = this.bahn.getLength(); U3()?.kurs(this);

      const flaeche = (geo, farbe, deck) => { geo.rotateX(-Math.PI / 2); const m = new T.Mesh(geo, flach(farbe, { transparent: true, opacity: deck, depthWrite: false, side: T.DoubleSide })); return m; };
      const kiel = new T.Shape(); // Kielwasser: zwei auslaufende Streifen hinter dem Heck
      for (const v of [-1, 1]) { kiel.moveTo(-0.3, v * 0.1); kiel.quadraticCurveTo(0.5, v * 0.17, 1.35, v * 0.34); kiel.quadraticCurveTo(0.5, v * 0.13, -0.3, v * 0.1); }
      const schiff = (this.schiff = new T.Group()), rumpf = insWasser(modell('kogge', () => B.teile.kogge()));
      const schatten = flaeche(new T.CircleGeometry(0.5, 24), '#0d4a55', 0.28); schatten.scale.set(1.05, 1, 0.42); schatten.position.set(0.05, WASSER + 0.008, 0);
      const schaum = flaeche(new T.ShapeGeometry(kiel, 10), F.gischt, 0.5); schaum.position.y = WASSER + 0.014;
      rumpf.scale.setScalar(1.05); rumpf.position.y = WASSER; schiff.add(schatten, schaum, rumpf); schiff.userData = { rumpf, schaum };

      const wal = (this.wal = new T.Group()), leib = insWasser(modell('walLeib', () => B.teile.walLeib())), blas = insWasser(modell('fontaene', () => B.teile.fontaene()));
      const kipp = new T.Group(); blas.position.set(-0.1, 0.4, 0); kipp.add(leib, blas); kipp.scale.setScalar(0.85);
      wal.add(kipp); wal.userData = { kipp, blas };
      this.ringe = [0, 1, 2].map(() => { const m = flaeche(new T.RingGeometry(0.86, 1, 40), F.gischt, 0); m.visible = false; insel.add(m); return m; });
      insel.add(schiff, wal);

      this.moewen = [0, 1, 2].map((i) => {
        const g = new T.Group(), f = [-1, 1].map((v) => { const x = modell('fluegel' + v, () => B.teile.fluegel(v)); x.position.set(0, 0.012, v * 0.02); return x; });
        g.add(modell('moewe', () => B.teile.moewe()), ...f); g.traverse((m) => { m.castShadow = false; }); g.scale.setScalar(0.62 + i * 0.06); insel.add(g);
        return { g, f, phase: i * 2.2, bogen: 0.75 + i * 0.28, hoch: 1.15 + i * 0.22, tempo: 0.62 - i * 0.07 };
      });
      this.schafe = [...this.landschaft.values()].flatMap((g) => g.userData.schafe || []);

      // Rauch und Staub: ein einziges Netz für alle Wölkchen
      const w = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), flach('#ffffff', { transparent: true, opacity: 0.62, depthWrite: false }), 240);
      w.frustumCulled = false; w.count = 0; w.setColorAt(0, new T.Color('#ffffff')); insel.add(w);
      this.wolken = { netz: w, liste: [] }; this.flachen.push([w.material, w.material.color.clone()]);
      // Lichtschein der Fenster, nur nachts zu sehen
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'), v = x.createRadialGradient(32, 32, 0, 32, 32, 32); v.addColorStop(0, 'rgba(255,205,110,1)'); v.addColorStop(0.45, 'rgba(255,170,70,.4)'); v.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = v; x.fillRect(0, 0, 64, 64);
      const pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
      this.schein = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }), 60);
      this.schein.frustumCulled = false; this.schein.count = 0; insel.add(this.schein);
      this.tuch = new T.PlaneGeometry(0.2, 0.2, 7, 1); this.tuch.translate(0.1, -0.1, 0);
      this.zubehoer = { stand: [0, 1, 2].map((i) => vielfach(() => B.teile.marktstand(i), 40, true, 'marktstand-' + i)), garten: vielfach(() => B.teile.garten(), 24, true, 'garten'), mast: vielfach(() => [rohr(0.007, 0.01, 0.5, F.holzTief, { y: 0.25, n: 6 }), B.teile.kugel(0.014, F.messing, { y: 0.505, n: 8 })], 60, true, 'mast') };
      this.leute = [0, 1, 2].map((i) => vielfach(() => B.teile.mensch(i), 30, !!U3(), 'mensch-' + i)); this.bewohner = [];
      insel.add(...this.zubehoer.stand, this.zubehoer.garten, this.zubehoer.mast, ...this.leute);
      this.fahnen = new Map(); this.anbauten = new Map(); this.wehe(0);
      this.nacht = null; this.tageszeit(0);
      // vorne rechts ist das Schiff gleich zu sehen
      this.meer = { weg: this.bahnLang * 0.1, uhr: 0, tauch: null };
      this.fahre(0); this.neuerWal(TAUCH.auf + 0.6); this.tauche(0); this.fliege(0);
    }

    /* ---------- Schiff und Wal ---------- */
    lebt() { return bewegt && !this.traege && !!this.meer && !document.hidden && this.el.isConnected && !ruhig() && performance.now() - wach < RUHE; }
    /** nach Pause, Umschalten oder neuer Systemeinstellung */
    belebe() {
      if (!this.meer || !this.breite) return;
      if (!bewegt || ruhig()) { if (this.meer.tauch.t !== TAUCH.auf + 1.4) { this.meer.tauch.t = TAUCH.auf + 1.4; this.ringe.forEach((r) => { r.visible = false; }); this.tauche(0); } this.meer.uhr = 0; this.tageszeit(0); this.wolken.liste.length = 0; this.qualme(0); this.male(); return; }
      if (!this.bild) this.male();
    }
    lebe(zeit) {
      const seit = this.zuletzt ? zeit - this.zuletzt : TAKT;
      this.zuletzt = zeit;
      // Kommt das Gerät dauerhaft nicht auf neun Bilder je Sekunde, bleibt das Meer still
      if (!U3() && !this.bewegungen.size && !this.finger.size) this.schnitt = (this.schnitt ?? TAKT) * 0.97 + Math.min(seit, 1000) * 0.03;
      const grenze = this.grenze ?? (stufenName() === 'sparsam' ? 110 : 62);
      if (!U3() && this.schnitt > grenze + this.takt() - TAKT) { // erst eine Stufe sparsamer zeichnen, zuletzt die Bewegung anhalten
        this.schnitt = undefined;
        if (wunsch === 'auto' && stufenName() !== 'sparsam') { gebremst = stufenName() === 'fein' ? 'mittel' : 'sparsam'; setTimeout(() => this.neuBauen()); }
        else if (stufenName() === 'sparsam' || wunsch !== 'auto') { if (seit > 110) this.traege = true; }
        return;
      }
      const dt = Math.min(0.12, seit / 1000);
      this.meer.uhr += dt; this.fahre(dt); this.tauche(dt); this.fliege(dt); this.weide(dt); this.heize(dt); this.drehe(dt); this.wandle(dt); this.tageszeit(this.meer.uhr);
    }
    schiffOrt(weg) { return this.bahn.getPointAt((((weg / this.bahnLang) % 1) + 1) % 1); }
    fahre(dt) {
      const m = this.meer, { rumpf, schaum } = this.schiff.userData;
      m.weg += dt * TEMPO;
      const p = this.schiffOrt(m.weg), v = this.schiffOrt(m.weg + 0.25).sub(this.schiffOrt(m.weg - 0.25));
      this.schiff.position.copy(p); this.schiff.rotation.y = Math.atan2(v.z, -v.x);
      rumpf.position.y = WASSER + Math.sin(m.uhr * 1.5) * 0.012;
      rumpf.rotation.set(Math.sin(m.uhr * 1.1) * 0.045, 0, Math.sin(m.uhr * 1.5 + 0.7) * 0.025);
      schaum.material.opacity = 0.42 + Math.sin(m.uhr * 2.3) * 0.1;
    }
    /** Freie Stelle suchen: im Bild, abseits der Küste und weit genug vom Schiff, solange der Wal oben ist */
    neuerWal(t = 0) {
      const dauer = TAUCH.auf + TAUCH.zug + TAUCH.ab, N = this.rinne.length, orte = [], v = new T.Vector3(), alt = this.meer.tauch;
      for (let i = 0; i < N; i += 4) for (const mehr of [0.1, 0.7, 1.3]) for (const sinn of [-1, 1]) {
        const a = (i / N) * Math.PI * 2, r = this.rinne[i] + mehr, x = this.mitte.x + Math.cos(a) * r, z = this.mitte.z + Math.sin(a) * r;
        const dx = -Math.sin(a) * sinn, dz = Math.cos(a) * sinn;
        let nah = 9;
        for (let s = 0; s <= dauer; s += 1.2) { const p = this.schiffOrt(this.meer.weg + s * TEMPO), w = (s - dauer / 2) * 0.13; nah = Math.min(nah, Math.hypot(p.x - x - dx * w, p.z - z - dz * w)); }
        if (nah < 1.35 || U3()?.seicht(x, z, dx, dz)) continue;
        let wert = Math.random() + (alt ? Math.min(3, Math.hypot(alt.x - x, alt.z - z)) * 0.4 : 0);
        if (this.breite) { v.set(x, 0, z).project(this.kam); if (Math.abs(v.x) > 0.86 || Math.abs(v.y) > 0.86) wert -= 10; }
        orte.push({ wert, x, z, dx, dz });
      }
      const o = orte.sort((a, b) => b.wert - a.wert)[0] || alt || { x: this.mitte.x, z: this.mitte.z + 40, dx: 1, dz: 0 };
      this.meer.tauch = { ...o, t, warte: 8 + Math.random() * 9, ab: false };
      this.wal.rotation.y = Math.atan2(o.dz, -o.dx);
    }
    platsch(x, z, groesse) { if (U3()) { U3().platsch(x, z, groesse); return; } const r = this.ringe.find((q) => !q.visible); if (r) { r.visible = true; r.position.set(x, WASSER + 0.012, z); r.userData = { t: 0, groesse }; } }
    tauche(dt) {
      const { kipp, blas } = this.wal.userData, vorher = this.meer.tauch.t, { auf, zug, ab } = TAUCH, ende = auf + zug + ab;
      let w = this.meer.tauch;
      if (vorher + dt > ende + w.warte) { this.neuerWal(); w = this.meer.tauch; } else w.t += dt;
      const t = w.t, weg = (t - ende / 2) * 0.13, x = w.x + w.dx * weg, z = w.z + w.dz * weg, durch = (s) => dt > 0 && vorher < s && t >= s;
      this.wal.position.set(x, 0, z);
      this.wal.visible = t < ende;
      const rauf = 1 - sanft(t / auf), runter = sanft((t - auf - zug) / ab), neig = sanft((t - auf - zug) / (ab * 0.55));
      kipp.position.y = WASSER - 0.05 + Math.sin(t * 1.7) * 0.018 - rauf * 0.72 - runter * runter * 1.05;
      kipp.rotation.z = -rauf * 0.4 + neig * 0.85 + Math.sin(t * 1.7 + 1) * 0.02;
      let b = 0; // zweimal blasen
      for (const s of [auf, auf + 4]) { const u = (t - s) / 2; if (u > 0 && u < 1) b = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7 || 0; }
      blas.visible = b > 0.03; blas.scale.set(0.6 + b * 0.5, Math.max(0.03, b * 1.35), 0.6 + b * 0.5);
      if (durch(auf * 0.45)) this.platsch(x, z, 0.85);
      if (durch(auf)) melde('wal-auf');
      if (durch(auf + zug + ab * 0.35)) { this.platsch(x + w.dx * 0.2, z + w.dz * 0.2, 0.7); melde('wal-ab'); }
      if (durch(auf + zug + ab * 0.8)) this.platsch(x, z, 1);
      for (const r of this.ringe) if (r.visible) { const u = (r.userData.t += dt) / 2.4; if (u >= 1) r.visible = false; else { r.scale.setScalar(0.2 + r.userData.groesse * Math.sqrt(u)); r.material.opacity = 0.65 * (1 - u); } }
    }

    /* ---------- Möwen, Schafe, Rauch, Tageszeit ---------- */
    fliege() {
      const u = this.meer.uhr, N = this.rinne.length;
      for (const m of this.moewen) { // Kreise über der Küste, die langsam um die Insel wandern
        const a = u * 0.035 + m.phase * 0.12 + 3.6, r = this.rinne[Math.floor((a / (Math.PI * 2)) * N) % N] - 0.9, w = u * m.tempo + m.phase;
        m.g.position.set(this.mitte.x + Math.cos(a) * r + Math.cos(w) * m.bogen, m.hoch + Math.sin(u * 0.5 + m.phase) * 0.12, this.mitte.z + Math.sin(a) * r + Math.sin(w) * m.bogen);
        m.g.rotation.set(0.32, Math.atan2(Math.cos(w), Math.sin(w)), 0, 'YXZ');
        const kraft = klemme(Math.sin(u * 0.7 + m.phase * 3) * 2 + 0.6, 0, 1), s = 0.12 + Math.sin(u * 11 + m.phase) * 0.5 * kraft; // mal schlagen, mal gleiten
        m.f[0].rotation.x = s; m.f[1].rotation.x = -s;
      }
    }
    weide(dt) {
      for (const s of this.schafe) {
        s.uhr += dt;
        if (s.uhr > s.naechste) {
          s.uhr = 0; s.soll = s.soll ? 0 : 1; s.naechste = s.soll ? 5 + Math.random() * 6 : 2 + Math.random() * 3;
          if (!s.soll && Math.random() < 0.6) { // ein paar Schritte zum nächsten Büschel
            const w = Math.random() * 6.283, q = s.heim.y > H + 0.05 ? 0.05 : 0.13, x = s.heim.x + Math.cos(w) * q, z = s.heim.z + Math.sin(w) * q, p = s.g.position;
            let ry = Math.atan2(x - p.x, z - p.z); while (ry - s.g.rotation.y > Math.PI) ry -= Math.PI * 2; while (ry - s.g.rotation.y < -Math.PI) ry += Math.PI * 2;
            s.gang = { t: 0, von: [p.x, p.z, s.g.rotation.y], nach: [x, z, ry] }; s.naechste = 3;
          }
        }
        s.tief += klemme(s.soll - s.tief, -dt * 1.6, dt * 1.6);
        kopfhaltung(s, s.tief > 0.9 ? Math.sin(s.uhr * 6) * 0.07 : 0);
        if (s.gang) {
          const { von, nach } = s.gang, u = (s.gang.t += dt) / 2, dreh = sanft(u * 2.5), lauf = sanft((u - 0.3) / 0.7);
          s.g.rotation.y = von[2] + (nach[2] - von[2]) * dreh;
          const px = von[0] + (nach[0] - von[0]) * lauf, pz = von[1] + (nach[1] - von[1]) * lauf;
          s.g.position.set(px, (s.boden ? s.boden(px, pz) : s.heim.y) + (lauf > 0 && lauf < 1 ? Math.abs(Math.sin(u * 22)) * 0.012 : 0), pz);
          if (u >= 1) { s.gang = null; if (!U3()) this.schattenNeu = true; }
        }
      }
    }
    wolke(x, y, z, o) { if (this.wolken.liste.length < 240) this.wolken.liste.push({ x, y, z, t: 0, ...o }); }
    /** Windmühlen und Fahnen */
    drehe(dt) {
      for (const g of this.landschaft.values()) if (g.userData.rad) g.userData.rad.rotation.z -= dt * 0.9;
      this.wehe(this.meer.uhr);
    }
    /** Alle Fahnen teilen sich ein Tuch, das hier in Wellen gelegt wird */
    wehe(uhr) {
      const p = this.tuch.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 26 - uhr * 5.2) * 0.022 * (x / 0.2)); }
      p.needsUpdate = true;
    }
    /** Bewohner schlendern vor ihrem Ort auf und ab */
    wandle(dt) {
      if (!this.leute) return;
      const listen = [[], [], []];
      this.bewohner.forEach((b, i) => {
        b.uhr += dt;
        const u = b.uhr * b.tempo, a = Math.sin(u), steht = Math.abs(a) > 0.93, w = b.w + a * b.weit, sinn = Math.cos(u) > 0 ? 1 : -1;
        const x = b.x + Math.cos(w) * b.r, z = b.z + Math.sin(w) * b.r, ry = steht ? -w - Math.PI / 2 + Math.PI : -w + (sinn > 0 ? 0 : Math.PI);
        listen[i % 3].push(lage(x, this.boden(x, z) - 0.012 + (steht ? 0 : Math.abs(Math.sin(b.uhr * 9)) * 0.01), z, ry, 1.15));
      });
      this.leute.forEach((l, i) => l.userData.setze(listen[i]));
    }
    /** Schornsteine der Siedlungen und Städte */
    heize(dt) {
      for (const k of this.kamine || []) if ((k.uhr -= dt) < 0) { k.uhr = 0.34 + Math.random() * 0.08; this.wolke(k.x, k.y, k.z, { dauer: 2.1, gross: 0.056 + Math.random() * 0.012, vy: 0.19, vx: 0.075 + Math.random() * 0.02, farbe: RAUCH }); }
    }
    /** Wölkchen steigen, wachsen und vergehen */
    qualme(dt) {
      const { netz, liste } = this.wolken || {}, m = new T.Matrix4();
      if (!netz || (!liste.length && !netz.count)) return;
      for (let i = liste.length - 1; i >= 0; i--) { const w = liste[i]; w.t += dt; if (w.t >= w.dauer) { liste.splice(i, 1); continue; } w.x += w.vx * dt; w.y += w.vy * dt; }
      liste.forEach((w, i) => { const u = w.t / w.dauer, g = Math.max(0.001, w.gross * (0.35 + u) * Math.min(1, u * 8) * Math.min(1, (1 - u) * 2.2)); m.makeScale(g, g, g).setPosition(w.x, w.y, w.z); netz.setMatrixAt(i, m); netz.setColorAt(i, w.farbe); });
      netz.count = liste.length; netz.instanceMatrix.needsUpdate = true; netz.instanceColor.needsUpdate = true;
    }
    tageszeit(uhr) {
      const n = nachtUm(uhr), alt = this.nacht, u3 = U3();
      if (u3) { // Sonne und Himmel wandern ständig weiter
        u3.tageszeit(uhr, n); if (alt === 0 && n > 0) melde('abend'); if (alt === 1 && n < 1) melde('morgen'); this.nacht = n;
        const kasten = this.el.parentElement; if (kasten) { this.kasten = kasten; kasten.style.backgroundColor = ''; } return;
      }
      this.see.material.uniforms.uhr.value = B.teile.wind.value = uhr;
      if (n > 0) { const l = this.schein, i = l.count - 1, p = this.schiff.position; if (i >= 0) { l.setMatrixAt(i, new T.Matrix4().makeScale(1.3, 1, 1.3).setPosition(p.x, WASSER + 0.02, p.z)); l.instanceMatrix.needsUpdate = true; } }
      if (alt != null && Math.abs(alt - n) < 0.003 && !(n !== alt && (n === 0 || n === 1))) return;
      if (alt === 0 && n > 0) melde('abend');
      if (alt === 1 && n < 1) melde('morgen');
      this.nacht = n;
      const rot = Math.sin(n * Math.PI), mische = (ziel, [a, b]) => ziel.copy(a).lerp(b, n); // rot: Abend- und Morgenglut
      mische(this.himmel.color, LICHT.himmel); mische(this.himmel.groundColor, LICHT.boden); this.himmel.intensity = 0.56 - n * 0.1;
      mische(this.sonne.color, LICHT.sonne).lerp(GLUT, rot * 0.55); this.sonne.intensity = 1.02 - n * 0.64;
      const ton = mische(new T.Color(), LICHT.flach);
      for (const [stoff, farbe] of this.flachen) stoff.color.copy(farbe).multiply(ton);
      for (const s of this.scheiben) s.emissiveIntensity = n * 0.45; // Zahlen bleiben gut lesbar
      this.schein.material.opacity = n * 0.9; this.schein.visible = n > 0.02;
      const u = this.see.material.uniforms; u.nacht.value = n; u.ton.value.copy(ton); mische(u.tief.value, LICHT.meer); u.glanz.value.copy(this.sonne.color);
      const kasten = this.el.parentElement;
      if (kasten) { this.kasten = kasten; kasten.style.backgroundColor = n ? '#' + mische(new T.Color(), LICHT.meer).getHexString() : ''; }
    }
    /** Schornsteine und Fensterlicht nach dem aktuellen Stand der Bauten */
    haushalt(ecken) {
      const u = U3(); if (u) { u.haushalt(this, ecken); return; }
      const m = new T.Matrix4(), alt = new Map((this.kamine || []).map((k) => [k.o, k])), l = this.schein; let i = 0;
      this.kamine = Object.entries(ecken).map(([o, b]) => {
        const e = this.t.ecken[o], stadt = b.art === 'turm', s = stadt ? 1.12 : 1.22, [x, y, z] = stadt ? [0.147, 0.34, 0.03] : [-0.065, 0.31, -0.135], g = stadt ? 1.5 : 1.15;
        if (i < 59) l.setMatrixAt(i++, m.makeScale(g, 1, g).setPosition(e.x, H + 0.012, e.y + 0.08));
        return { o, x: e.x + x * s, y: H + y * s, z: e.y + z * s, uhr: alt.get(o)?.uhr ?? 1 + Math.random() };
      });
      l.count = i + 1; l.instanceMatrix.needsUpdate = true; // der letzte Schein gehört dem Schiff
      const p = this.schiff.position; l.setMatrixAt(i, m.makeScale(1.3, 1, 1.3).setPosition(p.x, WASSER + 0.02, p.z));
    }

    /* ---------- Orte wachsen ---------- */
    /** Freie Seiten eines Bauplatzes, zwischen den Wegen. Nicht dort, wo die Zahl eines Feldes liegt */
    seiten(o) {
      const t = this.t, e = t.ecken[o], w = e.ecken.map((n) => Math.atan2(t.ecken[n].y - e.y, t.ecken[n].x - e.x)).sort((a, b) => a - b);
      const rang = { halm: 1, wiese: 2, grube: 3, hain: 4, geysir: 5, basalt: 6 };
      return w.map((a, i) => { const b = i + 1 < w.length ? w[i + 1] : w[0] + Math.PI * 2; return (a + b) / 2; }).map((a) => {
        const x = e.x + Math.cos(a) * 0.5, z = e.y + Math.sin(a) * 0.5, f = t.felder.find((q) => Math.hypot(q.x - x, q.y - z) < 0.8);
        return { a, rang: Math.sin(a) < -0.9 && f ? 99 : f && this.karte.felder[f.i].land !== 'meer' ? rang[this.karte.felder[f.i].land] || 7 : 0 };
      }).filter((q) => q.rang < 99).sort((a, b) => a.rang - b.rang);
    }
    /** Mit der Zeit kommen Garten oder Marktstand, Bewohner, Fahnen und ein weiteres Haus dazu */
    wachse(s) {
      const stand = [[], [], []], garten = [], mast = [], leute = [], fahnen = new Map(), haus = new Map(), alt = new Map(this.bewohner.map((b) => [b.name, b]));
      this.seit ||= new Map();
      for (const [o, b] of Object.entries(s.ecken)) {
        const schl = o + b.art; if (!this.seit.has(schl)) this.seit.set(schl, this.gezeigt ? s.zug : 0);
        const alter = s.zug - this.seit.get(schl), stadt = b.art === 'turm', reife = (alter > 6) + (alter > 18) + (alter > 34), e = this.t.ecken[o], seiten = this.seiten(o), r = stadt ? 0.47 : 0.41, n = +o;
        const wo = (i, q = r) => { const a = seiten[i % seiten.length].a; return [e.x + Math.cos(a) * q, e.y + Math.sin(a) * q, a]; };
        const mensch = (i, k) => { const name = o + '-' + k, [, , a] = wo(i); leute.push(alt.get(name) || { name, x: e.x, z: e.y, w: a, r: r + 0.1 + k * 0.015, weit: 0.42, tempo: 0.28 + streu(n + k) * 0.16, uhr: streu(n * 3 + k) * 40 }); };
        const blick = (a) => -a + Math.PI / 2; // die Vorderseite zeigt vom Ort weg
        // Fahne: an der Siedlung am Brunnenplatz, in der Stadt neben dem Tor
        const fx = e.x + (stadt ? 0.2 : 0.2), fz = e.y + (stadt ? 0.34 : 0.2);
        if (reife || stadt || this.wappenVon(s, b.p)) { mast.push(lage(fx, this.boden(fx, fz) - 0.03, fz, 0, stadt ? 1.15 : 0.95)); if (!fahnen.has(b.p)) fahnen.set(b.p, []); fahnen.get(b.p).push(lage(fx, this.boden(fx, fz) - 0.03 + (stadt ? 0.565 : 0.465), fz, 0, stadt ? 1.1 : 0.9)); }
        if (!seiten.length) continue;
        if (stadt) { if (reife) { const [x, z, a] = wo(0); stand[n % 3].push(lage(x, this.boden(x, z) - 0.012, z, blick(a), 1.05)); mensch(0, 0); } if (reife > 1) { const [x, z, a] = wo(1, r + (seiten.length < 2 ? 0.15 : 0)); stand[(n + 1) % 3].push(lage(x, this.boden(x, z) - 0.012, z, blick(a), 1.05)); mensch(1, 1); } if (reife > 2) mensch(0, 2); }
        else { if (reife) { const [x, z, a] = wo(0); garten.push(lage(x, this.boden(x, z) - 0.012, z, blick(a), 1)); } if (reife > 1) mensch(0, 0); if (reife > 2 && seiten.length > 1) { const [x, z, a] = wo(1, 0.4); haus.set(o, { crew: s.spieler[b.p].crew, x, z, ry: blick(a) }); mensch(0, 1); } }
      }
      this.zubehoer.stand.forEach((v, i) => v.userData.setze(stand[i])); this.zubehoer.garten.userData.setze(garten); this.zubehoer.mast.userData.setze(mast);
      this.bewohner = G3().klein ? leute : leute.slice(0, 8); this.wandle(0);
      for (const [o, a] of this.anbauten) if (haus.get(o)?.crew !== a.crew) { this.insel.remove(a.el); this.anbauten.delete(o); }
      for (const [o, q] of haus) if (!this.anbauten.has(o)) {
        const el = modell('anbau-' + q.crew, () => { const [, f, tief] = B.teile.CREWS[q.crew]; return B.teile.fachwerk(0.12, 0.15, 0.08, f, tief, { kamin: true }); }, 0);
        el.position.set(q.x, this.boden(q.x, q.z) - 0.012, q.z); el.rotation.y = q.ry; el.scale.setScalar(1.15); this.insel.add(el); this.anbauten.set(o, { crew: q.crew, el });
        if (this.gezeigt) this.errichte(el, q.x, q.z, 0.15, 0.24, 1);
      }
      // Fahnentuch je Spieler, mit eigenem Wappen oder in den Farben der Mannschaft
      for (const [p, f] of this.fahnen) if (!fahnen.has(p)) f.netz.count = 0;
      for (const [p, liste] of fahnen) {
        const name = s.spieler[p].crew + JSON.stringify(s.spieler[p].wappen || null); let f = this.fahnen.get(p);
        if (!f || f.name !== name) {
          if (f) { this.insel.remove(f.netz); (f.netz.material.map || f.netz.material.uniforms.uKarte.value).dispose(); f.netz.material.dispose(); }
          const bild = new T.CanvasTexture(this.wappenVon(s, p) || this.mannschaftsTuch(s.spieler[p].crew)); bild.encoding = T.sRGBEncoding;
          const u = U3(), netz = new T.InstancedMesh(u ? u.tuch() : this.tuch, u ? u.fahnenstoff(bild) : new T.MeshLambertMaterial({ map: bild, side: T.DoubleSide }), 12); netz.frustumCulled = false; netz.castShadow = true;
          f = { name, netz }; this.fahnen.set(p, f); this.insel.add(netz); u?.wirft(netz);
        }
        f.netz.count = Math.min(12, liste.length); liste.slice(0, 12).forEach((m, i) => f.netz.setMatrixAt(i, m)); f.netz.instanceMatrix.needsUpdate = true;
      }
    }
    wappenVon(s, p) { try { return (typeof NH.wappenBild === 'function' && s.spieler[p].wappen && NH.wappenBild(s.spieler[p])) || null; } catch { return null; } }
    mannschaftsTuch(crew) {
      const c = document.createElement('canvas'), [, f, tief] = B.teile.CREWS[crew], x = c.getContext('2d'); c.width = c.height = 64;
      x.fillStyle = f; x.fillRect(0, 0, 64, 64); x.fillStyle = tief; x.fillRect(0, 0, 64, 9); x.fillRect(0, 55, 64, 9); x.fillStyle = crew === 'moewe' ? '#2f6e86' : F.papier; x.beginPath(); x.moveTo(32, 14); x.lineTo(48, 32); x.lineTo(32, 50); x.lineTo(16, 32); x.fill(); x.fillStyle = f; x.beginPath(); x.arc(32, 32, 6, 0, 7); x.fill();
      return c;
    }
    /** Neues Gebäude: Gerüst steht, das Haus wächst, Staub und Hammerschläge, dann fällt das Gerüst */
    errichte(el, x, z, q, hoch, leise) {
      if (ruhig()) { this.male(true); return; }
      const g = modell('geruest' + q, () => B.teile.geruest(q, hoch), 0), y = this.boden(x, z) - 0.02, s = el.scale.clone(), dauer = 2000; let staub = 0;
      g.position.set(x, y, z); this.szene.add(g); el.scale.y = 0.001; el.userData.regt = g.userData.regt = true;
      if (!leise) melde('bau-los', { dauer, art: q > 0.35 ? 'turm' : 'huette' });
      this.bewege({ dauer, schatten: true, tu: (u) => {
        g.scale.y = Math.max(0.001, sanft(u / 0.16) * (1 - sanft((u - 0.86) / 0.14)));
        const w = klemme((u - 0.14) / 0.68, 0, 1), takt = w * 7, stoss = Math.floor(takt) + sanft((takt % 1) * 2.2); // in Schüben, passend zu den Hammerschlägen
        el.scale.set(s.x, Math.max(0.001, s.y * Math.min(1, stoss / 7)), s.z);
        if (u < 0.85 && u - staub > 0.045) { staub = u; const a = Math.random() * 6.28; this.wolke(x + Math.cos(a) * q, H + 0.04, z + Math.sin(a) * q, { dauer: 0.8, gross: 0.075, vy: 0.14, vx: 0, farbe: STAUB }); }
      }, ende: () => { this.szene.remove(g); el.scale.copy(s); el.userData.regt = false; this.schattenNeu = true; if (!leise) melde('bau-fertig'); if (!this.lebt()) this.wolken.liste.length = 0; } });
    }

    /* ---------- Karren ---------- */
    fahrweg(starts, ziel, s) {
      const t = this.t, kosten = new Map(starts.map((e) => [e, 0])), vor = new Map(), offen = new Set(starts);
      while (offen.size) {
        const e = [...offen].reduce((x, y) => (kosten.get(y) < kosten.get(x) ? y : x)); offen.delete(e);
        if (e === ziel) { const w = []; for (let k = e; k != null; k = vor.get(k)) w.unshift(k); return w; }
        for (const n of t.ecken[e].ecken) { const k = kosten.get(e) + 1 + (s.ecken[n] && n !== ziel ? 5 : 0); if (k < (kosten.get(n) ?? Infinity)) { kosten.set(n, k); vor.set(n, e); offen.add(n); } }
      }
      return null;
    }
    karren(weg, rohstoff, s, warte = 0) {
      if (!weg || weg.length < 2 || !this.lebt()) return;
      const t = this.t, p = [], v = new T.Vector3(), steg = (a, b) => s.kanten[t.ecken[a].kanten[t.ecken[a].ecken.indexOf(b)]] != null;
      weg.forEach((e, i) => { const k = t.ecken[e]; p.push(new T.Vector3(k.x, H, k.y)); if (i + 1 < weg.length) { const n = t.ecken[weg[i + 1]], y = steg(e, weg[i + 1]) ? H + 0.075 : H - 0.012; for (const u of [0.3, 0.7]) p.push(new T.Vector3(k.x + (n.x - k.x) * u, y, k.y + (n.y - k.y) * u)); } });
      const kurve = new T.CatmullRomCurve3(p, false, 'centripetal'), lang = kurve.getLength(), von = s.ecken[weg[0]] ? 0.3 : 0.05, bis = lang - 0.3, dauer = klemme(((bis - von) / 0.75) * 1000, 1200, 4200);
      const g = new T.Group(), achse = modell('radachse', () => B.teile.radachse()); achse.position.set(0, 0.052, -0.05); g.add(modell('karren-' + rohstoff, () => B.teile.karren(rohstoff), 0), achse); g.traverse((m) => { m.castShadow = false; });
      const fleck = new T.Mesh(new T.CircleGeometry(0.14, 14), flach('#12262b', { transparent: true, opacity: 0.25, depthWrite: false })); fleck.rotation.x = -Math.PI / 2; fleck.position.set(0, 0.006, 0.07); fleck.scale.set(0.7, 1.5, 1); g.add(fleck);
      g.visible = false; this.insel.add(g); let los = false;
      this.bewege({ dauer, warte, tu: (u) => {
        if (u <= 0) return;
        if (!los) { los = true; g.visible = true; melde('karren', { rohstoff, dauer }); }
        const w = von + (bis - von) * u, a = klemme(w / lang, 0, 1), o = kurve.getPointAt(a), r = kurve.getTangentAt(a, v);
        g.position.set(o.x, (U3()?.weghoehe(o.x, o.z) ?? o.y) + Math.abs(Math.sin(w * 28)) * 0.006, o.z); g.rotation.set(0, Math.atan2(r.x, r.z), Math.sin(w * 19) * 0.03); achse.rotation.x = w / 0.048;
        g.scale.setScalar(1.1 * Math.min(1, sanft(u / 0.1) + 0.001) * (1 - sanft((u - 0.9) / 0.1) * 0.999));
      }, ende: () => { this.insel.remove(g); fleck.geometry.dispose(); fleck.material.dispose(); } });
    }
    /** Ertrag und Handel aus dem Protokoll in Fuhren übersetzen, höchstens sechs auf einmal */
    fuhren(s) {
      const neu = (s.log || []).filter((e) => e.nr > this.logNr), t = this.t; this.logNr = s.logNr;
      const e = neu.filter((x) => x.t === 'ertrag').pop(), h = neu.filter((x) => x.t === 'handel').pop(); let n = 0;
      if (e) for (const f of e.felder || []) {
        const r = NH.LAND[this.karte.felder[f].land]?.rohstoff;
        for (const o of t.felder[f].ecken) {
          const b = s.ecken[o]; if (!b || !e.karten?.[b.p]?.[r] || n >= 6) continue;
          const i = t.felder[f].ecken.indexOf(o), frei = [2, 4, 3, 1, 5].map((k) => t.felder[f].ecken[(i + k) % 6]).filter((k) => !s.ecken[k]);
          if (frei.length) this.karren(this.fahrweg([frei[0]], o, s), r, s, 250 + n++ * 180);
        }
      }
      if (h) for (const [von, nach, was] of [[h.p, h.mit, h.gib], [h.mit, h.p, h.nimm]]) {
        const r = Object.keys(was || {}).find((k) => was[k]), a = Object.keys(s.ecken).filter((o) => s.ecken[o].p === von).map(Number); let best = null;
        for (const o of Object.keys(s.ecken)) if (s.ecken[o].p === nach) { const w = this.fahrweg(a, +o, s); if (w && (!best || w.length < best.length)) best = w; }
        if (r) this.karren(best, r, s, n++ * 300);
      }
    }

    /* ---------- Ritt der Raubritter ---------- */
    /** Weg über die Feldränder, bebaute Ecken möglichst meiden */
    reitweg(a, b, ecken) {
      const t = this.t, ziel = new Set(t.felder[b].ecken), kosten = new Map(), vor = new Map(), offen = new Set(), von = this.lager(a), nach = this.lager(b);
      for (const e of t.felder[a].ecken) { kosten.set(e, (ecken[e] ? 4 : 0) + Math.hypot(t.ecken[e].x - von.x, t.ecken[e].y - von.z)); offen.add(e); }
      let ende = null;
      while (offen.size) {
        const e = [...offen].reduce((x, y) => (kosten.get(y) < kosten.get(x) ? y : x)); offen.delete(e);
        if (ziel.has(e)) { ende = e; break; }
        for (const n of t.ecken[e].ecken) { const k = kosten.get(e) + 1 + (ecken[n] ? 4 : 0); if (k < (kosten.get(n) ?? Infinity)) { kosten.set(n, k); vor.set(n, e); offen.add(n); } }
      }
      const kette = []; for (let e = ende; e != null; e = vor.get(e)) kette.unshift(e);
      return { huerden: kette.filter((e) => ecken[e]).map((e) => t.ecken[e]), kurve: new T.CatmullRomCurve3([von, ...kette.map((e) => new T.Vector3(t.ecken[e].x, H, t.ecken[e].y)), nach], false, 'centripetal') };
    }
    reite(a, b, ecken) {
      const pl = (i, ja) => this.landschaft.get(i)?.userData.pluendere?.(ja), nach = this.lager(b);
      const da = () => { this.nebelEl.position.copy(nach); this.nebelEl.visible = true; pl(b, true); for (const x of this.reiter || []) x.g.visible = false; this.ritt = null; };
      if (this.ritt) { this.bewegungen.delete(this.ritt); this.ritt.ende(); }
      pl(a, false);
      if (ruhig()) { da(); return; }
      this.reiter ||= [0, 1, 2].map((i) => {
        const g = new T.Group(), leib = new T.Group(), beine = [0.1, -0.1].map((z) => { const x = modell('bein' + i, () => B.teile.pferdebein(i)); x.position.set(0, 0.18, z); return x; });
        const fleck = new T.Mesh(new T.CircleGeometry(0.17, 16), flach('#12262b', { transparent: true, opacity: 0.25, depthWrite: false })); fleck.rotation.x = -Math.PI / 2; fleck.scale.set(0.55, 1, 1);
        leib.add(modell('reiter' + i, () => B.teile.reiter(i)), ...beine); g.add(leib, fleck); g.traverse((m) => { m.castShadow = false; }); g.scale.setScalar(1.12); this.szene.add(g);
        return { g, leib, beine, fleck };
      });
      const { kurve, huerden } = this.reitweg(a, b, ecken), lang = kurve.getLength(), dauer = klemme((lang / 2.6) * 1000, 1000, 2800), abstand = 0.4, v = new T.Vector3();
      this.nebelEl.visible = false; this.schattenNeu = true;
      let staub = 0;
      this.ritt = { dauer, tu: (u) => {
        const kopf = (u * 0.75 + sanft(u) * 0.25) * (lang + abstand * 2);
        this.reiter.forEach(({ g, leib, beine, fleck }, i) => {
          const s = klemme((kopf - i * abstand) / lang, 0, 1), p = kurve.getPointAt(s), r = kurve.getTangentAt(s, v), takt = kopf * 7.5 + i * 1.9;
          g.visible = s > 0 && s < 1;
          const satz = huerden.reduce((q, e) => Math.max(q, Math.exp(-(((p.x - e.x) ** 2 + (p.z - e.y) ** 2) / 0.12))), 0) * 0.6; // Sprung über Bauten
          g.position.set(p.x, U3()?.weghoehe(p.x, p.z) ?? H + 0.02, p.z); g.rotation.y = Math.atan2(r.x, r.z);
          leib.position.y = satz + Math.abs(Math.sin(takt / 2)) * 0.05; leib.rotation.x = Math.sin(takt) * 0.11; fleck.position.y = satz > 0.1 ? satz * 0.9 : 0.004;
          beine[0].rotation.x = Math.sin(takt) * 0.85; beine[1].rotation.x = -Math.sin(takt + 0.5) * 0.85;
          if (g.visible && kopf - staub > 0.16) this.wolke(p.x - r.x * 0.16, H + 0.05, p.z - r.z * 0.16, { dauer: 0.65, gross: 0.085, vy: 0.1, vx: 0, farbe: STAUB });
        });
        if (kopf - staub > 0.16) staub = kopf;
      }, ende: () => { da(); this.schattenNeu = true; melde('reiter-da'); if (!this.lebt()) this.wolken.liste.length = 0; const g = this.nebelEl.scale; this.bewege({ dauer: 300, schatten: true, tu: (u) => g.setScalar(1.15 * (1 - (1 - u) ** 2 * 0.5 + Math.sin(u * Math.PI) * 0.06)) }); } };
      this.nebelFeld = b;
      melde('reiter-los', { dauer });
      this.bewege(this.ritt);
    }

    /* ---------- Stand zeigen ---------- */
    zeige(s) {
      const neueKarte = NH.ui.karteNeu(this.karte, s.karte);
      if (neueKarte === 'zahlen') { this.karte = s.karte; this.karteAlt = JSON.stringify(s.karte); this.setzeZahlen(true); }
      else if (neueKarte) { this.baue(s); this.gezeigt = false; this.wahlSchl = null; }
      this.karte = s.karte; this.stand = s; if (wunsch === 'ultra' && !ultraDa && !ultraWartet) Brett3D.setzeGrafik('ultra');
      const t = this.t, crew = (p) => s.spieler[p].crew, erst = !this.gezeigt;
      if (erst) { this.logNr = s.logNr; if (this.karteAlt !== JSON.stringify(s.karte)) { this.karteAlt = JSON.stringify(s.karte); this.seit = null; } }
      const wuchs = () => { this.wachse(s); };
      if (erst) wuchs();
      this.gezeigt = true; wach = performance.now(); // jeder Zug hält auch das Meer in Bewegung
      const abgleich = (karte, soll, schluessel, bau) => {
        for (const [o, w] of Object.entries(soll)) {
          const schl = schluessel(w), alt = karte.get(o);
          if (alt?.schl === schl) continue;
          if (alt) this.szene.remove(alt.el);
          const el = bau(o, w); this.szene.add(el); karte.set(o, { schl, el });
          if (!erst) { if (karte === this.bauten) this.errichte(el, el.position.x, el.position.z, w.art === 'turm' ? 0.39 : 0.33, w.art === 'turm' ? 0.55 : 0.36); else this.falle(el); }
        }
        for (const [o, alt] of karte) if (!(o in soll)) { this.szene.remove(alt.el); karte.delete(o); }
      };
      abgleich(this.stege, s.kanten, (p) => p + crew(p), (o, p) => this.anKante(o, crew(p)));
      abgleich(this.bauten, s.ecken, (b) => b.art + b.p + crew(b.p), (o, b) => this.anEcke(o, b.art, crew(b.p)));
      this.haushalt(s.ecken);
      if (!erst) { wuchs(); this.fuhren(s); }
      const f = t.felder[s.nebel];
      if (this.nebelFeld !== s.nebel && f) {
        if (this.nebelFeld == null) { this.nebelEl.position.copy(this.lager(s.nebel)); this.landschaft.get(s.nebel)?.userData.pluendere?.(true); }
        else this.reite(this.nebelFeld, s.nebel, s.ecken);
        this.nebelFeld = s.nebel;
      }
      this.male(true);
    }
    /** nach einem Wechsel der Grafikstufe alles neu aufbauen, der Spielstand bleibt */
    neuBauen() { const s = this.stand; if (!s) return; const m = this.meer?.uhr || 0, w = this.wahl; this.karte = null; this.zeige(s); this.meer.uhr = m; this.nacht = null; this.waehle(w); this.male(true); }
    /** Lagerplatz der Raubritter: in der Wüste vor dem Gerippe, sonst hinter der Zahl */
    lager(i) { const f = this.t.felder[i], z = f.y + (this.karte.felder[i].land === 'geysir' ? 0.3 : -0.26); return new T.Vector3(f.x, this.boden(f.x, z), z); }
    anKante(o, crew) { const k = this.t.kanten[o], m = modell('steg-' + crew, () => B.teile.steg(crew), null, true); m.position.set(k.x, H - 0.03, k.y); m.rotation.y = (-k.winkel * Math.PI) / 180; m.scale.set(1.08, 1.15, 1.2); return m; }
    anEcke(o, art, crew) { const e = this.t.ecken[o], m = modell(art + '-' + crew, () => B.teile[art](crew), null, true); m.position.set(e.x, H - 0.03, e.y); m.scale.setScalar(art === 'turm' ? 1.12 : 1.22); return m; }
    falle(el) { const y = el.position.y; el.userData.regt = true; this.bewege({ dauer: 420, schatten: true, tu: (u) => { el.position.y = y + (1 - u) * (1 - u) * 1.3 - Math.sin(u * Math.PI) * 0.03; if (u >= 1) el.userData.regt = false; } }); }

    /** Felder aufleuchten lassen, wenn ihre Zahl gewürfelt wurde */
    treffer(felder) {
      for (const f of felder) {
        const g = this.zahlen.get(f), o = this.t.felder[f], land = this.landschaft.get(f)?.userData;
        if (!g) continue;
        if (land?.wiege) this.bewege({ dauer: 1500, tu: land.wiege, ende: () => land.wiege(1) });
        const m = new T.Mesh(sechseck, flach('#fff3b0', { transparent: true, opacity: 0, depthWrite: false })), y = g.position.y;
        m.position.set(o.x, OBEN + 0.012, o.y); if (!U3()) this.szene.add(m);
        this.bewege({ dauer: 1500, tu: (u) => { const w = Math.abs(Math.sin(u * Math.PI * 3)); g.scale.setScalar(1.16 + w * 0.34); g.position.y = y + w * 0.12; m.material.opacity = w * 0.6; }, ende: () => { this.szene.remove(m); m.material.dispose(); g.scale.setScalar(1.16); g.position.y = y; } });
      }
    }

    /* ---------- Auswahl ---------- */
    leere(g) { for (const c of [...g.children]) { g.remove(c); c.traverse((m) => { if (m.userData.eigen) { m.geometry.dispose(); m.material.dispose(); } }); } }
    marke(geo, farbe, x, z, ebene, dreh = 0, deck = 1) {
      const m = new T.Mesh(geo, flach(farbe, { ...oben, opacity: deck }));
      m.rotation.set(-Math.PI / 2, 0, dreh); m.position.set(x, H + 0.03, z); m.renderOrder = ebene; m.userData.eigen = true; if (U3()) m.layers.set(2);
      return m;
    }
    waehle(wahl) {
      const schl = wahl ? JSON.stringify([wahl.art, wahl.orte, wahl.was, wahl.crew]) : '';
      if (schl === this.wahlSchl) return;
      this.wahlSchl = schl; this.wahl = wahl;
      this.leere(this.lWahl); this.geist(null);
      this.el.classList.toggle('waehlt', !!wahl);
      if (wahl) {
        const rand = wahl.crew === 'moewe' ? F.tinte : G.crews[wahl.crew].farbe, l = this.lWahl, t = this.t;
        const pille = (b, d) => { const s = new T.Shape(), r = d / 2; s.absarc(b / 2, 0, r, -Math.PI / 2, Math.PI / 2); s.absarc(-b / 2, 0, r, Math.PI / 2, Math.PI * 1.5); return new T.ShapeGeometry(s, 10); };
        for (const o of wahl.orte) {
          if (wahl.art === 'ecke' && wahl.was === 'turm') { const e = t.ecken[o]; l.add(this.marke(new T.RingGeometry(0.27, 0.42, 30), F.tinte, e.x, e.y, 10), this.marke(new T.RingGeometry(0.305, 0.385, 30), F.goldHell, e.x, e.y, 11)); }
          else if (wahl.art === 'ecke') { const e = t.ecken[o]; [[0.2, F.tinte], [0.17, rand], [0.105, F.papier]].forEach(([r, f], i) => l.add(this.marke(new T.CircleGeometry(r, 24), f, e.x, e.y, 10 + i))); }
          else if (wahl.art === 'kante') { const k = t.kanten[o], w = (-k.winkel * Math.PI) / 180; [[0.27, F.tinte], [0.22, rand], [0.12, F.papier]].forEach(([d, f], i) => l.add(this.marke(pille(0.4, d), f, k.x, k.y, 10 + i, w))); }
          else { const f = t.felder[o]; l.add(this.marke(new T.RingGeometry(0.82, 0.92, 6, 1, Math.PI / 2), F.papier, f.x, f.y, 10, 0, 0.9)); }
        }
      }
      this.male();
    }
    geist(ort) {
      this.geistOrt = ort;
      this.leere(this.lGeist);
      const w = this.wahl, t = this.t;
      if (ort != null && w) {
        const g = this.lGeist, o = t[w.art === 'feld' ? 'felder' : w.art === 'ecke' ? 'ecken' : 'kanten'][ort];
        if (w.art === 'feld') {
          const n = modell('nebel', () => B.teile.nebel(), null, true); n.scale.setScalar(1.15); n.position.copy(this.lager(ort));
          g.add(this.marke(new T.RingGeometry(0.78, 0.95, 6, 1, Math.PI / 2), F.rot, o.x, o.y, 14), n);
        } else g.add(this.marke(new T.CircleGeometry(0.44, 32), F.papier, o.x, o.y, 14, 0, 0.6), this.marke(new T.RingGeometry(0.4, 0.46, 32), F.papier, o.x, o.y, 15), w.art === 'kante' ? this.anKante(ort, w.crew) : this.anEcke(ort, w.was, w.crew));
        // Vorschau liegt über den Markierungen
        g.traverse((m) => { if (m.isMesh && !m.userData.eigen) m.renderOrder = 20; });
      }
      this.male(!U3()); // in Ultra wirft die Vorschau keinen Schatten
    }

    /* ---------- Kamera ---------- */
    stelle() {
      const d = this.weit / this.k, m = this.ziel, x = m.x + this.schub.x, z = m.z + this.schub.z;
      const s = Math.sin(this.kipp) * d;
      this.kam.position.set(x + Math.sin(this.dreh) * s, Math.cos(this.kipp) * d, z + Math.cos(this.dreh) * s);
      this.kam.up.set(-Math.sin(this.dreh), 0.001, -Math.cos(this.dreh)); // auch senkrecht von oben eindeutig
      this.kam.lookAt(x, 0, z);
      this.kam.near = Math.max(0.3, d * 0.2); this.kam.far = d * 4; this.kam.updateProjectionMatrix(); this.kam.updateMatrixWorld();
    }
    /** Abstand und Blickpunkt so wählen, dass die ganze Insel samt Häfen passt */
    passeAn() {
      const b = this.el.clientWidth, ganz = this.el.clientHeight;
      if (!b && this.kasten) this.kasten.style.backgroundColor = ''; // vom flachen Brett abgelöst
      if (!r3 || !b || !ganz || !this.t) return;
      // Das Meer reicht bis zum unteren Rand, die Insel bleibt über dem Platz für die Hinweise
      const fuss = Math.min(ganz / 4, parseFloat(getComputedStyle(this.el).getPropertyValue('--fuss')) || 0), ho = ganz - fuss;
      if (this.kasten) { this.nacht = null; this.tageszeit(this.meer.uhr); }
      this.breite = b; this.hoehe = ho;
      r3.setPixelRatio(Math.min(G3().dichte, devicePixelRatio || 1, Math.max(0.75, Math.sqrt(G3().punkte / (b * ganz))))); r3.setSize(b, ganz, false);
      this.kam.clearViewOffset(); this.kam.aspect = b / ho;
      const neig = b < ho ? 0.42 : NEIGUNG; // im Hochformat steiler von oben, das füllt die Höhe besser
      if (this.kipp === this.neigung) this.kipp = neig;
      this.neigung = neig;
      const merke = [this.dreh, this.kipp, this.k, this.schub];
      this.dreh = 0; this.kipp = neig; this.k = 1; this.schub = { x: 0, z: 0 };
      this.ziel = { ...this.mitte };
      const punkte = this.t.ecken.map((e) => new T.Vector3(e.x, 0.3, e.y));
      for (const g of this.schilder) for (const [dx, dz] of [[-0.34, 0], [0.34, 0], [0, 0.34], [0, -0.34]]) punkte.push(new T.Vector3(g.position.x + dx, 0.2, g.position.z + dz));
      const v = new T.Vector3();
      const rahmen = () => { this.stelle(); let a = [9, -9, 9, -9]; for (const p of punkte) { v.copy(p).project(this.kam); a = [Math.min(a[0], v.x), Math.max(a[1], v.x), Math.min(a[2], v.y), Math.max(a[3], v.y)]; } return a; };
      this.weit = 24;
      for (let i = 0; i < 9; i++) {
        const [l, r, u, o] = rahmen();
        const hoch = this.weit * Math.tan((this.kam.fov * Math.PI) / 360);
        this.ziel.z -= ((u + o) / 2) * hoch / Math.cos(this.kipp) * 0.9; this.ziel.x += ((l + r) / 2) * hoch * this.kam.aspect * 0.9;
        this.weit *= Math.max((r - l) / 1.93, (o - u) / 1.93);
      }
      [this.dreh, this.kipp, this.k, this.schub] = merke;
      this.kam.setViewOffset(b, ho, 0, 0, b, ganz); // unten kommt nur Bild dazu, am Ausschnitt darüber ändert sich nichts
      this.stelle(); this.male(true);
    }
    ansicht({ dreh = this.dreh, kipp = this.kipp, k = this.k, x = this.schub.x, z = this.schub.z }) {
      this.dreh = klemme(dreh, -SCHWENK, SCHWENK); this.kipp = klemme(kipp, ...KIPP); this.k = klemme(k, 1, ZOOM);
      const f = 1 - 1 / this.k, gx = (this.halb.x + 0.6) * f * 1.25, gz = (this.halb.z + 0.6) * f * 1.25;
      this.schub = { x: klemme(x, -gx, gx), z: klemme(z, -gz, gz) };
      for (const g of this.zahlen.values()) g.rotation.y = this.dreh;
      for (const g of this.schilder) g.rotation.y = this.dreh;
      this.stelle(); this.male();
    }
    zurueck() {
      const a = { d: this.dreh, n: this.kipp, k: this.k, ...this.schub };
      this.bewege({ dauer: 380, tu: (u) => { const e = 1 - (1 - u) ** 3, m = (v, w) => v + (w - v) * e; this.ansicht({ dreh: m(a.d, 0), kipp: m(a.n, this.neigung), k: m(a.k, 1), x: m(a.x, 0), z: m(a.z, 0) }); } });
    }

    /* ---------- Koordinaten ---------- */
    zuSchirm(x, z, y = H) {
      const v = new T.Vector3(x, y, z).project(this.kam), r = this.el.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    }
    /** Punkt auf Höhe der Felder unter dem Zeiger */
    zuBrett(cx, cy) {
      const r = this.el.getBoundingClientRect(), s = new T.Raycaster();
      s.setFromCamera({ x: ((cx - r.left) / r.width) * 2 - 1, y: 1 - ((cy - r.top) / r.height) * 2 }, this.kam);
      const p = s.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -H), new T.Vector3());
      return p && { x: p.x, y: p.z };
    }
    liste(art) { return this.t[art === 'feld' ? 'felder' : art === 'ecke' ? 'ecken' : 'kanten']; }
    punkt(art, i) { const o = this.t && this.liste(art)[i]; return o && this.breite ? this.zuSchirm(o.x, o.y) : null; }
    naechster(cx, cy, maxPx) {
      if (!this.wahl) return null;
      const p = this.zuBrett(cx, cy), l = this.liste(this.wahl.art), feld = this.wahl.art === 'feld';
      if (!p) return null;
      let best = null, bd = Infinity;
      for (const o of this.wahl.orte) {
        const w = Math.hypot(l[o].x - p.x, l[o].y - p.y);
        if (w >= bd) continue;
        if (feld ? w > 0.96 : w > 0.46) { if (feld) continue; const q = this.zuSchirm(l[o].x, l[o].y); if (Math.hypot(q.x - cx, q.y - cy) > maxPx) continue; }
        bd = w; best = o;
      }
      return best;
    }

    /* ---------- Zeigergeräte ---------- */
    verbinde() {
      const el = this.el;
      const fange = (ev) => { this.start = { x: ev.x, y: ev.y, dreh: this.dreh, kipp: this.kipp, schub: { ...this.schub }, bewegt: false }; };
      /** Verschiebung in Bildpunkten auf das Brett übertragen */
      const schiebe = (basis, dx, dy, k = this.k) => {
        const f = (2 * (this.weit / k) * Math.tan((this.kam.fov * Math.PI) / 360)) / this.hoehe, c = Math.cos(this.dreh), s = Math.sin(this.dreh);
        const a = -dx * f, b = (-dy * f) / Math.max(0.4, Math.cos(this.kipp));
        return { x: basis.x + a * c + b * s, z: basis.z - a * s + b * c };
      };
      el.addEventListener('contextmenu', (ev) => ev.preventDefault());
      el.addEventListener('pointerdown', (ev) => {
        if (ev.button === 1) return;
        el.setPointerCapture?.(ev.pointerId);
        this.finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (this.finger.size === 1) { fange({ x: ev.clientX, y: ev.clientY }); this.start.rechts = ev.button === 2; }
        if (this.finger.size === 2) { const [a, b] = [...this.finger.values()]; this.zwei = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: this.k, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, schub: { ...this.schub } }; this.start.bewegt = true; }
      });
      el.addEventListener('pointermove', (ev) => {
        if (!this.finger.has(ev.pointerId)) {
          if (ev.pointerType === 'mouse' && this.wahl) { const n = this.naechster(ev.clientX, ev.clientY, 26); if (n !== this.geistOrt) this.geist(n); }
          return;
        }
        this.finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        const st = this.start;
        if (this.finger.size === 2 && this.zwei) {
          const [a, b] = [...this.finger.values()], w = this.zwei, k = klemme((w.k * Math.hypot(a.x - b.x, a.y - b.y)) / w.d, 1, ZOOM);
          this.ansicht({ k, ...schiebe(w.schub, (a.x + b.x) / 2 - w.mx, (a.y + b.y) / 2 - w.my, k) });
        } else if (this.finger.size === 1 && st) {
          const dx = ev.clientX - st.x, dy = ev.clientY - st.y;
          if (!st.bewegt && Math.hypot(dx, dy) > 9) st.bewegt = true;
          if (!st.bewegt) return;
          if (st.rechts) this.ansicht(schiebe(st.schub, dx, dy));
          else this.ansicht({ dreh: st.dreh - dx * 0.006, kipp: st.kipp - dy * 0.005 });
        }
      });
      const ende = (ev) => {
        if (!this.finger.delete(ev.pointerId)) return;
        const st = this.start;
        if (this.finger.size < 2) this.zwei = null;
        if (this.finger.size === 1) { const [f] = this.finger.values(); fange(f); this.start.bewegt = true; }
        if (this.finger.size === 0) { this.start = null; if (ev.type === 'pointerup' && st && !st.bewegt && !st.rechts) this.tippe(ev); }
      };
      el.addEventListener('pointerup', ende);
      el.addEventListener('pointercancel', ende);
      el.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && this.wahl && !this.finger.size && !this.fest) this.geist(null); });
      el.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        const vor = this.zuBrett(ev.clientX, ev.clientY);
        this.ansicht({ k: this.k * Math.exp(-ev.deltaY * 0.0016) });
        const nach = this.zuBrett(ev.clientX, ev.clientY);
        if (vor && nach) this.ansicht({ x: this.schub.x + vor.x - nach.x, z: this.schub.z + vor.y - nach.y });
      }, { passive: false });
    }
    tippe(ev) {
      if (this.wahl) { const n = this.naechster(ev.clientX, ev.clientY, 30); if (n != null) this.beiWahl?.(n, ev.pointerType === 'mouse'); return; }
      if (this.letzterTipp && ev.timeStamp - this.letzterTipp < 320) { this.letzterTipp = 0; this.zurueck(); return; }
      this.letzterTipp = ev.timeStamp;
      const p = this.zuBrett(ev.clientX, ev.clientY), f = p && this.t.felder.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.78);
      if (f) this.beiInfo?.(f.i);
    }
  }
  Brett3D.geht = geht;
  Brett3D.grafik = () => ({ wunsch, stufe: stufenName() });
  /** Auswahl für das Spielmenü */
  Brett3D.grafikBlatt = () => NH.ui.blatt({ titel: 'Grafik', klasse: 'klein', inhalt: (zu) => [h('div.menueliste', null,
    [['auto', 'Automatisch', 'passt sich deinem Gerät an'], ['ultra', 'Ultra', 'das Schönste, was geht, für schnelle Computer'], ['fein', 'Fein', 'schärfste Schatten und Böden'], ['mittel', 'Mittel', 'gut für die meisten Handys'], ['sparsam', 'Sparsam', 'schont Akku und ältere Geräte']].map(([k, n, was]) =>
      h('button', { type: 'button', 'aria-pressed': String(wunsch === k), onclick: () => { zu(); Brett3D.setzeGrafik(k); } }, h('span', null, h('b', null, (wunsch === k ? '✓ ' : '') + n), h('small', { style: { display: 'block', fontWeight: 400 } }, was))))),
    aktuell?.inUltra && U3()?.fahrt.menue(aktuell, zu)] });
  Brett3D.setzeGrafik = (v) => {
    if (v === 'ultra' && wunsch === v && ultraDa && aktuell?.inUltra) return;
    wunsch = STUFEN[v] ? v : 'auto'; gebremst = null; merk.schreib('grafik', wunsch); ultraDa = false; // bis zum Umbau zeichnet noch die alte Stufe
    if (wunsch !== 'ultra' || !aktuell) { aktuell?.neuBauen(); return; }
    // erst den Hinweis zeigen, dann laden und bauen, das dauert ein paar Sekunden
    const tafel = h('div.ultralade', { role: 'status', style: { position: 'absolute', left: '50%', top: '18px', transform: 'translateX(-50%)', zIndex: 5, padding: '10px 18px', borderRadius: '999px', background: 'rgba(16,40,48,.86)', color: '#fbfaf4', fontWeight: 700, pointerEvents: 'none' } }, 'Ultra-Grafik wird aufgebaut …'), weg = () => tafel.remove();
    aktuell?.el.append(tafel); aktuell?.el.querySelectorAll('.ultralade').forEach((x) => x !== tafel && x.remove());
    merk.schreib('ultraversuch', merk.lies('ultraversuch', 0) + 1); ultraWartet = true;
    ladeUltra().then(() => new Promise((f) => setTimeout(f, 60))).then(() => { ultraWartet = false; if (wunsch === 'ultra' && !ultraDa) { ultraDa = true; aktuell?.neuBauen(); } requestAnimationFrame(() => requestAnimationFrame(() => { weg(); setTimeout(() => merk.schreib('ultraversuch', 0), 5000); })); }).catch((f) => {
      console.error('Ultra-Grafik:', f); ultraLaedt = null; ultraDa = ultraWartet = false; wunsch = 'fein'; tafel.textContent = f?.message === 'Grafikkarte' ? 'Ultra läuft auf diesem Gerät nicht, es bleibt bei „Fein“' : 'Ultra ließ sich nicht laden, es bleibt bei „Fein“'; setTimeout(weg, 4000); aktuell?.neuBauen();
    });
  };
  Brett3D.bewegt = () => bewegt;
  Brett3D.schalteBewegung = (an) => { bewegt = !!an; merk.schreib('leben', bewegt); if (aktuell) { aktuell.traege = false; aktuell.schnitt = undefined; } wecke(); };
  NH.ui.Brett3D = Brett3D;
})();
