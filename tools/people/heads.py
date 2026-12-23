"""What is worn on a head and is not a brimmed hat (those are wear.hat): a head-scarf, a miner's cap with its lamp, spectacles.
Millimetres about the middle of the eyes, laid on the head's own skull. Each gives the same plain parts that wear.hat gives.
"""
import numpy as np

from hair import C, way
from kit import grid, tube
from mesh import normals


def part(P, T, N, U, c, weave, rough, metal=0., out=None):
    """`out`: the middle that its right side looks away from"""
    if out is not None and (N * (P - out)).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6
    c = np.asarray(c, float)
    return dict(P=P, T=T[ok], N=N, U=U, c=np.broadcast_to(c, (len(P), 3)).copy() if c.ndim == 1 else c, weave=weave, rough=rough, metal=metal)


def on(skull, az, y, lift):
    """the place `lift` off the skull at a turn (degrees, 0 ahead, + to their left) and a height"""
    az, y, lift = np.broadcast_arrays(np.asarray(az, float), np.asarray(y, float), np.asarray(lift, float))
    r = 90. + 0 * y
    for _ in range(8):
        el = np.degrees(np.arcsin(np.clip((y - C[1]) / r, -.98, .98)))
        r = skull(way(az, el)) + lift
    return C + way(az, el) * r[..., None]


# ---------------------------------------------------------------- Sam's head-scarf

SCARF = (57., 38., 4.)  # the middle of the band ahead, over the ears, behind


def scarf_height(az):
    a = np.abs((np.asarray(az, float) + 180) % 360 - 180)
    return np.interp(a, [0, 40, 90, 140, 180], [SCARF[0], SCARF[0] - 3, SCARF[1], SCARF[2] + 10, SCARF[2]])


def headscarf(skull, colour, band, fine=1., half=17., tie=62.):
    """a cloth wound twice round the head and knotted at the left temple, its two ends standing out; or, tied behind, hanging down"""
    n, k = (60, 9) if fine > .6 else (28, 5) if fine > .3 else (14, 2)
    u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, k + 1))
    az = u * 360 - 180
    fold = np.sin(v * np.pi * 3.2 + .9 * np.sin(np.radians(az) * 2 + 1) + .5 * np.sin(np.radians(az) * 5))
    wide = half * (1 + .12 * np.sin(np.radians(az) * 3)) * (1 - .35 * np.exp(-((az - tie) / 14) ** 2))
    y = scarf_height(az) + (.5 - v) * 2 * wide
    P = on(skull, az, y, 1.5 + 5.5 * np.sin(np.pi * np.clip(v, .02, .98)) ** .5 + 1.7 * fold * np.sin(np.pi * v)).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n), np.arange(k))
    a = (j * (n + 1) + i).ravel()
    T = np.concatenate([np.stack([a, a + 1, a + n + 1], 1), np.stack([a + 1, a + n + 2, a + n + 1], 1)])
    U = np.stack([u.ravel() * .55, v.ravel() * .05], 1)
    out = [part(P, T, normals(P, T), U, np.outer((1 + .26 * fold * np.sin(np.pi * v)).ravel(), colour), 'linen', .88, out=C)]
    c = on(skull, tie, float(scarf_height(tie)) - 1, 10. if half > 12 else 7.)
    small = min(1, half / 13)
    o = way(tie, 6.)
    s = np.array([o[2], 0, -o[0]])
    P, T, N, U = grid(12 if fine > .6 else 6, 7 if fine > .6 else 3, lambda p, q: c + small * (s * 9 * np.sin(q * np.pi) * np.cos(p * 2 * np.pi) + np.array([0, 13 * np.cos(q * np.pi), 0]) + o * 9 * np.sin(q * np.pi) * np.sin(p * 2 * np.pi) * (1 + .15 * np.sin(q * 9))))
    out.append(part(P, T, N, U * .05, np.outer(1 + .2 * np.sin(U[:, 1] * 22 + U[:, 0] * 6), colour), 'linen', .88, out=c))
    m, k = (6, 10) if fine > .6 else (4, 5) if fine > .3 else (2, 2)
    behind = abs(tie) > 120
    for up, long_, turn in ((-2.5, 25, .95), (-2.9, 19, -.80)) if behind else ((.42, 88, .30), (-.50, 80, -.12)):
        # each end: narrow at the knot, broad in the middle, a point at the tip
        d = np.array([o[0], 0, o[2]]) + s * turn
        d /= np.linalg.norm(d)
        rows, shade = [], []
        for t in np.linspace(0, 1, k + 1):
            mid = c + o * 5 + d * long_ * t + np.array([0, up * long_ * t - 14 * t * t * (1 if up > 0 else -.4), 0])
            w = 4 + 13 * np.sin(np.pi * min(1, t * .92 + .06)) ** 1.2 * (1 - .15 * t)
            if t == 1:
                w = .6
            r = [mid + (s * q * w * .72 + o * 2.2 * np.sin(q * 3.4 + t * 4)) * small if behind else mid + np.array([0, 1, 0]) * q * w * (1 if up > 0 else 1) - d * q * w * up * .8 + s * 3.5 * np.sin(q * 3.4 + t * 4) for q in np.linspace(-1, 1, m + 1)]
            rows.append(r)
            shade.append(1 + .25 * np.sin(np.linspace(-1, 1, m + 1) * 3.4 + t * 4))
        P = np.array(rows).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(m), np.arange(k))
        a = (j * (m + 1) + i).ravel()
        T = np.concatenate([np.stack([a, a + 1, a + m + 1], 1), np.stack([a + 1, a + m + 2, a + m + 1], 1)])
        N = normals(P, T)
        if (N @ s).sum() > 0:
            T, N = T[:, ::-1], -N
        out.append(part(P, T, N, P[:, :2] / 1000, np.outer(np.concatenate(shade), colour), 'linen', .88))
    return out


