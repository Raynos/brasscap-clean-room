"""The picture of hair that every person shares: eight columns of locks, roots at the top, tips at the bottom.

    python locks.py out.png

red: how bright this hair is; green: how deep it lies; blue: a number of its own; alpha: how much of it covers.
Columns 0-2 are full locks, 3-4 thinner ones, 5-6 loose wisps, 7 brow and lash hairs.
"""
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

W, H, K = 128, 1024, 2  # one column, drawn twice as large and brought down


def column(kind, seed):
    r = np.random.default_rng(seed)
    many, wide, tip, thick = [(150, .47, .30, 2.6), (140, .46, .42, 2.4), (130, .45, .5, 2.4), (62, .42, .6, 2.0), (44, .40, .7, 1.8), (13, .34, .8, 1.5), (7, .3, .8, 1.5), (0, 0, 0, 0)][kind]
    a = np.zeros((H * K, W * K, 4), np.float32)
    y = np.linspace(0, 1, 90)
    waves = [(r.uniform(.6, 2.2), r.uniform(0, 6.3), r.uniform(.01, .035)) for _ in range(3)]
    order = np.arange(many)
    for i in order:
        deep = i / max(many - 1, 1)  # the first drawn lie underneath
        at = r.uniform(-1, 1)
        x0 = .5 + wide * at * r.uniform(.85, 1)
        gather = .5 + wide * at * r.uniform(.25, .75)  # locks draw together towards the tip
        lean = r.normal(0, .035)
        x = x0 + (gather - x0) * y ** 1.6 + lean * np.sin(y * np.pi * r.uniform(.7, 1.6)) + sum(p * np.sin(f * y * 6.28 + q + at * .5) for f, q, p in waves) * y
        end = 1 - tip * r.uniform(0, 1) ** 1.6 * (.35 + .65 * abs(at))
        start = r.uniform(0, .02) if kind < 5 else 0
        bright = np.clip((.30 + .62 * deep) * r.uniform(.72, 1.18), .06, 1)
        own = r.uniform(.05, 1)
        im = Image.new('L', (W * K, H * K))
        d = ImageDraw.Draw(im)
        for j in range(len(y) - 1):
            if y[j] < start or y[j] > end:
                continue
            t = thick * K * .62 * min(1, (end - y[j]) / .22 + .25)
            d.line([(x[j] * W * K, y[j] * H * K), (x[j + 1] * W * K, y[j + 1] * H * K)], fill=255, width=max(1, round(t)))
        m = np.asarray(im, np.float32)[..., None] / 255
        a = a * (1 - m) + m * np.array([bright, .25 + .75 * deep, own, 1], np.float32)
    if kind == 7:  # one hair, thick at the root, and a clump of three beside it
        yy, xx = np.mgrid[0:H * K, 0:W * K] / np.array([H * K, W * K]).reshape(2, 1, 1)
        half = .42 * (1 - yy) ** .8
        m = (np.abs(xx - .5) < half).astype(np.float32)
        a = np.stack([.5 + 0 * m, .9 + 0 * m, .5 + 0 * m, m], -1).astype(np.float32)
    # colour runs on under the cut edges, or they would shine dark
    al = a[..., 3:]
    fill, left = a[..., :3] * al, al.copy()
    for s in (2, 6, 18):
        fill += np.stack([gaussian_filter(a[..., c] * al[..., 0], (s * 2, s)) for c in range(3)], -1) * (left < .5)
        left = np.maximum(left, gaussian_filter(al[..., 0], (s * 2, s))[..., None])
    rgb = np.where(al > .5, a[..., :3], np.clip(fill / left.clip(.02), 0, 1))
    a = np.concatenate([rgb, al], -1)
    return a.reshape(H, K, W, K, 4).mean((1, 3))


if __name__ == '__main__':
    out = np.concatenate([column(k, 40 + k) for k in range(8)], 1)
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(sys.argv[1])
