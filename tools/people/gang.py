"""Pack one gang: bodies, parts and foes into one file that every foe of it shares.

    python gang.py gangs/tin-hand.json work-folder [part ...]

Writes work/out/<gang>.bin (squeeze.mjs makes what ships of it). Each part is a piece of its own at two levels, `mid.<body>.<part>`
and `far.<body>.<part>`; src/chars/folk/foe.ts lays them out once on the card and gives each foe the list of triangles it wears.
Colours: a name in the file's `colours` is itself; a name in SLOTS is a dye, kept on the points as how light or dark the place is,
and each foe brings the colour. Named parts after the folder: pack only foes that wear them, to look at while a part is written.
"""
import json
import os
import struct
import sys

import numpy as np
from scipy.spatial import cKDTree

import foes
import frocks
import outlaws
import hair
import head
import towns
from body import body
from kit import Piece, Solid, joined
from mesh import normals
from person import EYES, IRIS, File, keep_above, neck_bones, sewn, slim, write
from tidy import outward
from wear import Drum, Tailor, hexa, made

SLOTS = ['', 'shirt', 'trousers', 'coat', 'hat', 'accent', 'tin', 'skin']  # (src/chars/folk/foe.ts knows them by the same numbers)
WHOLE = .30    # how light a dyed point is when its cloth is neither in a fold nor on a ridge
ROOM = 1.6     # how much lighter than its dye a place may be
BUDGET = {'mid': 8000, 'far': 2200}


class Cut:
    """everything a part may ask about the body it is cut for"""

    def __init__(self, who, name, work, level, skin):
        o = who['bodies'][name]
        self.name, self.level, self.kept, self.skin, self.work, self.o = name, level, {}, skin, work, o
        P, T, W, G = body(f"{work}/mhr/a/{('', 'lod3', 'lod4')[level]}.npz", f"{work}/mhr/a/rig.npz", {int(k): v for k, v in o['shape'].items()})
        self.town = 'has' in o
        self.t, self.grip, self.broad = Tailor(P, T, W), G, o.get('broad', 0.)
        self.wear_face(o)
        P_ = self.t.P, self.t.T
        n = self.placed(self.face_piece())
        neck = foes.take(n, (n.P[:, 1] < 1.60) & (np.hypot(n.P[:, 0], n.P[:, 2] + .01) < .085))
        self.t.neck, self.t.neck_drum = neck, Drum(neck.P, neck.T, cz=-.01, low=1.45, high=1.62, H=60).ease(3)
        self.solid = [P_, (n.P, n.T)]
        if o.get('laced'):
            self.t = frocks.figure(self.t, *o['laced'])

    def wear_face(self, o):
        """another head on the same body: `o` says how the free head is bent to it"""
        work = self.work
        self.kept.pop('head drum', None)
        d = np.load(f'{work}/H.npz')
        d = {k: d[k] for k in d.files}
        d['P'] = d['P'] + sum((d[f'id_{int(k)}'] * v for k, v in o.get('head', {}).items()), 0.)
        for other, share in o.get('from', {}).items():  # (part of the way to a fitted head: a woman's, and nobody's in particular)
            d['P'] = d['P'] + (np.load(f'{work}/H-{other}.npz')['P'] - np.load(f'{work}/H.npz')['P']) * share
        # how the face is set: a hard brow and a shut mouth
        d['P'] = d['P'] + sum((d[f'm_{k}'] * v for k, v in o.get('face', dict(browDownL=.7, browDownR=.7, squint=.4)).items()), 0.)
        f, info = head.flesh('H', d)
        self.size, self.radius = IRIS / abs(info['eyes'][0][0]) * o.get('headsize', 1.), info['radius']
        self.eyes, self.seam = np.asarray(info['eyes'], float), float(info['seam'][1])
        self.skull = hair.Skull(info['P'], info['T'])
        ids = np.round(f.more['part'][:, 0] * 255)
        f = Piece(f.P, f.T, f.N, f.U)
        f = foes.take(f, (ids < .5) & (f.P[:, 2] > -400))
        top = self.placed(Piece(f.P.copy(), f.T))
        low = o.get('neck', 1.47)
        k = np.minimum(top.P[:, 1] - low, np.interp(top.P[:, 1], [low, 1.535, 1.57, 1.59], [.084, .092, .115, 1.]) - np.hypot(top.P[:, 0], top.P[:, 2] + .01))
        # (inside the mouth nothing is kept: these lips stay shut)
        inner = (np.abs(f.P[:, 0]) < 40) & (np.abs(f.P[:, 1] - self.seam) < 26) & (f.P[:, 2] > -40) & (f.P[:, 2] < info['seam'][2] - 10 - .022 * f.P[:, 0] ** 2)
        self.face = keep_above(f, lambda P: np.where(inner, -1., k))
        ahead = self.face.P[:, 2] > -20
        self._front = cKDTree(self.face.P[ahead][:, :2]), self.face.P[ahead][:, 2]

    def face_piece(self):
        return Piece(self.face.P.copy(), self.face.T, self.face.N.copy())

    def front(self, x, y):
        """how far forward the face is at a place, mm"""
        far, i = self._front[0].query([x, y], k=4)
        w = 1 / (far + .5) ** 2
        return float((self._front[1][i] * w).sum() / w.sum())

    def placed(self, p):
        """millimetres about the eyes to the game's metres"""
        p.P = p.P * self.size / 1000 + EYES
        return p

    def neck_bones(self, P):
        return neck_bones(P)

    def neck(self, p):
        p.more['W'] = neck_bones(p.P)
        return p

    def on(self, parts, bone_):
        """what wear.hat or heads.py made, worn on the head by this bone"""
        return [self.placed(made(q['P'], q['T'], q['N'], q['U'], q['c'], q['weave'], q['rough'], foes.bone((bone_, 1)), metal=q.get('metal', 0.))) for q in parts]

    def once(self, name, f):
        """something several parts ask for: made the first time"""
        if name not in self.kept:
            self.kept[name] = f()
        return self.kept[name]


