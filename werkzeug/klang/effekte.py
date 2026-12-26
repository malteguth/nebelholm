"""Berechnet alle Spielklänge nach docs/klang/.  Aufruf:  python3 werkzeug/klang/effekte.py [Name …]"""
import sys
from pathlib import Path
from instrumente import *

ZIEL = Path(__file__).resolve().parents[2] / 'docs' / 'klang'


def leer(s):
    return np.zeros(int(s * SR))


def zisch(dauer, f1, f2, mitte=.5, breite=.2):
    """Rauschen, dessen Tonlage wandert (Sense, Klinge, Papier)"""
    t = zeit(dauer)
    u = t / dauer
    n = rausch(dauer)
    a, b = filt(n, 'band', [f1 * .6, f1 * 1.6]), filt(n, 'band', [f2 * .6, min(f2 * 1.6, 20000)])
    return ((1 - u) * a + u * b) * np.exp(-((u - mitte) / breite) ** 2)


def rascheln(dauer, dichte=70, f=(1800, 9000)):
    y = leer(dauer)
    for _ in range(int(dichte * dauer)):
        t = rng.uniform(0, dauer * .9)
        l = rng.uniform(.006, .03)
        k = filt(rausch(.05), 'band', list(f)) * np.exp(-zeit(.05) / l)
        dazu(y, k, t, rng.uniform(.1, 1) * np.sin(np.pi * t / dauer) ** .5)
    return y


def wurf():
    # Zwei Knochenwürfel auf einem Holztisch: rollen, springen, liegen bleiben
    y = leer(1.3)
    for start in (0, .035):
        t, luecke, v = start, .11, 1.0
        while luecke > .018:
            f = rng.uniform(1250, 1900)
            dazu(y, schlag([(f, .012, 1), (f * 1.7, .009, .7), (f * 2.6, .006, .5), (330, .03, .5), (190, .04, .4)], .15, .002, 9000, .8), t, v)
            t += luecke * rng.uniform(.75, 1.2)
            luecke *= .84
            v *= .86
    return y, .7, .12


def steg():
    # Bohle aufs Wasser gelegt, zwei Hammerschläge
    y = leer(1.3)
    dazu(y, holz(190, .5), 0, 1.0); dazu(y, holz(240, .5), .05, .6)
    dazu(y, hammer(560), .30, .85); dazu(y, hammer(600), .50, .95)
    dazu(y, zisch(.5, 700, 1700, .25, .2), .06, .10)
    return y, .7, .14


def siedlung():
    # Zwei Sekunden Bauzeit wie am 3D-Brett: Schläge zu den Wachstumsschüben, dazwischen die Säge, am Ende sitzt der Balken
    y = leer(2.8)
    dazu(y, holz(240, .4), 0, .5)
    for t, f, v in ((.30, 600, .7), (.52, 640, .8), (.73, 615, .85), (1.38, 660, .8), (1.60, 680, .9)):
        dazu(y, hammer(f), t, v)
    for i, t in enumerate((.86, 1.10)):   # Sägezüge: Zähne rattern, Tonlage wechselt mit der Richtung
        tt = zeit(.21)
        zahn = .55 + .45 * np.sign(np.sin(2 * np.pi * (74 if i % 2 else 88) * tt))
        zug = filt(rausch(.21), 'band', [900, 4200] if i % 2 else [1300, 5600]) * zahn * np.sin(np.pi * tt / .21) ** .8
        dazu(y, zug + .5 * formant(zug, [(620, 90, 1)]), t, .42)
    dazu(y, dumpf(88), 1.95, 1.1); dazu(y, holz(210, .5), 1.95, 1.0); dazu(y, holz(330, .4), 1.98, .6)
    return y, .9, .16


