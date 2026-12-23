# What the mines are worked with: Underhalt, the Deep Workings, the Consolidated. After the lower row of
# docs/v3/art/packs/c15-lift.jpg. The sizes are those of the plain shapes they take the place of
# (src/world/places/workings.ts), so that a cart sits on the rails and a timber set fits its gallery.
import math

from kit import *
from shapes import *

TIM = 0x7A5236  # oiled fir, gone dark underground
SHOE = 0x4A4440
PLATE = 0x5A4A42
RUSTY = 0x7E4830
ORE = 0x7A4A40
SILVERY = 0x9A98A0
CHEST = 0x8E2A20


# ----------------------------------------------------------------- the timber set
@piece('mine_set', seed=61)
def mine_set(k):
    """Two posts leaning in under a cap, an iron strap over each joint, a brace in each corner, lagging jammed on
    top against the rock. For a gallery five metres wide: it is stretched to fit the others."""
    k.dust = 0.45
    k.dust_h = 0.7
    k.ao = 0.7
    L0, L2 = k.lod == 0, k.lod == 2
    for s in (-1, 1):
        a, b = v3(s * 2.28, -0.35, 0), v3(s * 1.86, 3.34, 0)
        k.board(a, b, 0.28, 0.26, (0, 0, 1), shade(TIM, 1.0 if s > 0 else 0.92), seg=3 if L0 else 1, ends=0, ch=0.022 if L0 else 0, two=True, rough=2.0)
        if not L2:
            # its foot in a block of stone, wedged
            stone(k, s * 2.25, 0.06, 0, 0.5, 0.32, 0.48, 0x7A6660, ry=0.2 * s)
        k.board((s * 1.98, 2.36, 0), (s * 1.16, 3.3, 0), 0.17, 0.16, (0, 0, 1), shade(TIM, 0.9), seg=1, ends=0, ch=0.014 if L0 else 0, two=True)
    k.board((-2.27, 3.47, 0), (2.27, 3.47, 0), 0.3, 0.29, (0, 0, 1), shade(TIM, 1.08), seg=4 if L0 else 1, ch=0.024 if L0 else 0, two=True, rough=2.0, ends=3)
    if not L2:
        for s in (-1, 1):
            # a strap down over the cap and the post's head, a bolt through each
            for z in (-1, 1):
                k.plate((s * 1.87, 3.3, z * 0.149), (0, 0, z), (0, 1, 0), 0.52, 0.12, 0.012, SHOE, gloss=0.3)
                if L0:
                    for y in (3.14, 3.47):
                        k.nail((s * 1.87, y, z * 0.156), (0, 0, z), 0.03, h=0.02)
            k.plate((s * 1.87, 3.622, 0), (0, 1, 0), (0, 0, 1), 0.32, 0.12, 0.012, SHOE, gloss=0.3)
    for x, z, w, L, y in ((-1.1, 0.1, 0.42, 1.5, 3.66), (-0.55, 0.02, 0.36, 1.2, 3.665), (0.2, -0.1, 0.46, 1.3, 3.66), (1.2, 0.15, 0.44, 1.6, 3.66)) if not L2 else ((0, 0, 2.6, 1.3, 3.66),):
        k.board((x, y, z - L / 2), (x + 0.04, y, z + L / 2), w, 0.06, (0, 1, 0), shade(TIM, k.r(0.68, 0.9)), seg=1, two=True, ends=3)


