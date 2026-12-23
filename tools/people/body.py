"""Meta's MHR body (Apache 2.0) brought into the game's rest pose: arms straight down, the game's joints, the game's bones.

    body(lod.npz, rig.npz, shape) -> P (metres), T, W (points by 27 bones), grip (what closing the hands adds)
"""
import numpy as np

B = dict(hips=0, spine=1, chest=2, neck=3, head=4, armL=5, foreL=6, handL=7, armR=8, foreR=9, handR=10, thighL=11, shinL=12, footL=13, thighR=14, shinR=15, footR=16)
SX, SY, UA, FA = .215, 1.47, .29, .26
AT = {0: (0, .98, 0), 1: (0, 1.09, 0), 2: (0, 1.28, 0), 3: (0, 1.53, 0), 4: (0, 1.61, 0), 5: (SX, SY, 0), 6: (SX, SY - UA, 0), 7: (SX, SY - UA - FA, 0), 8: (-SX, SY, 0),
      9: (-SX, SY - UA, 0), 10: (-SX, SY - UA - FA, 0), 11: (.1, .95, 0), 12: (.1, .5, 0), 13: (.1, .07, 0), 14: (-.1, .95, 0), 15: (-.1, .5, 0), 16: (-.1, .07, 0)}


def bone_of(name):
    s = {'l': 'L', 'r': 'R'}.get(name[0], '')
    n = name[2:]
    if name.startswith('c_'):
        return {'spine0': 0, 'spine1': 1, 'spine2': 1, 'spine3': 2}.get(n, 3 if n.startswith('neck') else 4)
    if n.startswith('clav'):
        return 2
    for a, b in (('uparm', 'arm'), ('lowarm', 'fore'), ('wrist', 'hand'), ('pinky', 'hand'), ('ring', 'hand'), ('middle', 'hand'), ('index', 'hand'), ('thumb', 'hand'),
                 ('upleg', 'thigh'), ('lowleg', 'shin'), ('foot', 'foot'), ('talo', 'foot'), ('sub', 'foot'), ('trans', 'foot'), ('ball', 'foot')):
        if n.startswith(a):
            return B[b + s]
    return 4 if n.startswith('eye') else 0


