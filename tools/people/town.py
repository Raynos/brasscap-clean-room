"""What the people of Main Street wear and carry (docs/v3/art/cast/<name>.jpg). Metres, in the game's rest pose, cut by the
same rules as wear.py and coat.py. Each outfit is a function (tailor, colours, level) that gives a list of pieces.
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

import coat
import wear
from body import FA, SX, SY, UA
from kit import Piece, grid, joined, tube
from wear import Drum, bone, buckle, button, clip, hem, hexa, kerchief_bones, made, ripple, sheet, step, turned

HIPS, CHEST, HAND_L, HAND_R, COAT_L, COAT_R, HANG = 0, 2, 7, 10, 18, 19, 25
# where a closed hand holds a thing, and the bone that carries what hangs from it: the game keeps that bone upright under the hand
GRIP_R = np.array([-SX + .012, SY - UA - FA - .085, .03])
WRIST = np.array([-SX - .046, SY - UA - FA + .020, -.004])  # (the staple of Sam's broken irons)


def cover_of(pieces, low=1.0, high=1.62):
    """a drum of everything laid on so far"""
    q = joined([Piece(p.P, p.T, p.N) for p in pieces])
    return Drum(q.P, q.T, cz=-.01, low=low, high=high)


def clear_of(p, under, gap=.004, reach=.02):
    """push a piece out until it lies `gap` over what is really beneath it, a little more smoothly than point by point"""
    Q = np.concatenate([u.P for u in under])
    N = np.concatenate([u.N for u in under])
    out = (N * (Q - [0, 0, -.01]) * [1, 0, 1]).sum(1) > 0   # (not the inside of a hem)
    Q, N = Q[out], N[out]
    tree, own = cKDTree(Q), cKDTree(p.P)
    near = own.query(p.P, k=min(12, len(p.P)))[1]
    for _ in range(2):
        d, i = tree.query(p.P, k=6)
        w = 1 / (d + .002) ** 2
        w /= w.sum(1, keepdims=True)
        high = (((p.P[:, None] - Q[i]) * N[i]).sum(2) * w).sum(1)
        n = (N[i] * w[..., None]).sum(1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        more = (gap - high).clip(0, reach) * (d[:, 0] < .03)
        more = np.maximum(more, more[near].mean(1))
        p.P = p.P + n * more[:, None]
    return p


def settled(p, eps=.0016):
    """a clean cut leaves needles along it: points closer than this become one, and what is then flat goes"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([p.T[:, [0, 1]], p.T[:, [1, 2]], p.T[:, [2, 0]]])
    e = e[np.linalg.norm(p.P[e[:, 0]] - p.P[e[:, 1]], axis=1) < eps]
    n = len(p.P)
    _, own = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    first = np.full(own.max() + 1, n)
    np.minimum.at(first, own, np.arange(n))
    T = first[own][p.T]
    p.T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])]
    return p


def dickey(t, top, colour, level, high=1.540, low=1.445, gap=.004):
    """the shirt's front between the collar's foot and its buttons: it closes the throat. Its lower edge runs into the shirt"""
    nk, d = t.neck_drum, cover_of(top, low=1.38, high=1.56).ease(2)
    n, k = ((26, 7), (14, 4), (6, 2))[level]
    a = np.linspace(-1.75, 1.75, n + 1)
    foot = np.max([nk.rad(a, h + 0 * a) for h in (1.515, 1.53, 1.545, 1.56)], 0) + .003
    rows = []
    for v in np.linspace(0, 1, k + 1):
        y = high - (high - low) * v
        r = np.maximum(foot, d.rad(a, y + 0 * a) + .004 - .007 * step(.75, 1, v))
        rows.append(d.c * [1, 0, 1] + np.stack([np.sin(a) * r, 0 * a + y, np.cos(a) * r], 1))
    p = outward(sheet(rows, colour, 'linen', .86, t, both=True, W=kerchief_bones(np.array(rows).reshape(-1, 3))))
    skin = (t.P[:, 1] > 1.38) & (t.P[:, 1] < 1.62) & (np.abs(t.P[:, 0]) < .16)
    p = clear_of(p, [Piece(t.P[skin], np.zeros((0, 3), int), t.N[skin])], gap)
    return settled(clip(p, .080 - np.abs(p.P[:, 0])), .004)   # (never out over the shoulders)


class Limb:
    """the outside of a sleeve, asked by turn and height, to lay patches and cuffs on it"""

    def __init__(self, piece, side):
        self.p, self.s = piece, side
        d = piece.P - [side * SX, 0, 0]
        self.a, self.r = np.arctan2(side * d[:, 0], d[:, 2]), np.hypot(d[:, 0], d[:, 2])
        self.tree = cKDTree(np.concatenate([np.stack([(self.a + k) * .07, piece.P[:, 1]], 1) for k in (-2 * np.pi, 0, 2 * np.pi)]))

    def at(self, a, y, out):
        """turn 0 is ahead, a quarter turn is outward"""
        d, i = self.tree.query(np.stack([a * .07, y], -1), k=6)
        i, w = i % len(self.r), 1 / (d + .003) ** 2
        w /= w.sum(-1, keepdims=True)
        r = (self.r[i] * w).sum(-1) + out
        P = np.stack([self.s * (SX + np.sin(a) * r), y, np.cos(a) * r], -1)
        return P, (self.p.more['W'][i] * w[..., None]).sum(-2)

    def patch(self, a, y, half, high, colour, weave, t, level, out=.0035):
        n = (14, 10, 6)[level]
        u = np.linspace(0, 2 * np.pi, n + 1)
        rows, W, shade = [], [], []
        for v in (0, .55, .9, 1.):
            P, w = self.at(a + np.cos(u) * half * v / .07, y + np.sin(u) * high * v, out if v < 1 else -.001)
            rows.append(P)
            W.append(w)
            shade.append(np.full(n + 1, (1.05, 1., .78, .5)[len(rows) - 1]))
        p = sheet(rows, colour, weave, .95, t, loop=True, shade=np.concatenate(shade), W=np.concatenate(W))
        way = p.P - [self.s * SX, 0, 0]
        if (p.N * way * [1, 0, 1]).sum() < 0:
            p.T, p.N = p.T[:, ::-1].copy(), -p.N
        return p


def outward(p, c=(0, 0, -.01)):
    """a flat thing laid on the body: its right side is the one that looks away"""
    if (p.N * (p.P - c) * [1, 0, 1]).sum() < 0:
        p.T, p.N = p.T[:, ::-1].copy(), -p.N
    return p


def lapels(t, d, colour, weave, edge, wide, top, low, level, out=.006):
    """the coat's front turned back on the chest: `edge`(y) the half width it stands open, `wide`(y) how broad the turned part is"""
    parts = []
    k = (13, 8, 4)[level]
    for s in (1, -1):
        yy = np.linspace(top, low, k + 1)
        rows, shade = [], []
        for y in yy:
            x0, w = edge(y), wide(y)
            r = [d.at_x(s * (x0 + w * h), y - .012 * h, out + up) for h, up in ((-.05, -.012), (.02, .004), (.25, .010), (.6, .008), (.95, .005), (1., -.004))]
            rows.append(r if s > 0 else r[::-1])
            c = [.6, 1., 1.05, 1.05, .85, .5]
            shade.append(c if s > 0 else c[::-1])
        F = np.array(rows).reshape(-1, 3)
        parts.append(outward(sheet(rows, colour * 1.06, weave, .92, t, both=True, shade=np.concatenate(shade), W=kerchief_bones(F))))
    return parts


