/* Nebelholm – Grafikstufe „Ultra“, Teil 9: die Welt.
   Verbindet das Spielbrett (brett3d.js) mit Gelände, Modellen und Bildaufbau. Das Brett behält alle Abläufe,
   hier steht nur, womit es in dieser Stufe gebaut und wie es gezeichnet wird.
   U.plaene: Name → Bauplan. Ein Plan liefert ein Bau-Netz, ein fertiges THREE-Netz oder eine Liste davon. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, U = B?.ultra;
  if (!U) return;
  const { werte: w, Bau, stoffe, v3, klemme } = U, H = B.H, MEER = U.MEER, EBENE = 1, TAU = 2 * Math.PI, merk = globalThis.NH?.ui?.merk || { lies: (_, s) => s, schreib() {} };
  const LEBT = /^(schaf|mensch|windrad|reiter|bein|karren|radachse|kogge|moewe|fluegel|wal|fontaene|ruder)/;
  const plaene = (U.plaene ||= {}), sicht = new T.Frustum(), sichtMatrix = new T.Matrix4();

  class Welt {
    constructor(r) { Object.assign(this, { r, lager: new Map(), werfer: [], lampen: [], sonne: v3(9, 9, 9), bild: new U.Bild(r), stufig: [], fluss: 0 }); this.fahrt = new U.Fahrt(this); if (!U.guete.starr) this.bild.skala = klemme(+merk.lies('ultraskala', 1) || 1, 0.5, 1); }
    /* ---------- Modelle ---------- */
    netz(x, o = {}) {
      const teile = x.teile || []; if (x instanceof Bau) x = x.fertig();
      if (x.isBufferGeometry) { if (o.backen !== false) U.backe(this.r, x, { boden: o.boden, kraft: o.kraft ?? 1, zerlegt: !!teile.length }); x = teile.length ? U.zerlege(x, teile, o.stoff || stoffe.modell) : new T.Mesh(x, o.stoff || stoffe.modell); }
      x.traverse((m) => { m.castShadow = o.schatten !== false; }); return x;
    }
    modell(name, bau) {
      let g = this.lager.get(name);
      if (!g) {
        const [, key, rest] = name.match(/^([a-zA-Z]+)(.*)$/), plan = plaene[key], lebt = LEBT.test(name); g = new T.Group();
        if (plan) for (const x of [plan(rest.replace(/^-(?=[a-z\d]+$)/i, key === 'fluegel' ? '-' : ''), this)].flat()) g.add(this.netz(x, { boden: lebt ? null : 0, ...(x.wie || {}) }));
        else { const alt = B.teile.gruppe(bau()), geo = U.uebernimm(alt); if (geo.attributes.position.count) g.add(this.netz(geo, { boden: lebt ? null : 0 })); }
        g.traverse((m) => { if (m.isMesh) { m.layers.set(EBENE); m.geometry.computeBoundingSphere(); m.geometry.userData.lebt = lebt; } }); this.lager.set(name, g);
      }
      const neu = g.clone(); if (name.startsWith('karren')) this.ochsen.set(neu, {}); return neu;
    }
    vielfach(name, bau, max, schatten) {
      if (name.startsWith('mensch')) { const g = new T.Group(); g.userData.setze = () => this.raeumeWeg(); return g; } // Bewohner sind hier einzelne Figuren mit Gelenken, siehe U.belebe
      const k = 'viele-' + name; let geo = this.lager.get(k);
      if (!geo) { const [, key, rest] = name.match(/^([a-zA-Z]+)(.*)$/), plan = plaene[key]; geo = plan ? plan(rest.replace(/^-/, ''), this) : U.uebernimm(B.teile.gruppe(bau())); if (geo instanceof Bau) geo = geo.fertig(); U.backe(this.r, geo, { boden: 0 }); this.lager.set(k, geo); }
      const g = new T.Group(), n = new T.InstancedMesh(geo, stoffe.modell, max); n.frustumCulled = false; n.count = 0; n.castShadow = schatten; g.add(n); this.neueWerfer.push(n);
      const rueckt = name === 'garten' ? 0.46 : name.startsWith('marktstand') ? 0.4 : 0;
      g.userData.setze = (l) => {
        n.count = Math.min(max, l.length); for (let i = 0; i < n.count; i++) n.setMatrixAt(i, rueckt ? this.rueckeBeiseite(l[i], rueckt) : l[i]); n.instanceMatrix.needsUpdate = true;
        if (rueckt) { const s = l.slice(0, n.count).map(({ elements: e }) => [e[12], e[14]]); if (String(this.beete.get(name) || '') !== String(s)) { this.beete.set(name, s); this.kartenNeu = true; } }
      };
      return g;
    }
    /** Am Hafen führt ein Bohlenweg vom Ort zum Steg. Was ihm im Weg steht, wird um den Ort herum gedreht. frei: Abstand zum Weg im Bogenmaß */
    ausweichen(ort, w, frei) { const d = w - ort.w - TAU * Math.round((w - ort.w) / TAU); return Math.abs(d) < frei ? (d < 0 ? -frei : frei) - d : 0; }
    rueckeBeiseite(m, frei) {
      const e = m.elements, x = e[12], z = e[14], o = this.bohlen.find((q) => Math.hypot(q.x - x, q.z - z) < 0.6), w = o && Math.atan2(z - o.z, x - o.x), d = o ? this.ausweichen(o, w, frei) : 0; if (!d) return m;
      const r = Math.hypot(x - o.x, z - o.z), X = o.x + Math.cos(w + d) * r, Z = o.z + Math.sin(w + d) * r; return m.premultiply(new T.Matrix4().makeRotationY(-d)).setPosition(X, this.gel.hoehe(X, Z) - 0.012, Z);
    }
    /** Bewohner gehen neben dem Bohlenweg auf und ab statt durch ihn hindurch */
    raeumeWeg() {
      for (const e of this.brett.bewohner) { if (e.geprueft) continue; e.geprueft = true; const o = this.bohlen.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 0.01), d = o ? this.ausweichen(o, e.w, 0.5) : 0; if (d) { e.w += d; e.weit = 0.28; } }
    }
    /* ---------- Aufbau ---------- */
    baue(b, s, t, land, insel) {
      this.entsorge(); this.insel = insel; this.beete = new Map(); this.leute = new Map(); this.ochsen = new Map(); this.hirsche = []; this.gezaehlt = null;
      this.brett = b; const felder = s.karte.felder, art = (i) => felder[i].land, spiegel = (i) => (i * 7 + 3) % 5 > 2; this.neueWerfer = [];
      const haefen = (s.karte.haefen || []).map((hf) => { const k = t.kanten[hf.kante], mx = Math.sqrt(3) * (hf.feld[0] + hf.feld[1] / 2), mz = 1.5 * hf.feld[1], l = Math.hypot(mx - k.x, mz - k.y) || 1; return { ...hf, k, x: k.x + ((mx - k.x) / l) * 0.72, z: k.y + ((mz - k.y) / l) * 0.72, dx: (mx - k.x) / l, dz: (mz - k.y) / l }; });
      this.haefen = haefen; this.bohlen = haefen.flatMap(({ k, x, z }) => [k.a, k.b].map((i) => ({ x: t.ecken[i].x, z: t.ecken[i].y, w: Math.atan2(z - t.ecken[i].y, x - t.ecken[i].x) }))); this.gel?.raeume(); const gel = (this.gel = U.gelaende(land, art, spiegel, b.mitte, b.halb, t.ecken, haefen)); insel.add(gel.netz); this.neueWerfer.push(gel.netz); gel.netz.castShadow = true;
      this.bild.wasser.layers.set(3); insel.add(this.bild.wasser); this.R = Math.hypot(b.halb.x, b.halb.z) + 1.35; this.haefen = haefen; this.land = land; this.art = art; this.spiegel = spiegel;
      this.oefen = []; this.glutlampen = []; U.pflanze?.(this, b, insel); U.bach?.(this, insel); U.strand?.(this, insel); this.luft?.raeume(); this.luft = new U.Luft(this, b, insel); this.vorrat(s);
      return gel;
    }
    /** Der Kurs des Schiffs steht fest: Felsen räumen ihn. Auch der Wal taucht nur dort auf, wo keiner liegt */
    kurs(b) { U.fahrrinne?.(this, b.bahn.getPoints(240)); }
    seicht(x, z, dx, dz) { return !!this.felsen?.some((f) => [-0.9, -0.45, 0, 0.45, 0.9].some((w) => Math.hypot(f.o.position.x - x - dx * w, f.o.position.z - z - dz * w) < f.R + 0.34)); }
    /** Speicher der Grafikkarte freigeben: alles, was nur für die vorige Insel gebaut wurde */
    entsorge() {
      this.insel?.traverse((m) => { if (!m.isMesh) return; if (m.isInstancedMesh) m.dispose(); if (m.geometry.isInstancedBufferGeometry) for (const g of new Set([m.geometry, ...(m.userData.stufen || [])])) { for (const k of Object.keys(g.attributes)) if (k !== 'ort' && k !== 'art') g.deleteAttribute(k); g.setIndex(null); g.dispose(); } else if (m.userData.einmal) m.geometry.dispose(); }); this.insel = null; // Form und Farbe der Pflanzen bleiben, sie gehören allen Feldern
    }
    /** Was erst im Lauf der Partie auftaucht, schon jetzt bauen und übersetzen, damit später nichts stockt */
    vorrat(s) {
      for (const { crew } of s.spieler) for (const n of ['huette-', 'turm-', 'steg-']) this.modell(n + crew); for (const i of [0, 1, 2]) for (const n of ['reiter', 'bein', 'mensch']) this.modell(n + i); for (const n of ['radachse', 'geruest0.33', 'geruest0.39', 'geruest0.15', ...['holz', 'lehm', 'schafe', 'stroh', 'stein'].map((x) => 'karren-' + x)]) this.modell(n);
      if (!this.uebersetzt) { this.uebersetzt = true; const probe = new T.Scene(), g = new Bau().kiste(1, 1, 1).fertig(); for (const m of [stoffe.modell, stoffe.geist]) probe.add(new T.InstancedMesh(g, m, 1)); this.r.compile(probe, this.brett.kam); g.dispose(); }
    }
    /** Landfeld: der Boden gehört schon zum Gelände, hier kommen Tiere, Mühle und Beiwerk */
    landfeld(b, f, art, spiegel, mitMuehle) {
      const g = new T.Group(), { gel } = this, y = (x, z) => gel.hoehe(f.x + x, f.y + z), sx = spiegel ? -1 : 1; let raub = 0;
      const raeume = U.feldbau?.[art]?.({ g, f, sx, y, welt: this, gel, muehle: mitMuehle }) || [];
      if (art === 'wiese') g.userData.schafe = B.teile.HERDE.map((o) => {
        const s = new T.Group(), kopf = this.modell('schafkopf', () => B.teile.schafKopf()), x = o.x * sx, h = y(x, o.z); s.add(this.modell('schafleib', () => B.teile.schafLeib()), kopf);
        s.position.set(x, h, o.z); s.rotation.y = o.ry * sx; s.scale.setScalar(o.s); g.add(s); raeume.push(s); return { g: s, kopf, heim: { ...o, x, y: h }, tief: o.grast ? 1 : 0, soll: o.grast ? 1 : 0, uhr: 0, naechste: 2 + Math.random() * 6, boden: y };
      });
      if (mitMuehle) {
        const m = new T.Group(), rad = this.modell('windrad', () => B.teile.windrad()), [rx, ry, rz] = U.radachse || [0, 0.44, 0.18]; rad.position.set(rx, ry, rz); m.add(this.modell('muehle', () => B.teile.muehle()), rad);
        m.position.set(0.44 * sx, y(0.44 * sx, -0.26) - 0.006, -0.26); m.rotation.y = -0.45 * sx; m.scale.setScalar(1.05); g.add(m); g.userData.rad = rad;
      }
      g.userData.wiege = (u) => gel.setze(f, { federn: u, leuchten: u < 1 ? Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u) ** 0.6 : 0 });
      g.userData.pluendere = (ja) => { // das Feld verkommt oder erholt sich allmählich, Beiwerk versinkt
        const von = raub, nach = ja ? 1 : 0; if (von === nach) return; const tu = (u) => { raub = von + (nach - von) * u; gel.setze(f, { raub }); for (const l of [...this.oefen, ...this.glutlampen]) if (l.feld === f.i) l.raub = raub; for (const o of raeume) { o.visible = raub < 0.97; o.scale.y = (o.userData.sy ??= o.scale.y) * Math.max(0.02, 1 - raub); } };
        b.gezeigt ? b.bewege({ dauer: 1400, tu, ende: () => { b.schattenNeu = true; } }) : tu(1);
      };
      return g;
    }
    hafen(b, s, t, insel) { U.hafen?.(this, b, s, t, insel); }
    /** Schornsteine und Laternen nach dem Stand der Bauten */
    haushalt(b, ecken) {
      const alt = new Map((b.kamine || []).map((k) => [k.o, k])); b.kamine = []; this.lampen = [...(this.hafenlampen || [])]; this.fackeln = [];
      for (const [o, q] of Object.entries(ecken)) {
        const e = b.t.ecken[o], stadt = q.art === 'turm', s = stadt ? 1.12 : 1.22, orte = U.kamine?.[q.art] || [stadt ? [0.147, 0.34, 0.03] : [-0.065, 0.31, -0.135]], licht = U.laternen?.[q.art] || [[0, 0.2, 0.12, stadt ? 1.2 : 0.95, 1]];
        orte.forEach(([x, y, z], i) => { const name = o + '-' + i; b.kamine.push({ o: name, x: e.x + x * s, y: H - 0.03 + y * s, z: e.y + z * s, uhr: alt.get(name)?.uhr ?? 1 + Math.random() }); });
        if (stadt) for (const [x, y, z] of U.fackeln || []) this.fackeln.push([e.x + x * s, H - 0.03 + y * s, e.y + z * s, (x * 31 + e.x * 7.7 + 9) % 1]);
        for (const [x, y, z, r, k] of licht) this.lampen.push({ x: e.x + x * s, y: H - 0.03 + y * s, z: e.y + z * s, r, f: [2.1 * k, 1.12 * k, 0.42 * k], frei: 0.03 });
      }
    }
    /** Fahnentuch als feines Netz, das der Schattierer in Wellen legt */
    tuch() {
      if (!this.tuchnetz) { const a = new Bau().mal('#ffffff', 'tuch', { durch: 0.45, tief: 0.1 }).flaeche((u, v) => [u * 0.2, -v * 0.2, 0], 16, 5, { beidseitig: false }).fertig(), p = a.attributes.position, uv = a.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 5, 1 + p.getY(i) * 5); this.tuchnetz = a; }
      return this.tuchnetz;
    }
    fahnenstoff(bild) { return U.mitBild(bild, { side: T.DoubleSide, fahne: true, schein: 0.12 }); }
    wirft(m) { m.userData.lebt = true; this.werfer.push(m); }
    platsch(x, z, g) { this.bild.see.tropfe(x, z, 0.16 * g, 0.05 * g, 0.9); }
    /** Höhe für alles, was fährt und reitet: Boden oder der Belag einer Straße */
    weghoehe(x, z) {
      let y = this.gel.hoehe(x, z); const deck = H - 0.03 + (U.deck || 0.1);
      for (const { el } of this.brett.stege.values()) { const dx = x - el.position.x, dz = z - el.position.z, c = Math.cos(el.rotation.y), s = Math.sin(el.rotation.y), l = Math.abs(dx * c - dz * s), q = Math.abs(dx * s + dz * c); if (l < 0.42 && q < 0.14) y = Math.max(y, y + (deck - y) * U.stufe(0.42, 0.3, l)); }
      return y;
    }
    /** ohne Pause weiterzeichnen, solange jemand zuschaut oder die Kamera fliegt */
    fluessig(b, lebt) { const ja = !!this.fahrt.lauf || (lebt && b.takt() < 20); this.fluss = ja ? this.fluss + 1 : 0; return ja; }
    /** vor jedem Bild, noch ehe die Modelle eingesammelt werden */
    vor(b, seit) { this.regle(seit * 1000); this.fahrt.taste(b); this.fahrt.begruesse(b); U.belebe(this, b); this.blick = this.fahrt.schritt(b, seit); }
    /** Innere Auflösung nachführen: Ziel sind mindestens 40 Bilder je Sekunde */
    regle(ms) {
      const q = (this.regler ||= { mittel: 16, n: 0, sperre: 0, hoch: -1e9, strafe: 4000, schritte: 0, umsonst: 0, lahm: 0 }), { bild } = this, jetzt = performance.now(), echt = jetzt - (q.zuletzt || jetzt);
      q.zuletzt = jetzt; if (this.fluss < 10) q.n = 0; if (this.fluss < 3 || U.guete.starr) return;
      // Kommt das Gerät auch mit weniger Auflösung nicht auf acht Bilder je Sekunde, ist Ultra dort nichts
      q.lahm = echt > 450 ? q.lahm + 8 : echt > 125 && (q.schritte > 3 || q.fest) ? q.lahm + 1 : Math.max(0, q.lahm - 2);
      if (q.lahm > 60) { q.lahm = 0; setTimeout(() => { const { ui } = globalThis.NH; ui.Brett3D.setzeGrafik('fein'); ui.meldung('Ultra ist für dieses Gerät zu viel. Weiter geht es mit „Fein“.'); }); return; }
      if (this.fluss < 10) return; q.mittel = q.n ? q.mittel + (Math.min(ms, 120) - q.mittel) * (q.schritte < 4 ? 0.14 : 0.07) : Math.min(ms, 120); if (++q.n < (q.schritte < 4 ? 22 : 50)) return;
      const setze = (s) => { bild.skala = klemme(s, 0.5, 1); q.n = 0; merk.schreib('ultraskala', +bild.skala.toFixed(2)); };
      if (q.vorher) { // Half der letzte Schritt nicht, bremsen nicht die Bildpunkte, sondern die vielen Dinge: Grün lichten, Bild wieder schärfer
        q.umsonst = q.mittel > q.vorher * 0.93 ? q.umsonst + 1 : 0; q.vorher = 0; if (q.umsonst > 1) { q.fest = true; this.lichte(0.5); setze(Math.max(bild.skala, 0.85)); return; }
      }
      if (q.mittel > 24.5 && bild.skala > 0.5) {
        if (jetzt - q.hoch < 8000) { q.strafe = Math.min(q.strafe * 2, 240000); setze(q.gut); } // war zu viel gewagt
        else if (!q.fest) { q.vorher = q.mittel; q.schritte++; setze(bild.skala * klemme(Math.sqrt(18 / q.mittel), q.schritte < 4 ? 0.7 : 0.8, 0.93)); } else return;
        q.sperre = jetzt + q.strafe;
      } else if (q.mittel < 18.2 && bild.skala < 1 && jetzt > q.sperre) { q.gut = bild.skala; q.hoch = jetzt; setze(bild.skala * 1.07); }
    }
    /** Nur einen Teil der kleinen Pflanzen zeichnen. Sie stehen gemischt in der Liste, also wird es überall gleich viel lichter */
    lichte(anteil = this.anteil) { this.anteil = anteil; if (!(anteil < 1)) return; for (const m of this.gruen) if (!m.userData.gross) for (const g of new Set([m.geometry, ...(m.userData.stufen || [])])) g.instanceCount = Math.ceil(g.attributes.ort.count * anteil); }
    /** Für das Grafikfenster: Bilder je Sekunde und innere Auflösung */
    get tempo() { return this.fluss > 40 ? { bilder: Math.round(1000 / this.regler.mittel), skala: this.bild.skala } : null; }
    /** Alles auf Ebene 0, das keinen Ultra-Stoff trägt, stammt aus den anderen Stufen und bleibt unsichtbar */
    siebe(insel) { this.stufig = []; this.gruen = []; insel.traverse((m) => { if (m.userData.stufen) this.stufig.push(m); if (m.geometry?.isInstancedBufferGeometry && m.geometry.boundingSphere && m.layers.mask === 1) this.gruen.push(m); if (m.isMesh && m.layers.mask === 1 && !m.material.userData.ultra && m !== this.bild.wasser) m.layers.set(7); }); this.werfer = this.neueWerfer; this.kartenNeu = true; this.lichte(); }
    tageszeit(uhr, n) { const fest = U.festeUhr; w.uUhr.value = uhr; this.zeit = U.beleuchte(fest ?? uhr, fest == null ? n : U.nachtUm(fest)); }
    /* ---------- ein Bild ---------- */
    zeichne(b, seit, neu) {
      const { r, bild } = this, c = r.domElement, fest = [], lebt = [], amOrt = []; bild.masse(c.width, c.height);
      for (const m of this.werfer) if (m.castShadow && m.count !== 0) (m.userData.lebt ? lebt : fest).push(m);
      for (const s of b.stapel.values()) if (s.n && s.netz.castShadow && !s.geist) { (s.lebt ? lebt : fest).push(s.netz); const { teil, lebt: zieht } = s.netz.geometry.userData; if (s.lebt && teil && !zieht) amOrt.push(s.netz); }
      // Nah am Betrachter die feine Fassung, sonst die sparsame. Beim Zurück gilt eine etwas größere Entfernung, damit nichts flackert
      const auge = b.kam.position, mass = c.height / (2 * Math.tan((b.kam.fov * Math.PI) / 360));
      for (const m of this.stufig) { const k = m.geometry.boundingSphere, d = Math.max(0.2, k.center.distanceTo(auge) - k.radius * 0.8), fein = mass / d > (m.userData.fein ? 175 : 205) * (m.userData.ab || 1); if (fein !== !!m.userData.fein) { m.userData.fein = fein; m.geometry = m.userData.stufen[fein ? 1 : 0]; } }
      for (const { n, netz } of b.stapel.values()) { // Wolle: Aus der Ferne genügt ein Teil der Locken. Sie stehen am Ende des Netzes, zufällig über den Leib verteilt
        const g = netz.geometry, { locken } = g.userData, e = netz.instanceMatrix.array; if (!n || !locken) continue; let d = 99; for (let k = 12; k < n * 16; k += 16) d = Math.min(d, Math.hypot(e[k] - auge.x, e[k + 1] - auge.y, e[k + 2] - auge.z));
        g.setDrawRange(0, g.index.count - Math.round((locken / 3) * (1 - klemme(((mass / Math.max(d - 0.2, 0.2)) * 0.015 - 1) / 5, 0.12, 1))) * 3);
      }
      const sch = bild.schatten, winkel = this.sonne.angleTo(w.uRichtung.value), gedreht = winkel > 0.005, sprung = winkel > 0.16; let wo = null;
      if (neu || sprung || !sch.lage || (gedreht && !sch.lauf)) { this.sonne.copy(w.uRichtung.value); wo = sch.blick(b.mitte.x, b.mitte.z, this.R); }
      bild.siebe = (kam, spiegel) => { if (kam) sicht.setFromProjectionMatrix(sichtMatrix.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)); for (const m of this.gruen) { m.visible = (!m.userData.scheibe || w.uInsel.value.w > 0) && (!kam || ((!spiegel || m.userData.gross) && sicht.intersectsSphere(m.geometry.boundingSphere))); if (spiegel && m.userData.stufen) m.geometry = m.userData.stufen[0]; else if (m.userData.stufen) m.geometry = m.userData.stufen[m.userData.fein ? 1 : 0]; } };
      const auto = r.autoClear; r.autoClear = false; sch.laufe(() => fest.slice(), lebt, wo, neu || sprung);
      if (neu || this.kartenNeu) this.belege(b);
      if (neu || this.kartenNeu) { bild.karten.baue([...fest.filter((m) => m !== this.gel.netz), ...amOrt], this.gel.bewuchs); /* Wachen regen sich nur auf der Stelle, ihr Schatten im Feuerschein bleibt */ this.kartenNeu = false; }
      if (w.uLampe.value > 0.001) bild.karten.leuchte(this.lampenliste(b)); r.autoClear = auto;
      this.luft.laufe(b, seit); const s = this.blick; bild.spiegel = Math.min(1, Math.max(0, ((s || b).kipp - 0.92) / 0.08)); bild.zeichne(b.szene, b.kam, { dt: seit, weit: s ? Math.max(3, Math.min(b.weit, s.ab)) : b.weit / b.k, danach: () => { b.kam.layers.mask = 1 << 5; r.render(b.szene, b.kam); } });
    }
    /** Karte der bebauten Stellen: dort wächst kein Gras durch Bohlen und Pflaster */
    belege(b) {
      const G = 512, E = this.gel.E, d = (this.belegt ||= new Uint8Array(G * G)), alt = this.belegtText, s = [...b.stege.keys()].join() + '|' + [...b.bauten].map(([k, x]) => k + x.schl).join() + this.gel.E + '|' + [...this.beete.values()].join(); if (alt === s && w.uBelegt.value) return; this.belegtText = s; d.fill(0);
      const tupfe = (x0, z0, x1, z1, q) => { const zu = (v, m) => ((v - m + E) / (2 * E)) * G - 0.5, m = b.mitte, r = ((q + 0.1) / (2 * E)) * G, ax = zu(x0, m.x), az = zu(z0, m.z), bx = zu(x1, m.x), bz = zu(z1, m.z), dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1; for (let j = Math.max(0, Math.floor(Math.min(az, bz) - r)); j <= Math.min(G - 1, Math.max(az, bz) + r); j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx) - r)); i <= Math.min(G - 1, Math.max(ax, bx) + r); i++) { const u = U.klemme(((i - ax) * dx + (j - az) * dz) / l), e = (Math.hypot(i - ax - dx * u, j - az - dz * u) * 2 * E) / G, v = 255 * U.klemme(1 - (e - q) / 0.06); if (v > d[j * G + i]) d[j * G + i] = v; } };
      for (const { el } of b.stege.values()) { const { x, z } = el.position, w2 = el.rotation.y, c = Math.cos(w2) * 0.33, q = -Math.sin(w2) * 0.33; tupfe(x - c, z - q, x + c, z + q, 0.115); }
      for (const { el, schl } of b.bauten.values()) tupfe(el.position.x, el.position.z, el.position.x, el.position.z, schl.startsWith('turm') ? 0.34 : 0.27);
      for (const [x, z] of [...this.beete.values()].flat()) tupfe(x, z, x, z, 0.1);
      if (!w.uBelegt.value) { const t = new T.DataTexture(d, G, G, T.RedFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; w.uBelegt.value = t; } w.uBelegt.value.image.data = d; w.uBelegt.value.needsUpdate = true; // nach einem Stufenwechsel ist d ein neues Feld
    }
    lampenliste(b) {
      const l = [...this.lampen, ...this.glutlampen.filter((x) => !(x.raub > 0.5)), ...[...this.leute.values()].flatMap((f) => f.licht || [])], u = w.uUhr.value; if (b.schiff) { const p = b.schiff.position; l.push({ x: p.x, z: p.z, y: 0.35, r: 1.1, f: [1.5, 0.85, 0.35], frei: 0.4 }); }
      const n = b.nebelEl; if (n?.visible) { const fl = 0.85 + 0.15 * Math.sin(u * 7.3) * Math.sin(u * 3.7 + 1); l.push({ x: n.position.x + (U.feuerstelle?.[0] || 0), z: n.position.z + (U.feuerstelle?.[1] || 0.2), y: n.position.y + 0.12, r: 1.5, f: [3.4 * fl, 1.5 * fl, 0.45 * fl], frei: 0.1 }); }
      return l;
    }
    raeume() { this.entsorge(); U.raeumePflanzen?.(); this.tuchnetz?.dispose(); this.luft?.raeume(); this.bild.raeume(); this.gel?.raeume(); this.lager.forEach((g) => { if (!g.traverse) { g.dispose(); return; } g.traverse((m) => { m.geometry?.dispose(); const bild = m.material?.uniforms?.uKarte?.value; if (bild?.isCanvasTexture) { bild.dispose(); m.material.dispose(); } }); }); this.lager.clear(); }
  }
  Object.assign(U, { oeffne: (r) => (U.welt ||= new Welt(r)), schliesse: () => { U.welt?.raeume(); U.welt = null; }, bereit: true });
})();