def turn_to(a, b):
    """the smallest turn from direction a to direction b"""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def about(axis, a):
    x = axis / np.linalg.norm(axis)
    K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def body(lod, rig, shape=None, curl=.32, hand=1.0):
    r, d = np.load(rig), np.load(lod)
    P = d['base_shape'].astype(float)
    for i, v in (shape or {}).items():
        P = P + d['shape_vectors'][int(i)] * v
    P = P / 100
    T = d['faces'].astype(int)
    names = [str(n) for n in r['joint_names']]
    ib = r['inverse_bind_pose'].astype(float)  # move, turn (x y z w), scale: from the body to the joint
    (x, y, z, w), s = ib[:, 3:7].T, ib[:, 7]
    R = np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
                  2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)
    J = -np.einsum('nji,nj->ni', R, ib[:, :3]) / s[:, None] / 100
    at = {n: J[i] for i, n in enumerate(names)}
    M = np.zeros((len(P), len(names)))
    np.add.at(M, (np.arange(len(P))[:, None], d['skin_indices']), d['skin_weights'].astype(float))
    M /= M.sum(1, keepdims=True)

    def closed(amount, thumb):
        """fingers bent on MHR's own joints"""
        out = P.copy()
        for side in 'lr':
            down = at[f'{side}_middle1'] - at[f'{side}_wrist']
            palm = np.cross(at[f'{side}_index1'] - at[f'{side}_pinky1'], down)
            if palm @ (at[f'{side}_thumb2'] - at[f'{side}_wrist']) < 0:
                palm = -palm
            palm /= np.linalg.norm(palm)
            for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
                R0, t0 = np.eye(3), np.zeros(3)
                for k in (1, 2, 3):
                    n = f'{side}_{f}{k}'
                    j = R0 @ at[n] + t0
                    along = R0 @ (at.get(f'{side}_{f}{k + 1}', at[f'{side}_{f}_null']) - at[n])
                    ax = np.cross(along, palm) if f != 'thumb' else np.cross(along, down / np.linalg.norm(down) + palm * .8)
                    Q = about(ax, (amount[f] if f != 'thumb' else thumb)[k - 1])
                    R0, t0 = Q @ R0, Q @ (t0 - j) + j
                    m = M[:, names.index(n)] + (M[:, names.index(f'{side}_{f}_null')] if k == 3 else 0)
                    out += m[:, None] * (P @ R0.T + t0 - P)
        return out
    rest = closed({f: (curl * c, curl * c * 1.1, curl * c * .7) for f, c in (('index', .75), ('middle', 1.), ('ring', 1.2), ('pinky', 1.3))}, (.1, .16, .16))
    fist = closed({'index': (.75, 1.05, .7), 'middle': (1.35, 1.45, .9), 'ring': (1.4, 1.45, .9), 'pinky': (1.4, 1.45, .9)}, (.25, .5, .55))
    # the big bones, each taken to where the game has it
    W = np.zeros((len(P), 28))
    for i, n in enumerate(names):
        W[:, bone_of(n)] += M[:, i]
    ends = {5: ('l_uparm', 'l_lowarm', 6), 6: ('l_lowarm', 'l_wrist', 7), 7: ('l_wrist', 'l_middle1', None), 8: ('r_uparm', 'r_lowarm', 9), 9: ('r_lowarm', 'r_wrist', 10), 10: ('r_wrist', 'r_middle1', None),
            11: ('l_upleg', 'l_lowleg', 12), 12: ('l_lowleg', 'l_foot', 13), 14: ('r_upleg', 'r_lowleg', 15), 15: ('r_lowleg', 'r_foot', 16)}
    hip, neck, head = (at['l_upleg'] + at['r_upleg']) / 2, at['c_neck'], at['c_head']

    def go(p, b):
        if b in ends:
            a, e, nxt = ends[b]
            v = at[e] - at[a]
            goal = np.array(AT[nxt]) - AT[b] if nxt is not None else np.array([0, -1., 0])
            k = np.linalg.norm(goal) / np.linalg.norm(v) if nxt is not None else hand
            Q = turn_to(v, goal)
            u = (p - at[a]) @ Q.T
            if b in (6, 7, 9, 10):  # the thumb points forward, so that the palm looks at the thigh
                side = 'l' if b < 8 else 'r'
                th = Q @ (at[f'{side}_index1'] - at[f'{side}_pinky1'])
                u = u @ about(np.array([0, 1., 0]), -np.arctan2(th[0], th[2]) * (.5 if b in (6, 9) else 1.)).T
            return u * ([1, k, 1] if nxt is not None else [k, k, k]) + AT[b]
        if b in (13, 16):
            a = at['l_foot' if b == 13 else 'r_foot']
            v = at['l_ball' if b == 13 else 'r_ball'] - a
            Q = about(np.array([0, 1., 0]), -np.arctan2(v[0], v[2]) + (.12 if b == 13 else -.12))
            return (p - a) @ Q.T + AT[b]
        # the trunk: height by height
        yy = np.interp(p[:, 1], [hip[1] - .1, hip[1], at['l_uparm'][1], neck[1], head[1], head[1] + .2], [.85, .95, 1.47, 1.53, 1.61, 1.81])
        wide = np.interp(p[:, 1], [hip[1], at['l_uparm'][1]], [.1 / abs(at['l_upleg'][0]), 1])
        return np.stack([p[:, 0] * np.clip(wide, .9, 1.15), yy, p[:, 2] - np.interp(p[:, 1], [hip[1], neck[1], head[1]], [hip[2], neck[2], head[2]])], 1)

    def posed(p):
        out = np.zeros_like(p)
        for b in range(17):
            m = W[:, b] > 0
            if m.any():
                out[m] += W[m, b][:, None] * go(p[m], b)
        return out
    A = posed(rest)
    return A, T, W, posed(fist) - A
