"""Hair as strips that follow the way it is combed. Millimetres about the middle of the eyes.

Each lock is a path of directions over the skull (from a point in its middle), lifted off the skin; a strip runs along it
and shows one column of locks.png. Hair that lies under a hat is not made.
"""
import numpy as np

from kit import Piece, grid, joined
from mesh import normals, raster

C = np.array([0, 12., -84])  # the middle of the skull


class Skull:
    """how far the skin lies from the middle of the skull, in every direction"""
    W, H = 360, 180

    def __init__(self, P, T):
        q = P - C
        # only the skin that looks outward, and no ears: they stand away from the skull
        r = np.linalg.norm(q, axis=1)
        az, el = np.arctan2(q[:, 0], q[:, 2]), np.arcsin(q[:, 1] / r)
        lug = (np.abs(P[:, 0]) > 66) & (P[:, 1] > -62) & (P[:, 1] < 18) & (P[:, 2] < -40) & (P[:, 2] > -112)
        t = T[~lug[T].any(1)]
        t = t[np.ptp(az[t], axis=1) < 2]
        t = t[(np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]) * q[t].mean(1)).sum(1) > 0]
        xy = np.stack([(az / np.pi + 1) * self.W / 2, (el / np.pi + .5) * self.H], 1)
        tri, b, z = raster(xy, r, t, self.W, self.H)
        m = tri >= 0
        from scipy.ndimage import distance_transform_edt, gaussian_filter
        i = distance_transform_edt(~m, return_distances=False, return_indices=True)
        z = np.where(m, z, 0)[i[0], i[1]]
        self.r = np.maximum(gaussian_filter(z, 2, mode=('nearest', 'wrap')), z * .985)

    def __call__(self, d):
        d = d / np.linalg.norm(d, axis=-1, keepdims=True)
        x = (np.arctan2(d[..., 0], d[..., 2]) / np.pi + 1) * self.W / 2 - .5
        y = np.clip((np.arcsin(np.clip(d[..., 1], -1, 1)) / np.pi + .5) * self.H - .5, 0, self.H - 1.01)
        i, j = np.floor(x).astype(int), y.astype(int)
        u, v = x - i, y - j
        a, b = i % self.W, (i + 1) % self.W
        k = self.r
        return (k[j, a] * (1 - u) + k[j, b] * u) * (1 - v) + (k[j + 1, a] * (1 - u) + k[j + 1, b] * u) * v


def way(az, el):
    a, e = np.radians(az), np.radians(el)
    return np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1)


def curve(points, n):
    """a smooth line through points, evenly walked"""
    p = np.asarray(points, float)
    p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]
        a, b, c, d = p[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    q = np.concatenate(out + [p[-2:-1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, s[-1], n), s, q[:, k]) for k in range(q.shape[1])], 1)


def strip(line, out, width, column, own, grey, twist=0., bend=.18, across=2, v0=0., v1=1.):
    """a strip along `line`, `out` the way its face looks at each point"""
    n = len(line)
    t = np.gradient(line, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    o = out - (out * t).sum(1, keepdims=True) * t
    o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9
    s = np.cross(o, t)
    tw = np.linspace(0, twist, n)[:, None]
    s, o = s * np.cos(tw) + o * np.sin(tw), o * np.cos(tw) - s * np.sin(tw)
    w = np.broadcast_to(width, n)
    P, N, U = [], [], []
    for k in range(across + 1):
        h = k / across * 2 - 1
        P.append(line + s * (w * .5 * h)[:, None] - o * (w * bend * h * h)[:, None])
        N.append(o + s * h * .55)
        U.append(np.stack([np.full(n, k / across), np.linspace(v0, v1, n)], 1))
    m = across + 1
    P, N, U = (np.stack(a, 1).reshape(-1, a[0].shape[1]) for a in (P, N, U))
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    i, j = np.meshgrid(np.arange(across), np.arange(n - 1))
    q = (j * m + i).ravel()
    T = np.concatenate([np.stack([q, q + m, q + 1], 1), np.stack([q + 1, q + m, q + m + 1], 1)])
    if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * N[T].mean(1)).sum() < 0:
        T = T[:, ::-1]
    return Piece(P, T, N, U, lock=np.tile([column / 255, own, 1, grey], (len(P), 1)), along=np.repeat(t, m, 0))


def wedge(line, out, width, own, grey, high=.45):
    """a solid lock cut in planes: a ridge along the middle, for the head of clean planes"""
    n = len(line)
    t = np.gradient(line, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    o = out - (out * t).sum(1, keepdims=True) * t
    o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9
    s = np.cross(o, t)
    w = np.broadcast_to(width, n)[:, None]
    rows = [line - s * w * .5 - o * w * .12, line - s * w * .12 + o * w * high * .8, line + s * w * .22 + o * w * high * .62, line + s * w * .5 - o * w * .12]
    P = np.stack(rows, 1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(3), np.arange(n - 1))
    q = (j * 4 + i).ravel()
    T = np.concatenate([np.stack([q, q + 4, q + 1], 1), np.stack([q + 1, q + 4, q + 5], 1)])
    if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * np.repeat(o, 4, 0)[T].mean(1)).sum() < 0:
        T = T[:, ::-1]
    planes = np.tile(j.ravel() * 3 + i.ravel(), 2)
    p = Piece(P, T, None, None, lock=np.tile([8 / 255, own, 1, grey], (len(P), 1)), along=np.repeat(t, 4, 0))
    return p.flat(planes)


def shell(f, lift=11.):
    """the body of the hair: the painted scalp itself, raised off the skull, thin at its edge and full above the ears. `f`: the flesh"""
    P = f.P
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    front = np.interp(y, [-44, -10, 0, 25, 40, 52, 60, 75], [-46, -43, -39, -27, -8, 14, 30, 90]) - z
    low = y - np.interp(z, [-150, -122, -106, -96, -60, -52, -44], [-80, -76, -58, 5, 5, -38, -44])
    d = np.minimum(front, low)
    ok = (d > -1) & (np.round(f.more['part'][:, 0] * 255) == 0) & (y < 75)
    t = f.T[ok[f.T].all(1)]
    used, t = np.unique(t, return_inverse=True)
    t = t.reshape(-1, 3)
    q, k = P[used], np.clip(d[used] / 17, 0, 1)
    out = q - C
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    # long soft waves, running back and a little down
    run = -q[:, 2] * .09 + q[:, 1] * .02
    wave = np.sin(q[:, 1] * .30 + 1.6 * np.sin(run) + .4) * 1.5 + np.sin(q[:, 1] * .62 + 2.2 * np.sin(run * .8 + 1)) * .7
    up = (k * (2 - k)) ** .8
    A = q + out * (.25 + up * lift + wave * k)[:, None]
    p = Piece(A, t, normals(A, t), f.U[used], {n: v[used] * (1 - up)[:, None] for n, v in f.moves.items()}, **{n: v[used].copy() for n, v in f.more.items()})
    p.more['part'][:, 3] = np.clip(k * 3, 0, 1)
    p.turns = {n: v[used] * 0 for n, v in f.turns.items()}
    return p


