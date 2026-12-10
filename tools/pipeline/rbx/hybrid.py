"""A generated garment body on the shared rig (Blender, called from build_avatar.py when a recipe has 'body').

The body mesh comes from an image-to-3D model that was fed a four-view turnaround of the character IN THE RIG'S BIND POSE
(build_avatar.py --views renders the pose sheet, an image model restyles it to the art direction, Scenario job ids in
assets/characters/SOURCE.md). So the mesh already stands where the skeleton stands and only needs:
  orient + fit -> skin weights copied from the avatar's own professionally skinned mesh -> head and hands cut away
  (the avatar keeps its animated head with blendshapes and its hands with finger bones) -> decimate -> one PBR material.
"""
import json
import math
import os
import struct

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

import core


def log(*a):
    print('rbx:', *a, flush=True)


def glb_images(path, outdir):
    """Write the images embedded in a GLB to files; returns {color|orm|normal: path}."""
    os.makedirs(outdir, exist_ok=True)
    with open(path, 'rb') as f:
        f.read(12)
        n, _ = struct.unpack('<II', f.read(8)); J = json.loads(f.read(n))
        bl, _ = struct.unpack('<II', f.read(8)); B = f.read(bl)
    out = {}
    for im in J.get('images', []):
        bv = J['bufferViews'][im['bufferView']]
        o = bv.get('byteOffset', 0)
        name = (im.get('name') or 'img').lower()
        kind = 'normal' if 'normal' in name else 'orm' if ('orm' in name or 'rough' in name) else 'color'
        p = os.path.join(outdir, f"gen_{kind}.{'png' if im.get('mimeType') == 'image/png' else 'jpg'}")
        with open(p, 'wb') as g:
            g.write(B[o:o + bv['byteLength']])
        out[kind] = p
    return out


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path, merge_vertices=True)       # one surface: a glTF splits vertices at every UV seam
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    ob = max((o for o in new if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    M = ob.matrix_world.copy()
    ob.parent = None; ob.matrix_world = Matrix.Identity(4); ob.data.transform(M)
    for o in new:
        if o is not ob:
            bpy.data.objects.remove(o)
    ob.data.materials.clear()
    bm = bmesh.new(); bm.from_mesh(ob.data)
    n0 = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(ob.data); bm.free(); ob.data.update()
    log('generated mesh', 'verts', n0, '->', len(ob.data.vertices), 'faces', len(ob.data.polygons))
    return ob


def co(ob):
    a = np.empty(len(ob.data.vertices) * 3, dtype=np.float64); ob.data.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def landmarks(V):
    """Heights that describe a standing A-pose figure, independent of clothing bulk: floor, crotch, armpits, shoulder tops."""
    zmin = V[:, 2].min(); H = V[:, 2].max() - zmin
    mid = V[(np.abs(V[:, 0] - (V[:, 0].max() + V[:, 0].min()) / 2) < 0.015) & (V[:, 2] > zmin + 0.25 * H) & (V[:, 2] < zmin + 0.62 * H)]
    return dict(floor=float(zmin), top=float(V[:, 2].max()), crotch=float(mid[:, 2].min()) if len(mid) else float('nan'),
                span=float(V[:, 0].max() - V[:, 0].min()), cx=float((V[:, 0].max() + V[:, 0].min()) / 2))


def bone_fit(ob, arm):
    """Centre the generated limbs on the bones of the rig: one depth shift for the whole figure and one lift for shoulders, arms and neck.
    An image-to-3D model keeps the pose of the turnaround but not its exact proportions; a sleeve that hangs beside its bone swings off-axis."""
    V = co(ob); mw = arm.matrix_world
    P = lambda n: np.array(mw @ arm.data.bones[n].head_local)
    dys, dzs = [], []
    for s in 'LR':
        for a, b, kind, ts in ((f'Bip01 {s} Thigh', f'Bip01 {s} Calf', 'leg', (0.6, 0.85)), (f'Bip01 {s} Calf', f'Bip01 {s} Foot', 'leg', (0.3, 0.6)),
                               (f'Bip01 {s} UpperArm', f'Bip01 {s} Forearm', 'arm', (0.35, 0.7)), (f'Bip01 {s} Forearm', f'Bip01 {s} Hand', 'arm', (0.3, 0.7))):
            pa, pb = P(a), P(b)
            for t in ts:
                c = pa + (pb - pa) * t
                if kind == 'leg':
                    m = (np.abs(V[:, 2] - c[2]) < 0.008) & (V[:, 0] * c[0] > 0) & (np.abs(V[:, 0]) > 0.012)
                else:
                    m = (np.abs(V[:, 0] - c[0]) < 0.008) & (np.abs(V[:, 2] - c[2]) < 0.2)
                if m.sum() < 8:
                    continue
                S = V[m]; dys.append(c[1] - (S[:, 1].min() + S[:, 1].max()) / 2)
                if kind == 'arm':
                    dzs.append(c[2] - (S[:, 2].min() + S[:, 2].max()) / 2)
    dy = float(np.clip(np.median(dys), -0.08, 0.08)) if len(dys) >= 6 else 0.0
    dz = float(np.clip(np.median(dzs) - 0.005, -0.05, 0.05)) if len(dzs) >= 4 else 0.0   # 5 mm: a loose sleeve hangs a little under the arm
    V[:, 1] += dy
    z0 = landmarks(V)['crotch'] + 0.05; z1 = float(np.mean([P(f'Bip01 {s} UpperArm')[2] for s in 'LR'])) - 0.07
    sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    fz = sm((V[:, 2] - z0) / max(1e-3, z1 - z0)); fx = sm((np.abs(V[:, 0]) - 0.19) / 0.06) * sm((V[:, 2] - 0.9) / 0.1)
    V[:, 2] += dz * np.maximum(fz, fx)
    ob.data.vertices.foreach_set('co', V.reshape(-1)); ob.data.update()
    log('bone fit depth', round(dy, 4), 'lift', round(dz, 4), 'samples', len(dys), len(dzs), 'depth offsets', np.round(dys, 3).tolist(), 'height offsets', np.round(dzs, 3).tolist())


def neck_edge(mesh, hi, z_max):
    """The open lower edge of the avatar's neck: azimuth about its own centre, height and radius of every edge vertex."""
    A = co(mesh); cnt = {}
    for p in mesh.data.polygons:
        if p.material_index in hi:
            for e in p.edge_keys:
                cnt[e] = cnt.get(e, 0) + 1
    bv = sorted({i for e, c in cnt.items() if c == 1 for i in e if A[i, 2] < z_max})
    L = A[bv]; cx, cy = float(L[:, 0].mean()), float(L[:, 1].mean())
    th = np.arctan2(L[:, 0] - cx, -(L[:, 1] - cy)); o = np.argsort(th)
    return dict(cx=cx, cy=cy, th=th[o], z=L[o, 2], r=np.hypot(L[o, 0] - cx, L[o, 1] - cy), n=len(bv))


def orient_fit(ob, ref, arm):
    """Stand the generated mesh like the avatar: Z up, facing -Y, feet on the floor, same arm span."""
    V = co(ob); ext = V.max(0) - V.min(0)
    if int(np.argmax(ext)) != 2:
        raise RuntimeError('generated mesh is not upright: extents ' + str(ext))
    if ext[1] > ext[0]:                                             # arm span must run along X
        ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z')); V = co(ob)
    zmin = V[:, 2].min(); H = V[:, 2].max() - zmin
    feet = V[V[:, 2] < zmin + 0.035 * H]; shin = V[(V[:, 2] > zmin + 0.12 * H) & (V[:, 2] < zmin + 0.25 * H)]
    if feet[:, 1].mean() > shin[:, 1].mean():                       # toes point to -Y
        ob.data.transform(Matrix.Rotation(math.pi, 4, 'Z')); V = co(ob)
    R = co(ref); lr = landmarks(R); lg = landmarks(V)
    # scale: wrist to wrist. Fingertips differ with the hand pose, the hand bones of the rig and the cuffs of the garment do not.
    hx = [abs((arm.matrix_world @ arm.data.bones[f'Bip01 {s} Hand'].head_local).x) for s in 'LR']
    hz = float(np.mean([(arm.matrix_world @ arm.data.bones[f'Bip01 {s} Hand'].head_local).z for s in 'LR']))
    s = lr['span'] / lg['span']
    ob.data.transform(Matrix.Translation((-lg['cx'], 0, -lg['floor']))); ob.data.transform(Matrix.Scale(s, 4)); V = co(ob)
    band = lambda A, top: A[(A[:, 2] > 0.5 * top) & (A[:, 2] < 0.72 * top) & (np.abs(A[:, 0]) < 0.12)]
    dy = band(R, lr['top'])[:, 1].mean() - band(V, lr['top'])[:, 1].mean()
    ob.data.transform(Matrix.Translation((lr['cx'], dy, lr['floor'])))
    bone_fit(ob, arm); V = co(ob)
    lg2 = landmarks(V)
    pel = (arm.matrix_world @ arm.data.bones['Bip01 Pelvis'].head_local)
    log('fit scale', round(s, 4), 'dy', round(float(dy), 4), 'avatar', {k: round(v, 3) for k, v in lr.items()}, 'generated', {k: round(v, 3) for k, v in lg2.items()},
        'rig: pelvis z', round(pel.z, 3), 'hand |x|', [round(x, 3) for x in hx], 'hand z', round(hz, 3))
    return lr, lg2


def apply_modifier(ob, m):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=m.name)


def transfer_weights(src, dst):
    for g in src.vertex_groups:
        if g.name not in dst.vertex_groups:
            dst.vertex_groups.new(name=g.name)
    m = dst.modifiers.new('wt', 'DATA_TRANSFER')
    m.object = src; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}; m.vert_mapping = 'POLYINTERP_NEAREST'
    m.layers_vgroup_select_src = 'ALL'; m.layers_vgroup_select_dst = 'NAME'
    apply_modifier(dst, m)


