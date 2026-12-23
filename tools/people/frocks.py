"""Dresses: a laced figure, a bodice that shuts to the neck, a standing collar, a skirt that swings, a draped overskirt, a sash, a
bow, an apron. For Big Mags and Hester Pruitt (mags.py, pruitt.py) and whoever comes after. Metres, in the game's rest pose.
"""

import numpy as np

import coat
import wear
from kit import Piece, grid, joined, tube
from town import cover_of, dickey, outward, shirt, trunk_bones
from wear import WEAVE, bone, button, kerchief_bones, made, ridge, ripple, sheet, step, turned

HIPS, CHEST, HEAD = 0, 2, 4
COAT_B, COAT_L, COAT_R = 17, 18, 19


def figure(t, bust=.03, waist=.05, at=1.305):
    """the same body, laced: fuller in front of the chest and drawn in at the waist. Every cloth cut from it follows"""
    P = t.P.copy()
    x, y, z = P.T
    trunk = 1 - t.W[:, 5:11].sum(1)
    tuck = 1 - waist / .16 * np.exp(-((y - 1.115) / .075) ** 2) * trunk
    P[:, 0], P[:, 2] = x * tuck, (z + .01) * tuck - .01
    for s in (1, -1):
        P[:, 2] += bust * trunk * step(-.01, .05, z) * np.exp(-((x - s * .072) / .070) ** 2 - ((y - at) / np.where(y > at, .085, .055)) ** 2)
    q = wear.Tailor(P, t.T, t.W)
    q.neck, q.neck_drum = t.neck, t.neck_drum
    return q


def dyed(p, colour, was):
    p.more['color'][:, :3] *= np.asarray(colour) / np.maximum(was, 1e-4)
    return p


def woven(p, weave, rough=None):
    p.more['stuff'][:, 0] = WEAVE[weave] / 255
    if rough is not None:
        p.more['stuff'][:, 1] = rough
    return p


def bodice(t, colour, cuff, buttons, level, weave='wool', roll=1.20, every=.036, seams=.35, low=1.035, throat=1.535):
    """close from the neck to the waist, buttoned down the front, its sleeves turned back over the elbow. Gives sleeve, cuff,
    sleeve, cuff, body, front, then buttons and seams"""
    colour = np.asarray(colour, float)
    top = shirt(t, colour, buttons, level, open_to=1.49, roll=roll, low=low, band=False, full=-.005, buttons=False)
    for i in (1, 3):
        dyed(top[i], cuff, colour)
    front = dickey(t, top, colour, level, high=throat, gap=.004)
    front.fine = True
    out = [woven(p, weave, .9) for p in top + [front]]
    if level == 2:
        return out
    d = cover_of(out, low=low, high=1.56).ease(1)
    for y in np.arange(1.462, low + .055, -every):
        b = button(d.at_x(.004, y, .003), .0068, buttons, t)
        b.fine = True
        out.append(b)
    if level == 0:   # the long seams that shape it, from the armhole over the breast to the waist
        q = joined([Piece(p.P, p.T, p.N) for p in out[4:6]])
        globe = coat.Globe(q.P, q.T, (0, 1.24, -.01), ease=1.)
        for s in (1, -1):
            for path in ([[s * .150, 1.405, .06], [s * .118, 1.36, .10], [s * .092, 1.28, .14], [s * .070, 1.16, .12], [s * .062, low + .02, .12]],
                         [[s * .135, 1.42, -.08], [s * .095, 1.30, -.13], [s * .055, 1.16, -.11], [s * .048, low + .02, -.11]]):
                p = seam_line(globe, path, colour * seams, 22)
                out.append(p)
        x = np.linspace(low + .02, 1.50, 26)
        L = d.at_x(np.full(26, .017), x, .0016)
        out.append(cord(L, .0014, colour * seams))
    return out


def cord(L, r, colour, W=None, weave='wool', sides=3):
    P, T, N, U = tube(np.asarray(L), r, sides, cap=False)
    p = made(P, T, N, U * .02, colour, weave, .9, trunk_bones(P) if W is None else W)
    p.fine = True
    return p


