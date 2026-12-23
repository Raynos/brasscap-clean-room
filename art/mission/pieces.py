# The Mission of the Brass Bell, after its pack sheet and the board of the Deacon's scene,
# docs/v3/art/scenes/the-deacon.jpg.
import math

from kit import *
from shapes import *

HEMP = 0xB08A56
# The bell rope's origin is the middle of the Deacon's hold (world/props/hands-on.ts, BELL_ROPE): END is its end and
# TOP how far up it is modelled, the rest of it to the wall being a plain line. His hands are 107 mm over and under the
# origin (chars/acting.ts, deacon_count), so the knots go by the hands: one between them, and one every 214 mm. A
# knot is 12 cm from end to end and a hand 9, which is all the room there is.
TOP, END = 1.5, -0.85
KNOTS = [0.214 * i for i in range(-3, 7)]


@piece('bell_rope', seed=5)
def bell_rope(k):
    """Three strands laid up right-handed, 42 mm through, a knot over each hand and on up, a whipped end."""
    k.ground = False
    k.dust = 0.0
    k.ao = 0.4
    end, long = END, TOP - END
    if k.lod == 0:
        pitch, per = 0.15, 7
        n = int(long / pitch * per)
        for s in range(3):
            a0 = s * math.tau / 3
            path = [(math.cos(a0 + i / per * math.tau) * 0.0112, TOP - long * i / n, math.sin(a0 + i / per * math.tau) * 0.0112) for i in range(n + 1)]
            k.tube(path, 0.0112, None, 5, 'rope', shade(HEMP, (1.0, 0.93, 1.07)[s]), limit=80)
    else:
        k.tube([(0, TOP - long * i / 4, 0) for i in range(5)], 0.0205, None, 5 if k.lod == 1 else 3, 'rope', shade(HEMP, 0.9))
    for i, y in enumerate(KNOTS if k.lod < 2 else ()):  # (past 18 m a knot is less than a pixel)
        tilt = 0.2 * (-1) ** i
        if k.lod:
            with k.at(0, y, 0, rx=tilt):
                k.lathe([(0.02, -0.04), (0.046, -0.018), (0.046, 0.018), (0.02, 0.04)], 7, 'rope', HEMP, 0.0, 60)
            continue
        # an overhand knot pulled tight: a turn and three quarters round the rope, and the bight tucked under itself
        with k.at(0, y, 0, ry=k.r(0, 6.28), rx=tilt):
            m = 15
            path = []
            for q in range(m + 1):
                u = q / m
                a = u * 1.75 * math.tau
                r = 0.012 + 0.0225 * min(1.0, 5 * u, 5 * (1 - u))
                path.append((math.cos(a) * r, 0.03 - 0.06 * u + 0.006 * math.sin(2 * a), math.sin(a) * r))
            k.tube(path, 0.0185, None, 7, 'rope', shade(HEMP, k.r(0.95, 1.08)), limit=80)
            k.tube([(0.03, 0.026, 0.012), (0.045, 0.0, 0.006), (0.032, -0.028, -0.01)], 0.0165, None, 6, 'rope', shade(HEMP, 0.92), limit=80)
    # its end: whipped with twine, the strands let go under it
    if k.lod < 2:
        k.lathe([(0.0225, end + 0.02), (0.026, end + 0.03), (0.026, end + 0.075), (0.0225, end + 0.085)], 9 if k.lod == 0 else 5, 'rope', 0x7A2A22, 0.0, 50)
    if k.lod == 0:
        for i in range(11):
            a = i / 11 * math.tau + k.r(-0.2, 0.2)
            c, s = math.cos(a), math.sin(a)
            L = k.r(0.07, 0.12)
            k.tube([(c * 0.012, end + 0.02, s * 0.012), (c * 0.024, end - L * 0.5, s * 0.024), (c * k.r(0.026, 0.05), end - L, s * 0.036)], 0.0042, 0.0015, 3, 'rope', shade(HEMP, k.r(0.85, 1.15)))
    else:
        k.lathe([(0.0, end - 0.09), (0.034, end - 0.08), (0.02, end + 0.02)], 5 if k.lod == 1 else 3, 'rope', HEMP, 0.0, 60)


