"""The drifter's things (docs/v3/art/cast/hero-1.jpg): the storm coat with its yoke and swallow tails, the neck rag with a
knot, the satchel on its broad strap, the braid. Metres, in the game's rest pose, cut by the same rules as wear.py.
"""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

from body import SX
from kit import Piece, grid, joined, tube
from mesh import raster
from wear import (Drum, bone, buckle, button, clip, hem, hexa, kerchief_bones, made, normals, ripple, sheet, step, strap, turned)

HIPS, SPINE, CHEST, NECK, COAT_L, COAT_R, TAIL_L, TAIL_L2, TAIL_R, TAIL_R2 = 0, 1, 2, 3, 18, 19, 20, 21, 22, 23


class Globe:
    """how far out a body reaches from one point, in every direction: what is laid over shoulders lies on this"""

    def __init__(self, P, T, c, ease=5, W=240, H=160):
        self.c, self.W, self.H = np.asarray(c, float), W, H
        q = P - self.c
        r = np.linalg.norm(q, axis=1)
        el = np.arcsin(np.clip(q[:, 1] / r, -1, 1))
        best = np.zeros((H, W))
        for turned in (0, 1):  # (twice, half round, so the join at the back is covered)
            a = np.arctan2(*(q[:, [0, 2]].T * (-1 if turned else 1)))
            t = T[np.ptp(a[T], axis=1) < 2.5]
            z = raster(np.stack([(a / (2 * np.pi) + .5) * W, (el / np.pi + .5) * H], 1), r, t, W, H)[2]
            best = np.maximum(best, np.roll(z, W // 2, 1) if turned else z)
        m = best > 0
        i = distance_transform_edt(~m, return_distances=False, return_indices=True)
        own = np.where(m, best, 0)[i[0], i[1]]
        s = own
        for _ in range(6):
            s = np.maximum(own, gaussian_filter(s, ease, mode=('nearest', 'wrap')))
        self.r = gaussian_filter(s, 1.5, mode=('nearest', 'wrap'))

    def at(self, d, out=0.):
        d = d / np.linalg.norm(d, axis=-1, keepdims=True)
        x = (np.arctan2(d[..., 0], d[..., 2]) / (2 * np.pi) + .5) * self.W - .5
        y = np.clip((np.arcsin(np.clip(d[..., 1], -1, 1)) / np.pi + .5) * self.H - .5, 0, self.H - 1.01)
        i, j = np.floor(x).astype(int), y.astype(int)
        u, v, k = x - i, y - j, self.r
        a, b = i % self.W, (i + 1) % self.W
        r = (k[j, a] * (1 - u) + k[j, b] * u) * (1 - v) + (k[j + 1, a] * (1 - u) + k[j + 1, b] * u) * v
        return self.c + d * (r + out)[..., None]


def opening(y):
    """half the turn the coat stands open in front, left and right: on the right it hangs behind the holster"""
    left = np.interp(y, [.4, .9, 1.02, 1.2, 1.38, 1.5], [.98, .90, .80, .62, .52, .48])
    right = np.interp(y, [.4, .9, 1.02, 1.2, 1.38, 1.5], [1.95, 1.90, 1.68, 1.08, .64, .48])
    return left, right


def shirt_front(t, colour, brass):
    """what shows in the open coat: a buttoned shirt"""
    P = t.P

    def fold(p):
        return .0022 * ripple(p, np.array([30., 12, 20]), 5) + .0022 * np.exp(-((p[:, 1] - 1.12) / .07) ** 2) * np.sin(p[:, 1] * 140 + p[:, 0] * 30)
    f = t.cloth(t.trunk & (P[:, 1] > .98), lambda p: .008, colour, 'linen', .86, ease=10, fold=fold,
                tint=lambda p: 1 - .4 * np.exp(-((p[:, 0] - .017) / .0022) ** 2) * (p[:, 2] > 0))
    out = [clip(f, np.minimum(np.where(f.P[:, 2] > -.02, 1., -1.), np.where(f.P[:, 1] > 1.46, (np.hypot(f.P[:, 0] / .066, (f.P[:, 2] - .004) / .09) - 1) * .07, 1.)))]
    d = t.drum.ease(3)
    return out + [button(d.at_x(.004, 1.43 - k * .068, .010), .0058, np.asarray(brass) * .8, t) for k in range(6)]


def coat(t, colour, level=0, cut=None):
    """body and sleeves off the body, the skirts hung from the waist in four panels, a short yoke over the shoulders.
    `cut` makes a plainer coat of it, with no yoke, belt or points: how it stands `open`, where its `hem` is, how far it `flare`s"""
    P, W = t.P, t.W
    stands = cut['open'] if cut else opening
    weave = cut['weave'] if cut else 'canvas'
    colour = np.asarray(colour, float)
    out = []
    # sleeves to the wrist, and a cuff with a strap
    for s, bones in ((1, (5, 6, 7)), (-1, (8, 9, 10))):
        arm = W[:, list(bones)].sum(1) > .02
        seed = 13 if s > 0 else 18

        def fold(p):
            y, a = p[:, 1], np.arctan2(p[:, 0] - s * SX, p[:, 2])
            e = step(1.38, 1.27, y) * step(.93, 1.0, y)
            bend = .5 + np.exp(-((y - 1.18) / .07) ** 2)
            return e * (.0055 * bend * np.sin(y * 120 + 1.3 * np.sin(a + seed) + 2 * np.sin(y * 27 + a)) + .0042 * ripple(p, np.array([26., 16, 26]), seed))
        q = t.cloth(arm & (P[:, 1] > .93), lambda p: .014 + .010 * step(1.36, 1.2, p[:, 1]) + .006 * step(1.12, .98, p[:, 1]), colour, weave, .9, ease=14, fold=fold, centre=lambda p: np.array([s * SX, 0]))
        q = clip(q, q.P[:, 1] - .965)
        out.append(q)
        d = Drum(q.P, q.T, cx=s * SX, cz=q.P[q.P[:, 1] < 1.0][:, 2].mean(), low=.95, high=1.1, H=60).ease(2)
        a = np.linspace(0, 2 * np.pi, 21 if level < 2 else 11)
        rows, shade = [], []
        for y, o, c in ((.970, -.012, .3), (.957, -.002, .6), (.954, .005, 1.05), (.985, .0085, 1.), (1.020, .0095, 1.05), (1.027, .006, .75), (1.026, -.004, .5)):
            rows.append(d.at(a, 0 * a + max(y, .972), o) * [1, 0, 1] + np.stack([0 * a, y + .003 * np.sin(a + s), 0 * a], 1))
            shade.append(np.full(len(a), c))
        rows = [r[::-1] for r in rows[::-1]]
        out.append(turned(sheet(rows, colour * .96, weave, .9, t, loop=True, shade=np.concatenate(shade[::-1]), only=W[:, list(bones)].sum(1) > .5), cx=d.c[0], cz=d.c[2]))
    # the body of it
    d0 = t.drum.ease(5)

    def bfold(p):
        y, a = p[:, 1], np.arctan2(p[:, 0], p[:, 2])
        return .003 * ripple(p, np.array([18., 12, 18]), 31) + .0035 * np.exp(-((y - 1.1) / .06) ** 2) * np.sin(a * 13 + 2 * np.sin(y * 30))
    # (a coat with no yoke over it shows its shoulder seam: there the body of it comes down to the sleeve)
    ease_ = (lambda p: -.008 * step(.13, .20, np.abs(p[:, 0])) * step(1.34, 1.42, p[:, 1])) if cut else (lambda p: 0)
    q = t.cloth((W[:, 5:11].sum(1) < (.62 if cut else .75)) & (P[:, 1] > .95) & (P[:, 1] < 1.60) & (W[:, [12, 13, 15, 16]].sum(1) < .1), lambda p: .026 + .004 * step(1.1, 1.0, p[:, 1]) + ease_(p), colour, weave, .9, ease=24, fold=bfold,
                tint=lambda p: 1 - .35 * np.exp(-(p[:, 0] / .003) ** 2) * (p[:, 2] < 0))
    x, y, z = q.P.T
    a = np.arctan2(x, z)
    L, R = stands(y)
    gap = np.where(a > 0, a - L, -a - R) * .14
    hole = np.where(y > 1.45, (np.hypot(x / .085, (z + .008) / .082) - 1) * .08, 1)
    under = np.where(np.abs(x) > .168, y - np.interp(np.abs(x), [.186, .215], [1.02, 1.45]), 1) if not cut else 1. + 0 * x
    out.append(hem(clip(q, np.minimum.reduce([gap, hole, y - 1.0, under])), .007, lip=.003))
    # the skirts
    drum = Drum(q.P, q.T, cz=-.01, low=.96, high=1.2, H=60).ease(4)
    n, k = ((26, 14), (14, 7), (7, 4))[level]
    for s in (1, -1):
        rows, shade = [], []
        for j in range(k + 1):
            v = j / k
            y0 = 1.03
            o = stands(np.array(y0 - .66 * v))[0 if s > 0 else 1]
            parted_ = step(.36, .96, v)
            slit = -.17 + (.29 if cut else .52) * parted_  # one over the other across the seat; the vent opens below it, over the trousers
            turn = o + (np.pi - slit - o) * np.linspace(0, 1, n + 1)
            back = (turn - o) / (np.pi - slit - o)
            # two points to each side: a long one at the back, a shorter one at the front edge
            low = .315 + .135 * np.abs(back - np.where(back < .5, .10, .84)) / .45
            if cut:
                low = cut['hem'] + .008 * np.sin(turn * 3 + s)
            yy = y0 + (low - y0) * v
            flute = (np.sin(turn * 7 + s) * .55 + np.sin(turn * 12.5 + 2 + v * 1.5) * .45) * .020 * v ** .8
            if cut:
                r = drum.rad(s * turn, np.maximum(yy, .985)) - .009 + .012 * step(0, .12, v) + .003 * (s > 0) * v + cut['flare'] * v ** .85 + flute * .7
            else:
                r = drum.rad(s * turn, np.maximum(yy, .985)) + .003 + (.004 + .010 * step(0, .2, v)) * (s > 0) + .115 * v ** .85 * (.55 + .6 * back) + flute * (1 - .8 * step(.75, 1, back) * (1 - parted_)) + (.075 if s > 0 else .02) * parted_ * back ** 2
            rows.append(drum.c + np.stack([np.sin(s * turn) * r, yy, np.cos(turn) * r], 1))
            edge = 1 - .22 * (np.minimum(back, 1 - back) < .02) - .15 * (v > .97)
            shade.append((1 + 9 * flute) * edge * (1 - .35 * step(.72, 1, v + .10 * np.sin(turn * 9))) * (.72 if j == 0 and not cut else 1))
        rows = np.array(rows)
        F = rows.reshape(-1, 3)
        h = step(.98, .60, F[:, 1]) if cut else step(.93, .54, F[:, 1])  # (the seat of it stays with the hips: the tails part low down, not at the belt)
        f = np.tile(step(.75, .05, back), k + 1) * .5  # (the front edge goes half way with its tail, so no cloth is drawn out between them)
        l2 = step(.80, .50, F[:, 1])
        w = np.zeros((len(F), 28))
        w[:, HIPS] = 1 - h
        w[:, COAT_L if s > 0 else COAT_R] = h * f
        w[:, TAIL_L if s > 0 else TAIL_R] = h * (1 - f) * (1 - l2)
        w[:, TAIL_L2 if s > 0 else TAIL_R2] = h * (1 - f) * l2
        shade = np.concatenate(shade)
        if s < 0:
            rows = rows[:, ::-1]
            w = w.reshape(k + 1, n + 1, 28)[:, ::-1].reshape(-1, 28)
            shade = shade.reshape(k + 1, n + 1)[:, ::-1].ravel()
        out.append(sheet(rows, colour, weave, .92, t, both=True, shade=shade, W=w))
    if cut:
        return out
    # a half belt over the seam, from one front edge round the back to the other
    L, R = (float(e) for e in opening(np.array(1.02)))
    m = (40, 24, 10)[level]
    a = np.linspace(L + .03, 2 * np.pi - R - .03, m + 1)[::-1]
    hold = drum.ease(3)
    rows = [hold.at(a, 0 * a + y, o)[::-1] for y, o in ((1.047, .006), (1.045, .013), (1.028, .0145), (1.004, .0145), (.990, .013), (.987, .006))]
    F = np.array(rows).reshape(-1, 3)
    out.append(turned(sheet(rows, colour * .97, 'canvas', .9, t, both=True, shade=np.repeat([.6, 1.05, 1., 1., .95, .6], m + 1), W=np.tile(bone((HIPS, 1)), (len(F), 1)))))
    # the yoke
    everything = joined([Piece(p.P, p.T, p.N) for p in out[:5]])
    globe = Globe(everything.P, everything.T, (0, 1.34, -.01))
    n, k = ((56, 8), (32, 5), (16, 3))[level]
    a = np.linspace(.42, 2 * np.pi - .42, n + 1)
    rows, shade = [], []
    for j in range(k + 1):
        v = j / k
        hang = 1.268 + .012 * np.cos(a * 2) + .006 * np.sin(a * 5) + .062 * np.abs(np.sin(a)) ** 6  # (short over the arms, so they lift under it)
        lo = np.full(len(a), -.6)
        hi = np.full(len(a), 1.2)
        for _ in range(18):  # the slope that ends at the hem's height
            m = (lo + hi) / 2
            p = globe.at(np.stack([np.sin(a) * np.cos(m), np.sin(m), np.cos(a) * np.cos(m)], 1), .02)
            up = p[:, 1] > hang
            hi, lo = np.where(up, m, hi), np.where(up, lo, m)
        top = np.interp(np.abs(np.sin(a)), [0, 1], [1.02, 1.05])
        e = top + (m - top) * v ** .8
        # (its hem is turned out in a shallow fold, that stands off the coat and throws a line of shade on it)
        p = globe.at(np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], 1), .013 + .018 * v ** 2 + .015 * step(.70, 1, v) + .007 * v ** 2 * np.sin(a * 9 + 1))
        rows.append(p)
        shade.append((1 + .10 * np.sin(a * 9 + 1) * v) * (1.12 if j == k else .90 if j == k - 1 else 1) * (.8 if j == 0 else 1))
    in_ = (rows[-1] - globe.c) * [1, 0, 1]
    in_ /= np.linalg.norm(in_, axis=1)[:, None]
    for o, y_, c in ((.003, -.007, .85), (.016, -.003, .35)):
        rows.append(rows[k] - in_ * o + [0, y_, 0])
        shade.append(np.full(n + 1, c))
    F = np.array(rows).reshape(-1, 3)
    # it goes wherever the coat under it goes, or a lifted sleeve comes through it
    under = np.concatenate([p.more['W'] for p in out[:5]])
    far, i = cKDTree(everything.P).query(F, k=20)
    f = 1 / (far + .012) ** 2
    w = (under[i] * f[..., None]).sum(1) / f.sum(1)[:, None]
    # but it hangs from the upper chest: only the caps of the shoulders carry it with the arm, and those less than half way
    arms = [5, 6, 7, 8, 9, 10]
    share = w[:, arms].sum(1)
    keep = .36 * step(.09, .235, np.abs(F[:, 0]))
    w[:, arms] *= np.minimum(1, keep / np.maximum(share, 1e-6))[:, None]
    w[:, CHEST] += 1 - w.sum(1)
    out.append(sheet(rows, colour * 1.04, 'canvas', .9, t, both=True, shade=np.concatenate(shade), W=w))
    out.append(big_collar(t, colour, level))
    return out


