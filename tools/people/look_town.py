"""See an outfit on its body in seconds, without packing it or starting the game.

    WORK=work-folder python look_town.py amos [level]      writes work-folder/tmp/town-amos.png

Magenta is the back of a sheet: a hole, or cloth turned inside out. The neck is the fitted head's own, if there is one, so
a collar or scarf that is buried here is buried in the game.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

import head
import person
import wear
from body import body
from kit import Piece, joined
from mesh import raster, spread, turn
from wear import Tailor, hexa, made, take

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get('WORK', '')


def pic(p, deg, s, w, h, c):
    """a plainly lit view: turned by `deg`, `s` pixels to a metre, looking at `c`"""
    q, n = turn(p.P - np.array(c), deg), turn(p.N, deg)
    tri, b, _ = raster(np.stack([q[:, 0] * s + w / 2, h * .5 - q[:, 1] * s], 1), q[:, 2], p.T, w, h)
    back = np.cross(q[p.T[:, 1]] - q[p.T[:, 0]], q[p.T[:, 2]] - q[p.T[:, 0]])[:, 2] < 0
    nn = spread(n, p.T, tri, b)
    nn /= np.linalg.norm(nn, axis=2, keepdims=True) + 1e-9
    light = np.array([-.5, .5, .7]) / np.linalg.norm([-.5, .5, .7])
    lit = np.clip(nn @ light, 0, 1) * 1.1 + .25 + .12 * nn[..., 1]
    im, on = np.full((h, w, 3), .10), tri >= 0
    im[on] = (lit[..., None] * spread(p.more['color'][:, :3], p.T, tri, b))[on]
    im[on & back[np.maximum(tri, 0)]] = [.8, 0, .8]
    return (np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)


def main(name, level=0):
    who = json.load(open(f'{HERE}/{name}.json'))
    P, T, W, _ = body(f'{WORK}/mhr/a/lod{level + 2}.npz', f'{WORK}/mhr/a/rig.npz', {int(k): v for k, v in who['shape'].items()})
    t = Tailor(P, T, W)
    fitted, face = f'{WORK}/H-{name}.npz', None
    if os.path.exists(fitted):
        d = np.load(fitted)
        d = {k: d[k] for k in d.files}
        d['m_jaw'] = person.open_jaw(d)
        f, info = head.flesh('H', d)
        face = Piece(f.P * person.IRIS / abs(info['eyes'][0][0]) / 1000 + person.EYES, f.T, f.N)
        t.neck = take(face, (face.P[:, 1] < 1.60) & (np.hypot(face.P[:, 0], face.P[:, 2] + .01) < .085))
    else:
        t.neck = take(Piece(P, T, t.N), (P[:, 1] < 1.60) & (P[:, 1] > 1.44) & (np.hypot(P[:, 0], P[:, 2] + .01) < .085))
    t.neck_drum = wear.Drum(t.neck.P, t.neck.T, cz=-.01, low=1.45, high=1.62, H=60).ease(3)
    parts = person.outfit(t, who, level)
    print(name, len(parts), 'pieces', sum(len(p.T) for p in parts), 'triangles')
    skin = hexa(0xb0764f)
    own = made(P, T, t.N, np.zeros((len(P), 2)), skin, 'pores', .6, W)
    throat = (np.hypot(P[:, 0], P[:, 2] + .01) < .12) & (P[:, 1] > who.get('throat', 9)) & (P[:, 1] < 1.56) & (P[:, 2] > -.01)
    show = [take(own, throat | ((W[:, [6, 7, 9, 10]].sum(1) > .5) & (P[:, 1] < 1.0)) | ((P[:, 1] > 1.5) & (face is None)))]
    if face:
        k = face.P
        r = np.hypot(k[:, 0], k[:, 2] + .01)
        q = take(face, (k[:, 1] > 1.49) & (r < np.interp(k[:, 1], [1.5, 1.555, 1.58, 1.60], [.074, .074, .088, 1.])))
        show.append(made(q.P, q.T, q.N, np.zeros((len(q.P), 2)), skin, 'pores', .6, np.tile(wear.bone((4, 1)), (len(q.P), 1))))
    a = joined(show + [Piece(p.P, p.T, p.N, p.U, **{k: p.more[k] for k in ('color', 'stuff', 'W')}) for p in parts if 'color' in p.more])
    rows = [[pic(a, x, 430, 460, 860, (0, .92, 0)) for x in (0, 40, 90, 180)],
            [pic(a, x, 1300, 460, 860, c) for x, c in ((10, (0, 1.42, 0)), (60, (0, 1.42, 0)), (0, (0, .95, 0)), (180, (0, 1.42, 0)))]]
    Image.fromarray(np.concatenate([np.concatenate(r, 1) for r in rows], 0)).save(f'{WORK}/tmp/town-{name}.png')


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 0)