def weights(ob):
    W = np.zeros((len(ob.data.vertices), len(ob.vertex_groups)), dtype=np.float32)
    for v in ob.data.vertices:
        for g in v.groups:
            W[v.index, g.group] = g.weight
    return W


def set_weights(ob, W, limit=4):
    names = [g.name for g in ob.vertex_groups]
    idx = np.argsort(-W, axis=1)[:, :limit]
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    groups = {}
    for vi in range(W.shape[0]):
        w = W[vi, idx[vi]]; t = float(w.sum())
        if t <= 0:
            continue
        for gi, x in zip(idx[vi], w):
            if x / t < 0.01:
                continue
            g = groups.get(gi)
            if g is None:
                g = groups[gi] = ob.vertex_groups.new(name=names[gi])
            g.add([vi], float(x / t), 'REPLACE')


def smooth_weights(ob, W, iters=2, lam=0.5):
    n = W.shape[0]
    e = np.empty(len(ob.data.edges) * 2, dtype=np.int64); ob.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    deg = np.zeros(n); np.add.at(deg, e[:, 0], 1); np.add.at(deg, e[:, 1], 1); deg[deg == 0] = 1
    for _ in range(iters):
        S = np.zeros_like(W); np.add.at(S, e[:, 0], W[e[:, 1]]); np.add.at(S, e[:, 1], W[e[:, 0]])
        W = (1 - lam) * W + lam * S / deg[:, None]
    return W