def curling(skull, hat, seed=5, many=120, grey=1., curl=1., low=(-30, -46), start=74, full=1., whiskers=0, planes=False):
    """hair that falls in loose curls from under a hat, over the ears and down to the nape; and side-whiskers, if asked for.
    `low`: where the ends lie before the ear and at the back, in degrees; `start`: how far round from the face it begins"""
    r = np.random.default_rng(seed)
    out = []

    def add(line, d, w, column, g, across=2):
        keep = line[:, 1] < hat(line) - 1
        if keep.sum() < 3:
            return
        k = np.arange(np.nonzero(keep)[0][0], len(line))
        v = k / (len(line) - 1)
        out.append(strip(line[k], d[k], w[k], column, r.uniform(), float(np.clip(g, .03, .95)) * grey, across=across, v0=v[0] * .9 + .02, v1=.96))
    for side in (1, -1):
        for i in range(many // 2):
            layer = i % 3
            a = start + (181 - start) * ((i + r.uniform()) / (many // 2)) ** .95
            e1 = np.interp(a, [start, 110, 180], [low[0], low[1] + 4, low[1]]) + r.normal(0, 5) + layer * 7
            n = 13
            s = np.linspace(0, 1, n)
            az = a + (r.normal(4, 7)) * s
            el = np.interp(s, [0, .3, 1], [36, 24, e1])
            d = way(az * side, el)
            f, p = r.uniform(5.5, 9) * curl ** .5, r.uniform(0, 6.3)
            swing = (4.2 * curl * (.25 + s))[:, None]
            across_ = way(az * side + 90 * side, 0 * el)
            base = C + d * skull(d)[:, None]
            # close under the hat, full below it; and past the widest of the skull it hangs, for the neck goes in and hair does not
            under = np.clip((np.minimum(hat(base), 60) - base[:, 1]) / 34, 0, 1)
            lift = full * (1.5 + under * (2 + 4.5 * layer + 9 * np.sin(np.pi * np.clip(s * .9, 0, 1)) + 6 * s ** 3))
            line = base + d * lift[:, None]
            k = int(np.argmax(line[:, 1] < -26)) if (line[:, 1] < -26).any() else n
            if k < n:
                fall = np.linalg.norm(np.diff(way(az * side, np.interp(s, [0, .3, 1], [36, 24, e1])), axis=0), axis=1)[k - 1:].cumsum() * 88
                line[k:] = line[k - 1] + np.stack([side * .10 * fall, -fall, 0 * fall], 1)[:n - k]
            line = line + d * (2.6 * curl * np.cos(s * f + p) * s)[:, None] + across_ * swing * np.sin(s * f + p)[:, None]
            # it stands clear of the ear it passes over
            line[:, 0] += side * 9 * np.clip(1 - np.hypot(line[:, 1] + 16, line[:, 2] + 76) / 42, 0, 1) ** .7
            line[:, 1] += 5 * curl * s ** 4
            # (a close layer of broad locks, and finer ones over it)
            add(line, d, r.uniform(*((15, 22), (9, 15), (6, 11))[layer]) * np.interp(s, [0, .15, .7, 1], [.8, 1, .9, .45]), r.choice(((1, 2), (2, 3, 4), (3, 4, 5, 6))[layer]), r.normal(.55, .13) + .12 * (a < 100), across=2 if layer == 0 else 1)
        for i in range(whiskers // 2):
            # from before the ear, down the cheek to the corner of the jaw, combed down and out
            t = r.uniform() ** .8
            y = 18 - 92 * t + r.normal(0, 3)
            z = np.interp(t, [0, .4, 1], [-50, -42, -33]) + r.uniform(-14, 13) * (.4 + .6 * t)
            q = np.array([side * 60., y, z]) - C
            x0 = q / np.linalg.norm(q)
            root = C + x0 * (skull(x0) - .5)
            n = 9
            s = np.linspace(0, 1, n)[:, None]
            L = r.uniform(20, 40) * (1 - .2 * t)
            f, p = r.uniform(6, 10), r.uniform(0, 6.3)
            down = np.array([side * r.uniform(.05, .55), -1, r.uniform(-.55, .40)])
            line = root + x0 * (8 * np.sin(s * np.pi * .62) + 3 * (i % 3)) + down * L * s + np.array([0, 0, 1.]) * 3.2 * curl * np.sin(s * f + p) * s + x0 * 2.6 * curl * np.cos(s * f + p) * s
            add(line, np.tile(x0, (n, 1)), r.uniform(5, 11) * np.interp(s[:, 0], [0, .3, 1], [.8, 1, .5]), r.choice((3, 4, 5, 6)), r.uniform(.55, .95), across=1)
    return joined(out)


def tangle(skull, hat, seed=5, many=470, grey=1., full=1., high=46., band=None, planes=False, coil=1., behind=72):
    """a high tangle of short black coils over a head-scarf, and what the scarf lets out below it. `band(az)`: the middle of
    the scarf and half its width; `high`: how far the hair stands off the crown, millimetres"""
    r = np.random.default_rng(seed)
    out = []

    def stand(az, el):
        """how deep the hair is over a place of the skull"""
        d = way(az, el)
        y = (C + d * float(skull(d)))[1]
        mid, half = band(az)
        a = abs((az + 180) % 360 - 180)
        up = np.clip((y - mid - half * .55) / 26, 0, 1) ** .6
        down = np.clip((mid - half * .6 - y) / 12, 0, 1) * (a > behind) * np.clip((y + 74) / 16, 0, 1)  # (to the nape, and no lower)
        return y - mid, full * max(up * high * (.72 + .28 * np.clip((y - mid) / 60, 0, 1)), down * 13)
    # a dark cushion of it first, so that no skull shows between the coils
    n, k = 40, 13
    lump = lambda a, e: 1 + .16 * np.sin(np.radians(a) * 9 + 2.1 * np.sin(e * .09)) + .14 * np.sin(e * .27 + np.radians(a) * 5)

    def cushion(u, v):
        az, el = u * 360 - 180, -30 + 120 * v
        dy, deep = stand(az, el)
        d = way(az, el)
        return C + d * (min(float(skull(d)), 112.) + (deep * .66 * lump(az, el) if deep > 1 else -3.))
    P, T, N, U = grid(n, k, cushion)
    if (N * (P - C)).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6
    d = P - C
    along = np.cross(np.tile([0, 1., 0], (len(P), 1)), d)
    along /= np.linalg.norm(along, axis=1, keepdims=True) + 1e-6
    hairy = np.linalg.norm(d, axis=1) - skull(d) > 1
    T = T[ok]
    out.append(Piece(P, T[hairy[T].any(1)], N, U * [6, 3], lock=np.tile([8 / 255, .3, .45, .04], (len(P), 1)), along=along))
    made_, tries = 0, 0
    while made_ < many and tries < many * 20:
        tries += 1
        az, el = r.uniform(-180, 180), np.degrees(np.arcsin(r.uniform(-.55, 1)))
        dy, deep = stand(az, el)
        if deep < 5 or (dy < 0 and r.uniform() < .35) or (coil < .8 and abs(az) > 100 and r.uniform() < .55):
            continue
        made_ += 1
        above = dy > 0
        d = way(az, el)
        # a coil: it leaves the cushion outward, and winds a turn or two about its own line
        e1 = np.cross(d, r.normal(size=3))
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(d, e1)
        # (most lie along the cushion and hide it; one in three stands up off it)
        up_ = 1. if made_ % 3 == 0 else .35
        lean = up_ * d + e1 * r.uniform(-.8, .8) + e2 * r.uniform(-.8, .8) + np.array([0, .15 if above else -.4, 0])
        lean /= np.linalg.norm(lean)
        b1 = np.cross(lean, r.normal(size=3))
        b1 /= np.linalg.norm(b1)
        b2 = np.cross(lean, b1)
        n = 10 if coil > .8 else 7
        s = np.linspace(0, 1, n)
        th = r.uniform(0, 6.3) + s * r.uniform(6, 9.5) * (1 if coil > .8 else .75) * r.choice((-1, 1))
        R = coil * r.uniform(6, 10.5) * (1 if above else .6) * np.interp(s, [0, .25, 1], [.6, 1, .75])
        L = coil * r.uniform(14, 30) * (1 if above else .5)
        root = C + d * (min(float(skull(d)), 112.) + deep * r.uniform(.66, .84))
        round_ = b1 * np.cos(th)[:, None] + b2 * np.sin(th)[:, None]
        line = root + lean * (L * s)[:, None] + round_ * R[:, None]
        out.append(strip(line, round_ + .2 * lean, coil ** .5 * r.uniform(7, 12) * (1 if above else .7) * np.interp(s, [0, .3, .8, 1], [.8, 1, .9, .4]), r.choice((3, 4, 5, 6)), r.uniform(), float(np.clip(r.beta(1.2, 3.5), .02, .8)) * grey, across=1, bend=.1, v0=.1, v1=.96))
    return joined(out)


def tied_back(skull, hat, seed=5, planes=False, size=1., bun=True, loose=8, grey=1., curl=1., near=0., full=1., shell=False, flare=0., light=False):
    """hair swept back over the ears into a low bun: how Sheriff Larkin wears it. `hat(P)` is the height of the hat's edge over a place"""
    r = np.random.default_rng(seed)
    out, greys = [], grey
    knot, bun = bun, np.array([0, -66., -170.])

    def lay(az, el, lift, width, column, grey, n=15, wave=3.4, twist=0., end=1.):
        side = np.sign(az) or 1
        a = abs(az)
        # over the ear and down the back of the skull to the knot
        via = [(a, el), (a + (118 - a) * .5, el * .66 + 4 + r.normal(0, 2)), (max(a + 14, 122 + r.normal(0, 4)), el * .36 - 12 + r.normal(0, 3)), (154 + r.normal(0, 4), -29 + el * .20 + r.normal(0, 3)), (173 + r.normal(0, 3), -41 + el * .10)]
        q = curve([[x, y] for x, y in via], n if end == 1 else n + 5)[:n]
        d = way(q[:, 0] * side, q[:, 1])
        s = np.linspace(0, 1, n)
        up = lift * (np.sin(np.pi * np.clip(s * 1.15 + .04, 0, 1)) ** .6 * .75 + .25) + 1.2
        phase = r.uniform(0, 6.3)
        tilt = np.cross(d, np.gradient(d, axis=0))
        tilt = np.stack([np.convolve(np.pad(tilt[:, k], 3, 'edge'), np.ones(7) / 7, 'valid') for k in range(3)], 1)
        tilt /= np.linalg.norm(tilt, axis=1, keepdims=True) + 1e-9
        line = C + d * (skull(d) + up + .5 * wave * np.sin(s * 8 + a * .05 + .6))[:, None] + tilt * (wave * np.sin(s * 9 + a * .06 + phase * .18) * np.clip(s * 4, 0, 1))[:, None]
        # it stands clear of the ear it passes over
        near = np.clip(1 - np.hypot(line[:, 1] - 2, (line[:, 2] + 78)) / 26, 0, 1)
        line[:, 0] += side * near * 6
        w = width * np.interp(s, [0, .12, .6, 1], [.75, 1, .95, .55])
        return line, d, w, column, grey

    def add(line, d, w, column, grey, twist=0., across=2, bend=.18):
        keep = line[:, 1] < hat(line) + 9
        if keep.sum() < 3:
            return
        k = np.nonzero(keep)[0]
        k = np.arange(max(k[0] - 1, 0), k[-1] + 1)
        own = r.uniform()
        if planes:
            out.append(wedge(line[k], d[k], w[k], own, grey))
        else:
            v = k / (len(line) - 1)
            out.append(strip(line[k], d[k], w[k], column, own, grey * greys, twist, bend=bend, across=across, v0=v[0] * .9 + .02, v1=v[-1] * .9 + .02))
    if planes:
        for side in (1, -1):
            for az, el, lift, w, g in ((47, 16, 5, 25, .55), (52, 0, 4, 21, .3), (60, 26, 8, 28, .2), (72, 12, 6, 28, .1), (84, 26, 7, 30, .5), (100, 14, 7, 30, .08), (116, 24, 6, 32, .2), (134, 12, 6, 32, .06), (150, 22, 5, 32, .12), (166, 8, 5, 30, .05)):
                add(*lay(az * side, el, lift, w, 8, g, n=6, wave=1.5))
    else:
        for side in (1, -1):
            # a close layer first, then fuller locks over it, then the fine ones at the edge of the face
            for layer, (many, lift, width, cols) in enumerate(((22, 3.5, 27, (0, 1, 2)), (19, 8.0, 24, (0, 1, 2)), (16, 12., 19, (1, 2, 3)), (12, 14.5, 13, (3, 4)))):
                if shell:  # the painted shell is the body of it: only the fine locks lie on top
                    many, lift = (0, 12, 14, 15)[layer], lift + 1.5
                for i in range(many):
                    a = 45 + (178 - 45) * ((i + r.uniform(.1, .9)) / many) ** 1.1
                    el = np.interp(a, [45, 60, 90, 178], [17, 27, 26, 20]) + r.normal(0, 2.4) - layer * 1.5
                    g = float(np.clip(r.beta(1.1, 3.2) * (1.35 if a < 95 else .8), .03, .85))
                    flat = dict(across=1, bend=.04) if light and layer == 0 else {}  # (the layer that lies under the others)
                    add(*lay(a * side, el, lift * full + r.normal(0, .7), width * r.uniform(.8, 1.2), r.choice(cols), g), **flat)
            # from the temple, before the ear, back over it
            for i in range(15):
                e = np.linspace(20, -13, 15)[i] + r.normal(0, 1)
                a = np.interp(e, [-13, 0, 20], [64, 54, 45]) - near + r.normal(0, 1.3)
                g = float(np.clip(r.beta(1.3, 2.2), .05, .9))
                add(*lay(a * side, e, (2.5 + i % 3 * 3.0) * full, r.uniform(10, 17), r.choice((1, 2, 3, 3, 4)), g, wave=1.6))
            # the nape's own hair is drawn up and back into the knot
            for i in range(16 if shell else 0):
                a = np.linspace(92, 172, 16)[i] + r.normal(0, 2)
                e = np.interp(a, [92, 110, 135, 172], [-14, -26, -36, -40]) + r.normal(0, 2) + (i % 2) * 9
                q = curve([[a, e], [a + (172 - a) * .45, e * .85 - 4], [172, -39 + r.normal(0, 3)]], 11)
                d = way(q[:, 0] * side, q[:, 1])
                s = np.linspace(0, 1, 11)
                line = C + d * (skull(d) + 2.5 + 7 * np.sin(np.pi * np.clip(s * .8 + .1, 0, 1)) + (i % 2) * 2)[:, None]
                add(line, d, r.uniform(17, 25) * np.interp(s, [0, .2, 1], [.8, 1, .6]), r.choice((0, 1, 2)), float(np.clip(r.beta(1.1, 4), .03, .6)))
            # what has worked loose hangs by the cheek
            for i in range(loose):
                x0 = way(np.array([r.uniform(46 - near, 66 + (loose > 8) * 24)]), np.array([r.uniform(30, 42)]))[0] * [side, 1, 1]
                top = C + x0 * (skull(x0) + 5. * full)
                L = r.uniform(118, 172 + 10 * (loose > 8))
                s = np.linspace(0, 1, 11)
                f, p = r.uniform(4, 6.5), r.uniform(0, 6.3)
                line = top + np.stack([side * (flare * (.4 + r.uniform()) * np.sin(s * 1.9) + 9 * np.sin(s * 2.0) + 2.4 * curl * (np.sin(s * f * curl ** .5 + p) - np.sin(p)) * s), -L * s ** 1.15, -6 * s + 4.5 * curl * (np.sin(s * f * curl ** .5 * .8 + p + 1) - np.sin(p + 1)) * s - 9 * s * s], 1)
                out_ = np.tile([side * .8, 0, .6], (11, 1))
                own = strip(line, out_, r.uniform(5, 9) * (1.9 if loose > 20 and i % 3 else 1), r.choice((3, 4, 5) if loose > 20 and i % 3 else (5, 6)), r.uniform(), float(r.uniform(.1, .7)) * grey, across=1, bend=0)
                out.append(own)
    if not knot:
        return joined(out)
    # the knot: a ball of hair, and locks wound round it
    def knob(u, v):
        a, b = u * 2 * np.pi, v * np.pi
        k = 1 + .05 * np.sin(3 * a + 4 * b)
        return bun + np.array([33 * np.sin(b) * np.cos(a) * k, 27 * np.cos(b) * k, 23 * np.sin(b) * np.sin(a) * k])
    P, T, N, U = grid(8 if planes else 14, 5 if planes else 8, knob)
    if (N * (P - bun)).sum() < 0:
        T, N = T[:, ::-1], -N
    d = P - bun
    around = np.cross(np.tile([0, 0, 1.], (len(P), 1)), d)
    around /= np.linalg.norm(around, axis=1, keepdims=True) + 1e-6
    ball = Piece(P, T, N, U[:, ::-1], lock=np.tile([8 / 255, .3, .7, .12], (len(P), 1)), along=around)
    out.append(ball.flat(np.arange(len(T)) % (len(T) // 2)) if planes else ball)
    if not planes:
        for i in range(40):
            tilt, start, turn = r.normal(0, .5), r.uniform(0, 6.3), r.uniform(1.8, 3.2)
            s = np.linspace(0, 1, 12)
            a = start + s * turn
            swirl = np.interp(s, [0, 1], [r.uniform(.6, 1.02), r.uniform(.2, .98)])
            u = np.stack([np.cos(a) * swirl, np.sin(a) * swirl, -np.sqrt(np.clip(1.04 - swirl ** 2, 0, 1)) + tilt * .3 * np.cos(a)], 1)
            u /= np.linalg.norm(u, axis=1, keepdims=True)
            line = bun + u * [36, 30, 26] * (1 + r.uniform(-.02, .10) * np.sin(s * np.pi)[:, None])
            out.append(strip(line, u, r.uniform(10, 17), r.choice((0, 1, 2, 3)), r.uniform(), float(np.clip(r.beta(1, 4), .03, .7)), across=2, v0=.05, v1=.9))
        for i in range(7):  # ends that will not stay in
            a = r.uniform(0, 6.3)
            u = np.array([np.cos(a), np.sin(a) * .9, -.5])
            s = np.linspace(0, 1, 7)[:, None]
            line = bun + u * [33, 28, 24] + (u * [1, .7, 1] * 26 * s + np.array([0, -26, -4]) * s ** 2)
            out.append(strip(line, np.tile([0, .4, -1.], (7, 1)), r.uniform(5, 8), r.choice((5, 6)), r.uniform(), .3, across=1, bend=0))
        for side in (1, -1):  # short hairs of the nape and before the ear
            for i in range(5):
                a, e = (side * r.uniform(140, 178), r.uniform(-32, -24)) if i < 3 else (side * r.uniform(70, 78), r.uniform(-22, -8))
                x0 = way(np.array([a]), np.array([e]))[0]
                s = np.linspace(0, 1, 6)[:, None]
                top = C + x0 * (skull(x0) + 1.)
                line = top + np.array([side * 2., -r.uniform(18, 34), -5]) * s + x0 * 4 * s ** 2
                out.append(strip(line, np.tile(x0, (6, 1)), r.uniform(7, 13), r.choice((5, 6)), r.uniform(), .08, across=1, bend=0))
    return joined(out)


def knot_of(at, r, size=(33, 27, 23), many=40, ends=7, grey=.7):
    """hair wound into a knot at `at`: a ball of it, locks laid round, and ends that will not stay in"""
    at, size = np.asarray(at, float), np.asarray(size, float)

    def knob(u, v):
        a, b = u * 2 * np.pi, v * np.pi
        k = 1 + .05 * np.sin(3 * a + 4 * b)
        return at + size * [np.sin(b) * np.cos(a) * k, np.cos(b) * k, np.sin(b) * np.sin(a) * k]
    P, T, N, U = grid(14, 8, knob)
    if (N * (P - at)).sum() < 0:
        T, N = T[:, ::-1], -N
    around = np.cross(np.tile([0, 0, 1.], (len(P), 1)), P - at)
    around /= np.linalg.norm(around, axis=1, keepdims=True) + 1e-6
    out = [Piece(P, T, N, U[:, ::-1], lock=np.tile([8 / 255, .3, .7, .12], (len(P), 1)), along=around)]
    for i in range(many):
        tilt, start, turn = r.normal(0, .5), r.uniform(0, 6.3), r.uniform(1.8, 3.2)
        s = np.linspace(0, 1, 12)
        a = start + s * turn
        swirl = np.interp(s, [0, 1], [r.uniform(.6, 1.02), r.uniform(.2, .98)])
        u = np.stack([np.cos(a) * swirl, np.sin(a) * swirl, -np.sqrt(np.clip(1.04 - swirl ** 2, 0, 1)) + tilt * .3 * np.cos(a)], 1)
        u /= np.linalg.norm(u, axis=1, keepdims=True)
        line = at + u * (size + 3) * (1 + r.uniform(-.02, .12) * np.sin(s * np.pi)[:, None])
        out.append(strip(line, u, r.uniform(10, 17), r.choice((0, 1, 2, 3)), r.uniform(), float(np.clip(r.beta(1, 4), .03, .7)) * grey, across=2, v0=.05, v1=.9))
    for i in range(ends):
        a = r.uniform(0, 6.3)
        u = np.array([np.cos(a), np.sin(a) * .9, -.5])
        s = np.linspace(0, 1, 7)[:, None]
        line = at + u * size + (u * [1, .7, 1] * 26 * s + np.array([0, -26, -4]) * s ** 2)
        out.append(strip(line, np.tile([0, .4, -1.], (7, 1)), r.uniform(5, 8), r.choice((5, 6)), r.uniform(), .3, across=1, bend=0))
    return out


def short(skull, hat, seed=5, planes=False, high=9., many=230, long=(34, 56), part=22., grey=.2, curl=1., brow=0., thin=0., side=0.):
    """a man's hair, cut short and worn without a hat: a close ground of it, and short locks from a parting (`part`, degrees from the
    middle, + to their left) down to both sides, back over the crown and forward at the brow. `high`: how full it stands, mm;
    `brow`: how far the hairline has gone back, degrees; `thin`: 0 to 1, how bare the crown is; `side`: how far it comes down before the ear"""
    r = np.random.default_rng(seed)
    line_ = lambda a: np.interp(np.abs(a), [0, 20, 38, 52, 62, 72, 84, 98, 112, 140, 180], [32 + brow, 32.5 + brow, 28 + brow * .8, 15, 1 - side, -3 - side, 4, 2, -16, -33, -38]) + 1.6 * np.sin(np.asarray(a, float) * .23 + seed)

    def full(d):
        az, el = np.degrees(np.arctan2(d[..., 0], d[..., 2])), np.degrees(np.arcsin(np.clip(d[..., 1], -1, 1)))
        k = np.clip((el - line_(az)) / 26, 0, 1)
        top = np.clip((el - 15) / 40, 0, 1)
        return (k * (2 - k)) ** .8 * high * (.42 + .58 * top)

    def ground(u, v):
        az = u * 360 - 180
        lo = float(line_(az)) - 1
        d = way(az, lo + (90 - lo) * v)
        return C + d * (float(skull(d)) - .9 + (float(full(d)) * .62 + .7 if v > 0 else 0))
    P, T, N, U = grid(48, 12, ground)
    if (N * (P - C)).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6
    n = P - C
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    down = np.array([0, -1., -.5]) - n * (n @ np.array([0, -1., -.5]))[:, None]
    out = [Piece(P, T[ok], N, U[:, ::-1] * [9, 1], lock=np.tile([8 / 255, .4, .55, .12 * grey], (len(P), 1)), along=down / (np.linalg.norm(down, axis=1, keepdims=True) + 1e-6))]
    p0 = np.radians(part)
    for i in range(many):
        # roots spread evenly over the head (a sunflower's way), the ones low down first, so that the upper lie over them
        h = 1 - 1.42 * (many - i - .5) / many
        a = np.degrees((i * 2.39996) % (2 * np.pi)) - 180
        el = np.degrees(np.arcsin(np.clip(h, -1, 1)))
        if el < line_(a) + 1 or r.uniform() < thin * np.clip((el - 40) / 20, 0, 1):
            continue
        d0 = way(a, el)
        x = np.arctan2(d0[0], max(d0[1], .05)) - p0   # which side of the parting it is
        g = 1 if x > 0 else -1
        top = np.clip((el - 25) / 35, 0, 1)
        front = np.clip((d0[2] - .1) / .5, 0, 1)
        way_ = np.array([g * (1 + .5 * top), -.75 + .3 * front, -.75 + .35 * front]) * [1, 1, 1] + r.normal(0, .22, 3)
        way_ -= d0 * (way_ @ d0)
        way_ /= np.linalg.norm(way_)
        m = 7
        s = np.linspace(0, 1, m)
        L = r.uniform(*long) * (.62 + .38 * top) / 98
        swing = np.cross(d0, way_)
        q = d0 + (way_[None] * s[:, None] + swing[None] * (.10 * curl * np.sin(s * 3.4 + r.uniform(0, 6)))[:, None]) * L
        d = q / np.linalg.norm(q, axis=1, keepdims=True)
        lift = full(d) * .72 + np.sin(np.pi * np.clip(s * .92 + .04, 0, 1)) * r.uniform(1.6, 4.2) * (.5 + .5 * top) + .5
        line = C + d * (skull(d) + lift)[:, None]
        w = r.uniform(12, 20) * np.interp(s, [0, .2, .7, 1], [.7, 1, .8, .3])
        out.append(strip(line, d, w, r.choice((1, 2, 3, 4)), r.uniform(), float(np.clip(r.beta(1.2, 3) * 1.4, .02, .95)) * grey, across=2, bend=.16, v0=.03, v1=.96))
    # the fringe: fine locks out of the skin all along the brow, up and over the edge of the rest, so that it has no rim
    for i in range(64):
        a = np.linspace(-66, 66, 64)[i] + r.normal(0, 1)
        g = 1 if a > part else -1
        s = np.linspace(0, 1, 7)
        el = float(line_(a)) + r.uniform(-3.5, 1) + r.uniform(16, 26) * s
        d = way(a + g * r.uniform(8, 22) * s ** 1.3, el)
        line = C + d * (skull(d) + np.maximum(full(d) * .9 + 1.2, 0) * np.clip(s * 3, 0, 1) - .4 + r.uniform(1, 3) * np.sin(np.pi * s))[:, None]
        out.append(strip(line, d, r.uniform(9, 15) * np.interp(s, [0, .25, .8, 1], [.6, 1, .8, .3]), r.choice((3, 4, 5)), r.uniform(), float(np.clip(r.beta(1.2, 3) * 1.2, .02, .95)) * grey, across=1, bend=.1, v0=.03, v1=.96))
    return joined(out)


def piled(skull, hat, seed=5, planes=False, high=24., wide=17., many=104, broad=84, ringlets=13, grey=1., curl=1., knot=(0, -46., -172.), streak=(46, 80), part=-9.):
    """hair no hat hides: brushed up from the brow and the temples in full waves, over the crown and back into a low knot, with
    ringlets let down before the ears. `high`, `wide`: how full it stands on the crown and at the sides, mm; `streak`: where, in
    degrees from the face, the grey has come in"""
    r = np.random.default_rng(seed)
    knot = np.asarray(knot, float)
    line_ = lambda a: np.interp(np.abs(a), [0, 22, 42, 56, 68, 80, 92, 106, 118, 140, 180], [33, 30.5, 22, 11, 0, 2, 5, -8, -24, -36, -41])

    def full(d):
        """how deep the hair lies over the skull in a direction: thin at its edge, full above the brow and over the ears"""
        az, el = np.degrees(np.arctan2(d[..., 0], d[..., 2])), np.degrees(np.arcsin(np.clip(d[..., 1], -1, 1)))
        k = np.clip((el - line_(az)) / 24, 0, 1)
        k = (k * (2 - k)) ** .75
        top = np.clip((el - 5) / 45, 0, 1)
        back = np.clip((np.abs(az) - 110) / 50, 0, 1) * (1 - top)
        # (it comes forward over the brow in one roll, sinks a little behind it)
        roll = 7 * np.exp(-((el - 50) / 14) ** 2) * np.clip(1 - np.abs(az) / 80, 0, 1)
        return k * ((wide + (high - wide) * top) * (1 - .45 * back) + roll)
    wave = lambda az, el, p=0.: np.sin(np.radians(el) * 7.5 + .035 * az + 1.3 * np.sin(np.radians(az) * 2.5) + p)

    def cushion(u, v):
        az = u * 360 - 180
        lo = float(line_(az)) - 2
        d = way(az, lo + (90 - lo) * v)
        return C + d * (float(skull(d)) - .8 + (float(full(d)) * .86 + 1.6 * wave(az, lo + (90 - lo) * v) * min(1, v * 5) if v > 0 else 0))
    P, T, N, U = grid(56, 16, cushion)
    if (N * (P - C)).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6
    n = P - C
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    to = knot - P
    to -= n * (to * n).sum(1, keepdims=True)
    out = [Piece(P, T[ok], N, U[:, ::-1] * [8, 1], lock=np.tile([8 / 255, .3, .62, .10], (len(P), 1)), along=to / (np.linalg.norm(to, axis=1, keepdims=True) + 1e-6))]
    back = (knot - C) / np.linalg.norm(knot - C)
    for i in range(broad + many):
        under = i < broad   # broad locks first, laid close, so that nowhere is there only the ground of it
        layer = i % 3 if not under else 1 if i % 2 else 0
        # roots all along the edge, and some within it, so that no lock is seen to begin anywhere but at the brow
        a = 180 * (((i + r.uniform()) / broad) if under else ((i - broad + r.uniform()) / many) ** 1.15) * (1 if r.uniform() < .5 else -1)
        inner = r.uniform(0, 34) if layer == 2 and abs(a) < 120 else r.uniform(-1.5, 3)
        d0 = way(a, min(float(line_(a)) + inner, 84))
        # it leaves the brow upward and forward, then turns back: the way of a comb
        up = way(a * .82, min(float(line_(a)) + inner + 34 * np.clip(1 - abs(a) / 115, 0, 1) + 7, 88))
        way_ = [d0, up, (up + back * 1.15) / 2 + np.array([0, .28 * max(up[1], 0), 0]), back + way(a, 0) * .20 + np.array([0, .16 * np.sign(d0[1] - back[1]), 0])]
        if abs(a) < 78:   # in front it falls to both sides of a parting, and goes back over the ears
            g = 1 if a > part else -1
            side = np.array([g, 0, 0.])
            if layer == 1:
                d0 = way(part + (g if i % 4 else -14 * g), r.uniform(float(line_(part)) + 1, 122 if i % 8 else 150))
            up = d0 + side * r.uniform(.30, .42) + np.array([0, .16 if layer != 1 else .02, 0])
            over = np.clip((np.degrees(np.arctan2(d0[1], d0[2])) - 45) / 65, 0, 1) if layer == 1 else 0   # (from the crown it goes straight back)
            way_ = [d0, up / np.linalg.norm(up), side * (.95 - .5 * over) + np.array([0, r.uniform(.12, .42) + .3 * over, r.uniform(-.35, .05) - .6 * over]), back + side * .28 * (1 - over) + np.array([0, .12, 0])]
        if layer == 1 and i % 4 == 1:   # and over the crown, straight back: the parting does not run down behind
            x = r.uniform(-1, 1)
            d0 = way(part + 25 * x, r.uniform(72, 108))
            way_ = [d0] + [np.array(p) / np.linalg.norm(p) for p in ([.42 * x, .95, -.5], [.55 * x, .45, -1.])] + [back + np.array([.16 * x, .16, 0])]
        q = curve(way_, 14)
        d = q / np.linalg.norm(q, axis=1, keepdims=True)
        s = np.linspace(0, 1, 14)
        end = r.uniform(.55, .9) if layer == 2 else 1.
        tilt = np.cross(d, np.gradient(d, axis=0))
        tilt /= np.linalg.norm(tilt, axis=1, keepdims=True) + 1e-9
        f, p = r.uniform(9, 14) * curl ** .5, a * .045 + r.normal(0, .5)
        swell = np.clip(s * 5, 0, 1)
        deep = full(d)
        lift = deep * (.88 + (0 if under else .05 * layer)) + (.6 if under else 1.2) + (.9 if under else 1.4 + layer * 1.5) * swell
        line = C + d * (skull(d) + lift + 2.6 * curl * np.sin(s * f + p) * swell)[:, None] + tilt * (4.6 * curl * np.sin(s * f * .9 + p + 1.3) * swell)[:, None]
        if layer == 2:   # (its end curls up and out of the rest)
            tip = np.clip((s - end + .25) / .25, 0, 1)
            line += d * (7 * np.sin(tip * 2.6))[:, None] * curl
        k = np.arange(int(np.ceil(end * 13)) + 1)
        g = (r.beta(3.2, 3) * (.6 if under else 1)) if streak[0] < abs(a) < streak[1] else float(np.clip(r.beta(1, 9), .01, .22))
        w = r.uniform(*((26, 38) if under else ((17, 25), (12, 18), (7, 12))[layer])) * np.interp(s, [0, .12, .7, 1], [.55, 1, .95, .5])
        out.append(strip(line[k], d[k], w[k], r.choice(((0, 1, 2), (1, 2, 3), (3, 4, 5))[layer]), r.uniform(), float(np.clip(g, .01, .95)) * grey, across=2 if layer < 1 else 1, bend=.16, v0=.02, v1=.95))
    for i in range(ringlets):
        side = 1 if i % 2 else -1
        a = r.uniform(50, 72) if i < ringlets * .75 else r.uniform(100, 135)
        d0 = way(np.array([a * side]), np.array([float(line_(a)) + r.uniform(2, 12)]))[0]
        top = C + d0 * (float(skull(d0)) + float(full(d0)) + 3)
        L = r.uniform(62, 128) if i > 3 else r.uniform(120, 150)
        n = 15
        s = np.linspace(0, 1, n)
        turns, p, R = L / r.uniform(26, 34), r.uniform(0, 6.3), r.uniform(4.5, 7.5) * np.interp(s, [0, .2, 1], [.15, 1, .85])
        th = p + s * turns * 6.28 * r.choice((-1, 1))
        line = top + np.stack([side * (10 * np.sin(s * 1.7)) + R * np.cos(th), -L * s ** 1.05 + 5 * s, 3 * np.sin(s * 2) * (1 if a < 90 else -2) + R * np.sin(th)], 1)
        face = np.stack([np.cos(th) * .5 + side * .6, 0 * th, np.sin(th) * .5 + .35], 1)
        out.append(strip(line, face, r.uniform(7, 12), r.choice((3, 4, 5)), r.uniform(), float(r.uniform(.0, .22)) * grey, across=1, bend=0, v0=.05, v1=.97))
    return joined(out + knot_of(knot, r, (37, 31, 26), 46, 9))


def pressed(p, skull, hat):
    """hair as a hat leaves it: what reaches up under the felt lies close to the head, for the hat may come off"""
    q = p.P - C
    r = np.linalg.norm(q, axis=1)
    d = q / r[:, None]
    under = np.clip((p.P[:, 1] - hat(p.P) + 9) / 12, 0, 1)
    most = skull(d) + 26 * (1 - under) ** 2 + 2.2
    p.P = C + d * np.where(under > 0, np.minimum(r, most), r)[:, None]
    return p


def inside(p, skull, P, T):
    """hair kept within the hat it is under (`P`, `T`: the hat without its brim)"""
    lid, q = Skull(P, T), p.P - C
    r = np.linalg.norm(q, axis=1)
    d = q / r[:, None]
    room = np.where(p.more['lock'][:, 0] > 7.5 / 255, 8.5, 6)  # (the cap a little deeper than the locks on it)
    p.P = C + d * np.where(d[:, 1] > .36, np.minimum(r, np.maximum(lid(d) - room, skull(d) * .97)), r)[:, None]
    return p


def crown(skull, hat, seed=5, grey=.2, white=0.):
    """the hair under a hat: a close cap of it, closed over the top, and flat locks combed back on that, from the hat's edge in
    front to its edge behind. `white`: how grey all of it is"""
    r = np.random.default_rng(seed + 100)

    def cap(u, v):
        a, lo, hi = u * 360 - 180, -40., 80.
        for _ in range(14):  # where the hat's edge crosses this side of the head
            m = (lo + hi) / 2
            d = way(a, m)
            p = C + d * skull(d)
            foot = float(hat(p[None])[0]) + np.interp(d[2], [-.8, -.3, .1, .3], [-32, -20, -9, 3])
            lo, hi = (m, hi) if p[1] < max(foot, -26.) else (lo, m)
        d = way(a, hi + (90 - hi) * v)
        return C + d * (skull(d) + np.interp(v, [0, .12, 1], [.4, 2.6, 2.8]))
    P, T, N, U = grid(28, 7, cap)
    if (N * (P - C)).sum() < 0:
        T, N = T[:, ::-1], -N
    n = P - C
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    back = np.array([0, 0, -1.]) + n * n[:, 2:]
    out = [Piece(P, T, n, U[:, ::-1], lock=np.tile([8 / 255, .6, .62, max(.14 * grey, white)], (len(P), 1)), along=back / (np.linalg.norm(back, axis=1, keepdims=True) + 1e-6))]
    for layer, (many, wide, up, cols) in enumerate(((17, 24, 4.6, (0, 1, 2)), (17, 17, 6.2, (1, 2, 3)))):
        for i in range(many):
            f = np.linspace(-78, 78, many)[i] + r.normal(0, 2)
            t = np.radians(np.linspace(12, 192, 40))
            g = np.radians(f + 5 * np.sin(t * 2 + r.uniform(0, 6)))
            d = np.stack([np.sin(t) * np.sin(g), np.sin(t) * np.cos(g), np.cos(t)], 1)
            d[:, 0] += .10 * f / 78 * np.cos(t)
            d /= np.linalg.norm(d, axis=1, keepdims=True)
            line = C + d * (skull(d) + up + .7 * np.sin(t * 5 + i))[:, None]
            k = np.nonzero(line[:, 1] > np.maximum(hat(line) + np.interp(d[:, 2], [-.8, -.3, .1, .3], [-34, -22, -12, -5]), -28))[0]
            if len(k) < 6:
                continue
            k = np.unique(np.linspace(k[0], k[-1], 10).astype(int))
            s = np.linspace(0, 1, len(k))
            line[k] -= d[k] * ((up + 1) * (1 - np.clip(s * 9.5, 0, 1)))[:, None]  # (the roots start in the skin)
            q = strip(line[k], d[k], r.uniform(.85, 1.15) * wide * np.interp(s, [0, .15, .8, 1], [.8, 1, 1, .7]), r.choice(cols), r.uniform(), float(np.clip(r.beta(1.2, 3) * grey + white * r.uniform(.7, 1.2), .03, .95)), across=1, v0=.03, v1=.95, bend=.02)
            q.more['lock'][:, 2] = .72 + .12 * layer
            out.append(q)
    p = joined(out)
    return p


def moustache(f, info, many=150, wide=33., drop=11., thick=6.2, up=10.5, full=4., grey=.2, seed=3, curls=0.):
    """a combed moustache: the skin under it swells, and short locks lie on it from the middle out and down. Both go with the
    lip when it moves. `up`: how far its middle line lies above the line of the lips, mm; `drop`: how far its ends come down;
    `curls`: waxed ends that leave the face and curl up, 1 as large as Jim's"""
    r = np.random.default_rng(seed)
    mx, my, mz = info['seam']
    mid = lambda x: my + up - drop * (np.abs(x) / wide) ** 1.8
    half = lambda x: thick * np.clip(1 - (np.abs(x) / (wide + 3)) ** 2.4, 0, 1) ** .6

    def swell(P):
        x, y = P[:, 0] - mx, P[:, 1]
        h = np.clip(1 - np.abs(y - mid(x)) / np.maximum(half(x) + 1.2, .1), 0, 1)
        return full * np.sin(h * np.pi / 2) ** .7 * (P[:, 2] > mz - 34) * (np.abs(x) < wide + 3) * (np.clip(np.abs(x) / 3, .55, 1))
    skin = np.round(f.more['part'][:, 0] * 255) == 0
    up_ = f.N * np.array([.5, .15, 1])
    up_ /= np.linalg.norm(up_, axis=1, keepdims=True) + 1e-9
    f.P = f.P + up_ * (swell(f.P) * skin * (f.N[:, 2] > .1))[:, None]
    f.N = np.where((swell(f.P) > .05)[:, None] & skin[:, None], normals(f.P, f.T), f.N)
    P, moves = f.P[skin], {k: v[skin] for k, v in f.moves.items()}
    near = (np.abs(P[:, 0] - mx) < wide + 12) & (np.abs(P[:, 1] - my) < 30) & (P[:, 2] > mz - 40) & (f.N[skin][:, 2] > 0)
    P, N, moves = P[near], f.N[skin][near], {k: v[near] for k, v in moves.items()}
    from scipy.spatial import cKDTree
    flat = cKDTree(P[:, :2])

    def at(xy, a):  # a place on the lip as seen from in front
        d, i = flat.query(xy, k=4)
        w = 1 / (d + .3)
        w /= w.sum(1, keepdims=True)
        return (a[i] * w[..., None]).sum(1)
    out = []
    for i in range(many):
        s = 1 if i % 2 else -1
        x0 = s * wide * (.03 + .86 * r.uniform() ** 1.05)
        v = r.uniform(-.85, .95)
        L = r.uniform(9, 15)
        t = np.linspace(0, 1, 5)
        x = x0 + s * L * t * np.interp(abs(x0), [0, wide], [.62, .9])
        y = mid(x0) + v * half(x0) * .85 - L * t * np.interp(abs(x0), [0, wide], [.62, .55]) * (.6 + .4 * t) + r.normal(0, .5)
        xy = np.stack([mx + x, np.maximum(y, my + 1.2 - drop * 1.1 * (np.abs(x) / wide) ** 2)], 1)
        d = at(xy, N)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        line = at(xy, P) + d * (.5 + 1.1 * np.sin(np.pi * np.clip(t * .8 + .1, 0, 1)) + (i % 3) * .35)[:, None]
        q = strip(line, d, r.uniform(2.6, 4.6) * np.array([.7, 1, 1, .8, .25]), r.choice((3, 4, 5, 6)), r.uniform(), float(np.clip(r.beta(1.2, 3), .02, .8)) * grey, across=1, v0=.1, v1=.97)
        q.more['lock'][:, 2] = .62 + .3 * (v > 0)
        q.moves = {k: np.repeat(at(xy, m), 2, 0) for k, m in moves.items()}
        out.append(q)
    for s in (1, -1) if curls else ():  # each end is one twist of waxed hair: seven strands round a line that thins to nothing
        x = np.array([[mx + s * wide * .84, float(mid(np.array(wide * .84)))]])
        root, face = at(x, P)[0], at(x, N)[0]
        go = curve(np.array([[-9, 3, 0], [0, 0, 1], [11, -4, 1], [21, -2, -2], [29, 6, -5], [30, 16, -7], [24, 22, -8], [17, 19, -8], [17, 12, -8]]) * curls, 17)
        line = root + face * 1.5 + go * [s, 1, 1]
        along = np.gradient(line, axis=0)
        along /= np.linalg.norm(along, axis=1, keepdims=True)
        flat_ = np.cross(along, [0, 0, 1.])
        flat_ /= np.linalg.norm(flat_, axis=1, keepdims=True) + 1e-9
        fat = 3.1 * np.interp(np.linspace(0, 1, len(line)), [0, .25, .7, 1], [.7, 1, .6, .12])[:, None]
        for j in range(7):
            a = j / 7 * 2 * np.pi + np.linspace(0, 2.2, len(line))[:, None]
            d = flat_ * np.cos(a) + np.cross(along, flat_) * np.sin(a)
            q = strip(line + d * fat, d, 3.4 * fat[:, 0] / 3.1 + .5, 3 + j % 4, r.uniform(), r.uniform(.1, .7) * grey, across=1, v0=.1, v1=.97)
            q.more['lock'][:, 2] = .8
            q.moves = {k: np.tile(at(x, m)[0], (len(q.P), 1)) for k, m in moves.items()}
            out.append(q)
    return joined(out)
