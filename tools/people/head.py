"""A whole head from a fitted skin: rims of the lids and lips, the mouth's inside, teeth, tongue, eyes and lashes.

Millimetres about the middle of the eyes, before the person's own size is laid on.
"""
import numpy as np

import base_planes
from bases import loops
from kit import MOVES, Piece, grid, joined, tube
from mesh import normals
from wrap import split, uv

SKIN, EYE_L, EYE_R, TOOTH, GUM = 0, 1, 2, 3, 4


def part(k, n, open_=1., thin=0.):
    return np.broadcast_to(np.array([k / 255, open_, thin, 0]), (n, 4)).copy()


def rim_rows(ring, P):
    """for a closed ring round an opening: which points are on its upper edge, and how far along from the nose out"""
    q = P[ring]
    a, b = q[np.argmin(np.abs(q[:, 0]))], q[np.argmax(np.abs(q[:, 0]))]
    along = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    line = a + (b - a) * along[:, None]
    return q[:, 1] > line[:, 1], along


def shut_well(P, moves, eyes, radius, rings):
    """a lid that blinks meets the other lid along its whole length, and no lid cuts into the ball"""
    out = dict(moves)
    for name, c, ring in zip(('blinkL', 'blinkR'), eyes, rings):
        d = moves[name].astype(float).copy()
        q = P[ring] + d[ring]
        up, along = rim_rows(ring, P)
        low = ring[~up]
        o = np.argsort(along[~up])
        goal = np.stack([np.interp(along[up], along[~up][o], (P[low] + d[low] * .5)[o][:, i]) for i in range(3)], 1)
        fix = goal + [0, -.25, .1] - q[up]
        reach = np.linalg.norm(P[:, None] - P[ring[up]][None], axis=2)
        w = np.exp(-(reach / 3.) ** 2) + 1e-9
        much = np.linalg.norm(d, axis=1) / np.linalg.norm(d, axis=1).max()
        nearest = reach.min(1)
        above = np.clip((P[:, 1] - (P[ring[~up]][:, 1].min() - 1)) / 2, 0, 1)
        d += (w[..., None] * fix[None]).sum(1) / w.sum(1)[:, None] * (np.exp(-(nearest / 6) ** 2) * np.clip(much * 1.6, 0, 1) * above)[:, None]
        d[ring[~up]] = moves[name][ring[~up]] * .5
        out[name] = d
    return out


def outside(P, was, eyes, radius, bulge=.6):
    """keep the lids on the outside of the ball and its cornea"""
    P = P.copy()
    edge = np.arcsin(min(.9, 6.4 / radius))
    for c in eyes:
        d, d0 = P - c, was - c
        r, r0 = np.linalg.norm(d, axis=1), np.linalg.norm(d0, axis=1)
        lid = (r0 < radius * 1.32) & (d[:, 2] > radius * .15) & (r < radius * 1.6)
        over = bulge * np.clip(1 - (np.arccos(np.clip(d[:, 2] / r, -1, 1)) / edge) ** 2, 0, 1)
        need = radius + over + np.clip(r0 - radius, .35, .9)
        P += d / r[:, None] * np.where(lid, np.maximum(need - r, 0), 0)[:, None]
    return P


def ball(c, radius, side, fine=1):
    """an eye: a ball with its raised cornea in front; the texture places are millimetres across the front, 40 to the whole"""
    iris = 6.2
    edge = np.arcsin(iris / radius)
    n, k = (20, 9) if fine else (10, 5)

    def f(u, v):
        a = (v ** 1.35) * np.pi * .52
        x = 1 - (a / edge) ** 2 if a < edge else 0
        r = radius + .6 * x * x * (3 - 2 * x)
        b = u * 2 * np.pi
        return r * np.sin(a) * np.cos(b), r * np.sin(a) * np.sin(b), r * np.cos(a)
    P, T, N, _ = grid(n, k, f)
    T = T[:, [0, 2, 1]] if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * P[T].mean(1)).sum() < 0 else T
    T = T[np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6]
    N = normals(P, T)
    N[P[:, 2] > radius + .58] = [0, 0, 1]
    return Piece(P + c, T, N, P[:, :2] / 40 + .5, part=part(EYE_L if side > 0 else EYE_R, len(P)))


