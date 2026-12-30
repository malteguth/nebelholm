/* Nebelholm, Computergegner

   NH.bot.zug(s, p, {stufe, ungeduldig})  nächste Aktion für p, oder null, solange Antworten auf das eigene Angebot fehlen
   NH.bot.antwort(s, p, {stufe})          true oder false auf das offene Angebot

   Der Bot liest nur NH.sicht(s, p) und merkt sich nichts zwischen zwei Aufrufen. Auch seine Laune
   kommt aus öffentlichen Zahlen des Spielstands, damit sich jede Partie genau wiederholen lässt.

   Grundidee: Jedes Bauziel ist ein Plan mit Kosten und einem Wert in Siegpunkten (eigene Punkte plus der
   Ertrag, den der Bau bis zum Spielende noch bringt). Eine Hand ist so viel wert wie der beste Plan, den sie
   ermöglicht, abzüglich der Wartezeit. An diesem einen Maß hängen Bauen, Tauschen, Abgeben und Handeln. */
(function () {
  'use strict';

  const NH = globalThis.NH;
  const R = NH.ROHSTOFFE;
  const A = R.length;
  const NIE = 99;                                            // so viele Würfe gelten als unerreichbar

  /* ===== Spielstärken ===== */

  const STUFEN = {
    gemuetlich: {
      name: 'Gemütlich',
      weitblick: false,       // Gründung und Nebel ohne tiefere Bewertung
      laune: 0.45,            // so stark schwanken die Bewertungen von Zug zu Zug
      wuerfeJePunkt: 4,       // wie weit der Ertrag eines Baus vorausgedacht wird
      wegMax: 2,              // so viele Stege plant der Bot höchstens bis zum nächsten Bauplatz
      angebote: 1,            // höchstens so viele Handelsangebote je Zug
      fragelust: 0.35,        // Anteil der Angebote, vor denen er erst herumfragt
      angebotslust: 0.2,      // Anteil der Züge, in denen er überhaupt eines macht
      kartenlust: 0.5,        // Anteil der Züge, in denen er eine Logbuchkarte ausspielt
    },
    clever: {
      name: 'Clever',
      weitblick: true,
      laune: 0,
      wuerfeJePunkt: 8,
      wegMax: 3,
      angebote: 2,
      fragelust: 0.5,
      angebotslust: 0.8,
      kartenlust: 1,
    },
  };

  /* ===== Rechnen mit Karten =====
     Hände, Kosten und Erträge als Listen in der Reihenfolge von NH.ROHSTOFFE */

  const liste = karten => R.map(r => karten[r] || 0);
  const summe = h => h[0] + h[1] + h[2] + h[3] + h[4];
  const plus = (a, b, f = 1) => a.map((x, i) => x + b[i] * f);
  const einer = i => R.map((_, j) => (i === j ? 1 : 0));
  const reicht = (h, kosten) => h.every((x, i) => x >= kosten[i]);
  const klemme = (x, von, bis) => Math.max(von, Math.min(bis, x));

  const chance = zahl => (zahl ? (6 - Math.abs(7 - zahl)) / 36 : 0);
  const ertragVon = bau => (NH.BAUTEN[bau.art] ? NH.BAUTEN[bau.art].ertrag : 0);

  /** Geschätzte Zahl der Würfe, bis die Kosten bezahlbar sind, Tauschen im Kontor eingerechnet. 0 = sofort. */
  function wartezeit(h, kosten, ertrag, kurse) {
    let fehlt = 0, tausch = 0;
    for (let i = 0; i < A; i++) {
      const d = h[i] - kosten[i];
      if (d < 0) fehlt -= d; else tausch += Math.floor(d / kurse[i]);
    }
    if (fehlt <= tausch) return 0;

    const reichtNach = t => {
      let luecke = 0;
      for (let i = 0; i < A; i++) {
        const d = h[i] + ertrag[i] * t - kosten[i];
        if (d < 0) luecke -= d;
        else {
          const ueber = d - 0.3 * (kurse[i] - 1);            // angefangene Tauschpakete nützen nur zum Teil
          if (ueber > 0) luecke -= ueber / kurse[i];
        }
      }
      return luecke <= 0;
    };
    let unten = 0, oben = NIE;
    if (!reichtNach(oben)) return NIE;
    for (let runde = 0; runde < 10; runde++) {
      const mitte = (unten + oben) / 2;
      if (reichtNach(mitte)) oben = mitte; else unten = mitte;
    }
    return Math.max(1, oben);
  }

  /* ===== Lage ===== */

  /** Alles, was der Bot über die Partie weiß, einmal je Aufruf zusammengetragen. */
  function lage(s, p, stufe) {
    const v = NH.sicht(s, p);
    const st = typeof stufe === 'object' && stufe ? stufe : STUFEN[stufe] || STUFEN.clever;
    const L = { v, p, st, topo: NH.topo(v.karte), m: NH.moeglich(v, p), ich: v.spieler[p] };
    const insel = v.karte.felder.map(f => (f.zahl || 0) * 31 + f.land.charCodeAt(0));
    L.wuerfel = pseudozufall(...insel, p, v.zug, v.logNr, v.angebotNr || 0);
    // Launen gelten einen ganzen Zug lang, sonst würde der Bot mitten im Zug grundlos umschwenken
    L.laune = (...worauf) => pseudozufall(...insel, p, v.zug, ...worauf)();
    L.hand = liste(L.ich.hand);
    L.kurse = R.map(r => L.m.kurse[r]);
    L.kosten = {};
    for (const was of ['steg', 'huette', 'turm', 'logbuch']) L.kosten[was] = liste(NH.kosten(v, p, was));
    L.ziel = NH.ziel(v, p);
    L.punkte = v.spieler.map((_, q) => NH.punkte(v, q).gesamt);
    L.gegner = v.spieler.map((_, q) => q).filter(q => q !== p);
    landkarte(L);
    gefahren(L);
    return L;
  }

  /** Kleiner Pseudozufall aus öffentlichen Zahlen. Gleiche Lage, gleiche Entscheidung. */
  function pseudozufall(...zahlen) {
    let x = 0x9E3779B9;
    for (const n of zahlen) {
      x = Math.imul((x ^ n) ^ (x >>> 15), 0xC2B2AE35);
      x ^= x >>> 13;
    }
    return () => {
      x = (x + 0x6D2B79F5) | 0;
      let y = Math.imul(x ^ (x >>> 15), 1 | x);
      y ^= y + Math.imul(y ^ (y >>> 7), 61 | y);
      return ((y ^ (y >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Ertrag je Ecke und je Spieler, Häfen und Landecken. */
  function landkarte(L) {
    const { v, topo } = L;
    L.eckErtrag = topo.ecken.map(() => [0, 0, 0, 0, 0]);
    L.ertraege = v.spieler.map(() => [0, 0, 0, 0, 0]);
    L.landecke = topo.ecken.map(() => false);
    for (const f of v.karte.felder) {
      const land = NH.LAND[f.land];
      const i = land && land.rohstoff ? R.indexOf(land.rohstoff) : -1;
      const c = chance(f.zahl);
      for (const e of topo.felder[f.i].ecken) {
        if (f.land !== 'meer' && !(land && land.wasser)) L.landecke[e] = true;
        if (i < 0) continue;
        L.eckErtrag[e][i] += c;
        const bau = v.ecken[e];
        // Nebel zieht bald weiter, deshalb zählt ein vernebeltes Feld noch zum Teil
        if (bau) L.ertraege[bau.p][i] += c * ertragVon(bau) * (f.i === v.nebel ? 0.4 : 1);
      }
    }
    L.ertrag = L.ertraege[L.p];
    L.hafen = {};
    for (const h of v.karte.haefen) {
      const { a, b } = topo.kanten[h.kante];
      L.hafen[a] = L.hafen[b] = h.art;
    }
  }

  /** Wie sehr lohnt es sich, einen Gegner zu bremsen? 1 ist normal, Führende liegen deutlich höher. */
  function gefahren(L) {
    const { v, gegner, punkte, ziel } = L;
    const mittel = gegner.reduce((n, q) => n + punkte[q], 0) / gegner.length;
    L.gefahr = [];
    for (const q of gegner) {
      const verdeckt = v.spieler[q].logbuch.anzahl * 0.2;
      const kurzDavor = punkte[q] + verdeckt >= ziel - 2;
      L.gefahr[q] = klemme(1 + 0.35 * (punkte[q] - mittel), 0.4, 2.2) + (kurzDavor ? 1.2 : 0);
    }
  }

  const kurzVorSieg = (L, q) => L.punkte[q] >= L.ziel - 2;

  function kurseMitHafen(L, kurse, ecke) {
    const art = L.hafen[ecke];
    if (!art) return kurse;
    return kurse.map((k, i) => (art === 'alle' ? Math.min(k, 3) : art === R[i] ? Math.min(k, 2) : k));
  }

  /* ===== Pläne ===== */

  const PLANARTEN = ['turm', 'huette', 'laengster', 'logbuch'];

  /** Punkte je Wurf, die ein Ertrag auf Dauer einbringt. Vielfalt und Häfen stecken in der Wartezeit. */
  function tempo(L, ertrag, kurse) {
    const { steg, huette, turm, logbuch } = L.kosten;
    if (!L.koerbe) {
      const weg = plus(huette, steg, 2);
      L.koerbe = { alles: plus(plus(weg, turm), logbuch), weg, licht: plus(turm, logbuch, 1.5) };
    }
    const leer = [0, 0, 0, 0, 0];
    const rate = (korb, punkte) => punkte / wartezeit(leer, korb, ertrag, kurse);
    const { alles, weg, licht } = L.koerbe;
    return 0.7 * rate(alles, 2.75) + 0.3 * Math.max(rate(weg, 1.3), rate(licht, 1.7));
  }

  /** Kürzeste Zahl neuer Stege von q bis zu jeder Ecke, mit Rückweg. */
  function stegwege(L, q) {
    const { v, topo } = L;
    const weit = topo.ecken.map(() => Infinity), her = [];
    const fremd = e => v.ecken[e] && v.ecken[e].p !== q;
    const schlange = [];
    for (const { i, kanten } of topo.ecken) {
      const eigen = v.ecken[i] ? v.ecken[i].p === q : kanten.some(k => v.kanten[k] === q);
      if (eigen) { weit[i] = 0; schlange.push(i); }
    }
    for (let j = 0; j < schlange.length; j++) {
      const e = schlange[j];
      if (fremd(e)) continue;
      topo.ecken[e].kanten.forEach((k, n) => {
        const ziel = topo.ecken[e].ecken[n];
        if (v.kanten[k] !== undefined || weit[ziel] <= weit[e] + 1) return;
        if (!L.landecke[e] || !L.landecke[ziel]) return;
        weit[ziel] = weit[e] + 1;
        her[ziel] = { von: e, kante: k };
        schlange.push(ziel);
      });
    }
    return { weit, her };
  }

  const eckeFrei = (L, e) => L.landecke[e] && !L.v.ecken[e] && !L.topo.ecken[e].ecken.some(n => L.v.ecken[n]);

  /** Alle sinnvollen Bauziele mit Wert, Kosten und erstem Schritt. */
  function plaene(L) {
    if (L.plaene) return L.plaene;
    const { v, p, m, ich, st, kosten } = L;
    const ziele = [];
    const vorne = Math.max(...L.punkte);
    const horizont = Math.max(3, (L.ziel - vorne) * st.wuerfeJePunkt);
    const basis = tempo(L, L.ertrag, L.kurse);
    const wachstum = (e, kurse) => Math.max(0, tempo(L, plus(L.ertrag, L.eckErtrag[e]), kurse) - basis) * horizont;

    const plan = (art, punkte, wert, preis, schritt, stege = 0) => {
      if (L.punkte[p] + punkte >= L.ziel) wert += 50;        // damit wäre die Partie gewonnen
      if (st.laune) wert *= 1 + st.laune * (2 * L.laune(PLANARTEN.indexOf(art), schritt.ort || 0, stege) - 1);
      ziele.push({ art, wert, kosten: preis, schritt, stege });
    };

    if (ich.vorrat.turm > 0) {
      for (const e of m.orte.turm) plan('turm', 1, 1 + wachstum(e, L.kurse), kosten.turm, { was: 'turm', ort: e });
    }

    if (ich.vorrat.huette > 0) {
      const { weit, her } = stegwege(L, p);
      const fremde = L.gegner.map(q => stegwege(L, q).weit);
      const plaetze = [];
      for (const { i: e } of L.topo.ecken) {
        const weg = weit[e];
        if (weg > st.wegMax || weg > ich.vorrat.steg || !eckeFrei(L, e)) continue;
        if (weg === 0 && !m.orte.huette.includes(e)) continue;
        let wert = 1 + wachstum(e, kurseMitHafen(L, L.kurse, e));
        // Wer schneller am Platz ist, schnappt ihn weg
        const naechster = Math.min(...fremde.map(w => w[e]));
        if (weg > 0 && naechster <= weg) wert *= naechster < weg ? 0.85 : 0.95;
        let schritt = { was: 'huette', ort: e };
        for (let x = e; weit[x] > 0; x = her[x].von) schritt = { was: 'steg', ort: her[x].kante };
        if (weg > 0 && !m.orte.steg.includes(schritt.ort)) continue;
        plaetze.push({ wert, weg, schritt });
      }
      plaetze.sort((x, y) => y.wert / (y.weg + 2) - x.wert / (x.weg + 2));
      for (const { wert, weg, schritt } of plaetze.slice(0, 8)) plan('huette', 1, wert, plus(kosten.huette, kosten.steg, weg), schritt, weg);
    }

    const rekord = laengsterPlan(L);
    if (rekord) plan('laengster', 2, rekord.wert, kosten.steg.map(x => x * rekord.stege), { was: 'steg', ort: rekord.kante }, rekord.stege);

    // Was ist ein Wurf Wartezeit wert? So viel, wie der beste Plan von leerer Hand aus je Wurf einbringt.
    // Daraus folgt der Wert einer Karte. Seltene Rohstoffe gibt der Bot ungern in den Tausch.
    const leer = [0, 0, 0, 0, 0];
    L.zeitwert = 0.05;
    for (const z of ziele) L.zeitwert = Math.max(L.zeitwert, Math.min(z.wert, 8) / (wartezeit(leer, z.kosten, L.ertrag, L.kurse) + 2));
    const strom = Math.max(0.25, summe(L.ertrag));
    L.kartenwert = klemme(L.zeitwert / strom, 0.05, 0.6);
    L.selten = L.ertrag.map(x => klemme(Math.sqrt(strom / A / (x + 0.02)), 0.6, 1.6));

    if (v.stapel.anzahl > 0) {
      const { wert, sieg } = logbuchWert(L);
      plan('logbuch', 0, wert + sieg, kosten.logbuch, { was: 'logbuch' });
    }
    L.plaene = ziele;
    return ziele;
  }

  /** Lohnt der Griff nach dem Längsten Steg? Sucht die kürzeste Verlängerung, die ihn einbringt. */
  function laengsterPlan(L) {
    const { v, p, m, ich, st } = L;
    if (!m.orte.steg.length || !st.weitblick && L.laune(5) < 0.5) return null;
    const laenge = kanten => NH.stegLaenge({ karte: v.karte, ecken: v.ecken, kanten }, p);
    const meine = laenge(v.kanten);
    const fremde = Math.max(...L.gegner.map(q => NH.stegLaenge(v, q)));
    const halter = v.laengster.p;
    if (halter === p && fremde < meine) return null;
    const noetig = Math.max(5, halter === p ? meine + 1 : fremde + 1);
    const luecke = noetig - meine;
    if (luecke < 1 || luecke > 3 || ich.vorrat.steg < luecke) return null;

    let spitze = [{ kanten: v.kanten, erste: null, neu: null }];
    for (let stege = 1; stege <= luecke; stege++) {
      const weiter = [];
      for (const stand of spitze) {
        for (const k of moeglicheStege(L, stand)) {
          const kanten = Object.assign({}, stand.kanten, { [k]: p });
          weiter.push({ kanten, erste: stand.erste === null ? k : stand.erste, neu: k, laenge: laenge(kanten) });
        }
      }
      weiter.sort((x, y) => y.laenge - x.laenge);
      if (!weiter.length) return null;
      if (weiter[0].laenge >= noetig) {
        const ertrag = halter === p ? 0.6 : halter === null ? 2 : 2 + 0.5 * Math.min(2, L.gefahr[halter]);
        return { stege, kante: weiter[0].erste, wert: ertrag * 0.88 ** (stege - 1) };
      }
      spitze = weiter.slice(0, 3);
    }
    return null;
  }

  function moeglicheStege(L, { neu, kanten }) {
    if (neu === null) return L.m.orte.steg;
    const { a, b } = L.topo.kanten[neu];
    const weiter = [];
    for (const e of [a, b]) {
      if (L.v.ecken[e] && L.v.ecken[e].p !== L.p) continue;
      for (const k of L.topo.ecken[e].kanten) {
        const kante = L.topo.kanten[k];
        if (kanten[k] === undefined && L.landecke[kante.a] && L.landecke[kante.b]) weiter.push(k);
      }
    }
    return weiter;
  }

  /** Erwarteter Wert einer gekauften Logbuchkarte. */
  function logbuchWert(L) {
    const { v, ich, p } = L;
    const rest = Object.assign({}, NH.stapelFuer(v.spieler.length));
    for (const spieler of v.spieler) for (const art of Object.keys(spieler.gespielt)) if (art in rest) rest[art] -= spieler.gespielt[art];
    for (const { art } of ich.logbuch) if (art in rest) rest[art] -= 1;
    const gesamt = Math.max(1, Object.values(rest).reduce((n, x) => n + Math.max(0, x), 0));
    const anteil = art => Math.max(0, rest[art]) / gesamt;
    const wahrzeichen = NH.WAHRZEICHEN.reduce((n, art) => n + anteil(art), 0);

    const eigene = ich.gespielt.nebelhorn + ich.logbuch.filter(k => k.art === 'nebelhorn').length;
    let ruhm = 0.1;
    if (v.lautestes.p !== p) {
      const fehlen = Math.max(3, v.lautestes.n + 1) - eigene;
      ruhm = fehlen > 0 ? 1.7 * 0.5 ** (fehlen - 1) : 0;
      if (fehlen === 1 && L.punkte[p] + 2 >= L.ziel) ruhm *= 4;
    }
    const karte = L.kartenwert;
    const wert = wahrzeichen
      + anteil('nebelhorn') * (1.4 * karte + 0.08 + ruhm)
      + anteil('bautrupp') * (ich.vorrat.steg > 1 ? 3 * karte : 0)
      + anteil('strandgut') * 2.2 * karte
      + anteil('strandvogt') * 2.5 * karte;
    const sieg = L.punkte[p] + 1 >= L.ziel ? 25 * wahrzeichen : 0;
    return { wert, sieg };
  }

  /* ===== Wert einer Hand ===== */

  /** Bester erreichbarer Plan abzüglich Wartezeit. Übrige Karten zählen bewusst nichts, sonst hortet der Bot.
        ohne     dieser Plan ist schon erledigt
        ersatz   der Plan aus „ohne“ bleibt, kostet aber nur noch so viel
        vertagt  auch Bezahlbares muss bis zum nächsten eigenen Zug warten */
  function handwert(L, h, { ohne, ersatz, vertagt } = {}) {
    const runde = L.v.spieler.length;                        // so viele Würfe bis zum nächsten eigenen Zug
    let beste = 0;
    for (const plan of plaene(L)) {
      const kosten = plan === ohne ? ersatz : plan.kosten;
      if (!kosten) continue;
      let t = wartezeit(h, kosten, L.ertrag, L.kurse);
      if (t > 0 || vertagt) t = Math.max(t, runde);
      beste = Math.max(beste, plan.wert - L.zeitwert * t);
    }
    return beste;
  }

  /** Erwarteter Verlust, wenn vor dem nächsten eigenen Zug eine Sieben fällt. */
  function risiko(L, h) {
    const n = summe(h), grenze = L.v.opt.abwurfGrenze;
    if (n <= grenze) return 0;
    const sieben = 1 - (5 / 6) ** L.v.spieler.length;
    return sieben * Math.floor(n / 2) * L.kartenwert * 1.6;
  }

  /** Kosten bezahlen, notfalls mit Tauschen im Kontor. Liefert die Hand danach und die nötigen Tauschgeschäfte. */
  function bezahlen(L, h, kosten, ohneTausch) {
    const rest = h.map((x, i) => x - kosten[i]);
    if (ohneTausch && rest.some(x => x < 0)) return null;
    const vorrat = liste(L.v.vorrat);
    const tausch = [];
    for (let nimm = 0; nimm < A; nimm++) {
      while (rest[nimm] < 0) {
        if (vorrat[nimm] < 1) return null;
        let gib = -1, beste = Infinity;
        for (let i = 0; i < A; i++) {
          if (rest[i] < L.kurse[i]) continue;
          const preis = L.kurse[i] * L.selten[i];
          if (preis < beste) { beste = preis; gib = i; }
        }
        if (gib < 0) return null;
        rest[gib] -= L.kurse[gib];
        rest[nimm] += 1;
        vorrat[nimm] -= 1;
        tausch.push({ gib: R[gib], nimm: R[nimm] });
      }
    }
    return { rest, tausch };
  }

  /* ===== Zug: bauen, tauschen, handeln ===== */

  function baue(L, { was, ort }) {
    return was === 'logbuch' ? { t: 'logbuchKaufen', p: L.p } : { t: 'bauen', p: L.p, was, ort };
  }

  /** Beste bezahlbare Verbesserung gegenüber dem Abwarten, sonst null. In der Bauphase der anderen gibt es kein Kontor. */
  function bauschritt(L, ohneTausch) {
    const { hand } = L;
    let beste = null, besterWert = handwert(L, hand, { vertagt: true }) - risiko(L, hand) + 0.01;
    for (const plan of plaene(L)) {
      const zahlung = bezahlen(L, hand, plan.kosten, ohneTausch);
      if (zahlung) {
        const wert = plan.wert + handwert(L, zahlung.rest, { ohne: plan }) - risiko(L, zahlung.rest);
        if (wert > besterWert) { besterWert = wert; beste = { plan, zahlung }; }
      } else if (plan.stege && reicht(hand, L.kosten.steg)) {
        // Der Weg ist das Ziel: schon einmal den ersten Steg legen, wenn das keinen besseren Plan aufhält
        const danach = plus(hand, L.kosten.steg, -1);
        const ersatz = plus(plan.kosten, L.kosten.steg, -1);
        const wert = handwert(L, danach, { ohne: plan, ersatz }) - risiko(L, danach) + 0.4;
        if (wert > besterWert) { besterWert = wert; beste = { plan }; }
      }
    }
    if (!beste) return null;
    const tausch = beste.zahlung && beste.zahlung.tausch[0];
    if (tausch) return { t: 'kontor', p: L.p, gib: tausch.gib, nimm: tausch.nimm };
    return baue(L, beste.plan.schritt);
  }

  /** Zu viele Karten auf der Hand: lieber ungünstig tauschen als an eine Sieben verlieren. */
  function handVerkleinern(L) {
    const { hand, v, p } = L;
    if (!risiko(L, hand)) return null;
    let beste = null, besterWert = handwert(L, hand, { vertagt: true }) - risiko(L, hand) + 0.02;
    for (let gib = 0; gib < A; gib++) {
      if (hand[gib] < L.kurse[gib] || L.kurse[gib] < 2) continue;
      for (let nimm = 0; nimm < A; nimm++) {
        if (nimm === gib || v.vorrat[R[nimm]] < 1) continue;
        const danach = plus(plus(hand, einer(gib), -L.kurse[gib]), einer(nimm));
        const wert = handwert(L, danach, { vertagt: true }) - risiko(L, danach);
        if (wert > besterWert) { besterWert = wert; beste = { t: 'kontor', p, gib: R[gib], nimm: R[nimm] }; }
      }
    }
    return beste;
  }

  /** Vermutete Hände der Mitspieler, aus dem öffentlichen Protokoll mitgezählt. */
  function vermuteteHaende(L) {
    if (L.haende) return L.haende;
    const { v, p } = L;
    const h = v.spieler.map(() => [0, 0, 0, 0, 0]);
    const dazu = (q, karten, f = 1) => { h[q] = h[q].map((x, i) => Math.max(0, x + (karten[R[i]] || 0) * f)); };
    const anteilig = (q, n) => {                              // n unbekannte Karten gehen weg
      const alle = summe(h[q]);
      const weg = h[q].map(x => (alle > 0 ? x * Math.min(1, n / alle) : 0));
      h[q] = plus(h[q], weg, -1);
      return weg;
    };
    for (const e of v.log) {
      if (e.t === 'startertrag') dazu(e.p, e.karten);
      else if (e.t === 'ertrag') for (const q of Object.keys(e.karten)) dazu(q, e.karten[q]);
      else if (e.t === 'bau' && !e.frei) dazu(e.p, NH.KOSTEN[e.was] || {}, -1);
      else if (e.t === 'logbuchKauf') dazu(e.p, NH.KOSTEN.logbuch, -1);
      else if (e.t === 'kontor') { dazu(e.p, { [e.gib]: e.kurs }, -1); dazu(e.p, { [e.nimm]: 1 }); }
      else if (e.t === 'handel') { dazu(e.p, e.gib, -1); dazu(e.p, e.nimm); dazu(e.mit, e.gib); dazu(e.mit, e.nimm, -1); }
      else if (e.t === 'abwurf') anteilig(e.p, e.n);
      else if (e.t === 'raub') {
        if (e.rohstoff) { dazu(e.opfer, { [e.rohstoff]: 1 }, -1); dazu(e.p, { [e.rohstoff]: 1 }); }
        else h[e.p] = plus(h[e.p], anteilig(e.opfer, 1));
      } else if (e.t === 'modul' && e.p != null) { dazu(e.p, e.gib || {}, -1); dazu(e.p, e.nimm || {}); }
      else if (e.t === 'logbuch' && e.nimm) dazu(e.p, e.nimm);
      else if (e.t === 'logbuch' && e.beute) {
        for (const q of Object.keys(e.beute)) { dazu(q, { [e.rohstoff]: e.beute[q] }, -1); dazu(e.p, { [e.rohstoff]: e.beute[q] }); }
      }
    }
    // An die bekannte Kartenzahl anpassen, Unbekanntes nach Ertrag verteilen
    v.spieler.forEach((spieler, q) => {
      if (q === p) { h[q] = L.hand; return; }
      const n = spieler.hand.anzahl, alle = summe(h[q]);
      if (alle > n) h[q] = h[q].map(x => x * n / alle);
      else {
        const quelle = L.ertraege[q].map(x => x + 0.02), strom = summe(quelle);
        h[q] = h[q].map((x, i) => x + (n - alle) * quelle[i] / strom);
      }
    });
    L.haende = h;
    return h;
  }

  /** Ein faires Angebot an die Mitspieler, wenn es dem nächsten Bauziel wirklich hilft. */
  function angebotMachen(L) {
    const { v, p, hand, st } = L;
    const schon = v.angebotNr || 0;
    if (!L.m.handeln || schon >= st.angebote || L.laune(6) > st.angebotslust) return null;
    const partner = L.gegner.filter(q => v.spieler[q].hand.anzahl > 0 && !kurzVorSieg(L, q));
    if (!partner.length) return null;

    const haende = vermuteteHaende(L);
    // Antworten auf die eigene Anfrage zählen mehr als jede Vermutung, auch wenn mal jemand flunkert
    const frage = v.anfrage && v.anfrage.von === p ? v.anfrage : null;
    const gesagt = (q, nimm) => (frage && frage.art === 'suche' && frage.rohstoff === R[nimm] ? frage.antworten[q] : undefined);
    const jetzt = handwert(L, hand);
    const moeglich = [];
    for (let nimm = 0; nimm < A; nimm++) {
      for (let gib = 0; gib < A; gib++) {
        if (gib === nimm || !hand[gib]) continue;
        // Zusagen wird, wer die gesuchte Karte übrig und die gebotene kaum selbst hat
        const niemand = partner.reduce((n, q) => {
          const hat = gesagt(q, nimm) === false ? 0 : gesagt(q, nimm) ? 0.95 : klemme(haende[q][nimm] * 0.7, 0, 0.95);
          const will = klemme(1.1 - 0.5 * haende[q][gib] - 2 * L.ertraege[q][gib], 0.05, 1);
          return n * (1 - hat * will);
        }, 1);
        for (let menge = 1; menge <= Math.min(2, L.kurse[gib] - 1, hand[gib]); menge++) {
          const gewinn = handwert(L, plus(plus(hand, einer(gib), -menge), einer(nimm))) - jetzt;
          if (gewinn < 1.5 * L.kartenwert + 0.05) continue;
          const zusage = 1 - niemand ** (menge > 1 ? 1.5 : 1);
          if (zusage > 0.15) moeglich.push({ gib, nimm, menge, note: gewinn * zusage * (menge > 1 ? 0.7 : 1) });
        }
      }
    }
    moeglich.sort((x, y) => y.note - x.note);
    let wahl = moeglich[0];
    // Nach einer Absage nicht dasselbe noch einmal, sondern mehr bieten oder etwas anderes suchen
    if (schon && wahl) wahl = moeglich.find(x => x.nimm !== wahl.nimm || x.gib === wahl.gib && x.menge > wahl.menge);
    if (!wahl) return null;
    // Wer kurz vor dem Sieg steht, wird gar nicht erst gefragt
    const reihe = L.gegner.filter(q => !kurzVorSieg(L, q));
    const wen = liste => (liste.length < L.gegner.length ? { an: liste } : {});
    if (!schon && !frage && L.laune(7) < st.fragelust) return { t: 'anfrage', p, art: 'suche', rohstoff: R[wahl.nimm], ...wen(reihe) };
    const an = reihe.filter(q => gesagt(q, wahl.nimm) !== false);
    return { t: 'angebot', p, gib: { [R[wahl.gib]]: wahl.menge }, nimm: { [R[wahl.nimm]]: 1 }, ...wen(an) };
  }

  /** Eigenes offenes Angebot abschließen, zurückziehen oder (null) noch auf Antworten warten. */
  function angebotAbschliessen(L, ungeduldig) {
    const { v, p } = L;
    const { antworten, gib } = v.angebot;
    const offen = L.gegner.filter(q => NH.gefragt(v, q) && antworten[q] === undefined);
    if (offen.length && !ungeduldig) return null;
    const zusagen = L.gegner.filter(q => antworten[q] === true && !kurzVorSieg(L, q));
    const zahlbar = R.every(r => (gib[r] || 0) <= L.ich.hand[r]);
    if (!zusagen.length || !zahlbar) return { t: 'angebotWeg', p };
    zusagen.sort((x, y) => L.gefahr[x] - L.gefahr[y]);
    return { t: 'handeln', p, mit: zusagen[0] };
  }

  /* ===== Logbuchkarten ===== */

  function logbuchkarteSpielen(L) {
    const { m, p, st, v, hand } = L;
    const darf = art => m.logbuch[art];
    if (!Object.keys(v.spieler[p].gespielt).some(darf)) return null;
    if (L.laune(7) > st.kartenlust) return null;
    plaene(L);

    // Mit dem Horn sofort die Auszeichnung oder den Sieg holen
    const hoerner = L.ich.gespielt.nebelhorn + 1;
    const ruhm = v.lautestes.p !== p && hoerner >= 3 && hoerner > v.lautestes.n;
    if (darf('nebelhorn') && ruhm && L.punkte[p] + 2 >= L.ziel) return { t: 'logbuch', p, art: 'nebelhorn' };

    if (v.phase === 'wurf') {
      // Vor dem Würfeln nur, wenn der Nebel auf eigenem Feld liegt
      const eigenes = v.nebel !== null && L.topo.felder[v.nebel].ecken.some(e => v.ecken[e] && v.ecken[e].p === p);
      return darf('nebelhorn') && eigenes && nebelGewinn(L) > 0 ? { t: 'logbuch', p, art: 'nebelhorn' } : null;
    }

    const jetzt = handwert(L, hand);
    const wahl = [];
    if (darf('nebelhorn')) wahl.push({ wert: nebelGewinn(L) + (ruhm ? 2 : 0.1), felder: { art: 'nebelhorn' }, schwelle: 0.12 });

    if (darf('bautrupp')) {
      const stege = Math.min(2, L.ich.vorrat.steg);
      let beste = 0;
      for (const plan of plaene(L)) {
        const gespart = Math.min(stege, plan.stege);
        if (!gespart) continue;
        const kosten = plus(plan.kosten, L.kosten.steg, -gespart);
        beste = Math.max(beste, handwert(L, hand, { ohne: plan, ersatz: kosten }) - jetzt + (gespart - stege) * L.kartenwert * 0.5);
      }
      wahl.push({ wert: beste, felder: { art: 'bautrupp' }, schwelle: 1.5 * L.kartenwert });
    }

    if (darf('strandgut')) {
      let beste = null, bester = 0;
      const vorrat = liste(v.vorrat);
      for (let i = 0; i < A; i++) {
        for (let j = i; j < A; j++) {
          const nimm = plus(einer(i), einer(j));
          if (!reicht(vorrat, nimm)) continue;
          const wert = handwert(L, plus(hand, nimm)) - jetzt;
          if (wert > bester) { bester = wert; beste = nimm; }
        }
      }
      if (beste) {
        const nimm = {};
        beste.forEach((n, i) => { if (n) nimm[R[i]] = n; });
        wahl.push({ wert: bester, felder: { art: 'strandgut', nimm }, schwelle: 1.8 * L.kartenwert });
      }
    }

    if (darf('strandvogt')) {
      const haende = vermuteteHaende(L);
      R.forEach((rohstoff, i) => {
        const beute = L.gegner.reduce((n, q) => n + haende[q][i], 0);
        if (beute < 1.5) return;
        const wert = handwert(L, plus(hand, einer(i), Math.floor(beute))) - jetzt + 0.25 * beute * L.kartenwert;
        wahl.push({ wert, felder: { art: 'strandvogt', rohstoff }, schwelle: 2 * L.kartenwert });
      });
    }

    const gute = wahl.filter(w => w.wert > w.schwelle).sort((x, y) => y.wert - x.wert);
    return gute.length ? Object.assign({ t: 'logbuch', p }, gute[0].felder) : null;
  }

  /* ===== Nebel ===== */

  /** Was bringt es, den Nebel auf dieses Feld zu legen? Eigener Schaden zählt stärker als fremder. */
  function nebelNote(L, feld, mitRaub = true) {
    const { v, p, topo } = L;
    if (feld === null) return 0;
    const f = v.karte.felder[feld];
    const land = NH.LAND[f.land];
    const c = land && land.rohstoff ? chance(f.zahl) : 0;
    const opfer = new Set();
    let note = 0;
    for (const e of topo.felder[feld].ecken) {
      const bau = v.ecken[e];
      if (!bau) continue;
      if (bau.p === p) note -= 1.5 * c * ertragVon(bau);
      else {
        note += c * ertragVon(bau) * L.gefahr[bau.p] * (L.gegner.length > 1 ? 0.6 : 1);
        if (v.spieler[bau.p].hand.anzahl > 0) opfer.add(bau.p);
      }
    }
    // Räuber-Anteil: Ein Feld mit Bauten bringt mir bei jedem Treffer 1 Karte, wenn ich die Bande dorthin schicke
    const anteil = NH.anteilVon(v);
    if (anteil !== undefined && (feld !== v.nebel || anteil === p) && topo.felder[feld].ecken.some(e => v.ecken[e])) note += c;
    note *= 6 * L.kartenwert;                                // ungefähr so viele Würfe bleibt er liegen
    if (mitRaub && opfer.size) note += Math.max(...[...opfer].map(q => raubNote(L, q)));
    return note;
  }

  /** Was bringt es, diesem Spieler eine Karte abzunehmen? */
  function raubNote(L, q) {
    const hand = vermuteteHaende(L)[q], n = summe(hand);
    if (!n) return 0;
    const jetzt = handwert(L, L.hand);
    let nutzen = 0;
    for (let i = 0; i < A; i++) if (hand[i] > 0) nutzen += hand[i] / n * (handwert(L, plus(L.hand, einer(i))) - jetzt);
    return nutzen + 0.4 * L.kartenwert * L.gefahr[q];
  }

  /** Gewinn durch ein Nebelhorn gegenüber dem jetzigen Nebelfeld. */
  function nebelGewinn(L) {
    const { v } = L;
    let beste = -Infinity;
    for (const f of v.karte.felder) if (f.i !== v.nebel && L.landecke[L.topo.felder[f.i].ecken[0]]) beste = Math.max(beste, nebelNote(L, f.i));
    return beste - nebelNote(L, v.nebel, false);
  }

  function nebelSetzen(L) {
    const { m, p, st, v } = L;
    if (!st.weitblick) {
      // Einfach: irgendein fremdes Feld, an dem man selbst nicht baut
      const bauten = f => L.topo.felder[f].ecken.map(e => v.ecken[e]).filter(Boolean);
      const gut = m.nebel.filter(f => bauten(f).length && bauten(f).every(b => b.p !== p));
      return { t: 'nebel', p, feld: zufallsWahl(L, gut.length ? gut : m.nebel) };
    }
    return { t: 'nebel', p, feld: bestes(m.nebel, f => nebelNote(L, f)) };
  }

  function opferWaehlen(L) {
    const { m, p, st } = L;
    return { t: 'raub', p, opfer: st.weitblick ? bestes(m.raub, q => raubNote(L, q)) : zufallsWahl(L, m.raub) };
  }

  /* ===== Abgeben, Gründen, Bautrupp ===== */

  /** Karte für Karte das abgeben, was dem Wert der Hand am wenigsten schadet. */
  function abgeben(L) {
    const { m, p, st } = L;
    let hand = L.hand;
    const karten = {};
    for (let n = m.abwerfen; n > 0; n--) {
      const da = R.map((_, i) => i).filter(i => hand[i] > 0);
      const i = bestes(da, st.weitblick
        ? j => handwert(L, plus(hand, einer(j), -1)) + 0.02 * hand[j]
        : j => hand[j]);
      hand = plus(hand, einer(i), -1);
      karten[R[i]] = (karten[R[i]] || 0) + 1;
    }
    return { t: 'abwerfen', p, karten };
  }

  /** Güte eines Bauplatzes in der Gründung: Ertrag, Vielfalt, Hafen, Zahlenmischung. */
  function platzNote(L, e) {
    const ertrag = plus(L.ertrag, L.eckErtrag[e]);
    const kurse = kurseMitHafen(L, L.kurse, e);
    const zahlen = L.topo.ecken[e].felder.map(f => L.v.karte.felder[f].zahl).filter(Boolean);
    const eigene = Object.keys(L.v.ecken).filter(x => L.v.ecken[x].p === L.p)
      .flatMap(x => L.topo.ecken[x].felder.map(f => L.v.karte.felder[f].zahl));
    const doppelt = zahlen.filter(z => eigene.includes(z)).length;
    return tempo(L, ertrag, kurse) * 60 + summe(L.eckErtrag[e]) * 6 - doppelt * 0.12;
  }

  function gruenden(L) {
    const { m, p, st, v, topo } = L;
    if (m.gruendung === 'huette') {
      if (!st.weitblick) {
        // Einfach: eine der ertragreichsten Ecken, ohne auf Vielfalt oder Häfen zu achten
        const gut = m.orte.huette.slice().sort((x, y) => summe(L.eckErtrag[y]) - summe(L.eckErtrag[x]));
        return { t: 'gruenden', p, ecke: zufallsWahl(L, gut.slice(0, 6)) };
      }
      const ausblick = e => {                                // gute freie Plätze zwei Stege weiter
        const noten = new Set(topo.ecken[e].ecken.flatMap(n => topo.ecken[n].ecken));
        noten.delete(e);
        return Math.max(0, ...[...noten].filter(x => eckeFrei(L, x)).map(x => summe(L.eckErtrag[x]) + (L.hafen[x] ? 0.05 : 0)));
      };
      return { t: 'gruenden', p, ecke: bestes(m.orte.huette, e => platzNote(L, e) + 1.5 * ausblick(e)) };
    }

    // Steg: in Richtung des besten Platzes, den die noch folgenden Hütten der anderen übrig lassen
    const ecke = v.gruendung.ecke;
    const folgen = v.gruendung.reihe.slice(v.gruendung.i + 1).length;
    const plaetze = topo.ecken.map(x => x.i).filter(x => eckeFrei(L, x));
    const rang = plaetze.map(x => ({ x, note: summe(L.eckErtrag[x]) })).sort((x, y) => y.note - x.note);
    const weg = new Set(rang.slice(0, folgen).map(x => x.x));
    const richtung = k => {
      const { a, b } = topo.kanten[k];
      const vorn = a === ecke ? b : a;
      let beste = 0;
      for (const n of topo.ecken[vorn].ecken) {
        if (n === ecke) continue;
        const note = x => (eckeFrei(L, x) ? platzNote(L, x) * (weg.has(x) ? 0.4 : 1) : 0);
        beste = Math.max(beste, note(n), ...topo.ecken[n].ecken.filter(x => x !== vorn).map(x => 0.6 * note(x)));
      }
      return beste + (st.weitblick ? 0 : 4 * L.wuerfel());
    };
    return { t: 'gruenden', p, kante: bestes(m.orte.steg, richtung) };
  }

  function freienStegLegen(L) {
    const { m, p, v } = L;
    if (!m.frei.length) return { t: 'freiFertig', p };
    // Der Plan, dem ein geschenkter Steg am meisten hilft
    let beste = null, besterWert = 0;
    for (const plan of plaene(L)) {
      if (!plan.stege || !m.frei.includes(plan.schritt.ort)) continue;
      const wert = handwert(L, L.hand, { ohne: plan, ersatz: plus(plan.kosten, L.kosten.steg, -1) }) + 0.1 * plan.wert;
      if (wert > besterWert) { besterWert = wert; beste = plan.schritt.ort; }
    }
    if (beste === null) {
      beste = bestes(m.frei, k => NH.stegLaenge({ karte: v.karte, ecken: v.ecken, kanten: Object.assign({}, v.kanten, { [k]: p }) }, p) + 0.5 * L.wuerfel());
    }
    return { t: 'freiSteg', p, kante: beste };
  }

  /* ===== Auswahl ===== */

  function bestes(auswahl, note) {
    let beste = auswahl[0], besteNote = -Infinity;
    for (const x of auswahl) {
      const n = note(x);
      if (n > besteNote) { besteNote = n; beste = x; }
    }
    return beste;
  }

  const zufallsWahl = (L, auswahl) => auswahl[Math.floor(L.wuerfel() * auswahl.length)];

  /* ===== Schnittstelle ===== */

  const ZUG_OBERGRENZE = 60;                                 // danach beendet der Bot den Zug auf jeden Fall

  function denke(s, p, { stufe, ungeduldig }) {
    const L = lage(s, p, stufe), { v, m } = L;
    if (v.phase === 'gruendung') return gruenden(L);
    if (v.phase === 'abwurf') return abgeben(L);
    if (v.phase === 'nebel') return nebelSetzen(L);
    if (v.phase === 'raub') return opferWaehlen(L);
    if (v.phase === 'bautrupp') return freienStegLegen(L);

    if (v.phase === 'zwischenbau') return bauschritt(L, true) || { t: 'bauFertig', p };

    const eilig = v.aktionNr > ZUG_OBERGRENZE;
    if (!eilig) {
      const vorschlag = v.aktionNr < ZUG_OBERGRENZE / 2 && NH.modulVorschlaege(v, p)[0];
      if (vorschlag) return vorschlag;
    }
    if (v.phase === 'wurf') return !eilig && logbuchkarteSpielen(L) || { t: 'wuerfeln', p };

    if (v.angebot) return angebotAbschliessen(L, ungeduldig || eilig);
    if (eilig) return { t: 'zugEnde', p };
    if (v.anfrage && !v.anfrage.zu && L.gegner.some(q => NH.angefragt(v, q) && v.anfrage.antworten[q] === undefined)) return ungeduldig ? { t: 'anfrageZu', p } : null;
    return logbuchkarteSpielen(L) || bauschritt(L) || angebotMachen(L) || handVerkleinern(L) || { t: 'zugEnde', p };
  }

  /** Schlichteste erlaubte Aktion. Rettungsleine, falls eine Sonderregel den Bot aus dem Tritt bringt. */
  function notzug(s, p) {
    const m = NH.moeglich(s, p);
    if (m.gruendung === 'huette') return { t: 'gruenden', p, ecke: m.orte.huette[0] };
    if (m.gruendung === 'steg') return { t: 'gruenden', p, kante: m.orte.steg[0] };
    if (m.wuerfeln) return { t: 'wuerfeln', p };
    if (m.bauFertig) return { t: 'bauFertig', p };
    if (m.nebel.length) return { t: 'nebel', p, feld: m.nebel[0] };
    if (m.raub.length) return { t: 'raub', p, opfer: m.raub[0] };
    if (m.freiFertig) return { t: 'freiFertig', p };
    if (m.frei.length) return { t: 'freiSteg', p, kante: m.frei[0] };
    if (m.abwerfen) {
      const { hand } = s.spieler[p], karten = {};
      let n = m.abwerfen;
      for (const r of R) {
        const weg = Math.min(n, hand[r]);
        if (weg) karten[r] = weg;
        n -= weg;
      }
      return { t: 'abwerfen', p, karten };
    }
    if (s.angebot && s.dran === p) return { t: 'angebotWeg', p };
    return { t: 'zugEnde', p };
  }

  NH.bot = {
    STUFEN,
    letzterFehler: null,                                     // für Tests und Fehlersuche

    zug(s, p, optionen) {
      try {
        return denke(s, p, optionen || {});
      } catch (fehler) {
        NH.bot.letzterFehler = fehler;
        return notzug(s, p);
      }
    },

    /** Welcher Computer soll auf ein offenes Angebot oder eine Anfrage antworten? Braucht keine Handkarten,
        geht also auch mit der Sicht eines Mitspielers. Liefert {t, p} oder null. */
    gefragt(s) {
      const wer = was => s.spieler.findIndex((q, i) => q.typ === 'bot' && NH.moeglich(s, i)[was]);
      const a = s.angebot ? wer('antworten') : -1;
      if (a >= 0) return { t: 'antwort', p: a };
      const f = s.anfrage ? wer('anfrageAntworten') : -1;
      return f >= 0 ? { t: 'anfrageAntwort', p: f } : null;
    },

    /** Dasselbe mit der Antwort des Computers. Nur mit dem vollständigen Stand. Liefert die Aktion oder null. */
    reaktion(s, optionen) {
      const f = NH.bot.gefragt(s);
      return f && Object.assign(f, { ja: !!(f.t === 'antwort' ? NH.bot.antwort : NH.bot.auskunft)(s, f.p, optionen) });
    },

    /** Ja sagt er, wenn ihm ein Tausch eins zu eins gegen irgendeinen Rohstoff helfen würde. */
    auskunft(s, p, optionen) {
      if (!NH.angefragt(s, p)) return false;
      const { von, art, rohstoff } = s.anfrage, i = R.indexOf(rohstoff);
      const L = lage(s, p, optionen && optionen.stufe);
      if (kurzVorSieg(L, von) || (art === 'suche' && !L.hand[i])) return false;
      const jetzt = handwert(L, L.hand);
      return R.some((_, j) => {
        const [weg, dazu] = art === 'suche' ? [i, j] : [j, i];
        return j !== i && L.hand[weg] > 0 && handwert(L, plus(plus(L.hand, einer(weg), -1), einer(dazu))) - jetzt > 0.3 * L.kartenwert * L.gefahr[von];
      });
    },

    /** Für Sonderregeln: Welcher Tausch {rohstoff, gib, nimm} hilft der Hand am meisten? Geschenke (gib leer)
        nimmt der Bot immer, alles andere nur mit spürbarem Gewinn. Liefert {rohstoff} oder null. */
    besterTausch(s, p, auswahl) {
      const L = lage(s, p, 'clever');
      const note = h => handwert(L, h) - risiko(L, h);
      const jetzt = note(L.hand);
      let beste = null, besterGewinn = -Infinity;
      for (const { rohstoff, gib, nimm } of auswahl) {
        const gewinn = note(plus(plus(L.hand, liste(gib), -1), liste(nimm))) - jetzt;
        const huerde = summe(liste(gib)) ? 0.5 * L.kartenwert : -Infinity;
        if (gewinn > huerde && gewinn > besterGewinn) { besterGewinn = gewinn; beste = { rohstoff }; }
      }
      return beste;
    },

    antwort(s, p, optionen) {
      const { angebot } = s;
      if (!NH.gefragt(s, p)) return false;
      const { hand } = s.spieler[p];
      if (R.some(r => (angebot.nimm[r] || 0) > hand[r])) return false;
      const L = lage(s, p, optionen && optionen.stufe);
      if (kurzVorSieg(L, angebot.von)) return false;
      const jetzt = handwert(L, L.hand);
      const danach = plus(plus(L.hand, liste(angebot.gib)), liste(angebot.nimm), -1);
      const gewinn = handwert(L, danach) - risiko(L, danach) - jetzt + risiko(L, L.hand);
      const huerde = 0.3 * L.kartenwert * L.gefahr[angebot.von] * (L.gegner.length === 1 ? 2 : 1);
      return gewinn > huerde;
    },
  };
})();
