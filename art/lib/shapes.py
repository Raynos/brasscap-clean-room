# Things more than one pack is made of: crates, barrels, sacks, wheels, poles, tins, bottles, chain.
import math

from kit import *


def spin(n, r, y=0.0, a0=0.0):
    return [(math.cos(a0 + i / n * math.tau) * r, y, math.sin(a0 + i / n * math.tau) * r) for i in range(n)]


# ------------------------------------------------------------------ crates
def packing(k, hx, y, hz, stalks=46):
    """Straw packed in an open crate: a lumpy bed and loose stalks over the edge."""
    n = 5 if k.lod == 0 else 2
    rows = []
    for j in range(n + 1):
        rows.append([((i / n * 2 - 1) * hx, y + k.r(-0.03, 0.03) - 0.03 * max(abs(i / n * 2 - 1), abs(j / n * 2 - 1)), -(j / n * 2 - 1) * hz) for i in range(n + 1)])
    k.sheet(rows, 'cloth', 0xC09A4C, both=False, limit=20)
    if k.lod == 0:
        straws(k, stalks, lambda: (k.r(-hx, hx), y - 0.005, k.r(-hz, hz)), 0.55)


def straws(k, n, where, lift=0.3, lo=0.06, hi=0.15, c=0xD0AC60, w=0.0035):
    """Loose stalks lying every way."""
    for _ in range(n):
        p = v3(*where())
        a = k.r(0, math.tau)
        L = k.r(lo, hi)
        q = v3(math.cos(a), k.r(-0.05, lift), math.sin(a)) * L
        s = v3(-math.sin(a), 0, math.cos(a)) * w
        m = k.part('cloth', shade(c, k.r(0.7, 1.25)), 0.05, None)
        m.decal = True
        m.dusty = 0.3
        k.put(m, [p - s, p + s, p + q + s * 0.6, p + q - s * 0.6])
        m.f += [((0, 1, 2, 3), False, None, None), ((3, 2, 1, 0), False, None, None)]


def crate_box(k, W, H, D, c=PINE, rows=4, brace=True, lid=True, straw=False):
    """A shipping crate about the origin, W x H x D over all: planks in two tones let in behind a heavy
    frame, a brace across each face, a few large bolts (docs/v3/art/packs/a-proof.jpg)."""
    s = min(1.0, max(0.62, min(W, H, D) / 0.95))
    fw, ft, t = 0.108 * s, 0.036 * s, 0.018  # the frame's width, how proud it stands, a plank
    fr = shade(c, 1.1)
    if k.lod >= 2:
        # the planks let in, a flat frame before them on each side, a bar across it: some forty crates stand within
        # sight of Main Street, and it is the corners held that count (field.ts), so few and shared
        k.box(0, H / 2 - 0.005, 0, W - ft * 2, H - 0.012, D - ft * 2, shade(c, 0.86) if not straw else 0xB08E48)
        if lid:
            k.mesh([(-W / 2, H, D / 2), (W / 2, H, D / 2), (W / 2, H, -D / 2), (-W / 2, H, -D / 2)], [(0, 1, 2, 3)], 'wood', shade(c, 0.98))
        for a, w, d in ((0, W, D), (math.pi, W, D), (math.pi / 2, D, W), (-math.pi / 2, D, W)):
            with k.at(ry=a):
                x, z, e = w / 2 - fw, d / 2, fw * 0.5
                ring = [(-w / 2, 0, z), (w / 2, 0, z), (w / 2, H, z), (-w / 2, H, z), (-x, fw, z), (x, fw, z), (x, H - fw, z), (-x, H - fw, z)]
                k.mesh(ring, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'wood', fr).keep = True
                if brace:
                    z -= 0.006
                    k.mesh([(-x - e, fw + e * 0.4, z), (-x + e, fw - e * 0.4, z), (x + e, H - fw - e * 0.4, z), (x - e, H - fw + e * 0.4, z)], [(0, 1, 2, 3)], 'wood', shade(c, 1.04)).keep = True
        return
    top = H - ft * 0.8 if lid else H
    bh = top / rows
    for a, w, d, front in ((0, W, D, True), (math.pi, W, D, True), (math.pi / 2, D, W, False), (-math.pi / 2, D, W, False)):
        hw = w / 2 if front else w / 2 - ft
        zf, zp = d / 2 - ft / 2, d / 2 - ft - t / 2
        pw = fw if front else fw - ft
        with k.at(ry=a):
            for i in range(rows):
                y = bh * (i + 0.5)
                bd = k.board((-hw + 0.012, y, zp), (hw - 0.012, y, zp), bh - 0.006, t, (0, 0, 1), shade(c, 0.98 if (i + front) % 2 else 0.84), seg=1, ends=0, tint=0.1)
                if k.r() < 0.35:
                    q = k.rnd.choice([-1, 1])
                    k.split((q * (hw - pw), y + k.r(-0.3, 0.3) * bh, zp + t / 2), (-q, 0.03, 0), (0, 0, 1), k.r(0.08, 0.2), 0.005, bd.col)
            for y in (fw / 2, top - fw / 2):
                k.board((-hw, y, zf), (hw, y, zf), fw, ft, (0, 0, 1), fr, seg=2, ch=0.009 * s, ends=3 if front else 0, endch=front, rough=1.5)
            for sx in (-1, 1):
                k.board((sx * (hw - pw / 2), fw, zf - 0.002), (sx * (hw - pw / 2), top - fw, zf - 0.002), pw, ft, (0, 0, 1), fr, seg=1, ch=0.009 * s, ends=0, rough=1.5)
                for y in (fw * 0.5, top - fw * 0.5):
                    for q in ((0.3, 1.02) if front and a == 0 else (0.42,)):
                        k.nail((sx * (hw - fw * q), y, d / 2), (0, 0, 1), 0.0145 * s, h=0.008 * s)
                for y in (fw * 1.45, top - fw * 1.45):
                    k.nail((sx * (hw - pw / 2), y, d / 2 - 0.002), (0, 0, 1), 0.0145 * s, h=0.008 * s)
            if brace:
                x, e = hw - pw * 0.8, fw * 0.92
                p, q = v3(-x, fw * 0.8, zf - 0.005), v3(x, top - fw * 0.8, zf - 0.005)
                k.board(p, q, e, ft, (0, 0, 1), shade(c, 1.05), seg=2, ch=0.009 * s, ends=0, rough=1.5)
                for m in (0.13, 0.87):
                    k.nail(p + (q - p) * m + v3(0, 0, ft / 2), (0, 0, 1), 0.0145 * s, h=0.008 * s)
    if lid:
        n = 4 if min(W, D) > 0.7 else 3
        y = top - 0.006
        for i in range(n):
            z = ((i + 0.5) / n - 0.5) * (D - fw * 1.4)
            bd = k.board((-W / 2 + fw * 0.7, y, z), (W / 2 - fw * 0.7, y, z), (D - fw * 1.4) / n - 0.006, t, (0, 1, 0), shade(c, 1.0 if i % 2 else 0.88), seg=1, ends=0, tint=0.1)
            if k.r() < 0.4:
                q = k.rnd.choice([-1, 1])
                k.split((q * (W / 2 - fw), y + t / 2, z), (-q, 0, 0.04), (0, 1, 0), k.r(0.1, 0.25), 0.006, bd.col)
        yr = H - ft * 0.4
        for sz in (-1, 1):
            k.board((-W / 2, yr, sz * (D / 2 - fw / 2)), (W / 2, yr, sz * (D / 2 - fw / 2)), fw, ft * 0.8, (0, 1, 0), fr, seg=2, ch=0.008 * s, endch=True, rough=1.5)
            k.board((sz * (W / 2 - fw / 2), yr - 0.003, -D / 2 + fw), (sz * (W / 2 - fw / 2), yr - 0.003, D / 2 - fw), fw, ft * 0.8, (0, 1, 0), fr, seg=1, ch=0.008 * s, ends=0, rough=1.5)
            for sx in (-1, 1):
                k.nail((sx * (W / 2 - fw / 2), H, sz * (D / 2 - fw / 2)), (0, 1, 0), 0.0145 * s, h=0.008 * s)
    if straw:
        packing(k, W / 2 - ft - t, H - 0.07, D / 2 - ft - t)


