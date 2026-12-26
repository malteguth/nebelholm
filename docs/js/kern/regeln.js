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
})();
