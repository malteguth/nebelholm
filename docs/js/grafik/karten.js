/* Nebelholm – Kartenrahmen, Rückseiten, Übersichtskarte und Verzeichnis aller Karten.
   NH.karte(id) liefert ein fertiges <svg> im Format 300 x 420. */
(() => {
  const NH = globalThis.NH;
  const { F, p, l, k, e, re, g, setze, schnitt, platte, kerbe, kerben, zeichen, hex, z } = NH.g;
  const T = F.tinte;
  const TITEL = 'font-family="Skranji, \'Trebuchet MS\', sans-serif" font-weight="700"';
  const TEXT = 'font-family="\'Alegreya Sans\', \'Trebuchet MS\', sans-serif"';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const svg = (inhalt, titel) => `<svg class="karte" viewBox="0 0 300 420" role="img" aria-label="${esc(titel)}" xmlns="http://www.w3.org/2000/svg">${inhalt}</svg>`;
  const papier = (farbe = F.papier) => re(0, 0, 300, 420, farbe, 'rx="18"') + re(0.75, 0.75, 298.5, 418.5, 'none', `rx="17.4" stroke="${T}" stroke-opacity=".16" stroke-width="1.5"`);

  /** Rohstoffkarte: Vollbild, Namensband unten, Sechseck-Zeichen oben links */
  const rohstoff = (id, name, herkunft) => {
    const c = F[id];
    const feld = platte(11, 11, 278, 398, id.length * 13 + 5, 1.5, 9);
    let t = papier();
    t += schnitt(feld, NH.g.szenen[id]() +
      p('M8 352C40 346 62 351 96 349C140 346 176 352 214 348C246 345 270 350 292 347L292 412L8 412Z', c[1]) +
      p(Array.from({ length: 13 }, (_, i) => kerbe(14 + i * 21.5, 357 + (i % 3) * 1.6, 15, (i % 2 ? 0.03 : -0.03), 1)).join(''), c[0]));
    t += `<text x="150" y="388" text-anchor="middle" ${TITEL} font-size="35" fill="${F.papier}">${name}</text>`;
    t += `<text x="150" y="402.5" text-anchor="middle" ${TEXT} font-size="13.5" font-weight="500" fill="${c[3]}">${herkunft}</text>`;
    t += setze(p(hex(29), F.papier) + p(hex(25.4), c[1]) + setze(zeichen[id](F.papier, c[1]), 0, 0, 1.42), 41, 45);
    return svg(t, `Rohstoffkarte ${name}`);
  };

  /** Text grob auf Zeilen verteilen (Alegreya Sans, mittlere Zeichenbreite 0,455 em) */
  const umbruch = (text, breite, groesse) => {
    const max = breite / (groesse * 0.455);
    const zeilen = [''];
    for (const w of text.split(' ')) {
      const a = zeilen[zeilen.length - 1];
      if (a && (a + ' ' + w).length > max) zeilen.push(w);
      else zeilen[zeilen.length - 1] = a ? a + ' ' + w : w;
    }
    return zeilen;
  };

  /** Logbuchkarte: Bild oben (x 11..289, y 11..245), darunter eine linierte Seite */
  const logbuch = (id, { name, text, spruch, art, farbe, tief }) => {
    let t = papier();
    for (let y = 296; y < 404; y += 19) t += l(`M44 ${y}H284`, F.meerHell, 0.8, 'opacity=".28"');
    t += l('M35 256V408', F.rot, 1.1, 'opacity=".55"');
    for (const y of [280, 332, 384]) t += k(20.5, y, 5.2, F.meerTief) + k(21.1, y + 0.7, 3.9, '#0B3841');
    const szene = NH.g.szenen[id];
    t += schnitt(platte(11, 11, 278, 234, id.length * 7 + 3, 1.5, 9), szene ? szene() : re(0, 0, 300, 260, F.meerHell));
    const breite = art.length * 7.4 + 22;
    t += p(`M44 235Q44 232 47 232L${44 + breite} 232L${50 + breite} 243.5L${44 + breite} 255L47 255Q44 255 44 252Z`, farbe) + `<text x="54" y="248.4" ${TEXT} font-weight="800" font-size="14" fill="${F.papier}">${art}</text>`;
    t += `<text x="44" y="284" ${TITEL} font-size="27" fill="${T}">${name}</text>`;
    const zeilen = umbruch(text, 238, 16.6);
    let y = 310;
    for (const w of zeilen) { t += `<text x="44" y="${y}" ${TEXT} font-weight="500" font-size="16.6" fill="${T}">${w}</text>`; y += 19; }
    if (spruch) {
      y = Math.max(y + 2, 348 + (3 - Math.min(3, umbruch(spruch, 238, 14.4).length)) * 17);
      for (const w of umbruch(spruch, 238, 14.4)) { t += `<text x="44" y="${y}" ${TEXT} font-style="italic" font-size="14.4" fill="#4A636A">${w}</text>`; y += 17; }
    }
    return svg(t, `Logbuchkarte ${name}`);
  };

  /** Auszeichnung: Vollbild mit rotem Rahmen und Siegel */
  const auszeichnung = (id, { name, text }) => {
    let t = papier(F.rot);
    t += schnitt(platte(11, 11, 278, 398, id.length * 5 + 1, 1.5, 9), (NH.g.szenen[id] ? NH.g.szenen[id]() : re(0, 0, 300, 420, F.meerHell)) +
      p('M8 336C48 330 70 335 104 333C146 330 178 336 214 332C246 329 270 334 292 331L292 412L8 412Z', F.rotTief) + p(Array.from({ length: 13 }, (_, i) => kerbe(14 + i * 21.5, 341 + (i % 3) * 1.6, 15, (i % 2 ? 0.03 : -0.03), 1)).join(''), F.rot));
    t += `<text x="150" y="373" text-anchor="middle" ${TITEL} font-size="28" fill="${F.papier}">${name}</text>`;
    t += umbruch(text, 270, 15).map((w, i) => `<text x="150" y="${394 + i * 15.5}" text-anchor="middle" ${TEXT} font-weight="500" font-size="14.6" fill="#FBD9CF">${w}</text>`).join('');
    t += setze(k(0, 0, 31, F.papier) + k(0, 0, 27, F.messing) + k(0, 0, 27, 'none', `stroke="${F.klippe[1]}" stroke-width="2" stroke-dasharray="3 3.1"`) + `<text x="0" y="9.6" text-anchor="middle" ${TITEL} font-size="32" fill="${T}">2</text>` , 249, 51, 1, 8);
    return svg(t, `Auszeichnung ${name}, 2 Punkte`);
  };

  /** Rückseite der Rohstoffkarten: Wellenmuster mit Leuchtfeuer */
  const ruecken = () => {
    let t = papier();
    let w = '';
    for (let r = 0; r < 23; r++) for (let c = 0; c < 11; c++) {
      const x = c * 30 + (r % 2 ? 15 : 0) - 8, y = 26 + r * 18;
      w += k(x, y, 17, r % 2 ? F.meer : '#0C515C') + k(x, y, 12.4, 'none', `stroke="${F.meerHell}" stroke-width="1.7"`) + k(x, y, 7.6, 'none', `stroke="${F.meerHell}" stroke-width="1.5" opacity=".75"`) + k(x, y, 3, F.meerHell, 'opacity=".75"');
    }
    const licht = NH.g.strahlen({ x: 150, y: 168, von: 30, bis: 108, n: 30, farbe: '#FFE9A8', breite: 2.6, seed: 14 });
    t += schnitt(platte(11, 11, 278, 398, 77, 1.5, 9), re(0, 0, 300, 420, F.meer) + w +
      setze(p(hex(112), F.papier) + p(hex(105), F.meerTief), 150, 210) +
      schnitt(hex(105).replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_, b, x, y) => `${b}${+x + 150} ${+y + 210}`), licht + p(NH.g.welle(40, 260, 268, 4, 30, 330, 0.2), F.meer) + p(NH.g.welle(40, 260, 284, 4, 36, 330, 0.7), F.meerHell) + p('M104 272C118 256 134 258 150 257C170 256 186 258 198 272C176 282 126 282 104 272Z', '#24474F') + setze(NH.g.leuchtturm({ fels: false }), 150, 264, 1.12)));
    return svg(t, 'Rückseite der Rohstoffkarten');
  };
  /** Rückseite der Logbuchkarten: roter Einband, Bullauge mit dem Wappen der Distelbande */
  const rueckenLogbuch = () => {
    let t = papier();
    const ecke = (x, y, d) => setze(p('M0 0H46C40 14 34 18 22 22C18 34 14 40 0 46Z', F.messing) + p('M0 0H46C44 5 41.6 8.6 39 11.4L11.4 39C8.6 41.6 5 44 0 46Z', F.klippe[2], 'opacity=".5"') + k(11, 11, 3, F.klippe[1]), x, y, 1, d);
    t += schnitt(platte(11, 11, 278, 398, 41, 1.5, 9), re(0, 0, 300, 420, F.rot) + kerben({ x: 0, y: 0, w: 300, h: 420, winkel: 1.57, abstand: 11, laenge: 26, breite: 1.4, farbe: F.rotTief, seed: 200, dichte: 0.45 }) +
      re(11, 0, 26, 420, F.rotTief) + l('M43 14V406', F.rotHell, 1.4, 'stroke-dasharray="7 6" opacity=".8"') + p(platte(58, 34, 212, 352, 12, 1, 8), 'none', `stroke="${F.messing}" stroke-width="2.4"`) +
      ecke(289, 11, 90) + ecke(289, 409, 180) +
      k(164, 212, 84, F.tinte, 'opacity=".25"') + k(164, 208, 82, F.messing) + k(164, 208, 82, 'none', `stroke="${F.klippe[1]}" stroke-width="3"`) + k(164, 208, 66, F.tinte) +
      Array.from({ length: 12 }, (_, i) => k(164 + Math.cos(i * 0.5236) * 74, 208 + Math.sin(i * 0.5236) * 74, 3.2, F.klippe[1])).join(''));
    const id = NH.g.uid('b');
    t += `<clipPath id="${id}"><circle cx="164" cy="208" r="63"/></clipPath><g clip-path="url(#${id})">${re(90, 130, 150, 150, F.meerHell)}${p(NH.g.welle(90, 240, 236, 4, 24, 290, 0.4), F.meer)}${setze(NH.g.distelwappen(), 164, 208, 2.1)}</g>`;
    t += l('M116 172C124 158 138 150 154 147', F.papier, 4, 'opacity=".7"');
    return svg(t, 'Rückseite der Logbuchkarten');
  };
  /** Übersicht der Baukosten */
  const bauplan = () => {
    let t = papier();
    t += schnitt(platte(11, 11, 278, 398, 19, 1.5, 9), re(0, 0, 300, 420, '#E7F1EC') + re(0, 0, 300, 66, F.meer) + kerben({ x: 0, y: 8, w: 300, h: 60, winkel: 0, abstand: 12, laenge: 24, breite: 1.5, farbe: '#1B7480', seed: 6, dichte: 0.6 }) + p('M0 66C60 61 120 69 180 65C230 62 260 68 300 65V80H0Z', '#E7F1EC'));
    t += `<text x="150" y="49" text-anchor="middle" ${TITEL} font-size="31" fill="${F.papier}">Bauplan</text>`;
    const fig = NH.g.figur;
    const zeilen = [
      ['Steg', { holz: 1, lehm: 1 }, '', () => setze(fig.steg('krabbe'), 58, 0, 0.92, -14)],
      ['Siedlung', { holz: 1, lehm: 1, schafe: 1, stroh: 1 }, '1', () => setze(fig.huette('krabbe'), 58, 6, 1.02)],
      ['Stadt', { stein: 3, stroh: 2 }, '2', () => setze(fig.turm('krabbe'), 58, 24, 0.86)],
      ['Logbuchkarte', { schafe: 1, stroh: 1, stein: 1 }, '', () => setze(re(-19, -28, 38, 54, T, 'rx="6"') + re(-16.4, -25.4, 32.8, 48.8, F.rot, 'rx="4"') + k(0, -1, 12, F.messing) + k(0, -1, 9, F.meerHell) + setze(NH.g.distelwappen(), 0, -1, 0.34), 58, 0, 1, -7)],
    ];
    zeilen.forEach(([name, kosten, nutzen, bild], i) => {
      const y = 116 + i * 82;
      if (i) t += l(`M30 ${y - 41}H270`, F.meer, 1.2, 'opacity=".25" stroke-dasharray="2 6"');
      t += g(bild(), `transform="translate(0 ${y})"`);
      t += `<text x="106" y="${y - 9}" ${TITEL} font-size="21" fill="${T}">${name}</text>`;
      if (nutzen) t += k(261, y - 14, 15, F.messing) + k(261, y - 14, 15, 'none', `stroke="${F.klippe[1]}" stroke-width="1.6" stroke-dasharray="2.4 2.3"`) + `<text x="261" y="${y - 7.4}" text-anchor="middle" ${TITEL} font-size="19" fill="${T}">${nutzen}</text>`;
      let x = 118;
      for (const [r, n] of Object.entries(kosten)) for (let j = 0; j < n; j++) { t += setze(p(hex(14.6), F[r][1]) + setze(zeichen[r](F.papier, F[r][1]), 0, 0, 0.78), x, y + 15); x += 30; }
    });
    t += `<text x="261" y="191" text-anchor="middle" ${TEXT} font-weight="700" font-size="12.5" fill="${F.meer}">Punkte</text>`.replace('y="191"', 'y="162"');
    return svg(t, 'Bauplan mit allen Kosten');
  };

  NH.g.rahmen = { svg, papier, TITEL, TEXT, esc, umbruch, logbuch, auszeichnung, rohstoff };
  const AKTION = { art: 'Aktion', farbe: F.meer }, WAHR = { art: 'Wahrzeichen', farbe: '#9A6410', text: 'Zählt 1 Punkt. Bleibt verdeckt, bis du gewinnst.' };
  const LB = {
    nebelhorn: { ...AKTION, name: 'Sturmhorn', text: 'Schlag Alarm und jage die Raubritter auf ein anderes Feld. Zieh dort bei einem Nachbarn eine Karte.', spruch: 'Tuuuut.' },
    bautrupp: { ...AKTION, name: 'Bautrupp', text: 'Baue sofort bis zu zwei Stege, ohne dafür zu bezahlen.', spruch: '„Zwei Bretter noch.“ Das sagen sie immer.' },
    strandgut: { ...AKTION, name: 'Strandgut', text: 'Nimm dir zwei beliebige Rohstoffe aus dem Kontor.', spruch: 'Was die Flut bringt, gehört dem, der früher aufsteht.' },
    strandvogt: { ...AKTION, name: 'Strandvogt', text: 'Nenne einen Rohstoff. Alle anderen geben dir jede Karte, die sie davon haben.', spruch: 'Er hat für alles ein Formular.' },
    sternwarte: { ...WAHR, name: 'Sternwarte', spruch: 'Klare Nächte gibt es drei im Jahr. Alle drei sind ausgebucht.' },
    raeucherei: { ...WAHR, name: 'Räucherei', spruch: 'Man riecht sie, bevor man sie sieht. Bei Nebel ist das praktisch.' },
    bootswerft: { ...WAHR, name: 'Bootswerft', spruch: 'Acht Arme, zwei Hämmer, kein Feierabend.' },
    badehaus: { ...WAHR, name: 'Badehaus', spruch: 'Draußen Nebel, drinnen Dampf. Der Unterschied ist die Temperatur.' },
    glockenturm: { ...WAHR, name: 'Glockenturm', spruch: 'Schlägt jede volle Stunde. Und jede leere.' },
  };
  const AZ = {
    laengster: { name: 'Längster Steg', text: 'Für die längste Strecke ab 5 Stegen.' },
    lautestes: { name: 'Lautestes Horn', text: 'Für die meisten Sturmhörner ab 3.' },
  };
  NH.karten = {
    holz: { gruppe: 'rohstoff', name: 'Holz', bild: () => rohstoff('holz', 'Holz', 'aus dem Kiefernhain') },
    lehm: { gruppe: 'rohstoff', name: 'Lehm', bild: () => rohstoff('lehm', 'Lehm', 'aus der Lehmgrube') },
    schafe: { gruppe: 'rohstoff', name: 'Schafe', bild: () => rohstoff('schafe', 'Schafe', 'von der Salzwiese') },
    stroh: { gruppe: 'rohstoff', name: 'Stroh', bild: () => rohstoff('stroh', 'Stroh', 'vom Halmfeld') },
    stein: { gruppe: 'rohstoff', name: 'Stein', bild: () => rohstoff('stein', 'Stein', 'aus der Basaltkluft') },
  };
  for (const [id, d] of Object.entries(LB)) NH.karten[id] = { gruppe: 'logbuch', ...d, bild: () => logbuch(id, d) };
  for (const [id, d] of Object.entries(AZ)) NH.karten[id] = { gruppe: 'auszeichnung', ...d, bild: () => auszeichnung(id, d) };
  NH.karten.bauplan = { gruppe: 'uebersicht', name: 'Bauplan', bild: bauplan };
  NH.karten.ruecken = { gruppe: 'rueckseite', name: 'Rückseite Rohstoffe', bild: ruecken };
  NH.karten.rueckenLogbuch = { gruppe: 'rueckseite', name: 'Rückseite Logbuch', bild: rueckenLogbuch };
  NH.karte = (id) => NH.karten[id].bild();
})();