# ----------------------------------------------------------------- the ore cart
def tub(k):
    """The body: riveted plate, wider at the lip, open."""
    L0, L2 = k.lod == 0, k.lod == 2
    y0, y1 = 0.42, 1.13
    ring = lambda hx, hz, y: [(-hx, y, hz), (hx, y, hz), (hx, y, -hz), (-hx, y, -hz)]
    sides = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
    # (`keep`: a strap lies over the middle of each plate, and a face covered there is taken for a hidden one)
    k.mesh(ring(0.37, 0.62, y0) + ring(0.465, 0.73, y1), sides, 'iron', PLATE, 0.3).keep = True
    # the same plates from within, and the floor
    k.mesh(ring(0.355, 0.605, y0 + 0.03) + ring(0.45, 0.715, y1), [f[::-1] for f in sides] + [(0, 1, 2, 3)], 'iron', shade(RUSTY, 0.7), 0.1).keep = True
    # the lip, a bar all round
    for s in (-1, 1):
        k.box(0, y1 + 0.012, s * 0.735, 0.99, 0.055, 0.05, SHOE, 'iron', 0.4, ch=0.008 if L0 else 0)
        k.box(s * 0.47, y1 + 0.012, 0, 0.05, 0.055, 1.42, SHOE, 'iron', 0.4, ch=0.008 if L0 else 0)
    if L2:
        return
    # straps up the sides and the ends, riveted
    for s in (-1, 1):
        for z in (-0.52, 0.0, 0.52):
            a, b = v3(s * 0.374, y0, z), v3(s * 0.469, y1 - 0.01, z * 1.16)
            k.board(a, b, 0.07, 0.012, (s, 0.12, 0), SHOE, seg=1, ends=0, ch=0, rough=0, tint=0, mat='iron', gloss=0.35)
            if L0:
                for t in (0.12, 0.5, 0.88):
                    q = a + (b - a) * t
                    k.nail((q[0] + s * 0.007, q[1], q[2]), (s, 0.12, 0), 0.0135, h=0.009)
        for x in (-0.27, 0.27):
            a, b = v3(x, y0, s * 0.624), v3(x * 1.22, y1 - 0.01, s * 0.734)
            k.board(a, b, 0.07, 0.012, (0, 0.14, s), SHOE, seg=1, ends=0, ch=0, rough=0, tint=0, mat='iron', gloss=0.35)
            if L0:
                for t in (0.12, 0.5, 0.88):
                    q = a + (b - a) * t
                    k.nail((q[0], q[1], q[2] + s * 0.007), (0, 0.14, s), 0.0135, h=0.009)


def running(k):
    """What it runs on: a timber frame, two axles, four cast wheels with their flange inside the rail, a coupling."""
    L0, L2 = k.lod == 0, k.lod == 2
    for s in (-1, 1):
        k.board((s * 0.2, 0.355, -0.75), (s * 0.2, 0.355, 0.75), 0.1, 0.12, (0, 1, 0), shade(TIM, 0.8), seg=1, ch=0.01 if L0 else 0, two=True)
    n = (16, 9, 6)[k.lod]
    for z in (-0.48, 0.48):
        k.rod((-0.36, 0.2, z), (0.36, 0.2, z), 0.032, None, 8 if L0 else 4, 'iron', SHOE, 0.4)
        for s in (-1, 1):
            with k.at(s * 0.305, 0.2, z, rz=-s * math.pi / 2):
                # (lathe's y runs outward from here)
                prof = [(0.0, -0.04), (0.235, -0.04), (0.235, -0.022), (0.2, -0.014), (0.196, 0.04), (0.165, 0.042), (0.15, 0.02), (0.075, 0.016), (0.062, 0.05), (0.0, 0.052)]
                k.lathe(prof if L0 else [(0.0, -0.04), (0.22, -0.035), (0.2, 0.04), (0.0, 0.045)], n, 'iron', SHOE, 0.42, 40)
            if not L2:
                k.box(s * 0.2, 0.25, z, 0.1, 0.13, 0.15, SHOE, 'iron', 0.35, ch=0.012 if L0 else 0)
    if L0:
        for s in (-1, 1):
            chain(k, [(0, 0.35, s * 0.76), (0, 0.29, s * 0.83), (0, 0.2, s * 0.85)], 0.055, SHOE)


@piece('ore_cart', seed=62)
def ore_cart(k):
    """A tub on rails, empty."""
    k.dust = 0.5
    k.dust_h = 0.5
    k.rust = 1.5
    running(k)
    tub(k)


