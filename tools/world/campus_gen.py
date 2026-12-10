#!/usr/bin/env python3
"""BIO campus: the exterior world as real geometry, built by one deterministic script (numpy + Pillow, no Blender).

Game coordinates in metres: +x east, +y up, +z south, origin = centre of the production hall (ground floor of the plant
is x -17.7..17.6, z -4.3..14.5: hall z -4.3..4.3 with four floors, rooms z 7.5..14.5). The campus is a synthetic Swiss
pharma site in a valley: no real plant, no logos, no names.

Outputs (--out DIR, default assets/world):
  campus.glb      one primitive per material (few draw calls), PBR materials with small tiling textures made here,
                  vertex colours as per-building tints; nodes "sky" and "backdrop" are unlit and meant to follow the camera
  campus.json     the same site as data for the runtime: colliders (AABB footprints), walkable outdoor areas, the openings
                  of the plant shell (windows, gates, door), named viewpoints
  campus-plan.png the site plan (reference for people)
--preview DIR     quick software renders (flat shading, back-face culled: a flipped face shows as a hole)

    python3 tools/world/campus_gen.py --out assets/world --preview /tmp/campus
"""
import argparse, io, json, math, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont

RNG = np.random.default_rng(20261210)

# ------------------------------------------------------------------ materials (tile = metres per texture repeat: u, v)
MATS = {
    'clad':     dict(tile=(1.0, 1.0), rough=0.48, metal=0.15, tex='clad', nrm='clad'),      # trapezoidal sheet, coated
    'panel':    dict(tile=(2.4, 2.4), rough=0.42, metal=0.10, tex='panel', nrm='panel'),    # flat cassette panels
    'glass':    dict(tile=(10.8, 1.0), rough=0.07, metal=0.92, tex='glass'),                # ribbon glazing, v = band height
    'concrete': dict(tile=(3.0, 3.0), rough=0.86, metal=0.0, tex='concrete'),
    'asphalt':  dict(tile=(4.0, 4.0), rough=0.92, metal=0.0, tex='asphalt'),
    'paving':   dict(tile=(1.6, 1.6), rough=0.80, metal=0.0, tex='paving'),
    'grass':    dict(tile=(7.0, 7.0), rough=0.95, metal=0.0, tex='grass'),
    'roof':     dict(tile=(3.0, 3.0), rough=0.93, metal=0.0, tex='roof'),
    'steel':    dict(tile=(2.0, 2.0), rough=0.50, metal=0.80, tex='steel'),                 # galvanised structure
    'pipe':     dict(tile=(2.0, 2.0), rough=0.36, metal=0.85, tex='steel'),                 # aluminium-clad insulation
    'tank':     dict(tile=(2.5, 2.5), rough=0.40, metal=0.10, tex='tank', nrm='tank'),      # white coated vessels
    'paint':    dict(tile=(1.0, 1.0), rough=0.70, metal=0.0),                               # road markings
    'fence':    dict(tile=(0.5, 0.5), rough=0.55, metal=0.60, tex='fence', mask=True),
    'backdrop': dict(tile=(1.0, 1.0), unlit=True),                                          # mountains, vertex colours
    'sky':      dict(tile=(1.0, 1.0), unlit=True, tex='sky'),
}
FLAT = dict(clad=(.74, .76, .78), panel=(.80, .81, .82), glass=(.16, .22, .29), concrete=(.62, .62, .60), asphalt=(.20, .20, .21),
            paving=(.66, .66, .64), grass=(.33, .45, .22), roof=(.36, .36, .37), steel=(.58, .60, .62), pipe=(.76, .77, .78),
            tank=(.90, .91, .91), paint=(.93, .93, .90), fence=(.50, .52, .54), backdrop=(1, 1, 1), sky=(.80, .84, .88))


