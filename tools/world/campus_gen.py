#!/usr/bin/env python3
"""BIO campus: the exterior world as real geometry, built by one deterministic script (numpy + Pillow, no Blender).

Game coordinates in metres: +x east, +y up, +z south, origin = centre of the production hall. The campus is a synthetic Swiss
pharma site in a valley: no real plant, no logos, no names.

Bau 3 is the game's own building, and its outside is built here FROM THE INSIDE: every window of the interior shell
(sim/art-shell.js: hall windows in the south wall, ribbon windows of the upper floors, the glazed east gable) is an opening of
the same size in the facade, so what the trainee sees through the glass and what a visitor sees from the forecourt are the same
building. Doors that the interior does not have yet are closed doors here (kind "door" in campus.json).

Outputs (--out DIR, default assets/world):
  campus.glb      one primitive per material and group (few draw calls) and two shader variants in the game (lit: map + normal
                  map + vertex colours; unlit: map + vertex colours). Groups by node name:
                    <material>       the site
                    b0w_<material>   facades of Bau 3 (faces look outwards: seen from outside only)
                    b0r_<material>   roofs, roof plant, canopies, shaft tower, downpipes of Bau 3 (also seen through the glass)
                  nodes "sky" and "backdrop" are unlit and meant to follow the camera
  campus.json     the site as data for the runtime: footprint of Bau 3 (b0), openings, colliders (AABB footprints), walkable
                  outdoor areas, named viewpoints, node groups
  campus-plan.png the site plan (reference for people)
--preview DIR     quick software renders (flat shading, back-face culled: a flipped face shows as a hole)

    python3 tools/world/campus_gen.py --out assets/world --preview /tmp/campus
"""
import argparse, io, json, math, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def lin(r, g, b):
    """sRGB colour as the linear vertex colour that shows it on a white texel."""
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return (f(r), f(g), f(b))


# ------------------------------------------------------------------ materials (tile = metres per texture repeat: u, v)
MATS = {
    'clad':     dict(tile=(1.0, 1.0), rough=0.48, metal=0.15, tex='clad', nrm='clad'),      # trapezoidal sheet, coated
    'panel':    dict(tile=(2.4, 2.4), rough=0.42, metal=0.10, tex='panel', nrm='panel'),    # flat cassette panels
    'glass':    dict(tile=(10.8, 1.0), rough=0.07, metal=0.92, tex='glass'),                # ribbon glazing, v = band height
    'concrete': dict(tile=(3.0, 3.0), rough=0.86, metal=0.0, tex='concrete'),
    'asphalt':  dict(tile=(4.0, 4.0), rough=0.92, metal=0.0, tex='asphalt'),                # roads (tinted dark) and roof membranes
    'paving':   dict(tile=(1.6, 1.6), rough=0.80, metal=0.0, tex='paving', nrm='paving'),
    'grass':    dict(tile=(7.0, 7.0), rough=0.95, metal=0.0, tex='grass'),                  # lawns, hedges, tree crowns
    'steel':    dict(tile=(2.0, 2.0), rough=0.50, metal=0.80, tex='steel'),                 # galvanised structure, clad pipes
    'tank':     dict(tile=(2.5, 2.5), rough=0.40, metal=0.10, tex='tank', nrm='tank'),      # white coated vessels
    'detail':   dict(tile=(1.0, 1.0), rough=0.60, metal=0.0, tex='detail'),                 # atlas: signs, doors, louvres, paint
    'fence':    dict(tile=(0.5, 0.5), rough=0.55, metal=0.60, tex='fence', blend=True),
    'backdrop': dict(tile=(1.0, 1.0), unlit=True, tex='white'),                             # mountains, vertex colours
    'sky':      dict(tile=(1.0, 1.0), unlit=True, tex='sky'),
    # drawn into another material's mesh (ALIAS): they only bring their own texture scale
    'pipe':     dict(tile=(2.0, 2.0)), 'roof': dict(tile=(3.0, 3.0)), 'paint': dict(tile=(1.0, 1.0)),
}
ALIAS = dict(pipe='steel', roof='asphalt', paint='detail')
ASPHALT = 0.31                                                                              # road asphalt = the roof membrane texture, darker
FLAT = dict(clad=(.74, .76, .78), panel=(.80, .81, .82), glass=(.16, .22, .29), concrete=(.62, .62, .60), asphalt=(.34, .34, .35),
            paving=(.66, .66, .64), grass=(.33, .45, .22), steel=(.58, .60, .62), tank=(.90, .91, .91), detail=(.86, .86, .86),
            fence=(.50, .52, .54), backdrop=(1, 1, 1), sky=(.80, .84, .88))
PY, PW, PR, PK, PG = lin(.88, .69, .02), lin(.93, .93, .90), lin(.75, .16, .12), lin(.13, .13, .14), lin(.42, .45, .48)   # paint: safety yellow, white, signal red, black, grey

# the detail atlas (pixels: x0, y0, x1, y1), drawn in textures()
AT = 1024
TILES = dict(
    b3=(0, 0, 512, 128), b5=(512, 0, 1024, 128), b7=(0, 128, 512, 256), adm=(512, 128, 1024, 256),
    dock=(0, 256, 512, 384), goods=(512, 256, 1024, 384), tank=(0, 384, 512, 512), gate=(512, 384, 1024, 512),
    lager=(0, 512, 256, 640), dir=(256, 512, 512, 640), visitor=(512, 512, 768, 640), assembly=(768, 512, 1024, 640),
    n3=(0, 640, 256, 896), door=(256, 640, 512, 896), louvre=(512, 640, 768, 896), entry=(768, 640, 1024, 896),
    pdoor=(0, 896, 64, 1024), speed=(64, 896, 192, 1024), nosmoke=(192, 896, 320, 1024), hazard=(320, 896, 576, 960), band=(320, 960, 576, 1024),
    grate=(576, 896, 704, 1024), fan=(704, 896, 832, 1024), white=(832, 896, 896, 960), lamp=(832, 960, 896, 1024), n2=(896, 896, 1024, 960),
    reader=(896, 960, 1024, 1024))


def tile_uv(name, pad=2.0):
    x0, y0, x1, y1 = TILES[name]
    return ((x0 + pad) / AT, (y0 + pad) / AT, (x1 - pad) / AT, (y1 - pad) / AT, ((x0 + x1) / 2 / AT, (y0 + y1) / 2 / AT))


def base(name):
    """Material of a node: 'b0w_clad' -> 'clad'."""
    return name.split('_', 1)[1] if name.startswith(('b0w_', 'b0r_')) else name


