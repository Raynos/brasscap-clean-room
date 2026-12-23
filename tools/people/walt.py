"""Walt Kessler, rancher of the Lazy K (docs/v3/art/cast/kessler.jpg): a vest of cowhide, brown on cream, over a sage shirt;
chestnut chaps, a belt with a silver plate, spurs. The sheet gives him a great drooping moustache; he has a full white beard
instead, for the sheet came near a real actor. Metres in the game's rest pose.
"""
from types import SimpleNamespace

import numpy as np

import gear
import town
import stable
import wear
from kit import Piece, grid, joined
from bases import loops
from town import cover_of, outward
from wear import bone, clip, hem, made, ripple, step

HIPS = 0


def tufts(p, colour_at, r, along, over, long_=.015):
    """hair standing off a hide: `along` its edges, one every so many metres, and `over` so many lying on it. One thin triangle each;
    they are lit as the hide under them is, or they look like thorns"""
    P, N, W, col = [], [], [], []

    def one(at, side, tip, n, w, c):
        P.extend([at - side, at + side, at + tip])
        N.extend([n] * 3)
        W.extend([w] * 3)
        col.extend([c * .94, c * .94, c * 1.12])
    if along:
        for ring in loops(p.T):
            ring = np.asarray(ring)
            q = p.P[ring]
            step_ = np.linalg.norm(np.roll(q, -1, 0) - q, axis=1)
            walk = np.r_[0, np.cumsum(step_)]
            for s in np.arange(0, walk[-1], along):
                k = min(np.searchsorted(walk, s, 'right') - 1, len(ring) - 1)
                a, b = ring[k], ring[(k + 1) % len(ring)]
                f = (s - walk[k]) / max(step_[k], 1e-6)
                at = p.P[a] * (1 - f) + p.P[b] * f
                e = (p.P[b] - p.P[a]) / max(step_[k], 1e-6)
                if abs(at[0]) < .009 and at[2] < 0 and abs(e[1]) > .75:   # (the cloth is only opened there, not cut)
                    continue
                if at[2] > 0 and at[1] > 1.03 and abs(at[0]) < .13:   # (down the front edges they stood like thorns: that edge is clean)
                    continue
                n = p.N[a]
                out = np.cross(e, n)
                near = p.P[p.T[(p.T == a).any(1)][0]].mean(0)   # (away from the cloth)
                if out @ (at - near) < 0:
                    out = -out
                tip = (out * .7 + n * r.uniform(0, .3) + e * r.uniform(-.6, .6) + [0, -.35, 0]) * long_ * r.uniform(.6, 1.3)
                one(at - out * .003 + n * .0015, e * r.uniform(.0018, .0034), tip, n, p.more['W'][a], colour_at(at))
    if over:
        A, B, C = p.P[p.T].transpose(1, 0, 2)
        area = np.linalg.norm(np.cross(B - A, C - A), axis=1)
        for i in r.choice(len(p.T), over, p=area / area.sum()):
            w = r.dirichlet([1, 1, 1])
            t = p.T[i]
            at, n = w @ p.P[t], w @ p.N[t]
            down = np.array([r.uniform(-.4, .4), -1., 0])
            down -= n * (down @ n)
            side = np.cross(n, down) * r.uniform(.0014, .0026)
            one(at + n * .0008, side, (down + n * r.uniform(.05, .16)) * long_ * r.uniform(.9, 1.7), n, p.more['W'][t[0]], colour_at(at))
    P = np.array(P)
    return P, np.arange(len(P)).reshape(-1, 3), np.array(N), np.array(W), np.array(col)


def cowhide(t, c, level):
    P = t.P
    cream, brown = c['cream'], c['hide']
    q = t.cloth((t.W[:, [5, 6, 7, 8, 9, 10]].sum(1) < .7) & (P[:, 1] > .92) & (P[:, 1] < 1.60) & (t.W[:, [12, 13, 15, 16]].sum(1) < .1),
                lambda p: .025 + .010 * step(1.12, 1.0, p[:, 1]) + .010 * np.exp(-((p[:, 1] - 1.12) / .08) ** 2) * step(.0, -.06, p[:, 2]), cream, 'strands', .95, ease=20, fold=lambda p: .0035 * ripple(p, np.array([22., 14, 22]), 9))
    x, y, z = np.abs(q.P[:, 0]), q.P[:, 1], q.P[:, 2]
    arm = np.interp(y, [1.24, 1.28, 1.33, 1.38, 1.43, 1.49, 1.60], [.40, .22, .182, .172, .170, .176, .180]) - x
    front = np.where(z > 0, x - np.interp(y, [.95, 1.05, 1.20, 1.36, 1.48, 1.52], [.112, .108, .100, .086, .078, .074]), 1)
    neck = np.where(y > 1.46 + .082 * step(0., -.05, z), np.hypot(x / .103, (z + .012) / .098) - 1, 1) * .08
    low = y - 1.005 - .010 * np.sin(q.P[:, 0] * 23)
    q = clip(q, np.minimum.reduce([arm, front, neck, low]))
    where = lambda p: ripple(p, np.array([11., 8., 11.]), 17, warp=1.3) - .02 + .5 * step(.03, .0, np.abs(p[:, 0])) * (p[:, 2] < 0) * step(1.12, 1.3, p[:, 1])
    f = where(q.P)
    n = np.array([1 + .16 * ripple(q.P, np.array([60., 26, 60]), 4)]).T
    q.more['color'][:, :3] *= n
    dark, pale = clip(q, f), clip(q, -f)
    dark.more['color'][:, :3] = brown * (1 + .18 * ripple(dark.P, np.array([60., 26, 60]), 6))[:, None]
    # one hide, two colours: the cut between them is clean, and nothing moves apart
    out = [dark, pale]
    dark.fine = pale.fine = level == 0   # (thinned, the cut would come out in teeth)
    if level < 2:
        r = np.random.default_rng(8)
        colour_at = lambda at: (brown if where(at[None])[0] > 0 else cream) * r.uniform(.88, 1.1)
        A, T, N, W, col = tufts(q, colour_at, r, (.0062, .024)[level], (620, 90)[level])
        p = made(A, T, N, A[:, :2], np.ones(3), 'plain', .95, W)
        p.more['color'][:, :3] = col
        p.fine = True
        out.append(p)
    return out, q


