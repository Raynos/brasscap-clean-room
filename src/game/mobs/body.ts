// One face for every kind of enemy body, so the mob runtime never cares
// whether it is driving a tin-plated outlaw, a coyote or a wyrm.
import * as THREE from 'three';
import { disposeTree } from '../../render/dispose';
import type { Creature, CreatureAct, Wyrm } from '../../chars/creatures';
import { HumanAnim, type Carry } from '../../chars/humanAnim';
import { nextFall, type Impact } from '../../chars/impact';
import { FallGround } from '../../chars/fallGround';
import { LooseMare, type RunGround } from '../../chars/looseMare';
import { saddleFall } from '../../chars/saddleFall';
import { GangPose } from '../../chars/gangPose';
import { FightPose } from '../../chars/fightPose';
import { B, buildHumanoid, type Humanoid } from '../../chars/humanoid';
import { foeFor, foeReady, type Foe, GANG_OF } from '../../chars/folk/foe';
import { handOver } from '../../chars/folk/cast';
import type { Folk } from '../../chars/folk/folk';
import { awaits, engaged, forget, goOn } from '../../chars/folk/late';
import { LEADERS, leaderFor, leaderNow, leads, lens, SENT_FOR } from '../../chars/folk/leaders';
import { lookForEnemy } from '../../chars/looks';
import { STEED, STEEDS, Steed } from '../../chars/steed';
import { buildWeapon, type WeaponModel } from '../../chars/weapons';
import { castsDynamic } from '../../render/shadows';
import type { EnemyDef, WeaponClass } from '../defs';
import { askew, contactOf, HIT_AT, reactionOf } from '../blows-logic';
import { riderPost } from '../horse-logic';
import { forwardSeat } from '../../chars/gait';
import { wild } from './wild';
import type { Attack } from './types';

