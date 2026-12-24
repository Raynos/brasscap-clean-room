"""The parts the gangs are put together from (docs/v3/art/cast/foes-*.jpg). docs/v3/build/people-parts.md says how to write one.

A part is a function (g, c, level, **options) that gives a list of Wears in the game's rest pose, metres.
    g      who it is cut for: g.t the Tailor of this body, g.level, g.face the head's skin, g.on(...) for things worn on a head
    c      colours by name: c['leather'] is itself; c['coat'] is a dye, so each foe may have their own
    level  1 seen from 3 to 9 metres, 2 further off (and what casts the shadow)
"""
import numpy as np

import coat
import heads
import town
import wear
from body import SX
from hair import C
from kit import grid, tube
from mesh import normals
from town import cover_of, trunk_bones
from wear import Drum, bone, clip, made, ripple, sheet, step, take

HIPS, SPINE, CHEST, NECK, HEAD, COAT_L, COAT_R, GUN_L, GUN_R, HAT = 0, 1, 2, 3, 4, 18, 19, 24, 25, 27

# more hats for wear.hat
wear.HATS.update(
    outlaw=dict(reach=100, roll=62, dip=16, tall=112, base=48, wave=5., pinch=.18, taper=32, rise=6, crease=15, dents=8),
    sombrero=dict(reach=176, roll=46, dip=-40, tall=132, base=48, wave=6., pinch=.10, taper=48, rise=8, crease=6, dents=4))


# ---------------------------------------------------------------- helpers

def tin(p, rough=.42, metal=.85, rust=1., seed=3):
    """beaten tin: dull, spotted, darker where the rust sits"""
    n = ripple(p.P, np.array([34., 26, 34]), seed)
    p.more['color'][:, :3] *= (1 + rust * (.20 * n - .62 * np.clip(ripple(p.P, np.array([70., 55, 70]), seed + 4) - .10, 0, 1) - .40 * np.clip(ripple(p.P, np.array([150., 120, 150]), seed + 9) - .30, 0, 1)))[:, None]
    p.more['stuff'][:, 1] = np.clip(rough + .22 * rust * np.clip(n, 0, 1), 0, 1)
    p.more['stuff'][:, 2] = metal
    return p


def lathed(c, line, n, colour, weave, rough, W, axis=(0, 1, 0), ahead=(0, 0, 1), wide=1., deep=1., shade=None, arc=1., start=0.):
    """a round thing: `line` its outline as (radius, height) up `axis`; `arc` less than 1 leaves it open, from `start` turns on"""
    u = np.asarray(axis, float) / np.linalg.norm(axis)
    f = np.asarray(ahead, float) - u * (np.asarray(ahead, float) @ u)
    f /= np.linalg.norm(f)
    s = np.cross(u, f)
    L = np.asarray(line, float)
    a = (start + np.linspace(0, arc, n + 1)) * 2 * np.pi
    P = np.asarray(c, float) + (np.sin(a)[None, :, None] * s * wide + np.cos(a)[None, :, None] * f * deep) * L[:, :1, None] + u * L[:, 1:, None]
    k, m = len(L), n + 1
    i, j = np.meshgrid(np.arange(n), np.arange(k - 1))
    q = (j * m + i).ravel()
    T = np.concatenate([np.stack([q, q + 1, q + m], 1), np.stack([q + 1, q + m + 1, q + m], 1)])
    P = P.reshape(-1, 3)
    far = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1)
    T = T[far > 1e-10]
    N = wear.ring_normals(P, T, m) if arc == 1 else normals(P, T)
    mid = np.asarray(c, float) + u * L[:, 1].mean()
    if (N * (P - mid)).sum() < 0:
        T, N = T[:, ::-1], -N
    col = np.outer(np.ones(len(P)) if shade is None else np.repeat(np.asarray(shade, float), m), colour)
    U = np.stack([np.tile(a, k) * L[:, 0].max(), np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))], m)], 1)
    return made(P, T, N, U, col, weave, rough, W)


def rivet(c, o, r, colour, W):
    """the head of a rivet: a low cone of five sides"""
    o = np.asarray(o, float) / np.linalg.norm(o)
    s = np.cross(o, [0, 1, .01])
    s /= np.linalg.norm(s)
    u = np.cross(o, s)
    a = np.linspace(0, 2 * np.pi, 6)[:5]
    P = np.concatenate([[c + o * r * .7], c + (np.cos(a)[:, None] * s + np.sin(a)[:, None] * u) * r])
    T = np.array([[0, 1 + i, 1 + (i + 1) % 5] for i in range(5)])
    if np.cross(P[1] - P[0], P[2] - P[0]) @ o < 0:
        T = T[:, ::-1]
    return made(P, T, np.tile(o, (6, 1)), P[:, :2] * .1, colour, 'plain', .4, W, metal=.9)


def rod(line, r, sides, colour, weave, rough, W, metal=0., cap=True, up=(0, 1, 0)):
    P, T, N, U = tube(np.asarray(line, float), r, sides, up=up, cap=cap)
    return made(P, T, N, U * .05, colour, weave, rough, W, metal=metal)


def ellipse(k, level):
    """points round: `k` near by, a third of them far off"""
    return k if level < 2 else max(6, k // 2)


# ---------------------------------------------------------------- the body itself

def head(g, c, level, stubble=.5, flush=1., hair=True):
    """a weathered face, painted on its points: sockets, brows, lips, stubble, and hair cut short above the ears"""
    f = g.face
    P = f.P
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]

    def spot(cx, cy, r, ry=None):
        return np.exp(-((x - cx) / r) ** 2 - ((y - cy) / (ry or r)) ** 2) * (z > -20)
    s = np.ones((len(P), 3))
    s *= 1 - spot(31, 2, 17, 12)[:, None] * [.30, .38, .40]
    s *= 1 + flush * (spot(40, -34, 17) + 1.2 * spot(0, -36, 12))[:, None] * [.10, -.12, -.14]
    lip = np.exp(-((y - g.seam) / 6.5) ** 2) * step(27, 18, x) * (z > 0)
    s *= 1 - lip[:, None] * [.16, .42, .42]
    s *= 1 - .45 * (np.exp(-((y - g.seam) / 1.8) ** 2) * step(26, 20, x) * (z > 0))[:, None]
    jaw = step(-36, -50, y) * step(-66, -40, z) * step(-140, -112, y) * (1 - lip)
    lipover = np.exp(-((y - g.seam - 13) / 7) ** 2) * step(26, 16, x) * (z > 0)
    s *= 1 - stubble * np.maximum(jaw, lipover)[:, None] * [.36, .32, .26]
    s *= 1 + .05 * ripple(P / 1000, np.array([60., 60, 60]), 5)[:, None]
    if hair:
        h = np.maximum(step(50, 58, y), step(-32, -44, z) * step(8, 16, y))
        h = np.maximum(h, step(-96, -108, z) * step(-78, -66, y))
        s = s * (1 - h[:, None]) + h[:, None] * np.asarray(c['hair']) / g.skin
    p = made(P, f.T, f.N, P[:, :2] / 1000, s, 'pores', .62, np.zeros(28) + 1.)
    p.slot = 'skin'
    out = [g.neck(g.placed(p))]
    if level < 2:
        for e in g.eyes:
            R = g.radius + .25
            # (as wide as in the named people's eyes, seen.py: an iris half that size is a stare)
            for a0, a1, col, rough in ((0, 11.5, (.012, .010, .010), .16), (11.5, 28, c['iris'], .2), (28, 58, (.40, .36, .32), .32)):
                q = lathed(e, [(R * np.sin(np.radians(a)), R * np.cos(np.radians(a))) for a in ((a0, a1) if a1 < 50 else (a0, 42, a1))], 9, col, 'plain', rough, bone((HEAD, 1)), axis=(0, 0, 1), ahead=(0, 1, 0))
                q.whole = a1 < 50  # (small and dark: the first thing `slim` would take, and then the eye is white)
                out.append(g.placed(q))
        out += [g.placed(q) for q in brows(g, c)]
    return out


