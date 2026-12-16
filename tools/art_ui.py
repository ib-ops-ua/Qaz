"""Procedural UI icons and particles that complement the GPT artwork."""
import math
import numpy as np
from artlib import *

I = 112  # icon canvas


def base_icon(m, base, top, bottom, rim, size=I, bevel=5, shadow=True):
    img = empty(size, size)
    if shadow:
        img = over(img, drop_shadow(m, 0, 4, 3, 0.4))
    img = over(img, solid(dilate(m, 3), rim))
    img = over(img, shade(m, base, top, bottom, bevel=bevel))
    return img


def coin():
    m = mask(I, I, lambda c: circle(c, 56, 56, 46))
    img = base_icon(m, '#ffc928', '#fff3a0', '#d07a00', '#7a3d00', bevel=6)
    inner = mask(I, I, lambda c: circle(c, 56, 56, 34))
    img = over(img, shade(inner, '#f0a810', '#ffd85a', '#ffe680', bevel=4, light=(0.55, 0.75, 0.6)))
    # Hazelnut emboss: the cafe sign "Під ліщиною".
    nut = mask(I, I, lambda c: (c.move_to(56, 34), c.curve_to(74, 36, 78, 60, 72, 72), c.curve_to(66, 82, 46, 82, 40, 72),
                                c.curve_to(34, 60, 38, 36, 56, 34), c.close_path()))
    img = over(img, shade(nut, '#ffe36b', '#fff8c8', '#d38b00', bevel=3))
    cap = mask(I, I, lambda c: (c.move_to(38, 50), c.curve_to(40, 34, 72, 34, 74, 50), c.curve_to(64, 46, 48, 46, 38, 50), c.close_path()))
    img = over(img, solid(cap, '#b8740a', 0.7))
    img = over(img, gloss(m, 40, 30, 20, 9, 0.7, 2))
    return img


def heart_path(c, s, k=0.82):
    o = s * (1 - k) / 2

    def P(x, y):
        return (o + x * s * k, o + y * s * k)
    c.move_to(*P(0.5, 0.95))
    c.curve_to(*P(0.16, 0.72), *P(0.0, 0.50), *P(0.02, 0.30))
    c.curve_to(*P(0.05, 0.08), *P(0.36, -0.02), *P(0.5, 0.20))
    c.curve_to(*P(0.64, -0.02), *P(0.95, 0.08), *P(0.98, 0.30))
    c.curve_to(*P(1.0, 0.50), *P(0.84, 0.72), *P(0.5, 0.95))
    c.close_path()


def life():
    m = mask(I, I, lambda c: heart_path(c, I, 0.86))
    img = base_icon(m, '#ff2d4b', '#ff8c9a', '#a8002a', '#5c0016', bevel=5)
    img = over(img, gloss(m, 36, 34, 12, 8, 0.85, 2))
    return img


def star_icon(size=I):
    k = size / I
    pts = star_pts(56 * k, 61 * k, 47 * k, 22 * k)
    m = np.clip(mask(size, size, lambda c: poly(c, pts)) + stroke_mask(size, size, lambda c: poly(c, pts), 8 * k), 0, 1)
    img = base_icon(m, '#ffc21a', '#fff38a', '#e06a00', '#7a3300', size=size, bevel=5 * k)
    img = over(img, gloss(m, 46 * k, 40 * k, 12 * k, 8 * k, 0.8, 2 * k))
    return img


def gear():
    def g(c):
        n = 8
        pts = []
        for i in range(n * 4):
            a = i * math.pi * 2 / (n * 4)
            r = 46 if (i % 4) in (0, 1) else 36
            pts.append((56 + r * math.cos(a), 56 + r * math.sin(a)))
        poly(c, pts)
    m = mask(I, I, g)
    hole = mask(I, I, lambda c: circle(c, 56, 56, 15))
    m = np.clip(m - hole, 0, 1)
    img = base_icon(m, '#e9eef8', '#ffffff', '#9aa7bf', '#2c3550', bevel=4)
    return img


def lock():
    img = empty(I, I)
    shackle = stroke_mask(I, I, lambda c: (c.move_to(36, 56), c.line_to(36, 40), c.arc(56, 40, 20, math.pi, 0), c.line_to(76, 56)), 11)
    body = mask(I, I, lambda c: rrect(c, 24, 50, 64, 50, 12))
    allm = np.clip(shackle + body, 0, 1)
    img = over(img, drop_shadow(allm, 0, 4, 3, 0.4))
    img = over(img, solid(dilate(allm, 3), '#4a2400'))
    img = over(img, shade(shackle, '#c9d2e0', '#ffffff', '#6b778c', bevel=3))
    img = over(img, shade(body, '#ffc21a', '#fff38a', '#c66a00', bevel=5))
    kh = mask(I, I, lambda c: (circle(c, 56, 70, 7), rrect(c, 53, 72, 6, 14, 2)))
    img = over(img, solid(kh, '#6a3300'))
    return img


def check():
    img = empty(I, I)
    m = stroke_mask(I, I, lambda c: (c.move_to(22, 58), c.line_to(46, 82), c.line_to(92, 30)), 20)
    img = over(img, drop_shadow(m, 0, 4, 3, 0.4))
    img = over(img, solid(dilate(m, 3), '#0b4d17'))
    img = over(img, shade(m, '#3fd14a', '#b8ff7d', '#0f8a25', bevel=4))
    return img


