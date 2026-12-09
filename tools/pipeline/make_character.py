#!/usr/bin/env python3
"""
make_character.py - builds assets/characters/operator.glb (and, on request, labcoat.glb)

A realistic, rigged, clothed adult for the three.js (r128) plant simulator,
generated with MakeHuman data through the MPFB2 Blender extension, running
headless inside the `bpy` Python module (no Blender binary, no GPU).

    pip install bpy==5.3.0          # Python 3.13, about 430 MB
    python tools/pipeline/make_character.py --work /tmp/char-work                     # operator.glb
    python tools/pipeline/make_character.py --work /tmp/char-work --variant labcoat   # labcoat.glb
    node tools/pipeline/check_character.js assets/characters/operator.glb

Everything downloaded is pinned by URL and SHA-256 (see DOWNLOADS).
operator.glb uses CC0 assets only. labcoat.glb adds one CC BY 3.0 asset (the coat), which
needs a visible credit: see assets/characters/SOURCE.md.

Stages (each one is a function below):
  1. fetch()      download + verify + unpack MPFB2 and the CC0 asset pack
  2. build()      MPFB: human, game-engine rig, skin, eyes, brows, hair, clothes, shoes
  3. clean()      delete hidden body, decimate, re-atlas textures, join, materials
  4. normalise()  1.75 m tall, soles on z=0, Root bone at the origin
  5. animate()    keyframed "Walk" (1 s) and "Idle" (3 s) loops
  6. export()     GLB (+Y up, facing +Z) and a JSON touch-up of the materials
  7. verify()     re-import the GLB into an empty scene, print stats, render previews
"""
import argparse
import hashlib
import json
import math
import os
import struct
import sys
import urllib.request
import zipfile

# --------------------------------------------------------------------------- pinned inputs
BPY_VERSION = "5.3.0"
DOWNLOADS = {
    "mpfb": {
        "url": "https://extensions.blender.org/download/"
               "sha256:c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad/"
               "add-on-mpfb-v2.0.18.zip",
        "sha256": "c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad",
        "file": "mpfb-2.0.18.zip",
    },
    "assets": {
        "url": "https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/"
               "makehuman_system_assets_cc0.zip",
        "mirror": "https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/"
                  "makehuman_system_assets_cc0.zip",
        "sha256": "b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107",
        "file": "makehuman_system_assets_cc0.zip",
    },
    # Only for --variant labcoat. NOT CC0: the coat in it is CC BY 3.0 (author: punkduck).
    "dress03": {
        "url": "https://files.makehumancommunity.org/asset_packs/dress03/dress03_cc-by.zip",
        "sha256": "d35487edda8347ac8d0250207007c18056d7aaac404e91946bf9cf1399f2bcd8",
        "file": "dress03_cc-by.zip",
        "only": "clothes/punkduck_winter_coat/",
    },
}

# MakeHuman assets (paths inside the asset pack). All CC0.
SKIN = "skins/middleage_caucasian_male/middleage_caucasian_male.mhmat"
EYES = "eyes/low-poly/low-poly.mhclo"
BROWS = "eyebrows/eyebrow001/eyebrow001.mhclo"
HAIR = "hair/short04/short04.mhclo"
SUIT = "clothes/male_casualsuit01/male_casualsuit01.mhclo"
SHOES = "clothes/shoes03/shoes03.mhclo"
COAT = "clothes/punkduck_winter_coat/punkduck_winter_coat.mhclo"   # CC BY 3.0, pack "dress03"
RIG = "game_engine"

FEMALE = dict(gender=0.0, skin="skins/young_caucasian_female/young_caucasian_female.mhmat",
              hair="hair/ponytail01/ponytail01.mhclo", suit=SUIT,
              brows="eyebrows/eyebrow009/eyebrow009.mhclo")

VARIANTS = {
    # alex: CC0 female trainer candidate (same pipeline, female macro targets + female MakeHuman clothes/hair)
    "alex": {"file": "alex_mpfb.glb", "preview": "alex", "coat": False, "look": FEMALE, "tint": (0.02, 0.07, 0.42)},
    # name: glb file, preview prefix, what carries the material "Suit", default tint of "Suit"
    "operator": {"file": "operator.glb", "preview": "character", "coat": False},
    "labcoat": {"file": "labcoat.glb", "preview": "labcoat", "coat": True},
}

# --------------------------------------------------------------------------- output budget
HEIGHT_M = 1.75
TRI_BUDGET = {"Skin": 4300, "Suit": 7000, "Shoes": 1500}   # hair/eyes/brows are kept as they are
TRI_BUDGET_COAT = {"Skin": 4300, "Suit": 5000, "Clothes": 2000, "Shoes": 1500}
TEX = {  # material -> (pixels, format)
    "Skin": (512, "JPEG"), "Suit": (512, "JPEG"), "SuitNormal": (512, "JPEG"), "Shoes": (256, "JPEG"),
    "Eyes": (128, "JPEG"), "Hair": (256, "PNG"), "Brows": (256, "PNG"),
    "Clothes": (256, "JPEG"),
}
JPEG_QUALITY = 88
SUIT_DEFAULT_TINT = (0.13, 0.28, 0.55)   # linear RGB written as baseColorFactor; the app overrides it
UNDER_COAT_TINT = (0.10, 0.12, 0.16)     # trousers and shirt collar worn under the lab coat
FPS = 30
WALK_FRAMES = 30    # 1.0 s
IDLE_FRAMES = 90    # 3.0 s

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def parse_args():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--work", required=True, help="scratch directory (downloads, Blender user dir, textures)")
    p.add_argument("--variant", choices=sorted(VARIANTS), default="operator",
                   help="operator: CC0 only. labcoat: adds a CC BY 3.0 coat, writes labcoat.glb")
    p.add_argument("--out", default=None, help="default: assets/characters/<variant>.glb")
    p.add_argument("--previews", default=os.path.join(ROOT, "docs", "img"),
                   help="directory for <character|labcoat>-front.png and -34.png ('' to skip)")
    p.add_argument("--face", action="store_true",
                   help="add face morph targets (blink, jawOpen, smile, brows, visemes) from MPFB's CC0 FACS expression units")
    p.add_argument("--samples", type=int, default=48, help="Cycles samples for the previews")
    return p.parse_args()


ARGS = parse_args()
VARIANT = VARIANTS[ARGS.variant]
if ARGS.out is None:
    ARGS.out = os.path.join(ROOT, "assets", "characters", VARIANT["file"])
WORK = os.path.abspath(ARGS.work)
os.makedirs(WORK, exist_ok=True)
# Keep Blender's config/extensions inside the work directory. Must be set before `import bpy`.
os.environ["BLENDER_USER_RESOURCES"] = os.path.join(WORK, "blender_user")

import bpy            # noqa: E402
import bmesh          # noqa: E402
import numpy as np    # noqa: E402  (ships as a dependency of bpy)
from mathutils import Matrix, Quaternion, Vector  # noqa: E402


