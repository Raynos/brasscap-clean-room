"""Clothes cut from the body itself: a piece of the body's skin is moved out, eased the way cloth spans a hollow, folded where
a sleeve or a trouser leg folds, trimmed along drawn lines and given a turned edge. Metres, in the game's rest pose.

A Wear is a kit.Piece whose points carry `color` (linear rgb, and w: open to the sky), `stuff` (weave, rough, metal, worn) and
`W` (28 bones).
"""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

from bases import loops
from kit import Piece, grid, joined, tube
from mesh import linear, normals, raster

WEAVE = dict(pores=0, linen=1, wool=2, leather=3, felt=4, canvas=5, strands=6, plain=7, braid=8, brocade=9, calico=10)  # (the last three: scrollwork painted on plain cloth, sprigs printed on linen, src/chars/folk/grain.ts. Not for gangs, whose dyes begin at 8)


def hexa(c):
    return linear(np.array([c >> 16 & 255, c >> 8 & 255, c & 255]) / 255)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bone(*pairs):
    w = np.zeros(28)
    for b, k in pairs:
        w[b] += k
    return w / w.sum()


def made(P, T, N, U, colour, weave, rough, W, metal=0., worn=0., cloth=.06):
    """a Wear from plain numbers; U in metres of cloth"""
    n = len(P)
    c = np.broadcast_to(np.asarray(colour, float), (n, 3))
    col = np.concatenate([c, np.ones((n, 1))], 1)
    stuff = np.stack([np.full(n, WEAVE[weave] / 255)] + [np.broadcast_to(np.asarray(v, float), n) for v in (rough, metal, worn)], 1)
    return Piece(P, T, N, np.asarray(U) / cloth, color=col, stuff=stuff, W=np.broadcast_to(np.asarray(W, float), (n, 28)))


class Drum:
    """the trunk's outside as a height map on a cylinder: how far out it lies at each turn and height"""

    def __init__(self, P, T, cx=0., cz=0., low=0., high=2., W=240, H=400):
        self.c, self.low, self.high, self.W, self.H = np.array([cx, 0, cz]), low, high, W, H
        q = P - self.c
        a, r = np.arctan2(q[:, 0], q[:, 2]), np.hypot(q[:, 0], q[:, 2])
        t = T[np.ptp(a[T], axis=1) < 3]
        xy = np.stack([(a / (2 * np.pi) + .5) * W, (q[:, 1] - low) / (high - low) * H], 1)
        tri, b, z = raster(xy, r, t, W, H)
        # (the seam at the back is laid a second time, turned half round)
        a2 = np.arctan2(-q[:, 0], -q[:, 2])
        t2 = T[np.ptp(a2[T], axis=1) < 3]
        xy2 = np.stack([(a2 / (2 * np.pi) + .5) * W, xy[:, 1]], 1)
        z2 = np.roll(raster(xy2, r, t2, W, H)[2], W // 2, 1)
        z = np.maximum(z, z2)
        m = z > 0
        i = distance_transform_edt(~m, return_distances=False, return_indices=True)
        self.r = np.where(m, z, 0)[i[0], i[1]]

    def ease(self, s):
        """the same, with hollows spanned: what a cloth over it feels"""
        import copy
        d = copy.copy(self)
        r = self.r
        for _ in range(5):
            r = np.maximum(self.r, gaussian_filter(r, s, mode=('nearest', 'wrap')))
        d.r = gaussian_filter(r, 1.2, mode=('nearest', 'wrap'))
        return d

    def rad(self, a, y):
        x = (np.asarray(a) / (2 * np.pi) + .5) * self.W - .5
        y = np.clip((np.asarray(y) - self.low) / (self.high - self.low) * self.H - .5, 0, self.H - 1.01)
        i, j = np.floor(x).astype(int), y.astype(int)
        u, v = x - i, y - j
        p, q, k = i % self.W, (i + 1) % self.W, self.r
        return (k[j, p] * (1 - u) + k[j, q] * u) * (1 - v) + (k[j + 1, p] * (1 - u) + k[j + 1, q] * u) * v

    def at(self, a, y, out=0.):
        a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float))
        r = self.rad(a, y) + out
        return self.c + np.stack([np.sin(a) * r, y, np.cos(a) * r], -1)

    def at_x(self, x, y, out=0., front=True):
        """the place on the front (or back) of the drum straight behind x, y"""
        a = np.arcsin(np.clip(x / .2, -1, 1))
        for _ in range(12):
            r = self.rad(a if front else np.pi - a, y) + out
            a = np.arcsin(np.clip(x / r, -.99, .99))
        return self.at(a if front else np.pi - a, y, out)


def clip(p, f, moved=None):
    """the part of a piece where f >= 0, cut clean along f = 0"""
    P, T = p.P, p.T
    keep = f >= 0
    k = keep[T].sum(1)
    whole = T[k == 3]
    names = ['P', 'N', 'U'] + list(p.more)
    val = {n: getattr(p, n) if n in 'PNU' else p.more[n] for n in names}
    extra = {n: [] for n in names}
    made_, tris = {}, [whole]

    def cut(a, b):
        key = (min(a, b), max(a, b))
        if key not in made_:
            t = f[a] / (f[a] - f[b])
            made_[key] = len(P) + len(made_)
            for n in names:
                extra[n].append(val[n][a] * (1 - t) + val[n][b] * t)
        return made_[key]
    new = []
    for t in T[(k > 0) & (k < 3)]:
        i = [j for j in range(3) if keep[t[j]]]
        if len(i) == 1:
            a, b, c = np.roll(t, -i[0])
            new.append([a, cut(a, b), cut(a, c)])
        else:
            o = [j for j in range(3) if not keep[t[j]]][0]
            c, a, b = np.roll(t, -o)
            ac, bc = cut(a, c), cut(b, c)
            new += [[a, b, bc], [a, bc, ac]]
    if new:
        tris.append(np.array(new))
    T2 = np.concatenate(tris)
    out = {n: np.concatenate([val[n], np.array(extra[n])]) if extra[n] else val[n] for n in names}
    used, T2 = np.unique(T2, return_inverse=True)
    return Piece(out['P'][used], T2.reshape(-1, 3), out['N'][used], out['U'][used], **{n: out[n][used] for n in p.more})


def off(slot, parts):
    """mark what comes off when a drifter changes clothes (gear.py): front (the shirt as far as their own coat shows it), coat, bag,
    legs, boots. The hat needs no mark. Whatever has none is never taken off"""
    for p in parts:
        p.comes_off = slot
    return parts


def take(p, mask):
    """the triangles of a piece whose three points are all in the mask"""
    t = p.T[mask[p.T].all(1)]
    used, t2 = np.unique(t, return_inverse=True)
    return Piece(p.P[used], t2.reshape(-1, 3), p.N[used], p.U[used], **{n: v[used] for n, v in p.more.items()})


