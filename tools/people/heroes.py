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


def beard(face, info, short=False):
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
    rise = step(0, 13, np.minimum(top - y, y - lower)) * ((2.6 + 2.4 * step(-44, -94, y)) if short else (5 + 5 * step(-44, -94, y)))
    normal = face.N[ids]
    base = face.P[ids] + normal * rise[ids, None]
    grey = step(-44, -102, y[ids])
    cap = Piece(base, t.reshape(-1, 3), U=face.U[ids] * 5,
                lock=np.stack([0*grey + 8/255, .26 + .18*grey, .68 + 0*grey, (.15 + .41*grey) * (.2 if short else 1)], 1),
                along=np.tile([0, -1, 0], (len(ids), 1)))
    cap.moves = {'jaw': face.moves['jaw'][ids]}
    parts = [cap]
    # Sample by area, or the dense topology of the lips gets most of the hair.
    a, b, c = face.P[tris].transpose(1, 0, 2)
    area = np.linalg.norm(np.cross(b-a, c-a), axis=1)
    for tri in tris[rng.choice(len(tris), 300 if short else 355, p=area / area.sum())]:
        w = rng.dirichlet([1, 1, 1])
        p, n = w @ face.P[tri], w @ face.N[tri]
        n /= np.linalg.norm(n)
        u = np.linspace(0, 1, 5)[:, None]
        side = np.array([n[2], 0, -n[0]])
        fall = np.array([-.2 * np.sign(p[0]), -1, .13]) * (rng.uniform(4, 8) if short else rng.uniform(8, 15))
        curl = np.sin(u * 7 + rng.uniform(0, 6.28))
        line = p + n * (w @ rise[tri] - (1 if short else 2) + (2.6 if short else 6) * np.sin(u * 2.1)) + fall*u + side*curl*1.2
        q = hair.strip(line, np.tile(n, (5, 1)), [2, 4, 5, 3, 1], rng.integers(2, 6), rng.uniform(),
                       rng.uniform(.27, .68) * (.38 + .62 * step(-42, -86, p[1])) * (.2 if short else 1), across=1)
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
    anchor = belt_drum.at(.61, .998, .042)
    for layer in range(2 if level == 0 else 1):
        start = len(parts)
        p = anchor + [.027 * layer, .006 * layer, -.013 * layer]
        down = np.array([.12 + layer * .23, -1, .20])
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
            w = step(.998, .875, q.P[:, 1])[:, None]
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
    if level == 2:
        # Preserve a closed shaft through the fist even at the coarsest distance.
        hammer = [rod([at + [0, -.08, 0], at + [0, .24, 0]], .019, c['wood'], w, 4, 'leather'),
                  rod([at + [-.093, .226, 0], at + [.093, .226, 0]], .037, c['iron'], w, 4, metal=.7)]
    for q in hammer:
        q.fine = True
        q.apart = level == 2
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


