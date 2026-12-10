"""Build a BIO character from a Microsoft Rocketbox avatar (MIT).

  python build_avatar.py -- <id> [--render DIR] [--export OUT.glb] [--samples N] [--size 2048]

Stages: import + normalise -> drop unwanted parts -> part/position maps from the mesh -> texture edits by body
rules (suit colour, tape, gloves, removed emblems) -> PPE (hard hat from the library's own construction worker,
procedural safety glasses) -> review renders in an idle mocap pose -> GLB (body without morphs, face with a
curated viseme/expression set, bones renamed to short names).

Environment: RBX_ROOT (Rocketbox download root), RBX_WORK (work dir for edited textures and maps).
"""
import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import core, tex  # noqa: E402

ROOT = os.environ.get('RBX_ROOT', '/home/bio-dev/bio-release/v5.1/fable/rocketbox')
WORK = os.environ.get('RBX_WORK', '/home/bio-dev/bio-release/v5.1/fable/work')

SUIT_PARTS = ['torso', 'arm', 'forearm', 'thigh', 'calf']
BONE_PART = [('Finger', 'hand'), ('Hand', 'hand'), ('Forearm', 'forearm'), ('UpperArm', 'arm'), ('Clavicle', 'torso'),
             ('Toe', 'foot'), ('Foot', 'foot'), ('Calf', 'calf'), ('Thigh', 'thigh'), ('Neck', 'neck'),
             ('Spine', 'torso'), ('Pelvis', 'torso')]

GEN = os.environ.get('RBX_GEN', os.path.join(os.path.dirname(os.environ.get('RBX_ROOT', '/home/bio-dev/bio-release/v5.1/fable/rocketbox')), 'scenario'))
RECIPES = {
    # Alex, Ausbilderin: royal-blue two-piece work suit with reflective tape, blue hard hat, clear glasses, low bun
    'alex': dict(
        source='Medical_Female_03', gender='f',
        suit=dict(color='#25428f', tape='#b7bbc2', dark_to_suit=True, gamma=0.72,
                  # printed details removed by cloning neighbouring fabric: [x0,y0,x1,y1] at 2048 px, offset to the source
                  erase=[dict(rect=[790, 560, 1240, 690], offset=[0, -112]),       # "PARAMEDIC" back label
                         dict(rect=[1112, 992, 1240, 1120], offset=[-304, 0]),     # chest badge
                         dict(rect=[1684, 1046, 1808, 1146], offset=[0, -112])],   # sleeve badge
                  keep_tape=dict(torso=[1.16, 1.36], calf=[0.0, 0.6], thigh=[0.0, 0.0], arm=[0, 0], forearm=[0, 0])),
        helmet=dict(donor='Construction_Female_01', color='#2a5fc4'),
        glasses=True,
    ),
    # Alex with the generated one-piece coverall body (hybrid.py): Rocketbox head, hair, hands, rig; body from Scenario
    # (gpt-image-2 restyle of the pose sheet -> Tripo H3.5 multiview; job ids in assets/characters/SOURCE.md)
    'alex2': dict(
        source='Medical_Female_03', gender='f', suit=None,
        body=dict(glb=os.path.join(GEN, 'alex-tripo.glb'), tris=22000, garment='blue'),
        helmet=dict(donor='Construction_Female_01', color='#2a5fc4'),
        glasses=True,
    ),
    # Marcel, Operator: dark-green one-piece coverall, yellow hard hat, grey knit gloves, clear glasses
    'marcel': dict(
        source='Construction_Male_06', gender='m', drop=['tools'],
        suit=dict(color='#2f4f40', tape='#b7bbc2', dark_to_suit=False, shirt_to_suit=True,
                  add_tape=[dict(parts=['calf'], z=[0.24, 0.29]), dict(parts=['calf'], z=[0.34, 0.39]),
                            dict(parts=['torso'], z=[1.33, 1.375], front_split=0.035),
                            dict(parts=['torso'], z=[1.33, 1.375], back=True)]),
        helmet=dict(donor=None, color='#e6b709'),
        gloves=dict(kind='knit', color='#6c6f72'),
        glasses=True,
    ),
    # Technician (background): white lab coat, white trousers, blue nitrile gloves, clear glasses
    'tech': dict(
        source='Medical_Female_02', gender='f', drop=['stetoskop'],
        suit=dict(color=None, trousers='#e9eaee'),
        gloves=dict(kind='nitrile', color='#4f86c9'),
        glasses=True,
    ),
    # WB-101 operator "Reto Ammann" (second person at the weighing booth): white coat and trousers, white hard hat,
    # blue nitrile gloves, glasses
    'op2': dict(
        source='Medical_Male_01', gender='m',
        suit=dict(color=None, trousers='#e9eaee'),
        helmet=dict(donor='Construction_Male_06', color='#f2f3f4'),
        gloves=dict(kind='nitrile', color='#4f86c9'),
        glasses=True,
    ),
}


