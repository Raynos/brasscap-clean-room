// The drifter's horse: Kessler's bay. Whistled up from just out of view,
// ridden with real weight (walk, trot, canter, a gallop on a stamina that
// refills), jumped, reined in, shot from, and left at a gallop beside the
// train. The numbers that make the feel live in horse-logic.ts.
//
// Timing: everything runs in `update`, after the drifter has moved. The
// horse moves her own capsule (Rapier's character controller, the drifter's
// collision groups), then the rider is set on the saddle and a small hidden
// "stirrup floor" collider is put under the rider's boots. Rapier refreshes
// it in this frame's step, so next frame the drifter's own controller stands
// on it: grounded, no fall, no landings, exactly where the seat is.
import { turn, type Turns } from '../chars/pace';
import * as THREE from 'three';
import { tier } from '../base/tier';
import { ease, fall } from './frames';
import { B } from '../chars/humanoid';
import { forwardSeat } from '../chars/gait';
import { STEED, STEEDS, Steed } from '../chars/steed';
import { MareSeat } from '../chars/mareSeat';
import { TACK_FLAG, tackOf } from './data/tack';
import { HorseRefuge } from './horse-refuge';
import { MareHearing } from '../chars/mareLife';
import { bus } from '../core/events';
import { input } from '../input';
import { hintDevice } from '../ui/hint-device';
import { GROUPS_PLATFORM, GROUPS_PLAYER, QUERY_WORLD_ONLY, RAPIER } from '../physics/physics';
import { castsDynamic } from '../render/shadows';
import { RIVER_Y } from '../world/layout';
import type { Game, System } from './game';
import {
  HORSE,
  approach,
  arc,
  arriveSpeed,
  clamp,
  gaitOf,
  isWinded,
  leapHeight,
  leapY,
  jumpVelocity,
  lerp,
  pickSide,
  refusesDrop,
  reins,
  riderPost,
  slopeScale,
  smooth,
  spotsBehind,
  steer,
  stepStamina,
  tooDeep,
  turnCap,
  wadeScale,
  waterDepth,
  wantedSpeed,
  wrap,
  type Gait,
  type Leap,
} from './horse-logic';
import { MOVE } from './player';
import { Stride, type StrideAsk, type VaultPath } from '../physics/stride';
import { vaultTime, vaultX, vaultY } from './stride-logic';


const RADIUS = 0.5;
const HALF = 0.55;
const CENTER = RADIUS + HALF;
/** The seated drifter's feet hang this far under the seat (as the enemy riders sit). */
const SEAT_DROP = STEED.seatDrop;
const ANKLE = new THREE.Vector3(...STEED.ankle);
/** Reined in from at least this fast (m/s), the stop ends in a half rear. */
const HARD_STOP = 9.5;
const FLOOR_HALF = 0.06;
const MOUNT_REACH = 2.8;
/** The mount button reaches further than the prompt: a run and a vault (she stops short at 3 m when called). */
const BUTTON_REACH = 6.5;
const VAULT_T = 0.42;
/** Camera boom in the saddle: a horse and a rider need more frame. */
const BOOM = 5.6;
/** Beyond this she is parked (and hidden): the rock is only solid near the drifter. */
const SIM_RANGE = 140;
/** Beyond this, left behind, she quietly finds her way back to somewhere near. */
const REHOME_RANGE = 190;
/** Called from closer than this, with a clear run, she comes from where she stands. */
const COME_RANGE = 45;
const UNSEEN = 26;
const STOP_SHORT = 3;
const DEG = Math.PI / 180;

type State = 'idle' | 'come' | 'vault' | 'ridden' | 'peel';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _d = new THREE.Vector3();
const _seat = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _down = new THREE.Vector3(0, -1, 0);
const _t3 = { x: 0, y: 0, z: 0 };

/** The highest thing she takes by herself, metres; asked, she jumps higher. */
const OVER = 1.25;
const _ask: StrideAsk = { dt: 0, groups: GROUPS_PLAYER, push: false, vaultAfter: 0 };
const _at = new THREE.Vector3();
/** How far off she looks for an edge along a way she might take, metres. */
const RIM_LOOK = [1.4, 2.6, 4, 5.5];

export class Horse implements System {
  /** The animal, saddled (its `seat` is where the drifter sits). */
  body: Steed;
  /** What a toast calls the one that is out. */
  private called = 'the bay';
  /** Asked as one goes to mount: true, and this one steps off (Major, until he is won over: extras/major.ts). */
  wary: (() => boolean) | null = null;
  private rider = new MareSeat();
  private hearing = new MareHearing();
  /** Hooves (ground under her), world. */
  readonly pos = new THREE.Vector3();
  /** Horizontal velocity, m/s. */
  readonly vel = new THREE.Vector3();
  /** Heading: forward = (sin yaw, 0, cos yaw). */
  yaw = 0;
  /** Speed along the heading she is asking of her legs, m/s. */
  speed = 0;
  /** Turning, rad/s (+ = left). */
  yawRate = 0;
  /** Gallop wind, 0..1. */
  stamina = 1;
  winded = false;
  grounded = true;
  state: State = 'idle';
  /** In the world (she exists once she is yours and has been placed). */
  present = false;

  private g: Game;
  private cheat: boolean;
  private wasOwned: boolean;
  private rb: RAPIER.RigidBody;
  private collider: RAPIER.Collider;
  private ctrl: RAPIER.KinematicCharacterController;
  private floor: RAPIER.Collider;
  private notFloor: (c: RAPIER.Collider) => boolean;
  /** Along, round and over what is in her way: the drifter's own helper. */
  private stride: Stride;
  /** Going over something by herself: seconds in, of how many. */
  private leap: { path: Leap; h: number; rise: number; all: number; t: number; speed: number } | null = null;
  private feelT = 0;
  /** Seconds left of leaning on something: meanwhile the reins say where she is trying to go, and her body turns along it. */
  private lean = 0;
  /** The side she swerves to along a rim (+1 left), and how long that holds; and how long a wall has had her stopped. */
  private rim: -1 | 0 | 1 = 0;
  private rimT = 0;
  private wallT = 0;
  private hungT = 0;
  /** Turned aside by a wall met square on: which way (+1 toward +yaw), and for how long yet. */
  private veer: -1 | 1 = 1;
  /** How far off the way asked she turns to get along a wall met square on, degrees. */
  private veerBy = 55;
  /** The pace the stick asks for whichever way it points, up to a trot, m/s. */
  private pace = 0;
  private veerT = 0;
  private promptAt = { x: 0, y: -999, z: 0 };
  private vy = 0;
  private fall = 0;
  private sinceGround = 0;
  private moved = 0;
  private pitch = 0;
  private skidding = false;
  private refused = false;
  private jumpQueued = 0;
  private jumpCd = 0;
  private holdT = 0;
  private chargeT = 0;
  private vaultT = 0;
  private hurry = false;
  private lastWant = 0;
  private twist = 0;
  private riderYaw = 0;
  private wide = 0;
  private readonly carried = new THREE.Vector3();
  private coveredHere = false;
  private depth = 0;
  private envT = 0;
  private skidFx = 0;
  private skidFrom = 0;
  private splashT = 0;
  private callCd = 0;
  private voiceCd = 0;
  private appearT = 0;
  private farT = 0;
  private rehomeQueued = false;
  private comeMax = 0;
  private comeT = 0;
  private comeDist = 0;
  private stuck = 0;
  private rehomed = false;
  /** Asked for as she came: the drifter swings up when she is in reach. */
  private eager = false;
  private refuge = new HorseRefuge();
  private peelT = 0;
  private peelSpeed = 0;
  private peelYaw = 0;
  private grazeT = 4;
  private grazing = false;
  private hudUsed = -1;