def shearling(t, d, colour, level):
    """The standing fold joins the lapels under the chin. Its inner lip is a
    continuous curve, independent of the triangles cut from the shoulders."""
    a = np.linspace(.41, 2*np.pi-.41, (45, 29, 17)[level])
    x, z = np.sin(a), np.cos(a)
    front = step(.42, .93, z)
    rows, light = [], []
    # From inside the neck to the ridge, over the shoulder and back underneath.
    for r, y, shade in ((.064, 1.475, .42), (.078, 1.546, .68), (.088, 1.568, .94),
                        (.103, 1.574, 1.07), (.128, 1.569, 1.), (.170, 1.548, .97),
                        (.203, 1.527, .96), (.212, 1.514, .87), (.208, 1.499, .62),
                        (.185, 1.477, .45)):
        v = step(.09, .21, r)
        rx = r * (1 - .17*front*v)
        rz = r * (1 - .21*v)
        h = y - front*(.032 + .044*v) - .027*v*step(-.25, -.95, z)
        # The fold runs into the lapel at a constant opening. No pointed
        # corners of the inside leaf should hang out over the shirt.
        end = step(.69, .41, np.minimum(a, 2*np.pi-a))
        lip = .053 + .035*step(.097, .064, r) + .017*v
        px = x*rx + (np.sign(x)*lip - x*rx)*end
        rows.append(np.stack([px, h+.003*np.cos(5*a), z*rz-.010], 1))
        light.append(np.full(len(a), shade))
    collar = wear.turned(sheet(rows, colour, 'wool', .94, t, both=True, shade=np.concatenate(light),
                               W=wear.kerchief_bones(np.vstack(rows))))
    # Close the two cut ends with the same wool. Each cap shares the
    # perimeter of the fold, so it cannot gape when the head turns.
    caps = []
    for side in (1, -1):
        edge = np.asarray(rows)[:, 0 if side > 0 else -1]
        centre = edge.mean(0) - [side*.016, 0, 0]
        points = np.vstack([centre, edge])
        i = np.arange(len(edge))
        faces = np.stack([i*0, 1+i, 1+(i+1)%len(i)], 1)
        if side > 0:
            faces = faces[:, ::-1]
        q = made(points, faces, wear.normals(points, faces), points[:, 1:],
                 colour*.88, 'wool', .95, wear.kerchief_bones(points))
        q.fine = True
        caps.append(q)
    edge = lambda y: np.interp(y, [1.15, 1.35, 1.50], [.055, .067, .059])
    wide = lambda y: np.interp(y, [1.16, 1.30, 1.38, 1.42, 1.43, 1.50], [.010, .046, .094, .069, .053, .041])
    lapels = town.lapels(t, d, colour, 'wool', edge, wide, 1.49, 1.16, level, out=.019)
    rng = np.random.default_rng(14)
    out = []
    for p in lapels + [collar]:
        # Keep the neck seam smooth. The nap breaks up the outside silhouette.
        pile = step(.081, .132, np.hypot(p.P[:, 0], p.P[:, 2]+.01))
        if p is collar:
            pile *= np.tile(1-end, len(rows))
        p.P += p.N * (pile*rng.uniform(.001, .006, len(p.P)))[:, None]
        p.more['color'][:, :3] *= rng.uniform(.75, 1.20, (len(p.P), 1))
        if p is not collar:
            p = wear.hem(p, .013, lip=.002, dark=.66)
        p.fine = True
        out.append(p)
    return out + caps


def cuff_lining(t, side, colour, level):
    # A turned sleeve continues into the wrist. The wrist is much narrower
    # than the flared cuff when the hand swings up towards the camera.
    a = np.linspace(0, 2*np.pi, (21, 13, 9)[level])
    rows = [np.stack([side*town.SX+r*np.sin(a), y+.002*np.sin(a+side), r*np.cos(a)], 1)
            for r, y in ((.064,.984), (.060,.958), (.052,.951), (.031,.962), (.015,.971))]
    q = sheet(rows, colour*.63, 'leather', .9, t, loop=True,
              W=bone((6 if side > 0 else 9, 1)))
    q.fine = True
    return q


def spike_layers(t, c, level):
    legs = wear.trousers(t, c['trousers'], into=.174, top=1.05, room=.008)
    boots = town.work_boots(t, c, level, .215)
    # Both cuts of replacement boots come with their own tucked trousers.
    cuffs = town.turn_ups(t, legs[0], c['trousers'] * 1.35, level, .205, .059)
    parts = wear.off('legs', legs + cuffs)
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
    # Stop the cut edges of the shirt and suede inside the folded collar.
    # The underlying body includes the base of a neck up to 1.62 m.
    for pieces, i in ((over, 4), (over, 0), (over, 2), (shirt, 0)):
        q = pieces[i]
        x, y, z = q.P.T
        pieces[i] = clip(q, 1.486 + .048*step(.113, .178, abs(x)) - y)
    d = town.cover_of(shirt[:1] + [over[4]], 1.04).ease(2)
    fleece = shearling(t, d, c['fleece'], level)
    for side in (1, -1):
        over.append(cuff_lining(t, side, c['coat'], level))
    if level < 2:
        for y in (1.105, 1.193):
            over.append(button(d.at_x(-.087, y, .008), .014, c['belt'], t))
        # The brass hoop passes through the left lobe.
        ring = np.linspace(0, 2*np.pi, 17)
        hoop = np.array([.074, 1.652, .016]) + np.stack([.009*np.cos(ring), .013*np.sin(ring), .005*np.cos(ring)], 1)
        earring = rod(hoop, .0022, c['brass']*1.45, bone((HEAD, 1)), 5, metal=.91, up=(-.5, 0, 1), cap=False)
        earring.fine = True
        parts.append(earring)
    for sleeve in sleeves(t, c['shirt']):
        x, y, _ = sleeve.P.T
        shirt.append(clip(sleeve, 1.462 + .032*step(.115, .174, abs(x)) - y))
    ease_shoulders(shirt + over)
    band = shirt_band(t, c['shirt'], level)
    # A continuous rolled shirt edge covers the join to the fitted throat.
    a = np.linspace(0, 2*np.pi, (41, 23, 13)[level])
    neck = [np.stack([r*np.sin(a), h-.022*np.cos(a), r*np.cos(a)-.009], 1)
            for r, h in ((.055,1.537), (.082,1.539), (.089,1.533), (.095,1.496), (.089,1.482))]
    band = joined([band, sheet(neck, c['shirt']*.86, 'linen', .92, t, loop=True,
                               W=wear.kerchief_bones(np.vstack(neck)))])
    band.fine = True
    under = parts + wear.off('front', shirt + [band])
    return under, over + fleece, boots


