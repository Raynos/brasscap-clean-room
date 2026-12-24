"""Parts for the people of the street (docs/v3/art/cast/townsfolk.jpg), beside those of foes.py: dresses, hair that no hat hides,
a waistcoat, braces, a tie. Each is a function (g, c, level) as docs/v3/build/people-parts.md says. Named people have files of
their own; these are whoever walks past, seen from three metres and further.
"""
import numpy as np

import coat
import foes
import friar
import frocks
import heads
import town
import wear
from body import SX
from hair import C
from kit import tube
from town import cover_of, trunk_bones
from wear import bone, made, ripple, sheet, step

HIPS, SPINE, CHEST, HEAD = 0, 1, 2, 4
COAT_B, COAT_L, COAT_R = 17, 18, 19


def waistcoat(g, c, level):
    q = wear.waistcoat(g.t, c['coat'], star=False, brass=c['brass'])
    # (the shirt came through the front of it)
    q[0] = town.clear_of(q[0], g.once('under a waistcoat', lambda: town.shirt(g.t, np.ones(3), np.ones(3), level, low=1.0, band=False, wide=.014, full=.004, buttons=False) + foes.body_cloth(g, {'shirt': np.ones(3)}, level)), gap=.008, reach=.03)
    return q if level < 2 else q[:1]


def braces(g, c, level):
    over = town.shirt(g.t, np.ones(3), np.ones(3), level, low=1.0, band=False, buttons=False) + foes.legs_of(g)
    return town.braces(g.t, over, c['leather'], c['brass'], level)


def necktie(g, c, level):
    """a knot and two hands of ribbon that go down into the waistcoat"""
    d = g.once('shirt drum', lambda: cover_of(foes.body_cloth(g, {'shirt': np.ones(3)}, level), low=1.0, high=1.5))
    rows = [[d.at_x(x * w, y, .010 + .006 * (1 - abs(x))) for x in (-1., 0., 1.)] for y, w in ((1.485, .013), (1.462, .010), (1.40, .020), (1.32, .026), (1.24, .024))]
    return [town.outward(sheet(rows, c['accent'], 'wool', .7, g.t, both=True, W=trunk_bones(np.array(rows).reshape(-1, 3))))]


def under(g, level):
    """what a collar or a neck cloth lies on: never seen"""
    return g.once('sleeved', lambda: foes.sleeves(g, {'shirt': np.ones(3)}, level, off=.012) + foes.body_cloth(g, {'shirt': np.ones(3)}, level))


def collar(g, c, level, dye='shirt'):
    """a shirt's collar turned down on it"""
    return [thin(town.laid_collar(g.t, under(g, level), c[dye], level, wide=.036, point=.070))]


def thin(p):
    p.fine = False
    return p


def kerchief(g, c, level, long_=.13):
    """a cloth knotted loose round the neck"""
    return town.neck_cloth(g.t, cover_of(under(g, level), low=1.40, high=1.62), c['accent'], level, long_=long_, room=.02)


def jacket(g, c, level, hem=.80):
    """a sack coat to the hip, worn open"""
    return foes.long_coat(g, c, level, hem=hem, flare=.012, brass=False)


def gown(g, level):
    return g.once('gown', lambda: frocks.bodice(g.t, np.ones(3), np.ones(3), np.ones(3), level, roll=1.10))


def bodice(g, c, level, cuff='accent', roll=1.10):
    """close from the neck to the waist, its sleeves turned back below the elbow, with a standing collar"""
    top = frocks.bodice(g.t, c['coat'], c[cuff], c['brass'], level, roll=roll, every=.058)
    # (room: under 1 the collar's foot goes no further out than the dress does, or it stands off the chest like a shelf)
    return [thin(p) for p in top + [frocks.standing(g.t, c['coat'], c[cuff], level, top, high=.040, foot_of=c['coat'], room=.98)]]


def the_skirt(g):
    return g.once('skirt', lambda: frocks.Skirt(foes.legs_of(g), top=1.062, side=.290, ahead=.290, behind=.330, folds=.014, many=9, bustle=.02))


def skirt(g, c, level, dye='trousers'):
    """gored round the hips, wide at the foot. Its foot goes with the hanging bones the animation swings"""
    return [thin(the_skirt(g).cloth(g.t, c[dye], level))]


