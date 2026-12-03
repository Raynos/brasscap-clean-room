// One face for every kind of enemy body, so the mob runtime never cares
// whether it is driving a tin-plated outlaw, a coyote or a wyrm.
import * as THREE from 'three';
import { buildCreature, Wyrm, type Creature, type CreatureAct } from '../../chars/creatures';
import { HumanAnim, clipDuration, type Carry } from '../../chars/humanAnim';
import { B, buildHumanoid, type Humanoid } from '../../chars/humanoid';
import { lookForEnemy } from '../../chars/looks';
import { STEED, STEEDS, Steed } from '../../chars/steed';
import { buildWeapon, type WeaponModel } from '../../chars/weapons';
import { castsDynamic } from '../../render/shadows';
import type { EnemyDef, WeaponClass } from '../defs';
import { riderPost } from '../horse-logic';
import { forwardSeat } from '../../chars/gait';
import type { Attack } from './types';

export interface Body {
  readonly root: THREE.Object3D;
  /** Hit capsule, already scaled. */
  readonly height: number;
  readonly radius: number;
  readonly materials: THREE.ShaderMaterial[];
  /** Humanoids in tin plate ring when shot. */
  readonly armored: boolean;
  setMove(speed: number, turn: number, moveAngle: number): void;
  /** Where the head should turn, against the body's facing, radians (bodies with a neck to turn). */
  look?(yaw: number): void;
  /** Its feet find the ground themselves, so it is told its true speed even through a lunge it does not walk. */
  readonly strides?: boolean;
  /** Start the animation for an attack whose blow lands after `a.windup`. */
  attack(a: Attack): void;
  /** Guns: bring the weapon up (0..1) at a pitch. */
  aim(amount: number, pitch: number): void;
  fire(): void;
  setAir(on: boolean): void;
  setSunk(v: number): void;
  flinch(strength: number): void;
  stagger(): void;
  die(forward: boolean): void;
  update(dt: number): void;
  head(out: THREE.Vector3): THREE.Vector3;
  muzzle(out: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}

const CARRY: Partial<Record<WeaponClass, Carry>> = { knife: 'blade', sabre: 'blade', hatchet: 'blade', pick: 'heavy', maul: 'heavy', revolvers: 'pistol', lever: 'rifle', coachgun: 'rifle', buffalo: 'rifle' };
const HIT_AT: Record<string, number> = { slash_1: 0.4, slash_2: 0.4, slash_3: 0.5, stab_1: 0.42, heavy_1: 0.55, heavy_2: 0.5, slam: 0.52, whirl: 0.4, throw: 0.5 };

const _e = new THREE.Euler();

function disposeTree(o: THREE.Object3D): void {
  o.removeFromParent();
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      // weapon materials are shared; geometry is per instance
      m.geometry.dispose();
    }
  });
}

export class HumanBody implements Body {
  readonly root: THREE.Object3D;
  readonly height: number;
  readonly radius: number;
  readonly materials: THREE.ShaderMaterial[];
  readonly armored: boolean;
  readonly human: Humanoid;
  readonly anim: HumanAnim;
  readonly weapon: WeaponModel | null;
  private swing = 0;
  private aimAmt = 0;
  private flinchAt = -1;
  /** In a saddle: what he holds stays in his hand when he dies (the ground is not under his own feet). */
  mounted = false;
  /** Seconds since he died with something in his hand, or -1; and the thing's fall once the hand lets go. */
  private dropT = -1;
  private dropV = new THREE.Vector3();
  private dropTo = new THREE.Quaternion();
  private dropSpin = 0;

  constructor(def: EnemyDef, seed: number) {
    const look = lookForEnemy(def);
    this.human = buildHumanoid(look, seed);
    this.root = this.human.root;
    this.root.scale.multiplyScalar(def.scale);
    this.anim = new HumanAnim(this.human);
    this.anim.seed = seed * 1.37;
    this.weapon = def.weapon ? buildWeapon(def.weapon) : null;
    if (this.weapon) {
      this.human.sockets.handR.add(this.weapon.mesh);
      this.anim.weapon = this.weapon;
      this.anim.carry = CARRY[def.weapon!] ?? 'none';
    }
    this.height = 1.78 * this.root.scale.y;
    this.radius = 0.36 * def.scale * (look.bulk ?? 1);
    this.materials = [this.human.material];
    this.armored = (look.tin ?? 0) >= 2;
    castsDynamic(this.root);
  }