# ---------------------------------------------------------------- Wen's cap, lamp and spectacles

def cap_edge(P):
    """how high the cap's edge lies over a place: above the brow, over the ears, low at the back"""
    return np.interp(P[..., 2], [-180, -130, -76, -20, 30], [-22, -2, 24, 42, 50])


def lamp_cap(skull, colour, band, fine=1., lamp=True, peak_=42., drop=13., full=13., square=0., panels=8, weave="felt", stiff=None, tall=0., top_=5.):
    """a soft felt cap cut close, with a short peak, a band with a button to each side, and a brass oil lamp at its front.
    Other caps are cut from it: how far the peak goes and drops, how `full` the crown is, how `square` its shoulder, and what
    colour of leather a `stiff` peak is; a `tall` crown goes straight up to that height above the eyes, and is flat on top"""
    n, k = (48, 10) if fine > .6 else (24, 5) if fine > .3 else (12, 3)
    az = np.linspace(-180, 180, n + 1)
    low = np.array([float(cap_edge(on(skull, a, 25., 4.))) for a in az])
    for _ in range(3):
        low = cap_edge(on(skull, az, low, 4.))

    def dome(u, v):
        a = u * 360 - 180
        y0 = np.interp(a, az, low)
        if tall:
            p0 = on(skull, a, y0, 7.)
            o, w = way(a, 0.), min(1, v / .6)
            top = p0 + o * 7 * w + np.array([0, (tall - 4 - y0) * w, 0])
            if v <= .6:
                return top
            s = (v - .6) / .4
            mid = np.array([0, tall, C[2] + 4])
            q = top + (mid - top) * [s, 0, s]
            q[1] = tall - 4 + 4 * np.sin(np.pi / 2 * min(1, s * 5)) - 3 * s ** 2
            return q
        # from the band up over a full crown that leans back; it puffs out over the band
        p0 = on(skull, a, y0, 6.)
        e0 = np.degrees(np.arcsin((p0[1] - C[1]) / np.linalg.norm(p0 - C)))
        el = e0 + (90 - e0) * v
        d = way(a, el)
        puff = 6 + full * np.sin(np.pi * min(1, v * 1.25)) ** .7 * (1 - .4 * v) + top_ * v + square * np.exp(-((el - 56) / 15) ** 2)
        return C + d * (float(skull(d)) + puff + 1.2 * np.sin(np.radians(a) * panels) * np.sin(np.pi * v))
    P, T, N, U = grid(n, k, dome)
    seam = (.5 + .5 * np.cos(U[:, 0] * 2 * np.pi * panels)) * (panels > 0)
    out = [part(P, T, N, U * [.6, .15], np.outer(1 - .22 * np.maximum(0, seam - .93) / .07 * (U[:, 1] > .12), colour), weave, .95, out=C)]

    def ring(u, v):
        a = u * 360 - 180
        return on(skull, a, np.interp(a, az, low) - 4 + 17 * v, 8.5 + 1.8 * np.sin(np.pi * v))
    P, T, N, U = grid(n, 3 if fine > .6 else 1, ring)
    out.append(part(P, T, N, U * [.6, .02], np.outer(1 - .3 * (np.abs(U[:, 1] - .5) > .45), band), 'leather' if lamp or stiff is not None else weave, .7 if lamp or stiff is not None else .95, out=C))
    # the peak: a short stiff leaf, drooping
    m, q = (18, 5) if fine > .6 else (10, 3) if fine > .3 else (5, 1)

    def peak(u, v, under=0.):
        a = (u - .5) * 2 * 62
        p = on(skull, a, float(np.interp(a, az, low)) - 1, 7.5)
        f = np.cos(np.radians(a) * 1.35).clip(0) ** .8
        o = way(a * .55, 0.)
        return p + o * peak_ * f * v + np.array([0, -drop * f * v ** 1.6 - under, 0])
    for under, flip in ((0., 1), (2.6, -1)):
        P, T, N, U = grid(m, q, lambda u, v: peak(u, v, under), loop=False)
        if N[:, 1].sum() * flip < 0:
            T, N = T[:, ::-1], -N
        out.append(part(P, T, N, U * [.2, .04], np.outer((1 + .1 * U[:, 1]) * (1 if flip > 0 else .5), colour if stiff is None else stiff), weave if stiff is None else 'plain', .92 if stiff is None else .34))
    brass = np.array([.52, .33, .09])
    for s in (1, -1):
        c = on(skull, s * 66., float(np.interp(s * 66, az, low)) + 4, 11.)
        o = way(s * 66., 0.)
        t_, u_ = np.array([o[2], 0, -o[0]]), np.array([0, 1., 0])
        P, T, N, U = grid(10 if fine > .6 else 6, 3, lambda a, v: c + (t_ * np.cos(a * 2 * np.pi) + u_ * np.sin(a * 2 * np.pi)) * 7.5 * np.sin(v * np.pi / 2) + o * 3.4 * np.cos(v * np.pi / 2))
        out.append(part(P, T, N, U * .01, brass, 'plain', .34, 1., out=c - o * 6))
    if not lamp:
        return out
    # the lamp: a round pot with a lid, a spout that rises forward to the wick, a hook into the cap
    c = on(skull, 0., float(np.interp(0, az, low)) + 27, 17.)
    line = [(0, -13), (15, -13), (16, -11), (15.5, 2), (12.5, 8), (12.5, 10.5), (6, 12), (5, 15), (7, 17), (5, 20), (0, 21)]
    if fine < .6:
        line = [line[i] for i in (0, 1, 3, 4, 7, 10)]
    P, T, N, U = grid(16 if fine > .6 else 8, len(line) - 1, lambda u, v: c + [line[int(round(v * (len(line) - 1)))][0] * np.sin(u * 2 * np.pi), line[int(round(v * (len(line) - 1)))][1], line[int(round(v * (len(line) - 1)))][0] * np.cos(u * 2 * np.pi)])
    out.append(part(P, T, N, U * .05, np.outer(1 - .25 * (U[:, 1] < .15), brass), 'plain', .36, 1., out=c))
    way_ = c + np.array([[-10, -4, 6], [-18, 0, 12], [-23, 9, 15], [-25, 20, 17], [-28, 28, 18]])
    P, T, N, U = tube(way_, [6, 5, 4.2, 3.6, 4.2], 8 if fine > .6 else 5, up=(0, 0, 1))
    out.append(part(P, T, N, U * .03, brass, 'plain', .36, 1.))
    P, T, N, U = tube([way_[-1], way_[-1] + [-1, 5, 0], way_[-1] + [-2, 10, 0]], [3.2, 2.6, .6], 6, up=(0, 0, 1))
    out.append(part(P, T, N, U * .02, np.array([.035, .025, .02]), 'linen', .95))
    if fine > .3:
        P, T, N, U = tube([c + [-15, 2, -2], c + [-13, 14, -6], c + [0, 18, -14], c + [13, 14, -6], c + [15, 2, -2]], 1.5, 5, up=(0, 0, 1))
        out.append(part(P, T, N, U * .02, brass * .8, 'plain', .4, 1.))
    return out