def brows(g, c):
    """two heavy brows, a strip each"""
    out = []
    for s in (1, -1):
        rows = []
        for k, (h, up) in enumerate(((5.5, 1.5), (1.5, 4.6), (-4, 1.))):
            rows.append([np.array([s * x_, y_ + h * w, 0]) for x_, y_, w in ((10, 14, 1.), (20, 18.5, 1.05), (32, 20.5, .9), (44, 16, .5))])
        R = np.array(rows)
        for r_, up in zip(R, (1., 3.6, 1.)):
            for p in r_:
                p[2] = g.front(p[0], p[1]) + up
        F = R.reshape(-1, 3)
        T = np.array([[j * 4 + i, j * 4 + i + 1, j * 4 + i + 4] for j in range(2) for i in range(3)] + [[j * 4 + i + 1, j * 4 + i + 5, j * 4 + i + 4] for j in range(2) for i in range(3)])
        N = normals(F, T)
        if N[:, 2].sum() < 0:
            T, N = T[:, ::-1], -N
        out.append(made(F, T, N, F[:, :2] / 1000, c['hair'], 'strands', .8, bone((HEAD, 1))))
    return out


def patch(g, where, up, colour, weave, rough, folds=0., ends=6.):
    """a layer over part of the head's skin: a beard, cropped hair, a coif"""
    f = g.face
    m = where(f.P)
    q = take(f, m > 0)
    P = q.P + q.N * ((up(q.P) if callable(up) else up) * step(0, ends, where(q.P)))[:, None]
    if folds:
        P = P + q.N * (folds * ripple(P / 1000, np.array([90., 40, 90]), 4))[:, None]
    N = normals(P, q.T)
    p = made(P, q.T, N, P[:, :2] / 1000, np.outer(1 + .2 * ripple(P / 1000, np.array([160., 50, 160]), 9), colour), weave, rough, bone((HEAD, 1)))
    return g.neck(g.placed(p))


def beard(g, c, level, full=13., long_=0., colour='hair'):
    """low on the cheeks, up before the ears, and open round the lips (as high as the nose all across, it was a black mask from 5 m)"""
    q = patch(g, lambda P: np.minimum.reduce([(np.interp(np.abs(P[:, 0]), [0, 16, 26, 34, 50, 60, 72], [g.seam + 17, g.seam + 15, g.seam + 3, g.seam - 6, -56, -30, -6]) - P[:, 1]) * .8, P[:, 2] + 66, P[:, 1] + 138, np.hypot(P[:, 0] / 2.6, P[:, 1] - g.seam) - 7.5]), full, c[colour], 'strands', .85, folds=3.)
    return [q]


def crop(g, c, level, full=7.):
    """hair at the back and the sides, as much as shows under a hat"""
    return [patch(g, lambda P: np.minimum(np.maximum(np.minimum(P[:, 1] - 12, -34 - P[:, 2]), np.minimum(P[:, 1] + 74, -98 - P[:, 2])), 66 - P[:, 1]), full, c['hair'], 'strands', .85, folds=2.)]


def hands(g, c, level, glove=None, curl=.50, top=1.29):
    """hands and forearms, half shut. `glove`: the name of their colour"""
    t = g.t
    P = t.P + g.grip * curl
    m = (t.W[:, 5:11].sum(1) > .3) & (P[:, 1] < (.962 if glove else top)) & (np.abs(P[:, 0]) > .12)
    N = normals(P, t.T)
    base = made(P, t.T, N, np.stack([np.arctan2(P[:, 0] - np.sign(P[:, 0]) * SX, P[:, 2]) * .05, P[:, 1]], 1), np.ones(3) if not glove else c[glove], 'leather' if glove else 'pores', .55 if glove else .62, t.W)
    p = take(base, m)
    if not glove:
        knuckle = step(.90, .86, p.P[:, 1])
        p.more['color'][:, :3] *= 1 + knuckle[:, None] * [.04, -.10, -.12]
        p.slot = 'skin'
        return [p]
    return [p] + town.gauntlets(t, c[glove], level, high=.45)


# ---------------------------------------------------------------- clothes

def shirt(g, c, level, open_to=1.485, roll=1.235, low=1.0):
    """a work shirt with its sleeves rolled"""
    return town.shirt(g.t, c['shirt'], c['brass'], level, open_to=open_to, roll=roll, low=low, band=False, wide=.014, full=.004, buttons=False)


def sleeves(g, c, level, off=.010, dye='shirt', weave='linen', full=0., cuff=.955, hole=1.):
    """long sleeves alone, for under plate or a coat's cape"""
    t, out = g.t, []
    for s, bones in ((1, (5, 6, 7)), (-1, (8, 9, 10))):
        def fold(p):
            y, a = p[:, 1], np.arctan2(p[:, 0] - s * SX, p[:, 2])
            e = step(1.40, 1.30, y) * step(cuff - .02, cuff + .06, y)
            return e * (.0045 * np.sin(y * 115 + 1.3 * np.sin(a + s) + 2 * np.sin(y * 27 + a)) + .004 * ripple(p, np.array([26., 16, 26]), 13 + s))
        q = t.cloth((t.W[:, list(bones)].sum(1) > .02) & (t.P[:, 1] > cuff - .03), lambda p: off + full * step(1.42, 1.28, p[:, 1]) * step(cuff - .01, cuff + .09, p[:, 1]), c[dye], weave, .9, ease=10, fold=fold, centre=lambda p: np.array([s * SX, 0]))
        # (inward it ends at the armhole: what is worn on the trunk goes on from there)
        out.append(clip(q, np.minimum(q.P[:, 1] - cuff, s * q.P[:, 0] - np.interp(q.P[:, 1], [1.25, 1.33, 1.45], [.0, .150 * hole, .125 * hole]))))
    return out