# ------------------------------------------------------------------ geometry builder
class Build:
    def __init__(s):
        s.m = {}; s.coll = []; s.plan = []

    def add(s, mat, P, N, UV, C, I):
        g = s.m.setdefault(mat, dict(p=[], n=[], uv=[], c=[], i=[], k=0))
        g['p'].append(np.asarray(P, np.float32)); g['n'].append(np.asarray(N, np.float32)); g['uv'].append(np.asarray(UV, np.float32))
        g['c'].append(np.broadcast_to(np.asarray(C, np.float32), (len(P), 3)).copy()); g['i'].append(np.asarray(I, np.uint32) + g['k']); g['k'] += len(P)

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

    # ---- walls with openings: side n/s -> plane z = c, a runs along x; side e/w -> plane x = c, a runs along z
    def facade(s, mat, side, c, a0, a1, y0, y1, holes=(), col=(1, 1, 1), inset=0.14, frame='steel'):
        hint = dict(n=(0, 0, -1), s=(0, 0, 1), e=(1, 0, 0), w=(-1, 0, 0))[side]; out = hint[2] if side in 'ns' else hint[0]
        pt = (lambda a, y, d=0.0: (a, y, c - out * d)) if side in 'ns' else (lambda a, y, d=0.0: (c - out * d, y, a))
        A = sorted({a0, a1, *[min(max(h[0], a0), a1) for h in holes], *[min(max(h[1], a0), a1) for h in holes]})
        Y = sorted({y0, y1, *[min(max(h[2], y0), y1) for h in holes], *[min(max(h[3], y0), y1) for h in holes]})
        for i in range(len(A) - 1):
            j = 0
            while j < len(Y) - 1:                                          # merge vertical runs of solid cells: fewer quads
                am = (A[i] + A[i + 1]) / 2
                solid = lambda jj: not any(h[0] < am < h[1] and h[2] < (Y[jj] + Y[jj + 1]) / 2 < h[3] for h in holes)
                if not solid(j):
                    j += 1; continue
                k = j
                while k + 1 < len(Y) - 1 and solid(k + 1):
                    k += 1
                s.quad(mat, [pt(A[i], Y[j]), pt(A[i + 1], Y[j]), pt(A[i + 1], Y[k + 1]), pt(A[i], Y[k + 1])], hint, col); j = k + 1
        for h in holes:
            b0, b1, c0, c1, kind = h; b0, b1, c0, c1 = max(b0, a0), min(b1, a1), max(c0, y0), min(c1, y1)
            if kind == 'open' or b1 - b0 < 1e-3 or c1 - c0 < 1e-3:
                continue
            tu = MATS['glass']['tile'][0]; uv = [(b0 / tu, 1), (b1 / tu, 1), (b1 / tu, 0), (b0 / tu, 0)]
            g = 'glass' if kind == 'glass' else frame
            s.quad(g, [pt(b0, c0, inset), pt(b1, c0, inset), pt(b1, c1, inset), pt(b0, c1, inset)], hint, (1, 1, 1) if kind == 'glass' else (.34, .36, .38), uv if kind == 'glass' else None)
            up, dn = (0, 1, 0), (0, -1, 0); la = (1, 0, 0) if side in 'ns' else (0, 0, 1)
            s.quad(frame, [pt(b0, c0), pt(b1, c0), pt(b1, c0, inset), pt(b0, c0, inset)], up, (.42, .44, .46))        # sill
            s.quad(frame, [pt(b0, c1), pt(b1, c1), pt(b1, c1, inset), pt(b0, c1, inset)], dn, (.42, .44, .46))        # head
            s.quad(frame, [pt(b0, c0), pt(b0, c1), pt(b0, c1, inset), pt(b0, c0, inset)], la, (.42, .44, .46))
            s.quad(frame, [pt(b1, c0), pt(b1, c1), pt(b1, c1, inset), pt(b1, c0, inset)], tuple(-x for x in la), (.42, .44, .46))

    def block(s, name, x0, z0, x1, z1, h, storeys, col, mat='clad', sill=1.0, win=1.7, plinth=0.6, margin=1.4, extra=None, units=True, collide=True):
        """A production or office block: plinth, cladding, one ribbon of glazing per storey, flat roof with parapet and roof plant."""
        sh = (h - plinth) / storeys; extra = extra or {}
        for side, c, a0, a1 in (('n', z0, x0, x1), ('s', z1, x0, x1), ('e', x1, z0, z1), ('w', x0, z0, z1)):
            holes = [(a0 + margin, a1 - margin, plinth + k * sh + sill, plinth + k * sh + sill + win, 'glass') for k in range(storeys)] if win > 0 else []
            ex = extra.get(side)
            if ex is not None:
                holes = ex
            s.facade('concrete', side, c, a0, a1, 0, plinth, [hh for hh in holes if hh[2] < plinth], (1, 1, 1))
            s.facade(mat, side, c, a0, a1, plinth, h, holes, col)
        s.quad('roof', [(x0, h - .25, z0), (x0, h - .25, z1), (x1, h - .25, z1), (x1, h - .25, z0)], (0, 1, 0))
        t = 0.35
        for (a, b, c2, d) in ((x0, z0, x1, z0 + t), (x0, z1 - t, x1, z1), (x0, z0 + t, x0 + t, z1 - t), (x1 - t, z0 + t, x1, z1 - t)):   # parapet: inner faces and coping
            s.box('steel', a, h - .25, b, c2, h + .12, d, (.5, .52, .54), skip='b' + ('n' if b == z0 else '') + ('s' if d == z1 else '') + ('w' if a == x0 else '') + ('e' if c2 == x1 else ''))
        if units:
            r = np.random.default_rng(abs(hash(name)) % 2 ** 31 if False else sum(map(ord, name)) * 7919)
            for _ in range(max(2, int((x1 - x0) * (z1 - z0) / 260))):
                w, d, hh = r.uniform(2.2, 5.5), r.uniform(1.8, 3.6), r.uniform(1.3, 2.6)
                ux, uz = r.uniform(x0 + 2, x1 - 2 - w), r.uniform(z0 + 2, z1 - 2 - d)
                s.box('clad', ux, h - .25, uz, ux + w, h - .25 + hh, uz + d, (.62, .64, .66), skip='b')
                if r.random() < 0.6:
                    s.cyl('steel', ux + w / 2, uz + d / 2, .28, .28, h - .25 + hh, h + hh + r.uniform(.8, 2.2), 10, (.6, .62, .64))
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

    def road(s, x0, z0, x1, z1, walk=2.0, dashes=True):
        along_x = (x1 - x0) > (z1 - z0)
        s.quad('asphalt', [(x0, 0, z0), (x0, 0, z1), (x1, 0, z1), (x1, 0, z0)], (0, 1, 0))
        if dashes:
            if along_x:
                zc = (z0 + z1) / 2
                for x in np.arange(x0 + 2, x1 - 3, 6.0):
                    s.quad('paint', [(x, .012, zc - .06), (x, .012, zc + .06), (x + 3, .012, zc + .06), (x + 3, .012, zc - .06)], (0, 1, 0))
            else:
                xc = (x0 + x1) / 2
                for z in np.arange(z0 + 2, z1 - 3, 6.0):
                    s.quad('paint', [(xc - .06, .012, z), (xc - .06, .012, z + 3), (xc + .06, .012, z + 3), (xc + .06, .012, z)], (0, 1, 0))
        if walk:
            for sg in (-1, 1):
                if along_x:
                    a = z0 - walk if sg < 0 else z1; s.box('paving', x0, 0, a, x1, .14, a + walk, skip='b')
                else:
                    a = x0 - walk if sg < 0 else x1; s.box('paving', a, 0, z0, a + walk, .14, z1, skip='b')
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


