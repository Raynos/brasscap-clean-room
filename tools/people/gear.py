"""What a drifter finds and wears (docs/v3/art/packs/b02-clothes.jpg): hats, coats and boots cut for one drifter's body.

person.py calls `cut` for whoever has `changes` in their file, and writes them to a file of their own, <name>.gear, that the game
fetches when something from it is put on. Each part is a piece at three levels, `near.<part>`, `mid.<part>`, `far.<part>`. Colours
are dyes as in gang.py: the game lays the item's own colours on when it joins the parts to the body (src/chars/folk/gear.ts).
"""
import numpy as np

import coat
import foes
import heads
import town
import wear
from kit import Solid, joined, tube
from tidy import outward
from wear import bone, made

HAT = 27
# triangles a part may have near by, at the middle and far off
TRIS = dict(
    stetson=(2200, 760, 100), flat=(2200, 760, 100), bowler=(2000, 700, 100), sombrero=(2200, 760, 110), lampcap=(2000, 760, 100),
    trunk=(1200, 420, 50), sleeves=(1800, 700, 100), duster=(4550, 2100, 240), jacket=(3500, 1600, 230), vest=(2200, 900, 120),
    poncho=(2200, 1000, 170), plate=(2300, 950, 150), bag=(1500, 560, 60), legs=(1700, 480, 48), tucked=(1700, 480, 48), boots=(1900, 640, 100),
    tall=(2000, 640, 100), spurs=(620, 110, 0))


class Cut:
    """what foes.py asks about the body it dresses"""
    broad = 0.

    def __init__(self, t, level, skull, placed):
        self.t, self.level, self.skull, self.placed, self.kept = t, level, skull, placed, {}

    def once(self, name, f):
        if name not in self.kept:
            self.kept[name] = f()
        return self.kept[name]

    def on(self, parts, bone_):
        return [self.placed(made(q['P'], q['T'], q['N'], q['U'], q['c'], q['weave'], q['rough'], bone((bone_, 1)), metal=q.get('metal', 0.))) for q in parts]


def hat(style):
    return lambda g, c: g.on(wear.hat(c['hat'], c['accent'], style, (1., .5, .25)[g.level]), HAT)


def lampcap(g, c):
    return g.on(heads.lamp_cap(g.skull, c['hat'], c['accent'], (1., .5, .25)[g.level]), HAT)


def trunk(g, c):
    return foes.body_cloth(g, dict(c, shirt=c['own shirt']), g.level)


def sleeves(g, c):
    return foes.sleeves(g, dict(c, shirt=c['own shirt']), g.level)


def duster(g, c):
    parts = foes.long_coat(g, c, g.level, hem=.40, flare=.095, weave='canvas')
    for panel in parts[5:7]:
        # Bring the two leading edges forward over the knees. On the inside of
        # each split let the advancing thigh lift its own front as well.
        x, y, z = panel.P.T
        knee = wear.step(.96, .66, y) * wear.step(.00, .13, z)
        z += .043 * knee
        side = np.where(x > 0, 11, 14)
        w = panel.more['W']
        take = .32 * knee
        w *= 1 - take[:, None]
        w[np.arange(len(w)), side] += take
    return parts


def jacket(g, c):
    """short blue wool, buttoned to the neck, a standing collar and a line of trim down the front"""
    t, level = g.t, g.level
    shut = lambda y: (np.interp(y, [1., 1.5], [.02, .02]),) * 2
    over = coat.coat(t, c['coat'], level, cut=dict(open=shut, hem=.99, flare=0., weave='wool'))[:5]
    body = over[4]
    over[4] = wear.hem(wear.clip(body, body.P[:, 1] - 1.035 + .03 * (body.P[:, 2] > 0) * np.exp(-(body.P[:, 0] / .05) ** 2)), .010, lip=.004)
    d = town.cover_of([over[4]], low=1.03).ease(2)
    out = list(over)
    # The piping runs in the button seam from the hem into the collar. Keep
    # its rows together and take their weights from the coat beneath them.
    if level < 2:
        y = np.linspace(1.012, 1.503, (24, 13)[level])
        rows = [d.at_x(x, y, gap) for x, gap in ((.009, .003), (.014, .006), (.019, .003))]
        piping = wear.sheet(rows, c['accent'], 'wool', .8, t,
                            W=town.nearest_bones(over[4], np.vstack(rows)))
        piping = town.outward(town.clear_of(piping, [over[4]], gap=.004))
        piping.apart = True
        out.append(piping)
    nk = t.neck_drum
    a = np.linspace(.10, 2 * np.pi - .10, (40, 22, 10)[level] + 1)
    rows = [nk.c * [1, 0, 1] + np.stack([np.sin(a) * (nk.rad(a, 0 * a + 1.55) + o), 0 * a + h, np.cos(a) * (nk.rad(a, 0 * a + 1.55) + o)], 1) for h, o in ((1.482, .024), (1.505, .016), (1.545, .013), (1.549, .010), (1.535, .006))]
    out.append(wear.turned(wear.sheet(rows, c['accent'], 'wool', .85, t, both=True, W=wear.kerchief_bones(np.array(rows).reshape(-1, 3)))))
    if level < 2:
        for h in np.linspace(1.085, 1.435, 8):
            out.append(foes.rivet(d.at_x(-.010, h, .005), [0, 0, 1], .0085, c['brass'], town.trunk_bones(np.array([[0, h, 0]]))[0]))
    return out


def vest(g, c):
    return wear.waistcoat(g.t, c['coat'], star=False, brass=c['brass'])


def poncho(g, c):
    return foes.poncho(g, c, g.level, side=.030)


