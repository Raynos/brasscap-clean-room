// People who are only there for a scene: Sam in the cab, Bess, the faces in the
// coach, Jim on the porch. Built when wanted, gone after. (Who stands about in
// the world for good is an NPC: game/rpg/npcs.ts.)
import * as THREE from 'three';
import { bodyOf, handOver, newBody } from '../chars/folk/cast';
import { disposeTree } from '../render/dispose';
import { HumanAnim } from '../chars/humanAnim';
import { buildHumanoid, type Humanoid, type HumanLook } from '../chars/humanoid';
import { castsDynamic } from '../render/shadows';

/** What an actor may be in the middle of when their body of V3 arrives: it is taken up again. */
const HELD = ['lasso_spin', 'lean'];
/** What a body of V3 has to know of the game to be made and seen. */
export interface Seen { tier: { name: string }; renderer: unknown; camera: THREE.Camera }

export class Actor {
  human: Humanoid;
  anim: HumanAnim;
  private gone = false;
  constructor(look: HumanLook, private readonly seed: number, parent: THREE.Object3D) {
    // (the hat on a bone of its own: some of them take it off)
    this.human = buildHumanoid(look, seed, true);
    this.anim = new HumanAnim(this.human);
    this.anim.seed = seed * 1.7;
    castsDynamic(this.human.root);
    parent.add(this.human.root);
  }
  /** Go on in another body, where and as they were. */
  become(h: Humanoid): void {
    const old = this.human;
    if (this.gone || !old.root.parent) return h.dispose?.();
    h.root.position.copy(old.root.position);
    h.root.rotation.copy(old.root.rotation);
    old.root.parent.add(h.root);
    handOver(old, h);
    const was = this.anim;
    this.human = h;
    this.anim = new HumanAnim(h);
    this.anim.seed = this.seed * 1.7;
    this.anim.loose = 1;
    this.anim.still = was.still;
    // (a scene has the last word on them: on this body too)
    this.anim.after = was.after;
    for (const n of HELD) if (was.isPlaying(n)) this.anim.play(n, { exclusive: false });
    disposeTree(old.root, [old.material]);
  }
  get root(): THREE.Object3D {
    return this.human.root;
  }
  at(x: number, y: number, z: number, yaw: number): this {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    return this;
  }
  update(dt: number, camera?: THREE.Camera): void {
    this.anim.update(dt);
    if (camera) this.human.update?.(dt, camera, null);
  }
  dispose(): void {
    this.gone = true;
    if (this.human.dispose) {
      this.root.removeFromParent();
      this.human.dispose();
    } else disposeTree(this.root, [this.human.material]);
  }
}

export class Cast {
  private readonly on = new Map<string, Actor>();
  constructor(private readonly seen?: () => Seen) {}
  get(key: string): Actor | undefined {
    return this.on.get(key);
  }
  bring(key: string, look: HumanLook, seed: number, parent: THREE.Object3D): Actor {
    this.off(key);
    const a = new Actor(look, seed, parent);
    this.on.set(key, a);
    if (this.seen && bodyOf(key)) void newBody(key, look, seed, this.seen()).then((h) => h && a.become(h));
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
    const camera = this.seen?.().camera;
    for (const a of this.on.values()) a.update(dt, camera);
  }
}
