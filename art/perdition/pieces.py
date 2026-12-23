# The three ropes on the rim. The deck, trap cuts, posts' solids and the crows
# stay in places/perdition.ts. Local +x runs from the steps toward the canyon.
from math import cos, sin, tau
from kit import BRASS, IRON, ROPE, shade, piece

TIMBER = 0x574037
CUT = 0x825641
CORD = 0x967044
SHOE = 0x3A3032
FACE = (0, 0, 1)
UP = (0, 1, 0)


def loop(k, length, turn, drift):
    # The pear widens below the knot. Keep the hole through all three levels.
    n = [16, 10, 6][k.lod]
    s = [6, 4, 3][k.lod]
    r = [0.039, 0.045, 0.055][k.lod]
    with k.at(ry=turn, rz=drift):
        cord = CORD if k.lod == 0 else 0xBA925D
        k.rod((0, 0.03, 0), (0, -length, 0), r, None, s, 'rope', cord, 0, ends=0, limit=132)
        path = []
        for i in range(n):
            a = tau * i / n
            path.append((0.205 * sin(a) * (1 - 0.37 * cos(a)), -length - 0.32 + 0.34 * cos(a), 0))
        k.tube(path, r, None, s, 'rope', cord, closed=True, limit=132,
               tones=(1.18, 0.66) if k.lod == 0 else None)
        if k.lod < 2:
            k.rod((0, -length - 0.035, 0), (0, -length + 0.28, 0), 0.085, 0.073, s, 'rope', shade(CORD, 0.68), 0, limit=105)
        if k.lod == 0:
            coils = [(0.073 * cos(i * tau / 7), -length - 0.013 + i * 0.008, 0.073 * sin(i * tau / 7)) for i in range(36)]
            k.tube(coils, 0.029, None, 4, 'rope', ROPE, limit=102)
    for x in ([-0.047, 0.047] if k.lod == 0 else [0] if k.lod == 1 else []):
        k.tube([(x, -0.02, -0.17), (x, -0.02, 0.17), (x, 0.35, 0.17), (x, 0.35, -0.17)],
               0.047, None, 5 if k.lod == 0 else 3, 'rope', CORD, closed=True, limit=130)


def bell(k):
    # Empty mouth and clapper, two turned bands and a heavier lip.
    profile = [
        [(0.30,-0.80), (0.31,-0.91), (0.397,-0.91), (0.397,-0.86),
         (0.34,-0.81), (0.31,-0.75), (0.295,-0.74), (0.25,-0.60),
         (0.216,-0.38), (0.224,-0.36), (0.22,-0.34), (0.17,-0.28), (0.061,-0.257)],
        [(0.30,-0.91), (0.39,-0.91), (0.39,-0.84), (0.28,-0.74), (0.20,-0.36), (0.08,-0.26)],
        [(0.39,-0.91), (0.16,-0.26)],
    ][k.lod]
    if k.lod == 0:
        cols = [0x402E22, 0x574329, BRASS, 0x855B27, 0x82623B, 0xD5AD61,
                0x624629, 0x917341, 0x61452C, 0xD0A161, 0x947440, 0x57402D]
    else:
        cols = None
    # The underside has its own casting. A single skin disappears
    # from below and would leave the clapper hanging against the sky.
    if k.lod < 2:
        k.lathe([(0.047,-0.383), (0.165,-0.46), (0.30,-0.80 if not k.lod else -0.91)],
                14 if not k.lod else 9, 'brass', 0x45332B, 0.16, cap0=True, limit=82)
    k.lathe(profile, [14,9,5][k.lod], 'brass', 0x94733B, 0.59, cap1=True, cols=cols, limit=82)
    k.rod((0, -0.28, 0), (0, 0, 0), 0.064, None, 5 if k.lod < 2 else 3, ends=0)
    if k.lod < 2:
        k.rod((0,-0.34,0), (0,-1,0.03), 0.025, 0.045, 5, ends=0)
        k.rod((0,-0.92,0.03), (0,-1.03,0.03), 0.078, 0.056, 6, 'iron', IRON)
        k.ropeline([(0,-1,0.03),(0.21,-3.4,-0.12),(0.5,-5.4,-0.35)], 0.018, CORD)


