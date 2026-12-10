#!/usr/bin/env python3
"""BIO world archive: every generated world asset kept locally, with its generation record, and checked.

Why: World Labs ends Marble and its API on 2027-01-08. A splat we cannot regenerate must not live only on a provider.
The archive is a plain folder outside the repo (binaries), the manifest is in the repo (assets/world/ARCHIVE.json).

  python3 tools/world/archive.py build   [--dest DIR]   copy the sources listed below into DIR, write the manifest
  python3 tools/world/archive.py verify  [--dest DIR]   re-hash every file, re-read every splat and image; exit 1 on a difference

Checked per kind:
  spz   gzip stream -> header magic 'NGSP', version, point count, sh degree; the payload length fits the point count
  jpg/png  start and end markers, size from the header as recorded (no image library needed)
  glb   magic 'glTF', version 2, declared length = file length, JSON chunk parses; meshes / materials counted
  json/md  utf-8, json parses
No network, no provider call: the job ids and costs are the ones in bio-ops/CREDITS.md (checked against Scenario job_get on 2026-12-10).
"""
import argparse, gzip, hashlib, json, os, shutil, struct, sys

R = '/home/bio-dev/bio-release/v5.1'
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, '..', '..'))
DEST = R + '/world-archive'
MANIFEST = os.path.join(REPO, 'assets', 'world', 'ARCHIVE.json')

# (archive name, source path, record)
ITEMS = [
    ('marble/wb1-marble-500k.spz', R + '/scenario-assets/world/wb1-marble-500k.spz', dict(
        what='Marble 1.1 world, WB1 weighing room, single view (v1): east side empty, floaters. Kept as reference only.',
        provider='Scenario -> World Labs Marble 1.1', model='model_worldlabs-marble-1-1', job='job_aG4RN2rmqNkaJQ7QPoi2qwHj',
        asset='asset_718kTFqkJ2L7L5mGyAZdhqMM', created='2026-12-09T22:20:53Z', cu=256, input='keyart/wb1-keyart.jpg', use='interior splat, retired (owner 2026-12-10: Marble is for the exterior)')),
    ('marble/wb1-marble-pano-500k.spz', R + '/scenario-assets/world/wb1-marble-pano-500k.spz', dict(
        what='Marble 1.1 world, WB1 weighing room from our own 360 degree panorama (v2, isPano): closed room.',
        provider='Scenario -> World Labs Marble 1.1', model='model_worldlabs-marble-1-1', job='job_UR4yWzThJQTMZSqNvW4Kh11A',
        asset='asset_HJWHxCj13J7GdgatCx5yMyBg', created='2026-12-09T23:46:41Z', cu=256, input='Scenario asset_KNpdUmMD4TkNM84vep3btv5G (360 degree WB1 panorama)',
        use='runtime copy assets/wb1_splat.bin, opt-in ?splat=1')),
    ('marble/wb1_splat.bin', REPO + '/assets/wb1_splat.bin', dict(
        what='Runtime splat file of the game (converted, aligned and cropped from the v2 world by sim/wb101-world.js tooling).',
        provider='derived', use='?splat=1')),
    ('panorama/wb1-reflection-pano.jpg', R + '/scenario-assets/world/wb1-reflection-pano.jpg', dict(
        what='Interior reflection panorama (stainless reflections, PMREM source).', provider='Scenario skybox', use='assets/gmp_env_wb1.jpg is its 1024x512 copy')),
    ('keyart/wb1-keyart.jpg', R + '/scenario-assets/keyart/wb1-keyart.jpg', dict(what='WB1 key art (world input v1, art reference).', provider='Scenario gpt-image-2', cu=47)),
    ('keyart/garderobe-keyart.jpg', R + '/scenario-assets/keyart/garderobe-keyart.jpg', dict(what='Garderobe key art (art reference).', provider='Scenario gpt-image-2', cu=47)),
    ('exterior/exterior-reference-board.jpg', R + '/m1/world/exterior-proposal/exterior-reference-board.jpg', dict(what='Exterior reference board (existing frames only, 0 CU).', provider='own frames')),
    ('exterior/scenario-job-spec.md', R + '/m1/world/exterior-proposal/scenario-job-spec.md', dict(what='Exterior campus world: job spec and dry-run quotes (not run).', provider='own')),
    ('exterior/research-marble-spark.md', R + '/fable/world/research-marble-spark.md', dict(what='Marble end of life 2027-01-08, Spark needs three >= r179, HY World and other replacements: sources and findings.', provider='own')),
    ('campus/campus.glb', REPO + '/assets/world/campus.glb', dict(what='Exterior campus as real geometry (tools/world/campus_gen.py, deterministic, 0 CU).', provider='own generator', use='sim/campus-world.js')),
    ('campus/campus.json', REPO + '/assets/world/campus.json', dict(what='Campus data: colliders, walkable areas, shell openings, viewpoints.', provider='own generator')),
    ('campus/campus-plan.png', REPO + '/assets/world/campus-plan.png', dict(what='Site plan.', provider='own generator')),
]


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def probe(p):
    """Structural facts of one file; raises on a broken file."""
    ext = p.rsplit('.', 1)[-1].lower()
    if ext == 'spz':
        raw = gzip.open(p, 'rb').read()
        magic, ver, n, shd, fb, flags, _ = struct.unpack('<IIIBBBB', raw[:16])
        assert magic == 0x5053474e, 'spz magic %08x' % magic
        shdim = {0: 0, 1: 9, 2: 24, 3: 45}[shd]
        per = (9 if ver >= 2 else 12) + 1 + 3 + 3 + (4 if ver >= 3 else 3) + shdim   # position, alpha, colour, scale, rotation, sh
        assert len(raw) - 16 == n * per, 'spz payload %d bytes for %d points of %d bytes' % (len(raw) - 16, n, per)
        return dict(kind='gaussian splat (spz v%d)' % ver, points=n, sh_degree=shd, fractional_bits=fb, raw_bytes=len(raw))
    if ext in ('jpg', 'jpeg', 'png'):
        b = open(p, 'rb').read()
        if b[:8] == b'\x89PNG\r\n\x1a\n':
            w, h = struct.unpack('>II', b[16:24]); assert b[-12:-8] == b'\x00\x00\x00\x00' and b[-8:-4] == b'IEND', 'png end'
            return dict(kind='image (png)', size=[w, h])
        assert b[:2] == b'\xff\xd8' and b.rstrip(b'\x00')[-2:] == b'\xff\xd9', 'jpeg start/end markers'
        i = 2
        while i < len(b):                                   # walk the segments to the frame header
            assert b[i] == 0xff, 'jpeg segment'; m = b[i + 1]; ln = struct.unpack('>H', b[i + 2:i + 4])[0]
            if m in (0xc0, 0xc1, 0xc2):
                h, w = struct.unpack('>HH', b[i + 5:i + 9]); return dict(kind='image (jpeg)', size=[w, h])
            i += 2 + ln
        raise AssertionError('jpeg without a frame header')
    if ext == 'glb':
        b = open(p, 'rb').read()
        magic, ver, ln = struct.unpack('<4sII', b[:12]); assert magic == b'glTF' and ver == 2 and ln == len(b), 'glb header'
        jl, jt = struct.unpack('<II', b[12:20]); assert jt == 0x4e4f534a; J = json.loads(b[20:20 + jl])
        return dict(kind='glb', meshes=len(J.get('meshes', [])), primitives=sum(len(m['primitives']) for m in J.get('meshes', [])), materials=len(J.get('materials', [])),
                    nodes=len(J.get('nodes', [])), images=len(J.get('images', [])))
    if ext == 'json':
        json.load(open(p, encoding='utf-8')); return dict(kind='json')
    if ext == 'md':
        open(p, encoding='utf-8').read(); return dict(kind='text')
    return dict(kind='binary')