def log(*a):
    print("[make_character]", *a, flush=True)


# =========================================================================== 1. fetch
def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def fetch():
    dl = os.path.join(WORK, "dl")
    os.makedirs(dl, exist_ok=True)
    paths = {}
    for key, d in DOWNLOADS.items():
        if key == "dress03" and not VARIANT["coat"]:
            continue
        path = os.path.join(dl, d["file"])
        if not (os.path.isfile(path) and sha256(path) == d["sha256"]):
            for url in (d["url"], d.get("mirror")):
                if not url:
                    continue
                try:
                    log("downloading", url)
                    req = urllib.request.Request(url, headers={"User-Agent": "make_character/1.0"})
                    with urllib.request.urlopen(req) as r, open(path, "wb") as f:
                        while True:
                            chunk = r.read(1 << 20)
                            if not chunk:
                                break
                            f.write(chunk)
                    break
                except Exception as e:  # try the mirror
                    log("  failed:", e)
        got = sha256(path)
        if got != d["sha256"]:
            raise SystemExit(f"checksum mismatch for {d['file']}: {got}")
        paths[key] = path
    assets = os.path.join(dl, "sysassets")
    if not os.path.isfile(os.path.join(assets, SUIT)):
        log("unpacking asset pack")
        with zipfile.ZipFile(paths["assets"]) as z:
            z.extractall(assets)
    if VARIANT["coat"]:
        extra = os.path.join(dl, "dress03")
        if not os.path.isfile(os.path.join(extra, COAT)):
            with zipfile.ZipFile(paths["dress03"]) as z:
                z.extractall(extra, [n for n in z.namelist() if n.startswith(DOWNLOADS["dress03"]["only"])])
        return paths["mpfb"], assets, extra
    return paths["mpfb"], assets, None


# =========================================================================== 2. build (MPFB)
def build(mpfb_zip, assets, extra):
    if bpy.app.version_string != BPY_VERSION:
        log("WARNING: written for bpy", BPY_VERSION, "- running", bpy.app.version_string)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ext = bpy.utils.user_resource("EXTENSIONS")
    if not os.path.isdir(os.path.join(ext, "user_default", "mpfb")):
        bpy.ops.extensions.package_install_files(filepath=mpfb_zip, repo="user_default", enable_on_install=True)
    bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService

    macro = TargetService.get_default_macro_info_dict()
    macro.update(gender=VARIANT.get("look", {}).get("gender", 1.0), age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5)
    macro["race"] = {"asian": 0.33, "caucasian": 0.34, "african": 0.33}
    # feet_on_ground=False: MPFB moves the mesh but not the rig; we ground both ourselves later.
    base = HumanService.create_human(mask_helpers=True, detailed_helpers=False, extra_vertex_groups=True,
                                     feet_on_ground=False, scale=0.1, macro_detail_dict=macro)
    rig = HumanService.add_builtin_rig(base, RIG, import_weights=True)
    HumanService.set_character_skin(os.path.join(assets, VARIANT.get("look", {}).get("skin", SKIN)), base, skin_type="GAMEENGINE",
                                    material_instances=False)
    parts = {"Skin": base}
    lk = VARIANT.get("look", {})
    wear = [("Eyes", EYES, "Eyes"), ("Brows", lk.get("brows", BROWS), "Eyebrows"), ("Hair", lk.get("hair", HAIR), "Hair")]
    if VARIANT["coat"]:     # the coat is "Suit" (tintable), shirt and trousers go underneath
        wear += [("Clothes", SUIT, "Clothes"), ("Suit", os.path.join(extra, COAT), "Clothes")]
    else:
        wear += [("Suit", lk.get("suit", SUIT), "Clothes")]
    wear += [("Shoes", SHOES, "Clothes")]
    for name, rel, atype in wear:
        parts[name] = HumanService.add_mhclo_asset(os.path.join(assets, rel), base, asset_type=atype,
                                                   subdiv_levels=0, material_type="GAMEENGINE")
    TargetService.bake_targets(base)      # shape keys -> plain mesh
    bpy.context.view_layer.update()
    return rig, parts


# =========================================================================== 3. clean
def tri_count(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def group_weights(obj):
    """dict vertex-group name -> np.array(weight per vertex)"""
    n = len(obj.data.vertices)
    out = {g.name: np.zeros(n, np.float32) for g in obj.vertex_groups}
    names = [g.name for g in obj.vertex_groups]
    for v in obj.data.vertices:
        for g in v.groups:
            out[names[g.group]][v.index] = g.weight
    return out


def strip_body(base):
    """Remove helper geometry, what MakeHuman says the clothes hide, and what the clothes hide anyway.
    What stays: head, neck, the patch of chest inside the open collar, wrists and hands."""
    me = base.data
    w = group_weights(base)
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(n, 3)

    keep = w["body"] > 0.5                                   # MPFB "Hide helpers" mask
    for name, arr in w.items():
        if name.startswith("Delete."):                       # MPFB clothes masks
            keep &= ~(arr > 0.5)

    def wsum(pred):
        s = np.zeros(n, np.float32)
        for name, arr in w.items():
            if pred(name):
                s += arr
        return s

    fingers = ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")
    head = wsum(lambda b: b in ("head", "neck_01")) > 0.25
    hands = wsum(lambda b: b.startswith(fingers)) > 0.05
    arm = wsum(lambda b: b.startswith(("lowerarm_", "upperarm_"))) > 0.3
    neck_z = co[head][:, 2].min()                            # lowest head/neck vertex
    collar = (np.abs(co[:, 0]) < 0.11) & (co[:, 2] > neck_z - 0.14) & ~arm
    keep &= head | hands | collar

    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep[v.index]], context="VERTS")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(me)
    bm.free()
    me.update()


def tuck_boots(shoes, suit):
    """The boot shafts are wider than the trouser legs and poke through; narrow them above the hem."""
    hem = min(v.co.z for v in suit.data.vertices)
    for sign in (1, -1):
        vs = [v for v in shoes.data.vertices if v.co.z > hem + 0.01 and v.co.x * sign > 0]
        if not vs:
            continue
        cx = sum(v.co.x for v in vs) / len(vs)
        cy = sum(v.co.y for v in vs) / len(vs)
        top = max(v.co.z for v in vs)
        for v in vs:
            k = 1.0 - 0.30 * min(1.0, (v.co.z - hem - 0.01) / max(top - hem - 0.01, 1e-4) * 3.0)
            v.co.x = cx + (v.co.x - cx) * k
            v.co.y = cy + (v.co.y - cy) * k
    shoes.data.update()


