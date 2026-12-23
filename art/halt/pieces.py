# The Halt: what stands on a station platform, and the posts that mark a spot all over the zone.
# No sheet was painted for these: they follow the look of Town's rebuilt Halt, oiled red timber, black iron, brass.
import math

from kit import *
from shapes import *

DECK = 0x8A5030
SILL = 0x6E3A24
WHEELRED = 0x93321F
BLACK = 0x35302E
BRASS = 0xB88234
CANVASBAG = 0xB49A6C
STRAP = 0x5A3220
PLANK = 0.0205  # how far behind its frame a small crate's planks lie, less a hair for the ink


def bands(k, W, H, D, xs, c=BLACK, w=0.045):
    """Flat iron strapped round a crate from front to back, nailed at the front."""
    t = 0.0045
    for x in xs:
        for sz in (-1, 1):
            k.plate((x, H / 2, sz * (D / 2 + 0.001)), (0, 0, sz), (0, 1, 0), H - 0.01, w, t, c, gloss=0.25)
            for q in (0.14, 0.86) if sz > 0 else ():
                k.nail((x, H * q, D / 2 + t + 0.001), (0, 0, 1), 0.0105, h=0.006)
        k.plate((x, H + 0.001, 0), (0, 1, 0), (0, 0, 1), D + t * 2, w, t, c, gloss=0.25)


def irons(k, W, H, D, c=BLACK):
    """An iron shoe on each of the four front and back uprights' feet and heads."""
    if k.lod == 2:
        return
    for sx in (-1, 1):
        for sz in (-1, 1):
            for y in (0.05, H - 0.05):
                k.plate((sx * (W / 2 - 0.052), y, sz * (D / 2 + 0.001)), (0, 0, sz), (1, 0, 0), 0.1, 0.075, 0.0045, c, bolts=1 if sz > 0 else 0, gloss=0.25)
                k.plate((sx * (W / 2 + 0.001), y, sz * (D / 2 - 0.052)), (sx, 0, 0), (0, 0, 1), 0.1, 0.075, 0.0045, c, gloss=0.25)


