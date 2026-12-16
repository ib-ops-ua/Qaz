"""Procedural stand-ins for the new obstacles, events and shop icons.

Every picture here has a name the GPT sheets can replace later: when
art/source/gpt_sheet_a.webp / gpt_sheet_b.webp / gpt_faces.webp exist,
tools/art.py cuts them and those tiles win over these drawings.
"""
import math
import numpy as np
from artlib import *

T = 176   # board tile canvas
I = 112   # icon canvas


def _icon(m, base, top, bottom, rim, size, bevel=5):
    img = empty(size, size)
    img = over(img, drop_shadow(m, 0, max(2, size // 28), 3, 0.4))
    img = over(img, solid(dilate(m, max(2, size // 40)), rim))
    img = over(img, shade(m, base, top, bottom, bevel=bevel))
    return img


# ---------------------------------------------------------------- obstacles

def caramel(layers):
    """Amber glaze over a cell; see-through in the middle so the fruit shows."""
    img = empty(T, T)
    outer = mask(T, T, lambda c: rrect(c, 6, 6, T - 12, T - 12, 30))
    inner = mask(T, T, lambda c: rrect(c, 30, 30, T - 60, T - 60, 22))
    shell = np.clip(outer - inner * (0.55 if layers == 1 else 0.3), 0, 1)
    col = ('#f6b545', '#ffe3a0', '#c97412') if layers == 1 else ('#d88a1c', '#ffc86a', '#8f4a06')
    lit = shade(outer, *col, bevel=10)
    lit[..., 3] = shell * (0.62 if layers == 1 else 0.82)
    img = over(img, lit)
    img = over(img, solid(np.clip(outer - erode(outer, 4), 0, 1), '#7a3d06', 0.75))
    img = over(img, gloss(outer, 56, 40, 40, 14, 0.7, 4))
    # drips along the top edge
    for x, ln in ((48, 26), (96, 40), (132, 20)) if layers == 2 else ((70, 22), (120, 30)):
        d = mask(T, T, lambda c, x=x, ln=ln: (rrect(c, x - 7, 8, 14, ln, 7), circle(c, x, 8 + ln, 8)))
        img = over(img, shade(d, col[0], col[1], col[2], bevel=3))
    return img


def shell(hp):
    """Hazelnut-shell crate: three stages of cracking."""
    img = empty(T, T)
    m = mask(T, T, lambda c: rrect(c, 10, 14, T - 20, T - 24, 34))
    img = over(img, drop_shadow(m, 0, 6, 4, 0.45))
    img = over(img, solid(dilate(m, 4), '#3e1c06'))
    img = over(img, shade(m, '#a8622a', '#e0a05e', '#6b3510', bevel=12))
    # Wood-like grain of the shell.
    for k in range(6):
        y = 34 + k * 22
        g = stroke_mask(T, T, lambda c, y=y: (c.move_to(22, y), c.curve_to(60, y - 8, 116, y + 8, 154, y - 2)), 3)
        img = over(img, solid(g * m, '#6b3510', 0.45))
    cap = mask(T, T, lambda c: (c.move_to(30, 46), c.curve_to(40, 14, 136, 14, 146, 46), c.curve_to(112, 36, 64, 36, 30, 46), c.close_path()))
    img = over(img, shade(cap, '#c98a4a', '#f2c890', '#8a4a18', bevel=4))
    img = over(img, gloss(m, 62, 40, 34, 12, 0.45, 4))
    cracks = {3: [], 2: [[(88, 48), (78, 84), (96, 104), (84, 140)]],
              1: [[(88, 48), (78, 84), (96, 104), (84, 140)], [(30, 92), (64, 98), (78, 84)], [(150, 74), (116, 90), (96, 104), (132, 140)]]}[hp]
    for pts in cracks:
        cm = stroke_mask(T, T, lambda c, pts=pts: poly(c, pts) if False else (c.move_to(*pts[0]), [c.line_to(*p) for p in pts[1:]]), 6)
        img = over(img, solid(cm * m, '#2a1004', 0.9))
        hi = stroke_mask(T, T, lambda c, pts=pts: (c.move_to(pts[0][0] + 3, pts[0][1] + 2), [c.line_to(p[0] + 3, p[1] + 2) for p in pts[1:]]), 2)
        img = over(img, solid(hi * m, '#f6c891', 0.6))
    return img


def honey():
    """Square honey puddle with a honeycomb pattern."""
    img = empty(T, T)
    m = mask(T, T, lambda c: rrect(c, 2, 2, T - 4, T - 4, 26))
    lit = shade(m, '#f5a91c', '#ffd66b', '#c27006', bevel=8)
    lit[..., 3] = m * 0.92
    img = over(img, lit)
    r = 17
    comb = np.zeros((T, T), np.float32)
    for row in range(-1, 8):
        for col in range(-1, 8):
            cx = col * r * 1.75 + (row % 2) * r * 0.875 + 8
            cy = row * r * 1.5 + 8
            hexm = stroke_mask(T, T, lambda c, cx=cx, cy=cy: poly(c, [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in [math.pi / 6 + k * math.pi / 3 for k in range(6)]]), 2.4)
            comb = np.maximum(comb, hexm)
    img = over(img, solid(comb * m, '#a85a04', 0.45))
    img = over(img, gloss(m, 60, 44, 46, 18, 0.55, 5))
    return img


def samovar(hot):
    img = empty(T, T)
    body = mask(T, T, lambda c: (ellipse(c, 88, 104, 54, 50), rrect(c, 58, 40, 60, 40, 14)))
    lid = mask(T, T, lambda c: (ellipse(c, 88, 38, 30, 10), circle(c, 88, 24, 9)))
    base = mask(T, T, lambda c: (c.move_to(52, 150), c.line_to(124, 150), c.line_to(140, 166), c.line_to(36, 166), c.close_path()))
    spout = mask(T, T, lambda c: (c.move_to(130, 108), c.line_to(160, 98), c.line_to(164, 108), c.line_to(136, 122), c.close_path()))
    handles = stroke_mask(T, T, lambda c: (c.move_to(36, 86), c.curve_to(14, 86, 14, 110, 36, 112), c.move_to(140, 72), c.curve_to(158, 70, 160, 90, 142, 92)), 7)
    allm = np.clip(body + lid + base + spout + handles, 0, 1)
    img = over(img, drop_shadow(allm, 0, 6, 4, 0.45))
    img = over(img, solid(dilate(allm, 4), '#4a1a04'))
    cop = ('#e07a32', '#ffc08a', '#8a3a0c') if not hot else ('#ff8a3a', '#ffe0a0', '#b34a10')
    img = over(img, shade(handles, '#5a2a0a', '#a0602a', '#3a1404', bevel=3))
    img = over(img, shade(base, *cop, bevel=4))
    img = over(img, shade(spout, *cop, bevel=3))
    img = over(img, shade(body, *cop, bevel=12))
    img = over(img, shade(lid, '#f0c040', '#fff0a0', '#a06a08', bevel=4))
    band = mask(T, T, lambda c: rrect(c, 40, 100, 96, 10, 5))
    img = over(img, shade(band * body, '#f0c040', '#fff0a0', '#a06a08', bevel=2))
    img = over(img, gloss(body, 66, 70, 18, 26, 0.6, 4))
    if hot:
        steam = blur(mask(T, T, lambda c: (circle(c, 150, 78, 10), circle(c, 160, 60, 13), circle(c, 150, 38, 15))), 4)
        img = over(img, solid(steam, '#ffffff', 0.85))
        glow = blur(body, 12)
        img = over(solid(glow, '#ffd060', 0.6), img)
    return img


def tint(im, color, amount=0.6):
    """Recolour an existing tile toward a colour (golden jelly from rainbow jelly)."""
    a = from_image(im)
    lum = (a[..., 0] * 0.3 + a[..., 1] * 0.55 + a[..., 2] * 0.15)[..., None]
    c = hexc(color)
    gold = np.clip(lum * c * 1.35 + (lum ** 3) * 0.6, 0, 1)
    a[..., :3] = a[..., :3] * (1 - amount) + gold * amount
    return to_image(a)


# ---------------------------------------------------------------- icons

def kettle(level):
    img = empty(I, I)
    body = mask(I, I, lambda c: (ellipse(c, 54, 70, 34, 28), rrect(c, 32, 46, 44, 18, 8)))
    spout = mask(I, I, lambda c: (c.move_to(84, 64), c.line_to(104, 48), c.line_to(106, 56), c.line_to(88, 76), c.close_path()))
    handle = stroke_mask(I, I, lambda c: (c.move_to(30, 46), c.curve_to(30, 20, 78, 20, 78, 46)), 7)
    allm = np.clip(body + spout + handle, 0, 1)
    col = [('#ff6a3a', '#ffb08a', '#a82a0a'), ('#ff5222', '#ffa070', '#9a1a04'), ('#ff3a10', '#ff9050', '#8a0a00')][level - 1]
    if level >= 2:
        fl = blur(mask(I, I, lambda c: (c.move_to(54, 108), c.curve_to(20, 104, 26, 84, 40, 90), c.curve_to(36, 76, 54, 80, 54, 92),
                                        c.curve_to(60, 74, 80, 80, 70, 92), c.curve_to(86, 86, 92, 104, 54, 108))), 1)
        img = over(img, shade(fl, '#ffb020', '#fff070', '#ff4a00', bevel=3))
    img = over(img, drop_shadow(allm, 0, 3, 3, 0.4))
    img = over(img, solid(dilate(allm, 3), '#4a0a00'))
    img = over(img, shade(handle, '#3a3a48', '#8a8a9a', '#1a1a24', bevel=2))
    img = over(img, shade(spout, *col, bevel=3))
    img = over(img, shade(body, *col, bevel=7))
    img = over(img, gloss(body, 44, 56, 12, 10, 0.7, 2))
    if level == 3:
        for (x, y) in ((16, 30), (96, 22), (100, 86)):
            img = over(img, solid(mask(I, I, lambda c, x=x, y=y: poly(c, star_pts(x, y, 9, 3, 4, 0))), '#fff6a0'))
    return img


def acorn_bank(full):
    img = empty(I, I)
    nut = mask(I, I, lambda c: (ellipse(c, 56, 68, 36, 34)))
    cap = mask(I, I, lambda c: (c.move_to(16, 56), c.curve_to(18, 18, 94, 18, 96, 56), c.curve_to(76, 48, 36, 48, 16, 56), c.close_path(), rrect(c, 52, 10, 8, 16, 3)))
    img = over(img, drop_shadow(np.clip(nut + cap, 0, 1), 0, 3, 3, 0.4))
    img = over(img, solid(dilate(np.clip(nut + cap, 0, 1), 3), '#3a1804'))
    img = over(img, shade(nut, '#d98a3a', '#ffcf8a', '#8a4210', bevel=7))
    img = over(img, shade(cap, '#7a4a20', '#b0804a', '#3e2008', bevel=4))
    slot = mask(I, I, lambda c: rrect(c, 40, 40, 32, 6, 3))
    img = over(img, solid(slot, '#2a1004'))
    img = over(img, gloss(nut, 42, 58, 12, 9, 0.7, 2))
    if full:
        for (x, y) in ((22, 96), (40, 102), (88, 98), (72, 104)):
            cm = mask(I, I, lambda c, x=x, y=y: ellipse(c, x, y, 11, 7))
            img = over(img, shade(cm, '#ffc928', '#fff3a0', '#d07a00', bevel=2))
    return img


def chest(opened):
    img = empty(I, I)
    box = mask(I, I, lambda c: rrect(c, 14, 50, 84, 48, 8))
    lid = mask(I, I, lambda c: (rrect(c, 14, 26, 84, 30, 14)) if not opened else rrect(c, 18, 10, 76, 22, 10))
    allm = np.clip(box + lid, 0, 1)
    if opened:
        g = blur(mask(I, I, lambda c: ellipse(c, 56, 50, 40, 20)), 8)
        img = over(img, solid(g, '#fff2a0', 0.9))
    img = over(img, drop_shadow(allm, 0, 3, 3, 0.4))
    img = over(img, solid(dilate(allm, 3), '#3a1804'))
    img = over(img, shade(box, '#b5652a', '#e8a060', '#6b3510', bevel=5))
    img = over(img, shade(lid, '#c87232', '#f0b070', '#7a3a10', bevel=5))
    for x in (28, 80):
        st = mask(I, I, lambda c, x=x: rrect(c, x - 4, 26 if not opened else 50, 8, 72 if not opened else 48, 3))
        img = over(img, shade(st, '#f0c040', '#fff0a0', '#a06a08', bevel=2))
    star = mask(I, I, lambda c: poly(c, star_pts(56, 62, 14, 6)))
    img = over(img, shade(star, '#ffc21a', '#fff38a', '#e06a00', bevel=2))
    return img


def calendar():
    img = empty(I, I)
    page = mask(I, I, lambda c: rrect(c, 16, 22, 80, 78, 12))
    top = mask(I, I, lambda c: rrect(c, 16, 22, 80, 24, 12))
    img = _icon(page, '#ffffff', '#ffffff', '#d8dfee', '#2c3550', I)
    img = over(img, shade(top * page, '#ff4a5e', '#ff9aa4', '#b3001e', bevel=3))
    for x in (36, 76):
        img = over(img, shade(mask(I, I, lambda c, x=x: rrect(c, x - 4, 12, 8, 20, 4)), '#8a94a8', '#ffffff', '#4a5468', bevel=2))
    bow = mask(I, I, lambda c: (ellipse(c, 46, 72, 12, 9), ellipse(c, 66, 72, 12, 9), circle(c, 56, 74, 6)))
    img = over(img, shade(bow, '#3fb0ff', '#a8e0ff', '#0a5ab3', bevel=2))
    return img


def gift():
    img = empty(I, I)
    box = mask(I, I, lambda c: rrect(c, 18, 48, 76, 52, 8))
    lid = mask(I, I, lambda c: rrect(c, 12, 36, 88, 18, 6))
    img = _icon(np.clip(box + lid, 0, 1), '#3fd14a', '#b8ff7d', '#0f8a25', '#0b4d17', I)
    rib = mask(I, I, lambda c: rrect(c, 50, 36, 12, 64, 3))
    img = over(img, shade(rib, '#ff3b4a', '#ff9aa4', '#b3001e', bevel=2))
    bow = mask(I, I, lambda c: (ellipse(c, 42, 28, 14, 10), ellipse(c, 70, 28, 14, 10)))
    img = over(img, shade(bow, '#ff3b4a', '#ff9aa4', '#b3001e', bevel=3))
    return img


def flag():
    img = empty(I, I)
    pole = mask(I, I, lambda c: rrect(c, 22, 12, 8, 92, 4))
    cloth = mask(I, I, lambda c: (c.move_to(30, 16), c.curve_to(56, 8, 70, 26, 96, 18), c.line_to(96, 60), c.curve_to(70, 68, 56, 50, 30, 58), c.close_path()))
    img = _icon(np.clip(pole + cloth, 0, 1), '#ffffff', '#ffffff', '#cfd6e6', '#2c3550', I)
    # chequered cloth
    chk = np.zeros((I, I), np.float32)
    for yy in range(0, 4):
        for xx in range(0, 6):
            if (xx + yy) % 2 == 0:
                chk = np.maximum(chk, mask(I, I, lambda c, xx=xx, yy=yy: c.rectangle(30 + xx * 11, 14 + yy * 11, 11, 11)))
    img = over(img, solid(chk * cloth, '#2c3550', 0.9))
    img = over(img, shade(pole, '#c9d2e0', '#ffffff', '#6b778c', bevel=2))
    return img


def cup(place):
    col = [('#ffc21a', '#fff38a', '#c66a00'), ('#d0d8e6', '#ffffff', '#7a8498'), ('#d98a4a', '#ffc08a', '#7a3a10')][place - 1]
    m = mask(I, I, lambda c: (c.move_to(30, 18), c.line_to(82, 18), c.curve_to(82, 58, 68, 70, 56, 70), c.curve_to(44, 70, 30, 58, 30, 18), c.close_path(),
                              rrect(c, 50, 68, 12, 16, 3), rrect(c, 34, 84, 44, 14, 5)))
    ears = stroke_mask(I, I, lambda c: (c.move_to(32, 28), c.curve_to(10, 28, 14, 54, 36, 52), c.move_to(80, 28), c.curve_to(102, 28, 98, 54, 76, 52)), 6)
    img = _icon(np.clip(m + ears, 0, 1), *col, '#3a2a04', I)
    img = over(img, gloss(m, 46, 34, 8, 14, 0.7, 2))
    return img


def coins(n):
    img = empty(I, I)
    spots = [[(56, 64)], [(40, 70), (66, 62)], [(32, 76), (56, 62), (78, 76), (56, 84)],
             [(24, 82), (44, 68), (64, 80), (86, 66), (40, 92), (72, 94), (56, 52)]][n - 1]
    r = [30, 26, 22, 18][n - 1]
    for (x, y) in spots:
        m = mask(I, I, lambda c, x=x, y=y: circle(c, x, y, r))
        img = over(img, drop_shadow(m, 0, 2, 2, 0.35))
        img = over(img, solid(dilate(m, 2), '#7a3d00'))
        img = over(img, shade(m, '#ffc928', '#fff3a0', '#d07a00', bevel=4))
        img = over(img, shade(mask(I, I, lambda c, x=x, y=y: circle(c, x, y, r * 0.66)), '#f0a810', '#ffd85a', '#ffe680', bevel=2, light=(0.55, 0.75, 0.6)))
    return img


def infinite_life():
    from art_ui import heart_path
    m = mask(I, I, lambda c: heart_path(c, I, 0.86))
    img = _icon(m, '#ff2d4b', '#ff8c9a', '#a8002a', '#5c0016', I)
    inf = stroke_mask(I, I, lambda c: (c.move_to(56, 54), c.curve_to(44, 36, 26, 46, 34, 60), c.curve_to(42, 72, 56, 62, 56, 54),
                                       c.curve_to(68, 36, 86, 46, 78, 60), c.curve_to(70, 72, 56, 62, 56, 54)), 7)
    img = over(img, shade(inf, '#ffffff', '#ffffff', '#ffd0d8', bevel=2))
    return img


def pepper(super_hard):
    img = empty(I, I)
    body = mask(I, I, lambda c: (c.move_to(30, 34), c.curve_to(56, 26, 92, 40, 90, 70), c.curve_to(88, 98, 60, 104, 40, 96),
                                 c.curve_to(56, 88, 66, 70, 52, 56), c.curve_to(44, 48, 32, 48, 30, 34), c.close_path()))
    stem = mask(I, I, lambda c: (rrect(c, 22, 18, 18, 22, 6)))
    if super_hard:
        fl = blur(mask(I, I, lambda c: (c.move_to(56, 2), c.curve_to(80, 20, 104, 30, 100, 60), c.curve_to(96, 30, 74, 30, 66, 20), c.close_path(),
                                        c.move_to(12, 60), c.curve_to(6, 40, 20, 26, 34, 24), c.curve_to(24, 36, 22, 48, 12, 60), c.close_path())), 1)
        img = over(img, shade(fl, '#ffb020', '#fff070', '#ff4a00', bevel=2))
    col = ('#9a3cff', '#d6a8ff', '#4a0a9a') if not super_hard else ('#ff2d2d', '#ff9a8a', '#8a0000')
    img = over(img, drop_shadow(body, 0, 3, 3, 0.4))
    img = over(img, solid(dilate(np.clip(body + stem, 0, 1), 3), '#2a0a24'))
    img = over(img, shade(stem, '#3fd14a', '#b8ff7d', '#0f8a25', bevel=2))
    img = over(img, shade(body, *col, bevel=6))
    img = over(img, gloss(body, 66, 50, 12, 7, 0.75, 2))
    return img


def clock():
    m = mask(I, I, lambda c: circle(c, 56, 58, 42))
    img = _icon(m, '#ffffff', '#ffffff', '#d8dfee', '#2c3550', I)
    hands = stroke_mask(I, I, lambda c: (c.move_to(56, 58), c.line_to(56, 30), c.move_to(56, 58), c.line_to(76, 66)), 7)
    img = over(img, solid(hands, '#2c3550'))
    ring = stroke_mask(I, I, lambda c: circle(c, 56, 58, 42), 7)
    img = over(img, shade(ring, '#3fb0ff', '#a8e0ff', '#0a5ab3', bevel=2))
    return img


def no_ads():
    m = mask(I, I, lambda c: circle(c, 56, 56, 44))
    img = _icon(m, '#ffffff', '#ffffff', '#d8dfee', '#5c0012', I)
    tv = mask(I, I, lambda c: rrect(c, 32, 38, 48, 34, 6))
    img = over(img, shade(tv, '#4a5468', '#8a94a8', '#2c3550', bevel=2))
    bar = stroke_mask(I, I, lambda c: (circle(c, 56, 56, 38), c.move_to(28, 28), c.line_to(84, 84)), 9)
    img = over(img, shade(bar, '#ff3b4a', '#ff9aa4', '#b3001e', bevel=2))
    return img


def crown():
    m = mask(I, I, lambda c: poly(c, [(14, 40), (34, 60), (56, 22), (78, 60), (98, 40), (90, 88), (22, 88)]))
    img = _icon(m, '#ffc21a', '#fff38a', '#c66a00', '#5a3000', I)
    for x, y, col in ((56, 64, '#ff3b4a'), (34, 74, '#3fb0ff'), (78, 74, '#3fd14a')):
        img = over(img, shade(mask(I, I, lambda c, x=x, y=y: circle(c, x, y, 7)), col, '#ffffff', col, bevel=2))
    return img


FACES = [('av_timko', '#c86a2a', '#ffd0a0', 'pointy'), ('av_rusia', '#e0904a', '#ffe0c0', 'pointy'),
         ('av_bear', '#8a5a34', '#d8a878', 'round'), ('av_hedgehog', '#7a5a44', '#e8c8a0', 'spiky'),
         ('av_bunny', '#e8e0ea', '#ffffff', 'long'), ('av_fox', '#ff7a2a', '#ffffff', 'pointy')]


def face(base, light, ears):
    S = 128
    img = empty(S, S)
    bg = mask(S, S, lambda c: circle(c, 64, 64, 60))
    img = over(img, shade(bg, '#bfe8d8', '#ecfff6', '#7ac8a8', bevel=4))
    head = mask(S, S, lambda c: ellipse(c, 64, 74, 38, 34))
    if ears == 'long':
        e = mask(S, S, lambda c: (ellipse(c, 46, 30, 10, 28), ellipse(c, 82, 30, 10, 28)))
    elif ears == 'round':
        e = mask(S, S, lambda c: (circle(c, 36, 46, 14), circle(c, 92, 46, 14)))
    elif ears == 'spiky':
        e = mask(S, S, lambda c: poly(c, [(24, 70), (30, 30), (44, 46), (54, 20), (64, 42), (74, 20), (84, 46), (98, 30), (104, 70)]))
    else:
        e = mask(S, S, lambda c: (poly(c, [(30, 60), (36, 22), (58, 46)]), poly(c, [(98, 60), (92, 22), (70, 46)])))
    allm = np.clip(head + e, 0, 1) * bg
    img = over(img, solid(dilate(allm, 2), '#3a1a08', 0.8))
    img = over(img, shade(allm, base, light, base, bevel=5))
    muzzle = mask(S, S, lambda c: ellipse(c, 64, 86, 18, 13))
    img = over(img, shade(muzzle, light, '#ffffff', light, bevel=3))
    for x in (50, 78):
        img = over(img, solid(mask(S, S, lambda c, x=x: circle(c, x, 70, 5)), '#1a0a04'))
        img = over(img, solid(mask(S, S, lambda c, x=x: circle(c, x + 2, 68, 1.6)), '#ffffff'))
    img = over(img, solid(mask(S, S, lambda c: ellipse(c, 64, 80, 5, 4)), '#3a1a08'))
    ring = np.clip(bg - erode(bg, 5), 0, 1)
    img = over(img, shade(ring, '#ffc21a', '#fff38a', '#c66a00', bevel=2))
    return img


def build_new(tiles):
    """tiles: dict of already cut GPT tiles (for the golden jelly tint)."""
    out = {
        't_caramel1': caramel(1), 't_caramel2': caramel(2),
        't_shell3': shell(3), 't_shell2': shell(2), 't_shell1': shell(1),
        't_honeytile': honey(), 't_samovar': samovar(False), 't_samovar_hot': samovar(True),
        'i_streak1': kettle(1), 'i_streak2': kettle(2), 'i_streak3': kettle(3),
        'i_piggy': acorn_bank(False), 'i_piggy_full': acorn_bank(True),
        'i_chest': chest(False), 'i_chest_open': chest(True), 'i_calendar': calendar(), 'i_gift': gift(),
        'i_flag': flag(), 'i_cup1': cup(1), 'i_cup2': cup(2), 'i_cup3': cup(3),
        'i_coins1': coins(1), 'i_coins2': coins(2), 'i_coins3': coins(3), 'i_coins4': coins(4),
        'i_inf': infinite_life(), 'i_hard': pepper(False), 'i_super': pepper(True), 'i_clock': clock(),
        'i_noads': no_ads(), 'i_crown': crown(),
    }
    out = {k: to_image(v) for k, v in out.items()}
    out['t_super'] = tint(tiles['t_jelly'], '#ffc21a', 0.75)
    for name, base, light, ears in FACES:
        out[name] = to_image(face(base, light, ears))
    return out
