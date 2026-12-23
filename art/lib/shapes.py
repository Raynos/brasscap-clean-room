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


def crate_box(k, W, H, D, c=PINE, rows=4, brace=True, lid=True, straw=False, t=0.02):
    """A shipping crate about the origin, its long side to the front."""
    gap = 0.005
    if k.lod >= 2:
        b = k.box(0, H / 2, 0, W - 0.02, H - 0.01, D - 0.02, shade(c, 0.94))
        for sz in (-1, 1):
            for sx in (-1, 1):
                k.box(sx * (W / 2 - 0.045), H / 2, sz * D / 2, 0.09, H, 0.035, shade(c, 1.1))
        return b
    bh = H / rows
    # the sides the boards run along, then the ends between them
    for sz in (-1, 1):
        z = sz * (D / 2 - t * 1.5)
        for i in range(rows):
            y = bh * (i + 0.5)
            bd = k.board((-W / 2, y, z), (W / 2, y, z), bh - gap, t, (0, 0, sz), c, seg=2, ends=3)
            if k.r() < 0.4:
                s = k.rnd.choice([-1, 1])
                k.split((s * (W / 2 - 0.004), y + k.r(-0.3, 0.3) * bh, z + sz * t / 2), (-s, 0.03, 0), (0, 0, sz), k.r(0.08, 0.2), 0.005, bd.col)
        for sx in (-1, 1):
            x = sx * (W / 2 - 0.04)
            bt = k.board((x, 0.0, z + sz * t), (x, H, z + sz * t), 0.078, t, (0, 0, sz), shade(c, 1.06), seg=2, endch=True)
            for i in range(rows):
                for q in (-0.24, 0.24):
                    k.nail((x + k.r(-0.018, 0.018), bh * (i + 0.5 + q), z + sz * t * 1.5), (0, 0, sz), 0.0055, 0.05, bt.col)
    for sx in (-1, 1):
        x = sx * (W / 2 - t / 2)
        for i in range(rows):
            y = bh * (i + 0.5)
            k.board((x, y, D / 2 - t * 2), (x, y, -D / 2 + t * 2), bh - gap, t, (sx, 0, 0), shade(c, 0.97), seg=1, ends=0)
        xo = x + sx * t
        for sz in (-1, 1):
            z = sz * (D / 2 - 0.045)
            bt = k.board((xo, 0.0, z), (xo, H, z), 0.07, t, (sx, 0, 0), shade(c, 1.05), seg=2, endch=True)
            for i in range(rows):
                k.nail((xo + sx * t / 2, bh * (i + 0.5) + k.r(-0.03, 0.03), z), (sx, 0, 0), 0.0055, 0.05, bt.col)
        for y in (0.04, H - 0.04):
            k.board((xo, y, D / 2 - 0.082), (xo, y, -D / 2 + 0.082), 0.07, t, (sx, 0, 0), shade(c, 1.02), seg=1, ends=0)
        if brace:
            up = 1 if sx > 0 else -1
            k.board((xo - sx * 0.002, 0.085, up * (D / 2 - 0.09)), (xo - sx * 0.002, H - 0.085, -up * (D / 2 - 0.09)), 0.062, t * 0.9, (sx, 0, 0), shade(c, 0.98), seg=1, ends=0)
    n = 4
    if lid:
        for i in range(n):
            z = (i + 0.5) / n * D - D / 2
            bd = k.board((-W / 2 - 0.004, H + t / 2, z), (W / 2 + 0.004, H + t / 2, z), D / n - gap, t, (0, 1, 0), shade(c, 1.04), seg=2, endch=True)
            for sx in (-1, 1):
                for q in (-0.25, 0.25):
                    k.nail((sx * (W / 2 - 0.02), H + t, z + q * D / n), (0, 1, 0), 0.0055)
            if k.r() < 0.5:
                s = k.rnd.choice([-1, 1])
                k.split((s * (W / 2), H + t, z + k.r(-0.03, 0.03)), (-s, 0, 0.04), (0, 1, 0), k.r(0.1, 0.25), 0.006, bd.col)
    else:
        for sz in (-1, 1):
            k.board((-W / 2, H, sz * (D / 2 - 0.03)), (W / 2, H, sz * (D / 2 - 0.03)), 0.05, 0.02, (0, 1, 0), shade(c, 1.05), seg=2)
    if straw:
        packing(k, W / 2 - 0.05, H - 0.07, D / 2 - 0.05)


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
        tn = [k.tint(c, 0.1) for _ in range(n)]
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
    m = spokes if k.lod < 2 else spokes
    r0 = r * 0.15
    for i in range(m):
        a = (i + 0.5) / m * math.tau
        ca, sa = math.cos(a), math.sin(a)
        dish = 0.018
        if k.lod < 2:
            sd = 5 if k.lod == 0 else 3
            p = k.part('wood', k.tint(sp, 0.08), 0.05, (0, ca, sa), 62)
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
            p = k.part('wood', sp, 0.0, (0, ca, sa))
            wid = v3(0, -sa, ca) * 0.02
            o0, o1 = v3(0, ca, sa) * r0, v3(0, ca, sa) * ri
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
            k.lathe([(0.09, -hl), (0.09, hl)], s, 'wood', hub, 0.0, 91, cap0=True, cap1=True)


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