def strip_under_coat(under, coat):
    """Shirt and trousers under the coat: keep the trouser legs below the hem and the collar."""
    hem = min(v.co.z for v in coat.data.vertices)
    top = max(v.co.z for v in under.data.vertices)
    bm = bmesh.new()
    bm.from_mesh(under.data)
    ring = [v.co.y for v in bm.verts if v.co.z > top - 0.03]
    mid_y = sum(ring) / len(ring)                    # centre of the collar; front is -Y
    gone = [v for v in bm.verts
            if v.co.z > hem + 0.05
            and not (abs(v.co.x) < 0.055 and v.co.z > top - 0.27 and v.co.y < mid_y - 0.02)]
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(under.data)
    bm.free()
    under.data.update()


def decimate(obj, target_tris):
    before = tri_count(obj.data)
    if before <= target_tris:
        return
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = target_tris / before
    mod.use_collapse_triangulate = True
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    log(f"decimate {obj.name}: {before} -> {tri_count(obj.data)} tris")


# ---- textures (numpy on bpy images, rows are bottom-up like UV v)
def load_px(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)


def save_px(arr, path, size, fmt):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(arr, np.float32).ravel())
    if (w, h) != (size, size):
        img.scale(size, size)
    img.filepath_raw = path
    img.file_format = fmt
    img.save(quality=JPEG_QUALITY)
    bpy.data.images.remove(img)
    return path


def uv_islands(me):
    """Connected components of faces in UV space -> list of arrays of loop indices."""
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    parent = {}

    def find(a):
        while parent.setdefault(a, a) != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    keys = []
    for p in me.polygons:
        ks = [(me.loops[li].vertex_index, round(float(uv[li][0]), 5), round(float(uv[li][1]), 5))
              for li in p.loop_indices]
        keys.append(ks)
        r = find(ks[0])
        for k in ks[1:]:
            parent[find(k)] = r
    comp = {}
    for p, ks in zip(me.polygons, keys):
        comp.setdefault(find(ks[0]), []).extend(p.loop_indices)
    return uv, [np.array(v) for v in comp.values()]


def repack_skin(obj, src_path, out_path):
    """Only head and hands are left, but the MakeHuman skin atlas is mostly torso and legs.
    Crop the used UV islands, shelf-pack them into a new square and rewrite the UVs, so the
    512 px budget is spent on the face."""
    me = obj.data
    px = load_px(src_path)
    H, W = px.shape[:2]
    uv, islands = uv_islands(me)
    pad = 10
    rects = []
    for loops in islands:
        u0, v0 = uv[loops].min(axis=0)
        u1, v1 = uv[loops].max(axis=0)
        x0, y0 = max(0, int(u0 * W) - pad), max(0, int(v0 * H) - pad)
        x1, y1 = min(W, int(math.ceil(u1 * W)) + pad), min(H, int(math.ceil(v1 * H)) + pad)
        rects.append([x0, y0, x1 - x0, y1 - y0, loops])
    rects.sort(key=lambda r: -r[3])

    def shelf(side):
        x = y = rowh = 0
        pos = []
        for _, _, w, h, _ in rects:
            if w > side:
                return None
            if x + w > side:
                x, y, rowh = 0, y + rowh, 0
            if y + h > side:
                return None
            pos.append((x, y))
            x += w
            rowh = max(rowh, h)
        return pos

    side = max(max(r[2] for r in rects), max(r[3] for r in rects))
    while shelf(side) is None:
        side += 16
    pos = shelf(side)
    fill = px[:, :, :3].reshape(-1, 3).mean(axis=0)
    atlas = np.ones((side, side, 4), np.float32)
    atlas[:, :, :3] = fill
    for (x0, y0, w, h, loops), (nx, ny) in zip(rects, pos):
        atlas[ny:ny + h, nx:nx + w, :3] = px[y0:y0 + h, x0:x0 + w, :3]
        uv[loops] = (uv[loops] * (W, H) - (x0, y0) + (nx, ny)) / side
    me.uv_layers.active.data.foreach_set("uv", uv.ravel())
    log(f"skin atlas: {len(rects)} islands, {W}px source repacked into {side}px, "
        f"face texel density x{W / side:.2f}")
    return save_px(atlas, out_path, *TEX["Skin"])


def box_blur(a, r, passes=2):
    """Separable box blur (integral sums), edge-clamped; two passes are close to a gaussian."""
    for _ in range(passes):
        for axis in (0, 1):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode="edge"), axis=axis, dtype=np.float64)
            n = a.shape[axis]
            hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
            lo = np.take(c, np.arange(0, n), axis=axis)
            a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a


def plain_fabric(diffuse_path, ao_path, out_path, key="Suit", base=0.90):
    """Workwear instead of denim: throw away the colour and the wash of the original cloth and
    keep a plain light grey fabric, shaded only by the asset's ambient-occlusion map and by the
    fine detail of the old texture (seams, stitching, buttons, weave). Light and neutral so the
    app can tint it by multiplying material.color: blue operator, white inspector."""
    px = load_px(diffuse_path)
    lum = px[:, :, 0] * 0.299 + px[:, :, 1] * 0.587 + px[:, :, 2] * 0.114
    detail = np.clip(lum / (box_blur(lum, 20) + 1e-3), 0.72, 1.12) ** 0.6     # high-pass
    ao = 1.0
    if ao_path and os.path.isfile(ao_path):
        ao = load_px(ao_path)[:, :, 0]
        if ao.shape != lum.shape:
            raise RuntimeError("AO map and diffuse map differ in size")
    grey = np.clip(base * (0.62 + 0.38 * ao) * detail, 0.0, 1.0)
    out = np.ones_like(px)
    out[:, :, 0] = out[:, :, 1] = out[:, :, 2] = grey
    return save_px(out, out_path, *TEX[key])


def flat_copy(src_path, out_path, key, background=None):
    px = load_px(src_path)
    if background is not None:      # composite away an unused alpha channel
        a = px[:, :, 3:4]
        px[:, :, :3] = px[:, :, :3] * a + np.array(background, np.float32) * (1 - a)
        px[:, :, 3] = 1.0
    return save_px(px, out_path, *TEX[key])


def source_texture(obj):
    for node in obj.data.materials[0].node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image:
            return bpy.path.abspath(node.image.filepath)
    raise RuntimeError("no texture on " + obj.name)


