/* Nebelholm – Verbindung zum Spielserver
   Der Server kennt den vollständigen Spielstand und würfelt. Dieses Gerät bekommt nur, was sein Platz sehen darf.
   NEBELHOLM_SERVER ({url, key}) steht nur in der eigenständigen Webversion (js/server.js).
   Auf claude.ai fehlt es, dort verweist die Seite auf NEBELHOLM_ADRESSE. */
(() => {
  const NH = globalThis.NH;
  const { merk } = NH.ui;
  const SERVER = globalThis.NEBELHOLM_SERVER || null;

  // Geheime Kennung dieses Geräts. Sie belegt den eigenen Platz und bleibt im Browser.
  const kennung = (() => {
    let k = merk.lies('kennung');
    if (typeof k !== 'string' || k.length < 20) { k = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'abcdefghijkmnopqrstuvwxyz23456789'[b % 33]).join(''); merk.schreib('kennung', k); }
    return k;
  })();

  class Netzfehler extends Error { constructor(text, code) { super(text); this.code = code; } }

  /** Anfrage an den Spielserver */
  const ruf = async (a, daten = {}) => {
    if (!SERVER) throw new Netzfehler('Online spielen geht nur auf der eigenen Spielseite.', 'fehlt');
    let d;
    try {
      const r = await fetch(`${SERVER.url}/functions/v1/nebelholm`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SERVER.key }, body: JSON.stringify({ a, kennung, ...daten }), signal: AbortSignal.timeout(15000) });
      d = await r.json();
    } catch { throw new Netzfehler(navigator.onLine === false ? 'Du bist gerade offline.' : 'Der Spielserver antwortet nicht. Versuch es gleich noch einmal.', 'netz'); }
    if (d.fehler) throw new Netzfehler(d.fehler.text, d.fehler.code);
    if (d.code && d.message) throw new Netzfehler('Der Spielserver ist gerade nicht erreichbar.', 'netz');
    return d;
  };

  /* Live-Kanal: meldet nur „es gibt etwas Neues“, die Daten holt jedes Gerät selbst ab.
     Fällt er aus, fragt das Gerät alle paar Sekunden nach.
     Pro Tisch gibt es genau einen Kanal. Warteraum und Spielansicht teilen ihn sich nacheinander. */
  let leitung = null;
  const kanaele = new Map();
  const kanal = (tisch) => {
    const L = globalThis.NebelholmRealtime, name = 'tisch-' + tisch.id;
    if (!L || !SERVER) return null;
    let e = kanaele.get(name);
    if (e) { clearTimeout(e.uhr); e.tisch = tisch; return e; }
    e = { tisch, verbunden: false, uhr: null, k: null };
    try {
      leitung = leitung || new L.RealtimeClient(SERVER.url.replace(/^http/, 'ws') + '/realtime/v1', { params: { apikey: SERVER.key } });
      e.k = leitung.channel(name, { config: { broadcast: { self: false }, presence: { key: kennung.slice(0, 8) } } });
      e.k.on('broadcast', { event: 'neu' }, (m) => { const r = m?.payload?.rev; if (e.tisch && (r === -1 || !(r <= e.tisch.rev) || m.payload.ruf)) e.tisch.hole(); });
      e.k.on('presence', { event: 'sync' }, () => e.tisch?.werIstDa());
      e.k.subscribe((status) => { const war = e.verbunden; e.verbunden = status === 'SUBSCRIBED'; if (e.verbunden && e.tisch) { e.tisch.zeigeDich(); if (!war) e.tisch.hole(); } });
      kanaele.set(name, e);
      return e;
    } catch (f) { console.warn('Kein Live-Kanal, frage regelmäßig nach', f); return null; }
  };

  class Tisch {
    /** beiNeu(antwort) bei jedem neuen Stand, beiWeg() wenn die Partie gelöscht wurde, beiDa(Set) wer gerade da ist, beiRuf(liste) frische Reaktionen */
    constructor(id, { beiNeu, beiWeg, beiDa, beiRuf }) {
      Object.assign(this, { id, beiNeu, beiWeg, beiDa, beiRuf, rev: 0, platz: null, zu: false, stoerung: 0 });
      this.leitung = kanal(this);
      this.sicht = () => { if (!document.hidden) this.hole(); };
      document.addEventListener('visibilitychange', this.sicht);
      window.addEventListener('online', this.sicht);
      if (this.leitung?.verbunden) setTimeout(() => { this.zeigeDich(); this.werIstDa(); });
      this.takt();
    }
    takt() { clearTimeout(this.uhr); if (this.zu) return; this.uhr = setTimeout(() => { if (!document.hidden) this.hole(); this.takt(); }, this.leitung?.verbunden ? 20000 : 3500); }
    zeigeDich(platz = this.platz) { this.platz = platz; if (this.leitung?.verbunden) Promise.resolve(this.leitung.k.track({ platz })).catch(() => {}); }
    werIstDa() { if (this.beiDa && this.leitung?.k) this.beiDa(new Set(Object.values(this.leitung.k.presenceState()).flat().map((x) => x.platz).filter(Number.isInteger))); }
    async hole() {
      if (this.zu) return;
      if (this.laeuft) { this.nochmal = true; return; }
      this.laeuft = true;
      try {
        const d = await ruf('stand', { id: this.id, rev: this.rev || undefined });
        this.stoerung = 0;
        if (d.gleich) this.nimmRufe(d); else this.nimm(d);
      } catch (e) {
        if (this.zu) return;
        if (e.code === 'weg') { this.schliesse(); this.beiWeg && this.beiWeg(); return; }
        if (++this.stoerung === 3) NH.ui.meldung(e.message, 'fehler');
      } finally { this.laeuft = false; if (this.nochmal) { this.nochmal = false; this.hole(); } }
    }
    /** Antwort des Servers übernehmen, auch die auf eigene Züge */
    nimm(d) { this.nimmRufe(d); if (this.zu || !(d.rev > this.rev)) return false; this.rev = d.rev; this.beiNeu && this.beiNeu(d); return true; }
    nimmRufe(d) { if (!this.zu && d.rufe?.length && this.beiRuf) this.beiRuf(d.rufe); }
    schliesse() {
      if (this.zu) return;
      this.zu = true; clearTimeout(this.uhr);
      document.removeEventListener('visibilitychange', this.sicht); window.removeEventListener('online', this.sicht);
      const e = this.leitung, name = 'tisch-' + this.id;
      if (e && e.tisch === this) {
        e.tisch = null;
        e.uhr = setTimeout(() => { kanaele.delete(name); try { leitung.removeChannel(e.k); } catch { /* war schon zu */ } }, 5000);
      }
    }
  }

  const einladung = (code) => `${location.origin}${location.pathname}#beitreten-${code}`;
  const teile = async (code) => {
    const url = einladung(code), text = `Komm auf die Insel! Der Code für unsere Runde Nebelholm ist ${code}.`;
    if (navigator.share) { try { await navigator.share({ title: 'Nebelholm', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); NH.ui.meldung('Einladung kopiert. Schick sie deinen Freunden.'); } catch { NH.ui.meldung(`Der Code ist ${code}.`); }
  };

  NH.netz = { eingerichtet: !!SERVER, adresse: globalThis.NEBELHOLM_ADRESSE || null, ruf, Tisch, Netzfehler, einladung, teile };
})();