def log(*a):
    print('rbx:', *a, flush=True)


# ---------------------------------------------------------------- mesh helpers
def mat_index(mesh, suffix):
    for i, s in enumerate(mesh.material_slots):
        if s.material and s.material.name.lower().endswith(suffix.lower()):
            return i
    return -1


def delete_faces(mesh, keep_fn):
    bm = bmesh.new(); bm.from_mesh(mesh.data)
    dead = [f for f in bm.faces if not keep_fn(f)]
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(mesh.data); bm.free(); mesh.data.update()


def poly_part(mesh):
    """Body part name of every polygon, from the bone that dominates its vertices."""
    names = [g.name for g in mesh.vertex_groups]
    vp = []
    for v in mesh.data.vertices:
        best = max(v.groups, key=lambda g: g.weight, default=None)
        vp.append(names[best.group] if best else '')
    out = []
    for p in mesh.data.polygons:
        votes = {}
        for vi in p.vertices:
            votes[vp[vi]] = votes.get(vp[vi], 0) + 1
        b = max(votes, key=votes.get)
        part = 'head'
        for key, name in BONE_PART:
            if key in b:
                part = name
                break
        out.append(part)
    return out


def maps(mesh, mi, N, parts):
    """Rasterise the faces of material slot `mi` in UV space: part id map and rest-position map (metres)."""
    me = mesh.data
    uv = me.uv_layers.active.data
    part = np.zeros((N, N), dtype=np.uint8)
    pos = np.zeros((N, N, 3), dtype=np.float32)
    me.calc_loop_triangles()
    co = np.array([v.co[:] for v in me.vertices], dtype=np.float32)
    for t in me.loop_triangles:
        if t.material_index != mi:
            continue
        pid = tex.PART[parts[t.polygon_index]]
        u = np.array([[uv[l].uv[0] * N, (1.0 - uv[l].uv[1]) * N] for l in t.loops], dtype=np.float32)
        p3 = co[list(t.vertices)]
        x0 = max(int(np.floor(u[:, 0].min())) - 1, 0); x1 = min(int(np.ceil(u[:, 0].max())) + 1, N - 1)
        y0 = max(int(np.floor(u[:, 1].min())) - 1, 0); y1 = min(int(np.ceil(u[:, 1].max())) + 1, N - 1)
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1, dtype=np.float32) + 0.5, np.arange(y0, y1 + 1, dtype=np.float32) + 0.5)
        d = (u[1, 1] - u[2, 1]) * (u[0, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (u[0, 1] - u[2, 1])
        if abs(d) < 1e-9:
            continue
        w0 = ((u[1, 1] - u[2, 1]) * (gx - u[2, 0]) + (u[2, 0] - u[1, 0]) * (gy - u[2, 1])) / d
        w1 = ((u[2, 1] - u[0, 1]) * (gx - u[2, 0]) + (u[0, 0] - u[2, 0]) * (gy - u[2, 1])) / d
        w2 = 1 - w0 - w1
        e = -0.02
        inside = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not inside.any():
            continue
        sub = part[y0:y1 + 1, x0:x1 + 1]
        sub[inside] = pid
        P = w0[..., None] * p3[0] + w1[..., None] * p3[1] + w2[..., None] * p3[2]
        pos[y0:y1 + 1, x0:x1 + 1][inside] = P[inside]
    # grow two texels over the island borders so bilinear sampling never reads an unpainted texel
    for _ in range(3):
        empty = part == 0
        for sh in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            pr = np.roll(part, sh, axis=(0, 1)); qr = np.roll(pos, sh, axis=(0, 1))
            fill = empty & (pr > 0)
            part[fill] = pr[fill]; pos[fill] = qr[fill]
            empty = part == 0
    return part, pos


# ---------------------------------------------------------------- texture stage
def edit_textures(cid, R, mesh, N):
    """Returns {material suffix: {'color': path, 'normal': path, 'orm': path}} with the edited maps on disk."""
    wd = os.path.join(WORK, cid); os.makedirs(wd, exist_ok=True)
    parts = poly_part(mesh)
    out = {}
    for slot in mesh.material_slots:
        m = slot.material
        suffix = m.name.split('_', 1)[1] if '_' in m.name else m.name
        imgs = core.material_images(m)
        if 'color' not in imgs:
            continue
        col, alpha = tex.load(bpy.path.abspath(imgs['color'].filepath), N)
        nrm = tex.load(bpy.path.abspath(imgs['normal'].filepath), N)[0] if 'normal' in imgs else None
        spec = tex.load(bpy.path.abspath(imgs['spec'].filepath), N)[0] if 'spec' in imgs else None
        orm = tex.roughness_metal(spec, N) if spec is not None else None
        if suffix == 'body':
            part, pos = maps(mesh, mat_index(mesh, 'body'), N, parts)
            S = R.get('suit') or {}
            for e in S.get('erase', []):
                k = N / 2048.0
                rect = [int(v * k) for v in e['rect']]; off = [int(v * k) for v in e['offset']]
                arrs = [a for a in (col, nrm, spec) if a is not None]
                res = tex.clone(arrs, rect, off, feather=int(10 * k))
                col = res[0]
                if nrm is not None: nrm = res[1]
            suit = tex.in_parts(part, SUIT_PARTS)
            h, s, v = tex.hsv(col)
            skin = suit & (h < 40) & (s > 0.18) & (s < 0.62) & (v > 0.42)        # open collar, bare forearms
            suit &= ~skin
            fabric, tape, dark = tex.classify_suit(col, suit)
            log(cid, 'suit texels', int(suit.sum()), 'fabric', int(fabric.sum()), 'tape', int(tape.sum()), 'dark', int(dark.sum()), 'skin', int(skin.sum()))
            if S.get('color'):
                tgt = tex.hexrgb(S['color'])
                keep = S.get('keep_tape')
                if keep:                                               # tape outside the kept bands becomes fabric
                    kept = np.zeros_like(tape)
                    for pn, (z0, z1) in keep.items():
                        kept |= tape & (part == tex.PART[pn]) & (pos[..., 2] >= z0) & (pos[..., 2] <= z1)
                    lost = tape & ~kept
                    ref = float(np.median(tex.lum(col)[lost])) if lost.any() else None
                    col = tex.recolor(col, lost, tgt, gamma=0.5, ref=ref)
                    if orm is not None: orm = tex.set_rm(orm, lost, float(np.median(orm[..., 1][fabric])), 0.0, 3)
                    if nrm is not None: nrm = tex.flatten_normal(nrm, lost, 4)
                    tape = kept
                if S.get('shirt_to_suit'):                             # white shirt showing at the collar
                    col = tex.recolor(col, tape, tgt, gamma=0.5)
                    fabric = fabric | tape; tape = np.zeros_like(tape)
                col = tex.recolor(col, fabric & ~tape, tgt, gamma=S.get('gamma', 0.8), desat_hi=0.15)
                if S.get('dark_to_suit'):
                    col = tex.recolor(col, dark, tgt, gamma=0.55, gain=0.92)
                    if orm is not None: orm = tex.set_rm(orm, dark, float(np.median(orm[..., 1][fabric])), 0.0, 3)
                for b in S.get('add_tape', []):
                    bm = tex.band_mask(part, pos, b['parts'], b['z'][0], b['z'][1])
                    if b.get('back'):
                        bm &= pos[..., 1] > 0.02
                    elif 'front_split' in b:
                        bm &= (pos[..., 1] < 0.0) & (np.abs(pos[..., 0]) > b['front_split'])
                    tape |= bm & suit
                if tape.any():
                    col = tex.tape_texture(col, tape, tex.hexrgb(S.get('tape', '#b7bbc2')), N)
                    if orm is not None: orm = tex.set_rm(orm, tape, 0.42, 0.35)
            if S.get('trousers'):
                legs = tex.in_parts(part, ['thigh', 'calf']) | (tex.in_parts(part, ['torso']) & (pos[..., 2] < 1.02))
                h, s, v = tex.hsv(col)
                col = tex.recolor(col, legs & (v < 0.45), tex.hexrgb(S['trousers']), gamma=0.35, gain=0.92)
            G = R.get('gloves')
            if G:
                hand = tex.in_parts(part, ['hand'])
                if G['kind'] == 'knit':
                    col = tex.knit_glove(col, hand, tex.hexrgb(G['color']), N)
                    if orm is not None: orm = tex.set_rm(orm, hand, 0.9, 0.0)
                else:
                    col = tex.nitrile_glove(col, hand, tex.hexrgb(G['color']))
                    if orm is not None: orm = tex.set_rm(orm, hand, 0.38, 0.0)
                if nrm is not None: nrm = tex.flatten_normal(nrm, hand, 3)
            np.save(os.path.join(wd, 'part_body.npy'), part)
        if suffix == 'helmet' and R.get('helmet'):
            hc = tex.hexrgb(R['helmet']['color'])
            h, s, v = tex.hsv(col)
            shell = v > 0.45                                           # white shell; straps and vents stay dark
            col = tex.recolor(col, shell, hc, gamma=1.0, gain=1.0, desat_hi=0.5)
            if orm is not None: orm = tex.set_rm(orm, shell, 0.32, 0.0)
        p = {}
        p['color'] = os.path.join(wd, f'{suffix}_color.png'); tex.save(col, p['color'], alpha)
        if nrm is not None:
            p['normal'] = os.path.join(wd, f'{suffix}_normal.png'); tex.save(nrm, p['normal'])
        if orm is not None:
            p['orm'] = os.path.join(wd, f'{suffix}_orm.png'); tex.save(orm, p['orm'])
        tex.preview(col, os.path.join(wd, f'preview_{suffix}.jpg'))
        out[suffix] = p
    return out


def assign_materials(mesh, texmap):
    for slot in mesh.material_slots:
        m = slot.material
        suffix = m.name.split('_', 1)[1] if '_' in m.name else m.name
        p = texmap.get(suffix)
        if not p:
            continue
        nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
        nt.links.new(bs.outputs[0], out.inputs[0])
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p['color'], check_existing=True)
        nt.links.new(t.outputs[0], bs.inputs['Base Color'])
        if suffix == 'opacity':
            nt.links.new(t.outputs[1], bs.inputs['Alpha'])
            for attr, val in (('blend_method', 'HASHED'), ('surface_render_method', 'DITHERED')):
                try: setattr(m, attr, val)
                except Exception: pass
        if p.get('normal'):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p['normal'], check_existing=True)
            t.image.colorspace_settings.name = 'Non-Color'
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(t.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
        if p.get('orm'):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p['orm'], check_existing=True)
            t.image.colorspace_settings.name = 'Non-Color'
            sp = nt.nodes.new('ShaderNodeSeparateColor')
            nt.links.new(t.outputs[0], sp.inputs[0])
            nt.links.new(sp.outputs[1], bs.inputs['Roughness']); nt.links.new(sp.outputs[2], bs.inputs['Metallic'])
        else:
            bs.inputs['Roughness'].default_value = 0.55
        m.name = 'M_' + suffix


