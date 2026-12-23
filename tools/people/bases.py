"""The two free heads in one common form, so that the same tools can shape, paint and pack either.

    python bases.py mhr lod1.npz rig.npz out.npz     Meta's MHR (Apache 2.0)
    python bases.py mh  mh0.npz out.npz              MakeHuman by way of MPFB (CC0), exported by base_mh.py

Millimetres, Y up, facing +Z, the origin between the middles of the eyeballs, the person's left is +x. Each file holds
P (places), T (triangles), eyes, radius, and m_<name> for each move.
"""
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

from mesh import islands, join, raster, turn, weld

# what a face can do here, and how much of MHR's own 72 shapes (numbered from 0) each takes
MHR = {
    'blinkL': {12: 1}, 'blinkR': {13: 1}, 'lidsDown': {14: 1, 15: 1}, 'wide': {68: 1, 69: 1}, 'squint': {4: .8, 5: .8, 28: .6, 29: .6},
    'browDownL': {0: 1}, 'browDownR': {1: 1}, 'browUp': {22: 1, 23: 1}, 'browOutL': {66: 1}, 'browOutR': {67: 1},
    'jaw': {24: 1}, 'close': {50: 1, 51: 1, 52: 1, 53: 1}, 'funnel': {34: 1, 35: 1, 36: 1, 37: 1}, 'pucker': {40: 1, 41: 1},
    'smileL': {32: 1}, 'smileR': {33: 1}, 'frown': {30: 1, 31: 1}, 'press': {38: 1, 39: 1}, 'rollLow': {44: 1, 46: 1},
    'upperUp': {70: 1, 71: 1}, 'lowerDown': {54: 1, 55: 1}, 'stretch': {42: 1, 43: 1}, 'sneer': {60: 1, 61: 1},
}
MH = {
    'blinkL': {'eyeBlinkLeft': 1}, 'blinkR': {'eyeBlinkRight': 1}, 'lidsDown': {'eyeLookDownLeft': 1, 'eyeLookDownRight': 1},
    'wide': {'eyeWideLeft': 1, 'eyeWideRight': 1}, 'squint': {'eyeSquintLeft': .7, 'eyeSquintRight': .7, 'cheekSquintLeft': .7, 'cheekSquintRight': .7},
    'browDownL': {'browDownLeft': 1}, 'browDownR': {'browDownRight': 1}, 'browUp': {'browInnerUp': 1}, 'browOutL': {'browOuterUpLeft': 1},
    'browOutR': {'browOuterUpRight': 1}, 'jaw': {'jawOpen': 1}, 'close': {'mouthClose': 1}, 'funnel': {'mouthFunnel': 1}, 'pucker': {'mouthPucker': 1},
    'smileL': {'mouthSmileLeft': 1}, 'smileR': {'mouthSmileRight': 1}, 'frown': {'mouthFrownLeft': 1, 'mouthFrownRight': 1},
    'press': {'mouthPressLeft': 1, 'mouthPressRight': 1}, 'rollLow': {'mouthRollLower': 1}, 'upperUp': {'mouthUpperUpLeft': 1, 'mouthUpperUpRight': 1},
    'lowerDown': {'mouthLowerDownLeft': 1, 'mouthLowerDownRight': 1}, 'stretch': {'mouthStretchLeft': 1, 'mouthStretchRight': 1},
    'sneer': {'noseSneerLeft': 1, 'noseSneerRight': 1},
}
MOVES = list(MHR)


def loops(T):
    """the open edges of a mesh, each as a ring of points in order"""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    have = {(a, b) for a, b in e.tolist()}
    go = {a: b for a, b in have if (b, a) not in have}
    out = []
    while go:
        a, b = go.popitem()
        ring = [a]
        while b != a and b in go:
            ring.append(b)
            b = go.pop(b)
        out.append(np.array(ring))
    return out


def largest(T, n):
    """which triangles belong to the largest connected piece"""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
    c = connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(n, n)))[1][T[:, 0]]
    return c == np.bincount(c).argmax()


def tidy(P, T, moves):
    used, T2 = np.unique(T, return_inverse=True)
    return P[used], T2.reshape(-1, 3), {k: v[used].astype(np.float32) for k, v in moves.items()}, used


def shown(P, T):
    """which points can be seen from outside, from eleven sides"""
    seen = np.zeros(len(P), bool)
    for up, deg in [(0, a) for a in (0, 35, -35, 75, -75, 120, -120, 180)] + [(-40, 0), (-40, 60), (-40, -60)]:
        a = np.radians(up)
        q = turn(P, deg) @ np.array([[1, 0, 0], [0, np.cos(a), np.sin(a)], [0, -np.sin(a), np.cos(a)]])
        tri = raster(np.stack([q[:, 0] * 4 + 600, 500 - q[:, 1] * 4], 1), q[:, 2], T, 1200, 1300)[0]
        t = T[np.unique(tri[tri >= 0])]  # (not the inside of the head, seen through the neck)
        seen[t[np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]])[:, 2] > 0]] = True
    return seen


