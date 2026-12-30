/* Nebelholm, Regel-Engine

   Vertrag siehe SPEC.md. Läuft unverändert in Browser und Node, ohne DOM, ohne Uhr und ohne Math.random.
   Der Spielstand ist reines JSON. NH.anwenden arbeitet immer auf einer Kopie.

   Aufbau
     1 Konstanten        4 Module             7 Lesende Schnittstelle
     2 Zufall            5 Regeln lesen       8 Aktionen
     3 Karte             6 Regeln ausführen   9 Neue Partie */
(function () {
  'use strict';

  const NH = globalThis.NH = globalThis.NH || {};

  /* ===== 1 Konstanten ===== */

  const ROHSTOFFE = ['holz', 'lehm', 'schafe', 'stroh', 'stein'];

  const LAND = {
    hain: { name: 'Kiefernhain', rohstoff: 'holz' },
    grube: { name: 'Lehmgrube', rohstoff: 'lehm' },
    wiese: { name: 'Salzwiese', rohstoff: 'schafe' },
    halm: { name: 'Halmfeld', rohstoff: 'stroh' },
    basalt: { name: 'Basaltkluft', rohstoff: 'stein' },
    geysir: { name: 'Wüste', rohstoff: null },
  };

  const KOSTEN = {
    steg: { holz: 1, lehm: 1 },
    huette: { holz: 1, lehm: 1, schafe: 1, stroh: 1 },
    turm: { stein: 3, stroh: 2 },
    logbuch: { schafe: 1, stroh: 1, stein: 1 },
  };

  const MATERIAL = { steg: 15, huette: 5, turm: 4 };
  const KONTOR = 19;
  const BAUTEN = { huette: { punkte: 1, ertrag: 1 }, turm: { punkte: 2, ertrag: 2 } };

  const WAHRZEICHEN = ['sternwarte', 'raeucherei', 'bootswerft', 'badehaus', 'glockenturm'];
  const STAPEL = {
    nebelhorn: 14, bautrupp: 2, strandgut: 2, strandvogt: 2,
    sternwarte: 1, raeucherei: 1, bootswerft: 1, badehaus: 1, glockenturm: 1,
  };
  const SPIELBAR = ['nebelhorn', 'bautrupp', 'strandgut', 'strandvogt'];

  const CREWS = ['krabbe', 'wal', 'moewe', 'krake', 'otter', 'robbe'];

  const LANDSCHAFTEN = { hain: 4, wiese: 4, halm: 4, grube: 3, basalt: 3, geysir: 1 };
  const ZAHLEN = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  const HAEFEN = ['alle', 'alle', 'alle', 'alle', ...ROHSTOFFE];

  const FORMEN = {
    rund: form('Rundholm', 'Rund, mit Küste nach allen Seiten.', [
      '.XXX.',
      ' XXXX',
      'XXXXX',
      ' XXXX',
      '.XXX.',
    ]),
    sichel: form('Sichelholm', 'Eine Bucht öffnet sich nach Osten.', [
      '.XXX.',
      ' XXXX',
      'XXX..',
      ' XX..',
      'XXX..',
      ' XXXX',
    ]),
    zwilling: form('Zwillingsholm', 'Zwei Hälften, dazwischen eine schmale Landbrücke.', [
      '.XXX.',
      ' XXXX',
      '.XXX.',
      ' .X..',
      '.XXX.',
      ' XXX.',
      '.XX..',
    ]),
  };

  /* Ab 5 Personen wächst alles mit: größere Insel, mehr Zahlen, Häfen, Rohstoff- und Logbuchkarten.
     Dazu kommt nach jedem Zug eine kurze Bauphase für die anderen (Phase zwischenbau). */
  const GROSS_AB = 5;
  const FORMEN_GROSS = {
    rund: form(FORMEN.rund.name, FORMEN.rund.text, [
      '.XXXX.',
      ' XXXXX',
      'XXXXXX',
      ' XXXXXX',
      '.XXXXX',
      ' .XXXX',
    ]),
    sichel: form(FORMEN.sichel.name, FORMEN.sichel.text, [
      '.XXXXX',
      ' XXXXXX',
      'XXX...',
      ' XX...',
      'XXX...',
      ' XXXXXX',
      '.XXXXX',
    ]),
    zwilling: form(FORMEN.zwilling.name, FORMEN.zwilling.text, [
      '.XXXX.',
      ' XXXXXX',
      '.XXXX.',
      ' .XX..',
      '.XXXX.',
      ' XXXXXX',
      '.XXXX.',
    ]),
  };
  const GROSS = {
    land: { hain: 6, wiese: 6, halm: 6, grube: 5, basalt: 5, geysir: 2 },
    zahlen: [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12],
    haefen: ['alle', 'alle', 'alle', 'alle', 'alle', 'alle', ...ROHSTOFFE],
    kontor: 26,
    stapel: Object.assign({}, STAPEL, { nebelhorn: 20, bautrupp: 3, strandgut: 3, strandvogt: 3 }),
  };
  const istGross = n => n >= GROSS_AB;
  /** Inselform und Material für so viele Personen */
  NH.inselform = (id, n) => (istGross(n) ? FORMEN_GROSS : FORMEN)[id];
  NH.stapelFuer = n => (istGross(n) ? GROSS.stapel : STAPEL);

  /* Eigene Wappen: nur feste Schlüssel, damit Server und Mitspieler nichts Fremdes gezeichnet bekommen.
     Die Zeichnungen dazu stehen in js/grafik/heraldik.js. */
  const WAPPEN = {
    form: ['schild', 'rund', 'raute', 'banner', 'turnier'],
    muster: ['voll', 'gespalten', 'geteilt', 'schraeg', 'geviert', 'streifen', 'sparren', 'rand', 'schach', 'wellen'],
    zeichen: ['distel', 'laterne', 'anker', 'fisch', 'tanne', 'aehre', 'turm', 'mond', 'schluessel', 'hammer', 'feder', 'pilz'],
    farbe: ['rot', 'orange', 'gold', 'gruen', 'petrol', 'blau', 'violett', 'schwarz', 'weiss'],
  };

  /** Wappen prüfen. Liefert ein sauberes Objekt oder null, wenn etwas nicht stimmt. */
  NH.wappenLesen = function (x) {
    if (!x || typeof x !== 'object') return null;
    const { form, muster, zeichen, f1, f2, fz } = x;
    const gut = WAPPEN.form.includes(form) && WAPPEN.muster.includes(muster) && WAPPEN.zeichen.includes(zeichen)
      && [f1, f2, fz].every(f => WAPPEN.farbe.includes(f)) && fz !== f1;
    return gut ? { form, muster, zeichen, f1, f2, fz } : null;
  };

  const LOG_MAX = 160;
  const LAENGSTER_AB = 5;
  const LAUTESTES_AB = 3;

  /* Eine Form als Feldliste. X = Landfeld, ~ = Meerfeld, Punkt = nichts.
     Ungerade Zeilen stehen eine halbe Feldbreite weiter rechts, das führende Leerzeichen deutet das nur an. */
  function form(name, text, zeilen) {
    const felder = [];
    zeilen.forEach((zeile, r) => {
      [...zeile.replace(/^ /, '')].forEach((zeichen, spalte) => {
        if (zeichen !== 'X' && zeichen !== '~') return;
        const feld = { q: spalte - (r - (r & 1)) / 2, r };
        if (zeichen === '~') feld.land = 'meer';
        felder.push(feld);
      });
    });
    // Mitte der Insel in die Nähe des Ursprungs rücken
    const mittel = f => felder.reduce((summe, feld) => summe + f(feld), 0) / felder.length;
    const dr = Math.round(mittel(f => f.r));
    const dq = Math.round(mittel(f => f.q + f.r / 2) - dr / 2);
    for (const f of felder) { f.q -= dq; f.r -= dr; }
    return { name, text, felder };
  }

  /* ----- Texte für Fehlermeldungen ----- */

  const ROHSTOFFNAME = { holz: 'Holz', lehm: 'Lehm', schafe: 'Schafe', stroh: 'Stroh', stein: 'Stein' };

  const PHASENHINWEIS = {
    gruendung: 'Erst wird die Insel besiedelt.',
    wurf: 'Würfle zuerst.',
    abwurf: 'Erst müssen alle ihre überzähligen Karten abgeben.',
    nebel: 'Versetze zuerst die Raubritter.',
    raub: 'Wähle zuerst, wem du eine Karte abnimmst.',
    bautrupp: 'Lege zuerst deine kostenlosen Stege.',
    zug: 'Du hast in diesem Zug schon gewürfelt.',
    zwischenbau: 'Erst dürfen die anderen noch bauen.',
    ende: 'Die Partie ist schon zu Ende.',
  };

  const VORRAT_LEER = {
    steg: 'Du hast alle Stege verbaut.',
    huette: 'Alle deine Siedlungen stehen schon. Baust du eine zur Stadt aus, wird sie wieder frei.',
    turm: 'Du hast alle Städte verbaut.',
  };

  const ORT = {
    unbekannt: ['Diesen Bauplatz gibt es nicht.', 'ort'],
    wasser: ['Mitten im Meer kannst du hier nicht bauen.', 'ort'],
    kanteBelegt: ['Hier liegt schon ein Steg.', 'belegt'],
    eckeBelegt: ['Diese Ecke ist schon bebaut.', 'belegt'],
    abstand: ['Das ist zu nah an einem anderen Bau.', 'abstand'],
    stegAnHuette: ['Der Steg muss an deine neue Siedlung anschließen.', 'anschluss'],
    stegAnschluss: ['Der Steg muss an deinen eigenen Weg oder Bau anschließen.', 'anschluss'],
    huetteAnschluss: ['Hierher führt noch kein eigener Steg.', 'anschluss'],
    turmOrt: ['Eine Stadt baust du aus einer eigenen Siedlung.', 'ort'],
    sonderregel: ['Eine Sonderregel erlaubt das hier nicht.', 'modul'],
  };

  class Regelfehler extends Error {
    constructor(message, code) {
      super(message);
      this.name = 'Regelfehler';
      this.code = code || 'regel';
    }
  }

  function fehler(text, code) {
    throw new Regelfehler(text, code);
  }

  /* ----- Kleine Helfer ----- */

  function klon(x) {
    if (x === null || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(klon);
    const neu = {};
    for (const schluessel of Object.keys(x)) {
      if (x[schluessel] !== undefined) neu[schluessel] = klon(x[schluessel]);
    }
    return neu;
  }

  /** Zahl der Karten auf einer Hand, auch in der Kurzform {anzahl:n} aus NH.sicht. */
  function handSumme(hand) {
    if (typeof hand.anzahl === 'number') return hand.anzahl;
    let n = 0;
    for (const r of ROHSTOFFE) n += hand[r] || 0;
    return n;
  }

  const anzahl = liste => (Array.isArray(liste) ? liste.length : liste.anzahl);

  /** Nummer aus einer Aktion lesen. Text wie "12" aus HTML-Attributen ist erlaubt, alles andere ergibt -1. */
  function nummer(x) {
    const n = typeof x === 'string' && x !== '' ? Number(x) : x;
    return Number.isInteger(n) && n >= 0 ? n : -1;
  }

  /** Kartenmenge aus einer Aktion prüfen und in fester Reihenfolge zurückgeben. */
  function kartenLesen(x) {
    const karten = {};
    let summe = 0;
    if (x && typeof x === 'object') {
      for (const r of Object.keys(x)) {
        const gueltig = ROHSTOFFE.includes(r) && Number.isInteger(x[r]) && x[r] >= 0 && x[r] < 100;
        if (!gueltig) fehler('Mit diesen Karten stimmt etwas nicht.', 'karten');
      }
      for (const r of ROHSTOFFE) {
        if (!x[r]) continue;
        karten[r] = x[r];
        summe += x[r];
      }
    }
    return { karten, summe };
  }

  function mengenText(karten) {
    const teile = [];
    for (const r of ROHSTOFFE) {
      if (karten[r]) teile.push(karten[r] + ' ' + (r === 'schafe' && karten[r] === 1 ? 'Schaf' : ROHSTOFFNAME[r]));
    }
    const letztes = teile.pop();
    return teile.length ? teile.join(', ') + ' und ' + letztes : letztes;
  }

  /** Was fehlt auf der Hand, um die Kosten zu zahlen? null, wenn es reicht. */
  function fehlbetrag(hand, kosten) {
    let fehlt = null;
    for (const r of ROHSTOFFE) {
      const n = (kosten[r] || 0) - (hand[r] || 0);
      if (n > 0) (fehlt = fehlt || {})[r] = n;
    }
    return fehlt;
  }

  function mussZahlenKoennen(hand, kosten) {
    const fehlt = fehlbetrag(hand, kosten);
    if (fehlt) fehler(`Dafür ${handSumme(fehlt) === 1 ? 'fehlt' : 'fehlen'} dir ${mengenText(fehlt)}.`, 'kosten');
  }

  /* ===== 2 Zufall =====
     Der ganze Zufall einer Partie steckt in der 32-Bit-Zahl s.rng. */

  function zufall(s) {
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    let x = s.rng;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }

  function verwirbeln(x) {
    x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B);
    x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35);
    return (x ^ (x >>> 16)) >>> 0;
  }

  /** aktion.z einmischen, damit niemand aus dem gespeicherten Spielstand die nächste Zahl vorhersagen kann. */
  function einmischen(s, z) {
    s.rng = verwirbeln(s.rng ^ verwirbeln((Number(z) >>> 0) ^ 0x9E3779B9));
  }

  function startwert(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) return verwirbeln((seed >>> 0) ^ 0x51ED270B);
    let h = 0x811C9DC5;
    for (const zeichen of String(seed === undefined || seed === null ? 'nebelholm' : seed)) {
      h = Math.imul(h ^ zeichen.codePointAt(0), 0x01000193);
    }
    return verwirbeln(h);
  }

  const ganzzahl = (zieh, n) => Math.floor(zieh() * n);

  function mischen(liste, zieh) {
    for (let i = liste.length - 1; i > 0; i--) {
      const j = ganzzahl(zieh, i + 1);
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste;
  }

  /* ===== 3 Karte und Topologie ===== */

  const istWasser = land => land === 'meer' || !!(LAND[land] && LAND[land].wasser);

  // Ecke 0 ist oben, weiter im Uhrzeigersinn. Kante k verbindet Ecke k mit Ecke k+1.
  // Eckpunkte als ganze Zahlen (halbe Feldbreite, halbe Kantenlänge), damit nichts gerundet wird.
  const ECKVERSATZ = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]];
  // Nachbarfeld jenseits von Kante k
  const RICHTUNG = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];

  function baueTopo(karte) {
    const topo = { felder: [], ecken: [], kanten: [] };
    const eckNr = new Map();
    const kantenNr = new Map();

    const eckeBei = (u, v) => {
      const schluessel = u + ',' + v;
      let i = eckNr.get(schluessel);
      if (i === undefined) {
        i = topo.ecken.length;
        eckNr.set(schluessel, i);
        topo.ecken.push({ i, x: u * Math.sqrt(3) / 2, y: v / 2, felder: [], ecken: [], kanten: [] });
      }
      return i;
    };

    const kanteZwischen = (e1, e2) => {
      const a = Math.min(e1, e2), b = Math.max(e1, e2);
      const schluessel = a + ',' + b;
      let i = kantenNr.get(schluessel);
      if (i === undefined) {
        i = topo.kanten.length;
        kantenNr.set(schluessel, i);
        const A = topo.ecken[a], B = topo.ecken[b];
        let winkel = Math.round(Math.atan2(B.y - A.y, B.x - A.x) * 180 / Math.PI);
        if (winkel <= -90) winkel += 180;
        if (winkel > 90) winkel -= 180;
        topo.kanten.push({ i, a, b, x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, winkel, felder: [], kueste: false });
        // ecken[j] und kanten[j] einer Ecke gehören immer zusammen
        A.ecken.push(b); A.kanten.push(i);
        B.ecken.push(a); B.kanten.push(i);
      }
      return i;
    };

    karte.felder.forEach((feld, i) => {
      const { q, r } = feld;
      const ecken = ECKVERSATZ.map(([u, v]) => eckeBei(2 * q + r + u, 3 * r + v));
      const kanten = ecken.map((e, k) => kanteZwischen(e, ecken[(k + 1) % 6]));
      for (const e of ecken) topo.ecken[e].felder.push(i);
      for (const k of kanten) topo.kanten[k].felder.push(i);
      topo.felder.push({ i, x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r, ecken, kanten });
    });

    // Küste ist jede Kante mit Land auf genau einer Seite
    for (const kante of topo.kanten) {
      kante.kueste = kante.felder.filter(f => !istWasser(karte.felder[f].land)).length === 1;
    }
    return topo;
  }

  const topoNachListe = new Map();
  const topoNachKarte = new WeakMap();

  /** Topologie einer Karte. Zwischengespeichert, erkennt aber auch, wenn ein Modul Felder nachträglich ändert. */
  NH.topo = function (karte) {
    const { felder } = karte;
    const bekannt = topoNachKarte.get(karte);
    if (bekannt && bekannt.felder.length === felder.length) {
      let gleich = true;
      for (let i = 0; gleich && i < felder.length; i++) {
        const alt = bekannt.felder[i], neu = felder[i];
        gleich = alt.q === neu.q && alt.r === neu.r && alt.land === neu.land;
      }
      if (gleich) return bekannt.topo;
    }
    let schluessel = '';
    for (const f of felder) schluessel += f.q + ',' + f.r + (istWasser(f.land) ? '~' : ';');
    let topo = topoNachListe.get(schluessel);
    if (!topo) {
      topo = baueTopo(karte);
      if (topoNachListe.size >= 60) topoNachListe.delete(topoNachListe.keys().next().value);
      topoNachListe.set(schluessel, topo);
    }
    topoNachKarte.set(karte, { topo, felder: felder.map(({ q, r, land }) => ({ q, r, land })) });
    return topo;
  };

  /** Von 36 Würfen treffen so viele diese Zahl. */
  const chance = zahl => (zahl ? 6 - Math.abs(7 - zahl) : 0);
  const istHeiss = zahl => zahl === 6 || zahl === 8;

  /** Zahlen verteilen, ohne dass 6/8 oder gleiche Zahlen aneinanderstoßen. null, wenn es nicht aufgeht. */
  function verteileZahlen(nachbarn, plaetze, zahlen, zieh) {
    const zahlAuf = [];
    const offen = mischen(plaetze.slice(), zieh);
    const rest = mischen(zahlen.filter(z => !istHeiss(z)), zieh);
    for (const z of mischen(zahlen.filter(istHeiss), zieh)) {
      const j = offen.findIndex(i => nachbarn[i].every(n => !istHeiss(zahlAuf[n])));
      if (j < 0) return null;
      zahlAuf[offen[j]] = z;
      offen.splice(j, 1);
    }
    for (const i of offen) {
      const j = rest.findIndex(z => nachbarn[i].every(n => zahlAuf[n] !== z));
      if (j < 0) return null;
      zahlAuf[i] = rest[j];
      rest.splice(j, 1);
    }
    return zahlAuf;
  }

  /** Wie unausgewogen ist eine Verteilung? Kleiner ist besser. */
  function unwucht(topo, nachbarn, land, zahlAuf) {
    const summe = {}, felder = {};
    let gesamt = 0, zahlFelder = 0, note = 0;
    land.forEach((l, i) => {
      const r = LAND[l] && LAND[l].rohstoff;
      if (!r) return;
      const c = chance(zahlAuf[i]);
      summe[r] = (summe[r] || 0) + c;
      felder[r] = (felder[r] || 0) + 1;
      gesamt += c;
      zahlFelder += 1;
    });
    // Ziel zwischen „jeder Rohstoff gleich oft“ und „jedes Feld gleich gut“
    const arten = Object.keys(summe);
    for (const r of arten) {
      const ziel = gesamt * (0.6 / arten.length + 0.4 * felder[r] / zahlFelder);
      note += 2 * (summe[r] - ziel) ** 2;
    }
    // Übermächtige Ecken und große Flecken einer Landschaft vermeiden
    for (const ecke of topo.ecken) {
      const c = ecke.felder.reduce((n, f) => n + chance(zahlAuf[f]), 0);
      if (c > 11) note += (c - 11) * 1.5;
      if (ecke.felder.length === 3 && ecke.felder.every(f => land[f] === land[ecke.felder[0]])) note += 6;
    }
    land.forEach((l, i) => {
      const gleiche = nachbarn[i].filter(n => land[n] === l).length;
      if (gleiche > 1) note += (gleiche - 1) * 2;
    });
    return note;
  }

  /** Küstenkanten als geschlossene Ringe in Laufrichtung (mehrere Inseln oder Seen ergeben mehrere Ringe). */
  function kuestenringe(topo) {
    const offen = new Set(topo.kanten.filter(k => k.kueste).map(k => k.i));
    const ringe = [];
    while (offen.size) {
      const ring = [];
      let kante = offen.values().next().value;
      let ecke = topo.kanten[kante].b;
      while (kante !== undefined) {
        ring.push(kante);
        offen.delete(kante);
        kante = topo.ecken[ecke].kanten.find(k => offen.has(k));
        if (kante !== undefined) ecke = topo.kanten[kante].a === ecke ? topo.kanten[kante].b : topo.kanten[kante].a;
      }
      ringe.push(ring);
    }
    return ringe;
  }

  /** Meerfeld [q, r] vor einer Küstenkante. */
  function meerfeldVor(karte, topo, k) {
    const f = topo.kanten[k].felder.find(i => !istWasser(karte.felder[i].land));
    const [dq, dr] = RICHTUNG[topo.felder[f].kanten.indexOf(k)];
    return [karte.felder[f].q + dq, karte.felder[f].r + dr];
  }

  /** Gleichmäßig verteilte Hafenkanten auf einem Ring. Keine zwei teilen eine Ecke oder ein Meerfeld. */
  function hafenkanten(karte, topo, ring, menge, zieh) {
    const meer = ring.map(k => meerfeldVor(karte, topo, k).join());
    const abstand = ring.length / menge;
    let beste = null, besteNote = Infinity;

    for (let versuch = 0; versuch < 30 && besteNote > 0; versuch++) {
      const beginn = zieh() * ring.length;
      const wahl = [], ecken = new Set(), belegt = new Set();
      let schritte = 0;

      const setze = i => {
        if (i === menge) return true;
        const mitte = Math.round(beginn + i * abstand);
        for (const d of [0, 1, -1, 2, -2, 3, -3]) {
          if (++schritte > 2000) return false;
          const stelle = (mitte + d + ring.length) % ring.length;
          const { a, b } = topo.kanten[ring[stelle]];
          if (ecken.has(a) || ecken.has(b) || belegt.has(meer[stelle])) continue;
          wahl.push(stelle); ecken.add(a).add(b); belegt.add(meer[stelle]);
          if (setze(i + 1)) return true;
          wahl.pop(); ecken.delete(a); ecken.delete(b); belegt.delete(meer[stelle]);
        }
        return false;
      };

      if (!setze(0)) continue;
      const sortiert = wahl.slice().sort((x, y) => x - y);
      const luecken = sortiert.map((x, i) => (i ? x - sortiert[i - 1] : x + ring.length - sortiert[menge - 1]));
      const note = Math.max(...luecken) - Math.min(...luecken) - 1;
      if (note < besteNote) { beste = wahl.map(x => ring[x]); besteNote = note; }
    }
    if (!beste && menge > 1) return hafenkanten(karte, topo, ring, menge - 1, zieh);   // zu kurze Küste
    return beste || [];
  }

  function verteileHaefen(karte, topo, arten, zieh) {
    const ringe = kuestenringe(topo).filter(ring => ring.length >= 6);
    const laenge = ringe.reduce((n, ring) => n + ring.length, 0);
    if (!arten.length || !laenge) return [];

    // Häfen anteilig auf die Küstenringe verteilen, Reste an die größten Bruchteile
    const anteile = ringe.map(ring => arten.length * ring.length / laenge);
    const mengen = anteile.map(Math.floor);
    const reihenfolge = anteile.map((x, i) => i).sort((i, j) => (anteile[j] % 1) - (anteile[i] % 1));
    for (let n = arten.length - mengen.reduce((x, y) => x + y, 0), i = 0; n > 0; n--, i++) mengen[reihenfolge[i % ringe.length]]++;
    const kanten = ringe.flatMap((ring, i) => (mengen[i] ? hafenkanten(karte, topo, ring, mengen[i], zieh) : []));

    // Arten so mischen, dass sich Gleiches nicht ballt und kein Rohstoffhafen direkt an seiner besten Quelle liegt
    let beste = null, besteNote = Infinity;
    for (let versuch = 0; versuch < 40; versuch++) {
      const wahl = mischen(arten.slice(), zieh);
      let note = 0;
      kanten.forEach((k, i) => {
        if (wahl[i] === wahl[(i + 1) % kanten.length]) note += 4;
        const { a, b } = topo.kanten[k];
        for (const f of new Set([...topo.ecken[a].felder, ...topo.ecken[b].felder])) {
          const { land, zahl } = karte.felder[f];
          if (LAND[land] && LAND[land].rohstoff === wahl[i]) note += chance(zahl);
        }
      });
      if (note < besteNote) { beste = wahl; besteNote = note; }
    }
    return kanten.map((kante, i) => ({ kante, art: beste[i], feld: meerfeldVor(karte, topo, kante) }));
  }

  function nachbarfelder(felder) {
    const stelle = new Map(felder.map((f, i) => [f.q + ',' + f.r, i]));
    return felder.map(f => RICHTUNG.map(([q, r]) => stelle.get((f.q + q) + ',' + (f.r + r))).filter(n => n !== undefined));
  }

  /** Alle Zahlen der Karte neu und fair auf dieselben Felder verteilen. Landschaften und Häfen bleiben. Ändert die Karte. */
  NH.zahlenMischen = function (karte, zieh) {
    const { felder } = karte, topo = NH.topo(karte), nachbarn = nachbarfelder(felder);
    const land = felder.map(f => f.land);
    const plaetze = felder.map((f, i) => i).filter(i => felder[i].zahl);
    const zahlen = plaetze.map(i => felder[i].zahl);
    let beste = null, besteNote = Infinity;
    for (let versuch = 0, gueltig = 0; versuch < 3000 && gueltig < 40; versuch++) {
      const zahlAuf = verteileZahlen(nachbarn, plaetze, zahlen, zieh);
      if (!zahlAuf) continue;
      gueltig++;
      // Felder, die ihre Zahl behalten würden, zählen als Nachteil, sonst merkt man vom Mischen wenig
      const note = unwucht(topo, nachbarn, land, zahlAuf) + 2 * plaetze.filter(i => zahlAuf[i] === felder[i].zahl).length;
      if (note < besteNote) { beste = zahlAuf; besteNote = note; }
    }
    if (!beste) {                                            // nur auf eigenwilligen Karten denkbar
      const bunt = mischen(zahlen.slice(), zieh);
      beste = [];
      plaetze.forEach((i, j) => { beste[i] = bunt[j]; });
    }
    for (const i of plaetze) felder[i].zahl = beste[i];
  };

  /** Zufällige, faire Karte aus einer Vorgabe {form, felder:[{q, r, land?}], land?, zahlen?, haefen?}.
      Felder mit festem land behalten es. Auch für Module gedacht, die eigene Inseln mitbringen. */
  NH.karteErzeugen = function (vorgabe, zieh) {
    const landzahl = vorgabe.land || LANDSCHAFTEN;
    const zahlen = vorgabe.zahlen || ZAHLEN;
    const vorrat = Object.keys(landzahl).flatMap(l => Array(landzahl[l]).fill(l));
    const felder = vorgabe.felder.map(({ q, r, land }, i) => ({ i, q, r, land: land || null, zahl: null }));
    const freie = felder.filter(f => !f.land);
    if (freie.length !== vorrat.length) {
      throw new Error(`Die Feldliste braucht ${freie.length} Landschaften, vorgegeben sind ${vorrat.length}.`);
    }

    const karte = { form: vorgabe.form, felder, haefen: [] };
    const topo = NH.topo({ felder });
    const nachbarn = nachbarfelder(felder);

    let beste = null, besteNote = Infinity;
    for (let versuch = 0, gueltig = 0; versuch < 6000 && gueltig < 300; versuch++) {
      mischen(vorrat, zieh);
      const land = felder.map(f => f.land);
      freie.forEach((f, i) => { land[f.i] = vorrat[i]; });
      const plaetze = felder.filter(f => LAND[land[f.i]] && LAND[land[f.i]].rohstoff).map(f => f.i);
      const zahlAuf = verteileZahlen(nachbarn, plaetze, zahlen, zieh);
      if (!zahlAuf) continue;
      gueltig++;
      const note = unwucht(topo, nachbarn, land, zahlAuf);
      if (note < besteNote) { beste = { land, zahlAuf }; besteNote = note; }
    }
    if (!beste) throw new Error('Für diese Feldliste lassen sich die Zahlen nicht fair verteilen.');

    felder.forEach((f, i) => {
      f.land = beste.land[i];
      f.zahl = beste.zahlAuf[i] === undefined ? null : beste.zahlAuf[i];
    });
    karte.haefen = verteileHaefen(karte, NH.topo(karte), vorgabe.haefen || HAEFEN, zieh);
    return karte;
  };

  /* ===== 4 Module =====
     Eine Mappe w bündelt Spielstand und aktive Module für die Dauer eines Aufrufs. */

  const MODULE = [];

  NH.modul = function (def) {
    if (!def || typeof def.id !== 'string' || !def.id) throw new Error('Ein Modul braucht eine id.');
    const alt = MODULE.findIndex(m => m.id === def.id);
    if (alt >= 0) MODULE[alt] = def; else MODULE.push(def);
    return def;
  };

  /** Beschreibung einer Logbuchkarte aus einem registrierten Modul (name, text, anzahl), sonst null. */
  NH.logbuchkarte = function (art) {
    const def = MODULE.find(m => m.logbuchkarten && Object.hasOwn(m.logbuchkarten, art));
    return def ? def.logbuchkarten[art] : null;
  };

  function einstellungen(def, gewaehlt) {
    const e = Object.assign({}, gewaehlt);
    const felder = def.einstellungen || {};
    for (const name of Object.keys(felder)) {
      const { typ, min, max, standard } = felder[name];
      if (e[name] === undefined || e[name] === null) e[name] = standard;
      if (typ !== 'zahl') continue;
      let n = Number(e[name]);
      if (!Number.isFinite(n)) n = standard;
      if (min !== undefined) n = Math.max(min, n);
      if (max !== undefined) n = Math.min(max, n);
      e[name] = n;
    }
    return e;
  }

  function mappe(s) {
    const aktiv = [];
    const gewaehlt = s.opt.module;
    if (gewaehlt) {
      for (const def of MODULE) {
        if (gewaehlt[def.id]) aktiv.push({ def, basis: basisKontext(s, def, gewaehlt[def.id]) });
      }
    }
    return { s, aktiv };
  }

  /** Mappe zum reinen Lesen. Schreibt ein Modul beim Lesen in seinen Zustand, trifft es nur eine Kopie. */
  function lesemappe(s) {
    const w = mappe(s);
    return w.aktiv.length ? mappe(Object.assign({}, s, { mod: klon(s.mod), log: s.log.slice() })) : w;
  }

  // Helfer sind Funktionen ohne this, damit Module sie einzeln herausgreifen können: ({ s, gib }) => ...
  function basisKontext(s, def, gewaehlt) {
    return {
      s,
      e: einstellungen(def, gewaehlt),
      get topo() { return NH.topo(s.karte); },
      get mod() { return s.mod[def.id] || (s.mod[def.id] = {}); },
      gib: (p, karten) => ausKontor(s, p, karten),
      nimm: (p, karten) => insKontor(s, p, karten),
      // dieselben Helfer unter eindeutigem Namen, weil gib und nimm bei nachHandel die Karten sind
      ausKontor: (p, karten) => ausKontor(s, p, karten),
      insKontor: (p, karten) => insKontor(s, p, karten),
      zufall: () => zufall(s),
      fehler,
    };
  }

  function kontext(modul, p, zusatz) {
    const k = Object.create(modul.basis);
    k.p = p;
    k.log = eintrag => logge(k.s, Object.assign({ t: 'modul', p, m: modul.def.id }, eintrag));
    return Object.assign(k, zusatz);
  }

  function hatFilter(w, name) {
    return w.aktiv.some(m => m.def.filter && m.def.filter[name]);
  }

  function filter(w, name, wert, p, zusatz) {
    for (const modul of w.aktiv) {
      const f = modul.def.filter;
      if (!f || !f[name]) continue;
      const neu = f[name](wert, kontext(modul, p, zusatz));
      if (neu !== undefined) wert = neu;
    }
    return wert;
  }

  function ereignis(w, name, p, zusatz) {
    let eingriff = false;
    for (const modul of w.aktiv) {
      const e = modul.def.ereignis;
      if (!e || !e[name]) continue;
      e[name](kontext(modul, p, zusatz));
      eingriff = true;
    }
    if (eingriff) laengsterPruefen(w.s);                     // Module dürfen das Wegenetz ändern
  }

  /** Logbuchkarte eines aktiven Moduls suchen. */
  function modulkarte(w, art) {
    for (const modul of w.aktiv) {
      const karten = modul.def.logbuchkarten;
      if (karten && Object.hasOwn(karten, art)) return { modul, karte: karten[art] };
    }
    return null;
  }

  /* ===== 5 Regeln lesen ===== */

  function kostenVon(w, p, was) {
    const kosten = filter(w, 'kosten', Object.assign({}, KOSTEN[was]), p, { was });
    const sauber = {};
    for (const r of ROHSTOFFE) if (kosten[r] > 0) sauber[r] = kosten[r];
    return sauber;
  }

  function kursVon(w, p, rohstoff) {
    const { s } = w, topo = NH.topo(s.karte);
    let kurs = 4;
    for (const hafen of s.karte.haefen) {
      if (hafen.art !== 'alle' && hafen.art !== rohstoff) continue;
      const { a, b } = topo.kanten[hafen.kante];
      const meiner = (s.ecken[a] && s.ecken[a].p === p) || (s.ecken[b] && s.ecken[b].p === p);
      if (meiner) kurs = Math.min(kurs, hafen.art === 'alle' ? 3 : 2);
    }
    return filter(w, 'kurs', kurs, p, { rohstoff });
  }

  const zielVon = (w, p) => filter(w, 'ziel', w.s.opt.ziel, p);

  function punkteVon(w, p) {
    const { s } = w;
    if (s.phase === 'ende' && !Array.isArray(s.spieler[p].logbuch)) {
      // Nach dem Ende liegt alles offen. Eine Teilansicht kennt den Schlussstand aus dem Protokoll.
      const sieg = s.log.find(e => e.t === 'sieg');
      if (sieg) return klon(sieg.stand[p]);
    }
    const teile = [];
    const zahl = {};
    for (const e of Object.keys(s.ecken)) {
      const bau = s.ecken[e];
      if (bau.p === p) zahl[bau.art] = (zahl[bau.art] || 0) + 1;
    }
    for (const art of Object.keys(BAUTEN)) {
      if (zahl[art]) teile.push({ grund: art, n: zahl[art] * BAUTEN[art].punkte, anzahl: zahl[art] });
    }
    if (s.laengster.p === p) teile.push({ grund: 'laengster', n: 2 });
    if (s.lautestes.p === p) teile.push({ grund: 'lautestes', n: 2 });
    const { logbuch } = s.spieler[p];
    if (Array.isArray(logbuch)) {
      const n = logbuch.filter(k => WAHRZEICHEN.includes(k.art)).length;
      if (n) teile.push({ grund: 'wahrzeichen', n, verdeckt: true });
    }
    const liste = filter(w, 'punkte', teile, p);
    let gesamt = 0, offen = 0;
    for (const teil of liste) {
      gesamt += teil.n;
      if (!teil.verdeckt) offen += teil.n;
    }
    return { gesamt, offen, teile: liste };
  }

  /** Längster Weg über eigene Stege. Jede Kante zählt höchstens einmal, Ecken dürfen sich wiederholen.
      An einem fremden Bau endet der Weg, er darf dort aber auch beginnen. */
  function wegLaenge(s, p) {
    const topo = NH.topo(s.karte);
    const eigene = Object.keys(s.kanten).filter(k => s.kanten[k] === p).map(Number);
    const benutzt = new Set();
    let laengste = 0;

    const weiter = (ecke, laenge) => {
      if (laenge > laengste) laengste = laenge;
      const bau = s.ecken[ecke];
      if (laenge && bau && bau.p !== p) return;
      for (const k of topo.ecken[ecke].kanten) {
        if (s.kanten[k] !== p || benutzt.has(k)) continue;
        const { a, b } = topo.kanten[k];
        benutzt.add(k);
        weiter(a === ecke ? b : a, laenge + 1);
        benutzt.delete(k);
        if (laengste === eigene.length) return;
      }
    };

    const ecken = new Set(eigene.flatMap(k => [topo.kanten[k].a, topo.kanten[k].b]));
    for (const ecke of ecken) {
      if (laengste === eigene.length) break;
      weiter(ecke, 0);
    }
    return laengste;
  }

  /** Darf p dort bauen? null heißt ja, sonst [Text, Kürzel]. Kosten und Vorrat prüft der Aufrufer.
      Belegte Plätze sind immer tabu, alles andere kann ein Modul über darfBauen verbieten oder erlauben. */
  function ortFehler(w, p, was, ort, gruendung) {
    const { s } = w, topo = NH.topo(s.karte);
    const amLand = stelle => stelle.felder.some(f => !istWasser(s.karte.felder[f].land));
    let grund = null;

    if (was === 'steg') {
      const kante = topo.kanten[ort];
      if (!kante) return ORT.unbekannt;
      if (s.kanten[ort] !== undefined) return ORT.kanteBelegt;
      if (!amLand(kante)) grund = ORT.wasser;
      else if (gruendung) {
        if (kante.a !== s.gruendung.ecke && kante.b !== s.gruendung.ecke) grund = ORT.stegAnHuette;
      } else {
        const schliesstAn = ecke => {
          const bau = s.ecken[ecke];
          if (bau) return bau.p === p;                       // über fremde Bauten geht es nicht weiter
          return topo.ecken[ecke].kanten.some(k => s.kanten[k] === p);
        };
        if (!schliesstAn(kante.a) && !schliesstAn(kante.b)) grund = ORT.stegAnschluss;
      }
    } else if (was === 'huette') {
      const ecke = topo.ecken[ort];
      if (!ecke) return ORT.unbekannt;
      if (s.ecken[ort]) return ORT.eckeBelegt;
      if (!amLand(ecke)) grund = ORT.wasser;
      else if (ecke.ecken.some(n => s.ecken[n])) grund = ORT.abstand;
      else if (!gruendung && !ecke.kanten.some(k => s.kanten[k] === p)) grund = ORT.huetteAnschluss;
    } else {
      const bau = s.ecken[ort];
      if (!bau || bau.p !== p || bau.art !== 'huette') return ORT.turmOrt;
    }

    const erlaubt = filter(w, 'darfBauen', !grund, p, { was, ort, gruendung: !!gruendung });
    return erlaubt ? null : grund || ORT.sonderregel;
  }

  function orteVon(w, p, was, gruendung) {
    const { s } = w, topo = NH.topo(s.karte);
    const liste = was === 'steg' ? topo.kanten
      : was === 'huette' ? topo.ecken
      : Object.keys(s.ecken).map(e => ({ i: Number(e) }));
    const orte = [];
    for (const { i } of liste) if (!ortFehler(w, p, was, i, gruendung)) orte.push(i);
    return orte;
  }

  const kannSteg = (w, p) => w.s.spieler[p].vorrat.steg > 0 && orteVon(w, p, 'steg').length > 0;

  /** Felder, auf die der Nebel ziehen darf. Sperren die Module alles, gilt keine Sperre. */
  function nebelFelder(w, p) {
    const { s } = w;
    const andere = s.karte.felder.filter(f => f.i !== s.nebel);
    const grund = andere.filter(f => !istWasser(f.land)).map(f => f.i);
    if (!hatFilter(w, 'darfNebel')) return grund;
    const erlaubt = andere.map(f => f.i).filter(feld => filter(w, 'darfNebel', grund.includes(feld), p, { feld }));
    return erlaubt.length ? erlaubt : grund;
  }

  /** Mitspieler, denen p am Nebelfeld eine Karte abnehmen darf. */
  function raubOpfer(w, p) {
    const { s } = w;
    const feld = NH.topo(s.karte).felder[s.nebel];
    const opfer = new Set();
    for (const e of feld ? feld.ecken : []) {
      const bau = s.ecken[e];
      if (bau && bau.p !== p && handSumme(s.spieler[bau.p].hand) > 0) opfer.add(bau.p);
    }
    return [...opfer].sort((x, y) => x - y).filter(o => filter(w, 'darfRauben', true, p, { opfer: o }));
  }

  /** Darf p diese Logbuchkarte jetzt spielen? null heißt ja, sonst [Text, Kürzel]. */
  function logbuchFehler(w, p, art) {
    const { s } = w;
    if (s.dran !== p) return ['Du bist gerade nicht am Zug.', 'dran'];
    if (s.phase !== 'wurf' && s.phase !== 'zug') return [PHASENHINWEIS[s.phase], 'phase'];
    if (WAHRZEICHEN.includes(art)) return ['Wahrzeichen spielst du nicht aus, sie zählen von selbst.', 'wahrzeichen'];

    const { logbuch, vorrat } = s.spieler[p];
    const eigene = Array.isArray(logbuch) ? logbuch.filter(k => k.art === art) : [];
    const fremd = SPIELBAR.includes(art) ? null : modulkarte(w, art);
    if (!eigene.length) return ['Diese Karte hast du nicht im Logbuch.', 'karte'];
    if (!SPIELBAR.includes(art) && !(fremd && fremd.karte.spielen)) return ['Diese Karte spielt man nicht aus.', 'karte'];
    if (s.gespieltImZug) return ['Du hast in diesem Zug schon eine Logbuchkarte gespielt.', 'gespielt'];
    if (!eigene.some(k => k.zug < s.zug)) return ['Frisch gekaufte Karten darfst du erst ab deinem nächsten Zug spielen.', 'frisch'];

    if (art === 'bautrupp') {
      if (vorrat.steg < 1) return [VORRAT_LEER.steg, 'vorrat'];
      if (!orteVon(w, p, 'steg').length) return ['Für deinen Bautrupp gibt es gerade keinen freien Platz.', 'ort'];
    }
    if (art === 'strandgut' && handSumme(s.vorrat) < 1) return ['Das Kontor ist leer.', 'kontor'];
    if (fremd && fremd.karte.erlaubt && !fremd.karte.erlaubt(kontext(fremd.modul, p))) {
      return ['Diese Karte kannst du gerade nicht spielen.', 'modul'];
    }
    return null;
  }

  /** Darf p diese Modulaktion jetzt ausführen? Ohne eigene Regel nur im eigenen Zug nach dem Würfeln. */
  function modulaktionErlaubt(w, modul, aktion, p) {
    if (w.s.phase === 'ende') return false;
    if (aktion.erlaubt) return !!aktion.erlaubt(kontext(modul, p));
    return w.s.phase === 'zug' && w.s.dran === p;
  }

  /* ===== 6 Regeln ausführen ===== */

  function logge(s, eintrag) {
    s.logNr += 1;
    s.log.push(Object.assign({ nr: s.logNr, zug: s.zug }, eintrag));
    if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
    zaehle(s, eintrag);
  }

  /* ----- Zählung für den Rückblick -----
     Das Protokoll ist begrenzt, deshalb zählt s.stat von Anfang an mit. NH.sicht nimmt s.stat heraus,
     solange die Partie läuft. Partien von früher zählen ab der ersten Aktion mit dieser Fassung,
     s.stat.ab nennt den Zug, ab dem gezählt wurde. */
  const SPIELERZAEHLER = ['erwartet', 'ertrag', 'tausch', 'kontor', 'geraubt', 'beraubt', 'abgegeben', 'sieben', 'karten', 'stege'];

  function neueZaehlung(s) {
    return {
      ab: s.zug,
      wuerfe: Array(13).fill(0),                             // Index = Augensumme
      sp: s.spieler.map(() => Object.fromEntries(SPIELERZAEHLER.map(name => [name, 0]))),
    };
  }

  const kartenzahl = karten => Object.values(karten || {}).reduce((n, x) => n + x, 0);

  function zaehle(s, e) {
    if (!s.stat) return;
    const { sp, wuerfe } = s.stat, ich = sp[e.p];
    switch (e.t) {
      case 'wurf': {
        const summe = e.w[0] + e.w[1];
        wuerfe[summe] += 1;
        if (summe === 7) ich.sieben += 1;
        // Erwarteter Ertrag dieses Wurfs in Sechsunddreißigsteln, damit nur ganze Zahlen im Stand liegen
        const topo = NH.topo(s.karte);
        for (const f of s.karte.felder) {
          if (f.i === s.nebel || !f.zahl || !LAND[f.land] || !LAND[f.land].rohstoff) continue;
          for (const ecke of topo.felder[f.i].ecken) {
            const bau = s.ecken[ecke];
            if (bau && BAUTEN[bau.art]) sp[bau.p].erwartet += chance(f.zahl) * BAUTEN[bau.art].ertrag;
          }
        }
        break;
      }
      case 'ertrag': for (const p of Object.keys(e.karten)) sp[p].ertrag += kartenzahl(e.karten[p]); break;
      case 'handel': ich.tausch += 1; sp[e.mit].tausch += 1; break;
      case 'kontor': ich.kontor += 1; break;
      case 'raub': ich.geraubt += 1; sp[e.opfer].beraubt += 1; break;
      case 'abwurf': ich.abgegeben += e.n; break;
      case 'logbuchKauf': ich.karten += 1; break;
      case 'bau': if (e.was === 'steg') ich.stege += 1; break;
      case 'gruendung': if (e.was === 'steg') ich.stege += 1; break;
    }
  }

  /** Karten aus dem Kontor an p, höchstens so viele wie da sind. Liefert, was wirklich ankam. */
  function ausKontor(s, p, karten) {
    const { hand } = s.spieler[p];
    const bekommen = {};
    for (const r of ROHSTOFFE) {
      const n = Math.min(Math.floor(karten[r] || 0), s.vorrat[r]);
      if (n <= 0) continue;
      s.vorrat[r] -= n;
      hand[r] += n;
      bekommen[r] = n;
    }
    return bekommen;
  }

  /** Karten von p zurück ins Kontor, höchstens so viele wie auf der Hand sind. */
  function insKontor(s, p, karten) {
    const { hand } = s.spieler[p];
    const gezahlt = {};
    for (const r of ROHSTOFFE) {
      const n = Math.min(Math.floor(karten[r] || 0), hand[r]);
      if (n <= 0) continue;
      hand[r] -= n;
      s.vorrat[r] += n;
      gezahlt[r] = n;
    }
    return gezahlt;
  }

  function tausche(s, von, an, karten) {
    for (const r of Object.keys(karten)) {
      s.spieler[von].hand[r] -= karten[r];
      s.spieler[an].hand[r] += karten[r];
    }
  }

  function setzeBau(s, p, was, ort) {
    const { vorrat } = s.spieler[p];
    if (was === 'steg') s.kanten[ort] = p;
    else s.ecken[ort] = { p, art: was };
    vorrat[was] -= 1;
    if (was === 'turm') vorrat.huette += 1;
  }

  /** Auszeichnung „Längster Steg“ nach jeder Änderung am Wegenetz neu vergeben. */
  function laengsterPruefen(s) {
    const laengen = s.spieler.map((_, p) => wegLaenge(s, p));
    const beste = Math.max(...laengen);
    const von = s.laengster.p;
    if (beste >= LAENGSTER_AB && von !== null && laengen[von] === beste) {
      s.laengster.n = beste;                                 // Gleichstand bricht den Besitz nicht
      return;
    }
    const vorne = beste >= LAENGSTER_AB ? laengen.flatMap((n, p) => (n === beste ? [p] : [])) : [];
    const p = vorne.length === 1 ? vorne[0] : null;
    if (p === von) return;
    s.laengster = { p, n: p === null ? 0 : beste };
    logge(s, { p, t: 'laengster', n: s.laengster.n, von });
  }

  function lautestesPruefen(s, p) {
    const n = s.spieler[p].gespielt.nebelhorn;
    const { p: von, n: bisher } = s.lautestes;
    if (von === p) s.lautestes.n = n;
    else if (n >= LAUTESTES_AB && n > bisher) {
      s.lautestes = { p, n };
      logge(s, { p, t: 'lautestes', n, von });
    }
  }

  function siegPruefen(w) {
    const { s } = w, p = s.dran;
    // In der Bauphase der anderen ist niemand am Zug. Wer dort sein Ziel erreicht, gewinnt zu Beginn des eigenen Zugs.
    if (s.phase === 'ende' || s.phase === 'gruendung' || s.phase === 'zwischenbau') return;
    const { gesamt } = punkteVon(w, p);
    if (gesamt < zielVon(w, p)) return;
    Object.assign(s, {
      phase: 'ende', sieger: p, angebot: null, anfrage: null, abwurf: {}, opfer: [], frei: 0, freiGelegt: 0, nebelGrund: null, zurueck: null,
    });
    logge(s, { p, t: 'sieg', punkte: gesamt, stand: s.spieler.map((_, i) => punkteVon(w, i)) });
  }

  /** Nächster Schritt der Gründung. Schritte ohne einen einzigen erlaubten Platz entfallen. */
  function gruendungWeiter(w) {
    const { s } = w, g = s.gruendung;
    for (;;) {
      if (g.teil === 'huette' && g.ecke !== null) g.teil = 'steg';
      else {
        g.i += 1;
        g.teil = 'huette';
        g.ecke = null;
      }
      if (g.i >= g.reihe.length) {
        s.gruendung = null;
        zugBeginnen(w, s.start);
        return;
      }
      s.dran = g.reihe[g.i];
      if (orteVon(w, s.dran, g.teil, true).length) return;
    }
  }

  function zugBeginnen(w, p) {
    const { s } = w;
    Object.assign(s, { dran: p, zug: s.zug + 1, phase: 'wurf', wurf: null, gespieltImZug: false, angebot: null, angebotNr: 0, anfrage: null, aktionNr: 0 });
    ereignis(w, 'zugBeginn', p);
    siegPruefen(w);
  }

  /* ----- Bauphase für die anderen, ab 5 Personen -----
     s.bauend nennt alle, die noch bauen dürfen. Sie bauen gleichzeitig, damit niemand einzeln auf jeden warten muss.
     Wer nichts bauen kann, wird nicht gefragt. */

  function kannZwischenbauen(w, p) {
    const { s } = w, { hand, vorrat } = s.spieler[p];
    if (s.stapel.length && !fehlbetrag(hand, kostenVon(w, p, 'logbuch'))) return true;
    return ['steg', 'huette', 'turm'].some(was => vorrat[was] > 0 && !fehlbetrag(hand, kostenVon(w, p, was)) && orteVon(w, p, was).length > 0);
  }

  function zwischenbauBeginnen(w, p) {
    const { s } = w, n = s.spieler.length;
    s.bauend = s.spieler.map((_, i) => (p + 1 + i) % n).filter(q => q !== p);
    s.phase = 'zwischenbau';
    zwischenbauWeiter(w);
  }

  function zwischenbauWeiter(w) {
    const { s } = w;
    if (s.phase !== 'zwischenbau') return;
    s.bauend = s.bauend.filter(q => kannZwischenbauen(w, q));
    if (s.bauend.length) return;
    delete s.bauend;
    zugBeginnen(w, (s.dran + 1) % s.spieler.length);
  }

  const imZwischenbau = (s, p) => s.phase === 'zwischenbau' && s.bauend.includes(p);

  /** Würfeln durch alle wurf-Filter. k.wuerfle() liefert einem Modul einen frischen Wurf,
      der schon durch die vor ihm registrierten Module gelaufen ist. */
  function werfen(w, p, fest) {
    const module = w.aktiv.filter(m => m.def.filter && m.def.filter.wurf);
    const zieh = () => zufall(w.s);
    const wurfBis = (ende, vorgabe) => {
      let wert = vorgabe || [1 + ganzzahl(zieh, 6), 1 + ganzzahl(zieh, 6)];
      for (let i = 0; i < ende; i++) {
        const k = kontext(module[i], p, { wuerfle: () => wurfBis(i), fest: !!vorgabe });
        const neu = module[i].def.filter.wurf(wert, k);
        if (neu !== undefined) wert = neu;
      }
      return wert;
    };
    return wurfBis(module.length, fest);
  }

  function ertragVerteilen(w, summe) {
    const { s } = w, topo = NH.topo(s.karte);
    const anspruch = {};                                     // Rohstoff → Spieler → Menge
    const felder = [];
    for (const { i, land, zahl } of s.karte.felder) {
      if (zahl !== summe || i === s.nebel) continue;
      felder.push(i);
      const rohstoff = LAND[land] && LAND[land].rohstoff;
      if (!rohstoff) continue;
      for (const ecke of topo.felder[i].ecken) {
        const bau = s.ecken[ecke];
        if (!bau) continue;
        const grundmenge = BAUTEN[bau.art] ? BAUTEN[bau.art].ertrag : 0;
        const n = filter(w, 'ertrag', grundmenge, bau.p, { feld: i, ecke, rohstoff, bau: bau.art });
        if (!(n > 0)) continue;
        const wer = anspruch[rohstoff] = anspruch[rohstoff] || {};
        wer[bau.p] = (wer[bau.p] || 0) + Math.floor(n);
      }
    }

    const karten = {}, mangel = [];
    for (const r of ROHSTOFFE) {
      if (!anspruch[r]) continue;
      const wer = Object.keys(anspruch[r]);
      const bedarf = wer.reduce((n, p) => n + anspruch[r][p], 0);
      if (bedarf > s.vorrat[r]) {
        // Reicht nicht für alle, also bekommt niemand etwas. Ein einzelner Spieler bekommt den Rest.
        mangel.push({ rohstoff: r, rest: wer.length > 1 ? 0 : s.vorrat[r] });
        if (wer.length > 1) continue;
      }
      for (const p of wer) {
        const n = ausKontor(s, Number(p), { [r]: anspruch[r][p] })[r];
        if (n) (karten[p] = karten[p] || {})[r] = n;
      }
    }
    logge(s, { p: s.dran, t: 'ertrag', karten, felder });
    for (const { rohstoff, rest } of mangel) logge(s, { p: s.dran, t: 'mangel', rohstoff, rest });
    ereignis(w, 'nachErtrag', s.dran, { ertrag: klon(karten), summe });
  }

  function sieben(w) {
    const { s } = w;
    s.nebelGrund = 'sieben';
    s.zurueck = 'zug';
    s.abwurf = {};
    s.spieler.forEach((spieler, p) => {
      const n = handSumme(spieler.hand);
      if (n > filter(w, 'abwurfGrenze', s.opt.abwurfGrenze, p)) s.abwurf[p] = Math.floor(n / 2);
    });
    if (Object.keys(s.abwurf).length) s.phase = 'abwurf';
    else nebelBeginnen(w);
  }

  function nebelBeginnen(w) {
    w.s.phase = 'nebel';
    if (!nebelFelder(w, w.s.dran).length) nebelBeenden(w.s);  // nur auf winzigen Karten denkbar
  }

  function nebelBeenden(s) {
    s.phase = s.zurueck || 'zug';
    s.zurueck = null;
    s.nebelGrund = null;
    s.opfer = [];
  }

  function raube(s, p, opfer) {
    const { hand } = s.spieler[opfer];
    let n = ganzzahl(() => zufall(s), handSumme(hand));
    const rohstoff = ROHSTOFFE.find(r => (n -= hand[r]) < 0);
    tausche(s, opfer, p, { [rohstoff]: 1 });
    logge(s, { p, t: 'raub', opfer, rohstoff });
  }

  function bautruppBeenden(s) {
    s.phase = s.zurueck || 'zug';
    s.zurueck = null;
    s.frei = 0;
    s.freiGelegt = 0;
  }

  function nachDemBau(w, p, was, ort, zusatz) {
    laengsterPruefen(w.s);
    ereignis(w, 'nachBau', p, Object.assign({ was, ort }, zusatz));
  }

  /* ===== 7 Lesende Schnittstelle ===== */

  /** Auf wen wartet das Spiel? Antworten auf ein Angebot stehen in moeglich(s, p).antworten. */
  NH.wer = function (s) {
    if (s.phase === 'ende') return [];
    if (s.phase === 'abwurf') return Object.keys(s.abwurf).map(Number);
    if (s.phase === 'zwischenbau') return s.bauend.slice();
    return [s.dran];
  };

  NH.kosten = (s, p, was) => kostenVon(lesemappe(s), p, was);
  NH.kurs = (s, p, rohstoff) => kursVon(lesemappe(s), p, rohstoff);
  NH.ziel = (s, p) => zielVon(lesemappe(s), p);
  NH.punkte = (s, p) => punkteVon(lesemappe(s), p);
  NH.stegLaenge = (s, p) => wegLaenge(s, p);
  NH.handSumme = handSumme;

  NH.moeglich = function (s, p) {
    const w = lesemappe(s);
    s = w.s;
    const m = {
      wuerfeln: false, zugEnde: false, bauFertig: false, handeln: false, logbuchKaufen: false,
      gruendung: null,
      orte: { steg: [], huette: [], turm: [] },
      bauen: { steg: false, huette: false, turm: false },
      logbuch: {},
      nebel: [], raub: [], abwerfen: 0, frei: [], freiFertig: false,
      kurse: {}, antworten: false, anfrageAntworten: false,
      module: [],
    };
    for (const art of SPIELBAR) m.logbuch[art] = false;
    for (const { def } of w.aktiv) for (const art of Object.keys(def.logbuchkarten || {})) m.logbuch[art] = false;

    const ich = s.spieler[p];
    if (!ich) return m;                                      // Zuschauer
    for (const r of ROHSTOFFE) m.kurse[r] = kursVon(w, p, r);
    if (s.phase === 'ende') return m;

    const dran = s.dran === p;
    if (s.phase === 'gruendung') {
      if (dran) {
        m.gruendung = s.gruendung.teil;
        m.orte[m.gruendung] = orteVon(w, p, m.gruendung, true);
      }
    } else {
      for (const was of ['steg', 'huette', 'turm']) m.orte[was] = orteVon(w, p, was);
      m.abwerfen = s.abwurf[p] || 0;
      m.antworten = darfAntworten(s, p) && s.angebot.antworten[p] === undefined;
      m.anfrageAntworten = NH.angefragt(s, p) && !s.anfrage.zu && s.anfrage.antworten[p] === undefined;
      if (dran) {
        m.wuerfeln = s.phase === 'wurf';
        if (s.phase === 'wurf' || s.phase === 'zug') {
          for (const art of Object.keys(m.logbuch)) m.logbuch[art] = !logbuchFehler(w, p, art);
        }
        if (s.phase === 'nebel') m.nebel = nebelFelder(w, p);
        if (s.phase === 'raub') m.raub = s.opfer.slice();
        if (s.phase === 'bautrupp') {
          m.frei = ich.vorrat.steg > 0 ? m.orte.steg.slice() : [];
          m.freiFertig = s.freiGelegt > 0 || !m.frei.length;
        }
        if (s.phase === 'zug') {
          m.zugEnde = true;
          m.handeln = handSumme(ich.hand) > 0;
        }
      }
      m.bauFertig = imZwischenbau(s, p);
      if (m.bauFertig || dran && s.phase === 'zug') {
        m.logbuchKaufen = anzahl(s.stapel) > 0 && !fehlbetrag(ich.hand, kostenVon(w, p, 'logbuch'));
        for (const was of ['steg', 'huette', 'turm']) {
          m.bauen[was] = m.orte[was].length > 0 && ich.vorrat[was] > 0 && !fehlbetrag(ich.hand, kostenVon(w, p, was));
        }
      }
    }

    for (const modul of w.aktiv) {
      const aktionen = modul.def.aktionen || {};
      for (const a of Object.keys(aktionen)) {
        if (!modulaktionErlaubt(w, modul, aktionen[a], p)) continue;
        const { titel } = aktionen[a];
        m.module.push({ m: modul.def.id, a, titel: typeof titel === 'function' ? titel(kontext(modul, p)) : titel });
      }
    }
    return m;
  };

  /** Vorschläge aktiver Module für Computergegner. Ein Modul bietet dazu an einer Aktion oder Logbuchkarte
      bot(k) an und liefert die weiteren Felder der Aktion als Objekt, true für keine Felder, sonst nichts. */
  NH.modulVorschlaege = function (s, p) {
    const w = lesemappe(s), vorschlaege = [];
    const hatHinweis = def => [def.aktionen, def.logbuchkarten].some(x => Object.values(x || {}).some(y => y.bot));
    if (!w.aktiv.some(modul => hatHinweis(modul.def))) return vorschlaege;
    const m = NH.moeglich(s, p);
    const frage = (modul, def, aktion) => {
      const felder = def.bot && def.bot(kontext(modul, p));
      if (felder) vorschlaege.push(Object.assign(aktion, felder === true ? {} : felder));
    };
    for (const modul of w.aktiv) {
      const { id, aktionen = {}, logbuchkarten = {} } = modul.def;
      for (const { a } of m.module.filter(x => x.m === id)) frage(modul, aktionen[a], { t: 'modul', p, m: id, a });
      for (const art of Object.keys(logbuchkarten)) if (m.logbuch[art]) frage(modul, logbuchkarten[art], { t: 'logbuch', p, art });
    }
    return vorschlaege;
  };

  /** Was Spieler p sehen darf. Funktioniert auch mit einer Kopie, die schon durch NH.sicht gelaufen ist. */
  NH.sicht = function (s, p) {
    const v = klon(s);
    delete v.rng;
    if (s.phase !== 'ende') delete v.stat;                   // der Rückblick kommt erst zum Schluss
    v.stapel = { anzahl: anzahl(s.stapel) };
    v.spieler.forEach((spieler, i) => {
      if (i === p) return;
      spieler.hand = { anzahl: handSumme(spieler.hand) };
      spieler.logbuch = { anzahl: anzahl(spieler.logbuch) };
    });
    // Was bei einem Raub den Besitzer wechselt, wissen nur die beiden Beteiligten
    for (const e of v.log) if (e.t === 'raub' && e.p !== p && e.opfer !== p) delete e.rohstoff;
    for (const modul of mappe(v).aktiv) {
      const { id, sicht } = modul.def;
      if (sicht && v.mod[id] !== undefined) v.mod[id] = sicht(v.mod[id], kontext(modul, p));
    }
    return v;
  };

  /* ===== 8 Aktionen =====
     Jede Aktion prüft zuerst und verändert erst dann. w.s ist schon die Kopie. */

  function mussDranSein(s, p) {
    if (s.dran !== p) fehler('Du bist gerade nicht am Zug.', 'dran');
  }

  function mussPhase(s, p, phase) {
    if (s.phase === phase && s.dran === p) return;
    mussDranSein(s, p);
    fehler(phase === 'wurf' || s.phase !== 'zug' ? PHASENHINWEIS[s.phase] : 'Das geht gerade nicht.', 'phase');
  }

  /** Bauen und Logbuchkarten kaufen geht im eigenen Zug und in der Bauphase nach dem Zug eines anderen. */
  function mussBauenDuerfen(s, p) {
    if (imZwischenbau(s, p)) return;
    if (s.phase === 'zwischenbau') fehler('Du bist mit dem Bauen schon fertig.', 'phase');
    mussPhase(s, p, 'zug');
  }

  /** Richtet sich das offene Angebot an p? Ohne das Feld an gilt es allen Mitspielern. */
  const gefragt = (s, p) => !!s.angebot && s.angebot.von !== p && !!s.spieler[p] && (!s.angebot.an || s.angebot.an.includes(p));
  NH.gefragt = gefragt;
  /** Dasselbe für die unverbindliche Anfrage. Ältere Spielstände kennen das Feld anfrage noch nicht. */
  NH.angefragt = (s, p) => !!s.anfrage && s.phase !== 'ende' && s.anfrage.von !== p && !!s.spieler[p] && (!s.anfrage.an || s.anfrage.an.includes(p));
  const darfAntworten = (s, p) => gefragt(s, p) && s.phase !== 'ende';

  /** Ausgewählte Handelspartner lesen. undefined heißt: alle Mitspieler. */
  function partnerLesen(s, p, an) {
    if (an === undefined || an === null) return undefined;
    if (!Array.isArray(an) || !an.length || an.some(q => !Number.isInteger(q) || q === p || !s.spieler[q])) fehler('Wähle, wen du fragst.', 'handel');
    const wahl = s.spieler.map((_, q) => q).filter(q => an.includes(q));
    return wahl.length === s.spieler.length - 1 ? undefined : wahl;
  }

  const AKTIONEN = {
    gruenden(w, p, a) {
      const { s } = w, g = s.gruendung;
      mussPhase(s, p, 'gruendung');
      const was = g.teil;
      if (was === 'huette' && a.ecke === undefined) fehler('Setze zuerst deine Siedlung.', 'teil');
      if (was === 'steg' && a.kante === undefined) fehler('Lege jetzt einen Steg an deine neue Siedlung.', 'teil');
      const ort = nummer(was === 'huette' ? a.ecke : a.kante);
      const grund = ortFehler(w, p, was, ort, true);
      if (grund) fehler(...grund);

      setzeBau(s, p, was, ort);
      logge(s, { p, t: 'gruendung', was, ort });
      if (was === 'huette') {
        g.ecke = ort;
        if (g.i >= s.spieler.length) {                       // zweite Hütte bringt den Startertrag
          const karten = {};
          for (const f of NH.topo(s.karte).ecken[ort].felder) {
            const land = LAND[s.karte.felder[f].land];
            if (land && land.rohstoff) karten[land.rohstoff] = (karten[land.rohstoff] || 0) + 1;
          }
          logge(s, { p, t: 'startertrag', karten: ausKontor(s, p, karten) });
        }
      }
      nachDemBau(w, p, was, ort, { gruendung: true });
      gruendungWeiter(w);
    },

    wuerfeln(w, p, a) {
      const { s } = w;
      mussPhase(s, p, 'wurf');
      let fest = null;
      if (a.fest !== undefined && a.fest !== null) {
        if (!s.opt.test) fehler('Feste Würfe gibt es nur im Testspiel.', 'test');
        const gueltig = Array.isArray(a.fest) && a.fest.length === 2 && a.fest.every(n => Number.isInteger(n) && n >= 1 && n <= 6);
        if (!gueltig) fehler('Ein Wurf besteht aus zwei Zahlen von 1 bis 6.', 'test');
        fest = a.fest.slice();
      }
      const wurf = werfen(w, p, fest);
      const summe = wurf[0] + wurf[1];
      s.wurf = [wurf[0], wurf[1]];
      logge(s, { p, t: 'wurf', w: s.wurf.slice() });
      ereignis(w, 'nachWurf', p, { summe });
      if (summe === 7) sieben(w);
      else {
        s.phase = 'zug';
        ertragVerteilen(w, summe);
      }
    },

    abwerfen(w, p, a) {
      const { s } = w;
      const n = s.abwurf[p];
      if (s.phase !== 'abwurf' || !n) fehler('Du musst gerade nichts abgeben.', 'phase');
      const { karten, summe } = kartenLesen(a.karten);
      if (summe !== n) fehler(n === 1 ? 'Gib genau eine Karte ab.' : `Gib genau ${n} Karten ab.`, 'anzahl');
      if (fehlbetrag(s.spieler[p].hand, karten)) fehler('So viele Karten hast du davon nicht.', 'karten');
      insKontor(s, p, karten);
      delete s.abwurf[p];
      logge(s, { p, t: 'abwurf', n });
      if (!Object.keys(s.abwurf).length) nebelBeginnen(w);
    },

    nebel(w, p, a) {
      const { s } = w;
      mussPhase(s, p, 'nebel');
      const feld = nummer(a.feld);
      if (!s.karte.felder[feld]) fehler('Dieses Feld gibt es nicht.', 'feld');
      if (feld === s.nebel) fehler('Die Raubritter müssen auf ein anderes Feld ziehen.', 'feld');
      if (!nebelFelder(w, p).includes(feld)) {
        if (istWasser(s.karte.felder[feld].land)) fehler('Die Raubritter bleiben an Land.', 'feld');
        fehler('Dieses Feld ist gerade vor den Raubrittern geschützt.', 'modul');
      }
      s.nebel = feld;
      const grund = s.nebelGrund;
      logge(s, { p, t: 'nebel', feld, grund });
      ereignis(w, 'nachNebel', p, { feld, grund });
      const opfer = raubOpfer(w, p);
      if (opfer.length > 1) {
        s.phase = 'raub';
        s.opfer = opfer;
      } else {
        if (opfer.length) raube(s, p, opfer[0]);
        nebelBeenden(s);
      }
    },

    raub(w, p, a) {
      const { s } = w;
      mussPhase(s, p, 'raub');
      const opfer = nummer(a.opfer);
      if (!s.opfer.includes(opfer)) fehler('Hier kannst du dieser Person keine Karte abnehmen.', 'opfer');
      raube(s, p, opfer);
      nebelBeenden(s);
    },

    bauen(w, p, a) {
      const { s } = w, { was } = a;
      mussBauenDuerfen(s, p);
      if (!Object.hasOwn(MATERIAL, was)) fehler('Das kann man nicht bauen.', 'was');
      const ich = s.spieler[p], ort = nummer(a.ort);
      if (ich.vorrat[was] < 1) fehler(VORRAT_LEER[was], 'vorrat');
      const kosten = kostenVon(w, p, was);
      mussZahlenKoennen(ich.hand, kosten);
      const grund = ortFehler(w, p, was, ort);
      if (grund) fehler(...grund);
      insKontor(s, p, kosten);
      setzeBau(s, p, was, ort);
      logge(s, { p, t: 'bau', was, ort });
      nachDemBau(w, p, was, ort);
      zwischenbauWeiter(w);
    },

    logbuchKaufen(w, p, a) {
      const { s } = w, ich = s.spieler[p];
      mussBauenDuerfen(s, p);
      if (!s.stapel.length) fehler('Der Logbuchstapel ist leer.', 'stapel');
      const kosten = kostenVon(w, p, 'logbuch');
      mussZahlenKoennen(ich.hand, kosten);
      insKontor(s, p, kosten);
      if (a.z !== undefined && a.z !== null) mischen(s.stapel, () => zufall(s));
      ich.logbuch.push({ art: s.stapel.pop(), zug: s.zug });
      logge(s, { p, t: 'logbuchKauf' });
      zwischenbauWeiter(w);
    },

    logbuch(w, p, a) {
      const { s } = w, ich = s.spieler[p], { art } = a;
      const grund = logbuchFehler(w, p, art);
      if (grund) fehler(...grund);
      const eintrag = { p, t: 'logbuch', art };

      if (art === 'strandgut') {
        const { karten, summe } = kartenLesen(a.nimm);
        const menge = Math.min(2, handSumme(s.vorrat));      // ein fast leeres Kontor gibt weniger her
        if (summe !== menge) fehler(menge === 2 ? 'Nimm genau 2 Rohstoffe.' : 'Im Kontor liegt nur noch eine Karte.', 'anzahl');
        if (fehlbetrag(s.vorrat, karten)) fehler('Davon hat das Kontor nicht genug.', 'kontor');
        eintrag.nimm = karten;
      }
      if (art === 'strandvogt') {
        if (!ROHSTOFFE.includes(a.rohstoff)) fehler('Nenne einen Rohstoff.', 'rohstoff');
        eintrag.rohstoff = a.rohstoff;
        eintrag.beute = {};
      }

      ich.logbuch.splice(ich.logbuch.findIndex(k => k.art === art && k.zug < s.zug), 1);
      ich.gespielt[art] = (ich.gespielt[art] || 0) + 1;
      s.gespieltImZug = true;

      if (art === 'strandgut') ausKontor(s, p, eintrag.nimm);
      if (art === 'strandvogt') {
        s.spieler.forEach((spieler, q) => {
          const n = spieler.hand[a.rohstoff];
          if (q === p || !n) return;
          tausche(s, q, p, { [a.rohstoff]: n });
          eintrag.beute[q] = n;
        });
      }
      logge(s, eintrag);

      if (art === 'nebelhorn') {
        lautestesPruefen(s, p);
        s.nebelGrund = 'horn';
        s.zurueck = s.phase;
        nebelBeginnen(w);
      } else if (art === 'bautrupp') {
        Object.assign(s, { zurueck: s.phase, phase: 'bautrupp', frei: 2, freiGelegt: 0 });
      } else {
        const fremd = SPIELBAR.includes(art) ? null : modulkarte(w, art);
        if (fremd) {
          fremd.karte.spielen(kontext(fremd.modul, p), klon(a));
          laengsterPruefen(s);
        }
      }
    },

    freiSteg(w, p, a) {
      const { s } = w, ort = nummer(a.kante);
      mussPhase(s, p, 'bautrupp');
      if (s.spieler[p].vorrat.steg < 1) fehler(VORRAT_LEER.steg, 'vorrat');
      const grund = ortFehler(w, p, 'steg', ort);
      if (grund) fehler(...grund);
      setzeBau(s, p, 'steg', ort);
      s.frei -= 1;
      s.freiGelegt += 1;
      logge(s, { p, t: 'bau', was: 'steg', ort, frei: true });
      nachDemBau(w, p, 'steg', ort, { frei: true });
      if (s.frei < 1 || !kannSteg(w, p)) bautruppBeenden(s);
    },

    freiFertig(w, p) {
      const { s } = w;
      mussPhase(s, p, 'bautrupp');
      if (!s.freiGelegt && kannSteg(w, p)) fehler('Lege zuerst mindestens einen Steg.', 'frei');
      bautruppBeenden(s);
    },

    kontor(w, p, a) {
      const { s } = w, { gib, nimm } = a;
      mussPhase(s, p, 'zug');
      if (!ROHSTOFFE.includes(gib) || !ROHSTOFFE.includes(nimm)) fehler('Wähle, was du tauschen möchtest.', 'rohstoff');
      if (gib === nimm) fehler('Wähle zwei verschiedene Rohstoffe.', 'rohstoff');
      const kurs = kursVon(w, p, gib);
      if (s.spieler[p].hand[gib] < kurs) fehler(`Für diesen Tausch brauchst du ${mengenText({ [gib]: kurs })}.`, 'kosten');
      if (s.vorrat[nimm] < 1) fehler('Davon hat das Kontor gerade nichts mehr.', 'kontor');
      insKontor(s, p, { [gib]: kurs });
      ausKontor(s, p, { [nimm]: 1 });
      logge(s, { p, t: 'kontor', gib, kurs, nimm });
      ereignis(w, 'nachHandel', p, { mit: null, gib: { [gib]: kurs }, nimm: { [nimm]: 1 } });
    },

    angebot(w, p, a) {
      const { s } = w;
      mussPhase(s, p, 'zug');
      const gib = kartenLesen(a.gib), nimm = kartenLesen(a.nimm);
      if (!gib.summe || !nimm.summe) fehler('Beide Seiten müssen mindestens eine Karte geben.', 'handel');
      if (ROHSTOFFE.some(r => gib.karten[r] && nimm.karten[r])) fehler('Ein Rohstoff darf nicht auf beiden Seiten stehen.', 'handel');
      mussZahlenKoennen(s.spieler[p].hand, gib.karten);
      const an = partnerLesen(s, p, a.an);
      s.angebotNr += 1;
      s.angebot = { nr: s.angebotNr, von: p, gib: gib.karten, nimm: nimm.karten, ...(an && { an }), antworten: {} };
    },

    antwort(w, p, a) {
      const { s } = w;
      if (!s.angebot) fehler('Es liegt gerade kein Angebot auf dem Tisch.', 'angebot');
      if (s.angebot.von !== p && !gefragt(s, p)) fehler('Dieses Angebot geht nicht an dich.', 'angebot');
      if (!darfAntworten(s, p)) fehler('Auf dein eigenes Angebot antworten die anderen.', 'angebot');
      if (a.nr !== undefined && a.nr !== s.angebot.nr) fehler('Das Angebot hat sich inzwischen geändert.', 'angebot');
      if (a.ja) mussZahlenKoennen(s.spieler[p].hand, s.angebot.nimm);
      s.angebot.antworten[p] = !!a.ja;
    },

    handeln(w, p, a) {
      const { s } = w, mit = nummer(a.mit);
      mussPhase(s, p, 'zug');
      if (!s.angebot) fehler('Es liegt gerade kein Angebot auf dem Tisch.', 'angebot');
      if (s.angebot.antworten[mit] !== true) fehler('Dafür brauchst du erst eine Zusage.', 'angebot');
      const { gib, nimm } = s.angebot;
      mussZahlenKoennen(s.spieler[p].hand, gib);
      if (fehlbetrag(s.spieler[mit].hand, nimm)) fehler('Dein Handelspartner hat die Karten nicht mehr.', 'handel');
      tausche(s, p, mit, gib);
      tausche(s, mit, p, nimm);
      s.angebot = null;
      s.anfrage = null;
      logge(s, { p, t: 'handel', mit, gib, nimm });
      ereignis(w, 'nachHandel', p, { mit, gib: klon(gib), nimm: klon(nimm) });
    },

    angebotWeg(w, p) {
      const { s } = w;
      mussDranSein(s, p);
      if (!s.angebot) fehler('Es liegt gerade kein Angebot auf dem Tisch.', 'angebot');
      s.angebot = null;
    },

    /** Unverbindlich herumfragen: art „suche“ (wer hat das?) oder „biete“ (wer will das?). Es wechseln keine Karten.
        Antworten sind freiwillig und dürfen geflunkert sein, deshalb wird hier nie eine Hand geprüft. */
    anfrage(w, p, a) {
      const { s } = w;
      mussPhase(s, p, 'zug');
      if (a.art !== 'suche' && a.art !== 'biete') fehler('Wähle, ob du etwas suchst oder anbietest.', 'handel');
      if (!ROHSTOFFE.includes(a.rohstoff)) fehler('Wähle, worum es geht.', 'rohstoff');
      const an = partnerLesen(s, p, a.an);
      s.anfrage = { nr: s.zug * 1000 + s.aktionNr, von: p, art: a.art, rohstoff: a.rohstoff, ...(an && { an }), antworten: {} };
      logge(s, { p, t: 'anfrage', art: a.art, rohstoff: a.rohstoff, ...(an && { an }) });
    },

    anfrageAntwort(w, p, a) {
      const { s } = w;
      if (!s.anfrage || s.anfrage.zu || (a.nr !== undefined && a.nr !== s.anfrage.nr)) fehler('Diese Anfrage ist schon vorbei.', 'anfrage');
      if (!NH.angefragt(s, p)) fehler('Diese Anfrage geht nicht an dich.', 'anfrage');
      s.anfrage.antworten[p] = !!a.ja;
    },

    /** Nicht länger auf Antworten warten. Mit weg verschwindet die Anfrage ganz. */
    anfrageZu(w, p, a) {
      const { s } = w;
      mussDranSein(s, p);
      if (!s.anfrage) fehler('Diese Anfrage ist schon vorbei.', 'anfrage');
      if (a.weg) s.anfrage = null;
      else s.anfrage.zu = true;
    },

    zugEnde(w, p) {
      const { s } = w;
      mussPhase(s, p, 'zug');
      s.angebot = null;
      s.anfrage = null;
      ereignis(w, 'zugEnde', p);
      siegPruefen(w);
      if (s.phase === 'ende') return;
      logge(s, { p, t: 'zugEnde' });
      if (istGross(s.spieler.length)) zwischenbauBeginnen(w, p);
      else zugBeginnen(w, (p + 1) % s.spieler.length);
    },

    /** Bauphase: p möchte nichts (mehr) bauen */
    bauFertig(w, p) {
      const { s } = w;
      if (!imZwischenbau(s, p)) fehler('Das geht gerade nicht.', 'phase');
      s.bauend = s.bauend.filter(q => q !== p);
      zwischenbauWeiter(w);
    },

    modul(w, p, a) {
      const { s } = w;
      const modul = w.aktiv.find(m => m.def.id === a.m);
      const aktionen = modul && modul.def.aktionen;
      const aktion = aktionen && Object.hasOwn(aktionen, a.a) ? aktionen[a.a] : null;
      if (!aktion) fehler('Diese Sonderaktion gibt es in dieser Partie nicht.', 'modul');
      if (!modulaktionErlaubt(w, modul, aktion, p)) fehler('Das geht gerade nicht.', 'modul');
      aktion.anwenden(kontext(modul, p), klon(a));
      laengsterPruefen(s);
    },
  };

  /** Eine Aktion ausführen. Liefert einen neuen Spielstand, der alte bleibt in jedem Fall unberührt. */
  NH.anwenden = function (s, aktion) {
    const a = aktion || {};
    const art = a.t || a.typ || a.aktion;                    // vereinbart ist t, wie im Protokoll
    if (typeof art !== 'string' || !Object.hasOwn(AKTIONEN, art)) fehler('Diese Aktion gibt es nicht.', 'aktion');
    if (typeof s.rng !== 'number') fehler('Mit einer Teilansicht lässt sich nicht weiterspielen.', 'sicht');
    const p = nummer(a.p);
    if (!s.spieler[p]) fehler('Diesen Platz am Tisch gibt es nicht.', 'spieler');
    if (s.phase === 'ende') fehler(PHASENHINWEIS.ende, 'ende');

    const w = mappe(klon(s));
    if (a.z !== undefined && a.z !== null) einmischen(w.s, a.z);
    w.s.aktionNr += 1;
    if (!w.s.stat) w.s.stat = neueZaehlung(w.s);             // Partie von früher
    AKTIONEN[art](w, p, a);
    siegPruefen(w);
    return w.s;
  };

  /* ===== 9 Neue Partie ===== */

  const leereHand = n => Object.fromEntries(ROHSTOFFE.map(r => [r, n]));

  function neuerSpieler(vorgabe, i) {
    const v = klon(vorgabe || {});
    const wappen = NH.wappenLesen(v.wappen);
    if (wappen) v.wappen = wappen; else delete v.wappen;
    return Object.assign(v, {                                // Zusatzfelder der Oberfläche bleiben erhalten
      name: v.name || `Spieler ${i + 1}`,
      crew: v.crew || CREWS[i % CREWS.length],
      typ: v.typ === 'bot' ? 'bot' : 'mensch',
      hand: leereHand(0),
      logbuch: [],
      gespielt: Object.fromEntries(SPIELBAR.map(art => [art, 0])),
      vorrat: Object.assign({}, MATERIAL),
    });
  }

  function optionen(opt) {
    const standard = { ziel: 10, form: 'rund', abwurfGrenze: 7, module: {} };
    const o = Object.assign({}, standard, klon(opt || {}));
    for (const name of ['ziel', 'abwurfGrenze']) if (!Number.isFinite(o[name])) o[name] = standard[name];
    const module = {};
    for (const id of Object.keys(o.module || {})) {
      if (o.module[id]) module[id] = typeof o.module[id] === 'object' ? o.module[id] : {};
    }
    o.module = module;
    return o;
  }

  NH.neu = function ({ spieler, opt, seed } = {}) {
    if (!Array.isArray(spieler) || spieler.length < 2 || spieler.length > CREWS.length) {
      fehler(`Am Tisch ist Platz für 2 bis ${CREWS.length} Spieler.`, 'spieler');
    }
    const gross = istGross(spieler.length);
    const s = {
      v: 1,
      opt: optionen(opt),
      rng: startwert(seed),
      karte: null,
      spieler: spieler.map(neuerSpieler),
      ecken: {}, kanten: {},
      nebel: null,
      vorrat: leereHand(gross ? GROSS.kontor : KONTOR),
      stapel: [],
      phase: 'gruendung',
      dran: 0, start: 0, zug: 0,
      gruendung: null,
      wurf: null,
      gespieltImZug: false,
      abwurf: {},
      nebelGrund: null,
      zurueck: null,
      opfer: [],
      frei: 0, freiGelegt: 0,
      laengster: { p: null, n: 0 }, lautestes: { p: null, n: 0 },
      anfrage: null,                                         // unverbindliches Herumfragen vor einem Angebot
      angebot: null, angebotNr: 0,                           // angebotNr zählt die Angebote dieses Zuges
      aktionNr: 0,                                           // Aktionen in diesem Zug, begrenzt Computergegner
      sieger: null,
      log: [], logNr: 0,
      mod: {},
    };
    const vorgabe = (gross ? FORMEN_GROSS : FORMEN)[s.opt.form];
    if (!vorgabe) fehler('Diese Inselform gibt es nicht.', 'form');

    const w = mappe(s);
    const zieh = () => zufall(s);
    for (const { def } of w.aktiv) s.mod[def.id] = {};

    s.karte = NH.karteErzeugen(Object.assign({}, vorgabe, { form: s.opt.form }, gross && { land: GROSS.land, zahlen: GROSS.zahlen, haefen: GROSS.haefen }), zieh);
    s.karte = filter(w, 'karte', s.karte, null, { opt: s.opt });
    s.karte.haefen = s.karte.haefen || [];
    s.karte.felder.forEach((f, i) => { f.i = i; });
    const geysir = s.karte.felder.find(f => f.land === 'geysir');
    s.nebel = geysir ? geysir.i : null;

    const stapel = [];
    const lege = (art, n) => { for (let i = 0; i < n; i++) stapel.push(art); };
    const grundstapel = NH.stapelFuer(spieler.length);
    for (const art of Object.keys(grundstapel)) lege(art, grundstapel[art]);
    for (const { def } of w.aktiv) {
      for (const art of Object.keys(def.logbuchkarten || {})) lege(art, def.logbuchkarten[art].anzahl || 0);
    }
    s.stapel = mischen(filter(w, 'stapel', stapel, null, { opt: s.opt }), zieh);

    const n = s.spieler.length;
    s.start = s.dran = ganzzahl(zieh, n);
    const hin = s.spieler.map((_, i) => (s.start + i) % n);
    s.gruendung = { reihe: [...hin, ...hin.slice().reverse()], i: 0, teil: 'huette', ecke: null };
    s.stat = neueZaehlung(s);
    logge(s, { p: s.start, t: 'start' });
    ereignis(w, 'start', s.start);
    return s;
  };

  Object.assign(NH, {
    ROHSTOFFE, LAND, KOSTEN, MATERIAL, KONTOR, BAUTEN, STAPEL, WAHRZEICHEN, FORMEN, CREWS, MODULE, WAPPEN, Regelfehler,
  });
})();
