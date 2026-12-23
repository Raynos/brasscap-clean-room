"""Parts for the people of the street (docs/v3/art/cast/townsfolk.jpg), beside those of foes.py: dresses, hair that no hat hides,
a waistcoat, braces, a tie. Each is a function (g, c, level) as docs/v3/build/people-parts.md says. Named people have files of
their own; these are whoever walks past, seen from three metres and further.
"""
import numpy as np

import foes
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
    return q if level < 2 else q[:1]


def braces(g, c, level):
    over = town.shirt(g.t, np.ones(3), np.ones(3), level, low=1.0, band=False, buttons=False) + foes.legs_of(g)
    return town.braces(g.t, over, c['leather'], c['brass'], level)


def necktie(g, c, level):
    """a knot and two hands of ribbon that go down into the waistcoat"""
    d = g.once('shirt drum', lambda: cover_of(foes.body_cloth(g, {'shirt': np.ones(3)}, level), low=1.0, high=1.5))
    rows = [[d.at_x(x * w, y, .010 + .006 * (1 - abs(x))) for x in (-1., 0., 1.)] for y, w in ((1.485, .013), (1.462, .010), (1.40, .020), (1.32, .026), (1.24, .024))]
    return [town.outward(sheet(rows, c['accent'], 'wool', .7, g.t, both=True, W=trunk_bones(np.array(rows).reshape(-1, 3))))]


def collar(g, c, level):
    """a turned-down collar, or on a dress a band of lace"""
    nk = g.t.neck_drum
    a = np.linspace(.12, 2 * np.pi - .12, (22 if level < 2 else 10) + 1)
    rows = []
    for y, o in ((1.505, .012), (1.548, .008), (1.553, .011), (1.520, .024), (1.505, .030)):
        r = nk.rad(a, 0 * a + 1.55) + o
        rows.append(nk.c * [1, 0, 1] + np.stack([np.sin(a) * r, y - .012 * (np.cos(a) > .8) * (o > .02), np.cos(a) * r], 1))
    return [wear.turned(sheet(rows, c['pale'], 'linen', .85, g.t, both=True, W=wear.kerchief_bones(np.array(rows).reshape(-1, 3))))]


def bodice(g, c, level):
    """close from the neck to the waist, with full sleeves gathered at the wrist"""
    t = g.t
    top = foes.body_cloth(g, {'shirt': c['coat']}, level, off=.012, low=1.03)
    arms = foes.sleeves(g, {'coat': c['coat']}, level, off=.012, dye='coat', full=.020, cuff=.985)
    if level < 2:
        d = cover_of(top, low=1.05, high=1.5).ease(1)
        for y in np.linspace(1.12, 1.45, 6):
            top.append(foes.rivet(d.at_x(0., y, .001), [0, 0, 1], .0065, c['brass'], trunk_bones(np.array([[0, y, 0]]))[0]))
    return top + arms


def skirt(g, c, level, low=.075, wide=.235, border=True):
    """gathered at the waist and wide at the foot, with a border in the trim's colour. It hangs from the hips, and its foot goes
    with the hanging bones the animation swings (as the old bodies' skirts do)"""
    d = cover_of(foes.legs_of(g), low=.8, high=1.12).ease(5)
    n, k = (40, 9) if level < 2 else (16, 4)
    a = np.linspace(0, 2 * np.pi, n + 1)
    top = 1.062

    def ring(v):
        y = top + (low - top) * v
        hold = d.rad(a, 0 * a + max(y, .90)) + .012
        out = .030 * step(0, .12, v) + wide * v ** 1.15
        folds = (.55 * np.sin(a * 10 + .4) + .45 * np.sin(a * 17 + 2)) * .026 * step(.06, .7, v)
        r = hold + out * (.92 + .08 * np.cos(a * 2)) + folds
        return np.stack([np.sin(a) * r, 0 * a + y + .008 * np.sin(a * 5) * v, np.cos(a) * r - .01], 1), 1 + folds * 12

    def bones(P):
        y, az = P[:, 1], np.arctan2(P[:, 0], P[:, 2] + .01)
        h = step(1.02, .70, y) * .95
        w = np.zeros((len(P), 28))
        w[:, HIPS] = 1 - h
        # (three bones share the round: one at the back, one at each side to the front)
        back = np.clip(-np.cos(az), 0, 1) ** 1.5
        left = step(-.35, .35, np.sin(az))
        w[:, COAT_B] = h * back
        w[:, COAT_L] = h * (1 - back) * left
        w[:, COAT_R] = h * (1 - back) * (1 - left)
        return w
    out = []
    bands = [(0, .84, 'coat', k), (.84, .90, 'accent', 1), (.90, 1., 'coat', 1)] if border else [(0, 1., 'coat', k)]
    for v0, v1, dye, m in bands:
        rows, shade = zip(*[ring(v) for v in np.linspace(v0, v1, m + 1)])
        rows = np.array(rows)
        out.append(town.outward(sheet(rows, c[dye], 'wool', .93, g.t, loop=True, both=True, shade=np.concatenate(shade).clip(.6, 1.5), W=bones(rows.reshape(-1, 3)))))
    return out


