// Somebody whose own body comes late (a slow line) is built in the old one, and changes when nobody can see it: while he is out
// of the picture, in the first picture after a cut, or when he has not been in a picture yet. In view only if he is `named`.
import * as THREE from 'three';
import type { HumanAnim } from '../humanAnim';

export interface Late {
  /** the body in use */
  readonly root: THREE.Object3D;
  /** metres */
  readonly height: number;
  /** the new body is here, and he is in the middle of nothing that would be lost with the old one */
  ready(): boolean;
  /** somebody with a name: better that he is seen to change than that he is met as he was */
  readonly named?: boolean;
  /** put it on. He is then done here */
  change(): void;
}

/** the lens has cut, not moved: this far or this much round between two pictures (metres, radians) */
const CUT = { far: 3, round: 0.7 } as const;
/** smaller than this part of the picture's height nobody can tell the one body from the other */
const SPECK = 0.04;

const waiting = new Map<Late, { shown: boolean }>();
/** from when he is built until he has changed, or is gone */
export const awaits = (who: Late): void => void waiting.set(who, { shown: false });
export const forget = (who: Late): void => void waiting.delete(who);
/** how many still wait */
export const late = (): number => waiting.size;

const _view = new THREE.Frustum();
const _m = new THREE.Matrix4();
const _ball = new THREE.Sphere();
const _eye = new THREE.Vector3();
const _way = new THREE.Quaternion();
const _s = new THREE.Vector3();
const last = { at: new THREE.Vector3(Infinity, 0, 0), way: new THREE.Quaternion(), camera: null as THREE.Camera | null };

const hidden = (o: THREE.Object3D): boolean => {
  if (!o.parent) return true;
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return true;
  return false;
};

/** Once a frame, when the camera is where it will be seen from (rankFoes asks). */
export function changeUnseen(camera: THREE.PerspectiveCamera): void {
  camera.updateMatrixWorld();
  camera.matrixWorld.decompose(_eye, _way, _s);
  const cut = camera !== last.camera || _eye.distanceTo(last.at) > CUT.far || _way.angleTo(last.way) > CUT.round;
  last.at.copy(_eye);
  last.way.copy(_way);
  last.camera = camera;
  if (!waiting.size) return;
  _view.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  for (const [who, was] of waiting) {
    // (with an arm's length to spare)
    who.root.getWorldPosition(_ball.center).y += who.height / 2;
    _ball.radius = who.height * 0.75 + 0.4;
    const far = _ball.center.distanceTo(_eye);
    const seen = !hidden(who.root) && _view.intersectsSphere(_ball) && who.height > SPECK * 2 * far * Math.tan((camera.fov * Math.PI) / 360);
    if ((cut || !seen || !was.shown || who.named) && who.ready()) {
      waiting.delete(who);
      who.change();
    } else if (seen) was.shown = true;
  }
}

/** What goes on in the new body as it was in the old one: where he walks and looks, what he holds, and the clips that run on and on. */
const KEPT = ['seed', 'weapon', 'carry', 'speed', 'moveAngle', 'lookYaw', 'lookPitch', 'grounded', 'gunsOut', 'aim', 'aimPitch', 'still', 'after', 'seat', 'seated', 'stirrup', 'reins'] as const;
interface Clips { playing: { name: string; time: number; weight: number; done: boolean; clip: { def: { loop?: boolean } } }[] }
export function goOn(was: HumanAnim, now: HumanAnim): void {
  const a = was as unknown as Record<string, unknown>, b = now as unknown as Record<string, unknown>;
  for (const k of KEPT) if (a[k] !== undefined) b[k] = a[k];
  for (const p of (was as unknown as Clips).playing) {
    if (p.done || !p.clip.def.loop) continue;
    now.play(p.name, { exclusive: false, fadeIn: 0 });
    const q = (now as unknown as Clips).playing.at(-1);
    if (q?.name === p.name) Object.assign(q, { time: p.time, weight: p.weight });
  }
}

/** in the middle of a clip that ends, or of one that has put things in his hands */
export const engaged = (a: HumanAnim): boolean => !!a.acting || a.isPlaying();