def flat_collar(t, over, colour, weave, level, broad=.074, front=.62, stand=.060):
    """a wide collar that stands at the neck, turns over and lies down on the shoulders. `over`: what it lies on; `front`: the turn at which it ends"""
    q = joined([Piece(p.P, p.T, p.N) for p in over])
    globe = coat.Globe(q.P, q.T, (0, 1.34, -.01), ease=3)
    n = (44, 26, 14)[level]
    a = np.linspace(front, 2 * np.pi - front, n + 1)
    ahead = .5 + .5 * np.cos(a)
    hug = t.neck_drum.rad(a, 1.55 + 0 * a) + stand * (.36 + .64 * ahead ** .6)  # (it hugs the nape and stands off the throat)
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    # down the slope from the neck, by the length of cloth it takes
    el = np.linspace(1.45, -.35, 160)
    d = way[:, None] * np.cos(el)[None, :, None] + np.array([0, 1, 0]) * np.sin(el)[None, :, None]
    S = globe.at(d, .0)
    out_ = np.linalg.norm((S - globe.c)[..., [0, 2]], axis=2)
    end = np.minimum(np.arange(n + 1), n - np.arange(n + 1)) / n  # 0 at either end of it
    round_ = np.clip(end / .07, 0, 1) ** .5
    wide = broad * (.62 + .38 * ahead ** .7) * (.55 + .45 * round_)
    top = 1.548 - .022 * ahead ** 3 - .010 * (1 - round_)
    rows = [globe.c * [1, 0, 1] + way * (hug - r_)[:, None] + np.stack([0 * a, y, 0 * a], 1) for r_, y in ((.012, 1.490 + 0 * a), (.006, top - .012), (-.004, top))]
    for v, up in ((.22, .024), (.55, .016), (.94, .013), (1., .005)):
        p, es = np.zeros((n + 1, 3)), np.zeros(n + 1)
        for i in range(n + 1):
            k0 = int(np.argmax(out_[i] > hug[i] + .010))
            far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S[i, k0:], axis=0), axis=1))]
            k = np.interp(wide[i] * v, far, np.arange(len(far))) + k0
            es[i] = np.interp(k, np.arange(len(el)), el)
        ez = np.where(end > .10, gaussian_filter1d(es, n / 22, mode='nearest'), es)  # (cloth does not follow every step of the shoulder)
        for i, e in enumerate(ez):
            p[i] = globe.at(way[i] * np.cos(e) + np.array([0, np.sin(e), 0]), up)
        rows.append(p)
    return turned(sheet(rows, colour * 1.05, weave, .92, t, both=True, shade=np.repeat([.45, .7, 1.05, 1.1, 1.05, .9, .55], n + 1), W=kerchief_bones(np.array(rows).reshape(-1, 3))))


def laid_collar(t, over, colour, level, front=.25, fold=1.572, dip=.044, wide=.040, point=.080, spread=.16, about=None, weave='linen'):
    """a shirt's collar: it stands close round the neck, turns over, and its leaf is drawn taut down onto the shirt and lies there, longest at
    its two points. `front`: the turn it ends at; `dip`: how much lower it folds in front; `about`: a cloth it goes round"""
    q = joined([Piece(p.P, p.T, p.N) for p in over])
    globe = coat.Globe(q.P, q.T, (0, 1.34, -.01), ease=2)
    nk, n = t.neck_drum, (52, 28, 14)[level]
    a = np.linspace(front, 2 * np.pi - front, n + 1)
    ahead = .5 + .5 * np.cos(a)
    end = np.minimum(np.arange(n + 1), n - np.arange(n + 1)) / n
    tip = np.clip(1 - end / .15, 0, 1) ** 1.25
    top = fold - dip * ahead ** 1.3
    hug = np.minimum(np.max([nk.rad(a, h + 0 * a) for h in (1.53, 1.55, 1.57)], 0), nk.rad(a, 1.57 + 0 * a) + .012) + .003 + .004 * ahead
    if about:
        w = cover_of(about, low=1.42, high=1.62)
        hug = np.maximum(hug, np.minimum(w.rad(a, top - .006) + .003, hug + .020))
    hug = gaussian_filter1d(hug, n / 30, mode='nearest')
    long_ = wide + (point - wide) * tip
    el = np.linspace(1.40, -.5, 200)
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    S = globe.at(way[:, None] * np.cos(el)[None, :, None] + np.array([0, 1, 0]) * np.sin(el)[None, :, None])
    R, Y = np.linalg.norm((S - globe.c)[..., [0, 2]], axis=2), S[..., 1]
    vs = ((.10, .0050), (.32, .0050), (.60, .0050), (.80, .0050), (.85, .0038), (.90, .0050), (.985, .0042), (1., -.0010))
    if level == 2:
        vs = vs[1::2]
    lie = np.zeros((len(vs), n + 1, 2))
    for i in range(n + 1):
        m = (R[i] > hug[i] + .003) & (Y[i] < top[i] - .004)
        L = np.concatenate([[[hug[i] + .002, top[i]]], np.stack([R[i][m], Y[i][m]], 1)])
        L = L[np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))] < .13]
        k, taut = 0, [0]
        while k < len(L) - 1:   # (a cloth over a hollow does not go down into it)
            g = L[k + 1:] - L[k]
            k += 1 + int(np.argmax(np.arctan2(g[:, 1], g[:, 0])))
            taut.append(k)
        L = L[taut]
        far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
        for j, (v, up) in enumerate(vs):
            s = v * long_[i]
            p, p2 = (np.array([np.interp(x, far, L[:, c]) for c in (0, 1)]) for x in (s, s + .004))
            g = (p2 - p) / (np.linalg.norm(p2 - p) + 1e-9)
            lie[j, i] = p + np.array([-g[1], g[0]]) * up
    lie = gaussian_filter1d(lie, n / 45, axis=1, mode='nearest')
    side = np.where(a < np.pi, 1., -1.)
    ring = lambda r, y, b=a: globe.c * [1, 0, 1] + np.stack([np.sin(b) * r, y + 0 * b, np.cos(b) * r], 1)
    rows = [ring(hug - .001, top - .034), ring(hug - .001, top - .008), ring(hug + .0005, top + .0012)]
    rows += [ring(*lie[j].T, a + side * spread * v * tip) for j, (v, _) in enumerate(vs)]
    dark = [.80, .92, 1.08] + [1.06, 1.03, 1.03, 1.04, .74, 1.02, .92, .6][:len(vs)]
    p = turned(sheet(rows, np.asarray(colour, float) * 1.04, weave, .88, t, both=True, shade=np.repeat(dark, n + 1), W=kerchief_bones(np.array(rows).reshape(-1, 3))))
    p.fine = True
    return p


def flap(d, t, x, y, wide, high, colour, weave, side, out=.006):
    """a pocket's flap on the skirt of a coat"""
    u = np.linspace(0, 1, 6) if side > 0 else np.linspace(1, 0, 6)
    rows = [[d.at_x(side * (x + wide * q), y - .010 * q - high * v * (1 - .12 * (abs(q - .5) > .45)), out + o) for q in u] for v, o in ((-.03, -.003), (0, .002), (.12, .005), (.9, .005), (1., 0.))]
    return outward(sheet(rows, colour * 1.04, weave, .92, t, both=True, shade=np.repeat([.5, .8, 1.08, 1., .55], 6), W=bone((HIPS, .92), (COAT_L if side > 0 else COAT_R, .08))))


def stitches(d, t, x, y, many, colour, back=False, out=.004):
    """a mended place: short dark threads across a line"""
    parts = []
    for k in range(many):
        yy = y + (k - many / 2) * .011
        a, b = d.at_x(x - .008, yy, out, not back), d.at_x(x + .009, yy + .004, out, not back)
        P, T, N, U = tube([a, (a + b) / 2 + (a - [0, a[1], -.01]) * .012, b], .0013, 3, cap=False)
        parts.append(made(P, T, N, U * .02, colour, 'linen', .9, kerchief_bones(P) if yy > 1.1 else bone((HIPS, 1))))
    return parts