def seam_line(globe, path, colour, n):
    from hair import curve
    L = curve(path, n)
    return cord(globe.at(L - globe.c, .0014), .0015, colour)


def standing(t, colour, trim, level, over, high=.052, gap=.0, weave='wool', lean=.0, room=1., foot_of=None, foot_rows=2):
    """a collar that stands close round the neck, edged in `trim`; `gap`: half the angle it stays open in front"""
    nk = t.neck_drum
    n = (44, 24, 12)[level]
    a = np.linspace(gap, 2 * np.pi - gap, n + 1)
    ahead = .5 + .5 * np.cos(a)
    bare = cover_of(over, low=1.40, high=1.62)
    d = cover_of(over, low=1.40, high=1.62).ease(2)
    foot = 1.534 - .018 * ahead ** 1.5
    top = foot + high - .012 * ahead ** 4 * (gap > 0)
    hug = np.max([nk.rad(a, h + 0 * a) for h in (1.515, 1.53, 1.55, 1.57)], 0)
    hug = np.minimum(hug, nk.rad(a, 1.565 + 0 * a) + .016 * room) + .003 + (.005 + .006 * ahead) * room

    def ring(o, v):
        y = foot + (top - foot) * v * (1 if v > -.1 else (1 - ahead)) - (.034 * (1 - ahead) ** 2 if v < -.1 else 0)   # (behind, its foot covers the seam of the back)
        r = hug + o + lean * v * v
        if v < 0:
            y = y - .009 * ahead * (v < -.1)
            r = np.maximum(r, np.minimum(d.rad(a, y) + .004 if v > -.1 else bare.rad(a, y) - .0015, r + (.045 if room == 1 else .021 + .024 * (1 - ahead) ** 4)))   # (its last row dips into the cloth, or it hangs there like a shelf)
        if v == 0:
            r = np.maximum(r, np.minimum(d.rad(a, y) + .003, r + .020))
        return nk.c * [1, 0, 1] + np.stack([np.sin(a) * r, y, np.cos(a) * r], 1)
    prof = ((.007, -.22, 1, .95), (.0065, -.03, 1, .95), (.0055, -.02, 0, .8), (.005, 0, 0, .9), (.005, .10, 1, 1.), (.0052, .20, 0, 1.), (.0045, .55, 0, 1.05), (.0042, .84, 0, 1.), (.0052, .88, 1, 1.05), (.004, 1.0, 1, 1.1), (.001, 1.0, 1, .7), (.001, .60, 0, .45))
    if level == 2:
        prof = prof[1::4] + prof[-2:-1]
    rows = np.array([ring(o, v) for o, v, _, _ in prof])
    col = np.concatenate([np.tile(np.asarray(trim if e else colour, float) * s, (n + 1, 1)) for _, _, e, s in prof])
    if foot_of is not None:   # (what lies on the shoulders is of the dress)
        col[:foot_rows * (n + 1)] = np.asarray(foot_of, float) * .95
    p = turned(sheet(rows, col, weave, .9, t, loop=gap == 0, both=True, W=kerchief_bones(rows.reshape(-1, 3))))
    p.fine = True
    return p


def swing(P, thigh=.0, top=1.02):
    """the bones of whatever hangs from the waist: the hips, and further down the three hanging bones of a skirt (as the old bodies'
    skirts), with a share for the thigh under it"""
    y, az = P[:, 1], np.arctan2(P[:, 0], P[:, 2] + .01)
    h = step(top, .70, y) * .95
    back = np.clip(-np.cos(az), 0, 1) ** 1.5
    left = step(-.35, .35, np.sin(az))
    leg = thigh * h * (1 - back) * step(.98, .84, y)
    w = np.zeros((len(P), 28))
    w[:, HIPS] = 1 - h
    w[:, 11], w[:, 14] = leg * left, leg * (1 - left)
    h = h - leg
    w[:, COAT_B] = h * back
    w[:, COAT_L] = h * (1 - back) * left
    w[:, COAT_R] = h * (1 - back) * (1 - left)
    return w


