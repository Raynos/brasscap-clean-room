"""Dandy Jim Pettibone (docs/v3/art/cast/jim.jpg): a velvet frock coat with painted gold scrollwork, a cream waistcoat, a wing
collar over a yellow neck cloth, and one teal plume. Metres in the game's rest pose; what is worn on the head in millimetres
about the middle of the eyes.
"""
import copy

import numpy as np

import coat
import wear
from body import SX
from kit import grid
from mesh import normals
from town import Limb, cover_of, dickey, flat_collar, lapels, neck_cloth
from wear import Drum, bone, buckle, kerchief_bones, sheet, strap, take, turned

HIPS, SPINE = 0, 1
LONG = .15    # metres of one turn of the scrollwork (src/chars/folk/grain-pixels.ts draws it)
CORD = .16    # up to here across the picture there is only the cord at its edge


def scrolled(p, m, along='rows', flip=False, room=(.03, .86), loop=False, y=None):
    """paint the scrollwork on a sheet made of rows of m points: no new triangles, only another picture and its own mapping.
    `along`: the band runs from 'rows' to rows, or along each 'row'. The cord lies where the count begins, or at the end if `flip`"""
    k = len(p.P) // m
    Q = p.P.reshape(k, m, 3)
    if along == 'row':
        Q = Q.swapaxes(0, 1)
    n, w = Q.shape[:2]
    x = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[:, w // 2], axis=0), axis=1))]
    turns = x[-1] / LONG
    x = x / x[-1] * (max(1, round(turns)) if loop else turns)
    if y is None:
        y = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=2), 1)], 1)
        y = y / np.maximum(y[:, -1:], 1e-6)
        y = room[0] + (room[1] - room[0]) * (1 - y if flip else y)
    else:
        y = np.broadcast_to(np.asarray(y, float), (n, w))
    U = np.stack([np.repeat(x[:, None], w, 1), y], 2)
    if along == 'row':
        U = U.swapaxes(0, 1)
    p.U = U.reshape(-1, 2).copy()
    p.more['stuff'][:, 0] = wear.WEAVE['braid'] / 255
    p.fine = p.apart = True
    return p


def edged(p, m, side, cols, rows):
    """a skirt of the coat, cut into its front edge, its hem and the rest, so that the first two can carry the scrollwork"""
    k = len(p.P) // m
    r, c = np.divmod(np.arange(len(p.P)), m)
    c = c if side > 0 else m - 1 - c   # 0 at the front edge
    out = []
    front = take(p, c <= cols)
    out.append(scrolled(front, cols + 1, flip=side < 0))
    low = take(p, (c >= cols) & (r >= k - 1 - rows))
    out.append(scrolled(low, m - cols, along='row', flip=True))
    rest = take(p, (c >= cols) & (r <= k - 1 - rows))
    rest.fine = rest.apart = True   # (it shares its edge with them)
    return out + [rest]


def wing_collar(t, colour, level):
    """starched: it stands close round the neck, the cloth is tied about its foot, and its two points are turned out in front"""
    d = t.neck_drum
    n = (48, 26, 12)[level]
    wide = np.pi * .945
    a = np.linspace(-wide, wide, n + 1)
    b = np.pi - a   # round the back, from one point to the other
    tip = (np.abs(a) / wide) ** 5
    ring = np.maximum.reduce([d.rad(b, y + 0 * a) for y in (1.56, 1.545, 1.53)]) + .004
    rows, shade = [], []
    for y, o, s in ((1.492, .000, .6), (1.545, .002, .9), (1.584 - .004 * tip, .006 + .004 * tip, 1.08), (1.584 - .008 * tip, .009 + .010 * tip, 1.05), (1.566 - .016 * tip, .010 + .014 * tip, .8)):
        r = ring + o
        rows.append(d.c + np.stack([np.sin(b) * r, 0 * b + y, np.cos(b) * r], 1))
        shade.append(np.full(n + 1, s))
    return turned(sheet(rows, colour, 'linen', .8, t, both=True, shade=np.concatenate(shade), W=kerchief_bones(np.array(rows).reshape(-1, 3))))


