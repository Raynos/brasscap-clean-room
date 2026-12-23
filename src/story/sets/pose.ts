// Posing a body for a picture: over whatever the animator gave it, on the last
// word it allows (HumanAnim.after). Angles as the clips have them.
import * as THREE from 'three';
import type { Humanoid } from '../../chars/humanoid';
import { solveLimb } from '../../chars/rig';
import { B } from '../../chars/skeleton';
import type { WeaponModel } from '../../chars/weapons';
import type { Hand } from '../props/hand';

export type PoseMap = Partial<Record<keyof typeof B, readonly [number, number, number]>>;
interface Animated {
  human: Humanoid;
  anim: { after: ((dt: number) => void) | null };
}

const _q = new THREE.Quaternion();
const _p = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'ZXY');
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _m = new THREE.Matrix4();

export function setPose(h: Humanoid, p: PoseMap, k = 1): void {
  if (k <= 0) return;
  for (const n in p) {
    const r = p[n as keyof typeof B]!;
    h.rig.bones[B[n as keyof typeof B]]!.quaternion.slerp(_q.setFromEuler(_e.set(r[0], r[1], r[2], 'ZXY')), k);
  }
}

/** Put a hand somewhere in the world. `pole`: which way the elbow goes, in the chest's own space. */
export function handTo(h: Humanoid, side: 'L' | 'R', to: THREE.Vector3, pole: THREE.Vector3, k = 1): void {
  const b = h.rig.bones;
  const chest = b[B.chest]!;
  chest.updateWorldMatrix(true, false);
  solveLimb(chest, b[side === 'L' ? B.armL : B.armR]!, b[side === 'L' ? B.foreL : B.foreR]!, b[side === 'L' ? B.handL : B.handR]!, to, pole, null, k);
}

/** A point given from somebody's chest, in the world. */
export function fromChest(h: Humanoid, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  const c = h.rig.bones[B.chest]!;
  c.updateWorldMatrix(true, false);
  return c.localToWorld(out.set(x, y, z));
}

/** Turn what is held so it runs from the grip along `way` (in the world). */
export function pointHeld(w: WeaponModel, way: THREE.Vector3): void {
  const o = w.mesh;
  const p = o.parent;
  if (!p) return;
  p.updateWorldMatrix(true, false);
  p.getWorldQuaternion(_p).invert();
  _v.copy(w.tip).sub(w.base).normalize();
  _w.copy(way).normalize().applyQuaternion(_p);
  o.quaternion.setFromUnitVectors(_v, _w);
}

/** Have the last word on a body until the returned function is called. What had it before still speaks first. */
export function lastWord(a: Animated, f: (dt: number) => void): () => void {
  const was = a.anim.after;
  const mine = (dt: number) => {
    was?.(dt);
    f(dt);
  };
  a.anim.after = mine;
  return () => {
    if (a.anim.after === mine) a.anim.after = was;
  };
}

/**
 * The tip of a made hand's first finger on `to`, a place of a page that lies flat in `desk` (y up off it, z toward
 * who reads): the hand up the page and to the left, its back to the lens, the arm away over the reader's right.
 */
export function fingerOn(h: Hand, to: THREE.Vector3, desk: THREE.Object3D): void {
  h.pose('point');
  h.wrist(-0.25, 0.1);
  const f = _v.set(-0.52, -0.42, -0.74).normalize();
  const palm = _w.set(-0.2, -0.86, 0.34);
  palm.addScaledVector(f, -palm.dot(f)).normalize();
  const y = f.clone().negate();
  const z = palm.clone().cross(y).normalize();
  h.root.quaternion.setFromRotationMatrix(_m.makeBasis(palm, y, z));
  h.root.position.set(0, 0, 0);
  h.root.updateWorldMatrix(true, true);
  // (the last joint of that finger, and the length of its tip)
  const tip = desk.worldToLocal(h.bones[4]!.localToWorld(_v.set(0, -0.021, 0)));
  h.root.position.copy(to).sub(tip);
}

/** What a face feels, if it is one that can (People's bodies have one; the old ones do not). */
export function feel(h: Humanoid, mood: Record<string, number>, look?: [number, number]): void {
  const f = (h as { face?: { mood: Record<string, number>; lookYaw: number; lookPitch: number } }).face;
  if (!f) return;
  f.mood = mood;
  if (look) [f.lookYaw, f.lookPitch] = look;
}