def hem(p, thick=.0035, where=None, lip=.0012, dark=.8):
    """turn the open edges in: cloth has a thickness"""
    out = [p]
    for ring in loops(p.T):
        if len(ring) < 4 or (where is not None and not where(p.P[ring]).any()):
            continue
        A, n = p.P[ring], p.N[ring]
        m = len(ring)
        i = np.arange(m)
        j = (i + 1) % m
        P = np.concatenate([A, A + n * lip * .2, A - n * thick])
        T = np.concatenate([np.stack([i + m, j + m, i + 2 * m], 1), np.stack([j + m, j + 2 * m, i + 2 * m], 1)])
        T = T[:, ::-1]
        N = normals(P, T)
        N[:2 * m] = np.tile(n, (2, 1)) * .5 + N[m:2 * m].repeat(1, 0)[np.tile(i, 2)] * .5
        q = Piece(P, T, N, np.tile(p.U[ring], (3, 1)), **{k: np.tile(v[ring], (3, 1)) for k, v in p.more.items()})
        q.more['color'][:, :3] *= dark
        out.append(q)
    return joined(out)


class Tailor:
    def __init__(self, P, T, W):
        self.P, self.T, self.W, self.N = P, T, W, normals(P, T)
        self.tree = cKDTree(P)
        trunk = W[:, [0, 1, 2, 3]].sum(1) > .40
        self.trunk = trunk
        self.drum = Drum(P, T[trunk[T].any(1) & (W[:, [5, 6, 7, 8, 9, 10]].sum(1) < .5)[T].all(1)], cz=-.01, low=.8, high=1.6)

    def weights(self, P, k=6, only=None):
        W = self.W
        if only is None:  # what is worn on the trunk never takes hold of the arm that hangs beside it
            only = W[:, 5:11].sum(1) < .12
        tree, idx = (self.tree, np.arange(len(self.P))) if only is None else (cKDTree(self.P[only]), np.nonzero(only)[0])
        d, i = tree.query(P, k=k)
        w = 1 / (d + .004) ** 2
        return (W[idx[i]] * w[..., None]).sum(1) / w.sum(1)[:, None]

    def cloth(self, mask, off, colour, weave, rough, ease=8, fold=None, worn=0., centre=None, tint=None):
        """a layer over the marked part of the body. off(P): how far out it hangs; fold(P): folds on top of that"""
        T = self.T[mask[self.T].all(1)]
        used, T = np.unique(T, return_inverse=True)
        T = T.reshape(-1, 3)
        P0, N0 = self.P[used], self.N[used]
        far = np.broadcast_to(off(P0), len(P0))
        n = len(P0)
        e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
        e = np.unique(np.sort(e, 1), axis=0)
        A = coo_matrix((np.ones(2 * len(e)), np.concatenate([e, e[:, ::-1]]).T), shape=(n, n)).tocsr()
        A = diags(1 / np.asarray(A.sum(1)).ravel().clip(1)) @ A
        edge = np.zeros(n, bool)
        for r in loops(T):
            edge[r] = True
        P = P0 + N0 * far[:, None]
        for _ in range(ease):
            P = np.where(edge[:, None], P, .5 * P + .5 * (A @ P))
            short = far - ((P - P0) * N0).sum(1)
            P = P + N0 * np.maximum(short, 0)[:, None]
        for _ in range(2):
            P = np.where(edge[:, None], P, .6 * P + .4 * (A @ P))
        N = normals(P, T)
        c = np.broadcast_to(np.asarray(colour, float), (n, 3)).copy()
        if fold is not None:
            h = fold(P0)
            P = P + N * h[:, None]
            N = normals(P, T)
            c *= (1 + np.clip(h - gauss_on(A, h), -.006, .006) * 45)[:, None]  # (the ridge of a fold rubs pale, its valley keeps its dye)
        if tint is not None:
            c *= tint(P0)[:, None]
        # a cloth place for every point, round the limb it belongs to
        cx = centre(P0) if centre is not None else np.zeros((n, 2))
        q = P[:, [0, 2]] - cx
        a, r = np.arctan2(q[:, 0], q[:, 1]), np.hypot(q[:, 0], q[:, 1]).mean()
        U = np.stack([a * r, P[:, 1]], 1)
        p = made(P, T, N, U, c, weave, rough, self.W[used], worn=worn)
        # open the cloth at the back, where the turn jumps
        jump = np.ptp(a[T], axis=1) > np.pi
        t = p.T.copy()
        extra = {}
        for k in np.nonzero(jump)[0]:
            for j in range(3):
                i = t[k, j]
                if a[i] < 0:
                    t[k, j] = extra.setdefault(i, n + len(extra))
        if extra:
            i = np.array(list(extra))
            U2 = p.U[i] + [2 * np.pi * r / .06, 0]
            p = Piece(np.concatenate([p.P, p.P[i]]), t, np.concatenate([p.N, p.N[i]]), np.concatenate([p.U, U2]), **{k: np.concatenate([v, v[i]]) for k, v in p.more.items()})
        return p


def gauss_on(A, h, n=6):
    for _ in range(n):
        h = .4 * h + .6 * (A @ h)
    return h


def ripple(P, freq, seed, warp=1.):
    """soft uneven waves: sums of sines bent by one another, so no two folds match"""
    r = np.random.default_rng(seed)
    out = np.zeros(len(P))
    for k in range(5):
        d = r.normal(size=3) * freq * (.6 + .3 * k)
        b = r.normal(size=3) * freq[::-1].mean() * .5
        out += np.sin(P @ d + warp * 1.6 * np.sin(P @ b + r.uniform(0, 6)) + r.uniform(0, 6)) / (1 + .5 * k)
    return out / 2.2


def ridge(x):
    """rounded ridges with sharp valleys"""
    return 1 - np.abs(np.sin(x)) ** .7


# ---------------------------------------------------------------- the pieces of a western outfit

