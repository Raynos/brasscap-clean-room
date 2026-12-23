"""Pim at the scales. The scene hangs the lantern from the acting hand."""
import numpy as np

import heads
import town
import wear
from kit import grid, tube
from wear import bone, made


def young_face(d, adjacency):
    """Change the fitted proportions before projection, including every expression.
    Measurements are in millimetres, relative to the middle of the eyes."""
    P = d['P']
    step = wear.step
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    # Relax the creases that the workshop's adult template lends the cheeks
    # and the bridge of the nose. Keep the eyelid and lip contours intact.
    folds = step(-12, 12, z) * (1 - step(24, 12, abs(x-30)) * step(16, 6, abs(y)))
    folds *= 1 - step(42, 26, x) * step(20, 9, abs(y+65))
    smooth = P.copy()
    for _ in range(10):
        smooth += (adjacency @ smooth - smooth) * (.49*folds)[:, None]

    def shape(v):
        x, y, z = v.T
        ax = abs(x)
        eye = step(26, 13, np.hypot(ax-30, y)) * step(-9, 5, z)
        cheek = np.exp(-((ax-37)/24)**2 - ((y+32)/22)**2) * step(-25, 3, z)
        nose = step(20, 8, ax) * step(6, -21, y) * step(-54, -36, y) * step(6, 25, z)
        jaw = step(-34, -86, y) * step(-80, -20, z) * step(-132, -100, y)
        neck = step(-96, -132, y) * step(-214, -171, y)
        front = step(-100, -33, z)
        return np.stack([
            x * (1 - .15*jaw - .28*neck - .13*nose) + np.sign(x)*(.095*(ax-30)*eye + 3*cheek),
            y + .20*y*eye + 4*nose + step(-8, -102, y) * 15*front * step(-170, -112, y),
            z + 5*cheek - 7*nose - 4*jaw - (z+81)*.28*neck,
        ], axis=1)
    neutral = shape(smooth)
    for key in d:
        if key.startswith('m_'):
            d[key] = shape(smooth + d[key]) - neutral
    d['P'] = neutral


def complexion(colour, pos, marks, tone, soft):
    """Keep the eyes and lips from the sheet. Mix the shadows of stubble and
    the smile furrows back into cheek colour, with a little flush on the nose."""
    x, y, z = abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    step = wear.step
    lip = marks[[13, 14], 1].mean()
    mouth = step(1.12, .63, np.hypot(x/30, (y-lip)/8.5))
    eyes = step(1.22, .72, np.hypot((x-30)/21, y/12))
    nostril = step(1.2, .5, np.hypot((x-9)/7, (y-marks[2, 1])/4.4))
    brow = step(1.2, .62, np.hypot((x-31)/23, (y-19+abs(x-30)*.20)/6.5))
    keep = np.maximum.reduce([.78*mouth, eyes, .74*nostril, .56*brow])
    blush = np.exp(-((x-35)/27)**2 - ((y+24)/15)**2)
    plain = tone * (1 + blush[..., None] * np.array([.14, -.045, -.08], np.float32))
    weight = step(-106, -63, z) * step(53, 32, y) * (1 - keep)
    fresh = .72*plain + .28*soft(colour, 15)
    return colour + (fresh - colour) * weight[..., None]


def cap(skull, colour, band, fine=1.):
    """Loose eight-panel miner's cap, with a yellow feather tucked behind its left button."""
    parts = heads.lamp_cap(skull, colour, band, fine, full=27., peak_=35., drop=9., stiff=band)
    az = 66.
    origin = heads.on(skull, az, float(heads.cap_edge(heads.on(skull, az, 25., 4.))) + 3, 11.)
    gold = np.array([.94, .48, .044])

    def quill(v):
        return origin + np.array([94*v - 21*v*v, 102*v - 18*v*v, -90*v + 7*v*v])

    def vane(u, v):
        s = 2*u - 1
        w = 2. + 21*np.sin(np.pi*v)**.72
        split = .66 if .35 < v < .42 and s < 0 or .66 < v < .72 and s > 0 else 1.
        # The two webs sweep up from the shaft, with a nick on each side.
        return quill(v) + w*split*(s*np.array([.08, .83, .58]) + abs(s)*np.array([.06, .42, -.62]))

    P, T, N, U = grid(4 if fine > .3 else 2, 18 if fine > .6 else 8, vane, loop=False)
    tint = np.outer(.74 + .36*U[:, 1] + .15*(U[:, 0] < .5), gold)
    parts.append(heads.part(P, T, N, U*[.03, .14], tint, 'strands', .76))
    if fine > .3:
        P, T, N, U = tube([quill(v) + [1., 0., 0.] for v in np.linspace(0, .91, 9)],
                          np.linspace(2., .7, 9), 5, up=(0, 1, 0))
        parts.append(heads.part(P, T, N, U*.08, gold*[1., 1.34, 3.], 'linen', .76))
    return parts


