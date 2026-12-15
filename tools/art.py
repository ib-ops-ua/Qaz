"""Build the textures shared by the HTML and Godot clients.

Sources:
  art/source/gpt_*.webp  — illustrations the owner generated in ChatGPT
                            (copied from Picnic-3.2-UA.html).
  tools/art_ui.py        — small procedural icons and particles.
Run: python3 tools/art.py   (needs Pillow, numpy, scipy, cairocffi)
Outputs art/sprites.webp + art/sprites.json and art/scenes/*.webp + art/scenes.json.
"""
import json
import os
import sys

import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as nd

sys.path.insert(0, os.path.dirname(__file__))
from art_ui import build_ui  # noqa: E402
from art_new import build_new  # noqa: E402
import art_ui3  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..'))
ART = os.path.join(ROOT, 'art')
SRC = os.path.join(ART, 'source')

# Order of the 4x4 GPT sheet, row by row.
TILE_NAMES = ['strawberry', 'blueberry', 'lemon', 'mint',
              'cookie', 'jar', 'basket', 'cream',
              'plane', 'lemonade', 'mixer', 'jelly',
              'spoon', 'wheel', 'honey', 'whisk']
TILE = 176


# Optional sheets the owner generates later (same 4x4 layout, transparent
# background). When a file exists its pictures replace the drawn stand-ins.
SHEET_A = ['t_caramel1', 't_caramel2', 't_shell3', 't_shell2', 't_shell1', 't_honeytile', 't_samovar', 't_samovar_hot',
           't_super', 'i_streak1', 'i_streak2', 'i_streak3', 'i_piggy', 'i_piggy_full', 'i_chest', 'i_chest_open']
SHEET_B = ['i_calendar', 'i_gift', 'i_flag', 'i_cup1', 'i_cup2', 'i_cup3', 'i_coins1', 'i_coins2',
           'i_coins3', 'i_coins4', 'i_inf', 'i_hard', 'i_super', 'i_clock', 'i_noads', 'i_crown']
# Krykhta's moods, cut by box from the owner's UI sheet (x, y, w, h).
MOODS = {'mood_yum': (622, 426, 140, 112), 'mood_love': (345, 424, 132, 114), 'mood_think': (883, 428, 134, 112),
         'mood_cool': (1003, 428, 113, 111), 'mood_sleep': (1117, 421, 126, 117), 'mood_whisk': (467, 425, 147, 114)}


# Full-height Krykhta and small decor from the owner's UI sheets: (sheet, box, longest side).
EXTRAS = {'kr_wave': ('gpt_ui2.webp', (2, 404, 222, 281), 220), 'deco_flower': ('gpt_ui1.webp', (244, 1084, 71, 52), 72),
          'deco_nut': ('gpt_ui1.webp', (436, 1086, 45, 46), 48)}


def moods():
    path = os.path.join(SRC, 'gpt_ui2.webp')
    if not os.path.exists(path):
        return {}
    sheets = {}
    jobs = [(n, 'gpt_ui2.webp', b, 128) for n, b in MOODS.items()] + [(n, f, b, m) for n, (f, b, m) in EXTRAS.items()]
    out = {}
    for name, fname, (x, y, w, h), most in jobs:
        if fname not in sheets:
            sheets[fname] = Image.open(os.path.join(SRC, fname)).convert('RGBA')
        im = sheets[fname]
        sub = im.crop((x, y, x + w, y + h))
        # Drop bits of neighbouring stickers that poke in at the crop edges.
        a = np.array(sub)
        n, lab, st, _ = cv2.connectedComponentsWithStats((a[:, :, 3] > 30).astype(np.uint8))
        big = max(range(1, n), key=lambda i: st[i][4])
        for i in range(1, n):
            bx, by, bw, bh = st[i][:4]
            if i != big and (bx == 0 or bx + bw >= w):
                a[lab == i, 3] = 0
        sub = Image.fromarray(a, 'RGBA')
        k = most / max(w, h)
        out[name] = sub.resize((round(w * k), round(h * k)), Image.LANCZOS)
    return out


# Power-up parts for animation: a 4x4 sheet, kept at their own aspect ratio.
POWER_PARTS = ['p_mix_body', 'p_mix_lid', 'p_mix_swirl', 'p_mix_on', 'p_lem_jug', 'p_lem_wave', 'p_lem_splash', 'p_lem_bits',
               'p_plane', 'p_prop', 'p_trail', 'p_poof', 'p_jelly', 'p_glow', 'p_confetti', 'p_rainbow']


