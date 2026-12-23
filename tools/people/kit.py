"""Pieces of a person as they are put together: points with everything the game wants to know of them.

Millimetres about the middle of the eyes while a head is built; `place` moves it to the game's rest pose in metres.
"""
import numpy as np

from mesh import normals

MOVES = ['blinkL', 'blinkR', 'lidsDown', 'wide', 'squint', 'browDownL', 'browDownR', 'browUp', 'browOutL', 'browOutR', 'jaw', 'close',
         'funnel', 'pucker', 'smileL', 'smileR', 'frown', 'press', 'rollLow', 'upperUp', 'lowerDown', 'stretch', 'sneer']


class Piece:
    """points `P`, triangles `T`, normals `N`, places in a picture `U`, any other numbers per point in `more`, and moves"""

    def __init__(self, P, T, N=None, U=None, moves=None, **more):
        self.P, self.T = np.asarray(P, float).reshape(-1, 3), np.asarray(T, int).reshape(-1, 3)
        n = len(self.P)
        self.N = normals(self.P, self.T) if N is None else np.asarray(N, float)
        self.U = np.zeros((n, 2)) if U is None else np.asarray(U, float)
        self.moves = moves or {}
        self.turns = {}
        self.more = {k: np.broadcast_to(np.asarray(v, float), (n,) + np.asarray(v, float).shape[-1:]).copy() for k, v in more.items()}

    def flat(self, planes=None):
        """each triangle on its own points with one normal; triangles of one plane share theirs"""
        T, P = self.T, self.P
        f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])

        def one(P):
            f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
            if planes is not None:
                g = np.zeros((planes.max() + 1, 3))
                np.add.at(g, planes, f)
                f = g[planes]
            return np.repeat(f / (np.linalg.norm(f, axis=1, keepdims=True) + 1e-12), 3, 0)
        i = T.ravel()
        out = Piece(P[i], np.arange(len(i)).reshape(-1, 3), one(P), self.U[i], {k: v[i] for k, v in self.moves.items()}, **{k: v[i] for k, v in self.more.items()})
        out.turns = {k: one(P + v) - out.N for k, v in self.moves.items()}
        return out


def joined(pieces):
    """several pieces as one; a number that one of them lacks is 0 there"""
    names = {k: v.shape[1] for p in pieces for k, v in p.more.items()}
    at, T = 0, []
    for p in pieces:
        T.append(p.T + at)
        at += len(p.P)
    out = Piece(np.concatenate([p.P for p in pieces]), np.concatenate(T), np.concatenate([p.N for p in pieces]), np.concatenate([p.U for p in pieces]))
    out.more = {k: np.concatenate([p.more.get(k, np.zeros((len(p.P), n))) for p in pieces]) for k, n in names.items()}
    for k in sorted({k for p in pieces for k in p.moves}):
        out.moves[k] = np.concatenate([p.moves.get(k, np.zeros((len(p.P), 3))) for p in pieces])
        out.turns[k] = np.concatenate([p.turns[k] if k in p.turns else (normals(p.P + p.moves[k], p.T) - normals(p.P, p.T) if k in p.moves else np.zeros((len(p.P), 3))) for p in pieces])
    return out


def grid(n, k, f, loop=True):
    """a sheet of n by k cells from f(u, v), closed round u if `loop`; its texture runs 0 to 1 both ways"""
    m = n + 1
    u, v = np.meshgrid(np.arange(m) / n, np.arange(k + 1) / k)
    P = np.array([f(a, b) for a, b in zip(u.ravel(), v.ravel())], float)
    i, j = np.meshgrid(np.arange(n), np.arange(k))
    a = (j * m + i).ravel()
    T = np.concatenate([np.stack([a, a + 1, a + m], 1), np.stack([a + 1, a + m + 1, a + m], 1)])
    N = normals(P, T)
    if loop:  # both ends of a ring are one place
        for r in range(k + 1):
            s = N[r * m] + N[r * m + n]
            N[r * m] = N[r * m + n] = s / (np.linalg.norm(s) + 1e-12)
    return P, T, N, np.stack([u.ravel(), v.ravel()], 1)


