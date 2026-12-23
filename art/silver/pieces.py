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


# The split dies out against several stone bridges. Widths are half widths.
# The drill meets the thickest pocket in the second run, at (-.24, .63).
LODE = [
    [(-1.73,0.025,0.018),(-1.45,0.18,0.054),(-1.29,0.37,0.19),
     (-1.08,0.48,0.12),(-0.76,0.55,0.025)],
    [(-0.68,0.52,0.06),(-0.52,0.58,0.17),(-0.26,0.65,0.23),(-0.12,0.84,0.092),
     (-0.04,0.93,0.19),(-0.08,1.11,0.041),(0.07,1.26,0.016)],
    [(0.18,1.32,0.017),(0.5,1.4,0.085),(0.66,1.55,0.21),
     (0.64,1.78,0.055),(0.84,2.03,0.15),(1.16,2.10,0.023)],
    [(1.26,2.10,0.055),(1.47,2.41,0.19),(1.53,2.49,0.062),
     (1.66,2.75,0.105),(1.99,2.91,0.014)],
    [(0.03,0.76,0.042),(0.35,0.97,0.077),(0.58,0.95,0.01)],
    [(0.7,0.91,0.025),(0.96,1.03,0.102),(1.18,1.29,0.04),(1.49,1.44,0.011)],
]
THREADS = [
    [(-1.26,0.45,0.018),(-1.18,0.72,0.039),(-0.84,0.88,0.01)],
    [(-0.59,0.28,0.02),(-0.22,0.42,0.044),(0.06,0.40,0.014)],
    [(-0.10,1.01,0.027),(-0.37,1.22,0.018),(-0.38,1.49,0.009)],
    [(0.25,1.21,0.012),(0.57,1.22,0.027),(0.72,1.39,0.01)],
    [(0.78,1.85,0.013),(0.97,1.91,0.042),(1.19,1.89,0.01)],
    [(1.33,2.57,0.012),(1.23,2.70,0.032),(1.34,2.85,0.009)],
]


def ribbon(k, path, depth, narrow=False, thread=False):
    # Fracture planes, never a rounded section. Tarnish the skirts separately
    # so only the fresh faces take the lamp. The shared material converts
    # gloss to roughness as 1 - 0.72 * gloss.
    pts, faces, colors, skirts, patina = [], [], [], [], []
    cols = [(-1.26, 0), (-0.72, 0.77), (0.12, 1), (0.74, 0.82), (1.21, 0)]
    if k.lod == 1 or narrow:
        cols = [(-1.22, 0), (-0.55, 0.91), (0.56, 0.94), (1.18, 0)]
    if k.lod == 2 or thread:
        cols = [(-1.1, 0.21), (0, 1), (1.1, 0.21)]
    step = len(cols)
    for i, (x, y, w) in enumerate(path):
        a, b = path[max(0, i-1)], path[min(i+1, len(path)-1)]
        dx, dy = b[0]-a[0], b[1]-a[1]
        scale = w / hypot(dx,dy)
        for u, h in cols:
            offset = scale * (u + k.r(-0.17,0.17))
            # A broken-off tab sinks into the matrix at either end.
            end = i in (0,len(path)-1)
            z = 0.16 + h*depth*(0.41 if end else k.r(0.65,1.13))
            pts.append((x+dy*offset, y-dx*offset, z))
        if not i:
            continue
        for j in range(step-1):
            n = (i-1)*step+j
            outer = step > 3 and j in (0,step-2)
            target, tones = (skirts, patina) if outer else (faces, colors)
            if (i+j)%2:
                target.extend([(n,n+1,n+step),(n+1,n+1+step,n+step)])
            else:
                target.extend([(n,n+1,n+1+step),(n,n+1+step,n+step)])
            if outer:
                tones.extend([col(k.rnd.choice((0x33272D,0x514049,0x634E37,0x51403A))) for _ in range(2)])
            else:
                pair = [k.rnd.choice((0x222536,0x38364A,0x54596B)), k.rnd.choice(FACES[3:])]
                if (j+i)%3:
                    pair.reverse()
                tones.extend(map(col,pair))
    k.mesh(pts,faces,'silver',ORE,0.65/0.72,limit=3,cols=colors)
    if skirts:
        k.mesh(pts,skirts,'silver',SLATE,0.17,limit=6,cols=patina)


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
    for i, path in enumerate(LODE):
        ribbon(k,path,0.44 if i < 4 else 0.37,i >= 4)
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
    for path in THREADS:
        ribbon(k,path,0.41,thread=True)
    # Native silver breaking through beside the vein, in twos and threes.
    for x,y,r in [(-1.44,0.38,0.09),(-0.78,0.42,0.08),(-0.55,0.78,0.12),
                  (0.14,0.95,0.075),(0.06,1.31,0.06),(0.44,1.54,0.095),
                  (0.88,1.32,0.08),(0.84,2.23,0.1),(1.17,2.17,0.082),
                  (1.60,2.32,0.075),(1.74,2.65,0.1)]:
        flake(k,x,y,0.37,r,1.27*r,0.17,0.05,ORE,True,4)
        if not k.lod:
            flake(k,x-r,y+r,0.38,r*0.55,0.71*r,0.12,0.015,ORE,True,4)
    if k.lod == 1:
        return
    for i in range(14):
        x = k.r(-1.9,1.55)
        w = k.r(0.07,0.18)
        flake(k,x,0,0.39,w,w*k.r(0.63,1.4),w,0.06,SLATE,i%5==1,4)

