# Main Street: what stands where the buildings meet bare dirt, and out in front of them.
import math

from kit import *
from shapes import *


# --------------------------------------------------------------- crates
@piece('crate')
def crate(k):
    k.dust = 0.42
    crate_box(k, 1.05, 1.01, 1.01, PINE, 4)
    # (in the corner the brace leaves clear)
    k.print_('*', (-0.17, 0.685, 0.471), w=0.4)


@piece('crate_low')
def crate_low(k):
    crate_box(k, 1.05, 0.49, 0.61, RAW, 2, brace=False)
    k.print_('*', (0, 0.235, 0.285), w=0.44)


@piece('crate_open')
def crate_open(k):
    crate_box(k, 0.86, 0.5, 0.58, 0xA98052, 2, brace=False, lid=False, straw=True)
    # the lid, prised off and leant against it
    if k.lod < 2:
        with k.at(0.02, 0.0, 0.38, rx=-0.2):
            for i in range(3):
                k.board((-0.4, 0.09 + i * 0.18, 0), (0.4, 0.09 + i * 0.18, 0), 0.172, 0.018, (0, 0, 1), 0xB08A5C, seg=2, endch=True)
            for sx in (-0.3, 0.3):
                k.board((sx, 0.02, -0.018), (sx, 0.52, -0.018), 0.06, 0.018, (0, 0, -1), 0x9A7448, seg=1)


# --------------------------------------------------------------- hitching rail and trough
@piece('hitch')
def hitch(k):
    """A hitching rail along x, 3.2 m: two posts set in the ground, the rail polished by reins."""
    k.dust_h = 0.45
    k.dust = 0.7
    W = 1.5
    for sx in (-1, 1):
        x = sx * W
        # an adzed post, the rail let into its head
        p = k.board((x, -0.06, 0), (x + sx * 0.012, 1.17, 0.006), 0.15, 0.14, (0, 0, 1), 0x7C6A54, seg=4, ch=0.02, two=True, rough=2.2, endch=True)
        k.split((x + 0.02, 1.165, 0.071), (0.03, -1, 0), (0, 0, 1), 0.34, 0.011, p.col)
        k.split((x + sx * 0.076, 1.16, -0.02), (0, -1, 0.05), (sx, 0, 0), 0.26, 0.009, p.col)
        if k.lod < 2:
            # an iron strap over the rail, a bolt each side
            k.plate((x, 1.0, 0.078), (0, 0, 1), (0, 1, 0), 0.24, 0.05, 0.006, bolts=2)
            # scuffed-up earth and small stones round the foot
            for i in range(5 if k.lod == 0 else 0):
                a = k.r(0, 6.28)
                s = k.r(0.02, 0.045)
                k.box(x + math.cos(a) * 0.14, s * 0.3, math.sin(a) * 0.13, s * 1.6, s, s * 1.2, 0x8A6048, 'stone', ch=s * 0.3, limit=60)
            with k.at(x, 0, 0):
                k.lathe([(0.2, 0.0), (0.13, 0.035), (0.06, 0.05)], 9 if k.lod == 0 else 6, 'dirt', 0x99522E, limit=80)
    rail = stick(k, (-W - 0.24, 1.03, 0), (W + 0.26, 1.05, 0.004), 0.058, 0.05, 0x9C8468, 10, 7, 0.022)
    rail.wear = 0
    if k.lod == 0:
        # where a hundred reins have run: darker, and shining
        for x in (-0.72, 0.1, 0.66):
            k.tube([(x - 0.075, 1.043, 0.003), (x, 1.045, 0.003), (x + 0.075, 1.047, 0.003)], 0.058, 0.0585, 10, 'leather', 0x6A4C34, 0.5, 0)
    if k.lod < 2:
        # one ring bolt, and a lead rope left on it
        s = 8 if k.lod == 0 else 5
        k.tube([(0.42 + math.cos(i / s * math.tau) * 0.042, 0.955 + math.sin(i / s * math.tau) * 0.042, 0.03) for i in range(s)], 0.006, None, 4, 'iron', IRON, 0.45, closed=True)
        if k.lod == 0:
            k.ropeline([(-1.02 + i * 0.004, 1.036 + math.sin(i * math.tau / 8) * 0.066, math.cos(i * math.tau / 8) * 0.066) for i in range(20)], 0.0105, 0xA88C5C)
            k.ropeline([(-0.945, 1.0, 0.055), (-0.94, 0.8, 0.075), (-0.955, 0.55, 0.06), (-0.93, 0.36, 0.09), (-0.95, 0.31, 0.12)], 0.0105, 0xA88C5C)
        else:
            k.ropeline([(-0.945, 1.0, 0.055), (-0.94, 0.32, 0.09)], 0.0105, 0xA88C5C)


@piece('trough')
def trough(k):
    """A horse trough along x, 2.2 m: heavy planks spiked together, iron round it, wet where they drink."""
    k.dust_h = 0.22
    k.dust = 0.5
    L, H, W = 1.1, 0.56, 0.35
    c = 0x75604A
    t = 0.052
    y0 = 0.1
    # sleepers it stands on
    for sx in (-0.72, 0.72):
        k.board((sx, 0.05, -0.43), (sx, 0.05, 0.43), 0.16, 0.1, (0, 1, 0), 0x5A4636, seg=2, ch=0.012, endch=True)
    bh = (H - y0) / 2
    for sz in (-1, 1):
        for i in range(2):
            y = y0 + bh * (i + 0.5)
            b = k.board((-L, y, sz * W), (L, y, sz * W), bh - 0.006, t, (0, 0, sz), c, seg=4, ch=0.009, two=True, rough=1.8, ends=3)
            if i == 0 or k.r() < 0.5:
                k.split((sz * (L - 0.003), y + 0.03, sz * (W + t / 2)), (-sz, 0.02, 0), (0, 0, sz), 0.24, 0.007, b.col)
    for sx in (-1, 1):
        for i in range(2):
            y = y0 + bh * (i + 0.5)
            k.board((sx * (L - 0.09), y, W - t / 2), (sx * (L - 0.09), y, -W + t / 2), bh - 0.006, t, (sx, 0, 0), shade(c, 0.94), seg=2, two=True, ends=0)
    # floor and the water: still, dark, with the sky in it
    k.box(0, y0 + 0.03, 0, 2 * L - 0.2, 0.05, 2 * W - 0.05, shade(c, 0.5))
    wy = H - 0.085
    p = k.part('water', 0x5C7480, 0.97, None)
    p.dusty = 0
    p.keep = True
    k.put(p, [(-L + 0.115, wy, W - 0.026), (L - 0.115, wy, W - 0.026), (L - 0.115, wy, -W + 0.026), (-L + 0.115, wy, -W + 0.026)])
    p.f.append(((0, 1, 2, 3), False, (0.62, 0.72, 1.35, 1.2), None))
    # the dark waterline inside, green where it is never dry
    if k.lod < 2:
        for sz in (-1, 1):
            q = k.part('wood', 0x3E4430, 0.4, (1, 0, 0))
            q.decal = True
            z = sz * (W - t / 2 - 0.003)
            k.put(q, [(-L + 0.115, wy, z), (L - 0.115, wy, z), (L - 0.115, wy + 0.028, z), (-L + 0.115, wy + 0.034, z)])
            q.f.append(((0, 1, 2, 3) if sz < 0 else (3, 2, 1, 0), False, None, None))
    # iron: two straps up the sides and over the lip
    for sx in (-0.72, 0.72):
        for sz in (-1, 1):
            k.plate((sx, (y0 + H) / 2 - 0.02, sz * (W + t / 2)), (0, 0, sz), (0, 1, 0), H - y0 + 0.02, 0.055, 0.007, bolts=3, bolt_r=0.011)
            k.plate((sx, H - 0.002, sz * W), (0, 1, 0), (0, 0, 1), t + 0.02, 0.055, 0.006)
    if k.lod < 2:
        # a stretcher across the top to keep the sides from spreading
        k.board((0.02, H + 0.012, -W - 0.03), (0.02, H + 0.012, W + 0.03), 0.085, 0.032, (0, 1, 0), 0x86705A, seg=2, ch=0.006, endch=True, two=True)