def stadt():
    # Meißel im selben Takt, der letzte Quader setzt auf, dann läutet die Turmglocke
    y = leer(5.4)
    for t, f, v in ((.30, 2300, .6), (.52, 2150, .7), (.73, 2400, .75), (1.17, 2250, .7), (1.38, 2350, .8), (1.60, 2100, .8)):
        dazu(y, stein(f), t, v); dazu(y, metall(3300, .3, .05), t, v * .18)
    dazu(y, dumpf(70, .7), .95, .7)
    dazu(y, dumpf(62, .8), 1.95, 1.4); dazu(y, stein(900, .4), 1.95, .9)
    dazu(y, zisch(.35, 500, 300, .3, .25), 1.95, .35)
    dazu(y, glocke(392, 3.0, .9), 2.20, .62); dazu(y, glocke(523.3, 2.6, .8), 2.80, .5)
    return y, 1.6, .22


def ritt():
    # Hornstoß, dann drei Reiter im Galopp, die näher kommen. Das Spiel blendet bei der Ankunft aus.
    y = leer(3.4)
    dazu(y, horn(146.8, .95, .5, 220), 0, .55)
    for reiter, v in enumerate((1, .65, .5)):
        t = .08 + reiter * .11
        while t < 3.0:
            nah = .35 + .65 * min(1, t / 1.6)
            for d in (0, .085, .165):
                dazu(y, huf(), t + d + rng.uniform(-.008, .008), .75 * v * nah)
            t += .37
    for t in np.arange(.2, 3.1, .12):   # Geschirr klirrt
        dazu(y, muenze(rng.uniform(3000, 4300)), t, .05 + .04 * t)
    return y, 1.0, .18


def kampf():
    # Klingen treffen aufeinander, Schildschlag
    y = leer(2.4)
    for t, f, v in ((0, 1650, .8), (.30, 1920, .7), (.54, 1500, .85), (.94, 1780, 1.0)):
        dazu(y, schwert(f), t, .42 * v)
    dazu(y, holz(150, .6), .76, .9); dazu(y, dumpf(74), .76, 1.0)
    dazu(y, zisch(.3, 1200, 5000, .6, .22), .10, .22); dazu(y, zisch(.3, 1200, 5000, .6, .22), .68, .25)
    return y, 1.1, .2


def raub():
    # Griff nach dem Beutel
    y = leer(1.0)
    dazu(y, zisch(.28, 900, 3200, .55, .22), 0, .5)
    for t in (.2, .24, .27, .33, .36, .44):
        dazu(y, muenze(rng.uniform(4300, 6400)), t, rng.uniform(.12, .26))
    dazu(y, dumpf(130, .3), .22, .4)
    return y, .5, .1


def abwurf():
    y = leer(1.1)
    for t, f in ((0, 230), (.13, 260), (.24, 210)):
        dazu(y, dumpf(120, .3), t, .5); dazu(y, holz(f, .3, .6), t, .45)
    dazu(y, rascheln(.5, 60), 0, .2)
    return y, .5, .1


def ernte_holz():
    y = leer(1.0)
    for t, v in ((0, .8), (.27, 1)):
        dazu(y, holz(260, .35, 1.4), t, v); dazu(y, dumpf(140, .25), t, .4 * v)
        dazu(y, filt(rausch(.12), 'band', [1500, 6000]) * np.exp(-zeit(.12) / .015), t, .35 * v)
    dazu(y, rascheln(.35, 90, (1500, 6500)), .32, .22)
    return y, .9, .16


def ernte_lehm():
    # Spaten sticht in nassen Lehm, Klumpen fällt
    y = leer(1.0)
    dazu(y, zisch(.22, 1300, 500, .4, .25), 0, .55)
    t = zeit(.16)
    for a, f in ((.15, 260), (.21, 330), (.27, 290)):
        blase = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * (t / .16) ** 2)) / SR) * np.exp(-t / .035) * np.clip(t / .008, 0, 1)
        dazu(y, blase, a, .5)
    dazu(y, dumpf(105, .4), .48, 1.0); dazu(y, zisch(.16, 900, 500, .2, .3), .48, .5)
    return y, .5, .08


def ernte_schafe():
    y = leer(1.5)
    dazu(y, schaf(300, .85), 0, 1); dazu(y, schaf(395, .5), .82, .4)
    return y, .7, .1