def round_btn(color, top, bottom, rim, glyph):
    img = empty(I, I)
    m = mask(I, I, lambda c: circle(c, 56, 56, 44))
    img = over(img, drop_shadow(m, 0, 4, 3, 0.4))
    img = over(img, solid(dilate(m, 3), rim))
    img = over(img, shade(m, color, top, bottom, bevel=5))
    gm = glyph()
    img = over(img, solid(dilate(gm, 2), rim, 0.6))
    img = over(img, shade(gm, '#ffffff', '#ffffff', '#d8e0f0', bevel=2))
    img = over(img, gloss(m, 42, 30, 22, 9, 0.55, 2))
    return img


def close_btn():
    return round_btn('#ff3b4a', '#ff9aa4', '#b3001e', '#5c0012',
                     lambda: stroke_mask(I, I, lambda c: (c.move_to(38, 38), c.line_to(74, 74), c.move_to(74, 38), c.line_to(38, 74)), 13))


def plus_btn():
    return round_btn('#3fd14a', '#b8ff7d', '#0f8a25', '#0b4d17',
                     lambda: stroke_mask(I, I, lambda c: (c.move_to(56, 32), c.line_to(56, 80), c.move_to(32, 56), c.line_to(80, 56)), 13))


def hand():
    """Cartoon pointing hand for tutorials (index finger points up-left)."""
    img = empty(I, I)
    def path(c):
        c.move_to(40, 14)
        c.curve_to(48, 8, 56, 12, 56, 22)
        c.line_to(56, 50)
        c.curve_to(62, 46, 70, 48, 72, 54)
        c.curve_to(78, 50, 86, 52, 88, 60)
        c.curve_to(96, 58, 102, 64, 100, 74)
        c.line_to(96, 92)
        c.curve_to(92, 104, 82, 108, 70, 108)
        c.line_to(54, 108)
        c.curve_to(44, 108, 38, 102, 32, 92)
        c.line_to(18, 70)
        c.curve_to(14, 62, 22, 56, 30, 62)
        c.line_to(38, 70)
        c.line_to(38, 22)
        c.curve_to(38, 18, 38, 16, 40, 14)
        c.close_path()
    m = mask(I, I, path)
    img = over(img, drop_shadow(m, 2, 5, 3, 0.45))
    img = over(img, solid(dilate(m, 3), '#2a2240'))
    img = over(img, shade(m, '#ffffff', '#ffffff', '#d4dbea', bevel=4))
    for x in (56, 72, 88):
        ln = stroke_mask(I, I, lambda c, x=x: (c.move_to(x, 62), c.line_to(x, 74)), 2)
        img = over(img, solid(ln * m, '#9aa3b8', 0.8))
    return img


# ---------------------------------------------------------------- particles

def particles():
    P = 48
    out = {}
    sp = mask(P, P, lambda c: poly(c, star_pts(24, 24, 22, 5, 4, 0)))
    out['fx_spark'] = to_image(over(solid(blur(sp, 3), '#ffffff', 0.7), solid(sp, '#ffffff')))
    g = blur(mask(P, P, lambda c: circle(c, 24, 24, 12)), 10)
    out['fx_glow'] = to_image(solid(g / max(g.max(), 1e-6), '#ffffff'))
    ring = stroke_mask(P, P, lambda c: circle(c, 24, 24, 19), 4)
    out['fx_ring'] = to_image(solid(blur(ring, 0.8), '#ffffff'))
    chip = mask(P, P, lambda c: poly(c, [(8, 20), (36, 12), (42, 26), (14, 36)]))
    out['fx_chip'] = to_image(over(solid(dilate(chip, 1), '#3d1d06'), shade(chip, '#d9883a', '#f6c07a', '#9a5214', bevel=2)))
    leaf = mask(P, P, lambda c: (c.move_to(6, 40), c.curve_to(10, 10, 34, 4, 42, 6), c.curve_to(40, 30, 22, 42, 6, 40), c.close_path()))
    out['fx_leaf'] = to_image(over(solid(dilate(leaf, 1), '#1f6a18'), shade(leaf, '#4cbf3a', '#9ef07a', '#2a7a20', bevel=2)))
    blob = mask(P, P, lambda c: (circle(c, 22, 26, 14), circle(c, 32, 18, 9), circle(c, 14, 16, 7)))
    out['fx_cream'] = to_image(shade(blob, '#ffb3cc', '#ffe0ec', '#e0608a', bevel=3))
    straw = mask(P, P, lambda c: poly(c, [(10, 10), (40, 18), (16, 40)]))
    out['fx_wicker'] = to_image(over(solid(dilate(straw, 1), '#7a4a12'), shade(straw, '#e0a446', '#ffd58a', '#9a6418', bevel=2)))
    rect = mask(P, P, lambda c: rrect(c, 14, 8, 20, 32, 3))
    out['fx_confetti'] = to_image(shade(rect, '#ffffff', '#ffffff', '#cfd6e6', bevel=2))
    dot = mask(P, P, lambda c: circle(c, 24, 24, 9))
    out['fx_dot'] = to_image(shade(dot, '#ffffff', '#ffffff', '#dfe4f0', bevel=3))
    beam = np.zeros((16, 96), np.float32)
    ys = np.linspace(-1, 1, 16)[:, None]
    beam[:] = np.exp(-(ys ** 2) * 6)
    xs = np.linspace(0, 1, 96)[None, :]
    beam = beam * np.clip(xs * 4, 0, 1)
    out['fx_beam'] = to_image(solid(beam, '#ffffff'))
    return out


def build_ui():
    out = {
        'coin': coin(), 'life': life(), 'star': star_icon(), 'gear': gear(), 'lock': lock(),
        'check': check(), 'close': close_btn(), 'plus': plus_btn(), 'hand': hand(),
    }
    out = {k: to_image(v) for k, v in out.items()}
    out.update(particles())
    out['star_big'] = to_image(star_icon(256))
    return out
