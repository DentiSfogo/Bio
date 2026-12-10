"""Convert Microsoft Rocketbox mocap clips (MIT) into BIO's compact clip library.

  python build_clips.py -- <f|m> --out DIR [--only id,id]

One library per skeleton (f = female avatars, m = male avatars). For every clip:
  * bone rotations are stored as ABSOLUTE parent-relative quaternions (rest-pose independent, see core.py),
    already in glTF/three.js axes, so a track value is assigned to bone.quaternion as is;
  * the root (the Biped centre-of-mass node, which sways with every step) is replaced by a clean root path:
    constant for in-place clips, a straight constant-velocity line for walk loops, a smoothed path + heading
    for starts, stops and turns. The pelvis keeps the residual sway relative to that root, so a runtime that
    replays the stored root path reproduces the captured foot plants exactly (no sliding by construction);
  * foot contact intervals, speed, and the walk-cycle phase at which start/stop/turn clips connect.

Output: rbx_<g>.json (index) + rbx_<g>.bin (int16 stream: key frames, quaternions, pelvis positions).
"""
import bpy, sys, os, json, math
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import core  # noqa: E402

ROOT = os.environ.get('RBX_ROOT', '/home/bio-dev/bio-release/v5.1/fable/rocketbox')
BONES = core.BODY_BONES + core.FINGER_BONES
LEGS = ['Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 R Thigh', 'Bip01 R Calf', 'Bip01 R Foot']
TOL = {'leg': 0.25, 'body': 0.45, 'finger': 1.6}            # degrees, keyframe reduction

# id: (set, source name without gender prefix, kind, loop)   kind: static | loco | move | turn
CLIPS = {
    'walk':          ('xy', 'walk_neutral', 'loco', True),
    'walk_slow':     ('xy', 'walk_slow_01', 'loco', True),
    'walk_fast':     ('xy', 'walk_fast_01', 'loco', True),
    'walk_start':    ('xy', 'walk_start', 'move', False),
    'walk_stop':     ('xy', 'walk_stop', 'move', False),
    'jog':           ('xy', 'run_slow_01', 'loco', True),
    'run':           ('xy', 'run_neutral_01', 'loco', True),
    'run_start':     ('xy', 'run_start', 'move', False),
    'run_stop':      ('xy', 'run_stop', 'move', False),
    'turn_l60':      ('xyz', 'turn_left_60', 'turn', False),
    'turn_l90':      ('xyz', 'turn_left_90', 'turn', False),
    'turn_l120':     ('xyz', 'turn_left_120', 'turn', False),
    'turn_l180':     ('xyz', 'turn_left_180', 'turn', False),
    'turn_r60':      ('xyz', 'turn_right_60', 'turn', False),
    'turn_r90':      ('xyz', 'turn_right_90', 'turn', False),
    'turn_r120':     ('xyz', 'turn_right_120', 'turn', False),
    'turn_r180':     ('xyz', 'turn_right_180', 'turn', False),
    'turnwalk_l60':  ('xyz', 'turn_left_60_to_walk', 'move', False),
    'turnwalk_l120': ('xyz', 'turn_left_120_to_walk', 'move', False),
    'turnwalk_l180': ('xyz', 'turn_left_180_to_walk', 'move', False),
    'turnwalk_r60':  ('xyz', 'turn_right_60_to_walk', 'move', False),
    'turnwalk_r120': ('xyz', 'turn_right_120_to_walk', 'move', False),
    'turnwalk_r180': ('xyz', 'turn_right_180_to_walk', 'move', False),
    'idle':          ('static', 'idle_neutral_01', 'static', True),
    'idle_2':        ('static', 'idle_neutral_02', 'static', True),
    'idle_3':        ('static', 'idle_neutral_03', 'static', True),
    'idle_breathe':  ('static', 'idle_breathe_01', 'static', True),
    'idle_look':     ('static', 'idle_look_around_01', 'static', True),
    'idle_wait':     ('static', 'idle_waiting_01', 'static', True),
    'talk_1':        ('static', 'gestic_talk_neutral_01', 'static', True),
    'talk_2':        ('static', 'gestic_talk_neutral_02', 'static', True),
    'talk_3':        ('static', 'gestic_talk_neutral_03', 'static', True),
    'talk_relaxed':  ('static', 'gestic_talk_relaxed_01', 'static', True),
    'talk_left':     ('static', 'gestic_talk_left_01', 'static', True),
    'talk_right':    ('static', 'gestic_talk_right_01', 'static', True),
    'listen':        ('static', 'gestic_listen_neutral_01', 'static', True),
    'listen_2':      ('static', 'gestic_listen_relaxed_01', 'static', True),
    'nod':           ('static', 'gestic_listen_accept_01', 'static', False),
    'nod_2':         ('static', 'gestic_listen_accept_03', 'static', False),
    'deny':          ('static', 'gestic_listen_deny_01', 'static', False),
    'present_l':     ('static', 'gestic_presentation_left_01', 'static', False),
    'present_r':     ('static', 'gestic_presentation_right_01', 'static', False),
    'thoughtful':    ('static', 'gestic_thoughtful_01', 'static', False),
    'shrug':         ('static', 'gestic_shrug_01', 'static', False),
    'moderate':      ('static', 'moderate_01', 'static', False),
    'wave':          ('static', 'wave_01', 'static', False),
    'clap':          ('static', 'claphands_01', 'static', False),
    'invite':        ('static', 'invite_sit', 'static', False),
    'work_mid':      ('static', 'work_mid', 'static', True),
    'work_table':    ('static', 'work_table', 'static', True),
    'docs_idle':     ('static', 'documents_idle', 'static', True),
    'docs_check':    ('static', 'documents_check', 'static', False),
    'docs_note':     ('static', 'documents_note', 'static', False),
    'docs_in':       ('static', 'documents_in', 'static', False),
    'docs_out':      ('static', 'documents_out', 'static', False),
    'phone':         ('static', 'cell_phone_textmessage', 'static', True),
    'crouch_idle':   ('static', 'crouch_idle', 'static', True),
}


