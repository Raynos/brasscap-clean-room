# Tack and feed: what hangs and lies about the Reed livery, the Lazy K and the camps' picket lines. After
# docs/v3/art/packs/c11-livery.jpg. The saddle ON a horse is the mare's own (src/chars/mareMesh.ts): this one is
# the same saddle put up on a rail, in the same leather, blanket and brass.
import math

import numpy as np

from kit import *
from shapes import *

HIDE = 0x74492C
WELT = 0xA8703F
DARKH = 0x3A2417
INDIGO = 0x394459
RED = 0x8B302B
TAN = 0xB38047
CONCHO = 0xD69E54
HAY = 0xB59B62
STALK = 0xD8C288
FIR = 0x7E5838


# ----------------------------------------------------------------- the saddle
def lie(y):
    """How far out from the rail a thing lies at height y (the rail's middle is 0): the fall of blanket and skirts."""
    return float(np.interp(y, [-0.9, -0.6, -0.3, -0.15, -0.05, 0.03, 0.075], [0.28, 0.272, 0.25, 0.225, 0.185, 0.125, 0.07]))


def flap(k, pts, off, t, c, rim=WELT, rings=(0.9, 0.5)):
    """A shaped piece of thick leather on each side, its cut edge pale: the outline is (z, y), counter-clockwise."""
    n = len(pts)
    cz, cy = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    scales = [1.0, 1.0] + (list(rings) if k.lod == 0 else [])
    for s in (-1, 1):
        v = []
        for i, q in enumerate(scales):
            v += [(s * (lie(cy + (y - cy) * q) + off + (0 if i == 0 else t)), cy + (y - cy) * q, cz + (z - cz) * q) for z, y in pts]
        v.append((s * (lie(cy) + off + t), cy, cz))
        fs, cs = [], []
        for r_ in range(len(scales) - 1):
            for i in range(n):
                j = (i + 1) % n
                fs.append((r_ * n + i, r_ * n + j, (r_ + 1) * n + j, (r_ + 1) * n + i))
                cs.append(col(rim) if r_ == 0 else col(shade(c, 1.12)) if r_ == 1 else col(c))
        o = (len(scales) - 1) * n
        for i in range(n):
            fs.append((o + i, o + (i + 1) % n, len(v) - 1))
            cs.append(col(c))
        k.mesh(v, fs if s < 0 else [f[::-1] for f in fs], 'leather', c, 0.28, limit=40, cols=cs)


def blanket(k):
    L0 = k.lod == 0
    zs = [0.375, 0.33, 0.285, 0.268, -0.268, -0.285, -0.33, -0.375] if L0 else [0.375, 0.33, 0.27, -0.27, -0.33, -0.375]
    ys = [-0.375, -0.335, -0.292, -0.275, -0.15, -0.03, 0.045] if L0 else [-0.375, -0.33, -0.28, -0.05, 0.05]
    rows = []
    for z in zs:
        left = [(-lie(y) - 0.004 - (0.012 * math.sin(z * 21 + y * 5) if y < -0.2 and L0 else 0), y, z) for y in ys]
        rows.append(left + [(0, 0.086, z)] + [(-x, y, q) for x, y, q in left[::-1]])
    n, m = len(rows[0]), len(zs)

    def dye(j, i):
        a, b = min(j, m - 2 - j), min(i, n - 2 - i)  # bands in from the edge, both ways
        band = min(a, b)
        if not L0:
            return RED if band == 1 else INDIGO
        return (INDIGO, RED, TAN)[band] if band < 3 else INDIGO

    k.sheet(rows, 'cloth', INDIGO, cols=[[dye(j, i) for i in range(n - 1)] for j in range(m - 1)], limit=60)


def stirrup(k, s, x, z, y):
    """A brass-bound bow, wide where the boot goes, on the end of its leather."""
    k.board((x, y + 0.13, z), (x, y - 0.015, z), 0.058, 0.014, (s, 0, 0), shade(HIDE, 0.85), seg=1, ends=0, ch=0.003 if k.lod == 0 else None, two=True, mat='leather', gloss=0.25, tint=0, rough=0)
    pts = [(-0.032, 0.0), (-0.056, -0.055), (-0.076, -0.135), (-0.07, -0.182), (0.07, -0.182), (0.076, -0.135), (0.056, -0.055), (0.032, 0.0)]
    if k.lod:
        pts = [pts[0], pts[2], pts[3], pts[4], pts[5], pts[7]]
    n, w = len(pts), 0.026
    v = []
    for q, r_ in ((-w, 1.0), (w, 1.0), (w, 0.8), (-w, 0.8)):
        v += [(x + q, y - 0.09 + (b + 0.09) * r_, z + a * r_) for a, b in pts]
    fs = []
    for g in range(4):
        h = (g + 1) % 4
        for i in range(n):
            j = (i + 1) % n
            fs.append((g * n + i, h * n + i, h * n + j, g * n + j))
    k.mesh(v, fs, 'brass', shade(CONCHO, 0.62), 0.4, limit=42)