def big_collar(t, colour, level=0):
    """turned half up"""
    d = t.neck_drum
    n = (44, 26, 14)[level]
    a = np.linspace(-1, 1, n + 1)
    b = np.pi - a * np.pi * .80
    tip = np.abs(a) ** 4
    hug = d.rad(b, 1.55 + 0 * a)
    rows = [d.c + np.stack([np.sin(b) * q, y, np.cos(b) * q], 1) for y, q in (
        (1.480 - .03 * tip, hug + .014 + .02 * tip), (1.545 - .01 * tip, hug + .022 + .02 * tip), (1.592 - .012 * tip, hug + .036 + .03 * tip), (1.597 - .014 * tip, hug + .044 + .036 * tip),
        (1.565 - .025 * tip, hug + .058 + .055 * tip), (1.522 - .035 * tip, hug + .070 + .075 * tip))]
    return turned(sheet(rows, colour * 1.03, 'canvas', .9, t, both=True, shade=np.repeat([.45, .7, 1.05, 1.1, 1., .85], n + 1), W=kerchief_bones(np.array(rows).reshape(-1, 3))))


def rag(t, colour, level=0):
    """a rag tied at the throat: two turns round the neck, a knot, two ends"""
    d = t.neck_drum
    n = (36, 20, 10)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    rows, shade = [], []
    for v in np.linspace(0, 1, (13, 7, 4)[level]):
        roll = np.sin(v * np.pi * 3 + .5 * np.sin(a * 2))
        y = 1.566 - .010 * np.cos(a) - .075 * v - .016 * v * np.cos(a)
        rows.append(d.c + np.stack([np.sin(a), 0 * a, np.cos(a)], 1) * (d.rad(a, 1.55 + 0 * a) + .003 + .011 * np.sin(np.pi * v) ** .6 + .0075 * roll + .014 * v + .002 * np.sin(a * 11 + v * 5))[:, None] * [1, 0, 1] + np.stack([0 * a, y, 0 * a], 1))
        shade.append(1 + .2 * roll)
    out = [sheet(rows, colour, 'linen', .86, t, loop=True, both=level < 2, shade=np.concatenate(shade), W=kerchief_bones(np.array(rows).reshape(-1, 3)))]
    c = np.array([.004, 1.492, d.c[2] + float(d.rad(0., 1.52)) + .030])
    P, T, N, U = grid(10 if level < 2 else 6, 6 if level < 2 else 3, lambda u, v: c + np.array([.021 * np.sin(v * np.pi) * np.cos(u * 2 * np.pi) * (1 + .12 * np.sin(v * 9)), .019 * np.cos(v * np.pi), .015 * np.sin(v * np.pi) * np.sin(u * 2 * np.pi)]))
    if (N * (P - c)).sum() < 0:
        T, N = T[:, ::-1], -N
    w = kerchief_bones(P)
    out.append(made(P, T, N, U * .06, np.outer(1 + .2 * np.sin(U[:, 1] * 22 + U[:, 0] * 6), colour), 'linen', .86, w))
    chest = t.drum.ease(4)
    for s, long_, lean in ((1, .125, .34), (-1, .105, -.42)):
        rows, shade = [], []
        m, k = ((6, 8), (4, 4), (2, 2))[level]
        for v in np.linspace(0, 1, k + 1):
            wide = .012 + .030 * np.sin(min(v * 1.25, 1) * np.pi / 2) - .020 * step(.72, 1, v)
            r = []
            for u in np.linspace(-1, 1, m + 1):
                x = c[0] + s * .006 + lean * long_ * v + u * wide
                y = c[1] - .008 - long_ * v + .020 * abs(u) * (v > .9)
                z = max(chest.at_x(x, y, .018)[2], c[2] - .035 * v) + .006 * np.sin(u * 4.5 + v * 3 + s)
                r.append([x, y, z])
            rows.append(r)
            shade.append(1 + .22 * np.sin(np.linspace(-1, 1, m + 1) * 4.5 + v * 3 + s))
        out.append(sheet(rows, colour, 'linen', .86, t, both=True, shade=np.concatenate(shade), W=bone((CHEST, 1))))
    return out