def lap_skirt(g, c, level, dye='trousers'):
    """for whoever sits: narrower, and it goes with the thighs and the shins, so that it lies over the knees and falls from them"""
    k = frocks.Skirt(foes.legs_of(g), top=1.062, low=.13, side=.215, ahead=.185, behind=.185, folds=.010, many=8)
    p = k.cloth(g.t, c[dye], level)
    y, az = p.P[:, 1], np.arctan2(p.P[:, 0], p.P[:, 2] + .01)
    left = step(-.55, .55, np.sin(az))
    down, shin = step(1.03, .88, y), step(.60, .44, y)
    w = np.zeros((len(p.P), 28))
    w[:, HIPS] = 1 - down
    for b, s in ((11, left), (14, 1 - left)):
        w[:, b], w[:, b + 1] = down * (1 - shin) * s, down * shin * s
    p.more['W'] = w
    return [thin(p)]


def hem_band(g, c, level, at=((.155, .180), (.120, .132))):
    """braid sewn round the foot of a skirt"""
    k, out = the_skirt(g), []
    a = np.linspace(0, 2 * np.pi, (40 if level < 2 else 14) + 1)
    for lo, hi in at if level < 2 else at[:1]:
        rows = np.array([k.at(a, y + 0 * a, .005) for y in (hi, lo)])
        out.append(town.outward(sheet(rows, c['accent'], 'wool', .9, g.t, loop=True, both=True, W=frocks.swing(rows.reshape(-1, 3), .22))))
    return out


def linen_apron(g, c, level, dye='pale'):
    """gathered at its band, rounded at its corners"""
    q = frocks.apron_front(g.t, the_skirt(g), c[dye], level)
    return [thin(p) for p in (q if isinstance(q, list) else [q])]


def shawl(g, c, level):
    """a knitted cloth round the shoulders, its point behind"""
    return [friar.cape(g.t, under(g, level), c['accent'], level, front=1.23, side=1.27, point=1.06, out=.016)]


def leather_apron(g, c, level):
    """a bib to the breast and a skirt to the knee, for a bench"""
    d = cover_of(under(g, level) + foes.legs_of(g), low=1.0, high=1.5).ease(3)
    bib = [thin(p) for p in town.bib(g.t, d, c['coat'], level)]
    return bib + work_apron(g, {**c, 'pale': c['coat']}, level)


def waistband(g, c, level, dye='accent'):
    d = cover_of(foes.legs_of(g), low=.95, high=1.15).ease(4)
    return [wear.strap(d, g.t, 1.056, 1.056, .040, .040, c[dye], 'wool', out=.018, thick=.005, n=26 if level < 2 else 12)]


def work_apron(g, c, level):
    """canvas from the waist to the knee, tied behind"""
    d = cover_of(foes.legs_of(g), low=.8, high=1.12).ease(5)
    n, k = (14, 7) if level < 2 else (6, 3)
    a = np.linspace(-1.15, 1.15, n + 1)
    rows = []
    for v in np.linspace(0, 1, k + 1):
        y = 1.062 - .56 * v
        r = d.rad(a, 0 * a + max(y, .90)) + .030 + .055 * v ** 1.1 + .006 * v * np.sin(a * 9)
        rows.append(np.stack([np.sin(a) * r, 0 * a + y, np.cos(a) * r - .01], 1))
    rows = np.array(rows)
    F = rows.reshape(-1, 3)
    h = step(1.02, .70, F[:, 1]) * .95
    left = step(-.35, .35, np.sin(np.arctan2(F[:, 0], F[:, 2] + .01)))
    w = np.zeros((len(F), 28))
    w[:, HIPS], w[:, COAT_L], w[:, COAT_R] = 1 - h, h * left, h * (1 - left)
    return [town.outward(sheet(rows, c['pale'], 'canvas', .92, g.t, both=True, W=w))]


# ---------------------------------------------------------------- hair

def face(g, c, level, **o):
    """a head, and the hollow of the throat down into an open collar"""
    out = foes.head(g, c, level, **o)
    n = 12 if level < 2 else 6
    a = np.linspace(-1.25, 1.25, n + 1)
    nk = g.t.neck_drum
    rows = []
    for y, more in ((1.545, -.004), (1.515, .000), (1.494, .011), (1.476, .016)):
        r = nk.rad(a, max(y, 1.515) + 0 * a) + more * np.cos(a * .8) ** 2
        rows.append(nk.c * [1, 0, 1] + np.stack([np.sin(a) * r, y + 0 * a, np.cos(a) * r], 1))
    rows = np.array(rows)
    p = town.outward(sheet(rows, np.ones(3), 'pores', .62, g.t, both=False, W=town.trunk_bones(rows.reshape(-1, 3))))
    p.slot = 'skin'
    return out + [p]


