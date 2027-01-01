"""The score of Hexwake. Everything grows out of six notes: D A Bb A F E. Run: python3 tools/audio/music.py [name ...]"""
import re, sys
from studio import *

CH = {'Dm': 'D F A', 'Bb': 'Bb D F', 'Gm': 'G Bb D', 'A': 'A C# E', 'E0': 'E G Bb', 'F': 'F A C', 'C': 'C E G', 'Eb': 'Eb G Bb', 'D': 'D F# A', 'G': 'G B D', 'A7': 'A C# G', 'Am': 'A C E', 'B0': 'B D F',
      'E': 'E G# B', 'Em': 'E G B', 'Cm': 'C Eb G', 'Ab': 'Ab C Eb', 'Fm': 'F Ab C', 'Db': 'Db F Ab', 'B': 'B D# F#', 'Bm': 'B D F#', 'Bbm': 'Bb Db F', 'Gb': 'Gb Bb Db', 'F#m': 'F# A C#', 'C#': 'C# F G#', 'C#m': 'C# E G#'}
def voices(ch, low, high):   # every chord tone between two notes
    names = {p(x + '4') % 12 for x in CH[ch.split('/')[0]].split()}; return [n for n in range(p(low), p(high) + 1) if n % 12 in names]
def near(ch, centre, n=3):   # the n chord tones closest to a note, so the voices barely move
    c = p(centre); return sorted(sorted(voices(ch, 'C1', 'C8'), key=lambda x: (abs(x - c), x))[:n])
def root(ch, octave):   # the bass note: what follows the slash, or the name of the chord
    return p(re.match(r'[A-G][#b]?', ch.split('/')[-1])[0] + str(octave))
def bass(ch, low='D2'):   # the same, moved up when it would only rumble
    x = root(ch, 2); return x if x >= p(low) else x + 12
def tune(part, bar, size, text, vel=84, legato=1.02, up=0):   # one bar of melody after another, parted by |
    for k, m in enumerate(text.split('|')): part.line((bar + k) * size, m, vel, legato, up)
def waves(part, size, bars, a, b, every=4):   # long breaths
    for k in range(0, bars, every * 2): part.swell(k * size, (k + every) * size, a, b).swell((k + every) * size, (k + 2 * every) * size, b, a)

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
def danger(bars=GAME, bpm=72, size=4):
    """Laid over the table music, bar for bar, when it gets close."""
    L = len(bars) * size * 60 / bpm
    ost, trem, taiko, horn, timp, choir = Part(CELLO, -.25, .85, .3), Part(TREM, .2, .5, .5), Part(TAIKO, 0, .85, .4), Part(HORN, .3, .5, .55), Part(TIMP, -.1, .7, .45), Part(CHOIR, 0, .4, .7)
    for b, ch in enumerate(bars):
        at, r = b * size, bass(ch)
        fifth = [x for x in voices(ch, 'C2', 'C5') if x > r][1]
        for k in range(size * 4): ost.note(at + k * .25, .17, [r, r, fifth, r, r + 12, r, fifth, r][k % 8], 84 if k % 4 == 0 else 64)
        trem.chord(at, size + .05, near(ch, 'D5'), 62)
        for k, v in ([(0, 92), (1.5, 62), (2, 78), (3.5, 58)] if size == 4 else [(0, 92), (1, 58), (2, 70), (2.5, 56)]) + ([(size - .75, 60), (size - .25, 72)] if b % 4 == 3 else []): taiko.note(at + k, .8, 'D3' if v > 70 else 'A3', v)
        if b % 2 == 0: horn.chord(at, size - .4, near(ch, 'A3', 2), 70)
        if b % 4 == 3: [timp.note(at + size - 2 + k * .25, .3, bass(ch), 50 + 6 * k) for k in range(8)]
        if b >= 16: choir.chord(at, size + .05, near(ch, 'A4'), 70)
    for b in range(0, len(bars), 4): trem.swell(b * size, b * size + size * 4 - 1, 55, 112)
    return [ost, trem, taiko, horn, timp, choir], bpm, L

