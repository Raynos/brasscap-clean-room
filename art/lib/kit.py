# The workbench every pack is made on. It runs inside Blender without a window
# (art/lib/run.py) for Blender's fast ray casting, and writes plain GLB files.
#
# Frame: x right, y up, z toward the front, metres, the foot of a piece at y = 0.
# A piece is built once for each level of detail (`k.lod`): 0 held against the
# eye, 1 across a porch, 2 down the street and in the shadow map. The builders
# here know the level: a board is chamfered and a little crooked at 0, a plain
# box at 1. A piece says itself what it leaves out at 2.
#
# There are no pictures. A face says what it is made of and its own paint, and
# `finish` works the rest into the corners: what light cannot reach, worn edges,
# dust from the ground up, rust, and faces nobody can ever see taken out.
import json
import math
import os
import random
import struct

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def srgb(h):
    """0xrrggbb as painted on a screen -> linear r, g, b."""
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def col(c):
    return srgb(c) if isinstance(c, int) else np.asarray(c, float)


def shade(c, k):
    return col(c) * k


def mix(a, b, t):
    a, b = col(a), col(b)
    return a + (b - a) * t


# the colours of the place: the same timber, iron and dust in every pack
PINE = 0xA87C50
RAW = 0x8E6844
OAK = 0x7A5230
DARK = 0x4F3826
GREY = 0x8C8172
SILVERED = 0x9C9384
IRON = 0x3A3735
STEEL = 0x77736C
RUST = 0x7A4226
BRASS = 0xB98A3A
ROPE = 0xB89B68
CANVAS = 0xC9BB98
BURLAP = 0xA98A5C
LEATHER = 0x6E4024
DUST = 0xA2663E
WORN = 0xCBAE84

V = np.array


def v3(*a):
    return np.array(a, float)


def norm(a):
    n = math.sqrt(float(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]))
    return a / n if n > 1e-12 else a * 0


def frame(a, b, up):
    """Of a member from a to b whose face looks `up`: along, across, out."""
    d = norm(b - a)
    u = np.asarray(up, float)
    u = u - d * np.dot(u, d)
    if np.dot(u, u) < 1e-6:
        u = v3(0, 0, 1) if abs(d[1]) > 0.9 else v3(0, 1, 0)
        u = u - d * np.dot(u, d)
    u = norm(u)
    return d, np.cross(u, d), u


class Part:
    """One solid: its corners are its own, and light rounds only the edges inside it."""

    __slots__ = ('v', 'f', 'mat', 'col', 'gloss', 'axis', 'limit', 'decal', 'glow', 'wear', 'dusty', 'keep', 'seed', 'vcol')

    def __init__(s, mat, c, gloss, axis, limit, seed):
        s.v = []
        s.f = []  # (corner ids, edge?, tones or None, colour or None)
        s.mat = mat
        s.col = col(c)
        s.gloss = gloss
        s.axis = axis
        s.limit = limit
        s.decal = False
        s.glow = 0.0
        s.wear = 1.0
        s.dusty = 1.0
        s.keep = False
        s.seed = seed
        s.vcol = None  # a colour a corner, in place of the part's own


def _hash(ix, iy, iz):
    n = (ix * 374761393 + iy * 668265263 + iz * 2147483647) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def noise(p, f):
    """Smooth value noise, 0..1, at points p (n x 3), f waves a metre (one number or three)."""
    q = p * np.asarray(f, float) + 137.31
    i = np.floor(q).astype(np.int64)
    t = q - i
    t = t * t * (3 - 2 * t)
    out = np.zeros(len(p))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2])
                out += w * _hash(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz)
    return out


