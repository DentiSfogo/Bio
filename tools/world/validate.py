#!/usr/bin/env python3
"""BIO campus: checks of the exterior world before it goes into a build. No Blender, no browser.

  <venv>/bin/python tools/world/validate.py [--dir assets/world] [--no-regen]
  (the regeneration check needs numpy + Pillow: /home/bio-dev/bio-release/v5.1/fable/venv/bin/python)

Checked, each PASS / FAIL with the number that decided it:
  structure     GLB 2.0 header, declared length, JSON + BIN chunks, every accessor inside its buffer view, indices in range
  budget        draw calls (one primitive per material) <= 24, triangles <= 60,000, file <= 2 MB, images <= 512 KiB in total
  materials     every lit material has a base colour texture or vertex colour, metalness is 0 or a real metal (>= 0.6 with
                glazing / steel / pipes only), roughness inside 0.05..1; sky and backdrop are unlit
  scale         ground at y = 0 (+- 0.15 m), the plant shell matches the game's footprint (x -17.7..17.6, z -4.3..14.5 within 0.6 m),
                building heights plausible (tallest block <= 80 m, storey height of the plant hall about 4.5 m)
  data          campus.json: triangles per material = the GLB's; colliders are proper boxes inside the site; no walkable
                rectangle overlaps a collider; every opening lies on the plant shell; every viewpoint at eye height stands on a
                walkable area or outside every collider, and looks at something
  reproducible  campus_gen.py makes the same bytes again (sha256 of campus.glb and campus.json)
Exit 1 when a check FAILs.
"""
import argparse, hashlib, json, os, struct, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, '..', '..'))
PLANT = (-17.7, -4.3, 17.6, 14.5)                 # game footprint of the plant (x0, z0, x1, z1), sim/world.js
CT = {5120: (1, 'b'), 5121: (1, 'B'), 5122: (2, 'h'), 5123: (2, 'H'), 5125: (4, 'I'), 5126: (4, 'f')}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
res = []


