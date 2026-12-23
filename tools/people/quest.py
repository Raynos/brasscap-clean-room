"""Clothes and tools of the people met on the first errands."""
import numpy as np

import coat
import foes
import gear
import hair
import jim
import town
import towns
import wear
from heroes import rod
from kit import Piece, joined, tube
from wear import bone, buckle, button


def stock(c, level):
    """A walnut blank. The narrow wrist sits in the palm, the unfinished fore-end points down."""
    w = bone((town.HANG, 1))
    stations = [(-.395, .012, .011), (-.370, .013, .016), (-.080, .017, .025),
                (-.050, .018, .027), (0., .017, .018), (.058, .018, .022),
                (.100, .022, .045), (.244, .023, .062), (.250, .021, .060)]
    line = [town.GRIP_R + [-.18*y, y, .12*y + .01] for y, _, _ in stations]
    return [rod(line, [(x, z) for _, x, z in stations], c['wood'], w, (12, 8, 5)[level],
                'leather', up=(0, 0, 1))]


def fitch(t, c, level):
    top = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.485, low=1., band=False, roll=1.22)
    top.append(town.dickey(t, top, c['shirt'], level, high=1.535, low=1.415))
    leaf = town.flat_collar(t, top, c['shirt'], 'linen', level, broad=.056, front=.36, stand=.012)
    leaf.fine = top[-1].fine = True
    legs = wear.trousers(t, c['trousers'], into=.202, top=1.05, room=.002, fold_=.76)
    d = town.cover_of(top + legs, low=.95)
    front = town.bib(t, d, c['apron'], level)
    straps = town.braces(t, top + legs + front[:1], c['belt'], c['brass'], level, bib=1.345)
    town.clear_of(leaf, straps + top, gap=.005)
    hide = town.apron(t, top + legs + front[:1], c['apron'], level, low=.47)
    e = town.cover_of(top + legs + front[:1] + hide[:2], low=.9, high=1.15).ease(3)
    belt = [wear.strap(e, t, 1.030, 1.036, .052, .042, c['belt'], out=.004, thick=.004,
                       n=(44, 32, 18)[level], W=bone((0, .8), (1, .2)))]
    if level < 2:
        belt.append(buckle(e.at(.02, 1.030, .013), [0, 0, 1], .061, .048, .004, c['brass'], t))
        # Three steel files and a rivet at either end of the breast pocket.
        for x, high, r in [(-.027, 1.353, .008), (0, 1.385, .006), (.026, 1.369, .004)]:
            line = [d.at_x(x, 1.280, .008), d.at_x(x, 1.297, .014), d.at_x(x*1.36, high, .021)]
            front.append(rod(line, r, c['iron'], bone((2, 1)), 5, metal=.7, up=(0, 0, 1)))
        for x in (-.047, .047):
            front.append(button(d.at_x(x, 1.281, .014), .005, c['brass'], t))
    return (top + [leaf] + legs + front + straps + hide + belt + town.gauntlets(t, c['glove'], level)
            + town.work_boots(t, c, level, .285) + stock(c, level))


def goatee(face, info):
    """White locks, widest below the corners of the mouth, combed to a point under the chin."""
    rng = np.random.default_rng(62)
    x, y, z = face.P.T
    lip = info['seam'][1]
    skin = (face.more['part'][:, 0] == 0) & (face.N[:, 2] > .45) & (z > 0)
    roots = np.flatnonzero(skin & (abs(x) < 23) & (y < lip - 12) & (y > lip - 34))
    parts = []
    for i in rng.choice(roots, 106):
        p = face.P[i]
        u = np.linspace(0, 1, 7)
        line = np.tile(p, (len(u), 1))
        line[:, 0] *= 1 - .91 * u**1.6
        line[:, 0] += 1.55 * np.sin(6*u + rng.uniform(0, 6.28))
        line[:, 1] += (lip - 75 + .75 * abs(p[0]) - p[1] + rng.uniform(-5, 8)) * u
        line[:, 2] += np.sin(u * 2.4) * rng.uniform(4, 13) - 1
        lock = hair.strip(line, np.tile([0., 0., 1.], (len(u), 1)), [2, 4, 5, 5, 4, 2, .55],
                          rng.integers(2, 6), rng.uniform(), rng.uniform(.74, 1.), across=1)
        lock.moves['jaw'] = np.tile(face.moves['jaw'][i], (len(lock.P), 1))
        parts.append(lock)
    return joined(parts)