def make_material(name, tex_path, roughness, alpha=False, double_sided=False, tint=(1, 1, 1),
                  normal_path=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(tex_path, check_existing=False)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    if tuple(tint) == (1, 1, 1):
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    else:   # texture x colour factor, the pattern the glTF exporter turns into baseColorFactor
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        nt.links.new(tex.outputs["Color"], mix.inputs["A"])
        mix.inputs["B"].default_value = (*tint, 1.0)
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.0
    if alpha:   # Math > Round between alpha and the BSDF is exported as alphaMode MASK
        rnd = nt.nodes.new("ShaderNodeMath")
        rnd.operation = "ROUND"
        nt.links.new(tex.outputs["Alpha"], rnd.inputs[0])
        nt.links.new(rnd.outputs[0], bsdf.inputs["Alpha"])
    if normal_path:
        ntex = nt.nodes.new("ShaderNodeTexImage")
        ntex.image = bpy.data.images.load(normal_path, check_existing=False)
        ntex.image.colorspace_settings.name = "Non-Color"
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    mat.use_backface_culling = not double_sided
    return mat



# ---- face morph targets: MPFB ships the MakeHuman FACS "expression units" as plain base-mesh targets (CC0). They are loaded as shape keys on the
# base mesh before the body is stripped and decimated, read back as per-vertex offsets, and re-applied to the final Skin mesh by nearest original
# vertex. Names below are what the game drives with chrSpeaking (jaw/visemes) and a frame-time blink.
FACE_UNITS = {
    "blink": ["eye-left-closure", "eye-right-closure"],
    "jawOpen": ["mouth-open"],
    "smile": ["mouth-corner-puller", "mouth-elevation"],
    "frown": ["mouth-depression", "eyebrows-left-down", "eyebrows-right-down"],
    "browUp": ["eyebrows-left-up", "eyebrows-right-up"],
    "browDown": ["eyebrows-left-down", "eyebrows-right-down"],
    "oo": ["mouth-pursing", "mouth-protusion"],
    "mm": ["mouth-compression"],
    "ee": ["mouth-retraction", "mouth-upward-retraction"],
}


def face_offsets(base):
    """{unit: np.array(n,3)} offsets of every base-mesh vertex at weight 1, plus the base positions."""
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    n = len(base.data.vertices)
    basis = np.empty(n * 3, np.float32)
    base.data.vertices.foreach_get("co", basis)
    basis = basis.reshape(n, 3).copy()
    units = sorted({u for v in FACE_UNITS.values() for u in v})
    out = {}
    for u in units:
        path = TargetService.target_full_path(u)
        if not path:
            raise SystemExit("face unit not found: " + u)
        key = TargetService.load_target(base, path, weight=1.0, name="fu_" + u)
        co = np.empty(n * 3, np.float32)
        key.data.foreach_get("co", co)
        out[u] = co.reshape(n, 3) - basis
        base.shape_key_remove(key)
    if base.data.shape_keys:
        for k in list(base.data.shape_keys.key_blocks):
            base.shape_key_remove(k)
    base.data.update()
    log("face units loaded:", len(units), "max |offset| (m):", round(max(float(np.abs(v).max()) for v in out.values()), 4))
    return {"basis": basis, "units": out}


def add_face_keys(skin, F):
    """Shape keys on the (stripped, decimated) Skin mesh: nearest original vertex, offsets summed per named key."""
    from mathutils import kdtree
    n0 = len(F["basis"])
    kd = kdtree.KDTree(n0)
    for i, co in enumerate(F["basis"]):
        kd.insert(co.tolist(), i)
    kd.balance()
    nv = len(skin.data.vertices)
    idx = np.empty(nv, np.int64)
    far = 0.0
    for i, v in enumerate(skin.data.vertices):
        _, j, d = kd.find(v.co)
        idx[i] = j
        far = max(far, d)
    log("face keys: skin vertices", nv, "worst distance to an original vertex", round(far, 5))
    cur = np.empty(nv * 3, np.float32)
    skin.data.vertices.foreach_get("co", cur)
    cur = cur.reshape(nv, 3)
    skin.shape_key_add(name="Basis", from_mix=False)
    for name, units in FACE_UNITS.items():
        off = sum(F["units"][u] for u in units)[idx]
        k = skin.shape_key_add(name=name, from_mix=False)
        k.data.foreach_set("co", (cur + off).reshape(-1))
        k.value = 0.0
    skin.data.update()
    log("face morph targets:", ", ".join(FACE_UNITS))


def clean(rig, parts):
    texdir = os.path.join(WORK, "textures")
    os.makedirs(texdir, exist_ok=True)
    src = {k: source_texture(o) for k, o in parts.items()}
    coat = VARIANT["coat"]

    for o in parts.values():                       # plain meshes, no modifier stack
        for m in list(o.modifiers):
            o.modifiers.remove(m)
        for p in o.data.polygons:
            p.use_smooth = True
    F = face_offsets(parts["Skin"]) if ARGS.face else None
    strip_body(parts["Skin"])
    tuck_boots(parts["Shoes"], parts["Clothes" if coat else "Suit"])
    if coat:
        strip_under_coat(parts["Clothes"], parts["Suit"])
    for key, target in (TRI_BUDGET_COAT if coat else TRI_BUDGET).items():
        decimate(parts[key], target)
    if F is not None:
        add_face_keys(parts["Skin"], F)

    tex = {
        "Skin": repack_skin(parts["Skin"], src["Skin"], os.path.join(texdir, "skin.jpg")),
    }
    if coat:        # the coat has no AO or normal map; white fabric with the seams of its texture
        tex["Suit"] = plain_fabric(src["Suit"], None, os.path.join(texdir, "coat.jpg"), base=0.95)
        tex["Clothes"] = plain_fabric(src["Clothes"], src["Clothes"].replace("_diffuse.png", "_ao.png"),
                                      os.path.join(texdir, "under.jpg"), key="Clothes")
    else:
        tex["Suit"] = plain_fabric(src["Suit"], src["Suit"].replace("_diffuse.png", "_ao.png"),
                                   os.path.join(texdir, "suit.jpg"))
        tex["SuitNormal"] = flat_copy(src["Suit"].replace("_diffuse.png", "_normal.png"),
                                      os.path.join(texdir, "suit_normal.jpg"), "SuitNormal")
    tex.update({
        "Shoes": flat_copy(src["Shoes"], os.path.join(texdir, "shoes.jpg"), "Shoes"),
        "Eyes": flat_copy(src["Eyes"], os.path.join(texdir, "eyes.jpg"), "Eyes", background=(1, 1, 1)),
        "Hair": flat_copy(src["Hair"], os.path.join(texdir, "hair.png"), "Hair"),
        "Brows": flat_copy(src["Brows"], os.path.join(texdir, "brows.png"), "Brows"),
    })
    spec = {  # roughness, alpha, double sided, tint
        "Skin": (0.62, False, False, (1, 1, 1)),
        "Suit": (0.85, False, True, (1, 1, 1) if coat else VARIANT.get("tint", SUIT_DEFAULT_TINT)),
        "Clothes": (0.85, False, True, UNDER_COAT_TINT),
        "Shoes": (0.45, False, False, (1, 1, 1)),
        "Eyes": (0.25, False, False, (1, 1, 1)),
        "Hair": (0.60, True, True, (1, 1, 1)),
        "Brows": (0.70, True, False, (1, 1, 1)),
    }
    order = [k for k in ("Skin", "Suit", "Clothes", "Shoes", "Eyes", "Hair", "Brows") if k in parts]
    for key in order:
        o = parts[key]
        o.data.materials.clear()
        r, a, ds, tint = spec[key]
        o.data.materials.append(make_material(key, tex[key], r, a, ds, tint,
                                              normal_path=tex.get(key + "Normal")))
        o.data.uv_layers.active.name = "UVMap"

    # one mesh
    bpy.ops.object.select_all(action="DESELECT")
    objs = [parts[k] for k in order]
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    body = objs[0]
    body.name = body.data.name = "Operator"

    # keep only bone weights, at most 4 per vertex, normalised
    bones = {b.name for b in rig.data.bones}
    for g in list(body.vertex_groups):
        if g.name not in bones:
            body.vertex_groups.remove(g)
    with bpy.context.temp_override(object=body, active_object=body, selected_objects=[body]):
        bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    body.parent = rig
    body.matrix_parent_inverse = Matrix.Identity(4)
    mod = body.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    return body


# =========================================================================== 4. normalise
def normalise(rig, body):
    me = body.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get("co", co)
    z = co.reshape(n, 3)[:, 2]
    s = HEIGHT_M / float(z.max() - z.min())
    M = Matrix.Translation((0, 0, -float(z.min()) * s)) @ Matrix.Scale(s, 4)
    me.transform(M, shape_keys=True)
    rig.data.transform(M)
    me.update()
    # Root bone on the floor, pointing up (MakeHuman puts it at hip height)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    root = rig.data.edit_bones["Root"]
    root.head = (0, 0, 0)
    root.tail = (0, 0, 0.1)
    root.roll = 0
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.name = rig.data.name = "OperatorRig"
    log(f"scaled x{s:.4f} to {HEIGHT_M} m")


# =========================================================================== 5. animate
def rx(deg):
    """Pitch about the left-right axis; positive swings a hanging limb forward (-Y) / lifts the toes."""
    return Quaternion((1, 0, 0), math.radians(-deg))


def ry(deg):
    """Roll about the front-back axis; positive lowers the left (+X) arm towards the body."""
    return Quaternion((0, 1, 0), math.radians(deg))


def rz(deg):
    """Yaw about the vertical; positive turns the left side backwards."""
    return Quaternion((0, 0, 1), math.radians(deg))


class Poser:
    """Poses are described as armature-space rotation deltas D per bone (how the bone is turned
    relative to its rest orientation). Bones without an entry follow their parent."""

    def __init__(self, rig):
        self.rig = rig
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
        self.order = [b.name for b in rig.data.bones]      # parents first
        self.parent = {b.name: (b.parent.name if b.parent else None) for b in rig.data.bones}
        self.prev = {}
        # geometry used by the pose functions
        hd = {b.name: b.head_local.copy() for b in rig.data.bones}
        tl = {b.name: b.tail_local.copy() for b in rig.data.bones}
        self.head, self.tail = hd, tl
        self.elbow_axis, self.curl_axis, self.palm, self.forearm, self.wrist = {}, {}, {}, {}, {}
        for s, sx in (("l", 1.0), ("r", -1.0)):
            u = (tl["upperarm_" + s] - hd["upperarm_" + s]).normalized()
            f = (tl["lowerarm_" + s] - hd["lowerarm_" + s]).normalized()
            self.elbow_axis[s] = u.cross(f).normalized()          # + angle = more flexion
            k = (hd["pinky_01_" + s] - hd["index_01_" + s]).normalized()   # knuckle line
            fd = (tl["middle_01_" + s] - hd["middle_01_" + s]).normalized()
            palm = fd.cross(k).normalized()
            if palm.dot(Vector((-sx, 0, -1))) < 0:
                palm = -palm
            if (Quaternion(k, 0.3) @ fd).dot(palm) < 0:
                k = -k
            self.curl_axis[s] = k                                  # + angle = curl towards the palm
            self.palm[s] = palm
            self.forearm[s] = f
            # the rest pose has the wrist bent; this straightens most of it
            self.wrist[s] = Quaternion(fd.cross(f).normalized(), 0.7 * fd.angle(f))
        self.leg_len = (hd["thigh_l"] - hd["foot_l"]).length
        # sole reference points (armature space, rest pose) per foot: heel, ball, toe tip
        self.sole = {}
        for s in ("l", "r"):
            ankle = hd["foot_" + s]
            self.sole[s] = [("foot_" + s, Vector((ankle.x, ankle.y + 0.06, 0.0))),
                            ("ball_" + s, Vector((hd["ball_" + s].x, hd["ball_" + s].y, 0.0))),
                            ("ball_" + s, Vector((tl["ball_" + s].x, tl["ball_" + s].y, 0.0)))]

    def apply(self, D, pelvis_offset=Vector((0, 0, 0))):
        """Set pose bone rotations from the delta dict; returns nothing."""
        full = {}
        for name in self.order:
            par = self.parent[name]
            dpar = full[par] if par else Quaternion()
            d = D.get(name, dpar)
            full[name] = d
            q = self.rest[name].inverted() @ dpar.inverted() @ d @ self.rest[name]
            q.normalize()
            pb = self.rig.pose.bones[name]
            pb.rotation_mode = "QUATERNION"
            if name in self.prev and self.prev[name].dot(q) < 0:
                q.negate()                              # keep keys on the same hemisphere
            self.prev[name] = q.copy()
            pb.rotation_quaternion = q
            pb.location = (0, 0, 0)
        self.rig.pose.bones["pelvis"].location = self.rest["pelvis"].inverted() @ Vector(pelvis_offset)
        return full

    def sole_error(self):
        """How far the lowest sole point is from the floor (negative = under it)."""
        bpy.context.view_layer.update()
        lows = []
        for s in ("l", "r"):
            for bone, p in self.sole[s]:
                pb = self.rig.pose.bones[bone]
                rest = self.rig.data.bones[bone].matrix_local
                lows.append((pb.matrix @ rest.inverted() @ p).z)
        return min(lows)

    def key(self, frame):
        for name in self.order:
            pb = self.rig.pose.bones[name]
            if name == "Root":
                continue
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            if name == "pelvis":
                pb.keyframe_insert("location", frame=frame)


ARM_DOWN = 41.0       # degrees from the A-pose to hanging arms
ELBOW_RELAX = -28.0
STANCE_NARROW = 3.0   # degrees each leg is brought in from MakeHuman's wide stance   # MakeHuman's rest pose has well bent elbows


def hands_and_arms(P, D, chest, swing_l=0.0, swing_r=0.0, out=0.0):
    for s, sx, swing in (("l", 1.0, swing_l), ("r", -1.0, swing_r)):
        up = chest @ rx(swing) @ ry(sx * (ARM_DOWN - out))
        D["clavicle_" + s] = chest @ ry(sx * 7.0)          # shoulders drop with the arms
        D["upperarm_" + s] = up
        flex = ELBOW_RELAX + 14.0 + 0.55 * swing if (swing_l or swing_r) else ELBOW_RELAX
        lo = up @ Quaternion(P.elbow_axis[s], math.radians(flex))
        # Turn the forearm about its own axis until the palm faces the thigh (MakeHuman's rest
        # pose has the palms down, which becomes "palms forward" once the arms hang).
        want = chest @ Vector((-sx, 0.35, 0.0)).normalized()
        twist = max(range(-90, 91, 5), key=lambda a: (
            (lo @ Quaternion(P.forearm[s], math.radians(a))) @ P.palm[s]).dot(want))
        hand = lo @ Quaternion(P.forearm[s], math.radians(twist)) @ P.wrist[s]
        D["lowerarm_" + s] = lo @ Quaternion(P.forearm[s], math.radians(twist * 0.4))
        D["hand_" + s] = hand
        lo = hand
        ax = P.curl_axis[s]
        for finger, amount in (("index", 0.8), ("middle", 1.0), ("ring", 1.15), ("pinky", 1.3)):
            d = lo
            for i, deg in ((1, 20.0), (2, 24.0), (3, 14.0)):
                d = d @ Quaternion(ax, math.radians(deg * amount))
                D[f"{finger}_0{i}_{s}"] = d
        D["thumb_01_" + s] = lo
        D["thumb_02_" + s] = lo
        D["thumb_03_" + s] = lo


def bump(x, power=1.0):
    """Smooth 0..1 pulse with period 2*pi, peak at x = 0."""
    return (0.5 + 0.5 * math.cos(x)) ** power


def window(p, start, end, ramp_in, ramp_out):
    """Periodic 0..1 window: 1 between the phases start..end, cosine ramps outside."""
    p = (p - start) % (2 * math.pi)
    length = (end - start) % (2 * math.pi)
    if p <= length:
        return 1.0
    after = p - length                       # past the end
    before = 2 * math.pi - p                 # ahead of the start
    v = 0.0
    if after < ramp_out:
        v = max(v, 0.5 + 0.5 * math.cos(math.pi * after / ramp_out))
    if before < ramp_in:
        v = max(v, 0.5 + 0.5 * math.cos(math.pi * before / ramp_in))
    return v


def walk_pose(P, t):
    """t in [0,1): one full gait cycle (two steps). Per leg, phase p: thigh furthest forward and
    heel strike at pi/2, thigh furthest back at 3pi/2, toe-off about 5.3, mid-swing about 0."""
    ph = 2 * math.pi * t
    s = math.sin(ph)
    D = {}
    yaw = -5.0 * s                              # hip of the forward leg leads
    D["Root"] = Quaternion()
    D["pelvis"] = rz(yaw) @ ry(2.5 * math.cos(ph)) @ rx(-1.5)
    D["spine_01"] = rz(yaw * 0.4) @ rx(-2.0)
    D["spine_02"] = rz(-yaw * 0.3) @ rx(-2.5)
    chest = rz(-yaw * 0.9) @ rx(-3.0)
    D["spine_03"] = chest
    D["neck_01"] = rz(-yaw * 0.3) @ rx(-1.0)
    D["head"] = rx(1.0 + 0.8 * math.cos(2 * ph))
    for side, off in (("l", 0.0), ("r", math.pi)):
        p = ph + off
        hip = 2.0 + 24.0 * math.sin(p)                                  # thigh forward +
        knee = 5.0 + 55.0 * bump(p + 0.15, 3.5) + 6.0 * bump(p - math.pi / 2 - 0.7, 4)
        shin = hip - knee                                               # world pitch of the calf
        stance = window(p, math.pi / 2 + 0.25, 4.1, 0.45, 1.1)           # 1 = sole flat on the floor
        ankle = 4.0 - 14.0 * bump(p - 5.4, 6)                           # relative to the shin, swing
        foot = (1.0 - stance) * (shin + ankle)                          # world pitch, toes up +
        toes = foot + min(max(-foot, 0.0), 35.0) * bump(p - 4.9, 3)     # toes stay down at heel-off
        leg = rz(yaw)
        close = ry(STANCE_NARROW if side == "l" else -STANCE_NARROW)
        D["thigh_" + side] = leg @ rx(hip) @ close
        D["calf_" + side] = leg @ rx(shin) @ close
        D["foot_" + side] = leg @ rx(foot)
        D["ball_" + side] = leg @ rx(toes)
    arm = 20.0 * math.sin(ph - 0.2)
    hands_and_arms(P, D, chest, swing_l=-arm + 3.0, swing_r=arm + 3.0)
    return D, Vector((0, 0, 0))


def idle_pose(P, t):
    """t in [0,1): one breath and one slow weight shift."""
    ph = 2 * math.pi * t
    breath = math.sin(ph)                      # + = inhale
    shift = 0.012 * math.sin(ph + 0.8)         # metres, pelvis to the left
    lean = math.degrees(math.asin(shift / P.leg_len))
    D = {"Root": Quaternion()}
    D["pelvis"] = Quaternion()
    D["spine_01"] = ry(-0.5 * lean) @ rx(-0.3 * breath)
    D["spine_02"] = ry(-0.9 * lean) @ rx(-0.9 * breath)
    chest = ry(-1.1 * lean) @ rx(-1.6 * breath)
    D["spine_03"] = chest
    D["neck_01"] = ry(-0.6 * lean) @ rx(-0.4 * breath)
    D["head"] = rz(1.6 * math.sin(ph + 2.0)) @ rx(0.5 * math.sin(ph - 0.6))
    for side in ("l", "r"):
        close = STANCE_NARROW if side == "l" else -STANCE_NARROW
        D["thigh_" + side] = ry(lean + close)  # legs tilt so the feet stay where they are
        D["calf_" + side] = ry(lean + close)
        D["foot_" + side] = Quaternion()
        D["ball_" + side] = Quaternion()
    hands_and_arms(P, D, chest, out=0.8 * breath)
    for s, sx in (("l", 1.0), ("r", -1.0)):    # shoulders rise a little on the inhale
        D["clavicle_" + s] = chest @ ry(sx * (7.0 - 1.2 * max(breath, -0.3)))
    return D, Vector((shift, 0, 0))


def bake_clip(rig, P, name, frames, pose_fn):
    ad = rig.animation_data_create()
    action = bpy.data.actions.new(name)
    ad.action = action
    P.prev = {}
    offsets = []
    for f in range(frames):                    # pass 1: how far must the pelvis drop/rise?
        D, off = pose_fn(P, f / frames)
        P.apply(D, off)
        offsets.append((off, -P.sole_error()))
    dz = [o[1] for o in offsets]
    dz = [(dz[i - 1] + 2 * dz[i] + dz[(i + 1) % frames]) / 4 for i in range(frames)]   # soften heel strikes
    P.prev = {}
    for f in range(frames + 1):                # pass 2: keys; last frame == first frame
        i = f % frames
        D, off = pose_fn(P, i / frames)
        P.apply(D, off + Vector((0, 0, dz[i])))
        P.key(f)
    for fc in _fcurves(action):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
    action.use_fake_user = True
    slot = ad.action_slot
    ad.action = None
    track = ad.nla_tracks.new()                # one NLA track per clip -> one glTF animation each
    track.name = name
    strip = track.strips.new(name, 0, action)
    strip.name = name
    if slot is not None and hasattr(strip, "action_slot"):
        strip.action_slot = slot
    for pb in rig.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    log(f"clip {name}: {frames} frames at {FPS} fps = {frames / FPS:.2f} s, "
        f"pelvis dz {min(dz) * 100:.1f}..{max(dz) * 100:.1f} cm")
    return action


def _fcurves(action):
    if hasattr(action, "layers") and action.layers:       # slotted actions (Blender 4.4+)
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    yield from bag.fcurves
    else:
        yield from action.fcurves


def animate(rig):
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = IDLE_FRAMES
    P = Poser(rig)
    bake_clip(rig, P, "Walk", WALK_FRAMES, walk_pose)
    bake_clip(rig, P, "Idle", IDLE_FRAMES, idle_pose)
    return P


# =========================================================================== 6. export
def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF" and version == 2
    off, chunks = 12, []
    while off < length:
        clen, ctype = struct.unpack_from("<I4s", data, off)
        chunks.append((ctype, data[off + 8: off + 8 + clen]))
        off += 8 + clen
    return json.loads(chunks[0][1]), (chunks[1][1] if len(chunks) > 1 else b"")


def write_glb(path, gltf, bin_chunk):
    js = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    js += b" " * (-len(js) % 4)
    bin_chunk += b"\0" * (-len(bin_chunk) % 4)
    total = 12 + 8 + len(js) + 8 + len(bin_chunk)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(js), b"JSON") + js)
        f.write(struct.pack("<I4s", len(bin_chunk), b"BIN\0") + bin_chunk)


