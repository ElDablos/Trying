"""The score of Hexwake. Everything grows out of six notes: D A Bb A F E. Run: python3 tools/audio/music.py [name ...]"""
import sys
from studio import *

CH = {'Dm': 'D F A', 'Bb': 'Bb D F', 'Gm': 'G Bb D', 'A': 'A C# E', 'E0': 'E G Bb', 'F': 'F A C', 'C': 'C E G', 'Eb': 'Eb G Bb', 'D': 'D F# A', 'G': 'G B D', 'A7': 'A C# G', 'Am': 'A C E', 'B0': 'B D F'}
def voices(ch, low, high):   # every chord tone between two notes
    names = {p(x + '4') % 12 for x in CH[ch.split('/')[0]].split()}; return [n for n in range(p(low), p(high) + 1) if n % 12 in names]
def near(ch, centre, n=3):   # the n chord tones closest to a note, so the voices barely move
    c = p(centre); return sorted(sorted(voices(ch, 'C1', 'C8'), key=lambda x: (abs(x - c), x))[:n])
def root(ch, octave):
    r = ch.split('/')[-1] if '/' in ch else {'E0': 'E', 'B0': 'B'}.get(ch, ch.rstrip('m7')); x = p(f'{r}{octave}'); return x

def menu():
    """A slow waltz in D minor: music box alone in the nave, then the strings, then organ and choir."""
    bpm, n = 88, 40; L = n * 3 * 60 / bpm
    lament = ['Dm', 'Dm/C', 'Bb', 'A', 'Gm', 'Dm/F', 'E0', 'A']; lift = ['F', 'C/E', 'Bb', 'F/A', 'Gm', 'Dm/F', 'E0', 'A']
    bars = lament * 2 + lift + lament + ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Eb', 'A7', 'A']
    A = ['D5:1 A5:2', 'Bb5:1 A5:1 F5:1', 'F5:1.5 E5:.5 D5:1', 'E5:2 C#5:1', 'D5:1 G5:2', 'A5:1 G5:1 F5:1', 'E5:1.5 F5:.5 G5:1', 'E5:3']
    A2 = A[:6] + ['Bb5:1 G5:1 E5:1', 'C#5:2 E5:1']
    B = ['A5:2 C6:1', 'G5:2 E5:1', 'F5:1 D5:1 F5:1', 'A5:3', 'Bb5:2 A5:.5 G5:.5', 'A5:2 F5:1', 'G5:1 Bb5:1 C#6:1', 'A5:2 E5:1']
    end = ['D5:3', '-:1 F5:1 D5:1', 'Bb4:3', '-:1 C#5:1 E5:1', 'D5:1 A5:2', 'Bb5:1 G5:1 Eb5:1', 'E5:3', '-:3']
    box, harp, pizz = Part(BOX, .25, 1.15, .5), Part(HARP, -.35, .8, .45), Part(PIZZ, .3, .75, .4)
    violin, cello, strings = Part(VIOLIN, -.3, .55, .55, high=180), Part(CELLO, .35, .8, .45), Part(SLOW, 0, .62, .5)
    organ, pedal, choir, bell, harpsi = Part(ORGAN, 0, .34, .55, low=5200), Part(ORGAN, 0, .42, .5, low=900), Part(CHOIR, 0, .55, .65), Part(TUBE, -.15, .5, .7), Part(HARPSI, -.45, .3, .4)
    for b, ch in enumerate(bars):
        at, sec = b * 3, b // 8
        low = root(ch, 2)
        pedal.note(at, 2.95, low, 62 if sec in (0, 4) else 74)
        mids = near(ch, 'F4')
        if sec in (0, 4): harp.chord(at, 3, [low + 12] + near(ch, 'A3') + near(ch, 'F4', 2), 52, .5 if sec == 0 else .4)
        if sec in (1, 2, 3):
            cello.note(at, .9, low + 12, 78)
            for k in (1, 2): pizz.chord(at + k, .5, mids, 60 if sec == 1 else 68)
        if sec in (1, 3): harpsi.chord(at + 1, .8, mids, 55).chord(at + 2, .8, mids, 50)
        if sec in (1, 2, 3, 4): strings.chord(at, 3.05, near(ch, 'A3'), 58 if sec in (1, 4) else 72)
        if sec in (2, 3): choir.chord(at, 3.05, near(ch, 'D4'), 62 if sec == 2 else 82)
        if sec == 3: organ.chord(at, 2.95, near(ch, 'F4', 4), 80)
    for b, m in enumerate(A + A2 + [None] * 8 + A2 + end):
        if m: box.line(b * 3, m, 74 if b < 16 or b >= 32 else 62, up=12)
    for b, m in enumerate(A2): violin.line(24 + b * 3, m, 76, 1.03)
    for b, m in enumerate(B): violin.line(48 + b * 3, m, 88, 1.03); harp.line(48 + b * 3, m, 48)
    for b, m in enumerate(A2): violin.line(72 + b * 3, m, 98, 1.03, 12); strings.line(72 + b * 3, m, 82, 1.02); organ.line(72 + b * 3, m, 88)
    violin.swell(0, 48, 70, 92).swell(48, 69, 88, 118).swell(72, 92, 108, 122).swell(92, 96, 120, 80)
    strings.swell(24, 48, 60, 82).swell(48, 72, 78, 112).swell(72, 92, 105, 118).swell(94, 120, 92, 50)
    choir.swell(48, 72, 50, 105).swell(72, 92, 100, 118).swell(92, 96, 115, 60)
    for b, v in [(0, 70), (4, 50), (8, 66), (16, 74), (24, 92), (28, 78), (32, 74), (36, 56)]: bell.note(b * 3, 4, 'D4' if b % 8 == 0 else 'A3', v)
    return [box, harp, pizz, violin, cello, strings, organ, pedal, choir, bell, harpsi], bpm, L