def body_cloth(g, c, level, off=.008, dye='shirt', low=1.0):
    """the trunk of a shirt, buttoned to the neck: what shows between a coat's fronts or round the edges of plate"""
    t = g.t
    q = t.cloth(t.trunk & (t.P[:, 1] > low - .03) & (t.P[:, 1] < 1.60), lambda p: off, c[dye], 'linen', .88, ease=9, fold=lambda p: .0026 * ripple(p, np.array([28., 11, 20]), 5))
    x, y, z = np.abs(q.P[:, 0]), q.P[:, 1], q.P[:, 2]
    return [clip(q, np.minimum(y - low, np.where(y > 1.46 + .07 * step(.01, -.03, z), (np.hypot(x / .064, (z + .004) / .074) - 1) * .07, 1.)))]


def trousers(g, c, level, into=.36, room=.004, blouse=.0):
    return wear.trousers(g.t, c['trousers'], into=into, top=1.04, room=room, blouse=blouse)


def boots(g, c, level, top=.40, blunt=.2, colour='boots'):
    return wear.boots(g.t, c[colour], top=top, blunt=blunt)


def shanks(g, level, low, high, off, colour, weave, rough, fold=None, ahead=None, metal=False):
    """a layer round both shins, from `low` to `high`; `ahead`: only so far round from the front"""
    t, out = g.t, []
    for s, b in ((1, 12), (-1, 15)):
        q = t.cloth((t.W[:, [b, b + 1]].sum(1) > .6) & (t.P[:, 1] < high + .06) & (t.P[:, 1] > low - .06), lambda p: off + .010 * step(.20, .36, p[:, 1]), colour, weave, rough, ease=20,
                    fold=None if fold is None else lambda p: fold(p, np.arctan2(p[:, 0] - s * .1, p[:, 2] + .02) * s), centre=lambda p: np.array([s * .1, 0]))
        k = np.minimum(q.P[:, 1] - low, high - q.P[:, 1])
        if ahead is not None:
            k = np.minimum(k, (ahead - np.abs(np.arctan2(q.P[:, 0] - s * .1, q.P[:, 2] + .03))) * .08)
        q = clip(q, k)
        out.append(wear.hem(q, .005, lip=.003, dark=.7) if metal and level < 2 else q)
    return out


def puttees(g, c, level, low=.115, high=.395):
    """long strips of cloth wound round the shin from the boot to the knee"""
    def wound(p, a):
        k = (p[:, 1] / .042 + a / (2 * np.pi)) % 1
        return .0055 * (k - .5)
    return shanks(g, level, low, high, .017, c['canvas'] * 1.25, 'canvas', .95, wound)


def greaves(g, c, level, low=.13, high=.43):
    """a plate over the front of each shin"""
    return [tin(q, seed=11 + i) for i, q in enumerate(shanks(g, level, low, high, .026, c['tin'], 'plain', .42, ahead=1.5, metal=True))]


def leg_points(g, b):
    """the skin of one leg, whose bones start at `b`: what is worn on it moves with this and nothing else"""
    return g.t.W[:, [b, b + 1, b + 2]].sum(1) > .6


def leg_drum(g, s):
    """how far out one trouser leg is at each turn and height"""
    q = g.once('one leg', lambda: wear.trousers(g.t, np.ones(3) * .3, into=.36, top=1.04, room=.016))[0]
    q = take(q, (q.P[:, 0] * s > .004) & (q.P[:, 1] < .97))
    return Drum(q.P, q.T, cx=s * .1, cz=-.01, low=.36, high=.97).ease(2)


def stripes(g, c, level, at=(1.57,), wide=.016, colour='accent', low=.40, high=.93):
    """strips sewn down each trouser leg; `at`: how far round from the front, outward"""
    out = []
    for s, b in ((1, 11), (-1, 14)):
        d = g.once(f'leg {s}', lambda: leg_drum(g, s))
        for a in at if level < 2 else at[-1:]:
            rows = []
            for y in np.linspace(high, low, 7 if level < 2 else 3):
                m = d.at(a * s, y, .006)
                side = np.array([np.cos(a * s), 0, -np.sin(a * s)]) * wide / 2
                rows.append([m - side, m + side])
            out.append(town.outward(sheet(rows, c[colour], 'plain', .8, g.t, W=g.t.weights(np.array(rows).reshape(-1, 3), only=leg_points(g, b)))))
    return out


def knees(g, c, level, sides=(1, -1)):
    """a round plate strapped over the knee"""
    out = []
    for s in sides:
        d = g.once(f'leg {s}', lambda: leg_drum(g, s))
        b = 11 if s > 0 else 14
        w = bone((b, .5), (b + 1, .5))
        line = [(0, .020), (.034, .015), (.058, .002), (.064, -.016)] if level < 2 else [(0, .020), (.060, -.010)]
        out.append(tin(lathed(d.at(.10 * s, .52, .012), line, 10 if level < 2 else 5, c['tin'], 'plain', .42, w, axis=(s * .1, .05, 1.), ahead=(0, 1, 0), wide=1., deep=1.2), seed=21))
    return out


def chaps(g, c, level, low=.075, colour='tan'):
    """leather over the front and outside of the legs, down over the boots, fringed along the seam"""
    t, out = g.t, []
    for s, b in ((1, 11), (-1, 14)):
        q = t.cloth((t.W[:, [0, b, b + 1, b + 2]].sum(1) > .5) & (t.P[:, 0] * s > -.01) & (t.P[:, 1] > low - .05) & (t.P[:, 1] < 1.0), lambda p: .026 + .016 * step(.72, .60, p[:, 1]) + .012 * step(.30, .08, p[:, 1]), c[colour], 'leather', .72, ease=26,
                    fold=lambda p: .004 * ripple(p, np.array([18., 7, 18]), 31 + s), centre=lambda p: np.array([s * .1, 0]))
        a = np.arctan2((q.P[:, 0] - s * .1) * s, q.P[:, 2] + .01)  # 0 ahead, outward up to pi, inward below nought
        y = q.P[:, 1]
        inward = np.interp(y, [.45, .74, .90], [-1.9, -1.2, .1])
        k = np.minimum.reduce([(a - inward) * .09, (2.5 - a) * .09, y - low, .94 + .03 * np.clip(a, 0, 1.6) - y])
        q = clip(q, np.where(np.abs(a) > 3.0, -.01, k))
        out.append(q)
        if level < 2:
            d = Drum(q.P, q.T, cx=s * .1, cz=-.01, low=low, high=.95).ease(1)
            P, T = [], []
            for y0 in np.linspace(.88, .16, 17):
                m = len(P)
                p = d.at(1.62 * s, y0, .002)
                P += [p + [0, .020, 0], p - [0, .020, 0], p + [s * .040, -.040, -.012]]
                T.append([m, m + 1, m + 2])
            P, T = np.array(P), np.array(T)
            out.append(town.outward(made(P, T, normals(P, T), P[:, :2], c[colour] * .8, 'leather', .8, t.weights(P, only=leg_points(g, b)))))
    return out