def stockings(c, level):
    """Narrow bands of knitted wool between the laces and the turned-up hems."""
    out = []
    for s, shin in ((1, 12), (-1, 15)):
        for i in range(7):
            def ring(u, v):
                y = .162 + .027*(i+v)
                r = np.interp(y, [.16, .22, .31, .36], [.034, .036, .047, .050])
                a = u*2*np.pi
                return [s*.1 + r*np.sin(a), y, -.008 + r*1.05*np.cos(a)]
            P, T, N, U = grid((16, 10, 7)[level], 1, ring)
            sock = made(P, T, N, U*[.26, .027], c['stocking'] if i % 2 else c['belt'],
                        'wool', .94, bone((shin, 1)))
            # Decimating across a colour boundary turns the rings into teeth.
            sock.fine = sock.apart = True
            out.append(sock)
    return out


def sleeve(t, top, c, level):
    """A darn on the right sleeve. The stitches follow the arm as it lifts the lamp."""
    arm = town.Limb(top[2], -1)
    a, y = 1.44, 1.356
    out = [arm.patch(a, y, .044, .041, c['patch'], 'canvas', t, level, out=.005)]
    if level == 0:
        for phi in np.linspace(0, 2*np.pi, 19, endpoint=False):
            r = np.array([.77, 1.06])
            path, _ = arm.at(a + .63*r*np.cos(phi), y + .041*r*np.sin(phi), np.array([.0065, .003]))
            P, T, N, U = tube(path, .0014, 3, up=(1, 0, 0), cap=False)
            out.append(made(P, T, N, U*.012, c['shirt']*1.18, 'linen', .9, town.nearest_bones(top[2], P)))
    return out


def kerchief(t, across, c, level):
    """A folded square. Its point lies outside the crossed braces, where the
    lantern catches it in the reverse shot."""
    parts = town.neck_cloth(t, across, c, level, knot=(.005, 1.491), long_=.163, room=.027, out=.066)
    roll = parts[0]
    a = np.arctan2(roll.P[:, 0], roll.P[:, 2]+.01)
    roll.P[:, 1] += .020
    r = np.maximum(np.hypot(roll.P[:, 0], roll.P[:, 2]+.01), .076)
    roll.P[:, 0], roll.P[:, 2] = r*np.sin(a), r*np.cos(a)-.01
    n, k = ((24, 8), (14, 5), (8, 3))[level]
    rows, shade = [], []
    u = np.linspace(-1, 1, n+1)
    for v in np.linspace(0, 1, k+1):
        a = np.pi + u*(1.46 - 1.34*v)
        y = 1.571 - .121*v - .030*u*u + .006*np.sin(6*u)*v
        r = across.rad(a, y) + .012 + .004*np.sin(12*u + v*2)
        r = np.maximum(.084 - .012*v, r)
        rows.append(across.c + np.stack([r*np.sin(a), y, r*np.cos(a)], 1))
        shade.append(1 + .18*np.cos(12*u+2*v) - .25*v**8)
    parts.append(town.outward(wear.sheet(rows, c, 'linen', .86, t, shade=np.concatenate(shade),
                                           W=wear.kerchief_bones(np.vstack(rows)))))
    for p in parts:
        p.fine = p.apart = True
    return parts


def pim(t, c, level):
    top = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.49, low=1.012, roll=1.206, band=False, full=.016)
    top.append(town.dickey(t, top, c['shirt'], level, high=1.527, low=1.412))
    legs = wear.trousers(t, c['trousers'], into=.316, top=1.05, room=.010, blouse=.012)
    band = town.waistband(t, legs[0], c['trousers']*.82, c['brass'], level)
    braces = town.braces(t, top + legs + band, c['belt'], c['brass'], level)
    across = town.cover_of(top[4:5] + top[-1:] + braces + [t.neck])
    scarf = kerchief(t, across, c['scarf'], level)
    knees = town.patches(legs[0], [(-1, -.27, .556, .043, .060, .83), (1, .64, .579, .034, .042, 1.1)], c['patch'], t, level)
    cuffs = town.turn_ups(t, legs[0], c['trousers']*1.56, level, y=.351, high=.056)
    return (top + sleeve(t, top, c, level) + band + braces + scarf + legs + knees + cuffs
            + stockings(c, level) + town.work_boots(t, c, level, .195))