def teeth(seam, width, upper, hinge):
    """one row of teeth and its gum on a horseshoe; the lower row goes with the jaw"""
    out = []
    sizes = np.array([8.6, 6.8, 7.6, 7.0, 7.0, 9.8, 9.2]) * (1 if upper else .82)
    sizes[0] *= 1 if upper else .75
    tall = np.array([10.2, 9.0, 9.8, 8.4, 8.0, 7.6, 7.0]) * (1 if upper else .9)
    front = seam + np.array([0, -2.6 if upper else -1.6, -8.5 if upper else -10.8])
    half, deep = width, 50.

    def arch(s):  # s: millimetres along from the middle
        t = np.linspace(0, 1, 200)
        x, z = half * np.sin(t * np.pi / 2) ** .9, -deep * (1 - np.cos(t * np.pi / 2)) ** 1.05
        L = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]
        return np.interp(s, L, x), np.interp(s, L, z)
    for side in (1, -1):
        s = 0.
        for w, h in zip(sizes, tall):
            (x0, z0), (x1, z1) = arch(s + .12), arch(s + w - .12)
            s += w
            mid = np.array([(x0 + x1) / 2, 0, (z0 + z1) / 2])
            along = np.array([x1 - x0, 0, z1 - z0])
            out_ = np.array([-along[2], 0, along[0]])
            out_ = out_ / np.linalg.norm(out_) * (1 if out_ @ [mid[0], 0, 30] > 0 else -1)
            y = 1 if upper else -1

            def f(u, v):  # a rounded shell: across the tooth and from its edge to its neck
                c = (u - .5) * 2
                b = np.sin(np.clip(v, 0, 1) * np.pi * .5) ** .5
                d = 1.5 * (1 - abs(c) ** 2.6) * (.55 + .45 * b) - 1.6 * (1 - b)
                return mid + along * .5 * c * (.98 - .10 * v ** 2) + out_ * (d - .8 * v) + [0, y * (h * v - .5 * (1 - abs(c) ** 4) * (v < .01)), 0]
            P, T, N, U = grid(4, 3, f, loop=False)
            P = P * [side, 1, 1]
            N = normals(P, T)
            if (N * (out_ * [side, 1, 1])).sum() < 0:
                T, N = T[:, ::-1], -N
            out.append(Piece(P + front, T, N, part=part(TOOTH, len(P))))
        # the gum over the necks of the teeth

        def gum(u, v):
            x, z = arch(u * sizes.sum())
            (x1, z1), (x0, z0) = arch(u * sizes.sum() * .98 + .5), arch(u * sizes.sum() * .98)
            o = np.array([-(z1 - z0), 0, x1 - x0])
            o = o / (np.linalg.norm(o) + 1e-9) * (1 if o @ [x + 1, 0, 60] > 0 else -1)
            h = np.interp(u * sizes.sum(), np.cumsum(sizes) - sizes / 2, tall) * .84 - .7 * np.cos(u * 14 * np.pi)
            return np.array([x, 0, z]) + o * (1.5 * np.sin(min(v * 1.6, 1) * np.pi / 2) - .6 - 2 * v) + [0, (1 if upper else -1) * (h + 7 * v), 0]
        P, T, N, U = grid(14, 3, gum, loop=False)
        P = P * [side, 1, 1]
        N = normals(P, T)
        if (N[:, 2]).sum() < 0:
            T, N = T[:, ::-1], -N
        out.append(Piece(P + front, T, N, part=part(GUM, len(P))))
    if not upper:  # the tongue lies between the lower teeth

        def f(u, v):
            a, b = u * 2 * np.pi, v * np.pi * .62
            return 17 * np.sin(b) * np.cos(a) * (1 - .25 * np.sin(a) * np.sin(b)), 8 * np.cos(b) - 3 - .8 * np.exp(-(np.sin(b) * np.cos(a) * 6) ** 2) * (b < 1.2), 24 * np.sin(b) * np.sin(a)
        P, T, N, U = grid(12, 5, f)
        if N[:, 1].sum() < 0:
            T, N = T[:, ::-1], -N
        out.append(Piece(P + front + [0, 1.2, -31], T, N, part=part(GUM, len(P))))
    p = joined(out)
    return p


def rigid(A, B):
    """the turn and move that best takes A to B"""
    a, b = A.mean(0), B.mean(0)
    u, _, v = np.linalg.svd((A - a).T @ (B - b))
    R = (u @ np.diag([1, 1, np.sign(np.linalg.det(u @ v))]) @ v)
    return lambda q: (q - a) @ R + b