def chaps(t, colour, stud, level, low=.085):
    """leather over the front and outside of the legs, open behind the thigh, wide at the foot, studded down the outside"""
    out = []
    for s, b in ((1, 11), (-1, 14)):
        q = t.cloth((t.W[:, [0, b, b + 1, b + 2]].sum(1) > .5) & (t.P[:, 0] * s > -.01) & (t.P[:, 1] > low - .05) & (t.P[:, 1] < 1.02),
                    lambda p: .024 + .007 * np.exp(-((p[:, 1] - .49) / .07) ** 2) + .014 * step(.72, .60, p[:, 1]) + .030 * step(.40, .10, p[:, 1]), colour, 'leather', .74, ease=26,
                    fold=lambda p: .0045 * ripple(p, np.array([18., 7, 18]), 31 + s) + .004 * np.exp(-((p[:, 1] - .50) / .09) ** 2) * np.sin(p[:, 1] * 95),
                    centre=lambda p: np.array([s * .1, 0]), tint=lambda p: 1 + .20 * ripple(p, np.array([14., 9, 14]), 12) - .25 * step(.22, .08, p[:, 1]))
        a = np.arctan2((q.P[:, 0] - s * .1) * s, q.P[:, 2] + .01)
        y = q.P[:, 1]
        inward = np.interp(y, [.45, .74, .90, .97], [-1.9, -1.2, -.15, .15])
        k = np.minimum.reduce([(a - inward) * .09, (2.5 - a) * .09, y - low - .010 * np.sin(a * 2), 1.0 - y])
        out.append(hem(clip(q, np.where(np.abs(a) > 3.0, -.01, k)), .005, lip=.002, dark=.8))
        if level == 0:
            d = wear.Drum(q.P, q.T, cx=s * .1, cz=-.01, low=low, high=.95).ease(1)
            for y0 in np.linspace(.90, .15, 11):
                p = d.at(1.95 * s, y0, .003)
                o = p - [s * .1, y0, -.01]
                out.append(wear.button(p, .0075, stud, t, out=o, W=t.weights(p[None], only=t.W[:, [b, b + 1, b + 2]].sum(1) > .6)[0]))
    return out


def plate(at, o, colour, level, wide=.046, high=.032):
    """the silver oval of a rodeo won long ago"""
    o = np.asarray(o, float) / np.linalg.norm(o)
    n, k = ((22, 4), (12, 2), (6, 1))[level]
    P, T, N, U = grid(n, k, lambda u, v: at + np.array([np.cos(u * 2 * np.pi) * wide * v, np.sin(u * 2 * np.pi) * high * v, 0]) + o * (.011 - .008 * v ** 3 - .0025 * np.exp(-((v - .72) / .07) ** 2)))
    if (N @ o).sum() < 0:
        T, N = T[:, ::-1], -N
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-9
    p = made(P, T[ok], N, U * .04, colour, 'plain', .34, bone((HIPS, 1)), metal=1.)
    p.fine = True
    return p


def walt(t, c, level):
    top = town.shirt(t, c['shirt'], c['horn'], level, open_to=1.485, low=.99, band=False, roll=1.18, full=.006, chest=.045, buttons=False)
    top.append(town.dickey(t, top, c['shirt'], level, high=1.530, low=1.415))
    top[-1] = wear.clip(top[-1], 1.494 + .85 * np.abs(top[-1].P[:, 0]) - top[-1].P[:, 1])   # (the top button is open)
    top[-1].fine = True
    if level < 2:  # (on the closing piece too: under it the top ones were half sunk)
        front = cover_of(top, low=1.10, high=1.50).ease(1)
        top += [wear.button(front.at_x(.006, y, .0035), .0055, c['horn'] * .7, t) for y in np.arange(1.47, 1.10, -.062)]
    leaf = town.laid_collar(t, top, c['shirt'], level, front=.20)
    legs = wear.trousers(t, c['trousers'], into=.13, top=1.05, room=.004)
    vest, whole = cowhide(t, c, level)
    d = cover_of(top + legs, low=.92, high=1.2).ease(3)
    belt = [wear.strap(d, t, 1.005, 1.010, .050, .044, c['belt'], out=.010, tilt=.012, n=(44, 28, 16)[level], W=bone((HIPS, 1)))]
    belt.append(plate(d.at(0., 1.000, .016), [0, .05, 1], c['silver'], level))
    town.clear_of(leaf, [whole], gap=.004)
    leaf.fine = True
    boots = wear.boots(t, c['boots'], top=.24, blunt=.4)
    rowels = gear.spurs(SimpleNamespace(t=t, level=level), dict(tin=c['silver'] * .8))
    rope = stable.slung([whole] + top[:4], level, c['rope'], side=-1, turns=5, thick=.0062, deep=(1.10, 1.09), weave='linen')[0]
    return top + [leaf] + legs + vest + rope + belt + chaps(t, c['chaps'], c['brass'], level) + boots + rowels
