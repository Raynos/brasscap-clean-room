// The revolver draw, keyed by hand: way A of docs/v3/art/draw-test (its keys, unchanged), on a person of V3. The gun rides
// at the hip and is handed over to the fist that closes on it, so there is one gun and it never jumps.
// Pose it after HumanAnim.update. Times are frames at 60 a second: 33 on the target, 45 the way back begins, 71 seated, 88 at rest.
import { MathUtils, Quaternion, Vector3 } from 'three';
import type { Humanoid } from '../humanoid';
import { solveLimb } from '../rig';
import { B } from '../skeleton';
import { buildWeapon } from '../weapons';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const Q = () => new Quaternion();
const pitch = (a: number) => Q().setFromAxisAngle(V(1), a);
const ease = MathUtils.smoothstep;
const mix = MathUtils.lerp;

// Shape-preserving cubic interpolation. A change of direction gets a zero tangent.
function sample(rows: number[][], f: number) {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1]![0]! < f) i++;
  const a = rows[i]!;
  const b = rows[i + 1]!;
  const d = b[0]! - a[0]!;
  const u = MathUtils.clamp((f - a[0]!) / d, 0, 1);
  return a.map((x, j) => {
    const slope = (k: number) => (rows[k + 1]![j]! - rows[k]![j]!) / (rows[k + 1]![0]! - rows[k]![0]!);
    const tangent = (k: number) => {
      if (k === 0 || k === rows.length - 1) return 0;
      const l = slope(k - 1);
      const r = slope(k);
      return l * r > 0 ? (2 * l * r) / (l + r) : 0;
    };
    return mix(x, b[j]!, u * u * (3 - 2 * u)) + d * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1));
  });
}

// Frame, hip height, forward travel, hip yaw, trunk pitch, shoulder yaw,
// shoulder roll, gaze pitch and off-arm counter-swing.
const body = [
  [0, 0.943, 0, 0, 0.015, 0, 0, 0, 0],
  [4, 0.927, -0.024, -0.085, 0.072, -0.19, 0.052, 0.021, 0.11],
  [8, 0.914, -0.014, -0.083, 0.096, -0.24, 0.064, 0.052, 0.23],
  [15, 0.938, 0.013, -0.04, 0.045, -0.1, -0.108, -0.03, 0.56],
  [21, 0.903, 0.058, 0.055, 0.126, 0.123, -0.06, -0.008, 0.87],
  [28, 0.868, 0.11, 0.13, 0.222, 0.245, 0.018, 0.045, 1],
  [33, 0.88, 0.093, 0.108, 0.202, 0.205, 0.006, 0.025, 0.92],
];
// Once clear, target the weapon socket relative to the shoulder. Angles
// turn the muzzle through low ready and just above the sight line.
const swing = [
  [15, -0.102, -0.226, 0.012, 1.54],
  [18, -0.138, -0.196, 0.141, 1.01],
  [21, -0.11, -0.144, 0.324, 0.41],
  [25, -0.02, 0.005, 0.526, 0.055],
  [28, 0.041, 0.096, 0.603, -0.073],
  [33, 0.049, 0.068, 0.591, 0],
];
const back = [
  [45, 33],
  [52, 23],
  [59, 16],
  [62, 14],
  [71, 8],
  [76, 6],
  [88, 0],
];

/** frames */
export const DRAW = { grab: 8, clear: 15, aimed: 33, back: 45, seated: 71, end: 88 };

/** the parts of a person the draw moves: any Humanoid, with a fist that can be closed (0 open, 1 shut) */
export interface Drawer extends Pick<Humanoid, 'root' | 'rig' | 'sockets'> { fist?(shut: number): void }

export class Draw {
  readonly gun = buildWeapon('revolvers');

  constructor(private who: Drawer) {
    who.sockets.hip.add(this.gun.mesh);
  }

  /** the whole body at a moment of the draw; past the end it is at rest again */
  pose(seconds: number): void {
    const { root, rig, sockets: { hip, handR } } = this.who;
    const b = rig.bones;
    const time = Math.min(DRAW.end, seconds * 60);
    const f = time <= DRAW.back ? Math.min(DRAW.aimed, time) : sample(back, time)[1]!;
    const [, height, advance, twist, lean, yaw, roll, gaze, counter] = sample(body, f) as [number, number, number, number, number, number, number, number, number];
    // (breathing stops while a hand goes to a gun)
    for (const arm of [B.armL, B.armR]) b[arm]!.position.copy(rig.rest[arm]!);
    b[B.hips]!.position.set(0.032 * counter, height, advance);
    b[B.hips]!.rotation.set(0, twist, 0);
    b[B.spine]!.rotation.set(0.45 * lean, 0.4 * yaw, 0);
    b[B.chest]!.rotation.set(0.55 * lean, 0.6 * yaw, roll);
    b[B.neck]!.rotation.set(0, 0, 0);
    b[B.head]!.rotation.set(gaze - lean, -twist - yaw, -roll);
    b[B.armL]!.rotation.set(0.13 + 0.55 * counter, 0, 0.19 + 0.25 * counter);
    b[B.foreL]!.rotation.set(-0.33 - 0.67 * counter, 0, 0);
    b[B.handL]!.rotation.set(0, 0, 0);
    b[B.armR]!.rotation.set(0.29, 0, -0.22);
    b[B.foreR]!.rotation.set(-0.49, 0, 0.04);
    b[B.handR]!.rotation.set(0.12, 0, 0);
    root.updateMatrixWorld(true);
    const world = root.getWorldQuaternion(Q());
    for (const [i, s] of [[B.thighL, 1], [B.thighR, -1]] as const) {
      const ankle = root.localToWorld(V(0.183 * s, 0.07, 0.162 * s));
      solveLimb(b[B.hips]!, b[i]!, b[i + 1]!, b[i + 2]!, ankle, V(0.23 * s, 0, 1), world, 1);
    }
    root.updateMatrixWorld(true);
    const sc = root.scale.x;
    // up out of the pouch along its own line, then across to the sight line
    const grip = hip.localToWorld(V(0, 0, -0.251 * ease(f, DRAW.grab, DRAW.clear)));
    const q = hip.getWorldQuaternion(Q());
    const shoulder = b[B.armR]!.getWorldPosition(V());
    const [, x, y, z, angle] = sample(swing, f) as [number, number, number, number, number];
    const clear = ease(f, DRAW.clear, 19);
    grip.lerp(V(x, y, z).multiplyScalar(sc).applyQuaternion(world).add(shoulder), clear);
    q.slerp(world.clone().multiply(pitch(angle)), clear);
    // the wrist stands where the fist, on that grip, needs it
    const wrist = q.multiply(handR.quaternion.clone().invert());
    grip.sub(handR.position.clone().multiplyScalar(sc).applyQuaternion(wrist));
    const lead = ease(f, DRAW.clear, 25);
    const pole = V(-0.4, mix(-0.1, -0.92, lead), mix(-1, -0.14, lead));
    solveLimb(b[B.chest]!, b[B.armR]!, b[B.foreR]!, b[B.handR]!, grip, pole, wrist, ease(f, 0, 7));
    this.who.fist?.(0.15 + 0.85 * ease(f, 5, DRAW.grab));
    const owner = time >= DRAW.grab && time < DRAW.seated ? handR : hip;
    if (this.gun.mesh.parent !== owner) owner.add(this.gun.mesh);
    root.updateMatrixWorld(true);
  }
}
