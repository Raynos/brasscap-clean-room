"""Old Jubal of Perdition (docs/v3/art/cast/jubal.jpg): a hat that has lost its shape, a red work shirt with rolled sleeves, a blue neck
cloth, patched trousers, a canvas pack with his pan high between the shoulders, and five sticks of powder on a strap across the chest.
Metres in the game's rest pose."""
import numpy as np

import coat
import foes
import gear
import town
import wear
from foes import lathed, rod, tin
from town import cover_of
from wear import bone, buckle, button

HIPS, SPINE, CHEST = 0, 1, 2
wear.HATS.setdefault('battered', dict(wear.HATS['slouch'], reach=88, roll=-26, dip=12, tall=92, wave=17., pinch=.10, taper=26, rise=12, crease=10, dents=13, brim=dict(y=42, z=-76, rx=150, rz=156)))


def pan(g, c, level):
    """a round pan, its hollow to his back, roped to the pack so high that it stands behind his hat"""
    back = -float(g.t.drum.rad(np.pi, 1.30)) - .160
    W = bone((CHEST, .85), (SPINE, .15))
    n = (30, 18, 9)[level]
    o = np.array([.01, 1.47, back])
    q = tin(lathed(o, ((0, 0), (.125, .002), (.178, .034), (.190, .034), (.190, .040), (.176, .040)), n, c['pan'], 'plain', .74, W, axis=(0, .10, -1), ahead=(0, 1, 0)), metal=.45)
    if (q.N[:, 2] * (np.hypot(q.P[:, 0] - o[0], q.P[:, 1] - o[1]) < .1)).sum() > 0:
        q.T, q.N = q.T[:, ::-1], -q.N
    q.fine = True
    out = [q]
    if level < 2:   # the rope over it
        z = back - .012
        out.append(rod([[.01, 1.67, back - .02], [.012, 1.56, z - .004], [.008, 1.36, z - .006], [.0, 1.22, back - .035]], .0065, 5, c['rope'], 'braid', .9, W))
        out.append(rod([[-.165, 1.20, back + .03], [-.08, 1.215, back - .012], [0, 1.22, back - .035], [.08, 1.215, back - .012], [.165, 1.20, back + .03]], .0065, 5, c['rope'], 'braid', .9, W))
    return out


def sticks(g, c, level):
    """five sticks of powder with brass ends, slung across the chest"""
    parts = foes.bandolier(g, dict(c, leather=c['belt']), level, side=-1, out=.020, shells=False)
    t, strap = g.t, parts[0]
    globe = g.once('trunk globe', lambda: coat.Globe(t.P, t.T[t.trunk[t.T].all(1)], (0, 1.24, -.01), ease=3))
    k = 5
    for i, u in enumerate(np.linspace(.14, .86, k)):
        a, b = np.array([-.075, 1.36, .12]), np.array([.105, 1.10, .11])
        p = globe.at((a + (b - a) * u)[None] - globe.c, .036)[0]
        o = (p - globe.c) * [1, .3, 1]
        o /= np.linalg.norm(o)
        along = (b - a) / np.linalg.norm(b - a)
        x = np.cross(along, o)
        W = bone((CHEST, 1 - u * .8), (SPINE, u * .8))
        n = (9, 6, 4)[level]
        parts.append(rod([p - x * .040, p + x * .034], .0125, n, c['powder'], 'linen', .7, W, up=o))
        if level < 2:
            parts.append(rod([p + x * .034, p + x * .047], .0090, n, c['brass'], 'plain', .35, W, metal=1., up=o))
    return parts


def patches(legs, t, c, level):
    """a dark square sewn over each knee, not at the same height"""
    if level == 2:
        return []
    out = []
    for s, y, wide, tall, col in ((-1, .555, .062, .078, 'patch'), (1, .455, .040, .046, 'patch2')):
        own = [q for q in legs if (np.sign(q.P[:, 0]) == s).mean() > .9] or legs
        P = np.concatenate([q.P for q in own])
        P = P[np.sign(P[:, 0]) == s]
        near = np.abs(P[:, 1] - y) < .09
        cx, cz = (P[near, 0].max() + P[near, 0].min()) / 2, (P[near, 2].max() + P[near, 2].min()) / 2
        rows = []
        for v in np.linspace(1, -1, 6):
            row = []
            for u in np.linspace(-1, 1, 6):
                x, yy = cx + u * wide / 2 * 1.0, y + v * tall / 2
                m = (np.abs(P[:, 1] - yy) < .03) & (np.abs(P[:, 0] - x) < .025)
                z = P[m, 2].max() if m.any() else cz + .06
                row.append([x, yy, z + .005])
            rows.append(row)
        W = bone((11 if s > 0 else 14, .5), (12 if s > 0 else 15, .5))
        q = wear.sheet(np.array(rows), c[col], 'canvas', .95, t, both=True, W=np.tile(W, (36, 1)))
        out.append(town.outward(q))
        out[-1].fine = True
    return out


def jubal(t, c, level):
    g = gear.Cut(t, level, None, None)
    top = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.45, low=1.0, band=False, roll=1.215, full=.008, chest=.03)
    legs = wear.trousers(t, c['trousers'], into=.17, top=1.05, room=.010, blouse=.020)
    d = cover_of(top[4:] + legs, low=.92, high=1.2).ease(2)
    belt = [wear.strap(d, t, 1.012, 1.020, .046, .042, c['belt'], out=.006, n=(40, 26, 14)[level], W=bone((HIPS, 1)))]
    if level < 2:
        belt.append(buckle(d.at(.02, 1.012, .012), [0, 0, 1], .056, .046, .0042, c['brass'], t, W=bone((HIPS, 1))))
    scarf = town.neck_cloth(t, cover_of(top[4:5] + [t.neck]), c['scarf'], level, long_=.20, knot=(.004, 1.488), room=.024)
    sack = foes.bedroll(g, dict(c, leather=c['belt'], canvas=c['sack'], blanket=c['sack'] * .85, accent=c['sack'] * .85, trousers=c['sack'] * .85, coat=c['sack']), level)
    leaf = [town.laid_collar(t, top + scarf[:1], c['shirt'], level, front=.50, about=scarf[:1])]
    for p in scarf + leaf:
        p.fine = True
    town.clear_of(leaf[0], top + scarf[:1], gap=.009)
    return (top + legs + patches(legs, t, c, level) + belt + scarf + leaf + sack + pan(g, c, level) + sticks(g, c, level)
            + town.work_boots(t, c, level, .20))
