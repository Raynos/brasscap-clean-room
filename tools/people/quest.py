"""Clothes and tools of the people met on the first errands."""
import numpy as np

import town
import wear
from heroes import rod
from wear import bone, buckle, button


def stock(c, level):
    """A walnut blank. The narrow wrist sits in the palm, the unfinished fore-end points down."""
    w = bone((town.HANG, 1))
    stations = [(-.395, .012, .011), (-.370, .013, .016), (-.080, .017, .025),
                (-.050, .018, .027), (0., .017, .018), (.058, .018, .022),
                (.100, .022, .045), (.244, .023, .062), (.250, .021, .060)]
    line = [town.GRIP_R + [-.18*y, y, .12*y + .01] for y, _, _ in stations]
    return [rod(line, [(x, z) for _, x, z in stations], c['wood'], w, (12, 8, 5)[level],
                'leather', up=(0, 0, 1))]


def fitch(t, c, level):
    top = town.shirt(t, c['shirt'], c['brass'], level, open_to=1.432, low=1., band=False, roll=1.22)
    leaf = town.flat_collar(t, top, c['shirt'], 'linen', level, broad=.061, stand=.040)
    legs = wear.trousers(t, c['trousers'], into=.205, top=1.05, room=.022, blouse=.009)
    d = town.cover_of(top + legs, low=.95)
    front = town.bib(t, d, c['apron'], level)
    straps = town.braces(t, top + legs + front[:1], c['belt'], c['brass'], level, bib=1.345)
    hide = town.apron(t, top + legs + front[:1], c['apron'], level, low=.47)
    e = town.cover_of(top + legs + front[:1] + hide[:2], low=.9, high=1.15).ease(3)
    belt = [wear.strap(e, t, 1.030, 1.036, .052, .042, c['belt'], out=.004, thick=.004,
                       n=(44, 32, 18)[level], W=bone((0, .8), (1, .2)))]
    if level < 2:
        belt.append(buckle(e.at(.02, 1.030, .013), [0, 0, 1], .061, .048, .004, c['brass'], t))
        # Three steel files and a rivet at either end of the breast pocket.
        for x, high, r in [(-.027, 1.353, .008), (0, 1.385, .006), (.026, 1.369, .004)]:
            line = [d.at_x(x, 1.280, .008), d.at_x(x, 1.297, .014), d.at_x(x*1.36, high, .021)]
            front.append(rod(line, r, c['iron'], bone((2, 1)), 5, metal=.7, up=(0, 0, 1)))
        for x in (-.047, .047):
            front.append(button(d.at_x(x, 1.281, .014), .005, c['brass'], t))
    return (top + [leaf] + legs + front + straps + hide + belt + town.gauntlets(t, c['glove'], level)
            + town.work_boots(t, c, level, .285) + stock(c, level))


OUTFITS = dict(fitch=fitch)
