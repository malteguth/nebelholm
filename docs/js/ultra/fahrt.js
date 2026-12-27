/* Nebelholm – Grafikstufe „Ultra“, Teil 13: Anflug, Kamerafahrt und Foto-Modus.
   Ein Blick beschreibt die Kamera wie das Brett es tut: Blickpunkt, Richtung, Neigung, Abstand, Öffnungswinkel.
   Gestellt wird immer die Kamera des Bretts selbst, deshalb stimmen brett.punkt() und brett.naechster() auch unterwegs. */
(() => {
  const T = globalThis.THREE, B = globalThis.NH3D, NH = globalThis.NH, U = B?.ultra;
  if (!U || !NH?.ui) return;
  const { werte: w, v3, klemme, misch, durchgang, male, ziel } = U, { h, ruhig } = NH.ui, MEER = U.MEER, TAU = Math.PI * 2, G = 256;
  const weich = (u) => { u = klemme(u); return u * u * u * (u * (u * 6 - 15) + 10); }, sanft = (u) => { u = klemme(u); return u * u * (3 - 2 * u); };
  const nachtUm = (uhr) => { const t = ((uhr % 420) + 420) % 420; return t < 220 ? 0 : t < 270 ? sanft((t - 220) / 50) : t < 370 ? 1 : 1 - sanft((t - 370) / 50); };
  /** Winkel auf dem kürzeren Weg */
  const drehe = (a, b, u) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * u; };
  /** Zwischen zwei Blicken: der Abstand wächst gleichmäßig im Verhältnis, so wirkt der Flug überall gleich schnell */
  const zwischen = (a, b, u) => ({ x: misch(a.x, b.x, u), y: misch(a.y, b.y, u), z: misch(a.z, b.z, u), dreh: drehe(a.dreh, b.dreh, u), kipp: misch(a.kipp, b.kipp, u), ab: a.ab * (b.ab / a.ab) ** u, fov: misch(a.fov, b.fov, u), linse: misch(a.linse || 0, b.linse || 0, u), scharf: misch(a.scharf || a.ab, b.scharf || b.ab, u) });

  /* ---------- Gestaltung der Tafel ---------- */
  const STIL = `.brettbox.kino{position:fixed;inset:0;z-index:70;--fuss:0px}.brettbox.kino>:not(.brett,.kinotafel){visibility:hidden!important}
    .kinotafel{position:absolute;inset:0;z-index:6;touch-action:none;cursor:grab;overflow:hidden;color:var(--papier);user-select:none;-webkit-user-select:none}.kinotafel:active{cursor:grabbing}
    .kinoblende{position:absolute;inset:0;background:#050b0e;pointer-events:none;opacity:0}
    .kinobalken{position:absolute;left:0;right:0;height:9%;background:#050b0e;pointer-events:none;transition:transform .7s ease}.kinobalken.o{top:0;transform:translateY(-101%)}.kinobalken.u{bottom:0;transform:translateY(101%)}.kinotafel.film .kinobalken{transform:none}
    .kinotitel{position:absolute;left:0;right:0;bottom:17%;text-align:center;font:700 clamp(44px,9vw,116px)/1 var(--titel);color:#fff8e6;text-shadow:0 3px 26px rgb(4 20 26/.6);pointer-events:none;opacity:0}
    .kinohilfe{position:absolute;left:50%;bottom:calc(9% + 14px);transform:translateX(-50%);padding:7px 16px;border-radius:999px;background:rgb(5 20 26/.55);font-weight:700;font-size:16px;white-space:nowrap;pointer-events:none;transition:opacity .5s}
    .fotofeld{position:absolute;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(900px,calc(100% - 20px));display:grid;gap:10px;padding:12px 18px 14px;border-radius:18px;background:rgb(8 44 52/.86);box-shadow:0 10px 40px rgb(0 0 0/.35);cursor:default;transition:opacity .25s,transform .25s}
    .kinotafel.leer .fotofeld{opacity:0;pointer-events:none;transform:translate(-50%,24px)}
    .fotoregler{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 26px}.fotofeld label{display:grid;grid-template-columns:auto 1fr;align-items:baseline;gap:0 8px;font-weight:700;font-size:16.5px}.fotofeld output{font-weight:500;text-align:right;white-space:nowrap;opacity:.9;grid-column:2;grid-row:1}.fotofeld label input{grid-column:1/-1}@media (max-width:640px){.fotoregler{grid-template-columns:minmax(0,1fr)}.fotofeld label{grid-template-columns:86px minmax(0,1fr) 104px;align-items:center}.fotofeld label input{grid-column:2;grid-row:1}.fotofeld output{grid-column:3}}
    .fotofeld input[type=range]{appearance:none;-webkit-appearance:none;width:100%;height:32px;margin:0;background:none;cursor:pointer}
    .fotofeld input::-webkit-slider-runnable-track{height:8px;border-radius:9px;background:var(--bahn,rgb(255 255 255/.28))}.fotofeld input::-moz-range-track{height:8px;border-radius:9px;background:var(--bahn,rgb(255 255 255/.28))}
    .fotofeld input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-8px;border-radius:50%;background:var(--papier);border:3px solid var(--tinte)}.fotofeld input::-moz-range-thumb{width:19px;height:19px;border-radius:50%;background:var(--papier);border:3px solid var(--tinte)}
    .brettbox.kino .kinotaste{display:none}
    .fototasten{display:flex;flex-wrap:wrap;gap:9px;margin-top:2px}.fototasten .knopf{flex:1 1 auto;min-height:44px;font-size:17px;padding:6px 14px}.fotofeld p{font-size:15px;line-height:1.3;text-align:center;opacity:.86}
    .dranzettel{position:absolute;top:calc(16px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%)}
    .fotoring{position:absolute;width:54px;height:54px;margin:-27px 0 0 -27px;border:2px solid #fff;border-radius:50%;pointer-events:none;animation:fotoring .7s ease-out forwards}@keyframes fotoring{from{transform:scale(1.5);opacity:0}35%{opacity:1}to{transform:scale(.8);opacity:0}}
    .kinotaste{position:absolute;left:6px;top:56px;z-index:4;background:rgb(10 68 80/.93);color:var(--papier)}.kinotaste svg{width:25px;height:25px}@media (min-width:1000px){.kinotaste{left:18px;top:auto;bottom:18px}}
    .fotoschau img{display:block;max-width:100%;max-height:54vh;margin:0 auto;border-radius:10px}.fotoschau .auswahltasten{margin-top:14px}`;
  const KAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H8l1.6-2.4h4.8L16 7h3.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.500z"/><circle cx="12" cy="13" r="3.600"/></svg>';
  const stil = () => { if (!document.getElementById('ultrastil')) document.head.append(h('style', { id: 'ultrastil' }, STIL)); };

  class Fahrt {
    constructor(welt) { Object.assign(this, { welt, blick: null, lauf: null, foto: null, begruesst: new WeakSet() }); stil(); }
    get laeuft() { return !!(this.lauf || this.foto); }

    /* ---------- Kamera ---------- */
    /** Die Stellung, die das Brett von sich aus einnimmt */
    spielblick(b) { return { x: b.ziel.x + b.schub.x, y: 0, z: b.ziel.z + b.schub.z, dreh: b.dreh, kipp: b.kipp, ab: b.weit / b.k, fov: 30, linse: 0 }; }
    /** Kamera des Bretts nach dem Blick richten */
    stelle(b) {
      const s = this.blick, { kam } = b, q = Math.sin(s.kipp) * s.ab; kam.position.set(s.x + Math.sin(s.dreh) * q, s.y + Math.cos(s.kipp) * s.ab, s.z + Math.cos(s.dreh) * q);
      if (s.kipp < 0.1) kam.up.set(-Math.sin(s.dreh), 0.001, -Math.cos(s.dreh)); else kam.up.set(0, 1, 0);
      kam.lookAt(s.x, s.y, s.z); kam.fov = s.fov; kam.near = klemme(s.ab * 0.1, 0.03, 0.3); kam.far = Math.max(230, s.ab * 4); kam.updateProjectionMatrix(); kam.updateMatrixWorld();
      const da = 1 - (s.ohne || 0); for (const g of [...b.zahlen.values(), ...b.schilder]) { g.rotation.y = s.dreh; const m = (g.userData.mass ??= b.schilder.includes(g) ? g.scale.x : 1.16); if (this.ohne || da < 1) { g.visible = da > 0.02; g.scale.setScalar(m * Math.max(0.02, da)); } } w.uInsel.value.w = 1 - sanft(da * 2 - 0.2); if ((da < 0.1) !== !!this.karg) this.raeume(b, da < 0.1); this.ohne = da < 1;
      const { bild } = this.welt; bild.linse = s.linse || 0; bild.schaerfe = s.scharf || s.ab;
    }
    /** Zahlen und Tafeln sind weg oder wieder da: Unter ihnen wächst dann alles weiter, Korn wirft dort auch Schatten */
    raeume(b, karg) { this.karg = karg; this.welt.kartenNeu = b.schattenNeu = true; for (const m of this.welt.gruen) if (m.userData.scheibe === 2) m.castShadow = karg; }
    /** zurück an das Brett */
    gibFrei(b) { if (this.ohne) { for (const g of [...b.zahlen.values(), ...b.schilder]) { g.visible = true; g.scale.setScalar(g.userData.mass || 1); } this.ohne = false; w.uInsel.value.w = 0; this.raeume(b, false); } this.blick = null; U.festeUhr = null; b.kam.fov = 30; this.welt.bild.linse = 0; b.ansicht({}); b.nacht = null; b.tageszeit(b.meer.uhr); b.male(); }
    /** jedes Bild einmal, noch bevor gezeichnet wird */
    schritt(b, dt) {
      const l = this.lauf;
      if (l) {
        l.t += dt; while (l.t >= l.folge[l.i].dauer && l.i < l.folge.length - 1) { l.t -= l.folge[l.i].dauer; l.i++; }
        const s = l.folge[l.i], u = klemme(l.t / s.dauer); this.blick = s.tu(u, l.t); if (s.uhr) U.festeUhr = misch(s.uhr[0], s.uhr[1], u);
        if (this.blende) this.blende.style.opacity = Math.max(s.auf ? 1 - sanft(l.t / s.auf) : 0, s.zu ? sanft((l.t - s.dauer + s.zu) / s.zu) : 0);
        if (this.titel) this.titel.style.opacity = s.titel ? sanft((l.t - 0.9) / 1.4) * (1 - sanft((l.t - s.dauer + 1.5) / 1.1)) : 0;
        if (u >= 1 && l.i === l.folge.length - 1) { this.lauf = null; l.ende(); if (!this.blick) return null; }
      } else if (this.foto) this.fotoschritt(b, dt);
      if (!this.blick) return null;
      if (U.festeUhr != null) this.welt.tageszeit(b.meer.uhr, 0); this.stelle(b); return this.blick;
    }

    /* ---------- Freie Bahn finden ---------- */
    /** Höhe aller Dinge von oben, aus der Karte des Bildaufbaus gelesen */
    lies() {
      const { karten } = this.welt.bild, { r } = this.welt, n = karten.a.width, roh = new Uint8Array(n * n * 4), k = (this.karte = new Float32Array(G * G).fill(MEER)), q = G / n;
      // auf zwei Bytes verteilt lesen, das kann jede Grafikkarte
      const acht = ziel(n, n, { type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), d = durchgang('uniform sampler2D uAlt; out vec4 a; void main() { float h = clamp(texelFetch(uAlt, ivec2(gl_FragCoord.xy), 0).r * .25 + .25, 0., .9999) * 255.; a = vec4(floor(h) / 255., fract(h), 0., 1.); }', { uAlt: { value: karten.a.texture } });
      male(r, d, acht); r.readRenderTargetPixels(acht, 0, 0, n, n, roh); r.setRenderTarget(null); acht.dispose(); d.dispose();
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = (j * n + i) * 4, v = ((roh[e] + roh[e + 1] / 255) / 255 - 0.25) * 4, o = Math.floor(j * q) * G + Math.floor(i * q); if (v > k[o]) k[o] = v; }
    }
    hoch(x, z) { const i = w.uInsel.value, a = Math.floor(((x - i.x) / (2 * i.z) + 0.5) * G), c = Math.floor(((z - i.y) / (2 * i.z) + 0.5) * G); return this.karte && a >= 0 && c >= 0 && a < G && c < G ? this.karte[c * G + a] : MEER; }
    /** Einstellung auf einem Bogen um ein Ziel. um: Ziel, r: Abstand am Boden, h: Höhe der Kamera, bogen: Weg in Bogenmaß,
        licht: gewünschter Winkel zur Sonne (1 = Sonne im Rücken, -1 = Gegenlicht), innen: wie gern die Insel im Hintergrund steht,
        gesicht: wohin das Tier schaut, damit man es nicht von hinten sieht, andere: Tiere, die nicht davor stehen sollen,
        vorn: wie tief unter dem Ziel der Vordergrund noch frei sein soll */
    bogen({ um, r, h: hh, bogen = 0.4, licht = -0.2, innen = 0.35, von, weite = TAU, gesicht, andere = [], vorn = 0, fov = [30, 30], linse = 0, scharf = 0, uhr, dauer, ruhigAus, ...mehr }) {
      const [tx, ty, tz] = um(), sonne = (U.stunde(uhr[0]).a * Math.PI) / 180, m = w.uInsel.value, aussen = Math.atan2(tx - m.x, tz - m.y); let best = -1e9, a0 = 0, a1 = 0; if (von === 'aussen') von = aussen;
      for (let i = 0; i < 36; i++) for (const sinn of [-1, 1]) {
        const a = (von ?? 0) + weite * ((i + 0.5) / 36 - 0.5) - (sinn * bogen) / 2, d = sinn * bogen; let wert = -Math.abs(Math.cos(a + d / 2 - sonne) - licht) * 0.8 + Math.cos(a + d / 2 - aussen) * innen; if (gesicht != null) wert -= Math.max(0, 0.35 - Math.cos(a + d / 2 - gesicht)) * 1.6;
        for (let j = 0; j <= 8; j++) {
          const u = j / 8, R = misch(r[0], r[1], u), Y = misch(hh[0], hh[1], u), X = tx + Math.sin(a + d * u) * R, Z = tz + Math.cos(a + d * u) * R, frei = Y - this.hoch(X, Z); if (frei < 0.09) wert -= 1.2 + (0.09 - frei) * 6;
          for (let k = 1; k < 12; k++) { const t = (k / 12) * 0.82, da = this.hoch(misch(X, tx, t), misch(Z, tz, t)); if (misch(Y, ty, t) < da) wert -= t < 0.3 ? 0.3 : 0.12; else if (t < 0.6 && misch(Y, ty - vorn, t) < da) wert -= 0.1; }
          for (const [ox, oz] of andere) { const vx = tx - X, vz = tz - Z, t = klemme(((ox - X) * vx + (oz - Z) * vz) / (vx * vx + vz * vz)); if (t < 0.95 && Math.hypot(ox - X - vx * t, oz - Z - vz * t) < 0.22) wert -= 0.5; }
        }
        if (wert > best) { best = wert; a0 = a; a1 = a + d; }
      }
      return { ...mehr, uhr, dauer, wert: best, tu: (u) => { const e = ruhigAus ? 1 - (1 - u) ** 2 : u, [x, y, z] = um(), R = misch(r[0], r[1], e), Y = misch(hh[0], hh[1], e) - y; return { x, y, z, dreh: misch(a0, a1, e), kipp: Math.atan2(R, Y), ab: Math.hypot(R, Y), scharf: Math.hypot(R, Y) - scharf, fov: misch(fov[0], fov[1], e), linse, ohne: 1 }; } };
    }

    /* ---------- Anflug und Kamerafahrt ---------- */
    /** Beim ersten Bild einer Partie: tief über dem Meer der Insel entgegen, die Sonne geht dabei auf */
    begruesse(b) {
      if (this.begruesst.has(b) || !U.guete.anflug) return; this.begruesst.add(b); if (ruhig() || !NH.ui.Brett3D.bewegt() || document.hidden) return;
      const nach = this.spielblick(b), uhr = b.meer.uhr, von = { ...nach, y: 0.35, dreh: nach.dreh + 0.85, kipp: 1.475, ab: nach.ab * 0.8, fov: 40, linse: 0 }, stopp = (ev) => { if (ev.type === 'pointerdown' && this.lauf === l) { ev.stopImmediatePropagation(); ev.preventDefault(); } if (this.lauf === l) { this.lauf = null; l.ende(); } };
      const l = (this.lauf = { i: 0, t: 0, folge: [{ dauer: 5.2, uhr: [uhr - 30, uhr], tu: (u) => zwischen(von, this.spielblick(b), weich(u)) }], ende: () => { removeEventListener('keydown', stopp, true); b.el.removeEventListener('pointerdown', stopp, true); b.el.removeEventListener('wheel', stopp, true); this.gibFrei(b); } });
      b.el.addEventListener('pointerdown', stopp, true); b.el.addEventListener('wheel', stopp, { capture: true, passive: true }); addEventListener('keydown', stopp, true);
    }
    /** Orte auf der Insel, die einen Besuch wert sind */
    orte(b) {
      const { welt } = this, m = w.uInsel.value, r = Math.random, feld = (art) => welt.land.filter((f) => welt.art(f.i) === art), eins = (l) => l[Math.floor(r() * l.length)], y = (x, z) => welt.gel.hoehe(x, z);
      const auf = (f, name) => { const o = f && U.ortImFeld?.(welt.art(f.i), name); if (!o) return null; const x = f.x + o[0] * (welt.spiegel(f.i) ? -1 : 1), z = f.y + o[1]; return [x, y(x, z), z]; };
      const bauten = [...b.bauten.values()], istStadt = (x) => x.schl.startsWith('turm'), stadt = eins(bauten.filter(istStadt)), dorf = eins(bauten.filter((x) => !istStadt(x))), rad = b.landschaft && [...b.landschaft.values()].find((g) => g.userData.rad)?.userData.rad;
      return { m, eins, feld, auf, stadt, dorf, rad, hafen: eins(welt.haefen || []) };
    }
    /** Rundflug durch einen ganzen Tag, jede Partie und jeder Aufruf etwas anders */
    drehbuch(b) {
      this.lies(); const o = this.orte(b), { m } = o, l = [], p = v3(), mitte = Math.max(b.halb.x, b.halb.z), welt = (g, dy = 0) => () => { g.getWorldPosition(p); return [p.x, p.y + dy, p.z]; }, fest = (q, dy) => () => [q[0], q[1] + dy, q[2]];
      const s = b.schiff; l.push(this.bogen({ um: () => [s.position.x, 0.24, s.position.z], von: 'aussen', weite: 1.7, innen: 1.2, licht: -0.6, r: [2.65, 2.05], h: [0.16, 0.42], bogen: 0.5, fov: [38, 34], uhr: [389, 398], dauer: 8.5, auf: 1.4, zu: 0.45, titel: true }));
      if (o.hafen) { const q = o.hafen, y = 0.2; l.push(this.bogen({ um: () => [q.x - q.dx * 0.3, y, q.z - q.dz * 0.3], von: 'aussen', weite: 2.2, innen: 0.9, r: [1.75, 1.3], h: [0.3, 0.44], bogen: 0.7, fov: [34, 34], uhr: [408, 414], dauer: 5.6, auf: 0.4, zu: 0.4 })); }
      // eins der drei Tiere, die sich am freiesten zeigen
      const tiere = (b.schafe || []).map(({ g }) => { const [x, , z] = welt(g)(); return { g, x, z }; }), freie = tiere.map(({ g }) => this.bogen({ um: welt(g, 0.13), gesicht: g.rotation.y, andere: tiere.filter((t) => t.g !== g).map((t) => [t.x, t.z]), r: [1.3, 1.05], h: [0.5, 0.42], scharf: 0.06, bogen: 0.75, licht: -0.45, fov: [30, 30], linse: 0.013, uhr: [18, 24], dauer: 5.8, auf: 0.4, zu: 0.4 }));
      if (freie.length) l.push(o.eins(freie.sort((a, b) => b.wert - a.wert).slice(0, 3)));
      const hain = o.eins(o.feld('hain')), hirsch = o.auf(hain, 'hirsch'); if (hirsch) l.push(this.bogen({ um: fest(hirsch, 0.165), gesicht: this.welt.spiegel(hain.i) ? 0.55 : -0.55, r: [1.05, 0.88], h: [0.44, 0.37], scharf: 0.15, bogen: 0.8, licht: -0.5, fov: [32, 30], linse: 0.015, uhr: [60, 66], dauer: 5.8, auf: 0.4, zu: 0.4 }));
      if (o.rad) l.push(this.bogen({ um: welt(o.rad, -0.08), r: [1.5, 1.15], h: [0.48, 0.6], scharf: 0.1, bogen: 0.7, licht: -0.3, fov: [34, 34], linse: 0.009, uhr: [206, 216], dauer: 6, auf: 0.4, zu: 0.4 }));
      const ort = o.stadt || o.dorf; if (ort) l.push(this.bogen({ um: () => [ort.el.position.x, ort.el.position.y + (o.stadt ? 0.27 : 0.12), ort.el.position.z], r: o.stadt ? [1.9, 1.52] : [1.35, 1.05], h: o.stadt ? [0.86, 0.64] : [0.72, 0.52], scharf: 0.16, bogen: 0.85, licht: -0.15, fov: [34, 32], linse: 0.007, uhr: [238, 250], dauer: 7, auf: 0.4, zu: 0.4 }));
      const n = b.nebelEl; if (n) l.push(this.bogen({ um: () => [n.position.x + 0.03, n.position.y + 0.21, n.position.z + 0.1], r: [1.75, 1.35], h: [0.62, 0.48], von: 0.15, weite: 1.5, innen: 0, scharf: 0.12, bogen: 0.7, licht: 0, fov: [34, 32], linse: 0.012, uhr: [288, 294], dauer: 7, auf: 0.4, zu: 0.4 }));
      if (o.dorf && o.stadt) l.push(this.bogen({ um: () => [o.dorf.el.position.x, o.dorf.el.position.y + 0.12, o.dorf.el.position.z], r: [1.3, 1.0], h: [0.58, 0.48], vorn: 0.16, scharf: 0.14, bogen: 0.7, fov: [33, 31], linse: 0.008, uhr: [318, 324], dauer: 5.6, auf: 0.4, zu: 0.4 }));
      const nach = this.spielblick(b), a = nach.dreh + 0.9; l.push({ dauer: 9.5, uhr: [352, 420], auf: 0.6, tu: (u) => zwischen({ ...nach, x: m.x, z: m.y, y: 0.25, dreh: a, kipp: 1.36, ab: mitte * 1.55, fov: 42, linse: 0 }, nach, weich(u)) });
      const heim = l[l.length - 1], tu = heim.tu; heim.tu = (u) => ({ ...tu(u), ohne: 1 - sanft((u - 0.72) / 0.2) }); // Zahlen und Tafeln wachsen erst am Ende wieder empor
      return l;
    }
    /** Kamerafahrt über den ganzen Schirm. Jeder Druck beendet sie */
    fahre(b) {
      if (ruhig()) return; const mitFoto = !!this.foto; if (this.foto) this.schliesseFoto(b, true); else this.oeffne(b);
      const { tafel } = this, zu = () => { this.lauf = null; tafel.classList.remove('film'); removeEventListener('keydown', taste, true); tafel.onpointerdown = null; hilfe.remove(); this.blende.style.opacity = this.titel.style.opacity = 0; if (mitFoto) this.fotografiere(b); else { this.schliesse(b); this.gibFrei(b); } };
      const taste = (ev) => { if (!tafel.isConnected) { removeEventListener('keydown', taste, true); return; } if (ev.key === 'Tab' || ev.metaKey || ev.ctrlKey || ev.altKey) return; ev.preventDefault(); ev.stopPropagation(); zu(); }, hilfe = h('div.kinohilfe', null, 'Tippen beendet die Fahrt'); tafel.append(hilfe); setTimeout(() => { hilfe.style.opacity = 0; }, 3200);
      tafel.classList.add('film'); tafel.onpointerdown = zu; addEventListener('keydown', taste, true); this.blende.style.opacity = 1;
      // erst nach dem Umbau auf den ganzen Schirm losfliegen
      setTimeout(() => { if (!tafel.isConnected || !tafel.classList.contains('film')) return; this.lauf = { i: 0, t: 0, folge: this.drehbuch(b), ende: zu }; b.male(); }, 420);
    }

    /* ---------- Tafel über dem ganzen Schirm ---------- */
    oeffne(b) {
      const kasten = b.el.parentElement; this.kasten = kasten; kasten.classList.add('kino'); this.blende = h('div.kinoblende'); this.titel = h('div.kinotitel', { 'aria-hidden': 'true' }, 'Nebelholm');
      kasten.append((this.tafel = h('div.kinotafel', null, h('div.kinobalken.o'), h('div.kinobalken.u'), this.titel, this.blende)));
      // Wer unterwegs an die Reihe kommt, erfährt es
      const spiel = kasten.closest('.spiel'); let dran = spiel?.classList.contains('amzug'); this.waechter = spiel && new MutationObserver(() => { const an = spiel.classList.contains('amzug'); if (an && !dran && this.tafel) this.tafel.append(h('button.knopf.hell.dranzettel', { type: 'button', onpointerdown: (ev) => ev.stopPropagation(), onclick: () => this.verlasse(b) }, 'Du bist dran, zurück zum Spiel')); if (!an) this.tafel?.querySelectorAll('.dranzettel').forEach((x) => x.remove()); dran = an; }); this.waechter?.observe(spiel, { attributes: true, attributeFilter: ['class'] });
    }
    schliesse() { this.waechter?.disconnect(); this.kasten?.classList.remove('kino'); this.tafel?.remove(); this.tafel = this.blende = this.titel = null; }
    /** alles beenden und zum Spiel zurück */
    verlasse(b) { if (this.lauf) { this.lauf.ende(); } if (this.foto) this.schliesseFoto(b); if (this.tafel) { this.schliesse(); this.gibFrei(b); } }

    /* ---------- Foto-Modus ---------- */
    fotografiere(b) {
      if (!this.tafel) this.oeffne(b); this.lies(); const { tafel } = this, s = this.blick || { ...this.spielblick(b), fov: 34 };
      const f = (this.foto = { b, soll: { ...s, y: 0.08, linse: 0 }, ist: { ...s }, blende: 0, scharf: null, finger: new Map(), uhr: this.fotouhr ?? b.meer.uhr % 420 }); f.soll.kipp = klemme(f.soll.kipp, 0.05, 1.5); U.festeUhr = f.uhr;
      // Morgen- und Abendlicht wechseln schnell und bekommen auf dem Regler deshalb mehr Platz
      const STELLEN = [[0, 378], [14, 400], [24, 420], [45, 530], [60, 625], [70, 658], [78, 674], [84, 684], [90, 702], [100, 760]], folge = (l, v, a, z) => { const i = Math.max(1, l.findIndex((x) => x[a] >= v)), p = l[i - 1], q = l[i]; return misch(p[z], q[z], klemme((v - p[a]) / (q[a] - p[a]))); };
      const NAMEN = [[10, 'Sonnenaufgang'], [26, 'Morgen'], [40, 'Vormittag'], [52, 'Mittag'], [66, 'Nachmittag'], [79, 'Abend'], [89, 'Dämmerung'], [101, 'Nacht']], zuUhr = (v) => folge(STELLEN, v, 0, 1), ausUhr = (u) => folge(STELLEN, Math.min(760, 378 + ((((u - 378) % 420) + 420) % 420)), 1, 0), name = (v) => NAMEN.find(([bis]) => v < bis)[1];
      const regler = (text, von, bis, wert, sag, tu, bahn) => { const aus = h('output', null, sag(wert)); return h('label', null, h('span', null, text), h('input', { type: 'range', min: von, max: bis, step: 'any', value: wert, 'aria-label': text, style: bahn && { '--bahn': bahn }, oninput: (ev) => { const v = +ev.target.value; aus.textContent = sag(v); tu(v); b.male(); } }), aus); };
      this.feld = h('div.fotofeld', { onpointerdown: (ev) => ev.stopPropagation(), onwheel: (ev) => ev.stopPropagation() }, h('div.fotoregler', null,
        regler('Tageszeit', 0, 100, ausUhr(f.uhr), name, (v) => { this.fotouhr = U.festeUhr = f.uhr = zuUhr(v); }, 'linear-gradient(90deg,#d98a7a,#eab890 12%,#9fcbe8 24%,#5fb4e6 45%,#8dc6e6 62%,#f0a24a 72%,#d9653a 80%,#5a3f78 86%,#16264a 92%,#0e1730)'),
        regler('Unschärfe', 0, 100, 0, (v) => (v < 1 ? 'aus' : v < 34 ? 'leicht' : v < 67 ? 'mittel' : 'stark'), (v) => { f.blende = (v / 100) * 0.034; }),
        regler('Bildwinkel', 12, 70, f.soll.fov, (v) => (v < 22 ? 'nah' : v < 40 ? 'normal' : 'weit'), (v) => { const alt = Math.tan((f.soll.fov * Math.PI) / 360); f.soll.fov = v; f.soll.ab = klemme((f.soll.ab * alt) / Math.tan((v * Math.PI) / 360), 0.35, 30); })),
        h('div.fototasten', null, !ruhig() && h('button.knopf.hell', { type: 'button', onclick: () => this.fahre(b) }, 'Kamerafahrt'), h('button.knopf.hell', { type: 'button', onclick: () => this.knipse(b) }, 'Bild speichern'), h('button.knopf.hell', { type: 'button', onclick: () => tafel.classList.add('leer') }, 'Ausblenden'), h('button.knopf.rot', { type: 'button', onclick: () => this.verlasse(b) }, 'Fertig')),
        h('p', null, matchMedia('(pointer: coarse)').matches ? 'Ein Finger dreht, zwei Finger schieben und zoomen, Tippen stellt scharf.' : 'Ziehen dreht, rechte Maustaste schiebt, Mausrad zoomt, Klicken stellt scharf.'));
      tafel.append(this.feld); this.verbinde(b, tafel, f); b.male();
    }
    schliesseFoto(b, weiter) { const f = this.foto; if (!f) return; this.foto = null; f.loese(); this.feld.remove(); this.tafel.classList.remove('leer'); if (!weiter) { this.schliesse(); this.gibFrei(b); } }
    verbinde(b, tafel, f) {
      const s = f.soll, { finger } = f, ac = new AbortController(), an = (was, tu, o) => tafel.addEventListener(was, tu, { signal: ac.signal, ...o }); let start = null, zwei = null; f.loese = () => ac.abort();
      const schiebe = (dx, dy) => { const q = (2 * s.ab * Math.tan((s.fov * Math.PI) / 360)) / b.el.clientHeight, a = -dx * q, c = (-dy * q) / Math.max(0.35, Math.cos(s.kipp)), C = Math.cos(s.dreh), S = Math.sin(s.dreh), m = w.uInsel.value, R = m.z + 1; s.x = klemme(s.x + a * C + c * S, m.x - R, m.x + R); s.z = klemme(s.z - a * S + c * C, m.y - R, m.y + R); f.scharf = null; };
      const naeher = (k) => { s.ab = klemme(s.ab * k, 0.35, 30); };
      an('contextmenu', (ev) => ev.preventDefault());
      an('pointerdown', (ev) => { if (tafel.classList.contains('leer')) { tafel.classList.remove('leer'); return; } tafel.setPointerCapture?.(ev.pointerId); finger.set(ev.pointerId, [ev.clientX, ev.clientY]); start = finger.size === 1 ? { x: ev.clientX, y: ev.clientY, rechts: ev.button === 2, weg: 0 } : null; if (finger.size === 2) { const [p, q] = [...finger.values()]; zwei = { d: Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 }; } });
      an('pointermove', (ev) => {
        const alt = finger.get(ev.pointerId); if (!alt) return; finger.set(ev.pointerId, [ev.clientX, ev.clientY]); const dx = ev.clientX - alt[0], dy = ev.clientY - alt[1];
        if (finger.size === 2 && zwei) { const [p, q] = [...finger.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; naeher(zwei.d / d); schiebe(x - zwei.x, y - zwei.y); zwei = { d, x, y }; }
        else if (start) { start.weg += Math.abs(dx) + Math.abs(dy); if (start.weg < 7) return; if (start.rechts || ev.shiftKey) schiebe(dx, dy); else { s.dreh -= dx * 0.0055; s.kipp = klemme(s.kipp - dy * 0.0045, 0.05, 1.53); } }
        b.male();
      });
      const los = (ev) => { if (!finger.delete(ev.pointerId)) return; if (ev.type === 'pointerup' && start && start.weg < 7 && !start.rechts) this.stelleScharf(b, f, ev.clientX, ev.clientY); start = null; zwei = null; };
      an('pointerup', los); an('pointercancel', los); an('wheel', (ev) => { ev.preventDefault(); naeher(Math.exp(ev.deltaY * 0.0013)); b.male(); }, { passive: false });
      addEventListener('keydown', (ev) => { if (document.querySelector('dialog[open]')) return; if (ev.key === 'Escape') { ev.preventDefault(); this.verlasse(b); } if (ev.key === 'h' && tafel.contains(this.feld)) tafel.classList.toggle('leer'); }, { signal: ac.signal });
    }
    fotoschritt(b, dt) {
      const { soll: s, ist: i } = this.foto, f = this.foto, k = 1 - Math.exp(-dt * 11), g = this.welt.gel; s.y = Math.max(MEER, g.hoehe(s.x, s.z)) + 0.1;
      for (const n of ['x', 'y', 'z', 'dreh', 'kipp', 'fov']) i[n] = misch(i[n], s[n], k); i.ab *= (s.ab / i.ab) ** k;
      // nicht in Hügel, Bäume und Häuser hinein
      for (let n = 0; n < 24; n++) { const q = Math.sin(i.kipp) * i.ab, y = i.y + Math.cos(i.kipp) * i.ab; if (y > this.hoch(i.x + Math.sin(i.dreh) * q, i.z + Math.cos(i.dreh) * q) + 0.045 || i.kipp < 0.2) break; i.kipp -= 0.02; }
      i.linse = misch(i.linse || 0, f.blende, k); const p = f.scharf, q = Math.sin(i.kipp); // Schärfe bleibt am angetippten Ort, auch wenn sich die Kamera bewegt
      const soll = p ? Math.max(0.1, i.ab + (i.x - p.x) * Math.sin(i.dreh) * q + (i.y - p.y) * Math.cos(i.kipp) + (i.z - p.z) * Math.cos(i.dreh) * q) : i.ab; i.scharf = misch(i.scharf || soll, soll, k); this.blick = i;
    }
    /** Angetippten Ort im Tiefenbild nachschlagen */
    stelleScharf(b, f, cx, cy) {
      const { r, bild } = this.welt, k = b.el.getBoundingClientRect(), x = (cx - k.left) / k.width, y = 1 - (cy - k.top) / k.height, eins = (this.eins ||= ziel(1, 1, { type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter })), m = (this.messer ||= durchgang('uniform sampler2D uTiefe; uniform vec2 uOrt; out vec4 a; void main() { float d = textureLod(uTiefe, uOrt, 0.).r; vec4 e = fract(d * vec4(1., 255., 65025., 16581375.)); a = d >= 1. ? vec4(1.) : e - e.yzww * vec4(vec3(1. / 255.), 0.); }', { uTiefe: bild.uTiefe, uOrt: { value: new T.Vector2() } })), aus = new Uint8Array(4);
      m.uniforms.uTiefe = bild.uTiefe; m.uniforms.uOrt.value.set(x, y); male(r, m, eins); r.readRenderTargetPixels(eins, 0, 0, 1, 1, aus); r.setRenderTarget(null);
      const tiefe = (aus[0] + (aus[1] + (aus[2] + aus[3] / 255) / 255) / 255) / 255, p = v3(x * 2 - 1, y * 2 - 1, tiefe * 2 - 1).unproject(b.kam); if (tiefe >= 1 || p.y < MEER) { const d = p.clone().sub(b.kam.position), t = (MEER - b.kam.position.y) / d.y; if (t > 0) p.copy(b.kam.position).addScaledVector(d, t); }
      f.scharf = p; const ring = h('div.fotoring', { style: { left: cx - k.left + 'px', top: cy - k.top + 'px' } }); this.tafel.append(ring); setTimeout(() => ring.remove(), 750); b.male();
    }
    /** Ein Bild größer als der Schirm zeichnen und als Datei anbieten */
    async knipse(b) {
      const { r, bild } = this.welt, c = r.domElement, dichte = r.getPixelRatio(), B0 = c.width, H0 = c.height, f = Math.max(1, Math.min(3840 / Math.max(B0, H0), Math.sqrt((U.guete.foto || (matchMedia('(pointer: coarse)').matches ? 3.2e6 : 7e6)) / (B0 * H0)))), skala = bild.skala; let datei;
      try { r.setPixelRatio(1); r.setSize(Math.round(B0 * f), Math.round(H0 * f), false); bild.skala = 1; b.sammle(); this.welt.zeichne(b, 0, false); datei = await new Promise((ja) => c.toBlob(ja, 'image/jpeg', 0.95)); } finally { bild.skala = skala; r.setPixelRatio(dichte); r.setSize(B0 / dichte, H0 / dichte, false); b.male(); }
      if (!datei) { NH.ui.meldung('Das Bild ließ sich nicht erzeugen.'); return; }
      const ort = URL.createObjectURL(datei), name = 'nebelholm-' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-') + '.jpg', d = new File([datei], name, { type: 'image/jpeg' }), teilbar = navigator.canShare?.({ files: [d] });
      NH.ui.blatt({ titel: 'Dein Bild', klasse: 'fotoschau', beimSchliessen: () => setTimeout(() => URL.revokeObjectURL(ort), 4000), inhalt: h('div.fotoschau', null, h('img', { src: ort, alt: 'Aufnahme der Insel' }), h('div.auswahltasten', null, h('a.knopf.rot', { href: ort, download: name }, 'Speichern'), teilbar && h('button.knopf.hell', { type: 'button', onclick: () => navigator.share({ files: [d], title: 'Nebelholm' }).catch(() => {}) }, 'Teilen'))) });
    }
    /** Zusatz im Grafikfenster */
    menue(b, zu) {
      const t = this.welt.tempo, tue = (n) => () => { zu(); this[n](b); };
      return h('div.menueliste', { style: { marginTop: '14px' } }, !ruhig() && h('button', { type: 'button', onclick: tue('fahre') }, h('b', null, 'Kamerafahrt ansehen')), h('button', { type: 'button', onclick: tue('fotografiere') }, h('b', null, 'Foto-Modus öffnen')), t && h('p.leise', null, `Zurzeit ${t.bilder} Bilder je Sekunde bei ${Math.round(t.skala * 100)} % innerer Auflösung.`));
    }
    /** Kleine Kamerataste auf dem Brett, nur in dieser Stufe */
    taste(b) { if (!b.el.querySelector('.kinotaste')) b.el.append(h('button.rund.kinotaste', { type: 'button', 'aria-label': 'Foto-Modus und Kamerafahrt', title: 'Foto-Modus und Kamerafahrt', html: KAMERA, onpointerdown: (ev) => ev.stopPropagation(), onpointerup: (ev) => ev.stopPropagation(), onclick: () => { if (!this.lauf) this.fotografiere(b); } })); }
  }
  Object.assign(U, { Fahrt, nachtUm });
  U.guete.anflug ??= true;
})();