def legs_of(g):
    return g.once('legs', lambda: wear.trousers(g.t, np.ones(3) * .3, into=.36, top=1.04, room=.004))


def belt(g, c, level, y=.985, wide=.050, out=.010, shells=False, tilt=.012):
    """a broad belt and its buckle; `shells`: a row of cartridges round it"""
    d = cover_of(legs_of(g), low=.85, high=1.15).ease(3)
    n = 26 if level < 2 else 12
    parts = [wear.strap(d, g.t, y, y + .012, wide, wide, c['belt'], out=out, tilt=tilt, n=n)]
    if level < 2:
        parts.append(wear.buckle(d.at(0., y, out + .009), [0, 0, 1], wide * 1.25, wide * 1.08, .0045, c['brass'], g.t))
    if shells:
        for a in np.linspace(.35, 2 * np.pi - .35, 26 if level < 2 else 9):
            p = d.at(a, y + .012 * (1 - np.cos(a)) / 2 + tilt * np.sin(a), out + .010)
            parts.append(rod([p - [0, .021, 0], p + [0, .021, 0]], .0062 if level < 2 else .012, 4 if level < 2 else 3, c['brass'], 'plain', .35, bone((HIPS, 1)), metal=1.))
    return parts


def holsters(g, c, level, many=1, right=.925):
    """a pouch on each thigh, and the grip of the revolver in it: that rides on the gun's own bone and goes when it is drawn"""
    out = []
    for s, b in ((-1, GUN_R), (1, GUN_L))[:many]:
        out += wear.holster(g.t, c['leather'], side=s, y=right)
        a = np.array([s * .221, right + .012, -.004])
        out.append(rod([a, a + [0, .030, -.006], a + [0, .052, -.026], a + [0, .060, -.052]], [(.009, .013), (.010, .015), (.010, .014), (.011, .013)], 6 if level < 2 else 4, c['wood'], 'plain', .45, bone((b, 1)), up=(1, 0, 0)))
        if level < 2:
            out.append(rod([a - [0, .03, 0], a + [0, .012, 0]], .014, 6, c['iron'], 'plain', .4, bone((b, 1)), metal=.9))
    return out


def long_coat(g, c, level, hem=.44, flare=.070, shut=False, weave='wool', brass=True, collar=True, cape=False):
    """a coat to the calf (or `hem`), belted by whatever is worn over it; `shut`: buttoned to the neck"""
    t = g.t
    if shut:
        stands = lambda y: (np.interp(y, [.4, .92, 1.0, 1.5], [.30, .10, .03, .03]),) * 2
    else:
        stands = lambda y: (np.interp(y, [.4, .9, 1.05, 1.25, 1.42, 1.5], [.70, .52, .34, .30, .46, .56]),) * 2
    over = coat.coat(t, c['coat'], level, cut=dict(open=stands, hem=hem, flare=flare, weave=weave))
    d = cover_of([over[4]] + over[5:7], low=.74).ease(2)
    out = list(over)
    if not shut:
        edge = lambda y: float(np.interp(y, [1.12, 1.25, 1.42, 1.5], [.040, .044, .064, .074]))
        wide = lambda y: float(np.interp(y, [1.13, 1.24, 1.37, 1.425, 1.43, 1.50], [.002, .040, .072, .080, .054, .050]))
        out += town.lapels(t, d, c['coat'], weave, edge, wide, 1.478, 1.135, level)
    if collar:
        q = town.flat_collar(t, over[:5], c['coat'], weave, level, broad=.060)
        q.more['color'][:, :3] *= .85
        out.append(q)
    if brass and level < 2:
        for y in (1.37, 1.29, 1.21, 1.13):
            for s in (1, -1):
                out.append(rivet(d.at_x(s * (.050 if shut else .098), y, .007), [s * .3, 0, 1], .0095, c['brass'], trunk_bones(np.array([[0, y, 0]]))[0]))
    return out


def poncho(g, c, level, hem=.80, side=0.):
    """a blanket with a hole for the head: it falls from the shoulders, striped and fringed. `side`: room for elbows"""
    t = g.t
    whole = g.once('sleeved', lambda: sleeves(g, {'shirt': np.ones(3)}, level, off=.012) + body_cloth(g, {'shirt': np.ones(3)}, level))
    globe = coat.Globe(np.concatenate([p.P for p in whole]), np.concatenate([p.T + n for p, n in zip(whole, np.r_[0, np.cumsum([len(p.P) for p in whole])])]), (0, 1.36, -.01), ease=5)
    n = 30 if level < 2 else 16
    a = np.linspace(0, 2 * np.pi, n + 1)
    # the way down each side: over the shoulder, then straight down from the widest place
    el = np.linspace(1.35, -1.3, 110)
    d = np.stack([np.sin(a)[:, None] * np.cos(el), np.tile(np.sin(el), (n + 1, 1)), np.cos(a)[:, None] * np.cos(el)], -1)
    S = globe.at(d, .016)
    r, y = np.hypot(S[..., 0], S[..., 2] + .01), S[..., 1]
    r = np.maximum.accumulate(r, 1)
    out, bands = [], [(0, .30, 'coat', 4), (.30, .36, 'accent', 1), (.36, .40, 'coat', 1), (.40, .43, 'accent', 1), (.43, .74, 'coat', 3), (.74, .80, 'accent', 1), (.80, 1., 'coat', 2)]
    if level == 2:
        bands = [(0, .30, 'coat', 2), (.30, .42, 'accent', 1), (.42, .74, 'coat', 1), (.74, .80, 'accent', 1), (.80, 1., 'coat', 1)]
    low = hem + .05 * np.cos(a * 2) + .055 * np.abs(np.sin(a)) ** 3  # (long before and behind, short over the hands)

    def ring(v):
        P = np.zeros((n + 1, 3))
        for i in range(n + 1):
            k0 = int(np.argmax(r[i] > .082))
            far = np.r_[0, np.cumsum(np.hypot(np.diff(r[i, k0:]), np.diff(y[i, k0:])))]
            yy = y[i, k0:]
            stop = np.interp(-low[i], -yy, far)
            q = np.interp(v * stop, far, np.arange(len(far)))
            rr = np.interp(q, np.arange(len(far)), r[i, k0:]) + .012 * v ** 2 * np.sin(a[i] * 8 + .6) + .02 * v ** 2 + side * abs(np.sin(a[i])) ** 3 * step(.25, .6, v)
            P[i] = [np.sin(a[i]) * rr, np.interp(q, np.arange(len(far)), yy), np.cos(a[i]) * rr - .01]
        return P

    def bones(P):
        w = trunk_bones(P)
        arm = step(.14, .23, np.abs(P[:, 0])) * step(1.05, 1.40, P[:, 1])
        for s, b in ((1, 5), (-1, 8)):
            k = arm * (P[:, 0] * s > 0) * .55
            w *= (1 - k)[:, None]
            w[:, b] += k
        return w
    for v0, v1, dye, k in bands:
        rows = [ring(v) for v in np.linspace(v0, v1, k + 1)]
        F = np.array(rows).reshape(-1, 3)
        shade = np.concatenate([(1 + .16 * np.sin(a * 8 + .6) * v) for v in np.linspace(v0, v1, k + 1)])
        q = sheet(rows, c[dye], 'wool', .95, t, loop=True, both=True, shade=shade, W=bones(F))
        out.append(town.outward(q))
    if level < 2:  # the fringe: every other strand of it, a thin tooth each
        e = ring(1.)
        P, T = [], []
        for i in range(n):
            for h in (0., .5):
                p, q = e[i] * (1 - h) + e[i + 1] * h, e[i] * (.62 - h) + e[i + 1] * (.38 + h)
                m = len(P)
                P += [p, q, (p + q) / 2 - [0, .042, 0]]
                T.append([m, m + 2, m + 1])
        P = np.array(P)
        out.append(town.outward(made(P, np.array(T), normals(P, np.array(T)), P[:, :2], np.asarray(c['coat']) * .8, 'wool', .95, bones(P))))
    return out


