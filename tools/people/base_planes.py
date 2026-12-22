"""Head F: a face drawn by hand in clean planes. No scan, no reduced copy of another head: every corner below was
placed by hand from the painting, and the face is a list of planes between corners.

Millimetres, Y up, the face looks along +Z, the origin lies between the middles of the eyeballs. The person's left is +x.
"""
import numpy as np

EYE, RADIUS = np.array([32., 0, 0]), 12.2
# name: x, y, z of the person's left half; names that start with 0 lie on the middle line
C = {
    # the opening of the eye, from the nose out
    'ei': (18.2, -2.4, 5.5), 'eu1': (24, 3.6, 10.4), 'eu2': (32, 5.4, 12.9), 'eu3': (40, 4.0, 10.6), 'eo': (46.3, .4, 4.4),
    'el3': (40, -3.9, 9.8), 'el2': (32, -5.2, 11.9), 'el1': (24, -4.6, 9.9),
    # the fold of the upper lid and the edge of the lower one
    'fi': (15, 0, 7.5), 'fu1': (21.5, 8.2, 12), 'fu2': (32, 10.6, 14.4), 'fu3': (42, 8.6, 11.4), 'fo': (50.5, 1.2, 2.5),
    'fl3': (43, -9.2, 8), 'fl2': (32, -12, 11), 'fl1': (21, -9.4, 10),
    # the bone of the brow
    '0b': (0, 13, 22.5), 'bi': (10, 11.5, 20.8), 'b1': (20, 14.5, 19.8), 'b2': (33, 18, 19), 'b3': (45, 16.5, 13.4), 'bo': (54.5, 8, 2.5),
    # the forehead and the temple
    '0g': (0, 30, 24), 'g1': (17, 31, 22.4), 'g2': (35, 32, 16.5), 'g3': (50, 28, 4), 't1': (60, 18, -14), 't2': (63.5, -2, -26),
    '0h': (0, 62, 15), 'h1': (18, 64, 12), 'h2': (37, 58, 3), 'h3': (52, 45, -11), 'h4': (62, 28, -28), 'h5': (66, 8, -42),
    # the nose
    '0r': (0, 2, 17.5), 'ns': (7.4, 1.5, 13.8), '0m': (0, -15, 27.5), 'nb': (6.2, -15.5, 23.8), 'nc': (13.5, -16, 13.5),
    '0t': (0, -35.5, 40), 'nt': (6, -37, 37.4), '0u': (0, -43, 37), 'w1': (10.5, -31, 27.5), 'w2': (16.8, -39.5, 19.6), 'w3': (13.4, -46, 20.4),
    'nn': (6.4, -46, 29), '0s': (0, -49.5, 27.6), 'ss': (7.5, -49, 24.8), 'nj': (20, -37, 14),
    # the cheek
    'k1': (36, -22, 12.8), 'k2': (52, -14, 2), 'k3': (64, -14, -20), 'k4': (31, -36, 13.6), 'k5': (48, -34, 1.5), 'k6': (61.5, -33, -23),
    'c1': (41, -54, 2.5), 'c2': (55.5, -52, -20), 's1': (23, -50, 16.4), 's2': (32, -66, 9.6),
    # the lips: upper edge, seam, lower edge
    '0p': (0, -58.4, 29.6), 'p1': (5.5, -57, 29), 'p2': (15, -60.4, 24.6), 'pc': (26.2, -65.2, 15.4),
    '0q': (0, -65.4, 28), 'q1': (8, -64.8, 27), 'q2': (17, -65.2, 22.2),
    '0v': (0, -65.6, 27.6), 'v1': (8, -65, 26.6), 'v2': (17, -65.4, 21.8), '0l': (0, -74, 27), 'l1': (9, -73.4, 25.8), 'l2': (18, -70.4, 20.8),
    # chin and jaw
    '0f': (0, -82, 19.6), 'f1': (12, -81.6, 18), 'f2': (24.5, -78, 12.6), '0c': (0, -98, 23.4), 'c3': (12.5, -98.5, 20.6), 'c4': (26, -94, 9.6),
    '0d': (0, -109.5, 15), 'd1': (14, -108.6, 11.6), 'j1': (31, -100.5, -4), 'j2': (45, -87, -22), 'j3': (57, -67, -45), 'j4': (64, -44, -57),
    '0e': (0, -108, -20), 'e1': (22, -101, -26), 'e2': (42, -86, -47),
    # the neck, front to back, three rings
    '0x': (0, -122, -31), 'x1': (22, -120, -36), 'x2': (40, -113, -58), 'x3': (47, -98, -86), 'x4': (35, -86, -116), '0x5': (0, -80, -128),
    '0y': (0, -158, -27), 'y1': (24, -157, -32), 'y2': (44, -153, -58), 'y3': (49, -146, -90), 'y4': (34, -138, -122), '0y5': (0, -134, -134),
    '0z': (0, -196, -22), 'z1': (30, -196, -27), 'z2': (58, -196, -56), 'z3': (64, -196, -92), 'z4': (42, -196, -130), '0z5': (0, -196, -142),
    # the skull, under the hair
    '0k1': (0, 92, -14), 'a1': (30, 88, -18), 'a2': (54, 72, -34), 'a3': (68, 46, -54), 'a4': (72, 14, -66), 'a5': (70, -18, -74), 'a6': (60, -52, -78),
    '0k2': (0, 106, -62), 'o1': (34, 98, -66), 'o2': (60, 74, -78), 'o3': (74, 40, -88), 'o4': (75, 4, -96), 'o5': (66, -34, -104), 'o6': (50, -66, -108),
    '0k3': (0, 88, -122), 'i1': (32, 80, -122), 'i2': (54, 56, -124), 'i3': (64, 24, -128), 'i4': (62, -8, -132), 'i5': (50, -42, -134),
    '0k4': (0, 34, -160), 'm1': (28, 30, -156), '0k5': (0, -10, -164), 'm2': (28, -14, -158), '0k6': (0, -50, -148), 'm3': (26, -54, -142),
    # the ear
    'r0': (68, 8, -52), 'r1': (75, 14, -58), 'r2': (81, 11, -69), 'r3': (82, -4, -76), 'r4': (77, -21, -71), 'r5': (70, -34, -62), 'r6': (67, -30, -53),
    'r7': (67.5, -10, -48), 'r8': (71, -9, -53), 'r9': (72.5, 3, -62), 'ra': (72.5, -9, -67), 'rb': (69.5, -20, -61),
    'rx': (70, 8, -72), 'ry': (70.5, -8, -78), 'rz': (68, -24, -72),
}
# planes between corners, counter-clockwise seen from outside
F = '''
ei eu1 fu1 fi|eu1 eu2 fu2 fu1|eu2 eu3 fu3 fu2|eu3 eo fo fu3|eo el3 fl3 fo|el3 el2 fl2 fl3|el2 el1 fl1 fl2|el1 ei fi fl1
fi fu1 b1 bi|fu1 fu2 b2 b1|fu2 fu3 b3 b2|fu3 fo bo b3|ns fi bi|0r ns bi 0b
0b bi g1 0g|bi b1 g1|b1 b2 g2 g1|b2 b3 g3 g2|b3 bo t1 g3|bo fo t2 t1|fo k2 k3 t2|0g g1 h1 0h|g1 g2 h2 h1|g2 g3 h3 h2|g3 t1 h4 h3|t1 t2 h5 h4
0m nb ns 0r|nb nc fi ns|fi nc fl1|0t nt nb 0m|nt w1 nb|w1 nc nb|w1 w2 nj nc|0u nn nt 0t|nn w3 w1 nt|w3 w2 w1|0s ss nn 0u|ss w3 nn|nc nj fl1
fl1 nj k1 fl2|nj k4 k1|fl2 k1 k2 fl3|fl3 k2 fo|k1 k4 k5 k2|k2 k5 k6 k3|k4 c1 k5|k5 c1 c2 k6|w2 s1 nj|w3 s1 w2|nj s1 k4|s1 s2 c1 k4
0p p1 ss 0s|p1 p2 s1 ss|ss s1 w3|p2 pc s2 s1|0q q1 p1 0p|q1 q2 p2 p1|q2 pc p2
0l l1 v1 0v|l1 l2 v2 v1|l2 pc v2|0f f1 l1 0l|f1 f2 l2 l1|f2 s2 pc l2
0c c3 f1 0f|c3 c4 f2 f1|c4 c1 s2 f2|0d d1 c3 0c|d1 j1 c4 c3|j1 j2 c1 c4|j2 c2 c1|j2 j3 c2|j3 j4 k6 c2|j4 r6 r7 k3 k6|k3 r7 h5 t2
0e e1 d1 0d|e1 e2 j1 d1|e2 j2 j1|e2 a6 j3 j2|a6 j4 j3|0x x1 e1 0e|x1 x2 e2 e1|x2 x3 a6 e2|x3 o6 a6|x3 x4 o6|x4 0x5 0k6 m3 i5 o6
0y y1 x1 0x|y1 y2 x2 x1|y2 y3 x3 x2|y3 y4 x4 x3|y4 0y5 0x5 x4|0z z1 y1 0y|z1 z2 y2 y1|z2 z3 y3 y2|z3 z4 y4 y3|z4 0z5 0y5 y4
0h h1 a1 0k1|h1 h2 a2 a1|h2 h3 a2|h3 h4 a3 a2|h4 h5 a4 a3|h5 r0 a4|h5 r7 r0|r6 a5 a4 r0|j4 a6 a5 r6
0k1 a1 o1 0k2|a1 a2 o2 o1|a2 a3 o3 o2|a3 a4 o4 o3|a4 a5 o5 o4|a5 a6 o6 o5|0k2 o1 i1 0k3|o1 o2 i2 i1|o2 o3 i3 i2|o3 o4 i4 i3|o4 o5 i5 i4|o5 o6 i5
0k3 i1 i2 m1 0k4|i2 i3 m1|i3 i4 m2 m1|0k4 m1 m2 0k5|i4 i5 m3 m2|0k5 m2 m3 0k6
r7 r8 r9 r1 r0|r9 r2 r1|r9 ra r3 r2|ra rb r4 r3|rb r6 r5 r4|r8 rb ra r9|r7 r6 rb r8|r1 r2 rx r0|r2 r3 ry rx|r3 r4 rz ry|r4 r5 rz|r5 r6 rz
'''


