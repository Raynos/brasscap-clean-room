"""Tobias Reed, the stable master (docs/v3/art/cast/tobias.jpg): a sand-coloured duster to the calf with its collar up, a blue-grey
shirt, a mustard neck cloth, rust trousers in tall boots, and a bridle with its reins hung over one shoulder. The coil over a
shoulder is for anybody: Walt Kessler has a lasso there. Metres in the game's rest pose.
"""
from types import SimpleNamespace

import numpy as np

import coat
import foes
import frocks
import gear
import town
import wear
from foes import rod
from kit import tube
from town import cover_of, trunk_bones
from wear import bone, buckle, made

HIPS, CHEST = 0, 2


def slung(over, level, colour, side=1, turns=4, thick=.007, deep=(1.10, 1.06), weave='leather', x=.118, spread=.016, flat=1.):
    """a coil hung over a shoulder: down the front, round under the arm's height, up the back. `deep`: how low it hangs before and behind"""
    from hair import curve
    globe = frocks.globe_of(over)
    n = (46, 26, 12)[level]
    out = []
    for i in range((turns, max(2, turns - 1), 1)[level]):
        f, b = deep[0] + .022 * i, deep[1] + .018 * ((i * 2) % 3)
        w = spread * (i - (turns - 1) / 2) * .8
        s = side
        path = [[s * (x + w), 1.50, .000], [s * (x + w + .004), 1.43, .095], [s * (x + w + .012), (1.40 + f) / 2, .15], [s * (x + w * .6 + .004), f + .045, .15],
                [s * (x - .040), f, .15], [s * (x - .082 - w * .6), f + .045, .15], [s * (x - .078 - w), (1.40 + f) / 2, .15], [s * (x - .044 - w * .6), 1.42, .095]]
        back = [[s * (x - .026 - w * .6), 1.50, -.02], [s * (x - .036 - w * .6), 1.40, -.12], [s * (x - .068 - w), (1.40 + b) / 2, -.14], [s * (x - .072), b + .045, -.14],
                [s * (x - .032), b, -.14], [s * (x + w * .6 + .004), b + .045, -.14], [s * (x + w + .008), (1.40 + b) / 2, -.14], [s * (x + w + .004), 1.41, -.11], [s * (x + w), 1.50, -.02]]
        L = curve(path + back, n)
        L = globe.at(L - globe.c, thick * (1.1 + 1.0 * (i % 2)) + .003)
        W = lambda P: _bones(P, side)
        P, T, N, U = tube(L, thick * (1.7 if level == 2 else 1), (6, 4, 3)[level], up=(0, 0, 1), cap=False)
        p = made(P, T, N, U * .03, np.asarray(colour) * (.86 + .09 * i), weave, .62 if weave == 'leather' else .9, W(P))
        p.fine = True
        out.append(p)
    return out, globe


def _bones(P, side):
    W = trunk_bones(P)
    arm = wear.step(.10, .17, np.abs(P[:, 0])) * wear.step(1.36, 1.47, P[:, 1]) * .30
    W *= (1 - arm)[:, None]
    W[:, 5 if side > 0 else 8] += arm
    return W


def bridle(over, c, level, side=1):
    """the reins, their buckles, and the bit hanging in front with its two rings"""
    out, globe = slung(over, level, c['rein'], side=side, turns=4, thick=.0068, deep=(1.09, 1.12))
    if level == 2:
        return out
    front = cover_of(over + out, low=1.0, high=1.56).ease(1)
    for i, (x, y) in enumerate(((.124, 1.300), (.044, 1.245), (.122, 1.175))):
        p = front.at_x(side * x, y, .004)
        out.append(buckle(p, [side * .25, 0, 1], .026, .030, .0026, c['brass'], None, W=_bones(p[None], side)[0]))
        out[-1].fine = True
    y = 1.098
    q = [front.at_x(side * x, y, .014) for x in (.040, .078, .116)]
    P, T, N, U = tube(np.array([q[0], q[1] - [0, .008, 0], q[2]]), .0042, 5, up=(0, 0, 1))
    out.append(made(P, T, N, U * .02, c['tin'], 'plain', .34, _bones(P, side), metal=1.))
    out[-1].fine = True
    for p in (q[0], q[2]):
        out.append(frocks.ring(p, .024, .0034, c['tin'], _bones(p[None], side)[0], face=(.1, 0, 1), n=(18, 11)[level]))
    return out


def tobias(t, c, level):
    g = gear.Cut(t, level, None, None)
    top = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.47, low=1.0, band=False, full=-.002)
    top.append(town.dickey(t, top, c['shirt'], level, high=1.530, low=1.42))
    top[-1].fine = True
    legs = foes.trousers(g, c, level, room=.002)
    boots = wear.boots(t, c['boots'], top=.42)
    rowels = gear.spurs(SimpleNamespace(t=t, level=level), dict(tin=c['tin'] * .8))
    duster = foes.long_coat(g, c, level, hem=.300, flare=.088, weave='canvas', brass=False, collar=False)
    tall = coat.big_collar(t, c['coat'] * 1.02, level)
    tall.fine = True
    d = cover_of(top + legs, low=.92, high=1.2).ease(2)
    belt = [wear.strap(d, t, 1.004, 1.012, .048, .044, c['belt'], out=.006, n=(40, 26, 14)[level], W=bone((HIPS, 1)))]
    if level < 2:
        belt.append(buckle(d.at(.02, 1.004, .012), [0, 0, 1], .058, .046, .0042, c['brass'], t, W=bone((HIPS, 1))))
        belt[-1].fine = True
    scarf = town.neck_cloth(t, cover_of([top[4], top[-1], t.neck]), c['scarf'], level, knot=(.004, 1.512), long_=.165, room=.016, out=.036)
    for p in scarf:
        p.fine = True
    cuffs = town.gauntlets(t, c['cuff'], level, high=.9)
    return top[4:] + legs + boots + rowels + belt + duster + [tall] + scarf + cuffs + bridle(duster[:5] + duster[7:] + [tall], c, level, side=1)
