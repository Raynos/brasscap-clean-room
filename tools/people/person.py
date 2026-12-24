"""Put one person together and write what the game loads.

    python person.py larkin.json H|M|F work-folder public/people

Writes <name>-<head>.bin (a JSON head, then plain runs of numbers: src/chars/folk/file.ts reads it) with three levels
(near, mid, far), and <name>-<head>-color.webp, -detail.webp.
"""
import json
import os
import struct
import sys

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

import base_planes
import boss_clothes
import coat
import gear as wardrobe
import hair
import head
import heads
import heroes
import jim
import beards
import quest
import canary
import friar
import stable
import shift
import prospector
import mags
import hester
import walt
import june
import town
import wear
import wicks
from bases import loops
from body import body
from kit import MOVES, Piece, Solid, joined
from mesh import linear, normals, sample, srgb
from tidy import outward, real, slivers, tidied
from wear import Tailor, WEAVE, bone, buckle, clip, hexa, made, off, step, strap, take

EYES = np.array([0, 1.705, .078])  # where the middle of the eyes lies in the game's rest pose, metres
HAT = 27  # the bone a whole hat rides on (src/chars/skeleton.ts)
IRIS = 30.6  # half the way between the eyes, mm, once the head is its full size


def neck_bones(P):
    """head, neck and chest, by how far below and behind the jaw a place lies (metres, rest pose)"""
    y, z = P[:, 1], P[:, 2]
    t = y + .55 * np.clip(-(z - .01), -.02, .06)  # (the nape bends higher than the throat)
    h = step(1.545, 1.605, t)
    c = step(1.535, 1.475, y)
    w = np.zeros((len(P), 28))
    w[:, 4] = h
    w[:, 3] = (1 - h) * (1 - c)
    w[:, 2] = (1 - h) * c
    return w


def place(p, k):
    """from millimetres about the eyes to the game's metres"""
    p.P = p.P * k / 1000 + EYES
    p.moves = {n: v * k / 1000 for n, v in p.moves.items()}
    return p


def slim(p, keep, moves=True):
    """fewer triangles, each point taking over what the nearest old point knew"""
    import fast_simplification
    if keep >= len(p.T):
        return p
    # points that share a place are one while the shape is eased
    _, first, w = np.unique(np.round(p.P / 1e-6).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    w = w.ravel()
    Q, F = p.P[first], w[p.T]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    if keep >= len(F):  # (what was flat is all that was too many)
        return p
    q, f = fast_simplification.simplify((Q * 8).astype(np.float32), F.astype(np.int32), target_count=int(keep), agg=5)
    q, f = q.astype(float) / 8, f.astype(int)
    c = q[f].mean(1)
    fn = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]])
    fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    old = p.P[p.T].mean(1)
    on = np.cross(p.P[p.T[:, 1]] - p.P[p.T[:, 0]], p.P[p.T[:, 2]] - p.P[p.T[:, 0]])
    on /= np.linalg.norm(on, axis=1, keepdims=True) + 1e-12
    ks = cKDTree(np.c_[old, on * .01])
    tri = ks.query(np.c_[c, fn * .01])[1]
    # a new triangle asks only the garment it came from: a cuff beside a bag must not take the bag's bones
    was, now = parts_of(F, len(Q)), parts_of(f, len(q))
    of_old, of_new = was[w[p.T[:, 0]]], now[f[:, 0]]
    vote = {}
    for a, b in zip(of_new, of_old[tri]):
        vote.setdefault(a, {}).setdefault(b, 0)
        vote[a][b] += 1
    home = {a: max(v, key=v.get) for a, v in vote.items()}
    wrong = np.array([home[a] != b for a, b in zip(of_new, of_old[tri])])
    for b in {home[a] for a in of_new[wrong]}:
        mine = np.nonzero(of_old == b)[0]
        ask = np.nonzero(wrong & np.array([home[a] == b for a in of_new]))[0]
        tri[ask] = mine[cKDTree(np.c_[old, on * .01][mine]).query(np.c_[c, fn * .01][ask])[1]]
    # each corner reads the old triangle its own triangle lies on, so a seam in the picture stays a seam
    corner = q[f].reshape(-1, 3)
    t = np.repeat(tri, 3)
    a, b, d = (p.P[p.T[t, i]] for i in range(3))
    e0, e1, e2 = b - a, d - a, corner - a
    d00, d01, d11, d20, d21 = (e0 * e0).sum(1), (e0 * e1).sum(1), (e1 * e1).sum(1), (e2 * e0).sum(1), (e2 * e1).sum(1)
    den = d00 * d11 - d01 * d01 + 1e-18
    v, w2 = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
    bary = np.stack([1 - v - w2, v, w2], 1).clip(-.6, 1.6)
    bary /= bary.sum(1, keepdims=True)

    def read(x):
        return (x[p.T[t]] * bary[..., None]).sum(1)

    def tame(x):
        return (x[p.T[t]] * (bary.clip(0) / bary.clip(0).sum(1, keepdims=True))[..., None]).sum(1)
    U = read(p.U)
    N = tame(p.N)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    ids = np.round(p.more['part'][:, 0] * 255)[p.T[t][:, 0]] if 'part' in p.more else np.zeros(len(t))
    # how far apart two corners at one place may be in the picture and still be one: a third of a triangle's own reach there
    reach = np.linalg.norm(U.reshape(-1, 3, 2) - np.roll(U.reshape(-1, 3, 2), 1, 1), axis=2).max(1).repeat(3)
    inv = welded(f.reshape(-1), U, N, ids, tame(p.more['color'])[:, :3] if 'color' in p.more else np.zeros((len(t), 1)), reach * .34)
    one = np.unique(inv, return_index=True)[1]
    share = np.bincount(inv).astype(float)

    def mean(x):
        out = np.zeros((len(one), x.shape[1]))
        np.add.at(out, inv, x)
        return out / share[:, None]
    more = {k: mean(tame(x)) for k, x in p.more.items()}
    if 'W' in p.more:  # corners that share a place share their bones, or the cloth tears there when it moves
        place_, much = f.reshape(-1), np.zeros((len(q), 1))
        W = np.zeros((len(q), p.more['W'].shape[1]))
        np.add.at(W, place_, tame(p.more['W']))
        np.add.at(much, place_, 1)
        more['W'] = (W / much.clip(1))[place_][one]
    for k, col in (('part', 0), ('lock', 0), ('stuff', 0)):  # (names, not amounts)
        if k in p.more:
            more[k][:, col] = p.more[k][p.T[t][:, 0], col][one]
    N = mean(N)
    out = Piece(corner[one], inv.reshape(-1, 3), N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9), mean(U), {k: mean(tame(x)) for k, x in p.moves.items()} if moves else {}, **more)
    out.turns = {k: mean(tame(x)) for k, x in p.turns.items()} if moves else {}
    return outward(tidied(out))