def build(corners=C, faces=F):
    """corners, triangles, the number of each named corner on each side, and which plane a triangle belongs to"""
    V = {n: np.array(corners[n], float) for n in corners}
    verts, index, tris, planes = [], {}, [], []

    def at(n, side):
        key = (n, 1 if n[0] == '0' else side)
        if key not in index:
            index[key] = len(verts)
            verts.append(V[n] * ([side, 1, 1] if n[0] != '0' else [0, 1, 1]))
        return index[key]
    for face in faces.replace('\n', '|').split('|'):
        k = face.split()
        if not k:
            continue
        if len(k) == 4:  # a plane of four corners is cut along its shorter way
            a, b, c, d = (V[n] for n in k)
            cut = [(0, 1, 2), (0, 2, 3)] if np.linalg.norm(a - c) <= np.linalg.norm(b - d) else [(0, 1, 3), (1, 2, 3)]
        else:
            cut = [(0, i, i + 1) for i in range(1, len(k) - 1)]
        for side in (1, -1):
            for t in cut:
                q = [at(k[i], side) for i in t]
                tris.append(q if side == 1 else q[::-1])
                planes.append((tuple(k), side))
    return np.array(verts), np.array(tris), index, planes


def rows(text):
    """'a b 1 | c .5' as {a: 1, b: 1, c: .5}"""
    out = {}
    for part in text.split('|'):
        *names, w = part.split()
        out.update({n: float(w) for n in names})
    return out