def waistband(g, c, level):
    d = cover_of(foes.legs_of(g), low=.95, high=1.15).ease(4)
    return [wear.strap(d, g.t, 1.052, 1.052, .044, .044, c['accent'], 'wool', out=.020, thick=.005, n=26 if level < 2 else 12)]


def work_apron(g, c, level):
    """canvas from the waist to the knee, tied behind"""
    d = cover_of(foes.legs_of(g), low=.8, high=1.12).ease(5)
    n, k = (14, 7) if level < 2 else (6, 3)
    a = np.linspace(-1.15, 1.15, n + 1)
    rows = []
    for v in np.linspace(0, 1, k + 1):
        y = 1.062 - .56 * v
        r = d.rad(a, 0 * a + max(y, .90)) + .036 + .165 * v ** 1.1 + .006 * v * np.sin(a * 9)
        rows.append(np.stack([np.sin(a) * r, 0 * a + y, np.cos(a) * r - .01], 1))
    rows = np.array(rows)
    F = rows.reshape(-1, 3)
    h = step(1.02, .70, F[:, 1]) * .95
    left = step(-.35, .35, np.sin(np.arctan2(F[:, 0], F[:, 2] + .01)))
    w = np.zeros((len(F), 28))
    w[:, HIPS], w[:, COAT_L], w[:, COAT_R] = 1 - h, h * left, h * (1 - left)
    return [town.outward(sheet(rows, c['pale'], 'canvas', .92, g.t, both=True, W=w))]


# ---------------------------------------------------------------- hair

def whole_hair(g, c, level, up=9., low=-30., colour='hair'):
    """a head of hair with a parting, down to the ears and the nape, for whoever wears no hat or a small one"""
    # (the edge of it: high over the brow, down before the ear, and under the ear to the nape)
    def where(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        brow = np.interp(z, [-150, -90, -62, -40, 10, 60], [-78, -62, low, 4, 46, 58])
        lug = np.where((x > 62) & (y < 14) & (y > -46) & (z > -92), -9., 99.)
        return np.minimum(y - brow, lug)
    q = foes.patch(g, where, up, c[colour], 'strands', .7, folds=2.6, ends=14.)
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
    fat = .0165 * np.interp(v, [0, .1, .85, 1], [.8, 1, .85, .35]) * (1 + .22 * np.cos(np.arange(k) * np.pi))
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


def lamp_cap(g, c, level):
    return g.on(heads.lamp_cap(g.skull, c['hat'], c['leather'], .5 if level < 2 else .25), foes.HAT)


# a straw boater: low, flat, straight
wear.HATS.setdefault('boater', dict(reach=60, roll=0, dip=0, tall=52, base=52, wave=0., pinch=0., taper=6, rise=1, crease=0, dents=0, brim=dict(y=48, z=-76, rx=128, rz=128)))
wear.HATS.setdefault('straw', dict(reach=112, roll=14, dip=6, tall=92, base=48, wave=7., pinch=.06, taper=30, rise=10, crease=4, dents=2, brim=dict(y=44, z=-76, rx=178, rz=178)))