# ------------------------------------------------------------------ geometry builder
class Build:
    def __init__(s):
        s.m = {}; s.coll = []; s.plan = []; s.grp = ''

    def add(s, mat, P, N, UV, C, I):
        C = np.broadcast_to(np.asarray(C, np.float32), (len(P), 3)).copy(); UV = np.asarray(UV, np.float32)
        if mat == 'asphalt':
            C *= ASPHALT
        elif mat == 'paint':
            UV = np.tile(np.asarray(tile_uv('white')[4], np.float32), (len(P), 1))
        g = s.m.setdefault(s.grp + ALIAS.get(mat, mat), dict(p=[], n=[], uv=[], c=[], i=[], k=0))
        g['p'].append(np.asarray(P, np.float32)); g['n'].append(np.asarray(N, np.float32)); g['uv'].append(UV)
        g['c'].append(C); g['i'].append(np.asarray(I, np.uint32) + g['k']); g['k'] += len(P)

    def quad(s, mat, P, hint, col=(1, 1, 1), uv=None):
        """Four corners in order round the face; the winding is turned so that the face looks along `hint`."""
        P = np.asarray(P, np.float64); n = np.cross(P[1] - P[0], P[3] - P[0]); L = np.linalg.norm(n)
        if L < 1e-10:
            return
        n /= L
        if uv is not None:
            uv = np.asarray(uv, np.float64)
        if np.dot(n, hint) < 0:
            P = P[::-1]; n = -n; uv = uv[::-1] if uv is not None else None
        if uv is None:
            tu, tv = MATS[mat]['tile']; a = np.abs(n)
            if a[1] >= a[0] and a[1] >= a[2]:
                uv = np.stack([P[:, 0] / tu, P[:, 2] / tv], 1)
            elif a[0] >= a[2]:
                uv = np.stack([P[:, 2] / tu, -P[:, 1] / tv], 1)
            else:
                uv = np.stack([P[:, 0] / tu, -P[:, 1] / tv], 1)
        s.add(mat, P, np.tile(n, (4, 1)), uv, col, [0, 1, 2, 0, 2, 3])

    def box(s, mat, x0, y0, z0, x1, y1, z1, col=(1, 1, 1), skip='', top=None):
        """Axis-aligned box. skip: letters of faces to leave out (n = -z, s = +z, e = +x, w = -x, t, b). top: other material for the top."""
        f = dict(n=([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1)), s=([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1)),
                 e=([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], (1, 0, 0)), w=([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], (-1, 0, 0)),
                 t=([(x0, y1, z0), (x0, y1, z1), (x1, y1, z1), (x1, y1, z0)], (0, 1, 0)), b=([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0)))
        for k, (P, h) in f.items():
            if k not in skip:
                s.quad(top if (k == 't' and top) else mat, P, h, col)

    def cyl(s, mat, cx, cz, r0, r1, y0, y1, n=24, col=(1, 1, 1), cap=True, capmat=None):
        """Vertical cylinder or cone frustum with smooth normals; cap = a top disc (or the tip of a cone)."""
        th = np.linspace(0, 2 * math.pi, n + 1); c, sn = np.cos(th), np.sin(th); tu, tv = MATS[mat]['tile']
        P = np.concatenate([np.stack([cx + r0 * c, np.full(n + 1, y0), cz + r0 * sn], 1), np.stack([cx + r1 * c, np.full(n + 1, y1), cz + r1 * sn], 1)])
        sl = (r0 - r1) / max(1e-6, y1 - y0); N = np.stack([c, np.full(n + 1, sl), sn], 1); N /= np.linalg.norm(N, axis=1)[:, None]
        U = th * max(r0, r1) / tu; UV = np.concatenate([np.stack([U, np.full(n + 1, -y0 / tv)], 1), np.stack([U, np.full(n + 1, -y1 / tv)], 1)])
        I = []
        for k in range(n):
            I += [k, n + 1 + k, n + 2 + k, k, n + 2 + k, k + 1]
        s.add(mat, P, np.concatenate([N, N]), UV, col, I)
        if cap and r1 > 1e-6:
            m = capmat or mat; tu, tv = MATS[m]['tile']
            Pc = np.concatenate([[[cx, y1, cz]], np.stack([cx + r1 * c[:-1], np.full(n, y1), cz + r1 * sn[:-1]], 1)])
            s.add(m, Pc, np.tile((0, 1, 0), (n + 1, 1)), np.stack([Pc[:, 0] / tu, Pc[:, 2] / tv], 1), col, sum(([0, 1 + (k + 1) % n, 1 + k] for k in range(n)), []))

    def tube(s, mat, a, b, r, n=8, col=(1, 1, 1)):
        """Pipe from a to b (any direction), smooth normals, no caps."""
        a = np.asarray(a, float); b = np.asarray(b, float); d = b - a; L = np.linalg.norm(d)
        if L < 1e-6:
            return
        d /= L; u = np.cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u)
        th = np.linspace(0, 2 * math.pi, n + 1); N = np.outer(np.cos(th), u) + np.outer(np.sin(th), v); tu, tv = MATS[mat]['tile']
        P = np.concatenate([a + r * N, b + r * N]); U = th * r / tu
        UV = np.concatenate([np.stack([U, np.zeros(n + 1)], 1), np.stack([U, np.full(n + 1, L / tv)], 1)]); I = []
        for k in range(n):
            I += [k, k + 1, n + 2 + k, k, n + 2 + k, n + 1 + k]
        if np.dot(np.cross(P[1] - P[0], P[n + 1] - P[0]), N[0]) > 0:       # keep the faces looking outwards
            I = [j for t in range(0, len(I), 3) for j in (I[t], I[t + 2], I[t + 1])]
        s.add(mat, P, np.concatenate([N, N]), UV, col, I)

    # ---- pieces of the detail atlas
    def decal(s, tile, bl, br, tr, tl, hint, col=(1, 1, 1)):
        """A tile of the atlas on a quad: corners as the viewer sees them (bottom left, bottom right, top right, top left)."""
        u0, v0, u1, v1, _ = tile_uv(tile)
        s.quad('detail', [bl, br, tr, tl], hint, col, uv=[(u0, v1), (u1, v1), (u1, v0), (u0, v0)])

    def wallsign(s, tile, n, p, w, h, off=0.05, col=(1, 1, 1)):
        """Upright tile w x h, centre p, looking along the horizontal direction n (off = distance in front of p)."""
        n = np.asarray(n, float); r = np.cross(-n, (0, 1, 0)) * (w / 2); c = np.asarray(p, float) + n * off; up = np.array((0, h / 2, 0))
        s.decal(tile, c - r - up, c + r - up, c + r + up, c - r + up, tuple(n), col)

    def grounddecal(s, tile, x0, z0, x1, z1, y=0.02, col=(1, 1, 1)):
        s.decal(tile, (x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), (0, 1, 0), col)

    def postsign(s, tile, x, z, n, w, h, y=2.3, col=(1, 1, 1)):
        """A sign on two posts; the back is plain galvanised sheet."""
        n = np.asarray(n, float); r = np.cross(-n, (0, 1, 0)); c = np.array((x, y, z), float); up = np.array((0, h / 2, 0)); rr = r * (w / 2)
        for sg in (-1, 1):
            px, pz = x + r[0] * sg * (w / 2 - .07) - n[0] * .05, z + r[2] * sg * (w / 2 - .07) - n[2] * .05
            s.cyl('steel', px, pz, .035, .035, 0, y + h / 2, 6, (.5, .52, .55), cap=False)
        s.wallsign(tile, n, (x, y, z), w, h, 0.0, col); b = c - n * .012
        s.quad('steel', [b + rr - up, b - rr - up, b - rr + up, b + rr + up], tuple(-n), (.5, .52, .55))

    # ---- walls with openings: side n/s -> plane z = c, a runs along x; side e/w -> plane x = c, a runs along z
    def facade(s, mat, side, c, a0, a1, y0, y1, holes=(), col=(1, 1, 1), inset=0.14, frame='steel', plinth=0.0):
        """holes: (a0, a1, y0, y1, kind[, extra]). kind: 'glass' (mirror glazing), 'open', 'frame' (reveals and mullions at the
        positions in extra: the pane is the interior's), 'tile:<name>' (a door or grille of the atlas, set back in its reveal).
        Below `plinth` the wall is concrete."""
        hint = dict(n=(0, 0, -1), s=(0, 0, 1), e=(1, 0, 0), w=(-1, 0, 0))[side]; out = hint[2] if side in 'ns' else hint[0]
        pt = (lambda a, y, d=0.0: (a, y, c - out * d)) if side in 'ns' else (lambda a, y, d=0.0: (c - out * d, y, a))
        A = sorted({a0, a1, *[min(max(h[0], a0), a1) for h in holes], *[min(max(h[1], a0), a1) for h in holes]})
        bands = ([(y0, min(plinth, y1), 'concrete', (1, 1, 1))] if plinth > y0 else []) + [(max(y0, plinth), y1, mat, col)]
        for ya, yb, m, cc in bands:
            if yb - ya < 1e-6:
                continue
            Y = sorted({ya, yb, *[min(max(h[2], ya), yb) for h in holes], *[min(max(h[3], ya), yb) for h in holes]})
            for i in range(len(A) - 1):
                j = 0
                while j < len(Y) - 1:                                      # merge vertical runs of solid cells: fewer quads
                    am = (A[i] + A[i + 1]) / 2
                    solid = lambda jj: not any(h[0] < am < h[1] and h[2] < (Y[jj] + Y[jj + 1]) / 2 < h[3] for h in holes)
                    if not solid(j):
                        j += 1; continue
                    k = j
                    while k + 1 < len(Y) - 1 and solid(k + 1):
                        k += 1
                    s.quad(m, [pt(A[i], Y[j]), pt(A[i + 1], Y[j]), pt(A[i + 1], Y[k + 1]), pt(A[i], Y[k + 1])], hint, cc); j = k + 1
        for h in holes:
            b0, b1, c0, c1, kind = h[:5]; b0, b1, c0, c1 = max(b0, a0), min(b1, a1), max(c0, y0), min(c1, y1)
            if kind == 'open' or b1 - b0 < 1e-3 or c1 - c0 < 1e-3:
                continue
            if kind == 'glass':
                tu = MATS['glass']['tile'][0]
                s.quad('glass', [pt(b0, c0, inset), pt(b1, c0, inset), pt(b1, c1, inset), pt(b0, c1, inset)], hint, (1, 1, 1), [(b0 / tu, 1), (b1 / tu, 1), (b1 / tu, 0), (b0 / tu, 0)])
            elif kind.startswith('tile:'):
                l, r = (b1, b0) if side in 'ne' else (b0, b1)                # left and right as seen from outside
                s.decal(kind[5:], pt(l, c0, inset), pt(r, c0, inset), pt(r, c1, inset), pt(l, c1, inset), hint, h[5] if len(h) > 5 else (1, 1, 1))
            elif kind == 'frame':
                for m in (h[5] if len(h) > 5 else ()):
                    d = sorted((c, c - out * inset))
                    if side in 'ns':
                        s.box(frame, m - .04, c0, d[0], m + .04, c1, d[1], (.34, .36, .38), skip='tb')
                    else:
                        s.box(frame, d[0], c0, m - .04, d[1], c1, m + .04, (.34, .36, .38), skip='tb')
            up, dn = (0, 1, 0), (0, -1, 0); la = (1, 0, 0) if side in 'ns' else (0, 0, 1)
            if c0 > y0 + 1e-6:
                s.quad(frame, [pt(b0, c0), pt(b1, c0), pt(b1, c0, inset), pt(b0, c0, inset)], up, (.42, .44, .46))    # sill
            s.quad(frame, [pt(b0, c1), pt(b1, c1), pt(b1, c1, inset), pt(b0, c1, inset)], dn, (.42, .44, .46))        # head
            s.quad(frame, [pt(b0, c0), pt(b0, c1), pt(b0, c1, inset), pt(b0, c0, inset)], la, (.42, .44, .46))
            s.quad(frame, [pt(b1, c0), pt(b1, c1), pt(b1, c1, inset), pt(b1, c0, inset)], tuple(-x for x in la), (.42, .44, .46))

    def parapet(s, x0, z0, x1, z1, h, sides='nsew', t=0.35):
        """Roof edge: inner faces and coping from h - 0.25 (the roof) to h + 0.12; outside only the strip above the facade."""
        seg = dict(n=(x0, z0, x1, z0 + t), s=(x0, z1 - t, x1, z1), w=(x0, z0 + t, x0 + t, z1 - t), e=(x1 - t, z0 + t, x1, z1 - t)); cs = (.5, .52, .54)
        out = dict(n=([(x0, z0), (x1, z0)], (0, 0, -1)), s=([(x0, z1), (x1, z1)], (0, 0, 1)), w=([(x0, z0), (x0, z1)], (-1, 0, 0)), e=([(x1, z0), (x1, z1)], (1, 0, 0)))
        for k in sides:
            a, b, c2, d = seg[k]
            s.box('steel', a, h - .25, b, c2, h + .12, d, cs, skip='b' + ('n' if b == z0 else '') + ('s' if d == z1 else '') + ('w' if a == x0 else '') + ('e' if c2 == x1 else ''))
            (p, q), hint = out[k]; s.quad('steel', [(p[0], h, p[1]), (q[0], h, q[1]), (q[0], h + .12, q[1]), (p[0], h + .12, p[1])], hint, cs)

    def block(s, name, x0, z0, x1, z1, h, storeys, col, mat='clad', sill=1.0, win=1.7, plinth=0.6, margin=1.4, units=True, collide=True, sign=None):
        """A production or office block: plinth, cladding, one ribbon of glazing per storey, flat roof with parapet and roof plant.
        sign = (tile, side, width, height): its name on one facade, under the parapet."""
        sh = (h - plinth) / storeys; sp = None
        for side, c, a0, a1 in (('n', z0, x0, x1), ('s', z1, x0, x1), ('e', x1, z0, z1), ('w', x0, z0, z1)):
            holes = [(a0 + margin, a1 - margin, plinth + k * sh + sill, plinth + k * sh + sill + win, 'glass') for k in range(storeys)] if win > 0 else []
            if sign and sign[1] == side:                                     # the name stands at the end of the top ribbon, which is shorter there
                if holes:
                    b0, b1, c0, c1, kind = holes[-1]; holes[-1] = (b0, b1 - sign[2] - 1.0, c0, c1, kind); sp = (b1 - sign[2] / 2, (c0 + c1) / 2)
                else:
                    sp = ((a0 + a1) / 2, h - 1.0 - sign[3] / 2)
            s.facade(mat, side, c, a0, a1, 0, h, holes, col, plinth=plinth)
        s.quad('roof', [(x0, h - .25, z0), (x0, h - .25, z1), (x1, h - .25, z1), (x1, h - .25, z0)], (0, 1, 0)); s.parapet(x0, z0, x1, z1, h)
        if units:
            r = np.random.default_rng(sum(map(ord, name)) * 7919)
            for _ in range(max(2, int((x1 - x0) * (z1 - z0) / 260))):
                w, d, hh = r.uniform(2.2, 5.5), r.uniform(1.8, 3.6), r.uniform(1.3, 2.6)
                ux, uz = r.uniform(x0 + 2, x1 - 2 - w), r.uniform(z0 + 2, z1 - 2 - d)
                s.box('clad', ux, h - .25, uz, ux + w, h - .25 + hh, uz + d, (.62, .64, .66), skip='b')
                if r.random() < 0.6:
                    s.cyl('steel', ux + w / 2, uz + d / 2, .28, .28, h - .25 + hh, h + hh + r.uniform(.8, 2.2), 10, (.6, .62, .64))
        if sign:
            tile, side, w, hh = sign; n = dict(n=(0, 0, -1), s=(0, 0, 1), e=(1, 0, 0), w=(-1, 0, 0))[side]
            s.wallsign(tile, n, (sp[0], sp[1], z0 if side == 'n' else z1) if side in 'ns' else (x1 if side == 'e' else x0, sp[1], sp[0]), w, hh)
        if collide:
            s.coll.append([round(v, 2) for v in (x0, z0, x1, z1)])
        s.plan.append(('block', x0, z0, x1, z1, name))

    def tank(s, cx, cz, r, h, col=(1, 1, 1)):
        s.cyl('concrete', cx, cz, r + .35, r + .35, 0, .3, 20, cap=True)
        s.cyl('tank', cx, cz, r, r, .3, h, 28, col, cap=False); s.cyl('tank', cx, cz, r, .25, h, h + r * .22, 28, col, cap=True)
        s.box('steel', cx + r, .3, cz - .3, cx + r + .08, h + 1.0, cz + .3, (.55, .57, .6))                    # ladder cage as a slim panel
        s.tube('steel', (cx - .4, h + r * .22 + .9, cz), (cx + r + .1, h + .95, cz), .03, 6)                     # top rail to the ladder
        s.tube('pipe', (cx, h + r * .2, cz), (cx, h + r * .2 + .5, cz), .12, 8)
        s.plan.append(('tank', cx - r, cz - r, cx + r, cz + r, ''))
        s.coll.append([round(v, 2) for v in (cx - r, cz - r, cx + r, cz + r)])

    def piperack(s, x0, z0, x1, z1, y=6.4, w=3.0, tiers=2, gap=1.5, step=8.0):
        """A pipe bridge along x (z0 == z1) or along z (x0 == x1): trestles, edge beams, pipes on every tier."""
        along_x = abs(z1 - z0) < 1e-6; L = abs((x1 - x0) if along_x else (z1 - z0)); nseg = max(1, round(L / step))
        P = (lambda t, o, yy: (x0 + (x1 - x0) * t, yy, z0 + o)) if along_x else (lambda t, o, yy: (x0 + o, yy, z0 + (z1 - z0) * t))
        cs = (.55, .57, .59)
        for k in range(nseg + 1):
            t = k / nseg
            for o in (-w / 2, w / 2):
                p = P(t, o, 0); s.box('steel', p[0] - .14, 0, p[2] - .14, p[0] + .14, y + (tiers - 1) * gap + .1, p[2] + .14, cs, skip='b')
            for q in range(tiers):
                a, b = P(t, -w / 2, y + q * gap), P(t, w / 2, y + q * gap)
                s.box('steel', min(a[0], b[0]) - .1, a[1] - .2, min(a[2], b[2]) - .1, max(a[0], b[0]) + .1, a[1], max(a[2], b[2]) + .1, cs)
        for q in range(tiers):
            yy = y + q * gap
            for o in (-w / 2, w / 2):
                a, b = P(0, o, yy), P(1, o, yy)
                s.box('steel', min(a[0], b[0]) - .09, yy - .24, min(a[2], b[2]) - .09, max(a[0], b[0]) + .09, yy - .02, max(a[2], b[2]) + .09, cs)
            radii = [(.17, (1, 1, 1)), (.11, (1, 1, 1)), (.23, (1, 1, 1)), (.09, (.95, .78, .2)), (.13, (1, 1, 1)), (.07, (.35, .6, .4)), (.15, (1, 1, 1))][q::1][:5 + q]
            o = -w / 2 + .35
            for rr, cc in radii:
                o += rr
                if o + rr > w / 2 - .2:
                    break
                s.tube('pipe', P(0, o, yy + rr + .02), P(1, o, yy + rr + .02), rr, 8, cc); o += rr + .14
        a, b = P(0, 0, 0), P(1, 0, 0); s.plan.append(('rack', min(a[0], b[0]) - (0 if along_x else w / 2), min(a[2], b[2]) - (w / 2 if along_x else 0),
                                                      max(a[0], b[0]) + (0 if along_x else w / 2), max(a[2], b[2]) + (w / 2 if along_x else 0), ''))

    def road(s, x0, z0, x1, z1, walk=2.0, dashes=True, gaps=((), ())):
        """Asphalt with a centre line and raised walkways (kerb 0.14 m). gaps = (west or north side, east or south side): the
        stretches along the road where a side road joins and the walkway is left out."""
        along_x = (x1 - x0) > (z1 - z0)
        s.quad('asphalt', [(x0, 0, z0), (x0, 0, z1), (x1, 0, z1), (x1, 0, z0)], (0, 1, 0))
        if dashes:
            if along_x:
                zc = (z0 + z1) / 2
                for x in np.arange(x0 + 2, x1 - 3, 6.0):
                    s.quad('paint', [(x, .02, zc - .06), (x, .02, zc + .06), (x + 3, .02, zc + .06), (x + 3, .02, zc - .06)], (0, 1, 0), PW)
            else:
                xc = (x0 + x1) / 2
                for z in np.arange(z0 + 2, z1 - 3, 6.0):
                    s.quad('paint', [(xc - .06, .02, z), (xc - .06, .02, z + 3), (xc + .06, .02, z + 3), (xc + .06, .02, z)], (0, 1, 0), PW)
        if walk:
            for k, sg in enumerate((-1, 1)):
                lo, hi = (x0, x1) if along_x else (z0, z1); cuts = sorted(gaps[k]); t = lo
                for g0, g1 in list(cuts) + [(hi, hi)]:
                    if g0 - t > 1e-6:
                        if along_x:
                            a = z0 - walk if sg < 0 else z1; s.box('paving', t, 0, a, g0, .14, a + walk, skip='b')
                        else:
                            a = x0 - walk if sg < 0 else x1; s.box('paving', a, 0, t, a + walk, .14, g0, skip='b')
                    if g1 > g0:                                              # the junction itself is asphalt
                        if along_x:
                            a = z0 - walk if sg < 0 else z1; s.quad('asphalt', [(g0, 0, a), (g0, 0, a + walk), (g1, 0, a + walk), (g1, 0, a)], (0, 1, 0))
                        else:
                            a = x0 - walk if sg < 0 else x1; s.quad('asphalt', [(a, 0, g0), (a, 0, g1), (a + walk, 0, g1), (a + walk, 0, g0)], (0, 1, 0))
                    t = g1
        s.plan.append(('road', x0, z0, x1, z1, ''))

    def lamp(s, x, z, dx=1.0, dz=0.0, h=8.0):
        s.cyl('steel', x, z, .09, .06, 0, h, 8, (.5, .52, .55), cap=False)
        s.tube('steel', (x, h, z), (x + dx * 1.6, h + .25, z + dz * 1.6), .045, 6, (.5, .52, .55))
        s.box('steel', x + dx * 1.3 - .25, h + .12, z + dz * 1.3 - .25, x + dx * 1.3 + .25 + abs(dx) * .5, h + .26, z + dz * 1.3 + .25 + abs(dz) * .5, (.3, .31, .33))

    def fence(s, pts, h=2.2):
        for (ax, az), (bx, bz) in zip(pts[:-1], pts[1:]):
            L = math.hypot(bx - ax, bz - az); n = max(1, round(L / 2.5)); tu = MATS['fence']['tile'][0]
            nx, nz = -(bz - az) / L, (bx - ax) / L
            for sgn in (1, -1):
                s.quad('fence', [(ax, 0.05, az), (bx, 0.05, bz), (bx, h, bz), (ax, h, az)], (nx * sgn, 0, nz * sgn), uv=[(0, h / tu), (L / tu, h / tu), (L / tu, 0), (0, 0)])
            for k in range(n + 1):
                t = k / n; s.cyl('steel', ax + (bx - ax) * t, az + (bz - az) * t, .035, .035, 0, h + .06, 6, (.45, .47, .5), cap=False)
            s.plan.append(('fence', ax, az, bx, bz, ''))

    # ---- small things of a works site
    def bollard(s, x, z, h=1.0, yellow=True):
        if yellow:
            s.cyl('paint', x, z, .08, .08, 0, h, 10, PY)
        else:
            s.cyl('steel', x, z, .065, .065, 0, h, 10, (.88, .89, .9))

    def rail(s, pts, h=0.75):
        """Crash barrier: posts every 2 m and a beam on the first side of the line."""
        for (ax, az), (bx, bz) in zip(pts[:-1], pts[1:]):
            L = math.hypot(bx - ax, bz - az); n = max(1, round(L / 2.0))
            for k in range(n + 1):
                t = k / n; x, z = ax + (bx - ax) * t, az + (bz - az) * t; s.box('steel', x - .05, 0, z - .05, x + .05, h, z + .05, (.62, .64, .66), skip='b')
            if abs(bx - ax) > abs(bz - az):
                s.box('steel', min(ax, bx), h - .32, az - .1, max(ax, bx), h - .02, az - .05, (.8, .82, .84))
            else:
                s.box('steel', ax - .1, h - .32, min(az, bz), ax - .05, h - .02, max(az, bz), (.8, .82, .84))

    def tree(s, x, z, h=7.5, r=1.2, trunk=2.2, seed=0):
        """A calm, clipped tree: trunk and one crown (an ellipsoid with a little irregularity)."""
        s.cyl('concrete', x, z, .15, .11, 0, trunk + .5, 7, (.42, .33, .25), cap=False)
        rr = np.random.default_rng(1000 + seed); nl, nt = 10, 7; cy, ry = (trunk + h) / 2, (h - trunk) / 2; k = 1 + .3 * (rr.random((nt + 1, nl)) - .5); k[0, :] = k[0, 0]; k[-1, :] = k[-1, 0]
        lob, ph0 = .09, rr.random() * 6.283                                                             # three soft lobes round the crown, widest below the middle
        P, N, UV, C, I = [], [], [], [], []; tu, tv = MATS['grass']['tile']
        for j in range(nt + 1):
            ph = math.pi * j / nt
            for i in range(nl + 1):
                th = 2 * math.pi * i / nl; kk = k[j, i % nl] * (1 + lob * math.sin(3 * th + ph0) * math.sin(ph)) * (1 + .16 * math.sin(ph) * max(0.0, -math.cos(ph))); d = (math.sin(ph) * math.cos(th), math.cos(ph), math.sin(ph) * math.sin(th))
                P.append((x + r * kk * d[0], cy + ry * kk * d[1], z + r * kk * d[2])); n = np.array((d[0] / r, d[1] / ry, d[2] / r)); N.append(n / np.linalg.norm(n))
                UV.append((th * r / tu * 2, ph * ry / tv * 2)); sh = .80 + .20 * (d[1] * .5 + .5); C.append((.74 * sh, .84 * sh, .76 * sh))
        for j in range(nt):
            for i in range(nl):
                a = j * (nl + 1) + i; I += [a, a + 1, a + nl + 2, a, a + nl + 2, a + nl + 1]
        P = np.asarray(P); t0 = np.cross(P[I[4]] - P[I[3]], P[I[5]] - P[I[3]])
        if np.dot(t0, P[I[3]] - np.array((x, cy, z))) < 0:
            I = [q for t in range(0, len(I), 3) for q in (I[t], I[t + 2], I[t + 1])]
        s.add('grass', P, np.asarray(N), np.asarray(UV), np.asarray(C, np.float32), I)

    def hedge(s, x0, z0, x1, z1, h=0.9):
        s.box('grass', x0, 0, z0, x1, h, z1, (.74, .82, .74), skip='b')

    def walllight(s, n, p):
        """Bulkhead light on a wall: p = centre on the wall, n = outward."""
        n = np.asarray(n, float); r = np.cross(-n, (0, 1, 0)); a = np.asarray(p, float) - r * .3; b = np.asarray(p, float) + r * .3 + n * .16
        s.box('steel', min(a[0], b[0]), p[1] - .06, min(a[2], b[2]), max(a[0], b[0]), p[1] + .08, max(a[2], b[2]), (.32, .33, .35))
        s.box('steel', min(a[0], b[0]) + .03, p[1] - .09, min(a[2], b[2]) + .03, max(a[0], b[0]) - .03, p[1] - .06, max(a[2], b[2]) - .03, (1, 1, 1), skip='t')

    def downpipe(s, x, z, y1, y0=0.3):
        s.tube('steel', (x, y1, z), (x, y0, z), .055, 6, (.55, .57, .6))

    def ahu(s, x0, z0, x1, z1, y, h=1.5, col=(.74, .76, .78)):
        """Air handling unit on sleepers, with an intake hood and a supply duct that turns down into the roof."""
        for xx in (x0 + .3, x1 - .5):
            s.box('steel', xx, y, z0, xx + .2, y + .3, z1, (.4, .42, .44), skip='b')
        s.box('clad', x0, y + .3, z0, x1, y + .3 + h, z1, col)
        s.box('clad', x0 - .5, y + .75, z0 + .2, x0, y + .15 + h, z1 - .2, (.6, .62, .64), skip='e')
        s.box('steel', x1, y + .55, z0 + .35, x1 + .9, y + 1.25, z1 - .35, (.7, .72, .74), skip='w')
        s.box('steel', x1 + .2, y, z0 + .35, x1 + .9, y + .55, z1 - .35, (.7, .72, .74), skip='tb')

    def rooffan(s, x, z, y, r=0.42):
        s.cyl('steel', x, z, r, r, y, y + .4, 12, (.66, .68, .7), cap=False); s.cyl('steel', x, z, r * 1.25, .12, y + .4, y + .62, 12, (.56, .58, .6))

    def stack(s, x, z, y, h=6.5, r=0.42):
        s.cyl('steel', x, z, r, r, y, y + h, 14, (.74, .76, .78)); s.cyl('steel', x, z, r + .1, r + .1, y + h - .6, y + h - .45, 14, (.45, .47, .5), cap=False)
        s.box('steel', x - r - .25, y, z - r - .25, x + r + .25, y + .35, z + r + .25, (.5, .52, .54), skip='b')

    def barrier(s, x, z, L, sg=1):
        """Gate barrier: housing at x, arm of length L towards sg along x."""
        s.box('paint', x - .2, 0, z - .2, x + .2, 1.1, z + .2, PY, skip='b')
        a, b = sorted((x + sg * .2, x + sg * (.2 + L))); s.box('paint', a, .93, z - .04, b, 1.03, z + .04, PW)
        for k in range(int(L // 1.0)):
            c0 = x + sg * (.6 + k * 1.0); c, d = sorted((c0, c0 + sg * .45)); s.box('paint', c, .925, z - .045, d, 1.035, z + .045, PR)

    def turnstile(s, x, z, w=1.5, h=2.3):
        for dx in (0, w):
            s.box('steel', x + dx - .06, 0, z - .06, x + dx + .06, h, z + .06, (.6, .62, .64), skip='b')
        s.box('steel', x - .06, h, z - .5, x + w + .06, h + .12, z + .5, (.5, .52, .54))
        s.cyl('steel', x + w / 2, z, .05, .05, 0, h, 8, (.7, .72, .74), cap=False)
        for k in range(7):
            y = .3 + k * .3
            for a in (0.3, 2.394, 4.489):
                s.tube('steel', (x + w / 2, y, z), (x + w / 2 + math.cos(a) * .62, y, z + math.sin(a) * .62), .017, 5, (.78, .8, .82))

    def line(s, a, b, w=0.12, col=PW, y=0.02):
        """Painted line on the ground from a to b (x, z)."""
        a = np.asarray(a, float); b = np.asarray(b, float); d = b - a; n = np.array((-d[1], d[0])) / np.linalg.norm(d) * w / 2
        s.quad('paint', [(a[0] + n[0], y, a[1] + n[1]), (b[0] + n[0], y, b[1] + n[1]), (b[0] - n[0], y, b[1] - n[1]), (a[0] - n[0], y, a[1] - n[1])], (0, 1, 0), col)

    def groundstrip(s, tile, x0, z0, x1, z1, y=0.02):
        """Atlas tile lying on the ground, its long side along the longer side of the rectangle."""
        if (z1 - z0) > (x1 - x0):
            s.decal(tile, (x0, y, z0), (x0, y, z1), (x1, y, z1), (x1, y, z0), (0, 1, 0))
        else:
            s.decal(tile, (x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), (0, 1, 0))


# ------------------------------------------------------------------ the site
def site():
    B = Build(); J = dict(version=2, openings=[], walk=[], views={})
    G, DG, W, BL, AN = (.80, .82, .84), (.47, .50, .53), (.93, .94, .94), (.36, .52, .68), (.30, .33, .36)   # light grey, mid grey, white, accent blue, anthracite

    # Bau 3 as the interior has it (sim/art-shell.js, sim/scene.js): outer faces of its walls, floors, windows
    X0, X1, ZN, ZS, HH = -18.6, 18.0, -5.45, 4.9, 19.2; AZ, AH = 14.95, 5.3; RW, RH = AH - .25, HH - .25   # production block; wing with the hall and rooms; roof levels
    FL = (4.5, 9.0, 13.5); WY = [(f + 1.0, f + 2.9) for f in FL]                                           # ribbon windows of the upper floors
    GS = [(-17.5 + 3.5 * k, -14.8 + 3.5 * k) for k in range(10)]                                           # the ten hall windows in the south wall, y 1.5 .. 3.6
    EW = [-1.85, 0.0, 1.85]                                                                                # mullions of the glazed east gable (z)
    J['b0'] = dict(x0=X0, z0=ZN, x1=X1, z1=AZ, h=HH, wing=dict(z0=ZS, h=AH))

    # ground: valley floor (grass) and the paved site (no quad overlaps a road)
    B.quad('grass', [(-900, -.05, -900), (-900, -.05, 900), (900, -.05, 900), (900, -.05, -900)], (0, 1, 0))
    for r in ((18.0, -6.0, 25.5, 20.5), (36.5, -6.0, 44.0, 21.0), (-46.0, -21.0, X0, 20.5), (X0, -21.0, 18.0, ZN), (18.0, -21.0, 25.5, -6.0), (X0, AZ, 18.0, 16.6)):
        B.quad('paving', [(r[0], 0, r[1]), (r[0], 0, r[3]), (r[2], 0, r[3]), (r[2], 0, r[1])], (0, 1, 0)); B.plan.append(('paved', *r, ''))
    J['walk'] += [[18.0, -6.0, 27.5, 21.0], [27.5, -6.0, 44.0, 21.0], [-36.0, -8.0, X0, 10.0],
                  [27.5, -14.0, 34.6, 57.0]]      # the site road: from the gate lodge up to the forecourt and on to the tank farm corner

    # ---- Bau 3, facades (group b0w): the openings are the interior's windows; doors are closed doors
    B.grp = 'b0w_'
    mull = lambda a0, a1: [float(m) for m in np.arange(math.ceil(a0 / 3.5) * 3.5, a1, 3.5) if a0 + .3 < m < a1 - .3]
    B.facade('clad', 'n', ZN, X0, X1, 0, HH, [(-16.6, 16.6, 16.65, 17.75, 'glass'), (9.5, 10.5, 0, 2.1, 'tile:pdoor')], G, plinth=.6)
    B.facade('clad', 'e', X1, ZN, ZS, 0, HH, [(-3.7, 3.7, .9, 4.2, 'frame', EW)] + [(-3.7, 3.7, a, b, 'frame', EW) for a, b in WY], G, plinth=.6)
    B.facade('clad', 'w', X0, ZN, ZS, 0, HH, [(-2.4, 2.4, 0, 4.3, 'tile:door'), (3.3, 4.3, 0, 2.1, 'tile:pdoor')], G, plinth=.6)
    B.facade('clad', 's', ZS, X0, X1, RW, HH, [h for a, b in WY for h in ((-18.0, -16.5, a, b, 'frame', []), (-14.3, 17.75, a, b, 'frame', mull(-14.3, 17.75)))], G)
    B.facade('panel', 's', AZ, X0, X1, 0, AH, [(a, b, 1.5, 3.6, 'frame', [(a + b) / 2]) for a, b in GS], W, plinth=.5)
    B.facade('panel', 'e', X1, ZS, AZ, 0, AH, [(9.5, 11.3, 0, 2.45, 'tile:entry')], W, plinth=.5)
    B.facade('panel', 'w', X0, ZS, AZ, 0, AH, [(8.0, 11.6, 0, 3.6, 'tile:door')], W, plinth=.5)
    B.wallsign('b3', (1, 0, 0), (X1, 8.7, 0.0), 6.4, 1.6); B.wallsign('n3', (1, 0, 0), (X1, 17.72, 2.55), 2.2, 2.2)       # the gable towards the forecourt
    B.wallsign('b3', (1, 0, 0), (X1, 4.45, 10.4), 3.2, .8); B.wallsign('nosmoke', (1, 0, 0), (X1, 1.65, 12.0), .36, .36); B.wallsign('reader', (1, 0, 0), (X1, 1.2, 11.62), .32, .16)
    B.wallsign('dock', (-1, 0, 0), (X0, 5.6, 0.0), 5.0, 1.25); B.wallsign('goods', (-1, 0, 0), (X0, 4.6, 9.8), 3.4, .85)
    for f in (0.0, 4.5, 9.0):                                                                                # exhaust and intake grilles, north side
        for x in (-12.0, -4.0, 4.0, 12.0):
            B.wallsign('louvre', (0, 0, -1), (x, f + 3.3, ZN), 2.4, 1.2)
    for y in (7.8, 12.3):
        B.wallsign('louvre', (-1, 0, 0), (X0, y, -4.0), 2.0, 1.0)
    J['openings'] = [dict(id='hall-east', side='e', c=X1, a0=-3.7, a1=3.7, y0=.9, y1=4.2, kind='glass'),
                     dict(id='entrance', side='e', c=X1, a0=9.5, a1=11.3, y0=0.0, y1=2.45, kind='door'),
                     dict(id='dock-gate', side='w', c=X0, a0=-2.4, a1=2.4, y0=0.0, y1=4.3, kind='door'),
                     dict(id='goods-in', side='w', c=X0, a0=8.0, a1=11.6, y0=0.0, y1=3.6, kind='door'),
                     dict(id='hall-south', side='s', c=AZ, a0=GS[0][0], a1=GS[-1][1], y0=1.5, y1=3.6, kind='glass', spans=[[round(a, 2), round(b, 2)] for a, b in GS])]
    J['openings'] += [dict(id='south-%d' % (k + 1), side='s', c=ZS, a0=-18.0, a1=17.75, y0=a, y1=b, kind='glass', spans=[[-18.0, -16.5], [-14.3, 17.75]]) for k, (a, b) in enumerate(WY)]
    J['openings'] += [dict(id='east-%d' % (k + 1), side='e', c=X1, a0=-3.7, a1=3.7, y0=a, y1=b, kind='glass') for k, (a, b) in enumerate(WY)]
    J['openings'] += [dict(id='north-top', side='n', c=ZN, a0=-16.6, a1=16.6, y0=16.65, y1=17.75, kind='mirror')]

    # ---- Bau 3, roofs and what stands on or hangs off the building (group b0r)
    B.grp = 'b0r_'
    B.quad('roof', [(X0, RH, ZN), (X0, RH, ZS), (X1, RH, ZS), (X1, RH, ZN)], (0, 1, 0)); B.parapet(X0, ZN, X1, ZS, HH)
    TX0, TX1, TZ = -16.7, -14.1, 6.8                                                                         # lift and hoist shaft on the south face (the gap in the interior's facade)
    for (a, b, c, d) in ((X0, ZS, TX0, AZ), (TX0, TZ, TX1, AZ), (TX1, ZS, X1, AZ)):
        B.quad('roof', [(a, RW, b), (a, RW, d), (c, RW, d), (c, RW, b)], (0, 1, 0))
    B.parapet(X0, ZS, X1, AZ, AH, 'sew'); B.box('clad', TX0, RW, ZS, TX1, HH - 1.2, TZ, G, skip='bn', top='roof')
    B.box('steel', X1, 2.75, 8.9, X1 + 2.6, 2.95, 11.9, (.32, .34, .37), skip='w')                              # entrance canopy
    for z in (9.1, 11.7):
        B.cyl('steel', X1 + 2.4, z, .06, .06, 0, 2.75, 8, (.4, .42, .45), cap=False)
    B.box('steel', X0 - 2.8, 4.5, -3.4, X0, 4.75, 3.4, (.32, .34, .37), skip='e'); B.box('steel', X0 - 2.4, 3.8, 7.6, X0, 4.0, 12.0, (.32, .34, .37), skip='e')   # dock and goods-in canopies
    for x in (-7.4, 6.6):
        B.downpipe(x, AZ + .09, RW, .3)
    for z in (ZN + .4, ZS - .3):
        B.downpipe(X1 + .09, z, RH, .3)
    for x in (-17.9, 17.4):
        B.downpipe(x, ZN - .09, RH, .3)
    B.walllight((1, 0, 0), (X1, 2.5, 9.2)); B.walllight((0, 0, -1), (10.0, 2.5, ZN))
    for z in (-2.95, 2.95, 7.6, 12.0):
        B.walllight((-1, 0, 0), (X0, 3.3 if z > 5 else 3.7, z))
    B.ahu(-9.6, 10.2, -5.4, 11.8, RW); B.ahu(6.4, 10.2, 10.6, 11.8, RW)                                        # roof of the wing: seen from the upper floors
    B.box('steel', 13.3, RW, 8.3, 15.7, RW + .25, 9.4, (.4, .42, .44), skip='tb'); B.box('clad', 13.2, RW + .25, 8.2, 15.8, RW + 1.9, 9.5, (.7, .72, .74))   # chiller
    for x in (13.85, 15.15):
        B.cyl('steel', x, 8.85, .5, .5, RW + 1.9, RW + 2.0, 14, (.3, .31, .33))
    B.tube('pipe', (13.2, RW + .2, 8.9), (11.25, RW + .2, 8.9), .05, 6); B.tube('pipe', (11.25, RW + .2, 8.9), (11.25, RW + .2, 10.55), .05, 6)
    for x, z in ((-1.2, 12.6), (1.6, 12.6), (-12.8, 9.0), (3.0, 8.2)):
        B.rooffan(x, z, RW)
    B.ahu(-12.0, -2.4, -7.6, -.6, RH, 1.7); B.ahu(2.0, -2.4, 6.4, -.6, RH, 1.7); B.stack(-2.6, -3.4, RH); B.stack(-.6, -3.4, RH, 7.5); B.rooffan(12.5, 2.0, RH); B.rooffan(-15.0, 1.5, RH)
    B.grp = ''
    B.plan.append(('block', X0, ZN, X1, ZS, 'Bau 3 · Produktion')); B.plan.append(('block', X0, ZS, X1, AZ, 'Bau 3 · Betriebsräume'))

    # ---- at the doors of Bau 3
    for z in (8.6, 9.8, 11.0, 12.2):                                                                         # entrance: bollards at the kerb, a foot grate
        B.bollard(22.2, z, .95, yellow=False)
    B.groundstrip('grate', X1 + .1, 9.7, X1 + 1.1, 11.1)
    B.quad('steel', [(X0 - 1.8, .03, -2.0), (X0 - 1.8, .03, 2.0), (X0, .03, 2.0), (X0, .03, -2.0)], (0, 1, 0), (.42, .44, .46))      # dock leveller with its warning edge
    for k in range(4):
        B.groundstrip('hazard', X0 - 2.05, -2.0 + k, X0 - 1.8, -1.0 + k)
    for sg in (-1, 1):
        B.box('paint', X0 - .14, .45, sg * 2.62 - .13, X0, 1.0, sg * 2.62 + .13, PK, skip='e'); B.bollard(X0 - .5, sg * 2.95)
    for z in (7.55, 12.05):
        B.bollard(X0 - .5, z)
    for z in list(range(-3, 3)) + [7.8, 8.8, 9.8, 10.8]:                                                     # slot drain in front of both doors
        B.groundstrip('grate', X0 - 2.5, z, X0 - 2.25, z + 1.0)
    kx0, kx1 = X0 - 9.5, X0 - 2.7                                                                            # keep-clear box in the yard
    for a, b in (((kx0, -3.2), (kx1, -3.2)), ((kx0, 3.2), (kx1, 3.2)), ((kx0, -3.2), (kx0, 3.2)), ((kx1, -3.2), (kx1, 3.2)), ((kx0, -3.2), (kx1, 3.2)), ((kx0, 3.2), (kx1, -3.2))):
        B.line(a, b, .12, PY)
    # liquid nitrogen for inerting, at the north-east corner
    B.cyl('concrete', 21.2, -12.8, 1.7, 1.7, 0, .25, 16); B.cyl('tank', 21.2, -12.8, .25, 1.1, .7, 1.2, 20, cap=False); B.cyl('tank', 21.2, -12.8, 1.1, 1.1, 1.2, 7.4, 20, cap=False); B.cyl('tank', 21.2, -12.8, 1.1, .2, 7.4, 7.95, 20)
    for a in (0.5, 2.6, 4.7):
        px, pz = 21.2 + math.cos(a) * .9, -12.8 + math.sin(a) * .9; B.box('steel', px - .07, .25, pz - .07, px + .07, 1.25, pz + .07, (.5, .52, .55), skip='b')
    B.box('steel', 20.5, .25, -10.4, 21.9, 3.4, -9.2, (.84, .86, .88), skip='b'); B.box('concrete', 20.3, 0, -10.6, 22.1, .25, -9.0, skip='b')              # ambient vaporiser
    B.tube('pipe', (21.2, 1.0, -11.7), (21.2, 1.0, -10.4), .05, 6); B.wallsign('n2', (1, 0, 0), (22.3, 3.2, -12.8), 1.3, .65, .03)
    for z in (-14.4, -11.6, -8.8):
        B.bollard(23.0, z)
    B.coll.append([19.5, -14.5, 23.0, -8.8]); B.plan.append(('tank', 20.1, -13.9, 22.3, -11.7, ''))
    J['views'] = dict(forecourt=[33.0, 1.68, 14.0, 12.0, 2.2, 9.0], gate=[31.0, 1.68, 40.0, 18.0, 3.0, 8.0], dock=[-34.0, 1.68, 2.0, -18.0, 3.0, 0.0],
                      hall_east=[14.0, 1.68, 0.0, 40.0, 4.0, -8.0], aerial=[92.0, 58.0, 84.0, 4.0, 4.0, -8.0], tankfarm=[30.0, 1.68, -10.0, 54.0, 6.0, -34.0],
                      entrance=[24.6, 1.68, 13.4, 18.0, 2.0, 10.0], arrival=[31.0, 1.68, 24.0, 16.0, 5.0, 4.0], south=[4.0, 1.68, 24.5, -2.0, 4.0, 5.0],
                      f1_south=[2.0, 6.2, 3.2, 6.0, 4.6, 40.0], f2_east=[11.0, 10.7, 0.5, 60.0, 4.0, -6.0])

    # neighbours
    B.block('Bau 5 · Wirkstoffe', -30, -52, 22, -28, 26.0, 6, DG, sign=('b5', 's', 7.0, 1.75))
    B.block('Bau 7 · Abfüllung', 46, -6, 86, 26, 17.0, 4, G, mat='panel', sign=('b7', 'w', 7.0, 1.75))
    B.block('Lager', -86, -30, -48, 20, 12.5, 2, W, win=0, units=False, sign=('lager', 'e', 4.0, 2.0))
    B.block('Verwaltung', 40, 36, 72, 50, 14.5, 4, AN, mat='panel', sill=0.5, win=2.6, sign=('adm', 'w', 6.0, 1.5))
    B.block('Energiezentrale', -72, -64, -50, -44, 11.0, 2, DG, win=0)
    for k in range(4):                                                                                        # roller doors of the warehouse, east side
        z = -24 + k * 11.0; B.quad('steel', [(-47.94, 0, z), (-47.94, 0, z + 4.2), (-47.94, 4.4, z + 4.2), (-47.94, 4.4, z)], (1, 0, 0), (.36, .5, .66))
    B.cyl('concrete', -61, -70, 1.5, 1.15, 0, 62, 20, (.78, .78, .77)); B.cyl('steel', -61, -70, 1.75, 1.75, 40, 40.25, 20, (.4, .42, .45))   # main stack
    for x in (16.5, 19.5):                                                                                    # two slender exhaust stacks on Bau 5
        B.cyl('steel', x, -31.5, .55, .5, 26.0, 46.0, 14, (.7, .72, .74))
    for k in range(4):                                                                                        # silos on a steel frame beside the warehouse
        cx, cz = -44.6, -9.5 + k * 4.4
        B.cyl('tank', cx, cz, 1.9, 1.9, 5.0, 19.0, 20, cap=False); B.cyl('tank', cx, cz, 1.9, .2, 19.0, 19.5, 20); B.cyl('tank', cx, cz, .35, 1.9, 2.6, 5.0, 20, cap=False)
        for dx, dz in ((-1.5, -1.5), (1.5, -1.5), (1.5, 1.5), (-1.5, 1.5)):
            B.box('steel', cx + dx - .1, 0, cz + dz - .1, cx + dx + .1, 5.2, cz + dz + .1, (.5, .52, .55), skip='b')
    B.box('steel', -46.6, 19.5, -11.2, -42.6, 19.62, 5.4, (.5, .52, .55)); B.coll.append([-46.8, -11.7, -42.4, 5.9]); B.plan.append(('tank', -46.8, -11.7, -42.4, 5.9, 'Silos'))

    # tank farm behind a bund wall, north-east
    TX0, TZ0, TX1, TZ1 = 38.0, -50.0, 74.0, -22.0
    for (a, b, c, d) in ((TX0, TZ0, TX1, TZ0 + .3), (TX0, TZ1 - .3, TX1, TZ1), (TX0, TZ0, TX0 + .3, TZ1), (TX1 - .3, TZ0, TX1, TZ1)):
        B.box('concrete', a, 0, b, c, 1.25, d, skip='b')
    B.quad('concrete', [(TX0, .02, TZ0), (TX0, .02, TZ1), (TX1, .02, TZ1), (TX1, .02, TZ0)], (0, 1, 0), (.9, .9, .9)); B.plan.append(('bund', TX0, TZ0, TX1, TZ1, 'Tanklager')); B.coll.append([TX0, TZ0, TX1, TZ1])
    for k, (r, h) in enumerate(((3.1, 12.5), (3.1, 12.5), (2.5, 10.0), (2.5, 10.0), (3.4, 14.0), (2.2, 9.0), (2.2, 9.0), (2.8, 11.0))):
        B.tank(TX0 + 5.5 + (k % 4) * 8.2, TZ0 + 7.0 + (k // 4) * 13.0, r, h)
    B.box('steel', TX0 + 2.5, 9.4, TZ0 + 13.2, TX1 - 3.0, 9.5, TZ0 + 14.4, (.5, .52, .55))                    # catwalk between the rows
    for x in np.arange(TX0 + 3, TX1 - 3, 8.2):
        B.box('steel', x - .08, 0, TZ0 + 13.7, x + .08, 9.4, TZ0 + 13.9, (.5, .52, .55), skip='b')
    B.rail([(37.3, -49.0), (37.3, -23.0)]); B.postsign('tank', 56.0, -21.3, (0, 0, 1), 4.0, 1.0, 2.2); B.postsign('tank', 37.7, -36.0, (-1, 0, 0), 4.0, 1.0, 2.4)

    # pipe bridges: the spine along the north road, a branch to the hall, one to the tank farm, one across the dock yard
    B.piperack(-64, -15.5, 80, -15.5, y=6.6)
    B.piperack(24.5, -15.5, 24.5, -5.0, y=6.6, w=2.4, tiers=1); B.piperack(56.0, -22.0, 56.0, -15.5, y=6.6, w=2.4, tiers=1); B.piperack(-36.0, -15.5, -36.0, 10.0, y=6.6, w=2.4, tiers=1)
    for k, z in enumerate((-4.95, -4.6, -4.25)):                                                              # from the branch into the east wall, beside the windows
        x = 23.9 + k * .35; B.tube('pipe', (x, 6.9, -5.0), (x, 6.9, z), .12, 8); B.tube('pipe', (x, 6.9, z), (X1, 6.9, z), .12, 8)

    # roads, crossings, car park
    B.road(27.5, -90, 34.5, 60, gaps=(((-27.5, -21.0), (20.5, 26.5)), ((26.5, 33.0),)))
    B.road(-46.0, -27.5, 25.5, -21.0, walk=0); B.road(36.5, 26.5, 110, 33.0, walk=0); B.road(-46.0, 20.5, 25.5, 26.5, walk=0)
    for x in np.arange(28.0, 34.2, 1.0):                                                                      # pedestrian crossing from the forecourt (yellow, as in Switzerland)
        B.quad('paint', [(x, .026, 8.5), (x, .026, 11.5), (x + .5, .026, 11.5), (x + .5, .026, 8.5)], (0, 1, 0), PY)
    B.line((25.1, 23.6), (25.1, 26.4), .4); B.line((25.1, -24.15), (25.1, -21.1), .4); B.line((36.9, 26.6), (36.9, 29.65), .4)     # stop lines at the main road
    B.quad('asphalt', [(-30, 0, 35), (-30, 0, 52), (20, 0, 52), (20, 0, 35)], (0, 1, 0)); B.quad('asphalt', [(14, 0, 26.5), (14, 0, 35), (20, 0, 35), (20, 0, 26.5)], (0, 1, 0))
    B.plan.append(('road', -30, 35, 20, 52, 'Parkplatz')); B.plan.append(('road', 14, 26.5, 20, 35, ''))
    for x in np.arange(-28.0, 18.5, 2.6):
        for z in (35.6, 46.4):
            B.quad('paint', [(x - .05, .02, z), (x - .05, .02, z + 5.0), (x + .05, .02, z + 5.0), (x + .05, .02, z)], (0, 1, 0), PW)
    for z in np.arange(-78, 56, 22.0):
        B.lamp(26.4, z, 1.0, 0.0)
    for x in np.arange(-80, 20, 26.0):
        B.lamp(x, -20.2, 0.0, -1.0)
    B.lamp(-18.0, 34.3, 0.0, 1.0); B.lamp(4.0, 34.3, 0.0, 1.0)

    # the gate: lodge, barriers, turnstile, fence
    B.fence([(-100, 56.0), (25.44, 56.0)]); B.fence([(35.0, 56.0), (112, 56.0), (112, -96), (-100, -96), (-100, 56.0)])
    B.block('Pforte', 36.0, 52.0, 41.0, 55.6, 3.3, 1, AN, mat='panel', sill=0.9, win=1.4, units=False); B.wallsign('gate', (-1, 0, 0), (36.0, 3.09, 53.8), 1.6, .4)
    B.barrier(27.3, 55.6, 3.3, 1); B.barrier(34.7, 56.4, 3.3, -1); B.turnstile(25.5, 56.0)
    B.postsign('speed', 26.3, 50.0, (0, 0, 1), .6, .6, 2.6); B.postsign('dir', 37.1, 46.0, (0, 0, 1), 1.6, .8, 2.4); B.postsign('visitor', 20.8, 27.6, (1, 0, 0), 1.2, .6, 2.3)

    # green: lawns with clipped hedges, a few trees (kept low and calm)
    for (x0, z0, x1, z1) in ((-18.0, 16.6, 17.0, 20.0), (-44.0, 28.5, 13.0, 32.5), (37.5, -4.0, 44.5, 20.0)):
        B.box('grass', x0, 0, z0, x1, .12, z1, (1.0, 1.0, .96), skip='b'); B.plan.append(('lawn', x0, z0, x1, z1, ''))
    B.hedge(-18.0, 19.3, 17.0, 20.0, .8); B.hedge(-44.0, 28.5, 13.0, 29.2, .9)
    for k, z in enumerate((-1.0, 4.0, 14.0, 19.0)):
        B.tree(41.0, z, 7.6, 1.7, 2.4, k)
    for k, x in enumerate((-38.0, -27.0, -16.0, -5.0, 7.0)):
        B.tree(x, 31.0, 6.5, 2.0, 2.2, 10 + k)
    for k, x in enumerate((44.0, 52.0, 60.0)):
        B.tree(x, 34.6, 7.0, 1.6, 2.3, 20 + k)
    B.postsign('assembly', 1.0, 30.2, (0, 0, -1), 1.6, .8, 2.4)

    backdrop(B)
    return B, J


def backdrop(B, R=360.0):
    """Valley walls and peaks as two rings round the viewer (unlit, hazed by distance) and the sky dome. The valley runs east-west."""
    n = 360; th = np.linspace(0, 2 * math.pi, n + 1); r = np.random.default_rng(7)

    def profile(base, amp, octs, seed):
        rr = np.random.default_rng(seed); e = np.zeros(n + 1)
        for o in range(octs):
            f = 3 * 2 ** o; ph = rr.uniform(0, 2 * math.pi); a = amp / 1.75 ** o
            e += a * (1 - np.abs(np.sin(th * f / 2 + ph))) if o < 2 else a * np.sin(th * f + ph)
        ns = np.abs(np.cos(th)) ** 1.5                                     # high to the north and south (z axis), open along the valley
        return np.maximum(0.004, (base + e) * (0.18 + 0.82 * ns))
    for k, (base, amp, octs, seed, c0, c1, rad) in enumerate(((.30, .17, 6, 11, (.56, .63, .70), (.74, .79, .85), R), (.12, .09, 5, 23, (.33, .41, .37), (.47, .54, .52), R * .93))):
        e = profile(base, amp, octs, seed); top = rad * np.tan(e)
        P = np.concatenate([np.stack([rad * np.sin(th), np.full(n + 1, -6.0), -rad * np.cos(th)], 1), np.stack([rad * np.sin(th), top, -rad * np.cos(th)], 1)])
        snow = np.clip((e - .33) / .07, 0, 1)[:, None] if k == 0 else 0
        C = np.concatenate([np.tile(c0, (n + 1, 1)) * .96 + .04, np.tile(c1, (n + 1, 1)) * (1 - snow) + np.array((.95, .96, .98)) * snow]).astype(np.float32)
        I = []
        for i in range(n):
            I += [i, n + 1 + i, n + 2 + i, i, n + 2 + i, i + 1]
        if np.dot(np.cross(P[n + 1] - P[0], P[1] - P[0]), -P[0]) < 0:      # faces look inwards, at the viewer
            I = [j for t in range(0, len(I), 3) for j in (I[t], I[t + 2], I[t + 1])]
        g = B.m.setdefault('backdrop', dict(p=[], n=[], uv=[], c=[], i=[], k=0))
        g['p'].append(P.astype(np.float32)); g['n'].append(np.tile((0, 1, 0), (len(P), 1)).astype(np.float32)); g['uv'].append(np.zeros((len(P), 2), np.float32))
        g['c'].append(C); g['i'].append(np.asarray(I, np.uint32) + g['k']); g['k'] += len(P)
    ns, nt = 48, 14; Rs = R * 1.06; P, UV, I = [], [], []
    for j in range(nt + 1):
        el = -0.06 + (math.pi / 2 + 0.06) * j / nt
        for i in range(ns + 1):
            a = 2 * math.pi * i / ns; P.append((Rs * math.cos(el) * math.sin(a), Rs * math.sin(el), -Rs * math.cos(el) * math.cos(a))); UV.append((i / ns, 1 - j / nt))
    for j in range(nt):
        for i in range(ns):
            a = j * (ns + 1) + i; I += [a, a + 1, a + ns + 2, a, a + ns + 2, a + ns + 1]
    P = np.asarray(P)
    if np.dot(np.cross(P[I[1]] - P[I[0]], P[I[2]] - P[I[0]]), -P[I[0]]) < 0:
        I = [j for t in range(0, len(I), 3) for j in (I[t], I[t + 2], I[t + 1])]
    B.add('sky', P, np.tile((0, -1, 0), (len(P), 1)), UV, (1, 1, 1), I)


# ------------------------------------------------------------------ textures (tiling, generated)
def fbm(n, octaves=5, seed=0, base=4):
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp = 1.0; tot = 0
    for o in range(octaves):
        k = base * 2 ** o
        if k > n:
            break
        g = r.random((k, k)); x = np.arange(n) * k / n; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); j = (i + 1) % k
        a = g[np.ix_(i, i)] * (1 - f)[None, :] + g[np.ix_(i, j)] * f[None, :]; b = g[np.ix_(j, i)] * (1 - f)[None, :] + g[np.ix_(j, j)] * f[None, :]
        out += amp * (a * (1 - f)[:, None] + b * f[:, None]); tot += amp; amp *= 0.5
    return out / tot


def nrm_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2)[:, :, None]
    return Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8), 'RGB')