def sash(g, c, level, y=.995, side=1):
    """a wide cloth wound round the waist, its two ends hanging at the hip"""
    d = cover_of(legs_of(g), low=.85, high=1.15).ease(4)
    n = 26 if level < 2 else 12
    a = np.linspace(0, 2 * np.pi, n + 1)
    rows, shade = [], []
    for v in np.linspace(0, 1, 8 if level < 2 else 3):
        f = np.sin(v * np.pi * 3.4 + .8 * np.sin(a + 1) + .4 * np.sin(a * 3))
        rows.append(d.at(a, 0 * a + y + .055 - .11 * v + .010 * np.sin(a), .008 + .010 * np.sin(np.pi * v) ** .5 + .0035 * f))
        shade.append(1 + .28 * f)
    out = [town.outward(sheet(rows, c['accent'], 'linen', .88, g.t, loop=True, shade=np.concatenate(shade), W=np.tile(bone((HIPS, .85), (SPINE, .15)), (len(rows) * (n + 1), 1))))]
    a0 = side * .95
    o = np.array([np.sin(a0), 0, np.cos(a0)])
    s = np.array([o[2], 0, -o[0]])
    p0 = d.at(a0, y - .01, .020)
    m, k = (4, 7) if level < 2 else (2, 2)
    for turn, long_ in ((.10, .36), (-.16, .28)):
        rows, shade = [], []
        for v in np.linspace(0, 1, k + 1):
            w = .018 + .045 * v ** .7
            u = np.linspace(-1, 1, m + 1)
            rows.append([p0 + s * (turn * long_ * v + q * w) - [0, long_ * v + .02 * abs(q) * v, 0] + o * (.012 + .05 * v + .007 * np.sin(q * 4 + v * 3)) for q in u])
            shade.append(1 + .25 * np.sin(u * 4 + v * 3))
        F = np.array(rows).reshape(-1, 3)
        h = step(y - .02, y - .25, F[:, 1])[:, None]
        W = bone((HIPS, 1)) * (1 - h) + bone((COAT_L if side > 0 else COAT_R, 1)) * h
        out.append(town.outward(sheet(rows, c['accent'], 'linen', .88, g.t, both=True, shade=np.concatenate(shade), W=W)))
    return out


def mask(g, c, level, tail=True):
    """the gang's red kerchief: over the nose, tied behind, its point down on the chest"""
    d = g.once('head drum', lambda: Drum(g.placed(g.face_piece()).P, g.face.T, cz=.002, low=1.45, high=1.86, H=160)).ease(3)
    n = 28 if level < 2 else 12
    a = np.linspace(-np.pi, np.pi, n + 1)
    deg = np.degrees(np.abs(a))
    top = 1.705 + np.interp(deg, [0, 12, 30, 60, 100, 180], [-13, -19, -26, -32, -46, -58]) / 1000
    low = 1.705 + np.interp(deg, [0, 28, 60, 110, 180], [-212 if tail else -150, -160, -124, -104, -96]) / 1000
    rows, shade, hold = [], [], 0
    k = 9 if level < 2 else 4
    for v in np.linspace(0, 1, k + 1):
        y = top + (low - top) * v
        hold = np.maximum(hold * .985, d.rad(a, y))
        f = np.sin(v * 13 + 2.2 * np.cos(a) + 3 * np.sin(np.abs(a)))
        rows.append(d.c + np.stack([np.sin(a) * (hold + .004 + .0022 * f), y, np.cos(a) * (hold + .004 + .0022 * f)], 1))
        shade.append(1 + .22 * f * step(0, .15, v))
    F = np.array(rows).reshape(-1, 3)
    out = [town.outward(sheet(rows, c['accent'], 'linen', .9, g.t, loop=True, both=True, shade=np.concatenate(shade), W=g.neck_bones(F)), (0, 0, .002))]
    if level < 2:
        p = d.at(np.pi, 1.640, .010)
        out.append(made(*[q for q in grid(6, 3, lambda u, v: p + np.array([.015 * np.sin(v * np.pi) * np.cos(u * 2 * np.pi), .013 * np.cos(v * np.pi), -.010 * np.sin(v * np.pi) * np.sin(u * 2 * np.pi)]))], c['accent'], 'linen', .9, bone((HEAD, 1))))
        for s in (1, -1):
            r = [[p + [s * (.006 + .020 * v) + q * (.006 + .012 * v), -.012 - .085 * v, -.006 - .012 * v] for q in (-1, 0, 1)] for v in (0, .5, 1)]
            out.append(sheet(r, c['accent'], 'linen', .9, g.t, both=True, W=g.neck_bones(np.array(r).reshape(-1, 3))))
    return out


# ---------------------------------------------------------------- hats and helms

def hat(g, c, level, style='outlaw', band='accent'):
    """any hat of wear.HATS"""
    return g.on(wear.hat(c['hat'], c[band], style, .5 if level < 2 else .25), HAT)