@piece('saddle', seed=71)
def saddle(k):
    """A stock saddle over a striped blanket, thrown across a rail that runs along z. The rail's middle is at the
    origin, the horn at +z. It hangs 0.9 m below."""
    k.ground = None
    k.dust = 0.2
    L0, L2 = k.lod == 0, k.lod == 2
    if L2:
        k.mesh([(-0.255, -0.37, 0.37), (-0.07, 0.07, 0.37), (0.07, 0.07, 0.37), (0.255, -0.37, 0.37),
                (-0.255, -0.37, -0.37), (-0.07, 0.07, -0.37), (0.07, 0.07, -0.37), (0.255, -0.37, -0.37)],
               [(0, 1, 5, 4), (3, 7, 6, 2), (1, 2, 6, 5)], 'cloth', mix(INDIGO, RED, 0.3))
        k.mesh([(-0.27, -0.26, 0.29), (-0.13, 0.1, 0.29), (0.13, 0.1, 0.29), (0.27, -0.26, 0.29),
                (-0.27, -0.26, -0.33), (-0.13, 0.1, -0.33), (0.13, 0.1, -0.33), (0.27, -0.26, -0.33)],
               [(0, 1, 5, 4), (3, 7, 6, 2), (1, 2, 6, 5), (0, 3, 2, 1), (4, 5, 6, 7)], 'leather', HIDE, 0.25)
        k.box(0, 0.16, -0.26, 0.34, 0.2, 0.06, shade(HIDE, 1.05), 'leather', 0.25)
        k.box(0, 0.16, 0.18, 0.25, 0.17, 0.13, HIDE, 'leather', 0.25)
        k.box(0, 0.28, 0.225, 0.07, 0.09, 0.07, DARKH, 'leather', 0.3)
        for s in (-1, 1):
            k.box(s * 0.31, -0.36, 0.025, 0.02, 0.52, 0.18, shade(HIDE, 0.85), 'leather', 0.2)
            k.box(s * 0.31, -0.79, 0.025, 0.05, 0.17, 0.13, shade(CONCHO, 0.5), 'brass', 0.3)
        return
    blanket(k)
    # two skirts and the two jockeys over them
    skirt = [(-0.27, -0.27), (0.12, -0.262), (0.225, -0.235), (0.29, -0.17), (0.31, -0.07), (0.28, 0.03), (0.0, 0.055), (-0.3, 0.045), (-0.35, -0.05), (-0.352, -0.17), (-0.32, -0.24)]
    flap(k, skirt, 0.022, 0.01, HIDE)
    front = [(0.05, -0.105), (0.17, -0.14), (0.25, -0.11), (0.283, -0.02), (0.24, 0.055), (0.03, 0.06)]
    rear = [(-0.29, -0.11), (-0.17, -0.138), (-0.05, -0.105), (-0.01, 0.055), (-0.28, 0.06), (-0.33, -0.03)]
    if L0:
        flap(k, front, 0.036, 0.009, shade(HIDE, 1.08), rings=(0.86,))
        flap(k, rear, 0.036, 0.009, shade(HIDE, 1.04), rings=(0.86,))
    # the fender, its leather and the stirrup
    fender = [(-0.02, -0.63), (0.07, -0.63), (0.118, -0.5), (0.128, -0.36), (0.105, -0.2), (0.075, -0.07), (-0.04, -0.07), (-0.075, -0.2), (-0.092, -0.36), (-0.072, -0.5)]
    flap(k, fender if L0 else fender[::2], 0.05, 0.01, shade(HIDE, 0.94))
    for s in (-1, 1):
        stirrup(k, s, s * (lie(-0.7) + 0.054), 0.025, -0.7)

    # the seat: one skin from the fork back over the cantle's rim and down behind it
    us = [-1, -0.82, -0.5, 0, 0.5, 0.82, 1] if L0 else [-1, -0.6, 0, 0.6, 1]
    st = [(0.16, 0.115, 0.2, 0.05), (0.08, 0.118, 0.155, 0.03), (0.0, 0.135, 0.128, 0.0), (-0.08, 0.158, 0.125, -0.005), (-0.15, 0.172, 0.148, 0.01),
          (-0.205, 0.18, 0.19, 0.03), (-0.245, 0.186, 0.25, 0.05), (-0.268, 0.19, 0.268, 0.045), (-0.292, 0.187, 0.255, 0.035), (-0.285, 0.18, 0.12, 0.02), (-0.28, 0.175, 0.05, -0.02)]
    if not L0:
        st = [st[i] for i in (0, 2, 4, 6, 8, 10)]
    rows = [[(u * w, e + (t - e) * (1 - abs(u) ** (2.6 if z > -0.2 else 2.2)), z) for u in us] for z, w, t, e in st]
    rim = {6: WELT, 7: WELT} if L0 else {}
    k.sheet(rows, 'leather', shade(HIDE, 1.1), 0.34, both=False, limit=52, cols=[[rim.get(j, shade(HIDE, 1.1 if j < 6 else 0.9))] * (len(us) - 1) for j in range(len(rows) - 1)])

    # the fork: two swells, the open gullet under them
    m = 9 if L0 else 5
    th = [math.pi * (1 - i / (m - 1)) for i in range(m)]
    arc = lambda z, w, t, e: [(w * math.cos(a), e + (t - e) * math.sin(a) ** 0.85 if 0 < i < m - 1 else e, z) for i, a in enumerate(th)]
    fk = [arc(0.262, 0.112, 0.205, 0.0), arc(0.232, 0.146, 0.242, 0.0), arc(0.175, 0.148, 0.238, 0.01), arc(0.12, 0.12, 0.185, 0.02)]
    if not L0:
        fk = [fk[0], fk[1], fk[3]]
    k.sheet(fk, 'leather', shade(HIDE, 1.02), 0.32, both=False, limit=56)
    inner = arc(0.258, 0.066, 0.135, 0.0)
    ring = fk[0] + inner
    k.mesh(ring, [(i + 1, i, m + i, m + i + 1) for i in range(m - 1)], 'leather', shade(HIDE, 0.95), 0.25)
    k.mesh([(x, y, z - 0.004) for x, y, z in inner], [tuple(reversed(range(m)))], 'leather', shade(DARKH, 0.5), 0.0)
    # the horn, and its cap wrapped in darker hide
    n = 10 if L0 else 5
    k.tube([(0, 0.215, 0.195), (0, 0.262, 0.212), (0, 0.312, 0.234)] if L0 else [(0, 0.215, 0.195), (0, 0.312, 0.234)], 0.034, 0.023, n, 'leather', DARKH, 0.35, 0)
    with k.at(0, 0.306, 0.236, rx=-0.24):
        k.lathe([(0.0, -0.002), (0.046, 0.0), (0.055, 0.012), (0.047, 0.024), (0.0, 0.029)] if L0 else [(0.02, 0.0), (0.053, 0.012), (0.0, 0.028)], n, 'leather', shade(HIDE, 0.8), 0.42, 44)

    # conchos with their strings, the cinch strap with its buckle
    for s in (-1, 1):
        for z, y in ((0.215, -0.04), (-0.225, -0.035)):
            x = s * (lie(y) + 0.047)
            with k.at(x, y, z, rz=-s * 1.25):
                k.lathe([(0.0, -0.004), (0.029, 0.0), (0.027, 0.005), (0.013, 0.01), (0.0, 0.0115)] if L0 else [(0.03, 0.0), (0.0, 0.01)], 10 if L0 else 5, 'brass', CONCHO, 0.55, 44)
            for dz, y1 in ((-0.012, -0.44), (0.016, -0.36)) if L0 else ((0, -0.42),):
                a, b = v3(x, y - 0.01, z), v3(s * (lie(y1) + 0.05), y1, z + dz * 2.2)
                mid = v3(s * (lie((y + y1) / 2) + 0.052), (y + y1) / 2, z + dz)
                for p, q in ((a, mid), (mid, b)):
                    k.board(p, q, 0.013, 0.004, (s, 0, 0), shade(HIDE, 0.6), seg=1, ends=0, ch=0, two=True, mat='leather', gloss=0.2, tint=0, rough=0)
        x = lie(-0.55) + 0.034
        k.board((s * (lie(-0.26) + 0.02), -0.25, -0.17), (s * x, -0.5 if s < 0 else -0.8, -0.168), 0.048, 0.008, (s, 0, 0), shade(HIDE, 0.72), seg=1, ends=2, ch=0, two=True, mat='leather', gloss=0.25, tint=0, rough=0)
    if L0:
        with k.at(x + 0.004, -0.53, -0.169):
            for a, b, L, h in ((0, 0.036, 0.082, 0.011), (0, -0.036, 0.082, 0.011), (-0.036, 0, 0.011, 0.072), (0.036, 0, 0.011, 0.072)):
                k.box(0.004, b, a, 0.009, h, L, CONCHO, 'brass', 0.55)
            k.rod((0.01, 0.034, 0), (0.01, -0.034, 0), 0.0035, None, 4, 'brass', CONCHO, 0.5, ends=0)


