/* Nebelholm – Ablauf einer Partie
   Hält den aktuellen Stand, nimmt Aktionen an und lässt die Computergegner ziehen.
   Lokal rechnet die Engine hier im Browser. Online rechnet der Spielserver, hier kommt nur die Sicht des eigenen Platzes an.
   Die Ansicht (spiel.js) hängt sich als `ansicht` an. */
(() => {
  const NH = globalThis.NH;
  const { merk, meldung, ton } = NH.ui;
  const salz = () => crypto.getRandomValues(new Uint32Array(1))[0];

  class Partie {
    constructor({ s, modus, ich = null, stufe = 'clever', id = null, rev = 0, meta = null }) {
      Object.assign(this, { s, modus, stufe, id, rev, meta });
      this.wirt = !!meta?.wirt;
      this.menschen = s.spieler.map((q, i) => (q.typ === 'mensch' ? i : -1)).filter((i) => i >= 0);
      this.ich = modus === 'online' ? ich : this.menschen[0] ?? null;
      this.reihum = modus === 'lokal' && this.menschen.length > 1;
      this.ansicht = null;
      this.schlange = Promise.resolve();
      this.unterwegs = false;
      this.geduld = null;
      this.zu = false;
      this.da = new Set();
      this.rufNr = {};
      this.sprang = false; // zuletzt für den Gastgeber eingesprungen
    }

    /** Online gilt für alle das Tempo, das der Gastgeber für den Tisch gewählt hat. An einem Gerät gilt die eigene Wahl. */
    get tempo() { return NH.ui.tempoName(this.modus === 'online' ? this.meta?.opt?.tempo : merk.lies('tempo')); }
    get darfTempo() { return this.modus === 'lokal' || this.wirt; }
    async setzeTempo(t) {
      if (this.zu || !this.darfTempo) return false;
      if (this.modus === 'online') {
        try { const d = await NH.netz.ruf('tempo', { id: this.id, tempo: t }); merk.schreib('tempo', t); this.tisch?.nimm(d); } catch (e) { meldung(e.message, 'fehler'); return false; }
      } else { merk.schreib('tempo', t); if (this.uhr) this.weiter(); }
      return true;
    }

    /** Aktion eines Menschen an diesem Gerät. Gibt true zurück, wenn sie gilt. */
    async tue(a, fuer) {
      if (this.zu || this.unterwegs) return false;
      if (this.modus === 'lokal') {
        let neu;
        try { neu = NH.anwenden(this.s, { p: this.ich, z: salz(), ...a }); } catch (e) { this.zeigeFehler(e); return false; }
        await this.uebernimm(neu);
        return true;
      }
      this.unterwegs = true;
      this.ansicht?.wartet(true);
      try {
        const d = await NH.netz.ruf('zug', { id: this.id, aktion: a, fuer });
        this.unterwegs = false;
        this.ansicht?.wartet(false);
        this.tisch.nimm(d);
        return true;
      } catch (e) {
        this.unterwegs = false;
        this.ansicht?.wartet(false);
        this.zeigeFehler(e);
        this.tisch.hole();
        return false;
      }
    }
    zeigeFehler(e) {
      if (!e?.message) return;
      if (!(NH.Regelfehler && e instanceof NH.Regelfehler) && !(e instanceof NH.netz.Netzfehler)) console.error(e);
      meldung(e.message, 'fehler');
      ton.spiel('nein');
    }

    uebernimm(neu) {
      const alt = this.s;
      this.s = neu;
      this.geduld = null;
      if (this.modus === 'lokal') this.merke();
      this.ansicht?.eile?.(); // eine laufende Anzeige hält den nächsten Stand nicht auf
      this.schlange = this.schlange
        .then(() => this.ansicht && !this.zu && this.ansicht.zeige(neu, alt))
        .catch((e) => console.error(e))
        .then(() => { if (this.s === neu && !this.zu) this.weiter(); })
        .catch((e) => console.error(e)); // sonst würde der nächste Stand nicht gezeigt
      return this.schlange;
    }
    merke() { merk.schreib('lokal', this.s.phase === 'ende' ? null : { s: this.s, stufe: this.stufe }); }

    /* ---------- Computergegner ---------- */
    /** Welcher Computer ist als Nächster gefragt? */
    naechsterBot() {
      const s = this.s, bot = (i) => s.spieler[i].typ === 'bot';
      // Online kennt dieses Gerät die Karten der Computer nicht. Es sieht nur, wer gefragt ist, die Antwort berechnet der Server.
      const r = this.modus === 'online' ? NH.bot.gefragt(s) : NH.bot.reaktion(s, { stufe: this.stufe });
      if (r) return { p: r.p, antwort: r };
      const p = NH.wer(s).find(bot);
      return p == null ? null : { p };
    }
    weiter() {
      clearTimeout(this.uhr); this.uhr = null;
      const s = this.s;
      if (this.zu || s.phase === 'ende' || !s.spieler.some((q) => q.typ === 'bot')) return;
      const n = this.naechsterBot();
      if (!n) return;
      const pause = NH.ui.tempoPause(s, this.tempo, !!n.antwort);
      if (this.modus === 'lokal') return this.planeLokal(pause, n);
      // Online stößt der Gastgeber die Computer an, die anderen springen nur ein, wenn er weg ist.
      // Der Vorsprung ist länger als jede Anzeige. Wer einmal einspringen musste, wartet beim nächsten Schritt kürzer.
      if (this.ich == null) return;
      this.planeOnline(pause + (this.wirt ? 0 : (this.sprang ? 1500 : 6000) + this.ich * 1500));
    }
    planeLokal(ms, n) {
      const s = this.s;
      this.uhr = setTimeout(() => {
        if (this.zu || this.s !== s) return;
        if (document.hidden) return this.planeLokal(900, n);
        const a = n.antwort || NH.bot.zug(s, n.p, { stufe: this.stufe, ungeduldig: this.wartetZuLang() });
        if (!a) { this.geduld = this.geduld || Date.now(); return this.planeLokal(1500, n); } // wartet auf Antworten der Menschen
        try { this.uebernimm(NH.anwenden(s, { z: salz(), ...a })); } catch (e) { console.error('Computerzug abgelehnt', a, e); this.uebernimm(this.notzug(n.p)); }
      }, ms);
    }
    /** Auf Antworten zu einer Anfrage warten Computer nur kurz, auf Antworten zu einem Angebot online länger und an einem Gerät beliebig lang. */
    wartetZuLang() {
      const grenze = this.s.anfrage && !this.s.angebot ? 12000 : this.modus === 'lokal' ? Infinity : 30000;
      return !!this.geduld && Date.now() - this.geduld > grenze;
    }
    /** Falls ein Computerzug je abgelehnt würde, beendet er seinen Zug, statt die Partie anzuhalten. */
    notzug(p) {
      for (const t of ['angebotWeg', 'zugEnde', 'bauFertig', 'wuerfeln']) { try { return NH.anwenden(this.s, { t, p, z: salz() }); } catch { /* nächster Versuch */ } }
      return this.s;
    }
    planeOnline(ms) {
      const rev = this.rev;
      clearTimeout(this.uhr);
      this.uhr = setTimeout(async () => {
        if (this.zu || this.rev !== rev || document.hidden) return this.zu || this.rev !== rev ? null : this.planeOnline(1200);
        try {
          const d = await NH.netz.ruf('bot', { id: this.id, basis: rev, ungeduldig: this.wartetZuLang() });
          if (d.warten) { this.geduld = this.geduld || Date.now(); if (this.rev === rev) this.planeOnline(2500); } else if (d.veraltet) this.tisch.hole();
          else if (this.tisch.nimm(d)) this.sprang = !this.wirt;
        } catch { if (this.rev === rev) this.planeOnline(4000); }
      }, ms);
    }

    /* ---------- Online ---------- */
    verbinde() {
      this.tisch = new NH.netz.Tisch(this.id, {
        beiNeu: (d) => { this.sprang = false; this.rev = d.rev; this.meta = d.meta; this.wirt = d.meta.wirt; if (d.sicht) this.uebernimm(d.sicht); },
        beiWeg: () => { meldung('Der Gastgeber hat diese Partie gelöscht.'); NH.ui.geh('online'); },
        beiRuf: (liste) => { for (const { p, r, nr } of liste) if (nr > (this.rufNr[p] || 0)) { this.rufNr[p] = nr; this.ansicht?.ruf(p, r); } },
        beiDa: (da) => { this.da = da; this.ansicht?.anwesend(); },
      });
      this.tisch.rev = this.rev;
      this.tisch.zeigeDich(this.ich);
    }

    /* ---------- Reaktionen und Wappen ---------- */
    async rufe(r) {
      if (this.zu || this.ich == null) return;
      if (this.modus === 'lokal') return this.ansicht?.ruf(this.ich, r);
      try { this.tisch.nimmRufe(await NH.netz.ruf('reaktion', { id: this.id, r })); } catch (e) { meldung(e.message, e.code === 'zuviel' ? '' : 'fehler'); }
    }
    /** eigenes Wappen mitten in der Partie wechseln, null = Zeichen der Mannschaft */
    async wechsleWappen(w) {
      if (this.zu || this.ich == null) return;
      if (this.modus === 'lokal') {
        const spieler = this.s.spieler.map((q, i) => { if (i !== this.ich) return q; const { wappen, ...rest } = q; return w ? { ...rest, wappen: w } : rest; });
        return this.uebernimm({ ...this.s, spieler });
      }
      try { this.tisch.nimm(await NH.netz.ruf('wappen', { id: this.id, wappen: w })); } catch (e) { meldung(e.message, 'fehler'); }
    }

    schliesse() { this.zu = true; clearTimeout(this.uhr); this.tisch?.schliesse(); this.ansicht = null; }
  }

  const partie = {
    aktiv: null,
    gemerkt: () => { const g = merk.lies('lokal'); return g && g.s && g.s.v === 1 && g.s.vorrat?.lehm !== undefined && g.s.phase !== 'ende' ? g : null; },
    oeffne(konfig) {
      partie.aktiv?.schliesse();
      const p = (partie.aktiv = new Partie(konfig));
      if (p.modus === 'online') { merk.schreib('zuletzt', p.id); p.verbinde(); } else { merk.schreib('zuletzt', null); p.merke(); }
      NH.ui.geh('spiel');
    },
    neu({ spieler, opt, stufe }) { partie.oeffne({ s: NH.neu({ spieler, opt, seed: salz() }), modus: 'lokal', stufe }); },
    fortsetzen() { const g = partie.gemerkt(); if (g) partie.oeffne({ s: g.s, modus: 'lokal', stufe: g.stufe }); },
    /** Online-Partie öffnen. d = Antwort des Servers, falls schon vorhanden */
    async oeffneOnline(id, d) {
      try {
        d = d || (await NH.netz.ruf('stand', { id }));
        if (!d.sicht) { NH.ui.inRunde(id); return; }
        partie.oeffne({ s: d.sicht, modus: 'online', id, rev: d.rev, meta: d.meta, ich: d.meta.ich >= 0 ? d.meta.ich : null });
      } catch (e) { meldung(e.message, 'fehler'); if (e.code === 'weg') merk.schreib('zuletzt', null); NH.ui.geh('online'); }
    },
  };
  NH.ui.partie = partie;
})();
