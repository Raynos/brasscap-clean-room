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