def dyes(colours):
    """the colours a part is given. A dye is a grey with a mark in its second number that no shade of it loses"""
    c = {k: hexa(int(v, 16)) for k, v in colours.items()}
    for i, name in enumerate(SLOTS):
        if name:
            c[name] = WHOLE * np.array([1, 1 + i * 1e-3, 1])
    return c


def marked(p):
    """points in a dye: the number of it goes beside the weave, how light they are goes in the colour"""
    c, s = p.more['color'], p.more['stuff']
    assert s[:, 0].max() * 255 < 7.5, "a gang cannot wear painted scrollwork: numbers from 8 up are its dyes"
    slot = np.zeros(len(c))
    if getattr(p, 'slot', None):
        slot[:] = SLOTS.index(p.slot)
        c[:, :3] /= ROOM
    else:
        k = (c[:, 1] / np.maximum(c[:, 0], 1e-9) - 1) * 1e3
        dyed = (np.abs(c[:, 0] - c[:, 2]) < 1e-7) & (np.abs(k - np.round(k)) < .02) & (np.round(k) > 0) & (np.round(k) < 7)
        slot[dyed] = np.round(k[dyed])
        c[dyed, :3] = np.repeat(c[dyed, :1], 3, 1) / WHOLE / ROOM
    c[:, :3] = c[:, :3].clip(0, 1)
    s[:, 0] += slot * 8 / 255
    return p


def maker(g, make):
    """the function that makes a part. A gang's hats and waistcoats fit the gang; `towns:hat` asks for the town's"""
    where, _, name = make.rpartition(':')
    for m in {'towns': (towns,), 'foes': (foes,)}.get(where, (towns, foes, outlaws) if g.town else (outlaws, foes, towns)):
        if hasattr(m, name):
            return getattr(m, name)
    raise KeyError(make)


def one(g, name, spec, c):
    o = dict(spec)
    make, tris = o.pop('make', name).replace(' ', '_'), o.pop('tris')
    for k in ('on', 'facial'):
        o.pop(k, None)
    q = [marked(p) for p in maker(g, make)(g, c, g.level, **o) if len(p.T)]
    if not q or not tris[g.level - 1]:  # (too small to be seen from there)
        return None
    kept = [x for x in q if getattr(x, 'whole', False)]
    p = joined([x for x in q if not getattr(x, 'whole', False)])
    sky = Solid(g.solid + [(p.P, p.T)], cell=.012, room=.6)
    p.more['color'][:, 3] = np.maximum(.42, sky.open(p.P, p.N, rays=40, off=1.5) ** .8)
    most = tris[g.level - 1] - sum(len(x.T) for x in kept)
    if len(p.T) > most:
        p = slim(p, most, moves=False)
    if kept:
        for x in kept:
            x.more['color'][:, 3] = .75
        p = joined([p, *kept])
    p = sewn(outward(p))
    p.U = np.clip(p.U, -60, 60)
    return p