def neck_cloth(t, over, colour, level=0, knot=(.004, 1.487), long_=.175, room=0., out=.050):
    """a cloth rolled round the neck under the shirt's collar, drawn down to a loose knot, with two ends that hang close together.
    `room`: how far from the neck it may lie at the sides, to come over the shirt of somebody broad; `out`: the same in front"""
    nk, d = t.neck_drum, over.ease(3)
    n = (36, 20, 10)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    fr = (.5 + .5 * np.cos(a)) ** 1.6
    rows, shade = [], []
    hug = nk.rad(a, 1.55 + 0 * a)
    for v in np.linspace(0, 1, (9, 6, 4)[level]):
        roll = np.sin(v * np.pi * 2.6 + .6 * np.sin(a * 2 + .5))
        y = 1.558 - (1.558 - knot[1] - .014) * fr - v * (.030 + .006 * fr)
        reach = np.maximum(hug, np.minimum(d.rad(a, y), hug + out * fr + room * step(-.9, -.2, np.cos(a))))
        if room:  # it covers the shoulder it lies on, from the neck out
            lie = step(0, .2, v)
            reach, y = hug + (reach - hug) * lie, y + (.038 * fr + .006) * (1 - lie)
        r = reach + .003 + .010 * np.sin(np.pi * v) ** .6 + .004 * roll
        rows.append(d.c + np.stack([np.sin(a) * r, y, np.cos(a) * r], 1))
        shade.append(1 + .22 * roll)
    out = [sheet(rows, colour, 'linen', .86, t, loop=True, both=level < 2, shade=np.concatenate(shade), W=kerchief_bones(np.array(rows).reshape(-1, 3)))]
    c = d.at_x(knot[0], knot[1], .020)
    P, T, N, U = grid(10 if level < 2 else 6, 6 if level < 2 else 3, lambda u, v: c + np.array([.020 * np.sin(v * np.pi) * np.cos(u * 2 * np.pi) * (1 + .14 * np.sin(v * 9)), .021 * np.cos(v * np.pi), .015 * np.sin(v * np.pi) * np.sin(u * 2 * np.pi)]))
    if (N * (P - c)).sum() < 0:
        T, N = T[:, ::-1], -N
    out.append(made(P, T, N, U * .06, np.outer(1 + .24 * np.sin(U[:, 1] * 20 + U[:, 0] * 6), colour), 'linen', .86, bone((CHEST, 1))))
    for s, far, lean in ((1, long_, .13), (-1, long_ * .84, -.16)):
        m, k = ((6, 9), (4, 5), (2, 2))[level]
        rows, shade = [], []
        u = np.linspace(-1, 1, m + 1)
        for v in np.linspace(0, 1, k + 1):
            wide = .011 + .022 * np.sin(min(v * 1.2, 1) * np.pi / 2) - .026 * step(.70, 1, v)
            r = []
            for q in u:
                x, y = c[0] + s * .006 + lean * far * v + q * wide, c[1] - .010 - far * v + .012 * abs(q) * (v > .9)
                p = d.at_x(x, y, .007 + .008 * (s > 0) + .004 * np.sin(q * 4.5 + v * 3 + s))
                p[2] = max(p[2], c[2] + .004 - .06 * v)
                r.append(p)
            rows.append(r)
            shade.append((1 + .24 * np.sin(u * 4.5 + v * 3 + s)) * (1 - .2 * (v > .97)))
        out.append(outward(sheet(rows, colour, 'linen', .86, t, both=True, shade=np.concatenate(shade), W=bone((CHEST, 1)))))
    return out


def shirt(t, colour, brass, level, open_to=1.36, roll=1.235, low=.98, band=True, wide=.034, full=.009, buttons=True, chest=0.):
    """a whole work shirt, sleeves rolled over the elbow, open at the throat down to `open_to`, with a standing band for a collar"""
    P = t.P
    colour = np.asarray(colour, float)
    out = wear.shirt(t, colour, roll)[:4]

    def fold(p):
        y, a = p[:, 1], np.arctan2(p[:, 0], p[:, 2])
        waist = np.exp(-((y - 1.10) / .045) ** 2) * step(1.045, 1.085, y)  # it is full, and gathers where the trousers take it in
        return .0042 * waist * np.sin(a * 16 + 3 * np.sin(y * 20)) + .0030 * ripple(p, np.array([24., 10, 20]), 5) * step(1.46, 1.36, y)
    f = t.cloth((t.trunk | (t.W[:, [5, 8]].sum(1) < .6)) & (P[:, 1] > low - .03) & (P[:, 1] < 1.60) & (t.W[:, [6, 7, 9, 10]].sum(1) < .05), lambda p: .0095 + full * step(1.24, 1.12, p[:, 1]) - (.004 + full) * step(1.095, 1.045, p[:, 1]) - .004 * step(.10, .15, np.abs(p[:, 0])) * step(1.33, 1.38, p[:, 1]), colour, 'linen', .88, ease=9, fold=fold,
                tint=lambda p: 1 - .4 * np.exp(-((p[:, 0] - .017) / .0022) ** 2) * (p[:, 2] > 0) * (p[:, 1] < open_to))
    x, y, z = np.abs(f.P[:, 0]), f.P[:, 1], f.P[:, 2]
    arm = np.interp(y, [1.27, 1.31, 1.36, 1.60], [.40, .20, .172, .172]) + chest * step(1.44, 1.38, y) - x   # (`chest`: how much broader than most)
    neck = np.where(y > 1.44 + .090 * step(.01, -.03, z), (np.hypot(x / .066, (z + .004) / np.where(z > 0, .080, .036)) - 1) * .07, 1.)
    v = np.where((z > 0) & (y > open_to - .02), x - np.interp(y, [open_to, 1.50], [0, wide]), 1.)
    turn = .5 + .5 * np.cos(np.arctan2(f.P[:, 0], z + .01))
    under = np.where((y > 1.44) & (x < .09), (1.578 - .066 * turn ** 1.3 - .016 if band else 1.510 + .055 * (1 - 2 * turn).clip(0)) - y, 1.)  # (the body of it ends inside the band, or inside the collar)
    # (nor does it run inside the neck of the head that stands in it)
    skin = np.minimum(t.neck_drum.rad(np.arctan2(f.P[:, 0], z + .01), y), .076)
    clear = np.where((y > 1.48 + .045 * step(.01, -.03, z)) & (x < .09), np.hypot(x, z + .01) - skin - .004, 1.)
    out.append(hem(clip(f, np.minimum.reduce([arm, neck, v, y - low, under, clear])), .004, lip=.002, dark=.7))
    d = cover_of(out[-1:]).ease(2)
    if band:
        n = (40, 22, 12)[level]
        a = np.linspace(.42, 2 * np.pi - .42, n + 1)
        ahead = .5 + .5 * np.cos(a)
        # (it stands clear of the widest the neck gets anywhere behind it)
        hug = np.max([t.neck_drum.rad(a, y + 0 * a) for y in (1.515, 1.53, 1.55, 1.57)], 0)
        hug = np.minimum(hug, t.neck_drum.rad(a, 1.57 + 0 * a) + .020) + .009 + .012 * ahead
        top = 1.578 - .066 * ahead ** 1.3

        def ring(o, h):  # (its foot lies on the shirt, wherever that is wider than the neck)
            r = np.maximum(hug + o, np.minimum(d.rad(a, np.minimum(top + h, top - .016)) + .003, hug + .026) if h < -.01 and o > 0.005 else 0)
            return d.c + np.stack([np.sin(a) * r, top + h, np.cos(a) * r], 1)
        rows = [ring(o, h) for o, h in ((.010, -.040), (.008, -.022), (.004, -.002), (.001, .001), (-.002, -.003), (.001, -.020))]
        out.append(turned(sheet(rows, colour * 1.05, 'linen', .86, t, both=True, shade=np.repeat([.7, 1., 1.1, .9, .6, .5], n + 1), W=kerchief_bones(np.array(rows).reshape(-1, 3)))))
    if level < 2 and buttons:
        for yy in np.arange(open_to - .015, 1.10, -.062):
            out.append(button(d.at_x(.006, yy, .004), .0055, np.asarray(brass) * .7, t))
    return out


def trunk_bones(P):
    c, s = step(1.16, 1.34, P[:, 1]), step(1.10, .98, P[:, 1])
    W = np.zeros((len(P), 28))
    W[:, CHEST], W[:, HIPS], W[:, 1] = c, s * (1 - c), (1 - s) * (1 - c)
    return W