def doctors_bag(t, c, level):
    """A hinged brass frame and two rolled handles over a bellied leather case."""
    w = bone((town.HANG, 1))
    at = town.GRIP_R + [-.042, -.092, .0]
    dark, gold = c['case'], c['brass']
    a = np.linspace(0, 2*np.pi, (29, 17, 9)[level])
    square = lambda k: np.sign(k) * abs(k)**.51
    x, z = square(np.sin(a)), square(np.cos(a))
    rows = [at + np.stack([x*rx, y + 0*a, z*rz], 1) for y, rx, rz in [
        (.0, .008, .143), (-.016, .048, .153), (-.063, .078, .163), (-.171, .087, .172),
        (-.209, .082, .170), (-.220, .07, .157), (-.220, .001, .002)]]
    body = wear.turned(wear.sheet(rows, dark, 'leather', .66, t, loop=True, W=w), cx=at[0], cz=at[2])
    out = [body, rod([at + [0, 0, -.146], at + [0, 0, .146]], .009, gold, w, 6, metal=.86)]
    for s in (-1, 1):
        line = [at + [s*.011, 0, -.084], at + [.029+s*.009, .078, -.062],
                at + [.043+s*.008, .094, -.041], at + [.043+s*.008, .094, .041],
                at + [.029+s*.009, .078, .062], at + [s*.011, 0, .084]]
        out.append(rod(line, .009, dark*.75, w, 6, 'leather', up=(1, 0, 0)))
        if level < 2:
            for end in (-1, 1):
                seam = [row[np.argmax(x*s + z*end)] for row in rows[:-1]]
                out.append(rod(seam, .0035, dark*1.7, w, 5, 'leather', up=(1, 0, 0)))
            out.append(buckle(at + [s*.079, -.062, 0], [s, .25, 0], .044, .048, .005, gold, t, W=w))
    return out


def doc(t, c, level):
    front = coat.shirt_front(t, c['shirt'], c['brass'])[:1]
    front[0] = wear.clip(front[0], 1.463 - front[0].P[:, 1])
    front.append(town.dickey(t, front, c['shirt'], level, high=1.515, low=1.425))
    vest = wear.waistcoat(t, c['vest'], star=False, brass=c['brass'])[:7]
    vest[:3] = [wear.clip(p, 1.423 - p.P[:, 1]) for p in vest[:3]]
    vest[0].more['stuff'][:, 0] = wear.WEAVE['brocade'] / 255
    vest[0].U = vest[0].U[:, ::-1] * [.54, 1.1]
    legs = wear.trousers(t, c['trousers'], into=.125, top=1.045, room=.012)
    over = foes.long_coat(gear.Cut(t, level, None, None), c, level, hem=.595, flare=.066, brass=False, collar=False)
    collar = jim.wing_collar(t, c['shirt'], level)
    under = town.cover_of(front + vest[:1] + [t.neck], low=1.)
    scarf = town.neck_cloth(t, under, c['scarf'], level, knot=(.004, 1.516), long_=.18, out=.046, room=.015)
    # The coat turns back outside the tie. Its cut edge stays underneath the fold.
    fold = town.flat_collar(t, over[:5], c['coat'], 'wool', level, front=.93, broad=.059, stand=.038)
    for i in [4, 7, 8]:
        p = over[i]
        x, y, z = p.P.T
        leave = np.hypot(x, z+.01) - .108
        over[i] = town.settled(wear.clip(p, np.maximum.reduce([leave, 1.464-y, -.020-z])))
    over.append(town.clear_of(fold, [collar] + scarf, gap=.006))
    for p in scarf + [collar, fold]:
        p.fine = True
    if level < 2:
        d = town.cover_of(front + vest[:1] + over[4:7], low=.85).ease(2)
        for y in (1.19, 1.11, 1.03):
            over.append(button(d.at_x(-.076, y, .009), .009, c['brass']*.62, t))
        knot = town.cover_of(scarf, low=1.4, high=1.56)
        scarf.append(button(knot.at_x(.004, 1.505, .004), .012, c['brass'], t))
        u = np.linspace(0, 1, (18, 10)[level])
        line = [d.at_x(.045*k, 1.19-.046*np.sin(np.pi*k)-.009*k, .012) for k in u]
        over.append(rod(line, .0024, c['brass'], bone((1, 1)), 4, metal=1, up=(0, 0, 1)))
    return (front + vest + legs + town.work_boots(t, c, level, .215) + over + [collar]
            + scarf + jim.shirt_cuffs(t, c['shirt'], level) + doctors_bag(t, c, level))


