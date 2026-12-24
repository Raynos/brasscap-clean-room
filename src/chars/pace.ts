// How often somebody is posed. Those in the picture, or whose shadow may be, are posed as they always were near the
// camera and at a share of the frames further off; those behind the camera eight times a second, and between two poses
// nothing of theirs is touched: `asleep` on their root keeps the walk over the scene and the box about their bones
// (render/places.ts, render/movers.ts) from working out again what has not changed.
import * as THREE from 'three';
import { SUN_DIR } from '../render/atmosphere';

/** Seconds between two poses of somebody nobody can see. */
export const UNSEEN = 0.12;
/** The longest step a pose is given: the springs in it are not for longer ones. */
const LONGEST = 0.17;

const frustum = new THREE.Frustum();
const _m = new THREE.Matrix4();
const _s = new THREE.Sphere();
let looking = false;
// (the evening sun throws a standing person's shadow four times their height)
const flat = Math.hypot(SUN_DIR.x, SUN_DIR.z);
const half = Math.min(4.5, (1.9 * flat) / Math.max(0.1, SUN_DIR.y) / 2);
const sx = (-SUN_DIR.x / flat) * half;
const sz = (-SUN_DIR.z / flat) * half;

/** Once a frame, before anybody is asked for: where the picture is taken from (as it was last, hence the room round each). */
export function lookFrom(camera?: THREE.Camera): void {
  if (!camera) return;
  frustum.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, (camera as any).reversedDepth);
  looking = true;
}

/** Whether somebody at `p` (their feet), or their shadow, may be in the picture. */
export function inSight(p: THREE.Vector3): boolean {
  if (!looking) return true;
  _s.center.set(p.x, p.y + 1, p.z);
  _s.radius = 2.6;
  if (frustum.intersectsSphere(_s)) return true;
  _s.center.set(p.x + sx, p.y, p.z + sz);
  _s.radius = half + 1;
  return frustum.intersectsSphere(_s);
}

/** One person's share of the frames. */
export class Pace {
  private gone = 0;
  private n: number;
  private fresh = true;
  /** in the picture, when last asked */
  seen = true;

  constructor(private readonly index = 0) {
    this.n = index;
  }

  /**
   * The seconds to pose them for in this frame, or -1 to leave them. `always`: every frame, wherever they are.
   * `root` goes to sleep while nobody sees them and they are not posed.
   */
  step(dt: number, dist: number, at: THREE.Vector3, root: THREE.Object3D, always = false): number {
    this.gone += dt;
    this.n++;
    this.seen = always || inSight(at);
    const due = this.fresh || always || (this.seen ? this.n % (dist < 20 ? 1 : dist < 45 ? 2 : 4) === 0 : this.gone >= UNSEEN - (this.index % 4) * 0.01);
    asleep(root, !this.seen && !due);
    if (!due) return -1;
    const t = Math.min(LONGEST, this.gone);
    this.gone = 0;
    this.fresh = false;
    return t;
  }
}

/** Nothing under `root` moves in this frame. Said again every frame: the next walk that does not hear it goes in. */
function asleep(root: THREE.Object3D, on: boolean): void {
  const o = root as { asleep?: number };
  if (on) o.asleep = 1;
  else if (o.asleep !== undefined) o.asleep = 0;
}
export const isAsleep = (root: THREE.Object3D): boolean => (root as { asleep?: number }).asleep === 1;