def drop_static_tracks(gltf, blob):
    """The exporter samples translation, rotation and scale for every bone. Only rotations (and
    the pelvis translation) ever change, so remove the tracks that just repeat the rest value
    and repack the binary chunk without their data."""
    acc, views = gltf["accessors"], gltf["bufferViews"]

    def values(i):
        a = acc[i]
        v = views[a["bufferView"]]
        n = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        off = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(blob, np.float32, a["count"] * n, off).reshape(-1, n)

    dropped = 0
    for anim in gltf["animations"]:
        keep = []
        for ch in anim["channels"]:
            path_ = ch["target"]["path"]
            node = gltf["nodes"][ch["target"]["node"]]
            if path_ in ("translation", "scale"):
                rest = node.get(path_, [0, 0, 0] if path_ == "translation" else [1, 1, 1])
                out = values(anim["samplers"][ch["sampler"]]["output"])
                if np.abs(out - np.array(rest, np.float32)).max() < 1e-5:
                    dropped += 1
                    continue
            keep.append(ch)
        used = sorted({ch["sampler"] for ch in keep})
        remap = {old: new for new, old in enumerate(used)}
        anim["samplers"] = [anim["samplers"][i] for i in used]
        for ch in keep:
            ch["sampler"] = remap[ch["sampler"]]
        anim["channels"] = keep

    used_acc = set()
    for m in gltf["meshes"]:
        for prim in m["primitives"]:
            used_acc.update(prim["attributes"].values())
            used_acc.add(prim["indices"])
            for tg in prim.get("targets", []):          # morph targets (face), possibly sparse accessors
                used_acc.update(tg.values())
    for sk in gltf["skins"]:
        used_acc.add(sk["inverseBindMatrices"])
    for anim in gltf["animations"]:
        for sm in anim["samplers"]:
            used_acc.update((sm["input"], sm["output"]))
    order = sorted(used_acc)
    amap = {old: new for new, old in enumerate(order)}
    gltf["accessors"] = [acc[i] for i in order]
    for m in gltf["meshes"]:
        for prim in m["primitives"]:
            prim["attributes"] = {k: amap[v] for k, v in prim["attributes"].items()}
            prim["indices"] = amap[prim["indices"]]
            for tg in prim.get("targets", []):
                for k in list(tg):
                    tg[k] = amap[tg[k]]
    for sk in gltf["skins"]:
        sk["inverseBindMatrices"] = amap[sk["inverseBindMatrices"]]
    for anim in gltf["animations"]:
        for sm in anim["samplers"]:
            sm["input"], sm["output"] = amap[sm["input"]], amap[sm["output"]]

    def view_ids(a):
        ids = [a["bufferView"]] if "bufferView" in a else []
        if "sparse" in a:
            ids += [a["sparse"]["indices"]["bufferView"], a["sparse"]["values"]["bufferView"]]
        return ids
    used_views = sorted({v for a in gltf["accessors"] for v in view_ids(a)} | {i["bufferView"] for i in gltf["images"]})
    vmap = {old: new for new, old in enumerate(used_views)}
    out = bytearray()
    new_views = []
    for i in used_views:
        v = dict(views[i])
        out += b"\0" * (-len(out) % 4)
        start = v.get("byteOffset", 0)
        v["byteOffset"] = len(out)
        out += blob[start:start + v["byteLength"]]
        new_views.append(v)
    gltf["bufferViews"] = new_views
    for a in gltf["accessors"]:
        if "bufferView" in a:
            a["bufferView"] = vmap[a["bufferView"]]
        if "sparse" in a:
            a["sparse"]["indices"]["bufferView"] = vmap[a["sparse"]["indices"]["bufferView"]]
            a["sparse"]["values"]["bufferView"] = vmap[a["sparse"]["values"]["bufferView"]]
    for i in gltf["images"]:
        i["bufferView"] = vmap[i["bufferView"]]
    out += b"\0" * (-len(out) % 4)
    gltf["buffers"] = [{"byteLength": len(out)}]
    log(f"dropped {dropped} static translation/scale tracks, {len(blob) - len(out)} bytes")
    return bytes(out)


