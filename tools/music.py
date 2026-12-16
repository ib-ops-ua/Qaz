"""Compose and synthesise the two background music loops.

Run: python3 tools/music.py
  -> art/music/home.ogg, art/music/play.ogg   (Godot, seamless loops)
  -> art/music/home.mp3, art/music/play.mp3   (HTML build)
  -> art/music/loops.json                     (exact loop lengths)
Everything is written here: chords, melody, plucked strings (Karplus-Strong),
a marimba-like lead, soft bass and brushes. No samples, no outside music,
so the loops belong to the project like the sound effects.
Needs numpy, scipy and ffmpeg (libvorbis, libmp3lame).
"""
import json
import os
import subprocess
import wave
import numpy as np
from scipy.signal import fftconvolve, lfilter

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'art', 'music')
NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6,
        'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
CHORD = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
         'sus': [0, 5, 7], 'add9': [0, 4, 7, 14]}


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def parse_chord(name):
    root = name[:2] if len(name) > 1 and name[1] in '#b' else name[:1]
    return NOTE[root], CHORD[name[len(root):]]


def adsr(n, a, d, s, r_len):
    e = np.zeros(n)
    a, d, r_len = int(a * SR), int(d * SR), int(r_len * SR)
    a = max(1, min(a, n))
    e[:a] = np.linspace(0, 1, a)
    k = min(n, a + d)
    if k > a:
        e[a:k] = np.linspace(1, s, k - a)
    e[k:] = s
    if r_len > 0:
        rr = min(r_len, n)
        e[n - rr:] *= np.linspace(1, 0, rr)
    return e


def pluck(f, dur, bright=0.5, rng=None):
    """Karplus-Strong string: a burst of filtered noise in a damped delay line."""
    n = int(dur * SR)
    period = SR / f
    p = int(period)
    frac = period - p
    burst = rng.uniform(-1, 1, p)
    burst = lfilter([1 - bright], [1, -bright], burst)
    out = np.zeros(n)
    buf = np.concatenate([burst, np.zeros(n)])
    # One-pole averaging with a little decay: the classic string loop.
    decay = 0.996 - 0.0018 * (f / 440)
    for i in range(p, n + p):
        a = buf[i - p]
        b = buf[i - p - 1] if i - p - 1 >= 0 else 0.0
        buf[i] += decay * ((1 - frac) * 0.5 * (a + b) + frac * 0.5 * (b + (buf[i - p - 2] if i - p - 2 >= 0 else 0.0)))
    out[:] = buf[p:n + p]
    return out * adsr(n, 0.002, 0.0, 1.0, 0.03)


_PLUCKS = {}


def pluck_cached(m, up, rng):
    # A handful of strings repeat all song long; synthesise each once.
    key = (m, up)
    if key not in _PLUCKS:
        _PLUCKS[key] = pluck(hz(m), 1.6, 0.45 if up else 0.55, rng)
    return _PLUCKS[key]


def marimba(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * f * t) * np.exp(-t * 4.5)
    over = 0.35 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t * 18)
    click = 0.12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 60)
    return (body + over + click) * adsr(n, 0.003, 0, 1, 0.04)


def bass(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    tri = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))
    x = 0.7 * np.sin(2 * np.pi * f * t) + 0.3 * tri
    return x * adsr(n, 0.01, 0.25, 0.55, 0.08) * np.exp(-t * 1.2)


def kick(rng):
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    f = 110 * np.exp(-t * 18) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 16)


def shaker(rng, length=0.07):
    n = int(length * SR)
    x = rng.uniform(-1, 1, n)
    x = lfilter([1, -1], [1, -0.6], x)  # bright, airy
    t = np.arange(n) / SR
    return x * np.minimum(1, t / 0.008) * np.exp(-t * 55)


def snap(rng):
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    x = rng.uniform(-1, 1, n)
    x = lfilter([1, -1], [1, -0.3], x) * np.exp(-t * 38)
    return x + 0.4 * np.sin(2 * np.pi * 330 * t) * np.exp(-t * 50)


