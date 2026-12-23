"""A full beard: its ground painted into the face map, and separate locks rooted on the skin above it. No plate between them.

In the person's file, "full beard": { "much": .85, "grey": 0, "many": 805, "long": [14, 33], "side": false }
  much  how dark the ground is at the jaw (it runs out to nothing on the cheek); grey  0 the colour of the roots, 1 of look.grey
  many, long  the locks: how many roots are tried, how long they are (mm); side  short ones up the sideburn as well
  up  how much nearer to the lip it begins on the chin (mm); back  how far behind the eyes the locks still grow (43; 70 is before the ear)
Lengths are millimetres from the middle of the eyes, as everywhere on a head."""
import numpy as np
from scipy.ndimage import gaussian_filter

import hair
from kit import joined

CHEEK = [0, 20, 34, 55, 72]


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cheek_line(x, lip, up=0):
    """how high the beard grows, that far from the middle"""
    return np.interp(np.abs(x), CHEEK, [lip - 12 + up, lip - 17 + up, lip - 4 + up * .3, -36, -17])


def ground(colour, pos, noise, lip, root, grey_at, ear=0., much=.85, grey=0., up=0, **_):
    """skin that darkens softly from the cheek down to the jaw, and up before the ear into the hair"""
    x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    unit = lambda s: (lambda g: g / g.std())(gaussian_filter(noise, s))
    patch, grain = unit(9), unit(.8)
    depth = cheek_line(x, lip, up) - y + 3.5 * patch
    low = np.interp(z, [-78, -60, -43, 0, 23], [-46, -58, -73, -102, -117])
    chin = step(-3, 17, depth) * step(-14, 5, y - low) * step(-74, -50, z) * (.42 + .58 * step(4, 32, depth))
    # the sideburn: its front edge comes forward again at the temple, behind it is the ear
    front = np.interp(y, [-62, -30, 0, 24, 48], [-34, -46, -50, -42, -18]) + 2.5 * patch
    behind = step(-84, -73, z) + step(20, 30, y)
    side = step(7, -11, z - front) * np.clip(behind, 0, 1) * step(-66, -44, y) * step(50, 58, x) * .92
    lip_ = .6 * step(30, 20, x) * step(lip + 4, lip + 8, y) * step(lip + 19, lip + 12, y) * (z > 0)
    ink = np.maximum.reduce([chin, side, lip_]) * much * (1 - .55 * grey)   # (skin shows through white hair)
    ink = ink * (1 - ear) * np.clip(.9 + .11 * grain, .5, 1.12)
    ink = gaussian_filter(ink.astype(np.float32), .7).clip(0, .96)[..., None]
    ink_at = np.asarray(root, np.float32) * (1 - grey * .6) + np.asarray(grey_at, np.float32) * grey * .6
    return colour * (1 - ink) + ink_at * ink


def locks(face, info, many=805, long=(14, 33), grey=(.43, .96), side=False, up=0, back=43, seed=51, **_):
    """separate locks, skin showing between the short ones on the cheek (Heroes made them for Fitch: quest.full_beard)"""
    rng = np.random.default_rng(seed)
    x, y, z = face.P.T
    cheek = cheek_line(x, info['seam'][1], up) + 38 * step(-43, -60, z) * (back > 43)   # (before the ear it runs up into the hair)
    skin = face.more['part'][:, 0] == 0
    mask = skin & (face.N[:, 2] > -.18 - .5 * (back > 43)) & (z > -back) & (y < cheek) & (y > np.interp(z, [-74, -43, 0, 23], [-46, -69, -98, -113]))
    burn = skin & (np.abs(x) > 56) & (z < -38) & (z > -74) & (y > -66) & (y < 40) & (z < np.interp(y, [-62, -30, 0, 24, 48], [-34, -46, -50, -42, -18]))
    parts = []

    def grow(mask, n, up):
        tris = face.T[mask[face.T].all(1)]
        a, b, c = face.P[tris].transpose(1, 0, 2)
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        for i in rng.choice(len(tris), n, p=area / area.sum()):
            tri, w = tris[i], rng.dirichlet([1, 1, 1])
            p, nrm = w @ face.P[tri], w @ face.N[tri]
            depth = 9 if up else w @ cheek[tri] - p[1]
            if depth < rng.uniform(0, 9):
                continue
            thick = 0 if up else step(0, 18, depth)
            m = 6 if long[1] > 20 else 4   # (a short one needs fewer points)
            u = np.linspace(0, 1, m)[:, None]
            size = np.clip(long[0] / 14, .5, 1)
            fall = np.array([-.29 * np.sign(p[0]), -1, .26 if not up else -.35]) * (rng.uniform(4, 7) if up else rng.uniform(*long) * (1 - .45 * step(-40, -58, p[2])))
            across = np.array([nrm[2], 0, -nrm[0]])
            lift = -.9 + (2 if up else 3 * size + thick * size * rng.uniform(4, 13)) * np.sin(u * 2.17)
            line = p + lift * nrm + u * fall + across * 1.35 * np.sin(u * 8 + rng.uniform(0, 6.28))
            width = (.55 + .52 * thick) * np.array([1.2, 4, 5, 4.8, 3, .55] if m == 6 else [1.6, 5, 4.4, .6])
            q = hair.strip(line, np.tile(nrm, (m, 1)), width, rng.integers(2, 6), rng.uniform(), rng.uniform(*grey), across=1)
            q.moves['jaw'] = np.tile(w @ face.moves['jaw'][tri], (len(q.P), 1))
            parts.append(q)
    grow(mask, many, False)
    if side:
        grow(burn, many // 5, True)
    return joined(parts)