GAME = (['Dm', 'Dm', 'Bb', 'Gm', 'Dm', 'F', 'E0', 'A'] + ['Bb', 'F/A', 'Gm', 'Dm', 'Eb', 'Bb/D', 'A', 'A'] + ['Dm', 'Dm/C', 'Gm/Bb', 'A', 'Bb', 'Gm', 'A', 'A7'] + ['Dm', 'C', 'Bb', 'A', 'Gm', 'Dm/F', 'E0', 'A'] + ['Dm', 'Eb', 'Gm', 'A'])
def game():
    """Music to think by: low strings, a lone cello, harp and far voices. It leaves room for the spells."""
    bpm, L = 72, len(GAME) * 4 * 60 / 72
    low, pad, cello, harp, ooh, cel, bell, oboe = Part(BASS, 0, .75, .4), Part(SLOW, 0, .6, .55, low=6000), Part(CELLO, .25, .95, .5), Part(HARP, -.4, .7, .5), Part(OOH, 0, .5, .75), Part(CELESTA, .45, .6, .6), Part(TUBE, -.2, .3, .8), Part(OBOE, -.2, .4, .6)
    for b, ch in enumerate(GAME):
        at, sec = b * 4, b // 8
        low.note(at, 3.9, root(ch, 2), 58); pad.chord(at, 4.08, near(ch, 'A3'), 56)
        tones = near(ch, 'D4', 5)
        if sec != 1: harp.line(at, ''.join(f'{n}:{d} ' for n, d in []), 0); [harp.note(at + k * .5, 1.6, tones[i], 46 + 6 * (k == 0)) for k, i in enumerate([0, 2, 3, 4, 3, 2, 1, 2]) if not (sec == 0 and k % 2)]
        if sec in (1, 3, 4): ooh.chord(at, 4.05, near(ch, 'F4'), 54)
        if sec == 2: [cel.note(at + k, 1.5, near(ch, 'D6')[i], 44) for k, i in ((1, 2), (2.5, 1), (3.5, 0))]
    cello.line(0, '-:4 -:4 D3:1 A3:3 Bb3:1.5 A3:.5 G3:2 F3:3 E3:1 F3:4 E3:2 G3:2 E3:4', 76, 1.02)
    cello.line(32, 'F3:3 D3:1 C3:4 Bb2:2 D3:2 D3:4 G3:3 F3:1 F3:2 D3:2 E3:3 D3:1 C#3:4', 74, 1.02)
    oboe.line(64, '-:4 D5:1 A5:3 Bb5:1 A5:1 G5:2 E5:4 D5:3 F5:1 G5:2 Bb5:2 A5:4 G5:2 E5:2', 64, 1.0)
    cello.line(96, 'D3:1 A3:3 G3:2 E3:2 F3:3 D3:1 E3:2 C#3:2 Bb3:1 A3:1 G3:2 A3:2 F3:2 G3:2 Bb3:2 A3:4', 88, 1.02)
    cel.line(128, 'D5:1 A5:1 Bb5:1 A5:1 G5:2 Bb5:2 D6:1 Bb5:1 G5:2 E5:4', 58)
    for b in range(0, 36, 4): pad.swell(b * 4, b * 4 + 8, 62, 92).swell(b * 4 + 8, b * 4 + 16, 92, 62)
    for b in (0, 8, 16, 24, 32): bell.note(b * 4, 4, 'D4' if b != 8 else 'F4', 54)
    return [low, pad, cello, harp, ooh, cel, bell, oboe], bpm, L