def spectacles(info, colour, fine=1., crack=True):
    """round wire spectacles that sit on the nose before the eyes; the left glass is cracked"""
    r = 21.5
    out = []
    z = float(max(info['eyes'][0][2], info['eyes'][1][2]) + info['radius'] + 13)
    k = 26 if fine > .6 else 14
    wire = dict(weave='plain', rough=.3, metal=1.)
    a = np.linspace(0, 2 * np.pi, k + 1)
    ear = 72.
    for s in (1, -1):
        c = np.array([s * (abs(info['eyes'][0][0]) + .5), -3., z])
        ring = c + np.stack([r * np.cos(a), r * np.sin(a), -s * np.cos(a) * 3.2], 1)
        P, T, N, U = tube(ring, .95, 5 if fine > .6 else 3, up=(0, 0, 1), cap=False)
        out.append(part(P, T, N, U * .02, colour, **wire))
        P, T, N, U = tube([c + [s * r, 3, -3], c + [s * (r + 9), 4.5, -9], [s * ear, 4, -30], [s * (ear + 3), 3, -72], [s * (ear + 2), -5, -86]], .9, 4 if fine > .6 else 3, up=(0, 1, 0))
        out.append(part(P, T, N, U * .02, colour, **wire))
        if s > 0 and crack and fine > .6:
            g = np.array([.80, .82, .84])
            for line in ([(1.6, -20.5), (4, -14), (8.5, -8.5), (14, -4), (20.5, 2)], [(8.5, -8.5), (7, -4), (7.4, -1.5)], [(8.5, -8.5), (13, -9), (17, -10.5)]):  # (low and outward, clear of the eye)
                L = np.array([c + [x, y, -s * x / r * 3.2 + .3] for x, y in line])
                P, T, N, U = tube(L, .22, 3, up=(0, 0, 1), cap=False)
                out.append(part(P, T, N, U * .02, g, 'plain', .25))
    x = abs(info['eyes'][0][0]) + .5 - r
    P, T, N, U = tube([[x, 1, z + 3], [x * .5, 5.5, z + 5], [-x * .5, 5.5, z + 5], [-x, 1, z + 3]], 1., 5 if fine > .6 else 3, up=(0, 0, 1))
    out.append(part(P, T, N, U * .02, colour, **wire))
    return out