@piece('ore_load', seed=62)
def ore_load(k):
    """What heaps it: red ore, a streak of silver in it. It stands on the cart's own origin."""
    k.ground = False
    if k.lod == 2:
        k.mesh([(-0.44, 1.12, 0.7), (0.44, 1.12, 0.7), (0.44, 1.12, -0.7), (-0.44, 1.12, -0.7), (0.05, 1.36, 0.06)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'stone', shade(ORE, 0.95))
        return
    k.mesh([(-0.44, 1.08, 0.7), (0.44, 1.08, 0.7), (0.44, 1.08, -0.7), (-0.44, 1.08, -0.7), (0.05, 1.2, 0.06)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'stone', shade(ORE, 0.6))
    n = 24 if k.lod == 0 else 8
    for i in range(n):
        a, f = i * 2.39996, math.sqrt((i + 0.4) / n)
        s = k.r(0.13, 0.25) * (1.0 if k.lod == 0 else 1.6)
        x, z = math.cos(a) * f * 0.33, math.sin(a) * f * 0.58
        c = SILVERY if i % 6 == 2 else mix(shade(ORE, k.r(0.55, 1.25)), 0x5E5458, k.r(0, 0.5))
        stone(k, x, 1.1 + 0.14 * (1 - f * f) + s * 0.12, z, s, s * 0.72, s * 0.9, c, ry=k.r(0, 6.2))


# ----------------------------------------------------------------- tools on their rack
def pick_head(k, x, y, z, w=0.6):
    pts = [(x - w / 2, y - 0.07, z), (x - w * 0.22, y + 0.012, z), (x, y + 0.02, z), (x + w * 0.22, y + 0.012, z), (x + w / 2, y - 0.07, z)]
    if k.lod:
        pts = [pts[0], pts[2], pts[4]]
    for a, b in zip(pts, pts[1:]):
        mid = abs(a[0] - x) < w * 0.3 and abs(b[0] - x) < w * 0.3
        k.rod(a, b, 0.022 if mid or a[0] > x - w * 0.3 else 0.009, 0.022 if mid or b[0] < x + w * 0.3 else 0.009, 5 if k.lod == 0 else 4, 'iron', STEEL, 0.5, ends=0)


@piece('tool_rack', seed=64)
def tool_rack(k):
    """Two metres of rail with picks, shovels and a maul hung head up, on feet of its own."""
    k.dust = 0.4
    L0, L2 = k.lod == 0, k.lod == 2
    W = 1.8
    for s in (-1, 1):
        k.board((s * W / 2, 0, 0), (s * W / 2, 1.8, 0), 0.11, 0.1, (0, 0, 1), TIM, seg=2 if L0 else 1, ch=0.012 if L0 else 0, two=True)
        k.board((s * W / 2, 0.03, 0.44), (s * W / 2, 0.9, 0.04), 0.07, 0.06, (0, 0.4, 1), shade(TIM, 0.85), seg=1, ends=0, two=True)
    for y in (0.62, 1.5):
        k.board((-W / 2 - 0.1, y, 0.075), (W / 2 + 0.1, y, 0.075), 0.12, 0.05, (0, 0, 1), shade(TIM, 1.1), seg=2 if L0 else 1, ch=0.01 if L0 else 0, two=True)
        if L0:
            for s in (-1, 1):
                for q in (-0.03, 0.03):
                    k.nail((s * W / 2 + q, y + q, 0.101), (0, 0, 1), 0.012, h=0.006)
    n = 6 if L0 else 4 if k.lod == 1 else 5
    for i in range(6):
        x = (i - 2.5) * 0.28
        kind = 'ppsspm'[i]
        if L2:
            k.box(x, 0.95, 0.13, 0.035, 1.05, 0.03, 0x8A6A48)
            k.box(x, 1.46 if kind != 's' else 0.45, 0.135, 0.42 if kind == 'p' else 0.2, 0.07 if kind != 's' else 0.28, 0.035, STEEL, 'iron', 0.4)
            continue
        top, foot = 1.56 + k.r(0, 0.05), 0.52 + k.r(0, 0.06)
        if kind == 's':
            # hung by its grip, the blade down
            foot = 0.5
            k.rod((x, foot, 0.14), (x, top + 0.03, 0.125), 0.017, 0.0155, n, 'wood', 0x9A7648, 0.1)
            k.rod((x - 0.055, top + 0.045, 0.125), (x + 0.055, top + 0.045, 0.125), 0.016, None, n, 'wood', 0x8A6238, 0.1)
            with k.at(x, foot + 0.03, 0.145):
                prism(k, [(-0.115, -0.02), (-0.12, -0.2), (-0.07, -0.3), (0, -0.35), (0.07, -0.3), (0.12, -0.2), (0.115, -0.02)] if L0 else [(-0.12, -0.02), (-0.1, -0.26), (0, -0.35), (0.1, -0.26), (0.12, -0.02)], 0.012, 'iron', STEEL, 0.45, ch=0)
            continue
        k.rod((x, foot, 0.135), (x, top, 0.13), 0.02, 0.0175, n, 'wood', 0x9A7648, 0.1)
        if kind == 'p':
            pick_head(k, x, top - 0.02, 0.13, 0.27 * 2)
        else:
            k.box(x, top - 0.02, 0.13, 0.2, 0.085, 0.085, STEEL, 'iron', 0.45, ch=0.014 if L0 else 0)


@piece('powder_chest', seed=66)
def powder_chest(k):
    """The red box: strapped, locked, off the wet on two skids."""
    k.dust = 0.4
    L0, L2 = k.lod == 0, k.lod == 2
    W, H, D = 0.96, 0.6, 0.56
    for s in (-1, 1):
        k.board((s * 0.32, 0.04, -D / 2 - 0.03), (s * 0.32, 0.04, D / 2 + 0.03), 0.09, 0.08, (0, 1, 0), shade(TIM, 0.7), seg=1, two=True)
    if L2:
        k.box(0, 0.08 + H / 2, 0, W, H, D, CHEST)
    else:
        for i in range(3):
            y = 0.08 + 0.155 * (i + 0.5)
            for a, w, d in ((0, W, D), (math.pi, W, D), (math.pi / 2, D, W), (-math.pi / 2, D, W)):
                with k.at(ry=a):
                    k.board((-w / 2 + 0.002, y, d / 2 - 0.012), (w / 2 - 0.002, y, d / 2 - 0.012), 0.151, 0.022, (0, 0, 1), shade(CHEST, (1.0, 0.88, 1.06)[i]), seg=1, ends=0, tint=0.06)
        k.box(0, 0.08 + H - 0.065, 0, W + 0.03, 0.13, D + 0.03, shade(CHEST, 1.08), ch=0.014 if L0 else 0)
    for x in (-0.33, 0.33):
        k.box(x, 0.08 + H * 0.5 + 0.004, 0, 0.055, H + 0.014, D + 0.044, SHOE, 'iron', 0.35)
    if L2:
        return
    k.box(0, 0.08 + H - 0.14, D / 2 + 0.016, 0.1, 0.15, 0.02, SHOE, 'iron', 0.4, ch=0.004 if L0 else 0)
    k.box(0, 0.08 + H - 0.235, D / 2 + 0.03, 0.075, 0.075, 0.03, BRASS, 'brass', 0.55, ch=0.008 if L0 else 0)
    k.print_('st-dynamite', (0, 0.245, D / 2 - 0.001), w=0.42)


@piece('tarp', seed=66)
def tarp(k):
    """Oiled canvas thrown over a case 0.88 m each way and roped round: pleats down the sides, ears at the corners, a hem that never reached the ground."""
    k.dust, k.dust_h, k.dust_top = 0.55, 0.5, 0.3
    n = (28, 16, 8)[k.lod]
    H = 0.455
    CLOTH = 0x857654

    def ring(out, y, fold, ear, hem=0.0):
        pts = []
        for i in range(n):
            a = (i + 0.5) / n * math.tau
            c, s_ = math.cos(a), math.sin(a)
            q = 1 / max(abs(c), abs(s_))  # (round a square)
            corner = max(0.0, q - 1.12) / 0.29
            f = fold * (1 if i % 2 else -1) * (0.55 + 0.45 * math.sin(i * 2.3)) if k.lod < 2 else 0
            r_ = (H + out) * q + f + ear * corner
            pts.append((c * r_, y + hem * (math.sin(a * 2 + 0.6) * 0.6 + math.sin(a * 5) * 0.4) - corner * abs(hem) * 0.8, -s_ * r_))
        return pts

    rows = [ring(-0.24, 0.905, 0, 0, 0.012), ring(-0.012, 0.893, 0, -0.02), ring(0.012, 0.86, 0.004, -0.01), ring(0.034, 0.62, 0.02, 0.02), ring(0.014, 0.47, 0.009, 0.0), ring(0.06, 0.3, 0.04, 0.03, 0.05), ring(0.085, 0.17, 0.055, 0.06, 0.1)]
    if k.lod == 2:
        rows = [rows[1], rows[4], rows[6]]
    first = len(k.parts)
    k.sheet(rows[::-1], 'cloth', CLOTH, closed=True, both=k.lod == 0, limit=24)
    lid = rows[0] + [(0.02, 0.9, 0.03)]
    k.mesh(lid, [(i, (i + 1) % n, n) for i in range(n)], 'cloth', CLOTH, limit=24)
    for p in k.parts[first:]:
        p.keep = True  # (a cloth hides nothing of itself)
    if k.lod == 2:
        return
    y = 0.47
    m = 16 if k.lod == 0 else 8
    line = ring(0.024, y, 0, 0.004)
    k.tube([line[int(i * n / m)] for i in range(m)], 0.012, None, 5 if k.lod == 0 else 3, 'rope', 0xB08A56, closed=True)
    if k.lod == 0:
        # the knot, and its two ends
        k.box(0.1, y, 0.49, 0.06, 0.045, 0.045, 0xA07C4A, 'rope', ch=0.012)
        for sx, L in ((-1, 0.2), (1, 0.14)):
            k.tube([(0.1 + sx * 0.02, y - 0.01, 0.5), (0.1 + sx * 0.05, y - 0.09, 0.53), (0.1 + sx * 0.045, y - L, 0.555)], 0.009, None, 4, 'rope', 0xB08A56)


# --------------------------------------------------------------- what the mines cook and warm themselves on
IRON_BODY, IRON_CAST, NICKEL = 0x36312F, 0x4A4440, 0xB8AE9C


def live(k, x0, y0, x1, y1, z, top=(1.5, 0.42, 0.07), foot=(3.4, 1.3, 0.28)):
    """Fire seen through a slot in a door that faces +z, hottest low down."""
    p = k.mesh([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], 'glass', 0xFFFFFF)
    p.vcol = [foot, foot, top, top]
    p.col, p.glow, p.keep = v3(1, 1, 1), 1.0, True


def door_strap(k, x, y, z, L, side):
    """A strap hinge on a door that faces +z, its knuckle on the `side` it turns on."""
    k.plate((x, y, z), (0, 0, 1), (1, 0, 0), L, 0.036, 0.008, IRON_CAST, 0, 0.45)
    if k.lod == 0:
        e = x + side * (L / 2 + 0.008)
        k.rod((e, y - 0.036, z + 0.004), (e, y + 0.036, z + 0.004), 0.015, None, 5, 'iron', IRON_CAST, 0.5)
        k.nail((x - side * (L / 2 - 0.025), y, z + 0.004), (0, 0, 1), 0.011, h=0.008)


def bar_handle(k, x, y, z, L):
    k.tube([(x, y - L / 2, z), (x, y - L / 2 + 0.012, z + 0.04), (x, y + L / 2 - 0.012, z + 0.04), (x, y + L / 2, z)], 0.01, None, 5 if k.lod == 0 else 3, 'iron', NICKEL, 0.7)


@piece('cook_range', seed=88)
def cook_range(k):
    """Candlewick's cast range, 2.3 m wide, its top at 0.945: the fire behind the left door, the oven on the right, the pipe's collar at (0.8, -0.25)."""
    k.dust, k.dust_h, k.dust_top, k.rust, k.wear = 0.16, 0.3, 0.04, 0.3, 0.6
    L0, L2 = k.lod == 0, k.lod == 2
    lo = 0.0 if L2 else 0.155
    k.box(0, (lo + 0.895) / 2, 0, 2.24, 0.895 - lo, 0.9, IRON_BODY, 'iron', 0.42)
    k.box(0, 0.915, 0.01, 2.42, 0.06, 1.02, IRON_CAST, 'iron', 0.55, ch=0.014)
    k.box(0, 1.065, -0.47, 2.3, 0.24, 0.03, IRON_BODY, 'iron', 0.4)
    if L2:
        k.box(0.42, 0.52, 0.462, 0.96, 0.58, 0.03, IRON_CAST, 'iron', 0.45)
        live(k, -0.74, 0.56, -0.5, 0.65, 0.452, (0.8, 0.22, 0.04), (1.7, 0.6, 0.13))
        with k.at(0.8, 0, -0.25):
            k.lathe([(0.3, 0.945), (0.22, 1.1)], 6, 'iron', IRON_CAST, 0.45, 46)
        return
    k.box(0, 0.135, 0, 2.3, 0.045, 0.96, IRON_CAST, 'iron', 0.45)
    for sx in (-1, 1):
        if L0:
            with k.at(sx * 1.03, 0, 0.38):
                k.lathe([(0.07, 0), (0.066, 0.02), (0.034, 0.045), (0.075, 0.118)], 7, 'iron', IRON_CAST, 0.5, 46)
        else:
            k.box(sx * 1.03, 0.058, 0.38, 0.09, 0.116, 0.09, IRON_CAST, 'iron', 0.4)
        k.box(sx * 1.03, 0.058, -0.38, 0.09, 0.116, 0.09, IRON_CAST, 'iron', 0.4)
    # the lids over the fire, a slot in each for the lifter
    for x, z in ((-0.96, 0.17), (-0.2, -0.22), (0.34, -0.26)):
        with k.at(x, 0, z):
            if L0:
                k.lathe([(0.142, 0.9455), (0.134, 0.954)], 11, 'iron', shade(IRON_BODY, 0.8), 0.5, 40, cap1=True)
                k.mesh([(-0.011, 0.955, 0.11), (0.011, 0.955, 0.11), (0.011, 0.955, 0.06), (-0.011, 0.955, 0.06)], [(0, 1, 2, 3)], 'iron', 0x0E0C0B, 0.1).decal = True
            else:
                k.lathe([(0.138, 0.946), (0, 0.953)], 7, 'iron', shade(IRON_BODY, 0.8), 0.5, 40)
    # the fire door in its frame, and the ash door under it
    k.box(-0.62, 0.62, 0.456, 0.58, 0.4, 0.03, IRON_CAST, 'iron', 0.45)
    k.box(-0.62, 0.62, 0.476, 0.48, 0.3, 0.03, IRON_BODY, 'iron', 0.5, ch=0.007)
    if L0:
        for i in range(5):
            x = -0.75 + i * 0.065
            live(k, x - 0.014, 0.55, x + 0.014, 0.66, 0.4925)
    else:
        live(k, -0.74, 0.56, -0.5, 0.65, 0.4925, (0.8, 0.22, 0.04), (1.7, 0.6, 0.13))
    for y in (0.515, 0.725):
        door_strap(k, -0.755, y, 0.491, 0.2, -1)
    bar_handle(k, -0.42, 0.62, 0.49, 0.13)
    k.box(-0.62, 0.29, 0.462, 0.5, 0.14, 0.03, IRON_BODY, 'iron', 0.45)
    live(k, -0.74, 0.262, -0.5, 0.274, 0.4785, (1.4, 0.4, 0.07), (1.8, 0.55, 0.1))
    # the oven's door, a raised field in it
    k.box(0.42, 0.52, 0.466, 0.96, 0.58, 0.034, IRON_BODY, 'iron', 0.5, ch=0.008)
    k.box(0.42, 0.52, 0.488, 0.66, 0.34, 0.012, IRON_CAST, 'iron', 0.5)
    for y in (0.3, 0.74):
        door_strap(k, 0.69, y, 0.483, 0.34, 1)
    bar_handle(k, 0.0, 0.52, 0.482, 0.18)
    if L0:
        with k.at(0.42, 0.52, 0.494, rx=math.pi / 2):
            k.lathe([(0.062, 0), (0.055, 0.014)], 9, 'brass', 0xB8893A, 0.65, 40, cap1=True)
        for x in (-1.07, 1.07):
            for i in range(4):
                k.nail((x, 0.24 + i * 0.185, 0.45), (0, 0, 1), 0.013, h=0.009)
    # the rail for cloths
    k.tube([(-1.16, 0.865, 0.47), (-1.16, 0.85, 0.58), (1.16, 0.85, 0.58), (1.16, 0.865, 0.47)], 0.014, None, 5 if L0 else 3, 'iron', NICKEL, 0.72)
    with k.at(0.8, 0, -0.25):
        k.lathe([(0.3, 0.945), (0.236, 0.972), (0.236, 1.09), (0.185, 1.1)] if L0 else [(0.3, 0.945), (0.232, 0.975), (0.232, 1.1)], 12 if L0 else 7, 'iron', IRON_CAST, 0.5, 44)
        if L0:
            for i in range(6):
                a = (i + 0.5) / 6 * math.tau
                k.nail((math.cos(a) * 0.268, 0.958, math.sin(a) * 0.268), (0, 1, 0), 0.013, h=0.01)


@piece('pot_stove', seed=89)
def pot_stove(k):
    """A pot-bellied stove on its tin, the door on the +z side, its pipe's first length and collar at z -0.1 up to 1.46."""
    k.dust, k.dust_h, k.dust_top, k.rust, k.wear = 0.2, 0.25, 0.05, 0.4, 0.6
    L0, L2 = k.lod == 0, k.lod == 2
    prof = [(0.345, 0.175), (0.35, 0.21), (0.27, 0.232), (0.262, 0.37), (0.34, 0.475), (0.378, 0.66), (0.342, 0.86), (0.242, 1.06), (0.29, 1.098), (0.288, 1.142), (0, 1.155)]
    if k.lod == 1:
        prof = [(0.35, 0.18), (0.265, 0.24), (0.265, 0.38), (0.378, 0.65), (0.242, 1.06), (0.29, 1.11), (0, 1.155)]
    if L2:
        prof = [(0.29, 0.17), (0.376, 0.64), (0.245, 1.08), (0.285, 1.12), (0, 1.155)]
    k.lathe(prof, (14, 8, 6)[k.lod], 'iron', IRON_BODY, 0.45, 40)
    with k.at(0, 0, -0.1):
        k.lathe([(0.125, 1.15), (0.088, 1.178), (0.084, 1.4), (0.1, 1.404), (0.098, 1.46)] if L0 else [(0.12, 1.15), (0.086, 1.18), (0.1, 1.46)] if not L2 else [(0.1, 1.15), (0.09, 1.46)], (9, 6, 4)[k.lod], 'iron', IRON_CAST, 0.42, 44)
    if L2:
        live(k, -0.078, 0.6, 0.078, 0.71, 0.385, (0.8, 0.22, 0.04), (1.7, 0.6, 0.13))
        for i in range(3):
            a = i * math.tau / 3 + math.pi / 2
            k.rod((math.cos(a) * 0.3, 0, math.sin(a) * 0.3), (math.cos(a) * 0.24, 0.2, math.sin(a) * 0.24), 0.03, None, 3, 'iron', IRON_CAST, 0.4, ends=0)
        return
    k.box(0, 0.006, 0.06, 0.94, 0.012, 1.0, 0x6A5F56, 'iron', 0.5)
    for i in range(3):
        a = i * math.tau / 3 + math.pi / 2
        c, s = math.cos(a), math.sin(a)
        k.tube([(c * 0.37, 0.012, s * 0.37), (c * 0.33, 0.07, s * 0.33), (c * 0.31, 0.2, s * 0.31)] if L0 else [(c * 0.36, 0.012, s * 0.36), (c * 0.3, 0.2, s * 0.3)], 0.026, 0.036, 5 if L0 else 4, 'iron', IRON_CAST, 0.45)
    # a band cast on its belly, over the door
    if L0:
        k.lathe([(0.338, 0.842), (0.364, 0.852), (0.33, 0.884)], 14, 'iron', IRON_CAST, 0.5, 46)
    # the feed door
    k.box(0, 0.655, 0.35, 0.32, 0.3, 0.07, IRON_CAST, 'iron', 0.45)
    k.box(0, 0.655, 0.392, 0.26, 0.24, 0.024, IRON_BODY, 'iron', 0.5, ch=0.006)
    if L0:
        for i in range(4):
            x = -0.066 + i * 0.044
            live(k, x - 0.012, 0.59, x + 0.012, 0.72, 0.4055)
    else:
        live(k, -0.078, 0.6, 0.078, 0.71, 0.4055, (0.8, 0.22, 0.04), (1.7, 0.6, 0.13))
    for y in (0.565, 0.745):
        door_strap(k, -0.075, y, 0.404, 0.11, -1)
    bar_handle(k, 0.108, 0.655, 0.404, 0.1)
    # the ash door, a slot of light in it
    k.box(0, 0.3, 0.262, 0.22, 0.11, 0.04, IRON_CAST, 'iron', 0.45)
    live(k, -0.07, 0.29, 0.07, 0.302, 0.2835, (1.6, 0.45, 0.08), (2.0, 0.6, 0.12))
    if L0:
        for i in range(8):
            a = (i + 0.5) / 8 * math.tau
            k.nail((math.cos(a) * 0.346, 0.193, math.sin(a) * 0.346), (math.cos(a), 0, math.sin(a)), 0.013, h=0.01)
        # the damper's key
        k.rod((0.07, 1.3, -0.1), (0.15, 1.3, -0.1), 0.007, None, 4, 'iron', NICKEL, 0.6)
        k.plate((0.16, 1.3, -0.1), (0, 0, 1), (0, 1, 0), 0.07, 0.022, 0.007, NICKEL, 0, 0.6)