def danger():
    """Laid over the table music, bar for bar, when it gets close."""
    bpm, L = 72, len(GAME) * 4 * 60 / 72
    ost, trem, taiko, horn, timp, choir = Part(CELLO, -.25, .85, .3), Part(TREM, .2, .5, .5), Part(TAIKO, 0, .85, .4), Part(HORN, .3, .5, .55), Part(TIMP, -.1, .7, .45), Part(CHOIR, 0, .4, .7)
    for b, ch in enumerate(GAME):
        at, r = b * 4, root(ch, 2)
        r += 12 if r < p('C2') + 2 else 0
        fifth = [x for x in voices(ch, 'C2', 'C5') if x > r][1]
        for k, n in enumerate([r, r, fifth, r, r + 12, r, fifth, r] * 2): ost.note(at + k * .25, .17, n, 84 if k % 4 == 0 else 64)
        trem.chord(at, 4.05, near(ch, 'D5'), 62)
        for k, v in [(0, 92), (1.5, 62), (2, 78), (3.5, 58)] + ([(3.25, 60), (3.75, 72)] if b % 4 == 3 else []): taiko.note(at + k, .8, 'D3' if v > 70 else 'A3', v)
        if b % 2 == 0: horn.chord(at, 3.6, near(ch, 'A3', 2), 70)
        if b % 4 == 3: [timp.note(at + 2 + k * .25, .3, 'A2', 50 + 6 * k) for k in range(8)]
        if b >= 16: choir.chord(at, 4.05, near(ch, 'A4'), 70)
    for b in range(0, 36, 4): trem.swell(b * 4, b * 4 + 15, 55, 112)
    return [ost, trem, taiko, horn, timp, choir], bpm, L

def boss():
    """A toccata. The organ leads, and the choir names the thing you are fighting."""
    bpm = 132
    bars = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Gm', 'Eb', 'A'] * 2 + ['Gm', 'C', 'F', 'Bb', 'E0', 'A', 'Dm', 'D'] + ['Dm', 'A/C#', 'F/C', 'G/B', 'Gm/Bb', 'Dm/A', 'Eb/G', 'A'] + ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Gm', 'Eb', 'A'] ; L = len(bars) * 4 * 60 / bpm
    org, ped, choir, brass, strings, timp, taiko, cym, bell = Part(ORGAN, 0, .42, .4, .006, low=7000), Part(ORGAN, 0, .5, .4, low=900), Part(CHOIR, 0, .7, .55), Part(BRASS, .25, .42, .45), Part(STRINGS, -.25, .5, .35, .008), Part(TIMP, .1, .8, .4), Part(TAIKO, -.1, .8, .35), Part(DRUMS, .2, .35, .5), Part(TUBE, 0, .5, .6)
    for b, ch in enumerate(bars):
        at, sec, r = b * 4, b // 8, root(ch, 2)
        ped.note(at, 1.9, r, 90).note(at + 2, 1.9, r, 84)
        top = near(ch, 'A5' if sec in (1, 4) else 'D5', 4)
        if sec != 3:
            for k, i in enumerate([3, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 0, 1, 2, 1, 0]): org.note(at + k * .25, .22, top[i], 88 if k % 4 == 0 else 70)
        else: org.chord(at, 1.8, top, 86).chord(at + 2, 1.8, top, 80)
        fifth = [x for x in voices(ch, 'C2', 'C5') if x > r][1]
        for k, n in enumerate([r, r, r, fifth, r, r, r + 12, fifth]): strings.note(at + k * .5, .3, n + 12, 92 if k % 4 == 0 else 74)
        timp.note(at, .8, r if r >= p('D2') else r + 12, 96).note(at + 2.5, .4, r if r >= p('D2') else r + 12, 74)
        for k, v in [(0, 104), (1, 60), (1.5, 72), (2, 90), (3, 78), (3.5, 64)]: taiko.note(at + k, .5, 'D3' if v > 80 else 'A3', v)
        if sec in (0, 2): choir.chord(at, 1.2, near(ch, 'F4'), 96).chord(at + 2.5, 1.2, near(ch, 'F4'), 84)
        else: choir.chord(at, 4, near(ch, 'F4', 4), 96)
        if b % 8 == 0: cym.note(at, 4, 49, 92); bell.note(at, 4, 'D4', 96)
        if b % 8 == 7: [timp.note(at + 2 + k * .25, .25, 'A2', 64 + 7 * k) for k in range(8)]
    theme = 'D4:2 A4:6 Bb4:4 A4:4 F4:4 D4:2 Bb4:2 G4:4 E4:4'
    for s0 in (32, 128): brass.line(s0, theme, 98, .97); strings.line(s0, theme, 84, 1, 12); choir.line(s0, theme, 90, 1.02, 12)
    brass.line(64, 'Bb4:3 A4:1 G4:4 A4:3 G4:1 F4:4 G4:2 Bb4:2 A4:2 C#5:2 D5:4 C5:2 A4:2', 92, .97)
    brass.line(96, 'F4:4 E4:4 F4:4 D4:4 G4:2 Bb4:2 A4:4 G4:2 Bb4:2 C#5:4', 86, 1)
    return [org, ped, choir, brass, strings, timp, taiko, cym, bell], bpm, L