def welded(place_, U, N, ids, C, reach):
    """which corners are one point: they share a place, face much the same way, and lie together in the picture"""
    out, n = np.full(len(place_), -1), 0
    order = np.argsort(place_, kind='stable')
    for run in np.split(order, np.nonzero(np.diff(place_[order]))[0] + 1):
        heads = []
        for i in run:
            for j in heads:
                if ids[i] == ids[j] and N[i] @ N[j] > .64 and np.abs(U[i] - U[j]).max() < max(reach[i], reach[j]) and np.abs(C[i] - C[j]).max() < .12:
                    out[i] = out[j]
                    break
            else:
                heads.append(i)
                out[i] = n
                n += 1
    return out


def parts_of(T, n):
    """a number for each point: which connected piece it belongs to"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([T[:, :2], T[:, 1:]])
    return connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(n, n)))[1]


def sewn(p):
    """points that share a place share their bones, or a seam opens when it moves"""
    _, w = np.unique(np.round(p.P / 1e-4).astype(np.int64), axis=0, return_inverse=True)
    w = w.ravel()
    W, much = np.zeros((w.max() + 1, p.more['W'].shape[1])), np.bincount(w).astype(float)
    np.add.at(W, w, p.more['W'])
    p.more['W'] = (W / much[:, None])[w]
    return p


class File:
    def __init__(self):
        self.data, self.at = [], 0

    def put(self, a, kind, scale=None, norm=False):
        t = dict(f32='<f4', i16='<i2', u16='<u2', u32='<u4', i8='i1', u8='u1')[kind]
        a = np.asarray(a)
        if a.ndim == 1:
            a = a[:, None]
        b = a.astype(t).tobytes()
        run = dict(at=self.at, n=int(a.shape[0]), size=int(a.shape[1]), kind=kind)
        if scale is not None:
            run['scale'] = float(scale)
        if norm:
            run['norm'] = True
        pad = -len(b) % 4
        self.data.append(b + b'\0' * pad)
        self.at += len(b) + pad
        return run

    def scaled(self, a):
        s = max(float(np.abs(a).max()) / 32767, 3e-5)  # (a thirtieth of a millimetre is plenty)
        return self.put(np.round(np.c_[a, 0 * a[:, :1]] / s), 'i16', scale=s)

    def unit(self, a):
        return self.put(np.round(np.clip(a, 0, 1) * 255), 'u8', norm=True)

    def bones(self, W):
        i = np.argsort(-W, axis=1)[:, :4]
        w = np.take_along_axis(W, i, 1)
        w = np.where(w < .02, 0, w)
        w /= w.sum(1, keepdims=True)
        q = np.round(w * 255).astype(int)
        q[:, 0] += 255 - q.sum(1)
        return self.put(np.where(q > 0, i, 0), 'u8'), self.put(q, 'u8', norm=True)


# how far a picture place may be from 0: kept as a fraction of this (src/chars/folk/mats.ts multiplies it back)
SPAN = dict(flesh=2, hair=8, wear=64, far=64)
# what a face still does past talking distance
# (a head by itself is seen for a second or two, and says a word: src/chars/folk/heads.ts)
BRIEF = ('blinkL', 'blinkR', 'lidsDown', 'squint', 'browDownL', 'browDownR', 'browUp', 'jaw', 'close', 'funnel', 'smileL', 'smileR', 'frown', 'press', 'wide')
AFAR = ('blinkL', 'blinkR', 'jaw', 'close', 'smileL', 'smileR', 'browUp', 'browDown', 'gripL', 'gripR')


def write(f, p, kind, moves=True, small=5e-5):
    p = real(p)
    n = p.N / (np.linalg.norm(p.N, axis=1, keepdims=True) + 1e-9)
    for i in np.nonzero(np.linalg.norm(n, axis=1) < .5)[0]:   # (in a fold shut on itself the faces cancel out: take the largest one's)
        c = p.P[p.T[(p.T == i).any(1)]]
        face = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]) if len(c) else np.array([[0, 1., 0]])
        size = np.linalg.norm(face, axis=1)
        n[i] = face[size.argmax()] / size.max() if size.max() > 0 else [0, 1, 0]
    at = dict(position=f.scaled(p.P), normal=f.put(np.round(np.c_[n, 0 * n[:, 0]] * 127), 'i8', norm=True), uv=f.put(np.round(np.clip(p.U / SPAN[kind], -1, 1) * 32767), 'i16', norm=True))
    if kind == 'flesh':
        at['part'] = f.unit(p.more['part'])
    if kind in ('hair', 'far'):
        pass
    if kind == 'hair':
        at['lock'] = f.unit(p.more['lock'])
        a = p.more['along'] / (np.linalg.norm(p.more['along'], axis=1, keepdims=True) + 1e-9)
        at['along'] = f.put(np.round(np.c_[a, 0 * a[:, 0]] * 127), 'i8', norm=True)
    if kind in ('wear', 'far'):
        c = p.more['color'].copy()
        c[:, :3] = srgb(c[:, :3])
        at['color'] = f.unit(c)
        at['stuff'] = f.unit(p.more['stuff'])
    at['skinIndex'], at['skinWeight'] = f.bones(p.more['W'])
    T = p.T
    out = dict(tris=int(len(T)), points=int(len(p.P)), index=f.put(T.reshape(-1, 1), 'u16' if len(p.P) < 65536 else 'u32'), attributes=at)
    if moves and p.moves:
        out['moves'] = {}
        for k, v in p.moves.items():
            i = np.nonzero(np.abs(v).max(1) > small)[0]
            if len(i):
                turn = p.turns.get(k, np.zeros_like(v))[i]
                out['moves'][k] = dict(ids=f.put(i, 'u16'), by=f.scaled(v[i]), turn=f.put(np.round(np.clip(np.c_[turn, 0 * turn[:, :1]] / 2, -1, 1) * 127), 'i8', scale=2 / 127))
    return out


def outfit(t, who, level):
    """everything worn below the neck"""
    c = {k: hexa(int(v, 16)) for k, v in who['colours'].items()}
    out = list(OUTFITS[who['outfit']](t, c, level))
    if who.get('shoulders'):
        # Move the sleeve heads and chest together. Leave the elbows, hands,
        # and everything below the waist on the common animation skeleton.
        for q in out:
            x, y, z = q.P.T
            high = step(1.18, 1.40, y)
            inset = who['shoulders'] * high * step(.07, .20, np.abs(x))
            x -= np.sign(x) * inset
            z *= 1 - .08 * high * step(1.57, 1.36, y)
    return out


def drum_of(pieces):
    q = joined([Piece(p.P, p.T, p.N) for p in pieces])
    return wear.Drum(q.P, q.T, cz=-.01, low=1.0, high=1.62)


def sheriff(t, c, level):
    parts = wear.shirt(t, c['shirt']) + wear.waistcoat(t, c['vest'], brass=c['brass'])
    legs = wear.trousers(t, c['trousers'])
    under = [q for q in parts if len(q.T) > 60] + [t.neck]
    scarf = wear.neckerchief(t, drum_of(under), c['scarf'])
    turned = wear.collar(t, scarf[:2], c['shirt'])
    for p in turned + scarf:
        p.fine = True
    parts += legs + turned + wear.boots(t, c['boots']) + scarf
    d = wear.Drum(legs[0].P, legs[0].T, cz=-.01, low=.8, high=1.1, H=120).ease(3)
    parts += [strap(d, t, .965, .990, .050, .046, c['belt'], out=.009, tilt=.018, n=40 if level < 2 else 20), buckle(d.at(0., .965, .018), [0, 0, 1], .062, .050, .0042, c['brass'], t)]
    parts += wear.holster(t, c.get('holster', c['belt']))
    return parts


def drifter(t, c, level):
    under = coat.shirt_front(t, c['shirt'], c['brass'])
    legs = wear.trousers(t, c['trousers'], into=.41, top=.985)
    parts = off('front', under) + off('legs', legs) + off('boots', wear.boots(t, c['boots'], top=.455))
    d = wear.Drum(legs[0].P, legs[0].T, cz=-.01, low=.8, high=1.1, H=120).ease(3)
    parts += [strap(d, t, .975, .990, .046, .046, c['belt'], out=.009, tilt=.012, n=40 if level < 2 else 20), buckle(d.at(0., .975, .018), [0, 0, 1], .064, .054, .0045, c['brass'], t)]
    parts += wear.holster(t, c.get('holster', c['belt']))
    over = coat.coat(t, c['coat'], level)
    cover = joined([Piece(p.P, p.T, p.N) for p in under[:1] + over[:5] + over[7:]])
    drum = wear.Drum(cover.P, cover.T, cz=-.01, low=1.0, high=1.62)
    hairs, ties = coat.braid(drum, c, level)
    hairs.more['plait'] = np.ones((len(hairs.P), 1))
    return parts + off('coat', over) + coat.rag(t, c['scarf'], level) + off('bag', coat.satchel(t, cover, c['satchel'], c['brass'], level, turn=2.15)) + ties + [hairs]


OUTFITS = dict(sheriff=sheriff, drifter=drifter, amos=town.amos, sam=town.sam, wen=town.wen, bess=town.bess, sato=town.sato, jim=jim.jim)
OUTFITS.update(heroes.OUTFITS)
OUTFITS.update(wicks=wicks.wicks, stranger=wicks.stranger, mags=mags.mags, hester=hester.hester, walt=walt.walt, june=june.june)
OUTFITS.update(quest.OUTFITS)
OUTFITS.update(deacon=boss_clothes.deacon, hobb=boss_clothes.hobb)
OUTFITS.update(ignacio=friar.ignacio, tobias=stable.tobias, agnes=shift.agnes, jubal=prospector.jubal)
OUTFITS["pim"] = canary.pim
heads.CAPS.add("canary")
heads.STYLES["canary"] = canary.cap
heads.CAPS.add("dishcap")
heads.STYLES["dishcap"] = shift.dish_cap


def plain_shirt(t, c, level):
    """for a head by itself: something light under the chin, so that its shade is right. It is not kept."""
    return wear.shirt(t, c['shirt'])


OUTFITS['plain shirt'] = plain_shirt


def parted(pieces):
    """what an outfit gives: the clothes as one piece, and any long hair that hangs over them (the hair's own mesh takes it)"""
    long_ = [p for p in pieces if 'plait' in p.more]
    for p in long_:
        del p.more['plait']
        p.more['W'] = neck_bones(p.P)
        low = step(1.52, 1.44, p.P[:, 1])[:, None]
        p.more['W'] = p.more['W'] * (1 - low) + bone((2, 1)) * low
    worn = [p for p in pieces if not any(p is q for q in long_)]
    whole = joined(worn)
    whole.fine = np.concatenate([np.full(len(p.P), getattr(p, 'fine', False)) for p in worn])
    whole.apart = np.concatenate([np.full(len(p.P), getattr(p, 'apart', False)) for p in worn])  # (never thinned: a painted border, and what is sewn to it)
    whole.slot = np.concatenate([np.full(len(p.P), getattr(p, 'comes_off', ''), dtype='U8') for p in worn])  # (what a drifter can change: gear.py)
    return whole, long_


def only(worn, slot):
    """the triangles of one slot, with what is known of their points"""
    m = worn.slot == slot
    p = take(worn, m)
    used = np.unique(worn.T[m[worn.T].all(1)])
    p.fine, p.apart = worn.fine[used], worn.apart[used]
    return p


def thinned(worn, n, level, share=1., keep_apart=False):
    """an outfit, or its `share` of one, brought down to what this level may have"""
    if not n.get('wear'):
        return worn
    many = int(n['wear'] * share)
    # small things keep their shape near by: a knot is spoilt long before a coat is
    own = worn.fine if level == 0 else worn.apart
    if not own.any() or (level == 2 and not keep_apart):
        return slim(worn, many, moves=False)
    kept_ = take(worn, own)
    if own.all():
        return kept_
    return joined([slim(take(worn, ~own), many - (len(kept_.T) if level else 0), moves=False), kept_])


def tidy_cloth(p, level=0):
    if level or slivers(p.P, p.T).sum() > .0025 * len(p.T):  # (what was never thinned, a bead or a cord, has slivers of its own from a few metres off)
        p = tidied(p)
    p = sewn(outward(p))
    p.U = np.clip(p.U, -60, 60)
    return p


def open_jaw(d, drop=26.):
    """a jaw that opens far enough to be seen from a talker's distance: the chin sinks `drop` mm, the lower lip rolls out over it,
    and the corners of the mouth come in and down, so that an open mouth is an oval and not a wide slit"""
    P, jaw = d['P'].astype(float), d['m_jaw'].astype(float)
    chin = (np.abs(P[:, 0]) < 14) & (P[:, 1] < -78) & (P[:, 1] > -98) & (P[:, 2] > 0)
    now = -np.median(jaw[chin][:, 1])
    lower = d['m_lowerDown'].astype(float)
    corner = np.exp(-(((np.abs(P[:, 0]) - 25) / 13) ** 2 + ((P[:, 1] + 65) / 13) ** 2)) * (P[:, 2] > -30)
    by = jaw * np.clip(drop / max(now, 1), 1, 2) + lower * .45
    by[:, 0] -= np.sign(P[:, 0]) * corner * 4.5
    by[:, 1] -= corner * 2.0
    print(f'the chin sank {now:.0f} mm, now {-np.median(by[chin][:, 1]):.0f}')
    return by


def shut_lips(d, apart=.3):
    """a head fitted to a painted grin rests with its lips apart: bring them together, and the skin about them along"""
    P, T = d['P'].astype(float), d['T'].astype(int)
    ring = min((r for r in loops(T) if len(r) > 5), key=lambda r: np.linalg.norm(P[r].mean(0) - [0, -64, 22]))
    up, along = head.rim_rows(ring, P)
    line = {}
    for k, m in ((1, up), (0, ~up)):
        o = np.argsort(along[m])
        line[k] = np.stack([np.interp(along, along[m][o], P[ring[m]][o][:, i]) for i in (1, 2)], 1)
    goal = (line[1] + line[0]) / 2 + np.where(up, apart, -apart)[:, None] * [.5, 0]
    by = goal - P[ring][:, 1:]
    far = np.linalg.norm(P[:, None] - P[ring][None], axis=2)
    w = np.exp(-(far / 2.5) ** 2) + 1e-12
    P[:, 1:] += (w[..., None] * by[None]).sum(1) / w.sum(1)[:, None] * np.exp(-(far.min(1) / 7) ** 2)[:, None]
    print(f'the lips stood {np.ptp(np.stack([line[1][:, 0], line[0][:, 0]]), 0).max():.1f} mm apart')
    return P


def eye_shapes(info, k):
    # (they come in metres already: divided by a thousand once more, both lids lay across the middle of the eye, and it was dark)
    return [[(np.array(c) * [k, 1, 1 / k]).tolist() for c in lid] for lid in info['lids']]


def main(person, kind, work, out):
    who = json.load(open(person))
    here = os.path.dirname(os.path.abspath(person))
    d = np.load(f"{work}/{kind}-{who['name']}.npz") if kind != 'F' else None
    planes = kind == 'F'
    if d is not None:
        d = {k: d[k] for k in d.files}
        if who.get('shut'):
            d['P'] = shut_lips(d)
        d['m_jaw'] = open_jaw(d)
    f, info = head.flesh(kind, d)
    size = IRIS / abs(info['eyes'][0][0]) if kind != 'F' else .985
    size *= who.get('head scale', 1.)
    lash = head.lashes(info, planes=planes, **who.get('lashes', {}))
    if who.get('moustache'):
        whisk = hair.moustache(f, info, **who['moustache'])
        lash = joined([lash, whisk])
    skull = hair.Skull(info['P'], info['T'])
    hatted = who.get('hat')
    edge = (lambda P: np.where(np.abs(P[:, 0]) < 200, 52 + 3 * (P[:, 2] + 76) / 110, 52)) if hatted else (lambda P: np.full(len(P), 1e3))
    style = dict(who.get('hair', {})) if not planes else {}
    gear = who.get('headgear')  # (what is worn on a head and has no brim)
    bares = bool(hatted) or gear in heads.CAPS  # (there is a hat, and it comes off)
    if gear in heads.CAPS:
        edge = lambda P: heads.cap_edge(P) + 2
    if gear == 'headscarf':
        style['band'] = lambda az: (float(heads.scarf_height(az)), 17.)
    if gear == 'sweatcloth':
        style['band'] = lambda az: (float(heads.scarf_height(az)), 9.5)
    locks = getattr(hair, style.pop('cut', 'tied_back'))(skull, edge, planes=planes, **style)
    if who.get('full beard'):
        k = who['full beard']
        locks = joined([locks, beards.locks(f, info, **{**k, 'grey': (.43 * k.get('grey', 0) + .02, .9 * k.get('grey', 0) + .08)})])
    if who.get('coronet'):
        locks = joined([locks, quest.coronet(skull)])
    if who.get('goatee'):
        locks = joined([locks, quest.goatee(f, info)])
    if who.get('whiskers'):
        locks = joined([locks, heroes.beard(f, info)])
    if bares:
        locks = hair.pressed(locks, skull, edge)
    if style.get('shell'):
        f = joined([f, hair.pressed(hair.shell(f), skull, edge) if bares else hair.shell(f)])
    felt = []
    if hatted:
        for fine in (1., .5, .25):
            felt.append([made(q['P'], q['T'], q['N'], q['U'], q['c'], q['weave'], q['rough'], bone((HAT, 1)), metal=q.get('metal', 0.)) for q in wear.hat(hexa(int(who['colours']['hat'], 16)), hexa(int(who['colours']['band'], 16)), hatted, fine)
                         + (jim.plume(hexa(int(who['plume'], 16)), hexa(int(who['colours']['brass'], 16)), fine) if who.get('plume') else [])])
    if who.get('cord'):
        for q, fine in zip(felt[:2], (1., .5)):  # (far off it is less than a pixel)
            q += [made(p['P'], p['T'], p['N'], p['U'], p['c'], p['weave'], p['rough'], np.where(p['on hat'][:, None], bone((HAT, 1)), bone((4, 1)))) for p in heads.hat_cord(skull, hexa(int(who['cord'], 16)), fine)]
    if gear or who.get('spectacles'):
        for level, fine in enumerate((1., .5, .25)):
            worn, cap = [], heads.STYLES[gear](skull, hexa(int(who['colours']['hat'], 16)), hexa(int(who['colours']['band'], 16)), fine) if gear else []
            if who.get('spectacles') and fine > .25:  # (a wire that thin is less than a pixel, far off)
                worn = heads.spectacles(info, hexa(int(who['spectacles'], 16)), fine, crack=not hatted and not who.get('head only'))
            # Spectacles stay on the head when the hat comes off. Append to this
            # distance's pieces, even if a brim already supplied all three levels.
            if len(felt) <= level:
                felt.append([])
            felt[level].extend(made(q['P'], q['T'], q['N'], q['U'], q['c'], q['weave'], q['rough'], bone((b_, 1)), metal=q['metal']) for b_, qs in ((HAT if gear in heads.CAPS else 4, cap), (4, worn)) for q in qs)
    # --- how open to the sky each place about the head is
    neck = Piece(f.P * size / 1000 + EYES, f.T, f.N)
    neck = take(neck, (neck.P[:, 1] < 1.60) & (np.hypot(neck.P[:, 0], neck.P[:, 2] + .01) < .085))
    t_near = Tailor(*body(f"{work}/mhr/a/lod2.npz", f"{work}/mhr/a/rig.npz", {int(k): v for k, v in who['shape'].items()})[:3])
    t_near.neck = neck
    t_near.neck_drum = wear.Drum(neck.P, neck.T, cz=-.01, low=1.45, high=1.62, H=60).ease(3)
    cloth, long_hair = parted(outfit(t_near, who, 0))
    solid = [(f.P, f.T), (locks.P, locks.T)] + [(q.P, q.T) for q in (felt[0] if felt else [])] + [((cloth.P - EYES) * 1000 / size, cloth.T[(cloth.P[cloth.T][..., 1] > 1.3).all(1)])]
    sky = Solid(solid, cell=2.6, room=170)
    n_felt = len(felt[0]) if felt else 0
    bare_ = Solid(solid[:2] + solid[2 + n_felt:], cell=2.6, room=170) if bares else None  # (a hat that comes off leaves no dark behind it)

    def open_(P, N, **k):
        a = sky.open(P, N, **k)
        return a if bare_ is None else np.where(P[:, 1] > edge(P) - 5, bare_.open(P, N, **k), a)
    f.more['part'][:, 1] = open_(f.P, f.N) ** .8
    ear = (np.abs(f.P[:, 0]) > 55) & (np.hypot((f.P[:, 2] + 65) / 28, (f.P[:, 1] + 27) / 36) < 1)   # (its hollows are finer than that light sees)
    about = np.hypot((f.P[:, 2] + 65) / 40, (f.P[:, 1] + 27) / 48) < 1
    lug = Solid([(f.P, f.T[about[f.T].all(1)])], cell=1.1, room=26)
    f.more['part'][ear, 1] = np.minimum(f.more['part'][ear, 1], .15 + .85 * lug.open(f.P[ear], f.N[ear]) ** 1.3)
    f.more['part'][:, 2] = np.maximum(f.more['part'][:, 2] * .3, .9 * step(66, 72, np.abs(f.P[:, 0])) * (np.abs(f.P[:, 1] + 20) < 45) * (np.abs(f.P[:, 2] + 76) < 40) + .5 * np.exp(-((np.linalg.norm(f.P - [0, -36, 38], axis=1)) / 14) ** 2)) * (f.more['part'][:, 0] < .5 / 255)
    hn = locks.N / np.linalg.norm(locks.N, axis=1, keepdims=True)
    locks.more['lock'][:, 2] = open_(locks.P, hn, off=2.6) ** .7 * step(-1, 9, skull_height(skull, locks.P)) ** .35
    if who.get('full beard'):  # (the smooth skull that light is measured from stands out over a jaw: before the ear a beard came out black)
        low = step(8, -8, locks.P[:, 1]) * step(-80, -72, locks.P[:, 2])
        locks.more['lock'][:, 2] = np.maximum(locks.more['lock'][:, 2], .62 * low)
    if bares:
        hat_ = joined([Piece(q.P, q.T) for q in (felt[0][2:5] if hatted else felt[0])])
        hairline = lambda P: edge(P) + who.get('recede', 0.) * step(-48, -4, P[:, 2])
        locks = hair.inside(joined([locks, hair.crown(skull, hairline, style.get('seed', 5), style.get('grey', 1.), who.get('white', 0.))]), skull, hat_.P, hat_.T)
    for q in sum(felt, []):
        q.more['color'][:, 3] = sky.open(q.P, q.N, off=2.)
        place(q, size)
    for q in (f, lash, locks):
        place(q, size)
        q.more['W'] = neck_bones(q.P)
    if who.get('throat'):  # an open collar: the foot of the neck is as light as the chest it runs on into
        foot = step(1.575, 1.515, f.P[:, 1]) * step(-.01, .03, f.P[:, 2])
        f.more['part'][:, 1] = np.maximum(f.more['part'][:, 1], .85 * foot)
        # and it runs down onto that chest without a step
        chest = wear.Drum(t_near.P, t_near.T[t_near.trunk[t_near.T].all(1)], cz=-.01, low=1.45, high=1.62)
        a, r = np.arctan2(f.P[:, 0], f.P[:, 2] + .01), np.hypot(f.P[:, 0], f.P[:, 2] + .01)
        down = step(1.548, 1.500, f.P[:, 1]) * step(-.02, .02, f.P[:, 2])
        k = 1 + down * ((chest.rad(a, f.P[:, 1]) + .0006) / r.clip(1e-3) - 1)
        f.P[:, 0], f.P[:, 2] = f.P[:, 0] * k, (f.P[:, 2] + .01) * k - .01
    lash.more['W'] = np.tile(bone((4, 1)), (len(lash.P), 1))
    ids = np.round(f.more['part'][:, 0] * 255)
    f.more['W'][ids > .5] = bone((4, 1))
    # the head's own shoulders end under the collar
    f = keep_above(f, lambda P: np.minimum(P[:, 1] - 1.49, np.interp(P[:, 1], [1.5, 1.555, 1.58, 1.60], [.074, .074, .088, 1.]) - np.hypot(P[:, 0], P[:, 2] + .01)))
    file, pieces = File(), {}
    gear_file, gear_pieces = File(), {}
    levels, alone = who['levels'], who.get('head only')  # (alone: a head that goes on a body of the wardrobe, in one level, called mid)
    skin_at = [.5 + .42, .93]
    for level, lod in enumerate(('lod2', 'lod3', 'lod4')[:1 if alone else 3]):
        P, T, W, G = body(f"{work}/mhr/a/{lod}.npz", f"{work}/mhr/a/rig.npz", {int(k): v for k, v in who['shape'].items()})
        t = t_near if level == 0 else Tailor(P, T, W)
        t.neck, t.neck_drum = neck, t_near.neck_drum
        worn, plait = (cloth, long_hair) if level == 0 else parted(outfit(t, who, level))
        # hands and forearms are the body's own
        if who.get('playerHands'):  # all three players close the same fingers on the same grips
            shape = json.load(open(os.path.join(here, 'drifter.json')))['shape']
            P, T, W, G = body(f"{work}/mhr/a/{lod}.npz", f"{work}/mhr/a/rig.npz", shape)
        bare = Piece(P, T, normals(P, T), W=W, grip=G, part=head.part(0, len(P)))
        arm = W[:, [6, 7, 9, 10]].sum(1)
        # (and, in an open collar, the foot of the throat)
        throat = (np.hypot(P[:, 0], P[:, 2] + .01) < .12) & (P[:, 1] > who.get('throat', 9)) & (P[:, 1] < 1.56) & (P[:, 2] > -.01)
        bare = take(bare, throat | ((W[:, 5:11].sum(1) > .3) & (P[:, 1] < who.get('bare', 1.29)) & (np.abs(P[:, 0]) > .12)))
        bare.U = arm_uv(bare.P, who.get('gloves'), who.get('gloved', 'LR'), who.get('glove top', GLOVE))
        if who.get('gloves'):
            bare.more['part'][bare.U[:, 0] < .12, 2] = 0  # (no blood shows through leather)
        # closing a hand is one more move
        if level < 2:
            for side, k in ((1, 'gripL'), (-1, 'gripR')):
                bare.moves[k] = bare.more['grip'] * (bare.P[:, :1] * side > 0)
        del bare.more['grip']
        s2 = Solid([(P, T), (worn.P, worn.T)], cell=.011, room=.7)
        bare.more['part'][:, 1] = np.maximum(.55, s2.open(bare.P, bare.N) ** .6)  # (the creases of an open hand are not black when it shuts)
        bare.more['part'][bare.P[:, 1] > 1.45, 1] = .85  # (as the neck above it)
        bare.more['part'][:, 2] = .25
        worn.more['color'][:, 3] = np.maximum(.42, s2.open(worn.P, worn.N, off=1.5) ** .8)  # (never black: a point under a collar would draw its dark out into the open)
        name = 'mid' if alone else ('near', 'mid', 'far')[level]
        n = levels[level]
        if level == 0:
            flesh = f if planes else f
            strands = joined([locks, lash] + plait)
        else:
            flesh = slim(f, n['flesh'], moves=level == 1)
            strands = joined([thin_out(locks, n['hair'], level), lash]) if level == 1 else thin_out(locks, n['hair'], level)
            strands = joined([strands] + plait) if plait else strands
        if alone:
            f_ = slim(f, n['flesh'])
            f_.moves = {k: v for k, v in f_.moves.items() if k in BRIEF}
            # the throat and the root of the neck, down into whatever collar the body wears: without it a lens at a metre sees in
            r = np.hypot(P[:, 0], P[:, 2] + .01)
            yoke = take(Piece(P, T, normals(P, T), W=W, part=head.part(0, len(P))), (r < .118) & (P[:, 1] > 1.462) & (P[:, 1] < 1.565) & (W[:, 5:11].sum(1) < .3))
            low = np.nonzero((f.P[:, 1] < 1.56) & (np.round(f.more['part'][:, 0] * 255) == 0))[0]
            yoke.U = f.U[low[cKDTree(f.P[low]).query(yoke.P * [1, 0, 1] + [0, 1.525, 0])[1]]]
            yoke.more['part'][:, 1], yoke.more['part'][:, 2] = .8, .25
            yoke.P = yoke.P - yoke.N * (.0015 + .010 * step(1.515, 1.475, yoke.P[:, 1]) + .014 * step(.058, .085, np.hypot(yoke.P[:, 0], yoke.P[:, 2] + .01)))[:, None]   # (under the thinnest blouse too)
            f_ = joined([f_, slim(yoke, 420, moves=False)])
            strands = joined([thin_out(locks, n['hair'], 0), lash])
            pieces['mid.flesh'] = write(file, f_, 'flesh', small=2e-4)
            pieces['mid.hair'] = write(file, strands, 'hair', small=2e-4)
            if felt:
                cap_ = tidy_cloth(slim(joined(felt[0]), n['wear'], moves=False), 0)
                pieces['mid.wear'] = write(file, cap_, 'wear')
            print(kind, 'a head alone', {k: p['tris'] for k, p in pieces.items()})
            continue
        if who.get('changes'):  # what comes off is a piece of its own: the game joins them again, so it costs no draw
            all_ = len(worn.T)
            shed = {k: only(worn, k) for k in dict.fromkeys(worn.slot)}
            shed = {k: thinned(p, n, level, len(p.T) / all_, keep_apart=True) for k, p in shed.items()}
            shed['hat'] = joined(felt[level])
            shed = {k: tidy_cloth(p, level) for k, p in shed.items()}
            full = shed.pop('')
            more_ = sum(len(p.T) for p in shed.values())
        else:
            worn = thinned(worn, n, level)
            full, shed, more_ = tidy_cloth(joined([worn] + felt[level]) if felt else worn, level), {}, 0
        flesh = joined([flesh, slim(bare, n['hands'], moves=level < 2)])
        print(kind, name, dict(flesh=len(flesh.T), hair=len(strands.T), wear=len(full.T) + more_), 'whole', len(flesh.T) + len(strands.T) + len(full.T) + more_, {k: len(p.T) for k, p in shed.items()} or '')
        for k, p in shed.items():
            pieces[f"{name}.{'wear' if level < 2 else 'all'}.{k}"] = write(file, p, 'wear')
        if who.get('changes'):
            head_ = [(f.P, f.T)]
            for k, p in wardrobe.cut(t, level, skull, lambda q: place(q, size), who['colours'], [(P, T)] + head_):
                gear_pieces[f'{name}.{k}'] = write(gear_file, p, 'wear')
        if level < 2:
            if level:
                flesh.moves = {k: v for k, v in flesh.moves.items() if k in AFAR}
            pieces[f'{name}.flesh'] = write(file, flesh, 'flesh', small=2e-4 if level else 5e-5)
            pieces[f'{name}.hair'] = write(file, strands, 'hair')
            pieces[f'{name}.wear'] = write(file, full, 'wear')
        else:
            pieces['far.all'] = write(file, one_draw(flesh, strands, full, who, f"{work}/out/{kind}-{who['name']}-color.png" if not planes else None), 'far', moves=False)
    b = wear.hat_brim(hatted) if hatted else None
    e = info['eyes'] * size / 1000 + EYES
    j = 1.61
    meta = dict(name=who['name'], eyes=e.tolist(), radius=float(info['radius'] * size / 1000), lids=eye_shapes(info, size), mouth=(info['seam'] * size / 1000 + EYES).tolist(), pieces=pieces, planes=planes,
                look=who['look'], rest=who['rest'], voice=who.get('voice'), parts=who.get('parts', {}), **({'alone': True} if alone else {}))
    if b:
        k = size / 1000
        meta['brim'] = dict(y=EYES[1] + b['y'] * k - j, z=EYES[2] + b['z'] * k, rx=b['rx'] * k, rz=b['rz'] * k, dip=0)
    if 'print' in who['colours']:
        meta['print'] = [round(float(v), 4) for v in hexa(int(who['colours']['print'], 16))]
    if 'braid' in who['colours']:
        meta['braid'] = [round(float(v), 4) for v in hexa(int(who['colours']['braid'], 16))]
    if bares:  # where the hat's bone sits: the middle of its band
        at = np.array([0, EYES[1] + (b['y'] + 8) * k, EYES[2] + b['z'] * k]) if hatted else felt[0][1].P.mean(0) * [0, 1, 1]
        meta['hat'] = [round(float(v), 4) for v in at]
    os.makedirs(out, exist_ok=True)
    name = f"{who['name']}-{kind.lower()}"
    h = json.dumps(meta, separators=(',', ':')).encode()
    h += b' ' * (-(len(h) + 4) % 4)
    with open(f'{work}/out/{name}.bin', 'wb') as o:  # (squeeze.mjs makes what ships of it)
        o.write(struct.pack('<I', len(h)) + h + b''.join(file.data))
    if gear_pieces:
        h = json.dumps(dict(name=f"{who['name']}-gear", gear=True, pieces=gear_pieces), separators=(',', ':')).encode()
        h += b' ' * (-(len(h) + 4) % 4)
        with open(f'{work}/out/{name}-gear.bin', 'wb') as o:
            o.write(struct.pack('<I', len(h)) + h + b''.join(gear_file.data))
        print('gear', {k: v['tris'] for k, v in gear_pieces.items()}, len(gear_pieces), 'pieces')
    if planes:
        color, detail = plane_maps(who)
    else:
        color, detail = (Image.open(f"{work}/out/{kind}-{who['name']}-{x}.png") for x in ('color', 'detail'))
    # everyone at 510 (a sixth of it is whole, as the card's blocks of six ask); the one person in close-up at 1024, in blocks of eight
    for x, im in (('color', color), ('detail', detail)):
        for s in (510, 1024):
            im.convert('RGB').resize((s, s), Image.LANCZOS).save(f'{work}/out/{name}-{x}-{s}.png')
        # The same two distances on cards without ASTC.
        for s, suffix in ((512, ''), (1024, '-close')):
            im.convert('RGB').resize((s, s), Image.LANCZOS).save(f'{out}/{name}-{x}{suffix}.webp', quality=who.get('quality', 88), method=6)
    locks_png = f'{work}/tmp/locks.png' if not alone else ''
    if os.path.exists(locks_png):
        im = Image.open(locks_png)
        im.save(f'{out}/locks.webp', quality=86, method=6)
        im.resize((1020, 1020), Image.LANCZOS).save(f'{work}/out/locks-1020.png')
    print(name, {n: os.path.getsize(f'{out}/{n}') // 1024 for n in sorted(os.listdir(out)) if n.startswith(name)}, 'KB')


def skull_height(skull, P):
    d = P - hair.C
    r = np.linalg.norm(d, axis=1)
    return r - skull(d / r[:, None])


def keep_above(p, f):
    """whole triangles only: the cut lies under the clothes"""
    k = f(p.P) > 0
    t = p.T[k[p.T].all(1)]
    used, t2 = np.unique(t, return_inverse=True)
    q = Piece(p.P[used], t2.reshape(-1, 3), p.N[used], p.U[used], {n: v[used] for n, v in p.moves.items()}, **{n: v[used] for n, v in p.more.items()})
    q.turns = {n: v[used] for n, v in p.turns.items()}
    return q


GLOVE = .955  # the wrist: a gloved hand is leather up to here, and a cuff goes over the join


def arm_uv(P, gloves=None, hands='LR', top=GLOVE):
    """forearms and hands take their skin from the plain strip of the neck at the foot of the head's picture; gloves take
    theirs from the corner of it that paint.py lays out in leather, so a gloved hand closes as a bare one does"""
    s = np.sign(P[:, 0])
    a = np.arctan2(P[:, 0] - s * .215, P[:, 2])
    # (nearly as many pores to a centimetre along the arm as round it, or they draw out into streaks)
    U = np.stack([.5 + .16 * np.sin(a), .955 + .020 * np.sin((P[:, 1] - .8) * 45)], 1)
    if gloves:
        on = (P[:, 1] < top) & np.where(P[:, 0] > 0, 'L' in hands, 'R' in hands)
        U = np.where(on[:, None], np.stack([.036 + .027 * np.sin(a), .964 + .027 * np.sin((P[:, 1] - .8) * 45)], 1), U)   # (all of it lies in the older, larger corner too)
    return U


def thin_out(p, keep, level):
    """fewer, wider locks: every few strips one stays"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(p.P)
    if keep >= len(p.T):
        return p
    e = np.concatenate([p.T[:, :2], p.T[:, 1:]])
    c = connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(n, n)))[1]
    solid = np.array([p.more['lock'][c == k][0, 0] > 7.5 / 255 for k in range(c.max() + 1)])
    body_ = solid[c[p.T[:, 0]]]
    if body_.sum() > keep * .6:  # a solid mass of hair is thinned as a mass, and the locks share what it leaves
        mass = slim(take(p, solid[c]), int(keep * .6), moves=False)
        loose = take(p, ~solid[c])
        return joined([mass, thin_out(loose, keep - len(mass.T), level)])
    share = keep / len(p.T)
    r = np.random.default_rng(3)
    stay = solid | (r.uniform(size=len(solid)) < share * 1.1)
    q = take(p, stay[c])
    # those that stay grow about their own middle line
    e = np.concatenate([q.T[:, :2], q.T[:, 1:]])
    m = len(q.P)
    c2 = connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(m, m)))[1]
    side = np.cross(q.N, q.more['along'])
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    wide = .008 * (min(1.7, share ** -.5) - 1)
    q.P = q.P + side * ((q.U[:, 0] - .5) * 2 * wide)[:, None] * (q.more['lock'][:, :1] < 7.5 / 255)
    del c2
    return q


def one_draw(flesh, strands, full, who, picture):
    """past 14 m a person is one mesh with its colours on its points"""
    def as_wear(p, c, rough, sky, weave='plain'):
        return made(p.P, p.T, p.N, p.U * .06, c, weave, rough, p.more['W']), sky
    ids = np.round(flesh.more['part'][:, 0] * 255).astype(int)
    if picture:
        im = linear(np.asarray(Image.open(picture).resize((256, 256), Image.LANCZOS), np.float32) / 255)
        c = sample(im, flesh.U * 256)
    else:
        c = linear(np.array(plane_color(flesh.U, who)))
    look = {k: np.array(v) for k, v in who['look'].items()}
    c = np.where((ids > 0)[:, None], np.array([[0, 0, 0], [.10, .08, .07], [.10, .08, .07], [.3, .26, .2], [.05, .01, .01]])[ids], c)
    a, sa = as_wear(flesh, c, .6, flesh.more['part'][:, 1])
    a.more['color'][:, 3] = sa
    g = strands.more['lock'][:, 3:]
    b, sb = as_wear(strands, look['hairRoot'] * 1.3 * (1 - g) + look['grey'] * .55 * g, .7, strands.more['lock'][:, 2])
    b.more['color'][:, 3] = sb
    b2 = Piece(b.P, b.T[:, ::-1], -b.N, b.U, **b.more)
    ok = strands.more['lock'][:, 0] > 7.5 / 255
    out = joined([a, b, keep_above(b2, lambda P: 1 - 2. * ok), full])
    return out


# ---------------------------------------------------------------- the picture of the head of planes: a few flat tones, laid by hand

def plane_color(U, who):
    im = plane_maps(who)[0]
    return sample(np.asarray(im, np.float32) / 255, U * 1024)


def plane_maps(who, S=1024):
    """painted like the sketch: one skin tone, warmer on the cheeks, darker under the brow and jaw, the lips and the brows their own shapes"""
    from PIL import ImageDraw, ImageFilter
    from wrap import uv
    k = who['planes']
    C = {n: np.array(v, float) for n, v in base_planes.C.items()}

    def at(n, side=1):
        name = n if n in C else '0' + n
        return uv(C[name] * [side, 1, 1] / 1.04) * S * 4
    im = Image.new('RGB', (S * 4, S * 4), tuple(k['skin']))
    dr = ImageDraw.Draw(im)

    def poly(names, col, sides=(1, -1)):
        for s in sides:
            dr.polygon([tuple(at(n, s)) for n in names.split()], fill=tuple(col))
    poly('fl1 fl2 fl3 fo k2 k5 k4 nj', k['cheek'])
    poly('bi b1 b2 b3 bo fo fu3 fu2 fu1 fi', k['socket'])
    poly('0r ns bi 0b', k['socket'])
    poly('w1 w2 nj nc', k['jaw'])
    poly('w2 s1 nj', k['jaw'])
    poly('nj s1 k4', k['bone'])
    poly('fl1 nj k1 fl2', k['bone'])
    poly('ei el1 el2 el3 eo fo fl3 fl2 fl1 fi', k['socket'])
    poly('k2 k5 k6 k3', k['cheek'])
    poly('k4 c1 k5', k['jaw'])
    poly('0g g1 bi 0b', k['bone'])
    poly('0c c3 f1 0f', k['bone'])
    poly('0f f1 l1 0l', k['jaw'])
    poly('t1 t2 h5 h4 g3', k['cheek'])
    poly('0t nt nb 0m', k['nose'])
    poly('0u nn nt 0t', k['nose'])
    poly('s2 c1 c2 j3 j2 j1 c4 f2', k['jaw'])
    poly('0e e1 e2 j2 j1 d1 0d', k['under'])
    poly('0x x1 x2 x3 a6 e2 e1 0e', k['under'])
    for e in ('ei eu1 eu2 eu3 eo fo fu3 fu2 fu1 fi', ):
        poly(e, k['lid'])
    poly('0p p1 p2 pc q2 q1 0q', k['lip'])
    poly('0v v1 v2 pc l2 l1 0l', k['lower lip'])
    im = im.filter(ImageFilter.GaussianBlur(5))
    dr = ImageDraw.Draw(im)
    for s in (1, -1):  # brows: a solid shape with a square inner end and a long tail
        b = [(8.5, 9.5, 21), (10, 17.5, 21), (22, 21.5, 20.5), (36, 23.0, 18), (48, 19.5, 11), (57, 12, 0), (47, 16.2, 11), (35, 17.8, 18.5), (22, 15.6, 20)]
        dr.polygon([tuple(uv(np.array([x * s, y, z]) / 1.04) * S * 4) for x, y, z in b], fill=tuple(k['brow']))
    a = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255
    r = np.random.default_rng(1)
    from scipy.ndimage import gaussian_filter
    n = gaussian_filter(r.normal(size=(S, S)), 30)
    a = a * (1 + .03 * n / n.std())[..., None]
    detail = np.full((S, S, 3), .5)
    detail[..., 2] = .68
    return Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8)), Image.fromarray((detail * 255).astype(np.uint8))


if __name__ == '__main__':
    main(*sys.argv[1:5])