# ------------------------------------------------------------------ poles
def stick(k, a, b, r0, r1, c, sides=9, seg=4, bend=0.02, mat='wood', caps=3, wob=0.07):
    """A peeled pole, not quite straight and not quite round."""
    a, b = v3(*a), v3(*b)
    if k.lod >= 1:
        sides, seg = (6, 2) if k.lod == 1 else (4, 1)
    d, s, u = frame(a, b, (0, 1, 0))
    p = k.part(mat, c, 0.0, d, 62 if k.lod < 2 else 91)
    ph = k.r(0, 6)
    for i in range(seg + 1):
        q = i / seg
        o = a + (b - a) * q + (s * math.sin(q * 3 + ph) + u * math.cos(q * 4 + ph)) * bend * math.sin(q * math.pi)
        r_ = r0 + (r1 - r0) * q
        k.put(p, [o + (s * math.cos(j / sides * math.tau) + u * math.sin(j / sides * math.tau)) * r_ * (1 + k.r(-wob, wob)) for j in range(sides)])
    for i in range(seg):
        for j in range(sides):
            q = (j + 1) % sides
            p.f.append(((i * sides + j, i * sides + q, (i + 1) * sides + q, (i + 1) * sides + j), False, None, None))
    eg = mix(c, 0xC9A878, 0.35)
    if caps & 1:
        p.f.append((tuple(reversed(range(sides))), False, None, eg))
    if caps & 2:
        p.f.append((tuple(seg * sides + j for j in range(sides)), False, None, eg))
    return p


# ------------------------------------------------------------------ coopering
def barrel_r(q, r, end):
    """The radius of a barrel at q (0 the foot, 1 the head)."""
    return end + (r - end) * (1 - (2 * q - 1) ** 2)