def main(spec, work, only=()):
    who = json.load(open(spec))
    c = dyes(who['colours'])
    for k, dye in who.get('dyed', {}).items():  # (a colour of the gang that is another dye here: hair, where nobody wears tin)
        c[k] = c[dye].copy()
    skin = hexa(int(who.get('skin', '8a5634'), 16))
    foes_ = {k: v for k, v in who['foes'].items() if not only or set(only) & set(v['wears'])}
    file, pieces, count, rests = File(), {}, {}, {}
    for body_ in who['bodies']:
        need = list(dict.fromkeys([w for f in foes_.values() if f['body'] == body_ for w in f['wears']] + [w for w in who['bodies'][body_].get('has', []) if not only or w in only]))
        for level, word in ((1, 'mid'), (2, 'far')) if need else ():
            g = Cut(who, body_, work, level, skin)
            faces = who['bodies'][body_].get('faces')
            # (what is cut from the head itself is cut for every face: "beard@old")
            if faces:
                many = [(f'{n}@{f}', n, f) for f in faces for n in need if 'has' in who['bodies'][body_] and '@' not in n and who['parts'][n].get('facial') and n not in faces[f].get('not', [])]
                order = [(n, n, None) for n in need if '@' not in n and not (many and who['parts'][n].get('facial'))] + many + sorted(((n, *n.split('@')) for n in need if '@' in n), key=lambda q: q[2])
            else:
                order = [(n, n, None) for n in need]
            now = None
            for name, plain, face in order:
                if face != now:
                    now = face
                    g.wear_face({**who['bodies'][body_], **faces[face]})
                p = one(g, plain, who['parts'][plain], c)
                if p is None:
                    count[word, body_, name] = 0
                    continue
                piece = pieces[f'{word}.{body_}.{name}'] = write(file, p, 'far', moves=False)
                count[word, body_, name] = piece['tris']
                hat = p.more['W'][:, foes.HAT] > .5
                if level == 1 and hat.any():  # where the hat's bone sits: the middle of its band, which is the low part of it over the head
                    q = p.P[hat]
                    rests[body_, name] = [0, round(float(np.percentile(q[:, 1], 25)), 4), round(float((q[:, 2].min() + q[:, 2].max()) / 2), 4)]
                print(word, body_, name, piece['tris'], piece['points'], flush=True)
    bad = []
    for k, f in foes_.items():
        n = {w: sum(count[w, f['body'], x] for x in f['wears']) for w in BUDGET}
        print(f'{k:20}', n)
        bad += [f'{k} {w} {n[w]} > {BUDGET[w]}' for w in BUDGET if n[w] > BUDGET[w]]
    for f in foes_.values():
        at = [rests[f['body'], w] for w in f['wears'] if (f['body'], w) in rests]
        if at:
            f['hat'] = at[0]
    meta = dict(name=who['name'], gang=True, pieces=pieces, foes=foes_)
    if any('has' in b for b in who['bodies'].values()):  # a wardrobe: the game puts people together from it (src/chars/folk/town.ts)
        meta['samples'] = who.get('samples', {})
        meta['kit'] = {b: {w: rests[b, w] for (b_, w) in rests if b_ == b} for b in who['bodies']}
    h = json.dumps(meta, separators=(',', ':')).encode()
    h += b' ' * (-(len(h) + 4) % 4)
    with open(f"{work}/out/{who['name']}.bin", 'wb') as o:
        o.write(struct.pack('<I', len(h)) + h + b''.join(file.data))
    points = sum(p['points'] for p in pieces.values())
    print(who['name'], len(foes_), 'foes', len(pieces), 'pieces', points, 'points,', round((points * 36 + sum(sum(count[w, f['body'], x] for x in f['wears']) for f in foes_.values() for w in BUDGET) * 6) / 1048576, 2), 'MB on the card')
    if bad:
        sys.exit('over budget: ' + '; '.join(bad))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