# ----------------------------------------------------------------- the dead
BONE = 0xCDBE9C
# half a skull without its jaw, looking along +z: ten heights, at each nine points from the middle of the face round to the back
SKULL = (
    (0.060, ((0, 0.083), (0.012, 0.081), (0.023, 0.073), (0.029, 0.058), (0.034, 0.038), (0.036, 0.016), (0.032, -0.016), (0.022, -0.036), (0, -0.042))),
    (0.078, ((0, 0.086), (0.013, 0.084), (0.028, 0.074), (0.043, 0.056), (0.055, 0.036), (0.058, 0.012), (0.054, -0.042), (0.036, -0.076), (0, -0.084))),
    (0.097, ((0, 0.083), (0.012, 0.085), (0.030, 0.079), (0.050, 0.064), (0.066, 0.040), (0.064, 0.010), (0.066, -0.046), (0.045, -0.091), (0, -0.104))),
    (0.114, ((0, 0.087), (0.010, 0.086), (0.027, 0.052), (0.045, 0.047), (0.064, 0.046), (0.061, 0.014), (0.071, -0.046), (0.049, -0.098), (0, -0.112))),
    (0.133, ((0, 0.090), (0.011, 0.087), (0.027, 0.050), (0.045, 0.046), (0.062, 0.050), (0.058, 0.016), (0.074, -0.045), (0.051, -0.098), (0, -0.113))),
    (0.149, ((0, 0.094), (0.014, 0.096), (0.031, 0.093), (0.049, 0.081), (0.062, 0.058), (0.061, 0.020), (0.075, -0.040), (0.050, -0.094), (0, -0.108))),
    (0.172, ((0, 0.086), (0.016, 0.085), (0.032, 0.079), (0.047, 0.066), (0.058, 0.044), (0.065, 0.014), (0.071, -0.034), (0.048, -0.081), (0, -0.093))),
    (0.194, ((0, 0.064), (0.014, 0.062), (0.027, 0.056), (0.039, 0.044), (0.048, 0.026), (0.052, 0.002), (0.054, -0.029), (0.037, -0.058), (0, -0.067))),
    (0.210, ((0, 0.026), (0.007, 0.025), (0.013, 0.022), (0.019, 0.016), (0.023, 0.008), (0.025, -0.004), (0.026, -0.016), (0.018, -0.028), (0, -0.032))),
)


