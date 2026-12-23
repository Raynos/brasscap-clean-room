"""The two short coats. Both use the courier's hands, sockets and gun belt."""
import numpy as np

import coat
import hair
import town
import wear
from kit import Piece, joined, tube
from wear import bone, button, clip, made, sheet, step

HIPS, CHEST, HEAD, HAMMER = 0, 2, 4, 17  # the short coat leaves the back skirt bone free
wear.HATS.update(
    railhand=dict(reach=95, roll=66, dip=9, tall=125, base=49, wave=6., pinch=.23, taper=32,
                  rise=6, crease=19, dents=11, brim=dict(y=42, z=-76, rx=164, rz=171)),
)


def beard(face, info):
    """Short, wiry locks rooted on the cheeks and chin. The grey comes up from below.
    The roots follow the fitted jaw, including when a line is spoken."""
    rng = np.random.default_rng(92)
    x, y, z = face.P.T
    ax = abs(x)
    lip = info['seam'][1]
    top = np.interp(ax, [0, 13, 20, 32, 54, 68], [lip - 13, lip - 15, lip - 20, lip - 4, -39, -17])
    lower = np.interp(z, [-65, -42, -20, 8, 36], [-48, -82, -99, -111, -120])
    mask = (face.more['part'][:, 0] == 0) & (y < top) & (y > lower) & (z > -49)
    mask &= (face.N[:, 2] > -.32) & ((ax > 42) | (z > -10))
    # A continuous dark undercoat. Taper it where it grows out of the skin.
    tris = face.T[mask[face.T].all(1)]
    ids, t = np.unique(tris, return_inverse=True)
    rise = step(0, 13, np.minimum(top - y, y - lower)) * (5 + 5 * step(-44, -94, y))
    normal = face.N[ids]
    base = face.P[ids] + normal * rise[ids, None]
    grey = step(-44, -102, y[ids])
    cap = Piece(base, t.reshape(-1, 3), U=face.U[ids] * 5,
                lock=np.stack([0*grey + 8/255, .26 + .18*grey, .68 + 0*grey, .15 + .41*grey], 1),
                along=np.tile([0, -1, 0], (len(ids), 1)))
    cap.moves = {'jaw': face.moves['jaw'][ids]}
    parts = [cap]
    # Sample by area, or the dense topology of the lips gets most of the hair.
    a, b, c = face.P[tris].transpose(1, 0, 2)
    area = np.linalg.norm(np.cross(b-a, c-a), axis=1)
    for tri in tris[rng.choice(len(tris), 355, p=area / area.sum())]:
        w = rng.dirichlet([1, 1, 1])
        p, n = w @ face.P[tri], w @ face.N[tri]
        n /= np.linalg.norm(n)
        u = np.linspace(0, 1, 5)[:, None]
        side = np.array([n[2], 0, -n[0]])
        fall = np.array([-.2 * np.sign(p[0]), -1, .13]) * rng.uniform(8, 15)
        curl = np.sin(u * 7 + rng.uniform(0, 6.28))
        line = p + n * (w @ rise[tri] - 2 + 6 * np.sin(u * 2.1)) + fall*u + side*curl*1.2
        q = hair.strip(line, np.tile(n, (5, 1)), [2, 4, 5, 3, 1], rng.integers(2, 6), rng.uniform(),
                       rng.uniform(.27, .68) * (.38 + .62 * step(-42, -86, p[1])), across=1)
        q.moves['jaw'] = np.tile(w @ face.moves['jaw'][tri], (len(q.P), 1))
        parts.append(q)
    return joined(parts)


def rod(line, r, colour, W, sides=8, weave='plain', metal=0., up=(0, 1, 0), cap=True):
    P, T, N, U = tube(line, r, sides, up=up, cap=cap)
    return made(P, T, N, U * [.10, .18], colour, weave, .42 if metal else .7, W, metal=metal)


def belt(t, legs, c, level):
    d = town.cover_of(legs, .8, 1.08).ease(3)
    parts = [wear.strap(d, t, .978, .99, .051, .045, c['belt'], out=.009, tilt=.013,
                        n=(40, 28, 16)[level], W=bone((HIPS, 1)))]
    if level < 2:
        b = wear.buckle(d.at(0., .978, .018), [0, 0, 1], .064, .054, .0045, c['brass'], t, W=bone((HIPS, 1)))
        b.fine = True
        parts.append(b)
    return parts + wear.holster(t, c['holster']), d


def ease_shoulders(pieces):
    # Skin creases sharply in the armpit. Both layers of cloth bridge the fold
    # when the hand reaches overhead, even on the longer edges of the far mesh.
    for p in pieces:
        x, y, _ = p.P.T
        blend = .18 * step(.10, .16, abs(x)) * step(1.23, 1.32, y) * step(1.49, 1.40, y)
        w = p.more['W']
        p.more['W'] = w + (bone((CHEST, 1)) - w) * blend[:, None]


