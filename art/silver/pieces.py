# Silver runs through dark, faulted rock behind the drill. +Z faces the
# work light. Tilt the whole face to the angle of the bank at placement.
from math import cos, hypot, sin, tau
from kit import col, piece, shade

SLATE = 0x453D43
ORE = 0x98A4B6
FACES = [0x424253, 0x625C63, 0x778294, 0xA7B6C2, 0xC7C6BB, 0xE4EAF0, 0xFDFAEC]


def underground(k):
    k.dust = k.dust_top = k.rust = 0
    k.reach = 0.32
    k.ao = 0.78


def flake(k, x, y, z, w, h, d, lean, paint, metal=False, sides=5):
    """Block split across the bedding. The top edge shears to the right."""
    pts, faces, colors = [], [], []
    phase = k.r(-0.45, 0.45)
    for u, s in [(0, 0.8), (k.r(0.37, 0.72), 1), (1, 0.64)]:
        for i in range(sides):
            a = phase + i*tau/sides + u*0.32
            r = k.r(0.81, 1.12) * s
            pts.append((x + r*w*cos(a) + u*lean, y + h*u*(1+k.r(-0.13, 0.09)), z+r*d*sin(a)))
    for i in range(sides):
        n = (i+1)%sides
        for j in [0, sides]:
            faces.extend([(j+i, j+i+sides, j+n), (j+n, j+i+sides, j+n+sides)])
    faces += [tuple(range(sides)), tuple(reversed(range(2*sides, 3*sides)))]
    for _ in faces:
        colors.append(col(k.rnd.choice(FACES)) if metal else shade(paint, k.r(0.63, 1.31)))
    k.mesh(pts, faces, 'silver' if metal else 'stone', paint, 0.87 if metal else 0.03, limit=18, cols=colors)


# Each station sets the centre of the split and its half-width. Leave a few
# wide pockets, pinches and abrupt steps in the same places at every level.
MAIN = [(-1.73,0.015,0.055),(-1.42,0.18,0.14),(-1.27,0.41,0.22),
        (-0.97,0.59,0.18),(-0.58,0.55,0.13),(-0.24,0.67,0.16),
        (-0.04,0.91,0.25),(-0.08,1.17,0.19),(0.15,1.31,0.13),
        (0.55,1.38,0.12),(0.67,1.57,0.18),(0.63,1.86,0.13),
        (0.89,2.07,0.15),(1.32,2.12,0.10),(1.42,2.43,0.15),
        (1.66,2.77,0.095),(1.99,2.91,0.02)]
FORK = [(-0.43,0.58,0.074),(0.03,0.78,0.088),(0.33,0.97,0.085),
        (0.64,0.94,0.049),(0.98,1.01,0.09),(1.16,1.26,0.083),
        (1.49,1.44,0.018)]


def ribbon(k, path, depth, narrow=False):
    # Two sloping shoulders run into the stone. Split the ridge lengthways,
    # with a different reflection in every face, including in the far shape.
    pts, faces, colors = [], [], []
    cols = [(-1.1, 0), (-0.72, 0.69), (-0.22, 1.04), (0.32, 0.98), (0.81, 0.62), (1.06, 0)]
    if k.lod == 1 or narrow:
        cols = [(-1.13, 0), (-0.65, 0.82), (0.15, 1.06), (0.67, 0.78), (1.15, 0)]
    if k.lod == 2:
        cols = [(-1.2, 0.11), (0, 1.1), (1.2, 0.11)]
    step = len(cols)
    for i, (x, y, w) in enumerate(path):
        a, b = path[max(0, i-1)], path[min(i+1, len(path)-1)]
        dx, dy = b[0]-a[0], b[1]-a[1]
        scale = w / hypot(dx,dy)
        for u, h in cols:
            offset = scale * (u + k.r(-0.075,0.075))
            z = 0.11 + h*depth*k.r(0.89,1.1)
            pts.append((x+dy*offset, y-dx*offset, z))
        if not i:
            continue
        for j in range(step-1):
            n = (i-1)*step+j
            if (i+j)%2:
                faces.extend([(n,n+1,n+step),(n+1,n+1+step,n+step)])
            else:
                faces.extend([(n,n+1,n+1+step),(n,n+1+step,n+step)])
            outer = step > 3 and j in (0,step-2)
            for _ in range(2):
                tint = k.rnd.choice([0,1,2,3] if outer else [1,2,3,3,4,4,5,6])
                colors.append(col(FACES[tint]))
    k.mesh(pts,faces,'silver',ORE,0.9,limit=8,cols=colors)


def wall(k):
    # The face of the country rock. A broken left shoulder, a projecting
    # brow and a missing bite below the top lobe leave several deep shadows.
    rows = [(0,-2.02,1.64),(0.63,-1.77,1.56),(1.28,-1.52,1.77),
            (1.69,-1.48,1.35),(2.18,-0.95,1.85),(2.75,-0.31,2.15),
            (3.16,0.74,2.07)]
    pts, faces, colors = [], [], []
    n = [8,6,4][k.lod]
    for j,(y,a,b) in enumerate(rows):
        for i in range(n):
            x = a+(b-a)*i/(n-1)
            pts.append((x + k.r(-0.11,0.11), y + (k.r(-0.11,0.12) if j else 0), k.r(0.18,0.33)))
        for x in [b,a]:
            pts.append((x,y,-0.46))
        if not j:
            continue
        for i in range(n+2):
            f = (j-1)*(n+2)
            p, q = f+i, f+(i+1)%(n+2)
            faces.extend([(p,q,q+n+2),(p,q+n+2,p+n+2)])
    end = (len(rows)-1)*(n+2)
    for i in range(n-1):
        faces.append((end+n+1,end+i,end+i+1))
    faces.append((end+n+1,end+n-1,end+n))
    for _ in faces:
        colors.append(shade(SLATE, k.r(0.43,1.0)))
    k.mesh(pts,faces,'stone',SLATE,limit=22,cols=colors)


@piece('silver_seam', seed=1601)
def seam(k):
    underground(k)
    wall(k)
    ribbon(k, MAIN, 0.49)
    ribbon(k, FORK, 0.38, True)
    if k.lod == 2:
        return
    for x,y,w,h,lean in [(-1.84,0,0.23,0.47,0.18),(-1.57,0.28,0.29,1.09,0.23),
                         (-1.32,0.91,0.42,0.93,0.25),(-0.96,1.09,0.43,1.23,0.51),
                         (-0.57,1.66,0.39,0.91,0.56),(0.06,1.94,0.34,1.02,0.62),
                         (0.62,2.33,0.39,0.93,0.37),(1.27,2.83,0.34,0.37,0.36),
                         (1.16,0,0.32,0.94,0.38),(0.74,0,0.34,0.70,0.17),
                         (0.04,0,0.49,0.61,0.36),(1.39,1.61,0.29,0.39,0.23),
                         (-0.49,0,0.23,0.34,0.26)]:
        flake(k,x,y,0.14,w,h,0.36,lean,SLATE,sides=5 if not k.lod else 4)
    if k.lod == 1:
        return
    for x,y,w in MAIN[1:-1]:
        flake(k,x-w*0.61,y-0.045,0.39,w*0.46,w*0.62,0.125,w*0.12,ORE,True,4)
    for i in range(14):
        x = k.r(-1.9,1.55)
        w = k.r(0.07,0.18)
        flake(k,x,0,0.39,w,w*k.r(0.63,1.4),w,0.06,SLATE,i%5==1,4)