export interface Body {
  /** A named fighter already loaded for an entrance. */
  speaker?(): Folk | undefined;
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
  readonly surface?: FallGround;
  /** Told where the blow will land just before `attack`: in the frame it stands in, with where it stands and its facing. */
  strikeAt?(at: THREE.Vector3, pos: THREE.Vector3, yaw: number, way?: 1 | -1): void;
  /** Start the animation for an attack whose blow lands after `a.windup`. */
  attack(a: Attack): void;
  /** Guns: bring the weapon up (0..1) at a pitch. */
  aim(amount: number, pitch: number): void;
  fire(): void;
  setAir(on: boolean): void;
  setSunk(v: number): void;
  warnEruption?(at: THREE.Vector3, seconds: number): void;
  signal?(kind: string, seconds: number): void;
  cancelWindup?(): void;
  /** Struck. `from`: where the blow came from against its facing, radians (0 in front, + on its left). */
  flinch(strength: number, from?: number, impact?: Impact): void;
  stagger(from?: number): void;
  /** Into their own body at once, if it is here (nobody is looking). */
  dressNow?(): void;
  /** Knocked down, and up again (it takes RISE seconds). */
  fall?(from: number): void;
  rise?(): void;
  /** On one knee with its guard broken. */
  daze?(on: boolean): void;
  /** `weak`: the last drop, not a blow, so nothing throws it. */
  die(from: number, weak?: boolean, head?: boolean): void;
  /** How far in front of its middle the blow under way lands, m (undefined: it does not step to fit). */
  contact?(): number | undefined;
  /** A beast: how far its middle stops from a drifter's, so that from their eyes, on a phone, its head and its mouth are in the picture (`resting`: when it is not biting). */
  stand?(resting?: boolean): number | undefined;
  /** And how far off its facing (`askew`). */
  skew?(): number;
  /** Where its weapon is, for a glint. */
  edge?(out: THREE.Vector3): THREE.Vector3;
  /** The middle of what there is to shoot at, where that is not over its feet: false if it is. */
  mass?(out: THREE.Vector3): boolean;
  /** And the balls it is made of just now, in the world, for a shot to meet: null for the plain capsule. */
  balls?(): readonly { at: THREE.Vector3; r: number }[] | null;
  /** A rider: is he on his own feet, put him there, call the horse, and up again when it has come (true once he is). */
  readonly afoot?: boolean;
  unseat?(): void;
  whistle?(): void;
  remount?(out: THREE.Vector3, now?: boolean): number | null;
  /** Which way along the train it is working from, by the frame's z. */
  side?(): 1 | -1;
  update(dt: number, distance?: number, hidden?: boolean): void;
  head(out: THREE.Vector3): THREE.Vector3;
  muzzle(out: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}

const CARRY: Partial<Record<WeaponClass, Carry>> = { knife: 'blade', sabre: 'blade', hatchet: 'blade', pick: 'heavy', maul: 'heavy', revolvers: 'pistol', lever: 'rifle', coachgun: 'rifle', buffalo: 'rifle' };

/** How far a horse goes that has lost its rider, and how near it must come for him to be up again, m. */
const BOLTS = 24;
const MOUNTS = 1.6;
/** Seconds to get up off the ground. */
export const RISE = 0.8;

const _e = new THREE.Euler();
const _at = new THREE.Vector3();
const _h = new THREE.Vector3();

/**
 * Metres from a drifter's eyes to a small beast's head: as it bites, and as it
 * stands about. Nearer than this a phone's picture has only its back in it.
 */
export const SEEN = { bite: 1.3, rest: 1.25 } as const;
/** How far its bite carries its head out past where it stands, m at its natural size (measured: beast-stand.test.ts). */
export const BITES: Record<string, number> = { beast: 0.04, snake: 0.79, crawler: 0.13, lode_crawler: 0.26, gilded_crawler: 0.26, elite_old_scratch: 0.31 };

export class HumanBody implements Body {
  root: THREE.Object3D;
  readonly height: number;
  readonly radius: number;
  materials: THREE.ShaderMaterial[];
  readonly armored: boolean;
  /** (late.ts) */
  readonly named: boolean;
  human: Humanoid;
  anim: HumanAnim;
  readonly weapon: WeaponModel | null;
  private swing = 0;
  private aimAmt = 0;
  private flinchAt = -1;
  /** Which shoulder gave last; the fall he lies in; the clip of the blow under way. */
  private turn = false;
  private lying: { clip: string; mirror: boolean; rise: string } | null = null;
  private clip = 'slash_1';
  /** In a saddle: what he holds stays in his hand when he dies (the ground is not under his own feet). */
  mounted = false;
  /** Seconds since he died with something in his hand, or -1; and the thing's fall once the hand lets go. */
  private dropT = -1;
  private dropV = new THREE.Vector3();
  private dropTo = new THREE.Quaternion();
  private dropSpin = 0;

  constructor(private readonly def: EnemyDef, private readonly seed: number) {
    const look = lookForEnemy(def);
    this.named = !!(def.boss || def.elite);
    this.human = foeFor(def.id, look, seed) ?? leaderNow(def.id, look, seed) ?? buildHumanoid(look, seed, true);
    this.root = this.human.root;
    this.root.scale.multiplyScalar(def.scale);
    this.anim = new HumanAnim(this.human);
    this.anim.seed = seed * 1.37;
    FightPose.dress(this.anim, def.id);
    if (!def.boss && def.brain !== 'rider') this.anim.gang = new GangPose();
    this.weapon = def.weapon ? buildWeapon(def.weapon) : null;
    if (this.weapon) {
      this.human.sockets.handR.add(this.weapon.mesh);
      this.anim.weapon = this.weapon;
      (this.human as Partial<Foe>).carries?.(this.weapon);
      this.anim.carry = CARRY[def.weapon!] ?? 'none';
    }
    this.height = 1.78 * this.root.scale.y;
    this.radius = 0.36 * def.scale * (look.bulk ?? 1);
    this.materials = (this.human as Partial<Foe>).materials ?? [this.human.material];
    this.armored = (look.tin ?? 0) >= 2;
    if (LEADERS[def.id]) this.own = 'forStage' in this.human ? 'on' : 'no';
    else if (GANG_OF[def.id] && !(this.human as Partial<Foe>).materials) this.own = 'gang';
    if (this.own !== 'on') awaits(this);
    castsDynamic(this.root);
  }