def check(name, ok, detail):
    res.append(ok); print('  %s  %-13s %s' % ('PASS' if ok else 'FAIL', name, detail))


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--dir', default=os.path.join(REPO, 'assets', 'world')); ap.add_argument('--no-regen', action='store_true')
    a = ap.parse_args(); glb = os.path.join(a.dir, 'campus.glb'); b = open(glb, 'rb').read(); D = json.load(open(os.path.join(a.dir, 'campus.json')))
    # ---- structure
    magic, ver, ln = struct.unpack('<4sII', b[:12]); jl, jt = struct.unpack('<II', b[12:20]); J = json.loads(b[20:20 + jl]); bl, bt = struct.unpack('<II', b[20 + jl:28 + jl]); BIN = b[28 + jl:28 + jl + bl]
    ok = magic == b'glTF' and ver == 2 and ln == len(b) and jt == 0x4e4f534a and bt == 0x004e4942
    acc, bv = J['accessors'], J['bufferViews']; bad = 0

    def read(i):
        A = acc[i]; V = bv[A['bufferView']]; sz, f = CT[A['componentType']]; n = NC[A['type']]; o = V.get('byteOffset', 0) + A.get('byteOffset', 0); st = V.get('byteStride', sz * n)
        if o + (A['count'] - 1) * st + sz * n > V.get('byteOffset', 0) + V['byteLength'] or V.get('byteOffset', 0) + V['byteLength'] > len(BIN): raise ValueError('accessor %d outside its view' % i)
        import numpy as np
        raw = np.frombuffer(BIN, dtype=np.dtype('<' + f), count=A['count'] * n, offset=o) if st == sz * n else None
        return raw.reshape(A['count'], n) if raw is not None else None

    prims = []
    try:
        import numpy as np
        for m in J['meshes']:
            for p in m['primitives']:
                P = read(p['attributes']['POSITION']); I = read(p['indices']); N = read(p['attributes']['NORMAL'])
                if I.max() >= len(P): bad += 1
                if not np.isfinite(P).all() or abs(np.linalg.norm(N, axis=1) - 1).max() > 0.02: bad += 1
                prims.append(dict(name=J['materials'][p['material']]['name'].replace('campus_', ''), mat=J['materials'][p['material']], P=P, I=I, attrs=p['attributes']))
    except Exception as e:
        ok = False; print('   ', e)
    check('structure', ok and bad == 0, 'glTF 2.0, %d bytes, %d primitives, %d accessors, %d out of range or not finite' % (len(b), len(prims), len(acc), bad))
    # ---- budget
    tris = {p['name']: len(p['I']) // 3 for p in prims}; img = sum(bv[i['bufferView']]['byteLength'] for i in J.get('images', []))
    check('budget', len(prims) <= 24 and sum(tris.values()) <= 60000 and len(b) <= 2 << 20 and img <= 512 << 10,
          '%d draw calls, %d triangles, %d KiB file, %d KiB images' % (len(prims), sum(tris.values()), len(b) >> 10, img >> 10))
    # ---- materials
    mb = []
    for p in prims:
        M = p['mat']; R = M.get('pbrMetallicRoughness', {}); unlit = 'KHR_materials_unlit' in M.get('extensions', {}); mt = R.get('metallicFactor', 1); rg = R.get('roughnessFactor', 1)
        if p['name'] in ('sky', 'backdrop'):
            if not unlit: mb.append(p['name'] + ' lit')
            continue
        if 'baseColorTexture' not in R and 'COLOR_0' not in p['attrs']: mb.append(p['name'] + ' no colour')
        if not (0.05 <= rg <= 1): mb.append('%s roughness %.2f' % (p['name'], rg))
        if 0.2 < mt < 0.6 or (mt >= 0.6 and p['name'] not in ('glass', 'steel', 'pipe', 'fence')): mb.append('%s metalness %.2f' % (p['name'], mt))
    check('materials', not mb, '%d materials, %s' % (len(prims), '; '.join(mb) or 'metalness physically plausible, far layers unlit'))
    # ---- scale
    by = {p['name']: p['P'] for p in prims}; sb = []
    g = by.get('paving'); gy = float(abs(g[:, 1]).max()) if g is not None else 9
    if gy > 0.15: sb.append('paving up to %.2f m off the ground level' % gy)
    wall = np.concatenate([by[k] for k in ('clad', 'panel', 'concrete') if k in by]); tall = float(wall[:, 1].max())
    if tall > 80: sb.append('tallest block %.0f m' % tall)
    op = {o['id']: o for o in D['openings']}; east = max(o['c'] for o in D['openings'] if o['side'] == 'e'); west = min(o['c'] for o in D['openings'] if o['side'] == 'w')
    if abs(east - PLANT[2]) > 0.6 or abs(west - PLANT[0]) > 0.6: sb.append('plant shell east %.1f / west %.1f, game %.1f / %.1f' % (east, west, PLANT[2], PLANT[0]))
    near = wall[(abs(wall[:, 0] - east) < 0.05) & (wall[:, 2] > PLANT[1] - .6) & (wall[:, 2] < PLANT[3] + .6)]
    hh = float(near[:, 1].max()) if len(near) else 0
    if not (16 <= hh <= 22): sb.append('plant hall shell %.1f m high (four floors of 4.5 m expected)' % hh)
    check('scale', not sb, '; '.join(sb) or 'ground within %.2f m, tallest block %.0f m, plant shell x %.1f..%.1f, hall %.1f m high' % (gy, tall, west, east, hh))
    # ---- data
    db = []
    for k, v in D['tris'].items():
        if tris.get(k) != v: db.append('tris %s: glb %s, json %s' % (k, tris.get(k), v))
    ext = by['fence'] if 'fence' in by else wall; X0, X1, Z0, Z1 = float(ext[:, 0].min()), float(ext[:, 0].max()), float(ext[:, 2].min()), float(ext[:, 2].max())
    for c in D['colliders']:
        if not (c[0] < c[2] and c[1] < c[3]) or c[0] < X0 - 1 or c[2] > X1 + 1 or c[1] < Z0 - 1 or c[3] > Z1 + 1: db.append('collider %s' % c)
    ov = lambda p, q: min(p[2], q[2]) - max(p[0], q[0]) > 0.05 and min(p[3], q[3]) - max(p[1], q[1]) > 0.05
    for w in D['walk']:
        for c in D['colliders']:
            if ov(w, c): db.append('walk %s overlaps collider %s' % (w, c))
    for o in D['openings']:
        on = (o['side'] in 'ew' and abs(o['c'] - (east if o['side'] == 'e' else west)) < 0.6) or (o['side'] in 'ns' and (abs(o['c'] - PLANT[1]) < 1.5 or abs(o['c'] - PLANT[3]) < 1.5))
        if not on or not (o['a0'] < o['a1'] and o['y0'] < o['y1']): db.append('opening %s' % o['id'])
    inside = lambda x, z, r: r[0] <= x <= r[2] and r[1] <= z <= r[3]
    for k, v in D['views'].items():
        if any(inside(v[0], v[2], c) for c in D['colliders']): db.append('view %s stands inside a collider' % k)
        if v[1] < 2.5 and not any(inside(v[0], v[2], w) for w in D['walk']) and not inside(v[0], v[2], (PLANT[0], PLANT[1], PLANT[2], PLANT[3])): db.append('view %s (eye height) is not on a walkable area' % k)
        if abs(v[0] - v[3]) + abs(v[2] - v[5]) < 1: db.append('view %s looks nowhere' % k)
    check('data', not db, '; '.join(db[:6]) or '%d colliders, %d walkable areas, %d openings on the shell, %d viewpoints' % (len(D['colliders']), len(D['walk']), len(D['openings']), len(D['views'])))
    # ---- reproducible
    if a.no_regen:
        print('  NOT RUN  reproducible  (--no-regen)')
    else:
        with tempfile.TemporaryDirectory() as t:
            r = subprocess.run([sys.executable, os.path.join(HERE, 'campus_gen.py'), '--out', t], capture_output=True, text=True)
            same = r.returncode == 0 and sha(os.path.join(t, 'campus.glb')) == sha(glb) and sha(os.path.join(t, 'campus.json')) == sha(os.path.join(a.dir, 'campus.json'))
            check('reproducible', same, 'campus_gen.py -> the same campus.glb (%s) and campus.json' % sha(glb)[:12] if same else 'regenerated files differ or the generator failed: ' + r.stderr.strip()[-200:])
    print('campus: %d checks, %d FAIL' % (len(res), res.count(False)))
    return 0 if all(res) else 1


if __name__ == '__main__':
    sys.exit(main())
