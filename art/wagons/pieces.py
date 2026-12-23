# Wagons: what freight and people come and go in when it is not the train.
# A wagon's length runs along z, its tongue toward +z.
import math

from kit import *
from shapes import *

BODY = 0x5E7C38  # the freight company's green (yellower than it should be: the light here is half purple)
STAKE = 0x837A46  # the stakes on its sides, never repainted
GEAR = 0xA23A22  # running gear in oxide red, which is what a wagon is known by from far away


def running_gear(k, front=1.12, rear=-1.12, rf=0.5, rr=0.62, track=0.86, c=GEAR, bed=0.98):
    """Axles, bolsters and the reach between them. The wheels are a piece of their own, stood on them four times by wagon() in town.ts."""
    for z, r in ((front, rf), (rear, rr)):
        k.board((-track + 0.05, r, z), (track - 0.05, r, z), 0.1, 0.1, (0, 1, 0), shade(c, 0.72), seg=1, ch=0.012, two=True)
        k.board((-0.6, bed - 0.065, z), (0.6, bed - 0.065, z), 0.12, 0.11, (0, 1, 0), shade(c, 0.8), seg=1, ch=0.012, two=True)
        if k.lod < 2:
            for sx in (-1, 1):
                k.board((sx * 0.36, r + 0.04, z), (sx * 0.36, bed - 0.11, z), 0.1, 0.12, (sx, 0, 0), shade(c, 0.76), seg=1, two=True)
                k.rod((sx * 0.5, r, z + 0.055), (sx * 0.5, bed - 0.02, z + 0.055), 0.009, None, 4, ends=0)
    k.board((0, (rf + rr) / 2 + 0.02, rear), (0, (rf + rr) / 2 + 0.02, front), 0.09, 0.09, (0, 1, 0), shade(c, 0.78), seg=2, ch=0.012, two=True)
    if k.lod < 2:
        for sx in (-1, 1):
            k.board((sx * 0.4, rr + 0.02, rear + 0.05), (0, (rf + rr) / 2 + 0.02, rear + 0.95), 0.06, 0.05, (0, 1, 0), shade(c, 0.74), seg=1)
        # the turntable
        k.lathe([(0.26, bed - 0.135), (0.26, bed - 0.12)], 14 if k.lod == 0 else 8, 'iron', IRON, 0.35, 60, cap0=True)
        k.sheet([[(math.cos(a) * R, bed - 0.137, front + math.sin(a) * R) for a in [i / 10 * math.tau for i in range(11)]] for R in (0.2, 0.26)], 'iron', IRON, 0.35, both=False) if k.lod == 0 else None


def tongue(k, z0=1.2, y0=0.5, L=2.75, y1=0.1, c=GEAR):
    """The pole down in the dirt, its evener and two swingletrees with their hooks."""
    a, b = v3(0, y0, z0), v3(0.05, y1, z0 + L)
    k.board(a, b, 0.09, 0.085, (0, 1, 0), c, seg=4, ch=0.014, two=True, rough=1.6, taper=0.72)
    d = norm(b - a)
    e = a + d * 0.62 + v3(0, 0.07, 0)
    k.board(e - v3(0.62, 0, 0), e + v3(0.62, 0.0, 0.05), 0.1, 0.05, (0, 1, 0), shade(c, 0.94), seg=2, ch=0.01, two=True, endch=True)
    if k.lod < 2:
        for sx in (-1, 1):
            s = e + v3(sx * 0.44, 0.02, 0.14)
            k.board(s - v3(0.33, 0.0, 0), s + v3(0.33, 0.0, 0.02), 0.062, 0.042, (0, 1, 0), shade(c, 1.05), seg=2, ch=0.008, two=True, endch=True)
            k.plate(s + v3(0, 0.03, -0.07), (0, 1, 0), (0, 0, 1), 0.2, 0.035, 0.005)
            if k.lod == 0:
                for q in (-1, 1):
                    h = s + v3(q * 0.32, 0, 0.03)
                    k.tube([h, h + v3(0, 0, 0.05), h + v3(0, 0.035, 0.07), h + v3(0, 0.05, 0.045)], 0.007, None, 4, 'iron', IRON, 0.4, 3)
        for q in (0.12, 0.24, 0.9):
            m = a + (b - a) * q
            k.board(m - d * 0.03 + v3(0, 0.0, 0), m + d * 0.03, 0.105 - q * 0.02, 0.1 - q * 0.02, (0, 1, 0), IRON, seg=1, mat='iron', gloss=0.35, two=True, rough=0)