def build(dest):
    out = []
    for name, src, rec in ITEMS:
        if not os.path.exists(src):
            print('MISSING source', src); return 1
        d = os.path.join(dest, name); os.makedirs(os.path.dirname(d), exist_ok=True)
        if not os.path.exists(d) or sha(d) != sha(src):
            shutil.copy2(src, d)
        e = dict(file=name, bytes=os.path.getsize(d), sha256=sha(d)); e.update(probe(d)); e.update(rec); out.append(e)
        print('  %-42s %9d  %s' % (name, e['bytes'], e['kind'] + (' %d points' % e['points'] if 'points' in e else '')))
    M = dict(note='World assets kept locally (World Labs ends Marble and its API on 2027-01-08). Folder: ' + dest + '. Check: python3 tools/world/archive.py verify',
             spent_cu=sum(e.get('cu', 0) for e in out), files=out)
    json.dump(M, open(MANIFEST, 'w', encoding='utf-8'), indent=1, ensure_ascii=False); open(MANIFEST, 'a').write('\n')
    shutil.copy2(MANIFEST, os.path.join(dest, 'ARCHIVE.json'))
    print('manifest', MANIFEST, len(out), 'files,', sum(e['bytes'] for e in out), 'bytes')
    return 0


def verify(dest):
    M = json.load(open(MANIFEST, encoding='utf-8')); bad = 0
    for e in M['files']:
        p = os.path.join(dest, e['file'])
        try:
            assert os.path.exists(p), 'missing'
            assert os.path.getsize(p) == e['bytes'], 'size %d, recorded %d' % (os.path.getsize(p), e['bytes'])
            assert sha(p) == e['sha256'], 'sha256 differs'
            f = probe(p)
            for k in ('points', 'size', 'meshes', 'primitives'):
                if k in e: assert f.get(k) == e[k], '%s %r, recorded %r' % (k, f.get(k), e[k])
            print('  PASS', e['file'])
        except Exception as x:
            bad += 1; print('  FAIL', e['file'], '-', x)
    print('world archive: %d files, %d FAIL' % (len(M['files']), bad))
    return 1 if bad else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['build', 'verify']); ap.add_argument('--dest', default=DEST)
    a = ap.parse_args(); sys.exit(build(a.dest) if a.cmd == 'build' else verify(a.dest))