CLOISTER = ['Am', 'Em/G', 'F', 'E', 'Am', 'Dm', 'E', 'E'], ['C', 'G/B', 'Am', 'Em', 'F', 'C/E', 'Dm', 'E'], ['Dm', 'Am', 'F', 'C', 'Dm', 'Am/C', 'E', 'E']
CLOISTER = CLOISTER[0] + CLOISTER[1] + CLOISTER[2] + CLOISTER[1] + CLOISTER[0]
def game2():
    """The cloister: a harpsichord walks in three, a cello and an oboe take turns to answer it."""
    bpm, n = 80, len(CLOISTER); L = n * 3 * 60 / bpm
    harpsi, cello, oboe, violin, pad, low, ooh, bell = Part(HARPSI, -.3, .42, .5), Part(CELLO, .3, .95, .5), Part(OBOE, -.15, .42, .6), Part(VIOLIN, .15, .42, .65, high=180), Part(SLOW, 0, .5, .6, low=5500), Part(BASS, 0, .7, .4), Part(OOH, 0, .48, .75), Part(TUBE, -.2, .28, .8)
    for b, ch in enumerate(CLOISTER):
        at, sec, t5 = b * 3, b // 8, near(ch, 'C4', 5)
        low.note(at, 2.9, root(ch, 2), 60)
        for k, i in enumerate([0, 2, 4, 3, 2, 1]): harpsi.note(at + k * .5, min(.9, 3 - k * .5), t5[i], 62 if k == 0 else 48)
        if sec: pad.chord(at, 3.06, near(ch, 'A3'), 54)
        if sec in (2, 3): ooh.chord(at, 3.05, near(ch, 'E4'), 56)
        if b % 8 == 0: bell.note(at, 4, 'A3', 52)
    a = 'A3:2 E4:1|E4:1 D4:1 B3:1|C4:2 A3:1|G#3:3|A3:1 C4:1 E4:1|F4:2 D4:1|E4:1 D4:1 B3:1|G#3:2 B3:1'
    b = 'E5:2 G5:1|D5:2 B4:1|C5:2 E5:1|B4:3|A4:1 C5:1 F5:1|E5:2 C5:1|D5:1 F5:1 A5:1|G#5:3'
    tune(cello, 0, 3, a, 76); tune(oboe, 8, 3, b, 66); tune(violin, 16, 3, 'A5:2 F5:1|E5:3|F5:2 A5:1|G5:2 E5:1|F5:1 E5:1 D5:1|C5:2 E5:1|D5:1 B4:1 G#4:1|B4:3', 74)
    tune(cello, 24, 3, b, 88, up=-12); tune(violin, 24, 3, b, 62); tune(cello, 32, 3, a, 72); tune(oboe, 32, 3, '-:3|-:3|A4:1 C5:1 F5:1|E5:2 D5:1|C5:3|D5:2 A4:1|B4:2 D5:1|E5:3', 56)
    waves(pad, 3, n, 58, 88); violin.swell(48, 72, 70, 104).swell(72, 95, 104, 80)
    return [harpsi, cello, oboe, violin, pad, low, ooh, bell], bpm, L

NOCTURNE = ['Gm', 'Gm/F', 'Eb', 'D', 'Gm', 'Cm', 'Ab', 'D'] + ['Bb', 'F/A', 'Gm', 'Dm', 'Eb', 'Bb/D', 'Cm', 'D'] + ['Gm', 'Gm/F', 'Eb', 'D', 'Gm', 'Cm', 'Ab', 'D']
def game3():
    """A nocturne: one piano in an empty hall, until the strings notice it."""
    bpm, n = 66, len(NOCTURNE); L = n * 4 * 60 / bpm
    left, right, cello, pad, ooh, low, bell = Part(PIANO, -.15, .62, .5, low=6000), Part(PIANO, .12, 1.25, .5), Part(CELLO, .3, .55, .55), Part(SLOW, 0, .45, .6, low=6000), Part(CHOIR, 0, .28, .75), Part(BASS, 0, .6, .4), Part(TUBE, -.25, .26, .8)
    for b, ch in enumerate(NOCTURNE):
        at, sec, r = b * 4, b // 8, bass(ch, 'F2'); up = [x for x in voices(ch, 'C2', 'C6') if x > r]
        for k, x in enumerate([r, up[1], up[2], up[3], up[4], up[3], up[2], up[1]]): left.note(at + k * .5, min(1.2, 4 - k * .5), x, 58 if k == 0 else 44)
        if sec: pad.chord(at, 4.08, near(ch, 'A3'), 54); low.note(at, 3.9, root(ch, 2), 54)
        if sec == 2: ooh.chord(at, 4.06, near(ch, 'F4'), 56)
        if b % 8 == 0: bell.note(at, 4, 'G3', 50)
    a = 'D5:2 G5:2|F5:1.5 D5:.5 Bb4:2|Bb4:1 C5:.5 Bb4:.5 G4:2|A4:4|D5:2 G5:1 A5:1|G5:2 Eb5:2|C5:2 Eb5:1 C5:1|D5:2 F#4:2'
    tune(right, 0, 4, a, 72, 1.1); tune(right, 8, 4, 'F5:3 D5:1|C5:2 F5:2|D5:1 G5:1 Bb5:2|A5:4|G5:2 Bb5:1 G5:1|F5:2 D5:2|Eb5:1 D5:1 C5:2|D5:2 A4:2', 82, 1.1)
    tune(right, 16, 4, a, 84, 1.1); tune(right, 16, 4, a, 58, 1.1, 12)
    tune(cello, 8, 4, 'D3:4|C3:2 F3:2|Bb3:3 A3:1|A3:2 F3:2|G3:4|F3:3 D3:1|Eb3:2 G3:2|F#3:4', 70); tune(cello, 16, 4, 'G3:2 Bb3:2|D4:3 Bb3:1|G3:4|F#3:2 A3:2|Bb3:2 G3:2|G3:2 C4:2|Ab3:2 Eb3:2|D3:4', 80)
    waves(pad, 4, n, 58, 92)
    return [left, right, cello, pad, ooh, low, bell], bpm, L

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