# A splinter of the same lode, torn out of the bank. Use a separate short
# strip so an isolated chip does not carry the entire drill face with it.
@piece('seam_chip', seed=1603)
def chip(k):
    underground(k)
    flake(k,-0.18,0,0,0.35,0.83,0.25,0.38,SLATE,sides=4)
    if k.lod < 2:
        flake(k,0.18,0,0,0.20,0.47,0.17,0.16,SLATE,sides=4)
    with k.at(z=-0.07):
        path=[(-0.36,0.02,0.052),(-0.22,0.23,0.086),(-0.05,0.31,0.071),
              (-0.04,0.50,0.057),(0.16,0.61,0.072),(0.27,0.76,0.027)]
        ribbon(k,path,0.23,True)
    if not k.lod:
        for i in range(5):
            flake(k,k.r(-0.42,0.3),0,0.15,0.087,0.15,0.10,0.06,SLATE,i%3==0,4)


@piece('native_ore', seed=1604)
def native(k):
    underground(k)
    for i, (x,z,r) in enumerate([(0,-0.08,0.19),(-0.17,0.087,0.12),(0.16,0.082,0.097),
                                  (0.053,0.13,0.064),(-0.15,-0.16,0.078)]):
        if i >= [5,3,1][k.lod]:
            break
        flake(k,x,0,z,r,1.62*r,r,r*0.18,ORE,True,5 if k.lod==0 else 4)


def hand_stamp(k):
    # The same short thumb and four fingers as the mark on the shipping
    # cases. A dark impression on the top and on both sloping long faces.
    palm = [(-0.46,-0.47,0.46,0.01),(-0.68,-0.15,-0.46,0.16)]
    fingers = [(-0.46+i*0.245,0,-0.28+i*0.245,h) for i,h in enumerate((0.37,0.53,0.47,0.32))]
    pts, faces = [], []
    for side in (-1,0,1):
        for x0,y0,x1,y1 in palm + fingers:
            j = len(pts)
            for u,v in ((x0,y0),(x1,y0),(x1,y1),(x0,y1)):
                if not side:
                    pts.append((0.135*u,0.11536,-0.16*v))
                else:
                    h = 0.054 + 0.079*v
                    slope = (0.141-(h-0.012)*0.03/0.087) if not k.lod else (0.14-h*0.035/0.115)
                    pts.append((side*(slope+0.0012),h,-side*u*0.112))
            faces.append((j,j+1,j+2,j+3))
    k.mesh(pts,faces,'iron',0x302738,0.12)


