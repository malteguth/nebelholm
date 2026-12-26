/* Nebelholm – Startseite und Wegweiser zwischen den Ansichten */
(() => {
  const NH = globalThis.NH;
  const { h, sym, leere } = NH.ui;
  const app = document.getElementById('app');

  const SPRUCH = 'Baut Stege, gründet Städte und haltet die Raubritter fern.';
  const start = () => {
    const spielbar = typeof NH.neu === 'function' && NH.ui.partie;
    const stand = spielbar && NH.ui.partie.gemerkt();
    const taste = (klasse, zeichen, text, ziel) => h('button.knopf', { klasse, type: 'button', onclick: () => (typeof ziel === 'function' ? ziel() : NH.ui.geh(ziel)) }, zeichen && h('i', { html: zeichen }), text);
    return h('main.start', null,
      h('div.start-bild', { html: NH.g.titelbild() }, ),
      h('div.start-titel', null, h('h1', null, 'Nebelholm'), h('p.nur-breit', null, SPRUCH)),
      h('nav.start-tasten', { 'aria-label': 'Hauptmenü' },
        h('p.nur-hoch', null, SPRUCH),
        spielbar ? [
          stand && taste('rot breit', sym.blitz, 'Weiterspielen', () => NH.ui.partie.fortsetzen()),
          taste(stand ? 'hell breit' : 'rot breit', stand ? sym.plus : sym.blitz, stand ? 'Neue Partie' : 'Partie starten', 'neu'),
          taste('hell breit', sym.leute, 'Online mit Freunden', 'online'),
        ] : null,
        taste(spielbar ? 'leise' : 'rot breit', sym.karten, spielbar ? 'Karten' : 'Karten ansehen', 'karten'),
        taste(spielbar ? 'leise' : 'hell breit', sym.buch, 'Regeln', 'regeln')));
  };

  const wege = { '': start, karten: NH.ui.galerie, regeln: NH.ui.regeln };
  /** Ansicht wechseln, die Adresse merkt sich nur den Namen */
  const zeige = () => {
    let name = decodeURIComponent(location.hash.slice(1));
    // Einladungslink: #beitreten-ABCDE
    const einladung = /^beitreten-([A-Za-z0-9]{5})$/.exec(name);
    if (einladung && NH.netz.eingerichtet) { history.replaceState(null, '', '#online'); name = 'online'; setTimeout(() => NH.ui.beitreten(einladung[1])); }
    const bau = wege[name] || start;
    NH.ui.aufraeumen && NH.ui.aufraeumen();
    NH.ui.aufraeumen = null;
    document.body.dataset.ansicht = wege[name] ? name || 'start' : 'start';
    leere(app, bau());
    window.scrollTo(0, 0);
  };
  NH.ui.wege = wege;
  NH.ui.geh = (name) => { if (location.hash.slice(1) === name) zeige(); else location.hash = name; };
  NH.ui.zeige = zeige;
  window.addEventListener('hashchange', zeige);
  NH.ui.los = () => { (NH.ui.beiStart || []).forEach((f) => f()); zeige(); };
  NH.ui.los();
})();