def boss0():
    """The Ashen Widow: a tarantella, the dance that is meant to sweat out a spider's poison."""
    bpm, a, b, c = 184, ['Am', 'Am', 'E', 'E', 'Am', 'F', 'E', 'Am'], ['Dm', 'Dm', 'Am', 'Am', 'Bb', 'Bb', 'E', 'E'], ['C', 'G', 'Dm', 'Am', 'F', 'Dm', 'E', 'E']
    bars = a + a + b + a + c + b + a; L = len(bars) * 3 * 60 / bpm
    violin, second, harpsi, pizz, strings, choir, organ, ped, taiko, tamb, bell = Part(VIOLIN, -.2, .85, .4, .006, high=180), Part(STRINGS, .25, .5, .4, .006), Part(HARPSI, -.4, .42, .35, .006), Part(PIZZ, .3, .85, .35, .006), Part(SLOW, 0, .5, .5), Part(CHOIR, 0, .6, .6), Part(ORGAN, 0, .3, .5, low=6000), Part(ORGAN, 0, .4, .4, low=900), Part(TAIKO, 0, .8, .4), Part(DRUMS, .35, .3, .4), Part(TUBE, -.1, .4, .7)
    for k, ch in enumerate(bars):
        at, sec, r = k * 3, k // 8, bass(ch, 'E2'); mid = near(ch, 'A3')
        fifth = [x for x in voices(ch, 'C2', 'C5') if x > r][1]
        pizz.note(at, .4, r, 92).note(at + 1.5, .4, fifth, 78)
        if sec != 4: [harpsi.chord(at + e, .35, mid, 64) for e in (.5, 1, 2, 2.5)]
        else: [harpsi.note(at + e * .5, .5, near(ch, 'E4', 4)[i], 60) for e, i in enumerate([0, 1, 2, 3, 2, 1])]
        taiko.note(at, .5, 'D3', 92 if sec else 66).note(at + 1.5, .5, 'A3', 70)
        if sec: [tamb.note(at + e * .5, .2, 54, 74 if e % 3 == 0 else 48) for e in range(6)]
        if sec in (2, 4, 5, 6): strings.chord(at, 3.04, near(ch, 'D4'), 70); ped.note(at, 2.95, r, 66)
        if sec in (4, 5, 6): choir.chord(at, 3.04, near(ch, 'E4'), 80 if sec > 4 else 64)
        if sec == 6: organ.chord(at, 1.4, near(ch, 'A4', 4), 80).chord(at + 1.5, 1.4, near(ch, 'A4', 4), 74)
        if k % 8 == 0: bell.note(at, 4, 'A3', 74)
    ta = 'A5:.5 C6:.5 B5:.5 A5:.5 E5:.5 A5:.5|C6:.5 E6:.5 D6:.5 C6:.5 B5:.5 A5:.5|G#5:.5 B5:.5 A5:.5 G#5:.5 E5:.5 G#5:.5|B5:1 D6:.5 B5:1.5|A5:.5 C6:.5 B5:.5 A5:.5 E5:.5 A5:.5|F5:.5 A5:.5 C6:.5 F6:.5 E6:.5 D6:.5|E6:.5 D6:.5 B5:.5 G#5:.5 A5:.5 B5:.5|A5:1.5 E5:.5 C5:.5 A4:.5'
    tb = 'D6:1 F6:.5 A5:1 D6:.5|F6:1 E6:.5 D6:1.5|C6:1 E6:.5 A5:1 C6:.5|E6:1 D6:.5 C6:1.5|D6:1 F6:.5 Bb5:1 D6:.5|F6:1 E6:.5 D6:1.5|E6:1 D6:.5 B5:1 G#5:.5|E5:1.5 G#5:1.5'
    for bar in (0, 8, 24, 48): tune(violin, bar, 3, ta, 94, .9)
    for bar in (8, 48): tune(second, bar, 3, ta, 80, .85, -12)
    for bar in (16, 40): tune(violin, bar, 3, tb, 96, .95)
    tune(second, 40, 3, tb, 86, .95); tune(second, 32, 3, 'E5:1.5 G5:1.5|D5:2 B4:1|F5:1.5 A5:1.5|E5:3|A5:1.5 C6:1.5|D6:1 C6:1 A5:1|B5:2 G#5:1|E5:3', 88)
    return [violin, second, harpsi, pizz, strings, choir, organ, ped, taiko, tamb, bell], bpm, L

