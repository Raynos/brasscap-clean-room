"""Pim at the scales. The scene hangs the lantern from the acting hand."""
import numpy as np

import heads
import town
import wear
from kit import grid, tube
from wear import bone, made


def cap(skull, colour, band, fine=1.):
    """Loose eight-panel miner's cap, with a yellow feather tucked behind its left button."""
    parts = heads.lamp_cap(skull, colour, band, fine, full=27., peak_=35., drop=9., stiff=band)
    az = 66.
    origin = heads.on(skull, az, float(heads.cap_edge(heads.on(skull, az, 25., 4.))) + 3, 11.)
    gold = np.array([.94, .48, .044])

    def quill(v):
        return origin + np.array([80*v - 21*v*v, 90*v - 18*v*v, -90*v + 7*v*v])

    def vane(u, v):
        s = 2*u - 1
        w = 2. + 16*np.sin(np.pi*v)**.72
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
            out.append(made(P, T, N, U*[.26, .027], c['stocking'] if i % 2 else c['belt'],
                            'wool', .94, bone((shin, 1))))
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


def pim(t, c, level):
    top = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.452, low=1.012, roll=1.216, band=False)
    top.append(town.dickey(t, top, c['shirt'], level, high=1.532, low=1.412))
    legs = wear.trousers(t, c['trousers'], into=.316, top=1.05, room=.010, blouse=.012)
    band = town.waistband(t, legs[0], c['trousers']*.82, c['brass'], level)
    braces = town.braces(t, top + legs + band, c['belt'], c['brass'], level)
    across = town.cover_of(top[4:5] + top[-1:] + braces + [t.neck])
    scarf = town.neck_cloth(t, across, c['scarf'], level, knot=(.006, 1.450), long_=.172, room=.024)
    for p in scarf:
        p.fine = True
    knees = town.patches(legs[0], [(-1, -.27, .556, .043, .060, .83), (1, .64, .579, .034, .042, 1.1)], c['patch'], t, level)
    cuffs = town.turn_ups(t, legs[0], c['trousers']*1.56, level, y=.351, high=.056)
    return (top + sleeve(t, top, c, level) + band + braces + scarf + legs + knees + cuffs
            + stockings(c, level) + town.work_boots(t, c, level, .195))