def kepi(g, c, level, band='leather'):
    """a soldier's cap: a soft crown that leans forward, a short peak"""
    tall = float(g.skull(np.array([0, 1., 0]))) + C[1] + 5
    q = heads.lamp_cap(g.skull, c['hat'], c[band], .5 if level < 2 else .25, lamp=False, peak_=38., drop=15., tall=tall, panels=0, weave='wool', stiff=np.array([.030, .024, .021]))
    for p in q[:1]:
        p['P'][:, 2] += 9 * step(40, tall, p['P'][:, 1])
    return g.on(q, HAT)


SLIT = 14.  # half the great helm's eye slit, mm


def great_helm(g, c, level):
    """a boiler turned upside down: straight sides, a flat lid, one slit to look through, a red band"""
    n = ellipse(24, level)
    W, mid = bone((HEAD, 1)), np.array([0, 0, C[2] + 8])
    k = dict(ahead=(0, 0, 1), wide=.90, deep=1.04)
    out = []
    for line, dye, more in ((((121, -142), (119, -138), (113, -SLIT - 2)), 'tin', {}), (((115, 22), (113, 54)), 'accent', {}), (((113, 54), (111, 128), (108, 133), (0, 136)), 'tin', {})):
        out.append(tin(lathed(mid, line, n, c[dye], 'plain', .4, W, **k, **more), metal=.85 if dye == 'tin' else .2))
    for a0, a1 in ((.14, .86),):  # (behind the slit's ends the band runs round)
        out.append(tin(lathed(mid, ((113, -SLIT - 2), (115, 22)), n, c['tin'], 'plain', .4, W, **k, arc=a1 - a0, start=a0)))
    out.append(lathed(mid, ((101, -SLIT - 8), (101, 30)), ellipse(12, level), (.006, .005, .005), 'plain', .9, W, **k, arc=.34, start=-.17))
    if level < 2:
        out.append(tin(lathed(mid + [0, -62, 0], ((117, -76), (121, -74), (119, 76), (113, 78)), 2, c['tin'] * .8, 'plain', .45, W, **k, arc=.036, start=-.018)))
        for a in np.arange(12) / 12 * 2 * np.pi + .26:
            for y, r in ((-130, 120), (62, 114)):
                p = mid + [np.sin(a) * r * .90, y, np.cos(a) * r * 1.04]
                out.append(rivet(p, [np.sin(a), 0, np.cos(a)], 5.2, c['tin'] * .7, W))
    return [g.placed(p) for p in out]


def dome_helm(g, c, level, crest=False, brim=0., cheeks=True):
    """a round helm on the skull; `crest`: a raised comb; `brim`: a turned-out edge all round, mm"""
    n = ellipse(22, level)
    W, mid = bone((HEAD, 1)), np.array([0, 0, C[2] + 2])
    k = dict(wide=.86, deep=1.0)
    top = float(g.skull(np.array([0, 1., 0]))) + C[1] + 12
    ring = [(118 * np.cos(e), 34 + (top - 34) * np.sin(e)) for e in np.linspace(0, np.pi / 2, 7 if level < 2 else 4)]
    ring[-1] = (0, top)
    out = [tin(lathed(mid, ring, n, c['tin'], 'plain', .4, W, **k)), tin(lathed(mid, ((117, 26), (122, 28), (122, 44), (117, 47)), n, c['tin'] * .75, 'plain', .45, W, **k))]
    if brim:
        out.append(tin(lathed(mid, ((118, 32), (118 + brim * .6, 24), (118 + brim, 12)), n, c['tin'] * .95, 'plain', .42, W, **k)))
        q = lathed(mid, ((118, 31), (118 + brim * 1.5, 14)), 6 if level < 2 else 3, c['tin'] * .9, 'plain', .42, W, **k, arc=.30, start=-.15)
        out.append(tin(q))
    if cheeks:  # the neck guard, down over the ears and the nape
        out.append(tin(lathed(mid, ((117, 30), (114, -20), (116, -66), (124, -84)), n, c['tin'] * .95, 'plain', .42, W, **k, arc=.62, start=.19)))
    if crest:
        m = 12 if level < 2 else 5
        e = np.linspace(-.25, np.pi + .1, m + 1)
        rows = []
        for side, h in ((-1, 0), (-.6, 1), (.6, 1), (1, 0)):
            r = 118 * 1.0 + h * (12 + 16 * np.sin(e).clip(0) ** 1.5)
            rows.append(np.stack([np.full(m + 1, side * 5.), 34 + (top - 34 + h * 26) * np.sin(e), mid[2] + r * np.cos(e)], 1))
        out.append(tin(town.outward(sheet(rows, c['tin'] * 1.05, 'plain', .38, g.t, W=np.tile(W, (4 * (m + 1), 1))), (0, 30, mid[2]))))
    if level < 2:
        for a in np.arange(9) / 9 * 2 * np.pi:
            out.append(rivet(mid + [np.sin(a) * 123 * .86, 36, np.cos(a) * 123], [np.sin(a), 0, np.cos(a)], 4.6, c['tin'] * .7, W))
    return [g.placed(p) for p in out]


def plume(g, c, level):
    """red horsehair from the crest, blown back"""
    r = np.random.default_rng(4)
    top = float(g.skull(np.array([0, 1., 0]))) + C[1] + 38
    out = []
    for i in range(10 if level < 2 else 5):
        s = r.uniform(-1, 1)
        long_ = r.uniform(250, 390)
        v = np.linspace(0, 1, 6 if level < 2 else 3)
        line = np.stack([s * (6 + 52 * v) + 14 * np.sin(v * 5 + i), top + 92 * np.sin(v * 2.5) * r.uniform(.55, 1.1) - 90 * v ** 2 * r.uniform(.3, 1.3), C[2] + 30 - 25 * i / 11 - long_ * v], 1)
        w = np.interp(v, [0, .35, .8, 1], [10, 25, 17, 2]) * (1.5 if level == 2 else 1)
        out.append(rod(line, np.stack([w, w * .45], 1), 4 if level < 2 else 3, np.asarray(c['accent']) * r.uniform(.8, 1.15), 'strands', .8, bone((HEAD, 1)), cap=False))
    return [g.placed(p) for p in out]


# ---------------------------------------------------------------- tin