class Skirt:
    """a gored skirt round the hips: `at(a, y)` tells how far out it lies, for what is laid over it"""

    def __init__(self, form, top=1.055, low=.075, side=.300, ahead=.315, behind=.345, folds=.012, many=9, bustle=0.):
        self.d = cover_of(form, low=.8, high=1.16).ease(5)
        self.v = dict(top=top, low=low, side=side, ahead=ahead, behind=behind, folds=folds, many=many, bustle=bustle)

    def rad(self, a, y, out=0.):
        v = self.v
        a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float))
        hold = self.d.rad(a, np.maximum(y, .93))
        t = np.clip((v['top'] - y) / (v['top'] - v['low']), 0, 1)
        c = np.cos(a)
        foot = np.where(c > 0, v['side'] + (v['ahead'] - v['side']) * c ** 2, v['side'] + (v['behind'] - v['side']) * c ** 2)
        k = step(0., 1.05, t) * .45 + .55 * t   # (straight down from the hips, and out)
        r = hold + .010 + (np.maximum(foot, hold + .02) - hold - .010) * k
        r = r + v['bustle'] * np.exp(-((y - .93) / .10) ** 2) * np.clip(-c, 0, 1) ** 1.6
        w = v['folds'] * step(.05, .8, t) * (.35 + .65 * step(.35, -.3, c))   # (the front hangs smoother than the back)
        n = v['many']
        return r + out + w * (np.sin(a * n + .8 * np.sin(a * 2 + 1)) + .5 * np.sin(a * (n * 2 - 1) + 2))

    def at(self, a, y, out=0.):
        r = self.rad(a, y, out)
        a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float))
        return np.stack([np.sin(a) * r, y, np.cos(a) * r - .01], -1)

    def cloth(self, t, colour, level, weave='wool', shade=None, rough=.93):
        n, k = ((84, 17), (40, 9), (14, 4))[level]
        a = np.linspace(0, 2 * np.pi, n + 1)
        v = self.v
        rows, dark = [], []
        ys = np.concatenate([np.linspace(v['top'], v['low'] + .012, k), [v['low'], v['low'] + .004]]) if level < 2 else np.linspace(v['top'], v['low'], k + 1)
        for i, y in enumerate(ys):
            q = self.at(a, y + 0 * a, -.004 if level < 2 and i == k + 1 else 0)
            q[:, 1] += .004 * np.sin(a * 5) * (i > k - 3)
            rows.append(q)
            r = self.rad(a, y)
            s = 1 + np.clip((r - (np.roll(r, 2) + np.roll(r, -2)) / 2) * 60, -.30, .22)
            s = s * (1 + .10 * ripple(q, np.array([9., 4, 9]), 31)) * (1 - .45 * (i > k)) * (1 - .22 * step(.16, .07, y))
            dark.append(s if shade is None else s * shade(a, y))
        rows = np.array(rows)
        return outward(sheet(rows, colour, weave, rough, t, loop=True, both=True, shade=np.concatenate(dark).clip(.35, 1.5), W=swing(rows.reshape(-1, 3), .22)))