class Kit:
    def __init__(k, lod=0, seed=1):
        k.lod = lod
        k.parts = []
        k.rnd = random.Random(seed)
        k.M = [np.eye(4)]
        k.mat = 'wood'
        # finish: how much of each
        k.ao = 0.9
        k.reach = 0.55  # how far a thing can stand off and still shade a corner, metres
        k.dust = 0.5
        k.dust_h = 0.35
        k.dust_top = 0.28
        k.wear = 1.0
        k.rust = 1.0
        k.ground = True  # it stands on something (its underside is not seen)
        k.dust_col = col(DUST)
        k.prints = []
        k.lamps = []
        k.lift = 0.0

    # ---------------------------------------------------------------- where
    def at(k, x=0, y=0, z=0, ry=0.0, rx=0.0, rz=0.0, s=1.0):
        """Use as `with k.at(...)`: what is built inside is moved there (turned about y, then x, then z)."""
        cy, sy, cx, sx, cz, sz = math.cos(ry), math.sin(ry), math.cos(rx), math.sin(rx), math.cos(rz), math.sin(rz)
        Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
        Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
        Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
        m = np.eye(4)
        m[:3, :3] = Ry @ Rx @ Rz * s
        m[:3, 3] = (x, y, z)
        kit = k

        class _At:
            def __enter__(self):
                kit.M.append(kit.M[-1] @ m)
                return kit

            def __exit__(self, *e):
                kit.M.pop()

        return _At()

    def P(k, p):
        m = k.M[-1]
        return m[:3, :3] @ np.asarray(p, float) + m[:3, 3]

    def D(k, d):
        return norm(k.M[-1][:3, :3] @ np.asarray(d, float))

    def r(k, a=0.0, b=1.0):
        return k.rnd.uniform(a, b)

    # ---------------------------------------------------------------- parts
    def part(k, mat=None, c=PINE, gloss=0.0, axis=None, limit=50.0):
        p = Part(mat or k.mat, c, gloss, None if axis is None else k.D(axis), limit, k.rnd.random())
        k.parts.append(p)
        return p

    def put(k, p, pts):
        """Corners of a part, in the current frame. Returns the id of the first."""
        n = len(p.v)
        for q in pts:
            p.v.append(k.P(q))
        return n

    def mesh(k, pts, faces, mat=None, c=PINE, gloss=0.0, axis=None, limit=50.0, edges=(), tones=None, cols=None):
        """Any solid: points and faces (counter-clockwise from outside)."""
        p = k.part(mat, c, gloss, axis, limit)
        k.put(p, pts)
        es = set(edges)
        for i, f in enumerate(faces):
            p.f.append((tuple(f), i in es, None if tones is None else tones[i], None if cols is None else cols[i]))
        return p

    # ---------------------------------------------------------------- timber
    def tint(k, c, amount=0.12):
        """No two boards off one log: a tone, and a lean to grey or to red."""
        c = col(c) * (1 + k.r(-amount, amount))
        t = k.r()
        if t > 0.86:
            c = mix(c, SILVERED, 0.35)
        elif t < 0.12:
            c = c * 0.76
        return mix(c, 0x9A5A34 if k.r() > 0.5 else 0x8A8070, k.r(0, 0.14))

    def board(k, a, b, w, t, up=(0, 1, 0), c=PINE, seg=None, ch=None, two=False, rough=1.0, ends=3, tint=0.12, mat=None, gloss=0.0, bow=0.0, endch=False, taper=1.0):
        """A sawn board from a to b, `w` wide and `t` thick, its good face looking `up`.

        two: both faces are seen (chamfers on all four edges). ends: 1 the end at a, 2 at b, 3 both.
        """
        a, b = np.asarray(a, float), np.asarray(b, float)
        L = float(np.linalg.norm(b - a))
        if L < 1e-5:
            return None
        d, s, u = frame(a, b, up)
        c = k.tint(c, tint) if tint else col(c)
        p = k.part(mat, c, gloss, d, 50.0)
        if k.lod >= 1:
            hw, ht = w / 2, t / 2
            pts = []
            for q, e in ((a, 1.0), (b, taper)):
                for x, y in ((-hw, ht), (hw, ht), (hw, -ht), (-hw, -ht)):
                    pts.append(q + s * x * e + u * y)
            k.put(p, pts)
            for i in range(4):
                j = (i + 1) % 4
                p.f.append(((i, i + 4, j + 4, j), False, None, None))
            k._ends(p, [0, 1, 2, 3], [4, 5, 6, 7], ends)
            return p
        ch = ch if ch is not None else min(w * 0.12, t * 0.28, 0.011)
        n = seg if seg else max(1, min(4, int(round(L / 0.42))))
        hw, ht = w / 2, t / 2
        sec = [(-hw + ch, ht), (hw - ch, ht), (hw, ht - ch)]
        if two:
            sec += [(hw, -ht + ch), (hw - ch, -ht), (-hw + ch, -ht), (-hw, -ht + ch)]
        else:
            sec += [(hw, -ht), (-hw, -ht)]
        sec += [(-hw, ht - ch)]
        isedge = {1, 3, 5, 7} if two else {1, 5}
        m = len(sec)
        jig = min(0.004, w * 0.03) * rough
        twist = k.r(-1, 1) * 0.02 * rough
        rings = []
        where = [i / n for i in range(n + 1)]
        if endch:
            e = min(ch / L, 0.2)
            where = [0.0, e] + [x for x in where[1:-1]] + [1 - e, 1.0]
        for i, q in enumerate(where):
            last = endch and (i == 0 or i == len(where) - 1)
            o = a + (b - a) * q + u * (bow * 4 * q * (1 - q) + k.r(-1, 1) * jig * 0.5)
            wob = [k.r(-jig, jig), k.r(-jig, jig)]
            tw = twist * (q - 0.5)
            sc = (1 + (taper - 1) * q)
            ring = []
            for x, y in sec:
                xx = x * sc + (wob[0] if x < 0 else wob[1])
                yy = y
                if last:
                    xx -= math.copysign(ch, x) * 0.8
                    yy = y - ch * 0.8 if y > 0 else (y + ch * 0.8 if two else y)
                ring.append(o + s * (xx - yy * tw) + u * (yy + xx * tw))
            rings.append(ring)
        # a bite out of an edge here and there
        if rough > 0 and n >= 2 and k.r() < 0.3 * rough:
            i = k.rnd.randrange(1, len(rings) - 1)
            j = k.rnd.choice([0, 1])
            for jj in ((0, m - 1) if j == 0 else (1, 2)):
                rings[i][jj] = rings[i][jj] - u * min(t * 0.3, 0.009) + s * (0.007 if j == 0 else -0.007)
        for ring in rings:
            k.put(p, ring)
        for i in range(len(rings) - 1):
            endring = endch and (i == 0 or i == len(rings) - 2)
            for j in range(m):
                q = (j + 1) % m
                p.f.append(((i * m + j, (i + 1) * m + j, (i + 1) * m + q, i * m + q), j in isedge or endring, None, None))
        k._ends(p, list(range(m)), [(len(rings) - 1) * m + i for i in range(m)], ends)
        return p

    def _ends(k, p, first, last, ends):
        eg = mix(p.col * 1.06, 0xC9A878, 0.22) if p.mat == 'wood' else p.col
        if ends & 1:
            p.f.append((tuple(first), False, None, eg))
        if ends & 2:
            p.f.append((tuple(reversed(last)), False, None, eg))

    def nail(k, at, n, r=0.007, streak=0.0, base=None, down=(0, -1, 0), h=0.0035):
        """An iron nail head on a face (a bolt's, when it is large and stands `h` proud), and the rust it has wept down the board (level 0 only)."""
        if k.lod:
            return
        at, n = np.asarray(at, float), norm(np.asarray(n, float))
        t = np.cross(n, v3(0.31, 0.77, 0.55))
        t = norm(t)
        q = np.cross(n, t)
        r *= k.r(0.8, 1.2)
        p = k.part('iron', 0x35302C, 0.35, None, 80)
        p.decal = True
        o = at + n * h
        pts = [o + (t * math.cos(i * math.pi / 2.5) + q * math.sin(i * math.pi / 2.5)) * r - n * (h - 0.0015) for i in range(5)] + [o]
        k.put(p, pts)
        for i in range(5):
            p.f.append(((i, (i + 1) % 5, 5), False, None, None))
        if streak and base is not None and k.r() > 0.35:
            dn = np.asarray(down, float)
            dn = norm(dn - n * np.dot(dn, n))
            w = np.cross(dn, n)
            L = streak * k.r(0.5, 1.2)
            s = k.part('wood', base, 0.0, None)
            s.decal = True
            s.wear = 0
            e = at + n * 0.0016
            k.put(s, [e - w * r * 0.9, e + w * r * 0.9, e + dn * L + w * r * 0.5, e + dn * L - w * r * 0.5])
            s.f.append(((0, 3, 2, 1), False, (0.66, 0.98, 0.98, 0.66), None))

    def split(k, at, d, n, L=0.12, w=0.006, base=PINE):
        """A crack in from the end of a board: at `at`, running along d on the face n (level 0 only)."""
        if k.lod:
            return
        at, d, n = np.asarray(at, float), norm(np.asarray(d, float)), norm(np.asarray(n, float))
        s = np.cross(n, d)
        p = k.part('wood', shade(base, 0.24), 0.0, d)
        p.decal = True
        p.wear = 0
        o = at + n * 0.0018
        k.put(p, [o - s * w / 2, o + s * w / 2, o + d * L * 0.55 + s * (w * 0.7), o + d * L + s * w * k.r(-1, 1), o + d * L * 0.5 + s * w * 0.1])
        p.f.append(((0, 1, 2, 4), False, None, None))
        p.f.append(((4, 2, 3), False, (1.0, 1.0, 2.6), None))

    # ---------------------------------------------------------------- turned and round
    def lathe(k, prof, sides=16, mat=None, c=IRON, gloss=0.0, limit=48.0, cap0=False, cap1=False, phase=0.0, cols=None, tone=None, arc=1.0, axis=(0, 1, 0), glosses=None):
        """A turned shape about y: `prof` is (radius, height) from the foot up (outside surface)."""
        p = k.part(mat, c, gloss, axis, limit)
        n = max(3, sides)
        full = arc >= 0.999
        m = n if full else n + 1
        for r_, y in prof:
            k.put(p, [(math.cos((i + phase) / n * math.tau * arc) * r_, y, math.sin((i + phase) / n * math.tau * arc) * r_) for i in range(m)])
        for j in range(len(prof) - 1):
            cc = None if cols is None else col(cols[j])
            tt = None if tone is None else tone[j]
            for i in range(n):
                q = (i + 1) % m
                a, b = j * m + i, j * m + q
                f = []
                if prof[j][0] > 1e-6:
                    f = [a, a + m, b + m, b] if prof[j + 1][0] > 1e-6 else [a, a + m, b]
                else:
                    f = [a, a + m, b + m]
                p.f.append((tuple(f), False, None if tt is None else tuple(tt[0] if x < (j + 1) * m else tt[1] for x in f), cc))
        if cap0:
            p.f.append((tuple(range(m)), False, None, None if cols is None else col(cols[0])))
        if cap1:
            p.f.append((tuple(reversed([(len(prof) - 1) * m + i for i in range(m)])), False, None, None if cols is None else col(cols[-1])))
        return p

    def rod(k, a, b, r0, r1=None, sides=6, mat='iron', c=IRON, gloss=0.35, ends=3, limit=65.0):
        a, b = np.asarray(a, float), np.asarray(b, float)
        return k.tube([a, b], r0, r1, sides, mat, c, gloss, ends, limit)

    def tube(k, path, r0, r1=None, sides=6, mat='rope', c=ROPE, gloss=0.0, ends=3, limit=65.0, tones=None, closed=False):
        """A round bar, wire or rope along a path of points."""
        path = [np.asarray(q, float) for q in path]
        r1 = r0 if r1 is None else r1
        n = len(path)
        if r0 < 0.02:
            limit = max(limit, 360 / sides + 6)  # thin and round: light goes round it however few its sides
        p = k.part(mat, c, gloss, path[-1] - path[0] if not closed else None, limit)
        prev = None
        for i, q in enumerate(path):
            if closed:
                d = norm(path[(i + 1) % n] - path[i - 1])
            else:
                d = norm(path[min(i + 1, n - 1)] - path[max(i - 1, 0)])
            if prev is None:
                s = np.cross(d, v3(0, 1, 0) if abs(d[1]) < 0.9 else v3(1, 0, 0))
            else:
                s = prev - d * np.dot(prev, d)
            s = norm(s)
            prev = s
            t = np.cross(d, s)
            r_ = r0 + (r1 - r0) * i / max(1, n - 1)
            k.put(p, [q + (s * math.cos(j / sides * math.tau) + t * math.sin(j / sides * math.tau)) * r_ for j in range(sides)])
        for i in range(n if closed else n - 1):
            for j in range(sides):
                q = (j + 1) % sides
                a0, b0 = i * sides, ((i + 1) % n) * sides
                # (by corner and on the slant, as strands lie: a tone a face shared no corner with the next)
                e = (i + 1) % n
                lay = None if tones is None else tuple(tones[(g + h) % len(tones)] for g, h in ((i, j), (i, q), (e, q), (e, j)))
                p.f.append(((a0 + j, a0 + q, b0 + q, b0 + j), False, lay, None))
        if not closed:
            if ends & 1:
                p.f.append((tuple(reversed(range(sides))), False, None, None))
            if ends & 2:
                p.f.append((tuple((n - 1) * sides + j for j in range(sides)), False, None, None))
        return p

    def ropeline(k, path, r=0.012, c=ROPE, sides=None):
        """A laid rope: its strands read as slanting light and dark."""
        if k.lod >= 2 and r < 0.015:
            return None
        return k.tube(path, r, None, sides or (6 if k.lod == 0 else 4), 'rope', c, 0.0, 3, 80, tones=(1.12, 0.74) if k.lod == 0 else None)

    def box(k, x, y, z, w, h, d, c=PINE, mat=None, gloss=0.0, ch=0.0, axis=None, limit=50.0, tint=0.0):
        """A plain or chamfered block, centred."""
        c = k.tint(c, tint) if tint else c
        L = max(w, h, d)
        ax = axis or ((1, 0, 0) if L == w else (0, 1, 0) if L == h else (0, 0, 1))
        p = k.part(mat, c, gloss, ax, limit)
        X, Y, Z = w / 2, h / 2, d / 2
        if ch <= 0 or k.lod:
            k.put(p, [(x + (X if i & 1 else -X), y + (Y if i & 2 else -Y), z + (Z if i & 4 else -Z)) for i in range(8)])
            for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (2, 6, 7, 3), (0, 1, 5, 4)):
                p.f.append((f, False, None, None))
            return p
        # each corner is three points, one on each face
        ids = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    n = k.put(p, [(x + sx * X, y + sy * (Y - ch), z + sz * (Z - ch)), (x + sx * (X - ch), y + sy * Y, z + sz * (Z - ch)), (x + sx * (X - ch), y + sy * (Y - ch), z + sz * Z)])
                    ids[(sx, sy, sz)] = n
        g = lambda a, q: ids[a] + q

        def add(f, want, edge):
            vs = [p.v[i] for i in f]
            n = np.cross(vs[1] - vs[0], vs[2] - vs[0])
            if np.dot(n, k.D(want)) < 0:
                f = f[::-1]
            p.f.append((tuple(f), edge, None, None))

        for s in (-1, 1):
            add([g((s, -1, -1), 0), g((s, 1, -1), 0), g((s, 1, 1), 0), g((s, -1, 1), 0)], (s, 0, 0), False)
            add([g((-1, s, -1), 1), g((1, s, -1), 1), g((1, s, 1), 1), g((-1, s, 1), 1)], (0, s, 0), False)
            add([g((-1, -1, s), 2), g((1, -1, s), 2), g((1, 1, s), 2), g((-1, 1, s), 2)], (0, 0, s), False)
            for q in (-1, 1):
                add([g((s, q, -1), 0), g((s, q, 1), 0), g((s, q, 1), 1), g((s, q, -1), 1)], (s, q, 0), True)
                add([g((s, -1, q), 0), g((s, 1, q), 0), g((s, 1, q), 2), g((s, -1, q), 2)], (s, 0, q), True)
                add([g((-1, s, q), 1), g((1, s, q), 1), g((1, s, q), 2), g((-1, s, q), 2)], (0, s, q), True)
                for e in (-1, 1):
                    add([g((s, q, e), 0), g((s, q, e), 1), g((s, q, e), 2)], (s, q, e), True)
        return p

    def plate(k, at, n, along, L, w, t=0.004, c=IRON, bolts=0, gloss=0.35, bolt_r=0.009):
        """A flat iron strap lying on a face: centre, the way it faces, the way it runs."""
        at, n, d = np.asarray(at, float), norm(np.asarray(n, float)), norm(np.asarray(along, float))
        a, b = at - d * L / 2 + n * t / 2, at + d * L / 2 + n * t / 2
        if k.lod >= 2:
            p = k.part('iron', c, gloss, None)
            s = np.cross(n, d)
            k.put(p, [a - s * w / 2 + n * t, a + s * w / 2 + n * t, b + s * w / 2 + n * t, b - s * w / 2 + n * t])
            p.f.append(((0, 1, 2, 3), False, None, None))
            return p
        p = k.board(a, b, w, t, n, c, seg=1, ch=min(0.0015, t * 0.4), rough=0, tint=0.06, mat='iron', gloss=gloss)
        for i in range(bolts):
            q = at + d * L * ((i + 0.5) / bolts - 0.5) + n * t
            k.nail(q, n, bolt_r)
        return p

    # ---------------------------------------------------------------- cloth
    def sheet(k, rows, mat='cloth', c=CANVAS, gloss=0.0, closed=False, both=True, limit=75.0, cols=None, axis=None, th=0.0):
        """A skin through rows of points; `both` gives it a back."""
        n = len(rows[0])
        for side in ((1, -1) if both else (1,)):
            p = k.part(mat, c, gloss, axis, limit)
            for r_ in rows:
                k.put(p, r_)
            for j in range(len(rows) - 1):
                for i in range(n if closed else n - 1):
                    q = (i + 1) % n
                    f = (j * n + i, j * n + q, (j + 1) * n + q, (j + 1) * n + i)
                    p.f.append((f if side > 0 else f[::-1], False, None, None if cols is None else col(cols[j][i])))
            if side < 0 and not th:
                p.keep = True
        return p

    def print_(k, name, at, n=(0, 0, 1), up=(0, 1, 0), w=0.4, h=None, tone=0.8):
        """Something lettered on it (src/world/props/bills.ts), its middle a hair off the face it is on."""
        if k.lod:
            return
        n = k.D(n)
        x = norm(np.cross(k.D(up), n))
        y = np.cross(n, x)
        d = dict(n=name, p=[round(float(q), 4) for q in k.P(at) + n * 0.003], x=[round(float(q), 4) for q in x], y=[round(float(q), 4) for q in y], w=round(w, 4), tone=tone)
        if h:
            d['h'] = round(h, 4)
        k.prints.append(d)

    # ---------------------------------------------------------------- finish
    def solid(k, ground=None):
        """All faces as arrays, hidden ones left out, corners lit and dirtied. Returns the level's arrays."""
        ground = k.ground if ground is None else ground
        P, F, meta, own = [], [], [], []
        for pi, p in enumerate(k.parts):
            o = len(P)
            P.extend(p.v)
            own.extend(p.vcol if p.vcol else [None] * len(p.v))
            for f in p.f:
                F.append(tuple(o + i for i in f[0]))
                meta.append((pi, f[1], f[2], f[3]))
        P = np.array(P)
        # what casts shade: everything but the paint-thin things, and the ground it stands on
        bf = [f for f, m in zip(F, meta) if not k.parts[m[0]].decal]
        verts = [Vector(q) for q in P]
        if ground:
            n = len(verts)
            g = 6.0
            y = k.lift - 0.0005
            verts += [Vector((-g, y, -g)), Vector((g, y, -g)), Vector((g, y, g)), Vector((-g, y, g))]
            bf = bf + [(n, n + 1, n + 2, n + 3)]
        tree = BVHTree.FromPolygons(verts, bf, epsilon=0.0)

        N, A = [], []
        for f in F:
            n = np.zeros(3)
            c0 = P[f[0]]
            for i in range(1, len(f) - 1):
                n = n + np.cross(P[f[i]] - c0, P[f[i + 1]] - c0)
            a = float(np.linalg.norm(n))
            N.append(n / a if a > 1e-14 else v3(0, 1, 0))
            A.append(a / 2)
        N = np.array(N)
        A = np.array(A)
        # how far out of flat each face is: a folded one stands that much over its own middle
        fold = [float(np.abs((P[list(f)] - P[list(f)].mean(0)) @ N[i]).max()) for i, f in enumerate(F)]

        # rays: a fixed even dome of directions, turned to each face
        def dome(m):
            out = []
            for i in range(m):
                u = (i + 0.5) / m
                r_ = math.sqrt(u)
                t = i * 2.399963
                out.append((r_ * math.cos(t), r_ * math.sin(t), math.sqrt(1 - u)))
            return np.array(out)

        D24, D40 = dome(20), dome(40)

        def basis(n):
            t = np.cross(n, v3(0, 1, 0) if abs(n[1]) < 0.9 else v3(1, 0, 0))
            t = norm(t)
            return t, np.cross(n, t)

        def open_(o, n, dirs, far):
            """How much of the dome over o is open, a near thing shading more than a far one."""
            t, b = basis(n)
            W = dirs[:, 0:1] * t + dirs[:, 1:2] * b + dirs[:, 2:3] * n
            s = 0.0
            oo = Vector(o)
            for w in W:
                h = tree.ray_cast(oo, Vector(w), far)
                if h[0] is None:
                    s += 1
                else:
                    s += (h[3] / far) ** 0.8
            return s / len(W)

        seen = []
        for i, f in enumerate(F):
            p = k.parts[meta[i][0]]
            if A[i] < 1e-10:
                seen.append(False)
                continue
            if p.decal or p.keep or p.glow:
                seen.append(True)
                continue
            q = P[list(f)]
            c = q.mean(0)
            t, b = basis(N[i])
            W = D24[:, 0:1] * t + D24[:, 1:2] * b + D24[:, 2:3] * N[i]
            out = 0
            for s in [c] + [c + (x - c) * 0.8 for x in q]:
                oo = Vector(s + N[i] * (0.0012 + fold[i] * 1.05))
                for w in W:
                    if tree.ray_cast(oo, Vector(w), 30)[0] is None:
                        out += 1
                if out > 1:
                    break
            seen.append(out > 1)

        # faces round each corner, for rounding
        around = {}
        for i, f in enumerate(F):
            if seen[i]:
                for q in f:
                    around.setdefault(q, []).append(i)
        cp, cn, cc, cg, cm, cax, cedge, ctone, cw, cd, cglow, cseed, tris = [], [], [], [], [], [], [], [], [], [], [], [], []
        ca, cq = [], []
        ao_seen = {}
        for i, f in enumerate(F):
            if not seen[i]:
                continue
            pi, edge, tones, fc = meta[i]
            p = k.parts[pi]
            lim = math.cos(math.radians(p.limit))
            ctr = P[list(f)].mean(0)
            base = len(cp)
            for j, q in enumerate(f):
                n = np.zeros(3)
                for g in around[q]:
                    if np.dot(N[g], N[i]) >= lim - 1e-6:
                        n = n + N[g] * A[g] * (0.001 if meta[g][1] else 1.0)
                n = norm(n)
                if np.dot(n, n) < 0.5:
                    n = N[i]
                key = (q, round(N[i][0], 1), round(N[i][1], 1), round(N[i][2], 1), p.decal)
                a = ao_seen.get(key)
                if a is None:
                    # what a corner says is spread over its whole face, so it speaks for a patch of
                    # it and not for the crack it stands in (the more so the fewer corners there are)
                    dd = ctr - P[q]
                    near = min(0.12, 0.012 / (np.linalg.norm(dd) + 1e-6))
                    a = 0.0
                    for pull, wt in (((near, 0.45), (0.4, 0.55)) if k.lod == 0 else ((0.3, 0.5), (0.7, 0.5))):
                        a += wt * open_(P[q] + dd * pull + N[i] * (0.002 + fold[i] * 1.05), N[i], D24, k.reach)
                    ao_seen[key] = a
                cq.append(q)
                cp.append(P[q])
                cn.append(n)
                ca.append(a)
                cc.append(own[q] if own[q] is not None else p.col if fc is None else fc)
                cg.append(p.gloss)
                cm.append(p.mat)
                cax.append(p.axis if p.axis is not None else np.zeros(3))
                cedge.append(1.0 if edge else 0.0)
                ctone.append(1.0 if tones is None else tones[j])
                cw.append(p.wear)
                cd.append(p.dusty)
                cglow.append(p.glow)
                cseed.append(p.seed)
            m = len(f)
            if m == 4:
                q = P[list(f)]
                # the diagonal that folds the face least, or the shorter
                if np.linalg.norm(q[0] - q[2]) <= np.linalg.norm(q[1] - q[3]) + 1e-6:
                    tris += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
                else:
                    tris += [(base, base + 1, base + 3), (base + 1, base + 2, base + 3)]
            else:
                for j in range(1, m - 1):
                    tris.append((base, base + j, base + j + 1))
        cp, cn, cc = np.array(cp), np.array(cn), np.array(cc)
        ca, cg, cedge, ctone, cw, cd, cglow, cseed = map(np.array, (ca, cg, cedge, ctone, cw, cd, cglow, cseed))
        # A corner that light goes smoothly round has one shade, not one a face: the faces of a sack or a
        # rope each said their own, a hair apart, and every such corner was sent once for each of them.
        _, smooth = np.unique(np.concatenate([np.array(cq)[:, None], np.round(cn * 100)], 1).astype(np.int64), axis=0, return_inverse=True)
        smooth = np.asarray(smooth).reshape(-1)
        ca = (np.bincount(smooth, ca) / np.bincount(smooth))[smooth]
        cax = np.array(cax)
        mat = np.array(cm)
        lit = cglow > 0
        # still water shows the sky, whatever stands over its edge
        ca = np.where(mat == 'water', np.maximum(ca, 0.8), ca)
        # paint, blotched
        off = np.stack([cseed * 31, cseed * 17, cseed * 47], 1)
        n1 = noise(cp + off, 3.1)
        n2 = noise(cp + off, 11.0)
        c = cc * (0.9 + 0.13 * n1 + 0.07 * n2)[:, None]
        wood, iron = mat == 'wood', mat == 'iron'
        # worn arrises: pale on timber, bright on iron
        w = cedge * cw * k.wear * np.clip(0.35 + 1.0 * n2, 0, 1)
        c = np.where(wood[:, None], c + (mix(0, WORN, 1) * 0.92 + c * 0.35 - c) * (w * 0.62)[:, None], c)
        c = np.where(iron[:, None], c + (col(STEEL) - c) * (w * 0.7)[:, None], c)
        cg = np.where(iron, np.clip(cg + w * 0.25, 0, 1), cg)
        # rust where iron is sheltered or low, in patches
        ru = np.where(iron, np.clip(noise(cp + off, 7.0) * 1.7 - 0.62 + (1 - ca) * 0.35, 0, 0.85) * k.rust, 0)
        c = c + (col(RUST) * (0.7 + 0.5 * n2)[:, None] - c) * ru[:, None]
        cg = cg * (1 - ru * 0.8)
        # dust: thrown up from the road, and settled on what looks at the sky
        up = np.clip(cn[:, 1], 0, 1)
        h = np.clip(1 - (cp[:, 1] - k.lift) / max(k.dust_h, 1e-3), 0, 1)
        n3 = noise(cp, 5.0)
        du = np.clip((h ** 1.4) * k.dust * (0.55 + 0.8 * n3) + up ** 2 * k.dust_top * (0.3 + 1.1 * n3) * (0.5 + 0.5 * ca), 0, 0.82) * cd
        dc = k.dust_col * (0.82 + 0.3 * n2)[:, None]
        c = c + (dc - c) * du[:, None]
        cg = cg * (1 - du)
        # what light does not reach, a little warm in the depth of it
        k_ = 1 - k.ao * (1 - np.clip(ca * 1.12, 0, 1))
        aoc = np.stack([k_ ** 0.94, k_, k_ ** 1.05], 1)
        c = c * aoc * ctone[:, None]
        c = np.where(lit[:, None], cc * ctone[:, None], np.clip(c, 0.002, 1))
        grain = np.zeros((len(cp), 4))
        hasax = np.abs(cax).sum(1) > 0
        grain[:, :3] = np.where((wood & hasax)[:, None], cax, 0)
        grain[:, 3] = np.where(wood & hasax, 1.0, np.where(mat == 'stone', -1.0, 0.0))
        rgba = np.concatenate([c, np.where(lit, 0, cg)[:, None]], 1)
        # the same corner once
        key = np.concatenate([np.round(cp * 20000), np.round(cn * 100), np.round(np.sqrt(np.clip(rgba, 0, 9)) * 200), np.round(grain * 60)], 1).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = np.asarray(inv).reshape(-1)
        idx = inv[np.array(tris, int)]
        ok = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])
        return dict(pos=cp[first], nrm=cn[first], col=rgba[first], grain=grain[first], idx=idx[ok])


