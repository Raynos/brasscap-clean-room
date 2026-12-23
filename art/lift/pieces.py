# The lift, after docs/v3/art/packs/c15-lift.jpg and the board of the ride, docs/v3/art/scenes/up-the-wall.jpg:
# red timber held in black iron, a tin bonnet, and a lever with a red grip.
import math

from kit import *
from shapes import *

BLACK = 0x3B3533
RED = 0xA62A20
GRIPWOOD = 0x7A4E2E


# --------------------------------------------------------------- the levers
def lever(k, grip, gloss, socket, sgloss):
    """Turned about the origin (its pin, along x). The grip is 32 mm through where the hand closes and 150 mm
    long, its middle 190 mm up, with a stop of 40 mm so the hand cannot slip off the end."""
    k.ground = False
    k.dust = 0.0
    k.dust_top = 0.0
    k.ao = 0.3
    n = (12, 7, 4)[k.lod]
    # the pin and its boss
    with k.at(0, 0, 0, rz=math.pi / 2):
        k.lathe([(0.0, -0.042), (0.016, -0.042), (0.016, -0.03), (0.034, -0.026), (0.034, 0.026), (0.016, 0.03), (0.016, 0.042), (0.0, 0.042)] if k.lod == 0 else [(0.0, -0.036), (0.032, -0.03), (0.032, 0.03), (0.0, 0.036)], n, 'iron', BLACK, 0.45, 40)
    # the iron tongue, flat, into a turned socket
    k.board((0, 0.0, 0), (0, 0.075, 0), 0.036, 0.016, (1, 0, 0), BLACK, seg=1, two=True, rough=0, tint=0, mat='iron', gloss=0.45, taper=0.8)
    k.lathe([(0.0, 0.058), (0.02, 0.058), (0.023, 0.064), (0.023, 0.072), (0.0185, 0.078), (0.0185, 0.1), (0.022, 0.105), (0.022, 0.114), (0.017, 0.117)] if k.lod == 0 else [(0.0, 0.058), (0.022, 0.064), (0.021, 0.115)], n, 'brass', socket, sgloss, 40)
    # the grip: swelled a hair at the palm, a round stop at the top
    prof = [(0.0145, 0.114), (0.0152, 0.12), (0.016, 0.15), (0.0163, 0.19), (0.016, 0.225), (0.0165, 0.236), (0.0195, 0.246), (0.02, 0.254), (0.0165, 0.262), (0.008, 0.2655), (0.0, 0.266)]
    k.lathe(prof if k.lod == 0 else [(0.0155, 0.115), (0.0163, 0.19), (0.0165, 0.236), (0.02, 0.252), (0.0, 0.266)] if k.lod == 1 else [(0.017, 0.115), (0.02, 0.252), (0.0, 0.266)], n, 'iron', grip, gloss, 40)


@piece('lift_lever', seed=2)
def lift_lever(k):
    """Up: brass and red."""
    lever(k, RED, 0.5, 0xB8883A, 0.6)


@piece('lift_lever_down', seed=3)
def lift_lever_down(k):
    """Down: black iron and a wooden grip."""
    lever(k, GRIPWOOD, 0.3, BLACK, 0.45)


# --------------------------------------------------------------- the cage
TIMBER = 0x8A4E30  # the sheet's red timber
DECK = 0x9A6238
TIN = 0x8E9094
HW, H = 1.2, 2.5  # its half width and the height of its uprights: game/ride-solids.ts
PIN = (1.04, 1.1, 0.25)  # where the levers turn: LEVER in the same file


def beam(k, a, b, w, t, c=TIMBER, up=(0, 1, 0), seg=2, ends=3):
    """A squared timber, its arrises off."""
    return k.board(a, b, w, t, up, c, seg=seg if k.lod == 0 else 1, ch=0.012, two=True, rough=0.5, ends=ends, tint=0.09, endch=k.lod == 0)


def bolt(k, at, n, r=0.018):
    k.nail(at, n, r, h=0.012)


