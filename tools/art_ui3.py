"""UI kit from the owner's GPT sheet (art/source/gpt_ui3.webp, white background).

Every element is cut by its box, the white paper is keyed out and the
element is kept at its own size. Window parts are drawn nine-slice or
three-slice by the game, so their straight middles stretch to any text.
"""
import os

import numpy as np
import cv2
from PIL import Image

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'source')

# name: (x, y, w, h) in the sheet
BOXES = {
    'ui_panel': (12, 10, 256, 295),
    'ui_plate': (989, 14, 129, 72), 'ui_plate_hi': (1125, 14, 130, 73),
    'ui_plate_ok': (988, 96, 130, 72), 'ui_plate_off': (1125, 96, 130, 72),
    'ui_bar': (1277, 20, 242, 42), 'ui_bar_green': (1277, 71, 242, 42), 'ui_bar_gold': (1277, 122, 242, 41),
    'ui_goals': (724, 206, 382, 117), 'ui_moves': (1127, 199, 134, 127), 'ui_board': (1277, 180, 245, 197),
    'ui_count_life': (13, 319, 212, 57), 'ui_count_coin': (252, 319, 214, 58), 'ui_count_star': (494, 319, 213, 56),
    'ui_star': (916, 342, 83, 77), 'ui_star_off': (1009, 342, 81, 77), 'ui_star_s': (1100, 354, 59, 56),
    'kr_jump': (11, 386, 180, 211), 'kr_cry': (191, 391, 159, 216), 'kr_point': (352, 391, 185, 216),
    'kr_cake': (537, 391, 178, 216), 'kr_sleep': (716, 424, 206, 171),
    'ui_cloth': (1176, 390, 347, 57), 'deco_nuts': (1376, 447, 131, 81), 'deco_flower2': (1194, 453, 158, 69),
    'deco_acorn': (1196, 528, 72, 79), 'ui_coins': (1289, 533, 115, 74), 'ui_heart_broken': (1422, 536, 88, 70),
    'ui_play': (820, 638, 228, 100), 'ui_ring': (1060, 619, 141, 133), 'ui_bubble': (1213, 630, 143, 120),
    'app_icon': (1368, 620, 149, 135),
}
# Groups that hold several elements stacked in rows (and columns).
ROWS = {(286, 13, 212, 296): ['ui_ribbon_green', 'ui_ribbon_red', 'ui_ribbon_gold', 'ui_ribbon_gray', 'ui_ribbon_purple', 'ui_ribbon_blue'],
        (522, 13, 175, 292): ['ui_btn_green', 'ui_btn_yellow', 'ui_btn_red', 'ui_btn_purple', 'ui_btn_gray', 'ui_btn_blue']}
GRID = {(719, 13, 246, 161): (3, 2, ['ui_rb_gear', 'ui_rb_close', 'ui_rb_plus', 'ui_rb_home', 'ui_rb_back', 'ui_rb_green'])}
GLOWS = ((928, 432, 239, 172), ['fx_sunburst', 'fx_glow2', 'fx_sparks', 'fx_halo'])
DIGITS = '0123456789+-x/:%'
DIGIT_BOXES = {
    'c': [(20, 624, 45, 51), (77, 624, 36, 50), (125, 624, 39, 50), (178, 624, 39, 51), (229, 624, 44, 50), (285, 624, 38, 50),
          (334, 624, 42, 51), (386, 624, 39, 50), (435, 624, 41, 51), (486, 624, 42, 51), (537, 629, 42, 42), (586, 640, 37, 20),
          (630, 630, 41, 40), (679, 624, 33, 51), (719, 632, 20, 38), (746, 627, 51, 45)],
    'g': [(20, 684, 47, 52), (81, 684, 35, 51), (129, 684, 39, 51), (180, 684, 39, 52), (229, 684, 44, 52), (285, 684, 39, 52),
          (334, 684, 42, 52), (385, 684, 40, 52), (434, 684, 42, 52), (485, 684, 42, 52), (536, 689, 42, 42), (585, 699, 37, 21),
          (629, 690, 41, 41), (678, 684, 33, 52), (718, 692, 21, 39), (746, 687, 52, 45)],
}
# Nine-slice insets (left, top, right, bottom) in source pixels, and three-slice caps.
SLICES = {
    'ui_panel': [40, 46, 40, 50], 'ui_plate': [22, 22, 22, 22], 'ui_plate_hi': [22, 22, 22, 22], 'ui_plate_ok': [22, 22, 22, 22],
    'ui_plate_off': [22, 22, 22, 22], 'ui_goals': [48, 40, 48, 40], 'ui_moves': [30, 30, 30, 30], 'ui_board': [46, 44, 46, 44],
    'ui_bubble': [40, 36, 40, 50],
}