def bed(k, L=3.4, W=1.16, H=0.62, y=0.98, c=BODY, boards=3, inside=0x8A7254, tail=True):
    """A freight box: bed, sides on stakes, iron at the corners."""
    t = 0.026
    # floor, then the sills under it
    n = 5 if k.lod == 0 else 2
    if k.lod < 2:
        for i in range(n):
            x = (i + 0.5) / n * W - W / 2
            k.board((x, y, -L / 2), (x, y, L / 2), W / n - 0.006, 0.03, (0, 1, 0), inside, seg=3)
        for sx in (-1, 1):
            k.board((sx * (W / 2 - 0.05), y - 0.05, -L / 2), (sx * (W / 2 - 0.05), y - 0.05, L / 2), 0.08, 0.075, (0, 1, 0), shade(c, 0.6), seg=1)
    else:
        k.box(0, y, 0, W, 0.06, L, inside)
    bh = H / boards
    for sx in (-1, 1):
        x = sx * (W / 2 + t / 2)
        for i in range(boards if k.lod < 2 else 1):
            hh = bh if k.lod < 2 else H
            b = k.board((x, y - 0.03 + hh * (i + 0.5), -L / 2), (x, y - 0.03 + hh * (i + 0.5), L / 2), hh - 0.007, t, (sx, 0, 0), c, seg=4, ch=0.005, two=True, rough=1.5, tint=0.09)
            # the inside was never painted
            if k.lod < 2:
                q = k.part('wood', k.tint(inside), 0, (0, 0, 1))
                q.dusty = 0.4
                xx = x - sx * (t / 2 + 0.0015)
                yy = y - 0.03 + hh * (i + 0.5)
                k.put(q, [(xx, yy - hh / 2 + 0.006, -L / 2), (xx, yy - hh / 2 + 0.006, L / 2), (xx, yy + hh / 2 - 0.006, L / 2), (xx, yy + hh / 2 - 0.006, -L / 2)])
                q.f.append(((0, 1, 2, 3) if sx > 0 else (3, 2, 1, 0), False, None, None))
        if k.lod < 2:
            for z in (-L / 2 + 0.16, -L / 6, L / 6, L / 2 - 0.16):
                k.board((x + sx * (t / 2 + 0.022), y - 0.14, z), (x + sx * (t / 2 + 0.022), y + H + 0.09, z), 0.082, 0.044, (sx, 0, 0), STAKE, seg=2, ch=0.01, endch=True)
                for q in (0.06, 0.3, 0.54):
                    k.nail((x + sx * (t / 2 + 0.044), y + q, z), (sx, 0, 0), 0.0135, h=0.007)
            # a wear strip along the top edge
            k.plate((x, y - 0.03 + H - 0.003, 0), (0, 1, 0), (0, 0, 1), L - 0.02, t + 0.014, 0.005, 0x4A4642)
    for sz in (-1, 1) if tail else (1,):
        z = sz * (L / 2 - t / 2 - 0.05)
        for i in range(boards if k.lod < 2 else 1):
            hh = (H - 0.03) / (boards if k.lod < 2 else 1)
            k.board((-W / 2 + 0.004, y - 0.0 + hh * (i + 0.5), z), (W / 2 - 0.004, y + hh * (i + 0.5), z), hh - 0.007, t, (0, 0, sz), shade(c, 0.95), seg=2, two=True, rough=1.3, ends=0)
        if k.lod < 2:
            for x in (-0.34, 0.34):
                k.board((x, y - 0.03, z + sz * 0.026), (x, y + H - 0.04, z + sz * 0.026), 0.07, 0.03, (0, 0, sz), shade(c, 0.84), seg=1, endch=True)
    if k.lod < 2:
        # corner irons, and the rod that holds the tail in
        for sx in (-1, 1):
            for sz in (-1, 1):
                for q in (0.14, H - 0.14):
                    k.plate((sx * (W / 2 + t), y + q, sz * (L / 2 - 0.07)), (sx, 0, 0), (0, 0, 1), 0.16, 0.045, 0.005, bolts=2)
        k.rod((-W / 2 - 0.06, y + H - 0.12, -L / 2 + 0.005), (W / 2 + 0.06, y + H - 0.12, -L / 2 + 0.005), 0.008, None, 5)


