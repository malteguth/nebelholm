/* Nebelholm, mitgelieferte Sonderregeln

   Jede Sonderregel ist ein Modul (SPEC.md, Abschnitt 5). Aktiv ist sie, wenn s.opt.module[id] existiert.

   Kurzanleitung für eigene Regeln
     filter      ändern einen Wert der Engine. Nichts zurückgeben heißt, der Wert bleibt.
     ereignis    läuft nach einem Schritt und darf k.s verändern.
     aktionen    neue Knöpfe für Spieler, erreichbar über die Aktion {t:'modul', p, m, a}.
     logbuchkarten  neue Karten für den Logbuchstapel.
     k           enthält s, p, e (Einstellungen), topo, mod (eigener Zustand s.mod[id]),
                 gib(p, karten), nimm(p, karten), log({text}), zufall(), fehler(text).
   Eigener Zustand gehört nach k.mod, ist reines JSON und für alle Spieler sichtbar.
   Zufall nur über k.zufall(), sonst laufen die Spielstände der Mitspieler auseinander.

   Die Reihenfolge der Registrierung zählt. Der Würfelstapel steht vor dem ruhigen Start,
   damit beim Neuwürfeln einer Sieben wieder vom Stapel gezogen wird. */
(function () {
  'use strict';

  const NH = globalThis.NH;

  NH.modul({
    id: 'sanfterNebel',
    name: 'Ehrenkodex',
    text: 'Die Raubritter verschonen Felder, an denen jemand mit wenigen Punkten baut. So wird niemand gleich am Anfang ausgebremst.',
    einstellungen: {
      grenze: { name: 'Schutz bis', typ: 'zahl', min: 2, max: 4, standard: 2 },
    },
    filter: {
      // Sind alle Felder gesperrt, hebt die Engine die Sperre von selbst auf.
      darfNebel(wert, { s, e, topo, feld }) {
        const geschuetzt = topo.felder[feld].ecken.some(ecke => {
          const bau = s.ecken[ecke];
          return bau && NH.punkte(s, bau.p).offen <= e.grenze;
        });
        return geschuetzt ? false : wert;
      },
    },
  });

  NH.modul({
    id: 'wuerfelstapel',
    name: 'Würfelstapel',
    text: 'Statt zu würfeln zieht ihr aus einem gemischten Stapel mit allen 36 Kombinationen. Sind nur noch 5 übrig, wird neu gemischt. Glück und Pech gleichen sich so schneller aus.',
    filter: {
      wurf(wert, { mod, zufall, log, fest }) {
        if (fest) return wert;                               // vorgegebener Wurf im Testspiel
        if (!mod.rest || mod.rest.length <= 5) {
          if (mod.rest) log({ text: 'Der Würfelstapel wird neu gemischt.' });
          mod.rest = Array.from({ length: 36 }, (_, i) => i);
        }
        // Gezogen wird zufällig aus dem Rest. So verrät der Spielstand keine Reihenfolge.
        const [karte] = mod.rest.splice(Math.floor(zufall() * mod.rest.length), 1);
        return [1 + Math.floor(karte / 6), 1 + karte % 6];
      },
    },
  });

  NH.modul({
    id: 'ruhigerStart',
    name: 'Ruhiger Start',
    text: 'In den ersten Runden wird eine Sieben neu gewürfelt. Die Raubritter bleiben so lange in der Wüste.',
    einstellungen: {
      runden: { name: 'Ruhige Runden', typ: 'zahl', min: 1, max: 5, standard: 2 },
    },
    filter: {
      wurf(wert, { s, e, wuerfle, log }) {
        const runde = Math.ceil(s.zug / s.spieler.length);
        if (runde > e.runden || wert[0] + wert[1] !== 7) return wert;
        let neu = wert;
        for (let i = 0; i < 100 && neu[0] + neu[1] === 7; i++) neu = wuerfle();
        log({ text: 'Ruhiger Start, die Sieben wird neu gewürfelt.' });
        return neu;
      },
    },
  });

  /* ----- Inselereignisse -----
     Ein Ereignis gilt immer eine ganze Runde, vom Startspieler bis zum letzten. So hat jeder genau einen Zug
     damit. Eine Runde vorher wird es angekündigt, damit alle planen können.
     Zustand in s.mod.inselereignisse
       jetzt, bald  {art, land?, ware?} oder null
       fertig       Spieler, die Händler oder Dorffest in dieser Runde schon genutzt haben
       rest         Ereignisse, die noch nicht dran waren. Erst wenn alle durch sind, beginnt es von vorn. */

  const INSEL = 'inselereignisse';
  const LANDNAME = { hain: 'Kiefernhaine', grube: 'Lehmgruben', wiese: 'Salzwiesen', halm: 'Halmfelder', basalt: 'Basaltklüfte' };
  const WARE = { holz: 'Holz', lehm: 'Lehm', schafe: 'Schaf', stroh: 'Stroh', stein: 'Stein' };
  const MEHRZAHL = Object.assign({}, WARE, { schafe: 'Schafe' });

  const EREIGNISSE = {
    ernte: {
      name: 'Reiche Ernte',
      text: x => `Alle ${LANDNAME[x.land]} liefern jedem Bau 1 Karte mehr.`,
    },
    haendler: {
      name: 'Fahrender Händler',
      text: x => `Jeder darf in seinem Zug einmal 2 gleiche Karten gegen 1 ${WARE[x.ware]} tauschen.`,
    },
    biber: {
      name: 'Biber am Werk',
      text: () => 'Die Biber schleppen Bauholz weg. Jeder Steg kostet 1 Holz mehr.',
    },
    richtfest: {
      name: 'Richtfest',
      text: () => 'Alle packen mit an. Siedlungen und Städte kosten 1 Stroh weniger.',
    },
    dorffest: {
      name: 'Dorffest',
      text: () => 'Jeder darf sich in seinem Zug 1 Rohstoff nach Wahl aus dem Kontor holen.',
    },
    zechgelage: {
      name: 'Zechgelage',
      text: () => 'Die Distelbande ist satt und müde. Bei einer Sieben muss niemand Karten abgeben.',
    },
    markttag: {
      name: 'Markttag',
      text: () => 'Das Kontor tauscht für alle 3 gleiche Karten gegen 1.',
    },
  };

  const rundeVon = s => Math.ceil(s.zug / s.spieler.length);
  const laeuft = (mod, art) => !!mod.jetzt && mod.jetzt.art === art;

  /** Landschaft für die reiche Ernte. Es kommen nur die infrage, an denen die meisten Spieler bauen. */
  function ernteland(s, topo, zufall) {
    const spieler = {};
    for (const { i, land, zahl } of s.karte.felder) {
      if (!LANDNAME[land] || !zahl) continue;
      const wer = spieler[land] = spieler[land] || new Set();
      for (const e of topo.felder[i].ecken) if (s.ecken[e]) wer.add(s.ecken[e].p);
    }
    const laender = Object.keys(spieler);
    const meiste = Math.max(...laender.map(l => spieler[l].size));
    const wahl = laender.filter(l => spieler[l].size === meiste);
    return wahl[Math.floor(zufall() * wahl.length)];
  }

  function auslosen({ s, mod, topo, zufall }) {
    if (!mod.rest || !mod.rest.length) {
      // Nach einem Durchgang nicht zweimal hintereinander dasselbe
      mod.rest = Object.keys(EREIGNISSE).filter(art => art !== mod.zuletzt);
    }
    const [art] = mod.rest.splice(Math.floor(zufall() * mod.rest.length), 1);
    mod.zuletzt = art;
    const x = { art };
    if (art === 'ernte') x.land = ernteland(s, topo, zufall);
    if (art === 'haendler') x.ware = NH.ROHSTOFFE[Math.floor(zufall() * NH.ROHSTOFFE.length)];
    return x;
  }

  const beschreibe = x => (x && EREIGNISSE[x.art] ? Object.assign({ name: EREIGNISSE[x.art].name, text: EREIGNISSE[x.art].text(x) }, x) : null);

  /** Für die Anzeige: {jetzt, bald}, jeweils {art, name, text, land?, ware?} oder null. Ohne die Sonderregel null. */
  NH.inselereignis = function (s) {
    const mod = s.opt.module && s.opt.module[INSEL] && s.mod[INSEL];
    return mod ? { jetzt: beschreibe(mod.jetzt), bald: beschreibe(mod.bald) } : null;
  };

  /** Einmal je Runde im eigenen Zug nach dem Würfeln */
  const darfNutzen = (art, { s, p, mod }) => s.phase === 'zug' && s.dran === p && laeuft(mod, art) && !mod.fertig.includes(p);
  const zahlbar = (s, p, ware) => NH.ROHSTOFFE.filter(r => r !== ware && s.spieler[p].hand[r] >= 2);
  const vorhanden = s => NH.ROHSTOFFE.filter(r => s.vorrat[r] > 0);

  NH.modul({
    id: INSEL,
    name: 'Inselereignisse',
    text: 'Alle paar Runden ist auf der Insel etwas los, zum Beispiel eine reiche Ernte oder ein fahrender Händler. Es gilt eine ganze Runde für alle und wird eine Runde vorher angekündigt.',
    einstellungen: {
      abstand: { name: 'Runden bis zum nächsten', typ: 'zahl', min: 2, max: 6, standard: 3 },
    },
    ereignis: {
      zugBeginn(k) {
        const { s, p, e, mod, log } = k;
        if (p !== s.start) return;
        const runde = rundeVon(s);
        mod.jetzt = null;
        mod.fertig = [];
        if (runde % e.abstand === 0 && mod.bald) {
          mod.jetzt = mod.bald;
          mod.bald = null;
          const { name, text } = beschreibe(mod.jetzt);
          log({ p: null, ereignis: mod.jetzt, text: `${name}! ${text}` });
        }
        if ((runde + 1) % e.abstand === 0) {
          mod.bald = auslosen(k);
          const { name } = beschreibe(mod.bald);
          log({ p: null, ereignis: mod.bald, bald: true, text: `In der nächsten Runde kommt: ${name}.` });
        }
      },
    },
    filter: {
      ertrag(menge, { s, mod, feld }) {
        if (menge > 0 && laeuft(mod, 'ernte') && s.karte.felder[feld].land === mod.jetzt.land) return menge + 1;
      },
      kosten(kosten, { mod, was }) {
        if (was === 'steg' && laeuft(mod, 'biber')) return Object.assign({}, kosten, { holz: (kosten.holz || 0) + 1 });
        if ((was === 'huette' || was === 'turm') && laeuft(mod, 'richtfest')) return Object.assign({}, kosten, { stroh: (kosten.stroh || 0) - 1 });
      },
      kurs(kurs, { mod }) {
        if (laeuft(mod, 'markttag')) return Math.min(kurs, 3);
      },
      abwurfGrenze(grenze, { mod }) {
        if (laeuft(mod, 'zechgelage')) return Infinity;
      },
    },
    /* wahl(s, p) beschreibt der Oberfläche, welchen Rohstoff der Spieler dazu aussuchen soll */
    aktionen: {
      haendler: {
        titel: 'Zum Händler',
        erlaubt: k => darfNutzen('haendler', k) && k.s.vorrat[k.mod.jetzt.ware] > 0 && zahlbar(k.s, k.p, k.mod.jetzt.ware).length > 0,
        wahl(s, p) {
          const { ware } = s.mod[INSEL].jetzt;
          return { titel: 'Fahrender Händler', text: `Wovon gibst du 2 Karten für 1 ${WARE[ware]}?`, knopf: 'Tauschen', rohstoffe: zahlbar(s, p, ware) };
        },
        anwenden({ s, p, mod, gib, nimm, log, fehler }, { rohstoff }) {
          const { ware } = mod.jetzt;
          if (!zahlbar(s, p, ware).includes(rohstoff)) fehler('Der Händler möchte 2 gleiche Karten von dir.', 'karten');
          const gezahlt = nimm(p, { [rohstoff]: 2 });
          const bekommen = gib(p, { [ware]: 1 });
          mod.fertig.push(p);
          log({ gib: gezahlt, nimm: bekommen, text: `${s.spieler[p].name} tauscht beim Händler 2 ${MEHRZAHL[rohstoff]} gegen 1 ${WARE[ware]}.` });
        },
        bot({ s, p, mod }) {
          const { ware } = mod.jetzt;
          return NH.bot.besterTausch(s, p, zahlbar(s, p, ware).map(r => ({ rohstoff: r, gib: { [r]: 2 }, nimm: { [ware]: 1 } })));
        },
      },
      dorffest: {
        titel: 'Zum Dorffest',
        erlaubt: k => darfNutzen('dorffest', k) && vorhanden(k.s).length > 0,
        wahl: s => ({ titel: 'Dorffest', text: 'Welchen Rohstoff nimmst du vom Fest mit?', knopf: 'Mitnehmen', rohstoffe: vorhanden(s) }),
        anwenden({ s, p, mod, gib, log, fehler }, { rohstoff }) {
          if (!vorhanden(s).includes(rohstoff)) fehler('Such dir einen Rohstoff aus, den das Kontor noch hat.', 'rohstoff');
          const bekommen = gib(p, { [rohstoff]: 1 });
          mod.fertig.push(p);
          log({ nimm: bekommen, text: `${s.spieler[p].name} nimmt vom Dorffest 1 ${WARE[rohstoff]} mit.` });
        },
        bot: ({ s, p }) => NH.bot.besterTausch(s, p, vorhanden(s).map(r => ({ rohstoff: r, gib: {}, nimm: { [r]: 1 } }))),
      },
    },
  });

  /* ----- Neue Zahlen -----
     Zählt die Siebener aller Spieler zusammen. Ist die gewählte Anzahl erreicht, wandern alle Zahlen auf andere
     Felder, noch bevor die Raubritter versetzt werden. Zustand: s.mod.neueZahlen.n = Siebener seit dem letzten Mal */

  const ZAHLEN = 'neueZahlen';

  /** Für die Anzeige: {n, von} oder null, wenn die Sonderregel nicht gilt */
  NH.zahlenwechsel = function (s) {
    const e = s.opt.module && s.opt.module[ZAHLEN];
    return e ? { n: (s.mod[ZAHLEN] && s.mod[ZAHLEN].n) || 0, von: Number(e.anzahl) || 3 } : null;
  };

  NH.modul({
    id: ZAHLEN,
    name: 'Neue Zahlen',
    text: 'Nach einer festen Anzahl von Siebenern werden alle Zahlen neu auf die Felder gemischt. Gezählt werden die Siebener aller Spieler zusammen. Landschaften, Bauten und Raubritter bleiben, wo sie sind.',
    einstellungen: {
      anzahl: { name: 'Siebener bis zum Mischen', typ: 'zahl', min: 1, max: 10, standard: 3 },
    },
    ereignis: {
      nachWurf({ s, e, mod, summe, zufall, log }) {
        if (summe !== 7) return;
        mod.n = (mod.n || 0) + 1;
        if (mod.n < e.anzahl) return;
        mod.n = 0;
        NH.zahlenMischen(s.karte, zufall);
        log({ p: null, zahlen: true, text: 'Alle Zahlen auf der Insel werden neu gemischt.' });
      },
    },
  });

  /* ----- Räuber-Anteil -----
     Zustand: s.mod.raeuberAnteil.p = wer die Raubritter zuletzt versetzt hat, egal ob mit einer Sieben oder dem Sturmhorn */

  const ANTEIL = 'raeuberAnteil';

  /** Für Anzeige und Computergegner: Wer bekommt den Anteil? null = niemand, undefined = Sonderregel aus */
  NH.anteilVon = function (s) {
    if (!s.opt.module || !s.opt.module[ANTEIL]) return undefined;
    const mod = s.mod[ANTEIL];
    return mod && mod.p !== undefined ? mod.p : null;
  };

  NH.modul({
    id: ANTEIL,
    name: 'Räuber-Anteil',
    text: 'Wer die Raubritter zuletzt versetzt hat, bekommt einen Anteil: Fällt die Zahl ihres Feldes und hätte dort jemand geerntet, erhält diese Person 1 Rohstoff des Feldes. Die Besitzer gehen wie immer leer aus.',
    ereignis: {
      nachNebel({ p, mod }) { mod.p = p; },
      nachErtrag({ s, topo, mod, summe, gib, log }) {
        const feld = s.karte.felder[s.nebel];
        if (mod.p === undefined || !feld || feld.zahl !== summe) return;
        const { rohstoff } = NH.LAND[feld.land] || {};
        if (!rohstoff || !topo.felder[feld.i].ecken.some(ecke => s.ecken[ecke])) return;
        const nimm = gib(mod.p, { [rohstoff]: 1 });
        if (nimm[rohstoff]) log({ p: mod.p, nimm, anteil: feld.i, text: `${s.spieler[mod.p].name} bekommt 1 ${WARE[rohstoff]} als Räuber-Anteil.` });
      },
    },
  });
})();
