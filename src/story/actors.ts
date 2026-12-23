// People who are only there for a scene: Sam in the cab, Bess, the faces in the
// coach, Jim on the porch. Built when wanted, gone after. (Who stands about in
// the world for good is an NPC: game/rpg/npcs.ts.)
import * as THREE from 'three';
import { disposeTree } from '../render/dispose';
import { HumanAnim } from '../chars/humanAnim';
import { buildHumanoid, type Humanoid, type HumanLook } from '../chars/humanoid';
import { castsDynamic } from '../render/shadows';

export class Actor {
  readonly human: Humanoid;
  readonly anim: HumanAnim;
  constructor(look: HumanLook, seed: number, parent: THREE.Object3D) {
    this.human = buildHumanoid(look, seed);
    this.anim = new HumanAnim(this.human);
    this.anim.seed = seed * 1.7;
    castsDynamic(this.human.root);
    parent.add(this.human.root);
  }
  get root(): THREE.Object3D {
    return this.human.root;
  }
  at(x: number, y: number, z: number, yaw: number): this {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    return this;
  }
  update(dt: number): void {
    this.anim.update(dt);
  }
  dispose(): void {
    disposeTree(this.root, [this.human.material]);
  }
}

export class Cast {
  private readonly on = new Map<string, Actor>();
  get(key: string): Actor | undefined {
    return this.on.get(key);
  }
  bring(key: string, look: HumanLook, seed: number, parent: THREE.Object3D): Actor {
    this.off(key);
    const a = new Actor(look, seed, parent);
    this.on.set(key, a);
    return a;
  }
  off(...keys: string[]): void {
    for (const k of keys) {
      this.on.get(k)?.dispose();
      this.on.delete(k);
    }
  }
  clear(): void {
    this.off(...this.on.keys());
  }
  update(dt: number): void {
    for (const a of this.on.values()) a.update(dt);
  }
}