# --------------------------------------------------------------- barrels
@piece('barrel', seed=4)
def barrel_(k):
    k.dust = 0.5
    barrel(k, 0.355, 0.92, 0.29, OAK, 16, (0.05, 0.22, 0.38, 0.62, 0.78, 0.95) if k.lod == 0 else (0.05, 0.25, 0.75, 0.95))
    k.print_('*', (0, 0.9, 0), (0, 1, 0), (0, 0, -1), 0.34)


@piece('barrel_water')
def barrel_water(k):
    """A rain barrel, its head out, full to a hand from the top and dark with wet below the hoops."""
    k.dust = 0.6
    barrel(k, 0.355, 0.92, 0.29, 0x6A4A30, 16, (0.05, 0.24, 0.76, 0.95), open_=True, stain=0x3E3A2A)
    n = 16 if k.lod == 0 else 12 if k.lod == 1 else 8
    if k.lod < 2:
        k.lathe([(0.264, 0.919), (0.284, 0.76)], n, 'wood', 0x4A3626, 0.1, 60)
    p = k.part('water', 0x5C7480, 0.97, None)
    p.dusty = 0
    p.keep = True
    k.put(p, spin(n, 0.285 if k.lod < 2 else 0.29, 0.79 if k.lod < 2 else 0.9))
    p.f.append((tuple(reversed(range(n))), False, tuple(0.7 + 0.6 * i / n for i in range(n)), None))
    if k.lod == 0:
        # a tin dipper hooked over the rim
        with k.at(0.3, 0.0, 0.0):
            k.tube([(-0.02, 0.86, 0.0), (0.0, 0.94, 0.0), (0.025, 0.93, 0.0), (0.03, 0.7, 0.0)], 0.005, None, 4, 'iron', STEEL, 0.5)
            k.lathe([(0.035, 0.6), (0.05, 0.64), (0.052, 0.69), (0.046, 0.69), (0.03, 0.62)], 9, 'iron', STEEL, 0.55, cap0=True)


@piece('keg')
def keg(k):
    """A nail keg: short, chestnut hoops, half full of nails."""
    barrel(k, 0.17, 0.44, 0.145, 0x9A7448, 13, (0.08, 0.2, 0.8, 0.92), open_=True, hoop_w=0.022, iron=0x7A5A36)
    n = 13 if k.lod == 0 else 9 if k.lod == 1 else 6
    if k.lod < 2:
        k.lathe([(0.125, 0.439), (0.135, 0.34)], n, 'wood', 0x5A4230, 0, 60)
    q = k.part('iron', 0x4A4440, 0.3, None)
    k.put(q, spin(n, 0.136, 0.36 if k.lod < 2 else 0.42))
    q.f.append((tuple(reversed(range(n))), False, None, None))
    if k.lod == 0:
        for _ in range(26):
            a, r_ = k.r(0, 6.28), k.r(0, 0.1)
            b = k.r(0, 6.28)
            o = v3(math.cos(a) * r_, 0.366 + k.r(0, 0.012), math.sin(a) * r_)
            k.tube([o, o + v3(math.cos(b) * 0.06, k.r(-0.01, 0.03), math.sin(b) * 0.06)], 0.0028, 0.0018, 3, 'iron', STEEL, 0.5, 1)


# --------------------------------------------------------------- sacks
@piece('sack', seed=3)
def sack_(k):
    sack(k, 0.46, 0.68, 0.34)
    k.print_('*', (0, 0.3, 0.176), (0, 0.06, 1), (0, 1, 0), 0.27)


@piece('sack_open', seed=9)
def sack_open(k):
    sack(k, 0.44, 0.5, 0.36, 0xB39566, tie=False)


@piece('sacks', seed=6)
def sacks(k):
    """Flour stacked crosswise, one stood against it."""
    H = 0.2
    with k.at(-0.02, 0, 0.0, ry=0.05):
        sack_flat(k, 0.74, 0.46, H, 0xB9A27C)
    with k.at(0.0, 0, -0.44, ry=-0.06):
        sack_flat(k, 0.72, 0.44, H, BURLAP)
    with k.at(-0.12, H * 0.86, -0.2, ry=1.52):
        sack_flat(k, 0.78, 0.46, H, 0xC2AC84)
    with k.at(0.3, H * 0.86, -0.22, ry=1.66):
        sack_flat(k, 0.72, 0.38, H, BURLAP)
    with k.at(0.05, H * 1.76, -0.2, ry=0.2):
        sack_flat(k, 0.7, 0.44, H, 0xB9A27C)
    with k.at(0.62, 0, 0.1, rx=-0.08, rz=0.14, ry=-0.5):
        sack(k, 0.44, 0.62, 0.32)


# --------------------------------------------------------------- a bench
@piece('bench')
def bench(k):
    """A porch bench, 1.75 m: slats gone grey, the arms dark with hands."""
    k.dust = 0.25
    c = 0x8A6A48
    for i in range(3):
        z = 0.17 - i * 0.145
        k.board((-0.86, 0.455 + (0.006 if i == 1 else 0), z), (0.86, 0.455 + k.r(-0.003, 0.003), z), 0.135, 0.032, (0, 1, 0), c, seg=3, two=True, endch=True)
        for sx in (-0.72, 0.72):
            for q in (-0.035, 0.035):
                k.nail((sx + k.r(-0.01, 0.01), 0.473, z + q), (0, 1, 0), 0.006)
    for i in range(2):
        y = 0.68 + i * 0.2
        z = -0.232 - i * 0.032
        k.board((-0.86, y, z), (0.86, y, z), 0.165, 0.026, (0, 0.16, 1), shade(c, 1.05), seg=3, two=True, endch=True)
    d = 0x5A3E2A
    for sx in (-0.74, 0.74):
        k.board((sx, 0, -0.2), (sx, 1.02, -0.31), 0.075, 0.06, (1, 0, 0) if sx > 0 else (-1, 0, 0), d, seg=2, two=True, endch=True)
        k.board((sx, 0, 0.19), (sx, 0.68, 0.19), 0.07, 0.06, (1, 0, 0) if sx > 0 else (-1, 0, 0), d, seg=1, two=True)
        k.board((sx, 0.69, -0.3), (sx, 0.7, 0.27), 0.09, 0.036, (0, 1, 0), 0x6A4830, seg=3, two=True, endch=True, gloss=0.18)
        k.board((sx, 0.41, -0.24), (sx, 0.41, 0.2), 0.07, 0.045, (1, 0, 0) if sx > 0 else (-1, 0, 0), d, seg=1, ends=0)
        if k.lod < 2:
            k.board((sx, 0.16, -0.2), (sx, 0.16, 0.18), 0.05, 0.03, (1, 0, 0) if sx > 0 else (-1, 0, 0), d, seg=1, ends=0)
    k.board((-0.74, 0.16, 0.0), (0.74, 0.16, 0.0), 0.05, 0.035, (0, 0, 1), d, seg=2, two=True, ends=0)