def jacket(t, c, level, gap, weave):
    """Crop at the waist. Fold the foot under and run a bound seam around it."""
    opening = lambda y: (np.interp(y, [1., 1.20, 1.37, 1.50], gap),) * 2
    sleeves = coat.coat(t, c['coat'], level, cut=dict(open=opening, hem=.99, flare=0., weave=weave))[:5]
    body = sleeves[4]
    sleeves[4] = wear.hem(clip(body, body.P[:, 1] - 1.045), .012, lip=.004)
    d = town.cover_of(sleeves[4:], 1.04).ease(2)
    a = gap[0] + .015
    seam = wear.strap(d, t, 1.063, 1.063, .038, .038, c['coat'] * .91, weave, lo=a,
                      hi=2*np.pi-a, out=.003, thick=.005, n=(38, 26, 12)[level])
    return sleeves + [seam]


def driver_kit(t, c, level, belt_drum):
    """A pair of work gloves doubled over the belt, a spike and the hammer in its loop."""
    parts = []
    # The pair hangs down the left thigh. The cuff stays caught under the belt.
    anchor = belt_drum.at(.61, .998, .031)
    for layer in range(2 if level == 0 else 1):
        start = len(parts)
        p = anchor + [.027 * layer, .006 * layer, -.013 * layer]
        down = np.array([.12 + layer * .23, -1, .10])
        across = np.array([.88, .12, -.46])
        out = np.array([.46, 0, .88])
        glove = c['glove'] * (1 - .22 * layer)
        palm = rod([p + down * v for v in (-.012, .017, .055, .103)],
                   [(.041, .013), (.033, .016), (.039, .019), (.038, .015)],
                   glove, bone((0, 1)), 10, 'leather', up=out)
        parts.append(palm)
        if level < 2:
            for i, length in enumerate((.077, .092, .087, .069)):
                a = p + down * .088 + across * ((i-1.5) * .018)
                parts.append(rod([a, a + down * length * .58, a + down * length - out * .012],
                                 [.011, .011, .007], glove * (.93 + .05 * (i % 2)), bone((0, 1)), 6, 'leather'))
            parts.append(rod([p + down*.034, p + down*.076 - across*.047, p + down*.126 - across*.054],
                             [.018, .014, .008], glove, bone((0, 1)), 7, 'leather'))
        for q in parts[start:]:
            w = step(.98, .83, q.P[:, 1])[:, None]
            q.more['W'] = bone((0, 1)) * (1-w) + bone((11, 1)) * w
            q.fine = True
    if level < 2:
        p = belt_drum.at(-2.57, .987, .028)
        parts += [rod([p + [.02, -.11, 0], p, p + [-.009, .075, 0]], [.003, .012, .012],
                      c['iron'], bone((0, 1)), 5, metal=.72),
                  rod([p + [-.009, .07, 0], p + [-.009, .082, 0]], .022, c['iron'] * 1.6,
                      bone((0, 1)), metal=.75)]
    # At rest the head is above the belt. The animation takes the shaft in the right fist.
    at = np.array([.113, .83, -.177])
    w = bone((HAMMER, 1))
    n = (10, 8, 5)[level]
    hammer = [rod([at + [0, y, 0] for y in (-.08, -.065, .070, .19, .25)],
                  [.017, .019, .016, .019, .021] if level < 2 else .029, c['wood'], w, n, 'leather')]
    for y, r, h, tint in ((.185, .023, .043, 1.), (.257, .017, .008, 1.3)):
        hammer.append(rod([at + [0, y, 0], at + [0, y+h, 0]], r, c['iron'] * tint, w, n, metal=.7))
    hammer.append(rod([at + [x, .226, 0] for x in (-.093, -.086, -.065, -.037, .037, .065, .086, .093)],
                      [.031, .038, .038, .033, .033, .038, .038, .031], c['iron'], w, 8, metal=.68))
    for q in hammer:
        q.fine = True
    loop = rod([at + [0, y, 0] for y in (.141, .172)], .029, c['belt'], bone((0, 1)), n, 'leather', cap=False)
    lug = rod([belt_drum.at(2.55, .988, .006), at + [0, .156, .024]], [(.028, .017)] * 2,
              c['belt'], bone((0, 1)), 6, 'leather')
    return parts + [loop, lug] + hammer


