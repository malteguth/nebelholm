"""Mischt die Klänge für Bauen, Raubritter und Ernte aus echten Aufnahmen nach docs/klang/.
Aufruf:  python3 werkzeug/klang/aufnahmen.py [Name …]
Die Aufnahmen liegen in werkzeug/klang/aufnahmen/, ihre Herkunft steht in docs/klang/quellen.txt."""
import sys
from pathlib import Path
from instrumente import *

HIER = Path(__file__).resolve().parent
ZIEL = HIER.parents[1] / 'docs' / 'klang'


def lade(name):
    roh = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(HIER / 'aufnahmen' / f'{name}.flac'), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(roh, '<f4').astype(float)


def nimm(name, von=0, bis=None, tempo=1.0, weich=.004, aus=.03):
    """Ausschnitt einer Aufnahme, mit tempo > 1 schneller und höher, an den Rändern weich"""
    x = lade(name)
    x = x[int(von * SR):None if bis is None else int(bis * SR)]
    if tempo != 1:
        x = np.interp(np.arange(0, len(x) - 1, tempo), np.arange(len(x)), x)
    x = x.copy()
    a, b = int(weich * SR), min(len(x), int(aus * SR))
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b)
    return x / np.abs(x).max()


def leer(s):
    return np.zeros(int(s * SR))


def hammer(y, t, nr, laut=1.0, tempo=1.0):
    # Nagel und Holz darunter
    dazu(y, nimm(f'hammer_{nr}', tempo=tempo, weich=.0005), t, .55 * laut)
    dazu(y, nimm(f'holzhammer_{1 + nr % 2}', tempo=tempo * 1.1, weich=.0005), t, .7 * laut)


def meissel(y, t, nr, laut=1.0, tempo=1.0):
    dazu(y, nimm(f'stein_schlag_{nr}', tempo=tempo, weich=.0005), t, .7 * laut)
    dazu(y, nimm('hammer_4', tempo=1.15 * tempo, weich=.0005), t, .4 * laut)


def steg():
    # Bohle hingelegt, zwei Hammerschläge
    y = leer(1.3)
    dazu(y, nimm('holz_faellt_2', bis=.3), 0, .8)
    hammer(y, .30, 1, .85); hammer(y, .50, 3, .95)
    return y, .7, .08


def siedlung():
    # Schläge zu den Wachstumsschüben am 3D-Brett (0,3 bis 1,6 s), dazwischen die Säge, am Ende sitzt der Balken
    y = leer(2.9)
    dazu(y, nimm('holz_faellt_2', bis=.26), 0, .45)
    for t, nr, v, tempo in ((.30, 1, .75, 1), (.52, 2, .85, 1.03), (.73, 3, .85, .97), (1.38, 1, .85, 1.05), (1.60, 3, .95, 1)):
        hammer(y, t, nr, v, tempo)
    dazu(y, nimm('saege', .06, .60, 1.08, .02, .05), .84, .6)
    dazu(y, nimm('holz_dumpf', weich=.0005), 1.95, 1.0); dazu(y, nimm('holz_faellt_1'), 1.95, .8)
    return y, .9, .10


def stadt():
    # Meißel im selben Takt, der letzte Quader setzt auf, dann läutet die Kirchenglocke
    y = leer(5.8)
    for t, nr, v, tempo in ((.30, 1, .7, 1), (.52, 2, .75, .96), (.73, 3, .75, 1.04), (1.17, 2, .75, 1.02), (1.38, 1, .85, .94), (1.60, 3, .9, .98)):
        meissel(y, t, nr, v, tempo)
    dazu(y, nimm('steine_rollen_1'), .93, .4)
    dazu(y, nimm('stein_setzt'), 1.95, 1.0); dazu(y, nimm('wucht'), 1.98, .8)
    dazu(y, nimm('glocke', .25, weich=.01, aus=1.6), 2.20, .34); dazu(y, nimm('glocke', .25, 3.2, weich=.01, aus=1.6), 2.80, .28)
    return y, 1.4, .10


def ritt():
    # Ein Pferd wiehert, drei Reiter kommen im Galopp näher. Das Spiel blendet bei der Ankunft aus.
    y = leer(3.4)
    hufe = [nimm(f'huf_{i}', weich=.001, aus=.012) for i in range(1, 7)]
    tief = [np.interp(np.arange(0, len(h) - 1, .55), np.arange(len(h)), h) for h in hufe]   # Gewicht des Pferds im Boden
    tief = [filt(np.pad(h, (0, 2000)), 'low', 260) for h in tief]
    tief = [h / np.abs(h).max() for h in tief]
    for v, start, takt in ((1, .06, .46), (.4, .19, .475), (.28, .31, .45)):
        t = start
        while t < 3.1:
            nah = .3 + .7 * min(1, t / 1.7)
            for d, s in ((0, .75), (.085, .85), (.18, 1), (.265, .8)):   # Viertakt, danach die Schwebephase
                nr = rng.integers(6)
                a = t + d + rng.uniform(-.008, .008)
                dazu(y, hufe[nr], a, .6 * s * v * nah * rng.uniform(.85, 1.1)); dazu(y, tief[nr], a, .6 * s * v * nah)
            t += takt * rng.uniform(.98, 1.02)
    for t in np.arange(.35, 3.0, .44):   # Sattelzeug
        dazu(y, nimm('geschirr', bis=.4, tempo=rng.uniform(.95, 1.1)), t, .05 + .05 * t)
    dazu(y, nimm('wiehern', bis=2.5, weich=.02, aus=.6), .05, .32)
    return y, .9, .10