  setMove(speed: number, _turn: number, moveAngle: number): void {
    this.anim.speed = speed / Math.max(0.6, this.root.scale.y);
    this.anim.moveAngle = moveAngle;
  }

  readonly strides = true;

  look(yaw: number): void {
    this.anim.lookYaw = Math.abs(yaw) < 2 ? Math.max(-1.1, Math.min(1.1, yaw)) : 0;
  }

  attack(a: Attack): void {
    const an = this.anim;
    let clip = 'slash_1';
    if (a.kind === 'melee' || a.kind === 'aoe') {
      const key = a.anim ?? (this.anim.carry === 'heavy' ? 'heavy' : 'slash');
      if (key === 'stab') clip = 'stab_1';
      else if (key === 'heavy') clip = this.swing++ % 2 ? 'heavy_2' : 'heavy_1';
      else if (key === 'slam') clip = 'slam';
      else if (key === 'whirl') clip = 'whirl';
      else clip = this.swing++ % 2 ? 'slash_2' : 'slash_1';
    } else if (a.kind === 'throw' || a.kind === 'spit') clip = 'throw';
    else if (a.kind === 'charge' || a.kind === 'leap') clip = 'heavy_1';
    else return; // shots are driven by aim()/fire()
    const hitT = (HIT_AT[clip] ?? 0.5) * clipDuration(clip);
    an.play(clip, { speed: Math.min(3, Math.max(0.25, hitT / Math.max(0.08, a.windup))) });
  }

  aim(amount: number, pitch: number): void {
    this.aimAmt = amount;
    this.anim.aimPitch = pitch;
  }

  fire(): void {
    this.anim.fire(1);
  }

  setAir(on: boolean): void {
    this.anim.grounded = !on;
  }

  setSunk(): void {}

  flinch(strength: number): void {
    // a graze turns a shoulder, a square hit throws him back; and a man already reeling is not thrown
    // again from the top (a crowd under one blast would otherwise all snap to the same pose, in step)
    const now = this.anim.clock;
    if (strength > 0.25 && now - this.flinchAt > 0.16) {
      this.flinchAt = now;
      const vary = 0.85 + ((this.anim.seed * 7.31) % 1) * 0.3;
      this.anim.play('flinch', { speed: 1.05 * vary, gain: Math.min(1, (0.3 + strength * 0.7) * vary) });
    }
    this.human.material.uniforms.uFlash!.value = Math.min(0.85, 0.35 + strength) * flashFor(this.height);
  }

  stagger(): void {
    this.anim.play('stagger');
  }

  die(forward: boolean): void {
    this.anim.stopAll();
    this.anim.play(forward ? 'death_fwd' : 'death_back');
    this.anim.lookYaw = 0;
    this.aimAmt = 0;
    if (this.weapon && !this.mounted && this.dropT < 0) this.dropT = 0;
  }

  /**
   * A dead hand holds nothing. As the knees go the hand opens: the gun or the blade leaves it,
   * turns once in the air and lies on its side in the dirt beside him. (Held, a dead gunman lay
   * for seven seconds with his pistol pointed at the sky.) It is the body's own from then on, so
   * it lies as the body lies and goes when the body goes.
   */
  private drop(dt: number): void {
    const w = this.weapon!.mesh;
    const was = this.dropT;
    this.dropT += dt;
    const LET_GO = 0.2;
    if (this.dropT < LET_GO) return;
    if (was < LET_GO) {
      this.root.attach(w);
      this.anim.weapon = null;
      this.anim.carry = 'none';
      // out to the gun side and a little on, the way the arm was swinging
      const s = ((this.anim.seed * 3.7) % 1) - 0.5;
      this.dropV.set(-0.3 + s * 0.4, 0.9, 0.15 + s * 0.5);
      // at rest it lies on its side, pointing wherever it fell
      this.dropTo.setFromEuler(_e.set(0, s * 5, Math.PI / 2 + s * 0.2, 'YXZ'));
      this.dropSpin = 1;
    }
    if (this.dropSpin <= 0) return;
    const REST = 0.03;
    this.dropV.y -= 9.8 * dt;
    w.position.addScaledVector(this.dropV, dt);
    w.quaternion.slerp(this.dropTo, Math.min(1, dt * 9));
    if (w.position.y <= REST && this.dropV.y < 0) {
      w.position.y = REST;
      if (this.dropV.y < -1.2) {
        // one short skip
        this.dropV.y *= -0.28;
        this.dropV.x *= 0.4;
        this.dropV.z *= 0.4;
      } else {
        this.dropSpin = 0;
        w.quaternion.copy(this.dropTo);
      }
    }
  }