def barrel(k, r=0.35, h=0.92, end=0.29, c=OAK, staves=18, hoops=(0.05, 0.2, 0.36, 0.64, 0.8, 0.95), open_=False, head=None, iron=IRON, hoop_w=0.038, stain=None):
    """A barrel standing on its end: bent staves, driven hoops, the heads let in below the chime."""
    n = staves if k.lod == 0 else (12 if k.lod == 1 else 8)
    if k.lod:
        hoops = tuple(hoops) if k.lod == 1 and len(hoops) < 5 else (hoops[0], hoops[1], hoops[-2], hoops[-1]) if k.lod == 1 else (hoops[1], hoops[-2])
    ys = [0, 0.16, 0.36, 0.64, 0.84, 1] if k.lod == 0 else [0, 0.3, 0.7, 1] if k.lod == 1 else [0, 0.5, 1]
    a1 = math.tau / n
    head = head or shade(c, 1.12)
    if k.lod == 0:
        g = a1 * 0.045
        for i in range(n):
            bc = k.tint(c, 0.1)
            if stain is not None and k.r() < 0.3:
                bc = mix(bc, stain, k.r(0.2, 0.6))
            p = k.part('wood', bc, 0.05, (0, 1, 0), 40)
            m = a1 * i
            lift = k.r(-0.002, 0.002)
            for q in ys:
                R = barrel_r(q, r, end) + lift
                k.put(p, [(math.cos(m + x) * (R - dr), q * h + (k.r(-0.004, 0.004) if q in (0, 1) else 0), math.sin(m + x) * (R - dr)) for x, dr in ((0, 0.007), (g, 0), (a1 / 2, -0.0005), (a1 - g, 0), (a1, 0.007))])
            for j in range(len(ys) - 1):
                for e in range(4):
                    a = j * 5 + e
                    p.f.append(((a, a + 5, a + 6, a + 1), e in (0, 3), None, None))
            # the stave's top edge, and its inside down to the head
            for q, s in ((1, 1), (0, -1)):
                R = barrel_r(q, r, end) + lift
                y = q * h
                pr = k.part('wood', mix(bc, 0xC9A878, 0.25), 0.0, (0, 1, 0), 30)
                k.put(pr, [(math.cos(m + x) * rr, yy, math.sin(m + x) * rr) for x in (0.0, a1) for rr, yy in ((R - 0.003, y), (R - 0.022, y), (R - 0.026, y - s * 0.045))])
                for f in ((0, 1, 4, 3), (1, 2, 5, 4)):
                    pr.f.append((f if s > 0 else f[::-1], False, None, None))
    else:
        cols = None
        p = k.part('wood', c, 0.05, (0, 1, 0), 48 if k.lod == 1 else 91)
        tn = [k.tint(c, 0.1) for _ in range(n)] if k.lod == 1 else [None] * n  # (one colour from far off: its corners are shared)
        for q in ys:
            k.put(p, spin(n, barrel_r(q, r, end), q * h))
        for j in range(len(ys) - 1):
            for i in range(n):
                q = (i + 1) % n
                p.f.append(((j * n + i, (j + 1) * n + i, (j + 1) * n + q, j * n + q), False, None, tn[i]))
    # the heads
    for q, s in ((1, 1), (0, -1)):
        if s < 0 and k.ground:
            continue
        if open_ and s > 0:
            continue
        R = barrel_r(q, r, end) - (0.025 if k.lod == 0 else 0.0)
        y = q * h - s * (0.032 if k.lod == 0 else 0.004)
        if k.lod == 0:
            nb = 5
            for i in range(nb):
                x0, x1 = -R + 2 * R * i / nb + 0.002, -R + 2 * R * (i + 1) / nb - 0.002
                pts = []
                for x, e in ((x0, -1), (x1, -1)):
                    pts.append((x, y, e * math.sqrt(max(0, R * R - x * x))))
                xm = (x0 + x1) / 2
                pts.insert(1, (xm, y, -math.sqrt(R * R - xm * xm)))
                pts += [(xx, yy, -zz) for xx, yy, zz in reversed(pts)]
                p = k.part('wood', k.tint(head, 0.1), 0.0, (0, 0, 1))
                k.put(p, pts)
                p.f.append((tuple(range(6)) if s < 0 else tuple(reversed(range(6))), False, None, None))
        else:
            p = k.part('wood', head, 0.0, (0, 0, 1))
            k.put(p, spin(n, R, y))
            p.f.append((tuple(reversed(range(n))) if s > 0 else tuple(range(n)), False, None, None))
    for q in hoops:
        y = q * h
        w = hoop_w if k.lod < 2 else hoop_w * 2.4
        o = 0.0065 if k.lod == 0 else 0.008
        R0, R1 = barrel_r(max(0, q - w / h / 2), r, end) + o, barrel_r(min(1, q + w / h / 2), r, end) + o
        if k.lod == 0:
            k.lathe([(R0 - 0.006, y - w / 2 - 0.001), (R0, y - w / 2 + 0.002), (R1, y + w / 2 - 0.002), (R1 - 0.006, y + w / 2 + 0.001)], n, 'iron', k.tint(iron, 0.1), 0.35, 40)
            a = k.r(0, math.tau)
            with k.at(0, 0, 0, ry=a):
                k.nail((0, y, (R0 + R1) / 2 * math.cos(a1 / 2) + 0.003), (0, 0, 1), 0.008)
        else:
            k.lathe([(R0, y - w / 2), (R1, y + w / 2)], n, 'iron', iron, 0.3, 48 if k.lod == 1 else 91)


