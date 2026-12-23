"""One picture layout for every face: a cylinder round the skull, most of it spent on the face. No seams but one, at the back.

Because it is worked out from the places alone, any head in this file's frame shares it, whatever its mesh.
"""
import numpy as np

AXIS = -75.  # the middle of the skull, mm behind the eyes
TURN = np.radians([0, 58, 115, 180]), np.array([0, .30, .445, .497])
RISE = np.array([-235, -205, -118, 66, 112, 160.]), np.array([1, .985, .86, .075, .012, 0])


def uv(P):
    """u to the picture's right with the person's left; v down the picture"""
    x, y, z = P[..., 0], P[..., 1], P[..., 2] - AXIS
    a, r = np.arctan2(x, z), np.hypot(x, z)
    u = .5 + np.sign(a) * np.interp(np.abs(a), *TURN)
    # under the jaw the skin runs back, not down: how far back counts as height there
    below = np.clip((-70 - y) / 35, 0, 1)
    below = below * below * (3 - 2 * below)
    return np.stack([u, np.interp(y + .6 * (r - 78) * below, *RISE)], -1)


def split(P, T):
    """points and triangles with the seam at the back opened: old numbers of the points, triangles, places in the picture"""
    U = uv(P)
    t = T.copy()
    keep, extra, places = {}, [], []
    for k in np.nonzero(np.ptp(U[T][..., 0], axis=1) > .5)[0]:
        for c in range(3):
            i = T[k, c]
            if U[i, 0] < .5:
                if i not in keep:
                    keep[i] = len(P) + len(extra)
                    extra.append(i)
                    places.append([1 + U[i, 0] - .006, U[i, 1]])
                t[k, c] = keep[i]
    if extra:
        U = np.concatenate([U, places])
    return np.r_[np.arange(len(P)), np.array(extra, int)], t, U
