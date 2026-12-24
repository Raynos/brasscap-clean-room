"""New faces out of the ones we have: a head and its pictures from two or three fitted and painted people.

    python blend.py passengers.json work-folder [who ...]      then: person.py work/<who>.json H work-folder public/people

Every fitted head has the same points, so shares of them are a head too, and each picture can be read at the place the same
point has in it. Nobody is only one of them. For whoever is close to the lens once and has no painted sheet of their own.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

from mesh import linear, raster, sample, save, spread
from wrap import split

S = 1024
LUM = np.array([.2126, .7152, .0722])
# whose picture has coal on one cheek: the side that is clean (+1 is their left)
CLEAN = dict(bess=1, wen=-1, agnes=1, sam=-1)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cheek(d, colour):
    """what skin is between his cheekbone and his jaw, in light"""
    from wrap import uv
    P = d['P'].astype(float)
    k = (np.abs(np.abs(P[:, 0]) - 42) < 14) & (np.abs(P[:, 1] + 45) < 16) & (P[:, 2] > -45)
    return np.median(sample(colour, uv(P[k]) * S), 0)


def one(name, who, work):
    shares = who['from']
    all_ = sum(shares.values())
    ds = {k: np.load(f'{work}/H-{k}.npz') for k in shares}
    keys = [k for k in next(iter(ds.values())).files if k in ('P', 'eyes', 'radius', 'before') or k.startswith(('m_', 'id_'))]
    first = ds[next(iter(ds))]
    out = {k: first[k] for k in first.files}
    for k in keys:
        out[k] = sum(d[k].astype(float) * shares[n] / all_ for n, d in ds.items())
    # (a mean of people is nobody: what makes them these two is drawn a little stronger)
    plain = np.load(f'{work}/H.npz')['P'].astype(float)
    more = (out['P'] - plain) * (who.get('strong', 1.12) - 1)
    out['P'] = out['P'] + more
    np.savez(f'{work}/H-{name}.npz', **out)

    P, T = out['P'], out['T']
    old, F, U = split(P, T)
    tri, b, _ = raster(U * S, np.zeros(len(U)), F, S, S)
    pos = spread(P[old], F, tri, b)
    inside = tri >= 0
    if not inside.all():
        near = distance_transform_edt(~inside, return_distances=False, return_indices=True)
        pos = pos[tuple(near)]
    tone = np.array(who['tone'], float)
    colour, detail = np.zeros((S, S, 3)), np.zeros((S, S, 3))
    from wrap import uv
    paint = who.get('paint', shares)
    for n, w in paint.items():
        d = ds.get(n) or np.load(f'{work}/H-{n}.npz')
        c = linear(np.asarray(Image.open(f'{work}/out/H-{n}-color.png').convert('RGB'), np.float32) / 255)
        e = np.asarray(Image.open(f'{work}/out/H-{n}-detail.png').convert('RGB'), np.float32) / 255
        # where the same point of the head lies in their picture
        there = uv(d['P'].astype(float)[old])
        there[:, 0] += np.round(U[:, 0] - there[:, 0])  # (the seam at the back)
        if n in CLEAN:
            there[:, 0] = np.where((there[:, 0] - .5) * CLEAN[n] < 0, 1 - there[:, 0], there[:, 0])
        at = spread(there, F, tri, b)
        if not inside.all():
            at = at[tuple(near)]
        w = w / sum(paint.values())
        colour += w * sample(c, at * S) / cheek(d, c)
        detail += w * sample(e, at * S)
    x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    # a darker skin has lips and lids nearer to its own tone
    colour = 1 + (colour - 1) * who.get('marks', 1.)
    # only the face is theirs: round it lie collars, beards and bits of cheek of several colours, and there it is plain skin
    rng = np.random.default_rng(4)
    noise = rng.normal(size=(S, S))
    mottle = sum(k * (lambda g: g / g.std())(gaussian_filter(noise, q)) for k, q in ((.03, 1), (.03, 3.5), (.03, 11)))[..., None]
    face = (step(64, 46, x) * step(-112, -92, y) * step(50, 36, y) * step(-32, -8, z))[..., None]
    colour = colour * face + (1 + mottle * [.7, 1.1, 1.2]) * (1 - face)
    detail = detail * face + np.array([.5, .5, .6]) * (1 - face)
    # the flush of a cheek and an ear
    flush = np.exp(-((x - 44) / 17) ** 2 - ((y + 36) / 17) ** 2) * (z > -40) + .8 * (x > 60) * step(1.12, .90, np.hypot((z + 65 + .20 * (y + 27)) / 23, (y + 27) / 31))
    colour = colour * (1 - gaussian_filter(flush, 4)[..., None] * np.array([.02, .16, .16]) * who.get('flush', 1.))
    colour = colour.clip(.02, 3) * tone
    # the ground under the hair, in their own colour (as paint.py lays it)
    line = who.get('hairline', 56)
    lug = (x > 58) * step(1.12, .90, np.hypot((z + 65 + .20 * (y + 27)) / 23, (y + 27) / 31))
    low = np.interp(z, [-130, -95, -70], [-104, -84, -76])
    scalp = np.maximum(step(line + 6, line + 24, y + step(30, 70, x) * 22), step(-66, -92, z) * step(low, low + 22, y))
    scalp = gaussian_filter(scalp * (1 - lug), 3)[..., None]
    streak = gaussian_filter(rng.normal(size=(S, S)), (20, .8))
    colour = colour * (1 - scalp * .92) + np.array(who['root']) * (1 + .5 * (streak / streak.std()).clip(-1.5, 2))[..., None] * scalp * .92
    # the brows take the colour of the hair
    if who.get('brows'):
        c = colour @ LUM / (tone @ LUM)
        k = step(6, 11, y) * step(38, 30, y) * step(3, 8, x) * step(58, 50, x) * (z > -25) * step(.80, .50, c)
        k = gaussian_filter(k, 1.)[..., None]
        colour = colour * (1 - k) + np.array(who['brows']) * (.6 + .6 * (c / .4).clip(0, 1.5))[..., None] * k
    save(f'{work}/out/H-{name}-color.png', colour.clip(0, 1).astype(np.float32))
    save(f'{work}/out/H-{name}-detail.png', detail.clip(0, 1).astype(np.float32), raw=True)
    print(name, 'eyes', np.round(out['eyes'][0], 1), 'inside', round(inside.mean(), 3))


def main(spec, work, *only):
    people = json.load(open(spec))
    common = people.pop('all')
    for name, who in people.items():
        if only and name not in only:
            continue
        one(name, who, work)
        with open(f'{work}/{name}.json', 'w') as f:
            json.dump({**common, **who, 'name': name, 'colours': {**common['colours'], **who.get('colours', {})}, 'look': {**common['look'], **who.get('look', {})}, 'hair': who.get('hair')}, f)


if __name__ == '__main__':
    if len(sys.argv) == 2:  # what tone each of them is painted in
        for f in sorted(os.listdir(sys.argv[1])):
            if f.startswith('H-') and os.path.exists(f'{sys.argv[1]}/out/{f[:-4]}-color.png'):
                c = linear(np.asarray(Image.open(f'{sys.argv[1]}/out/{f[:-4]}-color.png').convert('RGB'), np.float32) / 255)
                print(f[2:-4], cheek(np.load(f'{sys.argv[1]}/{f}'), c).round(3).tolist())
    else:
        main(*sys.argv[1:])