def pail(k, r=0.15, h=0.26, c=OAK, iron=IRON, bail=True, full=None):
    """A stave bucket with a wire bail."""
    n = 14 if k.lod == 0 else 8 if k.lod == 1 else 6
    p = k.part('wood', c, 0.05, (0, 1, 0), 30)
    tn = [k.tint(c, 0.12) for _ in range(n)]
    r0 = r * 0.82
    for R, y in ((r0, 0), (r, h), (r - 0.014, h), (r0 - 0.012, 0.03)):
        k.put(p, spin(n, R, y))
    for j in range(3 if k.lod < 2 else 1):
        for i in range(n):
            q = (i + 1) % n
            p.f.append(((j * n + i, (j + 1) * n + i, (j + 1) * n + q, j * n + q), j == 1, None, tn[i] * (1 if j < 2 else 0.6)))
    f = full if full is not None else shade(c, 0.4)
    y = h * 0.72 if full is not None else 0.03
    R = r0 + (r - r0) * (y / h) - 0.013
    q = k.part('water' if full is not None else 'wood', f, 0.95 if full is not None else 0, None)
    k.put(q, spin(n, R, y))
    q.f.append((tuple(reversed(range(n))), False, None, None))
    if k.lod < 2:
        for qq in (0.2, 0.78):
            R = r0 + (r - r0) * qq + 0.004
            k.lathe([(R - 0.003, qq * h - 0.013), (R, qq * h - 0.011), (R + 0.002, qq * h + 0.011), (R - 0.001, qq * h + 0.013)] if k.lod == 0 else [(R, qq * h - 0.012), (R + 0.002, qq * h + 0.012)], n, 'iron', iron, 0.35, 40)
    if bail and k.lod < 2:
        m = 9 if k.lod == 0 else 4
        k.tube([(math.cos(math.pi * i / m) * r * 1.02, h - 0.02 + math.sin(math.pi * i / m) * r * 0.35, math.sin(math.pi * i / m) * r * 0.75) for i in range(m + 1)], 0.0045, None, 4, 'iron', iron, 0.4, 0)


# ------------------------------------------------------------------ sacks
def sack(k, w=0.42, h=0.62, d=0.3, c=BURLAP, tie=True, slump=0.0, seed=None):
    """A full sack standing up: fat at the foot, creased where it is tied, the neck flopped over."""
    n = 16 if k.lod == 0 else 9 if k.lod == 1 else 6
    prof = [(0.80, 0.0), (0.97, 0.05), (1.02, 0.2), (0.99, 0.42), (0.9, 0.62), (0.68, 0.77), (0.3, 0.855), (0.17, 0.885), (0.28, 0.93), (0.36, 1.0)]
    if not tie:
        prof = [(0.80, 0.0), (0.97, 0.05), (1.02, 0.2), (1.0, 0.42), (0.97, 0.62), (0.95, 0.78), (0.96, 0.88)]
    if k.lod == 1:
        prof = [prof[i] for i in ((0, 2, 4, 5, 7, 9) if tie else (0, 2, 4, 6))]
    elif k.lod == 2:
        prof = [prof[i] for i in ((0, 2, 5, 7) if tie else (0, 3, 6))]
    ph = [k.r(0, 6.28) for _ in range(5)]
    rows = []
    for R, y in prof:
        row = []
        neck = max(0, (y - 0.55) / 0.33) if tie else 0
        for i in range(n):
            a = -i / n * math.tau
            # rounder at the neck, squarer at the belly
            ca, sa = math.cos(a), math.sin(a)
            e = 0.78 if y < 0.6 else 1
            x = math.copysign(abs(ca) ** e, ca) * w / 2
            z = math.copysign(abs(sa) ** e, sa) * d / 2
            f = 1 + 0.035 * math.sin(3 * a + ph[0] + y * 3) + 0.03 * math.sin(5 * a + ph[1] - y * 5)
            f += min(neck, 1) * 0.16 * math.sin(6 * a + ph[2]) * (1 if k.lod == 0 else 0)
            row.append((x * R * f + slump * y * y * 0.3 + 0.01 * math.sin(y * 9 + ph[3]), y * h + 0.012 * math.sin(2 * a + ph[4]) * (0 if y == 0 else 1), z * R * f + slump * 0.5 * y * y * 0.2))
        rows.append(row)
    p = k.sheet(rows, 'cloth', k.tint(c, 0.08), closed=True, both=False, limit=62)
    if not tie:
        # open: a rolled lip and what is in it
        k.tube([v3(*q) for q in rows[-1]], 0.017, None, 5 if k.lod == 0 else 3, 'cloth', shade(c, 1.1), closed=True)
        q = k.part('cloth', 0xC8A050, 0.0, None, 60)
        top = [v3(*x) * v3(0.94, 1, 0.94) - v3(0, 0.03, 0) for x in rows[-1]]
        ctr = sum(top) / len(top) + v3(0, 0.045, 0)
        k.put(q, top + [ctr])
        for i in range(n):
            q.f.append(((i, (i + 1) % n, n), False, None, None))
        return p
    top = k.part('cloth', shade(c, 0.6), 0, None)
    k.put(top, rows[-1])
    top.f.append((tuple(range(n)), False, None, None))
    if k.lod == 0:
        r_ = [v3(*q) * v3(1.12, 1, 1.12) for q in rows[7]]
        for o in (0, 0.012):
            k.tube([q + v3(0, o, 0) for q in r_], 0.0075, None, 5, 'rope', ROPE, closed=True, tones=(1.1, 0.75))
    # the seam up one side
    if k.lod == 0:
        side = [v3(*rows[j][0]) for j in range(1, 6)]
        k.tube([q * v3(1.005, 1, 1) for q in side], 0.005, None, 4, 'cloth', shade(c, 0.72), 0, 0, tones=(1.0, 0.7))
    return p