def whole_hair(g, c, level, up=9., low=-30., colour='hair'):
    """a head of hair with a parting, down to the ears and the nape, for whoever wears no hat or a small one"""
    # (the edge of it: high over the brow, down before the ear, and under the ear to the nape)
    def where(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        # (over the brow it rises to the parting and falls away to the temples)
        brow = np.interp(z, [-150, -90, -62, -40, 10, 60], [-78, -62, low, -4, 34, 58]) + 16 * np.exp(-((P[:, 0] - 14) / 20) ** 2) * step(0, 40, z)
        lug = np.where((x > 66) & (y < 4) & (y > -46) & (z > -92), -9., 99.)
        return np.minimum(y - brow, lug)
    # (a parting to one side, and the hair full over it and behind)
    def lift(P):
        part = np.exp(-((P[:, 0] - 16) / 5.) ** 2) * step(-70, -20, P[:, 2]) * step(40, 70, P[:, 1])
        return up * (1 + .45 * step(20, 80, P[:, 1])) * (1 - .75 * part)
    q = foes.patch(g, where, lift, c[colour], 'strands', .7, folds=3.4, ends=10.)
    # (combed from the parting down and back: darker between the locks, and where it lies on the skin)
    f = foes.take(g.face, where(g.face.P) > 0).P
    comb = np.arctan2(f[:, 1] + 20, f[:, 2] + 70) * 9 + np.abs(f[:, 0] - 14) * .02
    lock = .5 + .5 * np.sin(comb * 4 + 1.5 * np.sin(f[:, 0] * .07))
    part = np.exp(-((f[:, 0] - 14) / 4.) ** 2) * step(-60, -20, f[:, 2]) * step(40, 60, f[:, 1])
    q.more['color'][:, :3] *= ((.62 + .55 * lock) * (.62 + .38 * step(0, 16, where(f))) * (1 - .45 * part))[:, None]
    return [q]


def bun(g, c, level, at=(0, 26, -196), size=36., colour='hair'):
    """hair wound at the back of the head"""
    n, k = (14, 8) if level < 2 else (7, 4)
    from kit import grid
    o = np.array(at, float)

    def f(u, v):
        a, e = u * 2 * np.pi, (v - .5) * np.pi
        r = size * (1 + .06 * np.sin(a * 2 + v * 14))
        return o + np.array([np.cos(e) * np.cos(a) * r, np.cos(e) * np.sin(a) * r * .95, np.sin(e) * r * .82])
    P, T, N, U = grid(n, k, f)
    if (N * (P - o)).sum() < 0:
        T, N = T[:, ::-1], -N
    return [g.placed(made(P, T, N, U * .2, np.outer(1 + .28 * np.sin(U[:, 1] * 30 + U[:, 0] * 12), c[colour]), 'strands', .7, bone((HEAD, 1))))]


def plait(g, c, level):
    """one long plait over the left shoulder"""
    k = 15 if level < 2 else 6
    v = np.linspace(0, 1, k)
    line = np.stack([np.interp(v, [0, .22, .45, 1], [.035, .078, .092, .078]), np.interp(v, [0, .22, 1], [1.60, 1.50, 1.13]), np.interp(v, [0, .18, .36, .5, 1], [-.092, -.062, .066, .112, .135])], 1)
    fat = .0205 * np.interp(v, [0, .1, .85, 1], [.8, 1, .85, .35]) * (1 + .22 * np.cos(np.arange(k) * np.pi))
    P, T, N, U = tube(line, [(r * 1.15, r) for r in fat], 7 if level < 2 else 4, up=(0, 0, 1))
    low = step(1.56, 1.46, P[:, 1])[:, None]
    p = made(P, T, N, U * .1, np.outer(1 + .2 * np.sin(U[:, 1] * 60), c['hair']), 'strands', .7, bone((HEAD, .6), (3, .4)) * (1 - low) + bone((CHEST, 1)) * low)
    return [p]


def moustache(g, c, level, wide=31.):
    q = foes.patch(g, lambda P: np.minimum.reduce([wide - np.abs(P[:, 0]), 7.5 - np.abs(P[:, 1] - g.seam - 9 + .010 * P[:, 0] ** 2), P[:, 2] - 0.]), 6.5, c['hair'], 'strands', .75, ends=5.)
    return [q]


def spectacles(g, c, level):
    """two rings of wire and a bridge"""
    if level == 2:
        return []
    out = []
    a = np.linspace(0, 2 * np.pi, 13)
    for s in (1, -1):
        e = g.eyes[0 if s > 0 else 1]
        line = np.stack([e[0] + 17 * np.cos(a), e[1] - 2 + 15 * np.sin(a), np.full(len(a), e[2] + g.radius + 7)], 1)
        P, T, N, U = tube(line, .9, 3, up=(0, 0, 1), cap=False)
        out.append(g.placed(made(P, T, N, U * .02, c['brass'], 'plain', .3, bone((HEAD, 1)), metal=1.)))
    z = float(g.eyes[0][2] + g.radius + 8)
    P, T, N, U = tube(np.array([[-9., 0, z], [0, 3, z + 2], [9, 0, z]]), .9, 3, up=(0, 0, 1))
    return out + [g.placed(made(P, T, N, U * .02, c['brass'], 'plain', .3, bone((HEAD, 1)), metal=1.))]


def long_hair(g, c, level, colour='hair'):
    """loose hair from behind the ears down between the shoulders"""
    n, k = (18, 7) if level < 2 else (8, 3)
    u = np.linspace(-1, 1, n + 1)
    over = cover_of(under(g, level), low=1.30, high=1.62).ease(4)
    rows, shade, W = [], [], []
    for v in np.linspace(0, 1, k + 1):
        y = 1.735 - .37 * v - .02 * v * np.abs(u) ** 2
        half = 1.5 - .65 * step(.25, .75, v)
        a = np.pi + u * half * (1 - .25 * v)
        r0 = np.interp(y, [1.36, 1.50, 1.58, 1.66, 1.75], [0., .0, .088, .100, .098])
        lie = over.rad(a, np.minimum(y, 1.60)) + .012
        w = step(1.60, 1.50, y)
        r = np.maximum(r0, np.where(y < 1.60, np.minimum(lie, .16), 0)) + .012 * np.sin(np.pi * np.clip(v + .1, 0, 1)) + .006 * np.sin(u * 15 + v * 3)
        rows.append(np.stack([np.sin(a) * r, y, np.cos(a) * r - .012], 1))
        shade.append(1 + .20 * np.sin(u * 15 + v * 3 + 1.4) - .12 * v)
        W.append(bone((HEAD, 1)) * (1 - w)[:, None] + bone((CHEST, .8), (HEAD, .2)) * w[:, None])
    return [town.outward(sheet(rows, c[colour], 'strands', .72, g.t, both=True, shade=np.concatenate(shade), W=np.concatenate(W)))]


def headscarf(g, c, level):
    """a cloth over the whole head, knotted at the nape"""
    def where(P):
        return np.interp(P[:, 2], [-150, -90, -62, -40, 10, 60], [-60, -44, -8, 26, 48, 58]) * -1 + P[:, 1]
    q = foes.patch(g, where, 13., c['hat'], 'linen', .85, folds=2.2, ends=9.)
    return [q] + g.on(heads.headscarf(g.skull, c['hat'], c['hat'], .5 if level < 2 else .25, half=6., tie=178.)[1:], HEAD)


def fitted(p, tall=1.03):
    """one hat for every head: a little wider than the man's it was cut for, and lower on the brow"""
    at = np.array([0, 1.70, -.012])
    for q in p:
        q.P = at + (q.P - at) * [1.055, 1., 1.055] - [0, .009, 0]
        up = np.maximum(q.P[:, 1] - 1.70, 0)
        q.P[:, 1] += up * (tall - 1)
    return p


def hat(g, c, level, **o):
    # (a flat crown let the top of a big head through)
    return fitted(foes.hat(g, c, level, **o), 1.28 if o.get('style') == 'flat' else 1.06)


def rail_cap(g, c, level):
    return fitted(g.on(heads.rail_cap(g.skull, c['hat'], c['leather'], .5 if level < 2 else .25), foes.HAT))


def lamp_cap(g, c, level):
    return g.on(heads.lamp_cap(g.skull, c['hat'], c['leather'], .5 if level < 2 else .25), foes.HAT)


# a straw boater: low, flat, straight
wear.HATS.setdefault('boater', dict(reach=60, roll=0, dip=0, tall=52, base=52, wave=0., pinch=0., taper=6, rise=1, crease=0, dents=0, brim=dict(y=48, z=-76, rx=128, rz=128)))
wear.HATS.setdefault('straw', dict(reach=112, roll=14, dip=6, tall=92, base=48, wave=7., pinch=.06, taper=30, rise=10, crease=4, dents=2, brim=dict(y=44, z=-76, rx=178, rz=178)))