def shirt(t, colour, roll=1.235, fine=1):
    """sleeves rolled over the elbow, and what shows of the front and the shoulders"""
    from body import SX, SY
    P, W = t.P, t.W
    out = []
    for s, bones in ((1, (5, 6)), (-1, (8, 9))):
        arm = W[:, list(bones)].sum(1) > .02
        mask = arm & (P[:, 1] > roll - .03) | ((np.abs(P[:, 0]) > .1) & (P[:, 0] * s > 0) & (P[:, 1] > 1.36) & t.trunk)
        seed = 3 if s > 0 else 8

        def fold(p):
            y = p[:, 1]
            a = np.arctan2(p[:, 0] - s * SX, p[:, 2])
            e = step(1.37, 1.27, y) * step(roll - .04, roll + .02, y)
            wind = np.sin(y * 165 + 1.1 * np.sin(a * 1 + seed) + 2.0 * np.sin(y * 31 + a + seed)) * .5 + np.sin(y * 98 + a * 2 + seed) * .5
            pit = np.exp(-((y - 1.40) / .05) ** 2) * step(.25, .12, np.abs(p[:, 0]))
            return .0072 * e * wind + .0050 * ripple(p, np.array([30., 20, 30]), seed) * step(1.50, 1.42, y) + .0065 * pit * np.sin(y * 105 + a * 2.5)
        q = t.cloth(mask, lambda p: .007 + .007 * step(1.40, 1.27, p[:, 1]), colour, 'linen', .86, ease=10, fold=fold, centre=lambda p: np.array([s * SX, 0]))
        q = clip(q, q.P[:, 1] - roll)
        out.append(q)
        # the roll of the cuff: two turns, uneven
        a = np.linspace(0, 2 * np.pi, 25)
        rows = []
        prof = [(-.004, -.002), (.003, -.012), (.010, -.006), (.0125, .006), (.011, .020), (.0125, .026), (.0105, .040), (.003, .046), (-.006, .044)]
        d = Drum(q.P, q.T, cx=s * SX, cz=q.P[q.P[:, 1] < roll + .03][:, 2].mean(), low=roll - .02, high=roll + .1, H=60)
        for o, h in prof:
            y = roll + h + .004 * np.sin(a + 1 + s) + .0016 * np.sin(3 * a)
            rows.append(d.at(a, np.full_like(a, roll + .006), .001 + o * (1 + .18 * np.sin(2 * a + 2) + .1 * np.sin(5 * a + s))) * [1, 0, 1] + np.stack([0 * a, y, 0 * a], 1))
        n = len(a) - 1
        A = np.array(rows).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(n), np.arange(len(rows) - 1))
        g = (j * (n + 1) + i).ravel()
        T = np.concatenate([np.stack([g, g + 1, g + n + 1], 1), np.stack([g + 1, g + n + 2, g + n + 1], 1)])
        N = ring_normals(A, T, n + 1)
        U = np.stack([np.tile(a * .055, len(rows)), np.repeat(np.arange(len(rows)) * .011, n + 1)], 1)
        shade = np.repeat([.7, .8, 1.02, 1.05, .98, .72, 1.05, .9, .5], n + 1)
        out.append(made(A, T, N, U, np.outer(shade, colour), 'linen', .88, t.weights(A, only=W[:, list(bones)].sum(1) > .5)))
    # the front of it shows in the opening of the waistcoat, the yoke over the shoulders
    f = t.cloth(t.trunk & (P[:, 1] > 1.10), lambda p: .007, np.asarray(colour) * .96, 'linen', .86, ease=6, fold=lambda p: .0022 * ripple(p, np.array([40., 9, 20]), 5))
    x, y, z = np.abs(f.P[:, 0]), f.P[:, 1], f.P[:, 2]
    out.append(clip(f, np.maximum(np.where(z > 0, np.minimum(.075 - x, 1.455 - y), -1), np.minimum(y - 1.36, np.where(y > 1.44, (np.hypot(x / .068, (z - .004) / .092) - 1) * .07, x - .09)))))
    return out


def ring_normals(A, T, m):
    """normals of a closed sheet whose rows of m points begin and end at one place"""
    N = normals(A, T)
    for r in range(len(A) // m):
        s = N[r * m] + N[r * m + m - 1]
        N[r * m] = N[r * m + m - 1] = s / (np.linalg.norm(s) + 1e-12)
    return N


def sheet(rows, colour, weave, rough, t, loop=False, both=False, worn=0., shade=None, only=None, W=None):
    """cloth through rows of points, top to bottom, the turn anticlockwise seen from above. `both`: its back will be seen (the
    material draws both sides, the back darker)"""
    R = np.asarray(rows, float)
    k, m = R.shape[:2]
    A = R.reshape(-1, 3)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(k - 1))
    g = (j * m + i).ravel()
    T = np.concatenate([np.stack([g, g + m, g + 1], 1), np.stack([g + 1, g + m, g + m + 1], 1)])
    N = ring_normals(A, T, m) if loop else normals(A, T)
    u = np.concatenate([np.zeros((k, 1)), np.cumsum(np.linalg.norm(np.diff(R, axis=1), axis=2), 1)], 1)
    v = np.concatenate([np.zeros((1, m)), np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=2), 0)], 0)
    c = np.broadcast_to(np.asarray(colour, float), (k * m, 3)).copy()
    if shade is not None:
        c *= np.asarray(shade, float).reshape(-1, 1)
    p = made(A, T, N, np.stack([u.mean(0)[None].repeat(k, 0).ravel(), v.ravel()], 1), c, weave, rough, t.weights(A, only=only) if W is None else W, worn=worn)
    return p


def turned(p, cx=0., cz=-.01):
    """a piece that folds back over itself (a collar, a cuff): its right side is the one the outer leaf shows"""
    d = (p.P - [cx, 0, cz]) * [1, 0, 1]
    far = np.linalg.norm(d, axis=1)
    d /= far[:, None] + 1e-9
    a = np.round(np.arctan2(d[:, 0], d[:, 2]) * 4).astype(int)
    outer = np.zeros(len(p.P), bool)
    for k in np.unique(a):
        m = a == k
        outer |= m & (far >= np.quantile(far[m], .7))
    if (p.N * d).sum(1)[outer].sum() < 0:
        p.T, p.N = p.T[:, ::-1].copy(), -p.N
    return p


