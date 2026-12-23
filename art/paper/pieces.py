# What the job prints are pasted on (docs/v3/art/game/print-*.png, set in props/jobs.ts), after the paper sheet,
# docs/v3/art/packs/b08-paper.jpg: a packing crate with a label, a stack of tins, a rack of seed. The notice board
# of that sheet is in the street pack.
import math

from kit import *
from shapes import *

TIN = 0x8E887E
PLANK = 0.0205  # how far behind its frame a small crate's planks lie, less a hair for the paste


@piece('crate_label', seed=11)
def crate_label(k):
    """A packing crate with a paper label on its front and its two ends: which one is up to whoever places it."""
    k.dust = 0.35
    W, H, D = 0.66, 0.4, 0.46
    crate_box(k, W, H, D, 0xAE8354, 2, brace=False)
    # (between the frame's uprights, a finger clear of the rails)
    k.print_('*', (0, H / 2 - 0.004, D / 2 - PLANK), w=0.345, h=0.23)
    for s in (-1, 1):
        k.print_('*', (s * (W / 2 - PLANK), H / 2 - 0.004, 0), (s, 0, 0), w=0.285, h=0.19)


def tin(k, x, y, z, ry, name, w=0.125, h=0.115, d=0.1):
    """A square tin, its lid a little wider, its paper on the front."""
    with k.at(x, y, z, ry=ry):
        if k.lod == 2:
            k.box(0, h / 2, 0, w, h, d, 0xA08A5E, 'iron', 0.2)
            return
        k.box(0, h * 0.46, 0, w, h * 0.92, d, TIN, 'iron', 0.5, ch=0.006)
        k.box(0, h * 0.95, 0, w + 0.005, h * 0.1, d + 0.005, shade(TIN, 1.12), 'iron', 0.55, ch=0.003)
        k.print_(name, (0, h * 0.45, d / 2), w=w * 0.94, h=w * 0.94 / 1.5)


@piece('tins', seed=12)
def tins(k):
    """Six tins stood up in a pyramid, as a store shows them: three, two and one."""
    k.dust = 0.12
    k.dust_h = 0.05
    names = ['job-beans', 'job-peaches', 'job-coffee', 'job-peaches', 'job-beans', 'job-peaches']
    i = 0
    for row, n in enumerate((3, 2, 1)):
        for j in range(n):
            tin(k, (j - (n - 1) / 2) * 0.136, row * 0.116, k.r(-0.004, 0.004), k.r(-0.09, 0.09), names[i])
            i += 1


@piece('seed_rack', seed=13)
def seed_rack(k):
    """A rack that leans against a wall: three rows of packets, sunflower and radish, behind a slat each."""
    k.dust = 0.25
    k.dust_h = 0.25
    W, H = 0.56, 0.86
    lean = 0.16
    with k.at(0, 0, 0.13, rx=-lean):
        for s in (-1, 1):
            k.board((s * (W / 2 - 0.016), 0, 0), (s * (W / 2 - 0.016), H, 0), 0.075, 0.03, (1, 0, 0), PINE, seg=1)
        if k.lod < 2:
            # its back, two boards; its head, sawn to an arch
            for i in range(2):
                k.board((-W / 2 + 0.03, 0.2 + i * 0.3, -0.028), (W / 2 - 0.03, 0.2 + i * 0.3, -0.028), 0.27, 0.012, (0, 0, 1), RAW, seg=1, ends=0)
        prism(k, [(-W / 2, H - 0.05), (W / 2, H - 0.05), (W / 2, H + 0.01), (W * 0.22, H + 0.07), (-W * 0.22, H + 0.07), (-W / 2, H + 0.01)], 0.022, 'wood', 0x7A2E22, 0.0, axis=(1, 0, 0))
        for r in range(3):
            y = 0.08 + r * 0.255
            k.board((-W / 2 + 0.03, y, 0.0), (W / 2 - 0.03, y, 0.0), 0.06, 0.016, (0, 1, 0), PINE, seg=1, ends=0)
            k.board((-W / 2 + 0.03, y + 0.045, 0.034), (W / 2 - 0.03, y + 0.045, 0.034), 0.034, 0.01, (0, 0, 1), RAW, seg=1, ends=0)
            if k.lod == 2:
                k.box(0, y + 0.085, 0.006, W - 0.1, 0.14, 0.016, 0xD8C48E, 'cloth')
                continue
            for c in range(4):
                x = (c - 1.5) * 0.118 + k.r(-0.006, 0.006)
                with k.at(x, y + 0.012, 0.002 + k.r(0, 0.004), rx=-0.04, rz=k.r(-0.035, 0.035)):
                    k.box(0, 0.075, 0, 0.096, 0.146, 0.012, 0xE6D8AE, 'cloth')
                    k.print_(('job-sunflower', 'job-radish')[(c + r) % 2], (0, 0.075, 0.006), w=0.092)