def boss1():
    """The Drowner: the sea at night. The harp is the swell, the horns are what lives under it."""
    bpm = 69; bars = ['Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Cm/G', 'G', 'G'] + ['Ab', 'Eb', 'Fm', 'Cm', 'Db', 'Ab/C', 'Fm', 'G'] + ['Cm', 'Db', 'G', 'G']; L = len(bars) * 4 * 60 / bpm
    harp, cello, horn, low, strings, choir, timp, taiko, ped, trem, bell = Part(HARP, -.3, .85, .5), Part(CELLO, .25, .9, .45), Part(HORN, .2, .7, .5), Part(BASS, 0, .85, .35), Part(SLOW, 0, .6, .5), Part(CHOIR, 0, .62, .65), Part(TIMP, -.1, .8, .45), Part(TAIKO, 0, .8, .45), Part(ORGAN, 0, .45, .45, low=900), Part(TREM, -.2, .5, .5), Part(TUBE, .15, .45, .75)
    for b, ch in enumerate(bars):
        at, sec, r = b * 4, b // 8, bass(ch, 'C2'); t6 = [x for x in voices(ch, 'C3', 'C7')][:7]; th = 1 / 3
        for k, i in enumerate([0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]): harp.note(at + k * th, min(1.2, 4 - k * th), t6[i], 50 + 5 * min(k, 12 - k))
        ped.note(at, 3.95, r, 76); strings.chord(at, 4.08, near(ch, 'G3'), 66)
        fifth = [x for x in voices(ch, 'C2', 'C5') if x > r][1]
        for k in range(12): low.note(at + k * th, .25, [r, r, fifth][k % 3], (84 if k % 3 == 0 else 60) + 8 * (sec > 0))
        taiko.note(at, 1, 'D3', 96).note(at + 2, .8, 'D3', 76).note(at + 3 + 2 * th, .5, 'A3', 66)
        timp.note(at, 1, r if r >= p('D2') else r + 12, 88)
        if b % 4 == 3: [timp.note(at + 2 + k / 6, .2, bass(ch), 46 + 4 * k) for k in range(12)]
        if sec: choir.chord(at, 4.06, near(ch, 'D4', 4), 86); trem.chord(at, 4.05, near(ch, 'C5'), 62)
        if b % 8 == 0: bell.note(at, 4, 'C4', 84)
    a = 'G3:3 C4:1|D4:1 Eb4:3|C4:3 Ab3:1|C4:4|Ab3:2 C4:2|Eb4:2 D4:1 C4:1|B3:4|D4:2 G3:2'; b = 'Ab4:3 C5:1|Bb4:3 G4:1|Ab4:2 F4:2|G4:4|Ab4:2 F4:2|Eb4:2 Ab4:2|C5:2 Ab4:2|B4:4'; c = 'C5:2 Eb5:2|F5:2 Db5:2|D5:2 B4:2|G4:4'
    tune(cello, 0, 4, a, 96); tune(horn, 0, 4, a, 72, up=-12); tune(horn, 8, 4, b, 96, up=-12); tune(strings, 8, 4, b, 84); tune(horn, 16, 4, c, 100, up=-12); tune(strings, 16, 4, c, 96); tune(choir, 16, 4, c, 92)
    waves(trem, 4, 20, 60, 112, 2); choir.swell(32, 60, 78, 116).swell(64, 76, 110, 124).swell(76, 80, 120, 70)
    return [harp, cello, horn, low, strings, choir, timp, taiko, ped, trem, bell], bpm, L