def waistcoat(t, colour, star=True, brass=None):
    """cut low in front, points below the belt, a turned collar, four buttons"""
    P = t.P
    d = t.drum.ease(5)

    def fold(p):
        y, a = p[:, 1], np.arctan2(p[:, 0], p[:, 2])
        waist = np.exp(-((y - 1.13) / .06) ** 2)
        return .0024 * waist * np.sin(y * 150 + 2 * np.sin(a * 3) + a * 2) + .0018 * ripple(p, np.array([20., 14, 20]), 9)
    q = t.cloth((t.W[:, [5, 6, 7, 8, 9, 10]].sum(1) < .7) & (P[:, 1] > .93) & (P[:, 1] < 1.60) & (t.W[:, [12, 13, 15, 16]].sum(1) < .1), lambda p: .016 + .005 * step(1.08, 1.0, p[:, 1]) + .004 * step(1.40, 1.46, p[:, 1]), colour, 'wool', .9, ease=22, fold=fold)
    x, y, z = np.abs(q.P[:, 0]), q.P[:, 1], q.P[:, 2]
    front = z > .0
    # the armhole: in from the side seam to the point of the shoulder
    arm = (np.interp(y, [1.27, 1.30, 1.335, 1.38, 1.43, 1.49, 1.60], [.40, .22, .172, .156, .152, .160, .166]) - x) / .07
    v = np.where(front, x - np.interp(y, [1.235, 1.30, 1.40, 1.50], [-.01, .030, .062, .088]), 1)
    low = np.where(front, y - np.interp(x, [0, .012, .05, .16], [1.03, 1.0, .985, 1.035]), y - 1.03)
    f = np.minimum.reduce([arm * .07, v, low, np.where(y > 1.46 + .082 * step(0., -.05, z), np.hypot(x / .101, (z + .012) / .096) - 1, 1) * .08])
    q = clip(q, f)
    # the seam down the front and the long darts
    xx = q.P[:, 0]
    seam = np.exp(-((xx - .012) / .004) ** 2) * (q.P[:, 2] > 0) * (q.P[:, 1] < 1.24)
    q.more['color'][:, :3] *= (1 - .45 * seam)[:, None]
    out = [hem(q, .006, lip=.003)]
    # the turned collar down to the first button
    for s in (1, -1):
        yy = np.linspace(1.49, 1.245, 12)
        inner = np.interp(yy, [1.235, 1.30, 1.40, 1.50], [-.006, .030, .062, .088])
        wide = np.interp(yy, [1.245, 1.30, 1.385, 1.40, 1.49], [.004, .032, .046, .030, .026])
        rows = []
        for i in range(12):
            r = []
            for k, (h, up) in enumerate(((0, .019), (.03, .027), (.5, .029), (.96, .027), (1.0, .020))):
                r.append(d.at_x(s * (inner[i] + wide[i] * h), yy[i] - .010 * h, up))
            rows.append(r if s > 0 else r[::-1])
        out.append(sheet(rows, np.asarray(colour) * 1.12, 'wool', .85, t, shade=np.tile([.75, 1, 1, 1.05, .6] if s > 0 else [.6, 1.05, 1, 1, .75], 12)))
    brass = hexa(0xc08a34) if brass is None else brass
    for k in range(4):
        c = d.at_x(.012, 1.218 - k * .054, .024)
        out.append(button(c, .0072, brass, t))
    for s in (1, -1):  # welts of the pockets
        r = [[d.at_x(s * (.055 + u * .062), 1.085 + s * 0 + .006 * u - v * .013, .027 + .0015 * (v in (0, 1)) * -1) for u in (np.linspace(0, 1, 5) if s > 0 else np.linspace(1, 0, 5))] for v in (0, .1, .9, 1)]
        out.append(sheet(r, np.asarray(colour) * 1.05, 'wool', .88, t, shade=np.repeat([.6, 1.1, .95, .5], 5)))
    # the strap across the back
    out.append(strap(d, t, 1.115, 1.115, .024, .024, hexa(0x2a2320), 'leather', lo=np.pi * .62, hi=np.pi * 1.38))
    if star:
        out.append(sheriff_star(d.at_x(.112, 1.378, .0275), t, brass, r=.033))
    return out


def button(c, r, colour, t, out=None, W=None):
    o = np.array([c[0] * 2.2, .1, .25]) if out is None else np.asarray(out, float)
    o = o / np.linalg.norm(o)
    s = np.cross([0, 1, 0], o)
    s /= np.linalg.norm(s)
    u = np.cross(o, s)
    P, T, N, U = grid(8, 3, lambda a, v: c + (s * np.cos(a * 2 * np.pi) + u * np.sin(a * 2 * np.pi)) * r * np.sin(v * np.pi / 2) + o * r * .55 * np.cos(v * np.pi / 2))
    if (N * o).sum() < 0:
        T, N = T[:, ::-1], -N
    keep = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-12
    N[P @ o > (c @ o) + r * .54] = o
    return made(P, T[keep], N, U * r, colour, 'plain', .34, t.weights(P) if W is None else W, metal=1.)


def sheriff_star(c, t, colour, r=.030):
    """five points, a ridge down each, and a ball on every tip"""
    o = np.array([.30, .10, .95])
    o /= np.linalg.norm(o)
    s = np.cross([0, 1, 0], o)
    s /= np.linalg.norm(s)
    u = np.cross(o, s)
    P, T, out = [], [], []
    ring = [(s * np.sin(k * np.pi / 5) + u * np.cos(k * np.pi / 5)) * (r if k % 2 == 0 else r * .42) for k in range(10)]
    for k in range(10):
        a, b = ring[k], ring[(k + 1) % 10]
        tri = [c + o * .0085, c + b + o * .002, c + a + o * .002]
        P += tri
        T.append([len(P) - 3, len(P) - 2, len(P) - 1])
        n = len(P)
        P += [c + a + o * .002, c + b + o * .002, c + b - o * .004, c + a - o * .004]
        T += [[n, n + 1, n + 2], [n, n + 2, n + 3]]
    P, T = np.array(P), np.array(T)
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    bad = (f * (P[T].mean(1) - c + o * .004)).sum(1) < 0
    T[bad] = T[bad][:, ::-1]
    q = Piece(P, T, None, None).flat(np.arange(len(T)))
    out.append(made(q.P, q.T, q.N, q.P[:, :2], colour, 'plain', .30, t.weights(np.tile(c, (len(q.P), 1))), metal=1.))
    for k in range(0, 10, 2):
        out.append(button(c + ring[k] * 1.06, .0042, colour, t, out=o))
    return joined(out)


def strap(d, t, y0, y1, w0, w1, colour, weave='leather', lo=-np.pi, hi=np.pi, out=.026, thick=.0035, n=40, tilt=0., W=None, sag=0.):
    """a belt round the drum: y0 its height in front, y1 behind"""
    a = np.linspace(lo, hi, n + 1)
    loop = hi - lo > 6.2
    y = y0 + (y1 - y0) * (1 - np.cos(a)) / 2 + tilt * np.sin(a) - sag * np.abs(np.sin(a)) ** 2
    w = w0 + (w1 - w0) * (1 - np.cos(a)) / 2
    rows, shade = [], []
    r = d.rad(a, y)
    for h, o, s in ((.52, 0, .5), (.5, thick, .85), (.42, thick * 1.25, .72), (.38, thick * 1.25, 1.1), (-.38, thick * 1.25, 1.), (-.42, thick * 1.25, .7), (-.5, thick, .85), (-.52, 0, .4)):
        q = r + out + o
        rows.append(d.c + np.stack([np.sin(a) * q, y + w * h, np.cos(a) * q], 1))
        shade.append(np.full(n + 1, s))
    return sheet(rows, colour, weave, .55, t, loop=loop, shade=np.concatenate(shade), W=W)