def bar(k,x,y,z,turn,extra=0,stamped=False):
    # Foot, two arrises and the smaller flat face of the casting.
    with k.at(x,y,z,ry=turn):
        pts, faces, colors = [], [], []
        n = 8 if k.lod == 0 else 4
        for h,w,d in ([(0,0.137,0.19),(0.012,0.141,0.195),(0.099,0.111,0.167),(0.115,0.103,0.156)]
                      if not k.lod else [(0,0.14,0.193),(0.115,0.105,0.158)]):
            w += extra
            if n == 8:
                row=[(-w+0.015,d),(w-0.015,d),(w,d-0.015),(w,-d+0.015),(w-0.015,-d),
                     (-w+0.015,-d),(-w,-d+0.015),(-w,d-0.015)]
            else:
                row=[(-w,d),(w,d),(w,-d),(-w,-d)]
            j=len(pts)
            pts.extend((px,h,pz) for px,pz in row)
            if not j:
                continue
            for i in range(n):
                a,b=j+i,j+(i+1)%n
                faces.append((a-n,b-n,b,a))
                if n == 4:
                    tint = 0x777985 if i%2 == 0 else 0x606678
                elif j == 2*n:
                    tint = 0x737681 if i%2 == 0 else 0x9C9FA4
                else:
                    tint = 0x5C5156 if j == n else 0xE2DBCE
                colors.append(col(tint))
        faces.append(tuple(range(j,j+n)))
        colors.append(shade(0xB8BCBF,k.r(0.78,1.1)))
        k.mesh(pts,faces,'silver',ORE,0.83,limit=10,cols=colors)
        if stamped:
            hand_stamp(k)


@piece('cast_silver', seed=1605)
def ingots(k):
    underground(k)
    for row in range(3):
        if row == 2:
            bar(k,0.029,0.23,-0.02,0.31,stamped=k.lod<2)
            continue
        if k.lod == 2:
            bar(k,0,row*0.115,0,0,(2-row)*0.145)
            continue
        for i in range(3-row):
            bar(k,(i-1+row*0.5)*0.29,row*0.115,0,k.r(-0.023,0.023))