@piece('lift_cage', seed=11)
def lift_cage(k):
    """The cage, the top of its floor at 0. Open at both ends (z); a rail with a thin X on both sides."""
    k.ground = False
    k.dust_h = 0.12
    k.dust = 0.3
    # (a lamp hangs a metre from all of it: rusted or rubbed bright, the iron comes out as timber)
    k.rust, k.wear = 0.12, 0.45
    BLACK, CAST = 0x2C2828, 0x363030
    k.dust_top = 0.2
    k.ao = 0.9
    k.reach = 0.5
    L0, L1, L2 = (k.lod == i for i in range(3))
    # ---- the floor: planks along the way you walk, on an iron frame
    if L2:
        k.box(0, -0.03, 0, 2 * HW, 0.06, 2 * HW, DECK, 'wood')
    else:
        n = 8
        w = 2 * HW / n
        for i in range(n):
            x = -HW + (i + 0.5) * w
            k.board((x, -0.026, -HW + k.r(0, 0.008)), (x, -0.026, HW - k.r(0, 0.008)), w - 0.008, 0.052, (0, 1, 0), DECK, seg=4 if L0 else 1, tint=0.16)
            for z in (-0.95, 0.0, 0.95):
                for s in (-1, 1):
                    k.nail((x + s * 0.09, 0.0005, z), (0, 1, 0), 0.01)
    for s in (-1, 1):
        # sills: a channel under each side, a kerb of worn iron across each way in
        k.box(s * (HW - 0.03), -0.14, 0, 0.1, 0.16, 2 * HW - 0.1, BLACK, 'iron', 0.3, ch=0.006)
        k.box(0, -0.14, s * (HW - 0.03), 2 * HW - 0.1, 0.16, 0.1, BLACK, 'iron', 0.3, ch=0.006)
        if not L2:
            k.box(0, -0.004, s * (HW + 0.012), 2 * HW - 0.2, 0.07, 0.024, 0x3E3836, 'iron', 0.5, ch=0.004)
            for i in range(7):
                bolt(k, (-0.9 + i * 0.3, -0.13, s * (HW + 0.02)), (0, 0, s), 0.016)
                bolt(k, (s * (HW + 0.02), -0.13, -0.9 + i * 0.3), (s, 0, 0), 0.016)
    # ---- four uprights in cast shoes
    P = HW - 0.06
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.box(sx * P, H / 2 + 0.02, sz * P, 0.096, H + 0.04, 0.096, BLACK, 'iron', 0.35, ch=0.012)
            if L2:
                continue
            k.box(sx * P, 0.0, sz * P, 0.17, 0.42, 0.17, CAST, 'iron', 0.35, ch=0.014)
            k.box(sx * P, 0.225, sz * P, 0.135, 0.05, 0.135, CAST, 'iron', 0.35, ch=0.01)
            for y in (-0.12, 0.1):
                bolt(k, (sx * (P + 0.086), y, sz * P), (sx, 0, 0), 0.02)
                bolt(k, (sx * P, y, sz * (P + 0.086)), (0, 0, sz), 0.02)
            # its head, where the timber sits down on it
            k.box(sx * P, H - 0.1, sz * P, 0.14, 0.16, 0.14, CAST, 'iron', 0.35, ch=0.012)
            bolt(k, (sx * (P + 0.071), H - 0.1, sz * P), (sx, 0, 0), 0.018)
            bolt(k, (sx * P, H - 0.1, sz * (P + 0.071)), (0, 0, sz), 0.018)
    # ---- the sides: a hand rail, a foot rail, a post for the lever, and thin flat bars crossed between
    for s in (-1, 1):
        x = s * P
        k.box(x, 1.05, 0, 0.07, 0.05, 2 * P - 0.08, BLACK, 'iron', 0.45, ch=0.012)
        k.box(x, 0.2, 0, 0.045, 0.045, 2 * P - 0.1, BLACK, 'iron', 0.4, ch=0.008)
        pz = PIN[2]
        if not L2:
            k.box(x, 0.52, pz, 0.06, 1.04, 0.06, BLACK, 'iron', 0.4, ch=0.01)
        for z0, z1 in ((-P + 0.05, pz - 0.03), (pz + 0.03, P - 0.05)) if not L2 else ((-P, P),):
            for q, (ya, yb) in enumerate(((0.23, 1.02), (1.02, 0.23))):
                o = s * (0.008 if q else -0.008)
                k.board((x + o, ya, z0), (x + o, yb, z1), 0.042, 0.01, (s, 0, 0), BLACK, seg=1, two=True, rough=0, tint=0.05, mat='iron', gloss=0.45)
            if L0:
                # a boss where they cross
                with k.at(x, 0.625, (z0 + z1) / 2, rz=-math.pi / 2):
                    for q in (-1, 1):
                        k.lathe([(0.04, q * 0.012), (0.036, q * 0.024), (0.014, q * 0.03), (0.0, q * 0.031)][:: q], 8, 'iron', CAST, 0.45, 40)
        # the lever's block on the rail: two cheeks with the pin through them, a stop at each end of the throw
        if not L2:
            bx = s * PIN[0]
            k.box(bx + s * 0.03, 1.005, pz, 0.19, 0.05, 0.22, CAST, 'iron', 0.4, ch=0.01)
            for q in (-1, 1):
                with k.at(bx + q * 0.052, 0, pz, ry=math.pi / 2):
                    prism(k, [(-0.095, 1.03), (0.095, 1.03), (0.075, 1.12), (0.035, 1.155), (-0.035, 1.155), (-0.075, 1.12)], 0.018, 'iron', BLACK, 0.45)
                if L0:
                    bolt(k, (bx + q * 0.062, 1.1, pz), (q, 0, 0), 0.03)
                    bolt(k, (bx + s * 0.03 + q * 0.07, 1.03, pz + 0.085), (0, 1, 0), 0.014)
                    bolt(k, (bx + s * 0.03 + q * 0.07, 1.03, pz - 0.085), (0, 1, 0), 0.014)
        # shoes that run on the guides
        for y in (0.06, H + 0.03):
            gx = s * (HW + 0.12)
            k.box(s * (HW + 0.045), y, 0, 0.11, 0.2, 0.26, CAST, 'iron', 0.4, ch=0.012)
            for q in (-1, 1):
                if not L2:
                    k.box(gx + s * 0.02, y, q * 0.075, 0.12, 0.17, 0.05, BLACK, 'iron', 0.5, ch=0.01)
    # ---- the lantern's arm, in from the south-west upright: the lantern itself hangs and swings (LANTERN, ride-solids.ts)
    if not L2:
        k.box(-P, 2.3, P, 0.115, 0.14, 0.115, CAST, 'iron', 0.4, ch=0.01)
        k.tube([(-P + 0.04, 2.27, P - 0.04), (-1.06, 2.38, 1.06), (-0.98, 2.46, 0.98), (-0.925, 2.475, 0.925), (-0.895, 2.45, 0.895), (-0.905, 2.425, 0.905), (-0.93, 2.43, 0.93)] if L0 else [(-P + 0.04, 2.27, P - 0.04), (-0.98, 2.46, 0.98), (-0.905, 2.43, 0.905)], 0.011, 0.007, 6 if L0 else 3, 'iron', BLACK, 0.5)
    # ---- the head: four timbers halved over each other, a knee under each end
    y = H + 0.055
    for s in (-1, 1):
        beam(k, (-HW - 0.1, y, s * P), (HW + 0.1, y, s * P), 0.13, 0.15)
        beam(k, (s * P, y - 0.004, -HW - 0.02), (s * P, y - 0.004, HW + 0.02), 0.13, 0.14)
        if L2:
            continue
        for q in (-1, 1):
            beam(k, (q * (P - 0.02), H - 0.42, s * P), (q * (P - 0.42), H - 0.0, s * P), 0.075, 0.075, up=(0, 0, 1), seg=1)
            beam(k, (s * P, H - 0.42, q * (P - 0.02)), (s * P, H - 0.0, q * (P - 0.42)), 0.075, 0.075, up=(1, 0, 0), seg=1)
    # ---- the roof: rafters to a king block, dark boards on them, tin over all
    E, top, eave = 1.4, 3.1, H + 0.15
    apex = v3(0, top - 0.09, 0)
    if not L2:
        k.box(0, top - 0.2, 0, 0.2, 0.26, 0.2, TIMBER, 'wood', ch=0.014)
        for sx in (-1, 1):
            for sz in (-1, 1):
                beam(k, (sx * 1.28, eave - 0.035, sz * 1.28), (sx * 0.08, top - 0.17, sz * 0.08), 0.07, 0.1, seg=1, ends=1)
        for a in range(4):
            with k.at(0, 0, 0, ry=a * math.pi / 2):
                beam(k, (0, eave - 0.045, 1.3), (0, top - 0.17, 0.09), 0.06, 0.09, seg=1, ends=1)
    m = 5 if L0 else 1
    for a in range(4):
        with k.at(0, 0, 0, ry=a * math.pi / 2):
            # what is seen from under it: boards, each its own brown, no tin
            if not L2:
                for i in range(m):
                    u0, u1 = i / m, (i + 1) / m
                    q = lambda u, x: (x * (E - 0.03) * (1 - u) , eave + 0.012 + (top - eave - 0.05) * u, (E - 0.03) * (1 - u))
                    c = shade(0x4A2E20, (0.72, 1.12, 0.86, 1.24, 0.8)[(i + a) % 5])
                    k.mesh([q(u0, -1), q(u0, 1), q(u1, 1), q(u1, -1)], [(0, 3, 2, 1)] if u1 < 0.999 else [(0, 3, 1)], 'wood', c, 0.0, (1, 0, 0)).keep = True
            # the tin: four sheets a side, their joints turned up
            f = 4 if L0 else 1
            for i in range(f):
                x0, x1 = -1 + 2 * i / f, -1 + 2 * (i + 1) / f
                c = shade(TIN, k.r(0.86, 1.1)) if k.r() > 0.2 else mix(TIN, RUST, 0.3)
                z = lambda u: E * (1 - u) + 0.07 * u
                h = lambda u: eave + 0.03 + (top - eave - 0.03) * u
                k.mesh([(x0 * E, h(0), E), (x1 * E, h(0), E), (x1 * 0.07, top, 0.07), (x0 * 0.07, top, 0.07)], [(0, 1, 2, 3)], 'iron', c, 0.42, (0, 1, 0)).keep = True
                if L0 and i:
                    k.rod((x0 * E, h(0) + 0.008, E), (x0 * 0.07, top + 0.008, 0.07), 0.012, 0.01, 4, 'iron', shade(TIN, 0.8), 0.45, 1)
            # the hip's capping and the lip that hangs at the eave
            if not L2:
                k.rod((E, eave + 0.036, E), (0.07, top + 0.006, 0.07), 0.024, 0.02, 5 if L0 else 3, 'iron', shade(TIN, 0.86), 0.45, 1)
            k.board((-E, eave + 0.0, E + 0.004), (E, eave + 0.0, E + 0.004), 0.075, 0.012, (0, 0, 1), shade(TIN, 0.8), seg=1, two=True, rough=0, tint=0.05, mat='iron', gloss=0.4)
    # ---- the bridle: a plate, a shackle, and the rope spliced round its eye
    k.box(0, top + 0.02, 0, 0.26, 0.05, 0.26, BLACK, 'iron', 0.4, ch=0.012)
    if L2:
        k.box(0, top + 0.16, 0, 0.09, 0.3, 0.05, BLACK, 'iron', 0.4)
        return
    for sx in (-1, 1):
        for sz in (-1, 1):
            bolt(k, (sx * 0.09, top + 0.045, sz * 0.09), (0, 1, 0), 0.02)
    k.lathe([(0.05, top + 0.04), (0.045, top + 0.075), (0.03, top + 0.085)], 8 if L0 else 5, 'iron', BLACK, 0.45, 40)
    n = 10 if L0 else 6
    k.tube([(math.cos(i / n * math.tau) * 0.07, top + 0.15 + math.sin(i / n * math.tau) * 0.07, 0) for i in range(n)], 0.017, None, 6 if L0 else 3, 'iron', BLACK, 0.5, closed=True)
    if L0:
        k.tube([(0, top + 0.205 + math.sin(i / 8 * math.tau) * 0.042 , math.cos(i / 8 * math.tau) * 0.034) for i in range(8)], 0.014, None, 5, 'rope', ROPE, closed=True)
        for i in range(3):
            k.lathe([(0.026, top + 0.245 + i * 0.03), (0.031, top + 0.26 + i * 0.03), (0.026, top + 0.273 + i * 0.03)], 7, 'rope', shade(ROPE, 0.8), 0, 40)


