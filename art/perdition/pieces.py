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