# ---------------------------------------------------------------- PPE
def head_metrics(arm, mesh):
    """Skull measurements in armature space from the head-material faces that the Head bone dominates."""
    hi = mat_index(mesh, 'head')
    me = mesh.data
    vs = set()
    for p in me.polygons:
        if p.material_index == hi:
            vs.update(p.vertices)
    co = np.array([me.vertices[i].co[:] for i in vs], dtype=np.float32)
    hb = arm.data.bones['Bip01 Head']
    eyeL = np.array(arm.data.bones['Bip01 LEye'].head_local[:]); eyeR = np.array(arm.data.bones['Bip01 REye'].head_local[:])
    eye = (eyeL + eyeR) / 2
    top = co[:, 2].max()
    skull = co[co[:, 2] > eye[2] + 0.02]                              # above the eyes: skull without ears and bun
    return dict(top=float(top), eye=eye, eyeL=eyeL, eyeR=eyeR, hw=float(np.abs(skull[:, 0]).max()),
                front=float(skull[:, 1].min()), back=float(skull[:, 1].max()), head=np.array(hb.head_local[:]),
                face_hw=float(np.abs(co[(np.abs(co[:, 2] - eye[2]) < 0.012) & (co[:, 1] < eye[1] + 0.03)][:, 0]).max()))


