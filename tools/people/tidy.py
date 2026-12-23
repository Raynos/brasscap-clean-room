"""What thinning a mesh leaves behind: triangles of no size, slivers, and normals that look into the cloth. Metres."""
import numpy as np

from kit import Piece

THIN, LONG = 6e-4, 25  # a sliver is lower than this, and this many times as long as it is high


def places(P):
    """a number for each point: points of one number share a place"""
    return np.unique(np.round(P / 1e-6).astype(np.int64), axis=0, return_inverse=True)[1].ravel()


def faces(P, T):
    return np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])


def sides(P, T):
    """the length of each side, the one from corner k to the next"""
    return np.stack([np.linalg.norm(P[T[:, (k + 1) % 3]] - P[T[:, k]], axis=1) for k in range(3)], 1)


def slivers(P, T):
    long_ = sides(P, T).max(1)
    high = np.linalg.norm(faces(P, T), axis=1) / (long_ + 1e-12)
    return (high < THIN) & (long_ > LONG * high)


def real(p):
    """only the triangles that have a size once the numbers are rounded for the file (or get one when the face moves), and their points"""
    s = max(float(np.abs(p.P).max()) / 32767, 3e-5)
    keep = np.zeros(len(p.T), bool)
    for v in [0] + list(p.moves.values()):
        keep |= np.linalg.norm(faces(np.round((p.P + v) / s) * s, p.T), axis=1) > 2e-9
    used, T = np.unique(p.T[keep], return_inverse=True)
    q = Piece(p.P[used], T.reshape(-1, 3), p.N[used], p.U[used], {n: v[used] for n, v in p.moves.items()}, **{n: v[used] for n, v in p.more.items()})
    q.turns = {n: v[used] for n, v in p.turns.items()}
    return q


def tidied(p, passes=6):
    """slivers drawn shut along their shortest side, or turned over with their neighbour; then every normal looks out of the cloth"""
    for _ in range(passes):
        w = places(p.P)
        T = p.T[(w[p.T[:, 0]] != w[p.T[:, 1]]) & (w[p.T[:, 1]] != w[p.T[:, 2]]) & (w[p.T[:, 0]] != w[p.T[:, 2]])]
        p.T = T
        bad = np.nonzero(slivers(p.P, T))[0]
        if not len(bad):
            break
        around, share = {}, {}
        for i, t in enumerate(T):
            for k in range(3):
                around.setdefault(w[t[k]], []).append(i)
                share.setdefault(frozenset((t[k], t[(k + 1) % 3])), []).append(i)
        points = {}
        for i, a in enumerate(w):
            points.setdefault(a, []).append(i)
        L, F = sides(p.P, T), faces(p.P, T)
        touched, done = set(), 0
        for i in bad:
            if any(w[c] in touched for c in T[i]):
                continue
            k = int(L[i].argmin())
            a, b = T[i][k], T[i][(k + 1) % 3]
            if L[i][k] < 2.5 * THIN:
                # a needle: one end of its short side goes to the other, with everything that place knows
                ring = [j for j in around[w[a]] if w[b] not in w[T[j]]]
                Q = np.where((w[T[ring]] == w[a])[..., None], p.P[b], p.P[T[ring]]) if ring else np.zeros((0, 3, 3))
                f = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])
                size = np.linalg.norm(F[ring], axis=1) * np.linalg.norm(f, axis=1)
                if ((f * F[ring]).sum(1) < .3 * size).any():
                    continue
                for q in points[w[a]]:
                    p.P[q] = p.P[b]
                    if 'W' in p.more:
                        p.more['W'][q] = p.more['W'][b]
                    for m in (p.moves, p.turns):
                        for v in m.values():
                            v[q] = v[b]
                for j in around[w[a]] + around[w[b]]:
                    touched.update(w[T[j]].tolist())
                done += 1
                continue
            # a flat one: its longest side is given up for the other way across the pair
            k = int(L[i].argmax())
            a, b, c = T[i][k], T[i][(k + 1) % 3], T[i][(k + 2) % 3]
            two = [j for j in share[frozenset((a, b))] if j != i]
            if len(two) != 1:
                continue
            j = two[0]
            if any(w[x] in touched for x in T[j]):
                continue
            d = next(x for x in T[j] if x not in (a, b))
            new = np.array([[a, d, c], [d, b, c]])
            f = faces(p.P, new)
            if w[d] == w[c] or ((f @ F[j]) <= .3 * np.linalg.norm(f, axis=1) * np.linalg.norm(F[j])).any() or slivers(p.P, new).any():
                continue
            T[i], T[j] = new
            touched.update(w[[a, b, c, d]].tolist())
            done += 1
        if not done:
            break
    return p


def outward(p):
    """a normal that looks away from the triangles it lies on is put right by them; one that no point agrees with gets a point of its own"""
    F = faces(p.P, p.T)
    f = F / (np.linalg.norm(F, axis=1, keepdims=True) + 1e-12)
    N = np.zeros_like(p.P)
    for k in range(3):
        np.add.at(N, p.T[:, k], F)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    lost = ((N * p.N).sum(1) < .25) & (np.linalg.norm(N, axis=1) > .9)
    p.N[lost] = N[lost]
    p.N[np.linalg.norm(p.N, axis=1) < .5] = [0, 0, 1.]  # (folded shut on itself: any way will do, none will not)
    own = [(i, k) for i, k in zip(*np.nonzero((p.N[p.T] * f[:, None]).sum(2) < -.1))]
    if not own:
        return p
    at = np.array([p.T[i, k] for i, k in own])
    n = len(p.P)
    p.P, p.U = np.concatenate([p.P, p.P[at]]), np.concatenate([p.U, p.U[at]])
    p.N = np.concatenate([p.N, f[[i for i, _ in own]]])
    p.more = {k: np.concatenate([v, v[at]]) for k, v in p.more.items()}
    p.moves = {k: np.concatenate([v, v[at]]) for k, v in p.moves.items()}
    p.turns = {k: np.concatenate([v, v[at]]) for k, v in p.turns.items()}
    p.T = p.T.copy()
    for m, (i, k) in enumerate(own):
        p.T[i, k] = n + m
    return p