# --------------------------------------------------------------- the well
@piece('well', seed=21)
def well(k):
    """The town well: a rubble ring worn low where they lean, a windlass, a shingled roof on two posts."""
    k.dust_h = 0.5
    k.dust = 0.55
    k.reach = 0.7
    R, H = 1.0, 0.86
    t = 0.26
    if k.lod < 2:
        courses = [0.24, 0.2, 0.22, 0.2] if k.lod == 0 else [0.43, 0.43]
        y = -0.03
        for j, h in enumerate(courses):
            n = 13 if k.lod == 0 else 11
            a0 = k.r(0, 1)
            cuts = [k.r(-0.09, 0.09) for _ in range(n)]
            for i in range(n):
                a = a0 + (i + cuts[i] * 0.5) / n * math.tau
                w = math.tau * R / n * (1 + cuts[i]) * 0.97
                stone(k, math.sin(a) * (R - t / 2 + k.r(-0.02, 0.025)), y, math.cos(a) * (R - t / 2), w, h * 1.02, t + 0.05, k.rnd.choice([0x9A8470, 0x8A6E5A, 0xA89078, 0x927660]), a, 0.09)
            y += h
        # what is between the stones, and the shaft going down dark
        n = 18 if k.lod == 0 else 11
        k.lathe([(R - 0.035, 0), (R - 0.03, H - 0.08)], n, 'stone', 0x5A4636, limit=40)
        k.lathe([(R - t + 0.01, H - 0.04), (R - t + 0.02, 0.05)], n, 'stone', 0x4A3C32, limit=40, cols=[0x4A3C32], tone=[(1.0, 0.15)])
        q = k.part('water', 0x1C2A30, 0.95, None)
        q.dusty = 0
        k.put(q, spin(n, R - t + 0.02, 0.06))
        q.f.append((tuple(reversed(range(n))), False, None, None))
        # the coping: flat slabs, one of them broken
        m = 9 if k.lod == 0 else 8
        for i in range(m):
            a = (i + 0.5) / m * math.tau + 0.2
            a1 = math.tau / m / 2 * 0.965
            ro, ri = R + 0.07, R - t - 0.03
            top = H + 0.075 + k.r(-0.008, 0.008) - 0.02 * max(0, math.cos(a))
            o = [(math.sin(a + s * a1) * r_, yy, math.cos(a + s * a1) * r_) for yy in (H - 0.01, top) for r_, s in ((ro + k.r(-0.02, 0.03), -1), (ro + k.r(-0.02, 0.03), 1), (ri, 1), (ri, -1))]
            k.mesh(o, [(4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)], 'stone', k.tint(0xA8907A, 0.1), limit=30)
            if k.lod == 0:
                # its worn lip
                e = [(math.sin(a + s * a1) * (ro - 0.01), top + 0.002, math.cos(a + s * a1) * (ro - 0.01)) for s in (-0.97, 0, 0.97)]
                k.tube(e, 0.012, None, 4, 'stone', 0xBCA68E, 0, 0)
    else:
        k.lathe([(R, 0), (R, H), (R + 0.06, H), (R + 0.06, H + 0.07), (R - t, H + 0.07), (R - t, 0.1)], 9, 'stone', 0x927C68, limit=40, cols=[0x927C68, 0x927C68, 0xA8907A, 0xA8907A, 0x2A221E])
        q = k.part('water', 0x141C20, 0.9, None)
        k.put(q, spin(9, R - t, 0.4))
        q.f.append((tuple(reversed(range(9))), False, None, None))
    # two posts, a tie, braces
    c = 0x6A4E36
    for sx in (-1, 1):
        x = sx * (R - 0.05)
        k.board((x, 0.0, 0), (x + sx * 0.01, 2.72, 0), 0.15, 0.14, (sx, 0, 0), c, seg=4, ch=0.018, two=True, rough=1.8)
        k.board((x - sx * 0.03, 2.1, 0), (x - sx * 0.5, 2.62, 0), 0.08, 0.07, (0, 0, 1), c, seg=1, two=True, ends=0)
        k.board((x, 2.64, -0.92), (x, 2.64, 0.92), 0.12, 0.1, (sx, 0, 0), c, seg=1, two=True, endch=True)
    k.board((-1.22, 2.6, 0), (1.22, 2.6, 0), 0.13, 0.12, (0, 0, 1), c, seg=3, two=True, endch=True)
    # windlass: a peeled log with the rope wound on, a crank worn bright
    stick(k, (-0.98, 1.72, 0), (1.0, 1.72, 0), 0.085, 0.08, 0x9A7A54, 10, 3, 0.0)
    if k.lod < 2:
        n = 9 if k.lod == 0 else 1
        for i in range(n):
            x = 0.06 + i * 0.036 if n > 1 else 0.2
            if n > 1:
                m = 9
                k.tube([(x + 0.018 * q / m, 1.72 + math.cos(q / m * math.tau) * 0.098, math.sin(q / m * math.tau) * 0.098) for q in range(m + 1)], 0.018, None, 5, 'rope', ROPE, 0, 0, 80, tones=(1.12, 0.74))
            else:
                with k.at(0.2, 1.72, 0, rz=math.pi / 2):
                    k.lathe([(0.112, -0.16), (0.112, 0.16)], 7, 'rope', ROPE)
        k.tube([(1.0, 1.72, 0), (1.2, 1.72, 0), (1.21, 1.7, 0.02), (1.22, 1.47, 0.12), (1.23, 1.45, 0.13), (1.42, 1.45, 0.13)] if k.lod == 0 else [(1.0, 1.72, 0), (1.2, 1.72, 0), (1.22, 1.46, 0.13), (1.42, 1.45, 0.13)], 0.017, None, 6 if k.lod == 0 else 4, 'iron', IRON, 0.5)
        # the rope down, a bucket at the lip
        k.ropeline([(0.2, 1.63, 0.09), (0.2, 1.22, 0.05)], 0.013)
        with k.at(0.2, 0.93, 0.05, ry=0.6):
            g, k.ground = k.ground, False
            pail(k, 0.14, 0.24, 0x8A6240)
            k.ground = g
    # the roof: two slopes of shingles, boarded gables
    rows = 6 if k.lod == 0 else 3 if k.lod == 1 else 1
    ang = math.atan2(0.62, 1.02)
    L = math.hypot(0.62, 1.06)
    for sz in (-1, 1):
        for j in range(rows):
            n = 11 if k.lod == 0 else 1
            y0, z0 = 2.62 + 0.62 * j / rows, 1.06 - 1.06 * j / rows
            for i in range(n):
                w = 2.86 / n
                x = -1.43 + w * (i + 0.5) + (k.r(-0.012, 0.012) if n > 1 else 0)
                drop = k.r(0, 0.03) if n > 1 else 0
                l = L / rows + (0.05 if j < rows - 1 else 0.0)
                a = v3(x, y0 - drop * 0.5 + 0.022 * 1, sz * (z0 + drop))
                b = v3(x, y0 + l * math.sin(ang), sz * (z0 - l * math.cos(ang)))
                k.board(a, b, w * 0.97 if n > 1 else w, 0.018 if n > 1 else 0.03, (0, 1, sz * 0.6), k.rnd.choice([0x7A6652, 0x86705A, 0x6A5644, 0x8E7C68]) if n > 1 else 0x7A6652, seg=1, ends=1, ch=0.004, rough=0.6)
    k.board((-1.44, 3.265, 0.0), (1.44, 3.265, 0.0), 0.16, 0.04, (0, 1, 0), 0x6A5644, seg=3, two=True, endch=True)
    for sx in (-1, 1):
        x = sx * 1.22
        k.mesh([(x, 2.66, -0.95), (x, 2.66, 0.95), (x, 3.22, 0)], [(0, 1, 2) if sx > 0 else (2, 1, 0), (2, 1, 0) if sx > 0 else (0, 1, 2)], 'wood', 0x86705A, axis=(0, 1, 0))
    # split logs set round it to sit on, and the wet ground where the bucket swings
    if k.lod < 2:
        for i in range(6 if k.lod == 0 else 0):
            a = k.r(0, 6.28)
            stone(k, math.cos(a) * k.r(1.1, 1.35), -0.02, math.sin(a) * k.r(1.1, 1.35), k.r(0.1, 0.2), k.r(0.05, 0.1), k.r(0.08, 0.16), ry=k.r(0, 3))


