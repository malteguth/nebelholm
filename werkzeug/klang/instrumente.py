"""Klangbausteine für Nebelholm. Alles wird berechnet, es gibt keine fremden Aufnahmen."""
import subprocess
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt, lfilter, fftconvolve

SR = 44100
rng = np.random.default_rng(1187)


def zeit(s):
    return np.arange(int(s * SR)) / SR


def filt(x, art, f, ordnung=2):
    return sosfilt(butter(ordnung, f, art, fs=SR, output='sos'), x)


def rausch(s):
    return rng.standard_normal(int(s * SR))


def dazu(ziel, x, t, laut=1.0):
    """x ab Sekunde t in ziel mischen (mono oder stereo)"""
    a = int(t * SR)
    n = min(len(x), len(ziel) - a)
    if n > 0:
        ziel[a:a + n] += laut * x[:n]


def schlag(moden, dauer, anschlag=0.004, hell=6000, schmutz=0.5):
    """Angeschlagener Körper: moden = [(Hz, Abklingzeit s, Stärke)] plus kurzer Anschlagsrausch"""
    t = zeit(dauer)
    y = sum(st * np.exp(-t / ab) * np.sin(2 * np.pi * f * (1 + rng.uniform(-.012, .012)) * t + rng.uniform(0, .6)) for f, ab, st in moden)
    n = filt(rausch(dauer), 'low', hell) * np.exp(-t / anschlag)
    y = y + schmutz * n
    y[:44] *= np.linspace(0, 1, 44)
    return y


def holz(f=420, dauer=.3, hart=1.0):
    return schlag([(f, .045, 1), (f * 1.62, .032, .7), (f * 2.41, .022, .5), (f * 3.9, .012, .35), (f * .52, .06, .6)], dauer, .003, 5000 * hart, .7)


def hammer(f=640):
    """Hammer auf Holz, mit ganz kurzem Nagelklang"""
    y = holz(f, .3, 1.3)
    return y + .16 * schlag([(3150, .035, 1), (4720, .025, .7), (6900, .016, .4)], .3, .001, 9000, .2)


def dumpf(f=80, dauer=.5):
    t = zeit(dauer)
    ph = 2 * np.pi * np.cumsum(f * (1 + .8 * np.exp(-t / .025))) / SR
    return np.sin(ph) * np.exp(-t / .1) + .35 * filt(rausch(dauer), 'low', 420) * np.exp(-t / .06)


def stein(f=2100, dauer=.35):
    return schlag([(f, .03, .8), (f * 1.47, .026, .7), (f * 2.13, .018, .6), (f * .43, .03, .7), (f * 3.2, .012, .3)], dauer, .005, 9000, .9)


def metall(f=1900, dauer=1.0, lang=.28):
    r = [1, 1.51, 2.07, 2.76, 3.43, 4.29, 5.12]
    return schlag([(f * q, lang / (1 + .45 * i), .9 / (1 + .35 * i)) for i, q in enumerate(r) if f * q < 15000], dauer, .003, 12000, .8)


def schwert(f=1700, dauer=1.1):
    """Klinge auf Klinge: harter Anschlag, Schaben, singender Nachklang"""
    y = metall(f, dauer, .2) + .7 * metall(f * 1.19, dauer, .16)
    t = zeit(dauer)
    schab = filt(rausch(dauer), 'band', [3200, 9500]) * np.exp(-((t - .05) / .045) ** 2)
    return y + 1.1 * schab


def muenze(f=5200):
    return schlag([(f, .09, 1), (f * 1.34, .07, .8), (f * 1.83, .05, .5), (f * 2.3, .03, .3)], .4, .001, 14000, .3)


def glocke(f, dauer=3.0, lang=1.1):
    """Kirchenglocke mit Unterton, Prime, Mollterz, Quinte, Oktave"""
    return schlag([(f * .5, lang * 1.3, .45), (f, lang, .7), (f * 1.19, lang * .7, .5), (f * 1.5, lang * .5, .3), (f * 2, lang * .55, .55), (f * 2.52, lang * .3, .25), (f * 3.01, lang * .22, .2), (f * 4.1, lang * .12, .12)], dauer, .004, 5000, .25)


def huf(kraft=1.0):
    y = dumpf(rng.uniform(85, 110), .22) * .9
    y += .5 * holz(rng.uniform(260, 330), .22, .5)
    t = zeit(.22)
    return kraft * (y + .5 * filt(rausch(.22), 'band', [500, 2600]) * np.exp(-t / .03))


def horn(f, dauer, kraft=1.0, bis=None):
    """Naturhorn: je lauter, desto mehr Obertöne"""
    t = zeit(dauer)
    huelle = np.clip(t / .09, 0, 1) ** .8 * np.clip((dauer - t) / .16, 0, 1)
    huelle *= .82 + .18 * np.sin(np.pi * np.clip(t / dauer, 0, 1))
    ton = f * (1 - .035 * np.exp(-t / .05)) * (1 + .0035 * np.sin(2 * np.pi * 5.1 * t) * np.clip(t - .3, 0, 1))
    if bis:
        ton = ton * (bis / f) ** np.clip((t - dauer * .45) / .07, 0, 1)
    ph = 2 * np.pi * np.cumsum(ton) / SR
    y = np.zeros_like(t)
    for k in range(1, 22):
        if f * k > 9000:
            break
        y += np.sin(k * ph + .3 * k) * (huelle ** (1 + .22 * k)) / k ** .75 * np.exp(-k * f / 2300)
    y += .03 * filt(rausch(dauer), 'band', [500, 2600]) * huelle
    return kraft * y


