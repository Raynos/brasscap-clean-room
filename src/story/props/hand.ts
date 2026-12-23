// A hand to be looked at. The bodies' own hands are made to hold a gun at
// three metres; a scene that turns on a hand (a cord, a lever, a line in a
// book) needs knuckles, nails and a wrist. Sculpted once for each owner
// (sdf.ts), then bent at sixteen joints like any other body.
//
// It lies as the bodies' right hand does: the wrist at the origin, the arm up
// +y, the fingers down -y, the thumb to +z, the palm to +x. `left` mirrors it.
import * as THREE from 'three';
import { disposeTree } from '../../render/dispose';
import { castsDynamic } from '../../render/shadows';
import { rgb } from '../../chars/build';
import { cloth, flesh, hide } from './stuff';
import { carve, egg, net, rod, smin, type V3 } from './sdf';

export interface HandLook {
  skin: number;
  /** A glove of this colour instead of skin. */
  glove?: number;
  /** Broad (1.15) or slight (0.9). */
  size?: number;
  left?: boolean;
  /** A sleeve from this far up the arm, metres, and to there (0.4); rolled if `rolled`. */
  sleeve?: { col: number; from: number; to?: number; rolled?: boolean; r?: number };
  /** Old hands: deeper creases, thinner flesh. */
  worn?: number;
  /** Triangles about 1/cell²: 0.0026 for a hand that fills the picture. */
  cell?: number;
}

/** How each finger is bent (radians: knuckle, middle, tip, and splay), fore to little; and the thumb: which way its root points, and the bend of its two joints. */
export interface HandPose {
  f: readonly [number, number, number, number][];
  t: readonly [number, number, number, number, number];
}
export const POSES = {
  /** Hanging. */
  easy: { f: [[0.35, 0.45, 0.25, 0.05], [0.42, 0.5, 0.3, 0], [0.48, 0.55, 0.3, -0.04], [0.52, 0.6, 0.3, -0.1]], t: [0.3, -0.75, 0.6, 0.25, 0.2] },
  open: { f: [[0.1, 0.25, 0.15, 0.1], [0.12, 0.25, 0.15, 0.02], [0.16, 0.3, 0.15, -0.06], [0.2, 0.35, 0.15, -0.16]], t: [0.35, -0.55, 0.75, 0.05, 0.05] },
  /** Round a rope or a rod about 3 cm through. */
  fist: { f: [[1.0, 1.5, 0.75, 0], [1.05, 1.55, 0.8, 0], [1.1, 1.55, 0.8, 0], [1.15, 1.5, 0.8, 0]], t: [0.62, -0.72, 0.3, 0.6, 0.75] },
  /** Flat to a wall. */
  flat: { f: [[-0.08, 0.06, 0.03, 0.12], [-0.06, 0.05, 0.03, 0.03], [-0.04, 0.06, 0.03, -0.07], [0, 0.08, 0.04, -0.2]], t: [0.08, -0.62, 0.78, 0.02, 0.02] },
  /** The forefinger out along a line of writing. */
  point: { f: [[0.22, 0.28, 0.16, 0], [1.05, 1.35, 0.7, 0], [1.15, 1.45, 0.75, 0], [1.2, 1.45, 0.75, 0]], t: [0.62, -0.7, 0.4, 0.5, 0.45] },
  /** Something small and flat held between thumb and forefinger (a coin, a card, a tag). */
  pinch: { f: [[0.75, 0.85, 0.35, 0], [0.85, 0.95, 0.4, 0], [1.0, 1.15, 0.5, -0.03], [1.1, 1.2, 0.5, -0.06]], t: [0.62, -0.75, 0.36, 0.2, 0.1] },
} as const satisfies Record<string, HandPose>;
export type PoseName = keyof typeof POSES;

interface Joint {
  name: string;
  parent: number;
  /** In the hand's own space at rest, straight. */
  at: V3;
  end: V3;
  r0: number;
  r1: number;
}