def rgb(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGB')


def atlas():
    """The detail atlas: wayfinding and safety signs (German, synthetic names), doors, grilles, paint. Layout: TILES."""
    im = Image.new('RGB', (AT, AT), (128, 132, 136)); d = ImageDraw.Draw(im); fonts = {}

    def bold(sz):
        if sz not in fonts:
            p = next((q for q in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(q)), None)
            fonts[sz] = ImageFont.truetype(p, sz) if p else ImageFont.load_default()
        return fonts[sz]

    def sign(name, lines, bg=(47, 93, 138), fg=(255, 255, 255), edge=True, k=0.62):
        x0, y0, x1, y1 = TILES[name]; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=bg); m = 12 if edge else 4
        if edge:
            d.rectangle([x0 + 6, y0 + 6, x1 - 7, y1 - 7], outline=fg, width=3)
        lines = lines if isinstance(lines, (list, tuple)) else [lines]; hh = (y1 - y0 - 2 * m) / len(lines)
        for i, t in enumerate(lines):
            sz = int(hh * k)
            while sz > 8 and d.textlength(t, font=bold(sz)) > (x1 - x0) - (44 if edge else 12):
                sz -= 2
            d.text(((x0 + x1) / 2, y0 + m + hh * (i + .5)), t, fill=fg, font=bold(sz), anchor='mm')
    sign('b3', 'Bau 3 · Produktion'); sign('b5', 'Bau 5 · Wirkstoffe'); sign('b7', 'Bau 7 · Abfüllung'); sign('adm', 'Verwaltung · Empfang')
    sign('dock', 'Anlieferung Bau 3'); sign('goods', 'Wareneingang Rohstoffe'); sign('tank', 'Tanklager · Zutritt nur für Befugte', (242, 194, 0), (20, 20, 20)); sign('gate', 'Pforte · Anmeldung')
    sign('lager', 'Lager'); sign('dir', ['↑ Bau 3 Produktion', '← Anlieferung', '→ Besucher P']); sign('visitor', 'P Besucher'); sign('assembly', 'Sammelplatz', (0, 122, 61))
    sign('n3', '3', k=.86); sign('n2', 'Stickstoff', edge=False, k=.5)
    # sectional door: ribbed panels, a row of small windows, side guides, floor seal
    x0, y0, x1, y1 = TILES['door']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(196, 200, 203))
    for yy in range(y0, y1, 32):
        d.line([x0, yy, x1, yy], fill=(140, 145, 150), width=2); d.line([x0, yy + 3, x1, yy + 3], fill=(222, 225, 227), width=1)
    for k in range(4):
        d.rectangle([x0 + 28 + k * 56, y0 + 74, x0 + 60 + k * 56, y0 + 90], fill=(38, 48, 58), outline=(90, 95, 100))
    d.rectangle([x0, y1 - 8, x1 - 1, y1 - 1], fill=(40, 40, 42)); d.rectangle([x0, y0, x0 + 5, y1 - 1], fill=(110, 115, 120)); d.rectangle([x1 - 6, y0, x1 - 1, y1 - 1], fill=(110, 115, 120))
    # weather louvre
    x0, y0, x1, y1 = TILES['louvre']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(150, 155, 160))
    for yy in range(y0 + 12, y1 - 14, 12):
        d.rectangle([x0 + 10, yy, x1 - 11, yy + 5], fill=(84, 89, 94)); d.line([x0 + 10, yy + 6, x1 - 11, yy + 6], fill=(192, 196, 200))
    d.rectangle([x0, y0, x1 - 1, y1 - 1], outline=(105, 110, 115), width=8)
    # glazed entrance: frame, fanlight, two leaves with push bars and kick plates
    x0, y0, x1, y1 = TILES['entry']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(58, 62, 66))

    def pane(a, b, c, e):
        for yy in range(b, e):
            t = (yy - y0) / (y1 - y0); d.line([a, yy, c, yy], fill=(int(52 + 44 * t), int(70 + 46 * t), int(86 + 44 * t)))
    pane(x0 + 10, y0 + 10, x1 - 11, y0 + 46); pane(x0 + 10, y0 + 54, x0 + 124, y1 - 34); pane(x0 + 132, y0 + 54, x1 - 11, y1 - 34)
    for a, b in ((x0 + 10, x0 + 124), (x0 + 132, x1 - 11)):
        d.rectangle([a, y1 - 34, b, y1 - 10], fill=(124, 129, 134)); d.rectangle([a + 12, y0 + 150, b - 12, y0 + 156], fill=(206, 210, 214))
    # steel door with a vision panel
    x0, y0, x1, y1 = TILES['pdoor']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(118, 124, 130), outline=(70, 74, 78), width=4)
    d.rectangle([x0 + 20, y0 + 18, x0 + 44, y0 + 48], fill=(40, 52, 62)); d.rectangle([x0 + 47, y0 + 66, x0 + 56, y0 + 70], fill=(212, 214, 216)); d.rectangle([x0 + 6, y1 - 20, x1 - 7, y1 - 7], fill=(150, 154, 158))
    # speed limit and no smoking (plates with a red ring)
    for name in ('speed', 'nosmoke'):
        x0, y0, x1, y1 = TILES[name]; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(214, 217, 220)); d.ellipse([x0 + 8, y0 + 8, x1 - 9, y1 - 9], fill=(190, 30, 30)); d.ellipse([x0 + 22, y0 + 22, x1 - 23, y1 - 23], fill=(250, 250, 250))
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        if name == 'speed':
            d.text((cx, cy), '20', fill=(20, 20, 20), font=bold(48), anchor='mm')
        else:
            d.rectangle([cx - 26, cy - 5, cx + 16, cy + 5], fill=(30, 30, 30)); d.rectangle([cx + 16, cy - 5, cx + 26, cy + 5], fill=(170, 80, 40)); d.line([x0 + 30, y0 + 30, x1 - 31, y1 - 31], fill=(190, 30, 30), width=11)
    x0, y0, x1, y1 = TILES['hazard']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(242, 194, 0))
    for xx in range(x0 - 64, x1, 64):
        d.polygon([(xx, y1), (xx + 32, y1), (xx + 96, y0), (xx + 64, y0)], fill=(24, 24, 24))
    d.rectangle([0, y1, AT, y1 + 63], fill=(128, 132, 136)); d.rectangle([x1, y0, x1 + 31, y1], fill=(128, 132, 136)); d.rectangle([x0 - 64, y0, x0 - 1, y1 - 1], fill=(250, 250, 250))   # (the stripes ran over the neighbours)
    x0, y0, x1, y1 = TILES['nosmoke']; d.rectangle([x1 - 1, y0, x1, y1 - 1], fill=(214, 217, 220))
    x0, y0, x1, y1 = TILES['band']
    for k in range(8):
        d.rectangle([x0 + k * 32, y0, x0 + k * 32 + 31, y1 - 1], fill=(200, 36, 32) if k % 2 == 0 else (245, 245, 242))
    x0, y0, x1, y1 = TILES['grate']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(58, 60, 62))
    for yy in range(y0 + 9, y1 - 9, 12):
        d.rectangle([x0 + 9, yy, x1 - 10, yy + 5], fill=(22, 23, 24))
    d.rectangle([x0, y0, x1 - 1, y1 - 1], outline=(122, 126, 130), width=4)
    x0, y0, x1, y1 = TILES['fan']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(70, 73, 76)); d.ellipse([x0 + 8, y0 + 8, x1 - 9, y1 - 9], fill=(30, 31, 33))
    for r in (50, 36, 22, 8):
        d.ellipse([(x0 + x1) // 2 - r, (y0 + y1) // 2 - r, (x0 + x1) // 2 + r, (y0 + y1) // 2 + r], outline=(112, 116, 120), width=3)
    x0, y0, x1, y1 = TILES['white']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(255, 255, 255))
    x0, y0, x1, y1 = TILES['lamp']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(255, 248, 228))
    x0, y0, x1, y1 = TILES['reader']; d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(34, 36, 40)); d.rounded_rectangle([x0 + 30, y0 + 12, x0 + 86, y0 + 52], 6, outline=(126, 132, 140), width=3); d.ellipse([x0 + 100, y0 + 26, x0 + 112, y0 + 38], fill=(60, 220, 110))
    return im