def reverb(n_sec, rng):
    n = int(n_sec * SR)
    t = np.arange(n) / SR
    ir = rng.uniform(-1, 1, n) * np.exp(-t * 4.2)
    ir = lfilter([0.5], [1, -0.5], ir)
    ir[0] = 0
    return ir / np.sqrt(np.sum(ir ** 2))


def scale_notes(key, mode):
    steps = [0, 2, 4, 5, 7, 9, 11]
    return [(key + s) % 12 for s in steps]


def nearest(pc_list, around):
    """Closest midi note to `around` whose pitch class is in pc_list."""
    best = None
    for m in range(around - 7, around + 8):
        if m % 12 in pc_list and (best is None or abs(m - around) < abs(best - around)):
            best = m
    return best


def compose(spec):
    """Writes the melody: four 4-bar phrases, A A' B A'' with cadences."""
    rng = np.random.RandomState(spec['seed'])
    key = NOTE[spec['key']]
    scale = scale_notes(key, 'major')
    chords = spec['chords']
    rhythms = spec['rhythms']   # per-bar rhythm cells in eighths: (start, length)
    centre = 60 + key + 12 if key < 5 else 60 + key
    phrase = []
    cur = centre + 4
    for bar in range(4):
        root, ch = parse_chord(chords[bar])
        tones = [(root + c) % 12 for c in ch]
        cell = rhythms[bar % len(rhythms)]
        notes = []
        for j, (st, ln) in enumerate(cell):
            strong = st % 4 == 0
            pool = tones if strong else scale
            step = rng.choice([-2, -1, 1, 2, 3, -3]) if j else rng.choice([-1, 0, 1])
            cur = nearest(pool, cur + step)
            cur = int(np.clip(cur, centre - 3, centre + 10))
            notes.append((st, ln, cur))
        phrase.append(notes)

    def cadence(ph, bars_chords, land):
        out = [list(b) for b in ph]
        last = out[-1]
        root, ch = parse_chord(bars_chords[3])
        target = nearest([(root + c) % 12 for c in ch] if land is None else [land % 12], last[-1][2])
        st, ln, _ = last[-1]
        last[-1] = (st, max(ln, 4), target)
        return out

    a = cadence(phrase, chords[0:4], None)
    a2 = cadence(phrase, chords[4:8], None)
    # B: same rhythm, melody mirrored around the centre for contrast.
    b = []
    for bar, notes in enumerate(phrase):
        root, ch = parse_chord(chords[8 + bar])
        tones = [(root + c) % 12 for c in ch]
        b.append([(st, ln, int(np.clip(nearest(tones if st % 4 == 0 else scale, 2 * centre + 5 - m), centre - 3, centre + 12))) for st, ln, m in notes])
    a3 = cadence(phrase, chords[12:16], key)
    return a + a2 + b + a3


