"""Agnes Thorne, shift boss at Candlewick (docs/v3/art/cast/agnes.jpg): a leather cap with a big polished dish behind its lamp, a
rust shirt with rolled sleeves, a black leather apron with a bib, a studded belt with a pouch, long gloves, a red neck cloth, and a
pick that stands at her side. Metres in the game's rest pose; a cap is in millimetres about the eyes.
"""
import numpy as np

import frocks
import heads
import town
import wear
from foes import rod
from kit import grid, tube
from town import cover_of
from wear import bone, buckle, button, made

HIPS = 0


def dish_cap(skull, colour, band, fine=1.):
    """a soft leather cap; at its front a flame in a dish that is seen from the far end of a gallery"""
    parts = heads.lamp_cap(skull, colour, band, fine, lamp=False, full=19., peak_=40., drop=12., stiff=band, weave='leather')
    brass = np.array([.55, .34, .10])
    base = heads.on(skull, 0., float(heads.cap_edge(heads.on(skull, 0., 25., 4.))) + 30, 14.)
    o = np.array([0, .10, .995])
    y, x = np.array([0, .995, -.10]), np.array([1., 0, 0])
    c = base + o * 13 + y * 10
    n = 30 if fine > .6 else 16 if fine > .3 else 9
    R = 41.
    # the hollow of it, its rim, and its back
    line = [(.0, -11), (.34, -9.5), (.66, -5.5), (.92, .6), (1., 3.), (1.035, 2.4), (1.0, -1.), (.70, -9.), (.30, -14.), (0., -15.)]
    if fine <= .3:
        line = [line[i] for i in (0, 2, 4, 7, 9)]
    k = len(line) - 1
    tone = np.interp(np.arange(k + 1) / k, [0, .30, .42, .55, 1], [1.5, 1.25, 1.05, .8, .55])

    def f(u, v):
        q = line[int(round(v * k))]
        a = u * 2 * np.pi
        return c + (x * np.cos(a) + y * np.sin(a)) * R * q[0] + o * q[1]
    P, T, N, U = grid(n, k, f)
    if (N * o)[np.abs(U[:, 1]) < 2.2 / k].sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6
    parts.append(heads.part(P, T[ok], N, U * .06, np.outer(tone[np.round(U[:, 1] * k).astype(int)], brass), 'plain', .26, 1.))
    # the burner before it, a glass chimney's wires, and the bracket that holds it to the cap
    P, T, N, U = tube([c - y * 20 + o * 5, c - y * 8 + o * 6, c - y * 7 + o * 6, c - y * 2 + o * 6], [9., 9., 4., 3.4], 9 if fine > .6 else 5, up=o)
    parts.append(heads.part(P, T, N, U * .03, brass * .9, 'plain', .34, 1.))
    P, T, N, U = tube([c - y * 2 + o * 6, c + y * 6 + o * 6, c + y * 15 + o * 6], [3.4, 4.6, .5], 6, up=o)
    parts.append(heads.part(P, T, N, U * .03, np.array([1.6, .95, .34]), 'linen', .9))
    if fine > .3:
        for s in (-1, 0, 1):
            L = [c + x * s * 8 + y * -8 + o * (7 + 5 * (s == 0)), c + x * s * 9 + y * 6 + o * (7 + 6 * (s == 0)), c + x * s * 3 + y * 19 + o * 7]
            P, T, N, U = tube(L, 1.1, 4, up=o)
            parts.append(heads.part(P, T, N, U * .02, brass * .8, 'plain', .4, 1.))
        P, T, N, U = tube([base - o * 6 - y * 4, c - o * 14], [8., 6.], 8, up=y)
        parts.append(heads.part(P, T, N, U * .03, brass * .6, 'plain', .5, 1.))
    return parts


def pick(c, level):
    """stood on its head beside her, a hand on the end of its handle"""
    w = bone((town.HANG, 1))
    top = town.GRIP_R + [.0, .045, .010]
    foot = np.array([top[0] - .030, .028, top[2] + .020])
    k = (9, 5, 2)[level]
    v = np.linspace(0, 1, k + 1)
    line = top + (foot - top) * v[:, None]
    out = [rod(line, np.interp(v, [0, .06, .8, 1], [.0165, .0145, .0155, .021]), (8, 6, 4)[level], c['ash'], 'strands', .75, w, up=(0, 0, 1))]
    u = np.linspace(-1, 1, (13, 7, 3)[level])
    # a long curved head, one end a point and the other a chisel
    L = np.stack([foot[0] + 0 * u, foot[1] + .012 - .030 * u ** 2 + .020, foot[2] + .235 * u], 1)
    r = np.interp(u, [-1, -.8, -.16, 0, .16, .8, 1], [.0025, .008, .014, .024, .014, .009, .006])
    out.append(rod(L, r, (6, 5, 4)[level], c['iron'], 'plain', .45, w, metal=.8, up=(0, 1, 0)))
    for p in out:
        p.fine = True
    return out