def log(*a):
    print('rbx:', *a, flush=True)


def gauss_odd(x, sigma):
    """Gaussian low-pass with odd reflection at both ends (keeps the end values and slopes)."""
    n = len(x)
    if n < 3 or sigma <= 0:
        return x.copy()
    r = int(min(n - 1, math.ceil(sigma * 3)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    pre = 2 * x[0] - x[1:r + 1][::-1]
    post = 2 * x[-1] - x[-r - 1:-1][::-1]
    return np.convolve(np.concatenate([pre, x, post]), k, mode='valid')


def qmul(a, b):
    aw, ax, ay, az = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    bw, bx, by, bz = b[..., 0], b[..., 1], b[..., 2], b[..., 3]
    return np.stack([aw * bw - ax * bx - ay * by - az * bz, aw * bx + ax * bw + ay * bz - az * by,
                     aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw], -1)


def continuity(q):
    """Flip signs so neighbouring keys are on the same hemisphere (needed for linear interpolation)."""
    q = q.copy()
    for i in range(1, len(q)):
        if np.dot(q[i], q[i - 1]) < 0:
            q[i] = -q[i]
    return q


def reduce_quat(q, tol_deg, maxstep=24):
    """Greedy key reduction: keep a key when normalised-lerp between kept keys would exceed tol."""
    n = len(q)
    if n == 1:
        return [0]
    cos_tol = math.cos(math.radians(tol_deg) / 2)
    if np.all(np.abs(q @ q[0]) >= cos_tol):
        return [0]
    keys = [0]; i = 0
    while i < n - 1:
        j = min(n - 1, i + maxstep)
        while j > i + 1:
            t = (np.arange(i + 1, j) - i) / (j - i)
            lerp = q[i][None, :] * (1 - t)[:, None] + q[j][None, :] * t[:, None]
            lerp /= np.linalg.norm(lerp, axis=1)[:, None]
            if np.all(np.abs(np.sum(lerp * q[i + 1:j], axis=1)) >= cos_tol):
                break
            j -= 1
        keys.append(j); i = j
    return keys


def reduce_vec(p, tol, maxstep=24):
    n = len(p)
    if n == 1 or np.all(np.linalg.norm(p - p[0], axis=1) <= tol):
        return [0]
    keys = [0]; i = 0
    while i < n - 1:
        j = min(n - 1, i + maxstep)
        while j > i + 1:
            t = (np.arange(i + 1, j) - i) / (j - i)
            lerp = p[i][None, :] * (1 - t)[:, None] + p[j][None, :] * t[:, None]
            if np.all(np.linalg.norm(lerp - p[i + 1:j], axis=1) <= tol):
                break
            j -= 1
        keys.append(j); i = j
    return keys


def sample(path):
    """Per frame: root object (x, y, yaw) and world matrices of all library bones (metres, unscaled)."""
    core.reset()
    arm, _, _ = core.import_fbx(path)
    act = bpy.data.actions[0]
    f0, f1 = [int(round(v)) for v in act.frame_range]
    sc = bpy.context.scene
    names = [b for b in BONES if b in arm.pose.bones]
    parents = {b: (arm.data.bones[b].parent.name if arm.data.bones[b].parent else None) for b in names}
    n = f1 - f0 + 1
    W = np.zeros((n, len(names), 4, 4), dtype=np.float64)
    obj = np.zeros((n, 3), dtype=np.float64)
    toe = np.zeros((n, 2, 3), dtype=np.float64)
    for i, fr in enumerate(range(f0, f1 + 1)):
        sc.frame_set(fr)
        mw = arm.matrix_world
        obj[i] = (mw[0][3], mw[1][3], math.atan2(mw[1][0], mw[0][0]))
        for k, b in enumerate(names):
            W[i, k] = np.array(core._unscale(mw @ arm.pose.bones[b].matrix))
        for s, side in enumerate('LR'):
            pb = arm.pose.bones[f'Bip01 {side} Toe0']
            toe[i, s] = np.array((mw @ pb.matrix).to_translation())
    rest = {}
    aw = arm.matrix_world
    for b in ('Bip01 Pelvis', 'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 L Toe0'):
        rest[b] = np.array(aw @ arm.data.bones[b].head_local)
    return dict(names=names, parents=parents, W=W, obj=obj, toe=toe, fps=sc.render.fps / sc.render.fps_base, rest=rest)


def root_path(S, kind, loop):
    """Clean root per frame in Blender space: x, y, heading (rad, 0 = the clip's initial facing, -Y)."""
    obj = S['obj']; n = len(obj)
    yaw = np.unwrap(obj[:, 2])
    pel = S['W'][:, S['names'].index('Bip01 Pelvis'), :3, 3]
    x = np.zeros(n); y = np.zeros(n); h = np.zeros(n)
    if kind == 'static':
        x[:] = (pel[0, 0] + pel[-1, 0]) / 2; y[:] = (pel[0, 1] + pel[-1, 1]) / 2
    elif kind == 'loco':
        d = pel[-1, :2] - pel[0, :2]
        t = np.linspace(0, 1, n)
        x = pel[0, 0] + d[0] * t; y = pel[0, 1] + d[1] * t
        off = (pel[:, :2] - np.stack([x, y], 1)).mean(0)          # pelvis centred on the root on average
        x += off[0]; y += off[1]
        h[:] = math.atan2(d[1], d[0]) + math.pi / 2                 # heading 0 = travelling along -Y
    else:
        x = gauss_odd(pel[:, 0], 12); y = gauss_odd(pel[:, 1], 12)
        if kind == 'turn' or S.get('set') == 'xyz':
            hs = gauss_odd(yaw, 8)
            h = hs - hs[0]
            total = h[-1]
            if abs(total) > 0.2:                                   # monotone heading for scalable turns
                sg = 1 if total > 0 else -1
                h = sg * np.maximum.accumulate(np.clip(sg * h, 0, abs(total)))
        if kind == 'turn':                                         # in-place turn: root slides smoothly to the end spot
            t = np.linspace(0, 1, n); s = t * t * (3 - 2 * t)
            x = pel[0, 0] + (pel[-1, 0] - pel[0, 0]) * s; y = pel[0, 1] + (pel[-1, 1] - pel[0, 1]) * s
    return x, y, h


def convert(S, kind, loop):
    names = S['names']; W = S['W']; n = len(W)
    idx = {b: i for i, b in enumerate(names)}
    x, y, h = root_path(S, kind, loop)
    # root matrices (Blender): translation (x, y, 0), rotation about Z by heading
    R = np.zeros((n, 4, 4)); R[:, 3, 3] = 1; R[:, 2, 2] = 1
    R[:, 0, 0] = np.cos(h); R[:, 0, 1] = -np.sin(h); R[:, 1, 0] = np.sin(h); R[:, 1, 1] = np.cos(h)
    R[:, 0, 3] = x; R[:, 1, 3] = y
    Rinv = np.linalg.inv(R)
    quats = {}; pos = None
    YUP = np.array(core.YUP)
    for b in names:
        p = S['parents'][b]
        if p in idx:                              # child bones keep their Blender bone-local frames in glTF (measured on the exporter)
            L = np.linalg.inv(W[:, idx[p]]) @ W[:, idx[b]]
        else:                                     # root bone: relative to the clean root, then Z-up -> Y-up
            assert pos is None, 'second root bone: ' + b
            L = YUP[None] @ (Rinv @ W[:, idx[b]])
            pos = L[:, :3, 3].copy()              # glTF metres
        q = np.array([core.Matrix(L[i].tolist()).to_quaternion()[:] for i in range(n)])     # w, x, y, z
        q = continuity(q)
        quats[b] = np.stack([q[:, 1], q[:, 2], q[:, 3], q[:, 0]], 1)                        # glTF x, y, z, w
    # root motion relative to frame 0, in the root's own initial frame: forward (m), left (m), yaw (rad, left +)
    dx = x - x[0]; dy = y - y[0]
    c0, s0 = math.cos(h[0]), math.sin(h[0])
    fwd = -(-s0 * dx + c0 * dy)                 # forward axis = -Y rotated by heading
    left = c0 * dx + s0 * dy
    root = np.stack([fwd, left, h - h[0]], 1)
    # foot contacts from toe/foot heights and horizontal speed
    contacts = {}
    fps = S['fps']
    for s, side in enumerate('LR'):
        foot = W[:, idx[f'Bip01 {side} Foot'], :3, 3]; toe = S['toe'][:, s]
        v = np.zeros(n); v[1:] = np.linalg.norm((toe[1:, :2] - toe[:-1, :2]), axis=1) * fps
        v[0] = v[1] if n > 1 else 0
        zf = foot[:, 2] - foot[:, 2].min(); zt = toe[:, 2] - toe[:, 2].min()
        on = (v < 0.4) & (zt < 0.04) & (zf < 0.17)             # ball of the foot on the floor and still: foot-flat until toe-off (the ankle is already rising)
        iv = []; a = None
        for i in range(n):
            if on[i] and a is None: a = i
            if (not on[i] or i == n - 1) and a is not None:
                e = i if on[i] else i - 1
                if e - a >= 2: iv.append([a, e])
                a = None
        contacts[side] = iv
    return quats, pos, root, contacts


def pack(clips, out, g, meta):
    stream = []
    off = 0
    index = {}
    for cid, C in clips.items():
        tr = []
        for bi, b in enumerate(BONES):
            if b not in C['quats']:
                continue
            q = C['quats'][b]
            tol = TOL['finger'] if 'Finger' in b else TOL['leg'] if b in LEGS or 'Pelvis' in b else TOL['body']
            keys = reduce_quat(q, tol)
            a = np.concatenate([np.array(keys, dtype=np.int16), np.round(q[keys] * 32767).astype(np.int16).ravel()])
            stream.append(a); tr.append([bi, len(keys), off]); off += len(a)
        keys = reduce_vec(C['pos'], 0.0012)
        a = np.concatenate([np.array(keys, dtype=np.int16), np.round(C['pos'][keys] * 10000).astype(np.int16).ravel()])
        stream.append(a); ptr = [len(keys), off]; off += len(a)
        e = dict(n=C['n'], fps=C['fps'], loop=C['loop'], kind=C['kind'], src=C['src'], t=tr, p=ptr, fc=C['contacts'])
        if C['kind'] != 'static':
            r = C['root']
            e['root'] = dict(f=[round(float(v), 4) for v in r[:, 0]], l=[round(float(v), 4) for v in r[:, 1]],
                             y=[round(float(v), 4) for v in r[:, 2]])
            e['dist'] = round(float(r[-1, 0]), 4); e['yaw'] = round(float(math.degrees(r[-1, 2])), 2)
            e['speed'] = round(float(r[-1, 0] / ((C['n'] - 1) / C['fps'])), 4)
        for k in ('sync', 'cycle'):
            if k in C: e[k] = C[k]
        index[cid] = e
    data = np.concatenate(stream).astype('<i2')
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, f'rbx_{g}.bin'), 'wb') as f:
        f.write(data.tobytes())
    meta = dict(meta, bones=[b.replace('Bip01 ', '').replace(' ', '') for b in BONES], clips=index, int16=int(len(data)))
    with open(os.path.join(out, f'rbx_{g}.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'))
    return len(data) * 2