def ernte_stroh():
    # Sensenschnitt, zweimal
    y = leer(1.1)
    for a, v in ((0, .9), (.42, 1)):
        dazu(y, zisch(.36, 1800, 6200, .5, .2), a, .6 * v); dazu(y, rascheln(.36, 120, (2500, 11000)), a + .06, .30 * v)
        dazu(y, metall(4200, .5, .1), a + .1, .035)
    return y, .5, .08


def ernte_stein():
    y = leer(1.2)
    for t, f, v in ((0, 1900, .85), (.3, 2050, 1)):
        dazu(y, stein(f), t, v); dazu(y, metall(2700, .6, .09), t, .22 * v)
    for t in (.42, .47, .55, .6):
        dazu(y, stein(rng.uniform(2400, 3600), .2), t, rng.uniform(.1, .22))
    return y, 1.0, .18


def handel():
    # Münzen auf den Tisch, Handschlag
    y = leer(1.2)
    for t in (0, .07, .12, .2, .26):
        dazu(y, muenze(rng.uniform(4000, 6200)), t, rng.uniform(.3, .55)); dazu(y, holz(500, .1), t, .12)
    dazu(y, filt(rausch(.2), 'band', [600, 3200]) * np.exp(-zeit(.2) / .018), .48, 1.1); dazu(y, dumpf(170, .2), .48, .4)
    return y, .6, .12


def kontor():
    # Münzen in die Schale, kleine Hafenglocke
    y = leer(1.9)
    for t in (0, .08, .15):
        dazu(y, muenze(rng.uniform(4200, 5800)), t, .4)
    dazu(y, glocke(1046.5, 1.6, .4), .32, .4)
    return y, .7, .14


def karte():
    y = leer(.55)
    dazu(y, zisch(.3, 2200, 5200, .4, .25), 0, .5); dazu(y, rascheln(.35, 110, (2200, 10000)), .02, .45)
    dazu(y, holz(420, .15), .3, .16)
    return y, .3, .06


def tippen():
    y = leer(.2)
    dazu(y, holz(520, .2, .7), 0, 1)
    return y, .3, .06


def sturmhorn():
    y = leer(2.6)
    dazu(y, horn(110, 1.9, 1, 165), 0, 1); dazu(y, horn(110.6, 1.9, 1, 165.8), .012, .5)
    return y, 1.9, .34


def dran():
    # „Du bist dran“: zwei gezupfte Saiten
    y = leer(1.6)
    dazu(y, saite(hz('D5'), 1.4, .55), 0, .8); dazu(y, saite(hz('A5'), 1.4, .55), .15, .9)
    return korpus(y), .9, .2


def angebot():
    # Jemand klopft an
    y = leer(.9)
    for t, v in ((0, .8), (.17, .75), (.34, 1)):
        dazu(y, holz(205, .3), t, v); dazu(y, dumpf(120, .2), t, .35 * v)
    return y, .5, .12


def orden():
    # kurze Fanfare für längsten Steg und lautestes Horn
    y = leer(2.0)
    for t, d, n, v in ((0, .17, 'D4', .7), (.19, .17, 'D4', .7), (.38, .17, 'G4', .8), (.57, .95, 'A4', 1)):
        dazu(y, horn(hz(n), d, v), t, .8)
    dazu(y, horn(hz('D4'), .95, .8), .57, .55)
    return y, 1.2, .24


def sieg():
    y = leer(6.2)
    melodie = ((0, .2, 'G4'), (.22, .2, 'A4'), (.44, .42, 'B4'), (.9, .2, 'D5'), (1.12, .2, 'B4'), (1.34, .42, 'A4'), (1.8, 1.7, 'D5'))
    unten = ((0, .2, 'D4'), (.22, .2, 'D4'), (.44, .42, 'G4'), (.9, .2, 'G4'), (1.12, .2, 'G4'), (1.34, .42, 'F4'), (1.8, 1.7, 'G4'))
    bass = ((0, .86, 'G3'), (.9, .86, 'D3'), (1.8, 1.7, 'G3'))
    for st, v in ((melodie, .8), (unten, .55), (bass, .5)):
        for t, d, n in st:
            dazu(y, horn(hz(n), d), t, v)
    for t in (0, .44, .9, 1.34, 1.57, 1.8):
        dazu(y, rahmentrommel(True), t, .9)
    for i, n in enumerate(('G5', 'D5', 'B4', 'G5', 'D5', 'G4')):
        dazu(y, glocke(hz(n), 2.6, .8), 1.85 + i * .34, .32)
    return y, 1.7, .24