def boss2():
    """The Gargoyle: a march for something that weighs as much as a tower."""
    bpm = 100; a, b = ['Gm', 'Gm', 'Eb', 'D', 'Gm', 'Cm', 'Eb', 'D'], ['Cm', 'Gm', 'Ab', 'Eb', 'Cm', 'Gm/Bb', 'D', 'D']; bars = a + b + a; L = len(bars) * 4 * 60 / bpm
    bone, horn, strings, low, ped, organ, choir, timp, taiko, cym, bell = Part(BONE, .2, .75, .4), Part(HORN, -.2, .6, .5), Part(STRINGS, -.15, .55, .35, .008), Part(BASS, 0, .9, .3, .008), Part(ORGAN, 0, .5, .4, low=900), Part(ORGAN, 0, .3, .5, low=6000), Part(CHOIR, 0, .6, .6), Part(TIMP, .1, .9, .4), Part(TAIKO, 0, .95, .4), Part(DRUMS, .2, .35, .5), Part(TUBE, 0, .55, .6)
    for k, ch in enumerate(bars):
        at, sec, r = k * 4, k // 8, bass(ch)
        for e, v in [(0, 104), (1.5, 70), (2, 92), (3, 84), (3.5, 64)]: low.note(at + e, .4, r, v); strings.note(at + e, .35, r + 12, v - 8)
        for e, v in [(0, 112), (2, 96), (3, 70), (3.5, 82)]: taiko.note(at + e, .6, 'D3' if v > 80 else 'A3', v)
        timp.note(at, .8, r, 100).note(at + 1.5, .4, r, 70).note(at + 2, .8, r, 88)
        ped.note(at, 1.9, r, 88).note(at + 2, 1.9, r, 80)
        for e in (1, 3): strings.chord(at + e, .3, near(ch, 'D4'), 84)
        cym.note(at + 1, .3, 37, 62).note(at + 3, .3, 37, 70)
        if k % 4 == 3: [timp.note(at + 2 + e * .25, .25, r, 60 + 6 * e) for e in range(8)]
        if sec: choir.chord(at, 3.9, near(ch, 'D4', 4), 84 if sec == 1 else 98)
        if sec == 2: organ.chord(at, 1.9, near(ch, 'G4', 4), 84).chord(at + 2, 1.9, near(ch, 'G4', 4), 78)
        if k % 8 == 0: cym.note(at, 4, 49, 90); bell.note(at, 4, 'G3', 100)
    m = 'G3:2 D4:2|Eb4:1 D4:1 Bb3:2|Bb3:1.5 C4:.5 Bb3:1 G3:1|A3:2 F#3:2|G3:2 D4:2|Eb4:2 G4:2|G4:1 F4:1 Eb4:1 Bb3:1|D4:4'; n = 'C4:2 Eb4:2|D4:3 Bb3:1|C4:2 Eb4:2|G4:3 Eb4:1|Eb4:1 D4:1 C4:2|Bb3:2 D4:2|A3:2 C4:2|F#4:4'
    for bar in (0, 16): tune(bone, bar, 4, m, 102, .95)
    tune(horn, 16, 4, m, 96, 1, 0); tune(strings, 16, 4, m, 92, 1, 12); tune(horn, 8, 4, n, 98); tune(strings, 8, 4, n, 84, 1, 12); tune(bone, 8, 4, 'C3:4|G3:4|Ab3:4|Eb3:4|C3:4|Bb3:4|A3:4|D3:4', 86)
    return [bone, horn, strings, low, ped, organ, choir, timp, taiko, cym, bell], bpm, L

