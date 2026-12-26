/* Nebelholm – Bilder der Inselereignisse
   Jede Szene füllt die Fläche 0..300 x 0..170. NH.ereignisbild(art) liefert ein fertiges <svg>. */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const { F, p, l, k, e, re, setze, verlauf, strahlen, kerben, kerbe, huegel, welle, wolke, kiefer } = G;
  const T = F.tinte;
  const HOLZ = ['#B9764D', '#8C4C2E', '#5A2D1C', '#E7B086'];

  /** Himmel, Ferne und Wiese als gemeinsame Bühne */
  const buehne = ({ oben, unten, sonne = '#FFF9EA', sx = 60, sy = 44, fern = '#8DBB8A', wiese = F.hain[0], hell = F.hain[2], seed = 1 }) => {
    const h = verlauf(oben, unten);
    return h.def + re(0, 0, 300, 170, h.url) + strahlen({ x: sx, y: sy, von: 26, bis: 130, n: 28, farbe: sonne, breite: 2.2, seed, mehr: 'opacity=".55"' }) + k(sx, sy, 18, sonne) +
      p(huegel([[0, 92], [70, 74], [150, 90], [230, 70], [300, 86]], 170), fern) +
      p(huegel([[0, 116], [90, 106], [190, 114], [300, 104]], 170), wiese) +
      kerben({ x: 0, y: 118, w: 300, h: 50, winkel: 0, abstand: 9, laenge: 18, farbe: hell, seed: seed + 40, dichte: 0.4 });
  };
  const schatten = (x, y, r) => e(x, y, r, r * 0.13, T, 'opacity=".28"');

  /** Wimpelkette von (x1,y1) nach (x2,y2), hängt um d durch */
  const wimpel = (x1, y1, x2, y2, d, n = 9) => {
    const farben = [F.rot, F.papier, F.messing, F.meerHell];
    const punkt = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + 4 * d * t * (1 - t)];
    let t = l(`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + 2 * d} ${x2} ${y2}`, T, 1.4);
    for (let i = 0; i < n; i++) {
      const [x, y] = punkt((i + 0.5) / n);
      t += p(`M${G.z(x - 6)} ${G.z(y - 0.6)}L${G.z(x + 6)} ${G.z(y - 0.6)}L${G.z(x)} ${G.z(y + 13)}Z`, farben[i % 4]);
    }
    return t;
  };
  const rad = (r) => k(0, 0, r, HOLZ[2]) + k(0, 0, r * 0.74, '#F0DBA5') + l([0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 4, c = Math.cos(a) * r * 0.8, s = Math.sin(a) * r * 0.8; return `M${G.z(-c)} ${G.z(-s)}L${G.z(c)} ${G.z(s)}`; }).join(''), HOLZ[2], r * 0.14) + k(0, 0, r * 0.2, HOLZ[1]);
  /** Leiterwagen, Räder auf y=0, Breite rund 110 */
  const wagen = (ladung = '') => l('M-52 -26L-84 -12', HOLZ[2], 4.5) + ladung +
    p('M-58 -42L58 -42L50 -18L-50 -18Z', HOLZ[0]) + p('M-55 -34L55 -34L54 -31L-54 -31ZM-52.6 -26L52.6 -26L51.6 -23L-51.6 -23Z', HOLZ[1]) + p('M-58 -42L58 -42L57 -39L-57 -39Z', HOLZ[3]) +
    setze(rad(16), -32, -14) + setze(rad(16), 32, -14);
  /** Marktstand mit gestreiftem Dach, Fuß bei y=0, Breite 80 */
  const stand = (farbe, ware = '') => {
    let t = re(-36, -76, 4, 76, HOLZ[2]) + re(32, -76, 4, 76, HOLZ[2]) + ware + re(-40, -30, 80, 7, HOLZ[3]) + re(-38, -23, 76, 23, HOLZ[0]) + l('M-38 -15H38M-38 -7H38', HOLZ[1], 1.4);
    for (let i = 0; i < 6; i++) { const x = -45 + i * 15, u = -37 + i * 12.4; t += p(`M${u} -92L${G.z(u + 12.4)} -92L${x + 15} -70Q${x + 7.5} -58 ${x} -70Z`, i % 2 ? F.papier : farbe); }
    return t;
  };

  const ernte = () => {
    const { garbe, ballen, scheibe, kiste } = G.requisiten;
    let t = buehne({ oben: '#F9D08E', unten: '#FDF1D2', sx: 128, sy: 40, fern: '#E3BE63', wiese: F.klippe[0], hell: F.klippe[2], seed: 3 });
    t += wolke(204, 44, 76, '#FFF6E2', { seed: 6, linie: '#F3D3A0' });
    t += setze(garbe(100), 262, 134, 0.5) + setze(garbe(100), 236, 128, 0.4);
    const berg = setze(kiste(), -26, -38, 0.38) + setze(ballen(17), 18, -58) + setze(garbe(100), 36, -36, 0.42, 14) + setze(garbe(100), 2, -38, 0.46, -8) + setze(scheibe(11), -40, -66) + setze(scheibe(10, 2), -18, -70);
    t += schatten(158, 152, 84) + setze(wagen(berg), 166, 152, 1.08);
    return t + schatten(56, 154, 30) + setze(G.tiere.otter({ arme: 'vor', weste: F.rot }), 58, 153, 0.82, 0, true);
  };

  const haendler = () => {
    const { kiste, fass, laterne, daunensack } = G.requisiten;
    let t = buehne({ oben: '#A7DAD6', unten: '#EAF5E6', sx: 246, sy: 40, seed: 5 });
    t += setze(kiefer(0, 0, 62, { seed: 3 }), 22, 114) + setze(kiefer(0, 0, 46, { seed: 5 }), 46, 112);
    const dach = p('M-60 -100Q0 -128 60 -100L60 -90L-60 -90Z', F.rot) + p('M-36 -110Q-34 -112 -14 -114L-16 -90L-40 -90ZM14 -114Q34 -112 38 -109L40 -90L16 -90Z', F.papier) + re(-56, -92, 4, 52, HOLZ[2]) + re(52, -92, 4, 52, HOLZ[2]);
    t += schatten(196, 154, 86) + setze(wagen(setze(kiste(), -20, -40, 0.42) + setze(fass(), 34, -40, 0.5) + setze(laterne(), 6, -62, 0.5) + dach), 198, 153, 1.08);
    return t + schatten(80, 156, 40) + setze(G.tiere.walross(), 80, 155, 0.8) + setze(daunensack(), 128, 157, 0.42);
  };

  /** Biber, Blick nach links, Höhe rund 90 */
  const biber = () => {
    const B = ['#8A4F2E', '#5C321C', '#BD7E50', '#E9C196'];
    return p('M20 -8C40 -22 70 -20 82 -6C70 8 38 8 20 0Z', B[1]) + l('M36 -14L48 4M50 -16L62 3M66 -14L74 -1M36 2L50 -16M50 4L66 -14', '#7D4A2C', 1.5) +
      p('M-14 -58C-30 -40 -30 -10 -18 0L28 0C40 -14 34 -44 16 -60Z', B[0]) + p('M10 -60C24 -40 26 -16 16 0L28 0C40 -14 34 -44 16 -60Z', B[1]) + p('M-14 -48C-26 -32 -24 -10 -14 -2C0 -2 4 -30 -4 -50Z', B[3]) +
      p('M-24 2C-20 -6 -8 -6 -4 2ZM8 2C12 -6 24 -6 28 2Z', T) + k(-14, -88, 5, B[1]) + k(16, -88, 5.6, B[1]) +
      p('M-28 -68C-30 -84 -16 -92 0 -92C16 -92 26 -82 24 -68C22 -54 10 -48 -4 -48C-18 -48 -26 -54 -28 -68Z', B[0]) + p('M8 -91C18 -90 26 -80 24 -68C22 -54 10 -48 -4 -48C10 -56 16 -76 8 -91Z', B[1]) +
      re(-20, -58, 5.4, 11, F.papier, 'rx="1"') + re(-14.2, -58, 5.4, 11, F.papier, 'rx="1"') + p('M-32 -64C-32 -72 -20 -74 -15 -70C-8 -74 2 -70 1 -63C0 -56 -10 -54 -15 -57C-22 -54 -31 -56 -32 -64Z', B[3]) +
      p('M-21 -72C-18 -75 -11 -75 -9 -72C-10 -67 -13 -66 -15 -66C-17 -66 -20 -67 -21 -72Z', T) + k(-18, -79, 3, T) + k(4, -79, 3, T) + k(-19, -80, 1, F.papier) + k(3, -80, 1, F.papier) +
      p(kerbe(8, -44, 14, 1.3, 1) + kerbe(16, -36, 14, 1.4, 1) + kerbe(-6, -89, 9, 0.2, 0.9) + kerbe(12, -24, 12, 1.5, 1), B[2]) + l('M-10 -38C-22 -38 -28 -34 -32 -30M10 -36C0 -32 -12 -28 -24 -26', B[1], 7);
  };
  const biberSzene = () => {
    const { stamm } = G.requisiten;
    let t = buehne({ oben: '#BFE3D3', unten: '#F4F6DC', sx: 40, sy: 36, seed: 7 });
    t += kiefer(262, 120, 84, { seed: 2 }) + kiefer(232, 116, 60, { seed: 4 }) + kiefer(286, 124, 66, { seed: 6 });
    t += p(welle(0, 300, 140, 1.6, 30, 170, 0.3), F.meerHell) + kerben({ x: 0, y: 144, w: 300, h: 24, abstand: 7, laenge: 20, farbe: F.gischt, seed: 12, dichte: 0.45 });
    // angenagter Steg: zwei Bohlen fehlen
    t += re(8, 112, 5, 40, HOLZ[2]) + re(48, 112, 5, 40, HOLZ[2]) + re(84, 112, 5, 40, HOLZ[2]) + p('M0 108H62L66 111L61 114L65 118H0Z', HOLZ[3]) + p('M0 118H65L62 122H0Z', HOLZ[1]) + l('M14 108V118M30 108V118M46 108V118', HOLZ[1], 1.5) + p('M80 109H94V118H82L85 114Z', HOLZ[3]);
    t += stamm(110, 150, 8, 92, -6) + stamm(124, 137, 7, 70, -4) + k(110, 150, 8, '#EFC993') + k(124, 137, 7, '#EFC993') + k(110, 150, 3.4, HOLZ[0]) + k(124, 137, 3, HOLZ[0]);
    return t + setze(biber(), 214, 150, 0.96) + setze(stamm(-46, -30, 5, 58, 5) + k(-46, -30, 5, '#EFC993'), 214, 150, 0.96);
  };

  const richtfest = () => {
    const { hammer, werkzeugkiste } = G.requisiten;
    let t = buehne({ oben: '#8CCBE0', unten: '#EAF5E6', sx: 250, sy: 38, seed: 9 });
    const B = HOLZ[3], D = HOLZ[1];
    // Fachwerk im Rohbau
    t += schatten(158, 146, 74) + re(98, 138, 122, 8, '#9AA8A4');
    t += l('M104 138V84M159 138V84M214 138V84M104 84H214M104 112H214M104 138L131 112M214 138L187 112', D, 8) + l('M104 138V84M159 138V84M214 138V84M104 84H214M104 112H214M104 138L131 112M214 138L187 112', B, 5);
    t += l('M94 88L159 34L224 88M126 62H192M159 34V84', D, 8) + l('M94 88L159 34L224 88M126 62H192M159 34V84', B, 5);
    // Richtkranz
    t += l('M159 34V22', D, 3) + e(159, 17, 15, 7, 'none', `stroke="${F.hain[1]}" stroke-width="6"`) + e(159, 17, 15, 7, 'none', `stroke="${F.hain[2]}" stroke-width="2.4" stroke-dasharray="3 4"`) + l('M147 22L143 40M159 25L160 40M171 22L176 40', F.rot, 2.6) + l('M152 24L150 38M166 24L169 38', F.messing, 2.2);
    t += schatten(60, 154, 30) + setze(G.tiere.otter({ arme: 'hoch', weste: F.messing, helm: true }), 62, 153, 0.8, 0, true);
    return t + setze(werkzeugkiste(), 252, 154, 0.8) + setze(hammer(), 206, 156, 0.7, -12);
  };

  const dorffest = () => {
    const { fass, krug } = G.requisiten;
    let t = buehne({ oben: '#2F5D7C', unten: '#F2A66B', sonne: '#FFE3A3', sx: 150, sy: 84, fern: '#5D5478', wiese: '#2F6650', hell: '#62A06C', seed: 11 });
    t += setze(G.figur.huette('otter'), 50, 116, 0.95) + setze(G.figur.huette('robbe'), 252, 114, 1);
    t += wimpel(0, 20, 150, 26, 14) + wimpel(150, 26, 300, 18, 14);
    for (const [x, y] of [[74, 44], [150, 32], [226, 44]]) t += k(x, y, 14, '#FFE58A', 'opacity=".3"') + e(x, y, 7, 8.4, '#FFE58A') + re(x - 4, y - 10, 8, 2.6, T) + re(x - 4, y + 7.6, 8, 2.6, T);
    t += schatten(150, 156, 34) + setze(fass(), 150, 156, 0.72) + setze(krug(), 143, 105, 0.4);
    t += schatten(88, 158, 28) + setze(G.tiere.taucher({ hut: true, schnabelAuf: true }), 90, 157, 0.66, 0, true);
    return t + schatten(222, 157, 40) + setze(G.tiere.krabbe(), 222, 156, 0.86, 4);
  };

  const zechgelage = () => {
    const { fass, krug } = G.requisiten;
    let t = buehne({ oben: '#12324A', unten: '#4E6F7E', sonne: '#F5EBC0', sx: 244, sy: 36, fern: '#2C5A60', wiese: '#234B45', hell: '#3F7464', seed: 13 });
    for (const [x, y] of [[30, 24], [84, 40], [128, 18], [186, 30], [280, 74], [60, 62]]) t += k(x, y, 1.5, F.papier);
    // Lagerfeuer
    t += k(206, 142, 34, '#F8A34B', 'opacity=".25"') + l('M192 152L220 146M192 146L220 152', HOLZ[2], 6) + p('M206 112C218 126 222 136 214 147C210 151 201 151 197 147C190 137 200 128 206 112Z', F.rot) + p('M206 128C212 136 213 142 209 147C206 149 203 148 202 146C199 141 204 136 206 128Z', '#FFD465');
    t += schatten(98, 154, 66) + setze(G.nebel(), 96, 128, 0.86, -5);
    t += setze(fass(), 254, 156, 0.72) + setze(krug(), 168, 157, 0.5, 80) + setze(krug(), 230, 158, 0.46);
    for (const [x, y, s] of [[140, 62, 11], [156, 46, 14], [175, 26, 18]]) t += l(`M${x} ${y}H${x + s}L${x} ${y + s}H${x + s}`, F.papier, s * 0.24);
    return t;
  };

  const markttag = () => {
    const { kiste, fass, garbe, scheibe } = G.requisiten;
    let t = buehne({ oben: '#A9DCE8', unten: '#FBF4D8', sx: 150, sy: 34, fern: '#A9C9A0', wiese: F.sand[0], hell: F.sand[1], seed: 15 });
    t += setze(G.figur.turm('wal'), 150, 112, 0.8);
    t += schatten(68, 150, 48) + setze(stand(F.rot, setze(garbe(100), -20, -30, 0.32) + setze(garbe(100), 0, -30, 0.32) + setze(scheibe(8), 20, -38)), 68, 150, 1.12);
    t += schatten(232, 150, 48) + setze(stand(F.meerHell, setze(scheibe(8, 3), -20, -38) + setze(kiste(), 12, -30, 0.24)), 232, 150, 1.12);
    return t + setze(kiste(), 24, 164, 0.3) + setze(fass(), 280, 164, 0.42) + schatten(152, 162, 30) + setze(G.tiere.robbe(), 152, 161, 0.6);
  };

  const bilder = { ernte, haendler, biber: biberSzene, richtfest, dorffest, zechgelage, markttag };
  NH.ereignisbild = (art) => {
    if (!bilder[art]) return '';
    const id = G.uid('b');
    return `<svg viewBox="0 0 300 170" class="ereignisbild" aria-hidden="true"><clipPath id="${id}"><rect width="300" height="170"/></clipPath><g clip-path="url(#${id})">${bilder[art]()}</g></svg>`;
  };
})();
