# Desert plants, after docs/v3/art/packs/c06-plants.jpg: leaves cut as flat facets, each its own tone,
# dark at the heart and pale at the tips.
#
# Two ways into the game. What stands in hundreds and sways (sage, grass) is instanced by the Dresser
# from these shapes, a level to a cell (nature.ts); its leaves have one side, the material draws both.
# What stands alone and still (saguaro, prickly pear) is a loose piece like a crate.
import math

from kit import *
from shapes import *

SAGE = 0x8A9A84
SAGE_TIP = 0xB4C0A8
STEM = 0x5C4438
STRAW = 0xB89E60
STRAW_TIP = 0xCFBA84
STRAW_DEEP = 0x75603C
GREEN = 0x8C9440
CACTUS = 0x74803E
CACTUS_DEEP = 0x3F4A28
CACTUS_TIP = 0x9AA45A
PEAR = 0x7C8A44
FRUIT = 0xB02A5C
SPINE = 0xE4D6A8


def plant(k):
    """What every plant has in common: no road dust on it, its own shade from its own leaves."""
    k.dust = 0
    k.dust_top = 0
    k.ao = 0.55
    k.reach = 0.3


# how far a trunk may go under its foot: enough to stand on a slope (packs.test.ts allows 0.2)
ROOT = -0.18


def rooted(q):
    return v3(q[0], max(q[1], ROOT), q[2])


def leaf_part(k, c, limit=8):
    p = k.part('leaf', c, 0.0, None, limit)
    p.decal = True
    return p


def corner(k, p, pts, faces, tones, c):
    """Flat faces of one leaf, a colour a corner (kept as the corner's own)."""
    o = k.put(p, pts)
    p.vcol = (p.vcol or []) + [col(c) * t for t in tones]
    for f in faces:
        p.f.append((tuple(o + i for i in f), False, None, None))


def lobed(k, p, at, d, out, L, w, c, lobes=3, deep=0.62, tip=1.16):
    """A leaf from `at` along d, its face to `out`, cut into lobes and folded along its rib."""
    d = norm(d)
    s = norm(np.cross(d, out))
    n = np.cross(s, d)
    q = lambda u, v, h=0.0: at + d * L * u + s * w * v + n * w * h
    c = col(c) * k.r(0.9, 1.1)
    if lobes == 1:
        corner(k, p, [q(0, 0), q(0.55, -0.5, -0.1), q(1, 0, 0.0), q(0.6, 0.5, -0.1)], [(0, 3, 2), (0, 2, 1)], (deep, 0.95, tip, 1.0), c)
        return
    corner(
        k, p,
        [q(0, 0), q(0.62, -0.52, -0.2), q(0.66, -0.17, 0.05), q(1, 0.02, -0.06), q(0.64, 0.19, 0.05), q(0.58, 0.55, -0.2)],
        [(0, 2, 1), (0, 4, 2), (2, 4, 3), (0, 5, 4)],
        (deep, tip * 0.94, 0.9, tip, 0.92, tip * 0.98),
        c,
    )


