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


def straight(colour, skin, y, mottle, noise, root):
    """heavy brows that run nearly level and end square, in place of whatever was painted there"""
    def fade(a, b, v):
        t = np.clip((v-a)/(b-a), 0, 1)
        return t*t*(3-2*t)

    u = abs((np.arange(y.shape[1])+.5)/y.shape[1] - .5).astype(np.float32)
    clear = fade(.004, .020, u) * fade(.190, .165, u) * fade(48, 38, y) * fade(5, 9, y)
    base = skin * (1 + mottle - .16*fade(24, 9, y))[..., None]
    colour += (base-colour)*clear[..., None]*.96
    t = np.clip((u-.026)/.122, 0, 1)
    ridge = 12.6 + 1.5*np.sin(t*2.4) - 2.6*t**3
    half = 4.7 - .7*t - 1.5*t**4
    edge = abs(y-ridge-.42*noise) - half
    ink = fade(.017, .040, u) * fade(.158, .140, u) * fade(1.7, -1.5, edge)
    colour += (root-colour)*(ink*np.clip(.86 + .10*noise, .55, .97))[..., None]


def thin(colour, skin, y, mottle, noise, tone):
    """thin old brows, short and nearly straight, the skin showing between the hairs, in place of whatever was painted there"""
    from scipy.ndimage import gaussian_filter

    def fade(a, b, v):
        t = np.clip((v-a)/(b-a), 0, 1)
        return t*t*(3-2*t)

    u = abs((np.arange(y.shape[1])+.5)/y.shape[1] - .5).astype(np.float32)
    clear = fade(.010, .026, u) * fade(.190, .165, u) * fade(44, 34, y) * fade(6, 11, y)
    base = skin * (1 + mottle - .16*fade(24, 10, y))[..., None]
    colour += (base-colour)*clear[..., None]*.94
    t = np.clip((u-.034)/.108, 0, 1)
    ridge = 13.4 + 2.6*np.sin(t*2.5) - 2.4*t**3
    half = 2.7 - .6*t - 1.1*t**4
    hairs = gaussian_filter(noise, (4, 1.1))
    hairs = hairs/hairs.std()
    ink = fade(.026, .046, u) * fade(.150, .126, u) * fade(1.5, -1.2, abs(y-ridge) - half)
    colour += (tone-colour)*(ink*np.clip(.52 + .24*hairs, .08, .9))[..., None]
