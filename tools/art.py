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
from PIL import Image
from scipy import ndimage as nd

sys.path.insert(0, os.path.dirname(__file__))
from art_ui import build_ui  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..'))
ART = os.path.join(ROOT, 'art')
SRC = os.path.join(ART, 'source')

# Order of the 4x4 GPT sheet, row by row.
TILE_NAMES = ['strawberry', 'blueberry', 'lemon', 'mint',
              'cookie', 'jar', 'basket', 'cream',
              'plane', 'lemonade', 'mixer', 'jelly',
              'spoon', 'wheel', 'honey', 'whisk']
TILE = 176


def clean_tiles():
    """Cut the sheet and drop the stray coloured specks around each object.

    The GPT sheet carries faint confetti-like pixels. Keeping the largest
    opaque component (plus a 2 px rim) removes them without touching the art.
    """
    im = np.asarray(Image.open(os.path.join(SRC, 'gpt_tiles.webp')).convert('RGBA')).astype(np.float32)
    cs = im.shape[1] / 4
    out = {}
    for k, name in enumerate(TILE_NAMES):
        r, c = divmod(k, 4)
        x0, y0 = int(round(c * cs)), int(round(r * cs))
        x1, y1 = int(round((c + 1) * cs)), int(round((r + 1) * cs))
        sub = im[y0:y1, x0:x1].copy()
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
        tile = Image.fromarray(canvas.clip(0, 255).astype(np.uint8), 'RGBA').resize((TILE, TILE), Image.LANCZOS)
        out['t_' + name] = tile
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


def main():
    os.makedirs(os.path.join(ART, 'scenes'), exist_ok=True)
    sprites = clean_tiles()
    sprites.update(build_ui())
    sprites['avatar'] = avatar()
    sheet, rects = pack(sprites)
    sheet.save(os.path.join(ART, 'sprites.webp'), quality=92, alpha_quality=100, method=6)
    with open(os.path.join(ART, 'sprites.json'), 'w') as f:
        json.dump({'image': 'sprites.webp', 'size': list(sheet.size), 'rects': dict(sorted(rects.items()))}, f, indent=1)
    meta = {}
    for name, im in scenes().items():
        im.save(os.path.join(ART, 'scenes', name + '.webp'), quality=84, method=6)
        meta[name] = list(im.size)
    with open(os.path.join(ART, 'scenes.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    total = sum(os.path.getsize(os.path.join(ART, 'scenes', n)) for n in os.listdir(os.path.join(ART, 'scenes')))
    print('sprites', sheet.size, os.path.getsize(os.path.join(ART, 'sprites.webp')), 'scenes', total)


if __name__ == '__main__':
    main()