def write_glb(path, levels, extras=None):
    """Levels of one piece as a plain GLB: a node a level, vertex colours, no picture."""
    blob, views, acc, meshes, nodes = b'', [], [], [], []

    def add(arr, target, ctype, kind):
        nonlocal blob
        raw = arr.tobytes()
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), target=target))
        blob += raw + b'\0' * (-len(raw) % 4)
        a = dict(bufferView=len(views) - 1, componentType=ctype, count=len(arr), type=kind)
        if kind == 'VEC3' and target == 34962:
            a['min'] = [float(x) for x in arr.min(0)]
            a['max'] = [float(x) for x in arr.max(0)]
        acc.append(a)
        return len(acc) - 1

    for name, l in levels:
        at = dict(
            POSITION=add(l['pos'].astype('<f4'), 34962, 5126, 'VEC3'),
            NORMAL=add(l['nrm'].astype('<f4'), 34962, 5126, 'VEC3'),
            COLOR_0=add(l['col'].astype('<f4'), 34962, 5126, 'VEC4'),
            _GRAIN=add(l['grain'].astype('<f4'), 34962, 5126, 'VEC4'),
        )
        ix = add(l['idx'].reshape(-1).astype('<u4'), 34963, 5125, 'SCALAR')
        meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=ix)]))
        nodes.append(dict(name=name, mesh=len(meshes) - 1))
    doc = dict(asset=dict(version='2.0', generator='brasscap art kit'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    if extras:
        doc['extras'] = extras
    js = json.dumps(doc).encode()
    js += b' ' * (-len(js) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<I4s', len(js), b'JSON') + js)
        f.write(struct.pack('<I4s', len(blob), b'BIN\0') + blob)


# ------------------------------------------------------------------ the pack
PIECES = {}


def piece(name, **o):
    """Mark a function as the maker of a piece: `@piece('crate', lods=3)`, then `def crate(k): ...`."""

    def on(fn):
        PIECES[name] = (fn, o)
        return fn

    return on


def build(name, out):
    fn, o = PIECES[name]
    levels, info = [], []
    ex = {}
    for lod in range(o.get('lods', 3)):
        k = Kit(lod, o.get('seed', sum(map(ord, name))))
        fn(k)
        l = k.solid()
        levels.append((f'{name}.L{lod}', l))
        info.append(len(l['idx']))
        if lod == 0:
            ex = dict(prints=k.prints, lamps=k.lamps)
    write_glb(os.path.join(out, name + '.glb'), levels, ex)
    a = levels[0][1]['pos']
    print('%-18s tris %-20s verts %-6d size %s foot %.3f' % (name, '/'.join(map(str, info)), len(a), ' x '.join('%.2f' % x for x in (a.max(0) - a.min(0))), a.min(0)[1]))
