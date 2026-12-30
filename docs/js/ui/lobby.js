/* Nebelholm – Partie einrichten, Online-Partien finden, Warteraum */
(() => {
  const NH = globalThis.NH;
  const ui = NH.ui;
  const { h, leere, sym, wappen, emblem, marke, merk, meldung, blatt, frage, seite, umriss } = ui;
  const G = NH.g;
  const CREWS = Object.keys(G.crews);
  const BOTNAME = { krabbe: 'Krabbert', wal: 'Waltraud', moewe: 'Emma', krake: 'Oktavia', otter: 'Ottokar', robbe: 'Robberta' };
  const kurz = (t) => t.trim().replace(/\s+/g, ' ').slice(0, 14);

  /* ---------- gemeinsames Formular ---------- */
  const formular = ({ online }) => {
    const alt = merk.lies(online ? 'aufstellungOnline' : 'aufstellung');
    const f = alt && Array.isArray(alt.plaetze) && alt.plaetze.length >= 2 ? alt : {
      plaetze: online
        ? [{ crew: 'krabbe', typ: 'mensch', name: '' }, { crew: 'wal', typ: 'frei', name: '' }, { crew: 'otter', typ: 'frei', name: '' }]
        : [{ crew: 'krabbe', typ: 'mensch', name: '' }, { crew: 'wal', typ: 'bot', name: BOTNAME.wal }, { crew: 'krake', typ: 'bot', name: BOTNAME.krake }],
      form: 'rund', ziel: 10, stufe: 'clever', module: {},
    };
    if (!f.plaetze[0].name) f.plaetze[0].name = merk.lies('name', '') || '';
    if (f.plaetze[0].typ === 'mensch') f.plaetze[0].wappen = ui.meinWappen();
    f.module = Object.fromEntries(Object.entries(f.module || {}).filter(([id]) => NH.MODULE.some((m) => m.id === id)));
    if (!NH.FORMEN[f.form]) f.form = 'rund';

    const plaetze = h('div.plaetze');
    const freieCrew = (ausser) => CREWS.find((c) => !f.plaetze.some((p, i) => i !== ausser && p.crew === c));
    const crewWahl = (i) => {
      blatt({ titel: 'Mannschaft wählen', klasse: 'klein', fuss: f.plaetze[i].typ === 'mensch' ? (zu) => h('button.knopf.hell', { type: 'button', onclick: () => { zu(); gestalte(i); } }, f.plaetze[i].wappen ? 'Wappen ändern' : 'Eigenes Wappen gestalten') : null, inhalt: (zu) => h('div.crewwahl', null, CREWS.map((c) => {
        const wer = f.plaetze.findIndex((p) => p.crew === c);
        return h('button', { type: 'button', 'aria-pressed': String(wer === i), onclick: () => { if (wer >= 0 && wer !== i) { f.plaetze[wer].crew = f.plaetze[i].crew; if (f.plaetze[wer].typ === 'bot') f.plaetze[wer].name = BOTNAME[f.plaetze[wer].crew]; } f.plaetze[i].crew = c; if (f.plaetze[i].typ === 'bot') f.plaetze[i].name = BOTNAME[c]; zu(); mal(); } }, h('i', { html: wappen(c, 52) }), G.crews[c].name);
      })) });
    };
    const gestalte = async (i) => { const p = f.plaetze[i], w = await ui.wappenEditor({ wappen: p.wappen, crew: p.crew, merken: i === 0 }); if (w !== undefined) { p.wappen = w; mal(); } };
    const mal = () => {
      leere(plaetze, f.plaetze.map((p, i) => {
        const typen = online ? (i === 0 ? null : [['frei', 'Freund'], ['bot', 'Computer']]) : [['mensch', 'Mensch'], ['bot', 'Computer']];
        return h('div.platz', { style: { '--crew': G.crews[p.crew].farbe } },
          h('button.crewknopf', { type: 'button', 'aria-label': `Mannschaft ${G.crews[p.crew].name} ändern`, html: emblem(p.typ === 'mensch' ? p : { crew: p.crew }, 44), onclick: () => crewWahl(i) }),
          p.typ === 'mensch' ? h('input', { id: `platz-${online ? 'o' : 'l'}-${i}`, type: 'text', maxlength: '14', value: p.name, placeholder: i === 0 ? 'Dein Name' : `Spieler ${i + 1}`, 'aria-label': `Name von Platz ${i + 1}`, autocomplete: 'off', oninput: (ev) => { p.name = ev.target.value; } }) : h('span.platzname', null, p.typ === 'frei' ? 'Noch frei' : p.name),
          typen && h('div.umschalter', null, typen.map(([t, n]) => h('button', { type: 'button', 'aria-pressed': String(p.typ === t), onclick: () => { p.typ = t; p.name = t === 'bot' ? BOTNAME[p.crew] : ''; mal(); } }, n))),
          f.plaetze.length > 2 && i > 0 && h('button.rund.klein', { type: 'button', 'aria-label': 'Platz entfernen', html: sym.zu, onclick: () => { f.plaetze.splice(i, 1); mal(); } }));
      }), f.plaetze.length < CREWS.length && h('button.textknopf', { type: 'button', onclick: () => { const c = freieCrew(-1); f.plaetze.push({ crew: c, typ: online ? 'frei' : 'bot', name: online ? '' : BOTNAME[c] }); mal(); } }, h('i', { html: sym.plus }), 'Platz hinzufügen'),
      f.plaetze[0].typ === 'mensch' && h('button.textknopf', { type: 'button', onclick: () => gestalte(0) }, h('i', { html: sym.stift }), f.plaetze[0].wappen ? 'Dein Wappen ändern' : 'Dein Wappen gestalten'));
      stufe.hidden = !f.plaetze.some((p) => p.typ === 'bot');
      malFormen(); gross.hidden = f.plaetze.length < 5;
    };

    const wahlreihe = (liste, wert, setze) => { const el = h('div.umschalter.gross'); const m = () => leere(el, liste.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(wert() === k), onclick: () => { setze(k); m(); } }, n))); m(); return el; };
    const formen = h('div.formen');
    const malFormen = () => leere(formen, Object.entries(NH.FORMEN).map(([id, x]) => h('button', { type: 'button', 'aria-pressed': String(f.form === id), onclick: () => { f.form = id; malFormen(); } }, h('i', { html: umriss(id, f.plaetze.length) }), h('b', null, x.name))));
    const gross = h('p.leise', null, 'Ab 5 Personen ist die Insel größer. Nach jedem Zug dürfen alle anderen kurz bauen, aber nicht handeln.');
    const zaehler = (wert, min, max, setze, einheit = '') => { const z = h('output', null, `${wert}${einheit}`); let w = wert; const st = (d) => { w = Math.min(max, Math.max(min, w + d)); z.textContent = `${w}${einheit}`; setze(w); }; return h('div.zaehlwerk', null, h('button.rund', { type: 'button', 'aria-label': 'weniger', html: sym.minus, onclick: () => st(-1) }), z, h('button.rund', { type: 'button', 'aria-label': 'mehr', html: sym.plus, onclick: () => st(1) })); };
    const stufe = h('div.feld', null, h('h3', null, 'Computergegner'), wahlreihe([['gemuetlich', 'Gemütlich'], ['clever', 'Clever']], () => f.stufe, (k) => { f.stufe = k; }));

    const module = h('div.modulliste', null, NH.MODULE.map((md) => {
      const id = `modul-${md.id}`;
      const werte = h('div.modulwerte');
      const malWerte = () => leere(werte, f.module[md.id] && Object.entries(md.einstellungen || {}).map(([k, e]) => {
        const jetzt = f.module[md.id][k] ?? e.standard;
        if (e.typ === 'zahl') return h('label.modulwert', null, h('span', null, e.name), zaehler(jetzt, e.min, e.max, (w) => { f.module[md.id][k] = w; }));
        if (e.typ === 'wahl') return h('label.modulwert', null, h('span', null, e.name), h('select', { id: `${id}-${k}`, onchange: (ev) => { f.module[md.id][k] = ev.target.value; } }, Object.entries(e.werte || {}).map(([w, n]) => h('option', { value: w, selected: w === jetzt }, n))));
        return h('label.modulwert', null, h('span', null, e.name), h('input', { id: `${id}-${k}`, type: 'checkbox', checked: !!jetzt, onchange: (ev) => { f.module[md.id][k] = ev.target.checked; } }));
      }));
      malWerte();
      return h('div.modul', null, h('label', { for: id }, h('input.schalter', { id, type: 'checkbox', checked: !!f.module[md.id], onchange: (ev) => { if (ev.target.checked) f.module[md.id] = Object.fromEntries(Object.entries(md.einstellungen || {}).map(([k, e]) => [k, e.standard])); else delete f.module[md.id]; malWerte(); } }), h('span', null, h('b', null, md.name), h('small', null, md.text))), werte);
    }));

    mal();
    const el = h('div.formular', null,
      h('div.feld', null, h('h3', null, online ? 'Plätze' : 'Wer spielt mit?'), plaetze), stufe,
      h('div.feld', null, h('h3', null, 'Insel'), formen, gross),
      h('div.feld.neben', null, h('h3', null, 'Punkteziel'), zaehler(f.ziel, 6, 16, (w) => { f.ziel = w; })),
      h('div.feld', null, h('h3', null, 'Sonderregeln'), module));
    const lies = () => {
      f.plaetze.forEach((p, i) => { p.name = p.typ === 'frei' ? '' : kurz(p.name) || (p.typ === 'bot' ? BOTNAME[p.crew] : `Spieler ${i + 1}`); });
      const ersterMensch = f.plaetze.find((p) => p.typ === 'mensch');
      if (ersterMensch && !/^Spieler \d$/.test(ersterMensch.name)) merk.schreib('name', ersterMensch.name);
      merk.schreib(online ? 'aufstellungOnline' : 'aufstellung', f);
      return { plaetze: f.plaetze.map((p) => ({ ...p })), opt: { ziel: f.ziel, form: f.form, module: JSON.parse(JSON.stringify(f.module)) }, stufe: f.stufe };
    };
    return { el, lies };
  };

  /* ---------- Partie an diesem Gerät ---------- */
  const neu = () => {
    const f = formular({ online: false });
    return seite('Neue Partie', h('div.hellblatt', null, f.el,
      h('div.startleiste', null, h('button.knopf.rot.voll', { type: 'button', onclick: async () => {
        if (ui.partie.gemerkt() && !(await frage('Neue Partie beginnen?', 'Deine angefangene Partie auf diesem Gerät wird dabei ersetzt.', 'Neu beginnen'))) return;
        const { plaetze, opt, stufe } = f.lies();
        ui.partie.neu({ spieler: plaetze.map(({ name, crew, typ, wappen }) => ({ name, crew, typ, ...(typ === 'mensch' && wappen ? { wappen } : {}) })), opt, stufe });
      } }, 'Los gehts'))));
  };

  /* ---------- Online ---------- */
  const nebelbild = () => h('div.leerbild', { html: `<svg viewBox="-110 -80 220 130" aria-hidden="true">${G.setze(G.nebel(), 0, 0, 1)}</svg>` });
  /** auf claude.ai: dort gibt es keinen Spielserver, also auf die eigene Seite verweisen */
  const ohneServer = () => h('div.hellblatt', null, nebelbild(),
    NH.netz.adresse
      ? [h('h2', null, 'Online spielt ihr auf der eigenen Seite'), h('p', null, 'Dort legst du eine Partie an und schickst deinen Freunden den Code. Ein Konto braucht niemand.'), h('a.knopf.rot.voll', { href: NH.netz.adresse, target: '_blank', rel: 'noopener' }, 'Zur Spielseite'), h('p.leise.mitte', null, NH.netz.adresse.replace('https://', ''))]
      : [h('h2', null, 'Die Online-Runde kommt bald'), h('p', null, 'Das gemeinsame Spielen über mehrere Geräte wird gerade eingerichtet. Bis dahin spielt ihr gegen den Computer oder reihum an einem Gerät.'), h('button.knopf.rot', { type: 'button', onclick: () => ui.geh('neu') }, 'An diesem Gerät spielen')]);

  const namenFragen = (titel = 'Wie heißt du?') => new Promise((fertig) => {
    let wert = merk.lies('name', '') || '', gut = false;
    blatt({ titel, klasse: 'klein', beimSchliessen: () => fertig(gut ? kurz(wert) : null), inhalt: (zu) => h('form', { onsubmit: (ev) => { ev.preventDefault(); if (!kurz(wert)) return; gut = true; merk.schreib('name', kurz(wert)); zu(); } }, h('input.name', { id: 'mein-name', type: 'text', maxlength: '14', value: wert, placeholder: 'Dein Name', 'aria-label': 'Dein Name', autocomplete: 'off', oninput: (ev) => { wert = ev.target.value; } }), h('button.knopf.rot.voll', { type: 'submit' }, 'Weiter')) });
  });
  const fehler = (e) => meldung(e.message || 'Das hat nicht geklappt.', 'fehler');

  const beitreten = async (code) => {
    try { const d = await NH.netz.ruf('suche', { code }); d.meta.status === 'offen' || d.meta.ich < 0 ? inRunde(d.meta.id) : ui.partie.oeffneOnline(d.meta.id); return true; } catch (e) { fehler(e); return false; }
  };

  const online = () => {
    if (!NH.netz.eingerichtet) return seite('Online mit Freunden', ohneServer());
    const liste = h('div', { 'aria-live': 'polite' }, h('p.leise.mitte', null, 'Lade deine Partien …'));
    let weg = false, uhr, code = '';
    ui.aufraeumen = () => { weg = true; clearTimeout(uhr); };
    const eintrag = (p) => {
      const frei = p.plaetze.filter((x) => x.typ === 'frei').length, dran = p.status === 'laeuft' && p.dran != null ? p.plaetze[p.dran] : null, meins = p.status === 'laeuft' && p.dran === p.ich;
      const text = p.status === 'offen' ? (frei ? `Code ${p.code}, ${frei} ${frei === 1 ? 'Platz' : 'Plätze'} frei` : 'Alle da, kann losgehen') : p.status === 'ende' ? `${p.plaetze[p.sieger]?.name || 'Jemand'} hat gewonnen` : meins ? 'Du bist dran' : dran ? `${dran.name} ist dran` : 'Läuft';
      return h('div.partiezeile', { klasse: meins ? 'dran' : '' },
        h('button.partieknopf', { type: 'button', onclick: () => (p.status === 'offen' ? inRunde(p.id) : ui.partie.oeffneOnline(p.id)) },
          h('span.wappenreihe', { klasse: p.plaetze.length > 4 ? 'viele' : '' }, p.plaetze.map((x) => h('i', { klasse: x.typ === 'frei' ? 'frei' : '', html: emblem(x, 30) }))), h('b', null, p.titel), h('small', null, text)),
        p.wirt && h('button.rund', { type: 'button', 'aria-label': `${p.titel} löschen`, html: sym.muell, onclick: async () => { if (await frage('Partie löschen?', 'Sie verschwindet für alle Mitspieler.', 'Löschen')) { try { await NH.netz.ruf('loeschen', { id: p.id }); laden(); } catch (e) { fehler(e); } } } }));
    };
    const laden = async () => {
      clearTimeout(uhr);
      try {
        const { partien } = await NH.netz.ruf('liste');
        if (weg) return;
        leere(liste, partien.length ? [h('h3', null, 'Deine Partien'), partien.map(eintrag)] : h('p.leise.mitte', null, 'Noch keine Partien. Leg eine an oder tritt mit einem Code bei.'));
      } catch (e) { if (!weg && !liste.querySelector('.partiezeile')) leere(liste, h('p.leise.mitte', null, e.message)); }
      if (!weg) uhr = setTimeout(laden, document.hidden ? 30000 : 9000);
    };
    laden();
    return seite('Online mit Freunden', h('div.hellblatt', null,
      h('button.knopf.rot.voll', { type: 'button', onclick: () => ui.geh('gruenden') }, h('i', { html: sym.plus }), 'Neue Online-Partie'),
      h('form.codezeile', { onsubmit: (ev) => { ev.preventDefault(); beitreten(code); } }, h('label', { for: 'code' }, 'Mit Code beitreten'), h('div', null, h('input', { id: 'code', type: 'text', maxlength: '5', placeholder: 'ABCDE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', oninput: (ev) => { code = ev.target.value = ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); } }), h('button.knopf.hell.schmal', { type: 'submit' }, 'Beitreten'))),
      liste));
  };

  const gruenden = () => {
    if (!NH.netz.eingerichtet) return seite('Neue Online-Partie', ohneServer());
    const f = formular({ online: true });
    const knopf = h('button.knopf.rot.voll', { type: 'button', onclick: async () => {
      const { plaetze, opt, stufe } = f.lies();
      if (/^Spieler \d$/.test(plaetze[0].name)) { const n = await namenFragen(); if (!n) return; plaetze[0].name = n; }
      knopf.disabled = true;
      try { const d = await NH.netz.ruf('anlegen', { titel: `Runde von ${plaetze[0].name}`, plaetze: plaetze.map(({ crew, typ, name, wappen }, i) => ({ crew, typ, name, ...(i === 0 && wappen ? { wappen } : {}) })), opt: { ...opt, stufe, tempo: NH.ui.tempoName(merk.lies('tempo')) } }); inRunde(d.meta.id); } catch (e) { fehler(e); knopf.disabled = false; }
    } }, 'Partie anlegen');
    return seite('Neue Online-Partie', h('div.hellblatt', null, f.el, h('div.startleiste', null, knopf)));
  };

  let rundeId = merk.lies('runde');
  const inRunde = (id) => { merk.schreib('runde', id); rundeId = id; ui.geh('runde'); };

  /** Warteraum einer angelegten Partie */
  const runde = () => {
    const id = rundeId;
    if (!id || !NH.netz.eingerichtet) { queueMicrotask(() => ui.geh('online')); return h('div'); }
    const ziel = h('div', null, h('p.warten', null, 'Verbinde …'));
    let tisch = null, weiter = false;
    const mal = (p) => {
      const frei = p.plaetze.some((x) => x.typ === 'frei'), sitze = p.ich >= 0;
      const tue = async (a, daten = {}) => { try { tisch.nimm(await NH.netz.ruf(a, { id, ...daten })); } catch (e) { fehler(e); tisch.hole(); } };
      const setzen = async (i) => { const name = await namenFragen(); if (name) tue('setzen', { platz: i, name, wappen: ui.meinWappen() }); };
      const gestalte = async () => { const w = await ui.wappenEditor({ wappen: p.plaetze[p.ich].wappen, crew: p.plaetze[p.ich].crew, merken: true }); if (w !== undefined) tue('wappen', { wappen: w }); };
      leere(ziel, h('div.hellblatt', null, h('h2', null, p.titel),
        p.status === 'offen' && h('div.codebox', null, h('div', null, h('small', null, 'Euer Code'), h('b', null, p.code)), h('button.knopf.rot', { type: 'button', onclick: () => NH.netz.teile(p.code) }, h('i', { html: sym.teilen }), 'Einladen')),
        h('div.plaetze', null, p.plaetze.map((x, i) => h('div.platz', null, h('i.crewknopf', { html: emblem(x, 44) }),
          h('span.platzname', null, x.typ === 'frei' ? 'Noch frei' : x.name, i === p.ich && h('small', null, ' das bist du'), x.typ === 'bot' && h('small', null, ' Computer')),
          !sitze && (x.typ === 'frei' || x.offen) && h('button.knopf.rot.schmal', { type: 'button', onclick: () => setzen(i) }, x.offen ? 'Das bin ich' : 'Hier sitzen'),
          p.wirt && p.status === 'offen' && x.typ === 'frei' && h('button.knopf.hell.schmal', { type: 'button', onclick: () => tue('platzart', { platz: i, typ: 'bot', name: BOTNAME[x.crew] }) }, 'Computer'),
          p.wirt && p.status === 'offen' && x.typ === 'bot' && h('button.knopf.hell.schmal', { type: 'button', onclick: () => tue('platzart', { platz: i, typ: 'frei' }) }, 'Freigeben'),
          i === p.ich && p.status === 'offen' && h('button.knopf.hell.schmal', { type: 'button', onclick: gestalte }, 'Wappen'),
          i === p.ich && !p.wirt && p.status === 'offen' && h('button.knopf.hell.schmal', { type: 'button', onclick: () => tue('aufstehen') }, 'Aufstehen')))),
        h('p.leise', null, `${NH.FORMEN[p.opt.form]?.name || 'Rundholm'}, ${p.opt.ziel} Punkte`, Object.keys(p.opt.module || {}).length ? ', mit ' + Object.keys(p.opt.module).map((q) => NH.MODULE.find((x) => x.id === q)?.name || q).join(', ') : ', ohne Sonderregeln', '.'),
        p.status !== 'offen' ? [h('p.kasten', null, 'Diese Partie läuft schon.'), h('button.knopf.hell.voll', { type: 'button', onclick: () => ui.partie.oeffneOnline(id) }, 'Zuschauen')]
          : p.wirt ? h('button.knopf.rot.voll', { type: 'button', disabled: frei, onclick: (ev) => { ev.target.disabled = true; tue('starten').finally(() => { ev.target.disabled = false; }); } }, frei ? 'Warte auf Mitspieler' : 'Partie starten')
            : h('p.kasten', null, sitze ? 'Du bist dabei. Sobald alle Plätze besetzt sind, startet der Gastgeber die Partie.' : 'Such dir einen freien Platz aus.')));
    };
    ui.aufraeumen = () => tisch.schliesse();
    tisch = new NH.netz.Tisch(id, {
      beiNeu: (d) => { if (d.meta.status !== 'offen' && d.meta.ich >= 0) { if (!weiter) { weiter = true; ui.partie.oeffneOnline(id, d); } } else mal(d.meta); },
      beiWeg: () => leere(ziel, h('div.hellblatt', null, nebelbild(), h('p.mitte', null, 'Diese Partie gibt es nicht mehr.'), h('button.knopf.rot.voll', { type: 'button', onclick: () => ui.geh('online') }, 'Zur Übersicht'))),
    });
    tisch.hole();
    return seite('Warteraum', ziel);
  };

  ui.inRunde = inRunde;
  ui.beitreten = beitreten;

  ui.beiStart = ui.beiStart || [];
  ui.beiStart.push(() => Object.assign(ui.wege, { neu, online, gruenden, runde }));
})();
