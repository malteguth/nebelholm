/* Nebelholm – Titelbild, 1200 x 760. Die Bildmitte (400 breit) trägt das Motiv, damit es auch am Handy passt. */
(() => {
  const NH = globalThis.NH;
  const G = NH.g;
  const { F, p, l, k, e, re, g, setze, schnitt, verlauf, kerbe, kerben, strahlen, welle, huegel, kiefer, wolke, moewe, tiere } = G;

  G.titelbild = () => {
    const h = verlauf('#F3B58A', '#FDEBC8');
    let t = h.def + re(0, 0, 1200, 520, h.url);
    t += strahlen({ x: 640, y: 292, von: 78, bis: 640, n: 54, farbe: '#FFF3D6', breite: 7, seed: 4 }) + k(640, 292, 62, '#FFF6DF');
    t += wolke(690, 150, 170, '#FBDDBD', { seed: 3, linie: '#EDBE97' }) + wolke(392, 196, 120, '#FBDDBD', { seed: 7, linie: '#EDBE97' }) + wolke(60, 130, 230, '#FBDDBD', { seed: 9, linie: '#EDBE97' }) + wolke(930, 210, 210, '#FBDDBD', { seed: 11, linie: '#EDBE97' });
    t += moewe(520, 236, 0.9, '#8A4A35', -8) + moewe(560, 214, 0.6, '#8A4A35', 6) + moewe(762, 246, 0.7, '#8A4A35', 4) + moewe(250, 250, 0.9, '#8A4A35', -4) + moewe(980, 160, 0.8, '#8A4A35', 8);
    // ferne Inseln
    t += p(huegel([[-10, 452], [60, 420], [150, 396], [240, 424], [330, 440], [420, 452]], 500), '#C9A08F') + p(huegel([[760, 452], [860, 430], [960, 392], [1060, 410], [1150, 430], [1210, 448]], 500), '#C9A08F');
    // Meer
    t += re(0, 440, 1200, 330, F.meerHell) + kerben({ x: 0, y: 444, w: 1200, h: 70, winkel: 0, abstand: 8, laenge: 40, breite: 1.8, farbe: '#8FD0CE', seed: 21, dichte: 0.5 }) + p('M560 444L720 444L800 520L500 520Z', '#FDEBC8', 'opacity=".38"');
    // linke Insel mit Kristallen, rechte Insel mit Vogelklippe
    const K = G.requisiten.kristall;
    const insel1 = huegel([[4, 552], [70, 474], [170, 452], [270, 472], [340, 552]], 560);
    t += p(insel1, '#493889') + schnitt(insel1, kerben({ x: 20, y: 456, w: 310, h: 100, winkel: 0.2, abstand: 9, laenge: 20, breite: 1.8, farbe: '#7862C2', seed: 23, dichte: 0.6 }));
    t += setze(K(110, 34, -0.1), 130, 474, 1, -9) + setze(K(150, 42, 0.1), 176, 470, 1, 2) + setze(K(96, 30, 0.1), 220, 476, 1, 14) + setze(K(56, 22, 0), 92, 486, 1, -20) + setze(K(50, 20, 0), 256, 488, 1, 26);
    t += p('M878 560L900 418L960 398L1020 410L1080 396L1140 424L1168 560Z', '#C98B2B') + p('M1080 396L1140 424L1168 560L1102 560Z', '#8F5E17') + p('M900 418L960 398L1020 410L1080 396L1140 424L1128 432L1078 410L1018 424L958 412L902 432Z', '#8DBB5A') + kerben({ x: 904, y: 432, w: 180, h: 104, winkel: 1.5, abstand: 13, laenge: 30, breite: 2, farbe: '#EFC36A', seed: 25, dichte: 0.6 }) + setze(tiere.taucher(), 980, 408, 0.42) + setze(tiere.taucher(), 1050, 404, 0.36, 0, true);
    // Hauptinsel
    t += p(huegel([[404, 548], [440, 500], [500, 462], [580, 448], [660, 420], [730, 432], [780, 486], [806, 548]], 570), F.sand[0]);
    const wiese = huegel([[420, 536], [456, 488], [512, 450], [586, 440], [662, 404], [728, 420], [772, 476], [792, 536]], 548);
    t += p(wiese, '#62B06C') + schnitt(wiese, kerben({ x: 430, y: 420, w: 350, h: 110, winkel: -0.2, abstand: 11, laenge: 20, breite: 1.8, farbe: '#8CCB86', seed: 27, dichte: 0.55 }));
    t += p(huegel([[420, 540], [500, 500], [600, 506], [700, 484], [792, 540]], 552), F.hain[0]) + kerben({ x: 430, y: 492, w: 350, h: 56, winkel: 0.05, abstand: 10, laenge: 22, breite: 1.7, farbe: '#62B06C', seed: 29, dichte: 0.55 });
    for (const [x, y, hh, s] of [[470, 494, 84, 1], [446, 512, 74, 2], [500, 482, 100, 3], [528, 474, 76, 4], [488, 516, 92, 5], [764, 494, 66, 6], [748, 482, 80, 7], [776, 514, 60, 8]]) t += kiefer(x, y, hh, { seed: s, breite: 0.5 });
    t += setze(G.leuchtturm(), 678, 428, 2.3);
    t += setze(G.huette(), 594, 504, 0.98) + setze(G.huette({ farbe: '#EDB22F', tief: '#B97C12' }), 654, 520, 0.78) + setze(G.huette({ farbe: '#2469B3', tief: '#154478' }), 548, 524, 0.66);
    // Steg vom Ufer nach vorn
    t += p(welle(0, 1200, 548, 5, 46, 770, 0.3), F.meer) + kerben({ x: 0, y: 552, w: 1200, h: 70, winkel: 0, abstand: 11, laenge: 42, breite: 2, farbe: F.meerHell, seed: 31, dichte: 0.5 });
    const steg = [[606, 540, 11], [616, 566, 15], [604, 600, 21], [628, 648, 30], [604, 720, 44]];
    let bohlen = '', pf = '';
    for (let i = 0; i < steg.length - 1; i++) {
      const [ax, ay, aw] = steg[i], [bx, by, bw] = steg[i + 1], n = 7;
      pf += re(ax - aw - 1, ay, 3 + i, 18 + i * 7, '#3B1B10') + re(ax + aw - 2 - i, ay, 3 + i, 18 + i * 7, '#3B1B10');
      for (let j = 0; j < n; j++) {
        const u = j / n, v = (j + 0.8) / n;
        const x1 = ax + (bx - ax) * u, y1 = ay + (by - ay) * u, w1 = aw + (bw - aw) * u, x2 = ax + (bx - ax) * v, y2 = ay + (by - ay) * v, w2 = aw + (bw - aw) * v;
        bohlen += p(`M${x1 - w1} ${y1}L${x1 + w1} ${y1 - 1}L${x2 + w2} ${y2 - 1}L${x2 - w2} ${y2}Z`, j % 2 ? '#C98F56' : '#DDA76C') + p(`M${x2 - w2} ${y2}L${x2 + w2} ${y2 - 1}L${x2 + w2} ${y2 + 1.6}L${x2 - w2} ${y2 + 2.6}Z`, '#5A2D1C');
      }
    }
    t += pf + bohlen;
    t += setze(tiere.otter({ arme: 'ab', weste: F.rot }), 622, 640, 0.5);
    // Nebel kommt von links, Wal rechts
    t += `<g class="titel-nebel">${p('M396 616C440 628 520 628 566 612C560 640 540 650 516 652H444C420 648 404 638 396 616Z', '#5A2D1C') + setze(G.nebel(), 480, 584, 0.86) + p('M396 616C440 628 520 628 566 612C560 640 540 650 516 652H444C420 648 404 638 396 616Z', '#5A2D1C') + p('M396 616C440 628 520 628 566 612L564 620C520 636 440 636 399 624Z', '#B9764D')}</g>`;
    t += setze(tiere.wal(), 968, 622, 1.15, 0, false) + setze(G.boot(), 770, 584, 0.82) + setze(G.boot({ segel: '#EDB22F', segelTief: '#B97C12' }), 330, 566, 0.9);
    t += p(welle(0, 1200, 664, 7, 64, 770, 0.6), F.meerTief) + kerben({ x: 0, y: 674, w: 1200, h: 90, winkel: 0, abstand: 14, laenge: 52, breite: 2.2, farbe: F.meer, seed: 33, dichte: 0.6 });
    return `<svg class="titelbild" viewBox="0 0 1200 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${t}</svg>`;
  };
})();