def seat(k, z=1.2, y=1.62, W=1.1, c=0x6A4A34):
    """The driver's bench on two leaf springs, with a plank back and grab irons."""
    k.board((-W / 2, y, z), (W / 2, y, z), 0.36, 0.035, (0, 1, 0), c, seg=3, ch=0.009, endch=True)
    k.board((-W / 2, y + 0.24, z - 0.215), (W / 2, y + 0.24, z - 0.215), 0.19, 0.026, (0, 0.24, 1), c, seg=2, ch=0.007, two=True, endch=True)
    if k.lod == 2:
        return
    for sx in (-1, 1):
        x = sx * (W / 2 - 0.12)
        # a bow of three leaves each way
        for n_, (s, h) in enumerate(((0.2, 0.11), (0.15, 0.09), (0.09, 0.075))):
            if k.lod and n_:
                continue
            for up in (-1, 1):
                pts = [(x, y - 0.13 + up * h * (1 - (q / 0.2) ** 2) * (1 - n_ * 0.0) - up * n_ * 0.013, z + q) for q in ([-s, -s / 2, 0, s / 2, s] if k.lod == 0 else [-s, 0, s])]
                rows = [[v3(*p) + v3(e * 0.022, 0, 0) for p in pts] for e in ((-1, 1) if up > 0 else (1, -1))]
                k.sheet(rows, 'iron', IRON, 0.4, both=True, limit=60)
        k.tube([(sx * W / 2, y - 0.0, z + 0.12), (sx * (W / 2 + 0.03), y + 0.12, z + 0.06), (sx * (W / 2 + 0.02), y + 0.2, z - 0.1), (sx * (W / 2 - 0.02), y + 0.26, z - 0.2)], 0.009, None, 5 if k.lod == 0 else 3, 'iron', IRON, 0.45)


def brake(k, side=-1, rear=-1.12, rr=0.62, track=0.86, y=0.98):
    """A block that bears on the rear tyre and the long lever that works it."""
    if k.lod == 2:
        return
    z = rear + rr + 0.055
    for sx in (-1, 1):
        k.board((sx * track, rr - 0.1, z), (sx * track, rr + 0.14, z), 0.09, 0.07, (0, 0, -1), 0x5A4636, seg=1, ch=0.01, two=True)
    k.board((-track - 0.06, rr + 0.02, z + 0.06), (track + 0.06, rr + 0.02, z + 0.06), 0.07, 0.06, (0, 1, 0), 0x6A5038, seg=1, two=True)
    x = side * (track + 0.02)
    k.board((x, rr - 0.02, z + 0.1), (x + side * 0.05, y + 1.0, z + 0.42), 0.055, 0.04, (side, 0, 0), 0x8A7050, seg=3, ch=0.009, two=True, endch=True)
    k.plate((x + side * 0.004, y + 0.36, z + 0.31), (side, 0, 0), (0, 0.1, 1), 0.34, 0.04, 0.006, bolts=2)


