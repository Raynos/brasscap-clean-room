"""The public-domain person as plain arrays, with the ways its face can move.

    blender -b -P tools/faces/body.py -- tools/faces/people/ren-tao.json out/ren-tao-body.npz

Writes the head cut from the body, one step smoother than MPFB's cage: positions in metres, Y up, facing +Z.
Needs Blender 5.3, the MPFB 2.0.18 extension, and MakeHuman's CC0 packs
makehuman_system_assets and faceunits01 unpacked in MPFB's user data folder. That faceunits01 is CC0 is said on
static.makehumancommunity.org/assets/assetpacks.html, under "Functional asset packs", and in the pack's own list,
packs/faceunits01.json, for each of its moves (by Mika Suominen); its page of its own names no licence.
"""
import importlib
import json
import sys

import bpy
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:]
person = json.load(open(args[0]))
out = args[1]

import addon_utils
addon_utils.enable('bl_ext.blender_org.mpfb', default_set=True)
addon = [m for m in bpy.context.preferences.addons.keys() if m.endswith('mpfb')][0]


def service(name):
    return importlib.import_module(f'{addon}.services.{name}')


Humans = service('humanservice').HumanService
Targets = service('targetservice').TargetService
Places = service('locationservice').LocationService
USER = Places.get_user_data()
FACE_MOVES = person['moves']

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
macro = Targets.get_default_macro_info_dict()
macro.update(person['macro'])
macro['race'] = person['race']
body = Humans.create_human(macro_detail_dict=macro, scale=.1)


Humans.set_character_skin(f"{USER}/skins/{person['skin']}/{person['skin']}.mhmat", body, skin_type='MAKESKIN')
for kind, rel in (('Eyes', 'eyes/high-poly/high-poly.mhclo'),
                  ('Teeth', f"teeth/{person.get('teeth', 'teeth_base')}/{person.get('teeth', 'teeth_base')}.mhclo"),
                  ('Eyelashes', 'eyelashes/eyelashes01/eyelashes01.mhclo')):
    Humans.add_mhclo_asset(f'{USER}/{rel}', body, asset_type=kind, subdiv_levels=0, material_type='MAKESKIN')
bpy.context.view_layer.update()

count = len(body.data.vertices)


def coords(block):
    a = np.empty(count * 3)
    block.data.foreach_get('co', a)
    return a.reshape(-1, 3)


mixed = coords(body.shape_key_add(name='zz_mixed', from_mix=True)).copy()
rest = coords(body.data.shape_keys.reference_key)
moves = {}
service('faceservice').FaceService.load_targets(body, load_microsoft_visemes=False, load_arkit_faceunits=True)
for k in body.data.shape_keys.key_blocks:
    for m in FACE_MOVES:
        if k.name.lower().endswith(m.lower()):
            moves['move_' + m] = coords(k) - rest
print('MOVES', len(moves), 'missing', [m for m in FACE_MOVES if 'move_' + m not in moves])

# ---- cut the head out and smooth it once
world = np.array(body.matrix_world)


def y_up(p):
    p = p @ world[:3, :3].T + world[:3, 3]
    return np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)


group = body.vertex_groups['body'].index
is_body = np.array([any(g.group == group for g in v.groups) for v in body.data.vertices])
height = y_up(mixed)[:, 1]
# The cut is by count, not by height, so every person keeps the same points in the same order.
keep = is_body & (y_up(rest)[:, 1] > y_up(rest)[is_body][:, 1].max() - person.get('keep', .36))
faces = [p for p in body.data.polygons if all(keep[v] for v in p.vertices)]
used = sorted({v for p in faces for v in p.vertices})
index = {v: i for i, v in enumerate(used)}
uvs = body.data.uv_layers[0].data


def smooth(co, levels=1):  # 0 keeps MPFB's own cage, which is dense enough for a phone
    m = bpy.data.meshes.new('t')
    m.from_pydata([tuple(x) for x in co[used]], [], [[index[v] for v in p.vertices] for p in faces])
    layer = m.uv_layers.new(name='UVMap')
    i = 0
    for p in faces:
        for loop in p.loop_indices:
            layer.data[i].uv = uvs[loop].uv
            i += 1
    o = bpy.data.objects.new('t', m)
    bpy.context.collection.objects.link(o)
    mod = o.modifiers.new('s', 'SUBSURF')
    mod.levels = person.get('levels', levels)
    mod.boundary_smooth = 'PRESERVE_CORNERS'
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    r = e.to_mesh()
    r.calc_loop_triangles()
    p = np.empty(len(r.vertices) * 3)
    r.vertices.foreach_get('co', p)
    tris = np.array([t.loops for t in r.loop_triangles])
    loops = np.empty(len(r.loops), int)
    r.loops.foreach_get('vertex_index', loops)
    uv = np.empty(len(r.loops) * 2)
    r.uv_layers[0].data.foreach_get('uv', uv)
    e.to_mesh_clear()
    bpy.data.objects.remove(o)
    return p.reshape(-1, 3), tris, loops, uv.reshape(-1, 2)


P, tris, loops, uv = smooth(mixed)
data = {'head_pos': y_up(P), 'head_loop_tris': tris, 'head_loop_vert': loops, 'head_uv': uv}
for name, d in moves.items():
    data[name] = (y_up(smooth(mixed + d)[0]) - y_up(P)).astype(np.float32)
for o in bpy.data.objects:
    if o.type != 'MESH' or o == body:
        continue
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    r = e.to_mesh()
    r.calc_loop_triangles()
    p = np.empty(len(r.vertices) * 3)
    r.vertices.foreach_get('co', p)
    w = np.array(o.matrix_world)
    p = p.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3]
    lv = np.empty(len(r.loops), int)
    r.loops.foreach_get('vertex_index', lv)
    u = np.empty(len(r.loops) * 2)
    r.uv_layers[0].data.foreach_get('uv', u)
    low = o.name.lower()
    k = 'lash' if 'eyelash' in low else 'teeth' if 'teeth' in low else 'eye' if 'high-poly' in low or 'eye' in low else low
    data[k + '_pos'] = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
    data[k + '_loop_tris'] = np.array([t.loops for t in r.loop_triangles])
    data[k + '_loop_vert'] = lv
    data[k + '_uv'] = u.reshape(-1, 2)
    print('PART', o.name, k, len(r.vertices), len(r.loop_triangles))
    e.to_mesh_clear()
np.savez(out, **data)
print('DONE head points', len(P), 'triangles', len(tris), 'arrays', len(data))