# --------------------------------------------------------------- lamps
def lantern(k, lit=True, bail=0.12, s=1.0):
    """A barn lantern, its glass about the origin."""
    n = 10 if k.lod == 0 else 6 if k.lod == 1 else 4
    b = 0x7A5A2C
    k.lathe([(0.075, -0.2), (0.09, -0.185), (0.09, -0.15), (0.06, -0.125), (0.055, -0.105)] if k.lod == 0 else [(0.09, -0.2), (0.055, -0.105)], n, 'iron', b, 0.5, 50, cap0=True)
    prof = [(0.045, -0.105), (0.074, -0.04), (0.078, 0.02), (0.05, 0.1)] if k.lod == 0 else [(0.05, -0.105), (0.078, -0.01), (0.05, 0.1)] if k.lod == 1 else [(0.07, -0.105), (0.06, 0.1)]
    g = k.lathe(prof, n, 'glass', 0xffffff, 0.0, 80, cols=None)
    hot = [v3(3.2, 1.35, 0.32), v3(7.6, 4.2, 1.35), v3(5.4, 2.7, 0.8), v3(2.6, 1.1, 0.3)]
    if k.lod == 1:
        hot = [hot[0], hot[1], hot[3]]
    if k.lod == 2:
        hot = [hot[1], hot[2]]
    if lit:
        g.glow = 1.0
        g.col = v3(1, 1, 1)
        nn = n
        f2 = []
        for f in g.f:
            f2.append((f[0], False, None, None))
        g.f = f2
        g.vcol = [hot[i // nn] for i in range(len(g.v))]
    k.lathe([(0.062, 0.098), (0.105, 0.11), (0.06, 0.16), (0.034, 0.17), (0.034, 0.2), (0.058, 0.205), (0.03, 0.23), (0.0, 0.235)] if k.lod == 0 else [(0.105, 0.1), (0.05, 0.17), (0.0, 0.23)], n, 'iron', IRON, 0.4, 50)
    if k.lod < 2:
        for sx in (-1, 1):
            k.tube([(sx * 0.088, -0.17, 0), (sx * 0.11, -0.05, 0), (sx * 0.1, 0.12, 0)] if k.lod == 0 else [(sx * 0.1, -0.16, 0), (sx * 0.1, 0.12, 0)], 0.008, None, 5 if k.lod == 0 else 3, 'iron', IRON, 0.45)
        if k.lod == 0:
            for y in (-0.06, 0.05):
                k.tube([(math.cos(i / 10 * math.tau) * 0.086, y, math.sin(i / 10 * math.tau) * 0.086) for i in range(10)], 0.003, None, 3, 'iron', IRON, 0.45, closed=True)
            for a in (0.8, 2.35, 3.95, 5.5):
                k.tube([(math.cos(a) * 0.07, -0.12, math.sin(a) * 0.07), (math.cos(a) * 0.087, 0.0, math.sin(a) * 0.087), (math.cos(a) * 0.07, 0.105, math.sin(a) * 0.07)], 0.003, None, 3, 'iron', IRON, 0.45)
        if bail:
            m = 8 if k.lod == 0 else 4
            k.tube([(math.cos(math.pi * i / m) * 0.105, 0.1 + math.sin(math.pi * i / m) * (0.16 + bail), 0) for i in range(m + 1)], 0.0045, None, 4 if k.lod == 0 else 3, 'iron', IRON, 0.4, 0)


@piece('lamp_post')
def lamp_post(k):
    """A street lamp: an adzed post in a stone collar, a forged bracket, a lantern hung to swing."""
    k.dust_h = 0.7
    k.dust = 0.6
    c = 0x5E4632
    k.board((0, -0.05, 0), (0.0, 3.16, 0.012), 0.17, 0.16, (0, 0, 1), c, seg=4, ch=0.026, two=True, rough=1.7, endch=True)
    if k.lod < 2:
        for i in range(6 if k.lod == 0 else 4):
            a = i / (6 if k.lod == 0 else 4) * math.tau + 0.3
            stone(k, math.cos(a) * 0.17, -0.02, math.sin(a) * 0.17, 0.16, k.r(0.08, 0.13), 0.13, 0x9A7E68, -a + 1.57)
        k.split((0.03, 3.1, 0.09), (0.02, -1, 0), (0, 0, 1), 0.5, 0.01, shade(c, 1))
        k.plate((0.0, 2.98, 0.082), (0, 0, 1), (0, 1, 0), 0.22, 0.05, 0.006, bolts=2)
        k.plate((0.0, 2.5, 0.082), (0, 0, 1), (0, 1, 0), 0.12, 0.05, 0.006, bolts=1)
    # a square cap, weathered
    k.board((-0.13, 3.18, 0), (0.13, 3.18, 0), 0.25, 0.04, (0, 1, 0), 0x7A6048, seg=1, two=True, endch=True, ch=0.01)
    s = 6 if k.lod == 0 else 4 if k.lod == 1 else 3
    k.tube([(0.06, 3.0, 0), (0.3, 3.05, 0), (0.55, 3.05, 0), (0.64, 3.09, 0), (0.67, 3.15, 0), (0.62, 3.18, 0)] if k.lod == 0 else [(0.06, 3.0, 0), (0.6, 3.05, 0)], 0.014, 0.009, s, 'iron', IRON, 0.45)
    k.tube([(0.07, 2.5, 0), (0.12, 2.74, 0), (0.28, 2.93, 0), (0.46, 3.03, 0)] if k.lod == 0 else [(0.07, 2.5, 0), (0.44, 3.02, 0)], 0.012, 0.008, s, 'iron', IRON, 0.45)
    with k.at(0.55, 2.64, 0, s=1.25):
        lantern(k)
    if k.lod == 0:
        k.tube([(0.55, 2.98, 0), (0.545, 3.02, 0.012), (0.55, 3.07, 0)], 0.005, None, 4, 'iron', IRON, 0.4)


# --------------------------------------------------------------- the notice board
@piece('notice_board')
def notice_board(k):
    """The board outside the sheriff's: five wide planks on two posts, a little roof, old nails and torn corners."""
    k.dust_h = 0.6
    c = 0x7E6248
    for sx in (-1, 1):
        k.board((sx * 0.98, -0.06, -0.04), (sx * 0.985, 2.42, -0.035), 0.13, 0.12, (0, 0, 1), 0x5A4230, seg=4, ch=0.016, two=True, rough=1.6, endch=True)
    n = 6
    for i in range(n):
        y = 0.92 + i * 0.225
        b = k.board((-1.06, y, 0.035), (1.06, y + k.r(-0.004, 0.004), 0.035), 0.219, 0.028, (0, 0, 1), c, seg=4, two=True, endch=True)
        for sx in (-1, 1):
            for q in (-0.06, 0.06):
                k.nail((sx * 0.98, y + q, 0.05), (0, 0, 1), 0.007, 0.07, b.col)
        if k.r() < 0.6:
            s = k.rnd.choice([-1, 1])
            k.split((s * 1.055, y + k.r(-0.06, 0.06), 0.05), (-s, 0.02, 0), (0, 0, 1), k.r(0.12, 0.35), 0.008, b.col)
    if k.lod == 0:
        # tacks left from a hundred papers
        for _ in range(26):
            k.nail((k.r(-0.95, 0.95), k.r(0.9, 2.1), 0.05), (0, 0, 1), 0.004)
    # the hood: three boards a side of a low ridge
    for sz in (-1, 1):
        m = 1 if k.lod == 2 else 2
        for j in range(m):
            w = 0.36 / m
            z = sz * (0.33 - w * (j + 0.5) * 0.92)
            y = 2.45 + (0.16 / m) * (j + 0.5)
            k.board((-1.24, y, z), (1.24, y, z), w * 1.1, 0.022, (0, 1, sz * 0.42), 0x6A5442, seg=3, two=True, endch=True)
    k.board((-1.26, 2.625, 0), (1.26, 2.625, 0), 0.09, 0.03, (0, 1, 0), 0x5A4636, seg=2, two=True, endch=True)
    for sx in (-1, 1):
        k.mesh([(sx * 1.05, 2.4, -0.26), (sx * 1.05, 2.4, 0.26), (sx * 1.05, 2.6, 0)], [(0, 1, 2), (2, 1, 0)], 'wood', c)
    k.board((-1.0, 2.33, 0.06), (1.0, 2.33, 0.06), 0.17, 0.03, (0, 0, 1), 0x4A3324, seg=2, two=True, endch=True)


@piece('blade_sign')
def blade_sign(k):
    """A board hung out over the walk to be read from up and down the street: its lettering is its print. Its wall is at x = 0."""
    k.ground = False
    k.dust = 0
    k.dust_top = 0.1
    s = 6 if k.lod == 0 else 4 if k.lod == 1 else 3
    k.plate((0.006, 0.42, 0), (1, 0, 0), (0, 1, 0), 0.34, 0.06, 0.008, bolts=3)
    k.tube([(0.0, 0.5, 0), (0.5, 0.515, 0), (1.0, 0.505, 0), (1.09, 0.53, 0), (1.12, 0.58, 0), (1.07, 0.61, 0), (1.035, 0.58, 0)] if k.lod == 0 else [(0.0, 0.5, 0), (1.1, 0.51, 0)], 0.013, 0.01, s, 'iron', IRON, 0.45)
    k.tube([(0.0, 0.28, 0), (0.12, 0.33, 0), (0.26, 0.43, 0), (0.42, 0.505, 0)] if k.lod == 0 else [(0.0, 0.28, 0), (0.42, 0.505, 0)], 0.01, None, s, 'iron', IRON, 0.45)
    with k.at(0.6, 0, 0, rx=0.03):
        k.board((-0.43, 0.13, 0), (0.43, 0.13, 0), 0.26, 0.034, (0, 0, 1), 0x4A3324, seg=2, two=True, endch=True, tint=0.02, ch=0.008)
        k.board((-0.43, -0.13, 0), (0.43, -0.13, 0), 0.26, 0.034, (0, 0, 1), 0x4A3324, seg=2, two=True, endch=True, tint=0.02, ch=0.008)
        for sx in (-1, 1):
            if k.lod < 2:
                k.plate((sx * 0.33, 0.24, 0.018), (0, 0, 1), (0, 1, 0), 0.1, 0.035, 0.004, bolts=1)
                k.tube([(sx * 0.33, 0.27, 0), (sx * 0.33, 0.51, 0)], 0.006, None, 4, 'iron', IRON, 0.4)
        for sz in (-1, 1):
            k.print_('*', (0, 0, sz * 0.018), (0, 0, sz), (0, 1, 0), 0.8, 0.47)


# --------------------------------------------------------------- tools and yard things
@piece('shovel')
def shovel(k):
    """Leant on a wall: its foot out from it, its grip on it (the wall is at z = 0, behind)."""
    with k.at(0, 0, 0.3, rx=-0.2):
        handle(k, (0, 0.34, 0), (0.0, 1.42, 0.0), 0.017)
        if k.lod < 2:
            handle(k, (-0.06, 1.44, 0), (0.06, 1.44, 0), 0.015)
        rows = [[(-0.1, 0.32, 0.02), (0, 0.33, -0.012), (0.1, 0.32, 0.02)], [(-0.12, 0.16, 0.022), (0, 0.16, -0.01), (0.12, 0.16, 0.022)], [(-0.07, 0.03, 0.01), (0, 0.0, 0.0), (0.07, 0.03, 0.01)]]
        k.sheet(rows[::-1], 'iron', 0x5A5048, 0.4, both=True, limit=70)
        k.lathe([(0.024, 0.28), (0.022, 0.5)], 6 if k.lod == 0 else 4, 'iron', IRON, 0.4)


@piece('pick')
def pick(k):
    with k.at(0, 0, 0.26, rx=-0.22, rz=0.1):
        handle(k, (0, 0.02, 0), (0, 0.92, 0), 0.02, 0x8A6640)
        n = 7 if k.lod == 0 else 4
        pts = [(-0.3 + 0.6 * i / (n - 1), 0.9 - 0.28 * ((i / (n - 1) * 2 - 1) ** 2) * 0.5, 0) for i in range(n)]
        for a, b, r0, r1 in [(pts[: n // 2 + 1], None, 0.008, 0.024), (pts[n // 2 :], None, 0.024, 0.01)]:
            k.tube(a, r0, r1, 5 if k.lod == 0 else 4, 'iron', 0x4E4640, 0.45)
        k.box(0, 0.9, 0, 0.07, 0.06, 0.055, 0x3E3834, 'iron', 0.4, ch=0.008)


@piece('broom')
def broom(k):
    with k.at(0, 0, 0.22, rx=-0.14):
        handle(k, (0, 0.36, 0), (0, 1.4, 0), 0.013)
        n = 9 if k.lod == 0 else 6
        k.lathe([(0.1, 0.0), (0.085, 0.16), (0.045, 0.34), (0.018, 0.42)], n, 'cloth', 0xC2A052, 0.0, 60, tone=[(0.7, 0.95), (0.95, 1.1), (1.1, 0.9)])
        if k.lod == 0:
            for y in (0.27, 0.31):
                k.tube([(math.cos(i / 8 * math.tau) * 0.064, y, math.sin(i / 8 * math.tau) * 0.064) for i in range(8)], 0.005, None, 4, 'rope', 0x7A2A1C, closed=True)
            straws(k, 18, lambda: (k.r(-0.09, 0.09), 0.02, k.r(-0.09, 0.09)), -0.3, 0.03, 0.07)


@piece('ladder')
def ladder(k):
    """Leant on a wall, 3 m."""
    with k.at(0, 0, 0.78, rx=-0.26):
        for sx in (-0.22, 0.22):
            stick(k, (sx, 0, 0), (sx * 0.86, 3.0, 0), 0.032, 0.026, 0x9A8060, 7, 4, 0.012)
        for i in range(9):
            y = 0.28 + i * 0.31
            w = 0.22 - 0.03 * y / 3
            if k.lod == 0:
                stick(k, (-w - 0.03, y, 0.0), (w + 0.03, y + k.r(-0.01, 0.01), 0.0), 0.016, 0.016, 0x8A6E4C, 6, 1, 0)
            elif k.lod == 1:
                k.rod((-w, y, 0.0), (w, y, 0.0), 0.017, None, 4, 'wood', 0x8A6E4C, 0, 0)
            else:
                k.board((-w, y, 0.0), (w, y, 0.0), 0.04, 0.02, (0, 0, 1), 0x8A6E4C)


@piece('barrow', seed=2)
def barrow(k):
    """A wooden wheelbarrow, sand in it, set down on its legs."""
    c = 0x86664A
    with k.at(0, 0, 0):
        for sx in (-1, 1):
            k.board((sx * 0.13, 0.27, -0.72), (sx * 0.3, 0.5, 0.86), 0.06, 0.05, (sx, 0, 0), c, seg=3, two=True, endch=True)
            k.board((sx * 0.235, 0.42, 0.28), (sx * 0.3, 0.0, 0.36), 0.05, 0.045, (0, 0, 1), c, seg=1, two=True, endch=True)
        with k.at(0, 0.235, -0.7):
            wheel(k, 0.235, 0x7A5A3E, 7, 0.05, felloe=0.05)
        with k.at(0, 0.42, 0.0, rx=-0.13):
            L, W = 0.42, 0.25
            for i in range(4):
                k.board((-W, 0.0, -L + (i + 0.5) * L / 2), (W, 0.0, -L + (i + 0.5) * L / 2), L / 2 - 0.006, 0.02, (0, 1, 0), c, seg=1, two=True, ends=0)
            for sx in (-1, 1):
                k.board((sx * (W + 0.06), 0.13, -L - 0.03), (sx * (W + 0.06), 0.13, L), 0.27, 0.02, (sx, 0.35, 0), c, seg=2, two=True, endch=True)
            k.board((-W - 0.05, 0.13, -L - 0.05), (W + 0.05, 0.13, -L - 0.05), 0.27, 0.02, (0, 0.3, -1), c, seg=1, two=True, endch=True)
            # the load
            n = 6 if k.lod == 0 else 3
            rows = [[((i / n * 2 - 1) * (W + 0.03), 0.07 + 0.17 * math.cos((i / n * 2 - 1) * 1.4) * math.cos((j / n * 2 - 0.9) * 1.25) + k.r(-0.012, 0.012), -(j / n * 2 - 1) * L * 0.95 - 0.02) for i in range(n + 1)] for j in range(n + 1)]
            k.sheet(rows, 'dirt', 0xA0603A, both=False, limit=50)


@piece('chopping_block', seed=8)
def chopping_block(k):
    """A round of cottonwood with an axe left in it, and what it has split."""
    n = 14 if k.lod == 0 else 9 if k.lod == 1 else 6
    rr = [0.27 * (1 + k.r(-0.05, 0.06)) for _ in range(n)]
    q = k.part('wood', 0x6E5844, 0, (0, 1, 0), 40)
    ys = [(0, 1.1), (0.08, 1.0), (0.5, 0.98)] if k.lod < 2 else [(0, 1.05), (0.5, 0.98)]
    for y, s in ys:
        k.put(q, [(math.cos(i / n * math.tau) * rr[i] * s, y, math.sin(i / n * math.tau) * rr[i] * s) for i in range(n)])
    for j in range(len(ys) - 1):
        for i in range(n):
            m = (i + 1) % n
            q.f.append(((j * n + i, (j + 1) * n + i, (j + 1) * n + m, j * n + m), False, None, None))
    t = k.part('wood', 0xB89468, 0, None)
    if k.lod < 2:
        for s in (0.98, 0.62, 0.3):
            k.put(t, [(math.cos(i / n * math.tau) * rr[i] * s, 0.5, math.sin(i / n * math.tau) * rr[i] * s) for i in range(n)])
        for j in range(2):
            for i in range(n):
                m = (i + 1) % n
                t.f.append(((j * n + i, (j + 1) * n + i, (j + 1) * n + m, j * n + m), False, (0.8, 1.06, 1.06, 0.8), None))
        t.f.append((tuple(reversed(range(2 * n, 3 * n))), False, None, None))
        for a in (0.4, 2.2, 3.4, 5.1):
            k.split((math.cos(a) * 0.26, 0.5, math.sin(a) * 0.26), (-math.cos(a), 0, -math.sin(a)), (0, 1, 0), k.r(0.12, 0.2), 0.008, 0xB89468)
    else:
        k.put(t, [(math.cos(i / n * math.tau) * rr[i] * 0.98, 0.5, math.sin(i / n * math.tau) * rr[i] * 0.98) for i in range(n)])
        t.f.append((tuple(reversed(range(n))), False, None, None))
    # the axe
    with k.at(0.03, 0.5, 0.02, ry=0.7, rz=0.42):
        handle(k, (0.0, 0.05, 0.0), (0.0, 0.72, 0.03), 0.016, 0xA07C4E)
        k.mesh([(-0.02, -0.0, 0.075), (0.02, -0.0, 0.075), (0.0, -0.05, 0.1), (-0.018, 0.09, 0.05), (0.018, 0.09, 0.05), (-0.022, 0.09, -0.05), (0.022, 0.09, -0.05), (-0.022, 0.0, -0.05), (0.022, 0.0, -0.05), (0.0, -0.05, -0.09)],
               [(3, 0, 1, 4), (0, 2, 1), (5, 7, 0, 3), (4, 1, 8, 6), (7, 9, 2, 0), (1, 2, 9, 8), (5, 3, 4, 6), (6, 8, 7, 5), (8, 9, 7)], 'iron', 0x6A645E, 0.5, limit=30)
    if k.lod < 2:
        for i in range(7 if k.lod == 0 else 4):
            a = k.r(0, 6.28)
            billet(k, math.cos(a) * k.r(0.42, 0.7), 0.05, math.sin(a) * k.r(0.42, 0.7), k.r(0.07, 0.1), 0.4, k.r(0, 3.1), k.r(-0.08, 0.08))
    if k.lod == 0:
        straws(k, 16, lambda: (k.r(-0.6, 0.6), 0.006, k.r(-0.6, 0.6)), 0.05, 0.03, 0.07, 0xC2A070, 0.009)


def billet(k, x, y, z, s, L, ry=0.0, rx=0.0, c=None):
    """A stick of split firewood about (x, y, z), along its own z: bark on the round side, pale where it split."""
    c = c or k.rnd.choice([0xB08A5C, 0xA07A50, 0xBC9668])
    a0 = k.r(0, 6.28)
    with k.at(x, y, z, ry=ry, rx=rx):
        pts = []
        an = [a0, a0 + 1.0, a0 + 2.0, a0 + 3.6] if k.lod == 0 else [a0, a0 + 2.1, a0 + 4.1]
        m = len(an)
        for zz in (-L / 2, L / 2):
            pts += [(math.cos(a) * s * 0.62 * (0.9 if i == m - 1 else 1), math.sin(a) * s * 0.62, zz + (k.r(-0.01, 0.01) if k.lod == 0 else 0)) for i, a in enumerate(an)]
        f, cols = [], []
        for i in range(m):
            j = (i + 1) % m
            f.append((i, j, m + j, m + i))
            cols.append(col(0x5E4838) if i < m - 2 else col(c))
        f += [tuple(range(m))[::-1], tuple(range(m, 2 * m))]
        cols += [mix(c, 0xD0AE80, 0.5), mix(c, 0xD0AE80, 0.5)]
        k.mesh(pts, f, 'wood', c, axis=(0, 0, 1), limit=30, cols=cols)


@piece('firewood', seed=5)
def firewood(k):
    """A stack of split wood 1.9 m long against a wall (behind it, at z = -0.24), cut ends out, held by two stakes."""
    k.dust = 0.3
    k.reach = 0.3
    if k.lod < 2:
        y = 0.0
        for j in range(5 if k.lod == 0 else 4):
            s = 0.15 if k.lod == 0 else 0.2
            x = -0.86 + (j % 2) * s * 0.5
            while x < 0.88 - (j > 3) * 0.3:
                w = s * k.r(0.78, 1.15)
                billet(k, x + w / 2, 0.07 + j * s * 0.82 + k.r(-0.012, 0.016), k.r(-0.03, 0.05), w * 1.02, 0.42, k.r(-0.05, 0.05), k.r(-0.05, 0.05))
                x += w * 0.95
        k.box(0, 0.26, -0.12, 1.7, 0.5, 0.16, 0x2A2018, 'wood')
    else:
        k.box(0, 0.33, 0, 1.76, 0.66, 0.42, 0x94744E, 'wood', axis=(0, 0, 1))
    for sx in (-0.96, 0.95):
        stick(k, (sx, -0.05, 0.02), (sx * 1.02, 0.95, 0.03), 0.035, 0.028, 0x7A6248, 7, 3, 0.02)


@piece('lumber', seed=13)
def lumber(k):
    """New boards stacked on two bearers, 2.6 m, one slid off and leaning."""
    for sx in (-0.9, 0.9):
        k.board((sx, 0.05, -0.36), (sx, 0.05, 0.36), 0.1, 0.1, (0, 1, 0), 0x6A5038, seg=1, two=True, endch=True)
    rows = 4 if k.lod == 0 else 2 if k.lod == 1 else 1
    h = 0.16 / rows
    for j in range(rows):
        n = 3 if k.lod < 2 else 1
        for i in range(n):
            o = k.r(-0.09, 0.09)
            w = 0.63 / n
            k.board((-1.3 + o, 0.1 + h * (j + 0.5), -0.315 + w * (i + 0.5)), (1.3 + o + k.r(-0.12, 0.05), 0.1 + h * (j + 0.5), -0.315 + w * (i + 0.5) + k.r(-0.02, 0.02)), w - 0.012, h - 0.004, (0, 1, 0), 0xC29A66, seg=2, two=True, endch=True, ch=0.004)
    k.board((-0.7, 0.03, 0.62), (1.55, 0.27, 0.2), 0.2, 0.034, (0, 1, 0.5), 0xBE9460, seg=3, two=True, endch=True)


@piece('coil', seed=3)
def coil(k):
    """A coil of rope thrown down."""
    m = 14 if k.lod == 0 else 8 if k.lod == 1 else 6
    turns = 5 if k.lod == 0 else 2 if k.lod == 1 else 1
    if k.lod == 0:
        for j in range(turns):
            R = 0.21 - (j % 3) * 0.028 + k.r(-0.008, 0.008)
            y = 0.02 + (j // 3) * 0.034 + (j % 3) * 0.006
            ox, oz = k.r(-0.015, 0.015), k.r(-0.015, 0.015)
            k.tube([(ox + math.cos(i / m * math.tau) * R, y + 0.004 * math.sin(i * 1.7), oz + math.sin(i / m * math.tau) * R) for i in range(m)], 0.017, None, 6, 'rope', ROPE, closed=True, tones=(1.12, 0.74), limit=80)
        k.ropeline([(0.2, 0.03, 0.05), (0.3, 0.018, 0.14), (0.42, 0.016, 0.12), (0.5, 0.016, 0.2)], 0.016)
    else:
        for j in range(turns):
            R = 0.2 - j * 0.045
            k.tube([(math.cos(i / m * math.tau) * R, 0.03, math.sin(i / m * math.tau) * R) for i in range(m)], 0.03, None, 4 if k.lod == 1 else 3, 'rope', ROPE, closed=True)


@piece('wheel_lean', seed=6)
def wheel_lean(k):
    """A spare wheel leant against a wall (the wall is behind, at z = -0.28)."""
    with k.at(0, 0.6, 0.0, ry=math.pi / 2):
        with k.at(0, 0, 0, rz=0.2):
            wheel(k, 0.61, 0x8A6A4A, 12, 0.055)


@piece('wheel_broken', seed=7)
def wheel_broken(k):
    """A wheel past mending, half buried where it was dropped."""
    k.dust = 0.8
    k.dust_h = 0.3
    with k.at(0, 0.06, 0, rx=0.05, rz=0.1):
        with k.at(0, 0, 0, rz=math.pi / 2):
            wheel(k, 0.56, 0x8C7A64, 10, 0.055)
    if k.lod < 2:
        tuft(k, 0.2, 0.15, 0.12, 0.3, 14, 0xC2A25C)


@piece('tub', seed=2)
def tub(k):
    """A wash tub on a bench, its board in it."""
    k.board((-0.5, 0.42, 0), (0.5, 0.42, 0), 0.36, 0.035, (0, 1, 0), 0x8A6E50, seg=2, two=True, endch=True)
    for sx in (-0.4, 0.4):
        for sz in (-0.12, 0.12):
            k.board((sx, 0.0, sz * 1.35), (sx * 0.95, 0.41, sz), 0.05, 0.045, (1, 0, 0) if sx > 0 else (-1, 0, 0), 0x7A5E42, seg=1, two=True)
    n = 16 if k.lod == 0 else 10 if k.lod == 1 else 6
    with k.at(-0.05, 0.438, 0):
        g, k.ground = k.ground, False
        k.lathe([(0.21, 0), (0.262, 0.25), (0.272, 0.255), (0.262, 0.262), (0.25, 0.25)] if k.lod == 0 else [(0.21, 0), (0.265, 0.26)], n, 'iron', 0x8A8A86, 0.45, 50)
        k.lathe([(0.255, 0.255), (0.235, 0.16)], n, 'iron', 0x6A6A68, 0.4, 50)
        q = k.part('water', 0x9AA4A2, 0.7, None)
        q.dusty = 0
        k.put(q, spin(n, 0.24, 0.18))
        q.f.append((tuple(reversed(range(n))), False, None, None))
        if k.lod < 2:
            for y in (0.09, 0.19):
                if k.lod == 0:
                    k.lathe([(0.21 + 0.21 * y - 0.001, y - 0.008), (0.216 + 0.21 * y, y), (0.212 + 0.21 * y, y + 0.008)], n, 'iron', 0x9A9A96, 0.5, 60)
        k.ground = g
        # the washboard leaning in it
        with k.at(0.05, 0.12, -0.02, rx=-0.35):
            k.board((-0.13, 0.0, 0), (-0.13, 0.46, 0), 0.03, 0.025, (0, 0, 1), 0xB08A5C, seg=1, two=True)
            k.board((0.13, 0.0, 0), (0.13, 0.46, 0), 0.03, 0.025, (0, 0, 1), 0xB08A5C, seg=1, two=True)
            k.board((-0.13, 0.42, 0), (0.13, 0.42, 0), 0.08, 0.02, (0, 0, 1), 0xB08A5C, seg=1, two=True)
            r_ = 9 if k.lod == 0 else 1
            for i in range(r_):
                k.board((-0.115, 0.1 + i * 0.03 if r_ > 1 else 0.22, 0), (0.115, 0.1 + i * 0.03 if r_ > 1 else 0.22, 0), 0.028 if r_ > 1 else 0.3, 0.012, (0, 0, 1), 0x9AA0A0, seg=1, ends=0, mat='iron', gloss=0.5, tint=0)
    if k.lod == 0:
        # a shirt over the side
        rows = [[(-0.42 + i * 0.05 + 0.006 * math.sin(j * 2 + i), 0.70 - 0.0 - max(0, j - 1) * 0.08 + (0.012 if j == 1 else 0) + 0.006 * math.sin(i * 2.1), 0.0 + (0.2 + 0.03 * j if j else 0.16) + 0.012 * math.sin(i * 1.9 + j)) for i in range(5)] for j in range(5)]
        k.sheet(rows[::-1], 'cloth', 0xB9B4A4, both=True, limit=80)


@piece('milk_can')
def milk_can(k):
    n = 14 if k.lod == 0 else 9 if k.lod == 1 else 6
    k.lathe([(0.165, 0), (0.17, 0.02), (0.17, 0.4), (0.15, 0.47), (0.09, 0.53), (0.09, 0.6), (0.115, 0.63), (0.115, 0.66), (0.0, 0.675)] if k.lod == 0 else [(0.17, 0), (0.17, 0.42), (0.09, 0.53), (0.11, 0.65), (0.0, 0.67)], n, 'iron', 0x86847E, 0.5, 45)
    if k.lod < 2:
        for sx in (-1, 1):
            k.tube([(sx * 0.13, 0.47, 0), (sx * 0.2, 0.49, 0), (sx * 0.2, 0.4, 0), (sx * 0.168, 0.37, 0)], 0.009, None, 5 if k.lod == 0 else 3, 'iron', 0x6A6864, 0.45)


# --------------------------------------------------------------- what grows or blows in
@piece('weeds', seed=12)
def weeds(k):
    """Dry grass and one green thing, for the foot of a post or a step's end."""
    tuft(k, 0, 0, 0.12, 0.42, 26, 0xC8A862)
    tuft(k, 0.2, 0.06, 0.08, 0.26, 14, 0xAE9E62)
    tuft(k, -0.18, 0.1, 0.06, 0.3, 10, 0x8E9A66)


@piece('sage', seed=14)
def sage(k):
    sagebrush(k, 0, 0, 0.42, 0.52)
    tuft(k, 0.1, 0.16, 0.14, 0.2, 12, 0xBFA468)


@piece('tumbleweed', seed=15)
def tumbleweed(k):
    """Blown in and caught: a ball of dry stems."""
    R = 0.385
    n, m, w = (30, 4, 0.006) if k.lod == 0 else (14, 2, 0.012) if k.lod == 1 else (8, 2, 0.022)
    k.reach = 0.3
    rv = lambda: v3(k.r(-1, 1), k.r(-1, 1), k.r(-1, 1)) + 1e-3
    for i in range(n):
        # a stem curling round the ball from near its heart to its skin
        ax = norm(rv())
        u = norm(np.cross(ax, rv()))
        v = np.cross(ax, u)
        a0, turn, rr = k.r(0, math.tau), k.r(1.7, 2.9), R * k.r(0.72, 1.0)
        rows = []
        for j in range(m + 1):
            t = j / m
            a = a0 + turn * t
            q = (u * math.cos(a) + v * math.sin(a)) * rr * (0.3 + 0.7 * t ** 0.55)
            q = v3(q[0], q[1] * 0.9 + R * 0.74, q[2])
            s = ax * w * (1.25 - t)
            rows.append([q - s, q + s])
        k.sheet(rows, 'leaf', k.rnd.choice([0xB89664, 0xA08050, 0xC8A878]))