@piece('saddle_rack', seed=72)
def saddle_rack(k):
    """Two square posts, capped and footed, a rail between them along z with its middle 1.04 m up, a brace in each corner."""
    k.dust = 0.5
    k.dust_h = 0.35
    L0, L2 = k.lod == 0, k.lod == 2
    for s in (-1, 1):
        z = s * 0.86
        k.board((0, 0, z), (0, 1.12, z), 0.165, 0.165, (1, 0, 0), FIR, seg=2 if L0 else 1, two=True, ch=0.02 if L0 else 0, rough=1.4, ends=0)
        if L2:
            k.box(0, 1.13, z, 0.23, 0.16, 0.23, shade(FIR, 1.08))
            continue
        k.box(0, 0.085, z, 0.245, 0.17, 0.245, shade(FIR, 0.84), ch=0.03 if L0 else 0, axis=(0, 1, 0))
        k.box(0, 1.13, z, 0.235, 0.17, 0.235, shade(FIR, 1.1), ch=0.036 if L0 else 0, axis=(0, 1, 0))
        k.board((0, 0.66, z - s * 0.06), (0, 0.98, z - s * 0.36), 0.085, 0.075, (1, 0, 0), shade(FIR, 0.92), seg=1, ends=0, two=True, ch=0.009 if L0 else 0)
        for x in (-1, 1):
            k.nail((x * 0.083, 0.74, z), (x, 0, 0), 0.02, h=0.014)
    k.board((0, 1.04, -0.8), (0, 1.04, 0.8), 0.118, 0.118, (0, 1, 0), shade(FIR, 1.16), seg=2 if L0 else 1, ends=0, two=True, ch=0.026 if L0 else 0)


# ----------------------------------------------------------------- what hangs on the wall (its back at z = 0, its peg at the origin)
def peg(k):
    k.board((0, -0.09, 0.012), (0, 0.07, 0.012), 0.085, 0.024, (0, 0, 1), shade(FIR, 0.9), seg=1, ch=0.005 if k.lod == 0 else 0)
    k.rod((0, 0, 0.02), (0, 0.022, 0.125), 0.015, 0.013, 7 if k.lod == 0 else 4, 'wood', RAW, 0.1, ends=2)


def strap(k, pts, w=0.022, t=0.006, c=HIDE, up=(0, 0, 1)):
    for a, b in zip(pts, pts[1:]):
        k.board(a, b, w, t, up, c, seg=1, ends=0, ch=0, two=True, mat='leather', gloss=0.28, tint=0, rough=0)


