"""A pair of brows for a portrait with loose hair crossing the forehead."""
import numpy as np


def arches(colour, skin, y, mottle, noise, root):
    # The quarter view has a curl over the outside half of the arch.
    # Work across the cylinder of wrap.py, measuring height above the eyes in mm.
    def fade(a, b, v):
        t = np.clip((v-a)/(b-a), 0, 1)
        return t*t*(3-2*t)

    u = abs((np.arange(y.shape[1])+.5)/y.shape[1] - .5).astype(np.float32)
    clear = fade(.012, .037, u) * fade(.183, .151, u) * fade(29, 22, y)
    clear *= fade(6 - 6*fade(.09, .14, u), 10 - 6*fade(.09, .14, u), y)
    base = skin * (1 + mottle - .18*fade(23, 9, y))[..., None]
    colour += (base-colour)*clear[..., None]

    # Square roots turning up towards the ridge, tapering to a fine tail.
    t = np.clip((u-.026)/.134, 0, 1)
    ridge = 11.5 + 5.1*np.sin(t*2.95) - 1.9*t**4
    half = 3.5 + .55*np.sin(5*t) - 2.75*t**3
    edge = abs(y-ridge-.27*noise) - half
    ink = fade(.020, .035, u) * fade(.165, .146, u) * fade(1.4, -1.3, edge)
    colour += (root-colour)*(ink*np.clip(.91 + .07*noise, .64, .99))[..., None]