def key(sub):
    """White paper around the element becomes clear; enclosed white stays."""
    a = np.array(sub.convert('RGBA'))
    rgb = a[..., :3].astype(int)
    white = ((rgb.min(axis=2) > 232) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 20)).astype(np.uint8)
    h, w = white.shape
    mask = np.zeros((h + 2, w + 2), np.uint8)
    flood = white.copy()
    for x in range(w):
        for y in (0, h - 1):
            if flood[y, x] == 1:
                cv2.floodFill(flood, mask, (x, y), 2)
    for y in range(h):
        for x in (0, w - 1):
            if flood[y, x] == 1:
                cv2.floodFill(flood, mask, (x, y), 2)
    clear = (flood == 2).astype(np.uint8)
    clear = cv2.dilate(clear, np.ones((3, 3), np.uint8))
    alpha = 1.0 - cv2.GaussianBlur(clear.astype(np.float32), (3, 3), 0.8)
    alpha[clear.astype(bool) & (cv2.erode(clear, np.ones((3, 3), np.uint8)) > 0)] = 0
    a[..., 3] = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def tight(im):
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def biggest(im):
    """Keep only the largest blob (drops bits of neighbours)."""
    a = np.array(im)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 20).astype(np.uint8))
    if n <= 2:
        return im
    keep = max(range(1, n), key=lambda i: st[i][4])
    total = st[1:, 4].sum()
    for i in range(1, n):
        if i != keep and st[i][4] < total * 0.08:
            a[lab == i, 3] = 0
    return Image.fromarray(a, 'RGBA')


def split(im, axis, n):
    """Split a strip of n elements at the n-1 widest empty gaps along an axis."""
    a = np.array(im)[..., 3] > 20
    prof = a.any(axis=1 - axis) if axis == 0 else a.any(axis=0)
    prof = a.any(axis=1) if axis == 0 else a.any(axis=0)
    runs, start = [], None
    for i, v in enumerate(prof):
        if v and start is None:
            start = i
        if not v and start is not None:
            runs.append((start, i)); start = None
    if start is not None:
        runs.append((start, len(prof)))
    runs.sort(key=lambda r: r[1] - r[0], reverse=True)
    runs = sorted(runs[:n])
    out = []
    for s, e in runs:
        out.append(im.crop((0, s, im.width, e)) if axis == 0 else im.crop((s, 0, e, im.height)))
    return out


# The owner's later, sharper sheet of window parts (art/source/gpt_ui4.webp); it wins where both have a part.
BOXES4 = {
    'ui_panel': (687, 7, 458, 483),
    'ui_ribbon_green': (1163, 16, 355, 84), 'ui_ribbon_red': (1163, 101, 355, 84), 'ui_ribbon_gold': (1163, 186, 355, 85),
    'ui_ribbon_gray': (1163, 272, 355, 83), 'ui_ribbon_purple': (1163, 357, 355, 82), 'ui_ribbon_blue': (1163, 441, 355, 81),
    'ui_btn_green': (1134, 547, 195, 73), 'ui_btn_purple': (1339, 547, 193, 73), 'ui_btn_yellow': (1134, 632, 195, 73),
    'ui_btn_blue': (1339, 632, 193, 73), 'ui_btn_red': (1134, 717, 195, 73), 'ui_btn_gray': (1339, 717, 193, 73),
    'ui_plate': (18, 858, 148, 143), 'ui_plate_hi': (177, 851, 160, 155), 'ui_plate_ok': (346, 858, 149, 143),
    'ui_plate_off': (511, 858, 148, 143), 'ui_bar': (691, 894, 278, 61), 'ui_bar_green': (985, 894, 270, 61),
    'ui_bar_gold': (1270, 894, 261, 61), 'deco_nuts': (704, 688, 178, 128), 'deco_flower2': (900, 715, 196, 103),
}
SLICES4 = {'ui_panel': [175, 62, 150, 148], 'ui_plate': [34, 34, 34, 34], 'ui_plate_hi': [40, 40, 40, 40],
           'ui_plate_ok': [34, 34, 34, 34], 'ui_plate_off': [34, 34, 34, 34]}


