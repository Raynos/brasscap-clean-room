"""Bring the outline of a fitted head to the outline that was painted: jaw, cheekbones, skull and neck.

    python outline.py person.json head.npz

The fitter follows the marks of eyes, nose and mouth to half a millimetre, but it guesses how wide a head is, and guesses
wide: Ada's jaw came out a quarter too broad. `outline` in the person's file holds half widths read off the painting, as
[height, half width] in millimetres from the middle of the eyes; `chin` the same for the jaw's own edge as seen from in front.
The middle of the face stays where the marks put it; what lies further out is drawn in, more and more towards the edge.
Run twice it starts again from the fitted head, so a width can be tried and changed.
"""
import json
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.sparse import coo_matrix, diags

from mesh import normals

HEIGHTS = [-100, -80, -50, -20, 0, 30, 60]  # where the two rows below hold: how far from the middle nothing moves


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lug(P):
    """the ears: they move with the side of the head, and do not count as its width"""
    return (np.abs(P[:, 0]) > 62) & (P[:, 1] > -66) & (P[:, 1] < 24) & (P[:, 2] < -36) & (P[:, 2] > -118)


def edge(P, ys, mask, both=False):
    """the head's own half width at each height"""
    out = []
    for y in ys:
        m = mask & (np.abs(P[:, 1] - y) < 6)
        out.append(np.percentile(np.abs(P[m, 0]), 98.5) if m.sum() > 8 else np.nan)
    out = np.array(out)
    ok = ~np.isnan(out) & (both | (ys < -64) | (ys > 30))  # (beside the ears the head's side is read from above and below them)
    return gaussian_filter1d(np.interp(ys, ys[ok], out[ok]), 2)


def pull(P, ys, have, table, hold):
    """how far each point goes in so that half widths `have` become those of the table"""
    t = np.array(sorted(table))
    x, y = P[:, 0], P[:, 1]
    M, G = np.interp(y, ys, have), np.interp(y, t[:, 0], t[:, 1])
    G = np.minimum(G, M)  # (nothing is made wider)
    a = np.interp(y, HEIGHTS, hold)
    s = np.clip((np.abs(x) - a) / np.maximum(M - a, 1), 0, 1)
    return np.sign(x) * (M - G) * s ** 1.7


def main(person, path):
    who = json.load(open(person))
    if 'outline' not in who and 'broad' not in who:
        return
    d = dict(np.load(path))
    who = {'outline': [[0, 999], [1, 999]], 'chin': [[0, 999], [1, 999]], **who}   # (only another nose or jaw: the rest stays)
    if 'was' in d:
        d['P'] = d['was']
        for k in [k for k in d if k.startswith('was_')]:
            d['m_' + k[4:]] = d[k]
    P = d['P'].astype(float)
    moves = {k: d[k].astype(float) for k in d if k.startswith('m_')}
    d['was'] = d['P']
    for k, v in moves.items():
        d['was_' + k[2:]] = v
    ys = np.arange(-140, 116, 4.)
    skin = ~lug(P)
    first = edge(P, ys, skin)
    front = (P[:, 2] > -34) & skin & (normals(P, d['T'])[:, 2] > -.2)

    def whole(q):
        q = q.copy()
        q[:, 0] -= pull(q, ys, first, who['outline'], [4, 16, 27, 40, 46, 46, 30]) * step(-190, -130, q[:, 1])
        return q
    second = edge(whole(P), ys, front, True)

    def taper(q):
        q = q.copy()
        g = step(-62, -26, q[:, 2]) * step(-48, -66, q[:, 1]) * step(-125, -108, q[:, 1])
        q[:, 0] -= pull(q, ys, second, who['chin'], [3, 9, 24, 40, 46, 46, 30]) * g
        return q
    if who.get('top'):  # a skull higher than was painted, under its hat
        high = P[:, 1].max()
        press = lambda y: np.where(y > 45, 45 + (y - 45) * (who['top'] - 45) / (high - 45), y)
        whole_ = whole
        whole = lambda q: whole_(q) * [1, 0, 1] + np.stack([0 * q[:, 1], press(q[:, 1]), 0 * q[:, 1]], 1)
    if who.get('broad'):  # another nose and jaw than the painter's: how much wider each is (.1 a tenth), and how far the tip of the nose goes in, mm
        nose, jaw, tip = who['broad']
        taper_ = taper

        def taper(q):
            q = taper_(q)
            x, y, z = q.T
            wing = np.exp(-(x / 21) ** 4) * np.exp(-((y + 40) / np.where(y > -40, 22, 11)) ** 2) * step(2, 16, z)
            side = step(-46, -70, y) * step(-128, -106, y) * step(-92, -60, z)
            return q * np.stack([1 + nose * wing + jaw * side, 1 + 0 * y, 1 + 0 * y], 1) - np.stack([0 * y, 0 * y, tip * wing * np.exp(-(x / 9) ** 2)], 1)
    new = taper(whole(P))
    # the bend itself is evened out over the skin, so the jaw's edge stays one clean line
    T = d['T']
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    A = coo_matrix((np.ones(2 * len(e)), np.concatenate([e, e[:, ::-1]]).T), shape=(len(P), len(P))).tocsr()
    A = diags(1 / np.asarray(A.sum(1)).ravel().clip(1)) @ A
    by, still = new - P, np.abs(new - P).max(1) < .05
    for _ in range(8):
        by = np.where(still[:, None], by, .4 * by + .6 * (A @ by))
    for k, v in moves.items():
        d[k] = taper(whole(P + v)) - new
    new = P + by
    d['P'] = new
    if who.get('young'):
        import canary
        canary.young_face(d, A)
        new = d['P']
    t, now = np.array(sorted(who['outline'])), edge(new, ys, skin)
    for y in (0, -36, -64, -76, -112):
        i = np.argmin(abs(ys - y))
        print(f'half width at {y:5} mm: was {first[i]:.0f}, painted {np.interp(y, t[:, 0], t[:, 1]):.0f}, now {now[i]:.0f}')
    np.savez(path, **d)


if __name__ == '__main__':
    main(*sys.argv[1:3])