def shirt_band(t, colour, level):
    """The inner collar runs from inside the neck to the front of the shirt.
    It closes the little gap under the chin when the head tips back."""
    a = np.linspace(0, 2*np.pi, (41, 25, 13)[level])
    rows = []
    for y, extra in ((1.537, -.009), (1.522, .009), (1.498, .017), (1.466, .025), (1.43, .018)):
        radius = t.neck_drum.rad(a, np.maximum(y, 1.51)) + extra
        if y < 1.50:
            radius = np.maximum(radius, t.drum.rad(a, y) + .003)
        rows.append(np.stack([np.sin(a)*radius, y+0*a, np.cos(a)*radius-.01], 1))
    band = sheet(rows, colour, 'linen', .85, t, loop=True, W=wear.kerchief_bones(np.vstack(rows)))
    return band


def sleeves(t, colour):
    """Close linen sleeves to the wrists. Leave room for an outer coat over them."""
    out = []
    for side, arm in ((1, 5), (-1, 8)):
        mask = (t.W[:, arm:arm+3].sum(1) > .025) & (t.P[:, 1] > .935)
        sleeve = t.cloth(mask, lambda p: .004 + .003*step(1.36, 1.24, p[:, 1]),
                         colour, 'linen', .91, ease=10, centre=lambda p: np.array([side*town.SX, 0]))
        out.append(wear.hem(clip(sleeve, sleeve.P[:, 1] - .972), .005))
    return out


def spike_layers(t, c, level):
    legs = wear.trousers(t, c['trousers'], into=.174, top=1.05, room=.008)
    boots = town.work_boots(t, c, level, .215)
    parts = list(legs)
    parts += town.turn_ups(t, legs[0], c['trousers'] * 1.35, level, .205, .059)
    waist, d = belt(t, legs, c, level)
    parts += waist + driver_kit(t, c, level, d)
    shirt = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.46, low=1.005, wide=.018, band=False)[4:]
    over = jacket(t, c, level, [.46, .42, .52, .58], 'leather')
    # Rubbed suede and the darker seam across the shoulder blades.
    for p in over:
        x, y, z = p.P.T
        rub = wear.ripple(p.P, np.array([67., 58., 51.]), 19)
        yoke = np.exp(-((y - 1.331 - .16*abs(x)) / .006)**2) * (z < 0)
        p.more['color'][:, :3] *= (1 + .19*rub - .37*yoke)[:, None]
        p.more['stuff'][:, 1] = .92
    # Turn the sheepskin into the neck. Fade the lining out inside the
    # fold so the yoke at the back keeps its clean leather edge.
    x, y, z = over[4].P.T
    fold = step(1.432, 1.483, y) * step(.185, .115, abs(x)) * step(-.080, -.025, z)
    lining = over[4].more['color'][:, :3]
    lining += (c['fleece']*.83 - lining) * fold[:, None]
    y -= .021 * fold
    d = town.cover_of(shirt[:1] + [over[4]], 1.04).ease(2)
    edge = lambda y: np.interp(y, [1.15, 1.35, 1.50], [.055, .067, .070])
    wide = lambda y: np.interp(y, [1.16, 1.30, 1.38, 1.42, 1.43, 1.50], [.003, .041, .094, .069, .04, .035])
    fleece = town.lapels(t, d, c['fleece'], 'wool', edge, wide, 1.49, 1.16, level, out=.014)
    fleece.append(town.flat_collar(t, over[:5] + fleece, c['fleece'], 'wool', level,
                                   broad=.114, front=.40, stand=.034))
    rng = np.random.default_rng(14)
    for p in fleece:
        p.P += p.N * rng.uniform(.001, .009, (len(p.P), 1))
        p.more['color'][:, :3] *= rng.uniform(.72, 1.25, (len(p.P), 1))
        p.fine = True
    if level < 2:
        for y in (1.105, 1.193):
            over.append(button(d.at_x(-.087, y, .008), .014, c['belt'], t))
        # The brass hoop passes through the left lobe.
        ring = np.linspace(0, 2*np.pi, 17)
        hoop = np.array([.074, 1.652, .016]) + np.stack([.009*np.cos(ring), .013*np.sin(ring), .005*np.cos(ring)], 1)
        earring = rod(hoop, .0022, c['brass']*1.45, bone((HEAD, 1)), 5, metal=.91, up=(-.5, 0, 1), cap=False)
        earring.fine = True
        parts.append(earring)
    shirt += sleeves(t, c['shirt'])
    ease_shoulders(shirt + over)
    band = shirt_band(t, c['shirt'], level)
    band.fine = True
    under = parts + shirt + [band]
    return under, over + fleece, boots


def spike(t, c, level):
    # Hats are already separate in person.py (felt). Skin is packed with the face.
    under, outer, boots = spike_layers(t, c, level)
    return under + outer + boots


OUTFITS = dict(spike=spike)
