// The other end of the Silver Queen. When she lifts the coach (game/queen-lift.ts)
// her head is in one place and her tail in another, with the river between them:
// this is the same skin and the same silver on bones of its own, laid tip first.
import * as T from 'three';
import { LAYER_SHADOW_MOVE } from '../render/shadows';
import { layAlong, layBones, type QueenBody } from './queenBody';
import { count, loosePlates, pitch, plateRoot, radius } from './queenShell';

export class QueenTail {
  readonly mesh: T.SkinnedMesh;
  private readonly shadow: T.SkinnedMesh;
  private readonly spine = Array.from({ length: count }, () => new T.Bone());
  /** Her joints from the tip, and the same from the skull (as the bones are numbered). */
  private readonly fromTip = Array.from({ length: count }, () => new T.Vector3());
  private readonly at = [...this.fromTip].reverse();

  constructor(private readonly of: QueenBody, readonly size: number) {
    this.mesh = new T.SkinnedMesh(of.far, of.mesh.material);
    const jaw = new T.Bone();
    this.spine[0]!.add(jaw);
    const plates = loosePlates.map(([i, d]) => {
      const b = new T.Bone();
      b.position.set(...plateRoot(i, d));
      this.spine[i]!.add(b);
      return b;
    });
    this.mesh.add(...this.spine);
    this.spine.forEach((b, i) => (b.position.z = -pitch * i));
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new T.Skeleton([...this.spine, jaw, ...plates]));
    this.shadow = new T.SkinnedMesh(of.far, of.mesh.material);
    this.shadow.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    this.shadow.layers.set(LAYER_SHADOW_MOVE);
    this.mesh.name = 'Silver Queen tail';
    for (const m of [this.mesh, this.shadow]) {
      m.frustumCulled = false;
      m.userData.cost = 'queen';
    }
    this.mesh.add(this.shadow);
    this.mesh.scale.setScalar(size);
    this.mesh.visible = false;
  }

  /** Lay her along a line in the world: `line(d)` is `d` metres from the tip of her tail. */
  lay(line: (d: number, out: T.Vector3) => T.Vector3): void {
    layAlong(line, this.size, this.fromTip);
    // (near the eye she is the fine skin, as her other end is)
    this.mesh.geometry = this.of.mesh.geometry;
    this.mesh.updateWorldMatrix(true, false);
    for (const p of this.fromTip) this.mesh.worldToLocal(p);
    layBones(this.spine, this.at, 0);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    // (the skin and the silver are the other end's)
    this.mesh.skeleton.dispose();
  }
}

/** How thick she is, `d` metres from the tip of her tail, drawn at `size`. */
export const thickAt = (d: number, size: number): number => Math.max(0.05, radius(count - 1 - Math.min(count - 1, d / (pitch * size)))) * size;
