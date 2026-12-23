"""What gnm_fit.py found, as a bare skin in millimetres about the middle of the eyes, evened out.

    python target.py ada5.npz target.npz [even]

`even`, 0 to 1: how much of the difference between the two halves of the face goes. The fitter reads paint as shape here
and there (one fold by the mouth came out as a trench), and it only ever saw one cheek of the three-quarter view.
"""
import sys

import numpy as np
from scipy.spatial import cKDTree

from bases import ball
from fit import Surface, laplacian
from mesh import normals

SKIN, LEFT, RIGHT = 1, 14, 15  # GNM's own groups of points


def main(src, out, even=.7, soft=2):
    d = np.load(src)
    P = d['posed0'].reshape(-1, 3).astype(float) * 1000
    T, g = d['g_triangles'].astype(int), d['g_vertex_groups']
    (a, r1), (b, r2) = ball(P[g[LEFT] > .5]), ball(P[g[RIGHT] > .5])
    O = (a + b) / 2
    eyes = np.array([a, b]) - O
    P = P - O
    turn = np.arctan2(eyes[0, 2] - eyes[1, 2], eyes[0, 0] - eyes[1, 0])
    print('eyes', eyes.round(1).tolist(), 'radius', r1.round(2), r2.round(2), 'yaw', np.degrees(turn).round(2))
    T = T[(g[SKIN] > .5)[T].all(1)]
    used, T = np.unique(T, return_inverse=True)
    P, T = P[used], T.reshape(-1, 3)
    for _ in range(3):  # the other half, turned over, pulls each point part of the way
        S = Surface(P * [-1, 1, 1], T[:, ::-1])
        q, n, far = S.near(P, normals(P, T))
        go = np.where((far < 9)[:, None], ((q - P) * n).sum(1, keepdims=True) * n, 0) * .5 * even
        P = P + go
    L = laplacian(P, T)
    for _ in range(soft):
        D = L @ P
        big = np.linalg.norm(D, axis=1)
        calm = np.clip((big - .35) / .8, 0, 1)[:, None]  # only the sharp creases are eased
        near_eye = np.min([np.linalg.norm(P - c, axis=1) for c in eyes], 0) < 17
        lips = (np.abs(P[:, 0]) < 30) & (np.abs(P[:, 1] + 66) < 14) & (P[:, 2] > 0)
        P = P - D * .5 * calm * ~(near_eye | lips)[:, None]
    m = (abs(eyes[0, 0]) + abs(eyes[1, 0])) / 2
    np.savez(out, P=P, T=T, eyes=np.array([[m, 0, 0], [-m, 0, 0]]), radius=(r1 + r2) / 2)
    print(len(P), 'points', len(T), 'triangles', P.min(0).round(), P.max(0).round())


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *(float(v) for v in sys.argv[3:4]))
