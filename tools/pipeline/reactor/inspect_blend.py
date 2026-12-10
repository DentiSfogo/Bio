# Dump of a .blend as JSON (objects, parents, transforms, mesh statistics, materials, modifiers): the facts a build script needs.
#   blender -b <file.blend> --python tools/pipeline/reactor/inspect_blend.py -- <out.json>
import bpy, sys, json
out = sys.argv[sys.argv.index('--') + 1]
R = {'blender': bpy.app.version_string, 'file': bpy.data.filepath, 'collections': [c.name for c in bpy.data.collections], 'objects': [],
     'materials': [], 'images': [{'name': i.name, 'size': list(i.size), 'packed': bool(i.packed_file), 'path': i.filepath} for i in bpy.data.images]}
for o in bpy.data.objects:
    d = {'name': o.name, 'type': o.type, 'parent': o.parent.name if o.parent else None, 'loc': [round(v, 4) for v in o.location],
         'rot': [round(v, 4) for v in o.rotation_euler], 'mode': o.rotation_mode, 'scale': [round(v, 4) for v in o.scale],
         'mods': [m.type for m in o.modifiers], 'coll': [c.name for c in o.users_collection], 'hide': o.hide_render}
    if o.type == 'MESH':
        m = o.data; vs = [v.co for v in m.vertices]
        d.update(mesh=m.name, users=m.users, verts=len(vs), polys=len(m.polygons), mats=[s.material.name if s.material else None for s in o.material_slots],
                 uv=[u.name for u in m.uv_layers], smooth=sum(1 for p in m.polygons if p.use_smooth),
                 lo=[round(min(v[i] for v in vs), 4) for i in range(3)] if vs else None, hi=[round(max(v[i] for v in vs), 4) for i in range(3)] if vs else None)
    R['objects'].append(d)
for m in bpy.data.materials:
    d = {'name': m.name, 'users': m.users, 'nodes': m.use_nodes, 'backface': m.use_backface_culling, 'blend': m.blend_method}
    if m.use_nodes:
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b:
            d['inputs'] = {i.name: ([round(x, 3) for x in i.default_value] if hasattr(i.default_value, '__len__') else round(i.default_value, 3))
                           for i in b.inputs if i.name in ('Base Color', 'Metallic', 'Roughness', 'Alpha', 'Transmission Weight', 'IOR') and not i.is_linked}
            d['linked'] = [i.name for i in b.inputs if i.is_linked]
        d['tex'] = [n.image.name for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    R['materials'].append(d)
json.dump(R, open(out, 'w'), indent=1)
print('inspect:', len(R['objects']), 'objects ->', out)
