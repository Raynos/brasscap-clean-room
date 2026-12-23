"""Small mesh and picture helpers shared by the face tools. Millimetres, Y up, the face looks along +Z."""
import numpy as np
from PIL import Image


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def linear(x):
    return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)


def load(path, box=None):
    im = Image.open(path).convert('RGB')
    return linear(np.asarray(im.crop(box) if box else im, np.float32) / 255).astype(np.float32)


def save(path, a, raw=False):
    a = np.clip(a if raw else srgb(a), 0, 1)
    Image.fromarray((a * 255 + .5).astype(np.uint8)).save(path)


def weld(P, eps=1e-2):
    """one number per place in space, so a texture seam does not split a normal"""
    _, i = np.unique(np.round(P / eps).astype(np.int64), axis=0, return_inverse=True)
    return i.reshape(-1)


def normals(P, T, w=None):
    face = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    ids = T if w is None else w[T]
    N = np.zeros(((len(P) if w is None else w.max() + 1), 3))
    for k in range(3):
        for a in range(3):
            N[:, a] += np.bincount(ids[:, k], face[:, a], len(N))
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    return N if w is None else N[w]


def raster(xy, z, T, W, H):
    """nearest triangle and its three weights for each pixel; the larger z is nearer"""
    near, tri, bary = np.full(H * W, -1e9), np.full(H * W, -1, np.int64), np.zeros((H * W, 3))
    xy, z, T = np.asarray(xy, float), np.asarray(z, float), np.asarray(T, np.int64)
    c = xy[T]
    lo = np.maximum(np.floor(c.min(1)).astype(int), 0)
    hi = np.minimum(np.ceil(c.max(1)).astype(int), [W - 1, H - 1])
    d = (c[:, 1, 0] - c[:, 0, 0]) * (c[:, 2, 1] - c[:, 0, 1]) - (c[:, 2, 0] - c[:, 0, 0]) * (c[:, 1, 1] - c[:, 0, 1])
    size = np.maximum(hi - lo + 1, 0)
    todo = np.nonzero((np.abs(d) > 1e-12) & (size.min(1) > 0))[0]
    area = size[todo].prod(1)
    for part in np.split(todo, np.nonzero(np.diff(np.cumsum(area) // 3_000_000))[0] + 1):  # every pixel of every box, some millions at a time
        n = size[part].prod(1)
        t = np.repeat(part, n)
        k = np.arange(len(t)) - np.repeat(np.cumsum(n) - n, n)
        x, y = lo[t, 0] + k % size[t, 0], lo[t, 1] + k // size[t, 0]
        q = c[t]
        X, Y = x + .5, y + .5
        u = ((q[:, 1, 0] - X) * (q[:, 2, 1] - Y) - (q[:, 2, 0] - X) * (q[:, 1, 1] - Y)) / d[t]
        v = ((q[:, 2, 0] - X) * (q[:, 0, 1] - Y) - (q[:, 0, 0] - X) * (q[:, 2, 1] - Y)) / d[t]
        w = 1 - u - v
        m = (u >= -1e-5) & (v >= -1e-5) & (w >= -1e-5)
        b, t, at = np.stack([u, v, w], 1)[m], t[m], (y * W + x)[m]
        far = (b * z[T[t]]).sum(1)
        o = np.argsort(-far, kind='stable')
        at, first = np.unique(at[o], return_index=True)
        o = o[first]
        new = far[o] > near[at]
        at, o = at[new], o[new]
        near[at], tri[at], bary[at] = far[o], t[o], b[o]
    return tri.reshape(H, W), bary.reshape(H, W, 3), near.reshape(H, W)


def spread(values, T, tri, bary, fill=0.):
    """a value for each vertex, painted over the pixels of a raster"""
    m = tri >= 0
    out = np.full(tri.shape + values.shape[1:], fill, np.float32)
    b = bary[m] if values.ndim == 1 else bary[m][..., None]
    out[m] = (values[T[tri[m]]] * b).sum(1)
    return out


def sample(im, xy):
    """bilinear read of a picture at pixel places"""
    H, W = im.shape[:2]
    x, y = np.clip(xy[..., 0] - .5, 0, W - 1.001), np.clip(xy[..., 1] - .5, 0, H - 1.001)
    i, j = x.astype(int), y.astype(int)
    u, v = x - i, y - j
    if im.ndim == 3:
        u, v = u[..., None], v[..., None]
    return (im[j, i] * (1 - u) + im[j, i + 1] * u) * (1 - v) + (im[j + 1, i] * (1 - u) + im[j + 1, i + 1] * u) * v


def turn(P, degrees):
    """turn about the upright axis; at 45 the nose points to the picture's right, as on the sheets"""
    a = np.radians(degrees)
    return np.stack([P[:, 0] * np.cos(a) + P[:, 2] * np.sin(a), P[:, 1], P[:, 2] * np.cos(a) - P[:, 0] * np.sin(a)], 1)


def join(data, part):
    """the exporter's loops as plain vertices, split only where the texture is split"""
    P, lv, uv = data[part + '_pos'], data[part + '_loop_vert'], data[part + '_uv']
    key = np.concatenate([lv[:, None], np.round(uv * 65536).astype(int)], 1)
    _, i, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return P[lv[i]] * 1000, back.reshape(-1)[data[part + '_loop_tris']], uv[i], lv[i]


class Rbf:
    """a smooth warp through scattered moves, exact as `ease` goes to 0"""

    def __init__(self, X, D, core=9., ease=.6):
        m = np.concatenate([X, np.ones((len(X), 1))], 1)
        K = np.sqrt(((X[:, None] - X[None]) ** 2).sum(2) + core * core) - np.eye(len(X)) * ease
        n = m.shape[1]
        S = np.block([[K, m], [m.T, np.zeros((n, n))]])
        self.w = np.linalg.solve(S, np.concatenate([D, np.zeros((n, D.shape[1]))]))
        self.X, self.core = X, core

    def __call__(self, Q):
        out = np.empty((len(Q), self.w.shape[1]))
        k = len(self.X)
        for i in range(0, len(Q), 8000):
            q = Q[i:i + 8000]
            K = np.sqrt(((q[:, None] - self.X[None]) ** 2).sum(2) + self.core ** 2)
            out[i:i + 8000] = K @ self.w[:k] + np.concatenate([q, np.ones((len(q), 1))], 1) @ self.w[k:]
        return out


def behind(p, line, crown=None):
    """how far places lie behind a plain hairline, in mm: across the brow at `line`, round the temple, down before the ear, and to the nape"""
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    over = y - line + 12 * (np.minimum(x, 50) / 45) ** 4  # round over the brow, not a straight band
    beside = np.minimum(np.interp(y, [-30, 0, 30, line - 26, line], [-48, -41, -15, -4, 5]) - z, (y + 30) * 1.2)
    back = np.minimum(-92 - z, y + 58)
    return np.minimum(np.maximum(np.maximum(over, beside), back), 80)


SOFT = np.array([(-69, -8), (-67, 6), (-65, 17), (-58, 32), (-49, 46), (-38, 55), (-27, 59), (-17, 62), (-11, 63.5), (-4, 63.5), (9, 63), (22, 60), (35, 55), (46, 46), (56, 31), (64, 16), (66, 5), (68, -8)], float)


def wavy(x):
    """a young woman's hairline is no arc: how much farther back it lies here and there, in mm"""
    return 3.6 * np.sin(x * .125 + .7) + 2.4 * np.sin(x * .33 + 2.1) + 1.2 * np.sin(x * .8)


def swept(p):
    """how far places lie behind the hairline of hair combed back from a parting, in mm: a soft curve read off the approved picture"""
    from scipy.spatial import cKDTree
    q = p.reshape(-1, 3)
    line = np.stack([np.interp(np.linspace(0, len(SOFT) - 1, 400), np.arange(len(SOFT)), SOFT[:, i]) for i in (0, 1)], 1)
    far = cKDTree(line).query(q[:, :2])[0] * np.where(q[:, 1] > np.interp(q[:, 0], SOFT[:, 0], SOFT[:, 1]), 1, -1)
    back = np.minimum(q[:, 1] + 25 - np.clip(-60 - q[:, 2], 0, 60) * .7, 80)
    return np.where(q[:, 2] > -45, np.minimum(far, 80), back).reshape(p.shape[:-1])


def ears(P):
    """which points of the plain body (mm, before it is bent) are its ears"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    over = (y > 20) & (y < 34)  # the skull's width right above them: an ear is what stands out farther than that
    skull = np.interp(z, *(lambda c: (c, [x[over & (np.abs(z - q) < 6)].max() for q in c]))(np.arange(-120, -39, 10.)))
    return (x > skull + 1.2) & (y > -62) & (y < 16) & (z < -48) & (z > -104) | (x > 52) & (y > -50) & (y < 0) & (z < -58) & (z > -82)


def islands(T, n):
    """a number for each separate piece of the texture's layout, for each point"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1]


def layout(P, T, U):
    """The head alone, and a texture layout that spends its pixels on the face.

    Returns the triangles to keep and new texture places, with v running down the picture. The face stands upright
    and unmirrored; the mouth's inside and the eye sockets sit small in the lower corners.
    """
    part = islands(T, len(P))
    size = np.bincount(part[T[:, 0]], minlength=part.max() + 1)
    head = part[np.argmax(P[:, 2])]
    front = lambda i: (P[part == i].mean(0) * [0, 0, 1]).sum() > -45
    small = [i for i in np.argsort(-size) if i != head and size[i] > 20 and front(i) and P[part == i][:, 1].min() > -120][:3]
    uv = np.full((len(P), 2), -1.)
    a = U[part == head]
    a = np.stack([a[:, 1], a[:, 0]], 1)
    a = (a - a.min(0)) / np.ptp(a, 0)
    p = P[part == head]
    if np.corrcoef(a[:, 0], p[:, 0])[0, 1] < 0:
        a[:, 0] = 1 - a[:, 0]
    if np.corrcoef(a[:, 1], p[:, 1])[0, 1] > 0:
        a[:, 1] = 1 - a[:, 1]
    face = (p[:, 2] > -20) & (np.abs(p[:, 0]) < 68) & (p[:, 1] < 58) & (p[:, 1] > -122)
    for k, share in ((0, .68), (1, .72)):
        lo, hi = np.percentile(a[face, k], [1, 99])
        x = np.linspace(0, 1, 2001)
        soft = 1 / (1 + np.exp(-(x - lo) / .02)) / (1 + np.exp(-(hi - x) / .02))
        dense = 1 + soft * (share / (1 - share) * (1 - (hi - lo)) / (hi - lo) - 1)
        c = np.concatenate([[0], np.cumsum((dense[1:] + dense[:-1]) / 2)])
        a[:, k] = np.interp(a[:, k], x, c / c[-1])
    uv[part == head] = .004 + a * [.992, .932]
    for j, i in enumerate(small):
        b = U[part == i]
        uv[part == i] = (b - b.min(0)) / np.ptp(b, 0) * .056 + [.02 + .08 * j, .942]
    # the neck, in a low strip: both halves share it, so there is no seam at the back
    c = P[T].mean(1)
    neck = ~np.isin(part[T[:, 0]], [head, *small]) & (c[:, 1] > -205) & (np.abs(c[:, 0]) < 105) & (np.hypot(c[:, 0], c[:, 2] + 60) < 112) & (c[:, 1] < 0)
    i = np.unique(T[neck])
    uv[i] = np.stack([.30 + .68 * np.abs(np.arctan2(P[i, 0], P[i, 2] + 75)) / np.pi, .945 + .05 * np.clip((-60 - P[i, 1]) / 150, 0, 1)], 1)
    keep = np.isin(part[T[:, 0]], [head, *small]) | neck
    return keep, uv