def ribbon(globe, path, wide, colour, t, level, weave='leather', out=.004, thick=.004, n=None):
    """a strap laid over the clothes along a path of rough places: braces, slings, apron strings"""
    from hair import curve
    n = n or (30, 16, 8)[level]
    L = curve(path, n + 1)
    L = globe.at(L - globe.c, out)
    along = np.gradient(L, axis=0)
    o = (L - globe.c)
    s = np.cross(along, o)
    s /= np.linalg.norm(s, axis=1)[:, None]
    o = np.cross(s, along)
    o /= np.linalg.norm(o, axis=1)[:, None]
    if (o * (L - globe.c)).sum() < 0:
        o = -o
    prof = ((-.52, -.003, .5), (-.5, thick, .8), (-.40, thick * 1.2, 1.05), (.40, thick * 1.2, 1.05), (.5, thick, .8), (.52, -.003, .5)) if level < 2 else ((-.5, thick, .9), (.5, thick, .9))
    rows = [L + s * (wide * h) + o * up for h, up, _ in prof]
    q = sheet(rows, colour, weave, .58, t, shade=np.repeat([c for *_, c in prof], n + 1), W=trunk_bones(np.array(rows).reshape(-1, 3)))
    f = np.cross(q.P[q.T[:, 1]] - q.P[q.T[:, 0]], q.P[q.T[:, 2]] - q.P[q.T[:, 0]])
    if (f * (q.P[q.T].mean(1) - globe.c)).sum() < 0:
        q.T, q.N = q.T[:, ::-1].copy(), -q.N
    return q


def braces(t, over, colour, brass, level, waist=1.045, bib=None):
    """leather braces: up from the trousers in front (or from the corners of a `bib` that ends at this height), over the shoulders,
    crossed behind under a plate"""
    q = joined([Piece(p.P, p.T, p.N) for p in over])
    globe = coat.Globe(q.P, q.T, (0, 1.24, -.01), ease=1.5)
    out = []
    for s in (1, -1):
        path = [[s * .078, waist, .13], [s * .083, 1.20, .14], [s * .088, 1.36, .11], [s * .092, 1.48, .02], [s * .078, 1.44, -.10], [s * .030, 1.33, -.14], [-s * .035, 1.20, -.12], [-s * .072, waist - .02, -.08]]
        if bib:
            path[:3] = [[s * .084, bib - .012, .14], [s * .090, (bib + 1.45) / 2, .10]]
            path[-1] = [-s * .072, waist + .055, -.09]
        out.append(ribbon(globe, path, .031, colour, t, level, out=.0085 + .002 * (s > 0)))
        if level < 2:
            for x, y, z, w, h in ((s * .087, 1.325, .12, .046, .036), (s * .079, 1.095, .13, .036, .026)) if not bib else ((s * .085, bib + .012, .13, .044, .034),):
                c = globe.at(np.array([[x, y, z]]) - globe.c, .013)[0]
                out.append(buckle(c, (c - globe.c) * [1, .3, 1], w, h, .0034, brass, t, W=trunk_bones(c[None])[0]))
        for x in (.060, .098) if not bib else ():
            c = globe.at(np.array([[s * x, waist - .008, .13]]) - globe.c, .009)[0]
            if level < 2:
                out.append(button(c, .0072, brass, t))
    c = globe.at(np.array([[0, 1.268, -.14]]) - globe.c, .012)[0]
    P, T, N, U = grid((16, 10, 6)[level], 3, lambda a, v: c + np.array([.030 * np.cos(a * 2 * np.pi), .026 * np.sin(a * 2 * np.pi), 0]) * min(1, v * 1.5) - np.array([0, 0, .005 * np.cos(max(0, v * 1.5 - .5) * np.pi / 2)]))
    if N[:, 2].sum() > 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-12
    out.append(made(P, T[ok], N, U * .05, np.outer(1.1 - .3 * (U[:, 1] > .9), colour), 'leather', .5, bone((CHEST, 1))))
    return out


def whistle(t, over, tin, cord, level):
    """a tin whistle on a black cord round the neck"""
    d = cover_of(over).ease(3)
    out = []
    for s in (1, -1):
        down = np.linspace(1.485, 1.292, 13)  # (point by point over the cloth, or it dives under it between two of them)
        L = [t.neck_drum.at(s * a, y, o) for a, y, o in ((2.2, 1.556, .030), (1.45, 1.535, .034))] + [d.at_x(s * np.interp(y, [1.292, 1.35, 1.42, 1.49], [.004, .026, .048, .066]), y, .0055) for y in down]
        P, T, N, U = tube(np.array(L), .0021, 4 if level < 2 else 3, cap=False)
        out.append(made(P, T, N, U * .02, cord, 'leather', .7, kerchief_bones(P)))
    a, b = d.at_x(.002, 1.296, .013), d.at_x(.004, 1.168, .013)
    P, T, N, U = tube([a, a + (b - a) * .12, a + (b - a) * .14, b], [.0052, .0066, .0076, .0070], (8, 6, 4)[level], up=(1, 0, 0))
    W = bone((CHEST, 1))
    out.append(made(P, T, N, U * .03, tin, 'plain', .30, W, metal=1.))
    if level == 0:
        for k in range(6):
            c = a + (b - a) * (.38 + k * .095) + [0, 0, .0072]
            q = np.array([[c[0] + .0024 * np.sin(u), c[1] + .0030 * np.cos(u), c[2]] for u in np.linspace(0, 2 * np.pi, 7)[:6]])
            out.append(made(q, [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 5, 4]], np.tile([0, 0, 1.], (6, 1)), q[:, :2], hexa(0x0b0b0c), 'plain', .8, W))
    for p in out:
        p.fine = True
    return out


def irons(t, iron, level):
    """a broken iron on the right wrist, and what is left of its chain: the chain hangs from WRIST and the game keeps it upright"""
    arm = Drum(t.P, t.T[(t.W[:, [9, 10]].sum(1) > .5)[t.T].all(1)], cx=-SX, cz=t.P[(t.W[:, 9] > .7) & (t.P[:, 1] < 1.0)][:, 2].mean(), low=.90, high=1.05, H=60).ease(2)
    n = (22, 14, 8)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    y0 = SY - UA - FA + .030
    rows = [arm.at(a, 0 * a + y0, 0.) * [1, 0, 1] + arm.c * 0 + np.stack([np.sin(a) * o, 0 * a + y0 + h, np.cos(a) * o], 1) for o, h in ((.003, .018), (.010, .019), (.012, .015), (.012, -.015), (.010, -.019), (.003, -.018))]
    W = np.tile(bone((9, .75), (10, .25)), (len(rows) * (n + 1), 1))
    out = [turned(sheet(rows, iron, 'plain', .55, t, loop=True, shade=np.repeat([.5, .9, 1.1, 1.1, .9, .5], n + 1), W=W), cx=-SX, cz=arm.c[2])]
    out[0].more['stuff'][:, 2] = 1.
    H = bone((HANG, 1))
    top = WRIST
    long_, gap = .062, .048
    for k in range(6 if level < 2 else 3):
        if level == 2:
            long_, gap = .11, .096
        c = top + np.array([0, -long_ * .42 - k * gap, 0])
        side = np.array([1., 0, 0]) if k % 2 else np.array([0, 0, 1.])
        u = np.linspace(0, 2 * np.pi, (13, 9, 6)[level])
        L = c + side * (.0115 * np.sin(u))[:, None] + np.array([0, 1, 0]) * (np.sign(np.cos(u)) * np.abs(np.cos(u)) ** .7 * long_ / 2)[:, None]
        P, T, N, U = tube(L, .0040, (6, 4, 3)[level], up=np.cross(side, [0, 1, 0]), cap=False)
        out.append(made(P, T, N, U * .03, iron, 'plain', .5, H, metal=1.))
    for p in out:
        p.fine = True
    return out


