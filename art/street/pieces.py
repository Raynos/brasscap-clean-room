# Main Street: what stands where the buildings meet bare dirt, and out in front of them.
import math

from kit import *
from shapes import *


# --------------------------------------------------------------- crates
@piece('crate')
def crate(k):
    k.dust = 0.42
    crate_box(k, 1.0, 0.98, 1.0, PINE, 5)


@piece('crate_low')
def crate_low(k):
    crate_box(k, 1.0, 0.46, 0.58, RAW, 3, brace=False)


@piece('crate_open')
def crate_open(k):
    crate_box(k, 0.82, 0.5, 0.56, 0xA98052, 3, brace=False, lid=False, straw=True)
    # the lid, prised off and leant against it
    if k.lod < 2:
        with k.at(0.02, 0.0, 0.36, rx=-0.2):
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