@piece('lift_gate', seed=21)
def lift_gate(k):
    """What drops across an open end while she moves: a red bar in iron ends, and a chain slung under it. Along x."""
    k.ground = False
    k.dust = 0.1
    L0 = k.lod == 0
    w = HW - 0.13
    k.box(0, 1.0, 0, 2 * w - 0.06, 0.062, 0.05, RED, 'iron', 0.35, ch=0.01)
    for s in (-1, 1):
        k.box(s * (w - 0.05), 1.0, 0, 0.12, 0.078, 0.066, BLACK, 'iron', 0.45, ch=0.008)
        if k.lod < 2:
            k.box(s * 0.36, 1.0, 0, 0.05, 0.074, 0.062, BLACK, 'iron', 0.45, ch=0.006)
            bolt(k, (s * (w - 0.05), 1.0, 0.033), (0, 0, 1), 0.016)
            bolt(k, (s * (w - 0.05), 1.0, -0.033), (0, 0, -1), 0.016)
    m = (16, 6, 3)[k.lod]
    path = [(-w + 2 * w * i / m, 0.62 + 0.2 * (2 * i / m - 1) ** 2, 0) for i in range(m + 1)]
    if L0:
        chain(k, path, 0.1, BLACK)
    else:
        k.tube(path, 0.013, None, 3, 'iron', BLACK, 0.45)


@piece('lift_fence', seed=22)
def lift_fence(k):
    """Round a landing while the cage is away: four cast posts, a red bar on every side and a chain under it."""
    k.dust_h = 0.3
    L0 = k.lod == 0
    e = HW + 0.22
    n = (9, 6, 4)[k.lod]
    for sx in (-1, 1):
        for sz in (-1, 1):
            with k.at(sx * e, 0, sz * e):
                if k.lod == 2:
                    k.box(0, 0.5, 0, 0.07, 1.0, 0.07, BLACK, 'iron', 0.4)
                    continue
                k.box(0, 0.012, 0, 0.17, 0.024, 0.17, 0x443C38, 'iron', 0.35, ch=0.005)
                k.lathe([(0.06, 0.02), (0.05, 0.06), (0.032, 0.1), (0.03, 0.86), (0.042, 0.9), (0.042, 1.0), (0.026, 1.02), (0.04, 1.055), (0.03, 1.09), (0.0, 1.1)] if L0 else [(0.05, 0.02), (0.031, 0.1), (0.031, 0.98), (0.04, 1.05), (0.0, 1.1)], n, 'iron', BLACK, 0.4, 46)
    for a in range(4):
        with k.at(0, 0, 0, ry=a * math.pi / 2):
            k.rod((-e + 0.03, 0.95, e), (e - 0.03, 0.95, e), 0.024, None, (7, 4, 3)[k.lod], 'iron', RED, 0.35, 0)
            m = (20, 6, 3)[k.lod]
            path = [(-e + 2 * e * i / m, 0.44 + 0.22 * (2 * i / m - 1) ** 2, e) for i in range(m + 1)]
            if L0:
                chain(k, path, 0.14, BLACK)
            else:
                k.tube(path, 0.013, None, 3, 'iron', BLACK, 0.45)


# --------------------------------------------------------------- the head of the Long Drop
CAST = 0x443C38
SHEAVE_R = 0.95  # to the bottom of its groove: LONG_DROP's rope drops plumb from there
AXLE = (7.2, -0.95)  # y over the deck, z from the cage's axis