const FINGERS = [
  { z: 0.0315, y: -0.0915, x: 0.001, len: [0.043, 0.0255, 0.021], r: [0.0104, 0.0092, 0.0084, 0.0072] },
  { z: 0.0105, y: -0.0965, x: -0.002, len: [0.047, 0.029, 0.022], r: [0.0107, 0.0094, 0.0086, 0.0074] },
  { z: -0.0105, y: -0.0925, x: -0.001, len: [0.043, 0.027, 0.0215], r: [0.0101, 0.0089, 0.0081, 0.007] },
  { z: -0.0305, y: -0.084, x: 0.002, len: [0.034, 0.02, 0.0195], r: [0.0089, 0.0078, 0.0071, 0.0062] },
] as const;
/** The bend the hand is sculpted in, so no joint is ever bent far from it. */
const REST: HandPose = { f: [[0.5, 0.7, 0.4, 0.04], [0.5, 0.7, 0.4, 0], [0.52, 0.7, 0.4, -0.03], [0.55, 0.7, 0.4, -0.08]], t: [0.45, -0.72, 0.52, 0.3, 0.3] };

/** The skeleton: 0 the hand, 1 the arm, then three to a finger, then the thumb's three. */
function joints(): Joint[] {
  const js: Joint[] = [
    { name: 'hand', parent: -1, at: [0, 0, 0], end: [0, -0.08, 0], r0: 0.02, r1: 0.02 },
    { name: 'arm', parent: 0, at: [0, 0, 0], end: [0, 0.3, 0], r0: 0.026, r1: 0.04 },
  ];
  FINGERS.forEach((f, i) => {
    let y = f.y;
    for (let k = 0; k < 3; k++) {
      js.push({ name: `f${i}${k}`, parent: k ? js.length - 1 : 0, at: [f.x, y, f.z], end: [f.x, y - f.len[k]!, f.z], r0: f.r[k]!, r1: f.r[k + 1]! });
      y -= f.len[k]!;
    }
  });
  // the thumb, straight, out of the heel of the hand toward +z and down
  const d = THUMB;
  const p = new THREE.Vector3(0.009, -0.024, 0.021);
  [0.044, 0.034, 0.029].forEach((l, k) => {
    const e = p.clone().addScaledVector(d, l);
    js.push({ name: `t${k}`, parent: k ? js.length - 1 : 0, at: [p.x, p.y, p.z], end: [e.x, e.y, e.z], r0: [0.0145, 0.0112, 0.0102][k]!, r1: [0.0114, 0.0102, 0.0084][k]! });
    p.copy(e);
  });
  return js;
}

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _t = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);
const X = new THREE.Vector3(1, 0, 0);
/** The thumb straight, and its hinge: it bends in over the palm and back across the fingers. */
const THUMB = new THREE.Vector3(0.16, -0.66, 0.73).normalize();
const HINGE = THUMB.clone().cross(new THREE.Vector3(0.8, 0.1, -0.35)).normalize();
const THUMB_BACK = HINGE.clone().cross(THUMB).negate();

/** The turn of each joint for a pose, right hand. */
function turn(js: readonly Joint[], i: number, pose: HandPose, out: THREE.Quaternion): THREE.Quaternion {
  const n = js[i]!.name;
  if (n[0] === 'f') {
    const f = pose.f[Number(n[1])]!;
    const k = Number(n[2]);
    out.setFromAxisAngle(Z, f[k]!);
    if (k === 0) out.premultiply(_q.setFromAxisAngle(X, -f[3]));
    return out;
  }
  if (n[0] === 't') {
    const k = Number(n[1]);
    if (k === 0) return out.setFromUnitVectors(THUMB, _t.set(pose.t[0], pose.t[1], pose.t[2]).normalize());
    return out.setFromAxisAngle(HINGE, pose.t[2 + k]!);
  }
  return out.identity();
}

const cache = new Map<string, { geo: THREE.BufferGeometry; js: Joint[]; bind: THREE.Matrix4[] }>();

