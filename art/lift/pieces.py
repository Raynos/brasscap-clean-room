# The lift, after docs/v3/art/packs/c15-lift.jpg and the board of the ride, docs/v3/art/scenes/up-the-wall.jpg:
# red timber held in black iron, a tin bonnet, and a lever with a red grip.
import math

from kit import *
from shapes import *

BLACK = 0x3B3533
RED = 0xA62A20
GRIPWOOD = 0x7A4E2E


# --------------------------------------------------------------- the levers
def lever(k, grip, gloss, socket, sgloss):
    """Turned about the origin (its pin, along x). The grip is 32 mm through where the hand closes and 150 mm
    long, its middle 190 mm up, with a stop of 40 mm so the hand cannot slip off the end."""
    k.ground = False
    k.dust = 0.0
    k.dust_top = 0.0
    k.ao = 0.3
    n = (12, 7, 4)[k.lod]
    # the pin and its boss
    with k.at(0, 0, 0, rz=math.pi / 2):
        k.lathe([(0.0, -0.042), (0.016, -0.042), (0.016, -0.03), (0.034, -0.026), (0.034, 0.026), (0.016, 0.03), (0.016, 0.042), (0.0, 0.042)] if k.lod == 0 else [(0.0, -0.036), (0.032, -0.03), (0.032, 0.03), (0.0, 0.036)], n, 'iron', BLACK, 0.45, 40)
    # the iron tongue, flat, into a turned socket
    k.board((0, 0.0, 0), (0, 0.075, 0), 0.036, 0.016, (1, 0, 0), BLACK, seg=1, two=True, rough=0, tint=0, mat='iron', gloss=0.45, taper=0.8)
    k.lathe([(0.0, 0.058), (0.02, 0.058), (0.023, 0.064), (0.023, 0.072), (0.0185, 0.078), (0.0185, 0.1), (0.022, 0.105), (0.022, 0.114), (0.017, 0.117)] if k.lod == 0 else [(0.0, 0.058), (0.022, 0.064), (0.021, 0.115)], n, 'brass', socket, sgloss, 40)
    # the grip: swelled a hair at the palm, a round stop at the top
    prof = [(0.0145, 0.114), (0.0152, 0.12), (0.016, 0.15), (0.0163, 0.19), (0.016, 0.225), (0.0165, 0.236), (0.0195, 0.246), (0.02, 0.254), (0.0165, 0.262), (0.008, 0.2655), (0.0, 0.266)]
    k.lathe(prof if k.lod == 0 else [(0.0155, 0.115), (0.0163, 0.19), (0.0165, 0.236), (0.02, 0.252), (0.0, 0.266)] if k.lod == 1 else [(0.017, 0.115), (0.02, 0.252), (0.0, 0.266)], n, 'iron', grip, gloss, 40)


@piece('lift_lever', seed=2)
def lift_lever(k):
    """Up: brass and red."""
    lever(k, RED, 0.5, 0xB8883A, 0.6)


@piece('lift_lever_down', seed=3)
def lift_lever_down(k):
    """Down: black iron and a wooden grip."""
    lever(k, GRIPWOOD, 0.3, BLACK, 0.45)