  update(dt: number): void {
    const an = this.anim;
    an.aim += (this.aimAmt - an.aim) * Math.min(1, dt * 9);
    const f = this.human.material.uniforms.uFlash!;
    f.value = Math.max(0, f.value - dt * 6);
    an.update(dt);
    if (this.dropT >= 0) this.drop(dt);
  }

  head(out: THREE.Vector3): THREE.Vector3 {
    return this.human.sockets.head.getWorldPosition(out);
  }

  muzzle(out: THREE.Vector3): THREE.Vector3 {
    if (this.weapon) return out.copy(this.weapon.tip).applyMatrix4(this.weapon.mesh.matrixWorld);
    return this.human.sockets.handR.getWorldPosition(out);
  }

  dispose(): void {
    disposeTree(this.root);
    this.human.material.dispose();
  }
}

const CREATURE_ANIM: Record<string, CreatureAct> = { bite: 'bite', claw: 'claw', sting: 'sting', tail: 'tail', slam: 'slam', slash: 'claw', heavy: 'slam', stab: 'bite', whirl: 'tail' };

/**
 * How much of the white hit flash a body of this height takes. A man goes nearly white for a
 * tenth of a second and that reads as a hit; a twelve-metre wyrm doing the same whites out half
 * a phone screen, so past three metres the flash thins to a tint (and, fading at the same rate,
 * is gone sooner: about 40 ms on Old Thunder).
 */
function flashFor(height: number): number {
  return Math.min(1, Math.max(0.28, 3 / Math.max(0.1, height)));
}

export class CreatureBody implements Body {
  readonly root: THREE.Object3D;
  readonly height: number;
  readonly radius: number;
  readonly materials: THREE.ShaderMaterial[];
  readonly armored = false;
  readonly c: Creature;
  private fallback: CreatureAct;

  constructor(def: EnemyDef, seed: number) {
    // a rare or a named beast has a body of its own if chars/creatures.ts knows its id
    const c = buildCreature(def.id, seed) ?? buildCreature(def.look, seed) ?? buildCreature('coyote', seed)!;
    this.c = c;
    this.root = c.root;
    c.root.scale.setScalar(def.scale);
    this.height = c.height * def.scale;
    this.radius = c.radius * def.scale;
    this.materials = [c.material];
    this.fallback = def.rig === 'crawler' ? 'claw' : 'bite';
    castsDynamic(this.root);
  }

  setMove(speed: number, turn: number): void {
    this.c.speed = speed / Math.max(0.5, this.root.scale.y);
    this.c.turn = turn;
  }

  attack(a: Attack): void {
    let act: CreatureAct = this.fallback;
    if (a.kind === 'melee' || a.kind === 'aoe') act = CREATURE_ANIM[a.anim ?? ''] ?? (a.kind === 'aoe' ? 'slam' : this.fallback);
    else if (a.kind === 'leap') act = 'leap';
    else if (a.kind === 'spit') act = 'spit';
    else if (a.kind === 'swoop') act = 'swoop';
    else if (a.kind === 'charge') act = 'roar';
    else if (a.kind === 'erupt') act = 'roar';
    this.c.act(act, a.windup, Math.max(0.2, a.recover));
  }

  aim(): void {}
  fire(): void {}

  setAir(on: boolean): void {
    this.c.airborne = on;
  }

  setSunk(v: number): void {
    this.c.sunk = v;
  }

  flinch(strength: number): void {
    this.c.flinch(Math.min(1, strength * 1.6));
    this.c.material.uniforms.uFlash!.value = Math.min(0.85, 0.35 + strength) * flashFor(this.height);
  }

  stagger(): void {
    this.c.flinch(1.6);
  }

  die(): void {
    this.c.die();
  }

  update(dt: number): void {
    if (this.c instanceof Wyrm) this.c.lean = 0.5;
    this.c.update(dt);
  }

  head(out: THREE.Vector3): THREE.Vector3 {
    return this.c.head(out);
  }

  muzzle(out: THREE.Vector3): THREE.Vector3 {
    return this.c.head(out);
  }

  dispose(): void {
    disposeTree(this.root);
    this.c.material.dispose();
  }
}