def patch(P, T, seed, limit=15, least=.8):
    """the flat piece of mesh round the seeds, up to the first crease"""
    N = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    edge = {}
    for i, t in enumerate(T.tolist()):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            edge.setdefault(frozenset((t[a], t[b])), []).append(i)
    got, todo = set(seed), list(seed)
    while todo:
        i = todo.pop()
        for a, b in ((0, 1), (1, 2), (2, 0)):
            u, v = T[i][a], T[i][b]
            for j in edge[frozenset((u, v))]:
                if j not in got and N[i] @ N[j] > np.cos(np.radians(limit)) and np.linalg.norm(P[u] - P[v]) > least:
                    got.add(j)
                    todo.append(j)
    return got


def mhr(lod, rig, out):
    """Meta's head. Its eyes and its mouth are closed by flat patches; those go, for real eyes and teeth."""
    d, r = np.load(lod), np.load(rig)
    P, T, V = d['base_shape'].astype(float) * 10, d['faces'].astype(int), d['shape_vectors'].astype(float) * 10
    names = list(r['joint_names'])
    tx, ty, tz, _, qy, _, qw, _ = r['inverse_bind_pose'][names.index('l_eye')].astype(float)
    turn = 2 * np.arctan2(qy, qw)
    x, z = -tx * 10, -tz * 10
    eye = np.array([x * np.cos(turn) - z * np.sin(turn), -ty * 10, x * np.sin(turn) + z * np.cos(turn)])
    P = P - eye * [0, 1, 1]
    eyes = np.array([eye * [1, 0, 0], eye * [-1, 0, 0]])
    moves = {k: sum(w * V[45 + i] for i, w in v.items()) for k, v in MHR.items()}
    T = T[(P[:, 1] > -205)[T].all(1)]
    dead = set()
    for k, c in (('blinkL', eyes[0]), ('blinkR', eyes[1])):
        go = np.linalg.norm(moves[k], axis=1)
        go /= go.max()
        near = np.linalg.norm(P - c - [0, 0, 6], axis=1) < 20
        dead |= patch(P, T, np.nonzero(near[T].all(1) & (np.ptp(go[T], axis=1) > .45) & (np.ptp(P[T][..., 1], axis=1) > 2))[0])
    go = np.linalg.norm(moves['jaw'], axis=1)
    lips = (np.abs(P[:, 0]) < 36) & (np.abs(P[:, 1] + 65) < 30) & (P[:, 2] > -40)
    go /= go[lips].max()
    dead |= set(np.nonzero(lips[T].all(1) & (np.ptp(go[T], axis=1) > .28))[0])
    T = np.delete(T, list(dead), 0)
    P, T, moves, _ = tidy(P, T, moves | {f'id_{i}': V[i] for i in range(20, 40)})
    save(out, P, T, eyes, 12.2, moves)


def ball(q):
    """a ball through the white of the eye, leaving out the raised cornea"""
    for _ in range(5):
        s = np.linalg.lstsq(np.c_[2 * q, np.ones(len(q))], (q ** 2).sum(1), rcond=None)[0]
        c, r = s[:3], np.sqrt(s[3] + s[:3] @ s[:3])
        far = np.linalg.norm(q - c, axis=1)
        q = q[(np.abs(far - r) < .6) & ((q - c)[:, 2] / far < .86)]
    return c, r


def mh(body, out):
    """MakeHuman's head, with the lashes and teeth that come with it"""
    d = np.load(body)
    P, T, _, loop = join(d, 'head')
    # the bags behind the lips and the lids are pieces of their own in the texture; every head gets its own from pack.py
    piece = islands(T, len(P))[T[:, 0]]
    front = [i for i in np.unique(piece) if i != np.bincount(piece).argmax() and P[T[piece == i]][..., 1].min() > P[:, 1].max() - 260 and np.abs(P[T[piece == i]][..., 0]).max() < 60]
    T = T[~np.isin(piece, front)]
    w = weld(P)
    first = np.unique(w, return_index=True)[1]
    P, T, loop = P[first], w[T], loop[first]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    E = join(d, 'eye')[0]
    (a, r1), (b, r2) = ball(E[E[:, 0] > 0]), ball(E[E[:, 0] < 0])
    O = (a + b) / 2 * [0, 1, 1]
    P, eyes = P - O, np.array([a, b]) - O
    T = T[(P[:, 1] > -205)[T].all(1)]
    moves = {k: sum(w_ * d['move_' + n][loop].astype(float) * 1000 for n, w_ in v.items()) for k, v in MH.items()}
    P, T, moves, _ = tidy(P, T, moves)
    more = {}
    for part in ('teeth', 'lash'):
        q, t, _, _ = join(d, part)
        w = weld(q)
        first = np.unique(w, return_index=True)[1]
        more[part + '_P'], more[part + '_T'] = q[first] - O, w[t]
    save(out, P, T, eyes, (r1 + r2) / 2, moves, **more)


def save(out, P, T, eyes, radius, moves, **more):
    rings = sorted(loops(T), key=len)
    print(out, len(P), 'points', len(T), 'triangles', 'rings', [(len(k), P[k].mean(0).round().tolist()) for k in rings])
    print('eyes', eyes.round(1).tolist(), 'radius', round(float(radius), 2))
    np.savez(out, P=P, T=T, eyes=eyes, radius=radius, **{('m_' if k in MOVES else '') + k: v for k, v in moves.items()}, **more)


if __name__ == '__main__':
    {'mhr': mhr, 'mh': mh}[sys.argv[1]](*sys.argv[2:])