def nein():
    y = leer(.4)
    dazu(y, dumpf(115, .35), 0, 1); dazu(y, holz(170, .3, .4), .0, .5)
    return y, .3, .06


def wal():
    # Blas in der Ferne
    t = zeit(1.7)
    n = rausch(1.7)
    y = filt(n, 'band', [450, 2600]) * np.clip(t / .07, 0, 1) * np.exp(-t / .38) + .35 * filt(n, 'band', [2600, 7000]) * np.clip((t - .15) / .2, 0, 1) * np.exp(-t / .5)
    return y, 1.8, .5


def moewen():
    y = leer(3.0)
    for t, d, f, v in ((0, .42, 1180, .9), (.5, .32, 1260, 1), (.86, .3, 1240, .85), (1.2, .3, 1200, .6), (1.75, .5, 980, .3)):
        dazu(y, moewe(d, f), t, v)
    return filt(y, 'low', 5200), 1.9, .5


def rakete():
    # Zischen, das 0,7 s lang steigt
    t = zeit(.75)
    y = zisch(.75, 900, 4200, .6, .32)
    pfiff = np.sin(2 * np.pi * np.cumsum(700 + 1500 * (t / .75) ** 1.4 + 25 * np.sin(2 * np.pi * 23 * t)) / SR)
    return y + .10 * pfiff * np.sin(np.pi * t / .75) ** 1.5, .7, .15


def feuerwerk():
    # Weicher Knall in der Höhe, danach Knistern
    y = leer(1.5)
    dazu(y, dumpf(68, .8), 0, 1.0)
    dazu(y, filt(rausch(.5), 'low', 900) * np.exp(-zeit(.5) / .07) * np.clip(zeit(.5) / .004, 0, 1), 0, .9)
    for _ in range(45):
        t = .12 + rng.beta(1.3, 2.6) * 1.1
        dazu(y, filt(rausch(.02), 'band', [2200, 8500]) * np.exp(-zeit(.02) / .003), t, rng.uniform(.08, .35) * (1.3 - t))
    return y, 1.6, .3


def ruf():
    # Kleiner heller Ton bei einer Reaktion
    y = leer(.7)
    dazu(y, saite(hz('E5'), .6, .6), 0, .6); dazu(y, saite(hz('B5'), .6, .6), .07, .8)
    return y, .6, .14


# Name: (Funktion, Lautheit in dB)
KLAENGE = dict(wurf=-21, steg=-20, siedlung=-19, stadt=-18, ritt=-18, kampf=-17, raub=-23, abwurf=-23, ernte_holz=-22, ernte_lehm=-22,
               ernte_schafe=-22, ernte_stroh=-25, ernte_stein=-23, handel=-23, kontor=-24, karte=-27, tippen=-30, sturmhorn=-17, dran=-21,
               angebot=-21, orden=-20, sieg=-16, nein=-27, wal=-27, moewen=-27,
               rakete=-28, feuerwerk=-25, ruf=-25)

if __name__ == '__main__':
    ZIEL.mkdir(parents=True, exist_ok=True)
    for name, db in KLAENGE.items():
        if sys.argv[1:] and name not in sys.argv[1:]:
            continue
        y, raum, anteil = globals()[name]()
        y = kuerze(lautheit(hall(y, raum, anteil).mean(1), db))
        schreib(ZIEL / f'{name}.mp3', y, '64k')
        print(f'{name:14s} {len(y) / SR:5.2f} s  Spitze {np.abs(y).max():.2f}  {(ZIEL / (name + ".mp3")).stat().st_size / 1024:5.1f} KB')