def boss3():
    """The Crow King: seven quick wingbeats to the bar, never quite where the foot expects them."""
    bpm = 172; a, b, c = ['Em', 'Em', 'C', 'B', 'Em', 'Am', 'F', 'B'], ['Am', 'Em', 'F', 'C', 'Am', 'Em/G', 'B', 'B'], ['G', 'D', 'Em', 'Bm', 'C', 'Am', 'F', 'B']; bars = a + a + b + a + c + b; z = 3.5; L = len(bars) * z * 60 / bpm
    oboe, violin, pizz, low, trem, strings, choir, taiko, clack, harpsi, bell, horn = Part(OBOE, .2, .72, .4, .006), Part(VIOLIN, -.25, 1.05, .4, .006, high=180), Part(PIZZ, -.2, .85, .3, .006), Part(BASS, .1, .85, .3, .006), Part(TREM, .25, .5, .5), Part(STRINGS, 0, .55, .45), Part(CHOIR, 0, .6, .6), Part(TAIKO, 0, .85, .4), Part(DRUMS, -.3, .3, .4), Part(HARPSI, .4, .34, .35), Part(TUBE, -.1, .42, .7), Part(HORN, .15, .55, .5)
    for k, ch in enumerate(bars):
        at, sec, r = k * z, k // 8, bass(ch, 'E2'); t4 = near(ch, 'B3', 4); fifth = [x for x in voices(ch, 'C2', 'C5') if x > r][1]
        for e, n, v in [(0, r, 98), (1, fifth, 80), (2, r, 88), (3, fifth, 70)]: low.note(at + e, .4, n, v)
        for e, i in enumerate([0, 2, 1, 3, 0, 2, 3]): pizz.note(at + e * .5, .3, t4[i], 88 if e in (0, 2, 4) else 64)
        for e, v in [(0, 98), (1, 66), (2, 84), (3, 60)]: taiko.note(at + e, .4, 'D3' if v > 80 else 'A3', v if sec else v - 22)
        for e in range(7): clack.note(at + e * .5, .1, 76 if e in (0, 2, 4) else 77, 62 if e in (0, 2, 4) else 40)
        if sec in (1, 3, 5): harpsi.chord(at, .4, t4[1:], 66).chord(at + 1, .4, t4[1:], 58).chord(at + 2, .4, t4[1:], 62)
        if sec >= 2: trem.chord(at, z + .04, near(ch, 'E5'), 66)
        if sec in (4, 5): choir.chord(at, z + .04, near(ch, 'E4', 4), 84 if sec == 4 else 98)
        if k % 8 == 0: bell.note(at, 4, 'E4', 80)
    ta = 'E5:.5 G5:.5 B5:.5 G5:.5 F#5:.5 E5:1|B5:1 A5:.5 G5:.5 F#5:.5 G5:1|E5:.5 G5:.5 C6:.5 B5:.5 G5:.5 E5:1|D#5:1 F#5:1 B5:1.5|E5:.5 G5:.5 B5:.5 G5:.5 F#5:.5 E5:1|C6:1 B5:.5 A5:.5 E5:.5 A5:1|A5:.5 C6:.5 F6:.5 C6:.5 A5:.5 F5:1|D#6:1 B5:1 F#5:1.5'
    tb = 'C6:2 A5:1.5|B5:2 G5:1.5|A5:2 C6:1.5|G5:2 E5:1.5|A5:2 C6:1.5|B5:2 E6:1.5|D#6:2 F#6:1.5|B5:3.5'; tc = 'B4:2 D5:1.5|A4:2 F#4:1.5|G4:2 B4:1.5|F#4:3.5|G4:2 E4:1.5|A4:2 C5:1.5|C5:2 A4:1.5|B4:3.5'
    for bar in (0, 8, 24): tune(oboe, bar, z, ta, 84, .85)
    for bar in (8, 24): tune(violin, bar, z, ta, 92, .8)
    for bar in (16, 40): tune(violin, bar, z, tb, 96); tune(strings, bar, z, tb, 84, 1.02, -12)
    tune(horn, 32, z, tc, 92); tune(strings, 32, z, tc, 84, 1.02, 12); tune(horn, 40, z, tb, 92, 1, -12)
    return [oboe, violin, pizz, low, trem, strings, choir, taiko, clack, harpsi, bell, horn], bpm, L

