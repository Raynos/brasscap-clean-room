"""the mouth of each named person's face map, with the skin's triangles drawn over it: teeth may only lie where there is no
skin. python mouth.py <person> ...  -> tmp/mouths.jpg, one row each. Where they do not, see lips.py"""
import os
import sys

import cv2
import numpy as np

W = os.environ['WORK']
import head
import person

out = []
for name in sys.argv[1:]:
    d = np.load(f'{W}/H-{name}.npz')
    d = {k: d[k] for k in d.files}
    d['m_jaw'] = person.open_jaw(d)
    f, info = head.flesh('H', d)
    pic = cv2.imread(f'{W}/out/{name}-h-color-1024.png')
    pic = cv2.resize(pic, (4096, 4096), interpolation=cv2.INTER_CUBIC)
    skin = f.more['part'][:, 0] == 0
    near = skin & (np.abs(f.P[:, 0]) < 40) & (np.abs(f.P[:, 1] - info['seam'][1]) < 26) & (f.P[:, 2] > -10)
    uv = f.U[:, :2] * 4096
    T = f.T[near[f.T].all(1)]
    lo, hi = uv[near].min(0) - 20, uv[near].max(0) + 20
    raw = pic.copy()
    for t in T:
        cv2.polylines(pic, [np.round(uv[t]).astype(int)], True, (0, 255, 0), 1, cv2.LINE_AA)
    a, b = np.clip(lo, 0, 4095).astype(int), np.clip(hi, 0, 4095).astype(int)
    pair = np.hstack([raw[a[1]:b[1], a[0]:b[0]], pic[a[1]:b[1], a[0]:b[0]]])
    out.append(cv2.resize(pair, (1500, 460)))
    print(f'{name}: a point (x, y) of its row (left half) is {(b[0] - a[0]) / 750:.3f} * |x - 375| from the middle and {a[1]} + {(b[1] - a[1]) / 460:.3f} * y down, in 4096ths')
cv2.imwrite(f'{W}/tmp/mouths.jpg', np.vstack(out))
print(f'{W}/tmp/mouths.jpg')