def textures():
    T = {}; n = 512; u = (np.arange(n) + .5) / n
    # trapezoidal sheet: 4 ribs per metre, vertical; light streaks down the sheet
    ph = (u * 4) % 1.0; prof = np.clip(np.minimum(ph, 1 - ph) * 6 - .6, 0, 1); H = np.tile(prof[None, :], (n, 1))
    st = fbm(n, 4, 1, 8).mean(0)[None, :] * .5 + fbm(n, 5, 2) * .5
    T['clad'] = rgb((.90 + .06 * H + .05 * (st - .5))[:, :, None] * np.ones(3)); T['clad_n'] = nrm_from_height(H, 5.0)
    # cassette panels 1.2 x 2.4 m on a 2.4 m tile: joints
    J = np.ones((n, n)); w = 3
    for x in (0, n // 2):
        J[:, max(0, x - w):x + w] = 0
    J[:w, :] = 0; J[-w:, :] = 0; J[:, -w:] = 0
    T['panel'] = rgb((.93 + .04 * (fbm(n, 4, 3) - .5))[:, :, None] * np.ones(3) * (.55 + .45 * J)[:, :, None]); T['panel_n'] = nrm_from_height(J, 2.5)
    # ribbon glazing: 8 panes on 10.8 m, v across the band; darker and lighter panes, sky gradient, mullions and a transom
    gw, gh = 1024, 256; pane = (np.arange(gw) * 8 // gw); r = np.random.default_rng(5); lum = r.uniform(.72, 1.12, 8)[pane]; lit = (r.random(8) < .18)[pane]
    v = (np.arange(gh) + .5) / gh; grad = (1.18 - .42 * v)[:, None]
    G = np.stack([.15 * lum[None, :] * grad, .21 * lum[None, :] * grad, .28 * lum[None, :] * grad], 2)
    G = np.where(lit[None, :, None], G * .6 + np.array((.34, .32, .25)) * (0.7 + .3 * fbm(256, 3, 9)[:gh, :gw // 4].repeat(4, 1))[:, :, None], G)
    mx = (np.arange(gw) % (gw // 8)); mull = (mx < 5) | (mx > gw // 8 - 6); G[:, mull] = (.20, .21, .23); G[int(gh * .68):int(gh * .68) + 5, :] = (.20, .21, .23); G[:4, :] = (.2, .21, .23); G[-4:, :] = (.2, .21, .23)
    T['glass'] = rgb(G)
    c = fbm(n, 6, 21); T['concrete'] = rgb((.60 + .16 * (c - .5))[:, :, None] * np.array((1.0, .995, .97)))
    a = fbm(n, 2, 61, 128) * .35 + fbm(n, 3, 31, 64) * .25 + fbm(n, 6, 32) * .4; T['asphalt'] = rgb((.34 + .14 * (a - .5))[:, :, None] * np.ones(3))   # roof membrane; roads are the same, tinted dark
    p = fbm(n, 5, 41); P = (.66 + .10 * (p - .5))[:, :, None] * np.array((1.0, .99, .96)); q = n // 4
    for k in range(4):
        P[k * q:k * q + 2, :] *= .72; P[:, k * q:k * q + 2] *= .72
    T['paving'] = rgb(P); pj = np.ones((n, n))
    for k in range(4):
        pj[k * q:k * q + 3, :] = 0; pj[:, k * q:k * q + 3] = 0
    T['paving_n'] = nrm_from_height(pj, 1.4)
    g1 = fbm(n, 6, 51); g2 = fbm(n, 3, 52, 32); T['grass'] = rgb(np.stack([.33 + .10 * g1, .40 + .12 * g1 + .03 * g2, .26 + .08 * g1], 2))   # a greyed lawn green: the game's tone mapping saturates it (measured: lawn #4b8f1d with the first, purer green)
    s = fbm(256, 5, 71); T['steel'] = rgb((.82 + .10 * (s - .5))[:, :, None] * np.ones(3))
    tk = np.ones((n, n)); tk[::128, :] = 0; tk[:, ::170] = 0; tn = fbm(n, 5, 81)
    T['tank'] = rgb((.95 + .04 * (tn - .5))[:, :, None] * np.ones(3) * (.88 + .12 * tk)[:, :, None]); T['tank_n'] = nrm_from_height(tk, 1.6)
    f = np.zeros((128, 128, 4), np.uint8); f[:, :, :3] = (150, 154, 158)
    for k in range(0, 128, 16):
        f[k:k + 2, :, 3] = 255
    for k in range(0, 128, 13):
        f[:, k:k + 2, 3] = 255
    T['fence'] = Image.fromarray(f, 'RGBA')
    # overcast-bright sky, equirect upper hemisphere mapped on the dome: v 0 = zenith ... 1 = just under the horizon
    sw, shh = 1024, 256; cl = fbm(1024, 6, 91, 4)[:shh, :]; cl2 = fbm(1024, 4, 92, 8)[:shh, :]; el = 1 - (np.arange(shh) + .5) / shh
    base = np.stack([.60 + .30 * (1 - el), .67 + .25 * (1 - el), .76 + .17 * (1 - el)], 1)[:, None, :] * np.ones((1, sw, 1))
    cloud = np.clip((cl * .7 + cl2 * .3 - .42) * 2.4, 0, 1)[:, :, None] * (0.55 + .45 * el)[:, None, None]
    sk = base * (1 - cloud) + (np.array((.93, .935, .94)) * (.86 + .14 * cl2[:, :, None])) * cloud
    sk[:, :8] = sk[:, :8] * np.linspace(.5, 1, 8)[None, :, None] + sk[:, -8:][:, ::-1] * np.linspace(.5, 0, 8)[None, :, None]   # close the seam
    T['sky'] = rgb(sk)
    T['flat_n'] = Image.new('RGB', (4, 4), (128, 128, 255)); T['white'] = Image.new('RGB', (4, 4), (255, 255, 255)); T['detail'] = atlas()
    return T


# ------------------------------------------------------------------ GLB
def write_glb(B, T, path):
    bins = []; views = []; accs = []; off = [0]

    def view(b, target=None):
        pad = (-len(b)) % 4; bins.append(b + b'\0' * pad); v = dict(buffer=0, byteOffset=off[0], byteLength=len(b))
        if target:
            v['target'] = target
        views.append(v); off[0] += len(b) + pad; return len(views) - 1

    def acc(a, ctype, typ, target=None, mm=False, norm=False):
        d = dict(bufferView=view(a.tobytes(), target), componentType=ctype, count=len(a), type=typ)
        if mm:
            d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        if norm:
            d['normalized'] = True
        accs.append(d); return len(accs) - 1
    images, texs, mats, meshes, nodes = [], [], [], [], []; timg = {}; mat_i = {}

    def tex(name, fmt):
        if name not in timg:
            bio = io.BytesIO(); T[name].save(bio, fmt, **(dict(quality=92 if name == 'detail' else 88) if fmt == 'JPEG' else dict(optimize=True)))
            images.append(dict(bufferView=view(bio.getvalue()), mimeType='image/jpeg' if fmt == 'JPEG' else 'image/png')); texs.append(dict(source=len(images) - 1, sampler=0)); timg[name] = len(texs) - 1
        return dict(index=timg[name])

    def material(name):
        """Every lit material has a base colour map and a normal map (a flat one where it has no relief), every unlit one a map:
        with the vertex colours that all primitives carry, that is two shader variants for the whole campus."""
        if name not in mat_i:
            M = MATS[name]; pbr = dict(roughnessFactor=M.get('rough', 1.0), metallicFactor=M.get('metal', 0.0)); m = dict(name='campus_' + name, pbrMetallicRoughness=pbr)
            pbr['baseColorTexture'] = tex(M['tex'], 'PNG' if (M.get('blend') or M['tex'] == 'white') else 'JPEG')
            if M.get('unlit'):
                m['extensions'] = dict(KHR_materials_unlit={})
            else:
                m['normalTexture'] = tex((M.get('nrm') or 'flat') + '_n', 'PNG')
            if M.get('blend'):
                m['alphaMode'] = 'BLEND'
            mats.append(m); mat_i[name] = len(mats) - 1
        return mat_i[name]
    stats = {}
    for name, g in B.m.items():
        P = np.concatenate(g['p']); N = np.concatenate(g['n']); UV = np.concatenate(g['uv']); C = np.concatenate(g['c']); I = np.concatenate(g['i'])
        prim = dict(attributes=dict(POSITION=acc(P, 5126, 'VEC3', 34962, mm=True), NORMAL=acc(N, 5126, 'VEC3', 34962), TEXCOORD_0=acc(UV, 5126, 'VEC2', 34962),
                                    COLOR_0=acc(np.concatenate([(np.clip(C, 0, 1) * 255 + .5).astype(np.uint8), np.full((len(C), 1), 255, np.uint8)], 1), 5121, 'VEC4', 34962, norm=True)), indices=acc(I.astype(np.uint16), 5123, 'SCALAR', 34963) if len(P) < 65536 else acc(I, 5125, 'SCALAR', 34963), material=material(base(name)))
        meshes.append(dict(name=name, primitives=[prim])); nodes.append(dict(name=name, mesh=len(meshes) - 1)); stats[name] = len(I) // 3
    J = dict(asset=dict(version='2.0', generator='BIO tools/world/campus_gen.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, materials=mats,
             textures=texs, images=images, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], accessors=accs, bufferViews=views,
             buffers=[dict(byteLength=off[0])], extensionsUsed=['KHR_materials_unlit'])
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4); bn = b''.join(bins)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bn))); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack('<II', len(bn), 0x004E4942)); f.write(bn)
    return stats


# ------------------------------------------------------------------ site plan and quick renders
def font(sz):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()


def plan_png(B, J, path, s=8, ext=(-110, -100, 120, 66)):
    x0, z0, x1, z1 = ext; im = Image.new('RGB', (int((x1 - x0) * s), int((z1 - z0) * s)), (126, 150, 104)); d = ImageDraw.Draw(im); f = font(15); fs = font(12)
    X = lambda x: (x - x0) * s; Z = lambda z: (z - z0) * s
    col = dict(paved=(196, 196, 190), road=(72, 74, 78), lawn=(104, 140, 84), bund=(170, 170, 164), block=(222, 226, 230), rack=(150, 120, 60), tank=(246, 246, 246))
    for kind in ('paved', 'lawn', 'road', 'bund', 'rack', 'block', 'tank', 'fence'):
        for it in B.plan:
            if it[0] != kind:
                continue
            _, a, b, c, e, lab = it
            if kind == 'fence':
                d.line([X(a), Z(b), X(c), Z(e)], fill=(40, 40, 40), width=2); continue
            if kind == 'tank' and not lab:
                d.ellipse([X(a), Z(b), X(c), Z(e)], fill=col[kind], outline=(90, 90, 90)); continue
            d.rectangle([X(a), Z(b), X(c), Z(e)], fill=col[kind], outline=(70, 70, 70) if kind in ('block', 'bund', 'tank') else None)
            if lab:
                d.text((X((a + c) / 2), Z((b + e) / 2)), lab, fill=(20, 24, 30), font=f if kind == 'block' else fs, anchor='mm')
    for o in J['openings']:
        if o['y0'] > 4.4 or o['id'] == 'hall-south':
            continue
        p = (o['c'], (o['a0'] + o['a1']) / 2) if o['side'] in 'ew' else ((o['a0'] + o['a1']) / 2, o['c'])
        d.ellipse([X(p[0]) - 5, Z(p[1]) - 5, X(p[0]) + 5, Z(p[1]) + 5], fill=(220, 60, 40)); d.text((X(p[0]) + 8, Z(p[1]) - 7), o['id'], fill=(150, 20, 10), font=fs)
    for k, v in J['views'].items():
        if v[1] < 5:
            d.polygon([X(v[0]), Z(v[2]) - 7, X(v[0]) - 6, Z(v[2]) + 5, X(v[0]) + 6, Z(v[2]) + 5], fill=(30, 70, 200)); d.text((X(v[0]) + 8, Z(v[2]) - 6), k, fill=(20, 40, 150), font=fs)
    for w in J['walk']:
        d.rectangle([X(w[0]), Z(w[1]), X(w[2]), Z(w[3])], outline=(30, 110, 220), width=2)
    d.line([X(x1) - 60 - 50 * s, Z(z1) - 22, X(x1) - 60, Z(z1) - 22], fill=(0, 0, 0), width=3); d.text((X(x1) - 60 - 25 * s, Z(z1) - 40), '50 m', fill=(0, 0, 0), font=f, anchor='mm')
    d.text((14, 10), 'BIO Campus · Lageplan (synthetisch) · Norden oben · blau = begehbar, rot = Öffnungen von Bau 3', fill=(10, 14, 20), font=f)
    im.save(path)


def render(B, view, path, W=960, H=540, fov=58.0):
    """Flat-shaded software render with a z-buffer and back-face culling, for checking the geometry (not a beauty render)."""
    eye = np.array(view[:3], float); tgt = np.array(view[3:], float); f = tgt - eye; f /= np.linalg.norm(f); r = np.cross(f, (0, 1, 0)); r /= np.linalg.norm(r); u = np.cross(r, f)
    img = np.tile(np.array((205, 214, 224), np.uint8), (H, W, 1)); zb = np.full((H, W), 1e9); k = (W / 2) / math.tan(math.radians(fov) / 2); L = np.array((.35, .8, .45)); L /= np.linalg.norm(L)
    for name, g in B.m.items():
        if name == 'sky':
            continue
        bn = base(name)
        P = np.concatenate(g['p']).astype(np.float64); C = np.concatenate(g['c']); I = np.concatenate(g['i']).reshape(-1, 3); d = P - eye
        cam = np.stack([d @ r, d @ u, d @ f], 1)
        for _ in range(6):                                                 # split what crosses the near plane (midpoints), keep the rest
            T = cam[I]; nz = (T[:, :, 2] > 0.3).sum(1); cr = (nz > 0) & (nz < 3)
            if not cr.any():
                break
            A = I[cr]; k0 = len(P); m = [(P[A[:, i]] + P[A[:, (i + 1) % 3]]) / 2 for i in range(3)]; mc = [(C[A[:, i]] + C[A[:, (i + 1) % 3]]) / 2 for i in range(3)]; na = len(A)
            P = np.concatenate([P] + m); C = np.concatenate([C] + mc); i01, i12, i20 = k0 + np.arange(na), k0 + na + np.arange(na), k0 + 2 * na + np.arange(na)
            I = np.concatenate([I[~cr], np.stack([A[:, 0], i01, i20], 1), np.stack([i01, A[:, 1], i12], 1), np.stack([i20, i12, A[:, 2]], 1), np.stack([i01, i12, i20], 1)])
            d = P - eye; cam = np.stack([d @ r, d @ u, d @ f], 1)
        T = cam[I]; ok = (T[:, :, 2] > 0.3).all(1); T = T[ok]; Iok = I[ok]
        nrm = np.cross(P[Iok[:, 1]] - P[Iok[:, 0]], P[Iok[:, 2]] - P[Iok[:, 0]]); ln = np.linalg.norm(nrm, axis=1); nrm /= np.maximum(ln, 1e-12)[:, None]
        facing = ((P[Iok[:, 0]] - eye) * nrm).sum(1) < 0
        sx = W / 2 + k * T[:, :, 0] / T[:, :, 2]; sy = H / 2 - k * T[:, :, 1] / T[:, :, 2]
        flat = np.array(FLAT[bn]); unlit = MATS[bn].get('unlit')
        for t in np.nonzero(facing)[0]:
            xs, ys, zs = sx[t], sy[t], T[t, :, 2]; x0, x1 = int(max(0, math.floor(xs.min()))), int(min(W - 1, math.ceil(xs.max()))); y0, y1 = int(max(0, math.floor(ys.min()))), int(min(H - 1, math.ceil(ys.max())))
            if x0 > x1 or y0 > y1:
                continue
            den = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
            if abs(den) < 1e-9:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
            a = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / den; b = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / den; c = 1 - a - b
            m = (a >= 0) & (b >= 0) & (c >= 0); z = 1 / (a / zs[0] + b / zs[1] + c / zs[2] + 1e-12); sub = zb[y0:y1 + 1, x0:x1 + 1]; m &= z < sub
            if not m.any():
                continue
            col = flat * C[Iok[t]].mean(0) * (1.0 if unlit else (.45 + .6 * max(0.0, float(nrm[t] @ L))))
            zmid = float(zs.mean()); haze = 0 if unlit else min(.55, zmid / 600.0); col = col * (1 - haze) + np.array((.82, .86, .9)) * haze
            sub[m] = z[m]; img[y0:y1 + 1, x0:x1 + 1][m] = (np.clip(col, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(img).save(path, quality=90)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default='assets/world'); ap.add_argument('--preview'); ap.add_argument('--views', default='forecourt,entrance,arrival,gate,dock,south,f1_south,hall_east,tankfarm,aerial')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    if a.preview:
        os.makedirs(a.preview, exist_ok=True)
    B, J = site(); T = textures(); stats = write_glb(B, T, os.path.join(a.out, 'campus.glb'))
    J['colliders'] = B.coll; J['tris'] = stats
    J['budget'] = dict(draws=len(stats), tris=sum(stats.values()), programs=2)   # one draw call per node; lit (map + normal map + vertex colours) and unlit (map + vertex colours)
    J['nodes'] = dict(site=[k for k in stats if base(k) == k], walls=[k for k in stats if k.startswith('b0w_')], roof=[k for k in stats if k.startswith('b0r_')])
    with open(os.path.join(a.out, 'campus.json'), 'w') as f:
        json.dump(J, f, separators=(',', ':'))
    plan_png(B, J, os.path.join(a.preview or a.out, 'campus-plan.png'))
    print('campus.glb', os.path.getsize(os.path.join(a.out, 'campus.glb')) // 1024, 'KiB · draw calls: site', len(J['nodes']['site']), '+ roof of Bau 3', len(J['nodes']['roof']), '+ its facades', len(J['nodes']['walls']),
          '· triangles', sum(stats.values()), json.dumps(stats))
    if a.preview:
        os.makedirs(a.preview, exist_ok=True)
        for v in a.views.split(','):
            if v in J['views']:
                render(B, J['views'][v], os.path.join(a.preview, 'campus-' + v + '.jpg')); print('preview', v)


if __name__ == '__main__':
    main()