def boss4():
    """The Pale Abbess: a chorale. The choir is beautiful, and it is not on your side."""
    bpm = 84; a, b = ['Fm', 'Fm', 'Db', 'C', 'Fm', 'Bbm', 'Gb', 'C'], ['Ab', 'Eb/G', 'Fm', 'Cm', 'Db', 'Ab/C', 'Bbm', 'C']; bars = a + b + a; L = len(bars) * 4 * 60 / bpm
    choir, high, organ, ped, ost, bell, taiko, timp, violin, harp = Part(CHOIR, 0, .8, .65), Part(OOH, .2, .55, .75), Part(ORGAN, 0, .36, .55, low=6000), Part(ORGAN, 0, .5, .45, low=900), Part(CELLO, -.25, .8, .3, .008), Part(TUBE, -.15, .6, .7), Part(TAIKO, 0, .85, .45), Part(TIMP, .15, .75, .45), Part(VIOLIN, .25, .85, .6, high=180), Part(HARP, -.35, .8, .5)
    for k, ch in enumerate(bars):
        at, sec, r = k * 4, k // 8, bass(ch); fifth = [x for x in voices(ch, 'C2', 'C5') if x > r][1]
        for e in range(16): ost.note(at + e * .25, .18, [r, r, fifth, r, r + 12, r, fifth, r][e % 8], (80 if e % 4 == 0 else 58) + 8 * (sec > 0))
        choir.chord(at, 2.02, near(ch, 'D4', 3), 80).chord(at + 2, 2.02, near(ch, 'D4', 3), 74); ped.note(at, 3.95, root(ch, 2), 82)
        if sec: organ.chord(at, 3.95, near(ch, 'F4', 4), 76)
        if sec == 1: [harp.note(at + e * .5, 1.2, near(ch, 'C5', 4)[i], 58) for e, i in enumerate([0, 1, 2, 3, 2, 3, 2, 1])]
        taiko.note(at, .8, 'D3', 92).note(at + .5, .6, 'A3', 58).note(at + 2, .8, 'D3', 78).note(at + 2.5, .6, 'A3', 54)
        if k % 2 == 0: bell.note(at, 4, root(ch.split('/')[0], 4), 84)
        timp.note(at, .8, r, 84)
        if k % 4 == 3: [timp.note(at + 2 + e * .25, .25, r, 50 + 7 * e) for e in range(8)]
    m = 'F4:2 Ab4:2|C5:3 Bb4:1|Ab4:2 F4:2|G4:2 E4:2|F4:2 Ab4:2|Db5:2 Bb4:2|Bb4:2 Gb4:2|G4:2 E4:2'; n = 'C5:3 Eb5:1|Eb5:2 Bb4:2|C5:2 Ab4:2|G4:4|F5:2 Db5:2|C5:2 Eb5:2|Db5:2 Bb4:2|C5:4'
    tune(choir, 0, 4, m, 94); tune(high, 0, 4, m, 70, up=12); tune(choir, 8, 4, n, 98); tune(violin, 8, 4, n, 90, up=12); tune(choir, 16, 4, m, 108); tune(high, 16, 4, m, 92, up=12); tune(organ, 16, 4, m, 92, 1, 12); tune(violin, 16, 4, m, 92, up=12)
    return [choir, high, organ, ped, ost, bell, taiko, timp, violin, harp], bpm, L

def boss5():
    """The Nightmother: a lullaby on a music box. By the end the whole orchestra is rocking the cradle."""
    bpm = 144; a, b, c = ['F#m', 'F#m', 'D', 'C#', 'F#m', 'Bm', 'G', 'C#'], ['A', 'E/G#', 'F#m', 'C#m', 'D', 'A/C#', 'Bm', 'C#'], ['Bm', 'F#m', 'G', 'D', 'Bm', 'F#m/A', 'C#', 'C#']; bars = a + a + b + c + a + b + a; L = len(bars) * 3 * 60 / bpm
    box, cel, violin, strings, pizz, low, choir, ped, taiko, timp, horn, bell = Part(BOX, .25, 1.1, .5), Part(CELESTA, -.3, .7, .5), Part(VIOLIN, -.2, 1.05, .5, high=180), Part(STRINGS, .15, .55, .45), Part(PIZZ, .3, .8, .35), Part(BASS, 0, .85, .35), Part(CHOIR, 0, .68, .65), Part(ORGAN, 0, .45, .45, low=900), Part(TAIKO, 0, .85, .4), Part(TIMP, -.1, .75, .45), Part(HORN, -.15, .55, .5), Part(TUBE, 0, .45, .7)
    for k, ch in enumerate(bars):
        at, sec, r = k * 3, k // 8, bass(ch, 'E2'); mid = near(ch, 'F#3')
        low.note(at, .9, r, 92 if sec else 66)
        for e in (1, 2): pizz.chord(at + e, .4, mid, 72 if sec else 54)
        if sec: taiko.note(at, .6, 'D3', 92).note(at + 1, .4, 'A3', 52).note(at + 2, .4, 'A3', 60)
        if sec > 1: strings.chord(at, 3.04, near(ch, 'B3'), 74); ped.note(at, 2.95, r, 74)
        if sec in (3, 4, 5, 6): choir.chord(at, 3.04, near(ch, 'E4', 4), 82 if sec < 5 else 98); timp.note(at, .8, r, 84)
        if sec == 6: horn.chord(at, 2.8, near(ch, 'A3', 2), 88)
        if k % 8 == 0: bell.note(at, 4, 'F#3', 78)
        if sec and k % 8 == 7: [timp.note(at + 1 + e * .25, .25, r, 56 + 6 * e) for e in range(8)]
    ta = 'F#5:1 C#6:2|D6:1 C#6:1 A5:1|A5:1.5 F#5:.5 D5:1|F5:2 G#5:1|F#5:1 C#6:2|D6:1 B5:1 F#5:1|G5:1 B5:1 D6:1|C#6:3'; tb = 'C#6:2 E6:1|E6:2 B5:1|A5:2 C#6:1|G#5:3|F#5:1 A5:1 D6:1|C#6:2 A5:1|B5:1 D6:1 F#6:1|F6:3'; tc = 'D6:2 B5:1|A5:2 F#5:1|G5:2 B5:1|A5:3|B5:2 D6:1|C#6:2 F#5:1|G#5:2 C#6:1|F6:3'
    for bar in (0, 8, 32, 48): tune(box, bar, 3, ta, 84)
    for bar in (8, 48): tune(cel, bar, 3, ta, 70, up=12)
    for bar in (16, 40): tune(violin, bar, 3, tb, 94)
    tune(violin, 24, 3, tc, 96); tune(violin, 32, 3, ta, 92); tune(violin, 48, 3, ta, 102); tune(strings, 48, 3, ta, 92, 1.02, -12); tune(strings, 40, 3, tb, 86, 1.02, -12)
    return [box, cel, violin, strings, pizz, low, choir, ped, taiko, timp, horn, bell], bpm, L