# Drop the front edge below the ribbon so its gold shows from eye level.
wear.HATS['vaquera'] = dict(wear.HATS['sombrero'], reach=149, roll=31, dip=18, wave=4.,
                            brim=dict(y=48, z=-76, rx=239, rz=230, dip=18))


def reata(c, level):
    """A coil of rawhide, gathered at the top so the closed fingers take all the turns."""
    w = bone((town.HANG, 1))
    angle = np.linspace(0, 2*np.pi, (33, 21, 13)[level])
    out = []
    for i in range((5, 3, 1)[level]):
        h = .213 + .012*i
        drop = (1 - np.cos(angle))*h
        line = town.GRIP_R + np.stack([.006*(i-2) - .18*drop, -drop, (.122+.007*i)*np.sin(angle)], 1)
        out.append(rod(line, .006 if level < 2 else .015, c['rope']*(.74+.1*i), w, (6, 5, 4)[level],
                       'linen', up=(1, 0, 0), cap=False))
    if level < 2:
        for i in range(4):
            at = town.GRIP_R + [-.009, -.044-i*.007, .083+i*.005]
            out.append(rod([at, at+[0, -.008, .005]], .023, c['rope']*(.75+.12*(i%2)), w,
                           7, 'linen', up=(1, 0, 0)))
    return out


def loose_waves(over, level):
    """Loose locks drape over the red blanket, following the shoulders below the neck."""
    d = town.cover_of(over, low=1.0, high=1.58).ease(4)
    rng = np.random.default_rng(414)
    out = []
    for i in range((52, 20, 5)[level]):
        u = np.linspace(0, 1, (18, 13, 7)[level])
        s = rng.uniform(-1, 1)
        a = np.pi + .58*s + .065*np.sin(13*u + i)
        y = 1.66 - (.475 - .12*abs(s) + rng.uniform(-.065, .03))*u
        r = np.maximum(.10, d.rad(a, np.minimum(y, 1.55))) + .022 + .011*np.cos(15*u+i)
        line = np.stack([r*np.sin(a), y, -.01 + r*np.cos(a)], 1)
        n = np.stack([np.sin(a), 0*y, np.cos(a)], 1)
        out.append(hair.strip(line, n, .029*(1-.95*u**4), rng.integers(1, 6), rng.uniform(), .01, across=1))
    q = joined(out)
    q.more['plait'] = np.ones((len(q.P), 1))
    return q


def blanket(t, g, c, level):
    """Keep the complete warp rings on either side of each stripe. An
    independently thinned stripe can vanish behind the cloth beside it."""
    dyes = c if level < 2 else dict(c, accent=c['coat'])
    wrap = foes.poncho(g, dyes, level, hem=1.015, side=.038)
    # Pick up the very same row of stitches for the rolled neck binding.
    rings = wrap[0].P.reshape(-1, 31 if level < 2 else 17, 3)
    seam = rings[0]
    a = np.arctan2(seam[:, 0], seam[:, 2]+.01)
    front = .5 + .5*np.cos(a)
    seam[:, 1] = 1.532 - .039*front
    # The original blanket rises near the chin. Grade it down from the
    # binding to the stripe without moving the crest of either shoulder.
    for row in rings[1:-1]:
        cap = seam[:, 1] + .030*wear.step(.08, .19, np.abs(row[:, 0]))
        row[:, 1] = np.minimum(row[:, 1], cap)
    wrap[0].N = wear.ring_normals(wrap[0].P, wrap[0].T, len(seam))
    high = 1.555 - .041*front
    rim = t.neck_drum.at(a, high, .008)
    fold = (rim + seam)*.5 + np.array([0, .011, 0])
    rows = [rim, fold, seam]
    wrap.append(town.outward(wear.sheet(rows, c['coat']*.78, 'wool', .93, t, loop=True,
                                         W=wear.kerchief_bones(np.vstack(rows)))))
    if level < 2:
        rows = [rim + [0, .004, 0], .65*rim + .35*fold + [0, .008, 0], fold + [0, .003, 0]]
        wrap.append(town.outward(wear.sheet(rows, c['accent'], 'wool', .94, t, loop=True,
                                             W=wear.kerchief_bones(np.vstack(rows)))))
        for q in wrap:
            q.fine = q.apart = True
    return wrap