def face_colors(ob, image_path):
    """Base colour at the UV centre of every polygon (0..1)."""
    from PIL import Image
    im = np.asarray(Image.open(image_path).convert('RGB').resize((1024, 1024)), dtype=np.float32) / 255.0
    uv = np.empty(len(ob.data.loops) * 2); ob.data.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    out = np.zeros((len(ob.data.polygons), 3), dtype=np.float32)
    for p in ob.data.polygons:
        c = uv[p.loop_start:p.loop_start + p.loop_total].mean(0)
        x = min(1023, max(0, int(c[0] % 1.0 * 1024))); y = min(1023, max(0, int((1 - c[1] % 1.0) * 1024)))
        out[p.index] = im[y, x]
    return out


def tone_match(gen, mesh, hi, imgs, fc, garment, dark, neck, head, neck_floor, dead, cand=None):
    """Scale the skin texels of the generated colour map so that its neck/chest skin has the mean colour of the avatar's neck."""
    from PIL import Image
    hmat = mesh.material_slots[hi[0]].material
    himg = next(n.image for n in hmat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'color' in os.path.basename(n.image.filepath))
    fa = face_colors(mesh, bpy.path.abspath(himg.filepath)); A = co(mesh)
    ref = [p.index for p in mesh.data.polygons if p.material_index in hi and neck_floor - 0.01 < np.mean([A[i, 2] for i in p.vertices]) < neck_floor + 0.06]
    deadset = set(dead)
    own = [p.index for p in gen.data.polygons if not garment[p.index] and not dark[p.index]      # cut faces count too: same skin, more samples
           and (float(neck[list(p.vertices)].mean() + head[list(p.vertices)].mean()) > 0.05 or (cand is not None and cand[p.index]))]
    skin = lambda c: (c[:, 0] > c[:, 1]) & (c[:, 1] > c[:, 2] * 0.95) & (c[:, 0] > 0.3) & (c[:, 0] - c[:, 2] > 0.07)
    ra = fa[ref]; ra = ra[skin(ra)]; ga = fc[own]; ga = ga[skin(ga)]
    if len(ra) < 20 or len(ga) < 20:
        log('tone match: too few skin faces', len(ra), len(ga)); return
    gain = np.clip(np.median(ra, 0) / np.maximum(np.median(ga, 0), 1e-3), 0.6, 1.6)
    im = np.asarray(Image.open(imgs['color']).convert('RGB')).astype(np.float32) / 255.0
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    m = (r > g) & (g > b * 0.95) & (r > 0.3) & (r - b > 0.07)
    im[m] = np.clip(im[m] * gain, 0, 1)
    out = os.path.join(os.path.dirname(imgs['color']), 'gen_color_tone.png')
    Image.fromarray((im * 255 + 0.5).astype(np.uint8)).save(out); imgs['color'] = out
    log('tone match gain', np.round(gain, 3).tolist(), 'avatar neck', np.round(np.median(ra, 0), 3).tolist(), 'generated', np.round(np.median(ga, 0), 3).tolist(),
        'skin texels', int(m.sum()))