@piece('skull', seed=71)
def skull(k):
    """A human skull, sat on its jaw, looking along +z: sunken eyes, cheekbones, a hole for a nose, what teeth are left."""
    k.ground = False
    k.dust, k.dust_h = 0.25, 0.05
    k.ao = 0.5
    L0, L2 = k.lod == 0, k.lod == 2
    rows = SKULL if L0 else [SKULL[i] for i in ((0, 2, 4, 5, 7) if k.lod == 1 else (0, 2, 5, 7))]
    at = range(9) if L0 else (0, 1, 3, 4, 6, 8) if k.lod == 1 else (0, 4, 6, 8)
    n = len(at)
    m = 2 * n - 2
    pts = []
    for y, half in rows:
        right = [half[i] for i in at]
        pts += [(x, y, z) for x, z in right] + [(-x, y, z) for x, z in right[-2:0:-1]]
    top = len(pts)
    pts += [(0, 0.213, -0.006), (0, 0.066, -0.004)]
    faces, tones = [], []
    # which points lie at the bottom of an eye, and the ring of squares round them
    deep = {(r, i) for r in ((3, 4) if L0 else (2,)) for i in ((2, 3) if L0 else (2,))} if not L2 else set()
    deep |= {(r, (m - i) % m) for r, i in deep}
    tone = lambda j: 0.07 if (j // m, j % m) in deep and j < top else 1.0
    for r in range(len(rows) - 1):
        for i in range(m):
            q = (r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i)
            hole = any((j // m, j % m) in deep for j in q)
            faces.append(q)
            tones.append(tuple(tone(j) if tone(j) < 1 else 0.5 if hole else 1.0 for j in q))
    for i in range(m):
        a = (len(rows) - 1) * m
        faces.append((a + i, a + (i + 1) % m, top))
        tones.append((1.0, 1.0, 1.0))
        faces.append(((i + 1) % m, i, top + 1))
        tones.append((0.5, 0.5, 0.3))
    k.mesh(pts, faces, 'stone', BONE, 0.08, limit=24, tones=tones).keep = True
    dark = lambda p, f: setattr(k.mesh(p, f, 'stone', 0x120D0A, 0.0), 'decal', True)
    if L2:
        for s in (-1, 1):
            q = [(s * 0.012, 0.108, 0.086), (s * 0.052, 0.106, 0.062), (s * 0.054, 0.140, 0.066), (s * 0.014, 0.142, 0.094)]
            dark(q if s > 0 else q[::-1], [(0, 1, 2, 3)])
        k.mesh([(-0.034, 0.0, 0.05), (0.034, 0.0, 0.05), (0.05, 0.075, 0.02), (-0.05, 0.075, 0.02), (0, 0.004, 0.082), (0, 0.062, 0.08)], [(0, 4, 5, 3), (4, 1, 2, 5), (1, 0, 3, 2)], 'stone', shade(BONE, 0.8), 0.05).keep = True
        return
    # the nose: a pear with its stalk up
    dark([(0, 0.121, 0.0905), (-0.0115, 0.092, 0.0868), (-0.004, 0.0865, 0.0868), (0, 0.090, 0.0868), (0.004, 0.0865, 0.0868), (0.0115, 0.092, 0.0868)], [(0, 1, 2, 3), (0, 3, 4, 5)])
    # the jaw: up from the hinge, round the chin, and up again
    path = [(0.056, 0.086, 0.004, 0.012), (0.053, 0.052, 0.012, 0.018), (0.047, 0.024, 0.024, 0.016), (0.036, 0.0165, 0.052, 0.0165), (0.020, 0.0175, 0.075, 0.0175), (0.0, 0.019, 0.082, 0.019)]
    if not L0:
        path = [path[i] for i in (0, 2, 4)]
    path += [(-x, y, z, h) for x, y, z, h in (path[-2::-1] if L0 else path[::-1])]
    pts = []
    for x, y, z, h in path:
        d = math.hypot(x, z + 0.03)
        ix, iz = x - x / d * 0.010, z - (z + 0.03) / d * 0.010
        up = 0.006 if y > 0.045 else h  # (the ramus is a blade, leant back)
        back = h if y > 0.045 else 0.0
        pts += [(x, y + up, z - back), (x, y - up, z + back), (ix, y - up, iz + back), (ix, y + up, iz - back)]
    faces = []
    for i in range(len(path) - 1):
        a, b = i * 4, i * 4 + 4
        faces += [(a + j, b + j, b + (j + 1) % 4, a + (j + 1) % 4)[::-1] for j in range(4)]
    e = len(pts) - 4
    faces += [(0, 1, 2, 3)[::-1], (e, e + 1, e + 2, e + 3)]
    k.mesh(pts, faces, 'stone', shade(BONE, 0.92), 0.08, limit=24).keep = True
    # between them the dark, and the teeth
    arc = lambda x, z0, r: (x, z0 - (x / r) ** 2 * 0.021)
    for y0, y1, z0, up in ((0.047, 0.064, 0.0845, True), (0.033, 0.046, 0.0835, False)):
        N = 8 if L0 else 4
        w = 0.052 / N
        for i in range(N):
            if L0 and i == (6 if up else 2):
                continue  # one gone
            x = -0.026 + (i + 0.5) * w
            g = w * (0.42 if L0 else 0.5)
            h = k.r(0, 0.003) if L0 else 0
            a, b = arc(x - g, z0, 0.026), arc(x + g, z0, 0.026)
            q = [(a[0], y0 + (h if up else 0), a[1]), (b[0], y0 + (h if up else 0), b[1]), (b[0], y1 - (0 if up else h), b[1]), (a[0], y1 - (0 if up else h), a[1])]
            k.mesh(q, [(0, 1, 2, 3)], 'stone', shade(BONE, k.r(0.95, 1.12)), 0.25).decal = True
    q = [arc(x, 0.0795, 0.026) for x in (-0.026, -0.013, 0.013, 0.026)]
    dark([(x, 0.030, z) for x, z in q] + [(x, 0.066, z) for x, z in q], [(i, i + 1, i + 5, i + 4) for i in range(3)])