  /** Their own body (chars/folk/leaders.ts): not asked for, on its way, here but waiting to be put on unseen (chars/folk/late.ts), or on;
   *  or one of a gang's, whose file is on its way. */
  private own: 'no' | 'coming' | 'gang' | 'on' | Humanoid = 'on';
  speaker(): Folk | undefined {
    const h = typeof this.own === 'object' ? this.own : this.human;
    return 'forStage' in h ? h as Folk : undefined;
  }
  private gone = false;
  /** when his files may be asked for once more, ms */
  private again = 0;

  /** Send for the body of somebody who has one of their own. Asked twice it does nothing. */
  bring(): void {
    if (this.own !== 'no' || performance.now() < this.again || !leads(this.def.id)) return;
    this.own = 'coming';
    void leaderFor(this.def.id, lookForEnemy(this.def), this.seed).then((h) => {
      if (this.gone || this.own !== 'coming') return h?.dispose();
      if (!h) {
        this.own = 'no';
        this.again = performance.now() + 10_000;
        return;
      }
      this.own = h;
    });
  }

  /** In the middle of something that a change of body would show. */
  private busy(): boolean {
    // (whoever has fallen dead keeps the body they fell in)
    return !!this.lying || !!this.anim.surface || this.dropT >= 0 || this.aimAmt > 0.05 || engaged(this.anim);
  }

  /** (late.ts asks) */
  ready(): boolean {
    return !this.gone && (typeof this.own === 'object' || (this.own === 'gang' && foeReady(this.def.id))) && !this.busy();
  }
  change(): void {
    const h = typeof this.own === 'object' ? this.own : foeFor(this.def.id, lookForEnemy(this.def), this.seed);
    if (h) this.become(h);
  }

  /** Behind the black of their entrance: into their own body now, whatever they were about. */
  dressNow(): void {
    if (this.own === 'on' || this.lying || this.dropT >= 0) return;
    if (this.own === 'no' || this.own === 'coming') this.own = leaderNow(this.def.id, lookForEnemy(this.def), this.seed) ?? this.own;
    if (typeof this.own !== 'object' && !(this.own === 'gang' && foeReady(this.def.id))) return;
    forget(this);
    this.anim.stopAll();
    this.change();
  }

  /** Go on in another body, where and as they were. */
  private become(h: Humanoid): void {
    const was = this.anim, old = this.human;
    const { root } = old;
    h.root.position.copy(root.position);
    h.root.rotation.copy(root.rotation);
    h.root.scale.multiplyScalar(this.def.scale);
    h.root.visible = root.visible;
    root.parent?.add(h.root);
    this.human = h;
    this.root = h.root;
    this.materials = (h as Partial<Foe>).materials ?? [h.material];
    if (this.weapon) (h as Partial<Foe>).carries?.(this.weapon);
    const a = (this.anim = new HumanAnim(h));
    FightPose.dress(a, this.def.id);
    a.gang = was.gang;
    handOver(old, h);
    goOn(was, a);
    castsDynamic(h.root);
    this.own = 'on';
    a.update(0);
    // (Bess's lever belongs to the boiler that only her old body carries: on this one it hung in the air at her shoulder)
    const lever = h.root.getObjectByName('steamValve');
    if (lever) lever.visible = false;
    disposeTree(root, [old.material]);
    root.removeFromParent();
  }

  setMove(speed: number, _turn: number, moveAngle: number): void {
    this.anim.speed = speed / Math.max(0.6, this.root.scale.y);
    this.anim.moveAngle = moveAngle;
  }

  readonly strides = true;
  get surface() { return this.anim.surface; }

  look(yaw: number): void {
    this.anim.lookYaw = Math.abs(yaw) < 2 ? Math.max(-1.1, Math.min(1.1, yaw)) : 0;
  }

