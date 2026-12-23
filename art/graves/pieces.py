"""Mission Butte and Boot Hill, after docs/v3/art/packs/d19-mission.jpg.
The church's broken walls and window follow the actual cuts in mission-top.ts.
Keep the belfry, headstock and bell together: the skyline survives all three levels.
"""
from math import cos, sin, pi, sqrt, tau

from kit import BRASS, DARK, IRON, OAK, RAW, RUST, SILVERED, col, piece, v3
from shapes import prism, stone

LIME = 0xEFCA98
ASHLAR = 0xC0936B
CLAY = 0xAB5030
TILE = 0xAF4427
CUT = 0xD1B08E
SHALE = 0x966346
WALNUT = 0x6E3822
BLACK = 0x322529
GILT = 0xEBB750


def pier(k, x, z, y, w, h, d, c, ch=0):
    k.box(x, y + h / 2, z, w, h, d, c, 'stone', ch=ch)


def scallop(k, x, y, z, side, rows):
    """Exposed courses run alternately long and short into the limewash."""
    w = k.r(.58, .96)
    for j in range(rows):
        a = x
        b = x - side * w
        m = x - side * (.24 if j % 2 else .43)
        for l, r in ((a, m), (m, b)) if (m - b) * side > .1 else ((a, b),):
            u, v = min(l, r), max(l, r)
            top = y + .21
            pts = [(u, y, z), (v, y, z), (v, top - (.07 if j == rows - 1 else 0), z), (u, top, z)]
            k.mesh(pts, [(0, 1, 2, 3)], 'stone', k.tint(CLAY, .21))
            if not k.lod:
                k.mesh([(u, y, z + .004), (v, y, z + .004), (v, y + .019, z + .004),
                        (u + .016, y + .019, z + .004), (u, top, z + .004)], [(0, 1, 2, 3), (0, 3, 4)], 'stone', 0x753427)
        y += .21
        w *= k.r(.62, .97)