@piece('wagon_wheel', seed=12)
def wagon_wheel(k):
    """The rear wheel, its hub's face toward +x; the front one is the same, smaller."""
    k.dust_h = 0.75
    k.dust = 0.62
    k.wear = 1.15
    with k.at(0, 0.62, 0, rx=0.17):
        wheel(k, 0.62, GEAR, 14)


@piece('freight_wagon', seed=11)
def freight_wagon(k):
    """The hero: a freight wagon half unloaded, its tongue down, the cover thrown back."""
    k.dust_h = 0.75
    k.dust = 0.62
    k.dust_top = 0.36
    k.reach = 0.7
    k.wear = 1.15
    running_gear(k)
    tongue(k)
    bed(k)
    with k.at(0, 0, 0.12):
        seat(k)
    brake(k)
    y = 1.0
    # the load: flour and feed at the tail, two crates, a keg
    with k.at(-0.26, y, -1.28, ry=0.06):
        sack_flat(k, 0.62, 0.42, 0.2)
    with k.at(0.27, y, -1.25, ry=0.1):
        sack_flat(k, 0.6, 0.42, 0.2, 0xB8A27A)
    with k.at(0.03, y + 0.185, -1.22, ry=1.5):
        sack_flat(k, 0.66, 0.42, 0.2, sag=0.03)
    if k.lod < 2:
        with k.at(-0.22, y, -0.74, ry=1.62):
            sack_flat(k, 0.62, 0.4, 0.2, 0xB39B70)
        with k.at(0.26, y, -0.72, ry=1.5):
            sack_flat(k, 0.62, 0.4, 0.19)
    with k.at(0.22, y, 0.02, ry=0.05):
        crate_box(k, 0.64, 0.5, 0.5, PINE, 2)
    with k.at(-0.29, y, -0.08, ry=-0.12):
        barrel(k, 0.22, 0.6, 0.185, OAK, 14, (0.07, 0.24, 0.76, 0.93), hoop_w=0.03)
    # the cover, rolled up and lashed behind the seat
    with k.at(0, y, 0.52, ry=0.02):
        roll(k, 1.12, 0.15, 0xB9AA86, (-0.3, 0.08, 0.36))
    if k.lod == 0:
        # a grease pail and a chain under the tail, a coil of rope on the brake side, a toolbox on the off side
        with k.at(0.22, 0.33, -1.24):
            k.ground, g = False, k.ground
            pail(k, 0.095, 0.17, 0x5A4030)
            k.ground = g
        k.ropeline([(0.22, 0.52, -1.24), (0.24, 0.62, -1.18)], 0.008)
        chain(k, [(-0.42, 0.9, -1.6), (-0.3, 0.72, -1.66), (0.0, 0.64, -1.68), (0.3, 0.72, -1.66), (0.44, 0.9, -1.6)], 0.062)
    if k.lod < 2:
        k.box(0.74, 1.16, 0.28, 0.2, 0.26, 0.46, shade(BODY, 0.8), 'wood', ch=0.008, axis=(0, 0, 1), tint=0.05)
        k.board((0.735, 1.3, 0.04), (0.735, 1.3, 0.52), 0.24, 0.022, (0.16, 1, 0), shade(BODY, 0.9), seg=1, ch=0.006, endch=True)
        k.plate((0.842, 1.24, 0.28), (1, 0, 0), (0, 1, 0), 0.09, 0.04, 0.006, bolts=1)
        for i in range(3 if k.lod == 0 else 1):
            R = 0.15 - i * 0.004
            m = 12 if k.lod == 0 else 6
            k.tube([(-0.665 - i * 0.022, 1.2 + math.sin(a) * R * 1.15, 0.12 + i * 0.01 + math.cos(a) * R) for a in [q / m * math.tau for q in range(m)]], 0.012, None, 5 if k.lod == 0 else 3, 'rope', ROPE, closed=True, tones=(1.1, 0.75))