def satchel(t, over, colour, brass, level=0, size=(.104, .092, .044), y=.950, key=True, turn=1.95):
    """a leather bag at the left hip on a broad strap from the right shoulder, a key hanging from its flap"""
    colour = np.asarray(colour, float)
    out = []
    globe = Globe(over.P, over.T, (0, 1.22, -.01), ease=4)
    u = np.array([-.42, 1., 0])
    u /= np.linalg.norm(u)
    w = np.array([0, 0, 1.])
    n = (56, 30, 16)[level]
    th = np.linspace(0, 2 * np.pi, n + 1)
    # (from the shoulder steeply down over the chest, then round to the hip, so that the bag rides high)
    lean = (.42 + .62 * step(.8, -.8, np.cos(th)))[:, None]
    d = np.concatenate([-lean, 1 + 0 * lean, 0 * lean], 1) / np.hypot(lean, 1) * np.cos(th)[:, None] + w * np.sin(th)[:, None]
    run = np.roll(d[:-1], -1, 0) - np.roll(d[:-1], 1, 0)
    across = np.cross(d, np.concatenate([run, run[:1]]))
    across /= np.linalg.norm(across, axis=1)[:, None]
    rows, shade = [], []
    for h, o, c in ((-.52, .004, .5), (-.5, .009, .8), (-.40, .0105, .72), (-.36, .0105, 1.08), (.36, .0105, 1.08), (.40, .0105, .72), (.5, .009, .8), (.52, .004, .5)):
        rows.append(globe.at(d + across * (.046 * h / np.linalg.norm(globe.at(d) - globe.c, axis=1))[:, None], o))  # (as broad low down as on the shoulder)
        shade.append(np.full(n + 1, c))
    F = np.array(rows).reshape(-1, 3)
    W = np.zeros((len(F), 28))
    c, s = step(1.16, 1.34, F[:, 1]), step(1.10, .98, F[:, 1])
    W[:, CHEST], W[:, HIPS], W[:, SPINE] = c, s * (1 - c), (1 - s) * (1 - c)
    q = sheet(rows, colour * .85, 'leather', .55, t, loop=True, shade=np.concatenate(shade), W=W)
    f = np.cross(q.P[q.T[:, 1]] - q.P[q.T[:, 0]], q.P[q.T[:, 2]] - q.P[q.T[:, 0]])
    if (f * (q.P[q.T].mean(1) - globe.c)).sum() < 0:
        q = Piece(q.P, q.T[:, ::-1], -q.N, q.U, **q.more)
    q = clip(q, q.P[:, 1] - max(q.P[:, 1].min() + .06, y + size[1] + .015))
    out.append(q)
    t0 = 1.02
    at = globe.at((u * np.cos(t0) + w * np.sin(t0))[None], .014)[0]
    out.append(buckle(at, at - globe.c, .058, .062, .0042, brass, t, W=bone((CHEST, 1))))
    # the bag: a soft box, a flap over the front of it
    a0 = turn
    o = np.array([np.sin(a0), 0, np.cos(a0)])
    side = np.array([np.cos(a0), 0, -np.sin(a0)])
    size = np.array(size)
    hip = over.P[(over.P[:, 1] > .93) & (over.P[:, 1] < 1.06) & (np.abs(over.P[:, 0]) < .30)]
    c = o * (np.percentile(hip @ o, 98) + .034 + size[2]) + [0, y, 0]

    def box(u_, v):
        a, b = u_ * 2 * np.pi, (v - .5) * np.pi
        e = lambda x, k: np.sign(x) * abs(x) ** k
        x, y, z = e(np.cos(b), .22) * e(np.cos(a), .22), e(np.sin(b), .22), e(np.cos(b), .22) * e(np.sin(a), .22)
        return c + side * x * size[0] * (1 + .06 * -y) + np.array([0, 1, 0]) * y * size[1] + o * z * size[2] * (1.1 - .25 * y)
    # the strap comes out over the half belt and down to the two top corners of the bag
    for ahead in (1, -1):
        end = q.P[(q.P[:, 2] * ahead > 0) & (q.P[:, 1] < q.P[:, 1].min() + .02)].mean(0)
        to = c - side * ahead * size[0] * .74 + [0, size[1] * .86, 0]
        v = np.linspace(-.12, 1, (9, 6, 4)[level])[:, None]
        way = end + (to - end) * v
        d = way - globe.c
        skin = globe.at(d / np.linalg.norm(d, axis=1)[:, None], .022)
        out_by = np.maximum(np.linalg.norm(skin[:, [0, 2]], axis=1), np.linalg.norm(way[:, [0, 2]], axis=1)) / np.linalg.norm(way[:, [0, 2]], axis=1)
        way[:, [0, 2]] *= (1 + (out_by - 1) * (1 - np.clip(v[:, 0], 0, 1) ** 4))[:, None]
        along = np.gradient(way, axis=0)
        flat = np.cross(along, way * [1, 0, 1])
        flat *= .021 / np.linalg.norm(flat, axis=1)[:, None]
        r = [way - flat, way, way + flat]
        out.append(sheet(r, colour * .85, 'leather', .55, t, both=True, shade=np.repeat([.85, 1.08, .85], len(way)), W=np.tile(bone((HIPS, 1)), (3 * len(way), 1))))
    W = bone((HIPS, 1))
    P, T, N, U = grid((20, 14, 8)[level], (12, 8, 4)[level], box)
    if (N * (P - c)).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-9
    out.append(made(P, T[ok], N, U * [.4, .2], np.outer(.85 + .2 * U[:, 1], colour), 'leather', .5, W, worn=.1))
    m, k = ((10, 9), (6, 5), (3, 3))[level]
    rows, shade = [], []
    for v in np.linspace(0, 1, k + 1):
        r = []
        for x in np.linspace(1, -1, m + 1):
            y = np.interp(v, [0, .2, 1], [1.02, 1.05, -.25 + .28 * abs(x) ** 3])
            z = np.interp(v, [0, .2, .32, 1], [-.7, .75, 1.20, 1.36]) - .12 * x * x * (v > .2)
            r.append(c + side * x * size[0] * 1.045 + np.array([0, y * size[1], 0]) + o * z * size[2])
        rows.append(r)
        shade.append(np.where(np.abs(np.linspace(1, -1, m + 1)) > .93, .7, 1.05) * (.7 if v > .97 else 1))
    q = sheet(rows, colour * 1.1, 'leather', .48, t, both=True, shade=np.concatenate(shade), W=W)
    f = np.cross(q.P[q.T[:, 1]] - q.P[q.T[:, 0]], q.P[q.T[:, 2]] - q.P[q.T[:, 0]])
    if (f * (q.P[q.T].mean(1) - c)).sum() < 0:
        q.T, q.N = q.T[:, ::-1].copy(), -q.N
    out.append(q)
    front = c + o * size[2] * 1.45
    if level < 2 and key:
        ring = [front + side * .013 * np.cos(a) + np.array([0, .013 * np.sin(a) + .006, 0]) + o * .004 for a in np.linspace(0, 2 * np.pi, 13)]
        parts = [tube(ring, .0024, 5, up=o, cap=False), tube([front + o * .006 + np.array([0, y, 0]) for y in (-.006, -.03, -.062)], .0032, 5),
                 tube([front + o * .006 + np.array([0, -.052, 0]) + side * x for x in (.002, .016)], (.0034), 4), tube([front + o * .006 + np.array([0, -.061, 0]) + side * x for x in (.002, .014)], (.0034), 4)]
        out += [made(p, tt, nn, uu * .02, brass, 'plain', .32, W, metal=1.) for p, tt, nn, uu in parts]
    return out