def descendants(arm, name):
    out = [name]
    for b in arm.data.bones[name].children_recursive:
        out.append(b.name)
    return out


def swap_body(cid, R, arm, mesh, work, poly_part, body_color=None):
    """Replace the avatar's clothing by the generated garment. Returns the new skinned object 'Suit'."""
    B = R['body']
    imgs = glb_images(B['glb'], os.path.join(work, cid))
    gen = import_glb(B['glb']); gen.name = 'Suit'
    orient_fit(gen, mesh, arm)
    if B.get('z_fit'):                                              # optional piecewise height correction [[z_generated, z_wanted], ...]
        zs = np.array(B['z_fit'], dtype=np.float64); V = co(gen)
        z = V[:, 2]; V[:, 2] = np.where(z > zs[-1, 0], z + (zs[-1, 1] - zs[-1, 0]), np.interp(z, zs[:, 0], zs[:, 1]))
        gen.data.vertices.foreach_set('co', V.reshape(-1)); gen.data.update()
    target = int(B.get('tris', 24000)); ntri = sum(len(p.vertices) - 2 for p in gen.data.polygons)
    if ntri > target * 1.25:                                        # decimate with the head still on; the cut below removes ~15 %
        m = gen.modifiers.new('dec', 'DECIMATE'); m.ratio = target * 1.18 / ntri
        apply_modifier(gen, m)
    transfer_weights(mesh, gen)
    W = smooth_weights(gen, weights(gen), 2)
    names = [g.name for g in gen.vertex_groups]; gi = {n: i for i, n in enumerate(names)}
    col = lambda ns: [gi[n] for n in ns if n in gi]
    head = W[:, col(descendants(arm, 'Bip01 Head'))].sum(1); neck = W[:, col(['Bip01 Neck'])].sum(1)
    hand = W[:, col(descendants(arm, 'Bip01 L Hand') + descendants(arm, 'Bip01 R Hand'))].sum(1)
    fc = face_colors(gen, imgs['color'])
    blue = (fc[:, 2] > fc[:, 0] * 1.25) & (fc[:, 2] > fc[:, 1] * 1.05)
    garment = blue if B.get('garment', 'blue') == 'blue' else (fc.max(1) - fc.min(1) < 0.12) | blue
    # Neck: the avatar brings head and neck down to its own collar line, an open edge that is lowest in front. Generated skin is kept only below
    # that edge, and its upper rim is drawn in to just inside the avatar's neck: the two skins meet inside one another, without a ledge or a stub.
    hi = [i for i, s in enumerate(mesh.material_slots) if s.material and s.material.name.lower().endswith('head')]
    hv = set()
    for p in mesh.data.polygons:
        if p.material_index in hi:
            hv.update(p.vertices)
    A = co(mesh); hz = np.array([A[i, 2] for i in hv]); hx = np.array([abs(A[i, 0]) for i in hv])
    neck_floor = float(hz[hx < 0.12].min()) + 0.012
    z_chin = (arm.matrix_world @ arm.data.bones['Bip01 Head'].head_local).z + 0.02
    NE = neck_edge(mesh, hi, z_chin - 0.012)
    dark = fc.max(1) < 0.3                                            # hair
    V = co(gen); dead = []
    th_v = np.arctan2(V[:, 0] - NE['cx'], -(V[:, 1] - NE['cy'])); r_v = np.hypot(V[:, 0] - NE['cx'], V[:, 1] - NE['cy'])
    zb_v = np.interp(th_v, NE['th'], NE['z'], period=2 * math.pi); rb_v = np.interp(th_v, NE['th'], NE['r'], period=2 * math.pi)
    near = (r_v < 0.13) & (V[:, 2] > neck_floor - 0.08)
    for p in gen.data.polygons:
        vs = list(p.vertices); h = float(head[vs].mean()); nk = float(neck[vs].mean()); hd = float(hand[vs].mean()); z = float(V[vs, 2].mean())
        g = bool(garment[p.index]); above = bool(near[vs].all()) and z > float(zb_v[vs].mean()) + 0.03
        if (hd > 0.45 and not g) or (h > 0.5 and (not g or z > z_chin)) or (not g and above) or \
                (not g and dark[p.index] and h + nk > 0.2 and z > neck_floor - 0.02):
            dead.append(p.index)
    deadset = set(dead); ng = np.zeros(len(V), dtype=np.int32); ns = np.zeros(len(V), dtype=np.int32)
    for p in gen.data.polygons:
        if p.index not in deadset:
            (ng if garment[p.index] else ns)[list(p.vertices)] += 1
    rim = (ns > 0) & (ng == 0) & near & (V[:, 2] > zb_v - 0.04)       # skin-only vertices: the collar keeps its shape
    t = np.clip((V[:, 2] - (zb_v - 0.04)) / 0.04, 0, 1); t = t * t * (3 - 2 * t)   # full at the edge and above it: hidden inside the avatar's neck
    k = np.where(rim, (r_v + (rb_v - 0.006 - r_v) * t) / np.maximum(r_v, 1e-6), 1.0)
    cand = np.array([bool(near[list(p.vertices)].all()) for p in gen.data.polygons])
    V[:, 0] = NE['cx'] + (V[:, 0] - NE['cx']) * k; V[:, 1] = NE['cy'] + (V[:, 1] - NE['cy']) * k
    gen.data.vertices.foreach_set('co', V.reshape(-1)); gen.data.update()
    log('neck', 'floor', round(neck_floor, 3), 'chin', round(z_chin, 3), 'edge verts', NE['n'], 'edge z', round(float(NE['z'].min()), 3), round(float(NE['z'].max()), 3),
        'edge r', round(float(NE['r'].mean()), 3), 'rim verts drawn in', int(rim.sum()), 'rim r before', round(float(r_v[rim].mean()) if rim.any() else 0, 3))
    # skin tone of the generated chest/neck -> the avatar's neck
    try:
        tone_match(gen, mesh, hi, imgs, fc, garment, dark, neck, head, neck_floor, dead, cand)
    except Exception as e:                                            # cosmetic: never stops a build
        log('tone match skipped:', repr(e))
    bm = bmesh.new(); bm.from_mesh(gen.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in dead], context='FACES')
    # drop small loose islands (bits of hair, fingers)
    bm.faces.ensure_lookup_table(); seen = set(); small = []; sizes = []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack = [f]; isl = []; seen.add(f.index)
        while stack:
            g = stack.pop(); isl.append(g)
            for e in g.edges:
                for h2 in e.link_faces:
                    if h2.index not in seen:
                        seen.add(h2.index); stack.append(h2)
        sizes.append(len(isl))
        if len(isl) < 150:
            small += isl
    log('islands after the cut', sorted(sizes, reverse=True)[:12], 'of', len(sizes))
    bmesh.ops.delete(bm, geom=small, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(gen.data); bm.free(); gen.data.update()
    W2 = smooth_weights(gen, weights(gen), 1)
    nm2 = [g.name for g in gen.vertex_groups]; ix = {n: i for i, n in enumerate(nm2)}
    hcols = [ix[n] for n in descendants(arm, 'Bip01 Head') if n in ix]
    if hcols and 'Bip01 Neck' in ix and 'Bip01 Spine2' in ix:          # the collar stays on the shoulders: head -> neck, half of the neck -> chest
        hw = W2[:, hcols].sum(1); W2[:, hcols] = 0; nkw = W2[:, ix['Bip01 Neck']] + hw
        W2[:, ix['Bip01 Neck']] = nkw * 0.5; W2[:, ix['Bip01 Spine2']] += nkw * 0.5
    set_weights(gen, W2)
    for p in gen.data.polygons:
        p.use_smooth = True
    mat = bpy.data.materials.new('x_suit'); mat.use_nodes = True; gen.data.materials.append(mat)
    mat.use_backface_culling = False                               # collar and cuffs are open: their inside is fabric, not a hole
    md = gen.modifiers.new('Armature', 'ARMATURE'); md.object = arm; gen.parent = arm
    # the avatar keeps head, hair and hands; its clothing goes
    part = None
    bi = [i for i, s in enumerate(mesh.material_slots) if s.material and s.material.name.lower().endswith('body')]
    if bi:
        part = poly_part(mesh)
        # hands = skin only: the avatar's own cuff is weighted to the hand too and would poke out of the new sleeve
        skin = np.ones(len(mesh.data.polygons), dtype=bool)
        if body_color and os.path.exists(body_color):
            fcm = face_colors(mesh, body_color); r, g, b = fcm[:, 0], fcm[:, 1], fcm[:, 2]
            skin = (r > g) & (g > b * 0.95) & (r > 0.3) & (r - b > 0.07)
        keep = [p.index for p in mesh.data.polygons if p.material_index in bi and part[p.index] == 'hand' and skin[p.index]]
        keep_hand = len(keep); keep = set(keep)
        bmm = bmesh.new(); bmm.from_mesh(mesh.data); bmm.faces.ensure_lookup_table()
        bmesh.ops.delete(bmm, geom=[f for f in bmm.faces if f.material_index in bi and f.index not in keep], context='FACES')
        bmesh.ops.delete(bmm, geom=[v for v in bmm.verts if not v.link_faces], context='VERTS')
        bmm.to_mesh(mesh.data); bmm.free(); mesh.data.update()
        log('avatar clothing removed; hand faces kept in the body material', keep_hand)
    log('suit', 'tris', sum(len(p.vertices) - 2 for p in gen.data.polygons), 'cut faces', len(dead), 'islands dropped faces', len(small),
        'neck floor', round(neck_floor, 3), 'images', {k: os.path.basename(v) for k, v in imgs.items()})
    return gen, imgs
