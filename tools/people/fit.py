"""Bend a free head (bases.py) to the shape of one person: a target surface, fitted to the paintings by gnm_fit.py.

    python fit.py base.npz target.npz out.npz

The same face finder looks at a plain picture of both heads, so its habits cancel out. Its points carry the head over
roughly; then every point walks to the nearest place on the target while its neighbours hold it, stiff at first and
softer at the end. Set FACE_MODEL to MediaPipe's face_landmarker.task.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, diags, eye as identity, vstack
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree

from bases import MOVES, loops, shown
from mesh import Rbf, normals, raster, spread, srgb
from points import points

SCALE, W, H = 5., 1000, 1200
LID_UP = [246, 161, 160, 159, 158, 157, 173], [466, 388, 387, 386, 385, 384, 398]
LID_LOW = [7, 163, 144, 145, 153, 154, 155], [249, 390, 373, 374, 380, 381, 382]
CORNERS = [33, 133, 263, 362]
LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 146, 91, 181, 84, 17, 314, 405, 321, 375, 78, 191, 80, 81, 82, 13, 312,
        311, 310, 415, 308, 95, 88, 178, 87, 14, 317, 402, 318, 324]


def globe(centre, radius, n=40):
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, n), np.linspace(0, np.pi * .55, n // 2))
    unit = np.stack([np.sin(b) * np.cos(a), np.sin(b) * np.sin(a), np.cos(b)], -1).reshape(-1, 3)
    i = np.arange(n * (n // 2 - 1)).reshape(-1, n)[:, :-1].ravel()
    return centre + unit * radius, np.concatenate([np.stack([i, i + n, i + 1], 1), np.stack([i + 1, i + n, i + n + 1], 1)]), unit[:, 2]


def marks(P, T, eyes, radius, save=None):
    """where the finder's 468 points lie on a head: triangles and weights, and which of them face us"""
    A, F, C = [P], [T], [np.tile([.62, .42, .32], (len(P), 1))]
    dark = np.abs(P[:, 1] + 66) < 0
    C[0][dark] = .2
    n = len(P)
    for c in eyes:
        q, t, front = globe(c, radius - .1)
        A.append(q)
        F.append(t + n)
        C.append(np.where((front > np.cos(np.arcsin(5.8 / radius)))[:, None], .03, .8) * np.ones((1, 3)))
        n += len(q)
    A, F, C = np.concatenate(A), np.concatenate(F), np.concatenate(C)
    xy = np.stack([A[:, 0] * SCALE + W / 2, H * .45 - A[:, 1] * SCALE], 1)
    tri, bary, _ = raster(xy, A[:, 2], F, W, H)
    N = np.concatenate([normals(P, T)] + [np.tile([0, 0, 1.], (len(A) - len(P), 1))])
    nn = spread(N, F, tri, bary)
    out = np.full((H, W, 3), .2)
    m = tri >= 0
    out[m] = (spread(C, F, tri, bary) * (.35 + .6 * nn[..., 2:] + .15 * nn[..., 1:2]).clip(.05, 1.2))[m]
    im = Image.fromarray((srgb(out) * 255).astype(np.uint8))
    if save:
        im.save(save)
    got = points(os.environ['FACE_MODEL'], im)[:468]
    # (skin that looks at us: through the corner of an eye the finder's point would land on the back of the skull)
    ahead = np.r_[np.cross(xy[T[:, 1]] - xy[T[:, 0]], xy[T[:, 2]] - xy[T[:, 0]]) < 0, np.zeros(len(F) - len(T), bool)]
    skin = np.where((tri >= 0) & ahead[tri], tri, -1)
    ys, xs = np.nonzero(skin >= 0)
    _, i = cKDTree(np.stack([xs + .5, ys + .5], 1)).query(got)
    t, b = skin[ys[i], xs[i]], bary[ys[i], xs[i]]
    pins = T[t], b
    return pins, (N[pins[0]] * b[..., None]).sum(1)[:, 2]


def at(pins, V):
    return (V[pins[0]] * pins[1][..., None]).sum(1)


class Surface:
    """nearest places on a triangle mesh"""

    def __init__(self, P, T):
        self.P, self.T, self.N = P, T, normals(P, T)
        r = np.random.default_rng(2)
        area = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2
        t = np.repeat(np.arange(len(T)), r.poisson(area * 1.5) + 1)
        b = r.dirichlet([1, 1, 1], len(t))
        self.q = (P[T[t]] * b[..., None]).sum(1)
        self.n = (self.N[T[t]] * b[..., None]).sum(1)
        self.n /= np.linalg.norm(self.n, axis=1)[:, None]
        self.tree = cKDTree(self.q)

    def near(self, X, N, k=24):
        """the nearest place whose surface looks the same way; how far; and whether there was one"""
        d, i = self.tree.query(X, k=k)
        same = (self.n[i] * N[:, None]).sum(2)
        d = np.where(same > .55, d, d + 1e3)
        j = d.argmin(1)
        i = i[np.arange(len(X)), j]
        return self.q[i], self.n[i], d[np.arange(len(X)), j]