# --------------------------------------------------------------- sage
def sage(k, r, h, ends, L, up, stems=6, base=0.04):
    """A dome of upright leaves, long and pointed, laid like shingles from the skirt to the crown on
    dark forked stems. Under them a second, darker coat, so no light comes through the bush."""
    plant(k)
    k.ao = 0.25
    g = (1.0, 1.5, 2.3)[k.lod]
    n = (ends, ends * 2 // 5, ends // 6)[k.lod]
    p = leaf_part(k, SAGE)
    foot = v3(0, -0.03, 0)
    if k.lod < 2:
        w = leaf_part(k, STEM)
        c_ = stems if k.lod == 0 else 3
        for i in range(c_):
            a = i / c_ * math.tau + k.r(-0.25, 0.25)
            e = v3(math.cos(a) * r * 0.62, base + h * k.r(0.26, 0.4), math.sin(a) * r * 0.62)
            mid = e * 0.45 + v3(0, -0.01, 0)
            s = v3(-math.sin(a), 0, math.cos(a)) * 0.016
            corner(k, w, [foot - s, foot + s, mid + s, mid - s, e], [(0, 3, 2), (0, 2, 1), (3, 4, 2)], (0.7, 0.7, 1.05, 1.15, 0.8), STEM)
    m = (7, 4, 0)[k.lod]
    for i in range(m):
        # the dark coat: broad leaves from the middle out, short of the skin
        a = i / m * math.tau + k.r(-0.3, 0.3)
        o = v3(math.cos(a), 0, math.sin(a))
        ld = norm(o * k.r(0.55, 0.9) + v3(0, k.r(0.5, 1.0), 0))
        lobed(k, p, v3(0, base + h * 0.08, 0) + o * r * 0.12, ld, o, h * 0.72, r * 0.62, col(SAGE) * 0.46, 1, 0.7, 1.15)
    for i in range(n):
        u = (i + 0.5) / n
        sy = 0.1 + 0.87 * u ** 0.85
        cy = math.sqrt(max(0, 1 - sy * sy))
        a = i * 2.39996 + k.r(-0.25, 0.25)
        d = v3(math.cos(a) * cy, sy, math.sin(a) * cy)
        q = k.r(0.52, 0.76) * (0.72 + 0.28 * min(1, sy / 0.4))  # (the lowest are drawn in, to hang from the stems)
        at = v3(d[0] * r * q, base + h * (0.02 + 0.6 * d[1]) * k.r(0.88, 1.08), d[2] * r * q)
        out = norm(v3(d[0], 0.15 + d[1], d[2]))
        grow = norm(v3(d[0], 0, d[2]) * (1 - up) * 1.25 + v3(0, 0.3 + up + d[1] * 0.5, 0) + v3(k.r(-0.28, 0.28), 0, k.r(-0.28, 0.28)))
        lum = (0.74 + 0.32 * d[1]) * k.r(0.86, 1.1)
        c = mix(col(SAGE), col(SAGE_TIP), k.r(0, 0.7) * (0.3 + 0.7 * d[1])) * lum
        ll = L * g * k.r(0.8, 1.25)
        lobed(k, p, at, grow, norm(out + v3(k.r(-0.4, 0.4), 0, k.r(-0.4, 0.4))), ll, ll * k.r(0.4, 0.52), c, 3 if k.lod == 0 and i % 5 == 0 else 1, 0.62, 1.16)


@piece('sage_a', seed=21)
def sage_a(k):
    """The dome."""
    sage(k, 0.52, 0.56, 60, 0.225, 0.35)


@piece('sage_b', seed=22)
def sage_b(k):
    """The broom: narrow, on bare stems."""
    sage(k, 0.38, 0.56, 48, 0.22, 0.75, stems=5, base=0.13)


@piece('sage_c', seed=23)
def sage_c(k):
    """The mat: low, spread out."""
    sage(k, 0.58, 0.28, 54, 0.185, 0.35, stems=3, base=0.01)


# --------------------------------------------------------------- grass
def grass(k, h, n, w, c, tip, deep, r=0.05, lean=(0.12, 0.8), arch=0.5, heads=0, strays=0):
    """Blades out of one crown, the outer ones arching over. n: how many, by level."""
    plant(k)
    k.ao = 0.2
    p = leaf_part(k, c, 30)
    g = (1.0, 1.7, 2.9)[k.lod]
    m = n[k.lod]
    for i in range(m + (strays if k.lod == 0 else 0)):
        stray = i >= m
        a = i * 2.39996 + k.r(-0.4, 0.4)
        u = (i + 0.5) / m
        le = lean[0] + (lean[1] - lean[0]) * min(1, u) * k.r(0.75, 1.15)
        L = h * k.r(0.72, 1.12) * (0.55 if stray else 1)
        d = v3(math.cos(a), 0, math.sin(a))
        s = v3(-math.sin(a), 0, math.cos(a)) * w * g * 0.5
        o = d * (r * k.r(0.3, 1) if not stray else h * k.r(0.35, 0.7)) + v3(0, -0.04, 0)
        cc = mix(col(c), col(tip), k.r(0, 0.6)) * k.r(0.86, 1.1)
        tone = tuple
        p0, p2 = o, o + d * L * le + v3(0, L * (1 - arch * le * le), 0)
        if k.lod == 0 and L > 0.2:
            p1 = o + d * L * le * 0.4 + v3(0, L * (0.62 - 0.05 * le), 0)
            corner(k, p, [p0 - s, p0 + s, p1 + s * 0.85, p1 - s * 0.85, p2], [(0, 3, 2), (0, 2, 1), (3, 4, 2)], tone((0.5, 0.5, 0.98, 1.02, 1.2)), cc)
            if i < heads:
                # a seed head: a slim diamond at the end of a stalk
                e = norm(p2 - p1)
                q = np.cross(e, norm(s)) * 0.016
                b = p2 - e * 0.02
                corner(k, p, [b, b + e * 0.07 + s * 0.9 + q, b + e * 0.2, b + e * 0.07 - s * 0.9 - q], [(0, 3, 2), (0, 2, 1)], (0.9, 1.15, 1.3, 1.05), tip)
        else:
            corner(k, p, [p0 - s, p0 + s, p2], [(0, 2, 1)], tone((0.55, 0.55, 1.15)), cc)


@piece('grass_a', seed=31)
def grass_a(k):
    """The tuft that is everywhere: dry straw."""
    grass(k, 0.5, (11, 8, 5), 0.028, STRAW, STRAW_TIP, STRAW_DEEP, strays=1)


@piece('grass_b', seed=32)
def grass_b(k):
    """A short one."""
    grass(k, 0.32, (12, 7, 5), 0.024, STRAW, STRAW_TIP, STRAW_DEEP, lean=(0.2, 0.95), strays=2)


@piece('grass_c', seed=33)
def grass_c(k):
    """A green one, stiff and pointed, where there is water under the sand."""
    grass(k, 0.46, (17, 9, 6), 0.04, GREEN, 0xB6B65E, 0x4C5426, lean=(0.1, 0.95), arch=0.3)


@piece('bunch', seed=34)
def bunch(k):
    """An old clump, waist high, bleached, its long blades arched over and gone to seed."""
    grass(k, 0.92, (23, 13, 8), 0.034, STRAW, STRAW_TIP, STRAW_DEEP, r=0.1, lean=(0.05, 0.72), arch=0.62, heads=6)


# --------------------------------------------------------------- prickly pear
def pad(k, r, c, spines=5, ty=0.0):
    """One pad standing on its foot, flat to z: an egg cut in facets, thick in the middle."""
    n = 9 if k.lod == 0 else 7 if k.lod == 1 else 4
    t = r * 0.2
    rim = []
    for i in range(n):
        a = (i + 0.5) / n * math.tau - math.pi / 2
        u = math.sin(a) * 0.5 + 0.5
        w = 0.56 + 0.44 * u ** 0.7
        rim.append((math.cos(a) * r * 0.86 * w * k.r(0.95, 1.05), r * 1.06 * (1 + math.sin(a)) * k.r(0.98, 1.02)))
    p = k.part('leaf', col(c) * k.r(0.9, 1.1), 0.06, None, 14)
    if k.lod == 0:
        ins = [(x * 0.6, r * 1.06 + (y - r * 1.06) * 0.6) for x, y in rim]
        rows = [[(x, y, 0) for x, y in rim], [(x, y, t * 0.8) for x, y in ins]]
        o = k.put(p, rows[0] + rows[1] + [(x, y, -t * 0.8) for x, y in ins] + [(0, r * 1.1, t), (0, r * 1.1, -t)])
        for i in range(n):
            q = (i + 1) % n
            low = 0.72 if rim[i][1] + rim[q][1] < r * 0.8 else 1.12
            tones = (low, low, 0.98, 0.98)
            p.f.append(((o + i, o + q, o + n + q, o + n + i), False, tones, None))
            p.f.append(((o + q, o + i, o + 2 * n + i, o + 2 * n + q), False, tones, None))
            p.f.append(((o + n + i, o + n + q, o + 3 * n), False, None, None))
            p.f.append(((o + 2 * n + q, o + 2 * n + i, o + 3 * n + 1), False, None, None))
        # spines in twos, thrown out from the eyes of it
        sp = leaf_part(k, SPINE)
        for i in range(spines):
            sz = 1 if i % 3 else -1
            x, y = k.r(-0.5, 0.5) * r, r * k.r(0.5, 1.7)
            b = v3(x, y, sz * t * 0.86)
            for _ in range(2):
                e = b + norm(v3(k.r(-1, 1), k.r(-0.2, 1), sz * 1.3)) * r * k.r(0.16, 0.26)
                corner(k, sp, [b + v3(0.004, 0, 0), b - v3(0.004, 0, 0), e], [(0, 1, 2), (2, 1, 0)], (0.9, 0.9, 1.1), SPINE)
    else:
        o = k.put(p, [(x, y, 0) for x, y in rim] + [(0, r * 1.1, t), (0, r * 1.1, -t)])
        for i in range(n):
            q = (i + 1) % n
            low = 0.75 if rim[i][1] + rim[q][1] < r * 0.8 else 1.12
            p.f.append(((o + i, o + q, o + n), False, (low, low, 0.98), None))
            p.f.append(((o + q, o + i, o + n + 1), False, (low, low, 0.98), None))


def fruit(k, s):
    if k.lod == 2:
        k.lathe([(0.045 * s, 0.0), (0, 0.11 * s)], 3, 'leaf', FRUIT, 0.12, 14)
        return
    n = 6 if k.lod == 0 else 4
    k.lathe([(0.018 * s, 0.0), (0.04 * s, 0.045 * s), (0.036 * s, 0.085 * s), (0.02 * s, 0.1 * s), (0, 0.09 * s)] if k.lod == 0 else [(0.02 * s, 0), (0.042 * s, 0.06 * s), (0, 0.1 * s)], n, 'leaf', FRUIT, 0.12, 14)


def pear(k, build):
    """Pads on pads. `build` is a tree: (r, turn, lean, tilt, fruits, [children at (side, ...)])."""
    plant(k)
    k.ao = 0.45
    k.reach = 0.4

    def grow(node, depth):
        r, fr, kids = node
        pad(k, r, mix(col(PEAR), col(CACTUS), 0.25 + 0.2 * depth) * (0.86 + 0.09 * depth), 7 if r > 0.17 else 5)
        for x in fr:
            a = x * 1.15
            with k.at(math.sin(a) * r * 0.86, r * (1.06 + 1.04 * math.cos(a)), 0, rz=-a * 0.8, rx=k.r(-0.2, 0.2)):
                if k.lod < 2 or x == fr[0]:
                    fruit(k, 1.15 if k.lod < 2 else 1.5)
        for side, turn, tilt, child in kids:
            a = side * 1.15
            with k.at(math.sin(a) * r * 0.8, r * (1.04 + 0.98 * math.cos(a)), 0, ry=turn, rz=-a * 0.75, rx=tilt):
                grow(child, depth + 1)

    for x, z, ry, lean, roll, node in build:
        with k.at(x, -0.04, z, ry=ry, rx=lean, rz=roll):
            grow(node, 0)


@piece('pear_1', seed=41)
def pear_1(k):
    """The painted one: a big pad with a wing each side, its crown in fruit."""
    pear(k, [
        (0, 0, 0.1, 0.0, -0.06, (0.24, [0.1], [
            (-0.72, 0.5, 0.1, (0.16, [0.1, 0.8], [])),
            (0.74, -0.35, -0.1, (0.2, [0.75], [(0.35, 0.3, 0.1, (0.15, [-0.4, 0.4], []))])),
            (0.05, 0.2, 0.05, (0.19, [-0.65, 0.05, 0.7], [])),
        ])),
        (-0.26, 0.08, 0.6, 0.1, 0.42, (0.19, [], [(-0.3, 0.4, 0.0, (0.13, [0.0], []))])),
        (0.25, 0.1, -0.5, 0.16, -0.45, (0.2, [0.9], [(0.3, -0.3, 0.1, (0.14, [0.1], []))])),
        (0.05, 0.22, 0.2, 0.5, -0.1, (0.14, [], [])),
    ])


@piece('pear_2', seed=42)
def pear_2(k):
    """A low one, wider than it is high."""
    pear(k, [
        (-0.2, 0, 0.2, 0.1, 0.3, (0.2, [0.0], [(-0.5, 0.6, 0.1, (0.16, [0.3], [])), (0.6, -0.4, 0.0, (0.15, [0.1], []))])),
        (0.24, 0.05, -0.4, 0.15, -0.35, (0.21, [-0.3], [(0.55, 0.4, 0.1, (0.16, [0.5, -0.1], []))])),
        (0.02, -0.2, 1.2, -0.4, 0.1, (0.17, [0.2], [])),
        (0.0, 0.24, 0.1, 0.5, 0.05, (0.16, [], [])),
    ])


@piece('pear_3', seed=43)
def pear_3(k):
    """A young one, or an old one eaten down: four pads."""
    pear(k, [
        (0, 0, 0.3, 0.05, 0.1, (0.2, [], [(-0.35, 0.5, 0.1, (0.17, [0.1], [])), (0.7, -0.5, 0.0, (0.14, [0.3], []))])),
        (0.2, 0.12, -0.7, 0.35, -0.4, (0.15, [], [])),
    ])


# --------------------------------------------------------------- saguaro
def ribbed(k, pts, radii, ribs, c, spines=0, tone=(0.62, 1.0)):
    """A pleated column through points, closed over at the top."""
    P = [v3(*p) for p in pts]
    n = ribs * 2
    d = norm(P[1] - P[0])
    u = norm(np.cross(d, v3(0.13, 0.05, 1)))
    rows, cols = [], []
    H = len(P) - 1
    for i, p in enumerate(P):
        dn = norm((P[min(H, i + 1)] - P[max(0, i - 1)]))
        u = norm(u - dn * np.dot(u, dn))
        w = np.cross(dn, u)
        row, cc = [], []
        for j in range(n):
            a = j / n * math.tau
            crest = j % 2 == 0
            r = radii[i] * (1.0 if crest else 0.78 if k.lod == 0 else 0.86)
            row.append(p + (u * math.cos(a) + w * math.sin(a)) * r)
            t = i / H
            base = mix(col(c), col(CACTUS_TIP), max(0, t - 0.55) * 1.1)
            cc.append(base * (tone[1] * (0.82 + 0.2 * t) if crest else tone[0] * (0.8 + 0.3 * t)))
        rows.append(row)
        cols.append(cc)
    p = k.part('leaf', c, 0.06, None, 34 if k.lod == 0 else 50)
    for r_, c_ in zip(rows, cols):
        k.put(p, [rooted(q) for q in r_])
        p.vcol = (p.vcol or []) + c_
    for i in range(H):
        for j in range(n):
            q = (j + 1) % n
            p.f.append(((i * n + j, i * n + q, (i + 1) * n + q, (i + 1) * n + j), False, None, None))
    top = k.put(p, [P[-1] + norm(P[-1] - P[-2]) * radii[-1] * 0.55])
    p.vcol.append(col(CACTUS_TIP) * 1.02)
    for j in range(n):
        p.f.append(((H * n + j, H * n + (j + 1) % n, top), False, None, None))
    if spines and k.lod == 0:
        sp = leaf_part(k, SPINE)
        for s in range(spines):
            i = 1 + int(k.r(0, H - 1.01))
            t = k.r()
            j = int(k.r(0, ribs)) * 2
            at = rows[i][j] * (1 - t) + rows[i + 1][j] * t
            ax = P[i] * (1 - t) + P[i + 1] * t
            o = norm(at - ax)
            q = norm(np.cross(o, v3(0, 1, 0))) * 0.022
            corner(k, sp, [at - q + o * 0.02, at + v3(0, 0.02, 0), at + q + o * 0.02, at - v3(0, 0.02, 0)], [(0, 3, 1), (3, 2, 1)], (1, 0.8, 1, 0.8), SPINE)


def saguaro(k, h, r, arms, lean=(0.0, 0.0)):
    """A trunk with a rounded crown, and arms that each turn their own elbow. arms: (turn, height, reach, rise, size)."""
    plant(k)
    k.ao = 0.7
    k.reach = 0.5
    lx, lz = lean
    ts = [(-0.045, 0.88), (0.1, 0.94), (0.3, 1.04), (0.55, 1.06), (0.78, 1.0), (0.92, 0.88), (0.975, 0.66), (1.0, 0.36)] if k.lod == 0 else [(-0.05, 0.9), (0.4, 1.05), (0.9, 0.92), (1.0, 0.45)] if k.lod == 1 else [(-0.03, 0.95), (0.93, 0.95), (1.0, 0.4)]
    ribbed(k, [(lx * t * t, h * t, lz * t * t) for t, _ in ts], [r * q for _, q in ts], (12, 6, 3)[k.lod], CACTUS, int(h * 16))
    for turn, y, reach, rise, s in arms:
        c, sn = math.cos(turn), math.sin(turn)
        ar = r * s
        o = v3(lx, 0, lz) * (y / h) ** 2
        q = lambda d, yy: o + v3(c * d, yy, sn * d)
        R = r + reach
        if k.lod == 0:
            path = [q(r * 0.4, y), q(r + reach * 0.35, y - 0.03), q(R - ar * 0.55, y + ar * 0.35), q(R, y + ar * 1.7), q(R + 0.02, y + rise * 0.55), q(R + 0.03, y + rise * 0.86), q(R + 0.03, y + rise * 0.96), q(R + 0.03, y + rise)]
            rad = [0.86, 0.95, 1.0, 1.0, 1.02, 0.92, 0.7, 0.38]
        elif k.lod == 1:
            path = [q(r * 0.5, y), q(R - ar * 0.4, y + ar * 0.2), q(R, y + ar * 1.8), q(R + 0.03, y + rise * 0.9), q(R + 0.03, y + rise)]
            rad = [0.9, 1.0, 1.0, 0.92, 0.42]
        else:
            path = [q(r * 0.5, y), q(R, y + ar * 0.8), q(R + 0.03, y + rise)]
            rad = [0.9, 1.0, 0.7]
        ribbed(k, path, [ar * x for x in rad], (8, 4, 2)[k.lod], CACTUS, int(rise * 12))


@piece('saguaro_1', seed=51)
def saguaro_1(k):
    """A young spear."""
    saguaro(k, 2.6, 0.24, [], (0.05, 0.02))


@piece('saguaro_2', seed=52)
def saguaro_2(k):
    """One arm."""
    saguaro(k, 4.2, 0.28, [(0.2, 1.75, 0.42, 1.35, 0.68)], (-0.06, 0.04))


@piece('saguaro_3', seed=53)
def saguaro_3(k):
    """Two, at different heights."""
    saguaro(k, 5.4, 0.32, [(0.1, 2.0, 0.5, 2.0, 0.66), (3.0, 2.75, 0.44, 1.35, 0.6)], (0.08, -0.05))


@piece('saguaro_4', seed=54)
def saguaro_4(k):
    """The old one: four, no two elbows level."""
    saguaro(k, 6.6, 0.37, [(0.0, 2.35, 0.6, 2.7, 0.66), (3.3, 2.9, 0.52, 2.35, 0.64), (1.75, 3.5, 0.42, 1.5, 0.56), (5.0, 4.0, 0.36, 1.05, 0.5)], (0.1, 0.06))


# --------------------------------------------------------------- mesquite (c06b-mesquite.jpg)
BARK = 0x7A4A34
BLEACHED = 0xB59A78
OLIVE = 0x72743E
HONEY = 0xB49A4C


def limb(k, path, r0, r1, sides, c, turn=0.5, end=False):
    """A gnarled round: rings of uneven corners, each turned a little on the last, so the bark's planes twist."""
    P = [v3(*q) for q in path]
    n = len(P)
    p = leaf_part(k, c, 6)
    prev = v3(0.2, 0.1, 1)
    for i, q in enumerate(P):
        d = norm(P[min(i + 1, n - 1)] - P[max(i - 1, 0)])
        s = norm(prev - d * np.dot(prev, d))
        prev = s
        t = np.cross(d, s)
        u = i / (n - 1)
        r = r0 + (r1 - r0) * u ** 0.8
        ring, tones = [], []
        for j in range(sides):
            a = j / sides * math.tau + turn * i
            w = r * (k.r(0.82, 1.2) if k.lod == 0 else 1)
            ring.append(rooted(q + (s * math.cos(a) + t * math.sin(a)) * w))
            tones.append(col(c) * ((0.78 if j % 2 else 1.08) * (0.72 + 0.4 * u)))
        k.put(p, ring)
        p.vcol = (p.vcol or []) + tones
        if i:
            for j in range(sides):
                b = (j + 1) % sides
                p.f.append((((i - 1) * sides + j, (i - 1) * sides + b, i * sides + b, i * sides + j), False, None, None))
    if end:
        o = k.put(p, [P[-1] + norm(P[-1] - P[-2]) * r1 * 3])
        p.vcol.append(col(c) * 1.2)
        for j in range(sides):
            p.f.append((((n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides, o), False, None, None))


def crown(k, at, r, h, out, c=OLIVE):
    """A flat head of leaf: folded planes over a dark belly, its rim cut into teeth that hang, longest on
    the side away from the tree (`out`, an angle)."""
    n = (9, 6, 5)[k.lod]
    p = leaf_part(k, c, 6)
    a0 = k.r(0, 6.3)
    x, y, z = at
    C = col(c)
    H = col(HONEY)
    rim, mid, cr, cm = [], [], [], []
    # its own axes: longer across than out, and tipped down on the outer side
    co, so = math.cos(out), math.sin(out)
    wide = k.r(1.08, 1.3)

    def put_(a, q, up):
        u, v = math.cos(a) * q * 1.02, math.sin(a) * q * wide
        return (x + u * co - v * so, y + up - max(0, u) * 0.16, z + u * so + v * co)

    a0 -= out
    for i in range(n):
        a = a0 + i / n * math.tau
        q = r * (k.r(0.92, 1.2) if i % 2 else k.r(0.62, 0.9))
        rim.append(put_(a, q, h * k.r(-0.25, 0.25)))
        cr.append(mix(C, H, k.r(0, 0.3)) * k.r(0.8, 1.05))
        b = a + math.pi / n
        q = r * k.r(0.4, 0.72)
        mid.append(put_(b, q, h * k.r(0.55, 1.0)))
        cm.append(mix(C, H, k.r(0, 0.32)) * k.r(0.82, 1.22))
    top = put_(math.pi, r * k.r(0.05, 0.25), h * 1.08)
    bot = (x, y - h * 0.12, z)
    if k.lod == 2:
        k.put(p, rim + [top, bot])
        p.vcol = cr + [mix(C, H, 0.2) * 1.1, C * 0.38]
        for i in range(n):
            q = (i + 1) % n
            p.f += [((i, n, q), False, None, None), ((q, n + 1, i), False, None, None)]
        return
    k.put(p, rim + mid + [top, bot])
    p.vcol = cr + cm + [mix(C, H, 0.25) * 1.12, C * 0.36]
    for i in range(n):
        q = (i + 1) % n
        p.f += [
            ((i, n + i, q), False, None, None),
            ((q, n + i, n + q), False, None, None),
            ((n + i, 2 * n, n + q), False, None, None),
            ((q, 2 * n + 1, i), False, (0.55, 1, 0.55), None),
        ]
    # the fringe: toothed fans hung from the rim
    f = leaf_part(k, c, 6)
    for i in range(n):
        a = a0 + (i + 0.5) / n * math.tau
        far = max(0, math.cos(a))
        if far < (0.5 if k.lod else 0.12) and (k.lod or i % 3):
            continue
        a += out
        A, B = v3(*rim[i]), v3(*rim[(i + 1) % n])
        o = v3(math.cos(a), 0, math.sin(a))
        L = r * (0.2 + 0.36 * far) * k.r(0.7, 1.3)
        m = (A + B) / 2
        t1 = A * 0.7 + B * 0.3 + o * L * 0.45 - v3(0, L * 0.8, 0)
        t2 = A * 0.25 + B * 0.75 + o * L * 0.6 - v3(0, L * k.r(0.5, 1.0), 0)
        ca, cb = mix(C, H, 0.1) * 0.84, mix(C, H, 0.7) * 1.05
        if k.lod == 0:
            corner(k, f, [A, m, t1], [(0, 1, 2)], (1, 1, 1), 0xFFFFFF)
            f.vcol[-3:] = [ca, ca, cb]
            corner(k, f, [m, B, t2], [(0, 1, 2)], (1, 1, 1), 0xFFFFFF)
            f.vcol[-3:] = [ca, ca, cb]
        else:
            corner(k, f, [A, B, t1], [(0, 1, 2)], (1, 1, 1), 0xFFFFFF)
            f.vcol[-3:] = [ca, ca, cb]


def mesquite(k, trunks, twigs, crowns, live=True):
    """trunks: (path, r0, r1), from the soil. twigs: paths from a trunk to a crown. crowns: (x, y, z, r)."""
    plant(k)
    k.ao = 0.5
    k.reach = 0.7
    c = BARK if live else BLEACHED
    for path, r0, r1 in trunks:
        pts = path if k.lod == 0 else [path[0]] + path[2::2] + ([path[-1]] if len(path) % 2 == 0 else []) if k.lod == 1 else [path[0], path[len(path) // 2], path[-1]]
        pts = [tuple(q) for q in pts]
        limb(k, [(pts[0][0] * 1.25, -0.12, pts[0][2] * 1.25)] + pts[1:], r0 * (1.25 if k.lod == 0 else 1.1), r1, (5, 4, 3)[k.lod], c, (0.35, 0.2, 0)[k.lod], not live)
        if k.lod == 0:
            # a root heaved out of the ground beside it
            x, _, z = path[0]
            a = math.atan2(z, x) + 0.5
            limb(k, [(x, 0.2, z), (x + math.cos(a) * 0.32, 0.07, z + math.sin(a) * 0.32), (x + math.cos(a) * 0.66, -0.06, z + math.sin(a) * 0.66)], r0 * 0.6, r0 * 0.2, 3, c, 0)
    for path, r in twigs if k.lod < 2 or not live else [q for q in twigs if q[1] >= 0.05]:
        pts = path if k.lod == 0 else [path[0], path[-1]]
        limb(k, pts, r, r * (0.5 if live else 0.3), 3, c, 0.3, not live)
        if not live:
            # each ends in a fork, broken to points
            e, b = v3(*path[-1]), v3(*path[-2])
            d = norm(e - b)
            q = norm(np.cross(d, v3(0.2, 1, 0.1)))
            for sg in (1, -1):
                w = norm(d * 0.8 + q * 0.55 * sg + v3(0, 0.35, 0))
                limb(k, [tuple(e - d * 0.06), tuple(e + w * 0.3), tuple(e + w * k.r(0.5, 0.75) + v3(0, 0.1, 0))][:: 1 if k.lod < 2 else 2], r * 0.42, r * 0.14, 3, c, 0.3, k.lod < 2)
    if live:
        for x, y, z, r in crowns:
            crown(k, (x, y, z), r * 1.08, r * 0.3, math.atan2(z, x))


FAN = dict(
    trunks=[
        ([(-0.14, 0, 0.12), (-0.42, 0.3, 0.2), (-0.62, 0.62, 0.34), (-0.7, 0.92, 0.36), (-1.1, 1.22, 0.5), (-1.62, 1.36, 0.62)], 0.2, 0.075),
        ([(0.06, 0, -0.16), (0.2, 0.34, -0.26), (0.12, 0.72, -0.42), (-0.1, 1.06, -0.46), (0.0, 1.44, -0.34), (0.26, 1.84, -0.24)], 0.21, 0.08),
        ([(0.2, 0, 0.1), (0.46, 0.3, 0.22), (0.72, 0.6, 0.2), (1.04, 0.84, 0.06), (1.42, 1.0, -0.06), (1.72, 1.3, -0.12)], 0.19, 0.07),
    ],
    twigs=[
        ([(-1.55, 1.34, 0.6), (-1.85, 1.44, 0.66), (-2.12, 1.46, 0.7)], 0.05),
        ([(-0.74, 0.96, 0.38), (-0.86, 1.36, 0.1), (-1.06, 1.74, -0.2)], 0.075),
        ([(0.24, 1.8, -0.24), (0.4, 2.02, -0.2), (0.34, 2.2, -0.1)], 0.07),
        ([(-0.04, 1.3, -0.4), (-0.12, 1.5, -0.86), (-0.2, 1.62, -1.24)], 0.055),
        ([(1.68, 1.26, -0.12), (1.92, 1.5, -0.3), (2.14, 1.68, -0.4)], 0.055),
        ([(1.2, 0.92, 0.02), (1.3, 1.14, 0.46), (1.32, 1.26, 0.84)], 0.055),
        ([(-0.86, 1.4, 0.08), (-1.2, 1.56, 0.0), (-1.4, 1.72, 0.06)], 0.035),
        ([(1.92, 1.5, -0.3), (2.3, 1.52, -0.1), (2.46, 1.64, 0.0)], 0.03),
    ],
    crowns=[(-2.1, 1.44, 0.72, 0.68), (-1.12, 1.76, -0.16, 0.8), (0.36, 2.18, -0.08, 1.12), (-0.2, 1.6, -1.32, 0.76), (2.16, 1.68, -0.38, 0.76), (1.34, 1.24, 0.96, 0.84)],
)
WIND = dict(
    trunks=[
        ([(-0.3, 0, 0.12), (-0.62, 0.26, 0.2), (-0.72, 0.6, 0.3), (-0.6, 0.94, 0.38), (-0.74, 1.2, 0.5)], 0.19, 0.075),
        ([(-0.02, 0, -0.1), (-0.2, 0.36, -0.12), (-0.02, 0.78, -0.1), (0.4, 1.18, -0.04), (0.98, 1.5, 0.04), (1.6, 1.86, 0.06)], 0.23, 0.08),
        ([(0.16, 0, 0.1), (0.02, 0.3, 0.32), (0.22, 0.7, 0.5), (0.7, 1.0, 0.74), (1.3, 1.1, 0.92)], 0.17, 0.06),
    ],
    twigs=[
        ([(-0.72, 1.16, 0.48), (-1.0, 1.32, 0.56), (-1.24, 1.36, 0.6)], 0.055),
        ([(0.2, 0.98, -0.07), (0.1, 1.36, -0.36), (0.16, 1.66, -0.62)], 0.07),
        ([(1.54, 1.82, 0.06), (1.82, 2.08, 0.02), (1.98, 2.2, -0.04)], 0.07),
        ([(1.0, 1.52, 0.04), (1.5, 1.6, -0.42), (1.94, 1.62, -0.8)], 0.055),
        ([(1.24, 1.08, 0.9), (1.56, 1.14, 1.06), (1.82, 1.2, 1.14)], 0.05),
        ([(0.72, 1.36, 0.0), (0.7, 1.62, 0.36), (0.74, 1.76, 0.56)], 0.05),
        ([(1.82, 2.08, 0.02), (2.3, 2.14, 0.1), (2.6, 2.1, 0.12)], 0.035),
    ],
    crowns=[(-1.26, 1.32, 0.62, 0.78), (0.14, 1.68, -0.68, 0.84), (2.04, 2.16, 0.0, 1.14), (2.06, 1.6, -0.96, 0.76), (1.94, 1.18, 1.2, 0.72), (0.76, 1.74, 0.66, 0.7)],
)
FORK = dict(
    trunks=[
        ([(-0.16, 0, 0.1), (-0.12, 0.26, 0.06), (-0.5, 0.56, 0.0), (-0.96, 0.86, -0.08), (-1.24, 1.24, -0.12), (-1.2, 1.62, -0.1)], 0.22, 0.08),
        ([(0.14, 0, -0.06), (0.3, 0.28, 0.0), (0.72, 0.56, 0.1), (1.1, 0.92, 0.16), (1.52, 1.26, 0.2), (1.86, 1.5, 0.22)], 0.22, 0.08),
        ([(0.04, 0, 0.2), (0.14, 0.24, 0.42), (0.06, 0.52, 0.74), (0.2, 0.84, 1.0)], 0.14, 0.06),
    ],
    twigs=[
        ([(-1.2, 1.58, -0.1), (-1.1, 1.8, -0.06), (-1.12, 1.94, 0.0)], 0.07),
        ([(-0.86, 0.8, -0.06), (-1.3, 1.02, 0.36), (-1.74, 1.18, 0.6)], 0.06),
        ([(-1.22, 1.3, -0.12), (-1.0, 1.42, -0.56), (-0.82, 1.5, -0.9)], 0.05),
        ([(1.84, 1.48, 0.22), (2.0, 1.66, 0.2), (2.1, 1.78, 0.16)], 0.065),
        ([(1.3, 1.08, 0.18), (1.3, 1.44, -0.22), (1.26, 1.7, -0.48)], 0.06),
        ([(1.0, 0.82, 0.14), (1.5, 0.92, 0.62), (1.92, 1.08, 0.96)], 0.05),
        ([(0.18, 0.8, 0.96), (0.14, 1.06, 1.2), (0.2, 1.2, 1.36)], 0.05),
    ],
    crowns=[(-1.14, 1.94, 0.0, 1.06), (-1.84, 1.16, 0.68, 0.74), (-0.78, 1.5, -1.0, 0.68), (2.12, 1.76, 0.16, 0.98), (1.24, 1.72, -0.58, 0.78), (2.0, 1.04, 1.04, 0.68), (0.2, 1.2, 1.46, 0.64)],
)


@piece('mesquite_a', seed=61)
def mesquite_a(k):
    """The fan."""
    mesquite(k, **FAN)


@piece('mesquite_b', seed=62)
def mesquite_b(k):
    """Leaned over by the wind."""
    mesquite(k, **WIND)


@piece('mesquite_c', seed=63)
def mesquite_c(k):
    """The open fork."""
    mesquite(k, **FORK)


@piece('mesquite_dead', seed=64)
def mesquite_dead(k):
    """The fork, dead: bare to its points against the sky."""
    mesquite(k, FORK['trunks'], FORK['twigs'] + FAN['twigs'][1:4:2], [], live=False)
