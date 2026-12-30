/* Nebelholm – das Spielbrett
   Zeichnet die Insel einmal und tauscht danach nur aus, was sich geändert hat.
   Bedienung: tippen wählt den nächstgelegenen erlaubten Ort, zwei Finger zoomen, ein Finger verschiebt. */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const { h } = NH.ui;
  const R = 100;
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (art, attr = {}, html) => {
    const el = document.createElementNS(NS, art);
    for (const [k, v] of Object.entries(attr)) el.setAttribute(k, v);
    if (html != null) el.innerHTML = html;
    return el;
  };
  const z = (n) => Math.round(n * 10) / 10;

  class Brett {
    constructor({ beiWahl, beiInfo } = {}) {
      this.beiWahl = beiWahl;
      this.beiInfo = beiInfo;
      this.svg = svgEl('svg', { class: 'insel', preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': 'Spielbrett' });
      this.innen = h('div.brett-innen', null, this.svg);
      this.el = h('div.brett', null, this.innen);
      this.k = 1; this.tx = 0; this.ty = 0;
      this.stege = new Map(); this.bauten = new Map();
      this.wahl = null;
      this.finger = new Map();
      this.verbinde();
    }

    /* ---------- Aufbau ---------- */
    baue(s) {
      const t = (this.t = NH.topo(s.karte));
      this.karte = s.karte;
      const felder = s.karte.felder;
      const land = t.felder.filter((f) => felder[f.i].land !== 'meer');
      const xs = t.ecken.map((e) => e.x * R), ys = t.ecken.map((e) => e.y * R);
      const rand = 100;
      const vb = (this.vb = { x: Math.min(...xs) - rand, y: Math.min(...ys) - rand, w: Math.max(...xs) - Math.min(...xs) + rand * 2, h: Math.max(...ys) - Math.min(...ys) + rand * 2 });
      this.svg.setAttribute('viewBox', `${z(vb.x)} ${z(vb.y)} ${z(vb.w)} ${z(vb.h)}`);
      const id = G.uid('b');
      let defs = `<path id="${id}u" d="${G.hexRund(172, 52)}"/><path id="${id}g" d="${G.hexRund(137, 34)}"/><path id="${id}s" d="${G.hexRund(119, 24)}"/>`;
      const zeichen = new Map();
      const ort = (f) => `x="${z(f.x * R)}" y="${z(f.y * R)}"`;
      let kacheln = '';
      for (const f of land) {
        const art = felder[f.i].land, v = (f.i * 7 + 3) % 5 > 2 ? 1 : 0, schl = art + v;
        if (!zeichen.has(schl)) { const n = `${id}${schl}`; zeichen.set(schl, n); defs += `<g id="${n}">${G.feld(art, v)}</g>`; }
        kacheln += `<use href="#${zeichen.get(schl)}" ${ort(f)}/>`;
      }
      const lage = (n, farbe, mehr = '') => `<g fill="${farbe}" ${mehr}>${land.map((f) => `<use href="#${id}${n}" ${ort(f)}/>`).join('')}</g>`;
      let hafen = '';
      for (const hf of s.karte.haefen || []) {
        const ka = t.kanten[hf.kante], a = t.ecken[ka.a], b = t.ecken[ka.b];
        const mx = Math.sqrt(3) * (hf.feld[0] + hf.feld[1] / 2), my = 1.5 * hf.feld[1];
        const l = Math.hypot(mx - ka.x, my - ka.y) || 1;
        const x = (ka.x + ((mx - ka.x) / l) * 0.65) * R, y = (ka.y + ((my - ka.y) / l) * 0.65) * R;
        for (const e of [a, b]) {
          const ex = e.x * R + (x - e.x * R) * 0.12, ey = e.y * R + (y - e.y * R) * 0.12;
          hafen += G.l(`M${z(ex)} ${z(ey)}L${z(x)} ${z(y)}`, '#3B1B10', 13) + G.l(`M${z(ex)} ${z(ey)}L${z(x)} ${z(y)}`, '#DDA76C', 9.4) + `<path d="M${z(ex)} ${z(ey)}L${z(x)} ${z(y)}" stroke="#8C5A32" stroke-width="9.4" stroke-dasharray="1.8 6.4" fill="none"/>`;
        }
        hafen += G.setze(G.hafen(hf.art), x, y);
      }
      const deko = this.deko(vb, land);
      this.svg.innerHTML = `<defs>${defs}</defs>${lage('u', '#1A7580')}${lage('g', '#8FD0CC')}${deko}${lage('s', G.F.sand[0])}<g>${hafen}</g><g>${kacheln}</g><g class="l-nebel"></g><g class="l-zahlen">${this.zahlenBild(felder)}</g><g class="l-stege"></g><g class="l-bauten"></g><g class="l-wahl"></g><g class="l-geist"></g>`;
      const q = (c) => this.svg.querySelector('.' + c);
      this.lNebel = q('l-nebel'); this.lZahlen = q('l-zahlen'); this.lStege = q('l-stege'); this.lBauten = q('l-bauten'); this.lWahl = q('l-wahl'); this.lGeist = q('l-geist');
      this.stege.clear(); this.bauten.clear();
      this.nebelEl = svgEl('g', { class: 'nebel' }, G.setze(G.nebel(), 0, -34, 0.78));
      this.lNebel.append(this.nebelEl);
      this.nebelFeld = null;
    }

    zahlenBild(felder) {
      return this.t.felder.map((f) => (felder[f.i].zahl ? `<g class="zahl" data-feld="${f.i}" transform="translate(${z(f.x * R)} ${z(f.y * R + 38)})"><g class="zahl-innen">${G.zahl(felder[f.i].zahl)}</g></g>` : '')).join('');
    }

    /** kleine Dinge im Meer, dort wo die Insel Platz lässt */
    deko(vb, land) {
      const frei = (x, y, r) => land.every((f) => Math.hypot(f.x * R - x, f.y * R - y) > r) && (this.karte.haefen || []).every((hf) => { const mx = Math.sqrt(3) * (hf.feld[0] + hf.feld[1] / 2) * R, my = 1.5 * hf.feld[1] * R; return Math.hypot(mx - x, my - y) > 92; });
      const ecken = [[vb.x + 92, vb.y + vb.h - 52, 'wal'], [vb.x + vb.w - 78, vb.y + vb.h - 48, 'boot'], [vb.x + 74, vb.y + 86, 'boot2'], [vb.x + vb.w - 80, vb.y + 84, 'wal2']];
      let t = '', n = 0;
      for (const [x, y, was] of ecken) {
        if (!frei(x, y - 10, 172) || n > 1) continue;
        n++;
        if (was.startsWith('wal')) t += G.setze(G.tiere.wal(), x, y, 0.72, 0, was === 'wal2');
        else t += G.setze(was === 'boot' ? G.boot() : G.boot({ segel: '#EDB22F', segelTief: '#B97C12' }), x, y, 0.95);
        t += G.p(G.kerbe(x - 62, y + 6, 46, 0, 2) + G.kerbe(x + 14, y + 10, 52, 0, 2), '#8FD0CC');
      }
      return `<g>${t}</g>`;
    }

    /* ---------- Stand zeigen ---------- */
    zeige(s) {
      const neu = NH.ui.karteNeu(this.karte, s.karte);
      if (neu === 'zahlen') { this.lZahlen.innerHTML = this.zahlenBild(s.karte.felder); this.nebelFeld = null; this.treffer(s.karte.felder.map((f) => f.i)); }
      else if (neu) { this.baue(s); this.gezeigt = false; this.wahlSchl = null; }
      this.karte = s.karte;
      const t = this.t, crew = (p) => s.spieler[p].crew;
      const erst = !this.gezeigt;
      this.gezeigt = true;
      for (const [ka, p] of Object.entries(s.kanten)) {
        const schl = p + crew(p);
        if (this.stege.get(ka)?.schl === schl) continue;
        this.stege.get(ka)?.el.remove();
        const k = t.kanten[ka];
        const el = svgEl('g', { transform: `translate(${z(k.x * R)} ${z(k.y * R)}) rotate(${z(k.winkel)})` }, `<g class="${erst ? '' : 'neu'}">${G.figur.steg(crew(p))}</g>`);
        this.lStege.append(el);
        this.stege.set(ka, { schl, el });
      }
      for (const [ka, alt] of this.stege) if (!(ka in s.kanten)) { alt.el.remove(); this.stege.delete(ka); }
      let sortieren = false;
      for (const [ec, b] of Object.entries(s.ecken)) {
        const w = s.spieler[b.p].wappen, schl = b.art + b.p + crew(b.p) + (w ? JSON.stringify(w) : '');
        if (this.bauten.get(ec)?.schl === schl) continue;
        const neu = this.bauten.get(ec)?.schl.startsWith(b.art + b.p + crew(b.p)) ? '' : 'neu'; // nur das Wappen gewechselt
        this.bauten.get(ec)?.el.remove();
        const e = t.ecken[ec];
        const el = svgEl('g', { transform: `translate(${z(e.x * R)} ${z(e.y * R)})` }, `<g class="${erst ? '' : neu}">${w ? G.setze(G.wappenFahne(w), b.art === 'turm' ? 16 : 13, b.art === 'turm' ? -34 : -22) : ''}${this.bauwerk(b.art, crew(b.p))}</g>`);
        this.bauten.set(ec, { schl, el, y: e.y });
        sortieren = true;
      }
      for (const [ec, alt] of this.bauten) if (!(ec in s.ecken)) { alt.el.remove(); this.bauten.delete(ec); }
      if (sortieren) for (const b of [...this.bauten.values()].sort((a, c) => a.y - c.y)) this.lBauten.append(b.el);
      if (this.nebelFeld !== s.nebel && t.felder[s.nebel]) {
        const f = t.felder[s.nebel];
        this.nebelEl.style.transform = `translate(${z(f.x * R)}px,${z(f.y * R)}px)`;
        this.lZahlen.querySelectorAll('.blockiert').forEach((x) => x.classList.remove('blockiert'));
        this.lZahlen.querySelector(`[data-feld="${s.nebel}"]`)?.classList.add('blockiert');
        this.nebelFeld = s.nebel;
      }
    }
    bauwerk(art, crew) {
      return art === 'turm' ? G.setze(G.figur.turm(crew), 0, 6, 0.98) : G.setze(G.figur.huette(crew), 0, -1, 0.94);
    }

    /** Felder aufleuchten lassen, wenn ihre Zahl gewürfelt wurde */
    treffer(felder) {
      for (const f of felder) {
        const el = this.lZahlen?.querySelector(`[data-feld="${f}"]`);
        if (!el) continue;
        el.classList.remove('getroffen'); void el.getBoundingClientRect(); el.classList.add('getroffen');
        setTimeout(() => el.classList.remove('getroffen'), 1500);
      }
    }

    /* ---------- Auswahl ---------- */
    /** art: 'ecke' | 'kante' | 'feld', orte: Nummern, was: 'steg'|'huette'|'turm'|'nebel' */
    waehle(wahl) {
      const schl = wahl ? JSON.stringify([wahl.art, wahl.orte, wahl.was, wahl.crew]) : '';
      if (schl === this.wahlSchl) return;
      this.wahlSchl = schl;
      this.wahl = wahl;
      this.lWahl.innerHTML = ''; this.geist(null);
      this.el.classList.toggle('waehlt', !!wahl);
      if (!wahl) return;
      const t = this.t, c = G.crews[wahl.crew];
      const rand = wahl.crew === 'moewe' ? G.F.tinte : c.farbe;
      let q = '';
      for (const o of wahl.orte) {
        if (wahl.art === 'ecke') {
          const e = t.ecken[o], turm = wahl.was === 'turm', r = turm ? 38 : 15, ort = `cx="${z(e.x * R)}" cy="${z(e.y * R)}" r="${r}"`;
          q += turm ? `<circle ${ort} fill="none" stroke="${G.F.tinte}" stroke-width="15"/><circle ${ort} fill="none" stroke="${G.F.klippe[2]}" stroke-width="8"/>` : `<circle ${ort} fill="${G.F.tinte}" stroke="${G.F.tinte}" stroke-width="13"/><circle ${ort} fill="${G.F.papier}" stroke="${rand}" stroke-width="7"/>`;
        }
        else if (wahl.art === 'kante') { const k = t.kanten[o]; q += `<g transform="translate(${z(k.x * R)} ${z(k.y * R)}) rotate(${z(k.winkel)})"><rect x="-29" y="-9.5" width="58" height="19" rx="9.5" fill="${G.F.papier}" stroke="${G.F.tinte}" stroke-width="10"/><rect x="-29" y="-9.5" width="58" height="19" rx="9.5" fill="${G.F.papier}" stroke="${rand}" stroke-width="6"/></g>`; }
        else { const f = t.felder[o]; q += `<path d="${G.hexRund(84, 10)}" transform="translate(${z(f.x * R)} ${z(f.y * R)})" fill="${G.F.papier}" fill-opacity=".2" stroke="${G.F.papier}" stroke-width="7" stroke-dasharray="17 11"/>`; }
      }
      this.lWahl.innerHTML = `<g class="puls">${q}</g>`;
    }
    /** Vorschau an einem Ort */
    geist(ort) {
      this.geistOrt = ort;
      this.lGeist.innerHTML = '';
      if (ort == null || !this.wahl) return;
      const w = this.wahl, t = this.t;
      const ring = (r) => `<circle r="${r}" fill="${G.F.papier}" fill-opacity=".45" stroke="${G.F.papier}" stroke-width="6"/>`;
      let el;
      if (w.art === 'kante') { const k = t.kanten[ort]; el = svgEl('g', { transform: `translate(${z(k.x * R)} ${z(k.y * R)}) rotate(${z(k.winkel)})` }, ring(47) + G.figur.steg(w.crew, 64)); }
      else if (w.art === 'ecke') { const e = t.ecken[ort]; el = svgEl('g', { transform: `translate(${z(e.x * R)} ${z(e.y * R)})` }, ring(47) + this.bauwerk(w.was, w.crew)); }
      else { const f = t.felder[ort]; el = svgEl('g', { transform: `translate(${z(f.x * R)} ${z(f.y * R)})` }, `<path d="${G.hexRund(88, 10)}" fill="${G.F.papier}" fill-opacity=".34" stroke="${G.F.rot}" stroke-width="10"/>` + G.setze(G.nebel(), 0, -34, 0.78)); }
      this.lGeist.append(el);
    }

    /* ---------- Koordinaten ---------- */
    zuBrett(cx, cy) {
      const r = this.svg.getBoundingClientRect(), vb = this.vb;
      const f = Math.min(r.width / vb.w, r.height / vb.h);
      return { x: (cx - r.left - (r.width - vb.w * f) / 2) / f + vb.x, y: (cy - r.top - (r.height - vb.h * f) / 2) / f + vb.y, f };
    }
    zuSchirm(x, y) {
      const r = this.svg.getBoundingClientRect(), vb = this.vb;
      const f = Math.min(r.width / vb.w, r.height / vb.h);
      return { x: r.left + (r.width - vb.w * f) / 2 + (x - vb.x) * f, y: r.top + (r.height - vb.h * f) / 2 + (y - vb.y) * f };
    }
    punkt(art, i) {
      const o = this.t[art === 'feld' ? 'felder' : art === 'ecke' ? 'ecken' : 'kanten'][i];
      return o ? this.zuSchirm(o.x * R, o.y * R) : null;
    }
    naechster(cx, cy, maxPx) {
      if (!this.wahl) return null;
      const p = this.zuBrett(cx, cy), liste = this.t[this.wahl.art === 'feld' ? 'felder' : this.wahl.art === 'ecke' ? 'ecken' : 'kanten'];
      let best = null, bd = this.wahl.art === 'feld' ? 96 : Math.max(46, maxPx / p.f);
      for (const o of this.wahl.orte) { const d = Math.hypot(liste[o].x * R - p.x, liste[o].y * R - p.y); if (d < bd) { bd = d; best = o; } }
      return best;
    }

    /* ---------- Zeigergeräte ---------- */
    verbinde() {
      const el = this.el;
      el.addEventListener('pointerdown', (ev) => {
        if (ev.button > 0) return;
        el.setPointerCapture?.(ev.pointerId);
        this.finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (this.finger.size === 1) this.start = { x: ev.clientX, y: ev.clientY, tx: this.tx, ty: this.ty, bewegt: false, zeit: ev.timeStamp };
        if (this.finger.size === 2) { const [a, b] = [...this.finger.values()]; this.zwei = { d: Math.hypot(a.x - b.x, a.y - b.y), k: this.k, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, tx: this.tx, ty: this.ty }; if (this.start) this.start.bewegt = true; }
      });
      el.addEventListener('pointermove', (ev) => {
        if (!this.finger.has(ev.pointerId)) {
          if (ev.pointerType === 'mouse' && this.wahl) { const n = this.naechster(ev.clientX, ev.clientY, 26); if (n !== this.geistOrt) this.geist(n); }
          return;
        }
        this.finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (this.finger.size === 2 && this.zwei) {
          const [a, b] = [...this.finger.values()], r = el.getBoundingClientRect(), w = this.zwei;
          const k = Math.min(3.2, Math.max(1, (w.k * Math.hypot(a.x - b.x, a.y - b.y)) / w.d));
          const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top, ox = w.mx - r.left, oy = w.my - r.top;
          this.lage(k, mx - ((ox - w.tx) / w.k) * k, my - ((oy - w.ty) / w.k) * k);
        } else if (this.finger.size === 1 && this.start) {
          const dx = ev.clientX - this.start.x, dy = ev.clientY - this.start.y;
          if (!this.start.bewegt && Math.hypot(dx, dy) > 9) this.start.bewegt = true;
          if (this.start.bewegt && this.k > 1) this.lage(this.k, this.start.tx + dx, this.start.ty + dy);
        }
      });
      const ende = (ev) => {
        if (!this.finger.delete(ev.pointerId)) return;
        const st = this.start;
        if (this.finger.size < 2) this.zwei = null;
        if (this.finger.size === 1) { const [f] = this.finger.values(); this.start = { x: f.x, y: f.y, tx: this.tx, ty: this.ty, bewegt: true }; }
        if (this.finger.size === 0) { this.start = null; if (ev.type === 'pointerup' && st && !st.bewegt) this.tippe(ev); }
      };
      el.addEventListener('pointerup', ende);
      el.addEventListener('pointercancel', ende);
      el.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && this.wahl && !this.finger.size && !this.fest) this.geist(null); });
      el.addEventListener('wheel', (ev) => { ev.preventDefault(); const r = el.getBoundingClientRect(); this.zoom(this.k * Math.exp(-ev.deltaY * 0.0016), ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    }
    tippe(ev) {
      if (this.wahl) {
        const n = this.naechster(ev.clientX, ev.clientY, 30);
        if (n != null) this.beiWahl && this.beiWahl(n, ev.pointerType === 'mouse');
        return;
      }
      const jetzt = ev.timeStamp;
      if (this.letzterTipp && jetzt - this.letzterTipp < 320) { this.letzterTipp = 0; const r = this.el.getBoundingClientRect(); return this.k > 1.05 ? this.lage(1, 0, 0) : this.zoom(2, ev.clientX - r.left, ev.clientY - r.top); }
      this.letzterTipp = jetzt;
      const p = this.zuBrett(ev.clientX, ev.clientY);
      const f = this.t.felder.find((q) => Math.hypot(q.x * R - p.x, q.y * R - p.y) < 74);
      if (f && this.beiInfo) this.beiInfo(f.i);
    }
    zoom(k, mx, my) { const n = Math.min(3.2, Math.max(1, k)); this.lage(n, mx - ((mx - this.tx) / this.k) * n, my - ((my - this.ty) / this.k) * n); }
    lage(k, tx, ty) {
      const b = this.el.clientWidth, hh = this.el.clientHeight;
      this.k = k;
      this.tx = Math.min(0, Math.max(b - b * k, tx)); this.ty = Math.min(0, Math.max(hh - hh * k, ty));
      this.innen.style.transform = k === 1 ? '' : `translate(${this.tx}px,${this.ty}px) scale(${k})`;
      this.el.classList.toggle('gezoomt', k > 1.02);
    }
  }

  /** Was hat sich an der Karte geändert? '' = nichts, 'zahlen' = nur die Zahlen (Sonderregel), 'alles' = eine andere Insel */
  const karteNeu = (alt, neu) => {
    if (!alt) return 'alles';
    if (alt === neu) return '';
    const text = (k, mitZahl) => JSON.stringify([k.form, k.haefen, k.felder.map((f) => [f.q, f.r, f.land, mitZahl ? f.zahl : !!f.zahl])]);
    return text(alt) !== text(neu) ? 'alles' : text(alt, true) !== text(neu, true) ? 'zahlen' : '';
  };
  NH.ui.karteNeu = karteNeu;

  /** kleine Umrisskarte einer Inselform für die Auswahl */
  const umriss = (form, personen = 4) => {
    const liste = NH.inselform(form, personen).felder || [];
    const pos = liste.map((f) => { const q = f.q ?? f[0], r = f.r ?? f[1]; return [Math.sqrt(3) * (q + r / 2), 1.5 * r]; });
    const xs = pos.map((o) => o[0]), ys = pos.map((o) => o[1]);
    const farben = ['hain', 'klippe', 'lagune', 'moor', 'kluft'];
    return `<svg viewBox="${Math.min(...xs) - 1.3} ${Math.min(...ys) - 1.3} ${Math.max(...xs) - Math.min(...xs) + 2.6} ${Math.max(...ys) - Math.min(...ys) + 2.6}" aria-hidden="true"><g fill="${G.F.sand[0]}">${pos.map(([x, y]) => `<path d="${G.hex(1.18)}" transform="translate(${x} ${y})"/>`).join('')}</g>${pos.map(([x, y], i) => `<path d="${G.hex(0.93)}" transform="translate(${x} ${y})" fill="${i === 9 ? G.F.geysir[0] : G.F[farben[(i * 7 + (i % 3)) % 5]][0]}"/>`).join('')}</svg>`;
  };

  NH.ui.Brett = Brett;
  NH.ui.umriss = umriss;
})();