def buckle(c, o, w, h, bar, colour, t, W=None):
    o = np.asarray(o, float) / np.linalg.norm(o)
    s = np.cross([0, 1, 0], o)
    s /= np.linalg.norm(s)
    u = np.cross(o, s)
    k = [(-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1)]
    line = []
    for i in range(4):
        a, b = np.array(k[i]) * [w / 2, h / 2], np.array(k[i + 1]) * [w / 2, h / 2]
        for f in (.14, .5, .86):
            line.append(a + (b - a) * f)
    line.append(line[0])
    L = np.array([c + s * p[0] + u * p[1] for p in line])
    P, T, N, U = tube(L, bar, 6, up=o, cap=False)
    P2, T2, N2, U2 = tube([c - s * w * .42 + o * .002, c + o * bar * 1.1, c + s * w * .5 + o * bar], bar * .55, 5)
    return joined([made(p, q, n, v * .02, colour, 'plain', .35, t.weights(p) if W is None else W, metal=1.) for p, q, n, v in ((P, T, N, U), (P2, T2, N2, U2))])


def trousers(t, colour, into=.345, fold_=1., top=1.06, room=0., blouse=0.):
    """long legs with a crease, breaking over the boot; `room`: how much fuller than close they are, `blouse`: how far they
    bag out over the boot they are tucked into, metres"""
    P, W = t.P, t.W
    over = into < .2  # worn over the boots, not tucked in
    leg = W[:, [0, 1, 11, 12, 14, 15] + ([13, 16] if over else [])].sum(1) > .5
    mask = leg & (P[:, 1] < 1.06) & (P[:, 1] > into - .05)

    def fold(p):
        y, s = p[:, 1], np.sign(p[:, 0])
        a = np.arctan2(p[:, 0] - s * .1, p[:, 2])
        knee = np.exp(-((y - .52) / .09) ** 2)
        low = step(.30, .16, y) * step(into, into + .05, y) if over else step(into + .195, into + .095, y) * step(into + .015, into + .075, y) * (1 + 40 * blouse)
        crotch = np.exp(-((y - .90) / .05) ** 2) * np.exp(-(p[:, 0] / .09) ** 2) * (p[:, 2] > 0)
        legs = step(.92, .84, y)
        crease = np.exp(-(a / .10) ** 2) * legs * .0032
        k = np.sin(y * 105 + 1.6 * np.sin(a + s) + 1.5 * np.sin(y * 23 + a * 2 + s * 2))
        return fold_ * (.0045 * knee * k + .0085 * low * np.sin(y * 88 + 1.3 * np.sin(a * 1 + s * 1.7) + 1.2 * np.sin(a * 2)) + .003 * crotch * np.sin(np.abs(p[:, 0]) * 160 + y * 70) + crease + .0030 * legs * ripple(p, np.array([26., 9, 26]), 12))
    c = t.cloth(mask, lambda p: .009 + room * step(1.02, .86, p[:, 1]) + .011 * step(.64, .47, p[:, 1]) + .005 * step(.9, .7, p[:, 1]) + (.016 * step(.45, .15, p[:, 1]) if over else blouse * step(into + .30, into + .12, p[:, 1]) - (.017 + room + blouse) * step(into + .085, into + .025, p[:, 1])), colour, 'wool', .93, ease=12, fold=fold, centre=lambda p: np.stack([np.sign(p[:, 0]) * .1 * step(.95, .86, p[:, 1]), 0 * p[:, 0]], 1),
                tint=lambda p: 1 - .28 * np.exp(-((np.abs(p[:, 0]) - (.1 + .085)) / .004) ** 2))
    c.U[:, 0] = np.where(True, c.U[:, 0], 0)
    return [clip(c, np.minimum(c.P[:, 1] - into, top - c.P[:, 1]))]


def boots(t, colour, top=.385, sole=None, blunt=0.):
    """riding boots: a tall shaft, a low heel, a toe that narrows; `blunt` 1: a working boot, broad and high in the toe"""
    P, W = t.P, t.W
    out = []
    dark = hexa(0x1d130d) if sole is None else sole
    for s, bones in ((1, (12, 13)), (-1, (15, 16))):
        mask = (W[:, list(bones)].sum(1) > .6) & (P[:, 1] < top + .03)

        def fold(p):
            y, z = p[:, 1], p[:, 2]
            ankle = np.exp(-((y - .125) / .035) ** 2)
            return .0045 * ankle * np.sin(y * 150 - z * 40 + s) + .0022 * step(.36, .2, y) * step(.09, .14, y) * ripple(p, np.array([30., 18, 30]), 21 + s)
        q = t.cloth(mask, lambda p: .012 + .012 * step(.20, .36, p[:, 1]) - .003 * step(.06, .01, p[:, 1]), colour, 'leather', .52, ease=34, fold=fold, worn=0., centre=lambda p: np.array([s * .1, 0]),
                    tint=lambda p: (1 - .35 * step(.06, .02, p[:, 1])) * (1 + .25 * np.exp(-((p[:, 2] - .10) / .05) ** 2) * (p[:, 1] < .09)))
        # the foot turns a little outward: its own frame
        a = .12 * s
        c0 = np.array([s * .1, 0, 0])
        R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        L = (q.P - c0) @ R
        foot = step(.13, .07, L[:, 1])
        toe = step(.06, .19, L[:, 2])
        mid = np.where(toe > 0, L[:, 0] * (1 - (.42 - .40 * blunt) * toe ** 1.4 * foot), L[:, 0])
        L[:, 0] = (mid - s * .006 * toe * foot) * (1 + .10 * blunt * foot)
        L[:, 2] += (.030 - .020 * blunt) * toe * foot
        L[:, 1] = np.where(L[:, 1] < .09, np.maximum(L[:, 1], .0) * (.80 + .22 * blunt * toe) + .022 + .017 * blunt * toe * step(.012, .045, L[:, 1]), L[:, 1])
        q.P = L @ R.T + c0
        q.N = seam_normals(q)
        q = clip(q, top + .012 * np.cos((np.arctan2(q.P[:, 0] - s * .1, q.P[:, 2])) * 2) - q.P[:, 1])
        out.append(hem(q, .005, lambda p: p[:, 1].mean() > .3, dark=.6))
        # sole and heel, drawn round the foot
        low = L[L[:, 1] < .045]
        zs = np.linspace(low[:, 2].min() + .004, low[:, 2].max() - .002, 13)
        half = []
        for z in zs:
            b = low[np.abs(low[:, 2] - z) < .014]
            half.append([b[:, 0].min(), b[:, 0].max()])
        half = np.array(half)
        ring = np.concatenate([np.stack([half[:, 1] + .0035, zs], 1), np.stack([half[::-1, 0] - .0035, zs[::-1]], 1)])
        for z0, z1, y0, y1 in ((-1, 1, .024, .0145), (-1, low[:, 2].min() + .070, .0145, -.004)):
            r = ring[(ring[:, 1] >= z0) & (ring[:, 1] <= z1)]
            m = len(r)
            k = .93 if z1 < 1 else 1.
            mid = r.mean(0)
            A = np.concatenate([np.stack([r[:, 0], np.full(m, y0), r[:, 1]], 1), np.stack([mid[0] + (r[:, 0] - mid[0]) * k, np.full(m, y1), mid[1] + (r[:, 1] - mid[1]) * k], 1), [[mid[0], y1, mid[1]]]])
            i = np.arange(m)
            j = (i + 1) % m
            T = np.concatenate([np.stack([i, i + m, j], 1), np.stack([j, i + m, j + m], 1), np.stack([i + m, np.full(m, 2 * m), j + m], 1)])
            g = Piece(A @ R.T + c0, T, None, None)
            f = np.cross(g.P[T[:, 1]] - g.P[T[:, 0]], g.P[T[:, 2]] - g.P[T[:, 0]])
            if (f * (g.P[T].mean(1) - g.P.mean(0))).sum() < 0:
                T = T[:, ::-1]
            g = Piece(g.P, T, None, None).flat(np.r_[i, i, np.full(m, m)])
            out.append(made(g.P, g.T, g.N, g.P[:, [0, 2]], dark, 'leather', .7, bone((bones[1], 1))))
        # pulls at the top of the shaft
    return out