/** The sculpted flesh for a look, bound to the joints in the rest bend. */
function sculpt(o: HandLook): { geo: THREE.BufferGeometry; js: Joint[]; bind: THREE.Matrix4[] } {
  const key = JSON.stringify([o.skin, o.glove, o.left, o.worn, o.cell, o.size]);
  const had = cache.get(key);
  if (had) return had;
  const js = joints();
  // where every joint is in the rest bend
  const bind: THREE.Matrix4[] = [];
  js.forEach((j, i) => {
    const p = j.parent < 0 ? new THREE.Vector3() : new THREE.Vector3(...js[j.parent]!.at);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(turn(js, i, REST, new THREE.Quaternion())).setPosition(j.at[0] - p.x, j.at[1] - p.y, j.at[2] - p.z);
    bind.push(j.parent < 0 ? m : m.premultiply(bind[j.parent]!));
  });
  const seg = js.map((j, i) => {
    const a = new THREE.Vector3().setFromMatrixPosition(bind[i]!);
    const b = new THREE.Vector3(j.end[0] - j.at[0], j.end[1] - j.at[1], j.end[2] - j.at[2]).applyMatrix4(bind[i]!);
    return { a: a.toArray() as unknown as V3, b: b.toArray() as unknown as V3, back: (j.name[0] === 't' ? THUMB_BACK.clone() : new THREE.Vector3(-1, 0, 0)).transformDirection(bind[i]!), r0: j.r0, r1: j.r1 };
  });
  const glove = o.glove !== undefined;
  const fat = glove ? 0.0022 : 0;
  const worn = o.worn ?? 0;
  const S = (i: number) => seg[i]!;
  const tip = [4, 7, 10, 13, 16].map((i) => S(i));
  /** One finger or the thumb, first joint `i`. */
  const digit = (x: number, y: number, z: number, i: number) => {
    const [a, b, c] = [S(i), S(i + 1), S(i + 2)];
    let d = rod(x, y, z, a.a, a.b, a.r0 + fat, a.r1 + fat);
    d = smin(d, rod(x, y, z, b.a, b.b, b.r0 + fat, b.r1 + fat), 0.003);
    d = smin(d, rod(x, y, z, c.a, c.b, c.r0 + fat, c.r1 + fat), 0.003);
    // bone at the middle joint: a finger is thicker there than either side
    const k = (s: typeof a, r: number, up: number) => egg(x, y, z, [s.a[0] + s.back.x * up, s.a[1] + s.back.y * up, s.a[2] + s.back.z * up], [r, r, r]);
    d = smin(d, k(b, b.r0 * 1.04 + fat, 0.0012), 0.004);
    if (!glove) {
      d = smin(d, k(c, c.r0 * 1.02, 0.0008), 0.003);
      // the creases inside each bend
      for (const s of [b, c]) {
        const q: V3 = [s.a[0] - s.back.x * (s.r0 + 0.001), s.a[1] - s.back.y * (s.r0 + 0.001), s.a[2] - s.back.z * (s.r0 + 0.001)];
        d = carve(d, rod(x, y, z, [q[0], q[1], q[2] - 0.009], [q[0], q[1], q[2] + 0.009], 0.0016, 0.0016), 0.0042);
      }
    }
    return d;
  };
  const f = (x: number, y: number, z: number): number => {
    // the palm: a slab of flesh, thick at the heel, a hollow in the middle of it, tendons over the back
    let d = smin(rod(x, y, z, [0.0, -0.004, 0.008], [0.0, -0.082, 0.024], 0.0185 + fat, 0.0135 + fat), rod(x, y, z, [0.0, -0.004, -0.008], [0.001, -0.078, -0.024], 0.0185 + fat, 0.0125 + fat), 0.014);
    d = smin(d, rod(x, y, z, [-0.002, -0.02, 0], [-0.0025, -0.088, 0.003], 0.017 + fat, 0.0135 + fat), 0.012);
    // the ball of the thumb, and the heel under the little finger
    d = smin(d, egg(x, y, z, [0.013, -0.04, 0.021], [0.0155, 0.03, 0.0165]), 0.012);
    d = smin(d, egg(x, y, z, [0.0105, -0.045, -0.022], [0.0125, 0.034, 0.013]), 0.012);
    d = carve(d, egg(x, y, z, [0.031, -0.058, 0.001], [0.0155, 0.032, 0.017]), 0.022);
    for (let i = 0; i < 4; i++) {
      const s = S(2 + i * 3);
      // knuckles
      const r = 0.0118 - i * 0.0006 + fat;
      d = smin(d, egg(x, y, z, [s.a[0] - 0.0015, s.a[1] + 0.001, s.a[2]], [r, r * 1.1, r * 0.95]), 0.007);
      if (!glove) d = smin(d, rod(x, y, z, [-0.0135, -0.022, (i - 1.5) * -0.006], [s.a[0] - 0.0098, s.a[1] + 0.006, s.a[2]], 0.0021 + worn * 0.0008, 0.0026 + worn * 0.0008), 0.0075);
    }
    for (let i = 0; i < 4; i++) d = smin(d, digit(x, y, z, 2 + i * 3), 0.0032);
    d = smin(d, digit(x, y, z, 14), 0.007);
    // the web of the thumb
    d = smin(d, rod(x, y, z, [0.004, -0.06, 0.026], [S(14).b[0], S(14).b[1] + 0.004, S(14).b[2] - 0.004], 0.0072 + fat, 0.0066 + fat), 0.013);
    // the wrist and the arm: broad across the hand, narrow through it, and the little knob of bone on the outside
    const ay = Math.max(0, y);
    // (it runs on down into the hand and is lost there)
    const into = 1 - 0.75 * Math.min(1, Math.max(0, -y / 0.055)) ** 1.5;
    const wide = (0.0275 + Math.min(1, ay / 0.2) * 0.013) * into;
    const deep = (0.0198 + Math.min(1, ay / 0.2) * 0.0145) * into;
    const arm = (Math.hypot(x / (deep + fat), z / (wide + fat)) - 1) * (deep + fat);
    d = smin(d, Math.max(arm, y - 0.29, -0.055 - y), 0.016);
    if (!glove) {
      d = smin(d, egg(x, y, z, [-0.013, 0.012, -0.02], [0.0095, 0.012, 0.0085]), 0.008);
      for (const k of [-1, 1]) d = smin(d, rod(x, y, z, [0.017, 0.004, 0.003 * k + 0.002], [0.0225, 0.075, 0.004 * k], 0.0022, 0.003), 0.007);
      // nails: a shallow bed cut into the back of each tip, its rim left standing
      for (const [i, s] of tip.entries()) {
        const L = 0.62;
        const c: V3 = [s.a[0] + (s.b[0] - s.a[0]) * L + s.back.x * s.r1 * 0.98, s.a[1] + (s.b[1] - s.a[1]) * L + s.back.y * s.r1 * 0.98, s.a[2] + (s.b[2] - s.a[2]) * L + s.back.z * s.r1 * 0.98];
        void i;
        const n = nail(x, y, z, s, c);
        d = carve(d, n, 0.0008);
      }
    }
    return d;
  };
  const [cr, cg, cb] = rgb(o.glove ?? o.skin);
  const lum = (cr + cg + cb) / 3;
  const base = net(
    f,
    [-0.05, -0.16, -0.05],
    [0.085, 0.292, 0.105],
    o.cell ?? 0.0026,
    {
      paint(x, y, z, nx, ny, nz, out) {
        // the hollows darker, the bones paler: how far in the surface is a finger's breadth out
        const cave = f(x + nx * 0.006, y + ny * 0.006, z + nz * 0.006) / 0.006;
        const fold = f(x + nx * 0.0022, y + ny * 0.0022, z + nz * 0.0022) / 0.0022;
        let k = 0.5 + 0.5 * Math.min(1, Math.max(0, cave));
        k *= 0.72 + 0.28 * Math.min(1, Math.max(0, fold));
        const n = Math.sin(x * 910 + y * 330) * Math.sin(y * 770 - z * 410) * Math.sin(z * 830 + x * 210);
        k *= 1 + n * 0.05;
        let [r, g, b] = [cr * k, cg * k, cb * k];
        let gloss = glove ? 0.22 : 0.3;
        if (!glove) {
          // the palm and the pads are paler and pinker, the knuckles a shade darker
          const palm = Math.min(1, Math.max(0, nx * 1.4 - 0.15)) * (1 - 0.75 * Math.min(1, Math.max(0, (y + 0.01) / 0.07)));
          const pale = 0.75 * palm * (lum < 0.25 ? 1 : 0.4);
          r += (r * 1.75 + 0.05 - r) * pale;
          g += (g * 1.6 + 0.02 - g) * pale;
          b += (b * 1.6 + 0.02 - b) * pale;
          let nearJ = 1;
          for (let i = 2; i < 14; i++) {
            const s = S(i);
            nearJ = Math.min(nearJ, Math.hypot(x - s.a[0] - s.back.x * s.r0, y - s.a[1] - s.back.y * s.r0, z - s.a[2] - s.back.z * s.r0) / (s.r0 * 0.95));
          }
          const j = Math.max(0, 1 - nearJ) * (0.45 + 0.4 * worn);
          r *= 1 - 0.32 * j;
          g *= 1 - 0.42 * j;
          b *= 1 - 0.42 * j;
          for (const s of tip) {
            const L = 0.62;
            const c: V3 = [s.a[0] + (s.b[0] - s.a[0]) * L + s.back.x * s.r1 * 0.98, s.a[1] + (s.b[1] - s.a[1]) * L + s.back.y * s.r1 * 0.98, s.a[2] + (s.b[2] - s.a[2]) * L + s.back.z * s.r1 * 0.98];
            if (nail(x, y, z, s, c) < 0.0004) {
              r = r * 0.6 + 0.2;
              g = g * 0.6 + 0.12;
              b = b * 0.6 + 0.1;
              gloss = 0.7;
            }
          }
        } else {
          // seams down the fingers' backs and round the wrist, and wear on the pads
          const wear = Math.min(1, Math.max(0, nx)) * 0.35;
          r += (0.42 - r) * wear * 0.25;
          g += (0.3 - g) * wear * 0.25;
          b += (0.2 - b) * wear * 0.25;
          for (let i = 0; i < 3; i++) {
            const z0 = (i - 1) * -0.012;
            if (Math.abs(z - z0 * (0.8 - y * 3)) < 0.0011 && nx < -0.5 && y < -0.02 && y > -0.075) r *= 0.45, (g *= 0.45), (b *= 0.45);
          }
        }
        out[0] = r;
        out[1] = g;
        out[2] = b;
        out[3] = gloss;
      },
      bones(x, y, z, out) {
        let best = 0;
        let bd = 1;
        for (let i = 0; i < seg.length; i++) {
          const s = seg[i]!;
          let q = rod(x, y, z, s.a, s.b, s.r0, s.r1);
          // the hand is broader than one rod
          if (i === 0) q = Math.min(q, slab0(x, y, z));
          if (q < bd) {
            bd = q;
            best = i;
          }
        }
        // shared with the joint above near its own root, and with the one below near its end
        const s = seg[best]!;
        const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]);
        const t = ((x - s.a[0]) * (s.b[0] - s.a[0]) + (y - s.a[1]) * (s.b[1] - s.a[1]) + (z - s.a[2]) * (s.b[2] - s.a[2])) / len;
        const soft = best === 1 ? 0.02 : 0.0075;
        out[0] = best;
        out[2] = 1;
        out[3] = 0;
        out[1] = 0;
        const parent = js[best]!.parent;
        if (parent >= 0 && t < soft) {
          const w = 0.5 * (1 - Math.max(-1, Math.min(1, t / soft)));
          out[1] = parent;
          out[2] = 1 - w;
          out[3] = w;
        } else {
          const kid = js.findIndex((j) => j.parent === best);
          if (best > 1 && kid > 0 && len - t < soft) {
            const w = 0.5 * (1 - Math.max(-1, Math.min(1, (len - t) / soft)));
            out[1] = kid;
            out[2] = 1 - w;
            out[3] = w;
          }
        }
      },
    },
    !!o.left,
  );
  base.userData.kept = true;
  const made = { geo: base, js, bind };
  base.userData.kept = true;
  cache.set(key, made);
  return made;
}
const slab0 = (x: number, y: number, z: number) => Math.max(Math.abs(x) - 0.02, Math.abs(z) - 0.042, y > -0.02 ? y : -0.084 - y) * 0.9;
/** The bed of a nail, over the back of a tip. */
function nail(x: number, y: number, z: number, s: { a: V3; b: V3; back: THREE.Vector3; r1: number }, c: V3): number {
  const dx = x - c[0];
  const dy = y - c[1];
  const dz = z - c[2];
  const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]);
  const ux = (s.b[0] - s.a[0]) / l;
  const uy = (s.b[1] - s.a[1]) / l;
  const uz = (s.b[2] - s.a[2]) / l;
  const along = dx * ux + dy * uy + dz * uz;
  const up = dx * s.back.x + dy * s.back.y + dz * s.back.z;
  const side = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along - up * up));
  return Math.max(Math.hypot(along / 1.15, side) - s.r1 * 0.66, Math.abs(up) - 0.0018);
}