def patches(piece, spots, colour, t, level):
    """cloth sewn over the knees: `spots` of (side, turn, height, half, high)"""
    out = []
    for s, a, y, half, high, dark in spots:
        leg = Drum(piece.P, piece.T[(piece.P[piece.T][..., 0] * s > 0).all(1)], cx=s * .1, low=.2, high=.9, H=160).ease(2)
        k, m = ((8, 8), (5, 5), (2, 2))[level]
        rows, shade = [], []
        for v in np.linspace(1, -1, k + 1):
            u = np.linspace(-1, 1, m + 1)
            rough = .004 * np.sin(v * 7 + s) * (np.abs(u) > .9)
            rows.append(leg.at(a + u * half / .085 + rough / .085, y + v * high + .004 * np.sin(u * 6 + s) * (abs(v) > .9), np.where((np.abs(u) > .97) | (abs(v) > .97), .0005, .0045)))
            shade.append(np.where((np.abs(u) > .97) | (abs(v) > .97), .6, 1.05))
        P = np.array(rows).reshape(-1, 3)
        q = sheet(rows, np.asarray(colour) * dark, 'wool', .95, t, shade=np.concatenate(shade), W=nearest_bones(piece, P))
        out.append(outward(q, (s * .1, 0, 0)))
        if level == 0:
            r = np.random.default_rng(5 + int(s))
            for e in np.linspace(0, 1, 26, endpoint=False):  # big plain stitches over its edge
                u, v = ((e * 4 * 2 - 1, 1), (1, 1 - (e * 4 - 1) * 2), (1 - (e * 4 - 2) * 2, -1), (-1, (e * 4 - 3) * 2 - 1))[int(e * 4)]
                n_ = np.array([u if abs(u) >= abs(v) else 0, v if abs(v) > abs(u) else 0]) * .0055
                A = [leg.at(a + (u * half + n_[0] * w) / .085, y + v * high + n_[1] * w + r.uniform(-.001, .001), .0055 - .002 * (w > 0)) for w in (-1, 1)]
                P, T, N, U = tube(A, .0011, 3, up=(.3, 1, .2), cap=False)
                out.append(made(P, T, N, U * .02, np.asarray(colour) * 1.5, 'linen', .9, nearest_bones(piece, P)))
    return out


def nearest_bones(piece, P):
    d, i = cKDTree(piece.P).query(P, k=4)
    w = 1 / (d + .003) ** 2
    return (piece.more['W'][i] * w[..., None]).sum(1) / w.sum(1)[:, None]


def laces(boot, side, top, colour, tongue, t, level):
    """a boot laced up the front of its shaft"""
    if level == 2:
        return []
    d = Drum(boot.P, boot.T, cx=side * .1, cz=-.01, low=.05, high=.48, H=140).ease(2)
    turn = .12 * side
    ys = np.linspace(.135, top - .018, max(5, int((top - .15) / (.024 if level == 0 else .05))))
    out = []
    a = np.linspace(-.20, .20, 5)
    rows = [d.at(turn + a, y, np.array([-.001, .0022, .0026, .0022, -.001])) for y in np.linspace(top - .004, .125, (10, 5)[level])]
    P = np.array(rows).reshape(-1, 3)
    out.append(outward(sheet(rows, tongue, 'leather', .6, t, shade=np.tile([.5, .85, .9, .85, .5], len(rows)), W=nearest_bones(boot, P)), (side * .1, 0, -.01)))
    for i, y in enumerate(ys[:-1]):
        for s in (1, -1):
            L = [d.at(turn + s * q * .30, y + (ys[i + 1] - y) * (.5 - q / 2), .0045 + .002 * (abs(q) < .2) * (s > 0)) for q in (1, .4, -.4, -1)]
            P, T, N, U = tube(L, .0017, 4 if level == 0 else 3, up=(0, 0, 1), cap=False)
            out.append(made(P, T, N, U * .02, colour, 'linen', .9, nearest_bones(boot, P)))
    if level == 0:  # the bow
        c = d.at(turn, ys[-1], .008)
        for s in (1, -1):
            for L in ([[0, 0, 0], [s * .012, .006, .004], [s * .024, -.004, .006], [s * .014, -.012, .006], [0, 0, .001]], [[0, 0, 0], [s * .010, -.014, .005], [s * .017, -.036, .004]]):
                P, T, N, U = tube(c + np.array(L), .0016, 4, up=(0, 0, 1), cap=False)
                out.append(made(P, T, N, U * .02, colour, 'linen', .9, nearest_bones(boot, P)))
    for p in out:
        p.fine = True
    return out


def work_boots(t, c, level, top):
    b = wear.boots(t, c['boots'], top=top, blunt=1.)
    shafts = [p for p in b if p.P[:, 1].max() > .15]
    out = list(b)
    for p in shafts:
        s = 1 if p.P[:, 0].mean() > 0 else -1
        out += laces(p, s, top, c.get('lace', c['boots'] * .5), c['boots'] * .6, t, level)
    return out


def waistband(t, legs, colour, brass, level, y=1.045, high=.042):
    d = Drum(legs.P, legs.T, cz=-.01, low=.8, high=1.12, H=128).ease(3)
    out = [wear.strap(d, t, y, y, high, high, colour, 'wool', out=.004, thick=.003, n=(40, 40, 16)[level])]
    if level < 2:
        out.append(button(d.at(.03, y, .011), .0075, brass, t))
    return out


def lathe(c, line, n, colour, weave, rough, W, metal=0., shade=None):
    """a turned thing about an upright axis through c: `line` of (radius, height) from the bottom up"""
    line = np.asarray(line, float)
    k = len(line) - 1

    def f(u, v):
        r, y = line[int(round(v * k))]
        return np.asarray(c) + [np.sin(u * 2 * np.pi) * r, y, np.cos(u * 2 * np.pi) * r]
    P, T, N, U = grid(n, k, f)
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-12
    if (N * (P - np.mean(P, 0))).sum() < 0:
        T, N = T[:, ::-1], -N
    s = np.ones(len(P)) if shade is None else shade(U[:, 0], U[:, 1])
    return made(P, T[ok], N, U * [.4, .2], np.outer(s, colour), weave, rough, W, metal=metal)


def coffee_pot(colour, iron, level=0):
    """a tall enamel pot with a lid, a curved spout and a wire bail; it hangs from GRIP_R"""
    W = bone((HANG, 1))
    n = (20, 12, 7)[level]
    top = GRIP_R + [0, -.118, 0]
    body = [(0, -.172), (.062, -.172), (.066, -.166), (.064, -.120), (.058, -.050), (.050, -.004), (.052, 0), (.049, .004)]
    lid = [(.050, .003), (.046, .012), (.030, .022), (.012, .027), (.007, .030), (.007, .036), (.013, .041), (.010, .050), (0, .053)]
    if level == 2:
        body, lid = [body[i] for i in (0, 1, 3, 5)], [lid[i] for i in (0, 2, 8)]
    parts = [lathe(top, body, n, colour, 'plain', .28, W, shade=lambda u, v: 1 - .4 * (v > .9)), lathe(top, lid, n, colour, 'plain', .28, W, shade=lambda u, v: 1 - .35 * (v < .1))]
    # the spout, ahead: low out of the body, up, and over at the lip
    way = np.array([[0, -.128, .058], [0, -.112, .084], [0, -.075, .098], [0, -.035, .108], [0, -.008, .124], [0, -.003, .140]]) + top
    size = [.020, .017, .013, .010, .009, .010]
    if level == 2:
        way, size = way[[0, 2, 5]], [.018, .012, .009]
    P, T, N, U = tube(way, size, (8, 6, 4)[level], up=(1, 0, 0))
    parts.append(made(P, T, N, U * .1, colour, 'plain', .28, W))
    # the bail: from an ear on one side of the rim, up through the fist and down to the other
    a = np.linspace(0, np.pi, (15, 9, 5)[level])
    P, T, N, U = tube(np.stack([0 * a, -.010 + (.118 + .010) * np.sin(a) ** .55, np.cos(a) * .056], 1) + top, .0026, 5 if level < 2 else 3, up=(1, 0, 0))
    parts.append(made(P, T, N, U * .02, iron, 'plain', .45, W, metal=1.))
    if level < 2:  # flecks in the enamel
        r = np.random.default_rng(4)
        for _ in range(26 if level == 0 else 0):
            u, y, k = r.uniform(0, 2 * np.pi), r.uniform(-.158, -.012), r.uniform(.0012, .0026)
            R = np.interp(y, [-.166, -.12, -.05, -.004], [.066, .064, .058, .050]) + .0006
            c, x = top + [np.sin(u) * R, y, np.cos(u) * R], np.array([np.cos(u), 0, -np.sin(u)])
            o = np.array([np.sin(u), 0, np.cos(u)])
            q = np.array([c - x * k, c - [0, k, 0], c + x * k, c + [0, k, 0]])
            parts.append(made(q, [[0, 1, 2], [0, 2, 3]], np.tile(o, (4, 1)), q[:, :2], hexa(0xc9c4b4), 'plain', .3, W))
    for p in parts:
        p.fine = True
    return parts