def tube(line, radius, sides=6, up=(0, 1, 0), cap=True):
    """a round rod along a line; `radius` one number or one for each point, or (wide, high) pairs"""
    line = np.asarray(line, float)
    n = len(line)
    r = np.broadcast_to(np.asarray(radius, float).reshape(-1, 1) if np.ndim(radius) < 2 else radius, (n, 2 if np.ndim(radius) == 2 else 1))
    t = np.gradient(line, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    side = np.cross(t, np.broadcast_to(up, t.shape))
    bad = np.linalg.norm(side, axis=1) < .05
    side[bad] = np.cross(t[bad], [1, 0, 0])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    over = np.cross(side, t)
    a = np.linspace(0, 2 * np.pi, sides + 1)
    P = line[:, None] + side[:, None] * np.cos(a)[None, :, None] * r[:, :1, None] + over[:, None] * np.sin(a)[None, :, None] * r[:, -1:, None]
    N = side[:, None] * np.cos(a)[None, :, None] + over[:, None] * np.sin(a)[None, :, None]
    m = sides + 1
    i, j = np.meshgrid(np.arange(sides), np.arange(n - 1))
    q = (j * m + i).ravel()
    T = np.concatenate([np.stack([q, q + m, q + 1], 1), np.stack([q + 1, q + m, q + m + 1], 1)])
    P, N = P.reshape(-1, 3), N.reshape(-1, 3)
    u = np.stack(np.meshgrid(a / a[-1], np.linspace(0, 1, n)), -1).reshape(-1, 2)
    if cap:
        for e, s in ((0, -1), (n - 1, 1)):
            c = len(P)
            ring = np.arange(e * m, e * m + sides + 1)
            P, N, u = np.concatenate([P, line[e:e + 1], P[ring]]), np.concatenate([N, t[e:e + 1] * s, np.repeat(t[e:e + 1] * s, m, 0)]), np.concatenate([u, u[ring[:1]], u[ring]])
            k = np.arange(sides) + c + 1
            T = np.concatenate([T, np.stack([np.full(sides, c), k + 1, k] if s < 0 else [np.full(sides, c), k, k + 1], 1)])
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    if (f * N[T].sum(1)).sum() < 0:
        T = T[:, ::-1]
    return P, T, N, u


class Solid:
    """a rough block model of everything that stands in the light's way, to ask how open to the sky a place is"""

    def __init__(self, parts, cell=2.6, room=170):
        q = []
        r = np.random.default_rng(3)
        for P, T in parts:
            a = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2
            t = np.repeat(np.arange(len(T)), r.poisson(a / cell ** 2 * 3) + 1)
            q.append((P[T[t]] * r.dirichlet([1, 1, 1], len(t))[..., None]).sum(1))
        q = np.concatenate(q)
        self.low, self.cell, self.room = q.min(0) - cell, cell, room
        self.block = np.zeros(((q.max(0) - self.low) / cell).astype(int) + 2, bool)
        self.block[tuple(((q - self.low) / cell).astype(int).T)] = True

    def open(self, P, N, rays=72, off=1.7, up=.35):
        """0 shut in, 1 under the whole sky; a little more is asked of the sky than of the ground"""
        r = np.random.default_rng(7)
        k = r.normal(size=(rays, 3))
        k /= np.linalg.norm(k, axis=1, keepdims=True)
        got, total = np.zeros(len(P)), np.zeros(len(P))
        for d in k:
            c = N @ d
            m = c > .06
            if not m.any():
                continue
            free = np.ones(m.sum())
            for t in np.geomspace(self.cell * off, self.room, 26):
                i = ((P[m] + N[m] * self.cell * off * .8 + d * t - self.low) / self.cell).astype(int)
                ok = ((i >= 0) & (i < self.block.shape)).all(1)
                hit = np.zeros(len(i), bool)
                hit[ok] = self.block[tuple(i[ok].T)]
                free = np.where(hit & (free == 1), min(.9, t / self.room * .9), free)
            w = c[m] * (1 + up * d[1])
            got[m] += free * w
            total[m] += w
        return got / total.clip(1e-6)
