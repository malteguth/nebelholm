/* Nebelholm – Kartengalerie und Regelseite */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const { h, sym, blatt, marke, figur, wappen } = NH.ui;

  const seite = (titel, ...inhalt) =>
    h('main.seite', null,
      h('header.leiste', null, h('button.rund', { type: 'button', 'aria-label': 'Zurück zum Start', html: sym.zurueck, onclick: () => NH.ui.geh('') }), h('h1', null, titel)),
      h('div.seite-inhalt', null, inhalt));

  /** Karten groß zeigen, wischbar, Tippen dreht um */
  const gross = (ids, start) => {
    const bahn = h('div.bahn', { tabindex: '0', 'aria-label': 'Karten, seitlich wischen' });
    for (const id of ids) {
      const k = NH.karten[id];
      const rueck = k.gruppe === 'rohstoff' ? 'ruecken' : k.gruppe === 'logbuch' ? 'rueckenLogbuch' : null;
      const dreh = h('button.drehkarte', { type: 'button', 'aria-label': rueck ? `${k.name} umdrehen` : k.name }, h('span.vorn', { html: NH.karte(id) }), rueck && h('span.hinten', { html: NH.karte(rueck) }));
      if (rueck) dreh.addEventListener('click', () => dreh.classList.toggle('um'));
      bahn.append(h('div.halt', { 'data-id': id }, dreh));
    }
    const zeige = (i, weich = true) => bahn.children[i]?.scrollIntoView({ behavior: weich ? 'smooth' : 'instant', inline: 'center', block: 'nearest' });
    const jetzt = () => Math.round(bahn.scrollLeft / bahn.clientWidth);
    const b = blatt({
      klasse: 'schau', titel: '',
      inhalt: h('div', null, bahn, h('div.schau-tasten', null,
        h('button.rund', { type: 'button', 'aria-label': 'Vorige Karte', html: sym.zurueck, onclick: () => zeige(Math.max(0, jetzt() - 1)) }),
        h('span', null, 'Tippen dreht die Karte um'),
        h('button.rund.weiter', { type: 'button', 'aria-label': 'Nächste Karte', html: sym.zurueck, onclick: () => zeige(Math.min(ids.length - 1, jetzt() + 1)) }))),
    });
    bahn.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowRight') { ev.preventDefault(); zeige(Math.min(ids.length - 1, jetzt() + 1)); } if (ev.key === 'ArrowLeft') { ev.preventDefault(); zeige(Math.max(0, jetzt() - 1)); } });
    requestAnimationFrame(() => zeige(ids.indexOf(start), false));
    return b;
  };

  const anzahl = { nebelhorn: 14, bautrupp: 2, strandgut: 2, strandvogt: 2 };
  const reihe = (ids) => h('div.kartenreihe', null, ids.map((id) => {
    const k = NH.karten[id];
    const n = k.gruppe === 'rohstoff' ? 19 : anzahl[id] || 1;
    return h('figure', null,
      h('button.kartenknopf', { type: 'button', 'aria-label': `${k.name} groß ansehen`, html: NH.karte(id), onclick: () => gross(ids, id) }),
      h('figcaption', null, k.name, k.gruppe === 'rohstoff' || k.gruppe === 'logbuch' ? h('span', null, ` ${n} mal`) : null));
  }));

  const galerie = () => {
    const teil = (titel, text, ...inhalt) => h('section.band', null, h('h2', null, titel), h('p', null, text), inhalt);
    const landschaften = [['hain', 'Kiefernhain', 'Holz', 4], ['grube', 'Lehmgrube', 'Lehm', 3], ['wiese', 'Salzwiese', 'Schafe', 4], ['halm', 'Halmfeld', 'Stroh', 4], ['basalt', 'Basaltkluft', 'Stein', 3], ['geysir', 'Wüste', 'nichts, hier lagern die Raubritter', 1]];
    const zahlen = { hain: 8, grube: 5, wiese: 10, halm: 9, basalt: 6 };
    return seite('Karten und Material',
      teil('Rohstoffe', 'Was die Insel hergibt. Auf jeder Karte ist das Werkzeug der Ernte rot.', reihe(['holz', 'lehm', 'schafe', 'stroh', 'stein', 'ruecken'])),
      teil('Logbuch, Aktionen', 'Gekaufte Überraschungen. Eine davon darfst du pro Zug spielen.', reihe(['nebelhorn', 'bautrupp', 'strandgut', 'strandvogt', 'rueckenLogbuch'])),
      teil('Logbuch, Wahrzeichen', 'Jedes zählt verdeckt einen Punkt.', reihe(['sternwarte', 'raeucherei', 'bootswerft', 'badehaus', 'glockenturm'])),
      teil('Auszeichnungen und Bauplan', 'Je zwei Punkte für den längsten Steg und das lauteste Horn. Der Bauplan zeigt alle Kosten.', reihe(['laengster', 'lautestes', 'bauplan'])),
      teil('Landfelder', '19 Felder werden für jede Partie neu gemischt. Zu fünft oder zu sechst sind es 30.', h('div.felderreihe', null, landschaften.map(([id, name, was, n]) => h('figure', null, h('div', { html: `<svg viewBox="-92 -104 184 212" role="img" aria-label="${name}">${G.feld(id, 0)}${zahlen[id] ? G.setze(G.zahl(zahlen[id]), 0, 38) : ''}${id === 'geysir' ? G.setze(G.nebel(), 0, 34, 0.8) : ''}</svg>` }), h('figcaption', null, name, h('span', null, ` ${n} mal`), h('small', null, 'liefert ' + was)))))),
      teil('Mannschaften', 'Sechs Tiere, sechs Farben. Jede hat 15 Stege, 5 Siedlungen und 4 Städte.', h('div.crewreihe', null, Object.entries(G.crews).map(([id, c]) => h('figure', null, h('div.crewbild', { html: wappen(id, 44) + figur('steg', id, 30) + figur('huette', id, 52) + figur('turm', id, 78) }), h('figcaption', null, c.name))))),
    );
  };

  const regeln = () => {
    const kosten = (m) => h('span.kosten', null, Object.entries(m).flatMap(([r, n]) => Array.from({ length: n }, () => h('i', { html: marke(r, 24) }))));
    const teil = (titel, ...i) => h('section.regel', null, h('h2', null, titel), i);
    return seite('Spielregeln',
      h('div.regelseite', null,
        teil('Worum es geht', h('p', null, 'Aus dem Nebel ist eine Insel aufgetaucht. Ihr besiedelt sie mit Stegen, Siedlungen und Städten. Wer in seinem Zug zuerst 10 Punkte hat, gewinnt.')),
        teil('Gründung', h('p', null, 'Reihum setzt jeder eine Siedlung und einen Steg daneben, danach noch einmal in umgekehrter Reihenfolge. Die zweite Siedlung bringt sofort einen Rohstoff von jedem Feld, an das sie grenzt. Zwischen zwei Bauten muss immer mindestens eine Ecke frei bleiben.')),
        teil('Dein Zug', h('ol', null,
          h('li', null, h('b', null, 'Würfeln.'), ' Alle Felder mit der gewürfelten Zahl liefern. Eine Siedlung bringt 1 Karte, eine Stadt 2.'),
          h('li', null, h('b', null, 'Handeln und bauen'), ' in beliebiger Reihenfolge und so oft du kannst.'),
          h('li', null, h('b', null, 'Zug beenden.')))),
        teil('Zu fünft und zu sechst', h('p', null, 'Die Insel hat dann 30 statt 19 Felder, und es gibt mehr Häfen und Karten. Nach jedem Zug folgt eine kurze Bauphase: Alle anderen dürfen gleichzeitig bauen und Logbuchkarten kaufen, aber nicht handeln und nichts ausspielen. Gefragt wird nur, wer etwas bauen kann. Wer dabei das Punkteziel erreicht, gewinnt, sobald der eigene Zug beginnt.')),
        teil('Bauen', h('div.kostentafel', null,
          [['Steg', 'steg', NH.KOSTEN?.steg || { holz: 1, lehm: 1 }, 'schließt an eigene Bauten an'], ['Siedlung', 'huette', NH.KOSTEN?.huette || { holz: 1, lehm: 1, schafe: 1, stroh: 1 }, '1 Punkt'], ['Stadt', 'turm', NH.KOSTEN?.turm || { stein: 3, stroh: 2 }, '2 Punkte, ersetzt eine Siedlung'], ['Logbuchkarte', null, NH.KOSTEN?.logbuch || { schafe: 1, stroh: 1, stein: 1 }, 'Aktion oder verdeckter Punkt']]
            .map(([n, f, k, t]) => h('div.kostenzeile', null, h('div.bild', { html: f ? figur(f, 'krabbe', f === 'turm' ? 54 : f === 'steg' ? 26 : 42) : NH.ui.logbuchZeichen(46) }), h('div', null, h('b', null, n), kosten(k), h('small', null, t)))))),
        teil('Wenn eine 7 fällt', h('p', null, 'Niemand erntet. Wer mehr als 7 Rohstoffe auf der Hand hat, verliert die Hälfte. Danach schickst du die Raubritter auf ein anderes Feld. Dort gibt es keinen Ertrag mehr, bis sie weiterziehen, und du ziehst einem Nachbarn dieses Felds eine Karte.')),
        teil('Handeln', h('p', null, 'Mit dem Kontor tauschst du 4 gleiche Rohstoffe gegen 1 beliebigen. An einem Hafen sind es 3, an einem Rohstoffhafen nur 2 der abgebildeten Sorte. Mit deinen Mitspielern kannst du frei verhandeln, solange du am Zug bist. Dein Angebot geht an alle, oder du suchst dir aus, wen du fragst. Du kannst auch erst unverbindlich herumfragen, wer etwas hat oder braucht. Bei der Antwort darf geflunkert werden, erst ein angenommenes Angebot gilt.')),
        teil('Logbuch', h('p', null, 'Pro Zug darfst du eine Karte spielen, auch schon vor dem Würfeln. Frisch gekaufte Karten müssen einen Zug warten.'),
          h('ul', null, ['nebelhorn', 'bautrupp', 'strandgut', 'strandvogt'].map((id) => h('li', null, h('b', null, NH.karten[id].name + '.'), ' ' + NH.karten[id].text)), h('li', null, h('b', null, 'Wahrzeichen.'), ' Zählt 1 Punkt und bleibt verdeckt, bis du gewinnst.'))),
        teil('Auszeichnungen', h('p', null, 'Der längste Steg ab 5 Teilen ohne Abzweige bringt 2 Punkte. Das lauteste Horn ab 3 gespielten Sturmhörnern ebenfalls. Beide wechseln erst, wenn jemand wirklich mehr hat.')),
        NH.MODULE?.length ? teil('Sonderregeln', h('p', null, 'Diese könnt ihr vor jeder Partie einzeln zuschalten.'), h('ul', null, NH.MODULE.map((m) => h('li', null, h('b', null, m.name + '.'), ' ' + m.text)))) : null,
        h('p.fussnote', null, 'Nebelholm ist ein eigenes Spiel mit eigener Welt, eigenen Texten und eigener Grafik. Die Regeln folgen dem bekannten Prinzip von Insel-Siedlerspielen.')));
  };

  Object.assign(NH.ui, { seite, galerie, regeln, grosseKarten: gross });
})();
