// People who are only there for a scene: Sam in the cab, Bess, the faces in the
// coach, Jim on the porch. Built when wanted, gone after. (Who stands about in
// the world for good is an NPC: game/rpg/npcs.ts.)
import * as THREE from 'three';
import { bodyOf, handOver, newBody } from '../chars/folk/cast';
import { foeWithout } from '../chars/folk/foe';
import type { Folk } from '../chars/folk/folk';
import { headed, headOf } from '../chars/folk/heads';
import { awaits, engaged, forget, goOn } from '../chars/folk/late';
import { bringTown, townBody, type TownWish } from '../chars/folk/town';
import { disposeTree } from '../render/dispose';
import { HumanAnim } from '../chars/humanAnim';
import { buildHumanoid, type Humanoid, type HumanLook } from '../chars/humanoid';
import { castsDynamic } from '../render/shadows';

/** What a body of V3 has to know of the game to be made and seen. */
export interface Seen { tier: { name: string }; renderer: unknown; camera: THREE.Camera }

export class Actor {
  human: Humanoid;
  anim: HumanAnim;
  private gone = false;
  constructor(look: HumanLook, private readonly seed: number, parent: THREE.Object3D, noName?: TownWish, made?: Humanoid | null) {
    // (the hat on a bone of its own: some of them take it off)
    const ready = made ?? (noName ? townBody(look, seed, noName) : null);
    this.human = ready ?? buildHumanoid(look, seed, true);
    this.anim = new HumanAnim(this.human);
    this.anim.seed = seed * 1.7;
    castsDynamic(this.human.root);
    parent.add(this.human.root);
    if (ready) this.anim.loose = 1;
    else if (noName) {
      awaits(this);
      void bringTown().then(() => this.dress(this.gone ? null : townBody(look, seed, noName)));
    }
  }
  readonly height = 1.8;
  private own: Humanoid | null = null;
  private clip = '';
  private phase = 0;
  /** A set knows where two shots meet even when their cameras are close together. */
  changeAtCut(): void {
    if (!this.ready()) return;
    forget(this);
    this.change();
  }

  /** Only the set's clock can resume an action with a prop at the exact frame of a cut. */
  stage(name: string, phase: number): void {
    this.clip = name;
    this.phase = phase;
    const start = this.anim.acting?.name !== name;
    if (start) this.anim.play(name);
    this.anim.scrub(name, phase);
    if (start) this.anim.update(0);
  }
  /** Their own body is here. It is put on when nobody sees it (chars/folk/late.ts). */
  dress(h: Humanoid | null): void {
    if (this.gone || !h) return forget(this), h?.dispose?.();
    this.own = h;
  }
  ready(): boolean {
    return !!this.own && (!engaged(this.anim) || this.anim.acting?.name === this.clip);
  }
  change(): void {
    const h = this.own!;
    this.own = null;
    this.become(h);
  }

  /** Go on in another body, where and as they were. */
  become(h: Humanoid): void {
    const old = this.human;
    if (this.gone || !old.root.parent) return h.dispose?.();
    h.root.position.copy(old.root.position);
    h.root.rotation.copy(old.root.rotation);
    h.root.visible = old.root.visible;
    const resume = this.anim.acting?.name === this.clip;
    if (resume) this.anim.stop(this.clip);
    old.root.parent.add(h.root);
    handOver(old, h);
    const was = this.anim;
    this.human = h;
    this.anim = new HumanAnim(h);
    this.anim.seed = this.seed * 1.7;
    this.anim.loose = 1;
    // (a scene has the last word on them: on this body too)
    goOn(was, this.anim);
    if (resume) this.stage(this.clip, this.phase);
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
    forget(this);
    this.own?.dispose?.();
    if (this.human.dispose) {
      this.root.removeFromParent();
      this.human.dispose();
    } else disposeTree(this.root, [this.human.material]);
  }
}

/** who sits all through what they are there for */
const SITS = /^(nine|coach)\d/;

export class Cast {
  private readonly on = new Map<string, Actor>();
  constructor(private readonly seen?: () => Seen) {}
  private readonly made = new Map<string, Folk>();
  /**
   * Make somebody's own body now, for a scene that begins before long: they stand in it from the first picture. (Their
   * files alone were not enough. The body was not made till the scene had begun, and by then the lens was on them: it
   * is never changed while it is looked at, so Sato was one man on the bank and another a minute later at the Halt.)
   */
  ahead(key: string, look: HumanLook, seed: number): void {
    if (!this.seen || !bodyOf(key) || this.on.has(key) || this.made.has(key)) return;
    void newBody(key, look, seed, this.seen()).then((h) => {
      if (!h) return;
      const a = this.on.get(key);
      // (he is on already, and has asked for one himself)
      if (a || this.made.has(key)) h.dispose?.();
      else this.made.set(key, h);
    });
  }
  get(key: string): Actor | undefined {
    return this.on.get(key);
  }
  /** `name`: theirs in the Deacon's book. Some have a head of their own for a close look (chars/folk/heads.ts). */
  bring(key: string, look: HumanLook, seed: number, parent: THREE.Object3D, speaker?: Folk, name = ''): Actor {
    this.off(key);
    // (Crowe is a foe, with a helmet of the scene's own that opens)
    const made = key === 'crowe' ? foeWithout('boss_crowe', ['beak helm', 'plume'], look, seed) : null;
    const a = new Actor(look, seed, parent, bodyOf(key) || look.tin ? undefined : { sits: SITS.test(key) }, made);
    this.on.set(key, a);
    if (this.seen && headOf(name)) {
      void headed(name, look, seed, { sits: SITS.test(key) }, this.seen().tier.name).then((h) => {
        if (!h) return;
        awaits(a);
        a.dress(h);
      });
    }
    if (this.seen && bodyOf(key)) {
      const made = this.made.get(key);
      this.made.delete(key);
      if (made) {
        a.dress(made);
        a.change();
        return a;
      }
      awaits(a);
      if (speaker?.who === key) a.dress(speaker.forStage({ look, seed, tier: this.seen().tier.name }));
      else void newBody(key, look, seed, this.seen()).then((h) => a.dress(h));
    }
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
