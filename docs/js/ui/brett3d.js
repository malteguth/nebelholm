/* Nebelholm – das Spielbrett in 3D
   Gleiche Schnittstelle wie Brett in brett.js, damit die Spielansicht nichts vom Unterschied merkt.
   Ein Finger oder die linke Maustaste dreht, zwei Finger zoomen und verschieben, Mausrad zoomt,
   rechte Maustaste verschiebt, Doppeltippen stellt die Ansicht zurück.
   Gezeichnet wird nur, wenn sich etwas ändert. Schiff, Wal, Möwen, Schafe, Rauch
   und der Wechsel von Tag und Nacht laufen mit höchstens 30 Bildern je Sekunde
   und ruhen in verdeckten Tabs, bei „weniger Bewegung“, nach drei Minuten ohne Eingabe oder Zug
   und wenn das Gerät nicht nachkommt. Für den Ton meldet das Brett 'nebelholm:brett' am Dokument,
   detail.was ist wal-auf, wal-ab, abend, morgen, reiter-los (mit dauer in ms) oder reiter-da. */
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

  /* ---------- ein Renderer für alle Partien ---------- */
  let r3 = null, kaputt = false;
  const zeichner = () => {
    if (r3) return r3;
    r3 = new T.WebGLRenderer({ antialias: true, alpha: true });
    r3.outputEncoding = T.sRGBEncoding;
    r3.shadowMap.enabled = true; r3.shadowMap.type = T.PCFSoftShadowMap; r3.shadowMap.autoUpdate = false; r3.localClippingEnabled = true;
    return r3;
  };
  const geht = () => {
    if (kaputt) return false;
    try { zeichner(); return true; } catch { kaputt = true; return false; }
  };

  /* ---------- Leben auf dem Meer: an, aus, Pause ---------- */
  const WASSER = -0.06, TAKT = 33, RUHE = 180000, TEMPO = 0.36;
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
    g.traverse((m) => {
      if (!m.isMesh) return;
      if (!nass.has(m.material)) { const n = m.material.clone(); n.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), -WASSER)]; nass.set(m.material, n); }
      m.material = nass.get(m.material); m.castShadow = false; // der Schattenwurf wird nicht laufend neu berechnet
    });
    return g;
  };
  /** Tageslauf in Sekunden: heller Tag, Abend, Nacht, Morgen */
  const TAG = { hell: 220, abend: 50, nacht: 100, morgen: 50 }, TAGLANG = TAG.hell + TAG.abend + TAG.nacht + TAG.morgen;
  const nachtUm = (uhr) => { const t = uhr % TAGLANG, a = TAG.hell, b = a + TAG.abend, c = b + TAG.nacht; return t < a ? 0 : t < b ? sanft((t - a) / TAG.abend) : t < c ? 1 : 1 - sanft((t - c) / TAG.morgen); };
  const LICHT = { himmel: ['#fff6e4', '#a9b8ef'], boden: ['#3d7f86', '#27406e'], sonne: ['#fff0d2', '#a6b9ff'], meer: ['#0e5a66', '#0a2f49'], flach: ['#ffffff', '#6f86b4'] };
  for (const k in LICHT) LICHT[k] = LICHT[k].map((f) => new T.Color(f));
  const sanft = (u) => { u = klemme(u, 0, 1); return u * u * (3 - 2 * u); };

  /* ---------- Vorrat fertiger Modelle ---------- */
  const lager = new Map();
  const modell = (name, bau) => { if (!lager.has(name)) lager.set(name, verschmelze(gruppe(bau()))); return lager.get(name).clone(); };

  /** Oberfläche eines Landfelds: Grundton mit Linolschnitt-Kerben, wird im Gerät gezeichnet */
  const BODEN = {
    hain: { grund: F.gruen, kerben: [['#62b06c', 300, 26, 0.1], ['#2e7d4f', 260, 24, 0.1]] },
    grube: { grund: F.moor, kerben: [['#c98455', 210, 44, 0], ['#8c4c2e', 230, 48, 0]] },
    wiese: { grund: '#7cc7ae', kerben: [['#a9dcc0', 380, 20, -1.2], ['#4fa898', 300, 18, -1.15]] },
    halm: { grund: F.gold, kerben: [['#f8d469', 420, 26, -1.05], ['#c98b2b', 320, 22, -0.95]] },
    basalt: { grund: '#5f5794', kerben: [['#7d74b3', 200, 34, 0.5], ['#463d78', 230, 32, 0.35]] },
    geysir: { grund: '#ecd2ad', kerben: [['#f8e7c9', 210, 46, 0.2], ['#d9ab84', 210, 44, 0.2]] },
  };
  const boeden = new Map();
  const bodenStoff = (art) => {
    if (boeden.has(art)) return boeden.get(art);
    const g = 512, c = document.createElement('canvas'), d = BODEN[art] || BODEN.geysir, q = zufall(art.length * 77 + 5);
    c.width = c.height = g;
    const x = c.getContext('2d');
    x.fillStyle = d.grund; x.fillRect(0, 0, g, g);
    for (const [farbe, n, lang, winkel] of d.kerben) {
      x.fillStyle = farbe;
      for (let i = 0; i < n; i++) {
        const l = lang * (0.6 + q() * 0.8), w = winkel + (q() - 0.5) * 0.25, b = 1.5 + q() * 2.2;
        x.save(); x.translate(q() * g, q() * g); x.rotate(w);
        x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l / 2, b, l, 0); x.quadraticCurveTo(l / 2, -b, 0, 0); x.fill(); x.restore();
      }
    }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0 });
    boeden.set(art, m);
    return m;
  };
  const sechseck = (() => { // Spitze nach hinten, Bildkoordinaten aus der Lage
    const g = new T.CircleGeometry(0.952, 6, Math.PI / 2); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 2 + 0.5, 0.5 - p.getZ(i) / 2);
    return g;
  })();

  const RAUCH = new T.Color('#f3efe6'), STAUB = new T.Color('#d8bd92'), GLUT = new T.Color('#ff9a52');
  /** Kopf des Schafs zwischen aufrecht (0) und am Boden (1) */
  const kopfhaltung = ({ kopf, tief }, nick = 0) => { kopf.position.set(0, 0.31 - tief * 0.21, 0.21 + tief * 0.04); kopf.rotation.x = 0.15 + tief * 0.65 + nick; };
  const landfeld = (art, spiegel) => {
    const g = new T.Group(), m = modell('brett-' + art, () => B.teile.land[art](true));
    const b = new T.Mesh(sechseck, bodenStoff(art)); b.position.y = OBEN - 0.002; b.receiveShadow = true;
    g.add(m, b);
    if (art === 'wiese') g.userData.schafe = B.teile.HERDE.map((o) => {
      const s = new T.Group(), kopf = modell('schafkopf', () => B.teile.schafKopf());
      s.add(modell('schafleib', () => B.teile.schafLeib()), kopf); s.position.set(o.x, o.y, o.z); s.rotation.y = o.ry; s.scale.setScalar(o.s); m.add(s);
      const tier = { g: s, kopf, heim: o, tief: o.grast ? 1 : 0, soll: o.grast ? 1 : 0, uhr: 0, naechste: 2 + Math.random() * 6 };
      kopfhaltung(tier); return tier;
    });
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

  const flach = (farbe, mehr) => new T.MeshBasicMaterial({ color: farbe, ...mehr });
  const oben = { depthTest: false, depthWrite: false, transparent: true };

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
      this.sonne.castShadow = true; this.sonne.shadow.mapSize.set(2048, 2048); this.sonne.shadow.bias = -0.0008; this.sonne.shadow.normalBias = 0.02;
      this.szene.add(this.sonne, this.sonne.target);
      this.stege = new Map(); this.bauten = new Map(); this.zahlen = new Map(); this.schilder = [];
      this.lWahl = new T.Group(); this.lGeist = new T.Group(); this.szene.add(this.lWahl, this.lGeist);
      this.finger = new Map(); this.bewegungen = new Set();
      this.groesse = new ResizeObserver(() => this.passeAn()); this.groesse.observe(this.el);
      this.verlust = (ev) => { ev.preventDefault(); kaputt = true; r3 = null; if (this.el.isConnected) this.beiAusfall?.(); };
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
          if (b.schatten) this.schattenNeu = true;
          if (u >= 1) { this.bewegungen.delete(b); b.ende?.(); }
        }
        if (this.schattenNeu) { r3.shadowMap.needsUpdate = true; this.schattenNeu = false; }
        const lebt = this.lebt(), seit = Math.min(0.12, (zeit - (this.letztes || zeit)) / 1000); this.letztes = zeit;
        if (lebt) this.lebe(zeit); else this.zuletzt = 0;
        this.qualme(seit);
        r3.render(this.szene, this.kam);
        if (this.bewegungen.size) this.male();
        else if (lebt) this.pause = setTimeout(() => this.male(), TAKT - 12);
      });
    }
    bewege(b) { if (ruhig()) { b.tu(1); b.ende?.(); this.male(true); return; } this.bewegungen.add(b); this.male(); }

    /* ---------- Aufbau ---------- */
    baue(s) {
      const t = (this.t = NH.topo(s.karte)), felder = s.karte.felder;
      this.karte = s.karte;
      if (this.insel) this.szene.remove(this.insel);
      const insel = (this.insel = new T.Group());
      this.szene.add(insel);
      for (const m of [this.stege, this.bauten]) { for (const x of m.values()) this.szene.remove(x.el); m.clear(); }
      this.landschaft = new Map(); this.zahlen.clear(); this.schilder = []; this.bewegungen.clear();
      const land = t.felder.filter((f) => felder[f.i].land !== 'meer');
      const xs = t.ecken.map((e) => e.x), zs = t.ecken.map((e) => e.y);
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      this.mitte = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
      this.halb = { x: (x1 - x0) / 2, z: (z1 - z0) / 2 };

      // Meer, Flachwasser, Strand
      const eben = (radius, farbe, y) => { const g = new T.CircleGeometry(radius, 6, Math.PI / 2); g.rotateX(-Math.PI / 2); const m = new T.InstancedMesh(g, flach(farbe), land.length); land.forEach((f, i) => m.setMatrixAt(i, new T.Matrix4().makeTranslation(f.x, y, f.y))); return m; };
      const ufer = [eben(1.62, '#1a7580', -0.08), eben(1.36, '#8fd0cc', -0.07)]; insel.add(...ufer);
      this.flachen = ufer.map((m) => [m.material, m.material.color.clone()]); this.scheiben = [];
      insel.add(verschmelze(gruppe(land.map((f) => teil(new T.CylinderGeometry(1.16, 1.27, 0.12, 6), F.sand, { x: f.x, y: -0.005, z: f.y })))));
      const see = new T.Mesh(new T.CircleGeometry(30, 48), new T.ShadowMaterial({ opacity: 0.2 }));
      see.rotation.x = -Math.PI / 2; see.position.set(this.mitte.x, -0.06, this.mitte.z); see.receiveShadow = true; insel.add(see);
      const q = zufall(17), wellen = [];
      for (let i = 0; i < 150; i++) {
        const x = this.mitte.x + (q() - 0.5) * 22, z = this.mitte.z + (q() - 0.5) * 20;
        if (land.some((f) => Math.hypot(f.x - x, f.y - z) < 1.9)) continue;
        const l = 0.2 + q() * 0.35, f = new T.Shape(); f.moveTo(-l, 0); f.quadraticCurveTo(0, 0.035, l, 0); f.quadraticCurveTo(0, -0.035, -l, 0);
        wellen.push(teil(new T.ShapeGeometry(f, 6), '#1f7c88', { x, y: -0.075, z, rx: -Math.PI / 2, leuchtet: true }));
      }
      const wogen = verschmelze(gruppe(wellen)); insel.add(wogen);
      wogen.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); this.flachen.push([m.material, m.material.color.clone()]); } });

      for (const f of land) { const m = landfeld(felder[f.i].land, (f.i * 7 + 3) % 5 > 2); m.position.set(f.x, 0, f.y); insel.add(m); this.landschaft.set(f.i, m); }
      this.haefen(s, t, insel);
      this.deko(land, insel);

      // Zahlenscheiben brauchen die Schrift
      const zahlen = () => {
        if (this.insel !== insel) return;
        for (const f of land) {
          const n = felder[f.i].zahl;
          if (!n) continue;
          const g = modell('zahl-' + n, () => B.teile.zahl(n));
          g.scale.setScalar(1.16); g.position.set(f.x, H, f.y + 0.42); g.rotation.y = this.dreh;
          insel.add(g); this.zahlen.set(f.i, g);
          g.traverse((m) => { if (m.material?.map) { m.material.emissiveMap = m.material.map; m.material.emissive.set('#ffffff'); m.material.emissiveIntensity = 0; m.material.transparent = true; m.renderOrder = 5; /* Rauch zieht hinter der Zahl vorbei */ m.material.needsUpdate = true; this.scheiben.push(m.material); } });
        }
        this.nacht = null; this.male(true);
      };
      document.fonts.load('700 40px Skranji', '0123456789:').then(zahlen, zahlen);

      if (!this.nebelEl) { this.nebelEl = modell('nebel', () => B.teile.nebel()); this.nebelEl.scale.setScalar(1.15); this.szene.add(this.nebelEl); }
      this.nebelFeld = null; this.nebelEl.visible = true; this.ritt = null;
      for (const x of this.reiter || []) x.g.visible = false;
      const w = Math.hypot(this.halb.x, this.halb.z) + 1.2, so = this.sonne;
      so.position.set(this.mitte.x - 6, 11, this.mitte.z + 5); so.target.position.set(this.mitte.x, 0, this.mitte.z);
      Object.assign(so.shadow.camera, { left: -w, right: w, top: w, bottom: -w, near: 1, far: 26 }); so.shadow.camera.updateProjectionMatrix();
      this.passeAn();
    }

    haefen(s, t, insel) {
      const holz = [];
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
        const rand = new T.Mesh(new T.CylinderGeometry(0.33, 0.33, 0.05, 32), new T.MeshStandardMaterial({ color: F.papier, roughness: 0.8 }));
        const bild = new T.Mesh(new T.CircleGeometry(0.29, 32), flach('#ffffff', { map: schildBild(hf.art, () => this.male()) }));
        bild.rotation.x = -Math.PI / 2; bild.position.y = 0.027; rand.castShadow = true;
        neig.add(rand, bild); neig.position.y = 0.24; neig.rotation.x = 0.42; g.add(neig);
        g.position.set(x, 0, z); g.rotation.y = this.dreh;
        insel.add(g); this.schilder.push(g);
      }
      if (holz.length) insel.add(verschmelze(gruppe(holz)));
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
      this.bahn.arcLengthDivisions = 400; this.bahnLang = this.bahn.getLength();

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
      if (!this.bewegungen.size && !this.finger.size) this.schnitt = (this.schnitt ?? TAKT) * 0.97 + Math.min(seit, 1000) * 0.03;
      if (this.schnitt > (this.grenze ?? 110)) { this.traege = true; return; }
      const dt = Math.min(0.12, seit / 1000);
      this.meer.uhr += dt; this.fahre(dt); this.tauche(dt); this.fliege(dt); this.weide(dt); this.heize(dt); this.tageszeit(this.meer.uhr);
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
        if (nah < 1.35) continue;
        let wert = Math.random() + (alt ? Math.min(3, Math.hypot(alt.x - x, alt.z - z)) * 0.4 : 0);
        if (this.breite) { v.set(x, 0, z).project(this.kam); if (Math.abs(v.x) > 0.86 || Math.abs(v.y) > 0.86) wert -= 10; }
        orte.push({ wert, x, z, dx, dz });
      }
      const o = orte.sort((a, b) => b.wert - a.wert)[0] || alt || { x: this.mitte.x, z: this.mitte.z + 40, dx: 1, dz: 0 };
      this.meer.tauch = { ...o, t, warte: 8 + Math.random() * 9, ab: false };
      this.wal.rotation.y = Math.atan2(o.dz, -o.dx);
    }
    platsch(x, z, groesse) { const r = this.ringe.find((q) => !q.visible); if (r) { r.visible = true; r.position.set(x, WASSER + 0.012, z); r.userData = { t: 0, groesse }; } }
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
          s.g.position.set(von[0] + (nach[0] - von[0]) * lauf, s.heim.y + (lauf > 0 && lauf < 1 ? Math.abs(Math.sin(u * 22)) * 0.012 : 0), von[1] + (nach[1] - von[1]) * lauf);
          if (u >= 1) { s.gang = null; this.schattenNeu = true; }
        }
      }
    }
    wolke(x, y, z, o) { if (this.wolken.liste.length < 240) this.wolken.liste.push({ x, y, z, t: 0, ...o }); }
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
      const n = nachtUm(uhr), alt = this.nacht;
      if (n > 0) { const l = this.schein, i = l.count - 1, p = this.schiff.position; if (i >= 0) { l.setMatrixAt(i, new T.Matrix4().makeScale(1.3, 1, 1.3).setPosition(p.x, WASSER + 0.02, p.z)); l.instanceMatrix.needsUpdate = true; } }
      if (alt != null && Math.abs(alt - n) < 0.003 && !(n !== alt && (n === 0 || n === 1))) return;
      if (alt === 0 && n > 0) melde('abend');
      if (alt === 1 && n < 1) melde('morgen');
      this.nacht = n;
      const rot = Math.sin(n * Math.PI), mische = (ziel, [a, b]) => ziel.copy(a).lerp(b, n); // rot: Abend- und Morgenglut
      mische(this.himmel.color, LICHT.himmel); mische(this.himmel.groundColor, LICHT.boden); this.himmel.intensity = 0.62 - n * 0.16;
      mische(this.sonne.color, LICHT.sonne).lerp(GLUT, rot * 0.55); this.sonne.intensity = 0.86 - n * 0.5;
      const ton = mische(new T.Color(), LICHT.flach);
      for (const [stoff, farbe] of this.flachen) stoff.color.copy(farbe).multiply(ton);
      for (const s of this.scheiben) s.emissiveIntensity = n * 0.45; // Zahlen bleiben gut lesbar
      this.schein.material.opacity = n * 0.9; this.schein.visible = n > 0.02;
      const kasten = this.el.parentElement;
      if (kasten) { this.kasten = kasten; kasten.style.backgroundColor = n ? '#' + mische(new T.Color(), LICHT.meer).getHexString() : ''; }
    }
    /** Schornsteine und Fensterlicht nach dem aktuellen Stand der Bauten */
    haushalt(ecken) {
      const m = new T.Matrix4(), alt = new Map((this.kamine || []).map((k) => [k.o, k])), l = this.schein; let i = 0;
      this.kamine = Object.entries(ecken).map(([o, b]) => {
        const e = this.t.ecken[o], stadt = b.art === 'turm', s = stadt ? 1.12 : 1.22, [x, y, z] = stadt ? [0.147, 0.34, 0.03] : [-0.065, 0.31, -0.135], g = stadt ? 1.5 : 1.15;
        if (i < 59) l.setMatrixAt(i++, m.makeScale(g, 1, g).setPosition(e.x, H + 0.012, e.y + 0.08));
        return { o, x: e.x + x * s, y: H + y * s, z: e.y + z * s, uhr: alt.get(o)?.uhr ?? 1 + Math.random() };
      });
      l.count = i + 1; l.instanceMatrix.needsUpdate = true; // der letzte Schein gehört dem Schiff
      const p = this.schiff.position; l.setMatrixAt(i, m.makeScale(1.3, 1, 1.3).setPosition(p.x, WASSER + 0.02, p.z));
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
          g.position.set(p.x, H + 0.02, p.z); g.rotation.y = Math.atan2(r.x, r.z);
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
      if (!this.karte || (this.karte !== s.karte && JSON.stringify(this.karte) !== JSON.stringify(s.karte))) { this.baue(s); this.gezeigt = false; this.wahlSchl = null; }
      this.karte = s.karte;
      const t = this.t, crew = (p) => s.spieler[p].crew, erst = !this.gezeigt;
      this.gezeigt = true; wach = performance.now(); // jeder Zug hält auch das Meer in Bewegung
      const abgleich = (karte, soll, schluessel, bau) => {
        for (const [o, w] of Object.entries(soll)) {
          const schl = schluessel(w), alt = karte.get(o);
          if (alt?.schl === schl) continue;
          if (alt) this.szene.remove(alt.el);
          const el = bau(o, w); this.szene.add(el); karte.set(o, { schl, el });
          if (!erst) this.falle(el);
        }
        for (const [o, alt] of karte) if (!(o in soll)) { this.szene.remove(alt.el); karte.delete(o); }
      };
      abgleich(this.stege, s.kanten, (p) => p + crew(p), (o, p) => this.anKante(o, crew(p)));
      abgleich(this.bauten, s.ecken, (b) => b.art + b.p + crew(b.p), (o, b) => this.anEcke(o, b.art, crew(b.p)));
      this.haushalt(s.ecken);
      const f = t.felder[s.nebel];
      if (this.nebelFeld !== s.nebel && f) {
        if (this.nebelFeld == null) { this.nebelEl.position.copy(this.lager(s.nebel)); this.landschaft.get(s.nebel)?.userData.pluendere?.(true); }
        else this.reite(this.nebelFeld, s.nebel, s.ecken);
        this.nebelFeld = s.nebel;
      }
      this.male(true);
    }
    /** Lagerplatz der Raubritter: in der Wüste vor dem Gerippe, sonst hinter der Zahl */
    lager(i) { const f = this.t.felder[i]; return new T.Vector3(f.x, H, f.y + (this.karte.felder[i].land === 'geysir' ? 0.3 : -0.26)); }
    anKante(o, crew) { const k = this.t.kanten[o], m = modell('steg-' + crew, () => B.teile.steg(crew)); m.position.set(k.x, H - 0.03, k.y); m.rotation.y = (-k.winkel * Math.PI) / 180; m.scale.set(1.08, 1.15, 1.2); return m; }
    anEcke(o, art, crew) { const e = this.t.ecken[o], m = modell(art + '-' + crew, () => B.teile[art](crew)); m.position.set(e.x, H - 0.03, e.y); m.scale.setScalar(art === 'turm' ? 1.12 : 1.22); return m; }
    falle(el) { const y = el.position.y; this.bewege({ dauer: 420, schatten: true, tu: (u) => { el.position.y = y + (1 - u) * (1 - u) * 1.3 - Math.sin(u * Math.PI) * 0.03; } }); }

    /** Felder aufleuchten lassen, wenn ihre Zahl gewürfelt wurde */
    treffer(felder) {
      for (const f of felder) {
        const g = this.zahlen.get(f), o = this.t.felder[f], land = this.landschaft.get(f)?.userData;
        if (!g) continue;
        if (land?.wiege) this.bewege({ dauer: 1500, tu: land.wiege, ende: () => land.wiege(1) });
        const m = new T.Mesh(sechseck, flach('#fff3b0', { transparent: true, opacity: 0, depthWrite: false }));
        m.position.set(o.x, OBEN + 0.012, o.y); this.szene.add(m);
        this.bewege({ dauer: 1500, tu: (u) => { const w = Math.abs(Math.sin(u * Math.PI * 3)); g.scale.setScalar(1.16 + w * 0.34); g.position.y = H + w * 0.12; m.material.opacity = w * 0.6; }, ende: () => { this.szene.remove(m); m.material.dispose(); g.scale.setScalar(1.16); g.position.y = H; } });
      }
    }

    /* ---------- Auswahl ---------- */
    leere(g) { for (const c of [...g.children]) { g.remove(c); c.traverse((m) => { if (m.userData.eigen) { m.geometry.dispose(); m.material.dispose(); } }); } }
    marke(geo, farbe, x, z, ebene, dreh = 0, deck = 1) {
      const m = new T.Mesh(geo, flach(farbe, { ...oben, opacity: deck }));
      m.rotation.set(-Math.PI / 2, 0, dreh); m.position.set(x, H + 0.03, z); m.renderOrder = ebene; m.userData.eigen = true;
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
          const n = modell('nebel', () => B.teile.nebel()); n.scale.setScalar(1.15); n.position.copy(this.lager(ort));
          g.add(this.marke(new T.RingGeometry(0.78, 0.95, 6, 1, Math.PI / 2), F.rot, o.x, o.y, 14), n);
        } else g.add(this.marke(new T.CircleGeometry(0.44, 32), F.papier, o.x, o.y, 14, 0, 0.6), this.marke(new T.RingGeometry(0.4, 0.46, 32), F.papier, o.x, o.y, 15), w.art === 'kante' ? this.anKante(ort, w.crew) : this.anEcke(ort, w.was, w.crew));
        // Vorschau liegt über den Markierungen
        g.traverse((m) => { if (m.isMesh && !m.userData.eigen) m.renderOrder = 20; });
      }
      this.male(true);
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
      const b = this.el.clientWidth, ho = this.el.clientHeight;
      if (!b && this.kasten) this.kasten.style.backgroundColor = ''; // vom flachen Brett abgelöst
      if (!r3 || !b || !ho || !this.t) return;
      if (this.kasten) { this.nacht = null; this.tageszeit(this.meer.uhr); }
      this.breite = b; this.hoehe = ho;
      r3.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r3.setSize(b, ho, false);
      this.kam.aspect = b / ho;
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
  Brett3D.bewegt = () => bewegt;
  Brett3D.schalteBewegung = (an) => { bewegt = !!an; merk.schreib('leben', bewegt); if (aktuell) { aktuell.traege = false; aktuell.schnitt = undefined; } wecke(); };
  NH.ui.Brett3D = Brett3D;
})();