/** A sleeve: cloth round the arm from `from` up, its edge turned back if it is rolled. */
function sleeve(o: NonNullable<HandLook['sleeve']>, left: boolean): THREE.BufferGeometry {
  const [r, g, b] = rgb(o.col);
  const R = o.r ?? 0.047;
  const y0 = o.from;
  const y1 = o.to ?? 0.4;
  const f = (x: number, y: number, z: number): number => {
    const a = Math.atan2(z, x);
    // folds: it hangs, so they run round it and gather underneath
    const w = Math.sin(y * 95 + Math.sin(a * 2 + 1) * 1.6) * 0.0022 + Math.sin(y * 47 - a * 1.7) * 0.0026 + Math.sin(a * 3 + y * 30) * 0.0016;
    const grow = 1 + (y - y0) * 0.9;
    const rad = Math.hypot(x / 0.94, z / 1.06);
    let d = Math.max(rad - R * grow - w, y0 - y, y - y1);
    // hollow, with the thickness of cloth at the mouth
    d = Math.max(d, -(rad - R * grow - w + (y1 > 0.5 ? 0.006 : 0.0035)) * (y < y0 + 0.02 ? 1 : -1));
    if (o.rolled)
      for (const [dy, out, t] of [[0.012, 0.0055, 0.0115], [0.03, 0.0065, 0.011]] as const) {
        const yy = y - y0 - dy - Math.sin(a * 2.3 + dy * 90) * 0.0025;
        d = smin(d, Math.hypot((rad - R - out - w * 0.5) / 0.75, yy) - t, 0.003);
      }
    return d;
  };
  return net(f, [-0.1 - (y1 - 0.4) * 0.07, y0 - 0.012, -0.1 - (y1 - 0.4) * 0.07], [0.1 + (y1 - 0.4) * 0.07, y1, 0.1 + (y1 - 0.4) * 0.07], 0.0042 * (y1 > 0.5 ? 1.12 : 1), {
    paint(x, y, z, nx, ny, nz, out) {
      const cave = Math.min(1, Math.max(0, f(x + nx * 0.008, y + ny * 0.008, z + nz * 0.008) / 0.008));
      const weave = 1 + 0.05 * Math.sin(y * 2600) * Math.sin(Math.atan2(z, x) * 160);
      const k = (0.45 + 0.55 * cave) * weave;
      out[0] = r * k;
      out[1] = g * k;
      out[2] = b * k;
      out[3] = 0.02;
    },
  }, left);
}