def formant(quelle, orte):
    y = np.zeros_like(quelle)
    for f, b, st in orte:
        r = np.exp(-np.pi * b / SR)
        spitze = abs(1 - r * np.exp(-4j * np.pi * f / SR))   # Verstärkung an der Formantmitte auf 1 bringen
        y += st * lfilter([(1 - r) * spitze], [1, -2 * r * np.cos(2 * np.pi * f / SR), r * r], quelle)
    return y


def schaf(f=310, dauer=.85):
    """Blöken: rauer Kehlton mit starkem Zittern, durch Mundformanten gefärbt"""
    t = zeit(dauer)
    zitter = np.sin(2 * np.pi * 8.6 * t + .5 * np.sin(2 * np.pi * 1.7 * t))
    ton = f * (1 + .06 * np.sin(np.pi * t / dauer) - .10 * (t / dauer) ** 2 + .035 * zitter + .01 * filt(rausch(dauer), 'low', 40))
    ph = np.cumsum(ton) / SR
    puls = np.maximum(0, 1 - (ph % 1) * 3.2) ** 1.5
    puls = puls - filt(puls, 'low', 60)
    puls += .10 * rausch(dauer) * (ph % 1 < .4)
    mund = np.clip(t / .16, 0, 1)
    y = (1 - mund) * formant(puls, [(420, 90, 1), (1150, 130, .35), (2500, 200, .12)])
    y += mund * formant(puls, [(760, 110, 1), (1720, 150, .8), (2650, 220, .45), (3700, 300, .15)])
    return y * np.clip(t / .05, 0, 1) * np.clip((dauer - t) / .22, 0, 1) * (1 - .38 * (.5 + .5 * zitter))


def moewe(dauer=.5, f=1250):
    t = zeit(dauer)
    u = t / dauer
    ton = f * (1 + .42 * np.sin(np.pi * np.clip(u * 1.5, 0, 1)) - .25 * u)
    ph = 2 * np.pi * np.cumsum(ton * (1 + .012 * np.sin(2 * np.pi * 31 * t))) / SR
    y = sum(np.sin(k * ph) * a for k, a in [(1, .6), (2, .8), (3, .5), (4, .22), (5, .1)])
    return y * np.sin(np.pi * u) ** .7


# ---------- Instrumente für die Musik ----------
TON = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(name):
    n = TON[name[0]] + (1 if '#' in name else -1 if 'b' in name else 0)
    return 440 * 2 ** ((n - 9 + 12 * (int(name[-1]) - 4)) / 12)


@lru_cache(None)
def saite(f, dauer=3.0, hell=.5, zupf=.18, halt=.996):
    """Gezupfte Saite (Karplus-Strong mit Stimm-Allpass)"""
    n = int(dauer * SR)
    p = SR / f
    s = .5 * (1 - hell) + .06              # Dämpfung in der Schleife
    N = int(p - s - .2)
    d = p - s - N
    c = (1 - d) / (1 + d)
    x = np.zeros(n)
    L = int(p)
    b = np.random.default_rng(int(f * 10)).uniform(-1, 1, L)
    b = filt(b, 'low', min(1500 + 7000 * hell, 14000), 1)
    x[:L] = b - b.mean()
    k = max(1, int(p * zupf))
    x[k:] -= .9 * x[:-k].copy()             # Zupfstelle
    g = halt ** (1 if f < 300 else 300 / f * .6 + .4)
    a = np.zeros(N + 3)
    a[0], a[1] = 1, c
    a[N] -= g * (1 - s) * c
    a[N + 1] -= g * ((1 - s) + s * c)
    a[N + 2] -= g * s
    y = lfilter([1, c], a, x)
    y *= np.clip((dauer - zeit(dauer)) / .25, 0, 1)
    return y / (np.abs(y).max() + 1e-9)


def korpus(x, moden=((110, 40, .5), (205, 60, .45), (390, 110, .25))):
    """Holzkorpus der Laute"""
    return x + sum(st * 1.4 * formant(x, [(f, b, 1)]) for f, b, st in moden)