def drape(t, sk, colour, level, front=.95, low=.52, weave='wool'):
    """an overskirt caught up behind: from the sash round the back in swags, one over the other, its edge turned under"""
    n, k = ((72, 26), (30, 11), (12, 4))[level]
    a = np.linspace(front, 2 * np.pi - front, n + 1)
    b = np.abs(a - np.pi) / (np.pi - front)   # 0 at the back, 1 at its front edges
    rows, dark = [], []
    # three swags, one behind and one to each side, caught up where they meet: every fold hangs in a bow from catch to catch
    catch = .43
    s = np.where(b < catch, b / catch, (b - (1 + catch) / 2) / ((1 - catch) / 2))
    deep = 1 - s ** 2
    pinch = np.exp(-((b - catch) / .055) ** 2)
    slim = 1 - .62 * np.abs(np.sin(a)) ** 6   # (it stays off the hands that hang at the sides)
    foot = low + .11 * b ** 2 - .055 * deep
    for i, v in enumerate(np.linspace(0, 1, k + 1)):
        y = 1.050 + (foot - 1.050) * v
        grow = step(.0, .35, v)
        ph = v * np.where(b < catch, 4.1, 3.6) - (1.15 + .25 * np.sin(b * 9)) * deep * grow + .16 * np.sin(a * 5 + v * 7) + .3 * (b > catch)
        h = ridge(ph * np.pi) * step(.02, .25, v) * (1 - .55 * s ** 4)
        full = .016 + .040 * np.sin(np.pi * np.clip(v * 1.04, 0, 1)) ** .7 * (1 - .5 * b)
        puff = (full + .034 * h) * slim * (1 - .45 * pinch * step(.1, .4, v))
        up = .008 * np.sin(a * 23 + 2 * np.sin(v * 4)) * np.maximum(step(0, .1, v) * step(.42, .1, v), pinch * step(.1, .3, v))   # (gathers)
        end = i == k
        rows.append(sk.at(a, y + .010 * end, puff * (.35 if end else 1) * (.45 + .55 * step(0, .05, 1 - b)) + up))
        dark.append((.50 + .70 * h ** .8 + 12 * up) * (1 - .5 * end) * np.where(b > .985, .7, 1.))
    rows = np.array(rows)
    p = outward(sheet(rows, colour, weave, .93, t, both=True, shade=np.concatenate(dark), W=swing(rows.reshape(-1, 3), .10)))
    return p


def sash(t, over, colour, level, y=1.060, high=.085, tie=.62, ends=(.52, .66), weave='wool'):
    """a long cloth wound about the waist, knotted to one side, its two ends hanging down the skirt"""
    d = over.ease(2)
    around = lambda a, yy=y: np.maximum(d.rad(a, y + 0 * a), d.rad(a, np.maximum(yy, y - .30 * high) + 0 * a))
    n, m = ((64, 9), (30, 6), (12, 2))[level]
    a = np.linspace(0, 2 * np.pi, n + 1)
    rows, dark = [], []
    for v in np.linspace(-.5, .5, m + 1):
        f = np.sin(v * 21 + 1.1 * np.sin(a * 2 + 1) + .7 * np.sin(a * 3))
        near = np.exp(-((a - tie) / .35) ** 2)
        yy = y - v * high * (1 - .45 * near) + .005 * np.sin(a * 2)
        r = around(a, yy) + .007 + .0045 * f + .004 * np.cos(v * np.pi)
        if abs(v) == .5:
            r = r - .008
        rows.append(np.stack([np.sin(a) * r, yy, np.cos(a) * r - .01], 1))
        dark.append((1 + .32 * f) * (.6 if abs(v) == .5 else 1.))
    rows = np.array(rows)
    out = [outward(sheet(rows, colour, weave, .92, t, loop=True, both=True, shade=np.concatenate(dark), W=bone((HIPS, .75), (1, .25))))]
    r = float(around(np.array([tie]))[0]) + .022
    c = np.array([np.sin(tie) * r, y, np.cos(tie) * r - .01])
    P, T, N, U = grid(12 if level < 2 else 5, 7 if level < 2 else 3, lambda u, v: c + np.array([.021 * np.sin(v * np.pi) * np.cos(u * 2 * np.pi) * (1 + .12 * np.sin(v * 8)), .034 * np.cos(v * np.pi), .017 * np.sin(v * np.pi) * np.sin(u * 2 * np.pi)]))
    if (N * (P - c)).sum() < 0:
        T, N = T[:, ::-1], -N
    out.append(made(P, T, N, U * .06, np.outer(1 + .3 * np.sin(U[:, 0] * 14 + U[:, 1] * 9), colour), weave, .92, bone((HIPS, 1))))
    for i, foot in enumerate(ends):
        w, k = ((10, 16), (5, 8), (2, 3))[level]
        rows, dark = [], []
        u = np.linspace(-1, 1, w + 1)
        for v in np.linspace(0, 1, k + 1):
            yy = y - .012 - (y - .012 - foot) * v - .012 * u * (v > .97)
            wide = .012 + .060 * step(0, .55, v) + .012 * i
            f = np.sin(u * 7.5 + 1.5 * np.sin(v * 3 + i) + i)
            mid = tie + .05 * i + .10 * v * (1 if i == 0 else .4)
            r = over.rad(mid + u * wide / .30, yy) + .012 + .007 * i + .006 * f * (1 - .3 * v)
            b = mid + u * wide / .30
            rows.append(np.stack([np.sin(b) * r, yy, np.cos(b) * r - .01], 1))
            dark.append((1 + .34 * f) * (.7 if v > .97 else 1))
        rows = np.array(rows)
        out.append(outward(sheet(rows, colour, weave, .92, t, both=True, shade=np.concatenate(dark), W=swing(rows.reshape(-1, 3), .22))))
    return out