def pose_dist(qa, qb):
    d = 0.0
    for b in LEGS + ['Bip01 L UpperArm', 'Bip01 R UpperArm']:
        d += 2 * math.acos(min(1.0, abs(float(np.dot(qa[b], qb[b])))))
    return d


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    g = argv[0]
    opt = dict(zip(argv[1::2], argv[2::2]))
    only = set(opt['--only'].split(',')) if '--only' in opt else None
    clips = {}; meta = {}
    for cid, (st, name, kind, loop) in CLIPS.items():
        if only and cid not in only:
            continue
        path = os.path.join(ROOT, 'anims', st, f'{g}_{name}.max.fbx')
        if not os.path.exists(path):
            alt = [s for s in ('static', 'xy', 'xyz') if os.path.exists(os.path.join(ROOT, 'anims', s, f'{g}_{name}.max.fbx'))]
            if not alt:
                log('SKIP (no source)', cid, name); continue
            st = alt[0]; path = os.path.join(ROOT, 'anims', st, f'{g}_{name}.max.fbx')
        S = sample(path); S['set'] = st
        quats, pos, root, contacts = convert(S, kind, loop)
        n = len(pos)
        clips[cid] = dict(quats=quats, pos=pos, root=root, contacts=contacts, n=n, fps=S['fps'], loop=loop, kind=kind, src=f'{g}_{name}')
        if not meta:
            r = S['rest']
            meta = dict(gender=g, hip=round(float(r['Bip01 Pelvis'][2]), 4),
                        thigh=round(float(np.linalg.norm(r['Bip01 L Calf'] - r['Bip01 L Thigh'])), 4),
                        calf=round(float(np.linalg.norm(r['Bip01 L Foot'] - r['Bip01 L Calf'])), 4),
                        ankle=round(float(r['Bip01 L Foot'][2]), 4),
                        parents={b.replace('Bip01 ', '').replace(' ', ''): (p.replace('Bip01 ', '').replace(' ', '') if p else None) for b, p in S['parents'].items()})
        log(cid, f'{g}_{name}', st, 'frames', n, 'dist', round(float(root[-1, 0]), 3), 'lat', round(float(root[-1, 1]), 3),
            'yaw', round(math.degrees(float(root[-1, 2])), 1), 'pelvis y', round(float(pos[:, 1].min()), 3), round(float(pos[:, 1].max()), 3),
            'contacts L', contacts['L'][:4], 'R', contacts['R'][:4])
    # walk-cycle phases at which the transition clips connect (per loop: {loop id: {frame, err}})
    keyb = LEGS + ['Bip01 L UpperArm', 'Bip01 R UpperArm']
    for loopid, Wc in clips.items():
        if Wc['kind'] != 'loco':
            continue
        frames = [{b: Wc['quats'][b][i] for b in keyb} for i in range(Wc['n'] - 1)]
        for cid, C in clips.items():
            if cid.endswith('_stop'):
                f = {b: C['quats'][b][0] for b in keyb}
            elif cid.endswith('_start') or cid.startswith('turnwalk'):
                f = {b: C['quats'][b][-1] for b in keyb}
            else:
                continue
            d = [pose_dist(f, fr) for fr in frames]
            k = int(np.argmin(d))
            C.setdefault('sync', {})[loopid] = dict(frame=k, err=round(float(math.degrees(d[k])), 1))
    for cid, C in clips.items():
        if 'sync' in C:
            log('sync', cid, C['sync'])
    for cid, C in clips.items():                                   # walk cycle info: stride length
        if C['kind'] == 'loco':
            C['cycle'] = dict(stride=round(float(C['root'][-1, 0]), 4), period=round((C['n'] - 1) / C['fps'], 4))
    size = pack(clips, opt.get('--out', '.'), g, meta)
    log('LIB-DONE', g, 'clips', len(clips), 'bytes', size, 'meta', {k: v for k, v in meta.items() if k != 'parents'})


if __name__ == '__main__':
    main()