def sack_flat(k, L=0.68, W=0.42, H=0.2, c=BURLAP, sag=0.0):
    """A full sack lying down: round in the belly, drawn flat to a sewn seam at each end. `sag` drops the ends."""
    c = k.tint(c, 0.08)
    us = (-1, -0.94, -0.72, -0.35, 0.05, 0.42, 0.74, 0.94, 1) if k.lod == 0 else (-1, -0.8, 0, 0.8, 1) if k.lod == 1 else (-1, -0.55, 0.55, 1)
    m = 12 if k.lod == 0 else 8 if k.lod == 1 else 5
    ph = [k.r(0, 6.28) for _ in range(5)]
    rows = []
    for u in us:
        full = max(0.0, 1 - abs(u) ** 3.2) ** 0.5
        h = H * (0.13 + 0.87 * full)
        w = W * (0.94 - 0.07 * full + (0.05 if abs(u) == 1 else 0))
        y0 = H * 0.26 * (1 - full) - sag * u * u
        row = []
        for i in range(m):
            a = -i / m * math.tau
            ca, sa = math.cos(a), math.sin(a)
            z = math.copysign(abs(ca) ** 0.8, ca) * w / 2
            y = math.copysign(abs(sa) ** (0.75 if sa > 0 else 0.5), sa)
            wr = 0 if k.lod else 0.007 * full * math.sin(4 * u + 3 * a + ph[0]) + 0.006 * full * math.sin(9 * u + ph[1] + a)
            if not k.lod and 0.5 < abs(u) < 1:
                # gathers running in from the seam
                wr += 0.006 * math.sin(6 * a + ph[2])
            row.append((u * L / 2 * (1 - (0.03 * (1 - abs(ca)) if abs(u) == 1 else 0)), y0 + h * (0.5 + 0.5 * y) + wr * (1 if sa > -0.5 else 0), z + wr))
        rows.append(row)
    p = k.sheet(rows, 'cloth', c, closed=True, both=False, limit=88)
    n = len(rows) - 1
    p.f.append((tuple(reversed(range(m))) if m > 2 else (), False, (0.8,) * m, None))
    p.f.append((tuple(n * m + i for i in range(m)), False, (0.8,) * m, None))
    if k.lod == 0:
        # stitched across the ends
        for sx in (-1, 1):
            k.tube([(sx * (L / 2 + 0.001), H * 0.33 - sag, q * W / 2) for q in (-0.94, -0.4, 0.2, 0.94)], 0.006, None, 4, 'cloth', shade(ROPE, 0.85), 0, 3, tones=(1.1, 0.7))
    return p


def roll(k, L=1.0, r=0.1, c=CANVAS, ties=(-0.3, 0.3), flat=0.85, tail=True, rope=ROPE):
    """Canvas or a blanket rolled up along x and tied: slumped a little, the last turn's edge showing, a spiral at the ends."""
    c = k.tint(c, 0.06)
    m = 14 if k.lod == 0 else 8 if k.lod == 1 else 5
    if k.lod == 0:
        xs = sorted({-L / 2, L / 2} | {t * L + d for t in ties for d in (-0.045, 0.0, 0.045)} | {0.0})
    elif k.lod == 1:
        xs = sorted({-L / 2, L / 2} | {t * L for t in ties})
    else:
        xs = [-L / 2, L / 2]
    ph = k.r(0, 6)
    rows = []
    for x in xs:
        pin = min([abs(x - t * L) for t in ties] or [1])
        R = r * (0.88 if pin < 0.01 else 1.0) * (1 + (0.02 * math.sin(x * 9 + ph)))
        rows.append([(x, R * flat - math.sin(i / m * math.tau) * R * flat, math.cos(i / m * math.tau) * R) for i in range(m)])
    p = k.sheet(rows, 'cloth', c, closed=True, both=False, limit=70)
    n = len(rows) - 1
    # the ends: rings of light and dark, the turns
    for sx, row in ((-1, rows[0]), (1, rows[n])):
        ctr = v3(sx * L / 2, r * flat, 0)
        prev = [v3(*q) for q in row]
        rings = (0.72, 0.44, 0.18) if k.lod == 0 else (0.5,) if k.lod == 1 else ()
        q = k.part('cloth', shade(c, 0.86), 0, None, 80)
        k.put(q, prev)
        base = 0
        for t, f in enumerate(rings):
            k.put(q, [ctr + (v3(*w) - ctr) * f - v3(sx * 0.012 * (t % 2), 0, 0) for w in row])
            for i in range(m):
                j = (i + 1) % m
                g = (base + i, base + j, base + m + j, base + m + i)
                q.f.append((g if sx > 0 else g[::-1], False, ((1.1, 1.1, 0.45, 0.45) if sx > 0 else (0.45, 0.45, 1.1, 1.1)), None))
            base += m
        g = tuple(range(base, base + m))
        q.f.append((g if sx > 0 else g[::-1], False, (0.5,) * m, None))
    if tail and k.lod == 0:
        # the loose edge of the last turn
        a0 = 1.1
        e = [(x, r * flat + math.sin(a0) * (r + 0.006) * flat, math.cos(a0) * (r + 0.006)) for x in (-L / 2, L / 2)]
        f = [(x, r * flat + math.sin(a0 + 0.35) * (r + 0.002) * flat, math.cos(a0 + 0.35) * (r + 0.002)) for x in (L / 2, -L / 2)]
        g = [(x, r * flat + math.sin(a0) * (r - 0.004) * flat, math.cos(a0) * (r - 0.004)) for x in (-L / 2, L / 2)]
        k.mesh(e + f + g, [(0, 1, 2, 3), (4, 5, 1, 0)], 'cloth', shade(c, 1.12), limit=20, tones=[(1, 1, 1, 1), (0.4, 0.4, 0.8, 0.8)])
    if k.lod < 2:
        for t in ties:
            R = r * 0.88 + 0.006
            s = 12 if k.lod == 0 else 7
            for o in ((-0.012, 0.012) if k.lod == 0 else (0,)):
                k.tube([(t * L + o, r * flat + math.sin(i / s * math.tau) * R * flat, math.cos(i / s * math.tau) * R) for i in range(s)], 0.008, None, 5 if k.lod == 0 else 3, 'rope', rope, closed=True, tones=(1.1, 0.75) if k.lod == 0 else None)
            if k.lod == 0:
                k.tube([(t * L, r * flat * 1.98, 0.0), (t * L + 0.03, r * flat * 1.96, 0.06), (t * L + 0.02, r * flat * 1.5, r * 0.98)], 0.007, 0.006, 4, 'rope', rope, tones=(1.1, 0.75))
    return p