def pouch(e, c, level, a=.78, y=1.005):
    o = np.array([np.sin(a), 0, np.cos(a)])
    x = np.cross([0, 1., 0], o)
    p = e.at(a, y, .010)
    W = bone((HIPS, .8), (11, .2))
    n, k = ((14, 7), (8, 4), (5, 2))[level]

    def box(u, v):
        b = u * 2 * np.pi
        sq = lambda q: np.sign(q) * abs(q) ** .45
        full = np.interp(v, [0, .06, .5, .94, 1], [.0, .92, 1., .95, .0])
        return p + x * .044 * sq(np.cos(b)) * full + o * (.018 + .017 * sq(np.sin(b)) * full) + np.array([0, 1., 0]) * (.012 - .092 * np.clip(v, .03, .97))
    P, T, N, U = grid(n, k, box)
    if (N * (P - p - o * .018 + [0, .034, 0])).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-10
    out = [made(P, T[ok], N, U * .08, c['pouch'], 'leather', .6, W)]
    if level < 2:   # its flap, and a stud
        P, T, N, U = grid(8, 4, lambda u, v: p + x * (.047 * (2 * u - 1)) * (1 - .25 * max(0, v - .5)) + o * (.036 + .004 * np.sin(v * np.pi) - .030 * (v == 0)) + np.array([0, 1., 0]) * (.016 - (.052 - .014 * abs(2 * u - 1) ** 2) * v), loop=False)
        if (N @ o).sum() < 0:
            T, N = T[:, ::-1], -N
        out.append(made(P, T, N, U * .06, c['pouch'] * 1.12, 'leather', .55, W))
        out.append(button(p + o * .042 - [0, .026, 0], .0065, c['brass'], None, out=o, W=W))
    for q in out:
        q.fine = True
    return out


def agnes(t, c, level):
    t = frocks.figure(t, bust=.026, waist=.022)
    top = town.shirt(t, c["shirt"], c["brass"], level, open_to=1.46, low=1.0, band=False, roll=1.225, full=.004, buttons=False, chest=.045)
    legs = wear.trousers(t, c['trousers'], into=.20, top=1.05, room=.004, blouse=.010)
    d = cover_of(top[4:] + legs, low=.95)
    front = town.bib(t, d, c['apron'], level, top=1.335)
    straps = town.braces(t, top + legs + front[:1], c['belt'], c['brass'], level, bib=1.335)
    hide = town.apron(t, top[4:] + legs + front[:1], c['apron'], level, low=.46)
    for p in front:
        p.more['stuff'][:, 0], p.more['stuff'][:, 1] = wear.WEAVE['leather'] / 255, .6
    e = cover_of(top[4:] + legs + front[:1] + hide[:2], low=.9, high=1.15).ease(3)
    belt = [wear.strap(e, t, 1.026, 1.034, .062, .056, c['belt'], out=.004, thick=.005, n=(44, 32, 18)[level], W=bone((HIPS, .8), (1, .2)))]
    if level < 2:
        belt.append(buckle(e.at(.02, 1.026, .015), [0, 0, 1], .070, .056, .0044, c['brass'], t))
        for a in np.r_[np.linspace(.32, 2 * np.pi - .32, (22, 12)[level])]:
            if abs(a - .78) > .22:
                p = e.at(a, 1.026 + .004 * (1 - np.cos(a)), .0105)
                belt.append(button(p, .0062, c['brass'], t, out=np.array([np.sin(a), 0, np.cos(a)]), W=bone((HIPS, .8), (1, .2))))
                belt[-1].fine = True
    scarf = town.neck_cloth(t, cover_of(top[4:5] + [t.neck]), c['scarf'], level, long_=.15, knot=(.004, 1.492), room=.024)
    leaf = [town.laid_collar(t, top + scarf[:1] + straps, c['shirt'], level, front=.50, about=scarf[:1])]
    for p in scarf + leaf:
        p.fine = True
    town.clear_of(leaf[0], straps + top + scarf[:1], gap=.009)
    return (top + legs + front + straps + hide + belt + pouch(e, c, level) + town.gauntlets(t, c['glove'], level, high=1.25)
            + scarf + leaf + town.work_boots(t, c, level, .250) + pick(c, level))