def take_helmet(arm, mesh, R, N):
    """Hard hat: the avatar's own helmet part, or the one of a donor avatar fitted to this skull."""
    H = R['helmet']
    if not H.get('donor'):
        return None                                                   # own helmet part stays in the mesh
    dn = H['donor']
    darm, dmeshes, dnew = core.import_fbx(os.path.join(ROOT, 'avatars', dn, 'Export', dn + '_facial.fbx'))
    core.fix_textures(os.path.join(ROOT, 'avatars', dn, 'Textures'))
    core.normalize(darm, dmeshes)
    dm = dmeshes[0]
    dH = head_metrics(darm, dm); tH = head_metrics(arm, mesh)
    hi = mat_index(dm, 'helmet')
    dm.shape_key_clear()
    delete_faces(dm, lambda f: f.material_index == hi)
    hmat = dm.material_slots[hi].material
    # skull fit: centre between front and back, width and depth scaled separately, crown heights aligned
    sx = tH['hw'] / dH['hw']; sy = (tH['back'] - tH['front']) / (dH['back'] - dH['front']); sz = (sx + sy) / 2
    s = max(sx, sy) * 1.02
    dc = np.array([0, (dH['front'] + dH['back']) / 2, dH['top']]); tc = np.array([0, (tH['front'] + tH['back']) / 2, tH['top']])
    for v in dm.data.vertices:
        p = (np.array(v.co[:]) - dc) * s + tc
        v.co = Vector(p.tolist())
    log('helmet fit scale', round(float(s), 3), 'skull hw', round(tH['hw'], 4), 'donor', round(dH['hw'], 4))
    dm.vertex_groups.clear()
    g = dm.vertex_groups.new(name='Bip01 Head'); g.add(range(len(dm.data.vertices)), 1.0, 'REPLACE')
    for md in list(dm.modifiers): dm.modifiers.remove(md)
    dm.parent = arm; dm.matrix_parent_inverse = Matrix.Identity(4)
    md = dm.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    dm.data.materials.clear(); dm.data.materials.append(hmat)
    for p in dm.data.polygons: p.material_index = 0
    dm.name = 'Helmet'; hmat.name = 'x_helmet'
    for p in dm.data.polygons: p.use_smooth = True
    for o in dnew:
        if o is not dm:
            bpy.data.objects.remove(o, do_unlink=True)
    return dm