# ------------------------------------------------------------------ wheels
def wheel(k, r, c=0x7A3A26, spokes=12, w=0.055, hub=None, tyre=IRON, sp=None, felloe=0.07):
    """A cart wheel in the plane x = 0, its middle at the origin: iron tyre, sawn felloes, shaved spokes, banded hub."""
    n = spokes * 2 if k.lod == 0 else spokes if k.lod == 1 else max(8, spokes * 2 // 3)
    ri = r - felloe
    hw = w / 2
    sp = sp or shade(c, 1.08)
    hub = hub or shade(c, 0.9)
    ring = lambda R, x: [(x, math.cos(i / n * math.tau) * R, math.sin(i / n * math.tau) * R) for i in range(n)]
    lim = 360 / n + 8

    def band(rows, mat, cc, gloss, limit, cols=None):
        p = k.part(mat, cc, gloss, None, limit)
        for q in rows:
            k.put(p, q)
        for j in range(len(rows) - 1):
            for i in range(n):
                q = (i + 1) % n
                p.f.append(((j * n + i, (j + 1) * n + i, (j + 1) * n + q, j * n + q), False, None, None if cols is None else cols[i]))
        return p

    if k.lod == 0:
        b = 0.004
        band([ring(r - 0.006, hw + 0.003), ring(r, hw - b), ring(r, -hw + b), ring(r - 0.006, -hw - 0.003)], 'iron', tyre, 0.45, lim)
        # felloes: one to two spokes, each of its own wood
        cols = []
        for i in range(n):
            if i % 4 == 0:
                fc = k.tint(c, 0.1)
            cols.append(fc)
        band([ring(ri + 0.006, hw), ring(r - 0.009, hw)][::1], 'wood', c, 0.05, 20, cols)
        band([ring(r - 0.009, -hw), ring(ri + 0.006, -hw)], 'wood', c, 0.05, 20, cols)
        band([ring(ri, -hw + 0.008), ring(ri, hw - 0.008)], 'wood', shade(c, 0.9), 0.0, lim, cols)
        for a, b_ in (((ri, hw - 0.008), (ri + 0.006, hw)), ((ri + 0.006, -hw), (ri, -hw + 0.008))):
            p = band([ring(*a), ring(*b_)], 'wood', c, 0.05, lim, cols)
            p.f = [(f[0], True, f[2], f[3]) for f in p.f]
        # joints between the felloes
        for i in range(0, n, 4):
            a = i / n * math.tau
            for s in (-1, 1):
                o = v3(s * hw, math.cos(a), math.sin(a)) * v3(1, (r + ri) / 2 - 0.004, (r + ri) / 2 - 0.004)
                k.split(o - v3(0, math.cos(a), math.sin(a)) * felloe * 0.36, (0, math.cos(a), math.sin(a)), (s, 0, 0), felloe * 0.74, 0.004, c)
    else:
        band([ring(r, hw), ring(r, -hw)], 'iron', tyre, 0.4, lim if k.lod == 1 else 91)
        for s in (-1, 1):
            q = [ring(ri, s * hw), ring(r, s * hw)]
            band(q if s > 0 else q[::-1], 'wood', c, 0.0, 20)
        if k.lod == 1:
            band([ring(ri, -hw), ring(ri, hw)], 'wood', shade(c, 0.8), 0.0, lim)
    m = spokes if k.lod < 2 else spokes // 2
    r0 = r * 0.15
    for i in range(m):
        a = (i + 0.5) / m * math.tau
        ca, sa = math.cos(a), math.sin(a)
        dish = 0.018
        if k.lod < 2:
            sd = 5 if k.lod == 0 else 3
            p = k.part('wood', k.tint(sp, 0.08), 0.05, (0, ca, sa), 360 / sd + 6)  # shaved round
            wid = v3(0, -sa, ca)
            stages = ((r0, 0.024, 0.017), (r0 + (ri - r0) * 0.22, 0.021, 0.014), (ri + 0.01, 0.015, 0.012)) if k.lod == 0 else ((r0, 0.024, 0.016), (ri, 0.016, 0.013))
            for R, wx, ww in stages:
                o = v3(dish * (1 - R / r), ca * R, sa * R)
                k.put(p, [o + v3(math.cos(j / sd * math.tau) * wx, 0, 0) + wid * math.sin(j / sd * math.tau) * ww for j in range(sd)])
            for j0 in range(len(stages) - 1):
                for j in range(sd):
                    q = (j + 1) % sd
                    p.f.append(((j0 * sd + j, (j0 + 1) * sd + j, (j0 + 1) * sd + q, j0 * sd + q), False, None, None))
        else:
            # (each a bar from rim to rim, so two spokes for the price of one)
            a = i / spokes * math.tau
            ca, sa = math.cos(a), math.sin(a)
            p = k.part('wood', sp, 0.0, (0, ca, sa))
            wid = v3(0, -sa, ca) * 0.02
            o0, o1 = v3(0, ca, sa) * -ri, v3(0, ca, sa) * ri
            k.put(p, [o0 - wid, o0 + wid, o1 + wid, o1 - wid])
            p.f += [((0, 1, 2, 3), False, None, None), ((3, 2, 1, 0), False, None, None)]
    # hub: banded, an iron cap on the axle's end
    hl = 0.13
    with k.at(0, 0, 0, rz=-math.pi / 2):
        s = 9 if k.lod == 0 else 8 if k.lod == 1 else 5
        if k.lod < 2:
            k.lathe([(0.07, -hl), (0.088, -0.05), (0.1, -0.03), (0.1, 0.03), (0.088, 0.05), (0.066, hl)] if k.lod == 0 else [(0.07, -hl), (0.1, 0), (0.06, hl)], s, 'wood', hub, 0.05, 48, cap0=True, cap1=True, axis=(0, 1, 0))
            if k.lod == 0:
                for y, R in ((0.066, 0.084), (hl - 0.014, 0.069)):
                    k.lathe([(R, y - 0.013), (R + 0.004, y - 0.011), (R + 0.004, y + 0.011), (R, y + 0.013)], s, 'iron', tyre, 0.45, 40)
            k.lathe([(0.036, hl), (0.036, hl + 0.03), (0.02, hl + 0.036)], 6, 'iron', tyre, 0.5, 40, cap1=True)
        else:
            k.lathe([(0.09, -0.04), (0.085, hl)], s, 'wood', hub, 0.0, 91, cap1=True)


def chain(k, path, link=0.045, c=IRON):
    """Chain hanging along a path: links turned a quarter each way."""
    path = [v3(*p) for p in path]
    if k.lod:
        if k.lod == 1:
            k.tube(path, link * 0.22, None, 3, 'iron', c, 0.35, 0)
        return
    d = [0.0]
    for a, b in zip(path, path[1:]):
        d.append(d[-1] + float(np.linalg.norm(b - a)))
    n = max(1, int(d[-1] / (link * 0.78)))
    for i in range(n):
        t = (i + 0.5) / n * d[-1]
        j = max(q for q in range(len(d)) if d[q] <= t)
        j = min(j, len(path) - 2)
        a = path[j] + (path[j + 1] - path[j]) * ((t - d[j]) / max(1e-6, d[j + 1] - d[j]))
        f, s, u = frame(path[j], path[j + 1], (0, 1, 0))
        w = s if i % 2 else u
        pts = [a + f * (math.cos(q / 5 * math.tau) * link * 0.5) + w * (math.sin(q / 5 * math.tau) * link * 0.27) for q in range(5)]
        k.tube(pts, link * 0.085, None, 3, 'iron', c, 0.4, closed=True)


# ------------------------------------------------------------------ stone, earth and weeds
STONE = 0x9A7A62


def stone(k, x, y, z, w, h, d, c=STONE, ry=0.0, rough=0.16, mat='stone', full=False):
    """A field stone sitting at (x, y, z): its middle, its foot at y. Flat enough to lay, no corner square."""
    c = k.tint(c, 0.16)
    j = lambda q: q * (1 + k.r(-rough, rough))
    with k.at(x, y, z, ry=ry):
        X, Z = w / 2, d / 2
        if k.lod >= 2:
            k.box(0, h / 2, 0, w, h, d, c, mat)
            return
        base = [(-j(X), 0, j(Z)), (j(X), 0, j(Z)), (j(X), 0, -j(Z)), (-j(X), 0, -j(Z))]
        if k.lod == 1:
            top = [(q[0] * 0.86, j(h), q[2] * 0.84) for q in base]
            k.mesh(base + top, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], mat, c, limit=40)
            return
        # each side bulges, and its top is let down at the edges
        mid = [(q[0] * k.r(1.0, 1.1), h * k.r(0.45, 0.62), q[2] * k.r(1.0, 1.1)) for q in base]
        top = [(q[0] * k.r(0.66, 0.84), h * k.r(0.88, 1.06), q[2] * k.r(0.62, 0.82)) for q in base]
        f = []
        for i in range(4):
            n = (i + 1) % 4
            f += [(i, n, 4 + n, 4 + i), (4 + i, 4 + n, 8 + n, 8 + i)]
        f.append((8, 9, 10, 11))
        if full:
            f.append((3, 2, 1, 0))
        k.mesh(base + mid + top, f, mat, c, limit=34)