def power_parts():
    path = os.path.join(SRC, 'gpt_powers.webp')
    if not os.path.exists(path):
        return {}
    im = Image.open(path).convert('RGBA')
    W, H = im.size
    out = {}
    for k, name in enumerate(POWER_PARTS):
        c, r = k % 4, k // 4
        sub = im.crop((c * W // 4, r * H // 4, (c + 1) * W // 4, (r + 1) * H // 4))
        a = np.array(sub)
        a[:, :, 3] = np.where(a[:, :, 3] < 12, 0, a[:, :, 3])
        # Bits of the neighbouring cells that poke in at the edges go.
        n, lab, st, _ = cv2.connectedComponentsWithStats((a[:, :, 3] > 0).astype(np.uint8))
        total = st[1:, 4].sum()
        h, w = a.shape[:2]
        for i in range(1, n):
            bx, by, bw, bh, area = st[i]
            if area < total * 0.03 and (bx == 0 or by == 0 or bx + bw >= w or by + bh >= h):
                a[lab == i, 3] = 0
        sub = Image.fromarray(a, 'RGBA')
        sub = sub.crop(sub.getbbox())
        k2 = 150 / max(sub.size)
        out[name] = sub.resize((max(1, round(sub.width * k2)), max(1, round(sub.height * k2))), Image.LANCZOS)
    # The propeller spins about its silver hub, so the hub goes to the sprite's centre.
    a = np.asarray(out['p_prop']).astype(int)
    hub = (a[..., 3] > 200) & (abs(a[..., 0] - a[..., 1]) < 14) & (abs(a[..., 1] - a[..., 2]) < 14) & (a[..., 0] > 90) & (a[..., 0] < 235)
    ys, xs = np.nonzero(hub)
    cx, cy = int(round(xs.mean())), int(round(ys.mean()))
    w, h = out['p_prop'].size
    side = 2 * max(cx, w - cx, cy, h - cy)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.alpha_composite(out['p_prop'], (side // 2 - cx, side // 2 - cy))
    out['p_prop'] = sq
    return out


SHEET_FACES = ['av_timko', 'av_rusia', 'av_bear', 'av_hedgehog', 'av_bunny', 'av_fox']


def clean_tiles():
    return cut_sheet('gpt_tiles.webp', ['t_' + n for n in TILE_NAMES], 4, 4, TILE)


def key_white(sub, holes=False):
    """Make the white paper behind a GPT drawing transparent.

    White areas that touch the cell border become clear; with holes=True
    every white area does (the inside of the caramel frames). The edge is
    softened so no white halo is left around the object.
    """
    rgb = sub[..., :3]
    white = (rgb.min(axis=2) > 228) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 22)
    lab, n = nd.label(white)
    if holes:
        clear = white
    else:
        edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        clear = np.isin(lab, list(edge))
    clear = nd.binary_dilation(clear, iterations=1)
    alpha = 1.0 - nd.gaussian_filter(clear.astype(np.float32), 0.8)
    alpha[clear & ~nd.binary_dilation(~clear, iterations=1)] = 0
    sub[..., 3] = np.clip(alpha, 0, 1) * 255
    return sub


def cut_sheet(fname, names, cols, rows, size):
    """Cut a sheet and drop the stray coloured specks around each object.

    The GPT sheets carry faint confetti-like pixels. Keeping the largest
    opaque component (plus a 2 px rim) removes them without touching the art.
    """
    im = np.asarray(Image.open(os.path.join(SRC, fname)).convert('RGBA')).astype(np.float32)
    cw, ch = im.shape[1] / cols, im.shape[0] / rows
    out = {}
    for k, name in enumerate(names):
        r, c = divmod(k, cols)
        x0, y0 = int(round(c * cw)), int(round(r * ch))
        x1, y1 = int(round((c + 1) * cw)), int(round((r + 1) * ch))
        sub = im[y0:y1, x0:x1].copy()
        if im[..., 3].min() > 250:
            sub = key_white(sub, holes=name.startswith('t_caramel'))
        solid = sub[..., 3] > 90
        lab, n = nd.label(solid, structure=np.ones((3, 3)))
        sizes = nd.sum(solid, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 0.04 * sizes.max()])
        keep = nd.binary_fill_holes(keep)
        sub[..., 3] *= nd.binary_dilation(keep, iterations=2)
        ys, xs = np.nonzero(keep)
        bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        side = max(bx1 - bx0, by1 - by0) + 8
        cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
        canvas = np.zeros((side, side, 4), np.float32)
        ox, oy = int(round(side / 2 - cx)), int(round(side / 2 - cy))
        h, w = sub.shape[:2]
        dx0, dy0 = max(0, ox), max(0, oy)
        sx0, sy0 = max(0, -ox), max(0, -oy)
        ww, hh = min(w - sx0, side - dx0), min(h - sy0, side - dy0)
        canvas[dy0:dy0 + hh, dx0:dx0 + ww] = sub[sy0:sy0 + hh, sx0:sx0 + ww]
        tile = Image.fromarray(canvas.clip(0, 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS)
        out[name] = tile
    return out


def avatar():
    """Round portrait of Krykhta cut from the GPT gameplay mock-up."""
    im = Image.open(os.path.join(SRC, 'gpt_mockup.webp')).convert('RGBA')
    cx, cy, r = 360, 255, 125
    crop = im.crop((cx - r, cy - r, cx + r, cy + r)).resize((192, 192), Image.LANCZOS)
    m = Image.new('L', (192 * 4, 192 * 4), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(m).ellipse((0, 0, 192 * 4 - 1, 192 * 4 - 1), fill=255)
    crop.putalpha(m.resize((192, 192), Image.LANCZOS))
    return crop


def pack(images, width=1024, pad=2):
    order = sorted(images.items(), key=lambda kv: (-kv[1].height, kv[0]))
    x = y = shelf = 0
    rects = {}
    for name, im in order:
        if x + im.width + pad > width:
            x, y, shelf = 0, y + shelf + pad, 0
        rects[name] = [x, y, im.width, im.height]
        x += im.width + pad
        shelf = max(shelf, im.height)
    sheet = Image.new('RGBA', (width, y + shelf), (0, 0, 0, 0))
    for name, im in images.items():
        sheet.alpha_composite(im, tuple(rects[name][:2]))
    return sheet, rects


def scenes():
    cafe = Image.open(os.path.join(SRC, 'gpt_cafe.webp')).convert('RGB')
    out = {
        # Three renovation stages stacked in one GPT image, split by thin white rules.
        'cafe_0': cafe.crop((0, 0, 1024, 506)),
        'cafe_1': cafe.crop((0, 513, 1024, 1020)),
        'cafe_2': cafe.crop((0, 1026, 1024, 1536)),
        'kitchen': Image.open(os.path.join(SRC, 'gpt_kitchen.webp')).convert('RGB').resize((1280, 720), Image.LANCZOS),
        # Squirrel, cake and basket band from the GPT gameplay mock-up (no baked UI text).
        'header': Image.open(os.path.join(SRC, 'gpt_mockup.webp')).convert('RGB').crop((0, 130, 941, 546)),
    }
    return out


# Chapters 5-10: renovation scenes. The owner's GPT pictures
# (gpt_ch5_after.webp + gpt_ch5_before.webp, ...) replace these stand-ins,
# which grade an existing scene and derive a run-down "before" from it.
NEW_CHAPTERS = {5: ('cafe_1', (1.05, 1.0, 0.85)), 6: ('kitchen', (0.95, 1.05, 0.9)), 7: ('cafe_2', (0.9, 1.08, 0.92)),
                8: ('kitchen', (1.08, 0.98, 0.86)), 9: ('cafe_1', (1.15, 0.92, 0.72)), 10: ('cafe_2', (0.86, 0.95, 1.15))}


def chapter_scenes(base):
    out = {}
    for n, (src, grade) in NEW_CHAPTERS.items():
        a_path, b_path = os.path.join(SRC, 'gpt_ch%d_after.webp' % n), os.path.join(SRC, 'gpt_ch%d_before.webp' % n)
        if os.path.exists(a_path):
            after = Image.open(a_path).convert('RGB').resize((1024, 576), Image.LANCZOS)
        else:
            im = np.asarray(base[src].resize((1024, 576), Image.LANCZOS), np.float32)
            im = np.clip(im * np.array(grade, np.float32), 0, 255)
            after = Image.fromarray(im.astype(np.uint8))
        if os.path.exists(b_path):
            before = Image.open(b_path).convert('RGB').resize(after.size, Image.LANCZOS)
        else:
            a = np.asarray(after, np.float32)
            grey = a.mean(axis=2, keepdims=True)
            dull = grey * 0.7 + a * 0.3
            dull = dull * np.array([0.78, 0.72, 0.64], np.float32) + 18
            before = Image.fromarray(np.clip(dull, 0, 255).astype(np.uint8))
        out['ch%d_after' % n] = after
        out['ch%d_before' % n] = before
    return out


def main():
    os.makedirs(os.path.join(ART, 'scenes'), exist_ok=True)
    sprites = clean_tiles()
    sprites.update(build_ui())
    sprites.update(build_new(sprites))
    for fname, names, cols, rows in (('gpt_sheet_a.webp', SHEET_A, 4, 4), ('gpt_sheet_b.webp', SHEET_B, 4, 4),
                                     ('gpt_faces.webp', SHEET_FACES, 3, 2)):
        if os.path.exists(os.path.join(SRC, fname)):
            for name, im in cut_sheet(fname, names, cols, rows, TILE).items():
                im = im.resize(sprites[name].size, Image.LANCZOS)
                if name.startswith('t_caramel'):
                    # A thin amber glaze inside the frame shows the fruit is stuck.
                    from PIL import ImageDraw
                    glaze = Image.new('RGBA', im.size, (0, 0, 0, 0))
                    w, h = im.size
                    a = 70 if name == 't_caramel1' else 105
                    ImageDraw.Draw(glaze).rounded_rectangle((w * 0.1, h * 0.1, w * 0.9, h * 0.9), radius=w * 0.16, fill=(240, 150, 40, a))
                    glaze.alpha_composite(im)
                    im = glaze
                sprites[name] = im
    sprites['avatar'] = avatar()
    sprites.update(moods())
    sprites.update(power_parts())
    kit, slices = art_ui3.build()
    sprites.update(kit)
    for old, new in (('close', 'ui_rb_close'), ('gear', 'ui_rb_gear'), ('plus', 'ui_rb_plus')):
        if new in kit:
            im = kit[new]
            sprites[old] = im.resize((sprites[old].width, round(sprites[old].width * im.height / im.width)), Image.LANCZOS)
    if 'p_lem_jug' in sprites:
        jug, size = sprites['p_lem_jug'], sprites['t_lemonade'].size
        k = size[1] * 0.92 / jug.height
        sm = jug.resize((round(jug.width * k), round(jug.height * k)), Image.LANCZOS)
        tile = Image.new('RGBA', size, (0, 0, 0, 0))
        tile.alpha_composite(sm, ((size[0] - sm.width) // 2, (size[1] - sm.height) // 2))
        sprites['t_lemonade'] = tile
    if 'p_mix_on' in sprites:
        # One blender everywhere: the board tile matches the whirl animation.
        on, size = sprites['p_mix_on'], sprites['t_mixer'].size
        k = size[1] * 0.96 / on.height
        sm = on.resize((round(on.width * k), round(on.height * k)), Image.LANCZOS)
        tile = Image.new('RGBA', size, (0, 0, 0, 0))
        tile.alpha_composite(sm, ((size[0] - sm.width) // 2, (size[1] - sm.height) // 2))
        sprites['t_mixer'] = tile
    sheet, rects = pack(sprites)
    sheet.save(os.path.join(ART, 'sprites.webp'), quality=92, alpha_quality=100, method=6)
    with open(os.path.join(ART, 'sprites.json'), 'w') as f:
        json.dump({'image': 'sprites.webp', 'size': list(sheet.size), 'rects': dict(sorted(rects.items())),
                   'slices': dict(sorted(slices.items()))}, f, indent=1)
    meta = {}
    all_scenes = scenes()
    all_scenes.update(chapter_scenes(all_scenes))
    for name, im in all_scenes.items():
        im.save(os.path.join(ART, 'scenes', name + '.webp'), quality=72 if name.startswith('ch') else 84, method=6)
        meta[name] = list(im.size)
    with open(os.path.join(ART, 'scenes.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    total = sum(os.path.getsize(os.path.join(ART, 'scenes', n)) for n in os.listdir(os.path.join(ART, 'scenes')))
    print('sprites', sheet.size, os.path.getsize(os.path.join(ART, 'sprites.webp')), 'scenes', total)


if __name__ == '__main__':
    main()
