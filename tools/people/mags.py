"""Big Mags Dolan, who keeps the Brass Bell (docs/v3/art/cast/mags.jpg): a burgundy dress buttoned to a black velvet collar, its
overskirt caught up behind, a black sash with a long end, a gold bow, a bar towel on her left shoulder, gold hoops. No hat: her
hair is hair.piled. Metres in the game's rest pose.
"""
import numpy as np

import frocks
from town import cover_of
from wear import bone

HEAD = 4


def mags(t, c, level):
    t = frocks.figure(t, bust=.036, waist=.030)
    top = frocks.bodice(t, c['dress'], c['velvet'], c['velvet'], level, roll=1.185)
    neck = frocks.standing(t, c['velvet'], c['dress'], level, top[4:6], high=.050, foot_of=c['dress'], foot_rows=4 if level < 2 else 1)
    form = frocks.form_of(t)
    sk = frocks.Skirt(form, side=.305, ahead=.320, behind=.350, bustle=.030)
    skirt = sk.cloth(t, c['dress'], level, shade=lambda a, y: 1 - .45 * np.exp(-((np.abs(np.arctan2(np.sin(a), np.cos(a))) - .30) / .018) ** 2))
    over = frocks.drape(t, sk, c['dress'] * 1.06, level)
    hung = cover_of([skirt, over] + top[4:5], low=.08, high=1.25)
    belt = frocks.sash(t, hung, c['velvet'], level, y=1.062, high=.088)
    parts = top + [neck, skirt, over] + belt + frocks.heeled(t, c['boots'], level)
    d = cover_of([neck] + top[4:6], low=1.40, high=1.62)
    parts += frocks.bow(d.at_x(0., 1.512, .006), c['gold'], level, wide=.044, high=.015, tails=.056)
    globe = frocks.globe_of(top[4:5] + [top[0], top[2], neck])

    def linen(v):
        k = min(v, 1 - v)
        return c['towel'] * .97 if not (.045 < k < .085 or .115 < k < .145) else c['stripe']
    path = [[.128, 1.245, .16], [.128, 1.34, .14], [.122, 1.45, .06], [.118, 1.48, -.01], [.118, 1.43, -.09], [.112, 1.33, -.13], [.108, 1.235, -.13]]
    parts.append(frocks.laid(globe, path, .092, linen, t, level, out=.015, folds=.0045))
    if level < 2:
        for s in (1, -1):
            parts.append(frocks.ring([s * .0735, 1.648, -.002], .0085, .0017, c['gold'] * 1.1, bone((HEAD, 1)), face=(1, 0, .25 * s)))
    return parts