def export(rig, body, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    body.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.context.scene.frame_set(0)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_yup=True, export_apply=False,
        export_texcoords=True, export_normals=True, export_tangents=False,
        export_materials="EXPORT", export_image_format="AUTO", export_jpeg_quality=JPEG_QUALITY,
        export_vertex_color="NONE", export_morph=bool(ARGS.face), export_extras=bool(ARGS.face),
        export_cameras=False, export_lights=False,
        export_skins=True, export_all_influences=False, export_influence_nb=4, export_def_bones=False,
        export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True,
        export_frame_range=False, export_frame_step=1, export_anim_slide_to_zero=True,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=True,
        export_reset_pose_bones=True, export_rest_position_armature=True,
    )
    # Touch up the JSON so the result does not depend on exporter heuristics.
    gltf, blob = read_glb(path)
    fix = {"Skin": ("OPAQUE", False), "Suit": ("OPAQUE", True), "Clothes": ("OPAQUE", True),
           "Shoes": ("OPAQUE", False),
           "Eyes": ("OPAQUE", False), "Hair": ("MASK", True), "Brows": ("MASK", False)}
    for m in gltf.get("materials", []):
        mode, double = fix[m["name"]]
        m.pop("extensions", None)
        m["doubleSided"] = double
        m.pop("alphaMode", None)
        m.pop("alphaCutoff", None)
        if mode == "MASK":
            m["alphaMode"] = "MASK"
            m["alphaCutoff"] = 0.5 if m["name"] == "Brows" else 0.35
        if m["name"] == "Suit" and not VARIANT["coat"]:
            m["pbrMetallicRoughness"]["baseColorFactor"] = [*VARIANT.get("tint", SUIT_DEFAULT_TINT), 1.0]
        if m["name"] == "Clothes":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [*UNDER_COAT_TINT, 1.0]
    for key in ("extensionsUsed", "extensionsRequired"):
        gltf.pop(key, None)
    gltf["asset"]["copyright"] = (
        "Body, hair, shirt, trousers, shoes: CC0 1.0, MakeHuman system assets. "
        "Coat: 'Winter coat' by punkduck, CC BY 3.0, makehumancommunity.org, retextured and decimated."
        if VARIANT["coat"] else "CC0 1.0 - MakeHuman system assets (makehumancommunity.org)")
    gltf["asset"]["generator"] = f"make_character.py (bpy {bpy.app.version_string}, MPFB 2.0.18)"
    blob = drop_static_tracks(gltf, blob)
    write_glb(path, gltf, blob)
    log(f"wrote {path}: {os.path.getsize(path) / 1e6:.2f} MB")