@piece('bridle', seed=73)
def bridle(k):
    """A bridle hung by its crown, the reins looped back up over the same peg."""
    k.ground = None
    k.dust = 0.15
    L0, L2 = k.lod == 0, k.lod == 2
    if L2:
        for s in (-1, 1):
            k.board((s * 0.02, 0.02, 0.06), (s * 0.095, -0.45, 0.05), 0.04, 0.012, (0, 0, 1), HIDE, seg=1, ends=0, mat='leather')
        k.board((-0.09, -0.32, 0.06), (0.09, -0.32, 0.06), 0.04, 0.012, (0, 0, 1), HIDE, seg=1, ends=0, mat='leather')
        return
    peg(k)
    for s in (-1, 1):
        side = [(0, 0.026, 0.07), (s * 0.05, 0.006, 0.068), (s * 0.085, -0.07, 0.06), (s * 0.1, -0.2, 0.05), (s * 0.098, -0.42, 0.045)]
        strap(k, side if L0 else [side[0], side[2], side[4]], 0.026)
        for y, r_ in ((-0.155, 0.019), (-0.325, 0.017)) if L0 else ():
            with k.at(s * 0.1, y, 0.056, rx=math.pi / 2):
                k.lathe([(0.0, -0.002), (r_, 0.0), (r_ * 0.85, 0.005), (0.0, 0.008)], 8, 'brass', CONCHO, 0.55, 52)
        # the bit's ring
        k.tube([(s * 0.1 + math.sin(a) * 0.033, -0.452 + math.cos(a) * 0.033, 0.046) for a in [i / (12 if L0 else 6) * math.tau for i in range(12 if L0 else 6)]], 0.0055, None, 5 if L0 else 3, 'iron', STEEL, 0.55, closed=True)
    strap(k, [(-0.092, -0.14, 0.055), (-0.04, -0.162, 0.082), (0.04, -0.162, 0.082), (0.092, -0.14, 0.055)] if L0 else [(-0.09, -0.15, 0.06), (0.09, -0.15, 0.06)], 0.026, c=shade(HIDE, 1.12))
    strap(k, [(-0.098, -0.325, 0.05), (-0.045, -0.345, 0.085), (0.045, -0.345, 0.085), (0.098, -0.325, 0.05)] if L0 else [(-0.095, -0.33, 0.06), (0.095, -0.33, 0.06)], 0.028, c=shade(HIDE, 1.12))
    k.rod((-0.1, -0.452, 0.046), (0.1, -0.452, 0.046), 0.007, None, 5 if L0 else 3, 'iron', STEEL, 0.55, ends=0)
    rein = [(-0.1, -0.485, 0.046), (-0.12, -0.72, 0.04), (-0.08, -0.93, 0.045), (0.0, -1.0, 0.05), (0.075, -0.93, 0.045), (0.118, -0.72, 0.04), (0.1, -0.485, 0.046)]
    strap(k, curve(rein, 2) if L0 else rein[::2], 0.015, 0.005, shade(HIDE, 0.7))


@piece('horse_collar', seed=74)
def horse_collar(k):
    """A work collar with its hames: straw-stuffed, faced in pale hide, brass balls on the hame tops."""
    k.ground = None
    k.dust = 0.15
    L0, L2 = k.lod == 0, k.lod == 2
    n = (16, 9, 6)[k.lod]
    egg = lambda q, r_, dz: [(math.sin(a) * (0.185 + r_) * (1 - 0.2 * math.cos(a)), -0.37 + math.cos(a) * (0.315 + r_), dz) for a in [i / q * math.tau for i in range(q)]]
    k.tube(egg(n, 0.0, 0.085), 0.062 if not L2 else 0.07, None, (9, 5, 3)[k.lod], 'leather', 0xA98154, 0.12, closed=True)
    if L2:
        return
    peg(k)
    k.tube(egg(n, 0.05, 0.108), 0.036, None, 7 if L0 else 4, 'leather', HIDE, 0.3, closed=True)
    for s in (-1, 1):
        q = 9 if L0 else 4
        path = [(s * math.sin(a) * 0.262 * (1 - 0.2 * math.cos(a)), -0.37 + math.cos(a) * 0.4, 0.142) for a in [0.3 + (math.pi - 0.42) * i / (q - 1) for i in range(q)]]
        path = [(path[0][0] * 1.25, path[0][1] + 0.1, 0.142)] + path
        k.tube(path, 0.015, 0.012, 6 if L0 else 3, 'wood', shade(DARKH, 1.5), 0.3)
        with k.at(*path[0]):
            k.lathe([(0.0, -0.018), (0.016, -0.01), (0.021, 0.005), (0.014, 0.019), (0.0, 0.024)] if L0 else [(0.02, 0.0), (0.0, 0.025)], 9 if L0 else 4, 'brass', CONCHO, 0.6, 52)
        if L0:
            k.tube([(s * 0.272 + math.sin(a) * 0.027 * s, -0.44 + math.cos(a) * 0.03, 0.146) for a in [i / 10 * math.tau for i in range(10)]], 0.005, None, 5, 'brass', CONCHO, 0.55, closed=True)
    if L0:
        for y in (0.0, -0.745):
            strap(k, [(-0.075, y - 0.005, 0.148), (0.075, y - 0.005, 0.148)], 0.024, c=shade(HIDE, 0.7))


@piece('pitchfork', seed=75)
def pitchfork(k):
    """Leant on a wall (z = 0, behind), its tines up."""
    k.dust = 0.3
    L0 = k.lod == 0
    with k.at(0, 0, 0.34, rx=-0.2):
        handle(k, (0, 0, 0), (0, 1.32, 0), 0.0175)
        k.lathe([(0.021, 1.24), (0.019, 1.36)], 7 if L0 else 4, 'iron', IRON, 0.4)
        for s in (-1, 0, 1):
            pts = [(0, 1.35, 0), (s * 0.075, 1.385, 0.004), (s * 0.095, 1.46, 0.016), (s * 0.098, 1.7, -0.012)]
            if k.lod == 2:
                pts = [pts[1], pts[3]]
            elif not L0 or s == 0:
                pts = [pts[0], pts[2], pts[3]] if s else [pts[0], pts[2], pts[3]]
            k.tube(pts, 0.0085, 0.0035, 5 if L0 else 3, 'iron', STEEL, 0.5, ends=0)