def sam(t, c, level):
    """off a chain gang and glad of it: a brick shirt, braces, baggy trousers tied into work boots, one iron still on the wrist"""
    top = shirt(t, c['shirt'], c['brass'], level, open_to=1.440, wide=.030, low=1.035, roll=1.205, band=False)
    leaf = laid_collar(t, top, c['shirt'], level, front=.33, wide=.050)
    for p in top:  # soot, in long smears where he leans and wipes his hands
        s = np.clip(wear.ripple(p.P * [1, .45, 1], np.array([15., 13, 15]), 41) - .12, 0, 1) * 1.1 + .35 * wear.step(1.12, 1.03, p.P[:, 1])
        p.more['color'][:, :3] *= (1 - .62 * np.clip(s, 0, 1))[:, None]
    legs = wear.trousers(t, c['trousers'], into=.255, top=1.05, room=.028, blouse=.016)
    d = cover_of(top + legs, low=.9)
    parts = top + legs + work_boots(t, c, level, .285) + waistband(t, legs[0], c['trousers'] * .85, c['brass'], level)
    parts += braces(t, top + legs + parts[-1:], c['belt'], c['brass'], level)
    parts += patches(legs[0], [(-1, 0., .545, .040, .058, 1.), (1, .5, .520, .036, .048, .45)], c['patch'], t, level)
    return parts + [clear_of(leaf, top, .003)] + whistle(t, top, c['tin'], c['cord'], level) + irons(t, c['iron'], level)


def rule(c, side, o, colour, brass, t, level):
    """a folded wooden rule standing out of a bag"""
    out = []
    for k, (x, h) in enumerate(((-.011, .128), (.009, .118))):
        m = c + side * x
        rows = [[m + side * a * .0085 + o * b * .005 + np.array([0, y, 0]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))] for y in (h, 0)]
        P = np.array(rows + [[m + np.array([0, h, 0])] * 5]).reshape(-1, 3)
        T = np.array([[j, j + 1, j + 5] for j in range(4)] + [[j + 1, j + 6, j + 5] for j in range(4)] + [[j, 10, j + 1] for j in range(4)])
        f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        bad = (f * (P[T].mean(1) - m - [0, h / 2, 0])).sum(1) < 0
        T[bad] = T[bad][:, ::-1]
        q = Piece(P, T, None, None).flat(np.array([j for j in range(4)] * 2 + [4] * 4))
        tip = q.P[:, 1] > c[1] + h - .001
        p = made(q.P, q.T, q.N, q.P[:, :2], np.where(tip[:, None], brass, colour), 'plain', .5, bone((HIPS, 1)))
        p.fine = True
        out.append(p)
    return out


def wen(t, c, level):
    """a mine surveyor: rolled sleeves, a short waistcoat, a green neck rag, a leather case with a rule in it, tall laced boots"""
    top = shirt(t, c['shirt'], c['brass'], level, open_to=1.40, low=1.0, band=False, full=-.002, buttons=False)
    vest = wear.waistcoat(t, c['vest'], star=False, brass=c['brass'])
    legs = wear.trousers(t, c['trousers'], into=.335, top=1.05, room=.012, blouse=.016)
    parts = top + vest + legs + work_boots(t, c, level, .375)
    scarf = neck_cloth(t, cover_of(top[4:5] + vest[:1] + [t.neck]), c['scarf'], level, long_=.125)
    leaf = wear.collar(t, scarf[:1], c['shirt'])
    for p in scarf + leaf:
        p.fine = True
    size = (.066, .096, .036)
    cover = joined([Piece(p.P, p.T, p.N) for p in top + vest[:1] + legs])
    bag = coat.satchel(t, cover, c['satchel'], c['brass'], level, size=size, y=.945, key=False)
    o = np.array([np.sin(1.95), 0, np.cos(1.95)])
    box = min((p for p in bag if len(p.P) > 30 and p.P[:, 1].max() < 1.10), key=lambda p: abs(p.P[:, 1].mean() - .945))
    return parts + scarf + leaf + bag + rule(box.P.mean(0) * [1, 0, 1] + [0, .945 + .040, 0] - o * .006, np.array([o[2], 0, -o[0]]), o, c['wood'], c['brass'], t, level)


def amos(t, c, level):
    """a deputy who has slept in his coat: sage wool to the thigh, a knitted waistcoat, a blue neck cloth, the coffee"""
    shirt = coat.shirt_front(t, c['shirt'], c['brass'])[:1]
    vest = wear.waistcoat(t, c['vest'], star=False, brass=c['brass'])[:7]  # (its pockets and its back strap lie under the coat)
    legs = wear.trousers(t, c['trousers'], into=.10, top=1.05, room=.012)
    parts = shirt + vest + legs + wear.boots(t, c['boots'], top=.21, blunt=1.)
    # (it hangs open a hand's breadth all the way down, and wider at the chest)
    stands = lambda y: (np.interp(y, [.7, 1.1, 1.25, 1.42, 1.5], [.46, .40, .42, .60, .62]),) * 2
    over = coat.coat(t, c['coat'], level, cut=dict(open=stands, hem=.735, flare=.050, weave='wool'))
    parts += over
    d = cover_of(shirt + vest[:1] + [over[4]] + over[5:7], low=.74).ease(2)
    edge = lambda y: float(np.interp(y, [1.12, 1.25, 1.42, 1.5], [.060, .064, .084, .086]))
    wide = lambda y: float(np.interp(y, [1.13, 1.24, 1.37, 1.425, 1.43, 1.50], [.002, .046, .080, .088, .060, .056]))
    turned_ = lapels(t, d, c['coat'], 'wool', edge, wide, 1.500, 1.135, level)
    fold = flat_collar(t, over[:5] + turned_, c['coat'], 'wool', level)
    for p in [over[4]] + turned_:  # what lies under the collar's own fold is cut away, or its corners come through
        r = np.hypot(p.P[:, 0], p.P[:, 2] + .01) - t.neck_drum.rad(np.arctan2(p.P[:, 0], p.P[:, 2] + .01), 1.55)
        q = wear.take(p, (p.P[:, 1] < 1.462) | (r > .056) | (p.P[:, 2] < -.02))  # (at the back it lies close, and needs the coat below it)
        p.P, p.T, p.N, p.U, p.more = q.P, q.T, q.N, q.U, q.more
    for p in turned_:
        q = wear.take(p, p.P[:, 1] < 1.478)
        p.P, p.T, p.N, p.U, p.more = q.P, q.T, q.N, q.U, q.more
    v = vest[0]
    q = wear.take(v, v.P[:, 1] < 1.472)
    v.P, v.T, v.N, v.U, v.more = q.P, q.T, q.N, q.U, q.more
    parts += turned_ + [fold]
    for s in (1, -1):
        parts.append(flap(d, t, .095, .955, .085, .050, c['coat'], 'wool', s))
        if level < 2:
            parts.append(wear.button(d.at_x(s * .080, 1.115, .010), .0085, c['patch'] * .6, t))
        parts.append(Limb(over[0 if s > 0 else 2], s).patch(2.35, SY - UA + .01, .046, .066, c['patch'], 'leather', t, level, out=.008))
    if level == 0:
        thread = c['coat'] * .35
        parts += stitches(d, t, -.13, 1.07, 4, thread) + stitches(d, t, .15, 1.10, 3, thread) + stitches(d, t, .07, 1.14, 4, thread, back=True) + stitches(d, t, -.10, 1.12, 3, thread, back=True)
    parts.append(wear.sheriff_star(d.at_x(.128, 1.372, .020), t, c['brass'], r=.031))
    under = cover_of(shirt + vest[:1] + [t.neck], low=1.0)
    scarf = neck_cloth(t, under, c['scarf'], level)
    leaf = wear.collar(t, scarf[:1], c['shirt'], spread=.45)
    for p in scarf + leaf:
        p.fine = True
    return parts + scarf + leaf + coffee_pot(c['pot'], c['iron'], level)