# =========================================================================== 7. verify
def verify(path, previews, samples):
    gltf, blob = read_glb(path)
    acc = gltf["accessors"]
    tris = sum(acc[p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
    verts = sum(acc[p["attributes"]["POSITION"]]["count"] for m in gltf["meshes"] for p in m["primitives"])
    lo = [min(acc[p["attributes"]["POSITION"]]["min"][i] for m in gltf["meshes"] for p in m["primitives"])
          for i in range(3)]
    hi = [max(acc[p["attributes"]["POSITION"]]["max"][i] for m in gltf["meshes"] for p in m["primitives"])
          for i in range(3)]
    report = {
        "file": path, "bytes": os.path.getsize(path), "triangles": tris, "vertices": verts,
        "meshes": len(gltf["meshes"]), "primitives": sum(len(m["primitives"]) for m in gltf["meshes"]),
        "skins": len(gltf["skins"]), "joints": len(gltf["skins"][0]["joints"]),
        "materials": [m["name"] for m in gltf["materials"]],
        "images": [(i.get("name"), i["mimeType"], gltf["bufferViews"][i["bufferView"]]["byteLength"])
                   for i in gltf["images"]],
        "bbox_min_xyz": [round(v, 3) for v in lo], "bbox_max_xyz": [round(v, 3) for v in hi],
        "animations": {a["name"]: round(max(acc[s["input"]]["max"][0] for s in a["samplers"]), 4)
                       for a in gltf["animations"]},
        "extensionsUsed": gltf.get("extensionsUsed", []),
    }
    # second opinion: a clean bpy import
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.find_armature()]
    report["reimport"] = {
        "actions": sorted(a.name for a in bpy.data.actions),
        "bones": len(rig.data.bones),
        "mesh_objects": len(meshes),
        "triangles": sum(tri_count(o.data) for o in meshes),
    }
    # facing: the nose (frontmost head vertex) must be on glTF +Z, i.e. Blender -Y after import
    ys = [(o.matrix_world @ v.co).y for o in meshes for v in o.data.vertices
          if (o.matrix_world @ v.co).z > 1.55]
    report["facing_gltf"] = "+Z" if abs(min(ys)) > abs(max(ys)) else "-Z"
    print(json.dumps(report, indent=1))
    assert set(report["animations"]) == {"Walk", "Idle"}, report["animations"]
    if previews:
        render_previews(rig, meshes, previews, samples)
    return report


def render_previews(rig, meshes, outdir, samples):
    os.makedirs(outdir, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 640, 800
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("World")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.78, 0.80, 0.83, 1)
    bg.inputs[1].default_value = 0.9
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sc.collection.objects.link(sun)
    sun.data.energy = 3.0
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(55), 0, math.radians(-35))
    floor_me = bpy.data.meshes.new("Floor")
    floor_me.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
    floor = bpy.data.objects.new("Floor", floor_me)
    sc.collection.objects.link(floor)
    fm = bpy.data.materials.new("Floor")
    fm.use_nodes = True
    fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.55, 0.57, 0.6, 1)
    floor_me.materials.append(fm)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 70
    # show the exported Idle clip, not the bind pose
    idle = bpy.data.actions.get("Idle")
    if idle:
        ad = rig.animation_data or rig.animation_data_create()
        for t in list(ad.nla_tracks):
            ad.nla_tracks.remove(t)
        ad.action = idle
        if hasattr(ad, "action_slot") and ad.action_slot is None and idle.slots:
            ad.action_slot = idle.slots[0]
    sc.frame_set(0)

    def shot(azimuth, name, target=(0, 0, 0.9), dist=5.3):
        a = math.radians(azimuth)
        cam.location = (target[0] + dist * math.sin(a), target[1] - dist * math.cos(a), target[2] + 0.25)
        cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(outdir, name)
        bpy.ops.render.render(write_still=True)
        log("rendered", sc.render.filepath)

    shot(0, VARIANT["preview"] + "-front.png")
    shot(40, VARIANT["preview"] + "-34.png")
    extra = os.path.join(WORK, "previews-" + ARGS.variant)       # extra frames for checking, not shipped
    os.makedirs(extra, exist_ok=True)
    sc.cycles.samples = max(8, samples // 3)
    shot(0, os.path.join(extra, "face.png"), target=(0, 0, 1.62), dist=1.3)
    shot(180, os.path.join(extra, "back.png"))
    walk = bpy.data.actions.get("Walk")
    if walk:
        rig.animation_data.action = walk
        if hasattr(rig.animation_data, "action_slot") and walk.slots:
            rig.animation_data.action_slot = walk.slots[0]
        for f in (0, 4, 8, 12):
            sc.frame_set(f)
            shot(90, os.path.join(extra, f"walk-side-{f:02d}.png"))
        sc.frame_set(8)
        shot(30, os.path.join(extra, "walk-34-08.png"))


# =========================================================================== main
def main():
    mpfb_zip, assets, extra = fetch()
    rig, parts = build(mpfb_zip, assets, extra)
    body = clean(rig, parts)
    normalise(rig, body)
    animate(rig)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, ARGS.variant + ".blend"))
    export(rig, body, os.path.abspath(ARGS.out))
    verify(os.path.abspath(ARGS.out), ARGS.previews and os.path.abspath(ARGS.previews), ARGS.samples)


if __name__ == "__main__":
    main()
