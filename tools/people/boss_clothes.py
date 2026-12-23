"""The Deacon in the nave and Black-Powder Ma Hobb on the landing."""
import numpy as np

import foes
import frocks
import gear
import town
import wear
from tidy import tidied
from wear import bone, sheet

wear.HATS['hobb'] = dict(wear.HATS['bowler'], tall=88, taper=22, rise=23)


def palm(t, d, colour, level):
    """A vermilion palm and five uneven finger marks pressed into the shirt."""
    out = []
    def stroke(points):
        rows = []
        for x, y, r in points:
            rows.append([d.at_x((x+a*r)*.001, 1.235+y*.001, .006)
                         for a in (-1, 0, 1)])
        p = town.outward(sheet(rows, colour, 'linen', .95, t, W=town.trunk_bones(np.array(rows).reshape(-1, 3))))
        p.apart = p.fine = True
        out.append(p)
    stroke([(3,-43,11),(3,-34,23),(-1,-13,32),(-2,7,30),(-2,14,23)])
    if level < 2:
        for x, dx, h in [(-26,-8,49),(-10,-4,65),(5,3,59),(21,7,46)]:
            stroke([(x,16,5),(x+dx*.4,h*.58,6),(x+dx,h-4,4.6),(x+dx,h,2)])
        stroke([(30,-12,4),(38,1,6),(45,17,4),(46,21,1.5)])
    return out


def deacon(t, c, level):
    g = gear.Cut(t, level, None, None)
    top = foes.body_cloth(g, c, level, low=.955)
    top += [town.dickey(t, top, c['shirt'], level, high=1.548, low=1.422)]
    collar = frocks.standing(t, c['bandage'], c['shirt'], level, top, high=.043, weave='linen')
    # The two turned edges on the short clerical collar nearly coincide.
    collar = tidied(collar)
    coat = foes.long_coat(g, c, level, hem=.327, flare=.081, brass=False)
    legs = foes.trousers(g, c, level, room=.002)
    belt = town.waistband(t, legs[0], c['belt'], c['brass'], level, y=1.012, high=.052)
    d = town.cover_of(top + coat[4:7], low=.88, high=1.55).ease(1)
    mark = palm(t, d, c['accent']*1.28, level)
    # Two narrow wool ends run down the turned fronts, either side of the hand.
    facing = town.cover_of(top + coat[4:], low=.88, high=1.56).ease(1)
    stole = []
    for s in (-1, 1):
        rows = []
        for y in np.linspace(.92, 1.45, (28, 15, 6)[level]):
            x = np.interp(y, [.92,1.09,1.28,1.43,1.45], [.097,.081,.088,.106,.090])
            rows.append([facing.at_x(s*x+k*.017, y, .008+.003*(1-k*k)) for k in (-1,0,1)])
        strip = town.outward(sheet(rows, c['accent'], 'wool', .88, t, W=town.trunk_bones(np.array(rows).reshape(-1,3))))
        strip.apart = strip.fine = True
        stole.append(strip)
        if level < 2:
            for y in (1.068,1.146,1.32):
                stole.append(wear.button(facing.at_x(s*.116, y, .010), .008, c['brass'], t))
    return top + [collar] + legs + foes.boots(g,c,level) + coat + belt + mark + stole


def powder(t, d, c, level):
    """Waxed cartridges in three loops at her hip, the fuse ends turned back."""
    if level == 2:
        return []
    out = []
    weight = bone((0, 1))
    for i in range(3):
        p = d.at(-.75-.18*i,1.02,.034)
        a = np.array([-.013, .079, .011])
        out.append(foes.rod([p-a,p+a], .017, 8, c['accent'], 'linen', .77, weight, up=(0,0,1)))
        out.append(foes.rod([p-a*.32,p+a*.32], .019, 8, c['leather'], 'leather', .79, weight, up=(0,0,1)))
        if not level:
            out.append(foes.rod([p+a,p+a*1.29,p+a*1.41+[.014,.003,0],p+a*1.28+[.027,.006,0]],
                                .0026, 5, c['collar'], 'linen', .84, weight, up=(0,0,1)))
    return out


def hobb(t, c, level):
    t = frocks.figure(t, bust=.024, waist=.012)
    g = gear.Cut(t, level, None, None)
    top = frocks.bodice(t, c['dress'], c['velvet'], c['brass'], level, roll=1.055)[:6]
    # The linen comes down over a dark shirt front, with a single folded rim.
    neck = frocks.standing(t, c['collar'], c['velvet'], level, top[4:], high=.036)
    neck = tidied(neck)
    top[5] = town.dickey(t, top[4:5], c['dress'], level, high=1.51, low=1.42)
    plate = foes.breastplate(g, c, level, out=.026, low=1.085, slash=False, wide=1.07)
    form = frocks.form_of(t)
    cut = frocks.Skirt(form, side=.317, ahead=.303, behind=.337, bustle=.014)
    skirt = cut.cloth(t, c['skirt'], level, shade=lambda a,y: 1+.32*np.exp(-((y-.245)/.017)**2))
    d = town.cover_of([skirt] + top[4:5] + plate[:1], low=.8, high=1.55).ease(1)
    belt = [wear.strap(d,t,1.048,1.05,.068,.068,c['belt'],out=.014,n=(36,22,12)[level])]
    if level < 2:
        belt.append(wear.buckle(d.at(0.,1.047,.021),[0,0,1],.105,.074,.008,c['brass'],t))
        collar = town.cover_of([neck]+top[4:], low=1.38, high=1.61)
        belt.append(wear.button(collar.at_x(0.,1.514,.007),.019,c['brass'],t))
    return (top + [neck,skirt] + plate + belt + frocks.heeled(t,c['boots'],level)
            + powder(t,d,c,level) + keg(g,c,level))


def keg(g, c, level):
    """The old fight silhouette, a 38 cm oak keg. The spare scarf bone rides the chest."""
    drum = foes.keg(g, c, level)
    centre = np.array([0., 1.27, -.175 - float(g.t.drum.rad(np.pi, 1.28))])
    for q in drum[:-2]:
        q.P = (q.P-centre)*.8 + centre + [0, 0, .028]
    if level < 2:
        fuse = centre + [.032,.18,.018]
        drum.append(foes.rod([fuse,fuse+[.003,.042,.002],fuse+[.028,.062,.005]],
                             .005, 6, c['collar'], 'linen', .86, bone((26,1)), up=(0,0,1)))
    for q in drum:
        q.more['W'][:] = bone((26,1))
    return drum