def bib(t, d, colour, level, top=1.345, low=1.03):
    """the breast of a pair of overalls: a panel that narrows upward, hemmed all round, with a pocket on it"""
    k, m = ((16, 14), (8, 8), (3, 4))[level]
    out = []

    def panel(y1, y0, half, up, dark):
        rows, shade = [], []
        for v in np.linspace(0, 1, k + 3):
            v = np.clip((v * (k + 2) - 1) / k, 0, 1)
            y, end = y1 + (y0 - y1) * v, len(rows) in (0, k + 2)
            r, s = [], []
            for u in np.linspace(-1, 1, m + 3):
                u = np.clip(u * (m + 2) / m, -1, 1)
                side = len(r) in (0, m + 2)
                r.append(d.at_x(u * half(y), y, -.001 if end or side else up))
                rim = min((1 - abs(u)) * half(y), (y1 - y), abs(y - y0))
                s.append(.5 if end or side else .74 if .004 < rim < .009 and level == 0 else 1.05 if rim < .02 else 1.)
            rows.append(r)
            shade.append(s)
        F = np.array(rows).reshape(-1, 3)
        return outward(sheet(rows, colour * dark, 'canvas', .92, t, shade=np.array(shade).ravel(), W=trunk_bones(F)))
    out.append(panel(top, low, lambda y: float(np.interp(y, [1.03, 1.12, 1.22, 1.345], [.150, .136, .112, .098])), .0075, 1.))
    if level < 2:
        out.append(panel(1.292, 1.200, lambda y: .056, .0115, 1.08))
    return out


def apron(t, over, colour, level, top=1.030, low=.50):
    """a stoker's leather apron: two scorched panels hung from the belt, split in front below the lap, open behind"""
    d = cover_of(over, low=.76, high=1.2).ease(4)
    n, k = ((22, 16), (12, 8), (6, 4))[level]
    out = []
    for s in (1, -1):
        rows, shade, hold = [], [], 0
        for j in range(k + 1):
            v = j / k
            y = top + (low - top) * v
            o = .012 + .10 * step(.50, 1., v) + .02 * step(.42, .5, v)
            turn = o + (2.22 + .06 * v - o) * np.linspace(0, 1, n + 1)
            side = np.linspace(0, 1, n + 1)
            wave = .012 * v * np.sin(turn * 5 + s) + .006 * v * np.sin(turn * 11 + 2 * v)
            hold = np.maximum(hold, d.rad(s * turn, max(y, .80) + 0 * turn))  # (it falls from the widest place above)
            # (it stands off the shins and not off the hips, where the hands hang)
            r = hold + .008 + .007 * step(0., .15, v) + .055 * step(.25, 1.1, v) * (1 - .55 * np.sin(turn) ** 4) + wave * (1 - .7 * np.sin(turn) ** 4) + .003 * (s > 0)
            yy = y + .012 * v * np.sin(turn * 3 + 2 * s) + .018 * v * (side > .97)
            P = d.c * [1, 0, 1] + np.stack([np.sin(s * turn) * r, yy + 0 * turn, np.cos(turn) * r], 1)
            rows.append(P)
            seam = 1 - .45 * np.exp(-((turn - .92) / .018) ** 2)  # (two hides sewn together down each side)
            burnt = 1 + 1.9 * ripple(P, np.array([9., 7, 9]), 23) + .9 * ripple(P, np.array([30., 22, 30]), 6)
            shade.append(seam * burnt.clip(.34, 1.65) * (1 - .3 * ((side < .02) | (side > .98))) * (1 - .35 * (j == k)))
        rows, shade = np.array(rows), np.array(shade)
        F = rows.reshape(-1, 3)
        h, leg, back = step(.99, .80, F[:, 1]), step(.98, .84, F[:, 1]) * step(.45, .85, F[:, 1]), np.tile(np.linspace(0, 1, n + 1), k + 1)
        w = np.zeros((len(F), 28))
        w[:, HIPS] = 1 - h
        leg = leg * .62 * (1 - .5 * back)  # (it goes with the thigh under it, or the thigh comes through)
        w[:, 11 if s > 0 else 14] = h * leg
        h = h * (1 - leg)
        w[:, COAT_L if s > 0 else COAT_R] = h * (1 - .25 * back)
        w[:, 20 if s > 0 else 22] = h * .25 * back
        if s < 0:
            rows, shade, w = rows[:, ::-1], shade[:, ::-1], w.reshape(k + 1, n + 1, 28)[:, ::-1].reshape(-1, 28)
        out.append(sheet(rows, colour, 'leather', .62, t, both=True, shade=shade.ravel(), W=w))
    if level == 0:
        for s in (1, -1):
            for v in (.04, .30, .62, .94):
                p = out[0 if s > 0 else 1]
                a = .92 + .06
                y = top + (low - top) * v
                m = np.argmin(np.abs(np.arctan2(s * p.P[:, 0], p.P[:, 2] + .01) - a) * .2 + np.abs(p.P[:, 1] - y))
                out.append(button(p.P[m] + p.N[m] * .001, .0055, hexa(0x7a4a24), t, out=p.N[m], W=p.more['W'][m]))
    return out


def gauntlets(t, colour, level, sides=(1, -1), high=1.):
    """the stiff flared cuffs of a stoker's gloves, or `high` less than 1: the short cuff of a plain one (the hands themselves are painted leather: person.arm_uv)"""
    out = []
    n = (22, 14, 8)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    for s, bones in ((1, (6, 7)), (-1, (9, 10))):
        if s not in sides:
            continue
        own = t.W[:, list(bones)].sum(1) > .5
        cz = t.P[(t.W[:, bones[0]] > .7) & (t.P[:, 1] < 1.0)][:, 2].mean()
        d = Drum(t.P, t.T[own[t.T].all(1)], cx=s * SX, cz=cz, low=.88, high=1.08, H=60).ease(2)
        rows, shade = [], []
        for y, o, c in ((.930, .0015, .6), (.940, .006, .9), (.950, .0065, .7), (.965, .007, 1.), (1.000, .015, 1.1), (1.030, .022, 1.05), (1.034, .021, .7), (1.028, .017, .5), (.985, .004, .35)):
            y, o = .930 + (y - .930) * high, o * (high if y > .97 else 1)
            rows.append(d.at(a, 0 * a + min(y, 1.0), o) * [1, 0, 1] + np.stack([0 * a, y + .004 * np.sin(a + 1) * (y > 1.01), 0 * a], 1))
            shade.append(np.full(n + 1, c))
        out.append(turned(sheet(rows[::-1], colour, 'leather', .6, t, loop=True, shade=np.concatenate(shade[::-1]), W=np.tile(bone((bones[0], .8), (bones[1], .2)), (len(rows) * (n + 1), 1))), cx=s * SX, cz=cz))
    return out