def kampf():
    # Klingen treffen aufeinander, Schildschlag, Klinge gleitet ab
    y = leer(2.6)
    for t, ringt, trifft, v in ((0, 'klingen_1', 'schwert_1', 1), (.54, 'klingen_2', 'schwert_3', .8), (.94, 'klingen_1', 'schwert_2', 1)):
        dazu(y, nimm(ringt, tempo=1 + .12 * (t > .6), weich=.0005), t, .65 * v); dazu(y, nimm(trifft, weich=.0005), t, .45 * v)
    dazu(y, nimm('schwert_2', tempo=1.06, weich=.0005), .30, .6)
    dazu(y, nimm('schild', weich=.0005), .76, 1.0); dazu(y, nimm('wucht', weich=.0005), .76, .7)
    dazu(y, nimm('klinge_schabt', aus=.2), 1.22, .35)
    dazu(y, nimm('schnauben', weich=.02, aus=.1), 1.55, .3)
    return y, 1.0, .14


def raub():
    # Griff nach dem Beutel
    y = leer(1.1)
    dazu(y, nimm('stoff'), 0, .6); dazu(y, nimm('muenzen_1'), .20, .55); dazu(y, nimm('muenzen_2', bis=.5), .30, .2)
    return y, .5, .06


def abwurf():
    # Waren fallen auf den Boden
    y = leer(1.2)
    dazu(y, nimm('leder'), 0, .8); dazu(y, nimm('holz_faellt_1'), .12, .7); dazu(y, nimm('leder', tempo=1.15), .30, .5)
    return y, .5, .06


def ernte_holz():
    # Zwei Axthiebe, das Holz bricht
    y = leer(1.3)
    dazu(y, nimm('axt', .27, .64, weich=.001), 0, .85); dazu(y, nimm('axt', 2.57, 3.05, weich=.001), .36, 1.0)
    dazu(y, nimm('holz_bricht'), .40, .45)
    return y, .9, .10


def ernte_lehm():
    # Spaten sticht in nassen Lehm, ein Klumpen klatscht hin
    y = leer(1.3)
    dazu(y, nimm('lehm_1', aus=.1), 0, .8); dazu(y, nimm('lehm_2', aus=.15), .50, 1.0); dazu(y, nimm('lehm_3'), .50, .5)
    return y, .5, .04


def ernte_schafe():
    y = leer(2.0)
    dazu(y, nimm('schaf_1', .20, 1.45, weich=.06, aus=.2), 0, 1); dazu(y, nimm('schaf_2', weich=.02, aus=.1), .95, .35)
    return y, .7, .06


def ernte_stroh():
    # Zwei Sensenschnitte durch die Halme
    y = leer(1.2)
    for a, von, v in ((0, .22, .85), (.45, 1.60, 1)):
        h = nimm('halme', von, von + .50, weich=.08, aus=.26)
        dazu(y, h, a, v); dazu(y, filt(nimm('ziehen', .05, .5, weich=.08, aus=.2), 'high', 2500), a + .02, .10 * v)
    return y, .5, .05


def ernte_stein():
    # Zwei Hiebe mit der Spitzhacke, Brocken rollen
    y = leer(1.5)
    for t, hacke, schlag_, v in ((0, 1, 2, .85), (.38, 2, 3, 1)):
        dazu(y, nimm(f'hacke_{hacke}', bis=.5, weich=.0005, aus=.2), t, .6 * v); dazu(y, nimm(f'stein_schlag_{schlag_}', weich=.0005), t, .6 * v)
    dazu(y, nimm('steine_rollen_1'), .50, .5)
    return y, 1.0, .10


KLAENGE = dict(steg=-20, siedlung=-19, stadt=-18, ritt=-18, kampf=-17, raub=-23, abwurf=-23,
               ernte_holz=-22, ernte_lehm=-22, ernte_schafe=-22, ernte_stroh=-25, ernte_stein=-23)

if __name__ == '__main__':
    for name, db in KLAENGE.items():
        if sys.argv[1:] and name not in sys.argv[1:]:
            continue
        y, raum, anteil = globals()[name]()
        y = filt(y, 'high', 45)
        y = kuerze(lautheit(hall(y, raum, anteil).mean(1), db))
        schreib(ZIEL / f'{name}.mp3', y, '64k')
        print(f'{name:14s} {len(y) / SR:5.2f} s  Spitze {np.abs(y).max():.2f}  {(ZIEL / (name + ".mp3")).stat().st_size / 1024:5.1f} KB')
