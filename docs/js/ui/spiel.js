/* Nebelholm – Spielansicht: Mitspieler, Brett, Hand, Tasten und alle Dialoge während der Partie */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const ui = NH.ui;
  const { h, leere, sym, marke, wappen, emblem, figur, siegel, logbuchZeichen, szenenbild, merk, meldung, blatt, frage, ton, flug, mitte, ruhig, NAMEN, mengeText, mengeZeichen, satz, feldName } = ui;
  const R5 = ['holz', 'lehm', 'schafe', 'stroh', 'stein'];
  const warte = (ms) => new Promise((f) => setTimeout(f, ms));
  const BAUNAME = { steg: 'Steg', huette: 'Siedlung', turm: 'Stadt' };
  const kartenRueck = `<svg viewBox="0 0 24 32"><rect width="24" height="32" rx="4" fill="${G.F.tinte}"/><rect x="1.6" y="1.6" width="20.8" height="28.8" rx="2.8" fill="${G.F.meer}"/><path d="${G.hex(8)}" transform="translate(12 16)" fill="${G.F.papier}"/></svg>`;

  const ansicht = () => {
    const pa = ui.partie.aktiv;
    if (!pa) { // Seite wurde mitten in einer Partie neu geladen
      const id = merk.lies('zuletzt');
      queueMicrotask(() => (id && NH.netz.eingerichtet ? ui.partie.oeffneOnline(id) : ui.partie.gemerkt() ? ui.partie.fortsetzen() : ui.geh('')));
      return h('main.seite', null, h('p.laden', null, 'Einen Moment …'));
    }
    let s = pa.s, m = null;
    let bauModus = null, auswahl = null, abgabe = {}, gesehen = s.logNr, tickerText = '', sperre = false, decke = null, endeGezeigt = false;
    let offenesBlatt = null, fest = null;

    /* ---------- Gerüst ---------- */
    /** 3D-Brett, wenn das Gerät es kann und niemand das flache gewählt hat */
    const neuesBrett = () => {
      const auf = { beiWahl: (o, maus) => waehlt(o, maus), beiInfo: (f) => feldInfo(f), beiAusfall: () => { meldung('Die 3D-Ansicht ist ausgefallen, es geht flach weiter.'); tauscheBrett(true); } };
      if (merk.lies('brett', '3d') === '3d' && ui.Brett3D?.geht()) { try { return new ui.Brett3D(auf); } catch (e) { console.error('3D-Brett nicht möglich', e); } }
      return new ui.Brett(auf);
    };
    let brett = neuesBrett();
    const tauscheBrett = (flach) => {
      const alt = brett;
      brett = flach ? new ui.Brett({ beiWahl: alt.beiWahl, beiInfo: alt.beiInfo }) : neuesBrett();
      alt.el.replaceWith(brett.el);
      auswahl = null;
      brett.zeige(s); maleWahl(); maleTasten(); maleHinweis();
    };
    const ticker = h('p.ticker');
    const tonTaste = h('button.rund', { type: 'button', onclick: () => ton.fenster() });
    const siebener = h('button.siebener', { type: 'button', hidden: true, onclick: () => { const z = NH.zahlenwechsel(s), n = z.von - z.n; meldung(`Noch ${n} ${n === 1 ? 'Sieben' : 'Siebener'}, dann werden alle Zahlen neu gemischt.`); } });
    const kopf = h('header.spielkopf', null,
      h('button.rund', { type: 'button', 'aria-label': 'Menü', html: sym.menue, onclick: menue }),
      ticker, siebener, tonTaste,
      h('button.rund.plantaste.nur-schmal', { type: 'button', 'aria-label': 'Bauplan', title: 'Bauplan', html: planBild, onclick: () => bauplanBlatt() }));
    const leiste = h('div.spielerleiste');
    const wuerfel = h('button.wuerfel', { type: 'button', 'aria-label': 'Würfeln', onclick: () => { if (m?.wuerfeln && !sperre) haupt(); } });
    const hinweis = h('div.hinweis', { 'aria-live': 'polite' });
    let schau = null; // Tafel und Markierungen, siehe zeigen.js
    const angebotBox = h('div.angebotbox');
    const ereignisSchild = h('button.ereignisschild', { type: 'button', hidden: true, onclick: () => ereignisBlatt() });
    const rufTaste = h('button.rund.ruftaste', { type: 'button', 'aria-label': 'Reagieren', title: 'Reagieren', 'aria-expanded': 'false', html: rufBild, hidden: pa.ich == null, onclick: () => rufwahl.schalte() });
    const rufwahl = ui.rufwahl((r) => pa.rufe(r), rufTaste);
    const box = h('div.brettbox', null, brett.el);
    schau = new ui.Schau({ kasten: box, brett: () => brett, stand: () => s, ich: () => pa.ich, tempo: () => pa.tempo, beiRolle: () => { if (m) { maleLeiste(); queueMicrotask(maleHinweis); } } });
    box.append(schau.lage, rufTaste, rufwahl.el, ereignisSchild, wuerfel, h('div.brettfuss', null, angebotBox, schau.tafel, hinweis));
    const hand = h('div.hand');
    const tasten = h('div.tasten');
    const seitenplan = h('section.seitenplan', { 'aria-label': 'Bauplan' });
    let planFenster = null, logFenster = null; // offene Blätter, die mit dem Spielstand mitlaufen
    const el = h('main.spiel', null, kopf, leiste, box, h('div.unten', null, hand, tasten), seitenplan);

    /* feste Teile der Hand: bleiben stehen, damit Karten dorthin fliegen können */
    const roh = {};
    for (const r of R5) {
      roh[r] = h('button.rohkarte', { type: 'button', style: { '--c': G.F[r][0], '--ct': G.F[r][1] }, onclick: () => tippKarte(r) },
        h('img', { src: szenenbild(r), alt: '', draggable: 'false' }), h('i.eck', { html: marke(r, 20) }), h('b', null, '0'), h('em'));
      hand.append(roh[r]);
    }
    const logKarte = h('button.rohkarte.logkarte', { type: 'button', onclick: () => logbuchBlatt() }, h('span.buchbild', { html: logbuchZeichen(46) }), h('b', null, '0'));
    hand.append(logKarte);

    const ich = () => pa.ich;
    const bot = (p) => s.spieler[p].typ === 'bot';
    const anz = (l) => (Array.isArray(l) ? l.length : l?.anzahl || 0); // fremde Karten kommen online nur als Anzahl
    const namen = (l) => { const t = l.map((p) => s.spieler[p].name); return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' und ' + t[t.length - 1]; };
    const summe = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
    const maleTon = () => { tonTaste.innerHTML = ton.an ? sym.ton : sym.stumm; tonTaste.setAttribute('aria-label', ton.an ? 'Klang einstellen' : 'Klang einstellen, Ton ist aus'); };
    ton.beiWechsel = maleTon;

    /* ---------- Zeichnen ---------- */
    function male() {
      m = NH.moeglich(s, ich() ?? -1);
      brett.zeige(s);
      schau.male(); maleLeiste(); maleHand(); maleWahl(); maleTasten(); maleHinweis(); maleAngebot(); maleWuerfel(); maleLog(); maleEreignis(); maleSiebener();
      ticker.textContent = (schau.tafel.hidden || !s.zug) && tickerText || (s.zug ? `Runde ${Math.ceil(s.zug / s.spieler.length)}` : 'Gründung');
      el.classList.toggle('amzug', NH.wer(s).includes(ich()));
    }

    /** Sonderregel „Neue Zahlen“: wie viele Siebener schon gefallen sind */
    function maleSiebener() {
      const z = NH.zahlenwechsel(s);
      siebener.hidden = !z || s.phase === 'ende';
      if (z) { leere(siebener, h('b', null, '7'), `${z.n}/${z.von}`); siebener.setAttribute('aria-label', `${z.n} von ${z.von} Siebenern bis zum Neumischen der Zahlen`); }
    }

    function maleLeiste() {
      leiste.style.setProperty('--n', s.spieler.length > 4 ? 3 : s.spieler.length); // zu fünft und zu sechst in zwei Reihen
      const w = NH.wer(s);
      leere(leiste, s.spieler.map((q, p) => {
        const pk = NH.punkte(s, p), c = G.crews[q.crew];
        const pt = p === ich() || s.phase === 'ende' ? pk.gesamt : pk.offen;
        const n = NH.handSumme(q.hand), lb = anz(q.logbuch);
        return h('button.spieler', { type: 'button', 'data-p': p, klasse: (s.dran === p ? 'dran ' : '') + (p === ich() ? 'ich ' : '') + (w.includes(p) ? 'wartet ' : '') + schau.rolle(p), style: { '--crew': c.farbe, '--crewtief': c.tief, '--crewschrift': c.schrift }, 'aria-label': `${q.name}, ${pt} Punkte, ${n} Rohstoffkarten, ${lb} Logbuchkarten`, onclick: () => spielerBlatt(p) },
          h('span.zeile.band-name', null, h('i.w', { html: emblem(q, 22) }), h('span.name', null, q.name), pa.modus === 'online' && q.typ === 'mensch' && h('i.punkt', { klasse: pa.da.has(p) || p === ich() ? 'da' : '', title: pa.da.has(p) || p === ich() ? 'ist da' : 'gerade nicht da' })),
          h('span.zeile.werte', null, h('i', { html: siegel(pt, 25) }),
            h('span', { klasse: n > s.opt.abwurfGrenze ? 'viel' : '' }, h('i', { html: kartenRueck }), String(n)),
            h('span', null, h('i', { html: logbuchZeichen(17) }), String(lb))),
          (s.laengster.p === p || s.lautestes.p === p) && h('span.orden', null, s.laengster.p === p && h('i', { title: 'Längster Steg', html: orden.steg }), s.lautestes.p === p && h('i', { title: 'Lautestes Horn', html: orden.horn })));
      }));
    }

    function maleHand() {
      const q = s.spieler[ich()];
      hand.hidden = !q;
      if (!q) return;
      const ab = m.abwerfen > 0;
      hand.classList.toggle('abwerfen', ab);
      for (const r of R5) {
        const n = q.hand[r] || 0, weg = abgabe[r] || 0, t = roh[r];
        t.children[2].textContent = n - (ab ? weg : 0);
        t.children[3].textContent = ab && weg ? '−' + weg : '';
        t.classList.toggle('leer', n === 0);
        t.classList.toggle('weg', ab && weg > 0);
        t.setAttribute('aria-label', `${n} ${NAMEN[r]}${ab && weg ? `, davon ${weg} abgeben` : ''}`);
      }
      logKarte.children[1].textContent = q.logbuch.length;
      logKarte.classList.toggle('leer', q.logbuch.length === 0);
      logKarte.classList.toggle('spielbar', Object.values(m.logbuch).some(Boolean));
      logKarte.setAttribute('aria-label', `${q.logbuch.length} Logbuchkarten ansehen`);
    }

    function maleWahl() {
      let w = null;
      if (!sperre && !decke && ich() != null && (s.dran === ich() || m.bauFertig)) {
        if (m.gruendung) w = { art: m.gruendung === 'huette' ? 'ecke' : 'kante', orte: m.orte[m.gruendung], was: m.gruendung };
        else if (m.nebel.length) w = { art: 'feld', orte: m.nebel, was: 'nebel' };
        else if (s.phase === 'bautrupp' && m.frei.length) w = { art: 'kante', orte: m.frei, was: 'steg' };
        else if (bauModus && m.bauen[bauModus]) w = { art: bauModus === 'steg' ? 'kante' : 'ecke', orte: m.orte[bauModus], was: bauModus };
        else bauModus = null;
      } else bauModus = null;
      if (!w || (auswahl != null && !w.orte.includes(auswahl))) { auswahl = null; brett.fest = false; }
      brett.waehle(w && w.orte.length ? { ...w, crew: s.spieler[ich()].crew } : null);
      if (auswahl != null) brett.geist(auswahl);
    }

    function maleTasten() {
      maleBauplan();
      const crew = s.spieler[ich()]?.crew;
      tasten.hidden = !crew;
      if (!crew) return;
      const bauTaste = (was, name, bild) => {
        const geht = was === 'logbuch' ? m.logbuchKaufen : m.bauen[was];
        return h('button.bautaste', { type: 'button', 'aria-disabled': !geht || sperre ? 'true' : null, 'aria-pressed': bauModus === was ? 'true' : null, onclick: () => (geht && !sperre ? baue(was) : warumNicht(was)) }, h('i', { html: bild }), h('span', null, name));
      };
      let text, klasse = 'rot', tun = haupt, aus = false;
      if (m.abwerfen) { const n = summe(abgabe); text = n === m.abwerfen ? 'Abgeben' : `Noch ${m.abwerfen - n}`; aus = n !== m.abwerfen; }
      else if (auswahl != null) text = s.phase === 'nebel' ? 'Dorthin' : 'Hier bauen';
      else if (bauModus) { text = 'Abbrechen'; klasse = 'hell'; }
      else if (m.wuerfeln) text = 'Würfeln';
      else if (m.zugEnde) text = 'Zug beenden';
      else if (m.bauFertig) text = 'Fertig gebaut';
      else if (s.phase === 'bautrupp' && m.freiFertig && s.dran === ich()) text = 'Fertig';
      else { text = s.phase === 'ende' ? 'Ergebnis' : NH.wer(s).includes(ich()) ? 'Wähle aus' : 'Warten'; aus = s.phase !== 'ende'; klasse = 'hell'; }
      leere(tasten,
        bauTaste('steg', 'Steg', figur('steg', crew, 25)), bauTaste('huette', 'Siedlung', figur('huette', crew, 33)), bauTaste('turm', 'Stadt', figur('turm', crew, 37)), bauTaste('logbuch', 'Karte', logbuchZeichen(35)),
        h('button.bautaste', { type: 'button', 'aria-disabled': m.handeln && !sperre ? null : 'true', onclick: () => (m.handeln && !sperre ? handelBlatt() : meldung(s.dran === ich() ? (s.phase === 'wurf' ? 'Handeln geht erst nach dem Würfeln.' : 'Du hast nichts zum Tauschen.') : 'Handeln kannst du nur in deinem Zug.')) }, h('i', { html: tauschBild }), h('span', null, 'Tausch')),
        h('button.knopf.haupt', { type: 'button', klasse, disabled: aus || (sperre && s.phase !== 'ende'), onclick: tun }, text));
      if (m.module.length) tasten.append(h('div.modultasten', null, m.module.map((a) => h('button.knopf.hell.schmal', { type: 'button', disabled: sperre, onclick: () => modulAktion(a) }, a.titel))));
    }

    const bauFrage = () => (auswahl != null ? 'Noch einmal tippen oder bestätigen' : bauModus === 'turm' ? 'Welche Siedlung wird zur Stadt?' : `Wohin mit ${bauModus === 'steg' ? 'dem Steg' : 'der Siedlung'}?`);
    function maleHinweis() {
      let t = '', extra = null;
      const dran = s.dran === ich(), name = s.spieler[s.dran]?.name;
      if (s.phase === 'ende') t = `${s.spieler[s.sieger].name} hat gewonnen`;
      else if (ich() == null) t = `Du schaust zu, ${name} ist dran`;
      else if (m.abwerfen) t = `Die Raubritter nehmen dir ${m.abwerfen} Karten. Tipp an, was du abgibst.`;
      else if (s.phase === 'abwurf') t = schau.haupt?.t === 'abwurf' ? '' : `${NH.wer(s).map((p) => s.spieler[p].name).join(' und ')} ${NH.wer(s).length > 1 ? 'geben' : 'gibt'} Karten ab`;
      else if (m.bauFertig && !bauModus) t = 'Bauphase: kurz bauen, ohne Handel';
      else if (m.bauFertig) t = bauFrage();
      else if (s.phase === 'zwischenbau') t = !schau.tafel.hidden ? '' : `${namen(NH.wer(s))} ${NH.wer(s).length > 1 ? 'dürfen' : 'darf'} noch bauen`;
      else if (!dran && s.angebot?.an && !NH.gefragt(s, ich())) t = `${name} fragt ${namen(s.angebot.an)} nach einem Tausch`;
      else if (!dran && !s.angebot && s.anfrage?.an && !NH.angefragt(s, ich())) t = `${name} fragt ${namen(s.anfrage.an)} nach einem Tausch`;
      else if (!dran) t = !schau.tafel.hidden ? '' : s.phase === 'gruendung' ? `${name} gründet` : `${name} ist dran`; // steht sonst schon auf der Tafel
      else if (m.gruendung === 'huette') t = s.gruendung.i < s.spieler.length ? 'Setz deine erste Siedlung auf eine Ecke' : 'Setz deine zweite Siedlung, sie bringt gleich Rohstoffe';
      else if (m.gruendung === 'steg') t = 'Leg einen Steg an deine neue Siedlung';
      else if (s.phase === 'nebel') t = auswahl != null ? nebelText(auswahl) : 'Wohin sollen die Raubritter ziehen?';
      else if (s.phase === 'raub') { t = 'Wem ziehst du eine Karte ab?'; extra = m.raub.map((p) => h('button.knopf.hell.schmal', { type: 'button', onclick: () => pa.tue({ t: 'raub', opfer: p }) }, h('i', { html: emblem(s.spieler[p], 24) }), `${s.spieler[p].name} (${NH.handSumme(s.spieler[p].hand)})`)); }
      else if (s.phase === 'bautrupp') t = s.frei > 1 ? 'Zwei Stege sind gratis' : 'Noch ein Steg ist gratis';
      else if (bauModus) t = bauFrage();
      else if (s.phase === 'wurf') t = Object.values(m.logbuch).some(Boolean) ? 'Du bist dran. Würfle oder spiel zuerst eine Logbuchkarte' : 'Du bist dran';
      leere(hinweis, t && h('span', null, t), extra && h('div.auswahltasten', null, extra));
      hinweis.classList.toggle('leer', !t);
      hinweis.classList.toggle('dringend', NH.wer(s).includes(ich()) && s.phase !== 'ende');
    }
    function nebelText(f) {
      const opfer = new Set(NH.topo(s.karte).felder[f].ecken.map((e) => s.ecken[e]?.p).filter((p) => p != null));
      const andere = [...opfer].filter((p) => p !== ich()).map((p) => s.spieler[p].name);
      const ware = NH.anteilVon(s) !== undefined && opfer.size && NH.LAND[s.karte.felder[f].land].rohstoff; // Sonderregel Räuber-Anteil
      return `${feldName(s, f)} ${andere.length ? 'trifft ' + andere.join(' und ') : 'trifft niemanden sonst'}${opfer.has(ich()) ? ', aber auch dich' : ''}${ware ? `. Dein Anteil: ${NAMEN[ware]}` : ''}`;
    }

    function maleAngebot() {
      const a = s.angebot;
      if (!a && s.anfrage && !decke) return maleAnfrage(s.anfrage);
      if (!a || decke) return leere(angebotBox);
      const von = s.spieler[a.von];
      const kopfZeile = (titel) => h('div.angebotkopf', null, h('i', { html: emblem(von, 26) }), h('b', null, titel));
      const tausch = (l, g1, r, g2) => h('div.tauschzeile', null, h('span', null, h('small', null, l), mengeZeichen(g1, 24)), h('i', { html: sym.tausch }), h('span', null, h('small', null, r), mengeZeichen(g2, 24)));
      // Wer an diesem Gerät antworten darf. Reihum an einem Gerät antworten erst alle gefragten Menschen, danach sieht der Anbieter das Ergebnis.
      const platz = pa.reihum ? pa.menschen.find((p) => NH.moeglich(s, p).antworten) : m.antworten ? ich() : null;
      if (a.von === ich() && platz == null) {
        leere(angebotBox, h('div.angebot', null, kopfZeile(a.an ? `Dein Angebot an ${namen(a.an)}` : 'Dein Angebot'), tausch('Du gibst', a.gib, 'Du bekommst', a.nimm),
          h('div.antworten', null, s.spieler.map((q, p) => {
            if (!NH.gefragt(s, p)) return null;
            const w = a.antworten[p];
            return w === true ? h('button.knopf.rot.schmal', { type: 'button', onclick: () => pa.tue({ t: 'handeln', mit: p }) }, `Mit ${q.name} tauschen`) : h('span.antwort', { klasse: w === false ? 'nein' : '' }, h('i', { html: emblem(q, 22) }), w === false ? 'lehnt ab' : 'überlegt …');
          })),
          s.spieler.every((_, p) => !NH.gefragt(s, p) || a.antworten[p] === false) && h('p.leise', null, 'Daraus wird so nichts. Ändere dein Angebot und schick es noch einmal.'),
          h('div.auswahltasten', null, h('button.knopf.hell.schmal', { type: 'button', onclick: () => pa.tue({ t: 'angebotWeg' }) }, 'Zurückziehen'), h('button.knopf.hell.schmal', { type: 'button', onclick: () => !sperre && handelBlatt(null, a.an || [], a) }, 'Anpassen'))));
        return;
      }
      if (platz == null) return leere(angebotBox);
      const q = s.spieler[platz];
      const kann = Object.entries(a.nimm).every(([r, n]) => (q.hand[r] || 0) >= n);
      const marke1 = JSON.stringify(a.an ? [a.von, a.gib, a.nimm, a.an] : [a.von, a.gib, a.nimm]);
      const antworte = (ja) => pa.tue({ t: 'antwort', p: platz, ja }, marke1);
      leere(angebotBox, h('div.angebot', null, kopfZeile(pa.reihum ? `${von.name} fragt ${q.name}` : `${von.name} möchte tauschen`), tausch('Du bekommst', a.gib, 'Du gibst', a.nimm),
        h('div.auswahltasten', null, h('button.knopf.hell.schmal', { type: 'button', onclick: () => antworte(false) }, 'Ablehnen'),
          h('button.knopf.rot.schmal', { type: 'button', disabled: !kann, onclick: () => antworte(true) }, kann ? 'Annehmen' : 'Fehlt dir'))));
    }

    /** Unverbindliche Anfrage: Gefragte sagen Ja oder Nein, wer fragt, macht aus einem Ja ein Angebot. */
    function maleAnfrage(f) {
      const von = s.spieler[f.von], r = f.rohstoff, sucht = f.art === 'suche';
      const kopfZeile = (titel) => h('div.angebotkopf', null, h('i', { html: emblem(von, 26) }), h('b', null, titel), h('i.anfragemarke', { html: marke(r, 30) }));
      const platz = pa.reihum ? pa.menschen.find((p) => NH.moeglich(s, p).anfrageAntworten) : m.anfrageAntworten ? ich() : null;
      if (platz != null) {
        const antworte = (ja) => pa.tue({ t: 'anfrageAntwort', p: platz, nr: f.nr, ja });
        leere(angebotBox, h('div.angebot.anfrage', null, kopfZeile(`${von.name}${pa.reihum ? ` an ${s.spieler[platz].name}` : ''}: ${sucht ? `Hast du ${NAMEN[r]} für mich?` : `Ich habe ${NAMEN[r]} übrig. Interesse?`}`),
          h('p.leise', null, 'Unverbindlich, und flunkern ist erlaubt.'),
          h('div.auswahltasten', null, h('button.knopf.hell.schmal', { type: 'button', onclick: () => antworte(false) }, 'Nein'), h('button.knopf.rot.schmal', { type: 'button', onclick: () => antworte(true) }, 'Ja'))));
        return;
      }
      if (f.von !== ich() || bauModus) return leere(angebotBox);
      const ja = s.spieler.map((_, p) => p).filter((p) => f.antworten[p] === true);
      const biete = (an) => { if (!sperre) handelBlatt(null, an, sucht ? { nimm: { [r]: 1 } } : { gib: s.spieler[ich()].hand[r] ? { [r]: 1 } : {} }); };
      leere(angebotBox, h('div.angebot.anfrage', null, kopfZeile(sucht ? `Wer hat ${NAMEN[r]}?` : `Wer braucht ${NAMEN[r]}?`),
        h('div.antworten', null, s.spieler.map((q, p) => {
          if (!NH.angefragt(s, p)) return null;
          const w = f.antworten[p];
          return w === true ? h('button.knopf.rot.schmal', { type: 'button', onclick: () => biete([p]) }, `${q.name}: Ja, Angebot machen`) : h('span.antwort', { klasse: w === false ? 'nein' : '' }, h('i', { html: emblem(q, 22) }), w === false ? 'Nein' : 'überlegt …');
        })),
        h('div.auswahltasten', null, h('button.knopf.hell.schmal', { type: 'button', onclick: () => pa.tue({ t: 'anfrageZu', weg: true }) }, 'Schließen'), ja.length > 1 && h('button.knopf.hell.schmal', { type: 'button', onclick: () => biete(ja) }, ja.length === 2 ? 'Beiden anbieten' : `Allen ${{ 3: 'dreien', 4: 'vieren', 5: 'fünfen' }[ja.length]} anbieten`))));
    }

    let gezeigterWurf = '';
    function maleWuerfel(w = s.wurf, immer) {
      const schl = w ? w.join() : '';
      wuerfel.classList.toggle('bereit', !!m?.wuerfeln && !sperre);
      wuerfel.disabled = !m?.wuerfeln;
      if (schl === gezeigterWurf && !immer) return;
      gezeigterWurf = schl;
      const v = w || [1, 6];
      wuerfel.classList.toggle('alt', !w);
      wuerfel.innerHTML = v.map((n, i) => `<svg viewBox="-34 -34 68 72" aria-hidden="true">${G.wuerfel(n, i === 0)}</svg>`).join('');
    }

    function protokollListe() {
      return h('ol.protokoll', null, s.log.slice().reverse().map((e) => { const t = satz(e, s, ich()); return t && h('li', { klasse: e.t === 'wurf' ? 'zugbeginn' : '' }, e.p != null && h('i', { html: emblem(s.spieler[e.p], 22) }), h('span', null, t)); }));
    }
    function maleLog() { if (logFenster?.offen()) leere(logFenster.el.querySelector('.blatt-inhalt'), protokollListe()); }
    function protokollBlatt() { logFenster = blatt({ titel: 'Protokoll', inhalt: protokollListe() }); }

    /* ---------- Bauplan: rechts am großen Bildschirm, als Blatt am Handy ---------- */
    const PLAN = [['steg', 'Steg', 'verbindet deine Bauten', 26], ['huette', 'Siedlung', '1 Punkt', 38], ['turm', 'Stadt', '2 Punkte, ersetzt eine Siedlung', 46], ['logbuch', 'Logbuchkarte', 'Aktion oder Wahrzeichen', 40]];
    const fehltFuer = (was) => { const q = s.spieler[ich()]; return Object.fromEntries(Object.entries(NH.kosten(s, ich(), was)).map(([r, n]) => [r, Math.max(0, n - (q.hand[r] || 0))]).filter(([, n]) => n)); };
    function planStand(was) {
      const q = s.spieler[ich()], fehlt = fehltFuer(was);
      if (was === 'logbuch' ? m.logbuchKaufen : m.bauen[was]) return bauModus === was ? 'Wähle den Platz auf der Karte' : was === 'logbuch' ? 'Jetzt kaufen' : 'Jetzt bauen';
      if (was !== 'logbuch' && !q.vorrat[was]) return 'Nichts mehr im Vorrat';
      if (was === 'logbuch' && !anz(s.stapel)) return 'Der Stapel ist leer';
      if (summe(fehlt)) return `Es ${summe(fehlt) > 1 ? 'fehlen' : 'fehlt'} ${mengeText(fehlt)}`;
      if (s.dran !== ich() && !m.bauFertig) return 'Karten beisammen, warte auf deinen Zug';
      if (s.phase === 'wurf') return 'Karten beisammen, würfle zuerst';
      if (s.phase !== 'zug' && !m.bauFertig) return 'Gerade nicht möglich';
      return was === 'turm' ? 'Dafür brauchst du zuerst eine Siedlung' : 'Gerade ist kein Platz frei';
    }
    function bauplanListe(danach) {
      const q = s.spieler[ich()], crew = q?.crew || s.spieler[0].crew;
      return h('div.planliste', null, PLAN.map(([was, name, nutzen, gross]) => {
        const kosten = q ? NH.kosten(s, ich(), was) : NH.KOSTEN[was];
        const geht = q && !sperre && (was === 'logbuch' ? m.logbuchKaufen : m.bauen[was]);
        const steine = Object.entries(kosten).flatMap(([r, n]) => Array.from({ length: n }, (_, i) => h('i', { klasse: q && (q.hand[r] || 0) <= i ? 'fehlt' : '', title: NAMEN[r], html: marke(r, 24) })));
        return h('button.planzeile', { type: 'button', klasse: geht ? 'geht' : '', 'aria-disabled': geht ? null : 'true', 'aria-pressed': bauModus === was ? 'true' : null, 'aria-label': `${name}, kostet ${mengeText(kosten)}, ${nutzen}${q ? '. ' + planStand(was) : ''}`, onclick: () => { if (geht) { danach?.(); baue(was); } } },
          h('span.planbild', { html: was === 'logbuch' ? logbuchZeichen(gross) : figur(was, crew, gross) }),
          h('span.plantext', null, h('span.plankopf', null, h('b', null, name), h('small', null, nutzen)), h('span.plankosten', null, steine), q && h('span.planstand', null, planStand(was))));
      }));
    }
    function maleBauplan() {
      if (!m) return;
      if (getComputedStyle(seitenplan).display !== 'none') leere(seitenplan, h('h2', null, 'Bauplan'), bauplanListe());
      if (planFenster?.offen()) leere(planFenster.el.querySelector('.blatt-inhalt'), bauplanListe(planFenster.zu));
    }
    function bauplanBlatt() { planFenster = blatt({ titel: 'Bauplan', klasse: 'klein', inhalt: (zu) => bauplanListe(zu) }); }
    const breit = matchMedia('(min-width:1000px)');
    breit.addEventListener('change', maleBauplan);

    /* ---------- Neue Stände mit Bewegung zeigen ---------- */
    const ziel = (p, r) => { const t = p === ich() ? (r ? roh[r] : logKarte) : leiste.querySelector(`[data-p="${p}"]`); return t ? mitte(t) : null; };
    async function zeige(neu, alt) {
      if (neu.logNr < gesehen) { gesehen = 0; endeGezeigt = false; document.querySelectorAll('dialog.blatt').forEach((d) => d.remove()); alt = neu; } // neue Runde am selben Tisch
      const frischeLog = neu.log.filter((e) => e.nr > gesehen);
      gesehen = neu.logNr;
      const still = ruhig(), takt = schau.mass; // still: nichts bewegt sich, gezeigt wird trotzdem
      let eile;
      const abbruch = new Promise((f) => { eile = f; });
      pa.ansicht.eile = eile;
      const warteHier = (ms) => Promise.race([warte(ms), abbruch]); // endet sofort, wenn schon der nächste Stand da ist
      // Nach einer Pause kommen viele Züge auf einmal. Dann zeigt die Tafel eine Übersicht, einzeln nachgespielt wird nichts.
      const viel = new Set(frischeLog.map((e) => e.zug)).size > 2 || frischeLog.filter((e) => e.t === 'wurf').length > 1;
      const eilig = pa.s !== neu || document.hidden || viel;
      const zugNeu = alt && alt !== neu;
      sperre = true;
      const wurf = frischeLog.findLast((e) => e.t === 'wurf');
      const saetze = frischeLog.filter((e) => !['ertrag', 'zugEnde', 'startertrag'].includes(e.t)).map((e) => satz(e, neu, ich())).filter(Boolean);
      if (saetze.length) tickerText = saetze[saetze.length - 1];
      if (wurf && !eilig && !still) { schau.ansage(wurf.p, wurf.p === ich() ? 'Du würfelst …' : `${neu.spieler[wurf.p].name} würfelt …`); maleHinweis(); await rollen(wurf.w, warteHier, wurf.p === ich() ? Math.min(250, takt.wurf) : takt.wurf); }
      const alteHand = s.spieler[ich()]?.hand;
      s = neu;
      auswahl = null; brett.fest = false;
      if (alt?.abwurf?.[ich()] !== neu.abwurf?.[ich()] || neu.phase !== 'abwurf') abgabe = {};
      if (offenesBlatt?.offen() && !offenesBlatt.bleibt?.(s)) offenesBlatt.zu();
      sperre = false;
      // Übersprungene Stände sammelt die Schau und zeigt sie beim nächsten Halt mit
      if (pa.s !== neu || document.hidden) { schau.merke(frischeLog); male(); } else { schau.zeige(frischeLog); male(); }
      ton.protokoll(frischeLog, { s, ich: ich(), gerollt: !!wurf && !eilig && !still });
      const wege = [];
      const karte = (bild, von, nach, i = 0, mehr) => wege.push(flug(bild, von, nach, { dauer: 620 * takt.flug, verzug: 90 * takt.flug * i, ...mehr }));
      const stapel = (menge, von, nach, ab = 0) => { let i = ab; for (const [r, n] of Object.entries(menge || {})) for (let j = 0; j < Math.min(n, 5); j++) karte(marke(r, 34), von(r), nach(r), i++); return i; };
      /** Baukosten sind für alle offen. Sie wandern vom Spieler dorthin, wo gebaut wird. */
      const bezahlt = (e, was, nach) => { if (zugNeu && !e.frei) stapel(NH.kosten(alt, e.p, was), (r) => ziel(e.p, r), () => nach); };
      for (const e of frischeLog) {
        if (e.t === 'ertrag' && !eilig) {
          brett.treffer(e.felder || []);
          let i = 0;
          const t = NH.topo(s.karte);
          for (const f of e.felder || []) {
            const r = NH.LAND[s.karte.felder[f].land]?.rohstoff;
            for (const ec of t.felder[f].ecken) { const b = alt.ecken[ec]; if (b && e.karten?.[b.p]?.[r]) for (let n = 0; n < (b.art === 'turm' ? 2 : 1); n++) wege.push(flug(marke(r, 34), brett.punkt('feld', f), ziel(b.p, r), { dauer: 620 * takt.flug, verzug: (260 + 90 * i++) * takt.flug })); }
          }
        } else if (e.t === 'raub' && !eilig) wege.push(flug(e.rohstoff && (e.p === ich() || e.opfer === ich()) ? marke(e.rohstoff, 34) : kartenRueck, ziel(e.opfer, e.rohstoff || 'holz'), ziel(e.p, e.rohstoff || 'holz'), { dauer: 900 * takt.flug, groesse: 30 }));
        else if (e.t === 'bau' && !eilig) bezahlt(e, e.was, brett.punkt(e.was === 'steg' ? 'kante' : 'ecke', e.ort));
        else if (e.t === 'abwurf' && !eilig && e.p !== ich()) { for (let i = 0; i < Math.min(e.n, 6); i++) karte(kartenRueck, ziel(e.p, 'holz'), brett.punkt('feld', s.nebel), i, { groesse: 26 }); }
        else if (e.t === 'modul' && e.anteil != null && !eilig) stapel(e.nimm, () => brett.punkt('feld', e.anteil), (r) => ziel(e.p, r));
        else if (e.t === 'modul' && e.zahlen && !eilig) await zeigeTafel(`<span class="zahlenschau">${[4, 9, 6, 11, 3].map((n) => `<svg viewBox="-40 -40 80 80">${G.zahl(n)}</svg>`).join('')}</span>`, 'Neue Zahlen!', 'Alle Zahlen sind neu gemischt. Schau, was deine Felder jetzt bringen.');
        else if (e.t === 'modul' && e.ereignis && !e.bald && !eilig) await zeigeEreignis(e.ereignis);
        else if (e.t === 'handel' && !eilig) { let i = 0; for (const [r, n] of Object.entries(e.gib)) for (let j = 0; j < n; j++) wege.push(flug(marke(r, 34), ziel(e.p, r), ziel(e.mit, r), { verzug: 80 * i++ })); for (const [r, n] of Object.entries(e.nimm)) for (let j = 0; j < n; j++) wege.push(flug(marke(r, 34), ziel(e.mit, r), ziel(e.p, r), { verzug: 80 * i++ })); }
        else if (e.t === 'kontor' && !eilig) { const n = stapel({ [e.gib]: e.kurs }, (r) => ziel(e.p, r), () => schau.mitte()); stapel({ [e.nimm]: 1 }, () => schau.mitte(), (r) => ziel(e.p, r), n + 2); }
        else if (e.t === 'logbuch' && !eilig) {
          if (e.p !== ich()) await zeigeKarte(e.art, e.p, warteHier);
          if (e.nimm) stapel(e.nimm, () => schau.mitte(), (r) => ziel(e.p, r));
          let i = 0;
          for (const [q, n] of Object.entries(e.beute || {})) i = stapel({ [e.rohstoff]: n }, (r) => ziel(+q, r), (r) => ziel(e.p, r), i);
        } else if (e.t === 'logbuchKauf') {
          if (!eilig) { bezahlt(e, 'logbuch', schau.mitte()); if (e.p !== ich()) karte(kartenRueck, schau.mitte(), ziel(e.p), 4, { groesse: 28 }); } // welche Karte es ist, sieht nur der Käufer
          if (e.p === ich()) neueKarte(alt);
        }
      }
      if (alteHand && s.spieler[ich()]) for (const r of R5) if ((s.spieler[ich()].hand[r] || 0) > (alteHand[r] || 0)) { roh[r].classList.remove('mehr'); void roh[r].offsetWidth; roh[r].classList.add('mehr'); }
      const amZug = NH.wer(s).includes(ich()) && !(alt && NH.wer(alt).includes(ich()));
      const vorher = alt && NH.moeglich(alt, ich() ?? -1), gefragt = m.antworten || m.anfrageAntworten;
      if (gefragt && !(m.antworten ? vorher?.antworten : vorher?.anfrageAntworten)) ton.spiel('angebot');
      if (amZug && s.phase !== 'gruendung' && !gefragt) ton.spiel('zug');
      if (!eilig && wege.length) await Promise.race([Promise.all(wege), warteHier(900 * takt.flug)]);
      if (!eilig) for (const e of frischeLog) { const r = ui.botRuf(e, s); if (r) setTimeout(() => zeigeRuf(r.p, r.r), 500); }
      reihum();
      if (s.phase === 'ende' && !endeGezeigt) {
        endeGezeigt = true;
        ton.spiel('sieg');
        fest = ui.siegesfest(s, brett);
        await fest.fertig;
        fest = null;
        if (!pa.zu && s.phase === 'ende') endeBlatt();
      }
    }

    /** Reaktion über dem Schild des Mitspielers */
    const zeigeRuf = (p, r) => { const t = leiste.querySelector(`[data-p="${p}"]`); if (!pa.zu && t && merk.lies('rufe', true)) ui.rufBlase(t, s.spieler[p], r); };

    /** Würfel rollen lassen, dann Ergebnis zeigen */
    async function rollen(w, warteHier, danach) {
      ton.spiel('wurf');
      wuerfel.classList.add('rollt');
      for (let i = 0; i < 7; i++) { maleWuerfel([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)], true); await warteHier(62 + i * 9); }
      maleWuerfel(w, true);
      wuerfel.classList.remove('rollt');
      await warteHier(170 + danach);
    }
    /* ---------- Inselereignisse und andere Sonderregeln ---------- */
    const ereignisStand = () => { const e = NH.inselereignis?.(s); return e && s.phase !== 'ende' ? (e.jetzt ? { ...e.jetzt, wann: 'Diese Runde' } : e.bald ? { ...e.bald, wann: 'Nächste Runde', bald: true } : null) : null; };
    let gezeigtesEreignis = '';
    function maleEreignis() {
      const e = ereignisStand(), schl = e ? e.wann + e.art : '';
      ereignisSchild.hidden = !e;
      if (schl === gezeigtesEreignis) return;
      gezeigtesEreignis = schl;
      ereignisSchild.classList.toggle('bald', !!e?.bald);
      leere(ereignisSchild, e && [h('span', { html: NH.ereignisbild(e.art) }), h('span.schildtext', null, h('small', null, e.wann), h('b', null, e.name))]);
    }
    function ereignisBlatt() {
      const e = ereignisStand();
      if (e) blatt({ titel: e.name, klasse: 'klein', inhalt: h('div.ereignis', null, h('div', { html: NH.ereignisbild(e.art) }), h('p', null, e.text), h('p.leise', null, e.bald ? 'Das gilt in der nächsten Runde, für jeden genau einen Zug lang.' : `Das gilt in dieser Runde bis ${s.spieler[(s.start + s.spieler.length - 1) % s.spieler.length].name} fertig ist.`)) });
    }
    async function zeigeEreignis(x) {
      const e = NH.inselereignis?.(s)?.jetzt;
      if (e?.art === x.art) await zeigeTafel(NH.ereignisbild(e.art), e.name, e.text);
    }
    async function zeigeTafel(bild, titel, text) {
      if (!el.isConnected) return; // Ansicht inzwischen verlassen
      const k = h('div.kartenblitz.ereignisblitz', null, h('div', null, h('div', { html: bild }), h('b', null, titel), h('p', null, text)));
      document.body.append(k);
      await warte(2600);
      k.classList.add('weg'); setTimeout(() => k.remove(), 260);
    }
    /** Knopf einer Sonderregel. Beschreibt die Regel eine Wahl, wird vorher der Rohstoff ausgesucht. */
    function modulAktion({ m: id, a }) {
      const wahl = NH.MODULE.find((x) => x.id === id)?.aktionen?.[a]?.wahl?.(s, ich());
      if (!wahl) return pa.tue({ t: 'modul', m: id, a });
      let gewaehlt = null;
      const innen = h('div');
      offenesBlatt = blatt({ titel: wahl.titel, inhalt: (zu) => {
        const mal = () => leere(innen, h('p', null, wahl.text), h('div.rohwahl', null, R5.map((r) => h('button', { type: 'button', 'aria-pressed': String(gewaehlt === r), disabled: !wahl.rohstoffe.includes(r), style: { '--c': G.F[r][1] }, onclick: () => { gewaehlt = r; mal(); } }, h('i', { html: marke(r, 34) }), h('b', null, NAMEN[r]), h('small', null, `du hast ${s.spieler[ich()].hand[r] || 0}`)))),
          h('button.knopf.rot.voll', { type: 'button', disabled: !gewaehlt, onclick: () => { zu(); pa.tue({ t: 'modul', m: id, a, rohstoff: gewaehlt }); } }, gewaehlt ? wahl.knopf : 'Wähle einen Rohstoff'));
        mal(); return innen;
      } });
      offenesBlatt.bleibt = () => false;
    }

    /** gespielte Karte eines Mitspielers kurz groß zeigen */
    async function zeigeKarte(art, p, warteHier) {
      if (!NH.karten[art]) return;
      document.querySelectorAll('.kartenblitz').forEach((x) => x.remove());
      const k = h('div.kartenblitz', null, h('p', null, `${s.spieler[p].name} spielt`), h('div', { html: NH.karte(art) }));
      document.body.append(k);
      const dauer = schau.mass.karte;
      setTimeout(() => { k.classList.add('weg'); setTimeout(() => k.remove(), 260); }, dauer);
      await warteHier(dauer);
    }
    function neueKarte(alt) {
      const a = s.spieler[ich()].logbuch[s.spieler[ich()].logbuch.length - 1];
      if (!a || !NH.karten[a.art]) return;
      const b = blatt({ titel: 'Neue Logbuchkarte', klasse: 'klein kartenfenster', inhalt: h('div.einzelkarte', { html: NH.karte(a.art) }), fuss: (zu) => h('button.knopf.rot', { type: 'button', onclick: () => zu() }, 'Alles klar') });
      return b;
    }

    /* ---------- Bedienung ---------- */
    function waehlt(ort, maus) {
      if (sperre) return;
      if (maus || auswahl === ort) return bestaetige(ort);
      auswahl = ort; brett.fest = true;
      brett.geist(ort);
      ton.spiel('tippen');
      maleTasten(); maleHinweis();
    }
    async function bestaetige(ort) {
      const was = m.gruendung || bauModus;
      let a;
      if (m.gruendung) a = { t: 'gruenden', [m.gruendung === 'huette' ? 'ecke' : 'kante']: ort };
      else if (s.phase === 'nebel') a = { t: 'nebel', feld: ort };
      else if (s.phase === 'bautrupp') a = { t: 'freiSteg', kante: ort };
      else if (was) a = { t: 'bauen', was, ort };
      if (!a) return;
      bauModus = null;
      await pa.tue(a);
    }
    function haupt() {
      if (s.phase === 'ende') return endeBlatt();
      if (sperre) return;
      if (m.abwerfen) { const karten = abgabe; if (summe(karten) === m.abwerfen) { abgabe = {}; pa.tue({ t: 'abwerfen', karten }); } return; }
      if (auswahl != null) return bestaetige(auswahl);
      if (bauModus) { bauModus = null; return male(); }
      if (m.wuerfeln) return pa.tue({ t: 'wuerfeln' });
      if (s.phase === 'bautrupp' && m.freiFertig) return pa.tue({ t: 'freiFertig' });
      if (m.zugEnde) return pa.tue({ t: 'zugEnde' });
      if (m.bauFertig) return pa.tue({ t: 'bauFertig' });
    }
    async function baue(was) {
      if (was === 'logbuch') { if (await frage('Logbuchkarte kaufen?', 'Sie kostet 1 Schaf, 1 Stroh und 1 Stein.', 'Kaufen')) pa.tue({ t: 'logbuchKaufen' }); return; }
      bauModus = bauModus === was ? null : was;
      auswahl = null; brett.fest = false;
      maleWahl(); maleTasten(); maleHinweis(); maleAngebot();
    }
    function warumNicht(was) {
      const q = s.spieler[ich()], name = was === 'logbuch' ? 'eine Logbuchkarte' : { steg: 'einen Steg', huette: 'eine Siedlung', turm: 'eine Stadt' }[was];
      const fehlt = fehltFuer(was);
      if (summe(fehlt)) return meldung(`Für ${name} fehlt dir ${mengeText(fehlt)}.`);
      if (s.dran !== ich() && !m.bauFertig) return meldung(s.spieler.length > 4 ? 'Bauen kannst du in deinem Zug und in der Bauphase nach jedem Zug.' : 'Bauen kannst du nur in deinem Zug.');
      if (s.phase === 'wurf') return meldung('Würfle zuerst.');
      if (was !== 'logbuch' && !q.vorrat[was]) return meldung(`Du hast ${{ huette: 'keine Siedlung', turm: 'keine Stadt', steg: 'keinen Steg' }[was]} mehr im Vorrat.`);
      if (was === 'logbuch') return meldung('Der Logbuchstapel ist leer.');
      meldung(was === 'turm' ? 'Dafür brauchst du zuerst eine Siedlung.' : 'Dafür ist gerade kein Platz frei.');
    }
    function tippKarte(r) {
      const n = s.spieler[ich()]?.hand[r] || 0;
      if (m.abwerfen) {
        const weg = abgabe[r] || 0;
        if (weg < n && summe(abgabe) < m.abwerfen) abgabe = { ...abgabe, [r]: weg + 1 };
        else if (weg) abgabe = { ...abgabe, [r]: 0 };
        maleHand(); maleTasten();
        return;
      }
      if (m.handeln && !sperre) return handelBlatt(r);
      const quelle = Object.values(NH.LAND).find((l) => l.rohstoff === r);
      meldung(`${NAMEN[r]} kommt aus Feldern vom Typ ${quelle.name}.`);
    }
    function feldInfo(i) {
      const f = s.karte.felder[i], l = NH.LAND[f.land];
      if (!l) return;
      const n = f.zahl ? 6 - Math.abs(7 - f.zahl) : 0;
      meldung(l.rohstoff ? `${l.name} liefert ${NAMEN[l.rohstoff]} bei einer ${f.zahl} (${n} von 36 Würfen)${s.nebel === i ? '. Gerade lagern die Raubritter darauf.' + (NH.anteilVon(s) != null ? ` Den Räuber-Anteil bekommt ${NH.anteilVon(s) === ich() ? 'gerade du' : s.spieler[NH.anteilVon(s)].name}.` : '') : ''}` : `${l.name} liefert nichts.`);
    }

    /* ---------- Weitergeben bei mehreren Personen an einem Gerät ---------- */
    function reihum() {
      if (!pa.reihum || s.phase === 'ende') return;
      const w = NH.wer(s).filter((p) => pa.menschen.includes(p));
      if (!w.length || w.includes(pa.ich) || decke) return;
      const p = w[0], q = s.spieler[p];
      planFenster?.zu(); // zeigt, was dem bisherigen Spieler fehlt
      decke = h('div.decke', { style: { '--crew': G.crews[q.crew].farbe } }, h('div', null, h('i', { html: emblem(q, 96) }), h('h2', null, `Gib das Gerät an ${q.name}`), h('p', null, 'Die Handkarten bleiben bis dahin verdeckt.'), h('button.knopf.rot', { type: 'button', onclick: () => { decke.remove(); decke = null; pa.ich = p; abgabe = {}; male(); } }, `Ich bin ${q.name}`)));
      el.append(decke);
      decke.querySelector('button').focus();
      maleWahl();
    }

    /* ---------- Dialoge ---------- */
    const imZug = () => s.dran === ich() && s.phase === 'zug';
    /** vorlage {gib, nimm}: ein Angebot zum Anpassen oder der Rohstoff aus einer Anfrage */
    function handelBlatt(vorwahl, partner, vorlage) {
      let art = partner != null ? 'leute' : merk.lies('handel', 'kontor');
      let an = partner != null ? [].concat(partner) : []; // leer = alle
      let sucht = true, worum = null;
      if (vorwahl) art = 'kontor';
      const q = () => s.spieler[ich()].hand;
      let gib = vorwahl && q()[vorwahl] >= m.kurse[vorwahl] ? vorwahl : null, nimm = null;
      const g1 = { ...vorlage?.gib }, n1 = { ...vorlage?.nimm };
      const innen = h('div');
      let fertig;
      const mal = () => {
        const reiter = h('div.reiter', { role: 'tablist' }, [['kontor', 'Kontor'], ['anfrage', 'Herumfragen'], ['leute', 'Angebot']].map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(art === k), onclick: () => { art = k; merk.schreib('handel', k); mal(); } }, t)));
        const wahl = (akt, pruef, cb, zusatz) => h('div.rohwahl', null, R5.map((r) => h('button', { type: 'button', 'aria-pressed': String(akt === r), disabled: !pruef(r), style: { '--c': G.F[r][1] }, onclick: () => { cb(r); mal(); } }, h('i', { html: marke(r, 34) }), h('b', null, NAMEN[r]), h('small', null, zusatz(r)))));
        const andere = s.spieler.map((_, p) => p).filter((p) => p !== ich());
        const chip = (gewaehlt, tun, aus, ...inhalt) => h('button.partner', { type: 'button', 'aria-pressed': String(gewaehlt), disabled: aus, onclick: () => { tun(); mal(); } }, inhalt);
        const wen = andere.length > 1 && [h('h3', null, 'Wen fragst du?'), h('div.partnerwahl', null,
          chip(!an.length, () => { an = []; }, false, h('i', { html: sym.leute }), h('span', null, 'Alle')),
          andere.map((p) => { const q2 = s.spieler[p], n = NH.handSumme(q2.hand); return chip(an.includes(p), () => { an = an.includes(p) ? an.filter((x) => x !== p) : [...an, p].sort(); if (an.length === andere.length) an = []; }, !n, h('i', { html: emblem(q2, 26) }), h('span', null, q2.name, h('small', null, n === 1 ? '1 Karte' : `${n || 'keine'} Karten`))); }))];
        if (art === 'anfrage') {
          const da = (r) => sucht || q()[r] > 0;
          if (worum && !da(worum)) worum = null;
          leere(innen, reiter, h('p.leise', null, 'Hör dich erst um. Es wechseln noch keine Karten, und die anderen dürfen flunkern.'), wen,
            h('h3', null, 'Worum geht es?'), h('div.partnerwahl', null, chip(sucht, () => { sucht = true; }, false, h('span', null, 'Ich suche etwas')), chip(!sucht, () => { sucht = false; }, false, h('span', null, 'Ich habe etwas übrig'))),
            wahl(worum, da, (r) => { worum = r; }, (r) => `du hast ${q()[r] || 0}`),
            h('button.knopf.rot.voll', { type: 'button', disabled: !worum, onclick: async () => { const a = { t: 'anfrage', art: sucht ? 'suche' : 'biete', rohstoff: worum, ...(an.length && { an }) }; fertig(); await pa.tue(a); } }, !worum ? 'Wähle einen Rohstoff' : an.length ? `${namen(an)} fragen` : andere.length > 1 ? 'Alle fragen' : 'Fragen'));
        } else if (art === 'kontor') {
          leere(innen, reiter, h('h3', null, 'Du gibst'), wahl(gib, (r) => (q()[r] || 0) >= m.kurse[r], (r) => { gib = r; if (nimm === r) nimm = null; }, (r) => `${m.kurse[r]} von ${q()[r] || 0}`),
            h('h3', null, 'Du bekommst'), wahl(nimm, (r) => r !== gib && s.vorrat[r] > 0, (r) => { nimm = r; }, () => '1 Stück'),
            h('button.knopf.rot.voll', { type: 'button', disabled: !gib || !nimm, onclick: async () => { const a = { t: 'kontor', gib, nimm }; fertig(); await pa.tue(a); } }, gib && nimm ? `${m.kurse[gib]} ${NAMEN[gib]} gegen 1 ${NAMEN[nimm]}` : 'Wähle beide Seiten'),
            !R5.some((r) => (q()[r] || 0) >= m.kurse[r]) && h('p.leise', null, 'Für das Kontor brauchst du genug Karten einer Sorte. Mit einem Hafen wird es günstiger.'));
        } else {
          const zeile = (o, grenze) => h('div.rohwahl.zaehler', null, R5.map((r) => { const n = o[r] || 0, max = grenze(r); return h('div', null, h('button.plus', { type: 'button', 'aria-label': `${NAMEN[r]} mehr`, disabled: n >= max, onclick: () => { o[r] = n + 1; mal(); } }, h('i', { html: marke(r, 34) }), h('b', null, String(n))), h('button.minus', { type: 'button', 'aria-label': `${NAMEN[r]} weniger`, disabled: !n, onclick: () => { o[r] = n - 1; mal(); } }, h('i', { html: sym.minus }))); }));
          const ok = summe(g1) && summe(n1);
          leere(innen, reiter, wen, h('h3', null, 'Du gibst'), zeile(g1, (r) => (n1[r] ? 0 : q()[r] || 0)), h('h3', null, 'Du möchtest'), zeile(n1, (r) => (g1[r] ? 0 : 9)),
            h('button.knopf.rot.voll', { type: 'button', disabled: !ok, onclick: async () => { const a = { t: 'angebot', gib: rein(g1), nimm: rein(n1), ...(an.length && { an }) }; fertig(); await pa.tue(a); } }, ok ? (an.length ? `${namen(an)} anbieten` : andere.length > 1 ? 'Allen anbieten' : 'Anbieten') : 'Beide Seiten brauchen etwas'));
        }
      };
      const rein = (o) => Object.fromEntries(Object.entries(o).filter(([, n]) => n > 0));
      offenesBlatt = blatt({ titel: vorlage?.nr ? 'Angebot anpassen' : 'Tauschen', inhalt: (zu) => { fertig = zu; mal(); return innen; } });
      offenesBlatt.bleibt = () => imZug();
    }

    function rohstoffWahl(titel, anzahl, text) {
      return new Promise((fertig) => {
        let w = [];
        const innen = h('div');
        let zuFn, erg = null;
        const mal = () => leere(innen, h('p', null, text), h('div.rohwahl', null, R5.map((r) => { const n = w.filter((x) => x === r).length; return h('button', { type: 'button', 'aria-pressed': String(n > 0), disabled: anzahl > 1 && s.vorrat[r] <= n && !n, style: { '--c': G.F[r][1] }, onclick: () => { if (anzahl === 1) w = [r]; else if (w.length < anzahl && s.vorrat[r] > n) w = [...w, r]; else w = w.filter((x) => x !== r); mal(); } }, h('i', { html: marke(r, 34) }), h('b', null, NAMEN[r]), anzahl > 1 && h('small', null, n ? `${n} mal` : ' ')); })),
          h('button.knopf.rot.voll', { type: 'button', disabled: w.length !== anzahl, onclick: () => { erg = w; zuFn(); } }, w.length === anzahl ? 'Karte spielen' : `Noch ${anzahl - w.length} wählen`));
        offenesBlatt = blatt({ titel, inhalt: (zu) => { zuFn = zu; mal(); return innen; }, beimSchliessen: () => fertig(erg) });
        offenesBlatt.bleibt = () => s.dran === ich();
      });
    }

    async function spieleLogbuch(art) {
      if (art === 'strandgut') { const w = await rohstoffWahl('Strandgut', 2, 'Welche zwei Rohstoffe holst du dir?'); if (!w) return; const nimm = {}; for (const r of w) nimm[r] = (nimm[r] || 0) + 1; return pa.tue({ t: 'logbuch', art, nimm }); }
      if (art === 'strandvogt') { const w = await rohstoffWahl('Strandvogt', 1, 'Welchen Rohstoff verlangst du von allen?'); if (!w) return; return pa.tue({ t: 'logbuch', art, rohstoff: w[0] }); }
      return pa.tue({ t: 'logbuch', art });
    }
    function logbuchBlatt() {
      const karten = s.spieler[ich()]?.logbuch || [];
      if (!karten.length) return meldung('Du hast noch keine Logbuchkarten.');
      const gruppen = new Map();
      for (const k of karten) { const g = gruppen.get(k.art) || { art: k.art, n: 0 }; g.n++; gruppen.set(k.art, g); }
      const grund = (art) => {
        const kd = NH.karten[art];
        if (kd?.art === 'Wahrzeichen') return 'Zählt 1 Punkt';
        if (s.dran !== ich()) return 'Erst in deinem Zug';
        if (s.gespieltImZug) return 'Nur eine Karte pro Zug';
        if (karten.filter((k) => k.art === art).every((k) => k.zug === s.zug)) return 'Ab deinem nächsten Zug';
        return 'Geht gerade nicht';
      };
      offenesBlatt = blatt({
        titel: 'Dein Logbuch', klasse: 'breit',
        inhalt: (zu) => h('div.logreihe', null, [...gruppen.values()].map((g) => h('figure', null, h('div', { html: NH.karten[g.art] ? NH.karte(g.art) : '' }), h('figcaption', null, g.n > 1 && h('b', null, `${g.n} mal `), m.logbuch[g.art] ? h('button.knopf.rot.schmal', { type: 'button', onclick: () => { zu(); spieleLogbuch(g.art); } }, 'Spielen') : h('span', null, grund(g.art)))))),
      });
      offenesBlatt.bleibt = () => false;
    }

    function spielerBlatt(p) {
      const q = s.spieler[p], pk = NH.punkte(s, p), offen = p === ich() || s.phase === 'ende';
      const GR = { huette: 'Siedlungen', turm: 'Städte', laengster: 'Längster Steg', lautestes: 'Lautestes Horn', wahrzeichen: 'Wahrzeichen' };
      const teile = pk.teile.filter((t) => t.n && (offen || t.grund !== 'wahrzeichen'));
      const t = NH.topo(s.karte);
      const haefen = [...new Set((s.karte.haefen || []).filter((hf) => [t.kanten[hf.kante].a, t.kanten[hf.kante].b].some((e) => s.ecken[e]?.p === p)).map((hf) => hf.art))];
      const zahlen = [['Rohstoffkarten', NH.handSumme(q.hand)], ['Logbuchkarten', anz(q.logbuch)], ['Gespielte Sturmhörner', q.gespielt.nebelhorn || 0], ['Längster eigener Steg', NH.stegLaenge(s, p)], ['Noch im Vorrat', `${q.vorrat.steg} Stege, ${q.vorrat.huette} Siedlungen, ${q.vorrat.turm} Städte`]];
      blatt({ titel: q.name, klasse: 'klein', fuss: p !== ich() && m.handeln && !sperre && NH.handSumme(q.hand) ? (zu) => h('button.knopf.rot', { type: 'button', onclick: () => { zu(); if (m.handeln && !sperre) handelBlatt(null, p); } }, 'Tausch anbieten') : null, inhalt: h('div.steckbrief', null,
        h('div.steckkopf', { style: { '--crew': G.crews[q.crew].farbe } }, h('i', { html: emblem(q, 62) }), h('div', null, h('b', null, `${offen ? pk.gesamt : pk.offen} Punkte`), h('small', null, q.typ === 'bot' ? 'Computergegner' : `Mannschaft ${G.crews[q.crew].name}`))),
        h('dl', null, teile.map((x) => [h('dt', null, GR[x.grund] || x.name || x.grund), h('dd', null, String(x.n))]), zahlen.map(([a, b]) => [h('dt', null, a), h('dd', null, String(b))]),
          haefen.length ? [h('dt', null, 'Häfen'), h('dd', null, haefen.map((a) => (a === 'alle' ? '3:1' : `${NAMEN[a]} 2:1`)).join(', '))] : null)) });
    }

    /** Spieltempo: online stellt es der Gastgeber für den ganzen Tisch ein */
    function tempoWahl() {
      const kasten = h('div.tempowahl', { role: 'group', 'aria-label': 'Spieltempo' });
      const mal = () => leere(kasten, h('b', null, 'Spieltempo'),
        h('div.reiter', null, Object.entries(ui.TEMPO).map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(pa.tempo === k), disabled: !pa.darfTempo, onclick: async () => { if (await pa.setzeTempo(k)) { schau.male(); mal(); } } }, t.name))),
        h('small', null, pa.modus !== 'online' ? 'Gilt für die Züge der Computer und dafür, wie lange Aktionen zu sehen sind.' : pa.darfTempo ? 'Gilt für alle am Tisch.' : 'Das Tempo stellt der Gastgeber für alle ein.'));
      mal();
      return kasten;
    }

    function menue() {
      const b = blatt({ titel: 'Partie', klasse: 'klein', inhalt: (zu) => h('div.menueliste', null,
        h('button', { type: 'button', onclick: () => { zu(); protokollBlatt(); } }, h('i', { html: sym.uhr }), 'Protokoll ansehen'),
        h('button', { type: 'button', onclick: () => { zu(); blatt({ titel: 'Regeln', klasse: 'hoch', inhalt: ui.regeln().querySelector('.regelseite') }); } }, h('i', { html: sym.buch }), 'Regeln nachlesen'),
        tempoWahl(),
        pa.modus === 'online' && pa.wirt && pa.menschen.length > 1 && h('button', { type: 'button', onclick: () => { zu(); platzVergeben(); } }, h('i', { html: sym.geraet }), 'Mitspieler hat neues Gerät'),
        ui.Brett3D?.geht() && h('button', { type: 'button', onclick: () => { zu(); merk.schreib('brett', brett.raum ? '2d' : '3d'); tauscheBrett(); } }, h('i', { html: sym.karten }), brett.raum ? 'Flaches Brett zeigen' : '3D-Brett zeigen'),
        brett.raum && !ruhig() && h('button', { type: 'button', onclick: () => { zu(); const an = !ui.Brett3D.bewegt(); ui.Brett3D.schalteBewegung(an); meldung(an ? 'Die Karte lebt wieder.' : 'Die Karte bleibt jetzt still. Das spart Akku.'); } }, h('i', { html: sym.blitz }), ui.Brett3D.bewegt() ? 'Karte stillstellen' : 'Karte beleben'),
        ich() != null && h('button', { type: 'button', onclick: async () => { zu(); const q = s.spieler[ich()], w = await ui.wappenEditor({ wappen: q.wappen, crew: q.crew, merken: !pa.reihum }); if (w !== undefined) pa.wechsleWappen(w); } }, h('i', { html: sym.stift }), 'Mein Wappen'),
        h('button', { type: 'button', onclick: () => { zu(); const an = !merk.lies('rufe', true); merk.schreib('rufe', an); meldung(an ? 'Reaktionen sind wieder zu sehen.' : 'Reaktionen bleiben jetzt verborgen.'); } }, h('i', { html: sym.leute }), merk.lies('rufe', true) ? 'Reaktionen verbergen' : 'Reaktionen zeigen'),
        brett.raum && h('button', { type: 'button', onclick: () => { zu(); ui.Brett3D.grafikBlatt(); } }, h('i', { html: sym.haus || sym.karten }), 'Grafik einstellen'),
        h('button', { type: 'button', onclick: () => { zu(); ui.geh(''); } }, h('i', { html: sym.zurueck }), 'Zur Startseite'),
        h('p.leise', null, pa.modus === 'online' ? `Die Partie bleibt gespeichert. Du findest sie unter „Online mit Freunden“, der Code ist ${pa.meta?.code || ''}.` : 'Die Partie wird auf diesem Gerät gespeichert, du kannst später weiterspielen.'),
        Object.keys(s.opt.module || {}).length ? h('p.leise', null, 'Sonderregeln in dieser Partie, ' + Object.keys(s.opt.module).map((id) => NH.MODULE.find((x) => x.id === id)?.name || id).join(', ') + '.') : null) });
      return b;
    }

    /** Gastgeber: Platz freigeben, damit derselbe Mitspieler mit einem anderen Gerät zurückkommt */
    function platzVergeben() {
      blatt({ titel: 'Wer kommt mit neuem Gerät?', klasse: 'klein', inhalt: (zu) => h('div.menueliste', null, pa.menschen.filter((p) => p !== ich()).map((p) => h('button', { type: 'button', onclick: async () => { zu(); try { pa.tisch.nimm(await NH.netz.ruf('freigeben', { id: pa.id, platz: p })); meldung(`${s.spieler[p].name} kann jetzt mit dem Code ${pa.meta.code} wieder einsteigen.`); } catch (e) { meldung(e.message, 'fehler'); } } }, h('i', { html: emblem(s.spieler[p], 30) }), s.spieler[p].name)), h('p.leise', null, 'Das bisherige Gerät verliert dabei den Platz.')) });
    }

    function endeBlatt() {
      const sieger = s.spieler[s.sieger], c = G.crews[sieger.crew];
      const rang = s.spieler.map((q, p) => ({ q, p, pk: NH.punkte(s, p) })).sort((a, b) => (b.p === s.sieger) - (a.p === s.sieger) || b.pk.gesamt - a.pk.gesamt);
      const GR = { huette: 'Siedlungen', turm: 'Städte', laengster: 'Längster Steg', lautestes: 'Lautestes Horn', wahrzeichen: 'Wahrzeichen' };
      const bild = `<svg viewBox="-150 -112 300 150" aria-hidden="true"><rect x="-150" y="-112" width="300" height="150" fill="${G.F.meerTief}"/><g class="leuchten">${G.strahlen({ x: 0, y: -52, von: 20, bis: 190, n: 26, farbe: '#FFE9A8', breite: 5, seed: 5 })}</g>${G.p(G.welle(-150, 150, 14, 4, 34, 40, 0.3), G.F.meer)}${sieger.wappen ? G.setze(G.wappenFahne(sieger.wappen), 20, -36, 1.35) + G.setze(G.wappenFahne(sieger.wappen), -50, -10) + G.setze(G.wappenFahne(sieger.wappen), 71, -6, 0.9) : ''}${G.setze(G.figur.turm(sieger.crew), 0, 8, 1.15)}${G.setze(G.figur.huette(sieger.crew), -62, 12, 0.9)}${G.setze(G.figur.huette(sieger.crew), 60, 14, 0.8)}</svg>`;
      blatt({ titel: `${sieger.name} gewinnt!`, klasse: 'ende', inhalt: h('div', null, h('div.siegbild', { style: { '--crew': c.farbe }, html: bild }),
        h('ol.rangliste', null, rang.map(({ q, pk }) => h('li', null, h('i', { html: emblem(q, 34) }), h('div', null, h('b', null, q.name), h('small', null, pk.teile.filter((t) => t.n).map((t) => `${GR[t.grund] || t.name || t.grund} ${t.n}`).join(', '))), h('i', { html: siegel(pk.gesamt, 36) })))),
        h('p.leise', null, `${Math.ceil(s.zug / s.spieler.length)} Runden gespielt.`, pa.modus === 'online' && !pa.wirt ? ' Der Gastgeber kann gleich eine neue Runde starten.' : ''),
        ui.rueckblick(s),
        pa.modus === 'online' && ich() != null && h('div.festrufe', { role: 'group', 'aria-label': 'Reagieren' }, ['jubel', 'lob', 'lachen', 'fluch'].map((r) => h('button', { type: 'button', 'aria-label': G.rufe[r], title: G.rufe[r], html: ui.rufZeichen(r, 34), onclick: () => pa.rufe(r) })))),
      fuss: (zu) => [h('button.knopf.hell', { type: 'button', onclick: () => { zu(); ui.geh(''); } }, 'Zum Start'), pa.modus === 'online' && pa.wirt && h('button.knopf.rot', { type: 'button', onclick: async () => { zu(); try { pa.tisch.nimm(await NH.netz.ruf('nochmal', { id: pa.id })); } catch (e) { meldung(e.message, 'fehler'); } } }, 'Noch eine Runde'), pa.modus === 'lokal' && h('button.knopf.rot', { type: 'button', onclick: () => { zu(); ui.partie.neu({ spieler: s.spieler.map(({ name, crew, typ, wappen }) => ({ name, crew, typ, wappen })), opt: { ziel: s.opt.ziel, form: s.opt.form, module: s.opt.module }, stufe: pa.stufe }); } }, 'Noch eine Runde')] });
    }

    /* ---------- Anschluss ---------- */
    let warteUhr;
    pa.ansicht = {
      zeige, anwesend: () => maleLeiste(), ruf: zeigeRuf,
      /** Antwort des Servers steht aus: Eingaben sperren, nach kurzer Zeit sichtbar machen */
      wartet: (ja) => { clearTimeout(warteUhr); sperre = ja; if (ja) warteUhr = setTimeout(() => el.classList.add('sendet'), 260); else el.classList.remove('sendet'); if (m) { maleWahl(); maleTasten(); } },
    };
    ui.aufraeumen = () => { fest?.zu(); schau.zu(); document.querySelectorAll('.kartenblitz').forEach((x) => x.remove()); rufwahl.zu(); document.querySelectorAll('.rufblase').forEach((x) => x.remove()); breit.removeEventListener('change', maleBauplan); offenesBlatt?.zu(); planFenster?.zu(); logFenster?.zu(); pa.schliesse(); if (ui.partie.aktiv === pa) ui.partie.aktiv = null; };
    maleTon();
    tickerText = '';
    requestAnimationFrame(() => { male(); if (pa.reihum) { const w = NH.wer(s).filter((p) => pa.menschen.includes(p)); if (w.length && !w.includes(pa.ich)) reihum(); } if (s.phase === 'ende') endeBlatt(); else pa.weiter(); });
    return el;
  };

  const planBild = `<svg viewBox="0 0 24 24" class="sym" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.4H17.4V18.6H6.2A2.2 2.2 0 0 1 4 16.4ZM17.4 8.4H20V16.4A2.2 2.2 0 0 1 17.8 18.6"/><path d="M7.4 15V11.4L10.7 8.6L14 11.4V15Z"/></g></svg>`;
  const rufBild = `<svg viewBox="0 0 24 24" class="sym" aria-hidden="true"><path d="M4 5.4H20V16H11.4L7 20V16H4Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M8.6 10.6V10.7M12 10.6V10.7M15.4 10.6V10.7" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const tauschBild = `<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><g fill="none" stroke="${G.F.tinte}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13H28L22.4 7.4" stroke="${G.F.rot}"/><path d="M30 23H8L13.6 28.6" stroke="${G.F.meer}"/></g></svg>`;
  const orden = {
    steg: `<svg viewBox="-14 -14 28 28" aria-hidden="true"><circle r="13" fill="${G.F.messing}" stroke="${G.F.tinte}" stroke-width="1.6"/>${G.setze(G.re(-9, -3.4, 18, 6.8, G.F.tinte, 'rx="1.6"') + G.l('M-5.4 -3V3M-1.8 -3V3M1.8 -3V3M5.4 -3V3', G.F.messing, 1.2), 0, 0, 1, -32)}</svg>`,
    horn: `<svg viewBox="-14 -14 28 28" aria-hidden="true"><circle r="13" fill="${G.F.messing}" stroke="${G.F.tinte}" stroke-width="1.6"/><path d="M-7.6 -1.6L2 -5V5L-7.6 1.6ZM2 -5L6 -7.6V7.6L2 5Z" fill="${G.F.tinte}"/></svg>`,
  };

  ui.beiStart = ui.beiStart || [];
  ui.beiStart.push(() => { ui.wege.spiel = ansicht; });
})();