def vault(k, r, h, z, t, n):
    """Two spandrels and a dark soffit in a single strip. The spring is y=0."""
    pts, faces, cols = [], [], []
    for i in range(n + 1):
        a = i * pi / n
        x, y = r * cos(a), r * sin(a)
        pts.extend([(x, y, z + t), (x, h, z + t), (x, y, z - t), (x, h, z - t)])
        if i:
            j = i * 4
            faces.extend([(j, j - 4, j - 3, j + 1), (j + 2, j + 3, j - 1, j - 2), (j, j + 2, j - 2, j - 4)])
            cols.extend([LIME, ASHLAR, 0xA97650])
    k.mesh(pts, faces, 'stone', LIME, limit=28, cols=[col(c) for c in cols])
    if k.lod:
        return
    for i in range(n):
        a, b = (i + .014) * pi / n, (i + .986) * pi / n
        R = r + (.26 if i == n // 2 else .205)
        # The cut face and reveal are enough. The other four sides are
        # hidden in the spandrel even from directly below the spring.
        ring = [(l * cos(v), l * sin(v), z + t + .031) for v, l in ((a, r), (a, R), (b, R), (b, r))]
        edge = [(r * cos(v), r * sin(v), z + t) for v in (a, b)]
        k.mesh(ring + edge, [(0, 1, 2, 3), (0, 3, 5, 4)], 'stone', k.tint(0xE6BB85, .1))


def bell(k):
    """The mouth is hollow. From the nave it is the inside one sees."""
    near = k.lod == 0
    k.box(0, 3.36, 0, 4.68, .43, .51, DARK, 'wood', ch=.035)
    if k.lod < 2:
        for s in (-1, 1):
            k.box(s * 1.98, 3.36, 0, .25, .62, .63, BLACK, 'iron', .38)
        k.box(0, 3.08, 0, .58, .27, .31, BLACK, 'iron', .3)
        if near:
            for x in (-.43, 0, .43):
                k.rod((x, 3.36, -.32), (x, 3.36, .32), .1, sides=8, c=IRON)
                k.rod((x, 3.36, .3), (x, 3.36, .345), .05, sides=6, c=BRASS)
    n = (14, 9, 6)[k.lod]
    profile = [(1.12, 1.14), (.76, 1.73), (.54, 2.83), (.27, 3.18)]
    if near:
        profile = [(1.12, 1.14), (1.13, 1.2), (1.09, 1.23), (1, 1.43), (.97, 1.47),
                   (.91, 1.5), (.76, 1.73), (.6, 2.47), (.6, 2.53), (.55, 2.56), (.49, 2.82), (.29, 2.98)]
    k.lathe(profile, n, 'brass', 0xB97A32, .62, 68, cap1=True,
            cols=[GILT if i in (0, 4, 7) else 0xB97830 for i in range(len(profile) - 1)] if near else None)
    if k.lod < 2:
        k.lathe([(.14, 2.8), (.59, 1.75), (.98, 1.14), (1.12, 1.14)], n, 'brass', 0x4B281C, .18)
        k.lathe([(0, .55), (.16, .63), (.13, .86), (.066, .96), (.066, 2.84)], 8 if near else 5, 'iron', DARK, .3, 78)
    else:
        k.rod((0, .58, 0), (0, 1.4, 0), .15, .08, 4, c=DARK, ends=1)


@piece('belfry', seed=197)
def belfry(k):
    k.dust = 0
    for i in range(4):
        with k.at(ry=pi / 2 * i):
            pier(k, 2.25, 2.25, 0, 1, 4.72, 1, LIME)
            with k.at(y=2.34):
                vault(k, 1.75, 2.38, 2.25, .5, (9, 6, 4)[k.lod])
            if k.lod < 2:
                pier(k, 2.25, 2.25, 0, 1.21, .46, 1.21, ASHLAR)
                pier(k, 2.25, 2.25, 2.14, 1.26, .22, 1.26, CUT)
                for s in (-1, 1):
                    scallop(k, 2.75 * s, .46, 2.766, s, (3 + i % 2) if not k.lod else 2)
                if not k.lod:
                    pier(k, 2.25, 2.25, 2.03, 1.11, .115, 1.11, ASHLAR)
                    pier(k, 2.25, 2.25, .43, 1.12, .17, 1.12, CUT)
                    with k.at(y=4.51, rz=pi):
                        scallop(k, 2.75, 0, 2.769, 1, 4)
    pier(k, 0, 0, 4.69, 6, .31, 6, CUT, .04)
    if k.lod < 2:
        pier(k, 0, 0, 4.51, 5.76, .19, 5.76, ASHLAR)
    roof = [(2.68, 4.99), (1.78, 6.39), (.27, 7.62)]
    if not k.lod:
        roof = [(2.68, 4.99), (2.49, 5.49), (1.78, 6.39), (.94, 7.18), (.27, 7.62)]
    k.lathe(roof, (16, 12, 8)[k.lod], 'stone', TILE, limit=15, cap1=True, phase=.5)
    k.box(0, 8.82, 0, .17, 2.56, .17, BLACK, 'iron', .35)
    k.box(0, 9.38, 0, 1.23, .16, .17, BLACK, 'iron', .35)
    if k.lod < 2:
        k.lathe([(.32, 7.55), (.25, 7.79), (.09, 7.91)], 8, 'brass', BRASS, .45)
        for x, y in ((-.61, 9.38), (.61, 9.38), (0, 10)):
            with k.at(x, y, 0, rz=pi / 4):
                k.box(0, 0, 0, .22, .22, .21, BLACK, 'iron', .35)
    bell(k)


@piece('cloister_arch', seed=551)
def cloister_arch(k):
    # The game already has the two shared columns under each span.
    k.dust = 0
    vault(k, 1.375, 2.36, 0, .3, (13, 8, 5)[k.lod])
    pier(k, 0, 0, 2.22, 3.54, .16, .71, ASHLAR, .02)
    for s in (-1, 1):
        pier(k, s * 1.55, 0, 0, .35, 2.23, .6, LIME)
    if k.lod < 2:
        scallop(k, -1.719, 1.52, .31, -1, 3)


@piece('nave_door', seed=104)
def door(k):
    # A round-headed leaf with a ring pull and two spear-ended strap hinges.
    k.dust = .5
    n = (6, 4, 2)[k.lod]
    top = lambda x: 2.48 + sqrt(max(0, .62 ** 2 - x ** 2))
    for i in range(n):
        a, b = (i / n - .5) * 1.24 + .003, ((i + 1) / n - .5) * 1.24 - .003
        mid = (a + b) / 2
        prism(k, [(a, 0), (b, 0), (b, top(b)), (mid, top(mid)), (a, top(a))], .1,
              'wood', k.tint(WALNUT, .16), 0, 0, axis=(0, 1, 0))
    for y in (.61, 2.23):
        prism(k, [(-.62, y - .066), (.32, y - .066), (.46, y), (.32, y + .066), (-.62, y + .066)],
              .032, 'iron', BLACK, .4, 0, .063)
        if not k.lod:
            for i in range(6):
                k.nail((-.54 + i * .161, y, .079), (0, 0, 1), .018, .085, WALNUT)
    if k.lod < 2:
        k.box(.41, 1.41, .072, .16, .18, .055, IRON, 'iron', .46)
        k.tube([(.41 + .101 * cos(tau * i / 10), 1.32 + .107 * sin(tau * i / 10), .112) for i in range(10)],
               .018, sides=5 if not k.lod else 3, mat='brass', c=BRASS, gloss=.4, closed=True)


@piece('pew', seed=962)
def pew(k):
    k.dust = .34
    k.box(0, .43, 0, 2.38, .08, .46, OAK, 'wood', ch=.013)
    n = (11, 4, 1)[k.lod]
    for i in range(n):
        k.box(2.3 * ((i + .5) / n - .5), .76, -.2, 2.3 / n - .005, .62, .067,
              k.tint(WALNUT, .23), 'wood', axis=(0, 1, 0))
    k.box(0, 1.081, -.2, 2.4, .082, .109, OAK, 'wood', ch=.016)
    for s in (-1, 1):
        with k.at(1.186 * s, 0, 0, ry=pi / 2):
            if k.lod == 2:
                k.box(0, .382, 0, .53, .764, .126, WALNUT, 'wood')
                k.box(.2, .94, 0, .12, .38, .126, WALNUT, 'wood')
                continue
            k.box(0, .051, 0, .59, .102, .15, DARK, 'wood', ch=.014)
            prism(k, [(-.27, .092), (.26, .092), (.26, .755), (-.198, .755), (-.266, .691)], .122, 'wood', WALNUT, .1, .014, axis=(0, 1, 0))
            prism(k, [(-.09, .744), (.26, .744), (.26, 1.1), (.226, 1.15), (.12, 1.135), (.062, .924)],
                  .122, 'wood', WALNUT, .1, .011, axis=(0, 1, 0))
            if not k.lod:
                k.tube([(-.258, .682, 0), (-.21, .756, 0), (-.09, .762, 0), (.048, .873, 0), (.115, 1.105, 0), (.175, 1.139, 0), (.26, 1.11, 0)],
                       .029, sides=6, mat='wood', c=RAW)
                for x in (-.18, .18):
                    k.nail((x, .43, s * .061), (0, 0, s), .011, .06, WALNUT)


@piece('high_altar', seed=121)
def altar(k):
    k.dust = .23
    pier(k, 0, 0, 0, 2.93, .21, 1.1, ASHLAR, .028)
    pier(k, 0, 0, .2, 2.63, .68, .86, ASHLAR)
    if k.lod < 2:
        for x in (-1.19, 1.19):
            pier(k, x, 0, .21, .41, .66, 1, CUT, .038)
            pier(k, x, 0, .77, .48, .115, 1.05, ASHLAR)
    pier(k, 0, 0, .86, 3.1, .205, 1.16, LIME, .034)
    # A silk frontal, frayed into individual tassels along the gold hem.
    n = (20, 7, 2)[k.lod]
    rows = []
    red = 0x941F2A
    for y, z, f in ((.28, .665, 1), (.35, .65, .95), (1.064, .602, .27), (1.081, .53, .16), (1.081, -.57, 0)):
        rows.append([(1.32 * (i / n - .5), y + f * .016 * sin(i * 5), z + f * (.028 * cos(i * 2.26) + .015 * sin(i * 1.21))) for i in range(n + 1)])
    k.sheet(rows, c=red, both=False, cols=[[c] * n for c in [BRASS, red, red, red]], limit=48)
    if k.lod == 2:
        return
    if not k.lod:
        for x, y, z in rows[0]:
            k.mesh([(x - .021, y + .01, z), (x, y - k.r(.04, .075), z + .005), (x + .021, y + .01, z)], [(0, 1, 2)], 'cloth', GILT)
    with k.at(-.12, 1.086, .171, ry=-.18):
        k.box(0, .046, 0, .441, .068, .305, 0xD5AE7A, 'cloth')
        for y in (.008, .086):
            k.box(0, y, 0, .47, .016, .33, 0x613226, 'leather')
        k.box(-.226, .047, 0, .022, .074, .32, DARK, 'leather')
        if not k.lod:
            for x in (-.173, .173):
                k.box(x, .096, 0, .008, .004, .274, BRASS, 'brass', .4)
            for z in (-.135, .135):
                k.box(0, .096, z, .35, .004, .008, BRASS, 'brass', .4)


@piece('praying_saint', seed=34)
def saint(k):
    """A limestone figure. Deep folds run back from the hands into the sleeves."""
    k.dust = 0
    n = (12, 6, 5)[k.lod]
    pier(k, 0, 0, 0, .51, .118, .41, ASHLAR, .016)
    with k.at(s=(1, 1, .73)):
        k.lathe([(.22, .11), (.15, .66), (.204, .9), (.115, 1.02)], n, 'stone', CUT, cap1=True)
    with k.at(0, 0, -.018, rx=.055):
        k.lathe([(.186, .89), (.142, 1.147), (.09, 1.26), (0, 1.29)], n, 'stone', LIME, cap0=True)
    if k.lod == 2:
        return
    with k.at(0, 0, .09, rx=.039, s=(.84, 1, .8)):
        k.lathe([(.046, .987), (.107, 1.074), (.106, 1.177), (.041, 1.22)], n, 'stone', 0xC19776, cap1=True)
    for s in (-1, 1):
        k.rod((.145 * s, .876, 0), (.187 * s, .663, .086), .081, .079, 6, 'stone', CUT, 0)
        k.rod((.18 * s, .662, .09), (.047 * s, .806, .191), .094, .063, 6, 'stone', LIME, 0)
        k.rod((.04 * s, .795, .19), (.017 * s, .94, .223), .034, .018, 5, 'stone', ASHLAR, 0)
        if not k.lod:
            k.tube([(.173 * s, .87, .104), (.118 * s, 1.11, .16), (.073 * s, 1.218, .16), (0, 1.259, .141)],
                   .029, sides=6, mat='stone', c=LIME)
            for j in range(3):
                a = (.21 + j * .48) * s
                k.rod((.188 * sin(a), .113, .146 * cos(a)), (.101 * sin(a), .728, .125 * cos(a)), .033, .015, 5, 'stone', LIME, 0)
            k.rod((.024 * s, 1.135, .21), (.076 * s, 1.127, .194), .008, .004, 4, 'stone', SHALE, 0)
    if not k.lod:
        k.rod((0, 1.067, .229), (0, 1.14, .2), .018, .008, 5, 'stone', CUT, 0)


@piece('votive', seed=222)
def votive(k):
    k.dust = 0
    n = (10, 6, 4)[k.lod]
    profile = [(.064, 0), (.021, .04), (.084, .062)]
    if not k.lod:
        profile = [(.063, 0), (.065, .012), (.034, .022), (.021, .044), (.069, .05), (.084, .062), (.078, .069), (.038, .057)]
    if k.lod != 2:
        k.lathe(profile, n, 'brass', BRASS, .58, cap0=True, cap1=True)
    k.lathe([(.04, .05 if k.lod < 2 else 0), (.038, .271), (0, .263)], n, 'cloth', 0xFFE2A3, .2)
    if not k.lod:
        for a in (.83, 1.4, 3.8, 5.9):
            k.rod((.038 * cos(a), .27, .038 * sin(a)), (.04 * cos(a), k.r(.14, .23), .04 * sin(a)), .007, .004, 5, 'cloth', LIME, 0)
    flame = k.lathe([(0, .268), (.021, .301), (0, .368)], n, 'glass', 0xFFFFFF)
    flame.glow = 1
    flame.vcol = [v3(4.2, 1.5, .24)] * n + [v3(12, 7, 2.3)] * n + [v3(5, 2, .35)] * n



# The little heaps behind Boot Hill's markers run along +z, as in boothill.ts.
# The plain far silhouettes repeat hundreds of times over the whole hill.
def mound(k, h):
    k.mesh([(-.43, -.05, .18), (.43, -.05, .18), (.43, -.05, 2), (-.43, -.05, 2),
            (-.035, h, .53), (.06, h * .84, 1.65)],
           [(0, 4, 1), (2, 5, 3), (1, 4, 5, 2), (3, 5, 4, 0)], 'stone', 0x936044, limit=22)


def chips(k, n):
    if k.lod:
        return
    for i in range(n):
        a = tau * i / n
        with k.at(.31 * cos(a), -.022, .17 * sin(a), ry=a, s=(1, 1, .75)):
            k.lathe([(.105, 0), (.083, .069), (0, k.r(.091, .155))], 5, 'stone', k.tint(SHALE), limit=81)


@piece('grave_cross', seed=18)
def cross(k):
    mound(k, .19)
    k.box(0, .635, 0, .136, 1.57, .065, RAW, 'wood', ch=.007)
    with k.at(y=1.015, z=.056, rz=.051):
        k.box(0, 0, 0, .79, .133, .052, OAK, 'wood', ch=.006)
        if not k.lod:
            for s in (-1, 1):
                k.nail((.034 * s, .028 * s, .026), (0, 0, 1), .012, .053, OAK)
                k.split((.394 * s, -.025 * s, .026), (-s, 0, 0), (0, 0, 1), .11, .011, OAK)
    chips(k, 5)


def head(k, wood):
    mound(k, .15 if wood else .126)
    if not wood:
        pier(k, 0, 0, -.08, .71, .235, .29, ASHLAR, .023)
    w, h = .29, .984 if wood else .943
    steps = (9, 6, 3)[k.lod]
    crown = [(w * cos(i * pi / steps), h - .184 + .184 * sin(i * pi / steps)) for i in range(steps + 1)]
    if wood and k.lod < 2:
        for i in range(3):
            a = i * 2 * w / 3 - w + .003
            b = a + 2 * w / 3 - .006
            rounded = lambda x: h - .184 + .184 * sqrt(1 - (x / w) ** 2)
            shape = [(a, -.09), (b, -.09), (b, rounded(b)), ((a + b) / 2, rounded((a + b) / 2)), (a, rounded(a))]
            prism(k, shape, .064, 'wood', [OAK, RAW, 0x966744][i], 0, .006, axis=(0, 1, 0))
            for y in (.18, .694):
                k.nail(((a + b) / 2, y, .032), (0, 0, 1), .008, .054, OAK)
        for y in (.18, .694):
            k.box(0, y, -.052, .565, .078, .04, DARK, 'wood')
    else:
        y = -.09 if wood else .135
        prism(k, [(-w, y), (w, y)] + crown, .064 if wood else .154,
              'wood' if wood else 'stone', RAW if wood else CUT, 0, .015, axis=(0, 1, 0))
    chips(k, 4)
    if not wood and not k.lod:
        for x, y, w, h in ((0, .68, .03, .263), (0, .727, .155, .03)):
            k.mesh([(x+u*w/2, y+v*h/2, .081) for u,v in ((-1,-1), (1,-1), (1,1), (-1,1))],
                   [(0,1,2,3)], 'stone', SHALE).decal = True


@piece('grave_board', seed=31)
def board(k):
    head(k, True)


@piece('grave_stone', seed=32)
def tablet(k):
    head(k, False)


@piece('grave_iron', seed=292)
def iron_cross(k):
    pier(k, 0, 0, 0, .65, .137, .452, ASHLAR, .02)
    pier(k, 0, 0, .13, .474, .114, .324, CUT, .016)
    k.box(0, .686, 0, .064, .91, .064, BLACK, 'iron', .42)
    # The boss and the two collars enclose every sample the kit uses
    # to discard hidden faces. Both arms of this long bar are visible.
    k.box(0, .846, 0, .634, .064, .06, BLACK, 'iron', .42).keep = True
    if k.lod == 2:
        return
    for x, y, a in ((0, 1.1, 0), (-.273, .846, pi / 2), (.273, .846, -pi / 2)):
        with k.at(x, y, 0, rz=a):
            k.box(0, -.024, 0, .12, .032, .096, IRON, 'iron', .4)
            k.lathe([(.024, 0), (.062, .05), (0, .135)], 5, 'iron', IRON, .48)
    k.rod((0, .846, -.052), (0, .846, .052), .075, sides=8, c=IRON)
    if not k.lod:
        k.rod((0, .846, .052), (0, .846, .066), .038, sides=8, c=BRASS)
        k.lathe([(.108, .239), (.097, .29), (.04, .336)], 8, 'iron', BLACK, .4)


@piece('obelisk', seed=41)
def obelisk(k):
    pier(k, 0, 0, 0, 1.1, .4, 1.1, ASHLAR, .039)
    pier(k, 0, 0, .395, .8, .455, .8, CUT, .027)
    sq = lambda w: w / sqrt(2)
    k.lathe([(sq(.6), .846), (sq(.36), 2.93), (0, 3.23)], 4, 'stone', CUT, .06, limit=25, phase=.5)
    if k.lod < 2:
        pier(k, 0, 0, .77, .86, .11, .86, LIME, .018)
        k.box(0, .593, .406, .49, .255, .02, 0x8A6655, 'stone')
        if not k.lod:
            for x in (-.203, .203):
                for y in (.504, .682):
                    k.nail((x, y, .416), (0, 0, 1), .014)


@piece('cairn', seed=903)
def cairn(k):
    # The road's short cross still stands behind the pile.
    k.box(0, .58, 0, .12, 1.44, .061, SILVERED, 'wood')
    k.box(0, .935, .053, .7, .118, .052, RAW, 'wood')
    if k.lod == 2:
        with k.at(0, 0, .62, s=(1, 1, 1.55)):
            k.lathe([(.52, -.09), (.37, .28), (.17, .55), (0, .66)], 5, 'stone', SHALE, limit=22)
        return
    for j, n in enumerate((5, 3, 2, 1)):
        for i in range(n):
            a = tau * i / n + .53 * j
            r = (.355, .24, .147, 0)[j]
            stone(k, r * cos(a), -.063 + .175 * j, .619 + r * sin(a), .403 - j * .04, .243 - .016 * j,
                  .409 - j * .053, SHALE, ry=a, full=not k.lod)
    if not k.lod:
        for i in range(3):
            stone(k, k.r(-.29, .29), -.055, 1.16 + i * .258, .368, k.r(.16, .28), .315, SHALE, ry=i, full=True)


@piece('grave_rail', seed=122)
def rail(k):
    """A bay eight pales wide. Corner and hinge posts belong to the enclosure."""
    for y in (.18, .924):
        k.box(0, y, .011, 2.16, .055, .041, IRON, 'iron', .37)
    n = 8 if k.lod < 2 else 6
    for i in range(n):
        x = 2.16 * ((i + .5) / n - .5)
        k.rod((x, 0, -.022), (x, 1.124, -.022), .024, sides=4, mat='iron', c=BLACK, gloss=.43, ends=0, limit=97)
        if k.lod < 2:
            with k.at(x, 1.075, -.022):
                k.lathe([(.018, 0), (.062, .063), (0, .207)], 5 if not k.lod else 4, 'iron', IRON, .47)
                if not k.lod:
                    k.lathe([(.045, -.027), (.045, .007)], 5, 'iron', RUST, .42, 80)
                    for y in (.18, .924):
                        k.nail((0, y - 1.075, .054), (0, 0, 1), .012)


@piece('open_grave', seed=68)
def open_grave(k):
    # A black floor and vertical cut, the high pile to the east of the hole.
    # The game's ground stays whole under this shallow relief.
    n = (5, 3, 1)[k.lod]
    pier(k, 0, 0, 0, .97, .038, 2.21, 0x281619)
    for j in range(4):
        w, l = (.95, 2.2) if j % 2 == 0 else (2.2, .95)
        rows = [[], [], [], []]
        with k.at(ry=j * pi / 2):
            for i in range(n + 1):
                t = i / n
                x = (t - .5) * w
                y = .236 + .099 * sin(pi * t) * k.r(.81, 1.42)
                peak = y + (.37 if j == 1 else .059) * sin(pi * t)
                rows[0].append((x, .03, l / 2))
                rows[1].append((x, y, l / 2))
                rows[2].append((x + .25 * (t - .5), peak, l / 2 + .125))
                rows[3].append((x + (t - .5), -.051, l / 2 + .5))
            k.sheet(rows[::-1], 'stone', SHALE, both=False, limit=28,
                    cols=[[k.tint(c, .145) for i in range(n)] for c in (0x995733, 0xB37147, 0x4D2923)])
    if not k.lod:
        for i in range(9):
            stone(k, .824 * (-1 if i % 3 else 1), .01, k.r(-1.31, 1.31), .214, .145, .177, SHALE, k.r(-1, 1))
