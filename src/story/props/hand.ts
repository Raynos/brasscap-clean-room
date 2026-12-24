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
import { cloth, flesh, hide } from './stuff';
import { POSES, sculpt, sleeve, turn, type HandLook, type HandPose, type Joint, type PoseName } from './hand-shape';

export { POSES, type HandLook, type HandPose, type PoseName };

const _q2 = new THREE.Quaternion();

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