# ----------------------------------------------------------------- feed and bedding
def strokes(k, n, face, lo=0.05, hi=0.13, w=0.0045, along=None):
    """Stalks pressed flat on a surface, light ones and dark: what makes straw of a plain face (level 0). `face` gives
    a spot, the way out, and a way along."""
    if k.lod:
        return
    for _ in range(n):
        p, out, u = (np.asarray(q, float) for q in face())
        out = norm(out)
        a = k.r(-0.5, 0.5) if along else k.r(0, math.pi)
        v = np.cross(out, u)
        d = u * math.cos(a) + v * math.sin(a)
        s = np.cross(out, d) * w * k.r(0.7, 1.5)
        d = d * k.r(lo, hi) / 2
        p = p + out * k.r(0.002, 0.006)
        m = k.part('cloth', shade(STALK, k.r(0.95, 1.3)) if k.r() > 0.42 else shade(HAY, k.r(0.34, 0.6)), 0.03, None)
        m.decal = True
        m.dusty = 0.3
        k.put(m, [p - d - s, p + d - s * 0.5, p + d + s * 0.5, p - d + s])
        m.f.append(((0, 1, 2, 3), False, None, None))


def cut_end(k, s):
    """Where the press's knife went through: tufts in and out of each other with the dark between them, every stalk cut
    short and lying any way, and a ragged edge. `s`: which end."""
    n = 0
    while n < 150:
        # chopped straw: slim shards every way, deeper ones darker
        y, z = k.r(0.015, 0.45), k.r(-0.24, 0.24)
        if abs(z) + abs(y - 0.232) > 0.43:
            continue
        n += 1
        a, d = k.r(0, math.tau), k.r(0.001, 0.02)
        L, w = k.r(0.03, 0.062), k.r(0.007, 0.017)
        ca, sa = math.cos(a), math.sin(a)
        lim = lambda y_, z_: (min(0.462, max(0.004, y_)), min(0.25, max(-0.25, z_)))
        pts = [(s * (0.5 + d + e), *lim(y + p * L * ca - q * w * sa, z + p * L * sa + q * w * ca)) for p, q, e in ((-1, -1, 0), (-0.8, 1, 0.002), (1, 0.2, -0.004))]
        # (counter-clockwise from outside, whichever way it was turned)
        t = k.part('cloth', shade(HAY, k.r(0.32, 0.5) + d * 14), 0.0, None)
        t.decal = True
        t.dusty = 0.2
        k.put(t, pts)
        o = (pts[1][1] - pts[0][1]) * (pts[2][2] - pts[0][2]) - (pts[1][2] - pts[0][2]) * (pts[2][1] - pts[0][1])
        t.f.append(((0, 1, 2) if o * s > 0 else (2, 1, 0), False, None, None))
    for _ in range(46):
        # and the pale round ends of those cut square
        y, z, r = k.r(0.03, 0.435), k.r(-0.225, 0.225), k.r(0.003, 0.006)
        t = k.part('cloth', shade(STALK, k.r(0.6, 1.05)), 0.05, None)
        t.decal = True
        k.put(t, [(s * 0.5235, y - r, z), (s * 0.5235, y, z + r * 1.6), (s * 0.5235, y + r, z), (s * 0.5235, y, z - r * 1.6)])
        t.f.append(((0, 1, 2, 3)[::-1] if s > 0 else (0, 1, 2, 3), False, None, None))
    # stalks the knife missed, standing out round the edge
    for _ in range(26):
        q = k.r(0, 1)
        y, z = [(0.45, k.r(-0.22, 0.22)), (k.r(0.05, 0.44), 0.235), (k.r(0.05, 0.44), -0.235)][0 if q < 0.45 else 1 if q < 0.72 else 2]
        p = v3(s * 0.485, y, z)
        d = norm(v3(s * k.r(0.5, 1.2), k.r(-0.5, 0.6), k.r(-0.7, 0.7))) * k.r(0.035, 0.08)
        e = norm(np.cross(d, v3(k.r(-1, 1), 1, k.r(-1, 1)))) * 0.004
        m = k.part('cloth', shade(STALK, k.r(0.6, 1.2)), 0.05, None)
        m.decal = True
        k.put(m, [p - e, p + e, p + d + e * 0.5, p + d - e * 0.5])
        m.f += [((0, 1, 2, 3), False, None, None), ((3, 2, 1, 0), False, None, None)]


