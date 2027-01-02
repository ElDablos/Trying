"""Every sound the game makes, in the same church as the music. Run: python3 tools/audio/effects.py"""
from studio import *
rng = np.random.default_rng(66)
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.normal(size=int(d * SR))
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def env(d, a, k, hold=0):   # quick in, then dying away at rate k
    t = T(d); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-k * np.maximum(0, t - a - hold))
def sweep(d, f0, f1, curve=1): t = T(d); f = f0 * (f1 / f0) ** ((t / d) ** curve); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def moving(x, f0, f1, q=.5, steps=40):   # noise through a band that slides from f0 to f1
    n, out, w = len(x), np.zeros(len(x)), None; hop = n // steps + 1; win = np.hanning(2 * hop)
    for k in range(-1, steps + 1):
        a, b = max(0, k * hop), min(n, (k + 2) * hop)
        if b <= a: continue
        f = f0 * (f1 / f0) ** min(1, max(0, k / steps)); s = max(0, a - 2000)
        y = filt(x[s:b], 'band', [f * (1 - q / 2), min(f * (1 + q / 2), 20000)])[a - s:]
        out[a:b] += y * win[a - k * hop:a - k * hop + b - a]
    return out / (np.abs(out).max() + 1e-9)
def mode(d, f, k, a=1): return a * np.sin(2 * np.pi * f * T(d) + rng.uniform(0, 6)) * np.exp(-k * T(d))   # one ringing partial
def put(out, x, at, g=1): i = int(at * SR); n = min(len(x), len(out) - i); out[i:i + n] += x[:n] * g; return out
def crackle(d, rate, lo, hi):
    out = np.zeros(int(d * SR))
    for at in np.cumsum(rng.exponential(1 / rate, int(d * rate * 1.5))):
        if at < d - .02: put(out, filt(noise(.02), 'band', [lo, hi]) * env(.02, .0005, 260), at, rng.uniform(.2, 1))
    return out
def boom(d=1.2, f0=95, f1=34, k=4): return sweep(d, f0, f1, .5) * env(d, .004, k)
def band(parts, d, bpm=60):   # real instruments, mono, dry
    return sum(play(x, bpm, d, 900 + i) for i, x in enumerate(parts)).mean(1)
def finish(x, d, wet, level, fade=.25):
    x = np.concatenate([x, np.zeros(max(0, int(d * SR) - len(x)))])[:int(d * SR)]
    if wet: x = x * (1 - wet * .4) + room(np.stack([x, x], 1) * wet)[:len(x)].mean(1)
    f = int(fade * d * SR); x[-f:] *= np.linspace(1, 0, f) ** 1.5; x = x - x.mean()
    return soft(x / np.abs(x).max() * level)
DUR = lambda prog, notes, d, gain=1, wet=0: band([(lambda q: [q.note(*n) for n in notes] and q)(Part(prog, 0, gain, wet, 0))], d)

def spin():   # an iron wheel is wrenched round, tooth after tooth, and falls shut
    x = .8 * moving(noise(1.15), 260, 2300, .8) * np.interp(T(1.15), [0, .55, .95, 1.15], [0, 1, .5, 0]) ** 1.5; x = np.concatenate([x, np.zeros(int(.6 * SR))])
    clank = sum(mode(.3, f, k, a) for f, k, a in ((523, 26, .5), (1187, 34, .4), (2210, 44, .3), (3370, 60, .2))) + filt(noise(.3), 'high', 3000) * env(.3, .0005, 120) * .4
    for at, g in ((.10, .35), (.27, .4), (.41, .45), (.53, .5), (.64, .5), (.76, .45), (.90, .4)): put(x, clank, at, g)
    put(x, boom(.7, 130, 42, 7), 1.02, 1.1); put(x, clank, 1.02, .9); return finish(x, 1.75, .3, .7)

