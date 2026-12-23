# A quick look at a piece's shape in Blender: its levels side by side, evening sun and violet sky,
# corners' colours only. How a piece looks is judged in the game; this is for finding what is broken.
import json
import math
import struct

import bpy
import numpy as np
from mathutils import Vector


def read(path):
    raw = open(path, 'rb').read()
    n = struct.unpack('<I', raw[12:16])[0]
    d = json.loads(raw[20 : 20 + n])
    b = raw[20 + n + 8 :]
    C = {5126: ('<f4', 4), 5125: ('<u4', 4)}
    K = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}

    def acc(i):
        a = d['accessors'][i]
        v = d['bufferViews'][a['bufferView']]
        return np.frombuffer(b, C[a['componentType']][0], a['count'] * K[a['type']], v['byteOffset']).reshape(-1, K[a['type']])

    return [(m['name'], {k: acc(i) for k, i in m['primitives'][0]['attributes'].items()}, acc(m['primitives'][0]['indices']).reshape(-1, 3)) for m in d['meshes']]


def material():
    mat = bpy.data.materials.new('m')
    mat.use_nodes = True
    nt = mat.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    at = nt.nodes.new('ShaderNodeVertexColor')
    at.layer_name = 'c'
    nt.links.new(at.outputs['Color'], bs.inputs['Base Color'])
    inv = nt.nodes.new('ShaderNodeMath')
    inv.operation = 'MULTIPLY_ADD'
    inv.inputs[1].default_value = -0.72
    inv.inputs[2].default_value = 1
    nt.links.new(at.outputs['Alpha'], inv.inputs[0])
    nt.links.new(inv.outputs[0], bs.inputs['Roughness'])
    return mat


def stand(s, mat, name, a, f, at, k):
    p = a['POSITION']
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], f.tolist())
    c = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.clip(a['COLOR_0'], 0, 4).astype('f4').reshape(-1))
    n = a['NORMAL']
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.normals_split_custom_set_from_vertices(np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1).tolist())
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    o.scale = (k,) * 3
    o.location = Vector(at)
    s.collection.objects.link(o)


def view(turn, pitch):
    ph, th = math.radians(pitch), math.radians(turn)
    d = np.array([math.sin(th) * math.cos(ph), -math.cos(th) * math.cos(ph), math.sin(ph)])
    right = np.array([math.cos(th), math.sin(th), 0])
    return ph, d, right, np.cross(d, right)


def shot(s, out, d, ctr, W, H, z, width, aspect, samples=20):
    g = bpy.data.meshes.new('g')
    G = 80
    g.from_pydata([(-G, -G, z), (G, -G, z), (G, G, z), (-G, G, z)], [], [(0, 1, 2, 3)])
    gm = bpy.data.materials.new('g')
    gm.use_nodes = True
    next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.36, 0.13, 0.05, 1)
    g.materials.append(gm)
    s.collection.objects.link(bpy.data.objects.new('g', g))
    sun = bpy.data.lights.new('s', 'SUN')
    sun.energy = 4.2
    sun.color = (1, 0.72, 0.42)
    sun.angle = 0.02
    so = bpy.data.objects.new('s', sun)
    so.rotation_euler = (math.radians(60), 0, math.radians(-30))
    s.collection.objects.link(so)
    wd = bpy.data.worlds.new('w')
    s.world = wd
    wd.use_nodes = True
    bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.5, 0.38, 0.62, 1)
    bg.inputs[1].default_value = 0.8
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    cam.ortho_scale = max(W, H / aspect)
    cam.clip_end = 400
    co = bpy.data.objects.new('c', cam)
    s.collection.objects.link(co)
    s.camera = co
    co.location = Vector(ctr + d * 60)
    co.rotation_euler = Vector(-d).to_track_quat('-Z', 'Y').to_euler()
    s.render.engine = 'CYCLES'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 3
    s.render.threads_mode = 'FIXED'
    s.render.threads = 5
    s.render.resolution_x, s.render.resolution_y = width, int(width * aspect)
    s.view_settings.view_transform = 'AgX'
    s.view_settings.exposure = 0.3
    s.render.filepath = out
    bpy.ops.render.render(write_still=True)


def box(P, right, upv):
    P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
    rx, ry = P @ right, P @ upv
    return P, rx, ry, float(np.ptp(rx)), float(np.ptp(ry))


def render(path, out, width=1500, turn=28, pitch=17):
    """One piece: its first level large, the others beside it (stacked when the piece is wide)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    ls = read(path)[:3]
    ph, d, right, upv = view(turn, pitch)
    P, rx, ry, w, h = box(ls[0][1]['POSITION'], right, upv)
    mat = material()
    k = [1.0, 0.62, 0.62]
    beside = w < h * 1.7
    x0 = [0.0, w * 0.86, w * 1.52] if beside else [0.0, w * 0.86, w * 0.86]
    dz = [0, 0, 0] if beside else [0, h * 0.42, -h * 0.42]
    for i, (name, a, f) in enumerate(ls):
        stand(s, mat, name, a, f, right * x0[i] + np.array([-d[0], -d[1], 0]) * (dz[i] / max(0.2, math.sin(ph))), k[i])
    W = x0[2] + w * 0.31 + w / 2 if beside else w * 0.86 + w * 0.31 + w / 2
    H = h if beside else max(h, h * 1.5)
    ctr = right * (float(rx.min() + rx.max()) / 2 + (W - w) / 2) + upv * float(ry.min() + ry.max()) / 2
    shot(s, out, d, ctr, W * 1.06, H * 1.12, min(0, float(P[:, 2].min())), width, min(1.0, max(0.34, H * 1.12 / (W * 1.06))))


def sheet(paths, out, cols=6, lod=0, width=1900, turn=28, pitch=26):
    """Many pieces, each as big as its square allows, left to right and top to bottom as listed."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    ph, d, right, upv = view(turn, pitch)
    mat = material()
    back = np.array([-d[0], -d[1], 0]) / math.cos(ph)
    rows = math.ceil(len(paths) / cols)
    for i, path in enumerate(paths):
        ls = read(path)
        name, a, f = ls[min(lod, len(ls) - 1)]
        P, rx, ry, w, h = box(a['POSITION'], right, upv)
        k = 0.86 / max(w, h)
        x, y = i % cols + 0.5, rows - 1 - i // cols + 0.5
        at = right * (x - k * float(rx.min() + rx.max()) / 2) + back * ((y - k * float(ry.min() + ry.max()) / 2) / math.sin(ph))
        stand(s, mat, name, a, f, at, k)
    shot(s, out, d, right * cols / 2 + upv * rows / 2, cols, rows, 0, width, rows / cols, 24)
