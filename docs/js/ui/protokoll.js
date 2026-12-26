/* Nebelholm – aus Protokolleinträgen werden Sätze */
(() => {
  const NH = globalThis.NH;
  const { mengeText, NAMEN } = NH.ui;
  const BAU = { steg: 'einen Steg', huette: 'eine Siedlung', turm: 'eine Stadt' };

  /** Name eines Feldes, zum Beispiel „Lehmgrube 8“ */
  const feldName = (s, i) => {
    const f = s.karte.felder[i];
    if (!f) return 'ein Feld';
    return NH.LAND[f.land].name + (f.zahl ? ' ' + f.zahl : '');
  };

  /** Satz zu einem Eintrag. ich = eigener Platz (für „du“), leerer Text = nicht zeigen */
  const satz = (e, s, ich) => {
    const du = e.p != null && e.p === ich;
    const wer = (p) => s.spieler[p]?.name ?? 'Jemand';
    const N = e.p != null ? (du ? 'Du' : wer(e.p)) : '';
    const v = (ihr, er) => `${N} ${du ? ihr : er}`;
    const wem = (p) => (p === ich ? 'dir' : wer(p));
    switch (e.t) {
      case 'start': return `Die Partie beginnt. ${s.spieler[s.start].name} fängt an.`;
      case 'gruendung': return `${v('setzt', 'setzt')} ${BAU[e.was]}.`;
      case 'startertrag': return mengeText(e.karten) ? `${v('bekommst', 'bekommt')} zum Start ${mengeText(e.karten)}.` : '';
      case 'wurf': return `${v('würfelst', 'würfelt')} ${e.w[0] + e.w[1]}.`;
      case 'ertrag': {
        const t = Object.entries(e.karten || {}).filter(([, m]) => mengeText(m)).map(([p, m]) => `${+p === ich ? 'du' : wer(p)} ${mengeText(m)}`);
        if (!t.length) return 'Niemand erntet etwas.';
        if (t.length === 1) return t[0].startsWith('du ') ? `Du erntest ${t[0].slice(3)}.` : t[0].replace(/ (?=\d)/, ' erntet ') + '.';
        return 'Ernte für ' + t.map((x) => x.replace(/^du /, 'dich ').replace(/ (?=\d)/, ' (') + ')').join(', ') + '.';
      }
      case 'mangel': return e.rest > 0 ? `Im Kontor war nur noch ${e.rest} ${NAMEN[e.rohstoff]} übrig.` : `Im Kontor ist zu wenig ${NAMEN[e.rohstoff]}, dabei geht die Runde leer aus.`;
      case 'abwurf': return `${v('verlierst', 'verliert')} ${e.n} Karten an die Raubritter.`;
      case 'nebel': return `${v('schickst', 'schickt')} die Raubritter auf ${feldName(s, e.feld)}.`;
      case 'raub': return `${v('ziehst', 'zieht')} ${wem(e.opfer)} ${e.rohstoff && (du || e.opfer === ich) ? '1 ' + NAMEN[e.rohstoff] : 'eine Karte'} ab.`;
      case 'bau': return `${v('baust', 'baut')} ${BAU[e.was]}${e.frei ? ', kostenlos' : ''}.`;
      case 'logbuchKauf': return `${v('kaufst', 'kauft')} eine Logbuchkarte.`;
      case 'logbuch': {
        const name = NH.karten[e.art]?.name || NH.logbuchkarte?.(e.art)?.name || e.art;
        let t = `${v('spielst', 'spielt')} ${name}`;
        if (e.nimm) t += ` und ${du ? 'nimmst' : 'nimmt'} ${mengeText(e.nimm)}`;
        if (e.rohstoff) { const n = Object.values(e.beute || {}).reduce((a, b) => a + b, 0); t += ` und ${du ? 'verlangst' : 'verlangt'} ${NAMEN[e.rohstoff]}. ${n ? `Beute ${n}` : 'Niemand hat etwas davon'}`; }
        return t + '.';
      }
      case 'kontor': return `${v('tauschst', 'tauscht')} im Kontor ${e.kurs} ${NAMEN[e.gib]} gegen 1 ${NAMEN[e.nimm]}.`;
      case 'anfrage': {
        const an = e.an ? e.an.map((p) => (p === ich ? 'dich' : wer(p))).join(' und ') : du ? 'alle' : 'in die Runde';
        return e.art === 'suche' ? `${v('fragst', 'fragt')} ${an} nach ${NAMEN[e.rohstoff]}${e.rohstoff === 'schafe' ? 'n' : ''}.` : `${v('hast', 'hat')} ${NAMEN[e.rohstoff]} übrig und ${du ? 'fragst' : 'fragt'} ${an}.`;
      }
      case 'handel': return `${v('gibst', 'gibt')} ${wem(e.mit)} ${mengeText(e.gib)} für ${mengeText(e.nimm)}.`;
      case 'laengster': return e.p == null ? 'Der längste Steg gehört gerade niemandem.' : `${v('hast', 'hat')} jetzt den längsten Steg mit ${e.n} Teilen.`;
      case 'lautestes': return e.p == null ? 'Das lauteste Horn gehört gerade niemandem.' : `${v('hast', 'hat')} jetzt das lauteste Horn.`;
      case 'sieg': return `${v('gewinnst', 'gewinnt')} mit ${e.punkte} Punkten!`;
      case 'modul': return e.text || '';
      default: return '';
    }
  };
  NH.ui.satz = satz;
  NH.ui.feldName = feldName;
})();