def braid(over, colours, level=0):
    """three strands from the nape forward down the back over the yoke, bound in red. Returns hair (metres, for the hair's own mesh) and the binding"""
    P = np.array([[.000, 1.665, -.098], [.003, 1.632, -.116], [.008, 1.602, -.134], [.013, 1.560, -.150], [.016, 1.500, -.150], [.012, 1.430, -.150], [.004, 1.350, -.150], [-.002, 1.270, -.150], [.002, 1.200, -.150]])
    from hair import curve
    n = (60, 26, 12)[level]
    L = curve(P, n)
    drum = over.ease(5)
    a = np.arctan2(L[:, 0] - drum.c[0], L[:, 2] - drum.c[2])
    r = np.hypot(L[:, 0] - drum.c[0], L[:, 2] - drum.c[2])
    need = drum.rad(a, np.minimum(L[:, 1], 1.555)) + .020
    k = step(1.60, 1.55, L[:, 1])  # lower down it lies on the coat
    r2 = np.maximum(r, r * (1 - k) + np.maximum(need, .06) * k)
    L = drum.c + np.stack([np.sin(a) * r2, L[:, 1], np.cos(a) * r2], 1)
    t = np.gradient(L, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    o = np.stack([np.sin(a) * .7, .5 * step(1.42, 1.55, L[:, 1]), np.cos(a) * .7 + .1], 1)
    o -= (o * t).sum(1, keepdims=True) * t
    o /= np.linalg.norm(o, axis=1, keepdims=True)
    s = np.cross(o, t)
    v = np.linspace(0, 1, n)
    big = np.interp(v, [0, .15, .8, 1], [.80, 1., .84, .58])
    out = []
    for j in range(3):
        th = v * 2 * np.pi * 5.2 + j * 2 * np.pi / 3
        line = L + s * (.0205 * big * np.sin(th))[:, None] + o * (.0105 * big * np.sin(2 * th))[:, None]
        p, T, N, U = tube(line, np.stack([.0185 * big, .0145 * big], 1), 7 if level < 2 else 4, up=(0, 0, 1), cap=False)
        m = len(p) // n
        out.append(Piece(p, T, N, np.stack([U[:, 0] * 2 % 1, U[:, 1] * 6], 1), lock=np.tile([8 / 255, .3 + .2 * j, 1, .03], (len(p), 1)), along=np.repeat(np.gradient(line, axis=0) * 100, m, 0)))
    end, down = L[-1], t[-1]
    P2 = [end - down * .004, end + down * .012, end + down * .028]
    ties = []
    for y in np.linspace(0, .028, 4 if level < 2 else 2):
        ring = [end + down * y + s[-1] * .0145 * np.cos(q) + o[-1] * .0125 * np.sin(q) for q in np.linspace(0, 2 * np.pi, 11 if level < 2 else 6)]
        p, T, N, U = tube(ring, .0052, 5 if level < 2 else 3, up=down, cap=False)
        ties.append(made(p, T, N, U * .03, np.asarray(colours['tie']) * (1 + .1 * np.sin(y * 300)), 'linen', .85, bone((CHEST, 1))))
    # the loose brush below the binding, as strips
    from hair import strip
    rng = np.random.default_rng(6)
    for i in range((22, 12, 5)[level]):
        q = rng.uniform(0, 2 * np.pi)
        u_ = s[-1] * np.cos(q) + o[-1] * np.sin(q)
        f = np.linspace(0, 1, 7)
        lng = rng.uniform(.075, .125)
        line = P2[2] + u_ * (.006 + .013 * np.sin(np.clip(f * 1.7, 0, 1) * np.pi / 2) - .007 * f ** 2)[:, None] + down * (lng * f)[:, None] + s[-1] * (.006 * np.sin(f * 5 + q) * f)[:, None]
        m = strip(line * 1000, np.tile(u_ + o[-1] * .5, (7, 1)), 13 * (1.0 + (level > 0) * .5), int(rng.choice((2, 3, 4))), rng.uniform(), .04, across=1)
        m.P = m.P / 1000
        out.append(m)
    hairs = joined(out)
    return hairs, ties
