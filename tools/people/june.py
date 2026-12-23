"""June Kessler, wrangler of the Lazy K (docs/v3/art/cast/june.jpg): a red shirt with pearl buttons, a cream neck cloth, denim tucked
into tall tan boots, spurs, yellow work gloves, a revolver low on the right; red curls to the small of her back. Metres in the
game's rest pose.
"""
from types import SimpleNamespace

import numpy as np

import frocks
import gear
import hair
import town
import wear
from kit import joined
from town import cover_of
from wear import bone, buckle, button, step

HIPS = 0


def mane(over, level, low=1.075, seed=23):
    """long loose curls from the nape over the back of what is worn, each on its own way down (after Rosa's: quest.loose_waves)"""
    d = cover_of(over, low=.98, high=1.58).ease(4)
    r = np.random.default_rng(seed)
    out = []
    many = (96, 34, 8)[level]
    n = (20, 12, 6)[level]
    for i in range(many):
        u = np.linspace(0, 1, n)
        s = r.uniform(-1, 1)
        end = low + .14 * abs(s) ** 1.5 + r.uniform(-.03, .10)
        y = 1.70 - (1.70 - end) * u
        curl = (.35 + .65 * u) * r.uniform(.7, 1.3)
        p, f = r.uniform(0, 6.3), r.uniform(17, 24)
        a = np.pi + (.40 + .44 * np.sin(np.clip(u * 1.5, 0, 1) * np.pi / 2) - .10 * u) * s + .085 * curl * np.sin(f * u + p)
        lie = d.rad(a, np.minimum(y, 1.55))
        on = step(1.60, 1.545, y)   # (above the collar it lies on the nape, under the short hair)
        r_ = (.074 + .010 * (i % 3)) * (1 - on) + (np.maximum(.098, lie) + .008 + .012 * (i % 3) * (1 - .4 * u)) * on + .013 * curl * np.cos(f * u + p)
        line = np.stack([r_ * np.sin(a), y, -.01 + r_ * np.cos(a)], 1)
        out_ = np.stack([np.sin(a), 0 * y, np.cos(a)], 1)
        wide = r.uniform(.018, .030) * (1 if level == 0 else 1.5 if level == 1 else 2.6)
        out.append(hair.strip(line, out_, wide * np.interp(u, [0, .1, .75, 1], [.7, 1, .8, .08]), int(r.integers(1, 6)), r.uniform(), .02, across=1))
    q = joined(out)
    q.more['plait'] = np.ones((len(q.P), 1))
    return q


def june(t, c, level):
    t = frocks.figure(t, bust=.022, waist=.030)
    top = town.shirt(t, c['shirt'], c['pearl'], level, open_to=1.405, low=.99, band=False, roll=1.225, full=.004, buttons=False)
    legs = wear.trousers(t, c['denim'], into=.360, top=1.05, room=.004, fold_=.9)
    d = cover_of(top + legs, low=.92, high=1.56).ease(2)
    if level < 2:
        for y in np.arange(1.392, 1.06, -.058):
            top.append(button(d.at_x(.005, y, .004), .0062, c['pearl'], t))
    band = town.waistband(t, legs[0], c['denim'] * 1.05, c['brass'], level, y=1.036, high=.034)[:1]
    belt = [wear.strap(d, t, 1.000, 1.014, .046, .042, c['belt'], out=.009, tilt=.016, n=(44, 28, 16)[level], W=bone((HIPS, 1)))]
    if level < 2:
        belt.append(buckle(d.at(.02, 1.002, .014), [0, 0, 1], .058, .046, .0042, c['brass'], t, W=bone((HIPS, 1))))
        belt[-1].fine = True
    scarf = town.neck_cloth(t, cover_of(top[4:5] + [t.neck]), c['scarf'], level, knot=(.004, 1.496), long_=.085, room=.014, out=.036)
    leaf = [town.laid_collar(t, top + scarf[:1], c['shirt'], level, front=.50, about=scarf[:1])]
    for p in scarf + leaf:
        p.fine = True
    boots = wear.boots(t, c['boots'], top=.425)
    rowels = gear.spurs(SimpleNamespace(t=t, level=level), dict(tin=c['silver']))
    return (top + legs + band + belt + scarf + leaf + boots + rowels + town.gauntlets(t, c['glove'], level, high=.55)
            + wear.holster(t, c['holster']) + [mane(top[4:5] + leaf, level)])
