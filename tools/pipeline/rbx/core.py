"""Shared Blender helpers for the Rocketbox character pipeline (bpy >= 4.5, tested with bpy 5.3).

Rocketbox avatars and clips share the 3ds Max Biped skeleton ("Bip01 ..."), but every file has its own rest
pose and proportions. Clips are therefore transferred as ABSOLUTE parent-relative bone rotations (rest-pose
independent); only the pelvis carries translation, scaled by hip height.
"""
import bpy, os, glob, math
from mathutils import Matrix, Vector, Quaternion

BODY_BONES = ['Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Spine1', 'Bip01 Spine2', 'Bip01 Neck', 'Bip01 Head',
              'Bip01 L Clavicle', 'Bip01 L UpperArm', 'Bip01 L Forearm', 'Bip01 L Hand',
              'Bip01 R Clavicle', 'Bip01 R UpperArm', 'Bip01 R Forearm', 'Bip01 R Hand',
              'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 L Toe0',
              'Bip01 R Thigh', 'Bip01 R Calf', 'Bip01 R Foot', 'Bip01 R Toe0']
FINGER_BONES = [f'Bip01 {s} Finger{i}{j}' for s in 'LR' for i in range(5) for j in ('', '1', '2')]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


LAST_IMAGES = []
YUP = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))    # Blender Z-up -> glTF Y-up: (x, y, z) -> (x, z, -y)


def import_fbx(path):
    global LAST_IMAGES
    before = set(bpy.data.objects); imgs = set(bpy.data.images)
    bpy.ops.wm.fbx_import(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    LAST_IMAGES = [i for i in bpy.data.images if i not in imgs]
    arm = next((o for o in new if o.type == 'ARMATURE'), None)
    meshes = [o for o in new if o.type == 'MESH']
    return arm, meshes, new


def fix_textures(tex_dir, images=None):
    """Point the image datablocks of the last import at the files in tex_dir (the FBX stores the artist's absolute paths)."""
    tex = {os.path.basename(p).lower(): p for p in glob.glob(os.path.join(tex_dir, '*'))}
    out = {}
    for img in (LAST_IMAGES if images is None else images):
        if img.source != 'FILE':
            continue
        b = os.path.basename(img.filepath.replace('\\', '/')).lower()
        p = tex.get(b)
        if not p:
            stem = b.rsplit('.', 1)[0]
            cand = [k for k in tex if k.rsplit('.', 1)[0].startswith(stem) or stem.startswith(k.rsplit('.', 1)[0])]
            p = tex[cand[0]] if cand else None
        if p:
            img.filepath = p
            img.reload()
            out[img.name] = p
        else:
            print('rbx: MISSING TEXTURE', img.filepath)
    return out


def normalize(arm, meshes):
    """Bake object transforms: metres, armature object at the origin with identity transform."""
    bpy.context.view_layer.update()
    aw = arm.matrix_world.copy()
    mws = [m.matrix_world.copy() for m in meshes]
    for o in [arm] + list(meshes):                                 # an imported take would restore the old transforms
        o.animation_data_clear()
    if arm.parent is not None:
        arm.parent = None
    arm.matrix_world = aw
    for m, mw in zip(meshes, mws):
        m.matrix_world = mw
    bpy.context.view_layer.update()
    for m in meshes:
        mw = m.matrix_world.copy()
        m.parent = None
        m.data.transform(mw, shape_keys=True)
        m.matrix_world = Matrix.Identity(4)
    aw = arm.matrix_world.copy()
    arm.data.transform(aw)
    arm.matrix_world = Matrix.Identity(4)
    for m in meshes:
        m.parent = arm
        m.matrix_parent_inverse = Matrix.Identity(4)
        for md in m.modifiers:
            if md.type == 'ARMATURE':
                md.object = arm
    bpy.context.view_layer.update()


def rest_local(arm):
    out = {}
    for b in arm.data.bones:
        out[b.name] = (b.parent.matrix_local.inverted() @ b.matrix_local) if b.parent else b.matrix_local.copy()
    return out


def _unscale(m):
    loc, rot, _ = m.decompose()
    return Matrix.Translation(loc) @ rot.to_matrix().to_4x4()


def sample_world(arm, frame, bones=None):
    """World matrices (scale removed, metres) of the given bones at a frame."""
    bpy.context.scene.frame_set(int(frame))
    mw = arm.matrix_world
    names = bones or [b.name for b in arm.data.bones]
    return {n: _unscale(mw @ arm.pose.bones[n].matrix) for n in names if n in arm.pose.bones}


def abs_local(arm, world, name):
    """Parent-relative rotation of a bone from sampled world matrices."""
    b = arm.data.bones[name]
    if b.parent and b.parent.name in world:
        return (world[b.parent.name].inverted() @ world[name]).to_quaternion()
    return world[name].to_quaternion()


def apply_pose(tgt, src_arm, world, pelvis_matrix=None, bones=None, hip_scale=1.0):
    """Pose `tgt` from sampled source world matrices: same absolute local rotations, own bone offsets.
    pelvis_matrix: armature-space matrix for the target pelvis (already in-place); translation is scaled by hip_scale."""
    RL = rest_local(tgt)
    for name in (bones or BODY_BONES + FINGER_BONES):
        pb = tgt.pose.bones.get(name)
        if pb is None or name not in world:
            continue
        pb.rotation_mode = 'QUATERNION'
        if pb.parent is None:
            m = (pelvis_matrix if pelvis_matrix is not None else world[name]).copy()
            t = m.to_translation() * hip_scale
            m = Matrix.Translation(t) @ m.to_quaternion().to_matrix().to_4x4()
            basis = RL[name].inverted() @ m
            pb.location = basis.to_translation()
            pb.rotation_quaternion = basis.to_quaternion()
        else:
            q = abs_local(src_arm, world, name)
            pb.rotation_quaternion = RL[name].to_quaternion().inverted() @ q
            pb.location = (0, 0, 0)
    bpy.context.view_layer.update()


def hip_height(arm):
    return (arm.matrix_world @ arm.data.bones['Bip01 Pelvis'].head_local).z


def pbr_material(mat, images, alpha=False, rough=(0.82, 0.38), normal_strength=1.0):
    """Principled material from colour / normal / specular images (specular drives roughness)."""
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bs.outputs[0], out.inputs[0])
    if images.get('color'):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = images['color']; t.name = 'color'
        nt.links.new(t.outputs[0], bs.inputs['Base Color'])
        if alpha:
            nt.links.new(t.outputs[1], bs.inputs['Alpha'])
            for attr, val in (('blend_method', 'HASHED'), ('surface_render_method', 'DITHERED')):
                try: setattr(mat, attr, val)
                except Exception: pass
    if images.get('normal'):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = images['normal']; t.name = 'normal'
        t.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = normal_strength
        nt.links.new(t.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
    if images.get('spec'):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = images['spec']; t.name = 'spec'
        t.image.colorspace_settings.name = 'Non-Color'
        bw = nt.nodes.new('ShaderNodeRGBToBW'); mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs[1].default_value = 0; mr.inputs[2].default_value = 1; mr.inputs[3].default_value = rough[0]; mr.inputs[4].default_value = rough[1]
        nt.links.new(t.outputs[0], bw.inputs[0]); nt.links.new(bw.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], bs.inputs['Roughness'])
    else:
        bs.inputs['Roughness'].default_value = 0.6
    return bs