def render(spec):
    rng = np.random.RandomState(spec['seed'] + 7)
    bpm = spec['bpm']
    beat = 60 / bpm
    eighth = beat / 2
    bars = len(spec['chords'])
    loop = int(round(bars * 4 * beat * SR))
    tail = int(3.0 * SR)
    mix = {k: np.zeros(loop + tail) for k in ('strum', 'lead', 'bass', 'drums')}

    def put(track, start_sec, sig, gain):
        i = int(start_sec * SR)
        j = min(len(mix[track]), i + len(sig))
        mix[track][i:j] += sig[:j - i] * gain

    melody = compose(spec)
    for bar in range(bars):
        t0 = bar * 4 * beat
        root, ch = parse_chord(spec['chords'][bar])
        # Strummed chord: down-up pattern, voiced around G3-E4.
        voicing = sorted(nearest([(root + c) % 12], 57 + k * 4) for k, c in enumerate(ch[:4]))
        for st, vel, up in spec['strum']:
            order = voicing[::-1] if up else voicing
            for k, m in enumerate(order):
                put('strum', t0 + st * eighth + k * 0.012, pluck_cached(m, up, rng), vel * (0.8 if up else 1))
        # Bass: root on 1, fifth or root on 3, a pickup on the last eighth.
        b_root = 36 + root if root < 8 else 24 + root
        put('bass', t0, bass(hz(b_root), beat * 1.9), 1.0)
        put('bass', t0 + 2 * beat, bass(hz(b_root + (7 if bar % 2 else 0)), beat * 1.6), 0.85)
        if bar % 4 == 3:
            put('bass', t0 + 3.5 * beat, bass(hz(b_root + 12), beat * 0.45), 0.6)
        # Drums: soft kick, brush snap and shaker.
        for b4 in range(4):
            if b4 in (0, 2):
                put('drums', t0 + b4 * beat, kick(rng), 0.9 if b4 == 0 else 0.7)
            if b4 in (1, 3) and spec['snap']:
                put('drums', t0 + b4 * beat, snap(rng), 0.25)
        for e8 in range(8):
            put('drums', t0 + e8 * eighth + (0.012 if e8 % 2 else 0), shaker(rng), 0.16 if e8 % 2 else 0.09)
        for st, ln, m in melody[bar]:
            put('lead', t0 + st * eighth, marimba(hz(m), max(0.35, ln * eighth + 0.5)), 0.55)

    ir = reverb(1.6, rng)
    wet = {k: fftconvolve(v, ir)[:len(v)] for k, v in mix.items()}
    out = (0.55 * mix['strum'] + 0.18 * wet['strum'] + 0.75 * mix['lead'] + 0.32 * wet['lead']
           + 0.7 * mix['bass'] + 0.45 * mix['drums'] + 0.08 * wet['drums'])
    # Fold the ringing tail back onto the start so the loop is seamless.
    loop_sig = out[:loop].copy()
    loop_sig[:tail] += out[loop:loop + tail]
    loop_sig = np.tanh(loop_sig / np.max(np.abs(loop_sig)) * 1.2)
    return loop_sig / np.max(np.abs(loop_sig)) * 0.8


SONGS = {
    # Home: unhurried, warm, a little dreamy.
    'home': {
        'seed': 11, 'key': 'F', 'bpm': 88, 'snap': False,
        'chords': ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C', 'F', 'F'],
        'strum': [(0, 0.55, False), (3, 0.3, True), (4, 0.45, False), (6, 0.3, True)],
        'rhythms': [[(0, 2), (2, 1), (3, 1), (4, 3)], [(0, 3), (3, 1), (4, 2), (6, 2)],
                    [(0, 2), (2, 2), (4, 2), (6, 1), (7, 1)], [(0, 4), (5, 3)]],
    },
    # Play: brighter and bouncier, but soft enough to think over.
    'play': {
        'seed': 5, 'key': 'C', 'bpm': 104, 'snap': True,
        'chords': ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'C', 'C'],
        'strum': [(0, 0.5, False), (2, 0.3, True), (3, 0.35, True), (4, 0.45, False), (6, 0.3, True), (7, 0.25, True)],
        'rhythms': [[(0, 1), (1, 1), (2, 2), (4, 1), (5, 1), (6, 2)], [(0, 2), (2, 1), (3, 1), (4, 4)],
                    [(0, 1), (1, 1), (2, 1), (3, 1), (4, 2), (6, 2)], [(0, 3), (3, 1), (4, 4)]],
    },
}


def write_wav(path, x):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


def main():
    os.makedirs(OUT, exist_ok=True)
    loops = {}
    for name, spec in SONGS.items():
        _PLUCKS.clear()
        x = render(spec)
        tmp = os.path.join(OUT, name + '.tmp.wav')
        write_wav(tmp, x)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-c:a', 'libvorbis', '-q:a', '2', os.path.join(OUT, name + '.ogg')], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', '48k', os.path.join(OUT, name + '.mp3')], check=True)
        os.remove(tmp)
        loops[name] = round(len(x) / SR, 4)
        print(name, loops[name], 's')
    with open(os.path.join(OUT, 'loops.json'), 'w') as f:
        json.dump(loops, f)


if __name__ == '__main__':
    main()
