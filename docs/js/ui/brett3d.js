/* Nebelholm – das Spielbrett in 3D
   Gleiche Schnittstelle wie Brett in brett.js, damit die Spielansicht nichts vom Unterschied merkt.
   Ein Finger oder die linke Maustaste dreht, zwei Finger zoomen und verschieben, Mausrad zoomt,
   rechte Maustaste verschiebt, Doppeltippen stellt die Ansicht zurück.
   Gezeichnet wird nur, wenn sich etwas ändert. Das schont den Akku. */
(() => {
  const NH = globalThis.NH;
  const T = globalThis.THREE, B = globalThis.NH3D;
  const G = NH.g;
  const { h, ruhig } = NH.ui;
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
    r3.shadowMap.enabled = true; r3.shadowMap.type = T.PCFSoftShadowMap; r3.shadowMap.autoUpdate = false;
    return r3;
  };
  const geht = () => {
    if (kaputt) return false;
    try { zeichner(); return true; } catch { kaputt = true; return false; }
  };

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

  const landfeld = (art, spiegel) => {
    const g = new T.Group(), m = modell('land-' + art, () => B.teile.land[art]());
    const b = new T.Mesh(sechseck, bodenStoff(art)); b.position.y = OBEN - 0.002; b.receiveShadow = true;
    g.add(m, b);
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
      this.szene.add(new T.HemisphereLight('#fff6e4', '#3d7f86', 0.62));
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
    }

    /* ---------- Zeichnen auf Abruf ---------- */
    male(schatten) {
      if (schatten) this.schattenNeu = true;
      if (this.bild) return;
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
        r3.render(this.szene, this.kam);
        if (this.bewegungen.size) this.male();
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
      insel.add(eben(1.62, '#1a7580', -0.08), eben(1.36, '#8fd0cc', -0.07));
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
      insel.add(verschmelze(gruppe(wellen)));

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
        }
        this.male(true);
      };
      document.fonts.load('700 40px Skranji', '0123456789:').then(zahlen, zahlen);

      if (!this.nebelEl) { this.nebelEl = modell('nebel', () => B.teile.nebel()); this.nebelEl.scale.setScalar(1.15); this.szene.add(this.nebelEl); }
      this.nebelFeld = null;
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

    /** Wal und Boot dort, wo das Meer Platz lässt */
    deko(land, insel) {
      const { x: mx, z: mz } = this.mitte, { x: hx, z: hz } = this.halb;
      const frei = (x, z) => land.every((f) => Math.hypot(f.x - x, f.y - z) > 1.75) && (this.karte.haefen || []).every((hf) => Math.hypot(Math.sqrt(3) * (hf.feld[0] + hf.feld[1] / 2) - x, 1.5 * hf.feld[1] - z) > 0.95);
      let n = 0;
      for (const [x, z, was, ry, s] of [[-hx + 0.1, hz - 0.1, 'wal', 0.4, 0.85], [hx - 0.1, hz - 0.1, 'boot', -0.5, 1.5], [-hx + 0.1, -hz + 0.1, 'boot', 0.7, 1.4], [hx - 0.1, -hz + 0.1, 'wal', 2.6, 0.8]]) {
        if (n > 1 || !frei(mx + x, mz + z)) continue;
        n++;
        const m = modell(was, () => B.teile[was]()); m.position.set(mx + x, -0.1, mz + z); m.rotation.y = ry; m.scale.setScalar(s); insel.add(m);
      }
    }

    /* ---------- Stand zeigen ---------- */
    zeige(s) {
      if (!this.karte || (this.karte !== s.karte && JSON.stringify(this.karte) !== JSON.stringify(s.karte))) { this.baue(s); this.gezeigt = false; this.wahlSchl = null; }
      this.karte = s.karte;
      const t = this.t, crew = (p) => s.spieler[p].crew, erst = !this.gezeigt;
      this.gezeigt = true;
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
      const f = t.felder[s.nebel];
      if (this.nebelFeld !== s.nebel && f) {
        const n = this.nebelEl.position, von = n.clone(), nach = this.lager(s.nebel);
        const pl = (i, ja) => this.landschaft.get(i)?.userData.pluendere?.(ja), alt = this.nebelFeld;
        if (alt == null) { n.copy(nach); pl(s.nebel, true); }
        else this.bewege({ dauer: 900, schatten: true, tu: (u) => { const e = u * u * (3 - 2 * u); n.lerpVectors(von, nach, e); n.y = H + Math.sin(u * Math.PI) * 0.8; if (u > 0.15) pl(alt, false); if (u > 0.8) pl(s.nebel, true); } });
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
        const g = this.zahlen.get(f), o = this.t.felder[f];
        if (!g) continue;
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
      if (!r3 || !b || !ho || !this.t) return;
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
  NH.ui.Brett3D = Brett3D;
})();