def trunk(k, W=0.66, H=0.36, D=0.4, c=0x5C3424):
    """A traveller's trunk: a hide lid a little domed, wooden slats, brass corners and a hasp."""
    k.box(0, H * 0.36, 0, W, H * 0.72, D, c, 'leather', 0.15, ch=0.012, tint=0.05)
    n = 6 if k.lod == 0 else 3 if k.lod == 1 else 2
    rows = []
    for sx in (-1, 1):
        rows.append([(sx * W / 2, H * 0.72 + math.sin(i / n * math.pi) * H * 0.28, -math.cos(i / n * math.pi) * D / 2) for i in range(n + 1)])
    k.sheet(rows, 'leather', shade(c, 1.12), 0.15, both=False, limit=60)
    for sx, r_ in ((-1, rows[0]), (1, rows[1])):
        k.mesh(r_, [tuple(reversed(range(n + 1))) if sx < 0 else tuple(range(n + 1))], 'leather', shade(c, 0.9), 0.1)
    if k.lod == 2:
        return
    for x in (-0.2, 0.2):
        k.board((x, 0.0, D / 2 + 0.006), (x, H * 0.7, D / 2 + 0.006), 0.05, 0.014, (0, 0, 1), 0x9A6A3C, seg=1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.box(sx * (W / 2 - 0.02), 0.03, sz * (D / 2 - 0.02), 0.055, 0.06, 0.055, BRASS, 'brass', 0.5, ch=0.008)
    k.box(0, H * 0.68, D / 2 + 0.006, 0.075, 0.09, 0.018, BRASS, 'brass', 0.55, ch=0.005)


# ----------------------------------------------------------------- the baggage cart
@piece('baggage_cart', seed=31)
def baggage_cart(k):
    """A platform truck, its load roped down: three crates ironed and stencilled and somebody's trunk."""
    k.dust, k.dust_h, k.dust_top = 0.4, 0.4, 0.2
    k.rust = 0.45
    R = 0.29
    for z in (-0.742, 0.742):
        for sx in (-1, 1):
            with k.at(sx * 0.5, R, z, ry=0 if sx > 0 else math.pi, rx=k.r(0, 0.7)):
                wheel(k, R, WHEELRED, 8, 0.05, felloe=0.05)
        k.rod((-0.5, R, z), (0.5, R, z), 0.022, None, 6 if k.lod == 0 else 4, c=BLACK)
        k.board((-0.42, 0.45, z), (0.42, 0.45, z), 0.12, 0.13, (0, 1, 0), SILL, seg=1, ch=0.012, two=True)
        if k.lod < 2:
            for sx in (-1, 1):
                k.board((sx * 0.3, R - 0.03, z), (sx * 0.3, 0.42, z), 0.09, 0.05, (0, 0, 1), BLACK, seg=1, mat='iron', gloss=0.3, rough=0)
    # sills, then boards across, a kerb of iron round them
    for sx in (-1, 1):
        k.board((sx * 0.4, 0.55, -1.13), (sx * 0.4, 0.55, 1.13), 0.1, 0.11, (sx, 0, 0), SILL, seg=2, ch=0.012, two=True, endch=True)
    n = 9 if k.lod < 2 else 1
    for i in range(n):
        z = ((i + 0.5) / n - 0.5) * 2.26
        k.board((-0.575, 0.635, z), (0.575, 0.635, z), 2.26 / n - 0.007, 0.052, (0, 1, 0), shade(DECK, 0.9 + 0.2 * (i % 3) / 2), seg=2, ch=0.008, two=k.lod == 0, endch=True, rough=1.3)
        if k.lod == 0:
            for sx in (-1, 1):
                k.nail((sx * 0.4, 0.661, z), (0, 1, 0), 0.0115, h=0.004)
    if k.lod < 2:
        for sx in (-1, 1):
            k.plate((sx * 0.578, 0.635, 0), (sx, 0, 0), (0, 0, 1), 2.25, 0.05, 0.006, BLACK, bolts=4, gloss=0.3)
    # the rack at her tail, and the drawbar stood up at her head
    for sx in (-1, 1):
        k.board((sx * 0.46, 0.5, -1.09), (sx * 0.46, 1.5, -1.12), 0.075, 0.06, (0, 0, 1), SILL, seg=2, ch=0.012, two=True, endch=True)
    for y in (0.98, 1.44) if k.lod < 2 else (1.44,):
        k.board((-0.53, y, -1.105 - (y - 0.5) * 0.03), (0.53, y, -1.105 - (y - 0.5) * 0.03), 0.085, 0.036, (0, 0, 1), DECK, seg=2, ch=0.009, two=True, endch=True)
    if k.lod < 2:
        s = 7 if k.lod == 0 else 4
        k.tube([(0, 0.5, 1.1), (0, 0.56, 1.2), (0, 0.95, 1.24), (0, 1.3, 1.21)], 0.017, None, s, 'iron', BLACK, 0.4)
        k.rod((-0.17, 1.3, 1.21), (0.17, 1.3, 1.21), 0.019, None, s, 'wood', 0x9A7648, 0.2)
    y = 0.662
    # the load
    with k.at(0.0, y, -0.62, ry=0.02):
        crate_box(k, 0.88, 0.5, 0.78, PINE, 2 if k.lod else 3, brace=False)
        irons(k, 0.88, 0.5, 0.78)
        k.print_('st-rail', (0, 0.25, -(0.39 - PLANK)), (0, 0, -1), w=0.5)
        for sx in (-1, 1):
            k.print_('st-rail', (sx * (0.44 - PLANK), 0.25, 0), (sx, 0, 0), w=0.5)
    with k.at(-0.02, y, 0.32, ry=-0.03):
        crate_box(k, 0.9, 0.56, 0.72, 0xA9794A, 2 if k.lod else 3, brace=False)
        irons(k, 0.9, 0.56, 0.72)
        for sx in (-1, 1):
            k.print_('st-fragile', (sx * (0.45 - PLANK), 0.305, 0), (sx, 0, 0), w=0.33)
        k.print_('st-mercy', (0, 0.28, 0.36 - PLANK), w=0.34)
    with k.at(0.06, y + 0.501, -0.6, ry=0.16):
        crate_box(k, 0.68, 0.32, 0.46, RAW, 2, brace=False)
        if k.lod < 2:
            bands(k, 0.68, 0.32, 0.46, (-0.17, 0.17))
        for sx in (-1, 1):
            k.print_('st-peaches', (sx * (0.34 - PLANK), 0.16, 0), (sx, 0, 0), w=0.24)
    with k.at(-0.04, y + 0.561, 0.32, ry=1.5):
        trunk(k)
    with k.at(0.12, y, 0.93, ry=0.3):
        sack_flat(k, 0.62, 0.32, 0.18)
    if k.lod == 0:
        # one line over the lot, hauled down to the kerb each side
        k.ropeline([(-0.59, 0.63, -0.56), (-0.456, 1.172, -0.57), (-0.3, 1.492, -0.6), (0.06, 1.494, -0.6), (0.42, 1.492, -0.6), (0.462, 1.172, -0.59), (0.59, 0.63, -0.58)], 0.0095)


# ----------------------------------------------------------------- the mail
@piece('mail_crane', seed=33)
def mail_crane(k):
    """The post a running train takes its mail from: an arm, a hook, and the bag of canvas strapped in leather."""
    k.dust, k.dust_h, k.dust_top = 0.4, 0.45, 0.15
    k.rust = 0.45
    k.board((0, -0.02, 0), (0, 2.74, 0), 0.15, 0.15, (0, 0, 1), SILL, seg=4, ch=0.018, two=True, rough=1.4, endch=True)
    k.box(0, 0.16, 0, 0.21, 0.32, 0.21, BLACK, 'iron', 0.25, ch=0.012)
    k.board((-0.2, 2.6, 0), (1.14, 2.6, 0), 0.13, 0.12, (0, 0, 1), SILL, seg=3, ch=0.014, two=True, endch=True)
    k.board((0.03, 1.95, 0), (0.6, 2.55, 0), 0.085, 0.075, (0, 0, 1), DECK, seg=1, ch=0.01, two=True)
    k.lathe([(0.12, 2.735), (0.12, 2.76), (0.05, 2.84), (0.0, 2.85)], 6 if k.lod else 8, 'brass', BRASS, 0.5, 40)
    if k.lod < 2:
        for y in (0.42, 2.07):
            k.box(0, y, 0, 0.166, 0.055, 0.166, BLACK, 'iron', 0.3, ch=0.005)
        for sz in (-1, 1):
            k.plate((0.0, 2.6, sz * 0.077), (0, 0, sz), (1, 0, 0), 0.32, 0.07, 0.007, BLACK, bolts=3, gloss=0.3)
    # the hook, and the ring at the bag's neck
    bx = 0.95
    s = 6 if k.lod == 0 else 4
    k.rod((bx, 2.36, 0), (bx, 2.55, 0), 0.014, None, s, c=BLACK)
    if k.lod < 2:
        m = 10 if k.lod == 0 else 6
        k.tube([(bx + math.cos(i / m * math.tau) * 0.055, 2.31 + math.sin(i / m * math.tau) * 0.055, 0) for i in range(m)], 0.0095, None, 5 if k.lod == 0 else 3, 'iron', BRASS, 0.5, closed=True)
    # the bag: full at the foot, its neck gathered and turned over
    ys = (1.3, 1.315, 1.37, 1.5, 1.66, 1.84, 2.0, 2.1, 2.16, 2.21, 2.265) if k.lod == 0 else (1.3, 1.36, 1.6, 1.95, 2.13, 2.26) if k.lod == 1 else (1.3, 1.5, 2.13, 2.26)
    full = lambda y: float(np.interp(y, (1.3, 1.315, 1.4, 1.55, 1.8, 2.0, 2.1, 2.16, 2.21, 2.265), (0.17, 0.215, 0.262, 0.268, 0.238, 0.175, 0.105, 0.066, 0.092, 0.125)))
    m = 16 if k.lod == 0 else 8 if k.lod == 1 else 5
    c = col(CANVASBAG)
    rows = []
    cols = []
    for y in ys:
        r_ = full(y)
        gather = max(0.0, (y - 1.9) / 0.3) if k.lod == 0 else 0
        row = []
        for i in range(m):
            a = -i / m * math.tau
            q = r_ * (1 + 0.1 * gather * (1 if i % 2 else -1) + (0.025 * math.sin(3 * a + y * 7) if k.lod == 0 else 0))
            row.append((bx + math.cos(a) * q, y + (0.012 * math.sin(2 * a + 1) if 1.3 < y < 1.5 else 0), math.sin(a) * q * 0.74))
        rows.append(row)
    p = k.sheet(rows, 'cloth', CANVASBAG, closed=True, both=False, limit=70)
    p.f.append((tuple(reversed(range(m))), False, (0.7,) * m, None))
    p.f.append((tuple((len(rows) - 1) * m + i for i in range(m)), False, (0.35,) * m, None))
    if k.lod == 2:
        return

    def belt(y, w, grow=1.03):
        pts = []
        for yy in (y - w / 2, y + w / 2):
            r_ = full(yy) * grow
            pts.append([(bx + math.cos(-i / m * math.tau) * r_, yy, math.sin(-i / m * math.tau) * r_ * 0.74) for i in range(m)])
        k.sheet(pts, 'leather', STRAP, 0.2, closed=True, both=False, limit=70)

    belt(2.155, 0.05, 1.16)
    belt(1.86, 0.045)
    belt(1.5, 0.045)
    # two straps down the face of it and a buckle to each
    for sz in (-1, 1):
        for x in (-0.09, 0.09):
            pts = [(1.33, 1.05), (1.5, 1.045), (1.7, 1.045), (1.86, 1.045), (2.02, 1.05)] if k.lod == 0 else [(1.34, 1.05), (1.6, 1.05), (2.0, 1.05)]
            rows = []
            for e in (-1, 1):
                line = []
                for y, g in pts:
                    r_ = full(y) * g
                    u = min(0.95, abs(x + e * 0.019) / r_)
                    line.append((bx + x + e * 0.019, y, sz * r_ * 0.74 * math.sqrt(1 - u * u) + sz * 0.004))
                rows.append(line)
            k.sheet(rows if sz < 0 else rows[::-1], 'leather', shade(STRAP, 1.1), 0.2, both=False, limit=60)
            if k.lod == 0:
                r_ = full(1.68) * 1.05
                z = sz * (r_ * 0.74 * math.sqrt(1 - (x / r_) ** 2) + 0.009)
                k.box(bx + x, 1.68, z, 0.056, 0.05, 0.009, BRASS, 'brass', 0.55, ch=0.004)
                k.box(bx + x, 1.68, z + sz * 0.003, 0.03, 0.026, 0.009, STRAP, 'leather', 0.1)


# ----------------------------------------------------------------- a marked spot
@piece('marker_post', seed=35)
def marker_post(k):
    """A stout post shod in iron with a shelf at its head for a lantern to stand on (its glass at 1.44 m), and
    a brass plate on its face."""
    k.dust, k.dust_h, k.dust_top = 0.55, 0.45, 0.15
    k.rust = 0.5
    H = 1.17
    k.board((0, -0.12, 0), (0, H, 0), 0.13, 0.13, (0, 0, 1), 0x7A4A30, seg=3, ch=0.017, two=True, rough=1.1, endch=True)
    k.box(0, H + 0.022, 0, 0.27, 0.036, 0.27, 0x8A5636, 'wood', ch=0.008, axis=(1, 0, 0))
    if k.lod < 2:
        k.box(0, 0.12, 0, 0.152, 0.1, 0.152, BLACK, 'iron', 0.3, ch=0.006)
        k.box(0, H - 0.12, 0, 0.15, 0.045, 0.15, BLACK, 'iron', 0.3, ch=0.005)
        # knees under the shelf, and a lip to keep the lantern from walking off it
        for a in (0, math.pi / 2, math.pi, -math.pi / 2):
            with k.at(0, 0, 0, ry=a):
                k.tube([(0, H - 0.1, 0.068), (0, H - 0.06, 0.1), (0, H + 0.004, 0.122)], 0.0085, None, 5 if k.lod == 0 else 3, 'iron', BLACK, 0.4)
                k.board((-0.13, H + 0.05, 0.127), (0.13, H + 0.05, 0.127), 0.03, 0.012, (0, 0, 1), BLACK, seg=1, mat='iron', gloss=0.35, two=True, rough=0)
    # the plate, and a star cut in relief on it
    k.plate((0, 0.86, 0.067), (0, 0, 1), (0, 1, 0), 0.22, 0.105, 0.007, BRASS, bolts=2, gloss=0.55)
    if k.lod < 2:
        star(k, (0, 0.86, 0.076), 0.034)


def star(k, at, r, c=0xE0B050):
    """Five points, raised in the middle, facing +z."""
    x, y, z = at
    p = k.part('brass', c, 0.6, None, 10)
    k.put(p, [(x + math.sin(i / 10 * math.tau) * r * (1 if i % 2 == 0 else 0.42), y + math.cos(i / 10 * math.tau) * r * (1 if i % 2 == 0 else 0.42), z) for i in range(10)] + [(x, y, z + r * 0.28)])
    for i in range(10):
        p.f.append((((i + 1) % 10, i, 10), False, None, None))


@piece('marker_shoe', seed=36)
def marker_shoe(k):
    """A brass horseshoe on a round of oak, seen from both sides: hung over a hitching rail where a rider may
    travel from. About the origin; the rail it hangs on runs 16.5 cm over it and 7 cm behind (+z)."""
    k.ground = False
    k.dust = 0.0
    k.dust_top = 0.1
    n = (18, 10, 7)[k.lod]
    with k.at(0, 0, 0, rx=math.pi / 2):
        k.lathe([(0.0, -0.016), (0.142, -0.016), (0.15, -0.009), (0.15, 0.009), (0.142, 0.016), (0.0, 0.016)] if k.lod == 0 else [(0.0, -0.016), (0.15, -0.012), (0.15, 0.012), (0.0, 0.016)], n, 'wood', 0x5E3824, 0.1, 40, axis=(1, 0, 0))
    m = (12, 7, 5)[k.lod]
    for sz in (-1, 1):
        a = [(-0.8 + 1.6 * i / m) * math.pi * 0.98 - math.pi / 2 for i in range(m + 1)]
        path = lambda r: [(math.cos(q) * r * 0.92, math.sin(q) * r * 1.06 + 0.004, 0.0) for q in a]
        inn, out = path(0.062), path(0.112)
        z0, z1 = sz * 0.0165, sz * 0.031
        rows = [[(x, y, z0) for x, y, _ in out], [(x, y, z1) for x, y, _ in out], [(x, y, z1) for x, y, _ in inn], [(x, y, z0) for x, y, _ in inn]]
        k.sheet(rows if sz > 0 else rows[::-1], 'brass', 0xD09A3C, 0.6, both=False, limit=30)
        if k.lod == 0:
            for i in (2, 4, 8, 10):
                q = a[i]
                k.nail((math.cos(q) * 0.087 * 0.92, math.sin(q) * 0.087 * 1.06 + 0.004, z1), (0, 0, sz), 0.0065, h=0.003)
    if k.lod < 2:
        for x in (-0.085, 0.085):
            k.tube([(x, 0.115, 0), (x, 0.195, 0.0), (x, 0.23, 0.035), (x, 0.23, 0.095), (x, 0.175, 0.135)], 0.006, None, 4 if k.lod == 0 else 3, 'iron', BLACK, 0.4)