# Single GPT pictures on white: (file, box or None for the whole picture, longest side).
SINGLES = {
    'kr_cool': ('gpt_kr_cool.webp', None, 260), 'kr_think': ('gpt_kr_think.webp', None, 260),
    'kr_wave': ('gpt_kr_wave.webp', None, 260), 'kr_whisk': ('gpt_kr_poses.webp', (1590, 0, 582, 724), 260),
    'avatar': ('gpt_icon.webp', None, 192),
}
CUPS = ('gpt_cups.webp', ['i_cup1', 'i_cup2', 'i_cup3'])


def build():
    path = os.path.join(SRC, 'gpt_ui3.webp')
    if not os.path.exists(path):
        return {}, {}
    sheet = Image.open(path).convert('RGB')
    crop = lambda b: sheet.crop((b[0] - 2, b[1] - 2, b[0] + b[2] + 2, b[1] + b[3] + 2))
    out = {}
    for name, b in BOXES.items():
        im = tight(key(crop(b)))
        if name.startswith('kr_') or name.startswith('ui_star'):
            im = tight(biggest(im))
        out[name] = im
    for b, names in ROWS.items():
        parts = split(key(crop(b)), 0, len(names))
        if len(parts) < len(names):
            # Rows that touch each other: cut into equal bands, keep each band's main blob.
            x, y, w, h = b
            band = h / len(names)
            parts = [biggest(key(sheet.crop((x - 2, round(y + k * band), x + w + 2, round(y + (k + 1) * band)))))
                     for k in range(len(names))]
        for name, part in zip(names, parts):
            out[name] = tight(part)
    for b, (cols, rows, names) in GRID.items():
        k = 0
        for row in split(key(crop(b)), 0, rows):
            for cell in split(row, 1, cols):
                out[names[k]] = tight(cell); k += 1
    # Glows were drawn on black: brightness becomes alpha, colour is un-premultiplied.
    x, y, w, h = GLOWS[0]
    g = np.asarray(sheet.crop((x, y, x + w, y + h))).astype(np.float32)
    hw, hh = w // 2, h // 2
    for k, name in enumerate(GLOWS[1]):
        c = g[(k // 2) * hh + 3:(k // 2 + 1) * hh - 3, (k % 2) * hw + 3:(k % 2 + 1) * hw - 3]
        al = c.max(axis=2)
        rgb = np.clip(c / np.maximum(al[..., None], 1) * 255, 0, 255)
        im = np.dstack([rgb, al]).astype(np.uint8)
        out[name] = tight(Image.fromarray(im, 'RGBA'))
    for tone, boxes in DIGIT_BOXES.items():
        for ch, b in zip(DIGITS, boxes):
            out['d%s_%d' % (tone, DIGITS.index(ch))] = tight(key(crop(b)))
    for name, (fname, box, most) in SINGLES.items():
        path1 = os.path.join(SRC, fname)
        if not os.path.exists(path1):
            continue
        im = Image.open(path1).convert('RGB')
        if box:
            im = im.crop((box[0], box[1], box[0] + box[2], box[1] + box[3]))
        im = tight(biggest(key(im)))
        k = most / max(im.size)
        out[name] = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    path1 = os.path.join(SRC, CUPS[0])
    if os.path.exists(path1):
        im = key(Image.open(path1).convert('RGB'))
        for name, part in zip(CUPS[1], split(im, 1, 3)):
            part = tight(part)
            k = 128 / max(part.size)
            out[name] = part.resize((round(part.width * k), round(part.height * k)), Image.LANCZOS)
    slices = dict(SLICES)
    path4 = os.path.join(SRC, 'gpt_ui4.webp')
    if os.path.exists(path4):
        sheet4 = Image.open(path4).convert('RGB')
        for name, b in BOXES4.items():
            im = tight(key(sheet4.crop((b[0] - 2, b[1] - 2, b[0] + b[2] + 2, b[1] + b[3] + 2))))
            out[name] = tight(biggest(im)) if name.startswith('ui_ribbon') else im
        slices.update(SLICES4)
    return out, slices