def flesh(kind, data, eye_iris=6.2):
    """skin, rims, mouth, eyes. Returns the piece, the eyes, their radius, the lids' edges and the middle of the mouth"""
    if kind == 'F':
        P, T, index, planes = base_planes.build()
        moves = base_planes.spread_moves(index, len(P), base_planes.moves())
        eyes, radius = np.array([base_planes.EYE, base_planes.EYE * [-1, 1, 1]]), base_planes.RADIUS
        names = {p: i for i, p in enumerate(dict.fromkeys(planes))}
        plane = np.array([names[p] for p in planes])
    else:
        P, T, eyes, radius = data['P'].astype(float), data['T'].astype(int), data['eyes'], float(data['radius'])
        moves = {k: data['m_' + k].astype(float) for k in MOVES}
        plane = None
    rings = [r for r in loops(T) if len(r) > 5]
    eye_rings = [min(rings, key=lambda r: np.linalg.norm(P[r].mean(0) - e - [0, 0, 8])) for e in eyes]
    mouth_ring = min(rings, key=lambda r: np.linalg.norm(P[r].mean(0) - [0, -64, 22]))
    was = P.copy()
    if kind != 'F':
        P = outside(P, was, eyes, radius)
        moves = shut_well(P, moves, eyes, radius, eye_rings)
        for k in MOVES:
            moves[k] = outside(P + moves[k], P, eyes, radius) - P
    skin = Piece(P, T, normals(P, T), moves=moves, part=part(SKIN, len(P)))
    if kind == 'F':
        skin.U = uv(P / 1.04)
        skin = skin.flat(plane)
        old, F, U = None, None, None
    else:
        old, F, U = split(P, T)
        skin = Piece(P[old], F, skin.N[old], U, {k: v[old] for k, v in moves.items()}, part=part(SKIN, len(old)))
    pieces = [skin]
    # the edge of each lid turns in to the ball
    lids = []
    for e, ring in zip(eyes, eye_rings):
        m = len(ring)
        q = P[ring]
        d = q - e
        inner = e + d / np.linalg.norm(d, axis=1)[:, None] * (radius - .5) - [0, 0, .6]
        up, _ = rim_rows(ring, P)
        inner[:, 1] += np.where(up, .8, -.8)
        A = np.concatenate([q, inner])
        i = np.arange(m)
        j = (i + 1) % m
        t = np.concatenate([np.stack([i, i + m, j], 1), np.stack([j, i + m, j + m], 1)])
        mv = {k: np.concatenate([v[ring], v[ring]]) for k, v in moves.items()}
        n = normals(A, t)
        if (np.cross(A[t[:, 1]] - A[t[:, 0]], A[t[:, 2]] - A[t[:, 0]]) * (e + [0, 0, radius] - A[t].mean(1))).sum() < 0:
            t, n = t[:, ::-1], -n
        rim = Piece(A, t, n, np.concatenate([uv(q / (1.04 if kind == 'F' else 1))] * 2), mv, part=part(SKIN, 2 * m, .8))
        pieces.append(rim)
        u, along = rim_rows(ring, P)
        lids.append([np.polyfit((q[s][:, 0] - e[0]) / 1000, (q[s][:, 1] - e[1]) / 1000, 2)[::-1] for s in (u, ~u)])
    # the lips turn in and run back into a dark bag
    q, m = P[mouth_ring], len(mouth_ring)
    c = q.mean(0)
    rows, weights = [q], [1.]
    for back, close, w in ((2.5, 1.02, 1.), (8., 1.12, .95), (22., 1.05, .6), (44., .6, .25)):
        r = (q - c) * [close, 1, close] + c - [0, 0, back]
        r[:, 1] += np.where(q[:, 1] > c[1], 1, -1) * np.interp(back, [0, 3, 10, 22, 44], [0, 1.4, 10, 15, 6]) * np.clip(1 - (np.abs(q[:, 0] - c[0]) / (np.abs(q[:, 0] - c[0]).max() + 1)) ** 2, 0, 1)
        rows.append(r)
        weights.append(w)
    A = np.concatenate(rows)
    i = np.arange(m)
    j = (i + 1) % m
    t = np.concatenate([np.concatenate([np.stack([i + k * m, i + (k + 1) * m, j + k * m], 1), np.stack([j + k * m, i + (k + 1) * m, j + (k + 1) * m], 1)]) for k in range(len(rows) - 1)])
    if (np.cross(A[t[:, 1]] - A[t[:, 0]], A[t[:, 2]] - A[t[:, 0]]) * (c - [0, 0, 14] - A[t].mean(1))).sum() < 0:
        t = t[:, ::-1]
    # shut at the back, and behind the lips seen from both sides: a wide mouth from the side must never look through her
    t = np.concatenate([t, np.stack([np.roll(i, -1) + (len(rows) - 1) * m, i + (len(rows) - 1) * m, np.full(m, len(A))], 1)])
    A = np.concatenate([A, [rows[-1].mean(0) - [0, 0, 3]]])
    n = normals(A, t)
    t = np.concatenate([t, t[:, ::-1]])
    bag = Piece(A, t, n, np.concatenate([np.tile(uv(q / (1.04 if kind == 'F' else 1)), (len(rows), 1)), uv(q[:1])]), {k: np.concatenate([v[mouth_ring] * w for w in weights] + [v[mouth_ring].mean(0, keepdims=True) * weights[-1]]) for k, v in moves.items()})
    bag.more['part'] = np.concatenate([part(SKIN, m, .7), part(GUM, m * (len(rows) - 1) + 1, .3)])
    pieces.append(bag)
    seam = np.array([0, np.median(q[np.abs(q[:, 0]) < 6][:, 1]), q[np.abs(q[:, 0]) < 6][:, 2].mean()])
    jaw = moves['jaw']
    firm = (np.abs(P[:, 0]) < 22) & (P[:, 1] < seam[1] - 20) & (P[:, 1] > seam[1] - 45) & (P[:, 2] > -5)
    go = rigid(P[firm], P[firm] + jaw[firm])
    wide = np.abs(q[:, 0]).max()
    top = teeth(seam, wide * 1.12, True, None)
    low = teeth(seam, wide * 1.04, False, None)
    low.moves = {'jaw': go(low.P) - low.P}
    pieces += [top, low]
    for e, s in zip(eyes, (1, -1)):
        pieces.append(ball(e, radius, s))
    return joined(pieces), dict(P=P, T=T, eyes=eyes, radius=radius, lids=lids, seam=seam, eye_rings=eye_rings, moves=moves)