def rail_cap(skull, colour, band, fine=1.):
    """a stoker's cap of blue drill: a full eight-panelled crown and a broad peak of the same cloth"""
    return lamp_cap(skull, colour, band, fine, lamp=False, peak_=54., drop=13., full=19., top_=-2., square=0., weave='canvas')


def guard_cap(skull, colour, band, fine=1.):
    """a railway guard's round cap: straight sides, a flat top, a short peak of black patent leather"""
    tall = float(skull(np.array([0, 1., 0]))) + C[1] + 6  # (just clear of the hair on top)
    return lamp_cap(skull, colour, band, fine, lamp=False, peak_=40., drop=14., tall=tall, panels=0, weave='wool', stiff=np.array([.018, .015, .014]))


def sweat_cloth(skull, colour, band, fine=1.):
    """Sam's since he was found too like somebody: narrow, dark with sweat, knotted at the nape"""
    return headscarf(skull, colour, band, fine, half=9.5, tie=178.)


STYLES = dict(headscarf=headscarf, sweatcloth=sweat_cloth, lampcap=lamp_cap, railcap=rail_cap, guardcap=guard_cap)
CAPS = {'lampcap', 'railcap', 'guardcap'}  # these come off the head whole, and need the hair cut to their edge


def hat_cord(skull, colour, fine=1.):
    """a thin cord from the brim down behind the jaw to a slide under the chin. Its top belongs to the hat and the rest to the
    head, so when the hat falls back the cord is drawn straight between them"""
    out = []
    side = np.array([(92, 16, 7), (90, 2, 6), (84, -18, 5), (70, -40, 4), (44, -57, 4), (0, -66, 5)], float)  # turn, slope, how far off the skin
    t = np.linspace(0, 1, 9 if fine > .6 else 6)
    at = [np.interp(t, np.linspace(0, 1, len(side)), side[:, k]) for k in range(3)]
    for s in (1, -1):
        d = way(s * at[0], at[1])
        P, T, N, U = tube(C + d * (skull(d) + at[2])[:, None], 1.1, 4 if fine > .6 else 3, up=(0, 0, 1), cap=False)
        q = part(P, T, N, U * .02, colour, 'leather', .7)
        q['on hat'] = P[:, 1] > 14
        out.append(q)
    d = way(np.array([0.]), np.array([-66.]))
    c = (C + d * (skull(d) + 7)[:, None])[0]
    P, T, N, U = tube([c + [0, 5, 0], c + [0, 2, 0], c - [0, 4, 0], c - [0, 8, 0]], [2, 3.4, 3.2, 1.6], 6 if fine > .6 else 4, up=(0, 0, 1))
    q = part(P, T, N, U * .02, colour * .8, 'leather', .5)
    q['on hat'] = np.zeros(len(P), bool)
    return out + [q]