def win():
    org, ped, choir, strings, bell, harp, timp = Part(ORGAN, 0, .4, .5, low=7000), Part(ORGAN, 0, .45, .5, low=900), Part(CHOIR, 0, .6, .6), Part(STRINGS, 0, .5, .5), Part(TUBE, .2, .6, .7), Part(HARP, -.3, .7, .5), Part(TIMP, 0, .7, .5)
    for at, d, ch, c in [(0, 2, 'Gm', 'D5'), (2, 2, 'A', 'C#5'), (4, 5, 'D', 'D5')]:
        for x in (org, choir, strings): x.chord(at, d * 1.02, near(ch, c, 4), 92)
        ped.note(at, d, root(ch, 2), 90); timp.note(at, .8, root(ch, 2) + (12 if root(ch, 2) < p('D2') else 0), 90)
    strings.line(0, 'D5:.5 A5:1 Bb5:.5 A5:1 E5:1 F#5:5', 96, 1.02, 12)
    for k, n in enumerate(['D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'F#6']): harp.note(4 + k * .125, 3, n, 78)
    bell.note(4, 4, 'D4', 96).note(5.5, 3, 'A4', 80).note(7, 3, 'D5', 70)
    return [org, ped, choir, strings, bell, harp, timp], 84, 8
def lose():
    cello, choir, bell, pad, box = Part(CELLO, .1, .9, .5), Part(CHOIR, 0, .5, .7), Part(TUBE, 0, .6, .7), Part(SLOW, 0, .6, .5), Part(BOX, .2, .8, .6)
    cello.line(0, 'D4:1 A3:2 Bb3:1 A3:1 F3:1 E3:1 D3:4', 86, 1.03)
    for at, d, ch in [(0, 3, 'Dm'), (3, 2, 'Gm'), (5, 2, 'A'), (7, 4, 'Dm')]: pad.chord(at, d * 1.03, near(ch, 'A3'), 72); choir.chord(at, d * 1.03, near(ch, 'D4'), 60); pad.note(at, d, root(ch, 2), 70)
    bell.note(0, 4, 'D4', 80).note(7, 4, 'D3', 96); box.line(7, 'D5:.5 A5:.5 F5:1.5', 56, 1, 12)
    return [cello, choir, bell, pad, box], 76, 9

if __name__ == '__main__':
    want = sys.argv[1:] or ['menu', 'game', 'boss', 'win', 'lose']
    for name in want:
        parts, bpm, L = globals()[name](); x = mix(parts, bpm, L)
        if name in ('win', 'lose'):
            n = int((L + 1) * SR); x = x[:n]; f = int(2 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
            x *= 10 ** ((-16 - loud(x)) / 20); save(name, soft(x), 72); print(name, f'{L:.2f}s', loud(soft(x))); continue
        x = loop(x, L); g = 10 ** (({'menu': -18, 'game': -20, 'boss': -16.5}[name] - loud(x)) / 20); y = soft(x * g); save(name, y, 72)
        print(name, f'loop {L:.5f}s', 'loudness', loud(y), 'peak', round(np.abs(y).max(), 3))
        if name == 'game':
            parts, bpm, L = danger(); d = loop(mix(parts, bpm, L, seed=7), L); d *= 10 ** ((-20 - loud(d)) / 20); d = np.repeat(d.mean(1, keepdims=True), 1, 1); d = soft(d); save('danger', d, 48)
            print('danger loudness', loud(d), 'both peak', round(np.abs(y + d).max(), 3))
