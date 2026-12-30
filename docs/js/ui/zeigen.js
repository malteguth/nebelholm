/* Nebelholm – zeigen, was gerade passiert
   Tempo: ein Wert für Pausen der Computergegner und für die Dauer der Anzeige.
   Schau: Tafel unter dem Brett (wer, was, bisheriger Zug) und Markierungen am Ort des Geschehens.
   Alles liegt als HTML über dem Brett und nimmt keine Eingaben an. Das Brett liefert nur punkt(art, nummer). */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const ui = NH.ui;
  const { h, leere, sym, marke, figur, logbuchZeichen, ruhig } = ui;

  /* ---------- Tempo ---------- */
  /** denken: Pause vor jedem Computerzug, bleiben: wie lange Tafel und Markierung stehen, flug: Dauer wandernder Karten, wurf: Ergebnis stehen lassen */
  const TEMPO = {
    gemuetlich: { name: 'Gemütlich', denken: 1.7, bleiben: 5200, flug: 1.5, wurf: 900, karte: 2600 },
    normal: { name: 'Normal', denken: 1, bleiben: 3400, flug: 1.15, wurf: 450, karte: 1900 },
    schnell: { name: 'Schnell', denken: 0.32, bleiben: 1700, flug: 0.75, wurf: 120, karte: 1100 },
  };
  const tempoName = (t) => (Object.hasOwn(TEMPO, t) ? t : 'normal');
  /** So lange soll nachwirken, was zuletzt geschah, bevor der nächste Computer etwas tut */
  const NACHHALL = { bau: 1000, gruendung: 700, wurf: 500, nebel: 1500, raub: 900, abwurf: 500, logbuch: 500, logbuchKauf: 500, kontor: 900, handel: 1000, modul: 700 };
  const DENKEN = { wurf: 1000, zug: 950, gruendung: 800, nebel: 1100, raub: 900, abwurf: 600, bautrupp: 800, zwischenbau: 450 };
  const pause = (s, tempo, antwort) => {
    const letzte = Math.max(0, ...s.log.slice(-3).filter((e) => e.zug === s.zug).map((e) => NACHHALL[e.t] || 0));
    return Math.round(((antwort ? 700 : DENKEN[s.phase] || 800) + (antwort ? 0 : letzte)) * TEMPO[tempoName(tempo)].denken);
  };

  /* ---------- Bilder zu Protokolleinträgen ---------- */
  const rueck = `<svg viewBox="0 0 24 32"><rect width="24" height="32" rx="4" fill="${G.F.tinte}"/><rect x="1.6" y="1.6" width="20.8" height="28.8" rx="2.8" fill="${G.F.meer}"/><path d="${G.hex(8)}" transform="translate(12 16)" fill="${G.F.papier}"/></svg>`;
  const wuerfel = (n, rot) => `<svg viewBox="-34 -34 68 72">${G.wuerfel(n, rot)}</svg>`;
  const STUMM = ['ertrag', 'startertrag', 'zugEnde', 'start', 'mangel'];
  const bildZu = (e, s) => {
    switch (e.t) {
      case 'wurf': return `<span class="paar">${wuerfel(e.w[0], true)}${wuerfel(e.w[1], false)}</span>`;
      case 'bau': case 'gruendung': return figur(e.was, s.spieler[e.p].crew, 40);
      case 'nebel': return `<svg viewBox="-84 -92 168 150">${G.nebel()}</svg>`;
      case 'raub': case 'abwurf': return rueck;
      case 'logbuch': case 'logbuchKauf': return logbuchZeichen(40);
      case 'kontor': return marke(e.nimm, 34);
      case 'handel': return sym.tausch;
      case 'anfrage': return marke(e.rohstoff, 34);
      case 'modul': return e.zahlen ? `<svg viewBox="-40 -40 80 80">${G.zahl(8)}</svg>` : e.ereignis ? sym.blitz : e.nimm ? marke(Object.keys(e.nimm)[0], 34) : sym.blitz;
      case 'laengster': case 'lautestes': case 'sieg': return sym.ziel;
      default: return '';
    }
  };
  /** Welcher Eintrag die Überschrift bekommt, wenn mehrere auf einmal kommen */
  const RANG = { sieg: 9, logbuch: 8, raub: 7, nebel: 6, bau: 6, gruendung: 6, handel: 6, kontor: 6, logbuchKauf: 6, abwurf: 5, wurf: 5, modul: 4, anfrage: 4, laengster: 3, lautestes: 3 };

  class Schau {
    /** brett(), stand(), ich(), tempo() liefern immer den aktuellen Wert, kasten ist die Fläche des Bretts */
    constructor({ kasten, brett, stand, ich, tempo, beiRolle }) {
      Object.assign(this, { kasten, brett, stand, ich, tempo, beiRolle, marken: new Set(), rollen: new Map(), offen: [], haupt: null, rest: '' });
      this.lage = h('div.schaulage', { 'aria-hidden': 'true' });
      this.tafel = h('div.zugtafel', { hidden: true, 'aria-live': 'polite' });
    }
    get mass() { return TEMPO[tempoName(this.tempo())]; }

    /** Einträge, die beim Überspringen von Zwischenständen nicht zu sehen waren. Die nächste Anzeige zeigt sie mit. */
    merke(eintraege) { this.offen.push(...eintraege); if (this.offen.length > 30) this.offen.splice(0, this.offen.length - 30); }

    /** neue Einträge zeigen */
    zeige(eintraege) {
      const s = this.stand(), alle = [...this.offen, ...eintraege], neu = alle.filter((e) => !STUMM.includes(e.t));
      this.offen = [];
      if (alle.some((e) => e.t === 'zugEnde')) this.haupt = null;
      if (neu.length) {
        const frisch = eintraege.some((e) => !STUMM.includes(e.t)) ? eintraege.filter((e) => !STUMM.includes(e.t)) : neu;
        this.haupt = frisch.reduce((a, e) => ((RANG[e.t] || 0) >= (RANG[a.t] || 0) ? e : a));
        const ernte = eintraege.findLast((e) => e.t === 'ertrag' && e.zug === this.haupt.zug);
        this.rest = [ernte && ui.satz(ernte, s, this.ich()), ...frisch.filter((e) => e !== this.haupt && e.zug === this.haupt.zug).map((e) => ui.satz(e, s, this.ich()))].filter(Boolean).join(' ');
        this.nachgeholt = alle.length > eintraege.length || new Set(neu.map((e) => e.zug)).size > 1 ? neu : null;
        const eigen = this.haupt.p === this.ich();
        this.bisWann = performance.now() + this.mass.bleiben * (eigen ? 0.6 : 1);
        clearTimeout(this.uhr);
        this.uhr = setTimeout(() => { this.nachgeholt = null; this.rollen.clear(); this.beiRolle(); this.male(); }, this.mass.bleiben * (eigen ? 0.6 : 1));
        this.rollen.clear();
        if (this.haupt.p != null) this.rollen.set(this.haupt.p, 'handelt');
        for (const p of [this.haupt.opfer, this.haupt.mit, ...Object.keys(this.haupt.beute || {}).map(Number)]) if (p != null) this.rollen.set(p, 'betroffen');
        for (const e of neu.filter((x) => x.ort != null || x.t === 'nebel').slice(-5)) this.markiere(e, s);
        // Bei reduzierter Bewegung hüpfen die Zahlen nicht, dafür bekommen die Ertragsfelder einen ruhigen Rahmen
        if (ernte && ruhig()) for (const f of ernte.felder || []) this.setze('feld', f, null, '');
      }
      this.male();
    }
    /** Zwischentext, zum Beispiel während die Würfel rollen */
    ansage(p, text) { this.haupt = { t: 'ansage', p, text }; this.rest = ''; this.bisWann = performance.now() + 4000; this.male(); }
    rolle(p) { return this.rollen.get(p) || ''; }

    /* ---------- Tafel ---------- */
    male() {
      const s = this.stand(), ich = this.ich(), fremd = s.dran !== ich && s.phase !== 'ende';
      let e = this.haupt;
      const frisch = performance.now() < (this.bisWann || 0);
      const baueSelbst = s.phase === 'zwischenbau' && NH.wer(s).includes(ich); // dann muss die Insel frei bleiben
      if (e && !frisch && (!fremd || baueSelbst || (e.zug !== s.zug))) e = this.haupt = null;
      const rueckschau = !e && !fremd ? this.rueckschau(s, ich) : [];
      this.tafel.hidden = (!e && !fremd && !rueckschau.length) || (!e && baueSelbst) || s.phase === 'ende'; // die eigene Bauphase steht schon im Hinweis
      this.tafel.classList.toggle('rueckschau', rueckschau.length > 0);
      if (this.tafel.hidden) { leere(this.tafel); return false; }
      if (rueckschau.length) {
        this.tafel.style.setProperty('--crew', G.F.messing);
        this.tafel.classList.remove('frisch');
        leere(this.tafel, h('b', null, 'Seit deinem Zug'), h('div.schritte', null, this.schritte(rueckschau, s, null)));
        return true;
      }
      const baut = !e && s.phase === 'zwischenbau' ? NH.wer(s) : null; // Bauphase der anderen
      const p = e?.p ?? (baut ? baut[0] : s.dran), q = s.spieler[p], c = G.crews[q.crew];
      const satz = baut ? `${q.name} darf noch bauen` : !e ? `${q.name} ist dran` : e.t === 'ansage' ? e.text : ui.satz(e, s, ich).replace(/\.$/, '');
      const zug = s.zug ? s.log.filter((x) => x.zug === s.zug && !STUMM.includes(x.t)) : [];
      const reihe = (this.nachgeholt || zug).slice(-7);
      this.tafel.style.setProperty('--crew', c.farbe);
      this.tafel.classList.toggle('frisch', frisch && this.gezeigt !== e);
      this.gezeigt = e;
      const schritte = reihe.length > 1 ? this.schritte(reihe, s, e, this.nachgeholt ? null : p) : [];
      this.tafel.classList.toggle('mitschritten', schritte.length > 0);
      leere(this.tafel,
        h('i.tafelwappen', { html: ui.emblem(q, 40) }),
        h('div.tafeltext', null, h('b', null, satz), e && this.rest && h('small', null, this.rest), !e && h('small', null, baut ? 'Bauphase nach dem Zug, ohne Handel' : q.typ === 'bot' ? 'überlegt …' : 'ist am Zug')),
        e && e.t !== 'ansage' && h('i.tafelbild', { html: bildZu(e, s) }),
        schritte.length > 0 && h('div.schritte', { 'aria-hidden': 'true' }, schritte));
      return true;
    }
    /** Kleine Bilder der einzelnen Aktionen. Wechselt der Spieler, steht sein Wappen davor. */
    schritte(reihe, s, jetzt, vor = null) {
      return reihe.flatMap((x) => {
        const wer = x.p != null && x.p !== vor && h('i.wer', { html: ui.emblem(s.spieler[x.p], 20) });
        if (x.p != null) vor = x.p;
        return [wer, h('i.schritt', { klasse: jetzt && x.nr === jetzt.nr ? 'jetzt' : '', title: ui.satz(x, s, this.ich()), html: bildZu(x, s) })];
      });
    }
    /** Vor dem eigenen Wurf: was die anderen seit dem letzten eigenen Zug getan haben. Kommt aus dem Protokoll und stimmt deshalb auch nach dem Neuladen. */
    rueckschau(s, ich) {
      if (s.phase !== 'wurf' || s.dran !== ich || !s.zug) return [];
      const ab = s.zug - s.spieler.length;
      return s.log.filter((x) => x.zug > ab && x.zug < s.zug && x.p != null && x.p !== ich && !STUMM.includes(x.t) && !['wurf', 'anfrage', 'abwurf', 'laengster', 'lautestes'].includes(x.t)).slice(-7);
    }
    /** Punkt für Karten, die aus dem Kontor kommen oder dorthin gehen */
    mitte() { return this.tafel.hidden ? null : ui.mitte(this.tafel); }

    /* ---------- Markierungen auf dem Brett ---------- */
    markiere(e, s) {
      const q = s.spieler[e.p];
      if (e.t === 'nebel') return this.setze('feld', e.feld, q, ui.emblem(q, 30));
      this.setze(e.was === 'steg' ? 'kante' : 'ecke', e.ort, q, ui.emblem(q, 30));
    }
    setze(art, i, q, bild) {
      for (const m of this.marken) if (m.art === art && m.i === i) this.weg(m);
      if (this.marken.size > 11) this.weg(this.marken.values().next().value);
      const el = h('div.schaumarke', { klasse: art, style: { '--crew': !q ? G.F.messing : q.crew === 'moewe' ? G.F.tinte : G.crews[q.crew].farbe } }, h('span.ring'), bild && h('span.nadel', { html: bild }));
      const m = { art, i, el };
      this.marken.add(m);
      this.lage.append(el);
      m.uhr = setTimeout(() => { el.classList.add('weg'); m.uhr = setTimeout(() => this.weg(m), 300); }, this.mass.bleiben);
      if (!this.bild) this.folge();
    }
    weg(m) { clearTimeout(m.uhr); m.el.remove(); this.marken.delete(m); }
    /** Markierungen am Ort halten, auch wenn jemand das Brett dreht oder zoomt */
    folge() {
      const b = this.brett(), r = this.kasten.getBoundingClientRect(), t = NH.topo(this.stand().karte);
      for (const m of this.marken) {
        const o = b.punkt(m.art, m.i);
        if (!o) { m.el.style.visibility = 'hidden'; continue; }
        const ecken = m.art === 'feld' ? t.felder[m.i].ecken : m.art === 'kante' ? [t.kanten[m.i].a, t.kanten[m.i].b] : null;
        let breit;
        if (ecken) { const q = ecken.map((x) => b.punkt('ecke', x)).filter(Boolean); breit = Math.max(...q.map((x) => x.x)) - Math.min(...q.map((x) => x.x)); if (m.art === 'kante') breit = Math.max(breit, Math.max(...q.map((x) => x.y)) - Math.min(...q.map((x) => x.y))); }
        else { const n = b.punkt('ecke', t.ecken[m.i].ecken[0]); breit = n ? Math.hypot(n.x - o.x, n.y - o.y) : 50; }
        const x = o.x - r.left, y = o.y - r.top;
        const kx = Math.min(r.width - 24, Math.max(24, x)), ky = Math.min(r.height - 24, Math.max(52, y)); // außerhalb des Bilds zeigt die Nadel am Rand die Richtung
        m.el.classList.toggle('draussen', kx !== x || ky !== y);
        m.el.style.visibility = '';
        m.el.style.transform = `translate(${kx.toFixed(1)}px,${ky.toFixed(1)}px)`;
        const w = Math.max(34, breit * (m.art === 'feld' ? 1.02 : 1)).toFixed(0) + 'px';
        if (m.w !== w) m.el.style.setProperty('--w', (m.w = w));
      }
      this.lage.classList.toggle('schraeg', !!b.raum);
      this.bild = this.marken.size ? requestAnimationFrame(() => this.folge()) : null;
    }
    zu() { clearTimeout(this.uhr); cancelAnimationFrame(this.bild); for (const m of [...this.marken]) this.weg(m); }
  }

  Object.assign(ui, { Schau, TEMPO, tempoName, tempoPause: pause });
})();
