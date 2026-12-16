"""Synthesise the short sound effects shared by both clients.

Run: python3 tools/sfx.py  -> art/sfx/*.wav (22.05 kHz, mono, 16-bit)
Everything is generated from sine, noise and envelopes; no samples.
"""
import os
import wave
import numpy as np

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'art', 'sfx')
rng = np.random.RandomState(42)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(x, a=0.005, r=None):
    n = len(x)
    e = np.ones(n)
    k = max(1, int(a * SR))
    e[:k] = np.linspace(0, 1, k)
    if r is None:
        r = n / SR
    tail = np.exp(-np.arange(n) / (r * SR / 5))
    return x * e * tail


def tone(f0, f1, sec, shape='sine'):
    tt = t(sec)
    f = np.linspace(f0, f1, len(tt))
    ph = 2 * np.pi * np.cumsum(f) / SR
    if shape == 'tri':
        return 2 / np.pi * np.arcsin(np.sin(ph))
    return np.sin(ph)


def noise(sec):
    return rng.uniform(-1, 1, int(SR * sec))


def lowpass(x, k):
    kern = np.ones(k) / k
    return np.convolve(x, kern, mode='same')


def bandpass(x, lo, hi):
    return lowpass(x, lo) - lowpass(x, hi)


def mix(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[:len(p)] += p
    return out


def at(x, sec):
    return np.concatenate([np.zeros(int(sec * SR)), x])


def save(name, x, gain=0.8):
    x = np.asarray(x, np.float64)
    peak = np.max(np.abs(x)) or 1
    x = np.clip(x / peak * gain, -1, 1)
    fade = min(len(x), 200)
    x[-fade:] *= np.linspace(1, 0, fade)
    data = (x * 32767).astype('<i2').tobytes()
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)


def main():
    os.makedirs(OUT, exist_ok=True)
    save('swap', env(bandpass(noise(0.16), 3, 18) * np.linspace(0.3, 1, int(0.16 * SR)), 0.02, 0.12), 0.45)
    save('bad', mix(env(tone(330, 250, 0.12, 'tri'), 0.005, 0.1), at(env(tone(260, 200, 0.14, 'tri'), 0.005, 0.12), 0.09)), 0.4)
    save('pop', mix(env(tone(520, 980, 0.11), 0.003, 0.09), 0.3 * env(tone(1040, 1900, 0.06), 0.002, 0.05)), 0.6)
    save('make', mix(*[at(env(tone(f, f * 1.01, 0.22), 0.004, 0.2) * 0.6, i * 0.05) for i, f in enumerate((784, 988, 1175, 1568))]), 0.6)
    save('line', mix(env(bandpass(noise(0.45), 2, 9), 0.01, 0.4) * np.linspace(1, 0.3, int(0.45 * SR)),
                     0.4 * env(tone(600, 1800, 0.35), 0.01, 0.3)), 0.6)
    save('blast', mix(env(tone(120, 40, 0.5), 0.002, 0.45), 0.8 * env(lowpass(noise(0.45), 6), 0.002, 0.3)), 0.9)
    # Mixer: a small motor that spins up, with a creamy swish on top.
    tt = t(0.75)
    f = np.linspace(95, 185, len(tt))
    ph = 2 * np.pi * np.cumsum(f) / SR
    motor = sum(np.sin(k * ph) / k for k in range(1, 7)) * (0.65 + 0.35 * np.sin(2 * np.pi * 26 * tt))
    swish = bandpass(noise(0.75), 3, 14) * np.sin(np.pi * tt / 0.75)
    save('mix', env(motor * 0.55 + swish * 0.6, 0.05, 0.7), 0.7)
    save('plane', mix(env(tone(700, 1400, 0.35), 0.03, 0.35) * 0.5, 0.25 * env(bandpass(noise(0.35), 2, 6), 0.05, 0.3)), 0.5)
    save('jelly', mix(*[at(env(tone(f, f, 0.35), 0.005, 0.3) * 0.5, i * 0.06) for i, f in enumerate((523, 659, 784, 1047, 1319, 1568))]), 0.6)
    save('basket', mix(env(bandpass(noise(0.18), 2, 7), 0.001, 0.12), 0.5 * env(tone(180, 120, 0.12, 'tri'), 0.001, 0.1)), 0.7)
    save('cream', env(tone(300, 140, 0.18), 0.003, 0.15) * (1 + 0.3 * np.sin(2 * np.pi * 30 * t(0.18))), 0.5)
    save('jar', mix(env(tone(1568, 1568, 0.5), 0.002, 0.45) * 0.6, at(env(tone(2093, 2093, 0.45), 0.002, 0.4) * 0.4, 0.08)), 0.6)
    save('goal', env(tone(1320, 1760, 0.07), 0.002, 0.06), 0.35)
    save('coin', mix(env(tone(1976, 1976, 0.25), 0.002, 0.2), at(env(tone(2637, 2637, 0.3), 0.002, 0.25), 0.06)), 0.5)
    save('click', env(tone(900, 600, 0.05, 'tri'), 0.001, 0.04), 0.4)
    win = [at(env(tone(f, f, 0.5, 'tri'), 0.005, 0.45) * 0.55, i * 0.12) for i, f in enumerate((523, 659, 784, 1047))]
    win.append(at(mix(*[env(tone(f, f, 0.9), 0.01, 0.8) * 0.35 for f in (523, 659, 784, 1047)]), 0.5))
    save('win', mix(*win), 0.7)
    save('lose', mix(*[at(env(tone(f, f * 0.97, 0.4, 'tri'), 0.005, 0.35) * 0.5, i * 0.18) for i, f in enumerate((523, 440, 349))]), 0.55)
    save('star', mix(*[at(env(tone(f, f, 0.3), 0.003, 0.25) * 0.5, i * 0.04) for i, f in enumerate((1047, 1319, 1568, 2093))]), 0.55)
    save('build', mix(env(lowpass(noise(0.3), 10), 0.005, 0.2), *[at(env(tone(f, f, 0.4), 0.004, 0.35) * 0.5, 0.15 + i * 0.07) for i, f in enumerate((659, 784, 988, 1319))]), 0.6)
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print('sfx bytes', total)


if __name__ == '__main__':
    main()