def blade(k, at, a, L, w, lean, c, droop=0.35, mat='leaf'):
    """A leaf or a stalk of grass from `at`, going out at angle a, seen from both sides."""
    d = v3(math.cos(a), 0, math.sin(a))
    s = v3(-math.sin(a), 0, math.cos(a)) * w / 2
    p0 = v3(*at)
    p1 = p0 + d * L * lean * 0.45 + v3(0, L * 0.62, 0)
    p2 = p0 + d * L * lean + v3(0, L * (1 - droop * lean), 0)
    q = k.part(mat, k.tint(c, 0.16), 0.08, None, 80)
    q.decal = True
    q.dusty = 0.45
    if k.lod == 0 and L > 0.14:
        k.put(q, [p0 - s, p0 + s, p1 + s * 0.8, p1 - s * 0.8, p2])
        q.f += [((0, 1, 2, 3), False, (0.55, 0.55, 1, 1), None), ((3, 2, 4), False, (1, 1, 1.2), None), ((3, 2, 1, 0), False, (1, 1, 0.55, 0.55), None), ((4, 2, 3), False, (1.2, 1, 1), None)]
    else:
        k.put(q, [p0 - s, p0 + s, p2])
        q.f += [((0, 1, 2), False, (0.55, 0.55, 1.15), None), ((2, 1, 0), False, (1.15, 0.55, 0.55), None)]