def plate4(k, at, n, along, w, h, r=0.02, c=CAST):
    """A square plate let on to a timber with four bolts."""
    n, along = norm(v3(*n)), norm(v3(*along))
    side = np.cross(n, along)
    at = v3(*at)
    k.plate(tuple(at), tuple(n), tuple(along), h, w, 0.016, c, 0)
    if k.lod:
        return
    for a in (-1, 1):
        for b in (-1, 1):
            bolt(k, tuple(at + n * 0.016 + along * (a * (h / 2 - 0.05)) + side * (b * (w / 2 - 0.05))), tuple(n), r)


@piece('lift_sheave', seed=31)
def lift_sheave(k):
    """The wheel the rope goes over, about the origin, its axle along x. Eight spokes, a deep groove."""
    k.rust, k.wear = 0.5, 0.4
    k.ground = False
    k.dust = 0.1
    k.ao = 0.4
    n = (36, 18, 10)[k.lod]
    R = SHEAVE_R
    with k.at(0, 0, 0, rz=math.pi / 2):
        # the rim, all the way round its own section
        rim = [(R - 0.13, -0.05), (R - 0.1, -0.075), (R + 0.09, -0.095), (R + 0.095, -0.075), (R, -0.025), (R, 0.025), (R + 0.095, 0.075), (R + 0.09, 0.095), (R - 0.1, 0.075), (R - 0.13, 0.05), (R - 0.13, -0.05)]
        if k.lod:
            rim = [(R - 0.13, -0.06), (R + 0.09, -0.09), (R, 0.0), (R + 0.09, 0.09), (R - 0.13, 0.06), (R - 0.13, -0.06)]
        k.lathe(rim, n, 'iron', BLACK, 0.5, 40)
        # rope on the quarter that carries it is drawn with the rope; here the hub
        k.lathe([(0.0, -0.17), (0.09, -0.17), (0.1, -0.15), (0.1, -0.11), (0.19, -0.08), (0.2, 0.0), (0.19, 0.08), (0.1, 0.11), (0.1, 0.15), (0.09, 0.17), (0.0, 0.17)] if k.lod == 0 else [(0.0, -0.17), (0.12, -0.15), (0.19, 0.0), (0.12, 0.15), (0.0, 0.17)], (16, 8, 5)[k.lod], 'iron', CAST, 0.45, 40)
    for i in range(8 if k.lod < 2 else 4):
        a = i / (8 if k.lod < 2 else 4) * math.tau + 0.2
        c, s = math.cos(a), math.sin(a)
        k.board((0, c * 0.15, s * 0.15), (0, c * (R - 0.1), s * (R - 0.1)), 0.11, 0.05, (1, 0, 0), BLACK, seg=1, ch=0.012, two=True, rough=0, ends=0, tint=0.03, mat='iron', gloss=0.45, taper=0.72)
        if k.lod == 0:
            for q in (-1, 1):
                bolt(k, (q * 0.085, c * 0.145, s * 0.145), (q, 0, 0), 0.016)