def seam_normals(p):
    """normals that do not break where the cloth's own numbers do"""
    _, i = np.unique(np.round(p.P / 1e-6).astype(np.int64), axis=0, return_inverse=True)
    return normals(p.P, p.T, i.ravel())


def neckerchief(t, over, colour, front=1.268):
    """rolled round the neck, knotted at her left, and hanging from side to side in deep slack folds to a point. `over`: a Drum of all it lies on"""
    d, nk = over.ease(3), t.neck_drum
    colour = np.asarray(colour, float)
    out = []
    # the roll: three soft turns of cloth, one over the other
    n = 48
    a = np.linspace(0, 2 * np.pi, n + 1)
    rows, shade = [], []
    for v in np.linspace(0, 1, 15):
        roll = np.sin(v * np.pi * 5 + .8 * np.sin(a + .6) + .5 * np.sin(a * 2))
        fr = .5 + .5 * np.cos(a)
        y = 1.568 - .012 * fr + .008 * np.sin(a) - v * (.018 + .058 * fr)
        rows.append(d.c + np.stack([np.sin(a), 0 * a, np.cos(a)], 1) * (np.maximum(nk.rad(a, 1.55 + 0 * a), np.minimum(nk.rad(a, y), nk.rad(a, 1.55 + 0 * a) + .02 * fr)) + .002 + .004 * fr + (.004 + .009 * fr) * np.sin(np.pi * v) ** .6 + (.002 + .0035 * fr) * roll + v * (.002 + .022 * fr))[:, None] + np.stack([0 * a, y, 0 * a], 1))
        shade.append(1 + .30 * roll)
    F = np.array(rows).reshape(-1, 3)
    out.append(sheet(rows, colour, 'linen', .84, t, loop=True, both=True, shade=np.concatenate(shade), W=kerchief_bones(F)))
    # the fall: it hangs inside the lapels, crossed by one raised fold from high on her left down to her right, and slacker ones under it
    m, k = 28, 26
    rows, shade = [], []
    u = np.linspace(-1, 1, m + 1)
    for v in np.linspace(0, 1, k + 1):
        y0 = 1.535 - (1.535 - front) * v
        half = np.interp(y0, [front, front + .02, 1.33, 1.39, 1.45, 1.53], [.002, .012, .034, .054, .066, .060])
        sag = 1 - u * u
        x = -.006 * v + u * half
        y = y0 - .022 * sag * (1 - v) + .026 * (1 - v) * u
        wave = v * 17 + 2.4 * u - 1.2 * sag * (1 - v)
        fold = np.sin(wave) * (1 - .25 * np.sin(wave)) * step(1.0, .74, v) * step(0, .08, v)
        ridge = np.exp(-((v - (.24 - .16 * u)) / .075) ** 2)
        p = np.array([d.at_x(a_, b_, .0) for a_, b_ in zip(x, y)])
        lie = np.interp(v, [0, .10, .3, 1], [.016, .024, .022, .010]) * (.62 + .38 * sag) + .010 * sag * np.sin(np.pi * min(1, v * 1.35)) * (1 - v * .5) + .017 * ridge * (.35 + .65 * sag)
        o = p - d.c
        o[:, 1] = 0
        o /= np.linalg.norm(o, axis=1, keepdims=True)
        rows.append(p + o * (lie + .0065 * (.4 + .6 * sag) * fold * (1 - ridge))[:, None])
        under = np.exp(-((v - (.36 - .16 * u)) / .05) ** 2)
        shade.append((1 + .34 * fold * (1 - ridge) + .22 * ridge - .48 * under) * (1 - .2 * (np.abs(u) > .96) - .2 * (v > .985)))
    out.append(sheet(rows, colour, 'linen', .84, t, both=True, shade=np.concatenate(shade), W=kerchief_bones(np.array(rows).reshape(-1, 3))))
    # the knot, and its two short ends
    a0 = .62
    way = np.array([np.sin(a0), 0, np.cos(a0)])
    c = d.c + way * (float(nk.rad(a0, 1.54)) + .046) + [0, 1.516, 0]
    across = np.array([way[2], 0, -way[0]])
    P, T, N, U = grid(12, 7, lambda p, q: c + across * .021 * np.sin(q * np.pi) * np.cos(p * 2 * np.pi) * (1 + .15 * np.sin(q * 9)) + np.array([0, .018 * np.cos(q * np.pi), 0]) + way * .018 * np.sin(q * np.pi) * np.sin(p * 2 * np.pi))
    if (N * (P - c)).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-12
    out.append(made(P, T[ok], N, U * .06, np.outer(1 + .3 * np.sin(U[:, 1] * 20 + U[:, 0] * 6), colour), 'linen', .84, kerchief_bones(P)))
    for lean, long_ in ((.55, .062), (-.10, .072)):
        rows, shade = [], []
        for v in np.linspace(0, 1, 7):
            w = .007 + .016 * v ** .7
            r = [c + across * (lean * long_ * v + q * w) + np.array([0, -.010 - long_ * v + .010 * abs(q) * (v > .9), 0]) + way * (.006 - .016 * v + .004 * np.sin(q * 4 + v * 3)) for q in np.linspace(-1, 1, 5)]
            rows.append(r)
            shade.append(1 + .3 * np.sin(np.linspace(-1, 1, 5) * 4 + v * 3))
        out.append(sheet(rows, colour, 'linen', .84, t, both=True, shade=np.concatenate(shade), W=bone((2, 1))))
    return out