def breastplate(g, c, level, out=.022, low=1.05, back=True, slash=True, rivets=True, side=1., wide=1., high=0.):
    """a chest and back beaten out of boiler tin, the gang's red stroke across it"""
    t = g.t
    q = t.cloth(t.trunk & (t.P[:, 1] > low - .04) & (t.P[:, 1] < 1.52), lambda p: out + .010 * np.exp(-((p[:, 1] - 1.33) / .10) ** 2) * (p[:, 2] > 0) + .006 * step(1.12, low, p[:, 1]), c['tin'], 'plain', .42, ease=30)
    x, y, z = np.abs(q.P[:, 0]), q.P[:, 1], q.P[:, 2]
    arm = (np.interp(y, [1.27, 1.30, 1.335, 1.38, 1.43, 1.49], [.40, .22, .160, .138, .128, .124]).clip(None, side) - x / wide)
    neck = np.where(z > 0, np.interp(x / wide, [0, .05, .085, .12], [1.405, 1.415, 1.455, 1.475]) + high - y, 1.455 + high - y)
    q = wear.hem(clip(q, np.minimum.reduce([arm, neck, y - low - .010 * np.cos(np.arctan2(q.P[:, 0], z) * 2), 1. + 0 * y if back else z + .01])), .006, lip=.004, dark=.7)
    parts = [tin(q)]
    d = cover_of([q], low=low, high=1.5).ease(1)
    if slash:
        m = 8 if level < 2 else 3
        rows = [[d.at_x(x_, y_ + h, .0050) for x_, y_ in zip(np.linspace(-.105, .112, m + 1), np.linspace(1.215, 1.345, m + 1))] for h in (.024, .012, -.012, -.024)]
        s = town.outward(sheet(rows, c['accent'], 'plain', .7, t, W=trunk_bones(np.array(rows).reshape(-1, 3))))
        parts.append(s)
    if level < 2:
        if rivets:
            for x_, y_ in [(s * v, w) for s in (1, -1) for v, w in ((.105, 1.392), (.060, 1.392), (.128, 1.12), (.125, 1.20))]:
                p = d.at_x(x_, y_, .001)
                parts.append(rivet(p, [p[0], 0, p[2] + .01], .0075, c['tin'] * .65, trunk_bones(p[None])[0]))
        for s in (1, -1):  # straps over the shoulders
            globe = g.once('plate globe', lambda: coat.Globe(q.P, q.T, (0, 1.30, -.01), ease=3))
            parts.append(town.ribbon(globe, [[s * .092, 1.40, .10], [s * .100, 1.485, .03], [s * .100, 1.485, -.03], [s * .092, 1.41, -.10]], .034, c['leather'], t, level, out=.006, n=8))
    return parts


def pauldrons(g, c, level, sides=(1, -1), size=1., lames=3):
    """round plates over the shoulders, one lapping the next"""
    out, k = [], (12, 6) if level < 2 else (6, 4)
    for s in sides:
        mid = np.array([s * (SX - .012 + g.broad), 1.462, -.004])
        axis = np.array([s * .62, .78, 0])
        R = .098 * size
        for j in range(lames):
            e = np.linspace(np.radians(0 if j == 0 else 22 + 24 * (j - 1)), np.radians(34 + 26 * j), 4 if level < 2 else 3)
            r = R * (1 + .06 * j)
            line = [(r * np.sin(a) * (1 + .05 * (i == len(e) - 1)), r * np.cos(a) - .010 * j) for i, a in enumerate(e)]
            w = bone((5 if s > 0 else 8, .25 + .22 * j), (CHEST, .75 - .22 * j))
            q = lathed(mid, line, 2 * k[1], c['tin'] * (1 - .06 * j), 'plain', .42, w, axis=axis, wide=1.0, deep=1.12)
            out.append(tin(q, seed=5 + j))
            if level < 2 and j:
                for a in (-1.1, 0, 1.1):
                    o = np.array([np.cos(a) * s * .8, -.2, np.sin(a)])
                    u = axis / np.linalg.norm(axis)
                    f = np.cross(u, [0, 0, 1.]) * -s
                    p = mid + (f / np.linalg.norm(f) * np.cos(a) + np.array([0, 0, 1.12]) * np.sin(a)) * line[-1][0] * -1 * -1 + u * line[-1][1]
                    out.append(rivet(p, o, .007, c['tin'] * .65, w))
    return out


def skirt_plates(g, c, level, low=.66, top=1.06, rows_=3):
    """plates hung in rows from the belt to the knee, before, behind and at the sides"""
    t = g.t
    d = cover_of(legs_of(g), low=.76, high=1.2).ease(5)
    out = []
    high = (top - low) / rows_
    for j in range(rows_):
        y1 = top - j * high * .97
        for k, (a0, a1) in enumerate(((-.42, .42), (.46, 1.42), (1.46, 2.46), (-1.42, -.46), (-2.46, -1.46), (2.50, 3.78))):
            if level == 2 and k == 5 and j == rows_ - 1:
                continue
            m = 4 if level < 2 else 2
            a = np.linspace(a0, a1, m + 1)
            R, shade = [], []
            for v, o, s_ in ((0, .000, .7), (.05, .008, 1.), (.94, .012, 1.), (1., .008, .6)) if level < 2 else ((0, .004, 1.), (1., .010, .9)):
                y = y1 - v * high * 1.12
                r = d.rad(a, max(y, .82) + 0 * a) + .010 + .012 * (top - y) / (top - low) + o + .006 * (rows_ - j)
                R.append(np.stack([np.sin(a) * r, y + 0 * a, np.cos(a) * r - .01], 1))
                shade.append(np.full(m + 1, s_))
            F = np.array(R).reshape(-1, 3)
            h = (step(1.02, .72, F[:, 1]) * .55)[:, None]
            side = 1 if (a0 + a1) / 2 > 0 else -1
            leg = bone((11, 1)) * (.5 if k in (0, 5) else (side > 0)) + bone((14, 1)) * (.5 if k in (0, 5) else (side < 0))
            q = town.outward(sheet(R, c['tin'] * (.92 + .05 * ((j + k) % 3)), 'plain', .42, t, both=True, shade=np.concatenate(shade), W=bone((HIPS, 1)) * (1 - h) + leg * h))
            out.append(tin(q, seed=j * 5 + k))
            if level < 2:
                for a_ in (a0 + .10, a1 - .10):
                    r = float(d.rad(a_, max(y1 - .02, .82))) + .023 + .012 * (top - y1) / (top - low) + .006 * (rows_ - j)
                    out.append(rivet(np.array([np.sin(a_) * r, y1 - .022, np.cos(a_) * r - .01]), [np.sin(a_), 0, np.cos(a_)], .008, c['brass'] * .8, bone((HIPS, 1))))
    return out


# ---------------------------------------------------------------- what they carry

