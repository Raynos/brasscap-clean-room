# Lamps and signs, after docs/v3/art/packs/b07-lamps.jpg: heavy red timber held in black iron, amber
# glass with the flame seen in it.
import math

from kit import *
from shapes import *

TIMBER = 0x7C4630  # red-brown, oiled once
BLACK = 0x35302E
BRONZE = 0x5A4230  # shades and burners: lamp-black over brass
GOLD = 0xCB9138

HOT = [v3(3.2, 1.35, 0.32), v3(7.6, 4.2, 1.35), v3(5.4, 2.7, 0.8), v3(2.6, 1.1, 0.3)]


# --------------------------------------------------------------- parts
def globe(k, prof, n, hot):
    """Lit glass: a turned shape glowing by its height, hottest where the flame stands."""
    g = k.lathe(prof, n, 'glass', 0xffffff, 0.0, 88)
    g.glow = 1.0
    g.col = v3(1, 1, 1)
    g.f = [(f[0], False, None, None) for f in g.f]
    g.vcol = [hot[min(i // n, len(hot) - 1)] for i in range(len(g.v))]
    return g


def flame(k, y, s=1.0):
    """The flame itself, a leaf of light standing in front of the glass's own glow (level 0)."""
    if k.lod:
        return
    p = k.part('glass', 0xffffff, 0)
    p.glow = 1.0
    p.col = v3(1, 1, 1)
    for a in (0, math.pi / 2):
        d = v3(math.cos(a), 0, math.sin(a)) * 0.016 * s
        o = k.put(p, [v3(0, y, 0), d + v3(0, y + 0.022 * s, 0), v3(0, y + 0.085 * s, 0), -d + v3(0, y + 0.022 * s, 0)])
        c = [v3(6, 2.4, 0.4), v3(14, 9.5, 4), v3(9, 4.2, 1.0), v3(14, 9.5, 4)]
        p.vcol = (p.vcol or []) + c
        p.f += [((o, o + 1, o + 2, o + 3), False, None, None), ((o + 3, o + 2, o + 1, o), False, None, None)]


def strap(k, x, y, w, h, d, c=BLACK, bolt=0.017, axis='y'):
    """An iron band round a square timber, a bolt in each face that is seen. `axis`: the way the timber runs."""
    t = 0.012
    if axis == 'y':
        k.box(x, y, 0, w + t * 2, h, d + t * 2, c, 'iron', 0.4, ch=0.006)
        for sz in (-1, 1):
            for q in (-0.3, 0.3):
                k.nail((x + q * w, y, sz * (d / 2 + t)), (0, 0, sz), bolt, h=0.009)
        for sx in (-1, 1):
            k.nail((x + sx * (w / 2 + t), y, 0), (sx, 0, 0), bolt, h=0.009)
    else:
        k.box(x, y, 0, h, w + t * 2, d + t * 2, c, 'iron', 0.4, ch=0.006)
        for sz in (-1, 1):
            k.nail((x, y + w * 0.12, sz * (d / 2 + t)), (0, 0, sz), bolt * 1.15, h=0.011)


def ring_eye(k, x, y, r=0.03, t=0.008, c=BLACK):
    if k.lod == 0:
        k.tube([(x + math.cos(i / 8 * math.tau) * r, y + math.sin(i / 8 * math.tau) * r, 0) for i in range(8)], t, None, 5, 'iron', c, 0.45, closed=True)


def shade_lamp(k, r=0.17):
    """A lamp under a tin shade, hung from its eye at the origin: ventilator, cone, amber globe, brass font."""
    n = 12 if k.lod == 0 else 7 if k.lod == 1 else 5
    ring_eye(k, 0, -0.03, 0.026, 0.007)
    if k.lod < 2:
        k.lathe([(0.062, -0.13), (0.066, -0.115), (0.05, -0.085), (0.05, -0.07), (0.03, -0.056), (0.0, -0.05)] if k.lod == 0 else [(0.064, -0.13), (0.0, -0.05)], n, 'iron', BRONZE, 0.45, 40)
    k.lathe([(r, -0.225), (r + 0.004, -0.215), (r * 0.62, -0.165), (0.062, -0.125)] if k.lod == 0 else [(r, -0.222), (0.05, -0.1)], n, 'iron', BRONZE, 0.42, 40 if k.lod < 2 else 91)
    # its underside, painted white once: the lamp lights it
    u = k.lathe([(0.055, -0.135), (r, -0.225)], n, 'iron', 0xffffff, 0.0, 60)
    u.glow = 1.0
    u.f = [(f[0], False, None, None) for f in u.f]
    u.vcol = [v3(1.9, 0.95, 0.3) if i < n else v3(0.75, 0.32, 0.1) for i in range(len(u.v))]
    globe(k, [(0.04, -0.4), (0.066, -0.375), (0.073, -0.34), (0.062, -0.295), (0.042, -0.25), (0.034, -0.17)] if k.lod == 0 else [(0.044, -0.4), (0.073, -0.345), (0.036, -0.2)], n, [HOT[0], HOT[1], HOT[1], HOT[2], HOT[3], HOT[3]] if k.lod == 0 else [HOT[0], HOT[1], HOT[3]])
    k.lathe([(0.0, -0.465), (0.03, -0.463), (0.048, -0.448), (0.048, -0.432), (0.034, -0.422), (0.05, -0.412), (0.05, -0.4), (0.036, -0.395)] if k.lod == 0 else [(0.0, -0.465), (0.048, -0.44), (0.046, -0.4)] if k.lod == 1 else [(0.02, -0.465), (0.048, -0.4)], n, 'brass', 0x7A5226, 0.6, 40 if k.lod < 2 else 91)


# --------------------------------------------------------------- the hero: Fitch's rifle
def big_rifle(k):
    """A lever rifle two metres long cut from plank and sheet, black and gold, its receiver at the origin, muzzle to +x."""
    dark = 0x251A18
    if k.lod == 2:
        bar8(k, [(-0.88, -0.31, 0.3, 0.09), (-0.3, -0.045, 0.12, 0.08)], 'wood', dark, 0.2)
        k.box(0, 0, 0, 0.42, 0.18, 0.1, GOLD, 'brass', 0.7)
        k.box(0.66, 0.02, 0, 0.92, 0.1, 0.075, BLACK, 'iron', 0.5)
        return
    bar8(k, [(-0.87, -0.31, 0.31, 0.088), (-0.7, -0.235, 0.265, 0.09), (-0.5, -0.145, 0.205, 0.086), (-0.36, -0.07, 0.135, 0.074), (-0.26, -0.03, 0.12, 0.07), (-0.16, -0.012, 0.135, 0.072)] if k.lod == 0 else [(-0.87, -0.31, 0.31, 0.088), (-0.36, -0.07, 0.135, 0.074), (-0.16, -0.012, 0.135, 0.072)], 'wood', dark, 0.3)
    bar8(k, [(-0.915, -0.32, 0.335, 0.1), (-0.865, -0.305, 0.325, 0.1)], 'brass', GOLD, 0.7)
    prism(k, [(-0.2, -0.095), (0.2, -0.095), (0.215, 0.085), (0.02, 0.108), (-0.13, 0.108), (-0.21, 0.03)], 0.1, 'brass', GOLD, 0.7, 0.009)
    if k.lod == 0:
        prism(k, [(-0.13, -0.055), (0.1, -0.055), (0.145, 0.0), (0.105, 0.05), (-0.1, 0.05), (-0.15, 0.0)], 0.108, 'iron', BLACK, 0.5, 0.005)
        for sz in (-1, 1):
            # a scroll cut through the black
            k.tube([(-0.075, -0.012, sz * 0.056), (-0.04, 0.014, sz * 0.056), (0.0, -0.004, sz * 0.056), (0.04, -0.014, sz * 0.056), (0.078, 0.01, sz * 0.056)], 0.006, 0.003, 4, 'brass', GOLD, 0.7)
            for x, y in ((-0.165, -0.06), (0.17, -0.06), (0.17, 0.055)):
                k.nail((x, y, sz * 0.05), (0, 0, sz), 0.011, h=0.005)
        # hammer, and the rear sight
        prism(k, [(-0.225, 0.06), (-0.15, 0.09), (-0.17, 0.125), (-0.255, 0.15), (-0.262, 0.135), (-0.21, 0.105)][::1], 0.03, 'iron', BLACK, 0.5, 0.003)
        prism(k, [(0.27, 0.07), (0.39, 0.07), (0.33, 0.1), (0.28, 0.115)], 0.03, 'iron', BLACK, 0.5, 0.003)
    # the lever's loop, and the trigger in it
    s = 6 if k.lod == 0 else 3
    k.tube([(0.1, -0.09, 0), (0.05, -0.15, 0), (-0.02, -0.235, 0), (-0.12, -0.285, 0), (-0.26, -0.315, 0), (-0.33, -0.285, 0), (-0.33, -0.225, 0), (-0.25, -0.165, 0), (-0.13, -0.1, 0)] if k.lod == 0 else [(0.1, -0.09, 0), (-0.02, -0.235, 0), (-0.28, -0.31, 0), (-0.3, -0.2, 0), (-0.13, -0.1, 0)], 0.016, None, s, 'brass', GOLD, 0.7)
    if k.lod == 0:
        k.tube([(-0.05, -0.09, 0), (-0.03, -0.15, 0), (-0.055, -0.195, 0)], 0.009, 0.006, 5, 'iron', BLACK, 0.5)
    bar8(k, [(0.2, -0.012, 0.125, 0.09), (0.45, -0.008, 0.118, 0.088), (0.69, -0.002, 0.098, 0.082)] if k.lod == 0 else [(0.2, -0.012, 0.125, 0.09), (0.69, -0.002, 0.098, 0.082)], 'wood', dark, 0.3)
    bar8(k, [(0.2, 0.052, 0.066, 0.062), (1.1, 0.052, 0.06, 0.056)], 'iron', BLACK, 0.55)
    k.rod((0.69, -0.022, 0), (1.02, -0.022, 0), 0.027, None, 8 if k.lod == 0 else 4, 'iron', BLACK, 0.55)
    bar8(k, [(0.67, 0.014, 0.15, 0.1), (0.735, 0.014, 0.15, 0.1)], 'brass', GOLD, 0.7)
    bar8(k, [(1.0, 0.016, 0.142, 0.094), (1.06, 0.016, 0.142, 0.094)], 'brass', GOLD, 0.7)
    if k.lod == 0:
        prism(k, [(1.01, 0.08), (1.055, 0.08), (1.045, 0.125), (1.02, 0.125)], 0.026, 'brass', GOLD, 0.7, 0.003)


@piece('rifle_sign', seed=4)
def rifle_sign(k):
    """Fitch's: a rifle as long as a man on two chains under a beam. The post is at the origin, the beam runs out along +x."""
    k.dust_h = 0.9
    k.dust = 0.5
    k.wear = 1.2
    H, B = 3.95, 3.5  # the post's top, the beam's middle
    c = TIMBER
    if k.lod == 2:
        k.box(0, H / 2, 0, 0.24, H, 0.24, c)
        k.box(0, 0.16, 0, 0.36, 0.34, 0.36, shade(c, 0.9))
        k.box(1.27, B, 0, 2.34, 0.17, 0.15, shade(c, 1.06))
        k.board((0.1, 2.82, 0), (0.72, 3.44, 0), 0.12, 0.11, (0, 0, 1), c)
        with k.at(1.24, 3.02, 0):
            big_rifle(k)
        for x in (1.12, 1.93):
            k.box(x, 3.27, 0, 0.03, 0.34, 0.03, BLACK, 'iron')
        return
    # the post: a sill block, the shaft with its corners taken off, a cap with a hip to it
    P = 0.31
    k.board((0, -0.05, 0), (0, 0.33, 0), 0.45, 0.45, (0, 0, 1), shade(c, 0.88), seg=1, ch=0.05, two=True, endch=True)
    k.board((0, 0.3, 0), (0.0, H - 0.2, 0), P, P, (0, 0, 1), c, seg=6, ch=0.034, two=True, rough=2.4)
    k.box(0, H - 0.13, 0, P + 0.08, 0.17, P + 0.08, shade(c, 1.04), ch=0.035)
    k.lathe([(0.255, H - 0.046), (0.1, H + 0.045), (0, H + 0.05)], 4, 'wood', shade(c, 1.12), 0, 30, phase=math.pi / 4)
    strap(k, 0, 0.43, P, 0.14, P, bolt=0.021)
    strap(k, 0, B, P, 0.26, P, bolt=0.024)
    for y0, y1, x in ((1.1, 1.75, 0.03), (2.35, 2.9, -0.05), (0.55, 0.95, 0.07)):
        k.split((x, y0, 0.156), (0.03, 1, 0), (0, 0, 1), y1 - y0, 0.012, c)
    # the beam, brought to a point, and its brace
    bar8(k, [(0.14, B, 0.215, 0.19), (0.9, B + 0.007, 0.212, 0.19), (1.7, B + 0.005, 0.21, 0.186), (2.4, B, 0.206, 0.184), (2.55, B, 0.05, 0.16)] if k.lod == 0 else [(0.14, B, 0.215, 0.19), (2.4, B, 0.206, 0.184), (2.55, B, 0.05, 0.16)], 'wood', shade(c, 1.08), 0, cut=0.13)
    k.board((0.1, 2.7, 0), (0.84, 3.44, 0), 0.16, 0.15, (0, 0, 1), shade(c, 0.98), seg=3, ch=0.022, two=True, rough=1.8)
    k.split((2.2, B + 0.02, 0.094), (-1, 0.02, 0), (0, 0, 1), 0.7, 0.012, c)
    # what it hangs by
    RX = 1.24
    RY = 3.02
    for x, top in ((RX - 0.12, 0.108), (RX + 0.7, 0.09)):
        strap(k, x, B, 0.212, 0.115, 0.19, bolt=0.02, axis='x')
        if k.lod == 0:
            k.tube([(x, B - 0.112, 0), (x + 0.034, B - 0.145, 0), (x, B - 0.18, 0), (x - 0.034, B - 0.145, 0)], 0.012, None, 5, 'iron', BLACK, 0.45, closed=True)
        chain(k, [(x, B - 0.15, 0), (x, RY + top + 0.015, 0)], 0.125, BLACK)
        ring_eye(k, x, RY + top + 0.012, 0.026, 0.008)
    with k.at(RX, RY, 0, rx=0.02):
        big_rifle(k)


# --------------------------------------------------------------- lamps
@piece('bracket_lamp', seed=5)
def bracket_lamp(k):
    """A lamp on a forged scroll out from a wall: the wall is behind, at z = 0, and the origin where the scroll leaves it."""
    k.ground = False
    k.dust = 0
    k.dust_top = 0.12
    k.board((0, -0.27, 0.025), (0, 0.27, 0.025), 0.13, 0.05, (0, 0, 1), TIMBER, seg=2, ch=0.014, endch=True)
    for y in (-0.2, 0.2):
        k.nail((0, y, 0.05), (0, 0, 1), 0.016, h=0.009)
    s = 6 if k.lod == 0 else 4 if k.lod == 1 else 3
    z = lambda pts: [(0, y, q) for q, y in pts]
    big = [(0.045, 0.05), (0.13, 0.085), (0.23, 0.18), (0.35, 0.225), (0.45, 0.165), (0.44, 0.075), (0.375, 0.085), (0.375, 0.14)]
    k.tube(curve(z(big), 3) if k.lod == 0 else z(big) if k.lod == 1 else z([big[0], big[2], big[3], big[5]]), 0.017, 0.01, s, 'iron', BLACK, 0.5, 0 if k.lod == 2 else 3, 65 if k.lod < 2 else 130)
    if k.lod < 2:
        k.rod((0, 0.075, 0.425), (0, -0.05, 0.42), 0.007, None, s, 'iron', BLACK, 0.5)
        low = [(0.045, -0.16), (0.11, -0.13), (0.17, -0.05), (0.2, 0.05), (0.17, 0.115)]
        k.tube(z([low[0], low[2], low[4]]) if k.lod else curve(z(low), 3), 0.013, 0.011, s, 'iron', BLACK, 0.5)
        if k.lod == 0:
            # the curl inside the scroll
            k.tube(curve(z([(0.19, 0.02), (0.15, 0.07), (0.095, 0.05), (0.09, -0.01), (0.125, -0.03), (0.14, 0.0)]), 3), 0.0105, 0.007, 5, 'iron', BLACK, 0.5)
        k.plate((0, 0.05, 0.052), (0, 0, 1), (0, 1, 0), 0.1, 0.06, 0.006, BLACK)
        k.plate((0, -0.15, 0.052), (0, 0, 1), (0, 1, 0), 0.08, 0.06, 0.006, BLACK)
    with k.at(0, 0.04, 0.42):
        shade_lamp(k, 0.17)
        flame(k, -0.37)


@piece('lantern', seed=6)
def lantern(k):
    """The barn lantern everybody carries, its glass about the origin, its foot 20 cm under it: hung by its bail or stood down."""
    k.ground = False
    k.dust_top = 0.1
    n = 12 if k.lod == 0 else 6 if k.lod == 1 else 4
    b = 0x74502A
    k.lathe([(0.0, -0.2), (0.084, -0.2), (0.092, -0.19), (0.092, -0.15), (0.07, -0.135), (0.05, -0.125), (0.056, -0.112), (0.05, -0.1)] if k.lod == 0 else [(0.0, -0.2), (0.092, -0.19), (0.05, -0.105)], n, 'brass', b, 0.55, 40)
    globe(k, [(0.045, -0.105), (0.07, -0.055), (0.075, 0.0), (0.056, 0.07), (0.046, 0.1)] if k.lod == 0 else [(0.05, -0.105), (0.076, -0.02), (0.048, 0.1)] if k.lod == 1 else [(0.07, -0.105), (0.058, 0.1)], n, [HOT[0], HOT[1], HOT[1], HOT[2], HOT[3]] if k.lod == 0 else [HOT[0], HOT[1], HOT[3]] if k.lod == 1 else [HOT[1], HOT[2]])
    flame(k, -0.085)
    k.lathe([(0.05, 0.095), (0.088, 0.105), (0.088, 0.118), (0.056, 0.14), (0.05, 0.172), (0.068, 0.18), (0.05, 0.205), (0.018, 0.222), (0.0, 0.224)] if k.lod == 0 else [(0.088, 0.1), (0.05, 0.172), (0.0, 0.222)], n, 'iron', BRONZE, 0.45, 40)
    if k.lod == 2:
        return
    # the two air tubes that make it a lantern, shouldered in over the globe
    for sx in (-1, 1):
        k.tube([(sx * 0.088, -0.17, 0), (sx * 0.114, -0.15, 0), (sx * 0.117, -0.02, 0), (sx * 0.104, 0.1, 0), (sx * 0.06, 0.155, 0)] if k.lod == 0 else [(sx * 0.1, -0.17, 0), (sx * 0.115, -0.03, 0), (sx * 0.07, 0.14, 0)], 0.0115, None, 6 if k.lod == 0 else 3, 'iron', BRONZE, 0.5)
    if k.lod == 0:
        # a wire crossed in front of the glass and behind it, and the lift for the globe
        for sz in (-1, 1):
            for sx in (-1, 1):
                k.tube([(sx * 0.11, -0.07, 0), (0, 0.0, sz * 0.086), (-sx * 0.11, 0.06, 0)], 0.0036, None, 4, 'iron', BLACK, 0.5, 0)
    m = 8 if k.lod == 0 else 4
    k.tube([(math.cos(math.pi * i / m) * 0.112, 0.08 + math.sin(math.pi * i / m) * 0.25, 0) for i in range(m + 1)], 0.0045, None, 4 if k.lod == 0 else 3, 'iron', BLACK, 0.45, 0)


@piece('mine_lamp', seed=7)
def mine_lamp(k):
    """A miner's lamp in an iron cage, its glass about the origin, its foot 20 cm under it."""
    k.ground = False
    k.dust_top = 0.2
    n = 12 if k.lod == 0 else 6 if k.lod == 1 else 4
    k.lathe([(0.0, -0.2), (0.1, -0.2), (0.106, -0.19), (0.1, -0.172), (0.082, -0.165), (0.082, -0.125), (0.09, -0.118), (0.09, -0.1), (0.05, -0.095)] if k.lod == 0 else [(0.0, -0.2), (0.106, -0.19), (0.085, -0.1), (0.05, -0.095)] if k.lod == 1 else [(0.106, -0.2), (0.08, -0.1)], n, 'iron', BRONZE, 0.45, 40)
    globe(k, [(0.05, -0.1), (0.064, -0.05), (0.064, 0.05), (0.05, 0.1)] if k.lod < 2 else [(0.07, -0.1), (0.066, 0.1)], n, [HOT[0], HOT[1], HOT[2], HOT[3]] if k.lod < 2 else [HOT[1], HOT[2]])
    flame(k, -0.08)
    k.lathe([(0.075, 0.1), (0.088, 0.108), (0.07, 0.135), (0.045, 0.165), (0.03, 0.17), (0.0, 0.172)] if k.lod == 0 else [(0.085, 0.1), (0.0, 0.17)], n, 'iron', BRONZE, 0.45, 40)
    if k.lod == 2:
        return
    m = 8 if k.lod == 0 else 4
    s = 5 if k.lod == 0 else 3
    for i in range(m):
        a = i / m * math.tau + 0.2
        c_, s_ = math.cos(a), math.sin(a)
        pts = [(0.086, -0.11), (0.103, -0.06), (0.106, 0.04), (0.088, 0.12), (0.04, 0.18)] if k.lod == 0 else [(0.09, -0.11), (0.106, 0.02), (0.05, 0.16)]
        k.tube([(c_ * r, y, s_ * r) for r, y in pts], 0.0075, None, s, 'iron', BLACK, 0.5, 0)
    if k.lod == 0:
        for y, r in ((-0.035, 0.108), (0.05, 0.107)):
            k.tube([(math.cos(i / 12 * math.tau) * r, y, math.sin(i / 12 * math.tau) * r) for i in range(12)], 0.007, None, 5, 'iron', BLACK, 0.5, closed=True)
    m = 8 if k.lod == 0 else 4
    k.tube([(math.cos(i / m * math.tau) * 0.04, 0.215 + math.sin(i / m * math.tau) * 0.04, 0) for i in range(m)], 0.008, None, s, 'iron', BLACK, 0.45, closed=True)


@piece('street_lamp', seed=8)
def street_lamp(k):
    """A lamp on Main Street: a red post banded in iron, an arm and its brace, a shaded lamp hung from the end."""
    k.dust_h = 0.7
    k.dust = 0.6
    c = shade(TIMBER, 0.62)  # (dark: it stands in its own lamplight)
    H = 3.2
    k.board((0, -0.05, 0), (0.0, H - 0.1, 0.0), 0.16, 0.16, (0, 0, 1), c, seg=5, ch=0.022, two=True, rough=1.9)
    k.box(0, H - 0.06, 0, 0.215, 0.09, 0.215, shade(c, 1.05), ch=0.02)
    if k.lod < 2:
        k.lathe([(0.138, H - 0.016), (0.0, H + 0.05)], 4, 'wood', shade(c, 1.14), 0, 30, phase=math.pi / 4)
        strap(k, 0, 0.24, 0.16, 0.07, 0.16, bolt=0.012)
        strap(k, 0, 0.42, 0.16, 0.05, 0.16, bolt=0.01)
        strap(k, 0, 2.93, 0.16, 0.11, 0.16, bolt=0.013)
        for i in range(6 if k.lod == 0 else 4):
            a = i / (6 if k.lod == 0 else 4) * math.tau + 0.3
            stone(k, math.cos(a) * 0.17, -0.02, math.sin(a) * 0.17, 0.16, k.r(0.08, 0.13), 0.13, 0x9A7E68, -a + 1.57)
        k.split((0.02, 1.0, 0.081), (0.02, 1, 0), (0, 0, 1), 0.7, 0.009, c)
    bar8(k, [(0.07, 2.93, 0.085, 0.075), (0.66, 2.93, 0.08, 0.072)], 'wood', shade(c, 1.08), 0, cut=0.14)
    k.board((0.06, 2.55, 0), (0.4, 2.9, 0), 0.06, 0.055, (0, 0, 1), c, seg=1, ch=0.008, two=True)
    if k.lod == 0:
        strap(k, 0.6, 2.93, 0.08, 0.05, 0.072, axis='x', bolt=0.01)
        k.tube([(0.6, 2.88, 0), (0.6, 2.86, 0), (0.615, 2.84, 0), (0.6, 2.82, 0)], 0.007, None, 5, 'iron', BLACK, 0.45)
    with k.at(0.6, 2.85, 0, s=1.18):
        shade_lamp(k, 0.2)
        flame(k, -0.37)


@piece('chandelier', seed=9)
def chandelier(k):
    """A wagon wheel hung flat on three chains, five lamps round it. The ring it hangs by is at the origin. It is seen
    from some metres below and never closer, so its links are long ones."""
    k.ground = False
    k.dust_top = 0.25
    R = 0.92
    Y = -1.12
    ring_eye(k, 0, -0.05, 0.05, 0.013)
    for i in range(3):
        a = i / 3 * math.tau + 0.5
        chain(k, [(0, -0.09, 0), (math.cos(a) * (R - 0.05), Y + 0.09, math.sin(a) * (R - 0.05))], 0.19, BLACK)
        if k.lod == 2:
            k.tube([(0, -0.09, 0), (math.cos(a) * (R - 0.05), Y + 0.09, math.sin(a) * (R - 0.05))], 0.012, None, 3, 'iron', BLACK, 0.4, 0)
    with k.at(0, Y, 0, rz=math.pi / 2):
        wheel(k, R, 0x6A4028, 12, 0.1, felloe=0.11)
    n = 7 if k.lod == 0 else 6 if k.lod == 1 else 4
    for i in range(5):
        a = i / 5 * math.tau + 0.2
        with k.at(math.cos(a) * (R - 0.055), Y + 0.05, math.sin(a) * (R - 0.055)):
            if k.lod < 2:
                k.lathe([(0.05, 0.0), (0.075, 0.015), (0.034, 0.045), (0.04, 0.085)] if k.lod == 0 else [(0.07, 0.0), (0.04, 0.08)], n, 'brass', 0x9A6A2C, 0.6, 40)
            globe(k, [(0.032, 0.085), (0.056, 0.14), (0.031, 0.23), (0.034, 0.3)] if k.lod == 0 else [(0.034, 0.085), (0.056, 0.15), (0.032, 0.3)] if k.lod == 1 else [(0.05, 0.02), (0.036, 0.3)], n, [HOT[0], HOT[1], HOT[3], v3(1.4, 0.55, 0.16)] if k.lod == 0 else [HOT[0], HOT[1], HOT[3]] if k.lod == 1 else [HOT[1], HOT[3]])


@piece('candle', seed=10)
def candle(k):
    """A candle in a tin dish with a ring to carry it by."""
    k.dust = 0
    n = 12 if k.lod == 0 else 7
    k.lathe([(0.0, 0.0), (0.045, 0.0), (0.075, 0.018), (0.08, 0.024), (0.072, 0.024), (0.044, 0.008), (0.018, 0.008), (0.018, 0.03)] if k.lod == 0 else [(0.045, 0.0), (0.08, 0.022), (0.02, 0.01)], n, 'iron', 0x6A5040, 0.5, 40)
    if k.lod == 0:
        k.tube([(0.095 + math.cos(i / 8 * math.tau) * 0.02, 0.022 + math.sin(i / 8 * math.tau) * 0.02, 0) for i in range(8)], 0.004, None, 4, 'iron', 0x6A5040, 0.5, closed=True)
    m = 8 if k.lod == 0 else 5
    p = k.lathe([(0.0145, 0.01), (0.0135, 0.11), (0.012, 0.118), (0.0, 0.114)], m, 'cloth', 0xE4D4B0, 0.25, 50)
    if k.lod == 0:
        for a, L in ((0.4, 0.05), (2.2, 0.03), (4.0, 0.065)):
            k.tube([(math.cos(a) * 0.0145, 0.112, math.sin(a) * 0.0145), (math.cos(a) * 0.0165, 0.112 - L, math.sin(a) * 0.0165)], 0.0028, 0.0045, 4, 'cloth', 0xEADCBC, 0.25)
    f = k.lathe([(0.0, 0.117), (0.0085, 0.13), (0.006, 0.147), (0.0, 0.165)], 5 if k.lod == 0 else 3, 'glass', 0xffffff, 0, 90)
    f.glow = 1.0
    f.col = v3(1, 1, 1)
    f.f = [(q[0], False, None, None) for q in f.f]
    w = len(f.v) // 4
    f.vcol = [[v3(3, 1.2, 0.3), v3(12, 7, 2.4), v3(9, 4.4, 1.1), v3(5, 1.8, 0.35)][i // w] for i in range(len(f.v))]


# --------------------------------------------------------------- signs
@piece('hung_sign', seed=11)
def hung_sign(k):
    """A shop's board on two chains out over the walk, framed in iron with its corners cut. Its lettering is its print. Its wall is at x = 0."""
    k.ground = False
    k.dust = 0
    k.dust_top = 0.1
    s = 6 if k.lod == 0 else 4 if k.lod == 1 else 3
    k.plate((0.006, 0.42, 0), (1, 0, 0), (0, 1, 0), 0.34, 0.07, 0.01, BLACK, bolts=3, bolt_r=0.013)
    # the bar, its end wrought to a leaf
    k.tube([(0.0, 0.5, 0), (1.1, 0.505, 0)], 0.02, None, s, 'iron', BLACK, 0.5)
    if k.lod < 2:
        prism(k, [(1.09, 0.505 - 0.036), (1.115, 0.505 - 0.042), (1.18, 0.505), (1.115, 0.505 + 0.042), (1.09, 0.505 + 0.036)], 0.036, 'iron', BLACK, 0.5, 0.006)
        k.tube([(0.0, 0.27, 0), (0.12, 0.31, 0), (0.25, 0.4, 0), (0.38, 0.49, 0)] if k.lod == 0 else [(0.0, 0.27, 0), (0.38, 0.49, 0)], 0.013, None, s, 'iron', BLACK, 0.45)
    with k.at(0.6, -0.04, 0, rx=0.03):
        W, H, e = 0.46, 0.285, 0.055
        oct_ = [(-W + e, -H), (W - e, -H), (W, -H + e), (W, H - e), (W - e, H), (-W + e, H), (-W, H - e), (-W, -H + e)]
        prism(k, oct_, 0.05, 'iron', BLACK, 0.45, 0.008)
        for sz in (-1, 1):
            k.board((-W + 0.045, 0, sz * 0.0255), (W - 0.045, 0, sz * 0.0255), (H - 0.045) * 2, 0.012, (0, 0, sz), 0x4A3324, seg=1, tint=0.02, ends=0, ch=0.003)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    k.nail((sx * (W - 0.045), sy * (H - 0.045), sz * 0.025), (0, 0, sz), 0.012, h=0.008)
            k.print_('*', (0, 0, sz * 0.0325), (0, 0, sz), (0, 1, 0), 0.8, 0.46)
        for sx in (-1, 1):
            ring_eye(k, sx * 0.3, H + 0.012, 0.02, 0.006)
    for sx in (-1, 1):
        x = 0.6 + sx * 0.3
        if k.lod == 0:
            k.tube([(x + math.cos(i / 8 * math.tau) * 0.0, 0.505 + math.cos(i / 8 * math.tau) * 0.03, math.sin(i / 8 * math.tau) * 0.03) for i in range(8)], 0.007, None, 5, 'iron', BLACK, 0.45, closed=True)
        chain(k, [(x, 0.475, 0), (x, 0.262, 0)], 0.062, BLACK)
        if k.lod == 2:
            k.box(x, 0.37, 0, 0.012, 0.23, 0.012, BLACK, 'iron')


@piece('trail_sign', seed=12)
def trail_sign(k):
    """Two fingers on a post in a heap of stones: where the roads go. Each finger is a print; a blank one is left off by its yaw."""
    k.dust_h = 0.6
    k.board((0, -0.05, 0), (0.02, 2.12, 0.0), 0.13, 0.13, (0, 0, 1), TIMBER, seg=4, ch=0.02, two=True, rough=2.0)
    k.box(0.02, 2.15, 0, 0.17, 0.08, 0.17, shade(TIMBER, 1.08), ch=0.02)
    if k.lod < 2:
        k.lathe([(0.108, 2.188), (0.0, 2.25)], 4, 'wood', shade(TIMBER, 1.14), 0, 30, phase=math.pi / 4)
    for y, sx, c in ((1.84, 1, 0x9A744E), (1.5, -1, 0x8E6844)):
        W, H, e = 0.98, 0.125, 0.15
        pts = [(-0.24, -H), (W - e, -H), (W, 0.0), (W - e, H), (-0.24, H)]
        with k.at(0.01, y, 0.0, rz=k.r(-0.02, 0.02) * sx):
            q = [(x * sx, yy) for x, yy in pts]
            prism(k, q if sx > 0 else q[::-1], 0.034, 'wood', c, 0, 0.007, z=0.084, axis=(1, 0, 0))
            for yy in (-0.06, 0.06):
                k.nail((0.0, yy, 0.101), (0, 0, 1), 0.016, h=0.009)
            k.split((sx * -0.23, 0.04, 0.1015), (sx, 0.02, 0), (0, 0, 1), 0.2, 0.007, c)
    for i in range(9 if k.lod == 0 else 5 if k.lod == 1 else 0):
        a = i / (9 if k.lod == 0 else 5) * math.tau
        r_ = k.r(0.16, 0.27)
        w = k.r(0.15, 0.25)
        stone(k, math.cos(a) * r_, -0.03, math.sin(a) * r_, w, w * k.r(0.6, 0.95), w * 0.85, k.rnd.choice([0x9A7E68, 0x8E6E58, 0xA88C74]), k.r(0, 3))
    tuft(k, 0.3, 0.14, 0.07, 0.26, 12, 0xC6A660)