def material_images(mat):
    imgs = {}
    if mat.node_tree:
        for n in mat.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                b = n.image.name.lower()
                imgs['normal' if 'normal' in b else 'spec' if 'spec' in b else 'color'] = n.image
    return imgs


def studio(samples=48, res=(640, 1120), world=0.35):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    try: sc.cycles.use_denoising = True
    except Exception: pass
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.view_settings.view_transform = 'Standard'
    try: sc.view_settings.look = 'None'
    except Exception: pass
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.78, 0.79, 0.81, 1); bg.inputs[1].default_value = world
    def light(name, loc, energy, size):
        l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.size = size
        o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector((0, 0, 1.15)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', (1.6, -3.0, 2.7), 150, 2.4); light('fill', (-2.6, -2.0, 1.5), 55, 3.2); light('rim', (0.6, 2.8, 2.5), 90, 2.0)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0)); fl = bpy.context.object
    fm = bpy.data.materials.new('floor'); fm.use_nodes = True
    b = fm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.62, 0.63, 0.65, 1); b.inputs['Roughness'].default_value = 0.75
    fl.data.materials.append(fm)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    return cam


def shot(cam, path, ang, target=(0, 0, 0.9), dist=5.6, res=(640, 1120), lens=70):
    sc = bpy.context.scene
    a = math.radians(ang); cam.data.lens = lens
    cam.location = (target[0] + dist * math.sin(a), target[1] - dist * math.cos(a), target[2] + 0.05)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
