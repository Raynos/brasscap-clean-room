"""what was packed, drawn without a browser: python seen.py <person> [bust|full]  -> tmp/seen-<person>.jpg
Real mesh, face map, hair cut-outs and resting face; light is a plain sun from the left and a sky. Not the game's shading."""
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

W = os.environ['WORK']
name, how = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'bust'
raw = open(f'{W}/out/{name}-h.bin', 'rb').read()
n = struct.unpack('<I', raw[:4])[0]
meta = json.loads(raw[4:4 + n])
data = raw[4 + n:]
KIND = dict(f32='<f4', i16='<i2', u16='<u2', u32='<u4', i8='i1', u8='u1')
TOP = dict(i16=32767, i8=127, u8=255, u16=65535)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def run(r):
    t = np.dtype(KIND[r['kind']])
    a = np.frombuffer(data, t, r['n'] * r['size'], r['at']).reshape(r['n'], r['size']).astype(float)
    return a * r['scale'] if 'scale' in r else a / TOP[r['kind']] if r.get('norm') else a


picture = lambda path: np.asarray(Image.open(path)).astype(float) / 255
skin = lin(picture(f'{W}/out/{name}-h-color-1024.png')[..., :3])
locks = picture(f'{W}/tmp/locks.png')
look = {k: np.array(v) for k, v in meta['look'].items() if isinstance(v, list)}


def read(img, uv):
    h, w = img.shape[:2]
    return img[np.clip((uv[:, 1] % 1.000001 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1.000001 * w).astype(int), 0, w - 1)]


P, N, T, tint, uvs, kinds, extra = [], [], [], [], [], [], []
at = 0
SPAN = dict(flesh=2, hair=8, wear=64)
for k, kind in enumerate(('flesh', 'hair', 'wear')):
    p = meta['pieces'].get(f'near.{kind}') or meta['pieces'].get(f'mid.{kind}')
    if not p:
        continue  # (a bare head)
    a = p['attributes']
    q = run(a['position'])[:, :3]
    for m, much in meta['rest'].items():
        if m in p.get('moves', {}):
            mv = p['moves'][m]
            q[run(mv['ids'])[:, 0].astype(int)] += run(mv['by'])[:, :3] * much
    P.append(q)
    N.append(run(a['normal'])[:, :3])
    T.append(run(p['index']).reshape(-1, 3).astype(int) + at)
    uvs.append(run(a['uv']) * SPAN[kind])
    tint.append(lin(run(a['color'])[:, :3]) if kind == 'wear' else np.ones((len(q), 3)))
    extra.append(run(a['color'])[:, 3:4] if kind == 'wear' else run(a['part']) if kind == 'flesh' else run(a['lock']))
    kinds.append(np.full(len(T[-1]), k))
    at += len(q)
extra = [np.pad(e[:, :4], ((0, 0), (0, 4 - min(4, e.shape[1])))) for e in extra]
P, N, T, uv, tint, kinds, extra = (np.concatenate(x) for x in (P, N, T, uvs, tint, kinds, extra))