def turn_ups(t, legs, colour, level, y=.235, high=.050):
    """trouser ends turned up over the boot"""
    out = []
    for s in (1, -1):
        d = Drum(legs.P, legs.T[(legs.P[legs.T][..., 0] * s > 0).all(1)], cx=s * .1, cz=-.01, low=.15, high=.5, H=120).ease(3)
        out.append(wear.strap(d, t, y, y, high, high, colour, 'canvas', out=.004, thick=.005, n=(26, 16, 8)[level], W=np.tile(bone((12 if s > 0 else 15, 1)), (8 * ((26, 16, 8)[level] + 1), 1))))
    return out


def valve_wheel(c, o, r, colour, strap_, level):
    """a brass hand wheel off a steam valve, hung from the belt by a strap"""
    o = np.asarray(o, float) / np.linalg.norm(o)
    x = np.cross([0, 1, 0], o)
    x /= np.linalg.norm(x)
    y, W, out = np.cross(o, x), bone((HIPS, .6), (11 if c[0] > 0 else 14, .4)), []
    n = (24, 14, 8)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    P, T, N, U = tube(c + np.outer(np.cos(a), x) * r + np.outer(np.sin(a), y) * r, .0068, (8, 5, 3)[level], up=o, cap=False)
    out.append(made(P, T, N, U * .03, colour, 'plain', .34, W, metal=1.))
    for i in range(5 if level < 2 else 3):
        b = np.pi / 2 + i * 2 * np.pi / (5 if level < 2 else 3)
        P, T, N, U = tube([c + o * .004, c + (x * np.cos(b) + y * np.sin(b)) * r], [.0062, .0045], (6, 4, 3)[level], up=o, cap=False)
        out.append(made(P, T, N, U * .03, colour, 'plain', .36, W, metal=1.))
    if level < 2:
        P, T, N, U = tube([c - o * .008, c + o * .010, c + o * .0105], [.014, .013, .001], (12, 8, 5)[level], up=y)
        out.append(made(P, T, N, U * .03, colour, 'plain', .36, W, metal=1.))
        P, T, N, U = tube([c + y * (r - .012) + o * .008, c + y * (r + .012) + o * .010, c + y * (r + .075) - o * .010], [.0075, .0085, .0075], 5, up=o)
        out.append(made(P, T, N, U * .03, strap_, 'leather', .6, W))
    for p in out:
        p.fine = True
    return out


def bess(t, c, level):
    """she runs a stolen locomotive: a blue-grey work shirt, drill overalls, a scorched leather apron, gauntlets, a valve wheel"""
    top = shirt(t, c['shirt'], c['brass'], level, open_to=1.47, low=1.0, band=False, full=.004, buttons=False)
    legs = wear.trousers(t, c['drill'], into=.205, top=1.05, room=.020, blouse=.006)
    d = cover_of(top + legs, low=.95)
    front = bib(t, d, c['drill'], level)
    parts = top + legs + front + turn_ups(t, legs[0], c['drill'] * 1.1, level) + work_boots(t, c, level, .285)
    parts += braces(t, top + legs + front[:1], c['drill'] * .95, c['brass'], level, bib=1.345)
    hide = apron(t, top + legs + front[:1], c['apron'], level)
    e = cover_of(top + legs + front[:1] + hide[:2], low=.9, high=1.15).ease(3)
    belt = [wear.strap(e, t, 1.030, 1.036, .056, .052, c['belt'], out=.004, thick=.004, n=(44, 40, 18)[level], W=np.tile(bone((HIPS, .8), (1, .2)), (8 * ((44, 40, 18)[level] + 1), 1)))]
    if level < 2:
        belt.append(buckle(e.at(.02, 1.030, .013), [0, 0, 1], .064, .052, .0040, c['brass'], t))
    a = .80
    o = np.array([np.sin(a), 0, np.cos(a)])
    wheel = valve_wheel(e.at(a, .935, .018), o, .050, c['brass'], c['belt'], level)
    scarf = neck_cloth(t, cover_of(top[4:5] + [t.neck]), c['scarf'], level, long_=.15, knot=(.004, 1.497), room=.028)
    leaf = wear.collar(t, scarf[:1], c['shirt'])
    for p in scarf + leaf:
        p.fine = True
    return parts + hide + belt + wheel + gauntlets(t, c['glove'], level) + scarf + leaf


def sato(t, c, level):
    """he keeps the lift and the line: a navy shirt, a black waistcoat, a mustard neck cloth, plain dark trousers over his boots"""
    top = shirt(t, c['shirt'], c['brass'], level, open_to=1.47, low=1.0, band=False, full=-.002, buttons=False)
    vest = wear.waistcoat(t, c['vest'], star=False, brass=c['brass'])
    legs = wear.trousers(t, c['trousers'], into=.085, top=1.05, room=.012)
    scarf = neck_cloth(t, cover_of(top[4:5] + vest[:1] + [t.neck]), c['scarf'], level, long_=.10, knot=(.004, 1.497), room=.022)
    leaf = wear.collar(t, scarf[:1], c['shirt'])
    for p in scarf + leaf:
        p.fine = True
    d = cover_of(top + vest[:1], low=1.0)
    chain = []
    if level < 2:  # the watch chain, from a button to the pocket
        x = np.linspace(0, 1, 15 if level == 0 else 8)
        L = np.array([d.at_x(.004 + .088 * u, 1.182 - .040 * u - .050 * np.sin(np.pi * u) ** 1.1, .0125) for u in x])
        P, T, N, U = tube(L, .0022, 4, cap=False)
        chain = [made(P, T, N, U * .02, c['brass'], 'plain', .32, trunk_bones(P), metal=1.)]
        chain[0].fine = True
    hips = cover_of(legs, low=.8, high=1.1)
    tags = lift_tags(hips.at(1.05, .955, .012), c['brass'], level)
    return top + vest + legs + wear.boots(t, c['boots'], top=.21, blunt=1.) + scarf + leaf + chain + tags + gauntlets(t, c['glove'], level, (-1,), .45)


def lift_tags(c, colour, level):
    """a ring of brass tags, one for every lift he watches over, hung at the left hip"""
    W, out = bone((HIPS, .7), (11, .3)), []
    x, o = np.array([.42, 0, -.91]), np.array([.91, 0, .42])
    a = np.linspace(0, 2 * np.pi, (15, 9, 5)[level])
    P, T, N, U = tube(c + np.outer(np.cos(a), x) * .017 + np.outer(np.sin(a), [0, 1., 0]) * .020, .0018, 4, up=o, cap=False)
    out.append(made(P, T, N, U * .03, colour * .8, 'plain', .4, W, metal=1.))
    for i in range(6 if level < 2 else 2):
        b = (i / 5 - .5) * 1.1 if level < 2 else (i - .5) * .7
        down = np.array([0, -np.cos(b), 0]) + x * np.sin(b)
        side = np.cross(down, o)
        p = c + [0, -.018, 0] + o * (.004 * (i % 2) + .001 * i)
        P, T, N, U = grid(6 if level == 0 else 4, 2, lambda u, v: p + down * (.004 + .054 * v) + side * .0098 * np.cos(u * 2 * np.pi) * np.interp(v, [0, .5, 1], [.45, 1, .8]) + o * .0016 * np.sin(u * 2 * np.pi))
        if (N * (P - (p + down * .03))).sum() < 0:
            T, N = T[:, ::-1], -N
        out.append(made(P, T, N, U * .02, colour * (.85 + .1 * (i % 3)), 'plain', .36, W, metal=1.))
        end = p + down * .058
        P, T, N, U = grid(6 if level == 0 else 4, 1, lambda u, v: end + side * .0078 * np.cos(u * 2 * np.pi) * (1 - v) + o * .0013 * np.sin(u * 2 * np.pi) * (1 - v) + down * .002 * v)
        if (N @ down).sum() < 0:
            T, N = T[:, ::-1], -N
        keep = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-10
        out.append(made(P, T[keep], N, U * .02, colour, 'plain', .36, W, metal=1.))
    for p in out:
        p.fine = True
    return out
