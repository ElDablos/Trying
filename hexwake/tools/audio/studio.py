"""A tiny studio: notes in, a finished recording out. Instruments are FluidR3 GM (MIT, Frank Wen), played by fluidsynth."""
import os, struct, subprocess, tempfile, re
from concurrent.futures import ThreadPoolExecutor
import numpy as np, warnings; warnings.filterwarnings('ignore', message='Chunk')
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile

SR = 48000
FONT = os.environ.get('SOUNDFONT', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
OUT = os.path.join(os.path.dirname(__file__), '../../src/main/assets/game/sound')
PIANO, ORGAN, REED, CHOIR, OOH, STRINGS, SLOW, TREM, PIZZ, VIOLIN, CELLO, BASS, HARP, TIMP, TUBE, BOX, CELESTA, HARPSI, HORN, BONE, BRASS, OBOE, TAIKO = \
    0, 19, 20, 52, 53, 48, 49, 44, 45, 40, 42, 43, 46, 47, 14, 10, 8, 6, 60, 57, 61, 68, 116
DRUMS = -1

def p(name):   # 'C#5' -> 73
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', name)
    return 12 * (int(m[3]) + 1) + {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[m[1]] + {'': 0, '#': 1, 'b': -1}[m[2]]

class Part:
    """One player: an instrument, a seat (pan -1..1), a level, and how far back in the church it stands (wet 0..1)."""
    def __init__(self, prog, pan=0, gain=1, wet=.35, loose=.012, low=None, high=None):
        self.prog, self.pan, self.gain, self.wet, self.loose, self.low, self.high = prog, pan, gain, wet, loose, low, high
        self.notes, self.swells = [], []
    def note(self, at, dur, pitch, vel=80):
        self.notes.append((at, dur, p(pitch) if isinstance(pitch, str) else pitch, vel)); return self
    def chord(self, at, dur, pitches, vel=80, roll=0):
        for i, x in enumerate(pitches): self.note(at + i * roll, dur - i * roll, x, vel)
        return self
    def line(self, at, text, vel=80, legato=1.0, up=0):   # 'D5:1 A5:2 -:1'
        for w in text.split():
            n, d = w.split(':'); d = float(d)
            if n != '-': self.note(at, d * legato, p(n) + up, vel)
            at += d
        return at
    def swell(self, at, to, a, b):   # loudness from a to b (0..127) between two beats
        self.swells.append((at, to, a, b)); return self

def vlq(n):
    out = [n & 127]
    while n := n >> 7: out.append(n & 127 | 128)
    return bytes(reversed(out))

def midi(part, bpm, rng):
    ch, ev = 9 if part.prog == DRUMS else 0, []
    if ch == 0: ev.append((0, 0, bytes([0xC0, part.prog])))
    tick = lambda beat: max(0, int(round(beat * 480)))
    for at, dur, pitch, vel in part.notes:
        off = rng.normal(0, part.loose) * bpm / 60 if part.loose else 0
        v = int(np.clip(vel + rng.normal(0, 3), 8, 127))
        ev += [(tick(at + off), 2, bytes([0x90 | ch, pitch, v])), (tick(at + off + max(.05, dur)), 1, bytes([0x80 | ch, pitch, 0]))]
    for at, to, a, b in part.swells:
        for k in range(17): ev.append((tick(at + (to - at) * k / 16), 0, bytes([0xB0 | ch, 11, int(a + (b - a) * k / 16)])))
    ev.sort(key=lambda e: (e[0], e[1]))
    data, now = b'\x00\xff\x51\x03' + struct.pack('>I', int(6e7 / bpm))[1:], 0
    for t, _, msg in ev: data += vlq(t - now) + msg; now = t
    data += b'\x60\xff\x2f\x00'
    return b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(data)) + data

def play(part, bpm, seconds, seed):
    """The dry recording of one part, as (samples, 2)."""
    with tempfile.TemporaryDirectory() as d:
        open(d + '/a.mid', 'wb').write(midi(part, bpm, np.random.default_rng(seed)))
        subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.7', '-r', str(SR), '-O', 'float', '-T', 'wav', '-F', d + '/a.wav', FONT, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x = wavfile.read(d + '/a.wav')[1].astype(np.float64)
    n = int(seconds * SR); x = x[:n]; x = np.vstack([x, np.zeros((n - len(x), 2))])
    if part.low: x = sosfilt(butter(2, part.low, 'low', fs=SR, output='sos'), x, axis=0)
    if part.high: x = sosfilt(butter(2, part.high, 'high', fs=SR, output='sos'), x, axis=0)
    a = (part.pan + 1) * np.pi / 4
    mid, side = x.mean(1), (x[:, 0] - x[:, 1]) / 2
    return np.stack([mid * np.cos(a) + side * .5, mid * np.sin(a) - side * .5], 1) * 1.414 * part.gain

def church(t60=4.2, seed=5):
    """The room: a stone nave, built from noise that dies away faster the higher it is."""
    rng, n = np.random.default_rng(seed), int(SR * t60 * 1.1); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    edges = [60, 250, 700, 1800, 4500, 11000]
    for i, (lo, hi) in enumerate(zip(edges, edges[1:])):
        band = sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), rng.normal(size=(n, 2)), axis=0)
        ir += band * np.exp(-6.9 * t / (t60 * [1, 1, .85, .6, .32][i]))[:, None] * [.8, 1, .9, .55, .3][i]
    ir *= np.minimum(1, t / .035)[:, None]
    ir = np.vstack([np.zeros((int(.028 * SR), 2)), ir])
    return ir / np.sqrt((ir ** 2).sum() / 2)
NAVE = church()

def room(dry, ir=NAVE): return np.stack([fftconvolve(dry[:, c], ir[:, c]) for c in (0, 1)], 1)

def mix(parts, bpm, seconds, tail=6, seed=1):
    jobs = [pt for pt in parts if pt.notes]
    with ThreadPoolExecutor(4) as pool: dry = list(pool.map(lambda a: play(a[1], bpm, seconds + tail, seed * 100 + a[0]), enumerate(jobs)))
    n = len(dry[0]); wet = room(sum(d * pt.wet for d, pt in zip(dry, jobs)))[:n]
    return sum(d * (1 - .45 * pt.wet) for d, pt in zip(dry, jobs)) + wet * .9

def soft(x, ceiling=.89):   # round off peaks instead of clipping them
    k = ceiling; y = np.abs(x); return np.where(y < k * .7, x, np.sign(x) * (k * .7 + k * .3 * np.tanh((y - k * .7) / (k * .3))))

def loud(x):   # integrated loudness, from ffmpeg
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, SR, x.astype(np.float32))
        r = subprocess.run(['ffmpeg', '-nostats', '-i', f.name, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])

def save(name, x, rate):
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, SR, x.astype(np.float32))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-c:a', 'libopus', '-b:a', f'{rate}k', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', f'{OUT}/{name}.ogg'], check=True)

LEAD = .5   # every loop file has this much of its end before the start, and of its start after the end, so the codec never meets an edge
def loop(x, seconds):
    n = int(round(seconds * SR)); y = x[:n].copy(); extra = x[n:]; y[:len(extra)] += extra[:n]
    k = int(LEAD * SR); return np.vstack([y[-k:], y, y[:k]])