def tuft(k, x, z, r, h, n, c, lean=(0.3, 1.0), w=0.012, y=0.0):
    """Dry grass in a clump."""
    n = n if k.lod == 0 else max(4, n // 3) if k.lod == 1 else max(3, n // 7)
    g = 1 if k.lod == 0 else 1.9 if k.lod == 1 else 3.2
    for i in range(n):
        a = k.r(0, math.tau)
        q = k.r(0, r)
        blade(k, (x + math.cos(a) * q, y, z + math.sin(a) * q), a + k.r(-0.5, 0.5), h * k.r(0.6, 1.1), w * g, k.r(*lean), c)


def sagebrush(k, x, z, r, h, c=0x93A080, y=0.0):
    """A sage: grey twisted stems, and small leaves in bunches at their ends."""
    m = 7 if k.lod == 0 else 5 if k.lod == 1 else 4
    for i in range(m):
        a = i / m * math.tau + k.r(-0.3, 0.3)
        top = v3(x + math.cos(a) * r * k.r(0.35, 0.72), y + h * k.r(0.5, 0.85), z + math.sin(a) * r * k.r(0.35, 0.72))
        if k.lod == 0:
            mid = v3(x, y, z) * 0.55 + top * 0.45 + v3(k.r(-0.03, 0.03), -0.02, k.r(-0.03, 0.03))
            k.tube([(x, y - 0.01, z), mid, top], 0.013, 0.006, 4, 'wood', 0x7A6A5A, 0, 0)
        elif k.lod == 1:
            k.tube([(x, y - 0.01, z), top], 0.016, 0.01, 3, 'wood', 0x7A6A5A, 0, 0)
        n = 11 if k.lod == 0 else 5 if k.lod == 1 else 2
        g = 1 if k.lod == 0 else 1.7 if k.lod == 1 else 3.0
        for j in range(n):
            b = k.r(0, math.tau)
            o = top + v3(math.cos(b) * r * 0.2 * k.r(0, 1), k.r(-0.16, 0.05) * h, math.sin(b) * r * 0.2 * k.r(0, 1))
            blade(k, o, b, h * k.r(0.24, 0.4), 0.03 * g, k.r(0.25, 1.0), c, 0.2)


def curve(pts, n=3):
    """A smooth line through points, `n` steps between each two: bent iron."""
    p = [v3(*q) for q in pts]
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for j in range(n):
            t = j / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-1]]


def bar8(k, st, mat='wood', c=PINE, gloss=0.0, caps=3, cut=0.28, limit=50):
    """A bar along x with its corners cut off, through stations (x, y, height, width): gun stocks, beams, barrels."""
    rows = []
    for x, y, h, w in st:
        H, W = h / 2, w / 2
        e = min(h, w) * cut
        if k.lod == 0:
            q = [(H, -W + e), (H, W - e), (H - e, W), (-H + e, W), (-H, W - e), (-H, -W + e), (-H + e, -W), (H - e, -W)]
        else:
            q = [(H, -W), (H, W), (-H, W), (-H, -W)]
        rows.append([(x, y + a, b) for a, b in q])
    p = k.sheet(rows, mat, c, gloss, closed=True, both=False, limit=limit, axis=(1, 0, 0))
    m = len(rows[0])
    if caps & 1:
        p.f.append((tuple(reversed(range(m))), False, None, None))
    if caps & 2:
        p.f.append((tuple((len(rows) - 1) * m + i for i in range(m)), False, None, None))
    return p


def prism(k, poly, t, mat='iron', c=IRON, gloss=0.35, ch=0.004, z=0.0, axis=None):
    """A plate cut to a convex outline in x and y (counter-clockwise), `t` thick about z, its edges broken at level 0."""
    poly = [v3(x, y, 0) for x, y in poly]
    n = len(poly)
    mid = sum(poly) / n
    if k.lod or ch <= 0:
        rings = [(poly, -t / 2), (poly, t / 2)]
    else:
        inn = [q + norm(mid - q) * ch * 1.4 for q in poly]
        rings = [(inn, -t / 2), (poly, -t / 2 + ch), (poly, t / 2 - ch), (inn, t / 2)]
    p = k.part(mat, c, gloss, axis, 50)
    for r_, zz in rings:
        k.put(p, [(q[0], q[1], z + zz) for q in r_])
    for j in range(len(rings) - 1):
        for i in range(n):
            q = (i + 1) % n
            p.f.append(((j * n + i, j * n + q, (j + 1) * n + q, (j + 1) * n + i), len(rings) == 4 and j != 1, None, None))
    p.f.append((tuple(reversed(range(n))), False, None, None))
    p.f.append((tuple((len(rings) - 1) * n + i for i in range(n)), False, None, None))
    return p


def handle(k, a, b, r=0.016, c=0x9A7648, sides=7):
    """A tool's handle, worn smooth."""
    return stick(k, a, b, r, r * 0.9, c, sides, 3, 0.006, wob=0.03)