@piece('hay_bale', seed=76)
def hay_bale(k):
    """A pressed bale a metre long: swollen between its two twines, its cut ends paler, stalks out of it all round."""
    k.dust = 0.25
    L0, L2 = k.lod == 0, k.lod == 2
    prof = [(-0.5, 0.92), (-0.46, 1.0), (-0.36, 1.03), (-0.28, 0.945), (-0.19, 1.03), (0.0, 1.045), (0.19, 1.035), (0.28, 0.945), (0.37, 1.03), (0.46, 1.0), (0.5, 0.92)]
    if L0:
        # flakes a hand thick, each a finger in or out of the next, drawn in under the two twines
        prof, x = [], -0.5
        while x < 0.499:
            b = min(0.5, x + k.r(0.07, 0.115))
            b = 0.5 if 0.5 - b < 0.04 else b
            c = (x + b) / 2
            q = (0.95 if abs(abs(c) - 0.28) < 0.05 else k.r(0.985, 1.045)) - (0.05 if abs(c) > 0.45 else 0)
            prof += [(x + 0.003, q), (b - 0.003, q)]
            x = b
    else:
        prof = [prof[0], prof[2], prof[3], prof[5], prof[7], prof[8], prof[10]] if k.lod == 1 else [prof[0], prof[5], prof[10]]
    ring = [(0.23, 0.215), (0.195, 0.25), (-0.2, 0.25), (-0.23, 0.22), (-0.23, -0.22), (-0.2, -0.25), (0.195, -0.25), (0.23, -0.215)]
    if L2:
        ring = [(0.225, 0.24), (-0.23, 0.24), (-0.23, -0.24), (0.225, -0.24)]
    rows = []
    for x, q in prof:
        rows.append([(x, max(0.0, 0.232 + y * (q if y > 0 else 1.0)), z * q) for y, z in ring])
    m = len(ring)
    # flakes a hand thick, each its own tone, darker down its sides
    flake = [0.4 if L0 and j % 2 else k.r(0.74, 1.16) for j in range(len(rows) - 1)] if not L2 else [1.0] * 2
    fall = [0.95, 0.86, 0.68, 0.5, 0.68, 0.86, 0.95, 1.1] if not L2 else [0.82, 0.5, 0.82, 1.05]
    cols = [[shade(HAY, flake[j] * fall[i] * (k.r(0.93, 1.07) if L0 else 1)) for i in range(m)] for j in range(len(rows) - 1)]
    k.sheet(rows, 'cloth', HAY, closed=True, both=False, limit=30, cols=cols, axis=(1, 0, 0))
    for r_, rev in ((rows[-1], False), (rows[0], True)):
        f = tuple(range(m))
        k.mesh(r_, [f[::-1] if rev else f], 'cloth', shade(HAY, 0.3 if L0 else 0.44))
    if L2:
        return
    for x in (-0.28, 0.28):
        k.tube([(x, 0.232 + y * 0.965 + (0.006 if y > 0 else 0), z * 0.968) for y, z in ring], 0.0075, None, 4 if L0 else 3, 'rope', shade(ROPE, 0.75), closed=True)
    if L0:
        def out():
            a = k.r()
            x = k.r(-0.47, 0.47)
            return (x, 0.462, k.r(-0.2, 0.2)) if a < 0.4 else (x, k.r(0.05, 0.4), 0.253 if a < 0.7 else -0.253)
        straws(k, 40, out, 0.6, 0.06, 0.15, c=STALK, w=0.0035)
        strokes(k, 34, lambda: ((k.r(-0.46, 0.46), 0.47, k.r(-0.2, 0.2)), (0, 1, 0), (0, 0, 1)), along=True)
        for s in (-1, 1):
            strokes(k, 36, lambda: ((k.r(-0.46, 0.46), k.r(0.07, 0.4), s * 0.258), (0, 0, s), (0, 1, 0)), 0.07, 0.2, along=True)
            cut_end(k, s)


@piece('hay_heap', seed=77)
def hay_heap(k):
    """Forked down loose: a metre each way from its middle, 0.8 m high. Stretched to the size wanted."""
    k.dust = 0.2
    L0, L2 = k.lod == 0, k.lod == 2
    n = (15, 9, 6)[k.lod]
    prof = [(1.0, 0.0), (0.94, 0.17), (0.77, 0.42), (0.52, 0.62), (0.24, 0.74), (0.0, 0.77)]
    if k.lod:
        prof = [prof[0], prof[2], prof[4], prof[5]] if k.lod == 1 else [prof[0], prof[2], prof[5]]
    rows = []
    wob = [k.r(0.88, 1.1) for _ in range(n)]
    for r_, y in prof[:-1]:
        rows.append([(math.cos(i / n * math.tau) * r_ * wob[i] * k.r(0.95, 1.05) * 0.93, y * k.r(0.92, 1.06), -math.sin(i / n * math.tau) * r_ * wob[i] * 0.93) for i in range(n)])
    cols = [[shade(HAY, k.r(0.74, 1.08) * (0.82 + 0.3 * j / len(rows))) for _ in range(n)] for j in range(len(rows) - 1)]
    p = k.sheet(rows, 'cloth', HAY, closed=True, both=False, limit=46, cols=cols)
    top = k.put(p, [(0, 0.77, 0)])
    o = (len(rows) - 1) * n
    for i in range(n):
        p.f.append(((o + i, o + (i + 1) % n, top), False, None, col(shade(HAY, 1.12))))
    if L2:
        return

    def on():
        a, q = k.r(0, math.tau), math.sqrt(k.r(0.0, 1.0))
        return (math.cos(a) * q * 0.9, float(np.interp(q, [0, 0.24, 0.52, 0.77, 0.94, 1], [0.77, 0.74, 0.62, 0.42, 0.17, 0.03])) + 0.01, math.sin(a) * q * 0.9)
    straws(k, 150 if L0 else 30, on, 0.5, 0.16, 0.42, c=STALK, w=0.007 if L0 else 0.018)