export class Hand {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  readonly mesh: THREE.SkinnedMesh;
  private readonly js: Joint[];
  private readonly left: boolean;
  private now: HandPose = POSES.easy;

  constructor(o: HandLook) {
    const { geo, js, bind } = sculpt(o);
    this.js = js;
    this.left = !!o.left;
    const flip = (m: THREE.Matrix4) => (this.left ? MIRROR.clone().multiply(m).multiply(MIRROR) : m.clone());
    js.forEach((j, i) => {
      const b = new THREE.Bone();
      b.name = j.name;
      const p = j.parent < 0 ? ([0, 0, 0] as const) : js[j.parent]!.at;
      b.position.set((j.at[0] - p[0]) * (this.left ? -1 : 1), j.at[1] - p[1], j.at[2] - p[2]);
      if (j.parent >= 0) this.bones[j.parent]!.add(b);
      this.bones.push(b);
      void i;
    });
    const sk = new THREE.Skeleton(this.bones, bind.map((m) => flip(m).invert()));
    const mat = o.glove === undefined ? flesh() : hide();
    this.mesh = new THREE.SkinnedMesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.root.add(this.bones[0]!, this.mesh);
    this.mesh.bind(sk, new THREE.Matrix4());
    if (o.sleeve) {
      const m = new THREE.Mesh(sleeve(o.sleeve, this.left), cloth());
      m.frustumCulled = false;
      this.bones[1]!.add(m);
    }
    this.root.scale.setScalar(o.size ?? 1);
    castsDynamic(this.root);
    this.pose('easy');
  }