@piece('lift_gallows', seed=32)
def lift_gallows(k):
    """Over the Long Drop's cage: its axis at the origin, the deck at 0. The posts stand on the pier (z -1.6 and
    -4.0) and the jibs reach out over nothing; the sheave (its own piece, it turns) sits on two bearers."""
    k.ground = False
    k.dust_h = 0.3
    k.ao = 0.5
    L0, L1, L2 = (k.lod == i for i in range(3))
    PX, ZF, ZB, HH = 1.55, -1.6, -4.0, 6.2
    LIT = shade(TIMBER, 1.12)
    DIM = shade(TIMBER, 0.86)
    for s in (-1, 1):
        for z, w in ((ZF, 0.32), (ZB, 0.29)):
            beam(k, (s * PX, 0.0, z), (s * PX, HH - 0.16, z), w, w, shade(TIMBER, k.r(0.94, 1.06)), up=(0, 0, 1), seg=4, ends=0)
            if not L2:
                # a cast shoe, stepped, bolted down
                k.box(s * PX, 0.05, z, w + 0.24, 0.1, w + 0.24, CAST, 'iron', 0.35, ch=0.012)
                k.box(s * PX, 0.25, z, w + 0.07, 0.36, w + 0.07, CAST, 'iron', 0.35, ch=0.014)
                for a in (-1, 1):
                    bolt(k, (s * (PX + (w + 0.07) / 2), 0.27, z + a * 0.08), (s, 0, 0), 0.02)
                    bolt(k, (s * (PX - (w + 0.07) / 2), 0.27, z + a * 0.08), (-s, 0, 0), 0.02)
        # ---- three tiers of girts and crosses on each side
        T = (0.42, 2.45, 4.3, 5.95)
        for i in range(3):
            y0, y1 = T[i], T[i + 1]
            if i < 2:
                beam(k, (s * PX, y1, ZB - 0.3), (s * PX, y1, ZF + 0.3), 0.17, 0.22, LIT if i == 0 else TIMBER)
                if not L2:
                    for z in (ZB, ZF):
                        plate4(k, (s * (PX + 0.17), y1, z), (s, 0, 0), (0, 1, 0), 0.3, 0.34)
            if not L2:
                for q, (a, b) in enumerate(((ZB, ZF), (ZF, ZB))):
                    o = s * (0.045 if q else -0.045)
                    beam(k, (s * PX + o, y0 + 0.12, a), (s * PX + o, y1 - 0.12, b), 0.13, 0.075, DIM, up=(s, 0, 0), seg=1, ends=0)
        # ---- the jib out over the cage, its strut, its strap
        x = s * 1.2
        beam(k, (x, HH, ZB - 0.5), (x, HH, 2.0), 0.28, 0.36, LIT, seg=4)
        beam(k, (s * 1.53, 2.75, ZF + 0.16), (s * 1.24, HH - 0.2, 1.25), 0.15, 0.17, TIMBER, up=(s, 0, 0), seg=1)
        if not L2:
            plate4(k, (s * (PX + 0.165), 2.8, ZF + 0.02), (s, 0, 0), (0, 1, 0), 0.28, 0.32)
            for z in (ZF, ZB, 1.72):
                plate4(k, (s * (1.2 + 0.145), HH, z), (s, 0, 0), (0, 0, 1), 0.34, 0.3)
            # an eye at the nose for the stay
            k.box(x, HH + 0.21, 1.7, 0.2, 0.06, 0.24, CAST, 'iron', 0.4, ch=0.01)
    # ---- across: over the heads of whoever walks through
    for z, y in ((ZF, HH - 0.02), (ZB, HH - 0.02)):
        beam(k, (-PX - 0.36, y, z), (PX + 0.36, y, z), 0.28, 0.3, TIMBER, seg=3)
    beam(k, (-1.5, HH - 0.02, 1.7), (1.5, HH - 0.02, 1.7), 0.24, 0.26, TIMBER, seg=3)
    for z in (ZF, ZB):
        beam(k, (-PX, 3.35, z), (PX, 3.35, z), 0.2, 0.24, TIMBER, ends=0)
        if not L2:
            for s in (-1, 1):
                beam(k, (s * (PX - 0.1), 4.7, z), (s * 0.55, HH - 0.2, z), 0.14, 0.16, DIM, up=(0, 0, 1), seg=1, ends=0)
                plate4(k, (s * PX, 3.35, z + (0.17 if z == ZF else -0.155)), (0, 0, 1 if z == ZF else -1), (0, 1, 0), 0.32, 0.34)
    # ---- the sheave's bearers, and a cast horse on each with the axle in its cap
    ay, az = AXLE
    for s in (-1, 1):
        beam(k, (s * 0.36, HH + 0.23, ZF - 1.05), (s * 0.36, HH + 0.23, 1.9), 0.2, 0.22, LIT, seg=2)
        with k.at(s * 0.36, 0, az, ry=math.pi / 2):
            y0 = HH + 0.34
            prism(k, [(-0.42, y0), (0.42, y0), (0.42, y0 + 0.06), (0.13, ay + 0.02), (0.1, ay + 0.12), (-0.1, ay + 0.12), (-0.13, ay + 0.02), (-0.42, y0 + 0.06)], 0.1, 'iron', CAST, 0.4)
        if L0:
            for q in (-1, 1):
                bolt(k, (s * 0.36, y0 + 0.062, az + q * 0.36), (0, 1, 0), 0.024)
                bolt(k, (s * 0.36, ay + 0.12, az + q * 0.06), (0, 1, 0), 0.016)
    k.rod((-0.47, ay, az), (0.47, ay, az), 0.055, None, (10, 6, 4)[k.lod], 'iron', BLACK, 0.55)
    # a cross timber fore and aft of the wheel, under the bearers
    if not L2:
        for z in (-2.35, 0.55):
            beam(k, (-1.3, HH + 0.02, z), (1.3, HH + 0.02, z), 0.2, 0.22, DIM)
    # ---- a tin roof over the sheave on four thin posts
    ez0, ez1, ex, ey, ty = -2.75, 0.75, 1.02, 8.55, 9.15
    for s in (-1, 1):
        for z in (ez0 + 0.3, ez1 - 0.25):
            beam(k, (s * 0.8, HH + 0.1, z), (s * 0.8, ey + 0.05, z), 0.11, 0.11, TIMBER, up=(0, 0, 1), seg=1, ends=0)
            if not L2:
                beam(k, (s * 0.8, ey - 0.45, z), (s * 0.8, ey - 0.02, z + (0.42 if z < -1 else -0.42)), 0.07, 0.07, DIM, up=(1, 0, 0), seg=1, ends=0)
        beam(k, (s * 0.8, ey + 0.06, ez0 + 0.08), (s * 0.8, ey + 0.06, ez1 - 0.08), 0.12, 0.13, TIMBER)
        m = 5 if L0 else 1
        for i in range(m):
            z0, z1 = ez0 + (ez1 - ez0) * i / m, ez0 + (ez1 - ez0) * (i + 1) / m
            c = shade(TIN, k.r(0.84, 1.1)) if k.r() > 0.25 else mix(TIN, RUST, 0.35)
            o = k.r(-0.02, 0.03) if L0 else 0
            k.board((s * (ex + 0.1 + o), ey - 0.02, (z0 + z1) / 2), (0, ty, (z0 + z1) / 2), z1 - z0 + 0.03, 0.014, (s, 1.6, 0), c, seg=1, two=True, rough=0, tint=0.02, mat='iron', gloss=0.42)
            if L0:
                k.rod((s * (ex + 0.1), ey + 0.0, z1), (0, ty + 0.02, z1), 0.016, None, 4, 'iron', shade(TIN, 0.78), 0.45, 1)
        if not L2:
            for z in (ez0 + 0.3, ez1 - 0.25):
                beam(k, (s * 0.95, ey - 0.01, z), (0, ty - 0.115, z), 0.08, 0.1, DIM, up=(0, 0, 1), seg=1, ends=0)
    k.rod((0, ty + 0.02, ez0 - 0.02), (0, ty + 0.02, ez1 + 0.02), 0.035, None, (6, 4, 3)[k.lod], 'iron', shade(TIN, 0.86), 0.45)


@piece('lift_drum', seed=33)
def lift_drum(k):
    """The winding drum, about the origin, its shaft along x: rope wound on it between two flanges, a gear at one end."""
    k.ground = False
    k.dust = 0.1
    k.ao = 0.5
    n = (24, 12, 7)[k.lod]
    with k.at(0, 0, 0, rz=math.pi / 2):
        W = 0.92
        if k.lod == 0:
            coils = 23
            prof = []
            for i in range(coils):
                y = -W + 2 * W * i / coils
                h = 2 * W / coils
                prof += [(0.715, y + h * 0.04), (0.755, y + h * 0.5)]
            prof.append((0.715, W))
            k.lathe(prof, n, 'rope', shade(ROPE, 0.68), 0.0, 30)
        else:
            k.lathe([(0.74, -W), (0.74, W)], n, 'rope', shade(ROPE, 0.62), 0.0, 60)
        for s in (-1, 1):
            f = [(0.0, 0.0), (1.02, 0.0), (1.05, 0.025), (1.05, 0.075), (1.02, 0.1), (0.9, 0.1), (0.87, 0.07), (0.34, 0.07), (0.3, 0.12), (0.17, 0.12), (0.15, 0.2), (0.0, 0.2)] if k.lod == 0 else [(0.0, 0.0), (1.05, 0.02), (1.05, 0.09), (0.0, 0.1)]
            pr = [(r, s * (W + y)) for r, y in f]
            k.lathe(pr if s > 0 else pr[::-1], n, 'iron', BLACK, 0.45, 40)
    if k.lod == 0:
        for s in (-1, 1):
            for i in range(8):
                a = i / 8 * math.tau
                k.board((s * (0.92 + 0.085), math.cos(a) * 0.3, math.sin(a) * 0.3), (s * (0.92 + 0.085), math.cos(a) * 0.88, math.sin(a) * 0.88), 0.07, 0.05, (s, 0, 0), BLACK, seg=1, rough=0, ends=0, tint=0, mat='iron', gloss=0.45)
    # the gear on the engine's side
    t = 40 if k.lod == 0 else 0
    with k.at(1.14, 0, 0, rz=math.pi / 2):
        k.lathe([(0.7, -0.05), (0.88, -0.05), (0.88, 0.05), (0.7, 0.05), (0.7, -0.05)], n, 'iron', CAST, 0.5, 40)
    for i in range(t):
        a = i / t * math.tau
        with k.at(1.14, 0, 0, rx=a):
            k.box(0, 0.905, 0, 0.1, 0.06, 0.062, CAST, 'iron', 0.5)
    for i in range(6 if k.lod < 2 else 0):
        a = i / 6 * math.tau
        k.board((1.14, math.cos(a) * 0.1, math.sin(a) * 0.1), (1.14, math.cos(a) * 0.72, math.sin(a) * 0.72), 0.1, 0.05, (1, 0, 0), CAST, seg=1, two=True, rough=0, ends=0, tint=0, mat='iron', gloss=0.45)
    k.rod((-1.42, 0, 0), (1.42, 0, 0), 0.075, None, (12, 6, 4)[k.lod], 'iron', BLACK, 0.55)