def linie(noten, dauer, art='floete'):
    """Einstimmige Melodie mit durchlaufender Phase. noten = [(Start s, Länge s, Hz, Laut)]"""
    n = int(dauer * SR)
    ton, laut = np.zeros(n), np.zeros(n)
    hauch = np.zeros(n)
    letzt = noten[0][2]
    pos = 0
    vib = np.zeros(n)
    for st, la, f, v in noten:
        a, e = int(st * SR), min(n, int((st + la) * SR))
        ton[pos:a] = letzt
        m = e - a
        if m <= 0:
            continue
        ton[a:e] = f
        tt = np.arange(m) / SR
        an = .05 if art == 'floete' else .16
        ab = .06 if art == 'floete' else .2
        h = np.clip(tt / an, 0, 1) * np.clip((la - tt) / ab, 0, 1)
        laut[a:e] = v * h * (.86 + .14 * np.sin(np.pi * np.clip(tt / la, 0, 1)))
        hauch[a:e] += v * np.exp(-tt / .03) * np.clip(tt / .006, 0, 1)
        vib[a:e] = np.clip((tt - .28) / .5, 0, 1)
        letzt, pos = f, e
    ton[pos:] = letzt
    k = int(.018 * SR)
    ton = lfilter(np.ones(k) / k, 1, ton - ton[0]) + ton[0]     # Töne ineinander gleiten lassen
    t = np.arange(n) / SR
    w = 4.7 + .3 * np.sin(2 * np.pi * .13 * t)
    schwing = np.sin(2 * np.pi * np.cumsum(w) / SR) * vib
    drift = filt(rng.standard_normal(n), 'low', 3) * 6
    ph = 2 * np.pi * np.cumsum(ton * (1 + (.0035 if art == 'floete' else .004) * schwing + .0009 * drift)) / SR
    if art == 'floete':
        y = sum(a * np.sin(k * ph) * laut ** (1 + .25 * (k - 1)) for k, a in [(1, 1), (2, .13), (3, .2), (4, .035), (5, .04)])
        y *= 1 + .07 * schwing
        luft = filt(rng.standard_normal(n), 'band', [900, 5200])
        return y + .022 * luft * laut + .10 * luft * hauch
    # gestrichen (Fidel)
    y = sum(np.sin(k * ph + .2 * k * k) / k ** 1.15 * np.exp(-k * 230 / 2600) for k in range(1, 18)) * laut
    y = .42 * (y + 2.2 * formant(y, [(480, 120, 1), (1150, 200, .5)]))
    return filt(y, 'low', 3800) + .012 * filt(rng.standard_normal(n), 'band', [1200, 5000]) * laut


def rahmentrommel(tief=True):
    if tief:
        t = zeit(.7)
        ph = 2 * np.pi * np.cumsum(82 * (1 + .25 * np.exp(-t / .03))) / SR
        return np.sin(ph) * np.exp(-t / .17) + .3 * np.sin(1.59 * ph) * np.exp(-t / .09) + .2 * filt(rausch(.7), 'low', 900) * np.exp(-t / .018)
    t = zeit(.25)
    return .5 * filt(rausch(.25), 'band', [700, 3600]) * np.exp(-t / .028) + .4 * np.sin(2 * np.pi * 215 * t) * np.exp(-t / .04)


# ---------- Raum und Ausgabe ----------
def hall(x, lang=1.4, anteil=.25, dunkel=4200, vor=.012):
    """Hall aus abklingendem Rauschen. Mono rein, stereo raus."""
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    n = int(lang * 1.3 * SR)
    t = np.arange(n) / SR
    aus = np.zeros((len(x) + n, 2))
    aus[:len(x)] = x
    for c in (0, 1):
        ir = filt(rng.standard_normal(n), 'low', dunkel, 1) * np.exp(-6.9 * t / lang) * np.clip(t / .01, 0, 1)
        ir = np.concatenate([np.zeros(int(vor * SR)), ir])[:n]
        for v, st in ((.011, .5), (.019, .38), (.029, .3)):
            ir[int((v + c * .0023) * SR)] += st * 6
        ir /= np.sqrt((ir ** 2).sum())
        aus[:, c] += anteil * np.pad(fftconvolve(x[:, c], ir), (0, 1))[:len(aus)]
    return aus


def lautheit(x, ziel_db):
    """Auf mittlere Lautheit (lauteste 400-ms-Fenster) bringen, Spitzen weich begrenzen"""
    m = x.mean(1) if x.ndim == 2 else x
    k = filt(m, 'high', 90)
    w = int(.4 * SR)
    q = np.concatenate([[0], np.cumsum(k ** 2)])
    e = np.sqrt(np.maximum(0, (q[w:] - q[:-w]) / w)) if len(k) > w else np.array([np.sqrt(q[-1] / w)])
    y = x * 10 ** (ziel_db / 20) / (np.percentile(e, 95) + 1e-9)
    g = .7
    return np.where(np.abs(y) > g, np.sign(y) * (g + (.95 - g) * np.tanh((np.abs(y) - g) / (.95 - g))), y)


def kuerze(x, db=-58):
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x)
    n = min(len(x), np.nonzero(m > m.max() * 10 ** (db / 20))[0][-1] + 200)
    x = x[:n].copy()
    r = min(n, int(.03 * SR))
    x[-r:] *= (np.linspace(1, 0, r)[:, None] if x.ndim == 2 else np.linspace(1, 0, r))
    return x


def schreib(pfad, x, rate='64k'):
    kan = x.shape[1] if x.ndim == 2 else 1
    roh = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(kan), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, str(pfad)], input=roh, check=True)
