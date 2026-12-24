// Hands that hang at somebody's side lie on what they wear, not in it. The clips and the scenes put a hand at one place
// for every body; in a wide pair of hips, or a skirt, it was inside, and the forearm ended in a point.
import * as THREE from 'three';
import type { Humanoid } from '../humanoid';
import { solveLimb } from '../rig';
import { B } from '../skeleton';
import { Foe } from './foe';

/** From the knees to the ribs, in bins of this height (metres). */
const LOW = 0.56, STEP = 0.04, BINS = 17;
/** Half a hand's thickness, and air. */
const ROOM = 0.055;
/** From the wrist to the tips of the fingers. */
const LONG = 0.17;
const ARMS = new Set<number>([B.armL, B.foreL, B.handL, B.armR, B.foreR, B.handR]);

/** How far a dressed body reaches at each height: to a side, to the front, to the back. */
type Girth = { side: Float32Array; front: Float32Array; back: Float32Array };
const known = new WeakMap<THREE.BufferGeometry, Girth>();

function girth(g: THREE.BufferGeometry): Girth {
  let of = known.get(g);
  if (of) return of;
  known.set(g, (of = { side: new Float32Array(BINS), front: new Float32Array(BINS), back: new Float32Array(BINS) }));
  const P = g.getAttribute('position'), I = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), T = g.index!;
  const [from, n] = (g.userData.cuts as [number, number][] | undefined)?.[0] ?? [0, T.count];
  const v = new THREE.Vector3(), at: { x: number; y: number; z: number; arm: boolean }[] = [];
  const add = (x: number, y: number, z: number) => {
    const b = Math.floor((y - LOW) / STEP);
    if (b < 0 || b >= BINS) return;
    of!.side[b] = Math.max(of!.side[b]!, Math.abs(x));
    of!.front[b] = Math.max(of!.front[b]!, z);
    of!.back[b] = Math.max(of!.back[b]!, -z);
  };
  for (let i = from; i < from + n; i++) {
    const k = T.getX(i);
    v.fromBufferAttribute(P, k);
    let most = 0, bone = 0;
    for (let j = 0; j < 4; j++) if (W.getComponent(k, j) > most) [most, bone] = [W.getComponent(k, j), I.getComponent(k, j)];
    at.push({ x: v.x, y: v.y, z: v.z, arm: ARMS.has(bone) });
    if (at.length < 3) continue;
    // (a skirt's panels are longer than a bin: along the edges too)
    if (!at.some((p) => p.arm)) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) for (let u = 0; u < 1; u += 0.25) {
      const p = at[a]!, q = at[b]!;
      add(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, p.z + (q.z - p.z) * u);
    }
    at.length = 0;
  }
  return of;
}

const _h = new THREE.Vector3(), _tip = new THREE.Vector3(), _m = new THREE.Matrix4();
const _pole = { L: new THREE.Vector3(0.9, -0.3, -0.7), R: new THREE.Vector3(-0.9, -0.3, -0.7) };

/** Put a hand that hangs inside somebody's hips or skirt beside them. The last word on a pose; nothing is changed of one that is clear. `worn`: what they have on, when it is not what this body was made with. */
export function clearHands(h: Humanoid, worn?: THREE.BufferGeometry): void {
  if (!(h instanceof Foe)) return;
  const g = girth(worn ?? h.mesh.geometry), b = h.rig.bones, hips = b[B.hips]!, rest = h.rig.rest[B.hips]!;
  h.root.updateWorldMatrix(true, true);
  _m.copy(hips.matrixWorld).invert();
  // (moved out, a hand turns with its forearm, and its fingers point in: looked at again)
  for (const side of ['L', 'R', 'L', 'R', 'L', 'R'] as const) {
    const hand = b[side === 'L' ? B.handL : B.handR]!;
    _tip.set(0, -LONG, 0).applyMatrix4(hand.matrixWorld).applyMatrix4(_m).add(rest);
    _h.setFromMatrixPosition(hand.matrixWorld).applyMatrix4(_m).add(rest);
    const top = Math.floor((Math.max(_h.y, _tip.y) - LOW) / STEP), end = Math.floor((Math.min(_h.y, _tip.y) - LOW) / STEP);
    let out = 1;
    for (let k = Math.max(0, end); k <= Math.min(BINS - 1, top); k++) {
      if (!g.side[k]) continue;
      const u = _h.y === _tip.y ? 0 : THREE.MathUtils.clamp((_h.y - (LOW + (k + 0.5) * STEP)) / (_h.y - _tip.y), 0, 1);
      const x = _h.x + (_tip.x - _h.x) * u, z = _h.z + (_tip.z - _h.z) * u;
      const r = Math.hypot(x / (g.side[k]! + ROOM), z / ((z > 0 ? g.front[k]! : g.back[k]!) + ROOM));
      if (r > 0.02) out = Math.max(out, 1 / r);
    }
    if (out <= 1.001) continue;
    _h.x *= out;
    _h.z *= out;
    _h.sub(rest).applyMatrix4(hips.matrixWorld);
    solveLimb(b[B.chest]!, b[side === 'L' ? B.armL : B.armR]!, b[side === 'L' ? B.foreL : B.foreR]!, hand, _h, _pole[side], null, 1);
    hand.updateWorldMatrix(true, true);
  }
}