def laplacian(P, T):
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    n = len(P)
    A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    return identity(n) - diags(1 / np.asarray(A.sum(1)).ravel().clip(1)) @ A


def fit(base, target, out, log=None):
    d, g = dict(np.load(base)), np.load(target)
    P, T, eyes, r = d['P'].astype(float), d['T'], d['eyes'].astype(float), float(d['radius'])
    GP, GT, GE, gr = g['P'].astype(float), g['T'], g['eyes'], float(g['radius'])
    size = np.ptp(GE[:, 0]) / np.ptp(eyes[:, 0])
    pins, face = marks(P, T, eyes, r, log and log + '-a.png')
    goal, gface = marks(GP, GT, GE, gr, log and log + '-b.png')
    X, Y = at(pins, P), at(goal, GP)
    use = np.nonzero((face > .25) & (gface > .25))[0]
    # one smooth bend through the finder's points; the skull and the neck follow by size alone
    s = np.linalg.norm(Y[use] - Y[use].mean(0)) / np.linalg.norm(X[use] - X[use].mean(0))
    print(f'size {s:.3f}, eyes apart {size:.3f}')
    back = P[(P[:, 2] < -60) | (P[:, 1] < -130)]
    back = back[np.random.default_rng(1).choice(len(back), 150, replace=False)]
    shift = Y[use].mean(0) - X[use].mean(0) * s
    _, first = np.unique(np.round(X[use] / 2), axis=0, return_index=True)
    use1 = use[first]
    f = Rbf(np.concatenate([X[use1], back]), np.concatenate([Y[use1] - X[use1], back * (s - 1) + shift]), core=12., ease=8.)
    Q = P + f(P)
    S = Surface(GP, GT)
    L = laplacian(P, T)
    rows = np.repeat(np.arange(len(use)), 3)
    M = coo_matrix((pins[1][use].ravel(), (rows, pins[0][use].ravel())), shape=(len(use), len(P))).tocsr()
    w = np.full(468, .5)
    for a in LID_UP + LID_LOW:
        w[a] = 2.
    w[CORNERS + LIPS] = 1.4
    WM = diags(np.where(shown(P, T)[pins[0][use]].all(1), w[use], 0))
    # what has no twin on the target keeps to its neighbours: the wet edges of the lids, the inside of the lips and of the nose
    ring = np.unique(np.concatenate([k for k in loops(T)]))
    hidden = np.zeros(len(P), bool)
    hidden[ring] = True
    hidden |= ~shown(P, T)
    # (free to swing, a hidden bag runs away along whatever slope its rim has: its edges want no change at all)
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    e = e[hidden[e].any(1)]
    B = coo_matrix((np.r_[np.ones(len(e)), -np.ones(len(e))], (np.r_[np.arange(len(e)), np.arange(len(e))], np.r_[e[:, 0], e[:, 1]])), shape=(len(e), len(P))).tocsr()
    calm = B.T @ B
    start = Q.copy()
    for stiff, reach, trust in ((60, 30, .3), (30, 20, .5), (14, 14, .8), (7, 9, 1), (4, 6, 1), (2.4, 5, 1), (1.6, 4, 1), (1.2, 4, 1)):
        N = normals(Q, T)
        q, n, far = S.near(Q, N)
        ok = (far < reach) & ~hidden & (Q[:, 1] > -175)
        c = np.where(ok, trust / (1 + (far / (reach / 2)) ** 2), 0)
        # mostly along the normal, so that points do not slide over the face
        gap = ((q - Q) * n).sum(1, keepdims=True) * n * .8 + (q - Q) * .2
        A = (L.T @ diags(np.where(hidden, .02, 1)) @ L) * stiff + calm * 2 + diags(c) + M.T @ WM @ M * .35 + identity(len(P)) * 1e-4
        b = diags(c) @ (Q + gap - start) + M.T @ WM @ (Y[use] - M @ start) * .35
        D = splu(A.tocsc()).solve(np.asarray(b))
        Q = start + D
        print(f'stiff {stiff:5}: {np.median(far[ok]):.2f} mm off in the middle, {np.percentile(far[ok], 95):.2f} at the worst twentieth, {ok.mean():.0%} with a twin')
    print('marks off by', np.round(np.percentile(np.linalg.norm(at(pins, Q)[use] - Y[use], axis=1), [50, 90]), 2))
    # the moves keep their size on the face they now belong to: each is turned and scaled as the skin round it was
    k = np.linalg.norm(Q[T].std(1), axis=1).mean() / np.linalg.norm(P[T].std(1), axis=1).mean()
    keep = {n: v for n, v in d.items() if not n.startswith('id_')}
    for n in MOVES:
        keep['m_' + n] = (d['m_' + n] * k).astype(np.float32)
    for part in ('lash',):
        if part + '_P' in d:
            keep[part + '_P'] = d[part + '_P'] + Rbf(P[::9], (Q - P)[::9], core=4., ease=1.)(d[part + '_P'])
    keep |= {'P': Q, 'before': P, 'eyes': GE, 'radius': gr, 'marks_T': pins[0], 'marks_W': pins[1], 'scale': k, 'marks': Y}
    np.savez(out, **keep)


if __name__ == '__main__':
    fit(*sys.argv[1:])