def plate(g, c):
    return foes.breastplate(g, c, g.level, out=.026, slash=False) + foes.pauldrons(g, c, g.level, lames=2)


def bag(g, c):
    """the courier's own bag, hung over what is thinner than their coat"""
    over = joined([p for p in trunk(g, c) + sleeves(g, c) + vest(g, c)[:1] + legs(g, c)])
    return coat.satchel(g.t, over, c['own satchel'], c['brass'], g.level, turn=2.15)


def legs(g, c):
    return g.once('trousers', lambda: wear.trousers(g.t, c['own trousers'], into=.36, top=1.0))


def tucked(g, c):
    """the same, cut to go into stovepipes"""
    return wear.trousers(g.t, c['own trousers'], into=.44, top=1.0)


def boots(g, c):
    return wear.boots(g.t, c['trousers'], top=.405, blunt=.35)   # (the dye called `trousers` is the boots': a drifter's trousers are their own)


def tall(g, c):
    """stovepipes: to the knee, with a stitched band at the top"""
    t, out = g.t, wear.boots(g.t, c['trousers'], top=.47)
    if g.level < 2:
        for s in (1, -1):
            q = out[0 if s > 0 else 3]
            d = wear.Drum(q.P, q.T, cx=s * .1, cz=float(q.P[q.P[:, 1] > .3][:, 2].mean()), low=.38, high=.48, H=30).ease(1)
            a = np.linspace(0, 2 * np.pi, (24, 14)[g.level] + 1)
            rows = [d.at(a, 0 * a + y, o) for y, o in ((.452, .003), (.449, .005), (.425, .005), (.422, .002))]
            out.append(wear.turned(wear.sheet(rows, c['accent'], 'leather', .5, t, loop=True, both=True, W=np.tile(bone((12 if s > 0 else 15, 1)), (4 * len(a), 1))), cx=d.c[0], cz=d.c[2]))
    return out


def spurs(g, c):
    """a band round the heel, a shank and a star that turns"""
    if g.level == 2:
        return []
    out = []
    for s, b in ((1, 13), (-1, 16)):
        a = np.linspace(-2.0, 2.0, (14, 8)[g.level])
        w = bone((b, 1))
        line = np.stack([s * .1 + .046 * np.sin(a), 0 * a + .088, -.030 - .052 * np.cos(a)], 1)
        P, T, N, U = tube(line, [(.0025, .007)] * len(line), (6, 4)[g.level])
        out.append(made(P, T, N, U * .03, c['tin'], 'plain', .32, w, metal=1.))
        o = np.array([s * .1, .088, -.082])
        P, T, N, U = tube(np.array([o, o + [0, .004, -.022], o + [0, .012, -.040]]), .0042, (6, 4)[g.level])
        out.append(made(P, T, N, U * .03, c['tin'], 'plain', .32, w, metal=1.))
        n = (8, 6)[g.level]
        e = np.linspace(0, 2 * np.pi, 2 * n, endpoint=False)
        r = np.where(np.arange(2 * n) % 2, .009, .021)
        hub = o + [0, .012, -.042]
        P = np.concatenate([hub + np.stack([0 * e + h, np.cos(e) * r, np.sin(e) * r], 1) for h in (.0016, -.0016)] + [hub[None] + [.0035, 0, 0], hub[None] - [.0035, 0, 0]])
        i = np.arange(2 * n)
        j = (i + 1) % (2 * n)
        T = np.concatenate([np.stack([i, j, np.full(2 * n, 4 * n)], 1), np.stack([j + 2 * n, i + 2 * n, np.full(2 * n, 4 * n + 1)], 1)])
        from mesh import normals
        out.append(made(P, T, normals(P, T), P[:, 1:] * 1., c['tin'], 'plain', .3, w, metal=1.))
    return out


PARTS = dict(stetson=hat('stetson'), flat=hat('flat'), bowler=hat('bowler'), sombrero=hat('sombrero'), lampcap=lampcap, trunk=trunk, sleeves=sleeves,
             duster=duster, jacket=jacket, vest=vest, poncho=poncho, plate=plate, bag=bag, legs=legs, tucked=tucked, boots=boots, tall=tall, spurs=spurs)


def cut(t, level, skull, placed, own, solid):
    """every part for this body at this level: name, piece. `own`: the drifter's colours; `solid`: what keeps the sky off a place"""
    import gang
    from person import sewn, slim
    c = gang.dyes(dict(brass=own.get('brass', 'b8862f'), leather=own.get('belt', '4a2a1e'), iron='4a4a4c', wood='5a3a22'))
    for k in ('shirt', 'trousers', 'satchel'):
        c[f'own {k}'] = wear.hexa(int(own.get(k, '6a2420'), 16))
    g = Cut(t, level, skull, placed)
    for name, make in PARTS.items():
        if (name == 'bag' and 'satchel' not in own) or not TRIS[name][level]:
            continue
        q = [gang.marked(p) for p in make(g, c) if len(p.T)]
        p = joined(q)
        sky = Solid(solid + [(p.P, p.T)], cell=.012, room=.6)
        p.more['color'][:, 3] = np.maximum(.42, sky.open(p.P, p.N, rays=40, off=1.5) ** .8)
        keep = np.concatenate([np.full(len(item.P), getattr(item, 'apart', False)) for item in q])
        if keep.any():
            trim = wear.take(p, keep)
            p = joined([slim(wear.take(p, ~keep), TRIS[name][level]-len(trim.T), moves=False), trim])
        else:
            p = slim(p, TRIS[name][level], moves=False)
        p = sewn(outward(p))
        p.U = np.clip(p.U, -60, 60)
        yield name, p