def make_glasses(arm, mesh):
    """Clear wrap-around safety spectacles (polycarbonate), built from the skull measurements, skinned to the head."""
    H = head_metrics(arm, mesh)
    ex = abs(H['eyeL'][0] - H['eyeR'][0]) / 2
    ez = float(H['eye'][2]); ey = float(H['eye'][1])
    hw = H['face_hw'] + 0.004                                          # temple width at eye level
    yf = ey - 0.034                                                    # lens apex in front of the eye centre
    bm = bmesh.new()
    NU, NV = 28, 6
    top, bot = ez + 0.021, ez - 0.024
    grid = []
    for i in range(NU + 1):
        u = -1 + 2 * i / NU
        x = u * hw
        wrap = (abs(u) ** 2.6) * 0.046                                 # sweeps back towards the temples
        row = []
        for j in range(NV + 1):
            v = j / NV
            z = bot + (top - bot) * v
            if v < 0.5:                                                # nose cut-out in the lower edge
                z += max(0.0, 1 - (abs(x) / 0.016) ** 2) * 0.017 * (1 - v * 2)
            bulge = 0.004 * math.sin(v * math.pi)
            row.append(bm.verts.new((x, yf + wrap - bulge, z)))
        grid.append(row)
    for i in range(NU):
        for j in range(NV):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    for sgn in (-1, 1):                                                # temple arms to above the ears
        x0 = sgn * hw; y0 = yf + 0.046
        x1 = sgn * (H['hw'] + 0.001); y1 = ey + 0.085
        for k in range(4):
            a, b = k / 4, (k + 1) / 4
            def P(t, dz):
                return (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ez + 0.006 + dz - 0.006 * t * t)
            q = [bm.verts.new(P(a, 0.006)), bm.verts.new(P(b, 0.006 - 0.002 * b)), bm.verts.new(P(b, -0.004 + 0.002 * b)), bm.verts.new(P(a, -0.006))]
            bm.faces.new(q if sgn > 0 else q[::-1])
    me = bpy.data.meshes.new('Glasses'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new('Glasses', me); bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new('x_glass'); mat.use_nodes = True
    bs = mat.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (0.86, 0.93, 0.97, 1); bs.inputs['Roughness'].default_value = 0.06
    bs.inputs['Alpha'].default_value = 0.22
    for attr, val in (('blend_method', 'BLEND'), ('surface_render_method', 'BLENDED')):
        try: setattr(mat, attr, val)
        except Exception: pass
    mat.use_backface_culling = False
    me.materials.append(mat)
    g = ob.vertex_groups.new(name='Bip01 Head'); g.add(range(len(me.vertices)), 1.0, 'REPLACE')
    ob.parent = arm; ob.matrix_parent_inverse = Matrix.Identity(4)
    md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    return ob


def hide_hair_under_helmet(arm, mesh, helmet):
    """Remove hair-card faces (opacity material) that would poke through the shell."""
    oi = mat_index(mesh, 'opacity')
    if oi < 0 or helmet is None:
        return
    hz = min(v.co.z for v in helmet.data.vertices) + 0.012               # rim height
    def keep(f):
        if f.material_index != oi:
            return True
        return f.calc_center_median().z < hz
    n0 = len(mesh.data.polygons)
    delete_faces(mesh, keep)
    log('hair cards removed under helmet', n0 - len(mesh.data.polygons))


# ---------------------------------------------------------------- GLB export
KEEP_MORPH = ['AA_VI_'] + ['AK_%02d_' % i for i in (1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 25, 30, 31, 32, 36, 37, 38, 44, 45)]
WEB_TEX = {  # suffix: (colour size, normal size, orm size); everything is stored as WebP (EXT_texture_webp)
    'suit': (2048, 1024, 1024), 'body': (2048, 1024, 1024), 'head': (2048, 1024, 1024), 'opacity': (1024, 0, 0),
    'helmet': (512, 512, 512), 'protection': (1024, 512, 512), 'tools': (512, 0, 0)}


def short(n):
    return n.replace('Bip01 ', '').replace(' ', '')


def morph_name(n):
    if n.startswith('AA_VI_'):
        return 'v_' + n.split('_', 3)[3]
    b = n.split('_', 2)[2]
    return b[0].lower() + b[1:]


def web_textures(cid, mesh_objs):
    """Re-encode the material images at shipping size (JPEG where there is no alpha) and repoint the nodes."""
    from PIL import Image
    wd = os.path.join(WORK, cid, 'web'); os.makedirs(wd, exist_ok=True)
    done = {}
    for ob in mesh_objs:
        for slot in ob.material_slots:
            m = slot.material
            if not m or not m.node_tree:
                continue
            suffix = m.name.split('_', 1)[1] if '_' in m.name else m.name
            spec = WEB_TEX.get(suffix, (1024, 512, 512))
            for n in m.node_tree.nodes:
                if n.type != 'TEX_IMAGE' or not n.image:
                    continue
                src = bpy.path.abspath(n.image.filepath)
                base = os.path.basename(src).rsplit('.', 1)[0]
                kind = 'normal' if base.endswith('normal') else 'orm' if base.endswith('orm') else 'color'
                size = spec[0] if kind == 'color' else spec[1] if kind == 'normal' else spec[2]
                dst = os.path.join(wd, f'{suffix}_{kind}.webp')
                if dst not in done:
                    im = Image.open(src)
                    if size and im.size[0] != size:
                        im = im.resize((size, size), Image.LANCZOS)
                    if im.mode not in ('RGB', 'RGBA'):
                        im = im.convert('RGB')
                    im.save(dst, 'WEBP', quality=88 if kind == 'color' else 92 if kind == 'normal' else 84, method=6)
                    done[dst] = os.path.getsize(dst)
                cs = n.image.colorspace_settings.name
                n.image = bpy.data.images.load(dst, check_existing=True)
                n.image.colorspace_settings.name = cs
    log('web textures', {os.path.basename(k): v // 1024 for k, v in done.items()}, 'KiB total', sum(done.values()) // 1024)


def merge_face_bones(arm, meshes):
    """Face bones are not animated (the face uses morph targets): fold their weights into the head bone."""
    keep = {'Bip01 LEye', 'Bip01 REye'}
    face = [b.name for b in arm.data.bones if b.parent and b.name not in keep and
            (b.parent.name == 'Bip01 Head' or b.parent.name == 'Bip01 MJaw')]
    for ob in meshes:
        head = ob.vertex_groups.get('Bip01 Head') or ob.vertex_groups.new(name='Bip01 Head')
        gi = {ob.vertex_groups[n].index: n for n in face if n in ob.vertex_groups}
        if not gi:
            continue
        for v in ob.data.vertices:
            add = sum(g.weight for g in v.groups if g.group in gi)
            if add > 0:
                head.add([v.index], add, 'ADD')
        for n in gi.values():
            ob.vertex_groups.remove(ob.vertex_groups[n])
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for n in face:
        eb = arm.data.edit_bones.get(n)
        if eb: arm.data.edit_bones.remove(eb)
    bpy.ops.object.mode_set(mode='OBJECT')
    return len(face)


def export_glb(cid, R, arm, mesh, helmet, glasses, out, suit=None):
    me = mesh.data
    me.normals_split_custom_set_from_vertices([v.normal[:] for v in me.vertices])      # keeps the neck seam smooth after the split
    hi = mat_index(mesh, 'head'); oi = mat_index(mesh, 'opacity')
    face = mesh.copy(); face.data = mesh.data.copy(); face.name = 'Face'; mesh.name = 'Body'
    for c in mesh.users_collection: c.objects.link(face)
    delete_faces(face, lambda f: f.material_index in (hi, oi))
    delete_faces(mesh, lambda f: f.material_index not in (hi, oi))
    mesh.shape_key_clear()
    kept = []
    for kb in list(face.data.shape_keys.key_blocks)[1:]:
        if any(kb.name.startswith(k) for k in KEEP_MORPH):
            kb.name = morph_name(kb.name); kb.value = 0; kept.append(kb.name)
        else:
            face.shape_key_remove(kb)
    if not len(mesh.data.polygons):                                # hybrid body: nothing of the avatar's clothing is left
        bpy.data.objects.remove(mesh); mesh = None
    objs = [o for o in (mesh, face, helmet, glasses, suit) if o is not None]
    for ob in objs:                                                # drop unused material slots
        used = sorted({p.material_index for p in ob.data.polygons})
        mats = [ob.material_slots[i].material for i in used]
        remap = {old: new for new, old in enumerate(used)}
        idx = [remap[p.material_index] for p in ob.data.polygons]
        ob.data.materials.clear()
        for m in mats: ob.data.materials.append(m)
        ob.data.polygons.foreach_set('material_index', idx)
    nface = merge_face_bones(arm, objs)
    web_textures(cid, objs)
    for b in arm.data.bones:
        b.name = short(b.name)
    arm.name = 'Rig'; arm.data.name = 'Rig'
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=False, export_skins=True,
                              export_influence_nb=4, export_morph=True, export_morph_normal=False, export_morph_tangent=False,
                              export_animations=False, export_image_format='AUTO', export_tangents=False, export_extras=False,
                              export_try_sparse_sk=True)
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs}
    log('GLB', out, os.path.getsize(out) // 1024, 'KiB', 'tris', tris, 'total', sum(tris.values()), 'morphs', len(kept), 'face bones merged', nface,
        'bones', len(arm.data.bones))
    verify_glb(out, arm)
    return face


def verify_glb(path, arm):
    """Read the file back: structure, and that node rest rotations follow the convention of the clip library."""
    import struct
    with open(path, 'rb') as f:
        f.read(12); n, _ = struct.unpack('<II', f.read(8)); J = json.loads(f.read(n))
    nodes = {nd.get('name'): nd for nd in J['nodes']}
    worst = 0.0
    for b in arm.data.bones:
        nd = nodes.get(b.name)
        if nd is None:
            log('VERIFY missing node', b.name); continue
        L = (b.parent.matrix_local.inverted() @ b.matrix_local) if b.parent else core.YUP @ b.matrix_local
        q = L.to_quaternion()
        exp = np.array([q.x, q.y, q.z, q.w]); got = np.array(nd.get('rotation', [0, 0, 0, 1]))
        worst = max(worst, math.degrees(2 * math.acos(min(1.0, abs(float(exp @ got))))))
    prim = [(m['name'], len(m['primitives']), len(m['primitives'][0].get('targets', []))) for m in J['meshes']]
    imgs = [(i.get('name'), i.get('mimeType')) for i in J.get('images', [])]
    log('VERIFY rest-rotation convention worst error deg', round(worst, 4), 'meshes', prim, 'images', imgs,
        'materials', [(m['name'], m.get('alphaMode', 'OPAQUE')) for m in J['materials']], 'skins', len(J.get('skins', [])),
        'joints', [len(s['joints']) for s in J.get('skins', [])])


# ---------------------------------------------------------------- pose + render
def idle_pose(arm, gender, renamed=False):
    clip = os.path.join(ROOT, 'anims', 'static', f'{gender}_idle_neutral_01.max.fbx')
    sarm, _, new = core.import_fbx(clip)
    world = core.sample_world(sarm, 20)
    if renamed:                                                    # exported rigs use the short bone names
        for b in sarm.data.bones: b.name = short(b.name)
        world = {short(k): v for k, v in world.items()}
    pel = 'Pelvis' if renamed else 'Bip01 Pelvis'
    k = (arm.matrix_world @ arm.data.bones[pel].head_local).z / max(1e-6, world[pel].to_translation().z)
    core.apply_pose(arm, sarm, world, hip_scale=k, bones=[short(b) for b in core.BODY_BONES + core.FINGER_BONES] if renamed else None)
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)