def spike(t, c, level):
    # Hats are already separate in person.py (felt). Skin is packed with the face.
    under, outer, boots = spike_layers(t, c, level)
    return under + wear.off('coat', outer) + wear.off('boots', boots)


OUTFITS = dict(spike=spike)


def derby(x, z, t, base, tall):
    # A short straight band, then the rounded dome. A shallow knock above the right brow.
    a = max(t - .23, 0) * 1.67
    r = np.cos(a) - .065 * np.exp(-((x + .55)**2 + (z - .83)**2 + (t - .53)**2) / .032)
    y = base - 3 + 2*x + 3*z + 19 * min(t / .23, 1) + (tall - 33) * np.sin(a)
    return np.array([96*x*r, y, -76 + 113*z*r - 6*t])


wear.HATS.update(derby=dict(reach=36, roll=17, dip=2, tall=100, base=49, wave=2.4, crown=derby,
                           rise=1., crease=0., dents=0., brim=dict(y=46, z=-76, rx=115, rz=130)))


def blanket(t, over, c, level):
    """A blanket caught at the throat. One short fold over the right shoulder, the long
    corner behind the left knee. The cream stripe follows the bias of the woven edge."""
    n = (76, 44, 22)[level]
    a = np.linspace(0, 2*np.pi, n + 1)
    x, z = np.sin(a), np.cos(a)
    # Cut on the diagonal. The long part hangs behind the sleeve, leaving the hand free.
    low = np.interp(a, [0, .46, 1.1, 1.49, 1.9, 2.42, 3.1, 3.94, 4.76, 5.6, 2*np.pi],
                    [1.382, 1.257, 1.063, .969, .824, .597, .873, 1.192, 1.345, 1.406, 1.382])
    q = joined([Piece(p.P, p.T, p.N) for p in over])
    globe = coat.Globe(q.P, q.T, (0, 1.30, -.01), ease=4)
    yoke = np.stack([.31*x, .047 + .07*z**2, .175*z], 1)
    shoulder = globe.at(yoke, .038)
    top = np.stack([.075*x, 1.546 - .054*step(.45, 1, z), .101*z - .009], 1)
    toe = np.stack([(.352 + .015*np.sin(10*a))*x, low, .205*z - .012], 1)
    back = step(1.30, .76, low)
    toe[:, 2] -= .138 * back
    toe[:, 0] -= .053 * back
    # High hems sit right on the shoulder. Further down the cloth falls close to vertical.
    floor = globe.at(toe - globe.c, .042)
    end = floor + (toe - floor) * step(1.40, 1.18, low)[:, None]
    rows, shade, dye = [], [], []
    samples = list(np.linspace(0, .77, (17, 10, 5)[level])) + [.80, .82, .936, .952, .99, 1.]
    for v in samples:
        bend = np.clip((shoulder[:, 1] - top[:, 1]) / np.minimum(-.03, end[:, 1] - top[:, 1]), .22, .75)
        u = np.minimum(v / bend, 1)[:, None]
        p = top + (shoulder-top) * u
        p = globe.at(p - globe.c, .036 + .006*np.cos(4*np.pi*u[:, 0]))
        p += (end-p) * np.maximum((v - bend) / (1 - bend), 0)[:, None]
        # Ridges gathered at the neck and broader travelling folds towards the corner.
        ridge = np.sin(27*v + 2.8*x + .9*np.sin(5*a)) * (1 - back*v)
        ripple = np.sin(11*a + 2*v) * back * v
        p += np.stack([x, .5*(1-v)*np.ones_like(x), z], 1) * (.008*ridge + .010*ripple)[:, None]
        # Seen from the train roof the left elbow swings towards the camera.
        # Give the rear fold enough ease to pass over the outside of the sleeve.
        elbow = step(.13, .263, p[:, 0]) * step(1.48, 1.28, p[:, 1]) * step(.80, 1.10, p[:, 1])
        wrap = elbow * step(.047, -.066, p[:, 2])
        p[:, 0] += .028 * elbow
        p[:, 2] -= .064 * wrap
        rows.append(p)
        shade.append(1 + .16*ridge + .10*ripple - .19*(v == 1))
        stripe = step(1.375, 1.255, low) if .82 <= v <= .936 else 0*x
        dye.append(c['blanket'] + stripe[:, None] * (c['border'] - c['blanket']))
    P = np.array(rows).reshape(-1, 3)
    W = town.trunk_bones(P)
    for side, arm in ((1, 5), (-1, 8)):
        # The sleeve lifts the shoulder fold. The free corner must not follow the elbow.
        share = step(.11, .28, side*P[:, 0]) * step(1.55, 1.36, P[:, 1]) * step(1.02, 1.31, P[:, 1])
        W += (bone((arm, 1)) - W) * (.33 * share)[:, None]
    tail = step(1.04, .72, P[:, 1]) * step(-.10, -.21, P[:, 2])
    W += (bone((18, 1)) - W) * tail[:, None]
    return sheet(rows, np.concatenate(dye), 'wool', .94, t, loop=True, both=True, shade=np.concatenate(shade), W=W)