@piece('lift_engine', seed=34)
def lift_engine(k):
    """The bed the drum turns on, its bearings at (±1.3, 1.45, 0), and the steam engine that drives it, on the +z side."""
    k.dust_h = 0.4
    L0, L1, L2 = (k.lod == i for i in range(3))
    # two sills and three sleepers of heavy timber, bolted
    for z in (-0.95, 0.95):
        beam(k, (-1.85, 0.17, z), (1.95, 0.17, z), 0.34, 0.34, TIMBER, seg=3)
    for x in (-1.3, 0.0, 1.3):
        beam(k, (x, 0.42, -1.25), (x, 0.42, 1.25), 0.4, 0.2, shade(TIMBER, 1.1), seg=2)
        if L0:
            for z in (-0.95, 0.95):
                bolt(k, (x, 0.525, z), (0, 1, 0), 0.034)
    # bearings: a cast horse a side, its cap strapped over the shaft
    for s in (-1, 1):
        with k.at(s * 1.3, 0, 0, ry=math.pi / 2):
            prism(k, [(-0.62, 0.52), (0.62, 0.52), (0.62, 0.62), (0.2, 1.38), (0.17, 1.56), (-0.17, 1.56), (-0.2, 1.38), (-0.62, 0.62)], 0.16, 'iron', CAST, 0.4)
        if not L2:
            k.box(s * 1.3, 1.6, 0, 0.2, 0.09, 0.3, BLACK, 'iron', 0.45, ch=0.012)
            for q in (-1, 1):
                bolt(k, (s * 1.3, 1.645, q * 0.1), (0, 1, 0), 0.022)
                bolt(k, (s * 1.3, 0.62, q * 0.52), (0, 1, 0), 0.028)
            with k.at(s * 1.3, 1.67, 0):
                k.lathe([(0.02, 0.0), (0.024, 0.03), (0.034, 0.04), (0.034, 0.085), (0.0, 0.1)], 8 if L0 else 5, 'brass', BRASS, 0.6, 40)
    # the engine: a cylinder on its back at the drum's side, crosshead, rod, crank and pinion
    ex = 1.62
    k.box(ex, 0.6, 1.02, 0.42, 0.16, 0.86, CAST, 'iron', 0.35, ch=0.012)
    with k.at(ex, 0.9, 1.1, rx=math.pi / 2):
        n = (16, 8, 5)[k.lod]
        k.lathe([(0.0, -0.36), (0.2, -0.36), (0.21, -0.34), (0.21, -0.3), (0.17, -0.28), (0.17, 0.28), (0.21, 0.3), (0.21, 0.34), (0.2, 0.36), (0.0, 0.36)] if L0 else [(0.0, -0.36), (0.2, -0.34), (0.2, 0.34), (0.0, 0.36)], n, 'iron', BLACK, 0.5, 40)
        if not L2:
            k.lathe([(0.176, -0.2), (0.182, -0.19), (0.182, -0.15), (0.176, -0.14)], n, 'brass', BRASS, 0.6, 40)
            k.lathe([(0.176, 0.14), (0.182, 0.15), (0.182, 0.19), (0.176, 0.2)], n, 'brass', BRASS, 0.6, 40)
    if not L2:
        k.box(ex, 1.13, 1.1, 0.16, 0.14, 0.46, BLACK, 'iron', 0.45, ch=0.012)
        k.rod((ex, 0.9, 0.78), (ex, 0.9, 0.42), 0.026, None, 8 if L0 else 4, 'steel', 0xB9B4AA, 0.7)
        k.box(ex, 0.9, 0.42, 0.12, 0.13, 0.12, CAST, 'iron', 0.45, ch=0.01)
        k.board((ex, 0.9, 0.42), (ex, 1.06, -0.36), 0.075, 0.04, (1, 0, 0), 0xA8A29A, seg=1, two=True, rough=0, tint=0, mat='iron', gloss=0.6)
        with k.at(ex, 0.92, -0.52, rz=math.pi / 2):
            k.lathe([(0.0, -0.05), (0.24, -0.05), (0.25, -0.03), (0.25, 0.03), (0.24, 0.05), (0.0, 0.05)], 14 if L0 else 7, 'iron', CAST, 0.5, 40)
        # steam from the boiler, and the governor's little brass column
        pts = [(ex, 1.2, 1.1), (ex, 1.62, 1.1), (ex + 0.12, 1.78, 1.02), (ex + 0.72, 1.8, 0.62)]
        k.tube(curve(pts, 3) if L0 else pts, 0.045, None, 8 if L0 else 4, 'iron', 0x7A4A2E, 0.5)
    # the brakeman's place: a tall lever in a quadrant, and a dial that says where the cage is
    k.board((-1.72, 0.52, 0.72), (-1.72, 1.62, 0.98), 0.05, 0.022, (1, 0, 0), BLACK, seg=1, two=True, rough=0, tint=0, mat='iron', gloss=0.5)
    k.rod((-1.72, 1.55, 0.965), (-1.72, 1.78, 1.02), 0.024, 0.027, (10, 6, 4)[k.lod], 'iron', RED, 0.5)
    if not L2:
        k.tube([(-1.69, 0.52 + 0.62 * math.sin(a), 0.72 + 0.62 * math.cos(a)) for a in (0.55, 0.85, 1.15, 1.45, 1.75, 2.05)], 0.016, None, 4, 'iron', CAST, 0.45)
        k.rod((-1.5, 0.52, 1.1), (-1.5, 1.7, 1.1), 0.03, 0.026, 8 if L0 else 4, 'iron', BLACK, 0.45)
        with k.at(-1.5, 1.86, 1.1, rx=math.pi / 2):
            m = 20 if L0 else 9
            k.lathe([(0.0, -0.03), (0.17, -0.03), (0.19, -0.01), (0.19, 0.03), (0.165, 0.045), (0.16, 0.03)], m, 'brass', BRASS, 0.6, 40)
            k.lathe([(0.16, 0.03), (0.0, 0.031)], m, 'iron', 0xE8DCC0, 0.1, 40)
        if L0:
            k.board((-1.5, 1.86, 1.134), (-1.44, 1.97, 1.134), 0.016, 0.003, (0, 0, 1), BLACK, seg=1, rough=0, tint=0, mat='iron', gloss=0.3)