def sounds():
    S = {}
    # hands on cards and stone
    S['tap'] = finish(mode(.12, 410, 60) + .6 * mode(.12, 905, 90) + .5 * filt(noise(.12), 'high', 2500) * env(.12, .0005, 190), .12, .0, .5)
    S['pick'] = finish(moving(noise(.16), 2200, 5200, .9) * env(.16, .02, 26) + .35 * mode(.16, 300, 55), .18, 0, .5)
    S['page'] = finish(moving(noise(.42), 1500, 4200, 1.1) * (env(.42, .12, 11) + .5 * np.roll(env(.42, .02, 30), int(.2 * SR))), .45, .06, .45)
    S['fly'] = finish(moving(noise(.5), 380, 1900, .9) * np.sin(np.pi * np.minimum(1, T(.5) / .5)) ** 2, .6, .15, .5)
    d = np.zeros(int(.9 * SR)); [put(d, moving(noise(.13), 2600, 4800, .9) * env(.13, .012, 34), k * .11, 1 - .08 * k) for k in range(5)]; S['deal'] = finish(d, .95, .1, .55)
    # the six elements
    x = moving(noise(1.1), 300, 1100, 1.2) * env(1.1, .07, 3.6) + .9 * crackle(1.1, 46, 900, 7000) * env(1.1, .05, 2) + .8 * boom(1.1, 110, 45, 5); S['cast-0'] = finish(x, 1.4, .18, .8)
    x = moving(noise(1.1), 2400, 420, .8) * env(1.1, .05, 4) * .55
    for k in range(13): at = rng.uniform(0, .75); put(x, sweep(.09, rng.uniform(420, 900), rng.uniform(1100, 2200)) * env(.09, .006, 34), at, .5)
    S['cast-1'] = finish(x + .5 * np.concatenate([sweep(.5, 190, 70) * env(.5, .01, 7), np.zeros(len(x) - int(.5 * SR))]), 1.5, .28, .75)
    x = boom(1.1, 80, 32, 4.5) * 1.3 + filt(noise(1.1), 'low', 260) * env(1.1, .01, 5) * 2.4 + crackle(1.1, 26, 220, 1700) * env(1.1, .01, 3) * 1.3; S['cast-2'] = finish(x, 1.3, .2, .85)
    x = moving(noise(1.2), 500, 2600, .35) * np.sin(np.pi * np.minimum(1, T(1.2) / 1.1)) ** 2 + .6 * moving(noise(1.2), 1300, 700, .25) * env(1.2, .3, 4); S['cast-3'] = finish(x, 1.5, .25, .65)
    x = DUR(CELESTA, [(k * .07, 1.2, n, 92) for k, n in enumerate(['D5', 'F#5', 'A5', 'D6', 'F#6', 'A6'])], 2) * 1.2 + DUR(CHOIR, [(0, 1, n, 96) for n in ('D5', 'F#5', 'A5')], 2); S['cast-4'] = finish(x, 1.9, .45, .7)
    x = DUR(CHOIR, [(0, 1.1, n, 110) for n in ('D3', 'Eb3', 'A3')], 1.8); n = len(x)
    wh = moving(noise(1.8), 900, 240, .6) * np.minimum(1, T(1.8) / .5) * np.exp(-2.2 * np.maximum(0, T(1.8) - .5)); S['cast-5'] = finish(x / np.abs(x).max() + .6 * wh[:n] + .5 * np.concatenate([boom(1.2, 60, 30, 3), np.zeros(n - int(1.2 * SR))]), 1.9, .4, .75)
    # arcana and seals
    x = DUR(HARP, [(k * .05, 1.5, n, 88) for k, n in enumerate(['D4', 'F4', 'A4', 'Bb4', 'D5', 'F5', 'A5', 'Bb5', 'D6'])], 2.2) + .7 * DUR(CELESTA, [(.42, 1.5, 'A6', 84), (.5, 1.5, 'D7', 76)], 2.2); S['arcana'] = finish(x, 2, .45, .7)
    x = np.concatenate([boom(.5, 130, 55, 11), np.zeros(SR)]); put(x, filt(noise(.1), 'low', 1200) * env(.1, .001, 50), 0, 2); put(x, filt(noise(.7), 'high', 3500) * env(.7, .03, 7), .12, .22); put(x, mode(1, 587, 5, .2) + mode(1, 622, 6, .12), .1); S['seal'] = finish(x, 1.3, .25, .75)
    x = sum(mode(1.2, f, k, a) for f, k, a in [(523, 5, 1), (1187, 7, .8), (1913, 9, .6), (2790, 12, .45), (4103, 17, .3)]) + .8 * filt(noise(1.2), 'high', 1800) * env(1.2, .0005, 70); S['guard'] = finish(x, 1.2, .22, .6)
    x = DUR(TIMP, [(0, .8, 'D2', 66)], 1) + .0; S['pass'] = finish(x / np.abs(x).max() + .25 * moving(noise(1), 700, 300, .8) * env(1, .05, 7), .9, .25, .55)
    # the hex lands
    ch = DUR(CHOIR, [(0, .5, n, 120) for n in ('D4', 'F4', 'A4', 'Eb5')], 2) ; og = DUR(ORGAN, [(0, .6, n, 110) for n in ('D2', 'D3', 'A3', 'D4', 'F4')], 2)
    x = ch / np.abs(ch).max() * .6 + og / np.abs(og).max() * .5; put(x, boom(1.8, 105, 28, 2.6), 0, 1.3); put(x, filt(noise(.35), 'band', [300, 5000]) * env(.35, .001, 16), 0, .8); S['hit'] = finish(x, 2.3, .4, .92)
    x = np.zeros(int(1.6 * SR)); [put(x, boom(.3, 78, 42, 15), at, g) for at, g in ((0, 1), (.2, .75), (.85, .8), (1.05, .55))]; put(x, filt(noise(.3), 'band', [400, 3000]) * env(.3, .001, 20), 0, .5); S['hurt'] = finish(x, 1.5, .1, .8)
    x = DUR(HARP, [(k * .09, 1.6, n, 84) for k, n in enumerate(['D4', 'F#4', 'A4', 'D5', 'E5', 'F#5', 'A5', 'D6'])], 2.6); y = DUR(CHOIR, [(0, 1.6, n, 96) for n in ('D4', 'A4', 'D5', 'F#5')], 2.6); S['heal'] = finish(x / np.abs(x).max() + .8 * y / np.abs(y).max() * np.minimum(1, T(2.6) / .35), 2.6, .5, .75)
    S['fizzle'] = finish(moving(noise(1.1), 5200, 700, .9) * env(1.1, .01, 4.2) + .35 * sweep(1.1, 420, 90) * env(1.1, .02, 5), 1.2, .2, .55)
    x = np.zeros(int(1.3 * SR)); put(x, filt(noise(.06), 'high', 1500) * env(.06, .0005, 60), 0, 1.6)
    for k in range(26): f = rng.uniform(1800, 7600); put(x, mode(.35, f, rng.uniform(14, 34), rng.uniform(.1, .5)), abs(rng.normal(0, .16)))
    S['break'] = finish(x, 1.2, .25, .7)
    x = DUR(ORGAN, [(.75, 1, n, 120) for n in ('D2', 'D3', 'A3', 'D4', 'F4', 'A4', 'D5')], 2.6); x /= np.abs(x).max(); put(x, moving(noise(.8), 250, 3200, .6) * (T(.8) / .8) ** 2, 0, .7); put(x, boom(1.4, 100, 30, 3), .75, 1.1); S['power'] = finish(x, 2.6, .4, .9)
    t = T(1.5); x = np.sin(2 * np.pi * np.cumsum(480 * 2 ** ((np.sin(2 * np.pi * .9 * t) * 3 + .25 * np.sin(2 * np.pi * 6 * t)) / 12)) / SR) * np.sin(np.pi * t / 1.5) ** 2; S['haunt'] = finish(x * .7 + .5 * moving(noise(1.5), 600, 1500, .3) * np.sin(np.pi * t / 1.5) ** 2, 1.9, .5, .5)
    # bells
    S['turn'] = finish(DUR(CELESTA, [(0, 1, 'D5', 96), (.13, 1.2, 'A5', 104)], 1.3) + .5 * DUR(TUBE, [(0, 1.2, 'D5', 60)], 1.3), 1.3, .3, .6)
    S['round'] = finish(DUR(TUBE, [(0, 2.2, 'D4', 92)], 2.4), 2.4, .4, .6)
    S['toll'] = finish(DUR(TUBE, [(0, 2.8, 'D3', 118), (0, 2.8, 'Ab3', 50)], 3), 3, .45, .85)
    x = DUR(TUBE, [(0, 2, 'D4', 100), (.0, 2, 'Eb4', 70)], 2.8); y = DUR(OOH, [(0, 2, n, 104) for n in ('D4', 'Eb4', 'Ab4')], 2.8); S['event'] = finish(x / np.abs(x).max() + .7 * y / np.abs(y).max() * np.minimum(1, T(2.8) / .6), 2.8, .5, .7)
    x = DUR(TUBE, [(0, 3, 'D3', 110)], 3.2); y = DUR(CHOIR, [(k * .32, .36, n, 104) for k, n in enumerate(['A4', 'F4', 'E4', 'D4'])] + [(1.28, .9, 'D4', 90)], 3.2); S['fall'] = finish(x / np.abs(x).max() + .8 * y / np.abs(y).max(), 3.1, .5, .8)
    x = filt(noise(3), 'low', 170) * 3 * np.interp(T(3), [0, .05, .3, .7, 1, 3], [0, 1, .45, .75, .4, 0]) + filt(noise(3), 'band', [200, 2200]) * env(3, .01, 9) * .9; S['storm'] = finish(x, 3, .25, .8)
    S['spin'] = spin()
    return S

if __name__ == '__main__':
    for name, x in sounds().items(): save(name, x, 48); print(f'{name:8} {len(x) / SR:.2f}s  peak {np.abs(x).max():.2f}  rms {20 * np.log10(np.sqrt((x ** 2).mean())):.0f} dB')