def kerchief_bones(P):
    w = np.zeros((len(P), 28))
    k = step(1.44, 1.56, P[:, 1]) * .6
    w[:, 2], w[:, 3] = 1 - k, k
    return w


def collar(t, scarf, colour, spread=1., behind=1.):
    """the shirt's collar: it stands close about the scarf and turns over it in a narrow leaf with two short points; it never reaches the waistcoat"""
    q = joined([Piece(p.P, p.T, p.N) for p in scarf])
    d = Drum(q.P, q.T, cz=-.01, low=1.45, high=1.62, H=60).ease(2)
    wide = np.pi * .75
    a = np.linspace(-wide, wide, 49)
    b = np.pi - a  # round the back, from one point to the other
    back = 1 - np.abs(a) / wide
    tip = (1 - back) ** 5
    hang = behind * step(.42, .72, back)   # (behind it hangs over the notch of the shirt)
    ring = gaussian_filter(np.maximum.reduce([d.rad(b, y + 0 * a) for y in (1.55, 1.54, 1.53)]), 2)
    rows, shade = [], []
    for y, q, c in ((1.500 - .035 * back, .000, .5), (1.556 - .010 * tip, .003, .85), (1.564 - .012 * tip, .007, 1.08), (1.560 - .015 * tip, .012, 1.06), (1.546 - .020 * tip - .008 * hang, .015 + .003 * tip, 1.), (1.532 - .028 * tip - .020 * hang, .017 + .007 * tip + .005 * hang, .9)):
        r_, y = ring + q * spread, y + .012 * back
        rows.append(d.c + np.stack([np.sin(b) * r_, 0 * b + y, np.cos(b) * r_], 1))
        shade.append(np.full(len(a), c))
    return [turned(sheet(rows, np.asarray(colour) * 1.03, 'linen', .85, t, both=True, shade=np.concatenate(shade), W=kerchief_bones(np.array(rows).reshape(-1, 3))))]


# mm. reach: how far the brim goes; roll: up (or down) at the sides; dip: down in front and behind; wave: how uneven the brim is; taper, pinch,
# crease, dents, rise: the crown; plait: links in a plaited band
HATS = dict(
    rancher=dict(reach=142, roll=34, dip=8, tall=112, base=50, wave=4., pinch=.16, taper=30, rise=7, crease=15, dents=9, brim=dict(y=48, z=-76, rx=206, rz=206)),  # wide and pale: Walt's
    straw=dict(reach=112, roll=70, dip=22, tall=112, base=50, wave=9., pinch=.17, taper=34, rise=7, crease=15, dents=8, weave='canvas', brim=dict(y=46, z=-76, rx=170, rz=178)),  # Hester's: plaited straw, rolled at the sides
    sheriff=dict(reach=94, roll=84, dip=13, tall=122, base=49, wave=4., pinch=.20, taper=32, rise=7, crease=17, dents=9),
    drifter=dict(reach=186, roll=9, dip=9, tall=78, base=47, wave=4., pinch=.02, taper=24, rise=3, crease=1, dents=0),  # broad and flat, dipping in front
    bowler=dict(reach=42, roll=20, dip=3, tall=74, base=46, wave=0., pinch=0., taper=30, rise=26, crease=0, dents=0, brim=dict(y=43, z=-76, rx=108, rz=108)),
    flat=dict(reach=112, roll=5, dip=4, tall=74, base=48, wave=2., pinch=.02, taper=16, rise=2, crease=1, dents=0, brim=dict(y=43, z=-76, rx=178, rz=178)),
    stetson=dict(reach=104, roll=52, dip=14, tall=118, base=48, wave=4., pinch=.17, taper=30, rise=7, crease=16, dents=8, brim=dict(y=46, z=-76, rx=166, rz=172)),
    dandy=dict(reach=139, roll=20, dip=-20, tall=94, base=53, wave=5., pinch=.0, taper=20, rise=4, crease=3, dents=2, brim=dict(y=52, z=-76, rx=205, rz=205)),  # wide, flat, sure of itself: Jim's
    slouch=dict(reach=116, roll=-46, dip=4, tall=90, base=50, wave=12., pinch=.12, taper=28, rise=4, crease=6, dents=6, plait=26))  # old and soft: Amos's


def hat(colour, band, style='sheriff', fine=1.):
    """felt, in millimetres about the middle of the eyes: a crown pinched in front, a wide brim rolled up at the sides"""
    n = int(48 * fine)
    S = HATS[style]
    reach, roll, dip, tall, base = (S[k] for k in ('reach', 'roll', 'dip', 'tall', 'base'))

    def brim(u, t):
        a = u * 2 * np.pi
        x, z = np.sin(a), np.cos(a)
        r = t * t
        w = reach * t
        return np.array([(94 + w) * x, base + 2 * x + 3 * z + roll * r * r * np.abs(x) ** 2.8 - dip * r * z * z + S['wave'] * r * np.sin(3 * a + .5) - 3 * t, -76 + (112 + w * .80) * z])

    def crown(u, t):
        a = u * 2 * np.pi
        x, z = np.sin(a), np.cos(a)
        if 'crown' in S:
            return S['crown'](x, z, t, base, tall)
        pinch = np.exp(-((np.abs(a if a < np.pi else a - 2 * np.pi) - .55) / .34) ** 2) * step(.45, 1, t)
        r = 1 - S['pinch'] * pinch
        return np.array([(96 - S['taper'] * t * t - 6 * t * z) * x * r, base - 3 + 2 * x + 3 * z + tall * t - (8 + 20 * z * z) * t ** 3, -76 + (113 - 27 * t * t) * z * r - 6 * t])
    parts = []

    def felt(f, k, m=n, c=1., flip=False, weave=S.get('weave', 'felt'), col=colour, rough=.94, worn=0., shade=None):
        P, T, N, U = grid(m, k, f)
        if (N[:, 1].sum() < 0) != flip:
            T, N = T[:, ::-1], -N
        s = np.ones(len(P)) if shade is None else shade(U[:, 0], U[:, 1])
        parts.append(dict(P=P, T=T, N=N, U=U * [.62, .10], c=np.outer(s * c, col), weave=weave, rough=rough))
    k = max(.4, fine)
    felt(brim, int(7 * k + .5), shade=lambda u, t: 1 - .16 * np.exp(-(t / .08) ** 2) + .05 * np.sin(u * 19) * t + .06 * step(.9, 1, t))
