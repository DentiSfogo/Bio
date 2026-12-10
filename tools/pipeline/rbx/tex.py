"""Texture tools for the Rocketbox character pipeline (numpy + Pillow, no bpy).

Everything works on float arrays in sRGB 0..1 at atlas resolution. Masks come from two maps rasterised from
the mesh itself (see build_avatar.maps): `part` (body part id per texel, from the dominant bone of each face)
and `pos` (rest position in metres per texel). Rules are therefore written in body terms ("tape on the calf
between 0.18 and 0.23 m"), not in pixel coordinates, and carry over to every avatar of the library.
"""
import numpy as np
from PIL import Image, ImageFilter

PART = {'torso': 1, 'arm': 2, 'forearm': 3, 'hand': 4, 'thigh': 5, 'calf': 6, 'foot': 7, 'neck': 8, 'head': 9}


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def load(path, size=None):
    im = Image.open(path)
    alpha = None
    if im.mode == 'RGBA':
        alpha = np.asarray(im.split()[3], dtype=np.float32) / 255.0
    im = im.convert('RGB')
    if size and im.size != (size, size):
        im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, dtype=np.float32) / 255.0, alpha


def save(arr, path, alpha=None, quality=92):
    a = (np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8)
    im = Image.fromarray(a, 'RGB')
    if alpha is not None:
        im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8), 'L'))
    if path.lower().endswith(('.jpg', '.jpeg')):
        im.convert('RGB').save(path, quality=quality, subsampling=0)
    else:
        im.save(path)


def lum(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def hsv(a):
    mx = a.max(-1); mn = a.min(-1); d = mx - mn
    s = np.where(mx > 1e-5, d / np.maximum(mx, 1e-5), 0)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.zeros_like(mx)
    m = d > 1e-5
    rc = np.where(m, (mx - r) / np.maximum(d, 1e-5), 0); gc = np.where(m, (mx - g) / np.maximum(d, 1e-5), 0); bc = np.where(m, (mx - b) / np.maximum(d, 1e-5), 0)
    h = np.where(mx == r, bc - gc, np.where(mx == g, 2.0 + rc - bc, 4.0 + gc - rc))
    h = (h / 6.0) % 1.0
    return h * 360.0, s, mx


def blur(mask, r):
    im = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, dtype=np.float32) / 255.0


def blur_rgb(a, r):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGB').filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, dtype=np.float32) / 255.0


def dilate(mask, px):
    im = Image.fromarray((mask > 0.5).astype(np.uint8) * 255, 'L').filter(ImageFilter.MaxFilter(px * 2 + 1))
    return np.asarray(im, dtype=np.float32) / 255.0


def erode(mask, px):
    im = Image.fromarray((mask > 0.5).astype(np.uint8) * 255, 'L').filter(ImageFilter.MinFilter(px * 2 + 1))
    return np.asarray(im, dtype=np.float32) / 255.0


def in_parts(part, names):
    m = np.zeros(part.shape, dtype=bool)
    for n in names:
        m |= part == PART[n]
    return m


def classify_suit(col, suit, tape_v=0.60, tape_s=0.24, dark_v=0.21):
    """Split the suit texels into retro-reflective tape (bright, unsaturated), dark trims and main fabric."""
    h, s, v = hsv(col)
    tape = suit & (v > tape_v) & (s < tape_s)
    dark = suit & (v < dark_v)
    fabric = suit & ~tape & ~dark
    return fabric, tape, dark


def recolor(col, mask, target, gamma=0.9, feather=1.5, ref=None, gain=1.0, desat_hi=0.35):
    """Replace the colour inside `mask` by `target`, keeping the shading (wrinkles, seams) of the original."""
    L = lum(col)
    if ref is None:
        ref = float(np.median(L[mask])) if mask.any() else 0.5
    ratio = np.clip(L / max(ref, 1e-3), 0.05, 3.0) ** gamma * gain
    new = target[None, None, :] * ratio[..., None]
    hi = np.clip((ratio - 1.5) / 1.5, 0, 1)[..., None] * desat_hi          # strong highlights drift to white
    new = new * (1 - hi) + hi * np.clip(ratio[..., None] * 0.6, 0, 1)
    w = blur(mask.astype(np.float32), feather) if feather > 0 else mask.astype(np.float32)
    w = np.minimum(w, dilate(mask.astype(np.float32), 2))[..., None]
    return col * (1 - w) + np.clip(new, 0, 1) * w


def clone(arrs, rect, offset, feather=10):
    """Remove a printed detail: copy the texels at rect+offset over rect (all given maps alike), soft edge."""
    x0, y0, x1, y1 = rect; dx, dy = offset
    N = arrs[0].shape[0]
    m = np.zeros((N, N), dtype=np.float32); m[y0:y1, x0:x1] = 1
    m = blur(erode(m, max(1, feather // 2)), feather)
    out = []
    for a in arrs:
        src = np.roll(np.roll(a, -dy, axis=0), -dx, axis=1)
        out.append(a * (1 - m[..., None]) + src * m[..., None])
    return out


def tape_texture(col, mask, tape_rgb, N):
    """Silver retro-reflective tape with a fine prismatic cross-hatch (reads as 3M-style tape at arm's length)."""
    L = lum(col)
    ref = float(np.median(L[mask])) if mask.any() else 0.8
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    k = 2 * np.pi / (N / 170.0)
    pat = 0.5 + 0.25 * np.sin((xx + yy) * k) + 0.25 * np.sin((xx - yy) * k)
    shade = np.clip(L / ref, 0.55, 1.25)
    new = tape_rgb[None, None, :] * (shade * (0.93 + 0.11 * pat))[..., None]
    w = blur(mask.astype(np.float32), 1.2)[..., None]
    return col * (1 - w) + np.clip(new, 0, 1) * w


def band_mask(part, pos, parts, z0, z1, extra=None):
    """Texels of the given body parts whose rest height lies in [z0, z1] (a horizontal band around the limb)."""
    m = in_parts(part, parts) & (pos[..., 2] >= z0) & (pos[..., 2] <= z1)
    if extra is not None:
        m &= extra
    return m


def knit_glove(col, mask, rgb, N, cuff=None):
    """Grey knitted work glove over the hand texels: keeps the hand's own shading, adds a knit weave."""
    L = lum(blur_rgb(col, 1.5))
    ref = float(np.median(L[mask])) if mask.any() else 0.6
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    k = 2 * np.pi / (N / 260.0)
    weave = 0.5 + 0.5 * np.sin(xx * k) * np.sin(yy * k)
    shade = np.clip(L / ref, 0.6, 1.3) ** 0.8
    new = rgb[None, None, :] * (shade * (0.9 + 0.16 * weave))[..., None]
    w = blur(mask.astype(np.float32), 1.5)[..., None]
    return col * (1 - w) + np.clip(new, 0, 1) * w


def nitrile_glove(col, mask, rgb):
    """Thin nitrile glove: hand shading kept, skin detail smoothed, slight sheen handled by the roughness map."""
    sm = blur_rgb(col, 2.5)
    L = lum(sm)
    ref = float(np.median(L[mask])) if mask.any() else 0.6
    shade = np.clip(L / ref, 0.55, 1.35) ** 0.9
    new = rgb[None, None, :] * shade[..., None]
    w = blur(mask.astype(np.float32), 1.5)[..., None]
    return col * (1 - w) + np.clip(new, 0, 1) * w


def flatten_normal(nrm, mask, feather=6):
    """Neutralise the normal map inside mask (after removing an embossed emblem)."""
    w = blur(mask.astype(np.float32), feather)[..., None]
    flat = np.array([0.5, 0.5, 1.0], dtype=np.float32)[None, None, :]
    return nrm * (1 - w) + flat * w


def roughness_metal(spec, N, rough_range=(0.86, 0.42)):
    """glTF ORM map (R=1 occlusion, G roughness, B metallic) from the Rocketbox specular map."""
    s = lum(spec)
    rough = rough_range[0] + (rough_range[1] - rough_range[0]) * np.clip(s * 1.4, 0, 1)
    orm = np.zeros((N, N, 3), dtype=np.float32)
    orm[..., 0] = 1.0; orm[..., 1] = rough; orm[..., 2] = 0.0
    return orm


def set_rm(orm, mask, rough, metal, feather=1.5):
    w = blur(mask.astype(np.float32), feather)
    orm[..., 1] = orm[..., 1] * (1 - w) + rough * w
    orm[..., 2] = orm[..., 2] * (1 - w) + metal * w
    return orm


def preview(arr, path, size=1024):
    a = (np.clip(arr, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(a, 'RGB').resize((size, size), Image.LANCZOS).save(path, quality=88)