def render(cid, arm, out, samples):
    os.makedirs(out, exist_ok=True)
    cam = core.studio(samples=samples)
    hz = (arm.matrix_world @ (arm.pose.bones.get('Bip01 Head') or arm.pose.bones['Head']).head).z + 0.07
    core.shot(cam, os.path.join(out, f'{cid}-front.png'), 0)
    core.shot(cam, os.path.join(out, f'{cid}-q34.png'), 38)
    core.shot(cam, os.path.join(out, f'{cid}-back.png'), 180)
    core.shot(cam, os.path.join(out, f'{cid}-face.png'), 0, (0, 0, hz), 1.5, (720, 720), 85)
    core.shot(cam, os.path.join(out, f'{cid}-face34.png'), 40, (0, 0, hz), 1.5, (720, 720), 85)
    core.shot(cam, os.path.join(out, f'{cid}-faceside.png'), 90, (0, 0, hz), 1.5, (720, 720), 85)


def render_views(cid, out, samples=28, res=(768, 1152)):
    """Orthographic turnaround of the bind pose in flat light (input for image-to-3D / restyling): front, left, back, right."""
    os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    try: sc.cycles.use_denoising = True
    except Exception: pass
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('flat'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.86, 0.86, 0.87, 1); bg.inputs[1].default_value = 1.0
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.0
    sc.render.resolution_x, sc.render.resolution_y = res
    for name, ang in (('front', 0), ('left', 90), ('back', 180), ('right', 270)):
        a = math.radians(ang); t = Vector((0, 0, 0.9))
        cam.location = (t.x + 6 * math.sin(a), t.y - 6 * math.cos(a), t.z)
        cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, f'{cid}-{name}.png')
        bpy.ops.render.render(write_still=True)


