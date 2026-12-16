"""Shared helpers for the procedural art pipeline (tools/art.py).

Every sprite is built from vector masks drawn with cairo and lit with a
height-map shader, so all pieces share one glossy 2.5D look without any
third-party artwork.
"""
import math
import numpy as np
import cairocffi as cairo
from PIL import Image, ImageFilter


def new_mask(w, h):
    surf = cairo.ImageSurface(cairo.FORMAT_A8, w, h)
    return surf, cairo.Context(surf)


def mask(w, h, path_fn, fill_rule=cairo.FILL_RULE_WINDING):
    """Rasterise path_fn(ctx) into a float mask in [0, 1]."""
    surf, c = new_mask(w, h)
    c.set_fill_rule(fill_rule)
    path_fn(c)
    c.set_source_rgba(0, 0, 0, 1)
    c.fill()
    surf.flush()
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(h, surf.get_stride())[:, :w]
    return a.astype(np.float32) / 255.0


def stroke_mask(w, h, path_fn, width, cap=cairo.LINE_CAP_ROUND):
    surf, c = new_mask(w, h)
    path_fn(c)
    c.set_line_width(width)
    c.set_line_cap(cap)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.set_source_rgba(0, 0, 0, 1)
    c.stroke()
    surf.flush()
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(h, surf.get_stride())[:, :w]
    return a.astype(np.float32) / 255.0


def blur(a, r):
    """Float-precision blur; 8-bit blurs band the height maps used for lighting."""
    if r <= 0:
        return a
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a.astype(np.float32), r * 0.5, mode='constant')


def dilate(a, px):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    size = px * 2 + 1
    return np.asarray(im.filter(ImageFilter.MaxFilter(size)), np.float32) / 255.0


def erode(a, px):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    size = px * 2 + 1
    return np.asarray(im.filter(ImageFilter.MinFilter(size)), np.float32) / 255.0


def hexc(s):
    s = s.lstrip('#')
    return np.array([int(s[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], np.float32)


def shade(m, base, top=None, bottom=None, bevel=6.0, depth=3.0, light=(-0.55, -0.75, 0.6),
          ambient=0.55, diffuse=0.65, spec=0.55, shininess=18.0, rim=None, rim_w=0):
    """Light a mask as a soft rounded solid and return float RGBA (h, w, 4)."""
    h, w = m.shape
    height = blur(m, bevel)
    gy, gx = np.gradient(height)
    nx, ny, nz = -gx * depth * bevel, -gy * depth * bevel, np.ones_like(height)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / ln, ny / ln, nz / ln
    L = np.array(light, np.float32)
    L = L / np.linalg.norm(L)
    nd = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    # Blinn-Phong half vector with the viewer straight on.
    H = L + np.array([0, 0, 1], np.float32)
    H = H / np.linalg.norm(H)
    sp = np.clip(nx * H[0] + ny * H[1] + nz * H[2], 0, 1) ** shininess
    ys = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    b = hexc(base)
    if top is not None and bottom is not None:
        t, bt = hexc(top), hexc(bottom)
        col = np.where(ys < 0.5, t + (b - t) * (ys / 0.5), b + (bt - b) * ((ys - 0.5) / 0.5))
        col = np.broadcast_to(col, (h, w, 3)).copy()
    else:
        col = np.broadcast_to(b, (h, w, 3)).copy()
    lit = col * (ambient + diffuse * nd)[..., None] + spec * sp[..., None]
    out = np.zeros((h, w, 4), np.float32)
    out[..., :3] = np.clip(lit, 0, 1)
    out[..., 3] = m
    if rim is not None and rim_w > 0:
        ring = np.clip(m - erode(m, rim_w), 0, 1)
        ring = blur(ring, rim_w * 0.35)
        rc = hexc(rim)
        k = (ring * 0.85)[..., None]
        out[..., :3] = out[..., :3] * (1 - k) + rc * k
    return out


def solid(m, color, alpha=1.0):
    h, w = m.shape
    out = np.zeros((h, w, 4), np.float32)
    out[..., :3] = hexc(color) if isinstance(color, str) else np.array(color, np.float32)
    out[..., 3] = m * alpha
    return out


def over(dst, src):
    """Porter-Duff source-over on straight-alpha float RGBA arrays."""
    sa = src[..., 3:4]
    da = dst[..., 3:4]
    oa = sa + da * (1 - sa)
    oc = np.where(oa > 1e-6, (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6), 0)
    return np.concatenate([oc, oa], axis=-1)


def empty(w, h):
    return np.zeros((h, w, 4), np.float32)


def gloss(m, cx, cy, rx, ry, alpha=0.75, soft=3.0):
    """White specular ellipse clipped to the mask."""
    h, w = m.shape
    e = mask(w, h, lambda c: (c.save(), c.translate(cx, cy), c.scale(rx, ry), c.arc(0, 0, 1, 0, 2 * math.pi), c.restore()))
    e = blur(e, soft)
    ys = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    fade = np.clip(1.15 - (ys - (cy - ry) / h) * h / (2 * ry), 0, 1)
    a = e * m * alpha * fade
    return solid(np.ones_like(m), '#ffffff') * np.concatenate([np.ones((h, w, 3)), a[..., None]], -1)


def drop_shadow(m, dx, dy, r, alpha=0.4, color='#1a0b3a'):
    h, w = m.shape
    sh = np.zeros_like(m)
    src = m[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
    sh[max(0, dy):max(0, dy) + src.shape[0], max(0, dx):max(0, dx) + src.shape[1]] = src
    return solid(blur(sh, r), color, alpha)


def to_image(arr):
    a = np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def from_image(im):
    return np.asarray(im.convert('RGBA'), np.float32) / 255.0


def poly(c, pts):
    c.move_to(*pts[0])
    for p in pts[1:]:
        c.line_to(*p)
    c.close_path()


def rrect(c, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    c.new_sub_path()
    c.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    c.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    c.close_path()


def circle(c, x, y, r):
    c.new_sub_path()
    c.arc(x, y, r, 0, 2 * math.pi)


def ellipse(c, x, y, rx, ry):
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    c.new_sub_path()
    c.arc(0, 0, 1, 0, 2 * math.pi)
    c.restore()


def star_pts(cx, cy, ro, ri, n=5, rot=-math.pi / 2):
    pts = []
    for i in range(n * 2):
        r = ro if i % 2 == 0 else ri
        a = rot + i * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts
