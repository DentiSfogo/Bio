#!/usr/bin/env python3
"""BIO material kit: tileable PBR maps for a clean pharmaceutical plant, made by one deterministic script (numpy + Pillow).

Why procedural: GMP surfaces are clean and uniform. What makes them read as real is not a photo of dirt but the micro-surface:
the direction of a brushed finish, the orange peel of a coating, the slow change of gloss on a rolled epoxy floor, a joint.
Those are exactly describable, tile perfectly, cost a few kilobytes and carry no licence. Nothing here is a photograph.

Output (--out DIR, default assets/env), one set per material, every map tiles in both directions:
  <name>_n.webp   tangent-space normal (OpenGL convention, +Y up), lossless-ish quality
  <name>_orm.webp R = ambient occlusion, G = roughness, B = metalness (three.js reads aoMap.r, roughnessMap.g, metalnessMap.b)
  <name>_c.webp   base colour (sRGB), only where the colour is not uniform
  kit.json        the table the runtime reads: tile size in metres, scalar factors, colour, source note

Materials (tile in metres):
  ss_brush   0.50  stainless 1.4404, #4 brushed finish, grain along u            (vessels, benches, cladding)
  ss_bead    0.25  stainless, glass-bead blasted (matt, isotropic)               (hygienic fittings, handrails)
  epoxy      4.00  self-levelling epoxy floor, RAL 7035, satin, slow gloss change (floors)
  powder     0.25  powder-coated steel, fine orange peel                         (structures, cabinets, machine frames)
  panel      1.20 x 3.00  cleanroom sandwich panel with one flush silicone joint  (walls)
  galv       0.60  hot-dip galvanised steel, spangle                             (cable trays, gratings, supports)
  rubber     0.25  EPDM / seals, fine matt grain                                 (gaskets, hoses, wheels, floor coves)
  concrete   2.00  trowelled, sealed concrete                                    (plinths, bunds, exterior)

    python3 tools/env/make_textures.py --out assets/env [--sheet /tmp/kit-sheet.png]
"""
import argparse, json, os
import numpy as np
from PIL import Image

SEED = 20261210


def rng(k):
    return np.random.default_rng(SEED + k)


def fnoise(n, m, beta, k, aniso=(1.0, 1.0)):
    """Tileable fractal noise n x m (rows, cols) with spectrum 1/f^beta; aniso stretches the features (rows, cols). Range 0..1."""
    r = rng(k)
    fy = np.fft.fftfreq(n)[:, None] * n * aniso[0]
    fx = np.fft.fftfreq(m)[None, :] * m * aniso[1]
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    spec = (r.normal(size=(n, m)) + 1j * r.normal(size=(n, m))) / f ** beta
    spec[0, 0] = 0
    a = np.real(np.fft.ifft2(spec))
    a -= a.min(); a /= a.max() or 1
    return a


def band(n, m, lo, hi, k, aniso=(1.0, 1.0)):
    """Tileable band-limited noise: features between lo and hi cycles per tile. Range 0..1."""
    r = rng(k)
    fy = np.fft.fftfreq(n)[:, None] * n * aniso[0]
    fx = np.fft.fftfreq(m)[None, :] * m * aniso[1]
    f = np.sqrt(fx * fx + fy * fy)
    w = np.exp(-((f - (lo + hi) / 2) / ((hi - lo) / 2 + 1e-6)) ** 2)
    a = np.real(np.fft.ifft2((r.normal(size=(n, m)) + 1j * r.normal(size=(n, m))) * w))
    a -= a.min(); a /= a.max() or 1
    return a


def slopes(h, tile_m, rms=None):
    """Slope field (d/du, d/dv) of a wrapping height map. With rms the field is scaled to that RMS slope: the relief of a
    finish (brush grain, orange peel) is far below a texel, what the eye reads is how much it tilts the highlight."""
    n, m = h.shape
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * m / (2 * tile_m[0])
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * n / (2 * tile_m[1])
    if rms is not None:
        k = rms / (np.sqrt((dx * dx + dy * dy).mean()) or 1); dx, dy = dx * k, dy * k
    return np.stack([dx, dy])


def normal_map(*fields):
    """Tangent-space normal map from summed slope fields (image rows run down: +Y up in the map)."""
    d = sum(fields); nx, ny, nz = -d[0], d[1], np.ones_like(d[0])
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l, ny / l, nz / l], -1)


def save_normal(nm, path):
    a = np.clip((nm * .5 + .5) * 255 + .5, 0, 255).astype(np.uint8)
    Image.fromarray(a, 'RGB').save(path, 'WEBP', quality=92, method=6)


def save_orm(ao, rough, metal, path):
    a = np.stack([np.clip(x, 0, 1) for x in (ao, rough, metal)], -1)
    Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGB').save(path, 'WEBP', quality=90, method=6)


def save_colour(rgb, path):
    Image.fromarray((np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8), 'RGB').save(path, 'WEBP', quality=90, method=6)


def srgb(hexv):
    return np.array([(hexv >> 16 & 255), (hexv >> 8 & 255), hexv & 255]) / 255.0


def ones(n, m, v=1.0):
    return np.full((n, m), v)


# ------------------------------------------------------------------ the materials
def ss_brush(N=512):
    # grain along u: very long features in u, very short in v; a second, coarser set of lines for the visible "brush marks"
    fine = band(N, N, 60, 250, 1, aniso=(1.0, 40.0))
    marks = band(N, N, 10, 60, 2, aniso=(1.0, 60.0))
    slow = fnoise(N, N, 1.6, 3)
    rough = .24 + (fine - .5) * .10 + (marks - .5) * .10 + (slow - .5) * .05
    return dict(n=normal_map(slopes(fine, (.5, .5), .10), slopes(marks, (.5, .5), .05)), ao=ones(N, N), rough=rough, metal=ones(N, N), tile=[.5, .5],
                colour=0xc7ccd0, normalScale=1.0, note='stainless steel, #4 brushed, grain along u')


def ss_bead(N=256):
    g = band(N, N, 40, 128, 4)
    slow = fnoise(N, N, 1.5, 5)
    return dict(n=normal_map(slopes(g, (.25, .25), .07)), ao=ones(N, N), rough=.42 + (g - .5) * .08 + (slow - .5) * .04,
                metal=ones(N, N), tile=[.25, .25], colour=0xbfc5c9, normalScale=1.0, note='stainless steel, bead blasted (matt)')


def epoxy(N=1024):
    # self-levelling coat: almost no relief; the gloss changes slowly (roller lanes, traffic), a very fine pinhole/orange-peel grain
    lanes = fnoise(N, N, 2.2, 6, aniso=(1.0, 3.0))            # broad lanes along u (the way the hall is rolled and driven)
    cloud = fnoise(N, N, 1.9, 7)
    grain = band(N, N, 180, 512, 8)
    wave = fnoise(N, N, 2.6, 9)
    rough = .365 + (lanes - .5) * .10 + (cloud - .5) * .07 + (grain - .5) * .03
    c = srgb(0xc6cac8)[None, None, :] * (1 + ((cloud - .5) * .035 + (lanes - .5) * .02)[..., None])
    # millimetre waviness over metres bends the reflections of the luminaires slightly; the grain breaks them up
    return dict(n=normal_map(slopes(wave, (4.0, 4.0), .006), slopes(grain, (4.0, 4.0), .018)), ao=ones(N, N), rough=rough, metal=np.zeros((N, N)), c=c, tile=[4.0, 4.0],
                colour=0xffffff, normalScale=1.0, note='self-levelling epoxy floor, RAL 7035, satin')


def powder(N=256):
    peel = band(N, N, 14, 44, 10)
    return dict(n=normal_map(slopes(peel, (.25, .25), .06)), ao=ones(N, N), rough=.46 + (peel - .5) * .06, metal=np.zeros((N, N)),
                tile=[.25, .25], colour=0xffffff, normalScale=1.0, note='powder coat, fine orange peel (colour set per use)')


def panel(W=512, H=1024):
    # one panel 1.20 m wide (u) x 3.00 m high (v) per tile; a flush silicone joint 6 mm wide at u = 0 (wraps), slightly recessed
    u = (np.arange(W) + .5) / W * 1.2
    d = np.minimum(u, 1.2 - u)                                  # distance to the joint centre, metres
    joint = np.clip(1 - d / .003, 0, 1)                         # 6 mm joint
    lip = np.clip(1 - np.abs(d - .004) / .0015, 0, 1)           # the panel edge rounding next to it
    peel = band(H, W, 30, 110, 11)
    h = np.tile((-joint * 1.2e-3 + (-lip * 2.5e-4))[None, :], (H, 1))
    ao = np.tile((1 - joint * .45 - np.clip(1 - d / .012, 0, 1) * .12)[None, :], (H, 1))
    rough = .38 + (peel - .5) * .05 + np.tile(joint[None, :], (H, 1)) * .30
    c = srgb(0xeceeed)[None, None, :] * (1 - np.tile(joint[None, :], (H, 1))[..., None] * .16) * (1 + (fnoise(H, W, 2.0, 12) - .5)[..., None] * .012)
    return dict(n=normal_map(slopes(h, (1.2, 3.0)), slopes(peel, (1.2, 3.0), .025)), ao=ao, rough=rough, metal=np.zeros((H, W)), c=c, tile=[1.2, 3.0],
                colour=0xffffff, normalScale=1.0, note='cleanroom sandwich panel 1.20 m, flush silicone joint')