def rosa(t, c, level):
    g = gear.Cut(t, level, None, None)
    # The poncho covers the sleeves and has its own continuous bound neck.
    top = foes.body_cloth(g, c, level)
    top = [wear.take(top[0], top[0].P[:, 1] < 1.36)]
    legs = wear.trousers(t, c['trousers'], into=.31, top=1.055, room=.012, blouse=.008)
    d = town.cover_of(legs, low=.86, high=1.10).ease(2)
    belt = [wear.strap(d, t, .985, .998, .051, .046, c['belt'], out=.012, tilt=.021, n=(40, 28, 16)[level])]
    if level < 2:
        belt.append(buckle(d.at(.02, .985, .020), [0, 0, 1], .064, .054, .005, c['brass'], t))
    wrap = blanket(t, g, c, level)
    return (top + legs + belt + wear.holster(t, c['belt'], gun=False) + wear.boots(t, c['boots'], top=.37)
            + town.gauntlets(t, c['glove'], level) + wrap + [loose_waves(wrap, level)] + reata(c, level))


def coronet(skull):
    """Three plaits interlaced over the swept hair, from the nape to the forehead."""
    out = []
    # Swept back from the part, under the plait. The short ends cover the
    # exposed temples without burying the eyebrows.
    rng = np.random.default_rng(41)
    u = np.linspace(0, 1, 11)
    for s in (-1, 1):
        for i in range(17):
            k = i / 16
            a = 3 + 59*k + 42*u + 4*np.sin(np.pi*u)
            e = 22 - 22*k**3 + (21 - 8*k)*np.sin(np.pi*.8*u) + rng.uniform(-1.5, 1.5)
            direction = hair.way(a*s, e)
            lift = .5 + 12*wear.step(0, .43, u) + 1.5*np.sin(7*u+i)
            path = hair.C + direction*(skull(direction)+lift)[:, None]
            out.append(hair.strip(path, direction, 13*np.interp(u, [0, .2, .8, 1], [.35, 1, .9, .2]),
                                  rng.integers(1, 5), rng.uniform(), .018, across=1))
    a = np.linspace(-np.pi, np.pi, 76)
    d = np.stack([np.sin(a), .62*np.cos(a)+.20, np.cos(a)], 1)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    tangent = np.gradient(d, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    across = np.cross(tangent, d)
    for i in range(3):
        phase = 10*a + 2*np.pi*i/3
        line = hair.C + d*(skull(d)+12+5*np.sin(2*phase))[:, None] + across*(10*np.sin(phase))[:, None]
        p, tri, n, uv = tube(line, 10., 5, up=(0, 1, 0), cap=False)
        out.append(Piece(p, tri, n, uv*[2, 16], lock=np.tile([8/255, .19+.21*i, 1, .014], (len(p), 1)),
                         along=np.repeat(np.gradient(line, axis=0), 6, axis=0)))
    return joined(out)


def ledger(c, level):
    """A calf-bound daybook along the left forearm, gilt bands at the spine."""
    w = bone((6, .80), (town.HAND_L, .20))
    p = town.GRIP_R * [-1, 1, 1] + [.003, .110, .035]

    def board(x, half, high, wide, colour):
        # Octagonal cross section with just the corners knocked off square.
        line = [p + [x, -high, wide], p + [x, high, wide]]
        book = rod(line, [(half, wide)]*2, colour, w, 8, 'leather', up=(0, 0, 1))
        for axis, centre, radius in [(0, p[0]+x, half), (2, p[2]+wide, wide)]:
            book.P[:, axis] = centre + np.clip((book.P[:, axis]-centre)*1.40, -radius, radius)
        return book

    parts = [board(.003, .016, .122, .079, c['leaf'])]
    for s in (-1, 1):
        parts.append(board(.003+s*.018, .003, .129, .083, c['book']))
    parts.append(rod([p + [0, y, 0] for y in (-.129, .129)], .021, c['book'], w, 9, 'leather'))
    if level < 2:
        for y in (-.112, -.098, .098, .112):
            parts.append(rod([p + [0, y, 0], p + [0, y+.004, 0]], .022, c['brass'], w, 9, metal=.65))
    return parts


def keys(d, c, level):
    if level == 2:
        return []
    centre = d.at(-.57, .990, .021)
    angle = np.linspace(0, 2*np.pi, (19, 11)[level])
    ring = centre + np.stack([.029*np.sin(angle), .029*np.cos(angle), .014*np.sin(angle)], 1)
    w = bone((0, 1))
    out = [rod(ring, .0035, c['brass'], w, 5, metal=.86, up=(0, 0, 1), cap=False)]
    for i in (-1, 0, 1):
        start = centre + [.012*i, -.025, .006*i]
        foot = start + [.010*i, -.096+.014*i, .026]
        out += [rod([start, foot], .004, c['brass'], w, 6, metal=.84),
                rod([foot, foot+[.014, 0, .008]], .006, c['brass'], w, 5, metal=.84)]
    return out


def jabot(t, top, c, level):
    """A standing linen collar turned down into a fan of pleats, tied at the
    throat with a gilt brooch. The bottom points taper over the bodice."""
    d = town.cover_of(top[:1] + [t.neck], low=1.34, high=1.61).ease(2)
    n = (44, 26, 12)[level]
    a = np.linspace(-np.pi, np.pi, n + 1)
    front = (.5 + .5*np.cos(a))**2
    rows, shade = [], []
    for h, off, light in [(.008, .006, .60), (.010, .013, 1.12), (.004, .017, 1.),
                           (-.021, .013, .85), (-.043, .016, 1.06), (-.052, .008, .68)]:
        y = 1.577 - .035*front + h
        r = np.maximum(t.neck_drum.rad(a, y)+off, d.rad(a, y)+off*.65)
        rows.append(d.c + np.stack([np.sin(a)*r, y, np.cos(a)*r], 1))
        shade.append(np.full(n+1, light))
    collar = wear.turned(wear.sheet(rows, c['trim'], 'linen', .86, t, loop=True,
                                    W=wear.kerchief_bones(np.vstack(rows)), shade=np.concatenate(shade)))
    town.clear_of(collar, top, gap=.007)
    collar.P[:, 1] += .011*wear.step(.105, .165, np.abs(collar.P[:, 0]))
    wrapped = town.cover_of([collar, top[0]], low=1.33, high=1.59).ease(2)
    u = np.linspace(-1, 1, (33, 17, 9)[level])
    rows, shade = [], []
    for v in np.linspace(0, 1, (10, 6, 4)[level]):
        pleat = np.cos(u*6*np.pi + .5*v)
        x = u * (.050 + .037*np.sin(v*np.pi*.85))
        y = 1.527 - .022*u*u - v*(.149-.067*u*u) + .006*pleat*v**4
        r = .005 + .008*np.sin(v*np.pi) + .004*pleat*(.45+.55*v)
        rows.append(wrapped.at_x(x, y, r))
        shade.append((.88 + .23*pleat) * (1 - .24*v**8))
    front = town.outward(wear.sheet(rows, c['trim'], 'linen', .88, t,
                                    W=wear.kerchief_bones(np.vstack(rows)), shade=np.concatenate(shade)))
    neck = [collar, front]
    if level < 2:
        at = town.cover_of(neck, low=1.36, high=1.59).at_x(0., 1.497, .004)
        w = bone((2, .63), (3, .37))
        for r, depth, dye in [(.022, .006, 'brass'), (.017, .011, 'velvet')]:
            neck.append(rod([at, at+[0, 0, depth]], [(.8*r, r)]*2, c[dye], w, 14, metal=.6))
        for q in neck:
            q.fine = q.apart = True
    return neck


def odalys(t, c, level):
    g = gear.Cut(t, level, None, None)
    dyes = dict(coat=c['dress'], accent=c['dress']*.72, brass=c['dress']*.62)
    top = towns.bodice(g, dyes, level)
    skirt = towns.skirt(g, dyes, level, low=.105, wide=.087, border=False)
    band = towns.waistband(g, dyes, level)
    waist = town.cover_of(skirt + band, low=.87, high=1.08).ease(2)
    x, y, z = top[0].P.T
    edge = np.maximum(np.hypot(x, z+.01)-.113, 1.511-.036*wear.step(-.04, .04, z)-y)
    top[0] = town.settled(wear.clip(top[0], edge))
    neck = jabot(t, top, c, level)
    return (top + skirt + band + neck + jim.shirt_cuffs(t, c['trim'], level) + keys(waist, c, level)
            + ledger(c, level) + wear.boots(t, c['boots'], top=.21, blunt=.74))


OUTFITS = dict(fitch=fitch, doc=doc, rosa=rosa, odalys=odalys)