@piece('lift_boiler', seed=35)
def lift_boiler(k):
    """An upright boiler: fire behind its door on the +z side, brass bands, a gauge glass, a stack with a cap."""
    k.dust_h = 0.5
    k.ao = 0.6
    L0, L1, L2 = (k.lod == i for i in range(3))
    n = (24, 12, 7)[k.lod]
    # a brick footing, the ash pit, the shell
    k.lathe([(0.0, 0.0), (0.98, 0.0), (0.98, 0.3), (0.94, 0.34), (0.0, 0.34)], (12, 10, 6)[k.lod], 'stone', 0x8A5442, 0.0, 30)
    prof = [(0.84, 0.34), (0.86, 0.36), (0.86, 0.44), (0.8, 0.47), (0.8, 1.16), (0.815, 1.17), (0.815, 1.25), (0.8, 1.26), (0.8, 2.02), (0.815, 2.03), (0.815, 2.11), (0.8, 2.12), (0.8, 2.56), (0.86, 2.58), (0.86, 2.66), (0.78, 2.7), (0.62, 2.86), (0.4, 2.98), (0.27, 3.02)]
    k.lathe(prof if L0 else [(0.85, 0.34), (0.8, 0.47), (0.8, 2.56), (0.86, 2.62), (0.62, 2.86), (0.27, 3.02)], n, 'iron', BLACK, 0.42, 42)
    stack = [(0.27, 3.0), (0.27, 3.1), (0.2, 3.16), (0.19, 4.0), (0.21, 4.01), (0.21, 4.07), (0.19, 4.08), (0.185, 5.0), (0.25, 5.06), (0.27, 5.16), (0.25, 5.2), (0.2, 5.18), (0.16, 5.0)]
    k.lathe(stack if L0 else [(0.27, 3.0), (0.2, 3.16), (0.185, 5.0), (0.26, 5.14), (0.16, 5.1)], (14, 8, 5)[k.lod], 'iron', shade(BLACK, 0.85), 0.35, 42)
    for y in (0.78, 1.64, 2.4) if not L2 else (1.21, 2.07):
        k.lathe([(0.802, y - 0.032), (0.818, y - 0.028), (0.818, y + 0.028), (0.802, y + 0.032)], n, 'brass', BRASS, 0.62, 40)
    if L0:
        for y in (1.21, 2.07):
            for i in range(28):
                a = i / 28 * math.tau
                bolt(k, (math.sin(a) * 0.815, y, math.cos(a) * 0.815), (math.sin(a), 0, math.cos(a)), 0.017)
    # the fire door: a frame, two leaves ajar, and the fire
    k.box(0, 0.98, 0.79, 0.66, 0.54, 0.12, CAST, 'iron', 0.35, ch=0.014)
    # (the fire shows at its hottest low down, between the leaves)
    fire = k.mesh([(-0.23, 0.81, 0.856), (0.23, 0.81, 0.856), (0.23, 1.0, 0.856), (-0.23, 1.0, 0.856), (0.23, 1.15, 0.856), (-0.23, 1.15, 0.856)], [(0, 1, 2, 3), (3, 2, 4, 5)], 'glass', 0xFFFFFF, 0.0, (0, 1, 0))
    fire.vcol = [(3.6, 1.7, 0.45)] * 2 + [(2.6, 0.95, 0.2)] * 2 + [(1.3, 0.35, 0.07)] * 2
    fire.col = v3(1, 1, 1)
    fire.glow = 1.0
    fire.keep = True
    if not L2:
        for s in (-1, 1):
            with k.at(s * 0.24, 0.98, 0.862, ry=s * 1.0):
                k.box(-s * 0.112, 0, 0.0, 0.225, 0.36, 0.028, BLACK, 'iron', 0.4, ch=0.006)
                if L0:
                    for y in (-0.12, 0.12):
                        k.box(-s * 0.1, y, 0.018, 0.2, 0.035, 0.012, CAST, 'iron', 0.45)
        k.box(0, 0.62, 0.8, 0.5, 0.12, 0.12, shade(BLACK, 0.6), 'iron', 0.2)
        # the gauge glass, the dial, the pipe round to the engine, the valve that lifts
        for s in (-1, 1):
            k.box(0.42, 1.86 + s * 0.21, 0.74, 0.07, 0.07, 0.13, BRASS, 'brass', 0.6, ch=0.01)
        k.rod((0.42, 1.68, 0.8), (0.42, 2.04, 0.8), 0.018, None, 8 if L0 else 4, 'iron', 0xD8E4DA, 0.8)
        with k.at(-0.2, 1.95, 0.8, rx=math.pi / 2):
            m = 18 if L0 else 8
            k.lathe([(0.0, -0.05), (0.14, -0.05), (0.15, 0.0), (0.15, 0.04), (0.125, 0.055), (0.12, 0.04)], m, 'brass', BRASS, 0.62, 40)
            k.lathe([(0.12, 0.04), (0.0, 0.041)], m, 'iron', 0xE8DCC0, 0.1, 40)
        k.rod((0.5, 2.78, 0.0), (0.5, 3.1, 0.0), 0.045, 0.045, 8 if L0 else 4, 'brass', BRASS, 0.62)
        k.board((0.5, 3.1, 0.1), (0.5, 3.06, -0.4), 0.03, 0.016, (0, 1, 0), BLACK, seg=1, two=True, rough=0, tint=0, mat='iron', gloss=0.45)
        with k.at(0.5, 2.98, -0.38):
            k.lathe([(0.0, -0.05), (0.055, -0.04), (0.055, 0.04), (0.0, 0.05)], 8 if L0 else 5, 'iron', CAST, 0.4, 40)
        k.tube(curve([(-0.45, 2.75, 0.2), (-0.62, 3.0, 0.28), (-0.86, 2.94, 0.36), (-0.95, 2.5, 0.42), (-0.95, 1.8, 0.42)], 3) if L0 else [(-0.45, 2.75, 0.2), (-0.86, 2.98, 0.36), (-0.95, 1.8, 0.42)], 0.045, None, 8 if L0 else 4, 'iron', 0x7A4A2E, 0.5)


# --------------------------------------------------------------- the winch in Crowe's cavern (scenes/crowe.jpg, third frame)
# The stand's origin is on the floor, the drum's on its shaft, which lies along x, 1.071 m up. A plain wooden bar
# stands out from a plate on the -x end, 38 mm through and 0.55 m long: whoever works it stands across it with both
# hands on it, and it goes round 11 cm off the shaft. Those are Motion's numbers (chars/acting.ts, sam_winch);
# world/props/winch.ts has them for the game, and its test holds the two together.
CABLE = 0xA0968A
# iron worn bright by use: the winch stands in a cavern, where the lift's black iron is only a hole in the picture
WORN_BLACK = 0x665C58
WORN_CAST = 0x766A64