def map_case(c, level):
    """Rolled survey in a leather tube with spun brass caps and two keepers."""
    a, b = np.array([.194, 1.638, -.195]), np.array([-.139, .925, -.361])
    n = (16, 10, 6)[level]
    w = bone((CHEST, 1))
    line = lambda u: a + u*(b-a)
    parts = [rod([a, b], .039, c['tube'], w, n, 'leather')]
    for u, sign in ((0, 1), (1, -1)):
        parts.append(rod([line(u+sign*v) for v in (-.003, 0, .007, .012, .047, .053, .057)],
                         [.037, .046, .047, .043, .043, .045, .041], c['brass'], w, n, metal=.82))
        if level < 2:
            parts.append(rod([line(u+sign*v) for v in (.257, .283)], .043, c['belt'], w, n, 'leather'))
            parts.append(rod([line(u+sign*v) for v in (.261, .27)], .044, c['brass'], w, n, metal=.72))
            # Each keeper continues under the blanket to the crossing shoulder straps.
            anchor = line(u + sign*.27)
            parts.append(rod([anchor, anchor + [sign*.036, .039, .160]],
                             [(.024, .009)]*2, c['belt'], w, 6, 'leather'))
    for p in parts:
        p.fine = True
    return parts


def compass(d, c, level):
    centre = d.at(.69, .984, .03)
    w = bone((HIPS, 1))
    normal = np.array([.42, 0, .907])
    side = np.array([.907, 0, -.42])
    P = centre + [.01, -.099, .022]
    n = 16 if level == 0 else 10
    parts = [rod([centre, P], .005, c['belt'], w, 6, 'leather'),
             rod([P - normal*.009, P + normal*.008], .034, c['brass'], w, n, metal=.85)]
    if level < 2:
        parts.append(rod([P + normal*.008, P + normal*.009], .027, c['border'], w, n))
        for s in (-1, 1):
            tip = P + normal*.010 + s*(side*.009 + [0, .024, 0])
            parts.append(rod([P + normal*.011, tip], [.005, .0008], c['coat'] if s > 0 else c['blanket'], w, 5))
    for p in parts:
        p.fine = True
    return parts