  signal(kind: string, seconds: number): void {
    this.anim.gang?.signal(kind, seconds);
    if (kind === 'shot' || kind === 'fan') this.anim.fight?.wind(kind, seconds);
    else this.anim.fight?.signal(kind, seconds);
  }

  cancelWindup(): void {
    this.anim.fight?.cancel();
  }

  attack(a: Attack): void {
    const an = this.anim;
    if (a.kind === 'melee' || a.kind === 'aoe') an.fight?.wind(a.anim ?? 'slash', a.windup);
    else if (a.kind !== 'shot') an.fight?.wind(a.kind, a.windup);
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
    this.clip = clip;
    // (a frame and a half early: the pose is a frame behind the blow, and a strike is across in three)
    an.play(clip, { land: { at: a.windup - 0.025, hit: HIT_AT[clip] ?? 0.5 } });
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

  flinch(strength: number, from = 0, impact?: Impact): void {
    // a graze turns a shoulder, a square hit throws him back; and a man already reeling is not thrown
    // again from the top (a crowd under one blast would otherwise all snap to the same pose, in step)
    const now = this.anim.clock;
    if ((strength > 0.25 || impact) && now - this.flinchAt > 0.16 && !this.lying) {
      this.flinchAt = now;
      const vary = 0.85 + ((this.anim.seed * 7.31) % 1) * 0.3;
      const r = reactionOf('flinch', from, (this.turn = !this.turn));
      this.anim.play(r.clip, { impact, exclusive: !impact || !this.anim.isPlaying(), speed: 1.05 * vary, gain: Math.min(1, (0.3 + strength * 0.7) * vary), mirror: r.mirror });
    }
    this.human.material.uniforms.uFlash!.value = Math.min(0.85, 0.35 + strength) * flashFor(this.height);
  }

  stagger(from = 0): void {
    if (this.lying) return;
    const r = reactionOf('stagger', from, (this.turn = !this.turn));
    this.anim.play(r.clip, { mirror: r.mirror });
  }

  fall(from: number): void {
    if (this.lying) return;
    const r = reactionOf('fall', from, (this.turn = !this.turn));
    this.lying = r;
    this.anim.stop('dazed');
    this.anim.play(r.clip, { speed: 1.35, mirror: r.mirror });
  }

  rise(): void {
    if (!this.lying) return;
    this.anim.play(this.lying.rise, { speed: 0.95 / RISE, mirror: this.lying.mirror });
    this.lying = null;
  }

  daze(on: boolean): void {
    if (on && !this.lying) this.anim.play('dazed');
    else this.anim.stop('dazed');
  }

  die(from: number, weak = false, head = false): void {
    if (!this.mounted) this.anim.surface = new FallGround(this.human);
    if (head && !this.mounted) this.anim.loseHat(from);
    this.anim.fight?.clear();
    this.anim.gang = undefined;
    this.anim.loading.weight = 0;
    if (this.lying) {
      // (killed where he lies, he stays there)
      // (nor does he start up to fall again, if he is down already)
      if (!this.anim.isPlaying(this.lying.clip)) this.anim.play(this.lying.clip, { mirror: this.lying.mirror, speed: 3 });
    } else {
      this.anim.stopAll();
      const r = reactionOf('fall', from, (this.anim.seed * 5.3) % 1 > 0.5, weak);
      this.anim.play(r.clip, { mirror: r.mirror, folded: nextFall() });
    }
    this.anim.lookYaw = 0;
    this.aimAmt = 0;
    if (this.weapon && !this.mounted && this.dropT < 0) this.dropT = 0;
  }

  contact(): number {
    return contactOf(this.weapon?.cls, this.clip) * this.root.scale.z;
  }

  skew(): number {
    return askew(this.clip);
  }

  edge(out: THREE.Vector3): THREE.Vector3 {
    return this.muzzle(out);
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

  private pending = 0;

  update(dt: number, distance = 0, hidden = false): void {
    const an = this.anim;
    if (an.gang) an.gang.hidden = hidden;
    // Never decimate a marked attack, a fall or gunfire. Distant travelling
    // bodies still cover the whole elapsed distance on their next update.
    if (distance > 32 && an.gang && !an.gang.active && !this.aimAmt && !an.isPlaying()
      && this.pending + dt < (distance > 60 ? .062 : .032)) {
      this.pending += dt;
      return;
    }
    dt += this.pending;
    this.pending = 0;
    an.aim += (this.aimAmt - an.aim) * Math.min(1, dt * 9);
    const f = this.human.material.uniforms.uFlash!;
    f.value = Math.max(0, f.value - dt * 6);
    an.update(dt);
    const camera = lens();
    if (camera) {
      this.human.update?.(dt, camera);
      if (this.own === 'no' && this.root.getWorldPosition(_at).distanceTo(camera.position) < SENT_FOR) this.bring();
    }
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
    this.gone = true;
    forget(this);
    if (typeof this.own === 'object') this.own.dispose?.();
    if (!this.human.dispose) return disposeTree(this.root, this.materials);
    this.weapon?.mesh.geometry.dispose();
    this.root.removeFromParent();
    this.human.dispose();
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
  /** The same, if it is one of those that go under the ground. */
  readonly wyrm: Wyrm | null;
  private fallback: CreatureAct;
  /** Knocked over: how far it is tipped (about its length, and nose down), where to, and the speed it is going. */
  private tip = [0, 0];
  private tipV = [0, 0];
  private over = 0;
  private walks: boolean;

  constructor(def: EnemyDef, seed: number) {
    // a rare or a named beast has a body of its own if chars/creatures.ts knows its id
    const { creature, wyrm } = wild(def.id);
    const c = creature(def.id, seed) ?? creature(def.look, seed) ?? creature('coyote', seed)!;
    this.c = c;
    this.wyrm = wyrm(c);
    this.root = c.root;
    c.root.scale.setScalar(def.scale);
    this.height = c.height * def.scale;
    this.radius = c.radius * def.scale;
    this.materials = [c.material];
    this.fallback = def.rig === 'crawler' ? 'claw' : 'bite';
    this.walks = def.rig !== 'serpent' && !this.wyrm;
    castsDynamic(this.root);
    // (wyrms and what flies have ways of their own)
    this.bites = this.wyrm || def.rig === 'flyer' ? 0 : (BITES[def.id] ?? BITES[def.brain] ?? 0) * def.scale;
    if (this.bites) {
      c.root.updateMatrixWorld(true);
      c.head(_h);
      this.nose = _h.z - c.root.position.z;
    }
  }

  /** Where its head is, in front of its middle, when it is only standing there, m. */
  private nose = 0;
  private readonly bites: number;
  stand(resting = false): number | undefined {
    if (!this.bites) return undefined;
    return resting ? this.nose + SEEN.rest : this.nose + this.bites + SEEN.bite;
  }
  contact(): number | undefined {
    const s = this.stand();
    return s === undefined ? undefined : s - 0.34;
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

  warnEruption(at: THREE.Vector3, seconds: number): void {
    this.wyrm?.canyon?.warn(at, seconds);
  }

  flinch(strength: number, from = 0): void {
    this.c.flinch(Math.min(1, strength * 1.6));
    if (this.wyrm?.canyon) this.wyrm.canyon.side = Math.sin(from);
    // rocked away from it: over onto the far side, or back on its haunches
    if (this.walks && !this.over) {
      const k = Math.min(1, strength * 1.4) * 3.4;
      this.tipV[0]! += Math.sin(from) * k;
      this.tipV[1]! += -Math.cos(from) * k * 0.7;
    }
    this.c.material.uniforms.uFlash!.value = Math.min(0.85, 0.35 + strength) * flashFor(this.height);
  }

  stagger(from = 0): void {
    this.c.flinch(1.6);
    if (this.wyrm?.canyon) this.wyrm.canyon.side = Math.sin(from);
    if (this.walks && !this.over) this.tipV[0]! += Math.sin(from) * 4;
  }

  fall(from: number): void {
    if (this.walks) this.over = Math.sin(from) >= 0 ? 1 : -1;
  }

  rise(): void {
    this.over = 0;
  }

  die(): void {
    this.over = 0;
    this.c.die();
  }

  update(dt: number, distance = Infinity): void {
    if (this.wyrm?.canyon) this.wyrm.canyon.distance = distance;
    if (this.walks) {
      const h = Math.min(dt, 1 / 30);
      const to = this.over * 1.35;
      this.tipV[0]! += ((to - this.tip[0]!) * 120 - this.tipV[0]! * 15) * h;
      this.tipV[1]! += (-this.tip[1]! * 120 - this.tipV[1]! * 15) * h;
      this.tip[0]! += this.tipV[0]! * h;
      this.tip[1]! += this.tipV[1]! * h;
      if (!this.c.dead) {
        this.root.rotation.order = 'YXZ';
        this.root.rotation.z = this.tip[0]!;
        this.root.rotation.x = this.tip[1]!;
      }
    }
    if (this.wyrm) this.wyrm.lean = 0.5;
    this.c.update(dt);
  }

  head(out: THREE.Vector3): THREE.Vector3 {
    return this.c.head(out);
  }

  muzzle(out: THREE.Vector3): THREE.Vector3 {
    return this.c.head(out);
  }

  dispose(): void {
    disposeTree(this.root, [this.c.material]);
  }
}

/** A gunhand on horseback: the horse does the moving, the man does the shooting. */
export class RiderBody implements Body {
  private worn: THREE.ShaderMaterial[] = [];
  private all: THREE.ShaderMaterial[] = [];
  /** (his own may change under way: his body may come late) */
  get materials(): THREE.ShaderMaterial[] {
    if (this.worn !== this.man.materials) this.all = [this.horse.material, ...(this.worn = this.man.materials)];
    return this.all;
  }
  readonly root = new THREE.Object3D();
  height: number;
  radius: number;
  readonly armored: boolean;
  readonly horse: Steed;
  readonly man: HumanBody;
  private loose?: LooseMare;
  /** Out of the saddle, by rope or shot. */
  private thrown = false;

  constructor(def: EnemyDef, seed: number, private ground?: RunGround) {
    const coats = ['horse_bay', 'horse_black', 'horse_grey', 'horse_palomino'];
    this.horse = new Steed(STEEDS[coats[seed % coats.length]!]!, seed);
    this.man = new HumanBody({ ...def, scale: 1 }, seed);
    this.man.mounted = true;
    this.root.add(this.horse.root);
    this.man.anim.grounded = true;
    this.saddle();
    this.man.anim.stirrup = new THREE.Vector3(...STEED.ankle);
    this.root.scale.setScalar(def.scale);
    this.scale = def.scale;
    this.height = 2.5 * def.scale;
    this.radius = 0.75 * def.scale;
    this.armored = this.man.armored;
    castsDynamic(this.root);
  }

  private readonly scale: number;
  /** On his own feet: the horse is off on its own (`loose`), and comes when it is called. */
  afoot = false;
  private called = false;

  private saddle(): void {
    this.horse.seat!.add(this.man.root);
    // sit the hips on the saddle
    this.man.root.position.set(0, -STEED.seatDrop, 0);
    this.man.root.rotation.set(0, 0, 0);
    this.man.mounted = true;
    this.man.anim.play('ride');
    this.man.anim.seated = 1;
  }

  unseat(): void {
    if (this.thrown || this.afoot || this.horse.dead) return;
    this.root.updateMatrixWorld(true);
    // (it bolts the way it was going)
    this.loose = new LooseMare(this.horse, this.ground, BOLTS);
    this.called = false;
    this.afoot = true;
    this.horse.act('rear', 0.15, 0.9);
    this.root.add(this.man.root);
    this.man.root.position.set(0, 0, 0);
    this.man.root.rotation.set(0, 0, 0);
    this.man.mounted = false;
    this.man.anim.stop('ride');
    this.man.anim.seated = 0;
    this.man.anim.reins = 0;
    this.man.anim.post = this.man.anim.forward = this.man.anim.bank = 0;
    this.height = this.man.height * this.scale;
    this.radius = this.man.radius * this.scale;
  }

  whistle(): void {
    this.called = true;
  }

  /** Beside him: he is up. Where the horse stands goes in `out`, and which way it faces comes back. */
  remount(out: THREE.Vector3, now = false): number | null {
    if (!this.afoot || this.thrown || !(this.called || now) || !this.loose) return null;
    const { at, yaw } = this.loose;
    this.root.getWorldPosition(_h);
    if (now) out.copy(_h);
    else if (Math.hypot(at.x - _h.x, at.z - _h.z) > MOUNTS || Math.abs(at.y - _h.y) > 1.2) return null;
    if (!now) out.copy(at);
    this.afoot = this.called = false;
    this.loose = undefined;
    this.horse.load(1);
    this.horse.root.position.set(0, 0, 0);
    this.horse.root.rotation.set(0, 0, 0);
    this.saddle();
    this.height = 2.5 * this.scale;
    this.radius = 0.75 * this.scale;
    return yaw;
  }

  setMove(speed: number, turn: number, moveAngle = 0): void {
    if (this.afoot) {
      this.man.setMove(speed, turn, moveAngle);
      return;
    }
    this.horse.speed = speed;
    this.horse.turn = turn;
    this.man.anim.speed = 0;
  }

  attack(a: Attack): void {
    if (a.kind === 'charge') this.horse.act('rear', a.windup, 0.3);
    else if (a.kind !== 'rope') this.man.attack(a);
  }

  aim(amount: number, pitch: number): void {
    this.man.aim(amount, pitch);
  }

  fire(): void {
    this.man.fire();
  }

  setAir(): void {}
  setSunk(): void {}

  flinch(strength: number, from = 0): void {
    this.man.flinch(strength, from);
    if (this.afoot) return;
    this.horse.flinch(strength * 0.5);
    this.horse.material.uniforms.uFlash!.value = Math.min(0.6, 0.2 + strength);
  }

  stagger(from = 0): void {
    if (this.afoot) {
      this.man.stagger(from);
      return;
    }
    this.horse.act('rear', 0.3, 0.6);
    this.man.flinch(1);
  }

  /** (Only on his feet: mob.ts does not knock down a man in a saddle.) */
  fall(from: number): void {
    if (this.afoot) this.man.fall(from);
  }

  rise(): void {
    if (this.afoot) this.man.rise();
  }

  daze(on: boolean): void {
    if (this.afoot) this.man.daze(on);
    else if (on) this.stagger();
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
    this.man.die(0);
  }

  die(from: number, weak = false, head = false): void {
    if (this.thrown) return;
    // (already on his own feet: he falls like any man, and his horse goes on by itself)
    if (this.afoot) return this.man.die(from, weak, head);
    this.fallFromSaddle(from, weak, head);
    this.loose = new LooseMare(this.horse, this.ground);
  }

  /** The chase keeps the empty saddle on its route. A loose mare chooses her own way. */
  fallFromSaddle(from: number, weak = false, head = false): void {
    if (this.thrown) return;
    this.thrown = true;
    saddleFall(this.man.human, this.man.anim, this.root, this.horse.seat!, from, this.horse.speed);
    this.man.mounted = false;
    this.man.die(from, weak, head);
  }

  update(dt: number): void {
    const horse = this.horse;
    const a = this.man.anim;
    if (this.called) this.loose?.come(this.root.getWorldPosition(_h));
    this.loose?.update(dt);
    horse.update(dt);
    if (this.afoot) {
      this.man.update(dt);
      return;
    }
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
    forget(this.man);
    disposeTree(this.root, this.materials);
  }
}

export function buildBody(def: EnemyDef, seed: number, ground?: RunGround): Body {
  if (def.brain === 'rider') return new RiderBody(def, seed, ground);
  if (def.rig === 'humanoid') return new HumanBody(def, seed);
  if (def.id === 'boss_silver_queen') return wild(def.id).queen();
  const body = new CreatureBody(def, seed);
  if (body.wyrm?.canyon) body.wyrm.canyon.floor = ground;
  return body;
}