@piece('horse_blankets', seed=78)
def horse_blankets(k):
    """Three folded blankets in a pile, the fold to the front."""
    k.dust = 0.15
    L0, L2 = k.lod == 0, k.lod == 2
    xs = [-0.26, -0.2, -0.155, -0.135, 0.135, 0.155, 0.2, 0.26] if L0 else [-0.26, -0.2, -0.14, 0.14, 0.2, 0.26]
    for i in range(3 if not L2 else 1):
        h = 0.095 if not L2 else 0.29
        y = 0.098 * i
        field, band = ((RED, INDIGO), (INDIGO, RED), (INDIGO, RED))[i] if not L2 else (INDIGO, RED)
        w, dx, dz = k.r(0.95, 1.04), k.r(-0.015, 0.015), k.r(-0.012, 0.012)
        # (counter-clockwise from +x: up the back, over, and round the fold at the front)
        ring = [(0.0, -0.17), (h, -0.172), (h + 0.002, 0.13), (h * 0.8, 0.168), (h * 0.5, 0.18), (h * 0.2, 0.168), (0.0, 0.13)] if L0 else [(0.0, -0.17), (h, -0.17), (h, 0.14), (h * 0.5, 0.18), (0.0, 0.14)]
        rows = [[(x * w + dx, y + a * (1 - 0.05 * abs(x) / 0.26), b + dz) for a, b in ring] for x in (xs if not L2 else [-0.26, 0.26])]
        m = len(ring)
        dye = lambda j: (band if min(j, len(xs) - 2 - j) == 1 else TAN if L0 and min(j, len(xs) - 2 - j) == 2 else field) if not L2 else field
        k.sheet(rows, 'cloth', field, closed=True, both=False, limit=50, cols=[[dye(j)] * m for j in range(len(rows) - 1)])
        for r_, rev in ((rows[-1], False), (rows[0], True)):
            f = tuple(range(m))
            k.mesh(r_, [f[::-1] if rev else f], 'cloth', shade(field, 0.85))


@piece('anvil', seed=79)
def anvil(k):
    """On its stump, its horn to +x, the smith's hammer left across the face."""
    k.dust = 0.35
    L0, L2 = k.lod == 0, k.lod == 2
    n = (13, 8, 5)[k.lod]
    k.lathe([(0.305, 0.0), (0.284, 0.07), (0.274, 0.5), (0.258, 0.52)] if L0 else [(0.3, 0.0), (0.262, 0.52)], n, 'wood', shade(0x7A5C40, 0.8), 0.0, 22, tone=[(0.6, 0.85), (0.85, 1.05), (1.1, 1.2)] if L0 else None)
    k.lathe([(0.255, 0.52), (0.0, 0.523)], n, 'wood', 0xA98458, 0.0, 50)
    if L0:
        k.lathe([(0.284, 0.4), (0.284, 0.445)], n, 'iron', IRON, 0.35, 50)
    c = 0x55504C
    # foot, waist, face
    sec = [(0.522, 0.19, 0.135), (0.565, 0.185, 0.13), (0.62, 0.1, 0.07), (0.665, 0.1, 0.07), (0.705, 0.2, 0.086)] if L0 else [(0.522, 0.19, 0.135), (0.63, 0.1, 0.07), (0.705, 0.2, 0.086)]
    rows = [[(-w, y, d), (w, y, d), (w, y, -d), (-w, y, -d)] for y, w, d in sec]
    if not L2:
        k.sheet(rows, 'iron', c, 0.35, closed=True, both=False, limit=30)
    else:
        k.box(0, 0.61, 0, 0.26, 0.18, 0.17, c, 'iron', 0.35)
    k.box(-0.035, 0.755, 0, 0.47, 0.1, 0.18, shade(c, 1.35), 'iron', 0.6, ch=0.01 if L0 else 0)
    horn = [(0.19, 0.752, 0), (0.27, 0.757, 0), (0.36, 0.772, 0), (0.45, 0.796, 0)]
    k.tube(horn if L0 else [horn[0], horn[3]], 0.066, 0.012, (9, 5, 4)[k.lod], 'iron', shade(c, 1.3), 0.6)
    if L2:
        return
    handle(k, (-0.2, 0.826, 0.02), (0.1, 0.823, -0.13), 0.013, sides=6 if L0 else 4)
    k.box(-0.2, 0.832, 0.02, 0.052, 0.052, 0.14, shade(STEEL, 0.8), 'iron', 0.5, ch=0.007 if L0 else 0)


# --------------------------------------------------------------- what is cooked in
POT = 0x34322F


@piece('skillet')
def skillet(k):
    """A cast frying pan, its handle along +x with an eye to hang it by."""
    k.dust = 0
    n = (18, 10, 7)[k.lod]
    IN, RUB = 0x1E1C1B, 0x4A4642
    if k.lod == 2:
        k.lathe([(0.12, 0), (0.165, 0.05), (0.13, 0.016), (0, 0.016)], n, 'iron', POT, 0.4, 40, cap0=True, cols=[POT, IN, IN])
        k.box(0.255, 0.04, 0, 0.2, 0.012, 0.034, POT, 'iron', 0.4)
        return
    k.lathe([(0.12, 0), (0.128, 0.004), (0.158, 0.046), (0.166, 0.05), (0.166, 0.056), (0.156, 0.056), (0.128, 0.013), (0, 0.012)] if k.lod == 0 else [(0.124, 0), (0.165, 0.054), (0.154, 0.054), (0.126, 0.013), (0, 0.012)], n, 'iron', POT, 0.45, 40, cap0=True,
            cols=[POT, POT, RUB, RUB, RUB, IN, IN] if k.lod == 0 else [POT, RUB, IN, IN])
    # the handle: narrow at the neck, broad at the end, and the eye
    x = [0.15, 0.2, 0.29, 0.335] if k.lod == 0 else [0.15, 0.335]
    w = [0.026, 0.013, 0.019, 0.022] if k.lod == 0 else [0.018, 0.022]
    y = [0.046, 0.05, 0.058, 0.06] if k.lod == 0 else [0.047, 0.06]
    pts, faces = [], []
    for a, b, c in zip(x, w, y):
        pts += [(a, c - 0.006, -b), (a, c - 0.006, b), (a, c + 0.006, b * 0.8), (a, c + 0.006, -b * 0.8)]
    for i in range(len(x) - 1):
        for j in range(4):
            q = (j + 1) % 4
            faces.append((i * 4 + j, i * 4 + q, i * 4 + 4 + q, i * 4 + 4 + j)[::-1])
    k.mesh(pts, faces, 'iron', POT, 0.45, limit=40)
    k.tube([(0.352 + 0.02 * math.cos(i / 6 * math.tau), 0.06, 0.02 * math.sin(i / 6 * math.tau)) for i in range(6)], 0.008, None, 4 if k.lod == 0 else 3, 'iron', POT, 0.45, closed=True)