def view(deg, s, wide, high, mid):
    r = np.radians(deg)
    R = np.array([[np.cos(r), 0, -np.sin(r)], [0, 1, 0], [np.sin(r), 0, np.cos(r)]])
    q, m = P @ R.T, N @ R.T
    xy = np.stack([wide / 2 + q[:, 0] * s, high / 2 - (q[:, 1] - mid) * s], 1)
    z = q[:, 2]
    pic, near = np.tile(np.array([.10, .10, .11]), (high * wide, 1)), np.full(high * wide, -1e9)
    c = xy[T]
    lo = np.maximum(np.floor(c.min(1)).astype(int), 0)
    hi = np.minimum(np.ceil(c.max(1)).astype(int), [wide - 1, high - 1])
    size = np.maximum(hi - lo + 1, 0)
    d = (c[:, 1, 0] - c[:, 0, 0]) * (c[:, 2, 1] - c[:, 0, 1]) - (c[:, 2, 0] - c[:, 0, 0]) * (c[:, 1, 1] - c[:, 0, 1])
    todo = np.nonzero((np.abs(d) > 1e-12) & (size.min(1) > 0))[0]
    area = size[todo].prod(1)
    sun = np.array([-.45, .5, .74]) / np.linalg.norm([-.45, .5, .74])
    for part in np.split(todo, np.nonzero(np.diff(np.cumsum(area) // 1_500_000))[0] + 1):
        k = size[part].prod(1)
        t = np.repeat(part, k)
        j = np.arange(len(t)) - np.repeat(np.cumsum(k) - k, k)
        x, y = lo[t, 0] + j % size[t, 0], lo[t, 1] + j // size[t, 0]
        g, X, Y = c[t], x + .5, y + .5
        u = ((g[:, 1, 0] - X) * (g[:, 2, 1] - Y) - (g[:, 2, 0] - X) * (g[:, 1, 1] - Y)) / d[t]
        v = ((g[:, 2, 0] - X) * (g[:, 0, 1] - Y) - (g[:, 0, 0] - X) * (g[:, 2, 1] - Y)) / d[t]
        b = np.stack([u, v, 1 - u - v], 1)
        ok = (b >= -1e-5).all(1)
        b, t, pix = b[ok], t[ok], (y * wide + x)[ok]
        far = (b * z[T[t]]).sum(1)
        ok = far > near[pix]
        b, t, pix, far = b[ok], t[ok], pix[ok], far[ok]
        w = lambda a: (a[T[t]] * b[..., None]).sum(1)
        U, what, ex = w(uv), kinds[t], w(extra)
        solid = ex[:, 0] * 0 + 1.
        is_hair = what == 1
        if is_hair.any():
            col = np.round(extra[T[t[is_hair], 0], 0] * 255)   # which column of the picture
            hu = np.stack([(col + U[is_hair, 0]) / 8, U[is_hair, 1]], 1)
            tex = read(locks, hu)
            solid[is_hair] = np.where(col > 7, 1, tex[:, 3] if tex.shape[1] > 3 else 1)
        ok = solid > .42
        b, t, pix, far, U, what, ex = (a[ok] for a in (b, t, pix, far, U, what, ex))
        o = np.argsort(-far, kind='stable')
        pix, first = np.unique(pix[o], return_index=True)
        o = o[first]
        b, t, far, U, what, ex = (a[o] for a in (b, t, far, U, what, ex))
        w = lambda a: (a[T[t]] * b[..., None]).sum(1)
        nn = w(m)
        nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
        nn[nn[:, 2] < 0] *= -1
        base = w(tint)
        f = what == 0
        base[f] = read(skin, U[f])
        inside = f & (np.round(extra[T[t, 0], 0] * 255) > 0)
        base[inside] *= .55
        hr = what == 1
        col = np.round(extra[T[t[hr], 0], 0] * 255)
        sh = read(locks, np.stack([(col + U[hr, 0]) / 8, U[hr, 1]], 1))[:, :1]
        own = look['hairRoot'] * (1 - np.clip(U[hr, 1:2], 0, 1)) + look['hairTip'] * np.clip(U[hr, 1:2], 0, 1)
        g_ = ex[hr, 3:4]
        base[hr] = (own * (1 - g_) + look['grey'] * g_) * (.55 + .8 * sh)
        idn = np.round(extra[T[t, 0], 0] * 255)
        ey = f & (idn > 0) & (idn < 3)
        ec = np.array(meta['eyes'])[(idn[ey] > 1).astype(int)]
        front = w(P)[ey] - ec
        off = np.arccos(np.clip(front[:, 2] / np.linalg.norm(front, axis=1), -1, 1))[:, None]
        base[ey] = np.where(off < .20, .01, np.where(off < .47, look['iris'], np.where(off < .53, look['ring'], [.62, .58, .54])))

        opened = np.where(f, ex[:, 1], np.where(hr, ex[:, 2], np.where(what == 2, ex[:, 0], 1)))[:, None]
        lit = np.clip(nn @ sun, 0, 1)[:, None] * 2.0 * np.clip(opened * 1.6 - .1, 0, 1) + (.55 + .25 * nn[:, 1:2]) * (.25 + .75 * opened)
        pic[pix], near[pix] = base * lit, far
    pic = pic.reshape(high // 2, 2, wide // 2, 2, 3).mean((1, 3))
    pic = pic / (1 + pic * .35)
    return (np.where(pic <= .0031308, pic * 12.92, 1.055 * np.clip(pic, 0, 1) ** (1 / 2.4) - .055) * 255).clip(0, 255).astype(np.uint8)


if how == 'bust':
    ims = [view(g, 3000, 1300, 1400, 1.655) for g in (0, 38, -90, 180)]
else:
    ims = [view(g, 1000, 900, 1960, .96) for g in (0, 40, 90, 180)]
out = f'{W}/tmp/seen-{name}{"" if how == "bust" else "-full"}.jpg'
ims = [np.concatenate(ims[:2], 1), np.concatenate(ims[2:], 1)] if how == 'bust' else [np.concatenate(ims, 1)]
Image.fromarray(np.concatenate(ims, 0)).save(out, quality=88)
print(out)
