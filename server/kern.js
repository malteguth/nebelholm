/* Nebelholm – Spielserver, Kernlogik
   Läuft unverändert als Supabase Edge Function und zum Testen in Node.
   Der Server ist die einzige Stelle, die den vollständigen Spielstand kennt. Er würfelt, prüft jede
   Aktion mit derselben Engine wie die Oberfläche und schickt jedem Gerät nur NH.sicht(stand, platz).

   lager:  lies(id), perCode(code), neu(zeile), schreibe(id, felder, alteRev) -> bool, liste(kennung), loesche(id), raeume()
           vermerke(id, felder, rev) -> bool, schreibt wie schreibe, lässt die Standnummer aber stehen
   melde:  (id, rev, ruf) => Promise, sagt allen Geräten Bescheid, dass es etwas Neues gibt. ruf = nur eine Reaktion */

const ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const zufall32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
const zufallsText = (n, alphabet = ZEICHEN) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => alphabet[b % alphabet.length]).join('');
const klon = (x) => JSON.parse(JSON.stringify(x));

class Spielfehler extends Error { constructor(text, code = 'anfrage') { super(text); this.code = code; } }
const nein = (text, code) => { throw new Spielfehler(text, code); };

/** Gerätekennungen werden nur als Prüfsumme gespeichert */
async function pruefsumme(kennung) {
  if (typeof kennung !== 'string' || kennung.length < 16 || kennung.length > 80) nein('Dein Gerät hat keine gültige Kennung. Lade die Seite neu.', 'kennung');
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nebelholm:' + kennung));
  return Array.from(new Uint8Array(b).slice(0, 16), (x) => x.toString(16).padStart(2, '0')).join('');
}
const name = (t) => (typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '');

/** Schnelle Reaktionen: Auswahl und Bremse gegen zu viele. Die Bilder dazu stehen in js/grafik/heraldik.js */
const RUFE = ['jubel', 'fluch', 'tausch', 'lob', 'danke', 'eile', 'staunen', 'lachen'];
const RUF_PAUSE = 2500, RUF_FENSTER = 30000, RUF_MENGE = 5, RUF_FRISCH = 9000;

/** Spieltempo des Tisches. Es steuert nur Pausen und Anzeige in den Geräten, der Server rechnet immer gleich. */
const TEMPI = ['gemuetlich', 'normal', 'schnell'];
const tempoLesen = (t) => (TEMPI.includes(t) ? t : 'normal');

