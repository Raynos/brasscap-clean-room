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
    if who.get('erase'):  # what is worn on the face (spectacles) is made as a shape: its painting comes off the skin
        import cv2
        e = who['erase']
        x0, y0, k = e['from']
        put = lambda p: tuple(int(round(v)) for v in ((x0 + p[0] / k) * 16, (y0 + p[1] / k) * 16))
        mask = np.zeros((im.height, im.width), np.uint8)
        for cx, cy, rx, ry in e['ovals']:
            cv2.ellipse(mask, put((cx, cy)), (int(rx / k * 16), int(ry / k * 16)), 0, 0, 360, 255, e['wide'], cv2.LINE_8, 4)
        for line in e['lines']:
            for a_, b_ in zip(line, line[1:]):  # (`narrow` lines lie close to something that must stay)
                cv2.line(mask, put(a_), put(b_), 255, e['wide'], cv2.LINE_8, 4)
        for line in e.get('narrow', []):
            for a_, b_ in zip(line, line[1:]):
                cv2.line(mask, put(a_), put(b_), 255, e['wide'] // 2, cv2.LINE_8, 4)
        im = Image.fromarray(cv2.inpaint(np.asarray(im), mask, 5, cv2.INPAINT_TELEA))
    if who.get('mirror'):  # a portrait that shows the left cheek: the sheet is turned over, for all below looks for the right one
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
        who['views'] = {k: [im.width - b[2], b[1], im.width - b[0], b[3]] for k, b in who['views'].items()}
    a = linear(np.asarray(im, np.float32) / 255).astype(np.float32)
    grey = np.median(a[5:40, 5:40].reshape(-1, 3), 0)
    XN = (N[:len(P)][d['marks_T']] * d['marks_W'][..., None]).sum(1)
    total, weight, trusts, tone = np.zeros((S, S, 3), np.float32), np.zeros((S, S), np.float32), {}, {}
    cheek = (np.abs(np.abs(pos[..., 0]) - 36) < 14) & (np.abs(pos[..., 1] + 34) < 14) & (nor[..., 2] > .3) & inside
    main_ = 'front' if 'front' in who['views'] else 'quarter'  # (one three-quarter portrait can do: its near half, turned over for the other)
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
        wall = gaussian_filter((np.abs(a - grey).max(2) < .09).astype(np.float32), 4.5)
        x0, y0, x1, y1 = box
        edge = np.minimum.reduce([xy[:, 0] - x0, xy[:, 1] - y0, x1 - xy[:, 0], y1 - xy[:, 1]])
        trust = step(.2, .03, sample(wall, xy)) * step(.2, .75, face) ** 1.4 * step(5, 1.5, hidden) * step(2, 12, edge)
        trust, c = trust.reshape(S, S).astype(np.float32), sample(a, xy).reshape(S, S, 3).astype(np.float32)
        tone[view] = np.median(c[cheek & (trust > .3)], 0)
        c *= tone[main_] / tone[view]
        if view != main_:  # the light falls a little differently in each view: its broad part follows the main one
            both = np.minimum(trust, trusts[main_]) * (nor[..., 2] > .2)
            top, low_ = np.zeros_like(c), np.zeros_like(c)
            for s_, f_ in ((40, 1.), (120, .05), (400, .002)):
                m_ = gaussian_filter(both, s_)[..., None]
                top += f_ * soft(firsts * both[..., None], s_) + 0 * m_
                low_ += f_ * soft(c * both[..., None], s_)
            c = c * np.clip(top / np.maximum(low_, 1e-7), .6, 1.6)
        else:
            firsts = c.copy()
        w = trust * {'front': 1.5, 'quarter': 1., 'side': 1.}[view]
        if view != main_:  # the eyes, nose and mouth come from the front alone, so nothing is seen twice
            wide = 54 + 9 * step(-4, 6, pos[..., 1]) * step(34, 22, pos[..., 1])  # (and the brows to their tails)
            w = w * (1 - .985 * np.exp(-((pos[..., 0] / wide) ** 6)) * step(-85, -45, pos[..., 2]) * step(-128, -112, pos[..., 1]))
        if view != main_:  # hair the sheet shows over the neck and behind the ear is not skin: our own locks hang there
            lum_ = (c @ np.array([.3, .59, .11], np.float32)) / (tone[main_] @ np.array([.3, .59, .11], np.float32))
            top_ = (-34, -52) if who.get('painted hair') else (4, -14)
            back = np.maximum(step(-66, -84, pos[..., 2]) * step(*top_, pos[..., 1]), step(-36, -46, pos[..., 1]) * step(-38, -50, pos[..., 2]))
            w = w * (1 - back * step(.62, .45, gaussian_filter(lum_, 5)))
            # (nor is the grey wall that shows at the edge of the neck)
            w = w * (1 - step(-60, -75, pos[..., 1]) * step(2.0, 1.5, gaussian_filter(c[..., 0], 3) / np.maximum(gaussian_filter(c[..., 1], 3), .01)))
        if view == main_ and main_ != 'front':
            w = w * step(4, -4, pos[..., 0]) * (1 - step(-52, -66, pos[..., 1]) * step(-50, -70, pos[..., 2]))
            if who.get('tidy'):  # (nor does the edge of a painted collar belong on the neck)
                w = w * step(-120, -104, pos[..., 1])
            # dark strands that cross the cheek and brow are hair, not skin; the brows, eyes, nostrils and lips are not strands
            lum_ = (c @ np.array([.3, .59, .11], np.float32)) / (tone[main_] @ np.array([.3, .59, .11], np.float32))
            ax, y_ = np.abs(pos[..., 0]), pos[..., 1]
            brow, beard = who.get('brow', 27), who.get('beard', -88)  # (how high the brows go, how low a beard)
            tail = who.get('brow tail', 45)  # (and how far out they run)
            keep = np.maximum(step(tail + 2, tail - 2, ax) * step(-22, -14, y_) * step(brow, brow - 5, y_ + .25 * np.maximum(ax - 30, 0)), step(34, 28, ax) * step(beard, beard + 8, y_) * step(-30, -40, y_))
            dark = gaussian_filter(np.maximum(step(.52, .40, lum_), step(.10, .24, gaussian_filter(lum_, 7) - lum_)) * (1 - keep), 2.2)
            w = w * (1 - step(.10, .35, dark)) * np.maximum(step(55, 44, ax), step(-70, -82, y_))
        # each view shows her right side: the left takes the same, turned over
        for flip in ((False, True) if view != 'front' else (False,)):
            cc, ww = (c[:, ::-1], w[:, ::-1]) if flip else (c, w)
            ww = ww ** 3 * (.5 if flip and view != main_ else 1)
            total += cc * ww[..., None]
            weight += ww
        trusts[view] = trust
    colour = total / np.maximum(weight, 1e-6)[..., None]
    known = step(.0002, .02, gaussian_filter(weight, 2)) * step(.0001, .01, weight)
    # where no view looks, the tone of the nearest paint runs on
    lum = np.array([.3, .59, .11], np.float32)
    skinlike = known * step(.35, .6, (colour @ lum) / (tone[main_] @ lum))
    run, rest = np.zeros_like(colour), np.ones((S, S), np.float32)
    for sigma in (4, 12, 36, 100, 240):
        c, k = over_mask(colour, skinlike, sigma)
        here = rest * step(.02, .2, k)
        run += c * here[..., None]
        rest -= here
    plain_ = np.array(who.get('skin', tone[main_]), np.float32)  # (a flushed cheek is not the colour of a neck)
    run += rest[..., None] * plain_
    if main_ != 'front':  # the flush of the cheeks does not run on over the ears and neck
        jaw = (skinlike > .5) & (pos[..., 1] < -78) & (pos[..., 1] > -108) & (pos[..., 2] > -10)
        plain = plain_ if 'skin' in who else np.median(colour[jaw], 0) * .5 + tone[main_] * .5
        run = run * .3 + plain * .7
    rng = np.random.default_rng(4)
    noise = rng.normal(size=(S, S)).astype(np.float32)
    mottle = sum(k * (lambda g: g / g.std())(gaussian_filter(noise, s)) for k, s in ((.035, 2), (.03, 7), (.03, 22)))
    if who.get('tidy'):  # one painting shows only part of a face: its scraps go, and what is left of it runs out softly into plain skin
        from scipy.ndimage import label
        names, _ = label(known > .5)
        main_part = names == np.bincount(names.ravel())[1:].argmax() + 1
        deep_ = distance_transform_edt(main_part)
        low_, _ = over_mask(colour, known * main_part, 26)
        ease = (1 - step(0, 150, deep_))[..., None]
        colour = colour * np.clip(run / np.maximum(low_, .004), .5, 2) ** ease
        known = known * main_part * step(2, 46, deep_)
    colour = colour * known[..., None] + run * (1 + mottle[..., None] * np.array([.7, 1.1, 1.2], np.float32)) * (1 - known[..., None])
    x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    # the sheet's own soft shading: the broad part of it goes, half way
    c, _ = over_mask(colour, (inside & (colour @ lum > .4 * tone[main_] @ lum)).astype(np.float32), 60)
    broad = (c @ lum) / (tone[main_] @ lum)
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
    if who.get('young'):
        import canary
        colour = canary.complexion(colour, pos, X, plain_, soft)
    # the hair at the edge of the face stays as painted; over the skull it is the ground under the locks
    hairline = who.get('hairline', 56)
    scalp = np.maximum(step(hairline + 6, hairline + 24, y + step(30, 70, x) * 22), step(-66, -92, z) * step(*(np.interp(z, [-130, -95, -70], [-104, -84, -76]) + np.array([0, 22]).reshape(2, *[1] * np.ndim(z))), y) * step(60, 48, np.abs(y - 0) * 0 + 40))
    u_, v_ = z + 65 + .20 * (y + 27), y + 27   # the ear itself, as it leans on the head: skin, whatever grows before and behind it
    if who.get('tonsure'):   # shaved above this height
        scalp = scalp * step(who['tonsure'] + 5, who['tonsure'] - 6, y)
    lug = (x > 58 * who.get('size', 1)) * step(1.12, .90, np.hypot(u_ / 23, v_ / 31))
    scalp = gaussian_filter((scalp * (1 - lug)).astype(np.float32), 5)
    root = np.array(who['root'], np.float32)
    streak = gaussian_filter(rng.normal(size=(S, S)).astype(np.float32), (40, 1.6))
    if who.get('painted hair'):  # the sheet's own hair stays: a raised shell of it lies under the locks
        scalp = scalp * (1 - known * step(-112, -92, z) * step(.03, .10, np.abs(colour - run).max(2)))
    colour = colour * (1 - scalp[..., None] * .9) + root * (1 + .5 * (streak / streak.std()).clip(-1.5, 2))[..., None] * scalp[..., None] * .9
    if who.get('grin'):
        import lips
        colour = lips.shut(colour.astype(np.float32), who['grin'], noise)
    if who.get('freckles'):  # thickest over the nose and cheeks, fewer on the brow and neck; none on hair, lids and lips
        spots = np.zeros((S, S), np.float32)
        for many, wide in ((5200, 1.1), (2600, 1.9)):
            dots = np.zeros((S, S), np.float32)
            dots[rng.integers(0, S, many), rng.integers(0, S, many)] = rng.uniform(.4, 1.2, many)
            spots += gaussian_filter(dots, wide) * 6.283 * wide ** 2
        where = .35 + .65 * np.exp(-(((x - 22) / 34) ** 2 + ((y + 22) / 26) ** 2)) * (z > -40)
        where = where * (1 - scalp) * (1 - lidrim) * (1 - np.exp(-((x / 30) ** 2 + ((y + 66) / 11) ** 2) ** 2) * (z > 0))
        spots = (spots * where * who['freckles']).clip(0, .8)[..., None]
        colour = colour * (1 - spots * np.array([.42, .62, .70], np.float32))
    if who.get('temples'):  # hair cropped short before the ears, down to this height, thinning out toward the cheek
        low = who['temples']
        crop = step(-36, -54, z) * step(-86, -74, z) * step(low, low + 26, y) * step(46, 58, x) * (z > -90) * (1 - lug)
        crop = gaussian_filter((crop * (1 - scalp)).astype(np.float32), 3) * np.clip(.78 + .16 * gaussian_filter(streak, .8) / gaussian_filter(streak, .8).std(), .35, .95)
        colour = colour * (1 - crop[..., None]) + root * crop[..., None]
    for sx, sy, rx, ry, much in who.get('soot', []):  # coal rubbed on one side of the face: where, how broad and high (mm), how black
        d_ = ((pos[..., 0] - sx) + .35 * (y - sy)) / rx, (y - sy) / ry
        rub = np.exp(-(d_[0] ** 2 + d_[1] ** 2) ** 1.5) * (z > -70) * np.clip(.75 + .22 * mottle / mottle.std() + .18 * noise, 0, 1.2)
        rub = (rub * much).clip(0, .92)[..., None]
        colour = colour * (1 - rub) + np.array([.022, .019, .019], np.float32) * rub
    if who.get('full beard'):
        import beards
        colour = beards.ground(colour, pos, noise, float(X[[13, 14], 1].mean()), root, who['look']['grey'], ear=lug, **who['full beard'])
    if who.get('arched brows'):
        from brows import arches
        arches(colour, run, y, mottle, noise, root)
    if who.get('straight brows'):
        from brows import straight
        straight(colour, run, y, mottle, noise, root)
    if who.get('thin brows'):
        from brows import thin
        thin(colour, run, y, mottle, noise, np.array(who['thin brows'], np.float32))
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
    colour = colour * np.array(who.get('tint', [1, 1, 1]), np.float32)
    if who.get('gloves'):  # a corner under the nape, where the collar is, holds the leather of the gloves
        h_ = int(who['gloves'], 16)
        hide = linear(np.array([h_ >> 16 & 255, h_ >> 8 & 255, h_ & 255], np.float32) / 255).astype(np.float32)
        v_, u_ = np.mgrid[0:S, 0:S] / S
        corner = gaussian_filter(((u_ < .071) & (v_ > .929)).astype(np.float32), 5)[..., None]
        colour = colour * (1 - corner) + hide * (1 + 2.6 * mottle).clip(.45, 1.7)[..., None] * corner
        rough = rough * (1 - corner[..., 0]) + .72 * corner[..., 0]
    save(out + '-color.png', down(np.clip(colour, 0, 1)))
    save(out + '-detail.png', down(np.stack([np.clip(gu * .5 + .5, 0, 1), np.clip(gv * .5 + .5, 0, 1), rough], 2)), raw=True)
    print('skin', tone[main_].round(3))


if __name__ == '__main__':
    main(*sys.argv[1:5])