@piece('stockpot')
def stockpot(k):
    """A lidded pot, two ears at its shoulder, a knob on the lid. Drawn for 0.24 m high; it is scaled up and down."""
    k.dust = 0
    n = (20, 11, 7)[k.lod]
    LID, SOOT = 0x46423E, 0x1D1B1A
    if k.lod == 2:
        k.lathe([(0.155, 0), (0.168, 0.2), (0.176, 0.215), (0.03, 0.245), (0.03, 0.27), (0, 0.27)], n, 'iron', POT, 0.45, 46, cols=[POT, LID, LID, LID, LID])
        return
    body = [(0.145, 0), (0.158, 0.012), (0.164, 0.06), (0.166, 0.196), (0.175, 0.204), (0.175, 0.211)] if k.lod == 0 else [(0.152, 0), (0.166, 0.196), (0.175, 0.209)]
    k.lathe(body, n, 'iron', POT, 0.45, 40, cols=[SOOT, SOOT, POT, POT, LID] if k.lod == 0 else [POT, LID])
    lid = [(0.178, 0.211), (0.178, 0.219), (0.15, 0.226), (0.06, 0.24), (0.0, 0.243)] if k.lod == 0 else [(0.178, 0.209), (0.172, 0.22), (0, 0.243)]
    k.lathe(lid, n, 'iron', LID, 0.55, 40)
    k.lathe([(0.012, 0.24), (0.012, 0.252), (0.024, 0.258), (0.024, 0.268), (0, 0.273)] if k.lod == 0 else [(0.016, 0.24), (0.024, 0.262), (0, 0.273)], 8 if k.lod == 0 else 5, 'iron', SOOT, 0.5, 45)
    for sx in (-1, 1):
        k.tube([(sx * 0.162, 0.165, -0.045), (sx * 0.2, 0.175, -0.04), (sx * 0.212, 0.178, 0), (sx * 0.2, 0.175, 0.04), (sx * 0.162, 0.165, 0.045)] if k.lod == 0 else [(sx * 0.162, 0.165, -0.045), (sx * 0.21, 0.177, 0), (sx * 0.162, 0.165, 0.045)], 0.009, None, 5 if k.lod == 0 else 3, 'iron', SOOT, 0.45)


@piece('stew_pot', seed=9)
def stew_pot(k):
    """A belly pot on three stub feet, its bail standing up to the hook at 0.49 m, stew in it."""
    k.dust = 0
    n = (18, 10, 7)[k.lod]
    SOOT, RIM, STEW = 0x1B1918, 0x3D3935, 0x8A4A22
    prof = [(0.1, 0.03), (0.2, 0.06), (0.275, 0.14), (0.295, 0.22), (0.27, 0.3), (0.262, 0.32), (0.292, 0.35), (0.292, 0.36), (0.268, 0.36), (0.25, 0.32)]
    cols = [SOOT] * 4 + [POT, POT, RIM, RIM, RIM]
    if k.lod:
        prof, cols = [(0.13, 0.03), (0.285, 0.16), (0.265, 0.31), (0.292, 0.355), (0.255, 0.33)], [SOOT, SOOT, POT, RIM]
    k.lathe(prof, n, 'iron', POT, 0.35, 42, cap0=True, cols=cols)
    k.lathe([(0.256, 0.328), (0, 0.332)], n, 'cloth', STEW, 0.35)
    arc = 9 if k.lod == 0 else 5 if k.lod == 1 else 3
    k.tube([(math.cos(i / (arc - 1) * math.pi) * 0.285, 0.33 + math.sin(i / (arc - 1) * math.pi) * 0.155, 0) for i in range(arc)], 0.008, None, 5 if k.lod == 0 else 3, 'iron', RIM, 0.45)
    if k.lod == 2:
        return
    for i in range(3):
        a = i / 3 * math.tau + 0.4
        k.tube([(math.cos(a) * 0.17, 0.07, math.sin(a) * 0.17), (math.cos(a) * 0.2, 0.0, math.sin(a) * 0.2)], 0.028, 0.018, 5 if k.lod == 0 else 3, 'iron', SOOT, 0.3)
    if k.lod == 0:
        for i, c in enumerate((0xC27A34, 0xA8693A, 0xCFA257, 0x6E3A1E, 0xC27A34, 0x7F8A46)):
            a, r_ = i * 1.9, 0.07 + 0.026 * i
            k.box(math.cos(a) * r_, 0.334, math.sin(a) * r_, 0.05, 0.024, 0.042, c, 'cloth', 0.3, ch=0.009)


@piece('tin_plate')
def tin_plate(k):
    """One tin plate, 26 cm: a stack is four of them 22 mm apart."""
    k.dust = 0
    n = (16, 10, 7)[k.lod]
    T, W = 0x9A9EA2, 0xB4B7B8
    if k.lod == 2:
        k.lathe([(0.08, 0), (0.13, 0.02), (0, 0.006)], n, 'iron', T, 0.6, 40)
        return
    k.lathe([(0.084, 0), (0.1, 0.012), (0.13, 0.019), (0.131, 0.023), (0.1, 0.017), (0.082, 0.005), (0, 0.004)] if k.lod == 0 else [(0.086, 0), (0.131, 0.02), (0.09, 0.007), (0, 0.005)], n, 'iron', T, 0.62, 40,
            cols=[T, T, W, W, T, T] if k.lod == 0 else [T, W, T])