export function baueServer(NH, lager, melde) {
  const optionen = (o = {}) => {
    const module = {};
    for (const m of NH.MODULE) {
      const e = o.module?.[m.id];
      if (!e || typeof e !== 'object') continue;
      const w = (module[m.id] = {});
      for (const [k, d] of Object.entries(m.einstellungen || {})) {
        const v = e[k];
        if (d.typ === 'zahl') w[k] = Number.isFinite(+v) && v !== null && v !== '' ? Math.min(d.max, Math.max(d.min, Math.round(+v))) : d.standard;
        else if (d.typ === 'wahl') w[k] = Object.hasOwn(d.werte || {}, v) ? v : d.standard;
        else w[k] = v === undefined ? d.standard : !!v;
      }
    }
    return {
      ziel: Math.min(16, Math.max(6, Math.round(+o.ziel) || 10)),
      form: Object.hasOwn(NH.FORMEN, o.form) ? o.form : 'rund',
      stufe: o.stufe === 'gemuetlich' ? 'gemuetlich' : 'clever',
      tempo: tempoLesen(o.tempo),
      module,
    };
  };

  /** Übersicht ohne Kennungen, für das anfragende Gerät */
  const meta = (p, h) => ({
    id: p.id, code: p.code, titel: p.titel, status: p.status, rev: p.rev, dran: p.dran, zug: p.zug, sieger: p.sieger, opt: p.opt, geaendert: p.geaendert,
    wirt: p.wirt === h, ich: p.plaetze.findIndex((x) => x.kennung && x.kennung === h),
    plaetze: p.plaetze.map((x) => ({ crew: x.crew, typ: x.typ, name: x.name, ...(x.offen ? { offen: true } : {}), ...(x.wappen ? { wappen: x.wappen } : {}) })),
  });
  /** Spielstand, wie ihn dieser Platz sehen darf. Nach dem Ende liegt alles offen. */
  const sicht = (p, h) => {
    if (!p.stand) return null;
    const platz = p.plaetze.findIndex((x) => x.kennung && x.kennung === h);
    if (p.stand.phase === 'ende') { const s = klon(p.stand); delete s.rng; return s; }
    return NH.sicht(p.stand, platz);
  };
  /** Reaktionen der letzten Sekunden, vor = Alter in Millisekunden */
  const rufe = (p) => { const jetzt = Date.now(); return p.plaetze.flatMap((x, i) => (x.ruf && jetzt - x.ruf.nr < RUF_FRISCH ? [{ p: i, r: x.ruf.r, nr: x.ruf.nr, vor: Math.max(0, jetzt - x.ruf.nr) }] : [])); };
  const antwort = (p, h) => ({ rev: p.rev, meta: meta(p, h), sicht: sicht(p, h), rufe: rufe(p) });
  /** Wappen gehört nur dazu, wenn es gültig ist */
  const mitWappen = (x) => { const w = NH.wappenLesen(x); return w ? { wappen: w } : {}; };
  const fuerEngine = (p) => p.plaetze.map(({ name, crew, typ, wappen }) => ({ name, crew, typ, ...(wappen ? { wappen } : {}) }));

  const hole = async (id) => (typeof id === 'string' && /^[A-Z0-9]{8,24}$/.test(id) && (await lager.lies(id))) || nein('Diese Partie gibt es nicht mehr.', 'weg');

  /** Zeile ändern. Gleichzeitige Änderungen erkennt die Standnummer, dann wird neu gelesen und wiederholt. */
  const aendere = async (id, fn) => {
    for (let i = 0; i < 7; i++) {
      const alt = await hole(id), p = klon(alt);
      fn(p);
      const { id: _i, code, rev, erstellt, geaendert, ...felder } = p;
      if (await lager.schreibe(id, felder, alt.rev)) {
        p.rev = alt.rev + 1;
        await melde(id, p.rev).catch(() => {});
        return p;
      }
      await new Promise((f) => setTimeout(f, 25 + Math.random() * 60 * (i + 1)));
    }
    nein('Gerade ist viel los an diesem Tisch. Versuch es gleich noch einmal.', 'besetzt');
  };
  const nachZug = (p) => {
    // Nach einem Zug dürfen ab 5 Personen die anderen kurz bauen, dann wartet der Tisch auf sie
    p.dran = p.stand.phase === 'zwischenbau' ? NH.wer(p.stand)[0] : p.stand.dran; p.zug = p.stand.zug;
    if (p.stand.phase === 'ende') { p.status = 'ende'; p.sieger = p.stand.sieger; }
  };
  const nurWirt = (p, h) => { if (p.wirt !== h) nein('Das darf nur der Gastgeber.', 'recht'); };
  const nurOffen = (p) => { if (p.status !== 'offen') nein('Die Partie läuft schon.', 'laeuft'); };

  const wege = {
    async anlegen({ titel, plaetze, opt }, h) {
      if (!Array.isArray(plaetze) || plaetze.length < 2 || plaetze.length > NH.CREWS.length) nein(`Eine Partie braucht 2 bis ${NH.CREWS.length} Plätze.`);
      const crews = new Set();
      const sauber = plaetze.map((x, i) => {
        if (!NH.CREWS.includes(x?.crew) || crews.has(x.crew)) nein('Jede Mannschaft darf nur einmal vorkommen.');
        crews.add(x.crew);
        if (i === 0) return { crew: x.crew, typ: 'mensch', name: name(x.name) || 'Gastgeber', kennung: h, ...mitWappen(x.wappen) };
        return x.typ === 'bot' ? { crew: x.crew, typ: 'bot', name: name(x.name) || 'Computer' } : { crew: x.crew, typ: 'frei', name: '' };
      });
      if ((await lager.liste(h)).filter((p) => p.status !== 'ende').length >= 12) nein('Du hast schon viele offene Partien. Lösch erst ein paar alte.', 'viele');
      lager.raeume().catch(() => {});
      for (let i = 0; i < 6; i++) {
        const p = { id: zufallsText(14), code: zufallsText(5), titel: (typeof titel === 'string' && titel.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40)) || `Runde von ${sauber[0].name}`, status: 'offen', wirt: h, plaetze: sauber, opt: optionen(opt), stand: null, rev: 1, dran: null, zug: 0, sieger: null };
        if (await lager.neu(p)) return antwort(p, h);
      }
      nein('Die Partie ließ sich nicht anlegen. Versuch es noch einmal.');
    },
    async liste(_, h) { return { partien: (await lager.liste(h)).map((p) => meta(p, h)) }; },
    async suche({ code }, h) {
      const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const p = c.length === 5 && (await lager.perCode(c));
      return p ? { meta: meta(p, h) } : nein('Zu diesem Code gibt es keine Partie.', 'weg');
    },
    async stand({ id, rev }, h) {
      const p = await hole(id);
      return Number.isInteger(rev) && rev === p.rev ? { rev, gleich: true, rufe: rufe(p) } : antwort(p, h);
    },
    async setzen({ id, platz, name: n, wappen }, h) {
      const wer = name(n) || nein('Sag uns noch, wie du heißt.');
      return antwort(await aendere(id, (p) => {
        const x = p.plaetze[platz];
        if (p.plaetze.some((y) => y.kennung === h)) nein('Du sitzt schon an diesem Tisch.', 'sitzt');
        if (!x) nein('Diesen Platz gibt es nicht.');
        if (p.status === 'offen' && x.typ === 'frei') p.plaetze[platz] = { crew: x.crew, typ: 'mensch', name: wer, kennung: h, ...mitWappen(wappen) };
        else if (x.typ === 'mensch' && x.offen) { x.kennung = h; delete x.offen; } // Gastgeber hat den Platz für ein neues Gerät freigegeben
        else nein('Der Platz ist schon vergeben.', 'vergeben');
      }), h);
    },
    async aufstehen({ id }, h) {
      return antwort(await aendere(id, (p) => {
        nurOffen(p);
        const i = p.plaetze.findIndex((x) => x.kennung === h);
        if (i > 0) p.plaetze[i] = { crew: p.plaetze[i].crew, typ: 'frei', name: '' };
      }), h);
    },
    /** Gastgeber: freien Platz mit einem Computer besetzen oder wieder freigeben */
    async platzart({ id, platz, typ, name: n }, h) {
      return antwort(await aendere(id, (p) => {
        nurWirt(p, h); nurOffen(p);
        const x = p.plaetze[platz];
        if (!x || platz === 0) nein('Diesen Platz kannst du nicht ändern.');
        if (x.typ === 'mensch') nein('Auf diesen Platz hat sich gerade jemand gesetzt.', 'vergeben');
        p.plaetze[platz] = typ === 'bot' ? { crew: x.crew, typ: 'bot', name: name(n) || 'Computer' } : { crew: x.crew, typ: 'frei', name: '' };
      }), h);
    },
    /** Gastgeber: Platz für ein neues Gerät freigeben, zum Beispiel nach einem Handywechsel */
    async freigeben({ id, platz }, h) {
      return antwort(await aendere(id, (p) => {
        nurWirt(p, h);
        const x = p.plaetze[platz];
        if (!x || x.typ !== 'mensch' || x.kennung === h) nein('Diesen Platz kannst du nicht freigeben.');
        delete x.kennung; x.offen = true;
      }), h);
    },
    async starten({ id }, h) {
      return antwort(await aendere(id, (p) => {
        nurWirt(p, h); nurOffen(p);
        if (p.plaetze.some((x) => x.typ === 'frei')) nein('Es ist noch ein Platz frei.');
        const { stufe, tempo, ...opt } = p.opt;
        p.stand = NH.neu({ spieler: fuerEngine(p), opt, seed: zufall32() });
        p.status = 'laeuft';
        nachZug(p);
      }), h);
    },
    async zug({ id, aktion, fuer }, h) {
      if (!aktion || typeof aktion !== 'object' || typeof aktion.t !== 'string') nein('Diese Aktion kennt der Server nicht.');
      return antwort(await aendere(id, (p) => {
        if (p.status !== 'laeuft') nein(p.status === 'ende' ? 'Die Partie ist schon zu Ende.' : 'Die Partie hat noch nicht begonnen.');
        const platz = p.plaetze.findIndex((x) => x.kennung === h);
        if (platz < 0) nein('Du schaust hier nur zu.', 'zuschauer');
        // Antworten gelten nur für das Angebot, das der Spieler gesehen hat. Seiten von früher schicken den Empfängerkreis nicht mit,
        // für sie prüft die Engine, ob das Angebot an diesen Platz geht.
        if (aktion.t === 'antwort' && fuer) { const a = p.stand.angebot; const m = a && [a.von, a.gib, a.nimm]; if (!a || (JSON.stringify(m) !== fuer && JSON.stringify([...m, a.an ?? null]) !== fuer)) nein('Das Angebot hat sich gerade geändert.', 'veraltet'); }
        const { fest, ...a } = aktion;
        p.stand = NH.anwenden(p.stand, { ...a, p: platz, z: zufall32() });
        nachZug(p);
      }), h);
    },
    /** Eigenes Wappen ändern, auch mitten in der Partie. Ohne gültiges Wappen gilt wieder das Zeichen der Mannschaft. */
    async wappen({ id, wappen }, h) {
      const neu = NH.wappenLesen(wappen);
      if (wappen && !neu) nein('Dieses Wappen kennt der Server nicht.');
      return antwort(await aendere(id, (p) => {
        const i = p.plaetze.findIndex((x) => x.kennung === h);
        if (i < 0) nein('Du schaust hier nur zu.', 'zuschauer');
        for (const x of [p.plaetze[i], p.stand?.spieler[i]]) { if (!x) continue; if (neu) x.wappen = neu; else delete x.wappen; }
      }), h);
    },
    /** Schnelle Reaktion. Sie steht nur kurz am Platz und ändert die Standnummer nicht, damit sie niemanden beim Ziehen stört. */
    async reaktion({ id, r }, h) {
      if (!RUFE.includes(r)) nein('Diese Reaktion kennt der Server nicht.');
      for (let i = 0; i < 5; i++) {
        const p = klon(await hole(id)), platz = p.plaetze.findIndex((x) => x.kennung === h);
        if (platz < 0) nein('Du schaust hier nur zu.', 'zuschauer');
        if (p.status === 'offen') nein('Die Partie hat noch nicht begonnen.');
        const x = p.plaetze[platz], jetzt = Date.now(), zeiten = (x.ruf?.zeiten || []).filter((t) => jetzt - t < RUF_FENSTER);
        if (zeiten.length >= RUF_MENGE || jetzt - (zeiten[zeiten.length - 1] ?? 0) < RUF_PAUSE) nein('Kurz durchatmen, gleich darfst du wieder rufen.', 'zuviel');
        x.ruf = { r, nr: jetzt, zeiten: [...zeiten, jetzt] };
        if (await lager.vermerke(id, { plaetze: p.plaetze }, p.rev)) {
          await melde(id, p.rev, true).catch(() => {});
          return { rufe: rufe(p) };
        }
        await new Promise((f) => setTimeout(f, 30 + Math.random() * 60));
      }
      nein('Gerade ist viel los an diesem Tisch. Versuch es gleich noch einmal.', 'besetzt');
    },
    /** nächster Schritt eines Computergegners, angestoßen von einem Gerät am Tisch */
    async bot({ id, basis, ungeduldig }, h) {
      let warten = false;
      try {
        return antwort(await aendere(id, (p) => {
          if (p.status !== 'laeuft' || p.rev !== basis || !p.plaetze.some((x) => x.kennung === h)) nein('veraltet', 'veraltet');
          const s = p.stand, stufe = p.opt.stufe, istBot = (i) => s.spieler[i].typ === 'bot';
          let a = NH.bot.reaktion(s, { stufe });
          if (!a) {
            const i = NH.wer(s).find(istBot);
            if (i == null) nein('veraltet', 'veraltet');
            a = NH.bot.zug(s, i, { stufe, ungeduldig: !!ungeduldig });
            if (!a) { warten = true; nein('wartet', 'wartet'); }
          }
          p.stand = NH.anwenden(s, { ...a, z: zufall32() });
          nachZug(p);
        }), h);
      } catch (e) {
        if (warten) return { warten: true };
        if (e.code === 'veraltet') return { veraltet: true };
        throw e;
      }
    },
    /** Gastgeber: am selben Tisch gleich noch eine Partie, neue Insel, gleiche Runde */
    async nochmal({ id }, h) {
      return antwort(await aendere(id, (p) => {
        nurWirt(p, h);
        if (p.status !== 'ende') nein('Die Partie läuft noch.');
        const { stufe, tempo, ...opt } = p.opt;
        p.stand = NH.neu({ spieler: fuerEngine(p), opt, seed: zufall32() });
        p.status = 'laeuft'; p.sieger = null;
        nachZug(p);
      }), h);
    },
    /** Gastgeber: Spieltempo für alle am Tisch */
    async tempo({ id, tempo }, h) {
      if (!TEMPI.includes(tempo)) nein('Dieses Tempo kennt der Server nicht.');
      return antwort(await aendere(id, (p) => { nurWirt(p, h); p.opt = { ...p.opt, tempo }; }), h);
    },
    async loeschen({ id }, h) { const p = await hole(id); nurWirt(p, h); await lager.loesche(id); await melde(id, -1).catch(() => {}); return { weg: true }; },
  };

  return async (anfrage) => {
    try {
      const weg = anfrage && Object.hasOwn(wege, anfrage.a) ? wege[anfrage.a] : nein('Diese Anfrage kennt der Server nicht.');
      return await weg(anfrage, await pruefsumme(anfrage.kennung));
    } catch (e) {
      if (e instanceof Spielfehler || (NH.Regelfehler && e instanceof NH.Regelfehler)) return { fehler: { text: e.message, code: e.code || 'regel' } };
      console.error(e);
      return { fehler: { text: 'Auf dem Spielserver ging etwas schief. Versuch es gleich noch einmal.', code: 'server' } };
    }
  };
}
