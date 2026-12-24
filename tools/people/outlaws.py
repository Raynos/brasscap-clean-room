"""What the outlaws of the road, the claims and Boot Hill wear beside the parts of foes.py and towns.py, and Crowe's Own. The same rules:
a part is a function (g, c, level, **options) that gives a list of Wears (people-parts.md)."""
import numpy as np

import foes
import friar
import town
import towns
import wear
from foes import ellipse, lathed, rod, tin
from hair import C
from town import cover_of
from wear import bone, sheet, step

HIPS, SPINE, CHEST, NECK, HEAD, THIGH_L = 0, 1, 2, 3, 4, 11

wear.HATS.update(
    top=dict(reach=50, roll=20, dip=5, tall=172, base=46, wave=1.5, pinch=0., taper=2, rise=3, crease=1, dents=0),
    parson=dict(reach=88, roll=4, dip=4, tall=70, base=48, wave=1.5, pinch=0., taper=12, rise=10, crease=0, dents=0))


def cowl(g, c, level):
    """a hood up over the head, its edge standing out before the face, and its cape on the shoulders"""
    n, k = (22, 9) if level < 2 else (11, 5)
    over = towns.under(g, level)
    d = cover_of(over, low=1.38, high=1.62).ease(5)
    rows, W, shade = [], [], []
    # from the brow over the crown and down the back: an arch at each step, open in front
    for v in np.linspace(0, 1, k + 1):
        row = []
        for u in np.linspace(-1, 1, n + 1):
            e = u * 2.05
            lean = np.interp(v, [0, .18, .55, 1], [58, 30, -60, -128])      # how far forward this arch stands, mm
            half = np.interp(v, [0, .18, .55, 1], [92, 104, 112, 70])
            high = np.interp(v, [0, .18, .55, 1], [104, 128, 140, 40])
            x, y = np.sin(e) * half, 10 + np.cos(e) * (high - 10) * (1 if abs(e) < np.pi / 2 else 1.55)
            row.append([x * (1 - .12 * step(-40, -120, y)), y, lean - 22 * (abs(u) ** 3) * (1 - v)])
        rows.append(np.array(row))
    rows = np.array(rows)
    f = 1 + .14 * np.sin(np.arange(k + 1) * 1.7)[:, None] * np.cos(np.linspace(-1, 1, n + 1) * 7)[None]
    q = town.outward(sheet(rows, c['hat'], 'wool', .95, g.t, both=True, shade=(f * np.linspace(.8, 1.05, k + 1)[:, None]).ravel(), W=np.tile(bone((HEAD, 1)), (rows.size // 3, 1))), (0, 20, -60))
    return [g.neck(g.placed(q)), friar.cape(g.t, over, c['hat'], level, front=1.27, side=1.29, point=1.08, out=.018)]


def cord(g, c, level):
    """a red cord twice about the waist"""
    q = friar.cord(g.t, cover_of(foes.long_coat(g, c, 2, shut=True, hem=.6, brass=False)[4:], low=.9, high=1.2), c['accent'], level)
    return q if isinstance(q, list) else [q]


def cape(g, c, level, point=.62, side=1.18):
    """a short cape off the shoulders, open in front, long behind"""
    return [friar.cape(g.t, towns.under(g, level), c['accent'], level, front=1.36, side=side, point=point, out=.045)]


def coil(g, c, level, at=(.235, .86, .02), r=.115):
    """a rope coiled at the hip"""
    m = 16 if level < 2 else 8
    a = np.linspace(0, 2 * np.pi, m + 1)
    W = bone((HIPS, .5), (THIGH_L, .5))
    out = []
    for i in range(3 if level < 2 else 1):
        rr = r * (1 + .05 * i)
        L = np.array(at) + np.stack([.012 * (i - 1) + .010 * np.sin(a * 3 + i), np.cos(a) * rr * 1.25, np.sin(a) * rr], 1)
        out.append(rod(L, .010 if level < 2 else .024, 5 if level < 2 else 4, c['rope'] * (.85 + .1 * i), 'linen', .95, W, up=(1, 0, 0), cap=False))
    return out


def noose(g, c, level):
    """the rope they hanged him with, still about his neck"""
    nk = g.t.neck_drum
    m = 18 if level < 2 else 9
    a = np.linspace(0, 2 * np.pi, m + 1)
    y = 1.520 - .030 * (.5 + .5 * np.cos(a))
    r = nk.rad(a, 1.53 + 0 * a) + .020
    L = nk.c * [1, 0, 1] + np.stack([np.sin(a) * r, y, np.cos(a) * r], 1)
    W = bone((CHEST, .6), (NECK, .4))
    d = cover_of(foes.body_cloth(g, {'shirt': np.ones(3)}, level), low=1.1, high=1.5).ease(3)
    down = np.array([d.at_x(x, yy, .05) for x, yy in ((.0, 1.485), (.012, 1.43), (.02, 1.36), (.014, 1.26), (.022, 1.17))])
    k = 5 if level < 2 else 3
    return [rod(L, .0125, k, c['rope'], 'linen', .95, W, cap=False), rod(down, .0125, k, c['rope'], 'linen', .95, bone((CHEST, .8), (SPINE, .2))), rod(down[:2] + [0, .01, .004], .026, k + 1, c['rope'] * .85, 'linen', .95, W)]


def eye_patch(g, c, level):
    """a leather patch over the left eye, its string round the head"""
    e = max(g.eyes, key=lambda p: p[0]) + [0, 0, 3.]
    W = bone((HEAD, 1))
    out = [lathed(e, ((0, 15.5), (13, 14), (20, 8), (22, 2)), 9 if level < 2 else 6, c['black'], 'leather', .6, W, axis=(.18, 0, 1), ahead=(0, 1, 0))]
    if level < 2:
        a = np.linspace(.42, 2 * np.pi - .5, 15)
        L = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        y = 12 + 16 * np.sin(a / 2)
        P = np.array([C + v * (float(g.skull(v)) + 3) for v in L]) * [1, 0, 1] + np.stack([0 * a, y, 0 * a], 1)
        out.append(rod(P, 1.8, 3, c['black'], 'leather', .7, W, cap=False))
    return [g.placed(p) for p in out]


def star(g, c, level):
    d = cover_of(foes.breastplate(g, c, level), low=1.1, high=1.5)
    return [tin(wear.sheriff_star(d.at_x(.085, 1.365, .012), g.t, np.asarray(c['brass']), r=.040))] if level < 2 else []


def crown(g, c, level):
    """points standing round the brow of a helm"""
    n = 9 if level < 2 else 6
    mid = np.array([0, 0, C[2] + 2])
    out = []
    for i in range(n):
        a0, a1 = (i + .08) / n * 2 * np.pi, (i + .92) / n * 2 * np.pi
        am = (a0 + a1) / 2
        at = lambda a, y, r: mid + [np.sin(a) * r * .86, y, np.cos(a) * r]
        tall = 122 if i % (3 if level < 2 else 2) == 0 else 98
        rows = np.array([[at(a0, 40, 124), at(am, 38, 128), at(a1, 40, 124)], [at((a0 + am) / 2, 72, 127), at(am, 72, 132), at((a1 + am) / 2, 72, 127)], [at(am, tall, 132)] * 3])
        out.append(tin(town.outward(sheet(rows, c['tin'] * 1.1, 'plain', .35, g.t, both=True, W=np.tile(bone((HEAD, 1)), (9, 1))), (0, 60, mid[2]))))
    return [g.placed(p) for p in out]


def beak_helm(g, c, level):
    """Crowe's: a pot of brass plate drawn out before the face into a crow's bill"""
    out = foes.dome_helm(g, c, level, cheeks=False, crest=True)
    n = ellipse(22, level)
    W, mid = bone((HEAD, 1)), np.array([0, 0, C[2] + 2])
    q = [tin(lathed(mid, ((118, 34), (117, -20), (112, -78), (120, -96)), n, c['tin'], 'plain', .4, W, wide=.86, deep=1.0))]
    # the bill: a long cone from the brow to under the mouth, hooked at its end, with a ridge along it and a seam at the lip
    m = 10 if level < 2 else 5
    a = np.linspace(0, 2 * np.pi, m + 1)
    rows = []
    for v in np.linspace(0, 1, 7 if level < 2 else 4):
        z, y = 22 + 178 * v - 14 * v ** 3, 2 - 44 * v ** 1.6 - 34 * v ** 4
        r = 46 * (1 - v) ** .72 + 1.5
        rows.append(np.stack([np.sin(a) * r * .86, y + np.cos(a) * r * 1.05 + 7 * np.exp(-(((a + np.pi) % (2 * np.pi) - np.pi) / .35) ** 2) * (1 - v), np.full(m + 1, z)], 1))
    q.append(tin(town.outward(sheet(np.array(rows), c['tin'] * 1.08, 'plain', .36, g.t, loop=True, both=True, W=np.tile(W, (len(rows) * (m + 1), 1))), (0, -20, 60))))
    for s in (1, -1):
        e = np.array([s * 38., 6, C[2] + 2 + 108])
        q.append(tin(lathed(e, ((13, 3), (21, 7), (25, 1)), 10 if level < 2 else 6, c['tin'] * .8, 'plain', .4, W, axis=(s * .42, .05, 1), ahead=(0, 1, 0))))
        q.append(lathed(e, ((0, 4.5), (15, 4)), 10 if level < 2 else 6, c['black'] * .35, 'plain', .3, W, axis=(s * .42, .05, 1), ahead=(0, 1, 0)))
    return out + [g.placed(p) for p in q]


def prospector_pack(g, c, level):
    """everything he owns: a canvas pack and blanket, a pan on the back of it, a shovel up the side"""
    out = foes.bedroll(g, c, level)
    W = bone((CHEST, .85), (SPINE, .15))
    back = -float(g.t.drum.rad(np.pi, 1.30)) - .135
    n = ellipse(16, level)
    pan = tin(lathed(np.array([-.01, 1.24, back]), ((0, 0), (.085, .002), (.125, .030), (.132, .030)), n, c['iron'] * 1.8, 'plain', .5, W, axis=(0, .08, -1), ahead=(0, 1, 0)))
    pan.T, pan.N = pan.T[:, ::-1], -pan.N
    out.append(pan)
    out.append(rod([[.165, .98, back + .07], [.170, 1.62, back + .06]], .013, 5 if level < 2 else 3, c['wood'], 'plain', .8, W))
    rows = np.array([[[.115, 1.60, back + .060], [.170, 1.60, back + .045], [.225, 1.60, back + .060]], [[.112, 1.74, back + .070], [.170, 1.75, back + .050], [.228, 1.74, back + .070]], [[.150, 1.82, back + .066], [.170, 1.83, back + .060], [.190, 1.82, back + .066]]])
    out.append(tin(town.outward(sheet(rows, c['iron'] * 1.5, 'plain', .5, g.t, both=True, W=np.tile(W, (9, 1))))))
    return out


def tin_arm(g, c, level):
    """one whole arm in polished plate"""
    out = foes.pauldrons(g, c, level, sides=(-1,), size=1.15)
    drum = {}
    for low, high, b, off in ((1.215, 1.40, 8, .020), (.985, 1.205, 9, .017)):
        own = g.t.W[:, b] > .45
        d = wear.Drum(g.t.P, g.t.T[own[g.t.T].all(1)], cx=-foes.SX, cz=-.005, low=low - .02, high=high + .02).ease(3)
        n = ellipse(14, level)
        a = np.linspace(0, 2 * np.pi, n + 1)
        ys = (high, high - .012, (low + high) / 2, low + .012, low)
        rows = np.array([d.at(a, y + 0 * a, off + e) for y, e in zip(ys, (.0, .005, .002, .005, 0.))])
        out.append(tin(town.outward(sheet(rows, c['tin'], 'plain', .36, g.t, loop=True, both=True, W=np.tile(bone((b, 1)), (rows.size // 3, 1))), (-foes.SX, (low + high) / 2, -.005))))
    return out