def galv(N=512):
    # spangle: Voronoi-like crystal patches with different gloss, plus fine grain
    r = rng(13); P = 700
    px, py = r.random(P) * N, r.random(P) * N; val = r.random(P)
    yy, xx = np.mgrid[0:N, 0:N]
    best = np.full((N, N), 1e9); idx = np.zeros((N, N), int)
    for i in range(P):
        dx = np.abs(xx - px[i]); dx = np.minimum(dx, N - dx); dy = np.abs(yy - py[i]); dy = np.minimum(dy, N - dy)
        d2 = dx * dx + dy * dy; m = d2 < best; best[m] = d2[m]; idx[m] = i
    sp = val[idx]
    grain = band(N, N, 60, 200, 14)
    c = srgb(0xb4bbbf)[None, None, :] * (1 + ((sp - .5) * .05 + (grain - .5) * .03)[..., None])
    return dict(n=normal_map(slopes(grain, (.6, .6), .05)), ao=ones(N, N), rough=.40 + (sp - .5) * .10 + (grain - .5) * .05,
                metal=ones(N, N) * .9, c=c, tile=[.6, .6], colour=0xffffff, normalScale=1.0, note='hot-dip galvanised steel, spangle')


def rubber(N=256):
    g = band(N, N, 30, 128, 15)
    return dict(n=normal_map(slopes(g, (.25, .25), .10)), ao=ones(N, N), rough=.82 + (g - .5) * .08, metal=np.zeros((N, N)),
                tile=[.25, .25], colour=0x22262a, normalScale=1.0, note='EPDM / seals, matt')


def concrete(N=512):
    cloud = fnoise(N, N, 2.0, 16); trowel = fnoise(N, N, 1.7, 17, aniso=(3.0, 1.0)); pores = band(N, N, 90, 256, 18)
    pin = np.clip((pores - .78) * 6, 0, 1)                      # sparse pinholes
    c = srgb(0xa9aca8)[None, None, :] * (1 + ((cloud - .5) * .14 + (trowel - .5) * .06 - pin * .12)[..., None])
    return dict(n=normal_map(slopes(trowel, (2.0, 2.0), .03), slopes(-pin, (2.0, 2.0), .09)), ao=1 - pin * .35, rough=.74 + (cloud - .5) * .10 + pin * .12, metal=np.zeros((N, N)),
                c=c, tile=[2.0, 2.0], colour=0xffffff, normalScale=1.0, note='sealed trowelled concrete')


SETS = dict(ss_brush=ss_brush, ss_bead=ss_bead, epoxy=epoxy, powder=powder, panel=panel, galv=galv, rubber=rubber, concrete=concrete)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default='assets/env'); ap.add_argument('--sheet')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    K = dict(note='BIO material kit, made by tools/env/make_textures.py (procedural, no photographs, no licence). Maps: _n normal (+Y up), _orm ao/roughness/metalness, _c base colour.', materials={})
    total = 0; thumbs = []
    for name, fn in SETS.items():
        S = fn(); e = dict(tile=S['tile'], colour='#%06x' % S['colour'], normalScale=S['normalScale'], note=S['note'], maps=['n', 'orm'])
        save_normal(S['n'], os.path.join(a.out, 'kit_%s_n.webp' % name)); save_orm(S['ao'], S['rough'], S['metal'], os.path.join(a.out, 'kit_%s_orm.webp' % name))
        if 'c' in S:
            save_colour(S['c'], os.path.join(a.out, 'kit_%s_c.webp' % name)); e['maps'].append('c')
        e['roughness'] = [round(float(np.percentile(S['rough'], 2)), 3), round(float(np.percentile(S['rough'], 98)), 3)]
        e['metalness'] = round(float(S['metal'].mean()), 2)
        b = sum(os.path.getsize(os.path.join(a.out, 'kit_%s_%s.webp' % (name, m))) for m in e['maps']); e['bytes'] = b; total += b
        K['materials'][name] = e
        print('  %-9s %4dx%-4d tile %s m  rough %s  %6d bytes' % (name, S['n'].shape[1], S['n'].shape[0], S['tile'], e['roughness'], b))
        if a.sheet:
            n = (np.clip((S['n'] * .5 + .5), 0, 1) * 255).astype(np.uint8); r = (np.clip(S['rough'], 0, 1) * 255).astype(np.uint8)
            t = [Image.fromarray(n).resize((256, 256)), Image.fromarray(r).convert('RGB').resize((256, 256))]
            t.append(Image.fromarray((np.clip(S['c'], 0, 1) * 255).astype(np.uint8)).resize((256, 256)) if 'c' in S else Image.new('RGB', (256, 256), '#%06x' % S['colour']))
            thumbs.append(t)
    K['bytes'] = total
    json.dump(K, open(os.path.join(a.out, 'kit.json'), 'w'), indent=1); open(os.path.join(a.out, 'kit.json'), 'a').write('\n')
    print('kit: %d materials, %d bytes' % (len(SETS), total))
    if a.sheet:
        sh = Image.new('RGB', (256 * len(thumbs), 768))
        for i, t in enumerate(thumbs):
            for j, im in enumerate(t): sh.paste(im, (i * 256, j * 256))
        sh.save(a.sheet)


if __name__ == '__main__':
    main()