@piece('winch', seed=41)
def winch(k):
    """The stand: a dressed stone plinth, an iron bed, a cast horse at each end with a cap over the shaft."""
    k.dust_h = 0.35
    BLACK, CAST = WORN_BLACK, WORN_CAST
    L0, L2 = k.lod == 0, k.lod == 2
    # (one shell with no top: a flat top under the bed bakes black to its edges. Its lip goes in under the bed's edge,
    # which is cut off: flush with it, the floor shone through)
    rings = [(0.8, 0.0, 0.53), (0.8, 0.15, 0.53), (0.75, 0.19, 0.48), (0.75, 0.465, 0.48), (0.69, 0.4925, 0.42)]
    if L2:
        rings = [rings[0], (0.77, 0.17, 0.5), rings[4]]
    k.mesh([(0.05 + sx * x, y, sz * z) for x, y, z in rings for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))],
           [(j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i) for j in range(len(rings) - 1) for i in range(4)], 'stone', 0x6E5A54, 0.05)
    with k.at(0, 0.051, 0):
        k.box(0.05, 0.475, 0, 1.46, 0.07, 0.92, BLACK, 'iron', 0.4, ch=0.01)
        for s in (-1, 1):
            x = s * 0.52
            with k.at(x, 0, 0, ry=math.pi / 2):
                # (a prism's outline may have no notch: the foot, and the head on it)
                prism(k, [(-0.36, 0.51), (0.36, 0.51), (0.36, 0.58), (0.17, 0.88), (-0.17, 0.88), (-0.36, 0.58)], 0.11, 'iron', CAST, 0.4, ch=0)
                prism(k, [(-0.17, 0.875), (0.17, 0.875), (0.15, 1.1), (0.09, 1.15), (-0.09, 1.15), (-0.15, 1.1)], 0.11, 'iron', CAST, 0.4)
            if L2:
                continue
            with k.at(x, 1.02, 0, rz=math.pi / 2):
                k.lathe([(0.055, -0.085), (0.1, -0.08), (0.1, 0.08), (0.055, 0.085)], 14 if L0 else 7, 'brass', 0x9A7434, 0.55, 40)
            for q in (-1, 1):
                bolt(k, (x, 0.582, q * 0.29), (0, 1, 0), 0.032)
                bolt(k, (x, 1.152, q * 0.055), (0, 1, 0), 0.016)
                bolt(k, (0.05 + s * 0.6, 0.512, q * 0.36), (0, 1, 0), 0.026)
        if not L2:
            # the pawl that holds the load, on the ratchet's side
            k.board((0.68, 0.62, 0.3), (0.68, 0.84, 0.235), 0.06, 0.035, (1, 0, 0), BLACK, seg=1, two=True, rough=0, tint=0, mat='iron', gloss=0.5)
            k.box(0.66, 0.572, 0.31, 0.1, 0.13, 0.09, CAST, 'iron', 0.4, ch=0.01)


@piece('winch_drum', seed=42)
def winch_drum(k):
    """What turns: wire cable wound between two heavy flanges, a ratchet, a plate with a wooden bar standing out of it."""
    k.ground = False
    k.dust = 0.05
    k.ao = 0.4
    BLACK, CAST = WORN_BLACK, WORN_CAST
    L0, L2 = k.lod == 0, k.lod == 2
    n = (22, 11, 7)[k.lod]
    with k.at(0, 0, 0, rz=math.pi / 2):
        W = 0.33
        if L0:
            prof = []
            for i in range(15):
                y, h = -W + 2 * W * i / 15, 2 * W / 15
                prof += [(0.262, y + h * 0.04), (0.283, y + h * 0.5)]
            prof.append((0.262, W))
            k.lathe(prof, n, 'iron', CABLE, 0.42, 30)
        else:
            k.lathe([(0.274, -W), (0.274, W)], n, 'iron', shade(CABLE, 0.85), 0.35, 60)
        for s in (-1, 1):
            f = [(0.0, 0.0), (0.405, 0.0), (0.42, 0.014), (0.42, 0.056), (0.405, 0.07), (0.34, 0.07), (0.325, 0.052), (0.15, 0.052), (0.13, 0.085), (0.0, 0.085)] if L0 else [(0.0, 0.0), (0.42, 0.01), (0.42, 0.06), (0.0, 0.075)]
            pr = [(r, s * (W + y)) for r, y in f]
            k.lathe(pr if s > 0 else pr[::-1], n, 'iron', BLACK, 0.5, 40)
        # the ratchet, outside the far horse
        k.lathe([(0.0, -0.72), (0.19, -0.72), (0.19, -0.64), (0.0, -0.64)] if L0 else [(0.0, -0.72), (0.2, -0.7), (0.2, -0.65), (0.0, -0.64)], n, 'iron', CAST, 0.5, 40)
    if L0:
        for s in (-1, 1):
            for i in range(8):
                a = i / 8 * math.tau
                bolt(k, (s * (0.33 + 0.07), math.cos(a) * 0.375, math.sin(a) * 0.375), (s, 0, 0), 0.02)
        for i in range(14):
            with k.at(0.68, 0, 0, rx=i / 14 * math.tau):
                k.box(0, 0.2, 0.012, 0.075, 0.045, 0.032, CAST, 'iron', 0.5)
    k.rod((-0.76, 0, 0), (0.76, 0, 0), 0.05, None, (12, 7, 4)[k.lod], 'iron', BLACK, 0.55)
    # the plate on the shaft's end, and the bar standing out of it along -x (lathe's y runs to -x here)
    m = (12, 7, 5)[k.lod]
    with k.at(0, 0, 0, rz=math.pi / 2):
        k.lathe([(0.0, 0.7), (0.168, 0.7), (0.178, 0.71), (0.178, 0.75), (0.168, 0.76), (0.07, 0.775), (0.0, 0.78)] if L0 else [(0.0, 0.7), (0.178, 0.71), (0.178, 0.75), (0.0, 0.76)], n, 'iron', CAST, 0.45, 40)
    with k.at(-0.755, 0.113, 0.018, rz=math.pi / 2):
        k.lathe([(0.0, 0.0), (0.038, 0.0), (0.038, 0.03), (0.024, 0.048)], m, 'iron', BLACK, 0.5, 40)
        k.lathe([(0.0185, 0.044), (0.019, 0.12), (0.0195, 0.3), (0.019, 0.48), (0.0245, 0.53), (0.023, 0.556), (0.0, 0.564)] if L0 else [(0.019, 0.04), (0.0195, 0.3), (0.022, 0.54), (0.0, 0.56)], m, 'wood', GRIPWOOD, 0.3, 40)
    if L0:
        for q in (0.9, 2.2, 3.6, 5.0):
            bolt(k, (-0.76, math.cos(q + 0.6) * 0.125, math.sin(q + 0.6) * 0.125), (-1, 0, 0), 0.016)