def bow(c, colour, level, wide=.042, high=.017, tails=.055, W=None, weave='linen', face=(0, 0, 1)):
    """a ribbon tied in a bow: two loops that are really loops, a knot, two ends cut aslant"""
    o = np.asarray(face, float) / np.linalg.norm(face)
    x = np.cross([0, 1., 0], o)
    W = bone((CHEST, 1)) if W is None else W
    out = []
    n, m = ((14, 3), (8, 2), (4, 1))[level]
    v = np.linspace(-1, 1, m + 1)
    for s in (1, -1):
        rows, dark = [], []
        for u in np.linspace(0, 1, n + 1):   # out along the front of the loop and back behind it
            g = np.sin(u * np.pi)
            along = wide * (g ** .75)
            deep = .0085 * np.cos(u * np.pi) * (.4 + .6 * g) + .004
            h = high * (.35 + .65 * g ** .8)
            rows.append(np.array([c + x * s * (along + .003) + np.array([0, 1., 0]) * (q * h + .006 * g - .004 * g * q * q) + o * deep for q in v]))
            dark.append(np.full(m + 1, .62 + .5 * g if u < .5 else .5))
        out.append(sheet(np.array(rows), colour, weave, .6, None, both=True, shade=np.concatenate(dark), W=W))
        k = (6, 3, 1)[level]
        rows, dark = [], []
        for u in np.linspace(0, 1, k + 1):
            y = -.004 - tails * u
            half = .006 + .008 * u
            mid = s * (.004 + .024 * u)
            rows.append(np.array([c + x * (mid + q * half) + np.array([0, 1., 0]) * (y - .008 * q * s * (u > .99)) + o * (.003 + .003 * np.sin(u * 5 + s) + .002 * q) for q in v]))
            dark.append(np.full(m + 1, .8 + .28 * np.sin(u * 6 + s)))
        out.append(sheet(np.array(rows), colour, weave, .6, None, both=True, shade=np.concatenate(dark), W=W))
    P, T, N, U = grid(8 if level < 2 else 4, 5 if level < 2 else 2, lambda u, q: c + x * .0075 * np.sin(q * np.pi) * np.cos(u * 2 * np.pi) + np.array([0, 1., 0]) * .009 * np.cos(q * np.pi) + o * (.004 + .008 * np.sin(q * np.pi) * np.sin(u * 2 * np.pi)))
    if (N * (P - c - o * .004)).sum() < 0:
        T, N = T[:, ::-1], -N
    out.append(made(P, T, N, U * .02, colour, weave, .6, W))
    for p in out[:-1]:
        if (p.N * o).sum() < 0:
            p.T, p.N = p.T[:, ::-1].copy(), -p.N
    for p in out:
        p.fine = True
    return out


