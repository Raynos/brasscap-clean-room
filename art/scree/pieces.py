"""Bedded red sandstone. A broken lip above a dark seam, not a round boulder."""
from kit import col, piece


# Walk the footprint once. The same points at every distance keep a clean
# silhouette as we lose the split along the bed and finally the bevel.
SLAB = [(-1, -.32), (-.76, -.91), (.34, -1), (.92, -.59),
        (1, .47), (.72, .94), (-.33, 1), (-.94, .53)]
WEDGE = [(-1, -.5), (-.36, -1), (.55, -.82), (1, -.22),
         (.82, .78), (-.12, 1), (-.88, .57)]


def fracture(k, outline, width, height, depth, lean, small=False):
    k.dust = .27
    k.dust_top = .12
    k.reach = .42
    k.ao = .76
    # Fraction of height, width, sideways slip and colour of this face.
    rings = [(0, .87, 0, 0x332341)]
    if not small and k.lod == 0:
        rings += [(.32, .99, 0, 0x6D3D45), (.38, .96, .008, 0x381D38)]
    if k.lod < 2 and not small:
        rings += [(.46, 1, 0, 0x9B5340), (.85, .93, -.04, 0xC26739)]
    else:
        rings += [(.64, 1, 0, 0x8B4640)]
    rings += [(1, .82, -.09, 0xEB903C)]
    pts, faces, colors = [], [], []
    n = len(outline)
    for j, (v, r, slip, color) in enumerate(rings):
        for i, (x, z) in enumerate(outline):
            y = v * height * (1 - lean * (x + 1) / 2 + z * .08)
            pts.append(((x * r + slip) * width / 2, y, z * r * depth / 2))
            if j:
                a, b = (j - 1) * n + i, (j - 1) * n + (i + 1) % n
                faces.append((a, a + n, b + n, b))
                colors.append(col(color) * (1.06 - (i * 3 % 5) * .055))
    top = len(pts)
    pts.append((-.12 * width, height * (1.05 - lean * .33), .07 * depth))
    for i in range(n):
        faces.append((top, top - n + (i + 1) % n, top - n + i))
        colors.append(col(0xD67A36) * (1 - (i % 3) * .07))
    faces.append(tuple(range(n)))
    colors.append(col(0x301D3C))
    k.mesh(pts, faces, mat='stone', limit=4, cols=colors)


@piece('fall_slab')
def slab(k):
    fracture(k, SLAB, 5.6, 2.15, 3.15, .54)


@piece('fall_wedge')
def wedge(k):
    fracture(k, WEDGE, 3.9, 2.7, 3.05, .72)


@piece('fall_chips')
def chips(k):
    # Low shards below boot height. Retain the three largest from across a gully.
    for x, z, w, h, yaw in [
        (-.64, -.18, .72, .24, -.28), (.23, .09, .54, .2, .43),
        (.83, -.29, .36, .13, -.74), (-.19, -.46, .34, .11, .25),
        (-.38, .36, .28, .1, -.37), (.71, .41, .21, .08, .3),
        (-.98, .25, .19, .09, .35), (.03, .48, .15, .06, -.2),
    ][:(8, 5, 3)[k.lod]]:
        with k.at(x, 0, z, ry=yaw):
            fracture(k, WEDGE[::2], w, h, w * .71, .48, True)