def build(cid, N=2048, bare=False):
    R = dict(RECIPES[cid])
    if bare:
        R['helmet'] = None; R['glasses'] = False
    core.reset()
    src = R['source']
    arm, meshes, _ = core.import_fbx(os.path.join(ROOT, 'avatars', src, 'Export', src + '_facial.fbx'))
    core.fix_textures(os.path.join(ROOT, 'avatars', src, 'Textures'))
    core.normalize(arm, meshes)
    mesh = meshes[0]
    for p in mesh.data.polygons: p.use_smooth = True
    for d in R.get('drop', []):
        di = mat_index(mesh, d)
        if di >= 0:
            delete_faces(mesh, lambda f, di=di: f.material_index != di)
    texmap = edit_textures(cid, R, mesh, N)
    assign_materials(mesh, texmap)
    suit = None
    if R.get('body'):
        import hybrid
        suit, gi = hybrid.swap_body(cid, R, arm, mesh, WORK, poly_part, (texmap.get('body') or {}).get('color'))
        assign_materials(suit, {'suit': gi})
    helmet = None
    if R.get('helmet'):
        helmet = take_helmet(arm, mesh, R, N)
        if helmet is not None:                                         # donor helmet: recolour its texture
            m = helmet.material_slots[0].material
            imgs = core.material_images(m)
            col, _ = tex.load(bpy.path.abspath(imgs['color'].filepath), 1024)
            hc = tex.hexrgb(R['helmet']['color']); h, s, v = tex.hsv(col)
            shell = v > 0.45
            col = tex.recolor(col, shell, hc, gamma=1.0, desat_hi=0.5)
            wd = os.path.join(WORK, cid); p = {'color': os.path.join(wd, 'helmet_color.png')}
            tex.save(col, p['color']); tex.preview(col, os.path.join(wd, 'preview_helmet.jpg'), 512)
            if 'normal' in imgs:
                p['normal'] = os.path.join(wd, 'helmet_normal.png'); tex.save(tex.load(bpy.path.abspath(imgs['normal'].filepath), 1024)[0], p['normal'])
            if 'spec' in imgs:
                orm = tex.roughness_metal(tex.load(bpy.path.abspath(imgs['spec'].filepath), 1024)[0], 1024)
                orm = tex.set_rm(orm, shell, 0.42, 0.0)
                p['orm'] = os.path.join(wd, 'helmet_orm.png'); tex.save(orm, p['orm'])
            assign_materials(helmet, {'helmet': p})
            hide_hair_under_helmet(arm, mesh, helmet)
    glasses = make_glasses(arm, mesh) if R.get('glasses') else None
    return R, arm, mesh, helmet, glasses, suit


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    cid = argv[0]
    opt = dict(zip(argv[1::2], argv[2::2]))
    R, arm, mesh, helmet, glasses, suit = build(cid, int(opt.get('--size', 2048)), bare='--bare' in opt)
    if '--views' in opt:
        render_views(cid, opt['--views'], int(opt.get('--samples', 28)))
    if '--export' in opt:
        export_glb(cid, R, arm, mesh, helmet, glasses, opt['--export'], suit)
    if '--render' in opt:
        idle_pose(arm, R['gender'], bool('--export' in opt))
        render(cid, arm, opt['--render'], int(opt.get('--samples', 40)))
    log('BUILD-DONE', cid)
