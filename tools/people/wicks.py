"""Emmett Wicks of the telegraph office (docs/v3/art/cast/wicks.jpg): oxblood waistcoat, rolled white sleeves with black garters,
a high starched collar and a bow tie, the lift key at his hip. And a stranger with the same head who loses at cards: other
clothes, another hat, whiskers. Metres in the game's rest pose.
"""
import numpy as np

import wear
from body import SX
from jim import wing_collar
from kit import grid, tube
from mesh import normals
from town import cover_of, neck_cloth, outward, shirt, trunk_bones
from wear import Drum, bone, kerchief_bones, made, sheet, turned

HIPS, CHEST = 0, 2


def garters(t, colour, level, y=1.300):
    """a black band round each sleeve, above the elbow"""
    out, n = [], (18, 10, 6)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    for s, bones in ((1, (5, 6)), (-1, (8, 9))):
        own = t.W[:, list(bones)].sum(1) > .5
        near = own & (np.abs(t.P[:, 1] - y) < .05)
        cx, cz = t.P[near][:, 0].mean(), t.P[near][:, 2].mean()
        d = Drum(t.P, t.T[own[t.T].all(1)], cx=cx, cz=cz, low=y - .08, high=y + .08, H=60).ease(2)
        rows = [d.at(a, y + v * .010 + 0 * a, .020 - .004 * v * v) for v in (1, .5, -.5, -1)]
        out.append(turned(sheet(rows, colour, 'leather', .6, t, loop=True, both=True, W=np.tile(bone((bones[0], 1)), (4 * (n + 1), 1))), cx=cx, cz=cz))
    return out


def bow_tie(t, colour, level):
    """a narrow black ribbon round the collar, and a small bow"""
    nk = t.neck_drum
    n = (30, 18, 10)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    hug = lambda b: np.max([nk.rad(b, h + 0 * b) for h in (1.515, 1.53, 1.545, 1.56)], 0) + .004   # (as the collar goes)
    y = lambda v: 1.545 - .012 * (.5 + .5 * np.cos(a)) + v * .007
    rows = [nk.c * [1, 0, 1] + np.stack([np.sin(a) * r, h, np.cos(a) * r], 1) for r, h in ((hug(a) + o, y(v)) for v, o in ((1, .006), (0, .008), (-1, .006)))]
    out = [outward(sheet(rows, colour, 'wool', .7, t, loop=True, both=True, W=kerchief_bones(np.array(rows).reshape(-1, 3))))]
    r = float(hug(np.zeros(1))[0]) + .013
    c = nk.c * [1, 0, 1] + np.array([0, 1.533, r])
    for s in (1, -1):
        m = (6, 4, 2)[level]
        rows, shade = [], []
        for v in (1, .45, -.45, -1):
            u = np.linspace(0, 1, m + 1)
            high = np.interp(u, [0, .3, .8, 1], [.006, .012, .018, .016])
            rows.append(c + np.stack([s * (.003 + .040 * u), v * high, .007 * np.sin(u * np.pi) * (1 - .5 * v * v) - .012 * u], 1))
            shade.append(.75 + .5 * u)
        out.append(outward(sheet(rows if s < 0 else rows[::-1], colour, 'wool', .7, t, both=True, shade=np.concatenate(shade), W=bone((CHEST, 1)))))
    P, T, N, U = grid(8 if level < 2 else 4, 4 if level < 2 else 2, lambda u, v: c + np.array([.0068 * np.sin(v * np.pi) * np.cos(u * 2 * np.pi), .0085 * np.cos(v * np.pi), .004 + .0075 * np.sin(v * np.pi) * np.sin(u * 2 * np.pi)]))
    if (N * (P - c)).sum() < 0:
        T, N = T[:, ::-1], -N
    out.append(made(P, T, N, U * .02, colour, 'wool', .7, bone((CHEST, 1))))
    return out


def bib(t, top, colour, level):
    """the shirt's front between the collar's foot and the buttons: it closes the throat"""
    nk, d = t.neck_drum, cover_of(top + [t.neck], low=1.38, high=1.56).ease(2)
    n, k = ((26, 6), (14, 4), (6, 2))[level]
    a = np.linspace(-1.75, 1.75, n + 1)
    foot = np.max([nk.rad(a, h + 0 * a) for h in (1.515, 1.53, 1.545, 1.56)], 0) + .003
    rows = []
    for v in np.linspace(0, 1, k + 1):
        y = 1.540 - .095 * v
        r = np.maximum(foot, d.rad(a, y + 0 * a) + .004)
        rows.append(d.c * [1, 0, 1] + np.stack([np.sin(a) * r, 0 * a + y, np.cos(a) * r], 1))
    return outward(sheet(rows, colour, 'linen', .86, t, both=True, W=kerchief_bones(np.array(rows).reshape(-1, 3))))


def lift_key(c, colour, level):
    """one big old key on a link"""
    if level == 2:
        return []
    W = bone((HIPS, .75), (11, .25))
    lines = [([c + [np.cos(a) * .011, .000 + np.sin(a) * .010, 0] for a in np.linspace(0, 2 * np.pi, 11)], .0022),
             ([c + [np.cos(a) * .017, -.030 + np.sin(a) * .014, 0] for a in np.linspace(0, 2 * np.pi, 13)], .0032),
             ([c + [0, -.044, 0], c + [0, -.075, 0], c + [0, -.106, 0]], .0036),
             ([c + [0, -.098, 0], c + [.013, -.098, 0]], .0042)]
    out = []
    for line, r in lines:
        P, T, N, U = tube(np.array(line), r, 5)
        out.append(made(P, T, N, U * .03, colour, 'plain', .34, W, metal=1.))
    return out


def dressed(t, c, level):
    top = shirt(t, c['shirt'], c['brass'], level, open_to=1.49, low=1.0, band=False, full=-.003, buttons=False)
    vest = wear.waistcoat(t, c['vest'], star=False, brass=c['brass'])
    for p in vest[:3]:   # (clear of the shirt, or it frays along its edge)
        p.P = p.P + p.N * .003
    legs = wear.trousers(t, c['trousers'], into=.120, top=1.05, room=.002)
    return top, vest, legs, wear.boots(t, c['boots'], top=.19, blunt=.5)


def wicks(t, c, level):
    top, vest, legs, boots = dressed(t, c, level)
    collar = wing_collar(t, c['shirt'], level)
    tie = bow_tie(t, c['tie'], level)
    hips = cover_of(vest[:1] + legs, low=.8, high=1.2)
    key = lift_key(hips.at(.62, .962, .014), c['brass'], level)
    front = bib(t, top, c['shirt'], level)
    for p in [collar, front] + tie + key:
        p.fine = True
    return top + vest + legs + boots + [front, collar] + tie + garters(t, c['tie'], level) + key


def stranger(t, c, level):
    """nobody anybody asked: a town man in his second-best waistcoat, a neck cloth pulled loose"""
    top, vest, legs, boots = dressed(t, c, level)
    scarf = neck_cloth(t, cover_of(top[4:5] + vest[:1] + [t.neck]), c['scarf'], level, long_=.11, knot=(.004, 1.492), room=.018)
    leaf = wear.collar(t, scarf[:1], c['shirt'])
    for p in scarf + leaf:
        p.fine = True
    return top + vest + legs + boots + scarf + leaf