# (one sheet of felt: its underside is the same sheet seen from below)
    rim = lambda u, t: brim(u, 1) + np.array([np.sin(u * 2 * np.pi) * 1.6 * np.sin(t * np.pi), -2.1 + 2.6 * np.cos(t * np.pi), np.cos(u * 2 * np.pi) * 1.6 * np.sin(t * np.pi)])
    P, T, N, U = grid(n, 3 if fine > .6 else 2, rim)
    out_ = P - np.array([0, 60, -76])
    if (N * out_).sum() < 0:
        T, N = T[:, ::-1], -N
    parts.append(dict(P=P, T=T, N=N, U=U * [.9, .01], c=np.tile(np.asarray(colour) * .9, (len(P), 1)), weave=S.get('weave', 'felt'), rough=.9))
    P, T, N, U = grid(n, int(8 * k + .5), crown)
    if (N * (P - [0, 90, -76])).sum() < 0:
        T, N = T[:, ::-1], -N
    parts.append(dict(P=P, T=T, N=N, U=U * [.6, .12], c=np.outer(1 + .05 * np.sin(U[:, 0] * 25 + 2) * U[:, 1], colour), weave=S.get('weave', 'felt'), rough=.94))

    def top(u, t):  # a crease along the crown, and a dent to each side of it
        e = crown(u, 1)
        x, z = e[0] * (1 - t), (e[2] + 82) * (1 - t)
        r = t
        rise = S['rise'] * np.sin(min(r * 2.4, 1) * np.pi / 2)
        dent = S['crease'] * np.exp(-(x / 13) ** 2) * step(0, .35, r) * step(-90, -40, z) + S['dents'] * np.exp(-((np.abs(x) - 42) / 14) ** 2) * np.exp(-((z - 40) / 26) ** 2) * step(0, .2, r)
        return np.array([x, e[1] * (1 - r) + (tall + base - 14) * r + rise - dent, z - 82])
    P, T, N, U = grid(n, int(6 * k + .5), top)
    if N[:, 1].sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6
    deep = np.exp(-(P[:, 0] / 12) ** 2) * U[:, 1]
    N = normals(P, T[ok])
    parts.append(dict(P=P, T=T[ok], N=N, U=P[:, [0, 2]] / 1000, c=np.outer(1 - .18 * deep, colour), weave=S.get('weave', 'felt'), rough=.94))

    def ribbon(u, t):
        e = crown(u, .035 + (.13 if 'plait' in S else .21) * t)
        o = 2.2 + 1.2 * np.sin(np.clip(t, 0, 1) * np.pi) ** .4
        if 'plait' in S:  # three thongs over and under one another
            o = 1.5 + np.sin(np.clip(t, 0, 1) * np.pi) ** .5 * (4 + 1.6 * np.sin(u * 2 * np.pi * S['plait'] + (6 if t > .5 else -6) * (t - .5)))
        return e + np.array([np.sin(u * 2 * np.pi), 0, np.cos(u * 2 * np.pi)]) * o
    many = S['plait'] * 5 if 'plait' in S and fine > .6 else n
    P, T, N, U = grid(many, 4 if fine > .6 else 2, ribbon)
    if (N * (P - [0, 60, -76])).sum() < 0:
        T, N = T[:, ::-1], -N
    s = 1 - .35 * (np.abs(U[:, 1] - .5) > .45)
    if 'plait' in S:
        s = s * (1 + .45 * np.sin(U[:, 0] * 2 * np.pi * S['plait'] + np.where(U[:, 1] > .5, 6, -6) * (U[:, 1] - .5)))
    parts.append(dict(P=P, T=T, N=N, U=U * [.6, .03], c=np.outer(s, band), weave='leather' if 'plait' in S else 'linen', rough=.6))
    for q in parts:  # to the head it sits on
        q['P'] = (q['P'] - [0, 0, -76]) * [.88, 1, .92] + [0, 0, -76]
        q['N'] = q['N'] / [.88, 1, .92]
        q['N'] /= np.linalg.norm(q['N'], axis=1, keepdims=True) + 1e-9
    return parts


def hat_brim(style='sheriff'):
    """the brim as a leaning oval, for the shade it throws on the face: mm"""
    if 'brim' in HATS[style]:
        return HATS[style]['brim']
    return dict(sheriff=dict(y=47, z=-76, rx=160, rz=168), drifter=dict(y=43, z=-76, rx=246, rz=240), slouch=dict(y=42, z=-76, rx=172, rz=180))[style]


def holster(t, colour, side=-1, y=.925, gun=True):
    """an open pouch on the thigh, hung from the belt; the revolver's grip shows"""
    from body import B
    W = bone((B['thighR' if side < 0 else 'thighL'], .72), (B['hips'], .28))
    out = []
    c = np.array([side * .221, y - .003, -.011])

    def pouch(u, v):
        a = u * 2 * np.pi
        w = np.interp(v, [0, .3, .8, 1], [.050, .044, .031, .024])
        d = np.interp(v, [0, .3, .8, 1], [.021, .019, .016, .013])
        lip = .018 * np.cos(a) * (1 - v)
        return c + np.array([np.sin(a) * d + side * .010 * v, -.215 * v + lip * (v < .02) + .0, np.cos(a) * w - .018 * v])
    P, T, N, U = grid(16, 7, pouch)
    if (N * (P - P.mean(0)) * [1, 0, 1]).sum() < 0:
        T, N = T[:, ::-1], -N
    s = 1 - .3 * (U[:, 1] < .02) - .3 * (U[:, 1] > .97) + .12 * np.sin(U[:, 0] * 12)
    out.append(made(P, T, N, U * [.13, .21], np.outer(s, colour), 'leather', .50, W, worn=.05))
    back = made(P - N * .0025, T[:, ::-1], -N, U * [.13, .21], np.asarray(colour) * .35, 'leather', .8, W)
    out.append(clip(back, y + .03 - (back.P[:, 1]) - .06))
    out.append(clip(back, back.P[:, 1] - (y - .06)))
    # the skirt it hangs from, up to the belt
    r = [[c + np.array([-side * .034 * (1 - v) - side * .014, .085 - .13 * v, (u - .5) * (.075 - .012 * v)]) for u in (np.linspace(0, 1, 5) if side < 0 else np.linspace(1, 0, 5))] for v in (0, .5, 1) for k in (0,)]
    out.append(sheet(r, np.asarray(colour) * .8, 'leather', .55, t, W=W, both=True))
    P, T, N, U = tube([c + np.array([side * .0, -.06, z]) + np.array([side * x, 0, 0]) for x, z in ((.0215, -.034), (.0255, 0), (.0215, .034))], [(.003, .009)] * 3, 5)
    out.append(made(P, T, N, U * .1, np.asarray(colour) * .75, 'leather', .55, W))
    return out
