"""Brother Ignacio, last friar of the mission (docs/v3/art/cast/ignacio.jpg): a brown wool habit to the ankles, sleeves wide as
bells, a short cape that ends in a point behind, a hood lying in folds on his shoulders, a white cord with three knots, beads and a
wooden cross at the cord, a medal on a string. Metres in the game's rest pose.
"""
import numpy as np

import coat
import frocks
import town
import wear
from body import SX
from foes import rod
from kit import grid, tube
from town import cover_of, outward, trunk_bones
from wear import bone, made, ripple, sheet, step

HIPS, CHEST = 0, 2


def bell_sleeves(t, colour, level):
    """from the shoulder to the wrist, wide enough at the mouth to put the other hand in"""
    out = []
    n, k = ((30, 16), (16, 8), (8, 3))[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    for s, bones in ((1, (5, 6, 7)), (-1, (8, 9, 10))):
        own = t.W[:, list(bones)].sum(1) > .5
        d = wear.Drum(t.P, t.T[own[t.T].all(1)], cx=s * SX, cz=-.005, low=.95, high=1.46, H=90).ease(3)
        far = .5 + .5 * np.sin(a) * s          # 1 on the outside of the arm, 0 toward the body
        back = .5 - .5 * np.cos(a)
        rows, shade = [], []
        for i, v in enumerate(np.linspace(0, 1, k + 1)):
            y = 1.455 - (1.455 - .985) * v
            open_ = step(.30, 1., v)
            o = .004 + .028 * step(0, .35, v) + open_ * (.012 + .052 * far + .045 * back)
            f = np.sin(a * 5 + 3 * v + s) * .55 + np.sin(a * 8 - 5 * v) * .45
            o = o + .010 * f * (.3 + .7 * v)
            foot = -.055 * open_ * back - .030 * open_ * far     # (its mouth hangs lower behind than over the hand)
            p = d.at(a, 0 * a + max(y, .99), 0 * a)
            r = np.maximum(d.rad(a, 0 * a + max(y, .99)), d.rad(a, 0 * a + 1.20) * open_) + o
            rows.append(np.stack([d.c[0] + np.sin(a) * r, y + foot + .006 * np.sin(a * 3 + s) * v, d.c[2] + np.cos(a) * r], 1))
            shade.append((1 + .26 * f) * (.8 if i == k else 1))
        # the cloth turns in at the mouth and goes dark
        for o, up, c in ((-.006, .004, .6), (-.016, .075, .22)):
            q = (rows[k] - d.c) * [1, 0, 1]
            q = q * (1 + o / np.linalg.norm(q, axis=1))[:, None]
            rows.append(q + d.c * [1, 0, 1] + np.stack([0 * a, rows[k][:, 1] + up, 0 * a], 1))
            shade.append(np.full(n + 1, c))
        F = np.array(rows).reshape(-1, 3)
        # what hangs under the forearm goes with it
        up_ = bones[0]
        h = step(1.24, 1.14, F[:, 1])
        W = np.zeros((len(F), 28))
        W[:, up_], W[:, up_ + 1] = 1 - h, h
        near = step(1.36, 1.43, F[:, 1])
        W *= (1 - .45 * near)[:, None]
        W[:, CHEST] += .45 * near
        out.append(outward(sheet(rows, colour, 'wool', .95, t, loop=True, both=True, shade=np.concatenate(shade), W=W), (d.c[0], 0, d.c[2])))
    return out


def cape(t, over, colour, level, front=1.215, side=1.235, point=1.02, out=.020):
    """round the shoulders to the upper arm, its hem turned; behind it runs out in a point"""
    P = np.concatenate([p.P for p in over])
    T = np.concatenate([p.T + n for p, n in zip(over, np.r_[0, np.cumsum([len(p.P) for p in over])])])
    globe = coat.Globe(P, T, (0, 1.36, -.01), ease=10)
    n, k = ((60, 13), (30, 7), (14, 3))[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    el = np.linspace(1.35, -1.2, 120)
    d = np.stack([np.sin(a)[:, None] * np.cos(el), np.tile(np.sin(el), (n + 1, 1)), np.cos(a)[:, None] * np.cos(el)], -1)
    S = globe.at(d, out)
    r, y = np.maximum.accumulate(np.hypot(S[..., 0], S[..., 2] + .01), 1), S[..., 1]
    behind = np.exp(-((np.abs(a - np.pi)) / .46) ** 1.6)
    low = front + (side - front) * np.sin(a) ** 2 - (front - point) * behind
    rows, shade = [], []
    for j in range(k + 2):
        v = min(j, k) / k
        q = np.zeros((n + 1, 3))
        f = np.sin(a * 11 + .8) * .6 + np.sin(a * 17 + 2) * .4
        for i in range(n + 1):
            k0 = int(np.argmax(r[i] > .072))
            far = np.r_[0, np.cumsum(np.hypot(np.diff(r[i, k0:]), np.diff(y[i, k0:])))]
            stop = np.interp(-low[i], -y[i, k0:], far)
            w = np.interp(v * stop, far, np.arange(len(far)))
            rr = np.interp(w, np.arange(len(far)), r[i, k0:]) + (.011 * f[i] + .010) * v ** 1.5 - .012 * (j > k)
            q[i] = [np.sin(a[i]) * rr, np.interp(w, np.arange(len(far)), y[i, k0:]) + .004 * (j > k), np.cos(a[i]) * rr - .01]
        rows.append(q)
        shade.append((1 + .24 * f * v) * (.45 if j > k else 1.12 if j == k else .93 if j == k - 1 else 1))
    F = np.array(rows).reshape(-1, 3)
    W = trunk_bones(F)
    arm = step(.13, .23, np.abs(F[:, 0])) * step(1.12, 1.40, F[:, 1]) * .50
    for s, b in ((1, 5), (-1, 8)):
        m = arm * (F[:, 0] * s > 0)
        W *= (1 - m)[:, None]
        W[:, b] += m
    return outward(sheet(rows, colour, 'wool', .95, t, loop=True, both=True, shade=np.concatenate(shade), W=W))


def hood(t, over, colour, level, point=1.17):
    """thrown back: a thick roll of cloth round the neck, open at the throat, that falls behind into a pointed bag"""
    nk, d = t.neck_drum, cover_of(over, low=1.10, high=1.62).ease(3)
    n = (52, 28, 14)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    ahead, back = .5 + .5 * np.cos(a), .5 - .5 * np.cos(a)
    hug = np.max([nk.rad(a, h + 0 * a) for h in (1.52, 1.54, 1.56)], 0)
    tail = np.exp(-((np.abs(a - np.pi)) / .60) ** 2)
    # (how far out from the neck, how high): from inside the collar, over the roll, down to where it lies on the cape
    prof = [(.004, -.040, .35), (.007, .000, .55), (.013, .028, .9), (.026, .040, 1.12), (.046, .034, 1.1), (.064, .012, 1.0), (.074, -.018, .82), (.070, -.040, .6)]
    if level == 2:
        prof = prof[::2] + prof[-1:]
    rows, shade = [], []
    f = np.sin(a * 6 + .7) * .5 + np.sin(a * 10 + 2) * .5
    for i, (o, h, c) in enumerate(prof):
        w = i / (len(prof) - 1)
        base = 1.545 - .070 * ahead ** 2.2 + .012 * back
        yy = base + h * (.75 + .55 * back) - .030 * w * ahead ** 2 + .006 * f * w
        r = hug + o * (.70 + .62 * back) + .007 * f * w
        if w > .6:
            r = np.maximum(r, d.rad(a, np.minimum(yy, 1.52)) + .008)
        rows.append(np.stack([np.sin(a) * r, yy, np.cos(a) * r + nk.c[2]], 1))
        shade.append(c * (1 + .22 * f * w))
    # the bag behind
    last = rows[-1].copy()
    m = (9, 5, 2)[level]
    for v in np.linspace(0, 1, m + 1)[1:]:
        q = last.copy()
        fall = (1.50 - point) * tail * np.interp(np.abs(a - np.pi), [0, .15, .7], [1, .93, .2])
        q[:, 1] = last[:, 1] - fall * v
        lie = d.rad(a, np.minimum(q[:, 1], 1.50)) + .008 + .020 * np.sin(np.pi * min(1, v * 1.02)) * tail + .006 * np.sin(v * 9 + a * 6) * tail
        r = np.where(tail > .02, np.maximum(lie, 0), np.hypot(last[:, 0], last[:, 2] - nk.c[2]) - .004 * v)
        r0 = np.hypot(last[:, 0], last[:, 2] - nk.c[2])
        r = r0 + (r - r0) * step(0, .35, v)
        squeeze = 1 - .55 * v * tail                               # (toward its point)
        b = np.pi + (a - np.pi) * np.where(tail > .02, squeeze, 1)
        q[:, 0], q[:, 2] = np.sin(b) * r, np.cos(b) * r + nk.c[2]
        rows.append(q)
        shade.append((.80 + .25 * np.sin(v * 9 + 1) * tail) * (.6 if v == 1 else 1) + 0 * a)
    F = np.array(rows).reshape(-1, 3)
    W = trunk_bones(F)
    hi = step(1.50, 1.58, F[:, 1]) * .35
    W *= (1 - hi)[:, None]
    W[:, 3] += hi
    p = outward(sheet(rows, colour, 'wool', .95, t, loop=True, both=True, shade=np.concatenate(shade), W=W))
    p.fine = level > 0
    return p


def cord(t, over, colour, level, y=1.035, at=-.42):
    """twice round the waist and down to the shins, with the three knots of his vows"""
    d = over.ease(2)
    n = (48, 26, 12)[level]
    out = []
    a = np.linspace(0, 2 * np.pi, n + 1)
    for i in range((2, 1, 1)[level]):
        r = d.rad(a, y + 0 * a) + .012
        L = np.stack([np.sin(a) * r, y - .017 * i + .010 * np.cos(a), np.cos(a) * r - .01], 1)
        out.append(rod(L, .0085, (7, 5, 3)[level], colour, 'braid' if False else 'linen', .9, bone((HIPS, .8), (1, .2)), cap=False))
    k = (22, 12, 5)[level]
    v = np.linspace(0, 1, k + 1)
    yy = y - (y - .40) * v
    b = at + .05 * np.sin(v * 5)
    r = np.maximum.accumulate(np.array([float(over.rad(np.array([q]), np.array([h]))[0]) for q, h in zip(b, yy)])) + .016
    L = np.stack([np.sin(b) * r, yy, np.cos(b) * r - .01], 1)
    W = lambda P: frocks.swing(P, .22)
    P, T, N, U = tube(L, .0085, (7, 5, 3)[level], up=(0, 0, 1))
    out.append(made(P, T, N, U * .03, colour, 'linen', .9, W(P)))
    if level < 2:
        for q in (.02, .36, .62, .88):
            c = np.array([np.interp(q, v, L[:, i]) for i in range(3)])
            P, T, N, U = grid(9 if level == 0 else 6, 5 if level == 0 else 3, lambda u, w: c + np.array([.019 * np.sin(w * np.pi) * np.cos(u * 2 * np.pi), .024 * np.cos(w * np.pi), .018 * np.sin(w * np.pi) * np.sin(u * 2 * np.pi)]) * (1 + .13 * np.sin(u * 13 + w * 9)))
            if (N * (P - c)).sum() < 0:
                T, N = T[:, ::-1], -N
            out.append(made(P, T, N, U * .03, colour * 1.05, 'linen', .9, np.tile(W(c[None])[0], (len(P), 1))))
    for p in out:
        p.fine = True
    return out


def beads(t, over, wood, level, at=.62, y=1.03):
    """a loop of wooden beads hung over the cord, a cross at its end"""
    if level == 2:
        return []
    out = []
    n = (22, 12)[level]
    u = np.linspace(0, 1, n)
    b = at + .055 * np.cos(u * 2 * np.pi)
    yy = y - .150 * np.sin(u * np.pi) ** .8
    P0 = np.stack([over.rad(b, yy) + .016, yy], 1)
    L = np.stack([np.sin(b) * P0[:, 0], yy, np.cos(b) * P0[:, 0] - .01], 1)
    for c in L:
        w = frocks.swing(c[None], .22)[0]
        P, T, N, U = grid(6, 4 if level == 0 else 2, lambda p, q: c + .0072 * np.array([np.sin(q * np.pi) * np.cos(p * 2 * np.pi), np.cos(q * np.pi), np.sin(q * np.pi) * np.sin(p * 2 * np.pi)]))
        if (N * (P - c)).sum() < 0:
            T, N = T[:, ::-1], -N
        out.append(made(P, T, N, U * .02, wood, 'plain', .42, np.tile(w, (len(P), 1))))
    c = L[n // 2]
    o = np.array([np.sin(at), 0, np.cos(at)])
    x = np.cross([0, 1., 0], o)
    w = frocks.swing((c - [0, .05, 0])[None], .22)[0]
    foot = float(over.rad(np.array([at]), np.array([c[1] - .09]))[0]) + .016
    end = np.array([np.sin(at) * foot, c[1] - .090, np.cos(at) * foot - .01])
    mid = c + (end - c) * .40
    for line, r in (([c + (end - c) * .06, end], .0062), ([mid - x * .024, mid + x * .024], .0058)):
        P, T, N, U = tube(np.array(line), r, 4, up=o)
        out.append(made(P, T, N, U * .03, wood * .85, 'plain', .5, np.tile(w, (len(P), 1))))
    for p in out:
        p.fine = True
    return out


def medal(d, tin, string, level):
    if level == 2:
        return []
    out = []
    foot = d.at_x(0., 1.290, .012)
    for s in (1, -1):
        x = np.linspace(1, 0, 7)
        L = np.array([d.at_x(s * .060 * q ** .8, 1.290 + .120 * q, .009) for q in x])
        P, T, N, U = tube(L, .0016, 3, cap=False)
        out.append(made(P, T, N, U * .02, string, 'leather', .8, trunk_bones(P)))
    c = foot - [0, .020, 0]
    P, T, N, U = grid(12 if level == 0 else 8, 3, lambda u, v: c + np.array([.0125 * np.cos(u * 2 * np.pi) * v, .0175 * np.sin(u * 2 * np.pi) * v, .0030 - .0025 * v ** 4]))
    if N[:, 2].sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-10
    out.append(made(P, T[ok], N, U * .02, tin, 'plain', .36, bone((CHEST, 1)), metal=1.))
    for p in out:
        p.fine = True
    return out


def ignacio(t, c, level):
    wool = c['habit']
    under = town.shirt(t, wool, c['wood'], level, open_to=1.49, roll=1.30, low=1.0, band=False, full=.004, buttons=False)
    trunk = [frocks.woven(p, 'wool', .95) for p in under[4:5]]
    arms = bell_sleeves(t, wool, level)
    form = wear.trousers(t, wool, into=.34, room=.010)
    sk = frocks.Skirt(form, top=1.06, low=.068, side=.262, ahead=.290, behind=.300, folds=.013, many=11)
    dust = lambda a, y: 1 + .55 * step(.20, .07, y) * (.6 + .4 * np.sin(a * 7 + 1))
    skirt = sk.cloth(t, wool, level, shade=dust)
    # pleats gathered under the cord
    robe = cover_of(trunk + [skirt], low=.05, high=1.3)
    mantle = cape(t, trunk + arms, wool * 1.06, level)
    cowl = hood(t, [mantle], wool * 1.10, level)
    front = cover_of([mantle], low=1.2, high=1.56).ease(1)
    boots = wear.boots(t, c['boots'], top=.13, blunt=1.)
    return (trunk + arms + [skirt, mantle, cowl] + cord(t, robe, c['cord'], level) + beads(t, robe, c['wood'], level)
            + medal(front, c['tin'], c['string'], level) + boots)