# ------------------------------------------------------------------ the site
def site():
    B = Build(); J = dict(openings=[], walk=[], views={})
    G, DG, W, BL, AN = (.80, .82, .84), (.47, .50, .53), (.93, .94, .94), (.36, .52, .68), (.30, .33, .36)   # light grey, mid grey, white, accent blue, anthracite

    # ground: valley floor (grass) and the paved site
    B.quad('grass', [(-900, -.05, -900), (-900, -.05, 900), (900, -.05, 900), (900, -.05, -900)], (0, 1, 0))
    for r in ((18.0, -6.0, 25.5, 20.5), (36.5, -6.0, 44.0, 21.0), (-46.0, -14.0, -18.1, 17.0), (-18.1, -21.0, 18.0, -5.45), (18.0, -21.0, 25.5, -6.0), (-18.1, 14.85, 18.0, 16.6)):   # forecourt (both sides of the road), dock yard, service strips; no quad overlaps a road
        B.quad('paving', [(r[0], 0, r[1]), (r[0], 0, r[3]), (r[2], 0, r[3]), (r[2], 0, r[1])], (0, 1, 0)); B.plan.append(('paved', *r, ''))
    J['walk'] += [[18.0, -6.0, 27.5, 21.0], [27.5, -6.0, 44.0, 21.0], [-36.0, -8.0, -18.1, 10.0],
                  [27.5, -14.0, 34.6, 57.0]]      # the site road: from the gate lodge up to the forecourt and on to the tank farm corner

    # B0, our own building: hall (four floors) and the single-storey wing with rooms and Garderobe. Exterior shell only.
    HX0, HX1, HZ0, HZ1, HH = -18.1, 18.0, -5.45, 4.8, 19.2; AZ1, AH = 14.85, 5.3
    op = [dict(id='clerestory', side='n', c=HZ0, a0=-16.6, a1=16.6, y0=3.2, y1=4.3, kind='glass'),
          dict(id='hall-east', side='e', c=HX1, a0=-3.7, a1=3.7, y0=0.9, y1=4.2, kind='glass'),
          dict(id='dock-gate', side='w', c=HX0, a0=-2.4, a1=2.4, y0=0.0, y1=4.3, kind='open'),
          dict(id='entrance', side='e', c=HX1, a0=9.5, a1=11.3, y0=0.0, y1=2.45, kind='open')]
    J['openings'] = op
    hole = lambda o: (o['a0'], o['a1'], o['y0'], o['y1'], o['kind'])
    sh = (HH - .6) / 4; upper = lambda a0, a1: [(a0 + 1.4, a1 - 1.4, .6 + k * sh + 1.0, .6 + k * sh + 2.7, 'glass') for k in range(1, 4)]
    B.block('Bau 3 · Produktion', HX0, HZ0, HX1, HZ1, HH, 4, G, extra=dict(n=[hole(op[0])] + upper(HX0, HX1), e=[hole(op[1])] + upper(HZ0, HZ1),
            w=[hole(op[2])] + upper(HZ0, HZ1), s=upper(HX0, HX1)), collide=False)
    B.block('Bau 3 · Betriebsräume', HX0, HZ1, HX1, AZ1, AH, 1, W, mat='panel', sill=1.1, win=1.5,
            extra=dict(e=[hole(op[3]), (6.0, 8.6, 1.1, 2.6, 'glass'), (12.2, 14.0, 1.1, 2.6, 'glass')], n=[]), collide=False)
    B.box('steel', 18.0, 2.75, 8.9, 20.6, 2.95, 11.9, (.32, .34, .37))                                        # entrance canopy
    for z in (9.1, 11.7):
        B.cyl('steel', 20.4, z, .06, .06, 0, 2.75, 8, (.4, .42, .45), cap=False)
    B.box('steel', -20.9, 4.5, -3.4, -18.1, 4.75, 3.4, (.32, .34, .37))                                       # dock canopy
    B.box('concrete', -19.6, 0, -2.6, -18.1, .0 + .02, 2.6, skip='b')
    J['views'] = dict(forecourt=[33.0, 1.68, 14.0, 12.0, 2.2, 9.0], gate=[31.0, 1.68, 40.0, 18.0, 3.0, 8.0], dock=[-34.0, 1.68, 2.0, -18.0, 3.0, 0.0],
                      hall_east=[14.0, 1.68, 0.0, 40.0, 4.0, -8.0], aerial=[92.0, 58.0, 84.0, 4.0, 4.0, -8.0], tankfarm=[30.0, 1.68, -10.0, 54.0, 6.0, -34.0])

    # neighbours
    B.block('Bau 5 · Wirkstoffe', -30, -52, 22, -28, 26.0, 6, DG)
    B.block('Bau 7 · Abfüllung', 46, -6, 86, 26, 17.0, 4, G, mat='panel')
    B.block('Lager', -86, -30, -48, 20, 12.5, 2, W, win=0, units=False)
    B.block('Verwaltung', -40, 34, 12, 50, 14.5, 4, AN, mat='panel', sill=0.5, win=2.6)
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

    # pipe bridges: the spine along the north road, a branch to the hall, one to the tank farm, one across the dock yard
    B.piperack(-64, -15.5, 80, -15.5, y=6.6)
    B.piperack(24.5, -15.5, 24.5, -5.0, y=6.6, w=2.4, tiers=1); B.piperack(56.0, -22.0, 56.0, -15.5, y=6.6, w=2.4, tiers=1); B.piperack(-36.0, -15.5, -36.0, 10.0, y=6.6, w=2.4, tiers=1)
    for z in (-2.2, -0.9, 0.6):                                                                               # risers from the branch into the hall's east wall
        B.tube('pipe', (24.5, 6.9, -5.0), (24.5, 6.9, z), .12, 8); B.tube('pipe', (24.5, 6.9, z), (18.0, 6.9, z), .12, 8)

    # roads, lamps, fence and gate
    B.road(27.5, -90, 34.5, 60); B.road(-46.0, -21.0 - 6.5, 27.5 - 2.0, -21.0, walk=0); B.road(34.5 + 2.0, 26.5, 110, 33.0, walk=0); B.road(-46.0, 20.5, 27.5 - 2.0, 26.5, walk=0)
    B.quad('asphalt', [(40.0, 0, 36.0), (40.0, 0, 50.0), (72.0, 0, 50.0), (72.0, 0, 36.0)], (0, 1, 0)); B.plan.append(('road', 40.0, 36.0, 72.0, 50.0, 'Parkplatz'))
    for x in np.arange(42.5, 71, 2.6):
        B.quad('paint', [(x - .05, .012, 37.0), (x - .05, .012, 42.0), (x + .05, .012, 42.0), (x + .05, .012, 37.0)], (0, 1, 0))
    for z in np.arange(-78, 56, 22.0):
        B.lamp(26.4, z, 1.0, 0.0)
    for x in np.arange(-80, 20, 26.0):
        B.lamp(x, -20.2, 0.0, -1.0)
    B.fence([(-100, 56.0), (27.0, 56.0)]); B.fence([(35.0, 56.0), (112, 56.0), (112, -96), (-100, -96), (-100, 56.0)])
    B.block('Pforte', 36.0, 52.0, 41.0, 55.6, 3.3, 1, AN, mat='panel', sill=0.9, win=1.4, units=False)
    B.box('paint', 27.6, .95, 55.9, 34.4, 1.07, 56.05, (.9, .25, .2))                                         # barrier
    for (x0, z0, x1, z1) in ((-18.0, 16.6, 17.0, 20.0), (-44.0, 28.5, 24.0, 32.5), (37.5, -4.0, 44.5, 20.0)):     # hedged lawns
        B.box('grass', x0, 0, z0, x1, .12, z1, (1.05, 1.08, 1.0), skip='b'); B.plan.append(('lawn', x0, z0, x1, z1, ''))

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
    a = fbm(n, 3, 31, 64) * .6 + fbm(n, 6, 32) * .4; T['asphalt'] = rgb((.17 + .10 * (a - .5))[:, :, None] * np.ones(3))
    p = fbm(n, 5, 41); P = (.66 + .10 * (p - .5))[:, :, None] * np.array((1.0, .99, .96)); q = n // 4
    for k in range(4):
        P[k * q:k * q + 2, :] *= .72; P[:, k * q:k * q + 2] *= .72
    T['paving'] = rgb(P)
    g1 = fbm(n, 6, 51); g2 = fbm(n, 3, 52, 32); T['grass'] = rgb(np.stack([.23 + .12 * g1, .36 + .16 * g1 + .05 * g2, .15 + .07 * g1], 2))
    rf = fbm(n, 2, 61, 128) * .5 + fbm(n, 5, 62) * .5; T['roof'] = rgb((.34 + .10 * (rf - .5))[:, :, None] * np.ones(3))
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
    images, texs, mats, meshes, nodes = [], [], [], [], []; timg = {}

    def tex(name, fmt):
        if name not in timg:
            bio = io.BytesIO(); T[name].save(bio, fmt, **(dict(quality=88) if fmt == 'JPEG' else dict(optimize=True)))
            images.append(dict(bufferView=view(bio.getvalue()), mimeType='image/jpeg' if fmt == 'JPEG' else 'image/png')); texs.append(dict(source=len(images) - 1, sampler=0)); timg[name] = len(texs) - 1
        return dict(index=timg[name])
    stats = {}
    for name, g in B.m.items():
        M = MATS[name]; P = np.concatenate(g['p']); N = np.concatenate(g['n']); UV = np.concatenate(g['uv']); C = np.concatenate(g['c']); I = np.concatenate(g['i'])
        pbr = dict(roughnessFactor=M.get('rough', 1.0), metallicFactor=M.get('metal', 0.0)); m = dict(name='campus_' + name, pbrMetallicRoughness=pbr)
        if M.get('tex'):
            pbr['baseColorTexture'] = tex(M['tex'], 'PNG' if M.get('mask') else 'JPEG')
        if M.get('nrm'):
            m['normalTexture'] = tex(M['nrm'] + '_n', 'PNG')
        if M.get('unlit'):
            m['extensions'] = dict(KHR_materials_unlit={})
        if M.get('mask'):
            m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.5; m['doubleSided'] = False
        mats.append(m)
        prim = dict(attributes=dict(POSITION=acc(P, 5126, 'VEC3', 34962, mm=True), NORMAL=acc(N, 5126, 'VEC3', 34962), TEXCOORD_0=acc(UV, 5126, 'VEC2', 34962),
                                    COLOR_0=acc(np.concatenate([(np.clip(C, 0, 1) * 255 + .5).astype(np.uint8), np.full((len(C), 1), 255, np.uint8)], 1), 5121, 'VEC4', 34962, norm=True)), indices=acc(I, 5125, 'SCALAR', 34963), material=len(mats) - 1)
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
        base = np.array(FLAT[name]); unlit = MATS[name].get('unlit')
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
            col = base * C[Iok[t]].mean(0) * (1.0 if unlit else (.45 + .6 * max(0.0, float(nrm[t] @ L))))
            zmid = float(zs.mean()); haze = 0 if unlit else min(.55, zmid / 600.0); col = col * (1 - haze) + np.array((.82, .86, .9)) * haze
            sub[m] = z[m]; img[y0:y1 + 1, x0:x1 + 1][m] = (np.clip(col, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(img).save(path, quality=90)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default='assets/world'); ap.add_argument('--preview'); ap.add_argument('--views', default='forecourt,gate,dock,hall_east,tankfarm,aerial')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    B, J = site(); T = textures(); stats = write_glb(B, T, os.path.join(a.out, 'campus.glb'))
    J['colliders'] = B.coll; J['tris'] = stats
    with open(os.path.join(a.out, 'campus.json'), 'w') as f:
        json.dump(J, f, separators=(',', ':'))
    plan_png(B, J, os.path.join(a.preview or a.out, 'campus-plan.png'))
    print('campus.glb', os.path.getsize(os.path.join(a.out, 'campus.glb')) // 1024, 'KiB · draw calls', len(stats), '· triangles', sum(stats.values()), json.dumps(stats))
    if a.preview:
        os.makedirs(a.preview, exist_ok=True)
        for v in a.views.split(','):
            if v in J['views']:
                render(B, J['views'][v], os.path.join(a.preview, 'campus-' + v + '.jpg')); print('preview', v)


if __name__ == '__main__':
    main()