def start():
    """The doors open: a few seconds as the cards are dealt."""
    org, ped, choir, strings, bell, harp, timp = Part(ORGAN, 0, .36, .5, low=6000), Part(ORGAN, 0, .5, .5, low=900), Part(CHOIR, 0, .6, .65), Part(STRINGS, 0, .5, .5), Part(TUBE, .1, .6, .7), Part(HARP, -.3, .7, .5), Part(TIMP, 0, .8, .5)
    [timp.note(k * .125, .2, 'A2', 40 + 7 * k) for k in range(8)]
    for at, d, ch, c in [(1, 1, 'Bb', 'D4'), (2, 1, 'A', 'C#4'), (3, 3, 'Dm', 'D4')]:
        for x in (org, choir, strings): x.chord(at, d * 1.02, near(ch, c, 4), 92)
        ped.note(at, d, root(ch, 2), 92); timp.note(at, .8, bass(ch), 96)
    strings.line(0, 'D5:.5 A5:.5 Bb5:1 A5:1 D6:3', 92, 1.02); bell.note(3, 3, 'D4', 96)
    for k, n in enumerate(['D3', 'A3', 'D4', 'F4', 'A4', 'D5', 'F5', 'A5']): harp.note(3 + k * .1, 2.5, n, 76)
    return [org, ped, choir, strings, bell, harp, timp], 92, 6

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

STINGS, LAYERS = ('win', 'lose', 'start'), {'game': (), 'game2': (CLOISTER, 80, 3), 'game3': (NOCTURNE, 66, 4)}
LEVEL = {'menu': -18, 'game': -20, 'game2': -20, 'game3': -20}
if __name__ == '__main__':
    want = sys.argv[1:] or ['menu', *LAYERS, 'boss', *(f'boss{k}' for k in range(6)), *STINGS]
    for name in want:
        parts, bpm, L = globals()[name](); x = mix(parts, bpm, L)
        if name in STINGS:
            n = int((L + 1) * SR); x = x[:n]; f = int(2 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
            x *= 10 ** ((-16 - loud(x)) / 20); save(name, soft(x), 72); print(name, f'{L:.2f}s', loud(soft(x))); continue
        x = loop(x, L); g = 10 ** ((LEVEL.get(name, -16.5) - loud(x)) / 20); y = soft(x * g); save(name, y, 72 if name in ('menu', 'game', 'boss') else 64)
        print(name, f'loop {L:.5f}s', 'loudness', loud(y), 'peak', round(np.abs(y).max(), 3), 'seam', round(np.abs(y[int(LEAD * SR)] - y[int(LEAD * SR) - 1]).max(), 4), flush=True)
        if name in LAYERS:
            layer = name.replace('game', 'danger'); parts, bpm, L = danger(*LAYERS[name]); d = loop(mix(parts, bpm, L, seed=7), L); d = d.mean(1, keepdims=True); d = soft(d * 10 ** ((-20 - loud(d)) / 20)); save(layer, d, 48 if name == 'game' else 36)
            print(layer, 'loudness', loud(d), 'both peak', round(np.abs(y + d).max(), 3), flush=True)