  /** Bend the hand: a pose, or part of the way from one to another. */
  pose(a: PoseName | HandPose, b?: PoseName | HandPose, k = 0): this {
    const A: HandPose = typeof a === 'string' ? POSES[a] : a;
    const B: HandPose = b === undefined ? A : typeof b === 'string' ? POSES[b] : b;
    this.now = b === undefined ? A : blend(A, B, k);
    this.js.forEach((_, i) => {
      if (i < 2) return;
      turn(this.js, i, this.now, _q2);
      // (mirrored across x: a turn about y or z goes the other way)
      if (this.left) _q2.set(_q2.x, -_q2.y, -_q2.z, _q2.w);
      this.bones[i]!.quaternion.copy(_q2);
    });
    return this;
  }

  /** Bend the wrist: the arm turns about it, the hand stays where it is put. */
  wrist(bend: number, side = 0, twist = 0): this {
    this.bones[1]!.rotation.set(side, twist, this.left ? -bend : bend);
    return this;
  }

  dispose(): void {
    disposeTree(this.root);
  }
}
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

export function blend(a: HandPose, b: HandPose, k: number): HandPose {
  const l = (x: number, y: number) => x + (y - x) * k;
  return { f: a.f.map((q, i) => q.map((v, j) => l(v, b.f[i]![j]!)) as [number, number, number, number]), t: a.t.map((v, i) => l(v, b.t[i]!)) as [number, number, number, number, number] };
}
