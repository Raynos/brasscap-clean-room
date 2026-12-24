"""See a packed gang in seconds, without the game: python look_gang.py work-folder tin-hand [mid|far] [foe ...]

Writes work-folder/tmp/gang-<name>-<level>.png: each foe from the front, turned, and from behind, in their dyes.
Magenta is the back of a sheet: a hole, or cloth turned inside out.
"""
import json
import struct
import sys

import numpy as np
from PIL import Image

from gang import ROOM, SLOTS
from kit import Piece, joined
from look_town import pic
from mesh import linear, srgb
from person import SPAN


def main(work, name, level='mid', *only):
    raw = open(f'{work}/out/{name}.bin', 'rb').read()
    n = struct.unpack('<I', raw[:4])[0]
    info, data = json.loads(raw[4:4 + n]), raw[4 + n:]

    def run(r):
        t = dict(f32='<f4', i16='<i2', u16='<u2', u32='<u4', i8='i1', u8='u1')[r['kind']]
        a = np.frombuffer(data, t, r['n'] * r['size'], r['at']).reshape(r['n'], r['size']).astype(float)
        return a * r['scale'] if 'scale' in r else a / {'i8': 127, 'u8': 255, 'i16': 32767}[r['kind']] if r.get('norm') else a

    def piece(key):
        p = info['pieces'][key]
        a = p['attributes']
        return Piece(run(a['position'])[:, :3], run(p['index']).astype(int).reshape(-1, 3), run(a['normal'])[:, :3], run(a['uv']) * SPAN['far'], color=run(a['color']), stuff=run(a['stuff']))
    views = []
    for k, foe in {**info['foes'], **info.get('samples', {})}.items():
        if only and k not in only:
            continue
        p = joined([piece(q) for q in (f"{level}.{foe['body']}.{w}" for w in foe['wears']) if q in info['pieces']] + [piece(f'{level}.man.{w}') for w in foe['wears'] if f"{level}.{foe['body']}.{w}" not in info['pieces'] and f'{level}.man.{w}' in info['pieces']])
        slot = np.round(p.more['stuff'][:, 0] * 255).astype(int) // 8
        dye = np.ones((len(SLOTS), 3))
        for i, s in enumerate(SLOTS):
            if s in foe['dyes']:
                c = int(foe['dyes'][s], 16)
                dye[i] = srgb(linear(np.array([c >> 16 & 255, c >> 8 & 255, c & 255]) / 255) * ROOM)
        c = linear(p.more['color'][:, :3] * dye[slot])
        p.more['color'][:, :3] = c * p.more['color'][:, 3:] * 1.5
        views.append(np.concatenate([pic(p, d, 300, 300, 660, (0, 1.0, 0)) for d in (15, 65, 180)], 0))
    out = f'{work}/tmp/gang-{name}-{level}.png'
    Image.fromarray(np.concatenate(views, 1)).save(out)
    print(out)


if __name__ == '__main__':
    main(*sys.argv[1:])