def lashes(info, upper=26, lower=14, length=9., planes=False):
    """hairs along the lids, each a tapering blade; column 7 of the hair picture"""
    out = []
    r = np.random.default_rng(12)
    P, moves = info['P'], info['moves']
    for e, ring in zip(info['eyes'], info['eye_rings']):
        side = np.sign(e[0])
        up, along = rim_rows(ring, P)
        for which, n, L in ((up, upper, length), (~up, lower, length * .5)):
            o = np.argsort(along[which])
            idx, s = ring[which][o], along[which][o]
            A, t, U, mv, tan = [], [], [], {k: [] for k in moves}, []
            if planes:  # one dark band with a point at its outer end, as a painter would lay it
                if L < length:
                    continue
                m = 12
                at = np.linspace(.06, 1, m)
                wide = np.interp(at, [0, .5, .9, 1], [.7, 1.8, 2.5, .6])
                rows = [np.stack([np.interp(at, s, P[idx][:, i]) for i in range(3)], 1)]
                d = rows[0] - e
                d /= np.linalg.norm(d, axis=1)[:, None]
                base = rows[0] + d * .5
                tip = base + d * (wide * 1.1)[:, None] + np.stack([side * wide * .5 * at ** 2, wide * .45, 0 * at], 1)
                A = np.concatenate([base - [0, .35, 0], tip])
                i = np.arange(m - 1)
                t = np.concatenate([np.stack([i, i + 1, i + m], 1), np.stack([i + 1, i + m + 1, i + m], 1)])
                t = np.concatenate([t, t[:, ::-1]])
                mv = {k: np.tile(np.stack([np.interp(at, s, v[idx][:, i]) for i in range(3)], 1), (2, 1)) for k, v in moves.items()}
                out.append(Piece(A, t, np.tile([0, .3, .95], (len(A), 1)), None, mv, lock=np.tile([8 / 255, .5, .9, 0], (len(A), 1)), along=np.tile([1., 0, 0], (len(A), 1))))
                continue
            for k in range(n):
                a = np.clip((k + .5 + r.uniform(-.3, .3)) / n, .07, .99)
                root = np.array([np.interp(a, s, P[idx][:, i]) for i in range(3)])
                d = root - e
                d /= np.linalg.norm(d)
                y = 1 if L == length else -1
                l = L * (.55 + .5 * np.sin(np.pi * min(1, a * .75 + .18))) * r.uniform(.8, 1.1)
                way = d * .8 + [side * (.75 * a - .28) + r.normal(0, .08), y * .32, .15]
                way /= np.linalg.norm(way)
                mid = root + way * l * .5
                tip = root + way * l * .86 + np.array([0, y * l * .34, 0])
                across = np.cross(way, d)
                across /= np.linalg.norm(across)
                w = .34 if y > 0 else .24
                b = len(A)
                root = root + d * .3
                for q, v, ww in ((root, 0, w), (mid, .5, w * .75), (tip, 1, w * .1)):
                    for h in (-1, 1):
                        A.append(q + across * ww * h)
                        U.append([.5 + h * .4, v])
                        tan.append(way)
                        for kk, m_ in moves.items():
                            mv[kk].append([np.interp(a, s, m_[idx][:, i]) for i in range(3)])
                t += [[b, b + 1, b + 2], [b + 1, b + 3, b + 2], [b + 2, b + 3, b + 4], [b + 3, b + 5, b + 4]]
            A = np.array(A)
            out.append(Piece(A, t, np.tile([0, .5, .86], (len(A), 1)), U, {k: np.array(v) for k, v in mv.items()},
                             lock=np.tile([7 / 255, .5, .9, 0], (len(A), 1)), along=np.array(tan)))
    return joined(out)
