"""The Brass Bell's fitted furniture and table service.
After b09-saloon, c13-food and places/saloon. The axes, top heights and
clearances are shared with the walkable room and its working staff.
"""
from math import pi, tau, sin, cos, sqrt

from kit import BRASS, DARK, RAW, STEEL, piece, shade
from shapes import prism

MAHOGANY = 0x482619
CHERRY = 0x582D20
RAIL = 0xC48630
PATINA = 0x774A22
GLINT = 0xFFCE79
GOLD = 0xF7BC5E
SHELLAC = 0x75442A
EBONY = 0x2F1717
BLUE = 0x314D77
CREAM = 0xFFE0AC


def inside(k):
    k.dust = .05
    k.dust_top = .065
    k.wear = .34
    k.rust = .13


def panel(k, x, y, z, w, h, c, depth=.024):
    # A recessed field with four mitred shoulders; one surface from the front.
    pts = []
    for a, b, d in ((w, h, 0), (w - .077, h - .077, -.019), (w - .135, h - .135, depth)):
        pts.extend([(x + i * a / 2, y + j * b / 2, z + d) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    faces = [(4*j + i, 4*j + (i+1)%4, 4*j + (i+1)%4 + 4, 4*j + i + 4) for j in range(2) for i in range(4)]
    k.mesh(pts, faces + [(8, 9, 10, 11)], 'wood', c, .33, (0, 1, 0), limit=27,
           cols=[shade(c, f) for f in (.69, .89, 1.16, .74, 1.18, .91, .62, 1, .84)])


def front(k, x, y, z, w, h, c, gloss=.4, mat='wood'):
    k.mesh([(x - w/2, y - h/2, z), (x + w/2, y - h/2, z), (x + w/2, y + h/2, z), (x - w/2, y + h/2, z)],
           [(0, 1, 2, 3)], mat, c, gloss, (1, 0, 0))


@piece('mirror_bar', seed=922)
def mirror_bar(k):
    """The bar back, six cupboards below a fan-headed mirror and two bottle flights."""
    inside(k)
    near, far = k.lod == 0, k.lod == 2
    k.box(0, .464, .207, 6.6, .928, .414, MAHOGANY)
    k.box(0, .966, .234, 6.64, .084, .504, SHELLAC, gloss=.58, ch=.014)
    k.box(0, 1.929, .040, 6.51, 1.86, .076, 0x515838, axis=(0, 1, 0))
    k.box(0, 2.864, .153, 6.74, .138, .327, MAHOGANY, ch=.019)
    if not far:
        k.box(0, .072, .435, 6.59, .144, .065, DARK)
        for i in range(6):
            x = (i - 2.5) * 1.037
            if near:
                panel(k, x, .446, .439, .915, .515, CHERRY)
            else:
                front(k, x, .446, .429, .915, .515, CHERRY)
            front(k, x, .807, .459, .931, .171, CHERRY)
            if near:
                with k.at(x, .844, .462, rx=pi / 2):
                    k.lathe([(.084, 0), (.072, .034), (0, .055)], 8, 'brass', BRASS, .75, arc=.5)
        if near:
            for j in range(32):
                x = (j - 15.5) * .196
                if abs(x) > .74:
                    front(k, x, 1.91, .081, .009, 1.81, 0x342F23)
            k.box(0, 2.762, .13, 6.53, .078, .25, CHERRY)
            k.box(0, .945, .489, 6.6, .018, .014, RAIL, 'brass', .72)
    for s in (-1, 1):
        x = 3.148 * s
        k.box(x, 1.453, .212, .236, 2.9, .29, CHERRY)
        if not far:
            for y, h, w in ((.128, .256, .35), (.998, .14, .32), (2.679, .14, .31), (2.874, .17, .4)):
                k.box(x, y, .238, w, h, .397, MAHOGANY)
        for j in range(3):
            y = 1.135 + .517 * j
            k.box(1.939 * s, y - .029, .205, 2.18, .058, .264, CHERRY, gloss=.38)
            if near:
                k.box(1.939 * s, y - .014, .341, 2.189, .016, .013, SHELLAC, gloss=.64)
                for u in (1.02, 2.86):
                    k.rod((u*s, y-.194, .089), (u*s, y-.053, .274), .034, sides=4, mat='wood', c=DARK, ends=0, limit=97)
        k.box(s * .72, 1.617, .167, .135, 1.27, .189, MAHOGANY, ch=.012)
        if not far:
            for y in (1.08, 2.22):
                k.box(s * .72, y, .172, .217, .1, .238, CHERRY)
    # Two diagonal bands of the low window reflected in the silvering.
    ys, r = 2.215, .655
    n = (12, 9, 5)[k.lod]
    glass = [(-r, 1), (r, 1)] + [(r*cos(pi*i/n), ys + .517*sin(pi*i/n)) for i in range(n+1)]
    k.mesh([(x, y, .125) for x, y in glass], [tuple(range(len(glass)))], 'glass', 0x948497, .82)
    for z, y, h, c in [(.131, 1.422, .215, 0xFFE2A9), (.133, 1.177, .069, 0xD9B392)]:
        k.mesh([(-.65, y, z), (.65, y+.81, z), (.65, y+h+.81, z), (-.65, y+h, z)], [(0, 1, 2, 3)], 'glass', c, .64)
    for i in range(n):
        a, b = pi*i/n, pi*(i+1)/n
        outline = [((r+d)*cos(t), ys+(.517+d)*sin(t)) for t, d in ((a, 0), (a, .132), (b, .132), (b, 0))]
        if near:
            pts = [(x, y, z) for z in (.257, .089) for x, y in outline]
            k.mesh(pts, [(0,1,2,3), (0,3,7,4), (1,5,6,2)], 'wood', MAHOGANY, .36, (1,0,0))
        else:
            k.mesh([(x, y, .226) for x, y in outline], [(0, 1, 2, 3)], 'wood', MAHOGANY)
    if near:
        k.tube([(.663*cos(pi*i/n), ys + .528*sin(pi*i/n), .254) for i in range(n+1)], .015, sides=5, mat='brass', c=RAIL, gloss=.62)


@piece('bottle_shelf', seed=464)
def bottle_shelf(k):
    """From the narrow bitters to a flat flask and a bottle on its side."""
    inside(k)
    k.dust = 0
    # Centre, belly radius, height, shoulder, neck, colour in the glass.
    bottles = [(-.885,.082,.383,.63,.31,0x396C47), (-.689,.091,.307,.69,.52,0xBF6C23),
               (-.49,.065,.4,.56,.45,0x6B95A5), (-.321,.089,.223,.71,.37,0x6B3E37),
               (.183,.068,.305,.54,.39,0xC37B31), (.351,.079,.387,.77,.4,0x365951),
               (.55,.098,.265,.75,.51,0x556C8B), (.77,.065,.369,.67,.34,0xAB5224)]
    for i, (x,w,h,shoulder,neck,c) in enumerate(bottles):
        down = i == 4
        y, r = shoulder * h, w * neck
        with k.at(x, w if down else 0, (i % 2 - .5) * .025, rz=pi/2 if down else 0):
            if k.lod == 2:
                shape = [(-w,0),(w,0),(w,y),(r,y+.043),(r,h),(-r,h),(-r,y+.043),(-w,y)]
                k.mesh([(a,b,0) for a,b in shape], [tuple(range(8))], 'glass', c, .69)
            else:
                profile = [(w,0),(w,y),(r,y+.043),(r,h)]
                if k.lod == 0:
                    profile = [(w,0),(w,y),(r,y+.043),(r,h-.032),(r+.009,h-.023),(r+.009,h)]
                sides = 4 if k.lod else 6
                k.lathe(profile, sides, 'glass', c, .76, limit=360/sides+7, cap1=False, phase=.5)
            z = (.88*w if not k.lod else .71*w) if k.lod != 2 else .004
            if i in (1,3,5,7):
                front(k, 0, y*.45, z+.004, w*1.19, y*.48, CREAM if i != 3 else 0xC27F37, .09, 'paper')
            if not k.lod or k.lod == 2:
                front(k, -.27*w, y*.81, z+.007, .014, y*.3, 0xFFD48E, .65, 'glass')


@piece('long_bar', seed=121)
def long_bar(k):
    inside(k)
    k.box(0, .508, -.302, 7.2, 1.016, .593, MAHOGANY)
    k.box(0, .07, .022, 7.31, .14, .083, DARK)
    k.box(0, 1.048, -.23, 7.4, .084, .84, SHELLAC, gloss=.31, ch=.014, axis=(1,0,0))
    if k.lod < 2:
        for i in range(6):
            if not k.lod:
                panel(k, (i - 2.5) * 1.2, .566, .024, 1.035, .72, CHERRY)
            else:
                front(k, (i - 2.5) * 1.2, .566, .009, 1.035, .72, 0x592619)
        for i in range(7):
            x = (i - 3) * 1.2
            k.box(x, .57, .041, .132, .89, .09, CHERRY)
            if not k.lod:
                k.box(x, .928, .054, .174, .127, .126, SHELLAC)
                for y in (.17, 1.02):
                    k.rod((x, y-.037, .068), (x, y, .213), .022, sides=5, c=PATINA, mat='brass', ends=0, limit=80)
                    k.rod((x-.038, y, .21), (x+.038, y, .21), .046, sides=5, c=0xA77436, mat='brass', gloss=.76, limit=80)
    for y in (.17, 1.02):
        k.rod((-3.68, y, .21), (3.68, y, .21), .026, sides=(10, 6, 4)[k.lod], mat='brass', c=PATINA, gloss=.78)
        if k.lod < 2:
            # A hairline on the upper curve, interrupted by each collar.
            k.mesh([(-3.67,y+.008,.236), (3.67,y+.008,.236), (3.67,y+.014,.233), (-3.67,y+.014,.233)],
                   [(0,1,2,3)], 'brass', GLINT, .86)


@piece('brass_till', seed=62)
def till(k):
    inside(k)
    k.dust = 0
    k.box(0, .064, 0, .45, .128, .382, DARK, ch=.014)
    k.box(0, .073, .193, .402, .088, .023, CHERRY, ch=.006)
    k.box(0, .141, 0, .463, .038, .396, PATINA, 'brass', .65)
    with k.at(ry=-pi/2):
        prism(k, [(-.182,.156), (.177,.156), (.177,.185), (.074,.328), (-.045,.39), (-.17,.39)],
              .395, 'brass', 0x865326, .58, .01)
    k.box(0, .427, -.093, .321, .101, .083, PATINA, 'brass', .62, .008)
    if k.lod < 2:
        front(k, 0, .155, .199, .458, .006, GLINT, .78, 'brass')
        front(k, 0, .464, -.05, .298, .005, GLINT, .78, 'brass')
    front(k, 0, .429, -.048, .269, .065, 0x352122)
    if k.lod == 2:
        front(k, 0, .429, -.043, .219, .042, CREAM)
        for j in range(3):
            with k.at(y=.222 + j*.044, z=.18-j*.035, rx=.62):
                front(k, 0, 0, .006, .31, .025, EBONY)
    if k.lod < 2:
        for x in (-.084, -.028, .028, .084):
            front(k, x, .43, -.044, .047, .052, CREAM)
        for j in range(3):
            with k.at(y=.222 + j*.044, z=.175-j*.035, rx=.62):
                k.box(0, 0, 0, .347, .026, .028, EBONY)
                if not k.lod:
                    for i in range(7):
                        with k.at((i-3)*.048):
                            k.lathe([(.016, .016), (0, .028)], 6, 'brass', CREAM, limit=70)
        k.box(0, .075, .216, .097, .017, .024, BRASS, 'brass', .62)
        if not k.lod:
            k.rod((.197,.267,-.088), (.266,.267,-.088), .017, sides=6, c=BRASS)
            k.rod((.258,.267,-.088), (.258,.344,.016), .015, sides=6, c=RAIL)
            k.rod((.258,.344,.016), (.341,.344,.016), .019, sides=6, c=DARK)


@piece('shot_piano', seed=512)
def piano(k):
    """The Tin Hand's five bullet holes, one key missing under the splintered board."""
    inside(k)
    near, far = k.lod == 0, k.lod == 2
    k.box(0, .681, .173, 1.49, 1.271, .346, MAHOGANY)
    k.box(0, 1.317, .2, 1.6, .056, .461, CHERRY, gloss=.19, ch=.01, axis=(1,0,0))
    k.box(0, .657, .457, 1.5, .105, .309, CHERRY, gloss=.18, ch=.01, axis=(1,0,0))
    k.box(0, .052, .2, 1.55, .104, .426, DARK)
    for s in (-1, 1):
        if not far:
            k.box(.7*s, .757, .47, .103, .129, .3, CHERRY, ch=.012)
            k.box(.687*s, 1.027, .365, .085, .524, .078, CHERRY)
        if near:
            panel(k, .319*s, 1.047, .371, .609, .402, CHERRY)
            with k.at(.684*s, 0, .532):
                k.lathe([(.067, 0), (.063, .065), (.038, .121), (.052, .35), (.031, .429),
                         (.057, .477), (.063, .508), (.056, .574), (.065, .612)], 8, 'wood', CHERRY, .32)
            k.box(.069*s, .062, .477, .061, .035, .203, BRASS, 'brass', .75, .007)
        else:
            k.box(.684*s, .308, .533, .099, .616, .099, MAHOGANY)
    if near:
        panel(k, 0, .352, .372, 1.294, .438, MAHOGANY)
        k.box(0, .825, .388, 1.37, .042, .119, CHERRY, gloss=.55)
        for x, y, r in ((-.42, 1.1, .03), (-.2, .98, .024), (.16, 1.12, .03), (.44, .96, .026), (.3, .4, .03)):
            with k.at(x, y, .401, rx=pi/2):
                k.lathe([(r*1.74, 0), (r, .006), (0, .003)], 7, 'wood', EBONY, cols=[RAW, 0x120A08])
                for j in range(3):
                    with k.at(ry=j*2.05):
                        k.mesh([(r, .007, -.008), (r, .007, .007), (r*k.r(2.2, 3.6), .007, .003)], [(0, 1, 2)], 'wood', RAW)
    # Separate ivory tops and the front edge of the keys. No buried backs.
    if far:
        k.box(0, .73, .531, 1.291, .042, .177, CREAM, 'bone')
        return
    width = 1.29 / 35
    k.box(0, .724, .47, 1.29, .028, .17, EBONY)
    if near:
        front(k, 0, .734, .602, 1.29, .018, 0xC7A884, .21, 'bone')
    for i in range(35):
        if i == 17:
            continue
        x = (i-17) * width
        if near:
            a, b = x-width*.47, x+width*.47
            k.mesh([(a,.743,.603), (b,.743,.603), (b,.743,.415), (a,.743,.415)], [(0,1,2,3)], 'bone', k.tint(CREAM, .08), .32)
        if i % 7 in (0,1,3,4,5):
            if near:
                a, b = x+width*.245, x+width*.755
                k.mesh([(a,.745,.537), (b,.745,.537), (b,.766,.417), (a,.766,.417)], [(0,1,2,3)], 'wood', EBONY, .43)
            else:
                front(k, x+width*.5, .761, .544, .021, .036, EBONY)
    if not near:
        k.box(0, .729, .506, 1.29, .03, .193, CREAM, 'bone')


def legs(k, foot, seat, h, colour):
    # Round at the collars but nearly square in the shank.
    for i in (-1, 1):
        for j in (-1, 1):
            a, b = (i*foot, .006, j*foot), (i*seat, h, j*seat)
            k.rod(a, b, .025, .036, 6 if not k.lod else 4, 'wood', colour, .24, ends=0)
            if not k.lod:
                for t in (.19, .76):
                    def p(u):
                        return tuple(x + u * (y - x) for x, y in zip(a, b))
                    k.rod(p(t), p(t+.072), .037, .038, 6, 'wood', CHERRY, .29)
    if k.lod != 2:
        for i in (-1, 1):
            k.rod((i * (foot-.01), h*.33, -foot+.01), (i * (foot-.01), h*.33, foot-.01),
                  .017, sides=5, mat='wood', c=colour, ends=0)
        k.rod((-foot+.01, h*.33, 0), (foot-.01, h*.33, 0), .017, sides=5, mat='wood', c=colour, ends=0)


@piece('red_stool', seed=228)
def stool(k):
    inside(k)
    legs(k, .166, .107, .657, MAHOGANY)
    if k.lod == 2:
        k.lathe([(.194, .628), (.192, .738)], 7, 'leather', 0x541E21, cap1=True)
        return
    k.lathe([(.148, .608), (.19, .629), (.19, .663)], 10 if k.lod else 14, 'wood', MAHOGANY, cap0=True)
    k.lathe([(.193, .654), (.205, .697), (.176, .74), (0, .739)], 8 if k.lod else 14, 'leather', 0x5A2023, .16)
    if not k.lod:
        for i in range(9):
            a = tau * (i+.5) / 9
            k.rod((.19*cos(a), .68, .19*sin(a)), (.205*cos(a), .68, .205*sin(a)), .009, sides=5, mat='brass', c=GOLD, ends=2)


@piece('spindle_chair', seed=761)
def chair(k):
    inside(k)
    legs(k, .207, .177, .45, MAHOGANY)
    if not k.lod:
        for i in (-1, 0, 1):
            k.box(.146*i, .45, 0, .145, .045, .441, k.tint(CHERRY, .091), axis=(0, 0, 1))
    else:
        k.box(0, .45, 0, .44, .045, .441, CHERRY)
    for i in range(-2, 3):
        if k.lod == 2 and abs(i) == 1:
            continue
        r = .022 if abs(i) == 2 else .011
        k.rod((i*.086, .454, -.182), (i*.096, .936, -.279+.008*i*i), r, sides=6 if not k.lod else 4, mat='wood', c=MAHOGANY, ends=0)
    if k.lod == 2:
        k.box(0, .929, -.257, .46, .104, .047, CHERRY)
    else:
        for s in (-1, 1):
            with k.at(.114*s, .93, -.272, ry=-s*.22, rz=-s*.052):
                k.box(0, 0, 0, .244, .122, .047, CHERRY, ch=.011)
                if not k.lod:
                    k.nail((s*.077, 0, .024), (0,0,1), .007)


@piece('pedestal_table', seed=318)
def table(k):
    inside(k)
    n = (16, 8, 8)[k.lod]
    if not k.lod:
        profile = [(.125,.041), (.126,.221), (.091,.247), (.091,.301), (.121,.313), (.12,.372),
                   (.081,.389), (.073,.584), (.122,.602), (.127,.645), (.182,.664), (.182,.703)]
        k.lathe(profile, 8, 'wood', MAHOGANY, .31, limit=32)
    else:
        k.lathe([(.12,.04), (.08,.513), (.15,.698)], 6 if k.lod == 1 else 4, 'wood', MAHOGANY, .31)
    for i in range(4):
        with k.at(ry=i*pi/2+.3):
            if k.lod:
                k.rod((.039,.154,0), (.37,.034,0), .074, .048, 4, 'wood', MAHOGANY, .24, ends=0)
            else:
                prism(k, [(.057,.075), (.226,.044), (.298,.073), (.182,.238), (.062,.238)],
                      .092, 'wood', MAHOGANY, .32, 0, axis=(1,0,0))
                prism(k, [(.203,0), (.392,0), (.361,.083), (.236,.121)], .087, 'wood', CHERRY, .32, 0, axis=(1,0,0))
    top = [(.521,.68), (.55,.702), (.55,.754), (.527,.768)] if not k.lod else [(.543,.682), (.543,.768)]
    k.lathe(top, n, 'wood', CHERRY, .13, limit=20, cap0=True, cap1=False, axis=(0,0,1))
    if k.lod:
        # An octagonal top in four strips keeps the grain across the
        # whole board without a radial fan of changing normals.
        for i in range(-2, 2):
            a, b = pi*i/4, pi*(i+1)/4
            x, u = .543*sin(a), .543*sin(b)
            z, v = .543*cos(a), .543*cos(b)
            pts = [(x,.768,z), (u,.768,v), (u,.768,-v), (x,.768,-z)]
            order = (0,1,2) if i == -2 else (0,1,3) if i == 1 else (0,1,2,3)
            k.mesh(pts, [order], 'wood', k.tint(SHELLAC, .24), .14, (0,0,1))
    if not k.lod:
        # Clip a row of boards to the polygon of the top, keeping the grain.
        for i in range(-4, 4):
            a, b = pi*i/8, pi*(i+1)/8
            x, u = .527*sin(a), .527*sin(b)
            z, v = .527*cos(a), .527*cos(b)
            pts = [(x,.768,z), (u,.768,v), (u,.768,-v), (x,.768,-z)]
            order = (0,1,2) if i == -4 else (0,1,3) if i == 3 else (0,1,2,3)
            k.mesh(pts, [order], 'wood', k.tint(SHELLAC, .33), .16, (0,0,1))


@piece('spittoon', seed=65)
def spittoon(k):
    inside(k)
    profile = [(.102, 0), (.146, .044), (.116, .102), (.067, .167), (.089, .205), (.145, .238),
               (.147, .255), (.121, .255), (.052, .178), (0, .083)]
    if k.lod:
        profile = [(.14, 0), (.063, .161), (.146,.248), (0,.19)]
    # Reflections on the mouth and shoulder against the dark bowl.
    bands = [0x503019, 0x98612C, PATINA, 0x57331B, 0xAC7434, PATINA, GLINT, 0x694221, EBONY]
    k.lathe(profile, (14, 8, 5)[k.lod], 'brass', PATINA, .8,
            cols=[PATINA, 0xA87033, EBONY] if k.lod else bands)



# Small goods from C13. A plate takes the spoon with it. The loaf and the
# enamel service can be moved independently as the occupants change.
@piece('bean_plate', seed=170)
def beans(k):
    inside(k)
    n = (13, 8, 5)[k.lod]
    dish = [(.076, 0), (.133, .036), (.071, .012)] if k.lod else [(.077, 0), (.088, .005), (.129, .034), (.136, .037), (.134, .042), (.116, .035), (.076, .009)]
    k.lathe(dish, n, 'iron', 0xAAA196, .57, 51)
    k.lathe([(.105,.031), (0,.044)], n, 'cloth', 0x852F18, .35)
    if k.lod == 2:
        return
    k.rod((.017,.04,.014), (.155,.066,.079), .0045, .0085, 5, 'iron', STEEL, .63)
    with k.at(.008,.044,.009,ry=-.51,s=(1.45,1,1)):
        k.lathe([(.018, 0), (.02,.006), (0,.004)], 7, 'iron', STEEL, .79)
    if not k.lod:
        for i in range(20):
            r = sqrt(i/20) * .088
            a = 2.39996 * i
            x, z = r*cos(a), r*sin(a)
            if x > -.027 and abs(.5*x-z) < .026:
                continue
            with k.at(x, .035-.063*r, z, ry=k.r(0, pi), s=(1.33,1,.92)):
                k.lathe([(.012,0), (.014,.009), (0,.019)], 5, 'cloth', k.tint(0xC45426, .3), .4, 80)


@piece('cut_loaf', seed=726)
def loaf(k):
    """A round-shouldered loaf, the heel at -z, cut at +z; the slice lies by it. Its crust is darkest on top."""
    inside(k)
    TOP, SIDE, FOOT, SPLIT, CRUMB = 0x9C4E20, 0xB96D30, 0x8E4E28, 0xDDA25A, 0xF0CB92
    half = ((.082, 0), (.114, .019), (.125, .05), (.113, .085), (.074, .112), (.027, .123)) if k.lod == 0 else \
        ((.09, 0), (.124, .045), (.085, .108)) if k.lod == 1 else ((.105, 0), (.085, .11))
    ring = [(x, y) for x, y in half] + [(-x, y) for x, y in reversed(half)]
    n = len(ring)
    # one colour a face round it: the foot, the sides, what stood nearest the oven's roof
    tint = [shade(FOOT if y0 == y1 == 0 else TOP if y0 + y1 > .19 else SIDE, 1) for (_, y0), (_, y1) in ((ring[i], ring[(i+1) % n]) for i in range(n))]

    def body(rows, back, front_):
        """Rings along z, each (z, how far it is drawn in): shut at the back, a white face at the front."""
        pts = [(x*s, .046 + (y - .046)*s, z) for z, s in rows for x, y in ring]
        f, c = [], []
        for j in range(len(rows) - 1):
            for i in range(n):
                q = (i + 1) % n
                f.append((j*n + i, j*n + q, j*n + n + q, j*n + n + i))
                c.append(tint[i])
        m = (len(rows) - 1)*n
        f += [tuple(range(n))[::-1], tuple(m + i for i in range(n))]
        c += [shade(SIDE if back else CRUMB, 1), shade(SIDE, 1)]
        k.mesh(pts, f, 'cloth', SIDE, .04, limit=58, cols=c)
        if k.lod < 2:
            # (the crumb inside its crust)
            for sign, z in ((1, rows[-1][0]),) + (() if back else ((-1, rows[0][0]),)):
                k.mesh([(x*.91, .046 + (y - .046)*.88, z + sign*.0015) for x, y in ring], [tuple(range(n))[::sign]], 'cloth', CRUMB).decal = True

    body(((-.118, .5), (-.108, .74), (-.085, .92), (-.04, 1), (.111, .985)) if k.lod == 0 else ((-.116, .62), (-.07, .97), (.111, .98)) if k.lod == 1 else ((-.11, .8), (.111, 1)), True, True)
    if k.lod == 0:
        # three cuts of the baker's knife, opened pale in the oven
        for z in (-.062, -.002, .058):
            up = [(-.086, .1037), (-.074, .112), (-.027, .123), (.027, .123), (.074, .112), (.086, .1037)]
            w = (.001, .006, .013, .013, .006, .001)
            pts = [(x, y + .0014, z + x*.32 + e*w[i]) for i, (x, y) in enumerate(up) for e in (1, -1)]
            k.mesh(pts, [(i*2, i*2 + 2, i*2 + 3, i*2 + 1) for i in range(5)], 'cloth', SPLIT, limit=70).decal = True
    if k.lod < 2:
        with k.at(-.037, .018, .25, ry=-.213, rx=-pi/2):
            body(((-.016, .97), (.016, .97)), False, True)


@piece('coffee_pot', seed=6)
def coffee(k):
    inside(k)
    n = (10, 7, 4)[k.lod]
    c = 0x25293B
    profile = [(.104, 0), (.073, .242), (.079,.254), (.025, .296)]
    if k.lod == 2:
        profile = [(.104, 0), (.073, .249), (.025, .296)]
    if not k.lod:
        profile = [(.096,0), (.106,.009), (.103,.025), (.073,.239), (.085,.245), (.085,.255),
                   (.068,.263), (.047,.289), (.021,.296), (.017,.306), (.026,.317), (0,.327)]
    k.lathe(profile, n, 'enamel', c, .55, 64, cap1=k.lod != 0)
    if k.lod == 2:
        k.rod((-.057,.083,0),(-.158,.255,0),.038,.021,3,'enamel',c,.52,ends=0)
        return
    k.tube([(-.051,.067,0), (-.105,.126,0), (-.133,.221,0), (-.164,.257,0)], .041, .018, 7 if not k.lod else 4, 'enamel', c, .5, ends=0)
    k.tube([(.065,.23,0),(.157,.23,0),(.183,.19,0),(.143,.068,0),(.089,.04,0)], .013, sides=6 if not k.lod else 3, mat='enamel', c=c, gloss=.53, ends=0)
    if not k.lod:
        k.lathe([(.084,.245),(.087,.25),(.083,.256)], 10, 'iron', STEEL, .53)


@piece('enamel_cup', seed=7)
def cup(k):
    inside(k)
    k.dust = 0
    n = (12, 7, 5)[k.lod]
    prof = [(.051, 0),(.054,.118)] if k.lod else [(.047,0),(.054,.005),(.055,.109),(.058,.115),(.056,.121),(.051,.118),(.05,.095)]
    k.lathe(prof, n, 'enamel', BLUE, .55, 55, cols=[BLUE, BLUE, 0xE2B779, CREAM, CREAM, DARK] if not k.lod else None)
    k.lathe([(.053,.101), (0,.098)], n, 'glass', 0x3D201A, .7)
    if k.lod != 2:
        k.tube([(.049 + .058*sin(i*pi/6), .065+.038*cos(i*pi/6), 0) for i in range(7)], .009,
               sides=5 if not k.lod else 3, mat='enamel', c=BLUE, gloss=.58, ends=0)
        if not k.lod:
            for x, y, w in ((.012,.016,.011),(-.005,.022,.006),(.027,.104,.005)):
                front(k, x, y, sqrt(.055**2-x**2)+.001, w, w*1.2, CREAM, .26, 'enamel')


@piece('whisky', seed=482)
def whisky(k):
    inside(k)
    k.dust = 0
    n = (10, 7, 4)[k.lod]
    c = 0xA85520
    profile = [(.058,0), (.057,.18), (.023,.222), (.023,.314)]
    if not k.lod:
        profile = [(.05,0), (.059,.01), (.059,.176), (.055,.193), (.026,.217),
                   (.021,.232), (.021,.287), (.028,.293), (.028,.303), (.021,.309)]
    k.lathe(profile, n, 'glass', c, .84, limit=33, cap1=True)
    if k.lod < 2:
        k.lathe([(.019,.307), (.02,.33)], n, 'wood', DARK, cap1=True)
        if not k.lod:
            front(k,-.012,.128,.056,.006,.094,0xFFCA69,.6,'glass')


@piece('preserves', seed=22)
def preserves(k):
    inside(k)
    n = (10, 6, 4)[k.lod]
    k.lathe([(.068,0), (.074,.158), (.061,.185)], n, 'glass', 0xC6A594, .76)
    k.lathe([(.068,.181), (.068,.213)], n, 'iron', 0xDED2AA, .47, cap1=True)
    if not k.lod:
        for i in range(6):
            with k.at(.048*cos(i*tau/6), .037, .048*sin(i*tau/6), ry=i*tau/6, rz=.06):
                k.lathe([(.024,0), (.032,.033), (.027,.086), (0,.115)], 5, 'glass', 0xFFDAC8, .63, 80)
        k.lathe([(.071,.188),(.071,.194)], n, 'brass', BRASS, .53)


@piece('apples_cheese', seed=613)
def lunch(k):
    inside(k)
    for i, (x,z,y) in enumerate(((0,0,0), (.092,.034,0), (.028,.091,0), (.043,.048,.067))):
        if k.lod and i == 2:
            continue
        with k.at(x,y,z):
            if k.lod == 2:
                k.lathe([(.045,0), (0,.087)], 4, 'cloth', 0xC04424)
                continue
            k.lathe([(.026,0),(.05,.058),(.035,.091),(0,.079)], 8 if not k.lod else 5, 'cloth', k.tint(0xC2351C,.23), .41, 80)
            if not k.lod:
                k.rod((0,.074,0), (.014,.111,0), .004, .002, 4, 'wood', DARK, ends=0)
    with k.at(-.15, 0, .053, rx=-pi/2):
        prism(k, [(-.11,-.057),(-.084,-.077),(.12,-.012),(.119,.019),(-.11,.06)],
              .092, 'cloth', 0xE8A63D, .14, .005, .046)