def shirt_cuffs(t, colour, level):
    """two fingers of white below the velvet"""
    out = []
    n = (20, 12, 7)[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    for s, bones in ((1, (6, 7)), (-1, (9, 10))):
        own = t.W[:, list(bones)].sum(1) > .5
        cz = t.P[(t.W[:, bones[0]] > .7) & (t.P[:, 1] < 1.0)][:, 2].mean()
        d = Drum(t.P, t.T[own[t.T].all(1)], cx=s * SX, cz=cz, low=.88, high=1.08, H=60).ease(2)
        rows = [d.at(a, 0 * a + max(y, .945), o) * [1, 0, 1] + np.stack([0 * a, 0 * a + y, 0 * a], 1) for y, o in ((.985, .010), (.945, .0105), (.932, .0095), (.931, .004))]
        out.append(turned(sheet(rows, colour, 'linen', .8, t, loop=True, both=True, shade=np.repeat([.6, 1., 1.05, .5], n + 1), W=np.tile(bone((bones[0], .8), (bones[1], .2)), (4 * (n + 1), 1))), cx=s * SX, cz=cz))
    return out


def jim(t, c, level):
    """a duelist who dresses for it"""
    front = coat.shirt_front(t, c['shirt'], c['brass'])[:1]
    vest = wear.waistcoat(t, c['vest'], star=False, brass=c['brass'])[:7]   # (its pockets and back strap lie under the coat)
    for p in vest[:1]:   # figured silk, its pattern running up and down
        p.U = p.U[:, ::-1] * [.45, 1.1]
        p.more['stuff'][:, 0] = wear.WEAVE['brocade'] / 255
    v = wear.clip(vest[0], 1.424 - vest[0].P[:, 1])   # (higher up its edge came out between lapel and collar)
    vest[0] = v
    # (its own turned collar stops under the coat's lapels: the notch of it stood out over them)
    vest[1:3] = [wear.clip(p, np.minimum(np.interp(p.P[:, 1], [1.02, 1.12, 1.25, 1.42, 1.5], [.074, .070, .068, .084, .086]) + .004 - np.abs(p.P[:, 0]), 1.424 - p.P[:, 1])) for p in vest[1:3]]
    legs = wear.trousers(t, c['trousers'])
    parts = front + vest + legs + wear.boots(t, c['boots'])
    d = Drum(legs[0].P, legs[0].T, cz=-.01, low=.8, high=1.1, H=120).ease(3)
    parts += [strap(d, t, .985, .995, .046, .044, c['belt'], out=.009, n=(40, 30, 14)[level])]
    if level < 2:
        parts.append(buckle(d.at(0., .985, .018), [0, 0, 1], .062, .054, .0045, c['brass'], t))
    parts += wear.holster(t, c['belt'])   # (it is under the coat: what matters is that his hand has somewhere to go)
    # the coat stands open the width of the waistcoat, all the way down
    stands = lambda y: (np.interp(y, [.4, .7, 1.05, 1.25, 1.42, 1.5], [.62, .56, .50, .46, .56, .60]),) * 2
    over = coat.coat(t, c['coat'], level, cut=dict(open=stands, hem=.36, flare=.075, weave='wool'))
    n = (26, 14, 7)[level]

    def paint(p, m, **how):
        if level < 2:
            return scrolled(p, m, **how)
        p.more['color'][:, :3] = p.more['color'][:, :3] * .8 + c['braid'] * .2   # (so far off it is a wash of gold)
    for i in (1, 3):   # the turned cuffs
        paint(over[i], 21 if level < 2 else 11, along='row', loop=True, room=(.03, .97))
    body, skirts = over[4], over[5:7]
    d = cover_of(front + vest[:1] + [body] + skirts, low=.74).ease(2)
    edge = lambda y: float(np.interp(y, [1.02, 1.12, 1.25, 1.42, 1.5], [.074, .070, .068, .084, .086]))
    wide = lambda y: float(np.interp(y, [1.02, 1.14, 1.25, 1.37, 1.425, 1.43, 1.50], [.026, .028, .056, .086, .094, .062, .056]))
    turned_ = lapels(t, d, c['coat'], 'wool', edge, wide, 1.478, 1.02, level)
    m = len(turned_[0].P) // ((13, 8, 4)[level] + 1)
    for s, p in zip((1, -1), turned_):   # the cord on the outer edge
        paint(p, m, flip=s > 0)
    fold = flat_collar(t, over[:5] + turned_, c['coat'], 'wool', level, broad=.062)
    rows = 7
    if level < 2:
        paint(fold, len(fold.P) // rows, along='row', y=[CORD] * (rows - 1) + [.03])
    parts += [over[0], over[1], over[2], over[3], body] + turned_ + [fold]
    for s, p in zip((1, -1), skirts):
        parts += edged(p, n + 1, s, (3, 2)[level], (2, 1)[level]) if level < 2 else [p]
    front.append(dickey(t, front, c['shirt'], level, high=1.552))   # (or skin and a dark notch show about the cloth)
    parts.append(front[-1])
    under = cover_of(front + vest[:1] + [t.neck], low=1.0)
    collar = wing_collar(t, c['shirt'], level)
    about = copy.copy(t)   # (the cloth goes round the collar, not the skin)
    about.neck_drum = copy.copy(t.neck_drum)
    about.neck_drum.r = t.neck_drum.r + .009
    scarf = neck_cloth(about, under, c['scarf'], level, knot=(.004, 1.524), long_=.20, out=.042)
    scarf[0].P[:, 1] -= .012 * wear.step(.02, -.05, scarf[0].P[:, 2])   # (behind it sits low, under the coat's own collar)
    for p in scarf + [collar]:
        p.fine = True
    return parts + scarf + [collar] + shirt_cuffs(t, c['shirt'], level)


# ---------------------------------------------------------------- on the hat

# from the boss on the right of the crown, up, over and down past the brim
SPINE_OF_IT = [[-66, 84, 22], [-98, 160, -2], [-165, 224, -34], [-245, 214, -66], [-314, 142, -92], [-346, 52, -104], [-322, -28, -108]]


def plume(colour, brass, fine=1.):
    """an ostrich feather: a broad soft vane, and strands that leave it and droop. One boss of brass holds it"""
    from hair import curve
    r = np.random.default_rng(12)
    n = max(7, int(26 * fine))
    L = curve(SPINE_OF_IT, n + 1)
    along = np.gradient(L, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    side = np.cross(along, [0, 0, 1.])
    side /= np.linalg.norm(side, axis=1)[:, None]
    face = np.cross(side, along)
    v = np.linspace(0, 1, n + 1)
    wide = 50 * np.sin(np.pi * np.clip(.10 + .84 * v, 0, 1)) ** .55
    out = []

    def lay(P, T, shade, rough=.8):
        N = normals(P, T)
        out.append(dict(P=P, T=T, N=N, U=np.stack([P[:, 0], P[:, 1]], 1) / 1000, c=np.outer(shade, colour), weave='strands', rough=rough))
    across = np.array([-1, -.55, 0, .55, 1]) if fine > .3 else np.array([-1, 0, 1.])
    w = len(across)
    P = np.array([L[i] + side[i] * wide[i] * h + along[i] * wide[i] * abs(h) * .75 + face[i] * 9 * (1 - h * h) for i in range(n + 1) for h in across])
    i, j = np.meshgrid(np.arange(w - 1), np.arange(n))
    q = (j * w + i).ravel()
    T = np.concatenate([np.stack([q, q + w, q + 1], 1), np.stack([q + 1, q + w, q + w + 1], 1)])
    lay(P, T, np.array([(.62 + .5 * abs(h)) * (1 + .18 * np.sin(i * 2.3 + h * 4)) for i in range(n + 1) for h in across]))
    many = int(150 * fine) if fine > .3 else 0
    s = np.linspace(0, 1, 5 if fine > .6 else 4)
    P, T, shade = [], [], []
    for k in range(many):
        a = (k + .5) / many
        f = a * n
        i = min(int(f), n - 1)
        at = lambda A: A[i] * (1 - f + i) + A[i + 1] * (f - i)
        h = 1 if k % 2 else -1
        far = at(wide[:, None])[0] * r.uniform(1.0, 1.5) + 4
        line = at(L) + np.outer(s ** .9, at(side)) * h * far + np.outer(.55 * s + .55 * s * s, at(along)) * far + np.outer(s * s, [0, -.26 * far, 0]) + np.outer(s, at(face)) * r.normal(0, 13)
        way = np.gradient(line, axis=0)
        flat = np.cross(way, at(face) + r.normal(0, .25, 3))
        flat /= np.linalg.norm(flat, axis=1)[:, None] + 1e-9
        half = r.uniform(3.2, 5.4) / max(fine, .5) * np.array([.7, 1, .95, .7, .15] if len(s) == 5 else [.7, 1, .8, .15])
        m = len(P) * 2 * len(s)
        P.append(np.stack([line - flat * half[:, None], line + flat * half[:, None]], 1).reshape(-1, 3))
        q = np.arange(len(s) - 1) * 2 + m
        T.append(np.concatenate([np.stack([q, q + 2, q + 1], 1), np.stack([q + 1, q + 2, q + 3], 1)]))
        shade.append(np.repeat(np.linspace(.7, 1.35, len(s)), 2) * r.uniform(.75, 1.2))
    if many:
        lay(np.concatenate(P), np.concatenate(T), np.concatenate(shade))
    # the boss: a dome with a rim, looking out from the crown
    o = np.array([-.62, .10, .78])
    o /= np.linalg.norm(o)
    u = np.cross([0, 1, 0], o)
    u /= np.linalg.norm(u)
    w = np.cross(o, u)
    c = np.array([-62, 80, 20.])
    line = np.array([[21, -6], [21, 3], [18, 6], [14, 4], [11, 9], [0, 12]] if fine > .3 else [[21, -4], [16, 6], [0, 11]], float)

    def f(a, t):
        k = t * (len(line) - 1)
        rad, up = (np.interp(k, np.arange(len(line)), line[:, i]) for i in (0, 1))
        return c + (u * np.cos(a * 2 * np.pi) + w * np.sin(a * 2 * np.pi)) * rad + o * up
    P, T, N, U = grid(max(8, int(20 * fine)), len(line) - 1, f)
    if (N * (P - c + o * 10)).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6
    out.append(dict(P=P, T=T[ok], N=N, U=U * .03, c=np.tile(brass, (len(P), 1)), weave='plain', rough=.32, metal=1.))
    return out
