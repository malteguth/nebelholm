/* Nebelholm – eigenes Wappen: Anzeige und Werkstatt zum Gestalten */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const ui = NH.ui;
  const { h, leere, sym, merk, blatt, wappen } = ui;
  const TEILE = G.wappenteile;

  const bild = (w, groesse) => `<svg viewBox="-3 -3 106 106" width="${groesse}" height="${groesse}" aria-hidden="true">${G.wappenschild(w)}</svg>`;
  /** Zeichen eines Spielers: eigenes Wappen auf der Farbe der Mannschaft, sonst das Tier der Mannschaft */
  const emblem = (q, groesse = 28) => {
    const w = NH.wappenLesen(q.wappen);
    if (!w) return wappen(q.crew, groesse);
    return `<svg viewBox="-16 -16 32 32" width="${groesse}" height="${groesse}" class="wappen" aria-hidden="true"><circle r="15.4" fill="${G.crews[q.crew].farbe}" stroke="${G.F.tinte}" stroke-width="1.2"/><g transform="translate(-11.5 -11.3) scale(.23)">${G.wappenschild(w)}</g></svg>`;
  };
  const meinWappen = () => NH.wappenLesen(merk.lies('wappen'));

  const eins = (l) => l[Math.floor(Math.random() * l.length)];
  const wuerfle = () => {
    const f1 = eins(NH.WAPPEN.farbe), f2 = eins(NH.WAPPEN.farbe.filter((f) => f !== f1));
    return { form: eins(NH.WAPPEN.form), muster: eins(NH.WAPPEN.muster.slice(1)), zeichen: eins(NH.WAPPEN.zeichen), f1, f2, fz: eins(NH.WAPPEN.farbe.filter((f) => f !== f1 && f !== f2)) };
  };

  /** Werkstatt öffnen. Liefert das neue Wappen, null für das Zeichen der Mannschaft oder undefined beim Abbrechen. */
  const wappenEditor = ({ wappen: alt, crew, merken = false }) => new Promise((fertig) => {
    let w = { ...(NH.wappenLesen(alt) || (merken && meinWappen()) || wuerfle()) }, ergebnis;
    const vorschau = h('div.wappenschau'), wahl = h('div');
    const setze = (teil, wert) => {
      w[teil] = wert;
      if (w.fz === w.f1) w.fz = w.f1 === 'weiss' ? 'schwarz' : 'weiss'; // sonst wäre das Zeichen unsichtbar
      mal();
    };
    const reihe = (titel, teil, inhalt, klasse = '') => [h('h3', null, titel), h('div.wappenwahl', { klasse, role: 'group', 'aria-label': titel }, NH.WAPPEN[teil[0] === 'f' && teil !== 'form' ? 'farbe' : teil].map(inhalt))];
    const taste = (teil, wert, name, attr, ...innen) => h('button', { type: 'button', 'data-w': `${teil}-${wert}`, 'aria-pressed': String(w[teil] === wert), 'aria-label': name, title: name, onclick: () => setze(teil, wert), ...attr }, innen);
    const farben = (titel, teil) => reihe(titel, teil, (f) => taste(teil, f, TEILE.farbe[f][0], { style: { '--c': TEILE.farbe[f][1] }, disabled: teil === 'fz' && f === w.f1 }), 'farben');
    const mal = () => {
      const fokus = document.activeElement?.dataset?.w;
      leere(vorschau, h('i', { html: bild(w, 132) }), h('i', { html: emblem({ crew, wappen: w }, 56) }),
        h('button.knopf.hell.schmal', { type: 'button', onclick: () => { w = wuerfle(); mal(); } }, h('i', { html: sym.blitz }), 'Zufall'));
      leere(wahl,
        reihe('Zeichen', 'zeichen', (z) => taste('zeichen', z, TEILE.zeichen[z][0], { html: bild({ ...w, zeichen: z }, 48) })),
        reihe('Form', 'form', (f) => taste('form', f, TEILE.form[f][0], { html: bild({ ...w, form: f }, 48) })),
        reihe('Muster', 'muster', (m) => taste('muster', m, TEILE.muster[m][0], { html: bild({ ...w, muster: m }, 48) })),
        farben('Farbe des Feldes', 'f1'), farben('Farbe des Musters', 'f2'), farben('Farbe des Zeichens', 'fz'));
      if (fokus) wahl.querySelector(`[data-w="${fokus}"]`)?.focus();
    };
    mal();
    blatt({
      titel: 'Dein Wappen', klasse: 'wappenblatt', inhalt: h('div', null, vorschau, wahl), beimSchliessen: () => fertig(ergebnis),
      fuss: (zu) => [
        h('button.knopf.hell', { type: 'button', onclick: () => { ergebnis = null; if (merken) merk.schreib('wappen', null); zu(); } }, 'Ohne Wappen'),
        h('button.knopf.rot', { type: 'button', onclick: () => { ergebnis = NH.wappenLesen(w); if (merken) merk.schreib('wappen', ergebnis); zu(); } }, 'Übernehmen')],
    });
  });

  Object.assign(ui, { emblem, wappenBildSvg: bild, meinWappen, wappenEditor });
})();