# how far each corner goes with the lower jaw
JAW = rows('0v v1 v2 0l l1 l2 0f f1 f2 0c c3 c4 0d d1 1 | pc .46 | j1 .92 | j2 .62 | j3 .22 | c1 .3 | c2 .12 | s2 .42 | s1 .06 | 0e .55 | e1 .5 | e2 .3 | q2 .08')


def moves(corners=C):
    """each move as a change of named corners on the person's left; `side` says which half does it (0: both)"""
    V = {n: np.array(corners[n], float) for n in corners}
    out = {}

    def put(name, side, **d):
        out.setdefault(name, []).append((side, {k.replace('_', '0', 1) if k[0] == '_' else k: np.array(v, float) for k, v in d.items()}))
    for name, side in (('blinkL', 1), ('blinkR', -1)):
        put(name, side, eu1=V['el1'] - V['eu1'] + [0, .5, .5], eu2=V['el2'] - V['eu2'] + [0, .6, .9], eu3=V['el3'] - V['eu3'] + [0, .5, .7],
            fu1=(0, -3.2, .6), fu2=(0, -4.6, .9), fu3=(0, -3.4, .8), el1=(0, .3, 0), el2=(0, .4, 0), el3=(0, .3, 0))
    put('lidsDown', 0, eu1=(0, -2.6, .3), eu2=(0, -4.0, .4), eu3=(0, -2.8, .3), fu1=(0, -1.2, .2), fu2=(0, -1.9, .3), fu3=(0, -1.3, .2), el1=(0, -.6, 0), el2=(0, -.9, 0), el3=(0, -.6, 0))
    put('wide', 0, eu1=(0, 1.2, -.3), eu2=(0, 1.9, -.4), eu3=(0, 1.3, -.3), fu1=(0, .8, 0), fu2=(0, 1, 0), fu3=(0, .8, 0))
    put('squint', 0, el1=(0, 1.3, .1), el2=(0, 2.1, .2), el3=(0, 1.6, .1), fl1=(0, 1.8, .8), fl2=(0, 2.6, 1.2), fl3=(0, 2.4, 1), k1=(0, 2.4, 1.4), k2=(0, 1.6, 1), eu2=(0, -.8, 0), eu3=(0, -.7, 0))
    for name, side in (('browDownL', 1), ('browDownR', -1)):
        put(name, side, bi=(-2, -4.2, .8), b1=(-1.6, -4.2, .8), b2=(-.6, -2.6, .5), b3=(0, -1, 0), g1=(-1, -2, 0), fu1=(0, -1.8, .3), fu2=(0, -1.3, .3), _b=(0, -1.4, .3), ns=(-.4, -.8, .6))
    put('browUp', 0, bi=(0, 4.4, -.3), b1=(0, 3.8, -.3), b2=(0, 1.8, -.3), _b=(0, 2.4, 0), g1=(0, 2, 0), _g=(0, 1.8, 0), fu1=(0, 1.2, 0))
    for name, side in (('browOutL', 1), ('browOutR', -1)):
        put(name, side, b1=(0, 1.6, 0), b2=(0, 4.4, -.4), b3=(0, 5, -.6), bo=(0, 3, -.6), g2=(0, 2.2, 0), fu2=(0, 1.2, 0), fu3=(0, 1.8, 0))
    hinge, a = np.array([0, -22., -62]), np.radians(15)
    c, s = np.cos(a), np.sin(a)
    jaw = {n: np.array([0, c * d[1] - s * d[2], s * d[1] + c * d[2]]) - np.array([0, d[1], d[2]]) for n, d in ((n, V[n] - hinge) for n in JAW)}
    out['jaw'] = [(0, {n: jaw[n] * w for n, w in JAW.items()})]
    # with the jaw down, this brings the lips together again
    shut = {n: -jaw[n] * w for n, w in rows('0v v1 .62 | v2 .62 | 0l l1 .55 | l2 .5 | pc .1 | 0f f1 .2').items()}
    for n, w in rows('0q q1 .38 | q2 .34 | 0p p1 .28 | p2 .24').items():
        shut[n] = jaw['0v'] * w
    out['close'] = [(0, shut)]
    put('funnel', 0, pc=(-6, 0, 5), q2=(-3, 1.2, 5), q1=(-.8, 2, 5.4), _q=(0, 2, 5.4), p2=(-2.6, .8, 4.4), p1=(-.6, 1.4, 4.6), _p=(0, 1.4, 4.6),
        v2=(-3, -1.8, 5), v1=(-.8, -3, 5.4), _v=(0, -3, 5.4), l2=(-2.6, -1.6, 4.6), l1=(-.8, -2.2, 5), _l=(0, -2.2, 5), s2=(-3, 0, 2.4), s1=(-1, 0, 1), f2=(-2, 0, 1.6))
    put('pucker', 0, pc=(-9, 0, 6.4), q2=(-5, 0, 6), q1=(-1.8, 0, 6), _q=(0, 0, 6), p2=(-4, .2, 5.4), p1=(-1.2, .4, 5.4), _p=(0, .4, 5.4),
        v2=(-5, 0, 6), v1=(-1.8, 0, 6), _v=(0, 0, 6), l2=(-4.2, 0, 5.4), l1=(-1.6, 0, 5.6), _l=(0, 0, 5.6), s2=(-5, 0, 3.4), s1=(-1.6, 0, 1.4), f2=(-3.4, .4, 2), c1=(-1.6, 0, 0))
    for name, side in (('smileL', 1), ('smileR', -1)):
        put(name, side, pc=(5.4, 5.2, -2.6), q2=(2.8, 1.8, -1.4), v2=(2.8, 1.6, -1.4), p2=(2.6, 1.6, -1.2), l2=(2.8, 1.4, -1.2), p1=(.6, .3, -.4), l1=(.8, .2, -.4),
            s2=(4, 4, .8), s1=(2, 2, 1.2), k4=(1.4, 2.6, 2.2), k5=(.6, 2.4, 1.6), c1=(1.8, 2.4, 1.4), k1=(0, 1.4, 1), f2=(1.6, 1.2, -.4), fl2=(0, .5, .3))
    put('frown', 0, pc=(1, -4.4, -.6), q2=(.4, -1.6, 0), v2=(.4, -1.6, 0), p2=(.3, -1, 0), l2=(.3, -1.2, 0), s2=(.6, -2.6, 0), f2=(.4, -1, .6))
    put('press', 0, _p=(0, -1.6, -1), p1=(0, -1.6, -1), p2=(0, -1, -.8), _q=(0, .2, -1.2), q1=(0, .2, -1.2), _v=(0, .2, -1.2), v1=(0, .2, -1.2), _l=(0, 2.2, -1), l1=(0, 2.2, -1), l2=(0, 1.4, -.8), pc=(.8, .4, -.8))
    put('rollLow', 0, _v=(0, 2.2, -5), v1=(0, 2.2, -5), v2=(0, 1.4, -3.4), _l=(0, 3, -2.6), l1=(0, 3, -2.6), l2=(0, 2, -1.8))
    put('upperUp', 0, _p=(0, 3, .4), p1=(0, 3.4, .4), p2=(.2, 2.8, .4), _q=(0, 4, .2), q1=(0, 4, .2), q2=(.2, 2.6, 0), s1=(.4, 1.8, .8), ss=(.3, 1, .2), w3=(.4, .8, 0))
    put('lowerDown', 0, _v=(0, -4.2, .2), v1=(0, -4, .2), v2=(.4, -2.6, 0), _l=(0, -3.4, .6), l1=(0, -3.2, .6), l2=(.4, -2, .4), _f=(0, -1, .4), f1=(0, -1, .4))
    put('stretch', 0, pc=(5, -1.2, -3), q2=(2.6, 0, -1.6), v2=(2.6, -.6, -1.6), p2=(2.2, .2, -1.2), l2=(2.4, -.6, -1.4), s2=(3, -.6, -1), q1=(1, 0, -.6), v1=(1, 0, -.6))
    put('sneer', 0, w1=(.6, 1.8, .4), w2=(1, 2, .2), w3=(.8, 1.6, 0), nj=(0, 2, 1), s1=(.4, 1.8, .8), nb=(0, .8, .4), nc=(0, 1, .6))
    return out


def spread_moves(index, count, m):
    """the named moves as one change for each point of the built head"""
    out = {}
    for name, parts in m.items():
        d = np.zeros((count, 3))
        for side, change in parts:
            for n, v in change.items():
                for s in (1, -1):
                    if side in (0, s) and (n, s) in index and not (n[0] == '0' and s == -1):
                        d[index[n, s]] += v * ([s, 1, 1] if n[0] != '0' else [0, 1, 1])
                    elif n[0] == '0' and s == 1 and side == -1:
                        d[index[n, 1]] += v * [0, 1, 1]
        out[name] = d
    return out