def laid(globe, path, wide, colours, t, level, weave='linen', out=.006, folds=.004, n=None):
    """a broad cloth laid over a shoulder along a path; `colours(v)`: its colour along its length, 0 to 1"""
    from hair import curve
    n = n or (34, 16, 7)[level]
    m = (8, 4, 2)[level]
    L = curve(path, n + 1)
    along = np.gradient(L, axis=0)
    s = np.cross(along, L - globe.c)
    s /= np.linalg.norm(s, axis=1)[:, None]
    rows, col = [], []
    v = np.linspace(0, 1, n + 1)
    for q in np.linspace(-1, 1, m + 1):
        f = np.sin(q * 5 + 1.2 * np.sin(v * 7) + .5)
        P = L + s * (wide * .5 * q)
        rows.append(globe.at(P - globe.c, out + folds * f - .003 * (abs(q) == 1)))
        col.append(np.array([colours(x) for x in v]) * (1 + .16 * f)[:, None] * (.8 if abs(q) == 1 else 1))
    rows = np.array(rows)
    p = sheet(rows, np.concatenate(col), weave, .92, t, both=True, W=trunk_bones(rows.reshape(-1, 3)))
    f = np.cross(p.P[p.T[:, 1]] - p.P[p.T[:, 0]], p.P[p.T[:, 2]] - p.P[p.T[:, 0]])
    if (f * (p.P[p.T].mean(1) - globe.c)).sum() < 0:
        p.T, p.N = p.T[:, ::-1].copy(), -p.N
    return p


def globe_of(pieces):
    q = joined([Piece(p.P, p.T, p.N) for p in pieces])
    return coat.Globe(q.P, q.T, (0, 1.24, -.01), ease=1.5)


def apron_front(t, sk, colour, level, y=1.050, low=.42, half=.62, stain=None):
    """a linen apron, gathered at its band, rounded at its lower corners"""
    n, k = ((26, 16), (12, 8), (5, 3))[level]
    rows, dark = [], []
    u = np.linspace(-1, 1, n + 1)
    foot = low + .075 * np.clip((np.abs(u) - .55) / .45, 0, 1) ** 2.2
    for i, v in enumerate(np.linspace(0, 1, k + 1)):
        yy = y - (y - foot) * v
        a = u * (half * (1 - .06 * v) + .05 * np.sin(np.pi * v))
        f = np.sin(u * 17 + 1.5 * np.sin(u * 4)) * step(.42, .02, v) + .55 * np.sin(u * 8 + 1 + v) * step(0, .6, v)
        rows.append(sk.at(a, yy, .010 + .0045 * f - .005 * (i == k) - .004 * (np.abs(u) == 1)))
        q = rows[-1]
        s = (1 + .16 * f) * (.75 if i == k else 1) * np.where(np.abs(u) == 1, .8, 1)
        dark.append(s * (1 if stain is None else 1 - stain * np.clip(ripple(q, np.array([22., 17, 22]), 44) - .35, 0, .6) * step(.9, .6, yy)))
    rows = np.array(rows)
    return outward(sheet(rows, colour, 'linen', .93, t, both=True, shade=np.concatenate(dark), W=swing(rows.reshape(-1, 3), .22)))


def ring(c, r, thick, colour, W, face=(1, 0, 0), sides=5, n=14):
    """a small hoop: an earring, a ring for keys"""
    o = np.asarray(face, float)
    x = np.cross([0, 1., 0], o)
    a = np.linspace(0, 2 * np.pi, n)
    P, T, N, U = tube(np.asarray(c) + np.outer(np.cos(a), x) * r + np.outer(np.sin(a), [0, 1., 0]) * r, thick, sides, up=o, cap=False)
    p = made(P, T, N, U * .02, colour, 'plain', .3, W, metal=1.)
    p.fine = True
    return p


def heeled(t, colour, level, top=.33):
    """the boots under a skirt"""
    return wear.boots(t, colour, top=top, blunt=.5)


def form_of(t):
    """what a skirt hangs over: never seen"""
    return wear.trousers(t, np.ones(3), into=.345, room=.004)


