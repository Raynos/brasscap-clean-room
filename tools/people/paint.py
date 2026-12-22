"""Paint a fitted head from its painted sheet (front, three-quarter, side), in the layout of wrap.py.

    python paint.py person.json sheet.png head.npz out-prefix

Writes out-prefix-color.png (skin, with as little light in it as can be) and out-prefix-detail.png (red, green: slopes of
the lines of the face; blue: roughness). Set FACE_MODEL to MediaPipe's face_landmarker.task.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

from mesh import Rbf, linear, normals, raster, sample, save, spread, turn
from points import points
from wrap import split

S = 2048


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def soft(a, s):
    return np.stack([gaussian_filter(a[..., i], s) for i in range(a.shape[2])], 2) if a.ndim == 3 else gaussian_filter(a, s)


def over_mask(a, m, s):
    """blurred, but only from where the mask is"""
    k = gaussian_filter(m.astype(np.float32), s)
    return soft(a * m[..., None], s) / np.maximum(k, 1e-4)[..., None], k


def main(person, sheet, head, out):
    who = json.load(open(person))
    d = np.load(head)
    P, T = d['P'].astype(float), d['T']
    X = (P[d['marks_T']] * d['marks_W'][..., None]).sum(1)
    old, F, U = split(P, T)
    Q = P[old]
    N = normals(P, T)[old]
    # what lies outermost takes the paint where the wrapped skin folds over
    tri, bary, _ = raster(U * S, np.hypot(Q[:, 0], Q[:, 2] + 75), F, S, S)
    inside = tri >= 0
    near = distance_transform_edt(~inside, return_distances=False, return_indices=True)
    pos = spread(Q, F, tri, bary)[near[0], near[1]].astype(np.float32)
    nor = spread(N, F, tri, bary)[near[0], near[1]].astype(np.float32)
    nor /= np.linalg.norm(nor, axis=2, keepdims=True) + 1e-9
    im = Image.open(sheet).convert('RGB')
    a = linear(np.asarray(im, np.float32) / 255).astype(np.float32)
    grey = np.median(a[5:40, 5:40].reshape(-1, 3), 0)
    XN = (N[:len(P)][d['marks_T']] * d['marks_W'][..., None]).sum(1)
    total, weight, trusts, tone = np.zeros((S, S, 3), np.float32), np.zeros((S, S), np.float32), {}, {}
    cheek = (np.abs(np.abs(pos[..., 0]) - 36) < 14) & (np.abs(pos[..., 1] + 34) < 14) & (nor[..., 2] > .3) & inside
    for view, box in who['views'].items():
        if view == 'side':
            names = {int(k): v for k, v in who['side'].items()}
            ids, got = np.array(list(names)), np.array(list(names.values()), float)
            deg = 90.
            seen = np.ones(len(ids), bool)
            extra3 = np.array([v[0] for v in who['side ear']], float)  # ear marks: a place on our own head, a place on the sheet
            extra2 = np.array([v[1] for v in who['side ear']], float)
            q, got = np.concatenate([turn(X[ids], deg), turn(extra3, deg)]), np.concatenate([got, extra2])
        else:
            got = points(os.environ['FACE_MODEL'], im, tuple(box))[:468]
            best = None
            for deg in ([0.] if view == 'front' else np.arange(24, 60, 2.)):  # the turn that explains the finder's points best
                q = turn(X, deg)
                seen = turn(XN, deg)[:, 2] > .25
                A = np.c_[q[seen][:, :2] * [1, -1], np.ones(seen.sum())]
                s = np.linalg.lstsq(A, got[seen], rcond=None)[0]
                e = np.median(np.linalg.norm(A @ s - got[seen], axis=1))
                if best is None or e < best[0]:
                    best = e, deg
            deg = best[1]
            q, seen = turn(X, deg), turn(XN, deg)[:, 2] > .25
            q, got = q[seen], got[seen]
        A = np.c_[q[:, :2] * [1, -1], np.ones(len(q))]
        w = np.ones(len(q))[:, None]
        for _ in range(4):
            M = np.linalg.lstsq(A * w, got * w, rcond=None)[0]
            w = 1 / np.sqrt(1 + (np.linalg.norm(A @ M - got, axis=1) / 6) ** 2)[:, None]
        left = got - A @ M
        size = np.linalg.norm(M[0])
        print(f'{view:8} turn {deg:5.1f}  {size:.2f} pixels a mm, marks off by {np.median(np.linalg.norm(left, axis=1)) / size:.2f} mm before the warp')
        _, one = np.unique(np.round(q[:, :2] / 1.2), axis=0, return_index=True)
        f = Rbf(q[one][:, :2], left[one], core=4., ease=2. if view != 'side' else 6.)
        p = turn(pos.reshape(-1, 3), deg)
        fade = step(30, 8, cKDTree(q).query(p, workers=2)[0])[:, None] if view != 'side' else step(60, 20, cKDTree(q[:, :2]).query(p[:, :2], workers=2)[0])[:, None]
        go = np.zeros((len(p), 2))
        some = fade[:, 0] > 0
        go[some] = f(p[some][:, :2]) * fade[some]
        xy = np.c_[p[:, :2] * [1, -1], np.ones(len(p))] @ M + go
        pq = turn(P, deg)
        _, _, deep = raster(np.c_[pq[:, :2] * [1, -1], np.ones(len(P))] @ M, pq[:, 2], T, im.width, im.height)
        hidden = sample(np.where(deep < -1e8, -999, deep), xy) - p[:, 2]
        face = turn(nor.reshape(-1, 3), deg)[:, 2]
        wall = gaussian_filter((np.abs(a - grey).max(2) < .06).astype(np.float32), 2.5)
        x0, y0, x1, y1 = box
        edge = np.minimum.reduce([xy[:, 0] - x0, xy[:, 1] - y0, x1 - xy[:, 0], y1 - xy[:, 1]])
        trust = step(.3, .05, sample(wall, xy)) * step(.2, .75, face) ** 1.4 * step(5, 1.5, hidden) * step(2, 12, edge)
        trust, c = trust.reshape(S, S).astype(np.float32), sample(a, xy).reshape(S, S, 3).astype(np.float32)
        tone[view] = np.median(c[cheek & (trust > .3)], 0)
        c *= tone['front'] / tone[view]
        w = trust * {'front': 1.5, 'quarter': 1., 'side': 1.}[view]
        if view != 'front':  # the eyes, nose and mouth come from the front alone, so nothing is seen twice
            wide = 47 + 11 * step(-4, 6, pos[..., 1]) * step(34, 22, pos[..., 1])  # (and the brows to their tails)
            w = w * (1 - .985 * np.exp(-((pos[..., 0] / wide) ** 6)) * step(-85, -45, pos[..., 2]) * step(-128, -112, pos[..., 1]))
        # each view shows her right side: the left takes the same, turned over
        for flip in ((False, True) if view != 'front' else (False,)):
            cc, ww = (c[:, ::-1], w[:, ::-1]) if flip else (c, w)
            ww = ww ** 3 * (.5 if flip else 1)
            total += cc * ww[..., None]
            weight += ww
        trusts[view] = trust
    colour = total / np.maximum(weight, 1e-6)[..., None]
    known = step(.0002, .02, gaussian_filter(weight, 2)) * step(.0001, .01, weight)
    # where no view looks, the tone of the nearest paint runs on
    lum = np.array([.3, .59, .11], np.float32)
    skinlike = known * step(.35, .6, (colour @ lum) / (tone['front'] @ lum))
    run, rest = np.zeros_like(colour), np.ones((S, S), np.float32)
    for sigma in (4, 12, 36, 100, 240):
        c, k = over_mask(colour, skinlike, sigma)
        here = rest * step(.02, .2, k)
        run += c * here[..., None]
        rest -= here
    run += rest[..., None] * tone['front']
    rng = np.random.default_rng(4)
    noise = rng.normal(size=(S, S)).astype(np.float32)
    mottle = sum(k * (lambda g: g / g.std())(gaussian_filter(noise, s)) for k, s in ((.035, 2), (.03, 7), (.03, 22)))
    colour = colour * known[..., None] + run * (1 + mottle[..., None] * np.array([.7, 1.1, 1.2], np.float32)) * (1 - known[..., None])
    x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    # the sheet's own soft shading: the broad part of it goes, half way
    c, _ = over_mask(colour, (inside & (colour @ lum > .4 * tone['front'] @ lum)).astype(np.float32), 60)
    broad = (c @ lum) / (tone['front'] @ lum)
    flat = np.clip(broad, .55, 1.4) ** (-who.get('flatten', .45))
    face = step(-100, -70, z)
    colour *= (1 + (flat - 1) * face)[..., None]
    # painted eyeballs do not belong on the lids: the skin round them closes over
    eyes = d['eyes']
    r = float(d['radius'])
    far = np.min([np.linalg.norm(pos - e, axis=2) for e in eyes], 0)
    lidrim = step(r + 2.1, r + .7, far) * (z > 0)
    c, _ = over_mask(colour, (inside & (lidrim < .05) & (z > -20)).astype(np.float32), 9)
    colour = colour * (1 - lidrim[..., None] * .75) + c * np.array([.80, .60, .56], np.float32) * lidrim[..., None] * .75
    # the hair at the edge of the face stays as painted; over the skull it is the ground under the locks
    hairline = who.get('hairline', 56)
    scalp = np.maximum(step(hairline + 6, hairline + 24, y + step(30, 70, x) * 22), step(-62, -92, z) * step(-70, -40, y) * step(60, 48, np.abs(y - 0) * 0 + 40))
    lug = (x > 66 * who.get('size', 1)) & (y > -58) & (y < 22) & (z > -104)
    scalp = gaussian_filter((scalp * ~lug).astype(np.float32), 5)
    root = np.array(who['root'], np.float32)
    streak = gaussian_filter(rng.normal(size=(S, S)).astype(np.float32), (40, 1.6))
    colour = colour * (1 - scalp[..., None] * .9) + root * (1 + .5 * (streak / streak.std()).clip(-1.5, 2))[..., None] * scalp[..., None] * .9
    # ---- the lines of the face, read off the paint as height
    light = np.log(np.maximum(colour @ lum, .004))
    band = gaussian_filter(light, 1.6) - gaussian_filter(light, 11)
    hairy = gaussian_filter((step(-.2, -.5, light - gaussian_filter(light, 24)) * (1 - scalp)).astype(np.float32), 6)
    height = band.clip(-.35, .2) * (1 - .85 * step(.05, .3, hairy)) * who.get('lines', .55) * (1 - scalp) * known
    gu, gv = [np.gradient(height, axis=k) / np.linalg.norm(np.gradient(pos, axis=k), axis=2).clip(.08, 2) for k in (1, 0)]
    calm = distance_transform_edt(inside) < 3
    gu[calm] = gv[calm] = 0
    nose = np.exp(-((x / 14) ** 2)) * step(-62, -46, y) * step(0, -14, y) * (z > 8)
    brow = np.exp(-((x / 36) ** 2)) * step(12, 30, y) * step(62, 44, y) * (z > 0)
    red = colour[..., 0] / np.maximum(colour[..., 1], .01)
    mouth = gaussian_filter((step(1.08, 1.3, red / np.median(red[cheek])) * (np.abs(y + 70) < 15) * (x < 30) * (z > 0)).astype(np.float32), 4)
    rough = np.clip(.60 - .10 * nose - .08 * brow - .10 * mouth - .16 * lidrim + .2 * hairy + .12 * scalp + .25 * band.clip(-.15, .15), .3, .95)

    def down(c):
        return c.reshape(S // 2, 2, S // 2, 2, -1).mean((1, 3))
    save(out + '-color.png', down(np.clip(colour * np.array(who.get('tint', [1, 1, 1]), np.float32), 0, 1)))
    save(out + '-detail.png', down(np.stack([np.clip(gu * .5 + .5, 0, 1), np.clip(gv * .5 + .5, 0, 1), rough], 2)), raw=True)
    print('skin', tone['front'].round(3))


if __name__ == '__main__':
    main(*sys.argv[1:5])