@piece('gallows_frame', seed=1801)
def frame(k):
    k.dust_top, k.wear, k.rust = 0.09, 0.88, 0.64
    # The beam's underside is 4.70 m above the deck. The first post
    # rises through it to support the bell taken from the chapel.
    k.board((-5,4.86,0),(5.2,4.86,0),0.32,0.30,FACE,TIMBER,seg=5,ch=0.026,two=True)
    for side in [-1, 1]:
        x = side * 4.2
        k.board((x,0,0),(x,7.38 if side<0 else 4.74,0),0.275,0.28,FACE,TIMBER,seg=4,ch=0.019,two=True,ends=2)
        k.board((x,3.22,0),(x-side*1.48,4.7,0),0.18,0.19,FACE,CUT,seg=2,ends=0)
        for face in [-1, 1]:
            k.board((x,0.04,face*1.28),(x,1.87,0),0.15,0.155,(1,0,0),TIMBER,seg=2,ends=0)
            if k.lod < 2:
                k.plate((x,4.84,face*0.153),(0,0,face),UP,0.54,0.31,0.027,SHOE)
                k.plate((x+face*0.14,0.25,0),(face,0,0),UP,0.49,0.31,0.016,SHOE)
                if k.lod == 0:
                    for dy in [-0.16,0.16]:
                        for dx in [-0.088,0.088]:
                            k.nail((x+dx,4.84+dy,face*0.181),(0,0,face),0.026,h=0.014)
                    k.nail((x+side*0.158,0.33,face*0.088),(side,0,0),0.025,h=0.012)
    k.board((-5.9,6.9,0),(-4.04,6.9,0),0.20,0.21,FACE,CUT,seg=2,two=True)
    k.board((-4.2,5.61,0),(-5.44,6.85,0),0.14,0.14,FACE,TIMBER,seg=2,ends=0)
    if k.lod < 2:
        k.box(-4.2,7.4,0,0.50,0.08,0.50,SHOE,'iron',0.21)
    with k.at(-5.45,6.9,0):
        bell(k)
    for x, length, turn, drift in ((-2.6,1.75,0.24,-0.026),(0,1.95,-0.32,0.098),(2.6,1.60,0.31,-0.044)):
        with k.at(x,4.70,0):
            loop(k,length,turn,drift)

# Dry stone walling with staggered joints. The well is open down to the
# black of the shaft. The fallen roller and bucket are still on the street.
@piece('dry_well', seed=1811)
def well(k):
    k.dust_h, k.dust_top, k.rust = 0.29, 0.15, 0.7
    n = [11, 8, 6][k.lod]
    rows = [3, 2, 1][k.lod]
    for j in range(rows):
        cap = j == rows - 1
        for i in range(n):
            a = (i + j * 0.47) * tau / n
            b = a + tau / n - (0.014 if not k.lod else 0.003)
            base = j * 0.84 / rows
            top = (j + 1) * 0.84 / rows - (k.r(0.004, 0.047) if cap else 0.007)
            # The block over the split is a step down.
            if cap and i == 1 and rows > 1:
                top -= 0.105
            rad = k.r(0.996, 1.035) if cap else k.r(0.951, 0.984)
            pts, faces = [], []
            for y, outer, inner in [(base, rad, 0.67)] + ([(top - 0.035, rad, 0.67)] if not k.lod else []) + [(top, rad-0.042, 0.70)]:
                pts.extend([(r*cos(t), y, r*sin(t)) for t,r in [(a,outer),(b,outer),(b,inner),(a,inner)]])
            for p in range(0,len(pts)-4,4):
                for s in ([0,1,2,3] if not k.lod else [0,2]):
                    q = p + (s+1)%4
                    faces.append((p+s,p+s+4,q+4,q))
            if cap or not k.lod:
                faces.append(tuple(range(len(pts)-1,len(pts)-5,-1)))
            k.mesh(pts,faces,'stone',shade(0x93624F if cap else 0x765346,k.r(0.59,1.18)),limit=25)
    k.lathe([(0.76,0.035),(0,0.035)],n,'stone',0x190F19)
    for s in [-1,1]:
        k.board((s*0.825,0.73,0),(s*0.86,2.38+s*0.025,0),0.165,0.175,FACE,TIMBER,seg=2,two=True,ends=2)
        if k.lod < 2:
            k.board((s*0.85,1.8,0),(s*0.43,2.23,0),0.088,0.096,FACE,CUT,seg=1,ends=0)
        if not k.lod:
            for face in [-1,1]:
                k.plate((s*0.856,2.22,face*0.104),(0,0,face),UP,0.27,0.134,0.014,SHOE,bolts=2,bolt_r=0.014)
    k.board((-1.055,2.22,0),(1.055,2.265,0),0.152,0.20,FACE,CUT,seg=3,two=True)
    if k.lod < 2:
        k.ropeline([(-0.38,2.17,0),(-0.38,1.83,0.01),(-0.32,1.62,0.03)],0.018,CORD,4)
        k.board((-0.26,0.87,-0.9),(-0.15,0.858,0.94),0.20,0.047,UP,0x705342,seg=2)


def ivory(k, x, y, z, w, d, c):
    # The player's eye only sees the face and the front of each key.
    p = [(x+dx,y+dy,z+dz) for dy,dz in [(0,0),(0,d),(-0.024,d)] for dx in [-w/2,w/2]]
    k.mesh(p,[(0,2,3,1),(2,4,5,3)],'ivory',c,0.18)


