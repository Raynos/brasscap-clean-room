"""Hester Pruitt, who keeps the homestead (docs/v3/art/cast/pruitt.jpg): blue calico with cream sprigs, a linen collar that stands
open a little in front, rolled linen cuffs, a horseshoe on a cord, a linen apron tied in a bow behind, brown work gloves, a patch
at the hem. Metres in the game's rest pose.
"""
import numpy as np

import frocks
import town
import wear
from frocks import cord
from kit import tube
from town import cover_of, outward
from wear import bone, made, sheet

HIPS, CHEST = 0, 2


def shoe(c, r, colour, W):
    """a small horseshoe, its ends up"""
    a = np.linspace(-2.45, 2.45, 17)
    L = np.stack([np.sin(a) * r * .84, -np.cos(a) * r, .002 * np.cos(a)], 1) + c
    P, T, N, U = tube(L, r * .20, 6, up=(0, 0, 1))
    return made(P, T, N, U * .02, colour, 'plain', .5, W, metal=.8)


def tied_behind(sk, colour, level):
    """the two ends of the apron's strings, down over the back of the skirt"""
    out = []
    k, m = ((14, 4), (7, 2), (3, 1))[level]
    for s, long_ in ((1, .30), (-1, .255)):
        rows, dark = [], []
        for u in np.linspace(0, 1, k + 1):
            y = 1.035 - long_ * u
            q = np.linspace(-1, 1, m + 1)
            x = s * (.010 + .034 * u + .006 * np.sin(u * 6)) + q * (.012 + .014 * u)
            r = sk.rad(np.pi, y)
            rows.append(sk.at(np.pi - x / r, y - .012 * q * s * (u == 1), .013 + .004 * np.sin(q * 2.5 + u * 7 + s) + .004 * (s > 0)))
            dark.append(1 + .18 * np.sin(q * 2.5 + u * 7 + s) - .15 * (np.abs(q) == 1))
        rows = np.array(rows)
        p = sheet(rows, colour, 'linen', .92, None, both=True, shade=np.concatenate(dark), W=frocks.swing(rows.reshape(-1, 3), .0))
        out.append(outward(p))
    return out


def hester(t, c, level):
    t = frocks.figure(t, bust=.026, waist=.045)
    top = frocks.bodice(t, c['dress'], c['linen'], c['button'], level, weave='calico', roll=1.180, throat=1.519)
    for i in (1, 3):
        frocks.woven(top[i], 'linen')
    neck = frocks.standing(t, c['linen'], c['linen'] * .86, level, top[4:6], high=.046, gap=.12, weave='linen', room=.30, lean=-.002, foot_of=c['dress'], foot_rows=4 if level < 2 else 1)
    sk = frocks.Skirt(frocks.form_of(t), side=.300, ahead=.315, behind=.335, low=.135)
    skirt = sk.cloth(t, c['dress'], level, weave='calico')
    apron = frocks.apron_front(t, sk, c['linen'], level, y=1.052, low=.40, half=.74, stain=.55)
    d = cover_of([skirt, apron] + top[4:5], low=.95, high=1.2).ease(2)
    band = wear.strap(d, t, 1.052, 1.052, .034, .034, c['linen'] * 1.03, weave='linen', out=.005, thick=.003, n=(44, 28, 14)[level], W=bone((HIPS, .5), (1, .5)))
    parts = top + [neck, skirt, apron, band] + tied_behind(sk, c['linen'], level)
    parts += frocks.bow(d.at(np.pi, 1.050, .012), c['linen'], level, wide=.070, high=.026, tails=.012, W=bone((HIPS, .5), (1, .5)), face=(0, 0, -1))
    parts += town.gauntlets(t, c['glove'], level, high=.62)
    parts += frocks.heeled(t, c['boots'], level, top=.26)
    if level < 2:
        # a patch of newer blue near the hem, on her left
        n = (8, 4)[level]
        rows = np.array([sk.at(np.linspace(.62, .98, n + 1), y, .004) for y in np.linspace(.345, .195, n + 1)])
        edge = np.ones((n + 1, n + 1))
        edge[[0, -1]] = edge[:, [0, -1]] = .62
        parts.append(outward(sheet(rows, c['dress'] * [.72, .80, 1.05], 'canvas', .95, t, shade=edge.ravel(), W=frocks.swing(rows.reshape(-1, 3), .22))))
        # the cord round the foot of the collar, and what hangs on it
        over = cover_of([neck, top[5]], low=1.40, high=1.62).ease(1)
        front = cover_of([neck] + top[4:6], low=1.40, high=1.62)
        a = np.linspace(-np.pi, np.pi, (41, 25)[level])
        y = 1.516 - .010 * (.5 + .5 * np.cos(a)) ** 6
        L = np.array([over.at(a_, y_, .003) for a_, y_ in zip(a, y)])
        parts.append(cord(L, .0021, c['cord']))
        low = front.at_x(0., 1.474, .009)
        for s in (1, -1):
            parts.append(cord(np.array([over.at_x(s * .008, 1.500, .005), front.at_x(s * .005, 1.490, .008), low + [s * .002, .004, 0]]), .0019, c['cord']))
        parts.append(shoe(low - [0, .010, 0], .0125, c['iron'], bone((CHEST, 1))))
        for p in parts[-4:]:
            p.fine = True
    return parts
