"""Eigens für Nebelholm geschriebene Musik, berechnet nach docs/klang/musik/.
Aufruf:  python3 werkzeug/klang/musik.py [Name …]
Schreibweise: ein Takt je Zeile, „Akkord | Ton:Länge Ton:Länge …“"""
import sys
from pathlib import Path
from instrumente import *

ZIEL = Path(__file__).resolve().parents[2] / 'docs' / 'klang' / 'musik'
DREI = {'Dm': 'D F A', 'C': 'C E G', 'F': 'F A C', 'Am': 'A C E', 'G': 'G B D', 'Em': 'E G B', 'Eb': 'Eb G Bb', 'Bb': 'Bb D F', 'Cm': 'C Eb G'}
KLASSE = {**TON, 'Eb': 3, 'Bb': 10}


def lies(text, takt):
    teile = []
    for z in text.strip().splitlines():
        akk, mel = (x.strip() for x in z.split('|'))
        noten = [(n.split(':')[0], float(n.split(':')[1])) for n in mel.split()]
        assert abs(sum(l for _, l in noten) - takt) < 1e-6, z
        teile.append((akk, noten))
    return teile


def griff(akk, tief=45):
    """Akkord als Tonhöhen: Grundton, Quinte, Oktave, Terz, Quinte darüber (MIDI)"""
    g, t, q = (KLASSE[x] for x in DREI[akk].split())
    b = g + 12 * ((tief - g + 11) // 12)
    return [b, b + (q - g) % 12, b + 12, b + 12 + (t - g) % 12, b + 12 + (q - g) % 12, b + 24]


mhz = lambda m: 440 * 2 ** ((m - 69) / 12)


class Satz:
    def __init__(self, takte, takt, tempo, nach=5.0):
        self.beat, self.takt = 60 / tempo, takt
        self.dauer = takte * takt * self.beat + nach
        self.spur = {k: np.zeros(int(self.dauer * SR)) for k in ('laute', 'harfe', 'trommel')}
        self.linien = {'floete': [], 'fidel': []}

    def t(self, takt, schlag=0):
        return (takt * self.takt + schlag) * self.beat

    def zupf(self, spur, m, t, v=1.0):
        art = dict(hell=.45, zupf=.16, halt=.9955, dauer=2.6) if spur == 'laute' else dict(hell=.34, zupf=.42, halt=.9982, dauer=4.2)
        dazu(self.spur[spur], saite(mhz(m), **art), max(0, t + rng.normal(.006, .006)), v * rng.uniform(.88, 1.08))

    def begleite(self, akk, takt, muster, v=.5, spur='laute', tief=45):
        """muster = [(Schlag, Stimme im Griff, Stärke)]"""
        g = griff(akk, tief)
        for s, i, st in muster:
            self.zupf(spur, g[i], self.t(takt, s), v * st)

    def melodie(self, noten, takt, spur, v=.7, okt=0, bindung=.96):
        s = 0
        for n, l in noten:
            f = hz(n) * 2 ** okt
            if spur in self.linien:
                self.linien[spur].append((self.t(takt, s) + .01, l * self.beat * bindung, f, v * (1.06 if s == 0 else .95)))
            else:
                self.zupf(spur, 69 + 12 * np.log2(f / 440), self.t(takt, s), v * (1.1 if s == 0 else .92))
            s += l

    def trommel(self, takt, muster, v=.5):
        for s, tief, st in muster:
            dazu(self.spur['trommel'], rahmentrommel(tief), self.t(takt, s) + rng.uniform(0, .008), v * st)

    def misch(self, raum=2.0, anteil=.34, dunkel=4200, laut=-23):
        n = int(self.dauer * SR)
        lagen = [(korpus(self.spur['laute']), -.28, .8), (self.spur['harfe'], .30, .8), (self.spur['trommel'], 0, .8)]
        for art, no in self.linien.items():
            if no:
                lagen.append((linie(sorted(no), self.dauer, art), .10 if art == 'floete' else -.08, .42))
        x = np.zeros((n, 2))
        for y, ort, v in lagen:
            w = (ort + 1) * np.pi / 4
            x += v * np.stack([y[:n] * np.cos(w), y[:n] * np.sin(w)], 1)
        y = lautheit(hall(filt(x.T, 'high', 45).T, raum, anteil, dunkel), laut)
        return kuerze(y, -62)


# ---------- 1. Morgen im Hafen: ruhig, d-dorisch, Dreivierteltakt ----------
HAFEN_A = lies("""
Dm | A4:2 D5:1
Dm | F5:1.5 E5:.5 D5:1
C | E5:2 C5:1
C | G4:3
F | A4:1 C5:1 F5:1
C | E5:1.5 D5:.5 C5:1
Dm | D5:2 A4:1
Am | E5:1 C5:1 A4:1
Dm | A4:1 D5:1 E5:1
F | F5:2 A5:1
G | G5:1.5 F5:.5 D5:1
G | B4:3
F | C5:1 A4:1 F5:1
C | E5:1 G5:1 E5:1
Dm | F5:.5 E5:.5 D5:2
Dm | D5:3
""", 3)
HAFEN_B = lies("""
G | B4:1 D5:1 G5:1
G | A5:1 G5:2
Dm | F5:1 E5:.5 F5:.5 A5:1
Dm | D5:3
C | E5:1 G5:.5 E5:.5 C5:1
Am | A4:1 C5:1 E5:1
Dm | D5:1 F5:1 E5:1
Dm | D5:3
F | C5:1 F5:1 A5:1
G | B5:2 G5:1
Am | A5:1.5 G5:.5 E5:1
C | G5:2 E5:1
F | F5:1 A4:1 C5:1
C | E5:1 D5:1 C5:1
Dm | D5:3
Dm | D5:3
""", 3)


def hafen():
    s = Satz(72, 3, 84)
    wiege = [(0, 0, 1), (.5, 2, .5), (1, 3, .62), (1.5, 4, .5), (2, 3, .58), (2.5, 2, .42)]
    ruhig = [(0, 0, .9), (1, 2, .5), (2, 3, .5)]
    for i, a in enumerate(('Dm', 'C', 'F', 'Dm')):
        s.begleite(a, i, wiege, .42)
    t = 4
    for teil, wer in ((HAFEN_A, 'harfe'), (HAFEN_A, 'floete'), (HAFEN_B, 'harfe'), (HAFEN_A, 'beide')):
        for i, (akk, mel) in enumerate(teil):
            s.begleite(akk, t + i, ruhig if i % 8 == 7 else wiege, .42)
            if wer in ('harfe', 'beide'):
                s.melodie(mel, t + i, 'harfe', .62)
                if i % 2 == 0:
                    s.begleite(akk, t + i, [(0, 0, .5)], .5, 'harfe', 38)
            if wer in ('floete', 'beide'):
                s.melodie(mel, t + i, 'floete', .5 if wer == 'floete' else .38)
        t += 16
    for i, a in enumerate(('F', 'C', 'Dm')):
        s.begleite(a, t + i, ruhig if i else wiege, .38)
    s.begleite('Dm', t + 3, [(0, 0, .8), (.12, 2, .6), (.24, 3, .6), (.38, 4, .6), (.55, 5, .6)], .45, 'harfe')
    return s.misch()


# ---------- 2. Glut im Kamin: abends, a-äolisch, langsam ----------
GLUT_A = lies("""
Am | E5:1.5 D5:.5 C5:1 A4:1
G | B4:1 D5:1 G4:2
F | A4:1 C5:1 F5:1.5 E5:.5
Em | E5:2 B4:2
Am | C5:1 E5:1 A5:1.5 G5:.5
F | F5:1 E5:.5 D5:.5 C5:2
G | D5:1 B4:1 G4:1 B4:1
Am | A4:4
""", 4)
GLUT_B = lies("""
C | G4:1 C5:1 E5:2
G | D5:1.5 C5:.5 B4:2
Dm | F5:1 D5:1 A4:1 D5:1
Am | E5:3 C5:1
F | A5:1 G5:.5 F5:.5 C5:2
C | E5:1 G5:1 C5:2
Em | B4:1 E5:1 G5:1 E5:1
Am | A4:4
""", 4)


def glut():
    s = Satz(44, 4, 72)
    fluss = [(0, 0, 1), (.5, 1, .5), (1, 2, .6), (1.5, 3, .5), (2, 4, .62), (2.5, 3, .45), (3, 2, .5), (3.5, 1, .4)]
    weit = [(0, 0, .9), (1, 2, .5), (2, 3, .55), (3, 4, .45)]
    for i, a in enumerate(('Am', 'F')):
        s.begleite(a, i, fluss, .42, 'harfe')
    t = 2
    for teil, wer in ((GLUT_A, 'laute'), (GLUT_B, 'laute'), (GLUT_A, 'fidel'), (GLUT_B, 'harfe'), (GLUT_A, 'alle')):
        for i, (akk, mel) in enumerate(teil):
            oben = 'laute' if wer == 'harfe' else 'harfe'
            s.begleite(akk, t + i, weit if i == 7 else fluss, .40, oben, 43)
            if wer in ('laute', 'harfe'):
                s.melodie(mel, t + i, wer, .66)
            else:
                s.melodie(mel, t + i, 'fidel', .5, -1, 1.0)
                if wer == 'alle':
                    s.melodie(mel, t + i, 'laute', .6)
        t += 8
    s.begleite('F', t, weit, .38, 'harfe')
    s.begleite('Am', t + 1, [(0, 0, .8), (.12, 1, .6), (.26, 2, .6), (.42, 3, .6), (.6, 4, .6)], .45, 'harfe')
    return s.misch(2.3, .38, 3800)


# ---------- 3. Reiter auf der Insel: dunkles Zwischenspiel bei den Raubrittern ----------
REITER = lies("""
Dm | D4:3 Eb4:1
Eb | G4:2 F4:1 Eb4:1
Dm | D4:4
Cm | C4:2 Eb4:2
Dm | F4:2 A4:2
Bb | Bb4:3 A4:1
Eb | G4:2 Eb4:2
Dm | D4:4
""", 4)


def reiter():
    s = Satz(9, 4, 76)
    lauf = [(0, 0, 1), (.75, 0, .5), (1, 1, .7), (2, 0, .9), (2.5, 2, .5), (3, 1, .6), (3.5, 0, .5)]
    for t, (akk, mel) in enumerate(REITER):
        s.begleite(akk, t, lauf if t < 7 else lauf[:4], .55, 'laute', 38)
        s.melodie(mel, t, 'fidel', .6, 0, 1.0)
        s.trommel(t, [(0, True, 1), (.75, True, .45), (2, True, .8), (2.75, False, .3), (3, True, .4)] if t < 7 else [(0, True, 1)], .55)
        if t in (0, 4):
            s.begleite(akk, t, [(0, 0, 1)], .6, 'harfe', 26)
    s.begleite('Dm', 8, [(0, 0, 1), (.1, 1, .7), (.2, 2, .7)], .5, 'harfe', 38)
    return s.misch(2.4, .36, 3000, -22)


# ---------- 4. Fast am Ziel: festlich, g-mixolydisch, Sechsachtel ----------
ZIEL_A = lies("""
G | G4:2 B4:1 D5:2 B4:1
C | C5:2 E5:1 D5:1 C5:1 A4:1
G | B4:2 G4:1 B4:1 C5:1 D5:1
F | C5:3 A4:3
G | D5:2 G5:1 F5:2 D5:1
C | E5:1 D5:1 C5:1 E5:2 G5:1
Dm | F5:2 D5:1 A4:1 B4:1 C5:1
G | B4:1 A4:1 B4:1 G4:3
""", 6)
ZIEL_B = lies("""
F | A5:2 F5:1 C5:2 F5:1
C | G5:2 E5:1 C5:3
G | D5:1 E5:1 F5:1 G5:2 D5:1
G | B4:3 D5:3
F | C5:2 F5:1 A5:2 G5:1
C | E5:2 G5:1 E5:1 D5:1 C5:1
Dm | D5:2 A4:1 C5:2 A4:1
G | G4:6
""", 6)


def fest():
    s = Satz(52, 6, 246)
    tanz = [(0, 0, 1), (1, 3, .4), (2, 4, .5), (3, 1, .75), (4, 3, .4), (5, 4, .5)]
    schritt = [(0, True, 1), (2, False, .4), (3, True, .6), (5, False, .5)]
    for i in (0, 1):
        s.begleite('G', i, tanz, .46); s.trommel(i, schritt, .38)
    t = 2
    for teil, wer in ((ZIEL_A, 'laute'), (ZIEL_A, 'floete'), (ZIEL_B, 'floete'), (ZIEL_B, 'harfe'), (ZIEL_A, 'harfe'), (ZIEL_A, 'alle')):
        for i, (akk, mel) in enumerate(teil):
            s.begleite(akk, t + i, tanz, .42)
            s.trommel(t + i, schritt, .42)
            if wer != 'floete':
                s.melodie(mel, t + i, 'laute' if wer == 'laute' else 'harfe', .66)
            if wer in ('floete', 'alle'):
                s.melodie(mel, t + i, 'floete', .5, 0, .9)
        t += 8
    s.begleite('G', t, tanz, .42); s.trommel(t, schritt, .36)
    s.begleite('G', t + 1, [(0, 0, .9), (.2, 1, .7), (.4, 2, .7), (.6, 3, .7), (.9, 5, .7)], .5, 'harfe'); s.trommel(t + 1, [(0, True, 1)], .4)
    return s.misch(1.7, .28, 4800, -22)


if __name__ == '__main__':
    ZIEL.mkdir(parents=True, exist_ok=True)
    for f in (hafen, glut, reiter, fest):
        if sys.argv[1:] and f.__name__ not in sys.argv[1:]:
            continue
        y = f()
        schreib(ZIEL / f'{f.__name__}.mp3', y, '72k')
        print(f'{f.__name__:8s} {len(y) / SR:6.1f} s  Spitze {np.abs(y).max():.2f}  Effektivwert {20 * np.log10(np.sqrt((y ** 2).mean())):.1f} dB  {(ZIEL / (f.__name__ + ".mp3")).stat().st_size / 1024:6.0f} KB')