@piece('broken_upright', seed=1807)
def upright(k):
    oak, dark = 0x693626, 0x422529
    k.dust, k.dust_top = 0.24,0.14
    k.box(0,0.60,-0.05,1.47,1.20,0.365,dark,axis=UP)
    k.board((-0.76,1.23,-0.025),(0.76,1.23,-0.025),0.44,0.068,UP,oak,seg=2)
    k.board((-0.74,0.705,0.31),(0.74,0.705,0.31),0.37,0.071,UP,oak,seg=1)
    if k.lod == 2:
        k.box(0,0.76,0.32,1.29,0.043,0.24,0xC7B694)
        return
    for s in [-1,1]:
        k.board((s*0.682,0.012,0.401),(s*0.682,0.695,0.4),0.07,0.085,FACE,oak,seg=1)
        k.board((s*0.69,0.02,0.16),(s*0.69,1.20,0.16),0.085,0.073,FACE,oak,seg=1)
        if not k.lod:
            k.box(s*0.689,0.78,0.31,0.08,0.12,0.37,oak,ch=0.008)
            k.board((s*0.68,0.035,-0.2),(s*0.68,0.035,0.46),0.105,0.07,UP,oak,seg=1)
    k.box(0,0.785,0.21,1.35,0.064,0.064,0x271921)
    k.box(0.205,0.997,0.161,0.87,0.34,0.046,oak,axis=(1,0,0))
    k.box(-0.59,0.997,0.161,0.128,0.34,0.046,oak,axis=UP)
    k.box(0.135,0.365,0.162,1.015,0.61,0.052,oak,axis=UP)
    if k.lod == 1:
        k.box(0,0.758,0.338,1.28,0.036,0.19,0xD9C195)
        for i in range(10):
            k.box(i*0.132-0.61,0.785,0.287,0.035,0.031,0.125,0x201721)
        return
    k.board((-0.681,0.863,0.199),(0.681,0.863,0.199),0.058,0.046,FACE,0x925437,seg=1)
    for i in range(9):
        x=-0.506+i*0.031
        k.rod((x,0.86,0.148),(x+0.017,1.209,0.148),0.004,None,3,'brass',BRASS,0.46,ends=0)
    for i in range(52):
        if i in (7,12,13,39,45):
            continue
        x=(i-25.5)*0.0246
        ivory(k,x,k.r(0.761,0.771),0.208,0.0237,k.r(0.218,0.247),shade(0xEAD7B0,k.r(0.64,1.19)))
        if i%7 not in (1,4) and i not in (6,22,51):
            ivory(k,x+0.012,0.792,0.23,0.016,0.116,0x160F17)
    for x in (-0.06,0.06):
        k.box(x,0.052,0.245,0.045,0.034,0.21,BRASS,'brass',0.45)
    # Two uneven splinters at each torn edge of the case.
    for x,y,dx,dy in [(-0.53,1.16,0.15,-0.26),(-0.24,0.89,-0.09,0.19),(-0.385,0.65,-0.17,-0.32),(-0.64,0.071,0.2,0.25)]:
        k.mesh([(x,y,0.19),(x+dx,y+dy,0.18),(x+dx*0.8,y,0.18)],[(0,1,2),(2,1,0)],'wood',0x865038,axis=UP)


@piece('dead_sash', seed=1821)
def sash(k):
    k.ground, k.dust, k.dust_top = False, 0, 0.11
    for s in [-1,1]:
        k.board((s*0.54,-0.082,0),(s*0.54,1.371,0),0.10,0.14,FACE,0x614036,seg=2)
    for y in [-0.04,1.34]:
        k.board((-0.646,y,0.018),(0.646,y,0.018),0.096,0.196,FACE,CUT,seg=2)
    if k.lod < 2:
        k.box(0,0.65,0,0.038,1.31,0.055,0x412E2C,axis=UP)
        k.box(0,0.66,0,1,0.035,0.06,0x412E2C,axis=(1,0,0))
        for x,y,dx,dy in [(-0.49,1.29,0.31,-0.41), (0.49,1.29,-0.24,-0.23), (-0.49,0.01,0.24,0.22),(0.49,0.01,-0.32,0.31)]:
            k.mesh([(x,y,0),(x+dx,y,0),(x+dx*0.53,y+dy*0.51,0),(x,y+dy,0)],
                   [(0,1,2,3),(3,2,1,0)],'glass',0x7791A1,0.78)
    for y,dy in [(0.27,0.19),(0.87,0.30)]:
        k.board((-0.676,y-dy/2,0.099),(0.672,y+dy/2,0.099),0.164,0.057,FACE,0x835535,seg=3,two=True)
        if not k.lod:
            for sx in [-1,1]:
                k.nail((sx*0.534,y+sx*dy*0.397,0.131),FACE,0.017,h=0.008)