def bandolier(g, c, level, side=1, out=.016, shells=True):
    """a strap of cartridges from one shoulder to the other hip"""
    t = g.t
    globe = g.once('trunk globe', lambda: coat.Globe(t.P, t.T[t.trunk[t.T].all(1)], (0, 1.24, -.01), ease=3))
    s = side
    path = [[s * .098, 1.468, .0], [s * .085, 1.42, .10], [0, 1.24, .14], [-s * .11, 1.08, .10], [-s * .15, 1.03, .0], [-s * .10, 1.10, -.11], [0, 1.26, -.14], [s * .08, 1.42, -.10], [s * .098, 1.468, -.01]]
    q = town.ribbon(globe, path, .046, c['leather'], t, level, out=out, n=26 if level < 2 else 12)
    parts = [q]
    if shells:
        m = len(q.P) // (6 if level < 2 else 2)
        mid = (q.P[(m * 2):(m * 3)] + q.P[(m * 3):(m * 4)]) / 2 if level < 2 else (q.P[:m] + q.P[m:2 * m]) / 2
        front = np.nonzero(mid[:, 2] > .02)[0]
        line = np.array([[np.interp(k, np.arange(m), mid[:, i]) for i in range(3)] for k in np.linspace(front[0], front[-1], 15 if level < 2 else 6)])
        along = np.gradient(line, axis=0)
        for p, a in zip(line, along):
            o = (p - globe.c) * [1, .3, 1]
            u = np.cross(a, o)
            u /= np.linalg.norm(u)
            o = o / np.linalg.norm(o)
            parts.append(rod([p + o * .006 - u * .021, p + o * .006 + u * .023], .0068 if level < 2 else .012, 4 if level < 2 else 3, c['brass'], 'plain', .35, trunk_bones(p[None])[0], metal=1., up=o))
    return parts


def pack_straps(g, c, level, out=.014):
    """two straps over the shoulders to whatever is on the back"""
    t = g.t
    globe = g.once('trunk globe', lambda: coat.Globe(t.P, t.T[t.trunk[t.T].all(1)], (0, 1.24, -.01), ease=3))
    return [town.ribbon(globe, [[s * .10, 1.09, .10], [s * .098, 1.24, .13], [s * .092, 1.40, .11], [s * .092, 1.475, .02], [s * .088, 1.43, -.09], [s * .080, 1.32, -.13]], .032, c['leather'], t, level, out=out, n=14 if level < 2 else 7) for s in (1, -1)]


def keg(g, c, level):
    """a powder keg lashed to the back"""
    W = bone((CHEST, .8), (SPINE, .2))
    back = -float(g.t.drum.rad(np.pi, 1.28)) - .01
    mid = np.array([0, 1.27, back - .165])
    n = ellipse(16, level)
    k = dict(axis=(.10, 1, -.06))
    h, r = .235, .150
    line = [(0, -h + .012), (r * .80, -h + .012), (r * .82, -h), (r * .93, -h * .5), (r, 0), (r * .93, h * .5), (r * .82, h), (r * .80, h - .012), (0, h - .012)]
    if level == 2:
        line = [(0, -h), (r * .82, -h), (r, 0), (r * .82, h), (0, h)]
    q = lathed(mid, line, n, c['wood'], 'plain', .75, W, **k)
    a = np.arctan2(q.P[:, 0], q.P[:, 2] - mid[2])
    q.more['color'][:, :3] *= (1 + .18 * np.sin(a * 16) + .12 * np.sin(a * 5 + 1))[:, None]
    out = [q]
    for y, w in ((-.80, .024), (-.34, .020), (.34, .020), (.80, .024)) if level < 2 else ((-.7, .03), (.7, .03)):
        rr = np.interp(abs(y), [0, .5, 1], [r, r * .93, r * .82]) + .003
        out.append(tin(lathed(mid, ((rr - .004, y * h - w / 2), (rr + .001, y * h - w / 2), (rr + .001, y * h + w / 2), (rr - .004, y * h + w / 2)), n, c['iron'], 'plain', .5, W, **k)))
    return out + pack_straps(g, c, level)


def bedroll(g, c, level):
    """a blanket rolled over a canvas pack"""
    W = bone((CHEST, .85), (SPINE, .15))
    back = -float(g.t.drum.rad(np.pi, 1.30)) - .012
    out = []
    w, h, z = .135, .150, .105
    m = 1.24
    rows = []
    prof = ((0, -1.), (.80, -1.), (1., -.86), (1., .86), (.80, 1.), (0, 1.))
    n = 12 if level < 2 else 8
    a = np.linspace(0, 2 * np.pi, n + 1)
    box = lambda t_: np.stack([np.sign(np.cos(t_)) * np.abs(np.cos(t_)) ** .35, np.sign(np.sin(t_)) * np.abs(np.sin(t_)) ** .35], 1)
    b = box(a)
    for s_, y in prof:
        rows.append(np.stack([b[:, 0] * w * s_, m + 0 * a + y * h, back - z / 2 - .01 + b[:, 1] * z / 2 * s_], 1))
    out.append(town.outward(sheet(rows[::-1], c['canvas'], 'canvas', .92, g.t, loop=True, W=np.tile(W, (6 * (n + 1), 1))), (0, 0, back - .06)))
    mid = np.array([0, m + h + .062, back - .062])
    r = .070
    line = [(0, -.235), (r * .5, -.238), (r * .52, -.232), (r * .96, -.232), (r, -.222), (r, .222), (r * .96, .232), (r * .52, .232), (r * .5, .238), (0, .235)] if level < 2 else [(0, -.235), (r, -.225), (r, .225), (0, .235)]
    out.append(lathed(mid, line, ellipse(12, level), c['blanket'], 'wool', .95, W, axis=(1, 0, 0), ahead=(0, 0, 1), shade=[.6, .6, .9, .9, 1, 1, .9, .9, .6, .6] if level < 2 else None))
    for x in (-.12, .12):
        out.append(lathed(mid + [x, 0, 0], ((r - .002, -.014), (r + .005, -.012), (r + .005, .012), (r - .002, .014)), ellipse(12, level), c['leather'], 'leather', .6, W, axis=(1, 0, 0), ahead=(0, 0, 1)))
    return out + pack_straps(g, c, level)


def dynamite(g, c, level, y=.965):
    """red sticks thrust through the belt in front, a hand's breadth to the left"""
    d = cover_of(legs_of(g), low=.85, high=1.15).ease(3)
    out, W = [], bone((HIPS, 1))
    for i in range(6 if level < 2 else 3):
        a = (.16 + i * .165) if level < 2 else (.22 + i * .33)
        p = d.at(a, y, .030)
        lean = np.array([np.cos(a), 0, -np.sin(a)]) * (.012 * (i % 3 - 1))
        r = .0165 if level < 2 else .030
        out.append(rod([p - [0, .085, 0] - lean, p + [0, .085, 0] + lean], r, 6 if level < 2 else 4, c['stick'], 'plain', .8, W))
        if level < 2:
            out.append(rod([p + [0, .085, 0] + lean, p + [0, .112, .006] + lean, p + [.010, .126, .014] + lean], .0028, 3, c['rope'], 'linen', .9, W))
    a = np.linspace(.04, 1.10, 9 if level < 2 else 4)
    rows = [d.at(a, y + h, o) for h, o in ((.020, .010), (.018, .050), (-.018, .050), (-.020, .010))]
    out.append(town.outward(sheet(rows, c['leather'], 'leather', .6, g.t, W=np.tile(W, (4 * len(a), 1)))))
    return out