/** A gunhand on horseback: the horse does the moving, the man does the shooting. */
export class RiderBody implements Body {
  readonly root: THREE.Object3D;
  readonly height: number;
  readonly radius: number;
  readonly materials: THREE.ShaderMaterial[];
  readonly armored: boolean;
  readonly horse: Steed;
  readonly man: HumanBody;
  /** Roped off: the man is on the ground, the horse is its own. */
  private thrown = false;

  constructor(def: EnemyDef, seed: number) {
    const coats = ['horse_bay', 'horse_black', 'horse_grey', 'horse_palomino'];
    this.horse = new Steed(STEEDS[coats[seed % coats.length]!]!, seed);
    this.man = new HumanBody({ ...def, scale: 1 }, seed);
    this.man.mounted = true;
    this.root = this.horse.root;
    this.horse.seat!.add(this.man.root);
    // sit the hips on the saddle
    this.man.root.position.set(0, -STEED.seatDrop, 0);
    this.man.anim.play('ride');
    this.man.anim.grounded = true;
    this.man.anim.seated = 1;
    this.man.anim.stirrup = new THREE.Vector3(...STEED.ankle);
    this.root.scale.setScalar(def.scale);
    this.height = 2.5 * def.scale;
    this.radius = 0.75 * def.scale;
    this.materials = [this.horse.material, ...this.man.materials];
    this.armored = this.man.armored;
    castsDynamic(this.root);
  }

  setMove(speed: number, turn: number): void {
    this.horse.speed = speed;
    this.horse.turn = turn;
    this.man.anim.speed = 0;
  }

  attack(a: Attack): void {
    if (a.kind === 'charge') this.horse.act('rear', a.windup, 0.3);
    else this.man.attack(a);
  }

  aim(amount: number, pitch: number): void {
    this.man.aim(amount, pitch);
  }

  fire(): void {
    this.man.fire();
  }

  setAir(): void {}
  setSunk(): void {}

  flinch(strength: number): void {
    this.man.flinch(strength);
    this.horse.flinch(strength * 0.5);
    this.horse.material.uniforms.uFlash!.value = Math.min(0.6, 0.2 + strength);
  }

  stagger(): void {
    this.horse.act('rear', 0.3, 0.6);
    this.man.flinch(1);
  }

  /**
   * Roped out of the saddle. `off` = clean off, onto the ground behind the
   * horse (which keeps its feet); otherwise he is only dragged half out.
   */
  unhorse(off: boolean): void {
    this.horse.act('rear', 0.15, 0.9);
    this.man.flinch(1);
    if (!off || this.thrown) return;
    this.thrown = true;
    // he lands where the rope takes him: on his back, a length behind the cantle
    this.root.add(this.man.root);
    this.man.root.position.set(0.35, 0, -1.7);
    this.man.root.rotation.set(0, 0.5, 0);
    this.man.anim.stop('ride');
    this.man.mounted = false;
    this.man.die(false);
  }

  die(forward: boolean): void {
    if (this.thrown) return;
    this.man.die(forward);
    this.horse.die();
  }

  update(dt: number): void {
    const horse = this.horse;
    const a = this.man.anim;
    horse.update(dt);
    const riding = !this.thrown && !horse.dead;
    if (riding && !a.isPlaying('ride')) a.play('ride', { exclusive: false });
    // he rides as the drifter does: posting, leaning with her, a hand on the reins when it is not on the gun
    a.seated = riding ? 1 : 0;
    a.reins = riding ? 1 : 0;
    a.reinGive = horse.reinGive;
    a.post = riding ? riderPost(horse.speed, (horse.stride - 0.22) * Math.PI * 2) : 0;
    a.forward = riding ? forwardSeat(horse.speed) + 0.7 * horse.rearing : 0;
    a.bank = riding ? THREE.MathUtils.clamp(-horse.turn * horse.speed * 0.012, -0.3, 0.3) : 0;
    this.man.update(dt);
    if (riding) horse.reinTo(this.man.human.rig.bones[B.handL]!, this.man.root, a.reinHold);
  }

  head(out: THREE.Vector3): THREE.Vector3 {
    return this.man.head(out);
  }

  muzzle(out: THREE.Vector3): THREE.Vector3 {
    return this.man.muzzle(out);
  }

  dispose(): void {
    disposeTree(this.root);
    this.horse.material.dispose();
    this.man.human.material.dispose();
  }
}

export function buildBody(def: EnemyDef, seed: number): Body {
  if (def.brain === 'rider') return new RiderBody(def, seed);
  if (def.rig === 'humanoid') return new HumanBody(def, seed);
  return new CreatureBody(def, seed);
}