# Each blade has a skew shoulder and an off-centre tip. The deepest blue
# sits below the shoulder, with light concentrated at the point.
def crystal(k,x,y,z,r,h,lx,lz,n):
    pts,faces=[],[]
    a0=k.r(0,tau)
    for j in range(2):
        for i in range(n):
            a=a0+tau*i/n+0.11*j
            t=k.r(0.68,0.87) if j else 0
            pts.append((x+lx*t+r*cos(a),y+h*t,z+lz*t+r*sin(a)))
    pts.append((x+lx+r*0.29,y+h,z+lz))
    for i in range(n):
        b=(i+1)%n
        faces.extend([(i,i+n,n+b),(i,n+b,b),(i+n,2*n,n+b)])
    p=k.mesh(pts,faces,'quartz',0x385880,0.72,limit=11)
    p.glow=1
    p.vcol=[(0.035,0.061,0.20)]*n + [(0.28,0.57,1.14)]*n + [(1.68,2.35,2.84)]
    for i,(f,edge,tone,c) in enumerate(p.f):
        light=0.66+0.44*((i//3*7+1)%5)/4
        p.f[i]=(f,edge,tuple(light if q!=2*n else 1 for q in f),c)


def cluster(k,height):
    underground(k)
    n=5 if not k.lod else 4
    with k.at(s=height):
        crystal(k,0,0,0,0.127,1,0.119,-0.04,n)
        crystal(k,-0.087,0,0.065,0.086,0.54,-0.18,0.04,n)
        if k.lod < 2:
            crystal(k,0.08,0,0.135,0.081,0.63,0.212,0.07,n)
            flake(k,-0.05,0,-0.035,0.24,0.21,0.24,0.016,0x292638,sides=4)
        if k.lod == 0:
            crystal(k,0.043,0.04,0.16,0.076,0.39,-0.087,0.114,n)
            for i in range(6):
                flake(k,0.213*cos(i),0,0.198*sin(i),0.104,k.r(0.082,0.225),0.093,0.041,0x3A3343,sides=4)


@piece('quartz_sprout',seed=1606)
def sprout(k):
    cluster(k,0.48)


@piece('quartz_fan',seed=1607)
def fan(k):
    cluster(k,0.72)


@piece('quartz_spear',seed=1608)
def spear(k):
    cluster(k,1.0)


@piece('assay_tray',seed=1609)
def tray(k):
    underground(k)
    # Six pits, two kinds of silver alongside the copper and iron controls.
    k.box(0,0.009,0,0.56,0.018,0.314,0x3F2520)
    if k.lod == 2:
        k.box(0,0.037,0,0.56,0.049,0.314,0x7C4F30)
        return
    for side in [-1,1]:
        k.box(side*0.273,0.048,0,0.014,0.08,0.314,0x976344,axis=(0,0,1))
        k.box(0,0.044,side*0.15,0.533,0.073,0.014,0xA07147,axis=(1,0,0))
        k.box(side*0.088,0.043,0,0.012,0.063,0.288,0x905938,axis=(0,0,1))
    k.box(0,0.043,0,0.53,0.059,0.013,0xAE7948,axis=(1,0,0))
    for i,c in enumerate([0xDDE2EE,0x49424B,0xB75E31,0xE9AF52,0x3968C6,0x957960]):
        x,z=(i%3-1)*0.176, (i//3-0.5)*0.15
        if k.lod:
            k.mesh([(x+dx,0.058,z+dz) for dx,dz in [(-0.058,0.052),(0.058,0.052),(0.058,-0.052),(-0.058,-0.052)]],
                   [(0,1,2,3)],'sample',c,0.43)
        else:
            for j in range(3):
                a=2.094*j+i
                flake(k,x+0.034*cos(a),0.019,z+0.023*sin(a),0.039,k.r(0.046,0.083),0.032,0.007,c,i==0,4)


@piece('silver_dust',seed=1610)
def dust(k):
    underground(k)
    n=[11,7,5][k.lod]
    pts,faces,colors=[],[],[]
    for q in [0,1]:
        for i in range(n):
            a=tau*i/n+q*0.21
            r=(0.124 if not q else 0.059)*k.r(0.87,1.1)
            pts.append((r*cos(a),q*k.r(0.028,0.045),0.78*r*sin(a)))
    pts.append((0.008,0.058,-0.01))
    for i in range(n):
        j=(i+1)%n
        faces.extend([(i,n+i,n+j),(i,n+j,j),(i+n,n*2,j+n)])
        colors.extend([col(k.rnd.choice(FACES[1:])) for _ in range(3)])
    k.mesh(pts,faces,'silver',ORE,0.67,limit=12,cols=colors)
    if not k.lod:
        for i in range(17):
            r=k.r(0.063,0.149)
            flake(k,r*cos(i*2.4),0,0.72*r*sin(i*2.4),0.009,k.r(0.005,0.014),0.01,0.003,ORE,True,3)


@piece('split_geode',seed=1611)
def geode(k):
    underground(k)
    # A chipped stone struck in two. A pale broken lip, a band of cobalt
    # and a hollow lined with points tilted toward the centre of each cup.
    n=[11,5,4][k.lod]
    for s in [-1,1]:
        with k.at(s*0.095,0.079,0,ry=-s*0.37,rx=-0.39,rz=-s*0.18):
            profile=[(0.36,-0.068),(0.93,-0.028),(1,0.014),(0.80,0.018),(0.68,0.005),(0.43,-0.029),(0,-0.039)]
            bands=[0x373141,0x695249,0xB88355,0x8AA3EA,0x354EA3,0x1C2249]
            if k.lod==1:
                profile=[(0.44,-0.06),(1,0.012),(0.77,0.019),(0.49,-0.026),(0,-0.04)]
                bands=[0x5E483E,0xC6976A,0x4D67C7,0x252D6B]
            if k.lod==2:
                profile=[(0.3,-0.064),(1,0.014),(0,0)]
                bands=[0x614940,0x455AAF]
            pts,faces,colors=[],[],[]
            for j,(r,z) in enumerate(profile):
                for i in range(n):
                    a=tau*i/n
                    rr=r*0.084*k.r(0.90,1.04)
                    pts.append((rr*cos(a),rr*sin(a),z+k.r(-0.004,0.004) if r else z))
                    if j:
                        p,q=n*(j-1)+i,n*(j-1)+(i+1)%n
                        faces.append((p,q,q+n,p+n) if r else (p,q,q+n))
                        colors.append(shade(bands[j-1],k.r(0.69,1.28)))
            faces.append(tuple(reversed(range(n))))
            colors.append(col(0x342539))
            k.mesh(pts,faces,'quartz',SLATE,0.36,limit=22,cols=colors)
            if not k.lod:
                for i in range(8):
                    a=tau*i/8
                    with k.at(0.049*cos(a),0.049*sin(a),-0.012,rz=a+tau/4):
                        crystal(k,0,0,0,0.012,0.023,0,0.026,4)