def survey_layers(t, c, level, boot_top=.46):
    # Leave a hand's breadth of trouser under each shaft, also for a shorter replacement.
    legs = wear.trousers(t, c['trousers'], into=boot_top-.074, top=1.07, room=.003)
    for leg in legs:
        x, y, z = leg.P.T
        taper = 1 - .23*step(boot_top+.037, boot_top-.018, y)
        mid = .1*np.sign(x)
        x[:] = mid + (x-mid)*taper
        z *= taper
    boots = wear.boots(t, c['boots'], top=boot_top)
    waist, d = belt(t, legs, c, level)
    parts = wear.off('legs', legs) + waist + compass(d, c, level)
    shirt = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.457, low=1.027, wide=.018, band=False)[4:]
    over = jacket(t, c, level, [.40, .22, .285, .48], 'wool')
    # Keep the shoulder cuts below the rolled scarf, even as the head turns.
    for pieces, i in ((over, 4), (over, 0), (over, 2), (shirt, 0)):
        p = pieces[i]
        x, y, _ = p.P.T
        pieces[i] = clip(p, 1.487 + .048*step(.114, .178, abs(x)) - y)
    # The return of the blanket wraps the back of the upper arm. Cut it
    # from the moving sleeve so that a bent elbow lifts the red cloth too.
    sleeve = over[0]
    x, y, z = sleeve.P.T
    fold = clip(sleeve, np.minimum.reduce([y-1.053-.045*step(-.035,.045,z),
                                         1.474-y, .020-z, x-.125]))
    fold.P += fold.N * .009
    fold.more['color'][:, :3] = c['blanket'] * .96
    fold.more['stuff'][:, 0] = wear.WEAVE['wool'] / 255
    fold.more['stuff'][:, 1] = .94
    over.append(town.flat_collar(t, over, c['shirt'], 'linen', level, broad=.072, stand=.041))
    over[-1].fine = True
    q = joined([Piece(p.P, p.T, p.N) for p in shirt[:2] + over[4:]])
    globe = coat.Globe(q.P, q.T, (0, 1.24, -.01), ease=2)
    for s in (1, -1):
        path = [[s*.163, 1.10, .016], [s*.134, 1.17, .104], [s*.049, 1.275, .171],
                [-s*.072, 1.411, .123], [-s*.12, 1.504, .003], [-s*.135, 1.436, -.14]]
        over.append(town.ribbon(globe, path, .041, c['belt'], t, level, out=.012 + s*.005))
    # A folded neckerchief fills the open collar above the blanket.
    a = np.linspace(0, 2*np.pi, (37, 23, 13)[level])
    rows = []
    for y, r in ((1.468, .106), (1.509, .115), (1.53, .107), (1.535, .102),
                 (1.547, .108), (1.564, .099), (1.568, .084), (1.563, .048)):
        rows.append(np.stack([r*np.sin(a), y-.012*np.cos(a)+.004*np.sin(a*3), r*np.cos(a)-.008], 1))
    tie = sheet(rows, c['tie']*1.55, 'linen', .8, t, loop=True, W=wear.kerchief_bones(np.vstack(rows)))
    tie.fine = True
    if level < 2:
        for side, cuff in ((1, over[1]), (-1, over[3])):
            limb = town.Limb(cuff, side)
            for y in (.971, .993, 1.015):
                p, w = limb.at(np.array([.93]), np.array([y]), .002)
                over.append(button(p[0], .008, c['brass'], t, out=[side, 0, .5], W=w[0]))
    for sleeve in sleeves(t, c['shirt']):
        x, y, _ = sleeve.P.T
        shirt.append(clip(sleeve, 1.462 + .032*step(.115, .174, abs(x)) - y))
    ease_shoulders(shirt + over)
    # The compass and tube belong to the surveyor, even in a different coat.
    under = parts + wear.off('front', shirt + [shirt_band(t, c['shirt'], level), tie]) + map_case(c, level)
    return under, over + [fold, blanket(t, shirt[:1] + over, c, level)], boots


def survey(t, c, level):
    under, outer, boots = survey_layers(t, c, level)
    return under + wear.off('coat', outer) + wear.off('boots', boots)


OUTFITS['survey'] = survey