  constructor(g: Game) {
    this.g = g;
    this.cheat = new URLSearchParams(location.search).has('horse');
    this.body = new Steed(STEEDS.horse_bay!, 1);
    this.body.root.rotation.order = 'YXZ';
    this.body.root.visible = false;
    castsDynamic(this.body.root);
    g.gfx.scene.add(this.body.root);
    const dress = (): void => {
      const tack = tackOf(g.state.save.flags[TACK_FLAG])?.tack;
      if (tack) this.body.dress({ ...tack, bought: true });
    };
    dress();
    bus.on('item:used', ({ itemId }) => { if (tackOf(itemId)) dress(); });

    const w = g.physics.world;
    this.rb = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -400, 0));
    this.collider = w.createCollider(RAPIER.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(GROUPS_PLAYER), this.rb);
    const c = w.createCharacterController(0.03);
    c.setUp({ x: 0, y: 1, z: 0 });
    c.setMaxSlopeClimbAngle(44 * DEG);
    c.setMinSlopeSlideAngle(40 * DEG);
    c.enableAutostep(0.5, 0.25, false);
    c.enableSnapToGround(0.5);
    c.setApplyImpulsesToDynamicBodies(false);
    this.ctrl = c;
    // the rider's boots stand on this (a platform, so the drifter's controller sees it)
    this.floor = w.createCollider(RAPIER.ColliderDesc.cuboid(0.28, FLOOR_HALF, 0.3).setTranslation(0, -400, 0).setCollisionGroups(GROUPS_PLATFORM));
    this.floor.setEnabled(false);
    const floorHandle = this.floor.handle;
    this.notFloor = (col) => col.handle !== floorHandle;
    this.stride = new Stride(g.physics, { ctrl: c, collider: this.collider, radius: RADIUS, half: HALF, centre: CENTER, stepUp: 0.5, over: OVER, skip: this.notFloor });

    g.rpg.interact.add({
      id: 'horse:mount',
      pos: this.promptAt,
      radius: MOUNT_REACH,
      label: 'Mount',
      icon: 'mount',
      kind: 'horse',
      priority: 0.25,
      enabled: () => this.canMount(false),
      use: () => this.mount(),
    });

    // Keep the horse-head action in the same place on the ride. Every
    // nearby interaction still wins, including the person being chased.
    g.rpg.interact.add({
      id: 'horse:dismount', pos: g.player.pos, radius: 1, kind: 'horse',
      label: 'Dismount', icon: 'mount', priority: -3,
      enabled: () => this.mounted, use: () => this.dismount(),
    });

    this.wasOwned = this.owned;
    bus.on('travel:used', () => (this.rehomeQueued = true));
    bus.on('player:respawned', () => (this.rehomeQueued = true));
    bus.on('sfx', ({ name, pos }) => {
      if (name.startsWith('shot_') || name === 'enemy_shot' || name === 'explosion' || name === 'hammer_cock')
        this.hearing.hear(this.body, pos ?? g.player.pos);
    });
  }

  // ------------------------------------------------------------------ public

  /** Kessler's bay is yours once The Lazy K is done (or with ?horse). */
  get owned(): boolean {
    const st = this.g.state;
    return this.cheat || !!st.getFlag('has_horse') || !!st.getFlag('script:horse:granted');
  }

  /** The drifter is in the saddle. */
  get mounted(): boolean {
    return this.state === 'ridden';
  }

  get gait(): Gait {
    return gaitOf(this.speed);
  }

  /** The mount button: mount when she is at hand, step down when riding, whistle otherwise. */
  toggle(): void {
    if (this.mounted) this.dismount();
    else if (this.canMount(true)) this.mount();
    else if (this.state === 'come') this.eager = true; // (pressed again as she comes: up as soon as she is near enough)
    else this.call();
  }

  /** Another body on the same legs: whichever of the drifter's two is out. `at`: led out to there. */
  become(body: Steed, called: string, at?: { x: number; z: number; yaw: number }): void {
    if (this.mounted || this.state === 'vault') return;
    this.body.root.visible = false;
    this.body = body;
    this.called = called;
    this.state = 'idle';
    body.root.visible = this.present;
    if (at) this.warp(at.x, this.g.terrain.heightAt(at.x, at.z), at.z, at.yaw);
    else if (this.present) this.pose(0, 0);
  }

  /** Whistle: she runs up from where she is, or from just out of view. */
  call(): void {
    const g = this.g;
    const pl = g.player;
    if (!this.owned || this.state === 'ridden' || this.state === 'vault') return;
    if (pl.mode === 'dead' || g.state.dead || this.callCd > 0) return;
    this.callCd = 1.2;
    this.hearing.hear(this.body, pl.pos);
    if (this.covered(pl.pos.x, pl.pos.y, pl.pos.z)) {
      bus.emit('toast', { text: 'No horse will come down here. Whistle under open sky.', kind: 'warn' });
      return;
    }
    if (g.train.riding || g.train.driving) {
      bus.emit('toast', { text: `${this.called === 'Major' ? 'He' : 'She'} cannot reach you on the train.`, kind: 'warn' });
      return;
    }
    const dist = this.present ? Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) : Infinity;
    this.refuge.reset(3);
    if (dist < 6) {
      this.voice('snort', 0.7);
      return;
    }
    _v.set(this.pos.x, this.pos.y + 1.4, this.pos.z);
    _w.set(pl.pos.x, pl.pos.y + 1.4, pl.pos.z);
    // (from out of the drifter's sight and a way off, she comes the short way: nobody sees where from)
    const unseen = dist > UNSEEN && Math.abs(wrap(Math.atan2(this.pos.x - pl.pos.x, this.pos.z - pl.pos.z) - g.cam.yaw)) > 1.1;
    if (unseen && this.bringIn()) {
      /* on her way */
    } else if (dist < COME_RANGE && this.body.root.visible && Math.abs(this.pos.y - pl.pos.y) < 6 && g.physics.lineOfSight(_v, _w)) {
      this.come();
      this.voice('whinny', 0.8);
    } else if (!this.bringIn()) {
      bus.emit('toast', { text: 'No open ground here for a horse.', kind: 'warn' });
      return;
    }
    bus.emit('toast', { text: `You whistle for ${this.called}`, kind: 'info' });
  }

  /** Vault into the saddle. */
  mount(): void {
    if (!this.canMount(false)) return;
    if (this.wary?.()) {
      this.eager = false;
      this.voice('snort', 0.8);
      this.body.rearHeight = 0.35;
      this.body.act('rear', 0.2, 0.45);
      return;
    }
    const pl = this.g.player;
    this.hurry = this.speed > 4 || this.g.mobs.inCombat > 0;
    this.refuge.reset();
    this.state = 'vault';
    this.body.root.updateMatrixWorld(true);
    this.body.seat!.getWorldPosition(_seat);
    // a longer run-up from further off, never a teleport
    const T = Math.min(0.8, Math.max(VAULT_T, Math.hypot(_seat.x - pl.pos.x, _seat.z - pl.pos.z) / 8.5));
    this.vaultT = T;
    const side = (pl.pos.x - this.pos.x) * Math.cos(this.yaw) - (pl.pos.z - this.pos.z) * Math.sin(this.yaw);
    this.rider.begin(true, side, T);
    const a = arc(_seat.x - pl.pos.x, _seat.y - SEAT_DROP - pl.pos.y, _seat.z - pl.pos.z, T, MOVE.gravity);
    pl.launch(a.vx, a.vy, a.vz, T + 0.3);
  }

  /** Step down to whichever side is free (the near side by habit). */
  dismount(): void {
    if (this.state !== 'ridden') return;
    const g = this.g;
    const pl = g.player;
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const left = this.landing(fz, -fx, 1.3);
    const right = left === null ? this.landing(-fz, fx, 1.3) : null;
    const back = left === null && right === null ? this.landing(-fx, -fz, 2.0) : null;
    const side = pickSide(left !== null, right !== null, back !== null);
    let tx = this.pos.x;
    let tz = this.pos.z;
    let ty = this.pos.y;
    if (side === 1 || side === -1) {
      tx += fz * side * 1.3;
      tz += -fx * side * 1.3;
      ty = (side === 1 ? left : right)!;
    } else if (side === 0) {
      tx -= fx * 2.0;
      tz -= fz * 2.0;
      ty = back!;
    }
    this.unseat();
    const T = 0.38;
    if (side === 1 || side === -1) this.rider.begin(false, side, T);
    const a = arc(tx - pl.pos.x, ty - pl.pos.y, tz - pl.pos.z, T, MOVE.gravity);
    pl.launch(a.vx + this.vel.x * 0.7, a.vy, a.vz + this.vel.z * 0.7, T + 0.25);
  }

  /**
   * Leave the saddle for something else (the train's "Jump aboard"): no
   * side-step, the drifter's arc is the caller's. She gallops on a few
   * seconds, then peels away from the line.
   */
  leapFrom(): void {
    if (this.state !== 'ridden') return;
    this.unseat();
    this.peel();
  }

  /** A cavalry charge from the saddle: she bursts past the gallop for `seconds`. */
  charge(seconds: number): void {
    if (!this.mounted) return;
    this.chargeT = seconds;
    this.speed = Math.max(this.speed, HORSE.canter);
    this.holdT = 0;
    this.voice('whinny', 0.9);
  }

  /** At the start of a race, with the drifter up: there, facing that way, and held till the word. */
  line(x: number, z: number, yaw: number, secs: number): void {
    if (!this.mounted) return;
    this.warp(x, this.g.terrain.heightAt(x, z), z, yaw);
    this.holdT = secs;
    this.pose(0, 0);
    this.seatRider(0);
  }

  /** The word: she may go. */
  letGo(): void {
    this.holdT = 0;
  }

  /** Bring her quietly to the drifter's side (fast travel, waking up). */
  rehome(): void {
    this.rehomeQueued = true;
  }

  // ------------------------------------------------------------------ frame

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;
    this.callCd -= dt;
    this.voiceCd -= dt;
    const owned = this.owned;
    if (owned && !this.present) this.appear(dt);
    if (input.pressed('mount')) {
      if (!owned) bus.emit('toast', { text: 'You have no horse. Not yet.', kind: 'warn' });
      else if (this.present) this.toggle();
    }
    if (!this.present) return;
    if (this.rehomeQueued) {
      this.rehomeQueued = false;
      if (this.state !== 'ridden' && this.state !== 'vault' && pl.mode !== 'dead') this.placeNear();
    }
    this.envT -= dt;
    if (this.envT <= 0) {
      this.envT = 0.3;
      this.coveredHere = this.covered(this.pos.x, this.pos.y, this.pos.z);
    }
    this.depth = this.grounded ? waterDepth(this.pos.y, RIVER_Y, this.coveredHere) : 0;

    if (this.state === 'ridden') this.ride(dt);
    else this.loose(dt);
    if (pl.mode !== 'dead') this.rider.pose(dt, this.body, pl.human, pl.anim, this.mounted, this.state === 'vault');

    this.promptAt.x = this.pos.x;
    this.promptAt.y = this.pos.y;
    this.promptAt.z = this.pos.z;
    if (this.mounted) {
      const used = Math.round((1 - this.stamina) * 100) / 100;
      if (used !== this.hudUsed) {
        this.hudUsed = used;
        g.hud.cooldown('mount', used);
      }
    }
  }

  // ------------------------------------------------------------------ riding

  private ride(dt: number): void {
    const g = this.g;
    const pl = g.player;
    const cam = g.cam;
    if (pl.mode === 'dead' || g.state.dead) {
      // thrown: the body goes down beside her
      this.unseat();
      this.rear();
      this.loose(dt);
      return;
    }
    if (pl.mode === 'leap') {
      // launched off by something else (a rope, a blast): she runs on
      this.unseat();
      this.peel();
      this.loose(dt);
      return;
    }
    pl.mode = 'ride';
    // teleported in the saddle (fast travel): she comes too
    if (pl.pos.distanceToSquared(this.carried) > 16) this.warp(pl.pos.x, pl.pos.y, pl.pos.z, pl.yaw);

    const aiming = cam.fpTarget > 0.5;
    const mag = Math.hypot(input.moveX, input.moveY);
    const r = reins({ yaw: this.yaw, speed: this.speed, camYaw: cam.yaw, mx: input.moveX, my: input.moveY, sprint: input.sprinting, winded: this.winded, cruise: aiming ? this.lastWant : null });
    if (mag >= 0.12) this.lastWant = r.speed;
    else if (!aiming) this.lastWant = 0;
    let want = r.speed;
    let dYaw = r.dYaw;
    this.pace = mag >= 0.12 ? Math.min(HORSE.trot, wantedSpeed(Math.min(1, mag), false, this.winded)) : 0;
    if (this.winded) want = Math.min(want, HORSE.canter);
    if (this.chargeT > 0) {
      want = HORSE.charge;
      dYaw *= 0.6;
    }
    if (this.holdT > 0) {
      want = 0;
      dYaw = 0;
    }
    if (input.pressed('jump')) this.jumpQueued = HORSE.coyote;
    const still = 1 - ease(0.1, dt);
    this.body.lookYaw *= still;
    this.body.lookPitch *= still;
    this.drive(dt, dYaw, want, true);

    const galloping = this.grounded && this.chargeT <= 0 && this.speed > HORSE.canter + 0.8;
    this.stamina = stepStamina(this.stamina, galloping, this.speed, dt);
    const was = this.winded;
    this.winded = isWinded(this.stamina, was);
    if (this.winded && !was) {
      bus.emit('toast', { text: 'She is blown. Ease her down a while.', kind: 'warn' });
      this.voice('snort', 1);
    }

    this.seatRider(dt);
    this.follow(dt, aiming);
  }

  /** Sit the drifter on the saddle, square to her (a swing may twist them a little). */
  private seatRider(dt: number): void {
    const g = this.g;
    const pl = g.player;
    const a = pl.anim;
    this.body.seat!.getWorldPosition(_seat);
    const x = _seat.x;
    const y = _seat.y - SEAT_DROP;
    const z = _seat.z;
    pl.carry(x, y, z, 0);
    const oneShot = a.isPlaying();
    if (oneShot && pl.yaw !== this.riderYaw) this.twist = clamp(wrap(pl.yaw - this.yaw), -0.6, 0.6);
    else if (!oneShot) this.twist *= Math.exp(-dt * 6);
    pl.yaw = this.yaw + this.twist;
    this.riderYaw = pl.yaw;
    pl.vel.x = 0;
    pl.vel.z = 0;
    // knocks and shoves land on the horse
    if (pl.impulse.lengthSq() > 0) {
      this.vel.x += pl.impulse.x * 0.3;
      this.vel.z += pl.impulse.z * 0.3;
      pl.impulse.set(0, 0, 0);
    }
    pl.lunge = 0;
    pl.platformVel.set(0, 0, 0);
    const root = pl.human.root;
    root.position.copy(pl.pos);
    root.rotation.y = pl.yaw;
    _t3.x = x;
    _t3.y = y - FLOOR_HALF;
    _t3.z = z;
    this.floor.setTranslation(_t3);
    this.carried.copy(pl.pos);
    a.seated = 1;
    a.stirrup = ANKLE;
    a.reins = 1;
    a.reinGive = this.body.reinGive;
    // up with the bounce of the trot, down on the next beat
    a.post = riderPost(this.body.speed, (this.body.stride - 0.22) * Math.PI * 2);
    // (back against the reins when she slides, into her neck when she goes up)
    a.forward = lerp(forwardSeat(this.body.speed), -0.7, this.body.sliding) + this.body.rearing * 0.7;
    // the player's own update eases bank toward zero before it is drawn; aim a little high
    a.bank = clamp(-this.yawRate * this.speed * 0.012, -0.3, 0.3) / 0.87;
    if (!a.isPlaying('ride')) a.play('ride', { exclusive: false });
    this.body.reinTo(pl.human.rig.bones[B.handL]!, root, a.reinHold);
  }

  /** The camera drifts in behind her when the look stick is left alone; the lens opens at a gallop. */
  private follow(dt: number, aiming: boolean): void {
    const cam = this.g.cam;
    if (!aiming && this.speed > 3 && this.grounded) cam.director.follow('ride', this.yaw, 1.3 * smooth(3, HORSE.gallop, this.speed), dt, { after: 1.1 });
    const wide = (aiming ? 0 : 4.5) * smooth(8, HORSE.gallop + 1, this.speed) + (this.chargeT > 0 ? 3 : 0);
    this.wide += (wide - this.wide) * (1 - Math.exp(-dt * 3));
    cam.fovPunch = Math.max(cam.fovPunch, this.wide);
  }

  private sit(): void {
    const g = this.g;
    const pl = g.player;
    const a = pl.anim;
    this.state = 'ridden';
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    this.floor.setEnabled(true);
    g.cam.director.ask('horse', { rank: 'ride', arm: BOOM });
    a.play('ride', { exclusive: false });
    this.twist = 0;
    this.riderYaw = pl.yaw;
    this.lastWant = 0;
    this.hudUsed = -1;
    this.body.root.updateMatrixWorld(true);
    this.seatRider(0);
    this.body.load(1);
    bus.emit('mount:changed', { mounted: true });
    if (this.hurry) this.rear();
    else this.voice('snort', 0.6);
  }

  /** Out of the saddle: the floor goes, the legs come down, the boom comes back. */
  private unseat(): void {
    const g = this.g;
    const pl = g.player;
    const a = pl.anim;
    this.state = 'idle';
    this.floor.setEnabled(false);
    a.seated = 0;
    a.post = 0;
    a.forward = 0;
    a.reins = 0;
    a.stirrup = null;
    a.stop('ride');
    this.body.load(-0.7);
    if (pl.mode === 'ride') pl.mode = 'move';
    g.cam.director.drop('horse');
    this.twist = 0;
    this.chargeT = 0;
    this.lastWant = 0;
    this.wide = 0;
    g.hud.cooldown('mount', 0);
    bus.emit('mount:changed', { mounted: false });
  }

  /** Ground beside her the drifter can step down onto (y), or null. */
  private landing(dx: number, dz: number, reach: number): number | null {
    const ph = this.g.physics;
    const tx = this.pos.x + dx * reach;
    const tz = this.pos.z + dz * reach;
    const gy = ph.groundY(tx, this.pos.y + 2, tz, 4);
    if (!(gy > -Infinity) || Math.abs(gy - this.pos.y) > 1.3) return null;
    if (tooDeep(waterDepth(gy, RIVER_Y, this.coveredHere))) return null;
    _v.set(this.pos.x, this.pos.y + 1.25, this.pos.z);
    _w.set(dx, 0, dz);
    if (ph.sphereCast(_v, _w, 0.3, reach) < reach - 0.05) return null;
    return gy;
  }

  // ------------------------------------------------------------------ loose

  private readonly turns: Turns = {};

  private loose(dt: number): void {
    const g = this.g;
    const pl = g.player;
    const dx = pl.pos.x - this.pos.x;
    const dz = pl.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    // far away: parked out of sight, and fetched back near once well behind
    if (dist > SIM_RANGE && this.state !== 'come' && this.state !== 'vault') {
      this.state = 'idle';
      this.speed = 0;
      this.vel.set(0, 0, 0);
      this.body.root.visible = false;
      if (dist > REHOME_RANGE) {
        this.farT -= dt;
        if (this.farT <= 0) {
          this.farT = 2;
          if (pl.mode === 'move' && pl.grounded && !this.covered(pl.pos.x, pl.pos.y, pl.pos.z)) this.bringIn(false, false);
        }
      }
      return;
    }
    this.body.root.visible = true;

    switch (this.state) {
      case 'vault': {
        this.drive(dt, 0, 0, false);
        this.vaultT -= dt;
        if (pl.mode === 'dead' || g.state.dead) this.state = 'idle';
        else if (this.vaultT <= 0) this.sit();
        break;
      }
      case 'come': {
        this.body.alert = 1;
        this.look(0, 0, dt);
        let want = arriveSpeed(dist, STOP_SHORT, HORSE.stop * 1.5);
        const dYaw = dist > STOP_SHORT ? wrap(Math.atan2(dx, dz) - this.yaw) : 0;
        if (Math.abs(dYaw) > 0.6 && this.speed < HORSE.trot) {
          // called from behind her: round on her hocks first, not in a wide ring
          this.yaw = wrap(this.yaw + clamp(dYaw, -dt * 3.6, dt * 3.6));
          want = HORSE.walk;
        }
        this.drive(dt, dYaw, want, false);
        this.comeMax = Math.max(this.comeMax, this.speed);
        if (this.eager && this.canMount(true)) {
          this.mount();
          break;
        }
        this.comeT += dt;
        if (this.comeT > 1.5) {
          this.comeT = 0;
          this.stuck = this.comeDist - dist < 1 && dist > STOP_SHORT + 1.5 ? this.stuck + 1 : 0;
          this.comeDist = dist;
          if (this.stuck >= 2) {
            this.stuck = 0;
            if (this.rehomed || !this.bringIn(true)) {
              this.state = 'idle';
              bus.emit('toast', { text: `${this.called === 'Major' ? 'Major' : 'The bay'} cannot find a way to you.`, kind: 'warn' });
            }
          }
        }
        if (dist < STOP_SHORT + 0.8 && this.speed < 0.8) {
          this.state = 'idle';
          if (this.comeMax > HORSE.canter) this.rear();
          else this.voice('snort', 0.7);
        }
        break;
      }
      case 'peel': {
        this.look(0, 0, dt);
        this.peelT += dt;
        if (this.peelT < 2.5) this.drive(dt, 0, this.peelSpeed, false);
        else if (this.peelT < 6) this.drive(dt, wrap(this.peelYaw - this.yaw), this.peelT < 4 ? HORSE.canter : HORSE.trot, false);
        else {
          this.state = 'idle';
          this.drive(dt, 0, 0, false);
        }
        break;
      }
      default: {
        // (standing about and far off, or behind the lens, a phone has her listen, look and stand in her turn, as it does the townspeople)
        const t = turn(this.turns, dt, dist, 3, this.body.root, this.pos, dist < 12 || this.speed > 0.01 || !this.grounded);
        if (t < 0) break;
        if (this.shy(t, dist)) break;
        this.idle(t, dist, dx, dz);
        this.drive(t, 0, 0, false);
      }
    }
  }

  private refugeGround = (x: number, z: number) => this.ground(x, z, this.g.player.pos.y, true);

  private shy(dt: number, dist: number): boolean {
    const r = this.refuge;
    if (!r.step(this.g, dt, this.pos, this.yaw, dist, this.refugeGround)) return false;
    if (r.heard) this.hearing.hear(this.body, r.heard);
    this.body.alert = 1;
    this.grazing = false;
    this.look(0, 0, dt);
    this.drive(dt, wrap(r.yaw - this.yaw), r.speed, false);
    return true;
  }

  /** Standing about: an eye on the drifter when close, grazing when not. */
  private idle(dt: number, dist: number, dx: number, dz: number): void {
    this.body.alert = dist < 12 ? 0.7 : 0;
    if (dist < 12) {
      this.look(clamp(wrap(Math.atan2(dx, dz) - this.yaw), -1, 1), 0, dt);
      this.grazing = false;
    } else {
      this.grazeT -= dt;
      if (this.grazeT <= 0) {
        this.grazing = !this.grazing;
        this.grazeT = this.grazing ? 6 + Math.random() * 5 : 3 + Math.random() * 3;
        if (!this.grazing && dist < 30 && Math.random() < 0.5) this.voice('snort', 0.5);
      }
      this.look(0, this.grazing ? 1.5 : 0, dt);
    }
  }

  private look(yaw: number, pitch: number, dt: number): void {
    const k = 1 - Math.exp(-dt * 3);
    this.body.lookYaw += (yaw - this.body.lookYaw) * k;
    this.body.lookPitch += (pitch - this.body.lookPitch) * k;
  }

  private come(): void {
    this.refuge.reset(3);
    this.state = 'come';
    this.comeMax = this.speed;
    this.comeT = 0;
    this.comeDist = Infinity;
    this.stuck = 0;
    this.rehomed = false;
    this.eager = false;
  }

  private peel(): void {
    this.state = 'peel';
    this.peelT = 0;
    this.peelSpeed = this.speed;
    // away from the line: turn from whichever side the nearest car is on
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    let side = 1;
    let best = Infinity;
    for (const v of this.g.train.vehicles) {
      const ex = v.pos.x - this.pos.x;
      const ez = v.pos.z - this.pos.z;
      const d2 = ex * ex + ez * ez;
      if (d2 < best) {
        best = d2;
        side = fz * ex - fx * ez > 0 ? -1 : 1;
      }
    }
    this.peelYaw = this.yaw + side * 0.9;
  }

  /** First time she is yours: earned just now, she runs up; on a loaded game she is simply there. */
  private appear(dt: number): void {
    const g = this.g;
    const pl = g.player;
    this.appearT -= dt;
    if (this.appearT > 0) return;
    this.appearT = 1;
    if (g.state.dead || pl.mode === 'dead' || this.covered(pl.pos.x, pl.pos.y, pl.pos.z)) return;
    if (!this.wasOwned) {
      this.wasOwned = true;
      if (this.bringIn(false)) {
        const device = hintDevice(input.device, g.hud.root);
        const call = device === 'touch' ? 'Slide the wheel to Mount.' : device === 'kbm' ? 'Press V to call her.' : 'Use Mount to call her.';
        bus.emit('toast', { text: 'The bay is yours. ' + call, kind: 'quest' });
        return;
      }
    }
    this.placeNear();
  }

  /** Quietly at the drifter's side (left first), facing their way. */
  private placeNear(): boolean {
    const pl = this.g.player;
    const left = pl.yaw + Math.PI / 2;
    for (const s of spotsBehind(pl.pos.x, pl.pos.z, left - Math.PI, [6, 8.5, 11], [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180])) {
      const gy = this.ground(s.x, s.z, pl.pos.y, false);
      if (gy === null) continue;
      this.warp(s.x, gy, s.z, pl.yaw);
      this.state = 'idle';
      return true;
    }
    return false;
  }

  /** From just out of view behind the camera, running in. */
  private bringIn(again = false, run = true): boolean {
    const g = this.g;
    const pl = g.player;
    const radii = run ? [22, 18, 25, 13] : [28, 22];
    for (const s of spotsBehind(pl.pos.x, pl.pos.z, g.cam.yaw, radii)) {
      const gy = this.ground(s.x, s.z, pl.pos.y, true);
      if (gy === null) continue;
      this.warp(s.x, gy, s.z, Math.atan2(pl.pos.x - s.x, pl.pos.z - s.z));
      if (run) {
        this.come();
        this.rehomed = again;
        this.speed = HORSE.canter + 2;
        this.vel.set(Math.sin(this.yaw) * this.speed, 0, Math.cos(this.yaw) * this.speed);
        this.voice('whinny', 0.8);
      } else this.state = 'idle';
      return true;
    }
    return false;
  }

  /** Can a horse stand at (x, z) near height `py`? Returns the ground height, or null. */
  private ground(x: number, z: number, py: number, run: boolean): number | null {
    const ph = this.g.physics;
    const pl = this.g.player;
    // (from over the drifter's hat and no higher, or the first floor met is the roof they are both under: she stood on
    // the station's. From high up only where the hill itself goes up there)
    const land = this.g.terrain.heightAt(x, z);
    const over = land > py + 1.5 ? 10 : 2.4;
    const gy = ph.groundY(x, py + over, z, over + 15);
    if (!(gy > -Infinity) || Math.abs(gy - py) > 4.5) return null;
    // (and on the land, or on the deck they stand on themselves: not on a roof lower down)
    if (gy > land + 0.7 && Math.abs(gy - py) > 0.7) return null;
    if (this.covered(x, gy, z)) return null;
    if (tooDeep(waterDepth(gy, RIVER_Y, false))) return null;
    // open sky (no porch, canopy, car or ledge), nothing in the way of a body
    _v.set(x, gy + 0.3, z);
    if (ph.raycast(_v, _up, 14)) return null;
    _v.set(x, gy + 2.5, z);
    if (ph.sphereCast(_v, _down, 0.6, 1.5) < 1.45) return null;
    if (run) {
      _v.set(x, gy + 1.3, z);
      _w.set(pl.pos.x, py + 1.3, pl.pos.z);
      if (!ph.lineOfSight(_v, _w)) return null;
      for (let k = 1; k < 5; k++) {
        const t = k / 5;
        const ey = lerp(gy, py, t);
        const sy = ph.groundY(lerp(x, pl.pos.x, t), ey + 4, lerp(z, pl.pos.z, t), 9);
        if (!(sy > -Infinity) || Math.abs(sy - ey) > 2.5 || tooDeep(waterDepth(sy, RIVER_Y, false))) return null;
      }
    }
    return gy;
  }

  /** Rock overhead: a mine, a tunnel, a cave. */
  private covered(x: number, y: number, z: number): boolean {
    const over = this.g.terrain.heightAt(x, z) - y;
    if (over > 8) return true;
    if (over < 2) return false;
    _d.set(x, y + 2.2, z);
    return !!this.g.physics.raycast(_d, _up, 40, QUERY_WORLD_ONLY);
  }

  /** While the catch insert hides her, leave the approach to the other saddle open. */
  clearSaddle(bag: THREE.Vector3): void {
    if (!this.present || this.mounted || this.state === 'vault' || this.g.state.dead) return;
    const p = this.g.player.pos;
    if (this.pos.distanceToSquared(p) > 9 * 9 && this.pos.distanceToSquared(bag) > 6 * 6) return;
    const yaw = Math.atan2(bag.x - p.x, bag.z - p.z);
    const sides = spotsBehind(p.x, p.z, yaw, [5, 7, 9], [90, -90, 64, -64, 112, -112]);
    this.waitAt(sides.map(({ x, z }) => ({ x, z, yaw })), p.y);
  }

  /** Left to wait at the first of these places she can stand (feet near `py`), out of the way of a duel. */
  waitAt(spots: readonly { x: number; z: number; yaw: number }[], py: number): boolean {
    if (!this.owned || this.mounted) return false;
    for (const s of spots) {
      const gy = this.ground(s.x, s.z, py, false);
      if (gy === null) continue;
      this.warp(s.x, gy, s.z, s.yaw);
      this.state = 'idle';
      return true;
    }
    return false;
  }

  /** With the drifter in the saddle: both of them there at once (unstuck.ts). */
  setDown(x: number, y: number, z: number): void {
    this.warp(x, y, z, this.yaw);
    this.seatRider(0);
  }

  /** Put her somewhere at once (feet at y), standing. */
  private warp(x: number, y: number, z: number, yaw: number): void {
    this.refuge.reset();
    this.pos.set(x, y, z);
    const gy = this.g.physics.groundY(x, y + 1.5, z, 6);
    if (gy > -Infinity) this.pos.y = gy;
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.fall = 0;
    this.speed = 0;
    this.yawRate = 0;
    this.yaw = yaw;
    this.grounded = true;
    this.skidding = false;
    this.present = true;
    this.leap = null;
    // (nor held by a rear, bending along a rim or turned off a wall from where she was: here she starts afresh)
    this.holdT = this.rimT = this.wallT = this.hungT = this.veerT = this.lean = this.feelT = this.jumpQueued = this.jumpCd = 0;
    this.refused = false;
    this.rim = 0;
    this.veer = 1;
    this.veerBy = 55;
    this.stride.reset();
    this.body.root.visible = true;
    this.coveredHere = false;
    this.envT = 0;
    this.syncBody();
    this.g.physics.world.propagateModifiedBodyPositionsToColliders();
    this.pose(0, 0);
  }

  private syncBody(): void {
    _t3.x = this.pos.x;
    _t3.y = this.pos.y + CENTER + 0.02;
    _t3.z = this.pos.z;
    this.rb.setTranslation(_t3, true);
  }

  // ------------------------------------------------------------------ the legs

  /**
   * One step of her body: read the ground ahead, take up or bleed off speed,
   * turn with weight, jump, and move the capsule.
   */
  private idleT = 0;
  private drive(dt: number, dYaw: number, want: number, ridden: boolean): void {
    const ph = this.g.physics;
    let fx = Math.sin(this.yaw);
    let fz = Math.cos(this.yaw);
    this.jumpCd -= dt;
    this.jumpQueued -= dt;
    this.holdT -= dt;
    this.chargeT -= dt;
    this.sinceGround = this.grounded ? 0 : this.sinceGround + dt;
    if (this.leap) return this.leapStep(dt, ridden);

    // ---- the ground ahead: edges, deep water, the slope
    let refuse = false;
    let brink = false;
    let rise = 0;
    const asked = wrap(this.yaw + dYaw);
    this.rimT -= dt;
    if (this.grounded) {
      const moving = want > 0.3 || this.speed > 0.5;
      const ahead = 1.5 + this.speed * 0.28;
      for (const d of [1.4, ahead]) {
        const gy = this.probe(this.pos.x + fx * d, this.pos.z + fz * d, d);
        if (gy > this.pos.y + d * 1.05 + 0.6) continue; // a wall: the capsule deals with it
        if (moving && (refusesDrop(this.pos.y, gy) || tooDeep(waterDepth(gy, RIVER_Y, this.coveredHere)))) {
          refuse = true;
          if (d === 1.4) brink = true;
        }
        if (d === 1.4 && gy > -Infinity) rise = (gy - this.pos.y) / d;
      }
    }
    // (seen from further off, there is time to bend round it at the pace she is going)
    let early = false;
    if (this.grounded && !refuse && want > 0.3 && this.speed > HORSE.trot - 1) {
      const d = 1.5 + this.speed * 0.6;
      const gy = this.probe(this.pos.x + fx * d, this.pos.z + fz * d, d);
      early = gy <= this.pos.y + d * 1.05 + 0.6 && (refusesDrop(this.pos.y, gy) || tooDeep(waterDepth(gy, RIVER_Y, this.coveredHere)));
    }
    if ((refuse || early || this.rimT > 0 || tooDeep(this.depth)) && want > 0.3 && this.holdT <= 0) {
      // a rim, or deep water: she swerves and goes along it, as she would along a wall; only with no way along does she refuse
      const along = this.alongRim(asked, refuse || early);
      if (along !== null) {
        dYaw = wrap(along - this.yaw);
        // (hard, off her hocks: she is not going over)
        if (refuse || early) this.yaw = wrap(this.yaw + clamp(dYaw, -dt * (refuse ? 4.5 : 2.2), dt * (refuse ? 4.5 : 2.2)));
        want = Math.min(want, refuse ? HORSE.trot : HORSE.canter);
        // (it is the edge that turns her away from the stick, not the rider hauling her round: she keeps a trot. She was reined to a
        // walk by it, and a run ended there with nothing in front of her)
        if (ridden && Math.abs(wrap(along - asked)) > 0.3) want = Math.max(want, this.pace);
        // (on the brink and still pointed at it: she all but stops and turns off it first)
        refuse = refuse && this.speed > (brink ? HORSE.walk : HORSE.trot) && Math.abs(dYaw) > 0.5;
      } else if (refuse) this.rimT = 0;
    }
    if (refuse && !this.refused && this.speed > 6 && this.rimT <= 0) this.rear();
    this.refused = refuse;

    // (along a bank too steep to climb she is not climbing it)
    if (this.lean > 0) rise = Math.min(rise, HORSE.slopeEase);

    // ---- speed
    if (this.grounded) {
      const cap = want * slopeScale(rise) * wadeScale(this.depth) * turnCap(this.speed, this.yawRate);
      // (nobody on her back and called for, she is quicker away and pulls up shorter)
      const r = approach(this.speed, cap, this.state === 'come' ? dt * 1.6 : dt, this.skidding, refuse);
      if (r.skid && !this.skidding) {
        this.skidFrom = this.speed;
        if (ridden) this.g.cam.shake(0.12);
      }
      // hauled up from a flat run she comes off the slide onto her hocks: a half rear, and the drifter keeps the reins
      if (!r.skid && this.skidding && ridden && this.skidFrom > HARD_STOP && r.speed < 2.5 && want < 0.3 && this.holdT <= 0) this.halfRear();
      this.skidding = r.skid;
      this.speed = r.speed;
    }

    // ---- heading, with weight; in the air only a little
    this.yawRate = steer(this.yawRate, dYaw, this.speed, dt, this.grounded ? 1 : 0.25);
    this.yaw = wrap(this.yaw + this.yawRate * dt);
    fx = Math.sin(this.yaw);
    fz = Math.cos(this.yaw);
    // she goes where she points; a fast turn lets the quarters drift
    const grip = lerp(HORSE.gripSlow, HORSE.gripFast, smooth(4, HORSE.gallop, this.speed)) * (this.grounded ? 1 : 0.05);
    const k = 1 - Math.exp(-dt * grip);
    this.vel.x += (fx * this.speed - this.vel.x) * k;
    this.vel.z += (fz * this.speed - this.vel.z) * k;

    // ---- up and down
    if (ridden && this.jumpQueued > 0 && this.sinceGround < HORSE.coyote && this.jumpCd <= 0 && this.holdT <= 0) this.jump();
    this.vy = Math.max(-50, this.vy - HORSE.gravity * dt);
    if (this.grounded && this.vy < 0) this.vy = -2;

    // ---- move the capsule
    _d.set(this.vel.x * dt, this.vy * dt + (this.grounded ? 0 : fall(HORSE.gravity, dt)), this.vel.z * dt);
    this.lean = Math.max(0, this.lean - dt);
    this.veerT -= dt;
    if (this.lean > 0 && this.rimT <= 0 && want > 0.3 && this.grounded) {
      const to = asked + (this.veerT > 0 ? this.veer * this.veerBy * DEG : 0);
      _d.x = Math.sin(to) * this.speed * dt;
      _d.z = Math.cos(to) * this.speed * dt;
    }
    if (this.vy > 0.5) this.ctrl.disableSnapToGround();
    else this.ctrl.enableSnapToGround(0.5);
    // along it, round it or over it (physics/stride.ts, as the drifter): only a wall met square on stops her
    _ask.dt = dt;
    _ask.push = this.grounded && this.speed > 0.4 && want > 0.3 && this.holdT <= 0;
    // (she jumps what is low enough by herself at a trot or better; brought to a stand at it and still pushed on, she goes over from there)
    _ask.vaultAfter = this.jumpCd > 0 || want < HORSE.trot - 0.1 ? 0 : this.speed > HORSE.walk + 0.5 ? 1 : 0.35;
    // (standing by herself, on a phone she feels for the ground some of the time)
    this.idleT -= dt;
    const idle = tier.idleRate > 0 && !ridden && want === 0 && this.grounded && this.speed < 0.01 && this.vel.lengthSq() < 1e-4 && !this.g.train?.riding;
    if (idle && this.idleT > 0) {
      this.pose(dt, rise);
      return;
    }
    this.idleT = idle ? 1 / tier.idleRate : 0;
    const m = this.stride.step(this.pos, _d.x, _d.y, _d.z, _ask);
    if (m.vault) this.goOver(m.vault, 0);
    else if (_ask.push && _ask.vaultAfter > 0) this.feel(dt);
    const turned = m.how === 'slide' || m.how === 'round';
    this.wallT = m.how === 'wall' ? this.wallT + dt : 0;
    if (m.how !== 'free') this.lean = 0.3;
    // a wall square on, not to be jumped: she does not stand with her nose to it, she turns off along it
    if (this.wallT > 0.1 && want > HORSE.walk && !m.vault) {
      // (still at it: that way was shut, so wider)
      this.wayOut(asked, this.veerT > 0 ? this.veerBy + 10 : 45);
      this.veerT = 0.7;
      this.wallT = 0;
      this.stride.reset();
    }
    if (turned) {
      // she turns her head and then the rest of her along it: the reins still say where she wants to go
      const to = wrap(m.heading - this.yaw);
      this.yaw = wrap(this.yaw + clamp(to, -dt * 5, dt * 5));
      this.yawRate *= Math.exp(-dt * 10);
    }
    const was = this.grounded;
    this.grounded = m.grounded && this.vy <= 0.5;
    // (falling and not getting any lower: hung on a bank or a corner. She stands on it, and so can turn off it)
    this.hungT = !this.grounded && this.vy < -1 && m.y > _d.y * 0.2 ? this.hungT + dt : 0;
    if (this.hungT > 0.08) {
      this.grounded = true;
      this.vy = -2;
      this.fall = 0;
      this.lean = 0.3;
    }
    this.pos.x += m.x;
    this.pos.y += m.y;
    this.pos.z += m.z;
    if (this.vy > 0 && m.y < _d.y * 0.5) this.vy = 0;
    const inv = 1 / Math.max(dt, 1e-4);
    this.moved = dt > 0 ? Math.hypot(m.x, m.z) * inv : 0;
    // ran into something
    const along = (m.x * fx + m.z * fz) * inv;
    if (dt > 0 && this.grounded && was && this.speed > 3 && this.wallT > 0.12 && along < this.speed * 0.45) this.bump(Math.max(0, along, this.speed - 40 * dt), ridden);
    // falls and landings
    if (!this.grounded) this.fall = Math.max(this.fall, -this.vy);
    else if (!was) {
      this.land(this.fall, ridden);
      this.fall = 0;
    }
    this.syncBody();
    this.pose(dt, rise);
  }

  /** The nearest heading to `asked` that keeps her off the rim (or out of the deep), or null: a point with no way on. */
  private alongRim(asked: number, fresh: boolean): number | null {
    if (this.rimT <= 0) this.rim = 0;
    if (fresh) this.rimT = 0.5;
    const safe = (yaw: number): boolean => {
      const x = Math.sin(yaw);
      const z = Math.cos(yaw);
      for (const d of RIM_LOOK) {
        const gy = this.probe(this.pos.x + x * d, this.pos.z + z * d, d);
        if (gy > this.pos.y + d * 1.05 + 0.6) return false;
        if (refusesDrop(this.pos.y, gy)) return false;
        // (along water with a margin)
        if (waterDepth(gy, RIVER_Y, this.coveredHere) > HORSE.deep * 0.5) return false;
      }
      return true;
    };
    // up to her chest already: out by the way that shoals soonest, of those the one nearest where she was asked
    // (going along a steep bank she is drawn down it, so along is not enough)
    if (this.depth > HORSE.deep * 0.7) {
      this.rimT = 1;
      let best = Infinity;
      let to: number | null = null;
      for (let a = 0; a < 360; a += 20) {
        const yaw = asked + a * DEG;
        let w = 0;
        for (const d of [1.4, 2.8]) {
          const gy = this.probe(this.pos.x + Math.sin(yaw) * d, this.pos.z + Math.cos(yaw) * d, d);
          w += refusesDrop(this.pos.y, gy) || gy > this.pos.y + d * 1.05 + 0.6 ? 9 : waterDepth(gy, RIVER_Y, false);
        }
        const c = w - 0.25 * Math.cos(a * DEG);
        if (c < best) {
          best = c;
          to = w < 9 ? yaw : null;
        }
      }
      return to;
    }
    // (as long as the way asked is over the edge she keeps along it, and does not try it again and again)
    if (!safe(asked)) this.rimT = 0.5;
    let found: number | null = null;
    for (let a = 0; a <= 180 && found === null; a += 15) {
      for (const s of this.rim === 0 ? [1, -1] : [this.rim, -this.rim]) {
        // (having taken a side she keeps to it, unless the other is far nearer)
        const at = s === this.rim || this.rim === 0 ? a : a - 100;
        if (at < 0) continue;
        if (!safe(asked + s * at * DEG)) continue;
        if (at > 0) this.rim = s as -1 | 1;
        // (a hand further round than the first that will do)
        found = asked + s * (at > 0 ? at + 8 : 0) * DEG;
        break;
      }
    }
    return found;
  }

  /** Nose to a wall: the least turn off the way asked, from `least` degrees, with room for her to go on. */
  private wayOut(yaw: number, least: number): void {
    const ph = this.g.physics;
    let best = -1;
    for (let a = least; a <= 160; a += 23) {
      for (const s of [this.veer, -this.veer] as const) {
        _w.set(Math.sin(yaw + s * a * DEG), 0, Math.cos(yaw + s * a * DEG));
        let d = 4;
        for (const y of [0.95, 1.6]) d = Math.min(d, ph.sphereCast(_v.set(this.pos.x, this.pos.y + y, this.pos.z), _w, RADIUS * 0.8, 4, QUERY_WORLD_ONLY));
        // (what is not to be stood on past it is no way out)
        const gy = this.probe(this.pos.x + _w.x * 1.6, this.pos.z + _w.z * 1.6, 1.6);
        if (refusesDrop(this.pos.y, gy)) d = 0;
        if (d <= best + 0.5) continue;
        best = d;
        this.veer = s === 1 ? 1 : -1;
        this.veerBy = a;
      }
      if (best >= 2.5) return;
    }
  }

  /** Something low coming up at a trot or better: she takes off for it before she is on it. */
  private feel(dt: number): void {
    this.feelT -= dt;
    if (this.feelT > 0) return;
    this.feelT = 0.05;
    const ph = this.g.physics;
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const far = RADIUS + 0.35 + this.speed * 0.22;
    // (both shoulders must meet it, about as far off: a post or a barrel she goes round)
    let near = Infinity;
    let last = 0;
    _w.set(fx, 0, fz);
    for (const s of [-0.42, 0.42]) {
      // (a fence is rails and air: felt for at three heights)
      let met = Infinity;
      for (const y of [0.6, 0.8, 1]) {
        _v.set(this.pos.x + fz * s, this.pos.y + y, this.pos.z - fx * s);
        const h = ph.raycast(_v, _w, far, QUERY_WORLD_ONLY);
        if (h) met = Math.min(met, h.dist);
      }
      if (met === Infinity) return;
      near = Math.min(near, met);
      last = Math.max(last, met);
    }
    if (last - near > 0.8) return;
    const run = near - RADIUS - 0.1;
    if (run < 0.25) return;
    _at.set(this.pos.x + fx * run, this.pos.y, this.pos.z + fz * run);
    const gy = ph.groundY(_at.x, this.pos.y + 1, _at.z, 2.2);
    if (!(gy > -Infinity) || Math.abs(gy - this.pos.y) > 0.5) return;
    _at.y = gy + 0.02;
    const v = this.stride.over(_at, fx, fz);
    if (v) this.goOver(v, run);
  }

  /** Over it: `run` metres of ground first when she saw it coming, else straight up off her hocks. */
  private goOver(v: VaultPath, run: number): void {
    const far = Math.hypot(v.x1 - v.x0, v.z1 - v.z0);
    const all = far + run;
    const path: Leap = { x0: this.pos.x, y0: this.pos.y, z0: this.pos.z, x1: v.x1, y1: v.y1, z1: v.z1, top: v.top, on: (run + v.on * far) / all, off: (run + v.off * far) / all };
    const speed = Math.max(this.speed, HORSE.trot + 1);
    const t = vaultTime(v.top - v.y0, 0);
    this.leap = { path, h: run > 0 ? leapHeight(path) : 0, rise: run > 0 ? 0 : t.rise, all: run > 0 ? all / speed : t.rise + Math.max(0.16, far / speed), t: 0, speed: Math.max(this.speed, HORSE.trot) };
    this.sinceGround = 1;
    this.skidding = false;
    for (let i = 2; i < 4; i++) this.hoof(i, 1, 0.9);
    this.g.vfx.dust(this.hoofAt(2, _v), 0.8);
  }

  private leapStep(dt: number, ridden: boolean): void {
    const l = this.leap!;
    const p = l.path;
    l.t += dt;
    const u = l.rise > 0 ? vaultX(l.t, l.rise, l.all, p.on) : Math.min(1, l.t / l.all);
    const y = this.pos.y;
    this.pos.x = p.x0 + (p.x1 - p.x0) * u;
    this.pos.z = p.z0 + (p.z1 - p.z0) * u;
    this.pos.y = u >= 1 ? p.y1 : l.rise > 0 ? vaultY(l.t, l.rise, l.all, p.y0, p.y1, p.top, p.on, p.off) : leapY(p, l.h, u);
    this.yaw = wrap(this.yaw + clamp(wrap(Math.atan2(p.x1 - p.x0, p.z1 - p.z0) - this.yaw), -dt * 6, dt * 6));
    this.yawRate *= Math.exp(-dt * 8);
    this.vy = dt > 0 ? (this.pos.y - y) / dt : 0;
    this.speed = l.speed;
    this.moved = l.speed;
    this.grounded = u >= 1;
    if (u >= 1) {
      this.leap = null;
      this.vel.set(Math.sin(this.yaw) * l.speed, 0, Math.cos(this.yaw) * l.speed);
      this.land(4, ridden);
      this.vy = -2;
    }
    this.syncBody();
    this.pose(dt, 0);
  }

  /** Ground height ahead, probing from high enough to see over a climbable rise. */
  private probe(x: number, z: number, dist: number): number {
    const top = this.pos.y + 2 + dist * 1.1;
    const gy = this.g.physics.groundY(x, top, z, top - this.pos.y + HORSE.cliff + 1.5);
    // (none found, from inside rock that stands higher than the look began: a wall, not a drop. She refused cliffs that were not there)
    if (gy === -Infinity && !this.coveredHere && this.g.terrain.heightAt(x, z) > top - 0.05) return Infinity;
    return gy;
  }

  private jump(): void {
    this.vy = jumpVelocity(this.speed);
    this.speed = Math.max(this.speed, HORSE.jumpMinFwd);
    this.vel.set(Math.sin(this.yaw) * this.speed, 0, Math.cos(this.yaw) * this.speed);
    this.grounded = false;
    this.sinceGround = 1;
    this.jumpQueued = 0;
    this.jumpCd = 0.2;
    this.skidding = false;
    for (let i = 2; i < 4; i++) this.hoof(i, 1, 0.9);
    this.g.vfx.dust(this.hoofAt(2, _v), 0.8);
    if (this.mounted) this.g.cam.fovPunch += 1.5;
    if (this.speed > HORSE.canter && Math.random() < 0.35) this.voice('whinny', 0.6);
  }

  private land(impact: number, ridden: boolean): void {
    this.jumpCd = HORSE.jumpCooldown;
    if (impact < 3) return;
    const g = this.g;
    for (let i = 0; i < 4; i++) this.hoof(i, Math.min(1.2, 0.5 + impact / 14), 0.85);
    if (this.depth > 0.12) g.vfx.impact(_v.copy(this.pos).setY(RIVER_Y), _up, 'water');
    else {
      g.vfx.dust(this.pos, Math.min(3, 0.6 + impact * 0.15));
      if (impact > 7) g.vfx.ring(this.pos, 0.3, 2.6, 0.4, [1.6, 1.1, 0.7]);
    }
    this.speed *= impact > 12 ? 0.75 : 0.93;
    this.body.load(Math.min(1.6, impact / 9));
    if (ridden) {
      g.cam.land(impact * 0.7);
      if (impact > 12) g.cam.shake(0.25);
    }
  }

  private bump(along: number, ridden: boolean): void {
    if (this.speed > 7) {
      this.voice('snort', 0.9);
      this.g.vfx.dust(this.hoofAt(0, _v), 1.2);
      if (ridden) this.g.cam.shake(0.22);
    }
    this.speed = along;
  }

  /** Up on the hind legs, forefeet pawing, a scream: called in a hurry, or spooked at an edge. */
  private rear(): void {
    this.body.rearHeight = 1;
    this.body.act('rear', 0.28, 0.75);
    this.holdT = 1.0;
    this.speed = Math.min(this.speed, 2);
    this.voice('whinny', 1);
    if (this.mounted) this.g.cam.shake(0.18);
  }

  /** The end of a hard stop: the forehand comes up off the slide and down again. It does not hold her. */
  private halfRear(): void {
    this.body.rearHeight = 0.5;
    this.body.act('rear', 0.2, 0.5);
    this.voice('whinny', 0.45);
  }

  private voice(name: 'whinny' | 'snort', vol: number): void {
    if (this.voiceCd > 0 && name === 'snort') return;
    this.voiceCd = 1.5;
    if (name === 'snort') this.body.snort();
    this.g.sound.cue(name, this.body.head(_w), vol);
  }

  /** Draw her where she is; then the hoofbeats. */
  private pose(dt: number, rise: number): void {
    const b = this.body;
    const root = b.root;
    const want = this.grounded ? Math.atan(clamp(rise, -0.8, 0.8)) * 0.7 : clamp(this.vy * 0.03, -0.3, 0.3);
    this.pitch += (want - this.pitch) * (1 - Math.exp(-dt * 8));
    root.position.copy(this.pos);
    root.rotation.set(-this.pitch, this.yaw, 0);
    b.speed = this.grounded ? Math.min(this.moved, this.speed + 1) : this.speed;
    b.turn = this.yawRate;
    b.airborne = !this.grounded && this.sinceGround > 0.06;
    // reined in hard she sits back on her hocks and slides
    b.brake = this.skidding && this.grounded ? 1 : 0;
    this.hearing.update(dt, b);
    b.update(dt);
    root.updateMatrixWorld(true);
    if (dt > 0) this.beats(dt);
  }

  /** Hoofbeats and dust in time with the legs; a skid throws dirt off the hind feet. */
  private beats(dt: number): void {
    const g = this.g;
    const sp = this.body.speed;
    // the body keeps the stride and says which hooves came down (the forefeet too, out of a rear)
    const struck = this.body.struck;
    if (this.body.snorted && !this.mounted) this.g.sound.cue('snort', this.body.head(_w), 0.35);
    if (this.grounded && struck) {
      const gait = gaitOf(sp);
      const stamp = gait === 'stand';
      const vol = gait === 'gallop' ? 1 : gait === 'canter' ? 0.8 : gait === 'trot' ? 0.6 : stamp ? 0.9 : 0.4;
      const dust = gait === 'gallop' ? 0.34 : gait === 'canter' ? 0.22 : gait === 'trot' ? 0.1 : stamp ? 0.5 : 0;
      for (let i = 0; i < 4; i++) {
        if (!(struck & (1 << i))) continue;
        this.hoof(i, vol, i < 2 ? 1.04 : 0.93);
        this.hoofAt(i, _v);
        if (this.depth > 0.12) {
          this.splashT -= 1;
          if (this.splashT <= 0) {
            this.splashT = gait === 'gallop' ? 1 : 2;
            g.vfx.impact(_v.setY(RIVER_Y + 0.02), _up, 'water');
            if (Math.random() < 0.3) g.sound.cue('splash', _v, 0.5);
          }
        } else if (dust > 0 && !this.coveredHere) g.vfx.dust(_v, dust, undefined, this.vel, 'hoof');
      }
    }
    if (this.skidding && this.grounded) {
      this.skidFx -= dt;
      if (this.skidFx <= 0) {
        this.skidFx = 0.05;
        const i = Math.random() < 0.5 ? 2 : 3;
        g.vfx.dust(this.hoofAt(i, _v), this.depth > 0.12 ? 0.2 : 0.55, undefined, this.vel, 'hoof');
        if (Math.random() < 0.4) this.hoof(i, 0.5, 0.8);
      }
    }
  }

  private hoof(i: number, vol: number, pitch: number): void {
    this.g.sound.hoof(this.hoofAt(i, _w), vol, pitch * (0.96 + Math.random() * 0.08));
  }

  /** Under hoof `i` as she has it now. */
  private hoofAt(i: number, out: THREE.Vector3): THREE.Vector3 {
    this.body.hoof(i, out);
    out.y = this.pos.y + 0.05;
    return out;
  }

  /** Mountable now? `reach` also checks the drifter is within arm's length (the prompt has its own radius). */
  private canMount(reach: boolean): boolean {
    const g = this.g;
    const pl = g.player;
    if (!this.present || !this.owned || !this.body.root.visible) return false;
    if (this.state === 'ridden' || this.state === 'vault') return false;
    if (pl.mode !== 'move' || !pl.grounded || g.state.dead || g.train.riding) return false;
    if (!this.grounded || this.speed > 6) return false;
    if (Math.abs(pl.pos.y - this.pos.y) > 1.6) return false;
    if (reach && Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) > BUTTON_REACH) return false;
    return true;
  }
}
