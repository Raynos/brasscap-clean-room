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
import * as THREE from 'three';
import { audio } from '../audio';
import { B } from '../chars/humanoid';
import { forwardSeat } from '../chars/gait';
import { STEED, STEEDS, Steed } from '../chars/steed';
import { bus } from '../core/events';
import { input } from '../input';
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
  wrap,
  type Gait,
} from './horse-logic';
import { MOVE } from './player';
import { pickSide as pickRound, ROUND, roundStep, type SideRoom } from './stride-logic';

/** Hooves in model space (x left, z forward): near fore, off fore, near hind, off hind. */
const HOOVES = STEED.hooves;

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

export class Horse implements System {
  /** The animal, saddled (its `seat` is where the drifter sits). */
  readonly body: Steed;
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
  private boomWas = 4.3;
  private wide = 0;
  private lookIdle = 0;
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

    this.wasOwned = this.owned;
    bus.on('travel:used', () => (this.rehomeQueued = true));
    bus.on('player:respawned', () => (this.rehomeQueued = true));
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
    else this.call();
  }

  /** Whistle: she runs up from where she is, or from just out of view. */
  call(): void {
    const g = this.g;
    const pl = g.player;
    if (!this.owned || this.state === 'ridden' || this.state === 'vault') return;
    if (pl.mode === 'dead' || g.state.dead || this.callCd > 0) return;
    this.callCd = 1.2;
    if (this.covered(pl.pos.x, pl.pos.y, pl.pos.z)) {
      bus.emit('toast', { text: 'No horse will come down here. Whistle under open sky.', kind: 'warn' });
      return;
    }
    if (g.train.riding || g.train.driving) {
      bus.emit('toast', { text: 'She cannot reach you on the train.', kind: 'warn' });
      return;
    }
    const dist = this.present ? Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) : Infinity;
    if (dist < 6) {
      this.voice('snort', 0.7);
      return;
    }
    _v.set(this.pos.x, this.pos.y + 1.4, this.pos.z);
    _w.set(pl.pos.x, pl.pos.y + 1.4, pl.pos.z);
    if (dist < COME_RANGE && this.body.root.visible && Math.abs(this.pos.y - pl.pos.y) < 6 && g.physics.lineOfSight(_v, _w)) {
      this.come();
      this.voice('whinny', 0.8);
    } else if (!this.bringIn()) {
      bus.emit('toast', { text: 'No open ground here for a horse.', kind: 'warn' });
      return;
    }
    bus.emit('toast', { text: 'You whistle for the bay', kind: 'info' });
  }

  /** Vault into the saddle. */
  mount(): void {
    if (!this.canMount(false)) return;
    const pl = this.g.player;
    this.hurry = this.speed > 4 || this.g.mobs.inCombat > 0;
    this.state = 'vault';
    this.body.root.updateMatrixWorld(true);
    this.body.seat!.getWorldPosition(_seat);
    // a longer run-up from further off, never a teleport
    const T = Math.min(0.8, Math.max(VAULT_T, Math.hypot(_seat.x - pl.pos.x, _seat.z - pl.pos.z) / 8.5));
    this.vaultT = T;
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
    this.body.lookYaw *= 0.9;
    this.body.lookPitch *= 0.9;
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
    if (Math.abs(input.lookX) + Math.abs(input.lookY) > 1e-5) this.lookIdle = 0;
    else this.lookIdle += dt;
    if (!aiming && this.lookIdle > 1.1 && this.speed > 3 && this.grounded) {
      const k = 1 - Math.exp(-dt * 1.3 * smooth(3, HORSE.gallop, this.speed));
      cam.yaw = wrap(cam.yaw + wrap(this.yaw - cam.yaw) * k);
    }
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
    if (g.cam.boom !== BOOM) this.boomWas = g.cam.boom;
    g.cam.boom = BOOM;
    a.play('ride', { exclusive: false });
    this.twist = 0;
    this.riderYaw = pl.yaw;
    this.lastWant = 0;
    this.lookIdle = 0;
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
    g.cam.boom = this.boomWas;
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
        const want = arriveSpeed(dist, STOP_SHORT);
        const dYaw = dist > STOP_SHORT ? wrap(Math.atan2(dx, dz) - this.yaw) : 0;
        this.drive(dt, dYaw, want, false);
        this.comeMax = Math.max(this.comeMax, this.speed);
        this.comeT += dt;
        if (this.comeT > 1.5) {
          this.comeT = 0;
          this.stuck = this.comeDist - dist < 1 && dist > STOP_SHORT + 1.5 ? this.stuck + 1 : 0;
          this.comeDist = dist;
          if (this.stuck >= 2) {
            this.stuck = 0;
            if (this.rehomed || !this.bringIn(true)) {
              this.state = 'idle';
              bus.emit('toast', { text: 'The bay cannot find a way to you.', kind: 'warn' });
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
        this.idle(dt, dist, dx, dz);
        this.drive(dt, 0, 0, false);
      }
    }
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
    this.state = 'come';
    this.comeMax = this.speed;
    this.comeT = 0;
    this.comeDist = Infinity;
    this.stuck = 0;
    this.rehomed = false;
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
        bus.emit('toast', { text: 'The bay is yours. Whistle (V / horseshoe) and she comes.', kind: 'quest' });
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
    const radii = run ? [30, 24, 18, 13] : [28, 22];
    for (const s of spotsBehind(pl.pos.x, pl.pos.z, g.cam.yaw, radii)) {
      const gy = this.ground(s.x, s.z, pl.pos.y, true);
      if (gy === null) continue;
      this.warp(s.x, gy, s.z, Math.atan2(pl.pos.x - s.x, pl.pos.z - s.z));
      if (run) {
        this.come();
        this.rehomed = again;
        this.speed = HORSE.canter;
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
    const gy = ph.groundY(x, py + 10, z, 25);
    if (!(gy > -Infinity) || Math.abs(gy - py) > 4.5) return null;
    if (this.covered(x, gy, z)) return null;
    if (tooDeep(waterDepth(gy, RIVER_Y, false))) return null;
    // nothing overhead (porches, cars, ledges), nothing in the way of a body
    _v.set(x, gy + 0.3, z);
    if (ph.raycast(_v, _up, 2.6)) return null;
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

  /** Put her somewhere at once (feet at y), standing. */
  private warp(x: number, y: number, z: number, yaw: number): void {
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
  private drive(dt: number, dYaw: number, want: number, ridden: boolean): void {
    const ph = this.g.physics;
    let fx = Math.sin(this.yaw);
    let fz = Math.cos(this.yaw);
    this.jumpCd -= dt;
    this.jumpQueued -= dt;
    this.holdT -= dt;
    this.chargeT -= dt;
    this.sinceGround = this.grounded ? 0 : this.sinceGround + dt;

    // ---- the ground ahead: edges, deep water, the slope
    let refuse = false;
    let rise = 0;
    if (this.grounded) {
      const moving = want > 0.3 || this.speed > 0.5;
      const ahead = 1.5 + this.speed * 0.28;
      for (const d of [1.4, ahead]) {
        const gy = this.probe(this.pos.x + fx * d, this.pos.z + fz * d, d);
        if (gy > this.pos.y + d * 1.05 + 0.6) continue; // a wall: the capsule deals with it
        if (moving && (refusesDrop(this.pos.y, gy) || tooDeep(waterDepth(gy, RIVER_Y, this.coveredHere)))) refuse = true;
        if (d === 1.4 && gy > -Infinity) rise = (gy - this.pos.y) / d;
      }
    }
    if (refuse && !this.refused && this.speed > 6) this.rear();
    this.refused = refuse;

    // ---- speed
    if (this.grounded) {
      const cap = want * slopeScale(rise) * wadeScale(this.depth) * turnCap(this.speed, this.yawRate);
      const r = approach(this.speed, cap, dt, this.skidding, refuse);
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
    _d.set(this.vel.x * dt, this.vy * dt, this.vel.z * dt);
    if (this.vy > 0.5) this.ctrl.disableSnapToGround();
    else this.ctrl.enableSnapToGround(0.5);
    this.ctrl.computeColliderMovement(this.collider, _d, undefined, GROUPS_PLAYER, this.notFloor);
    let m = this.ctrl.computedMovement();
    // stopped by something narrow (a post, a trough, a porch's corner): she goes round it, turning as she goes
    let rounding = false;
    const step = Math.hypot(_d.x, _d.z);
    if (this.grounded && this.speed > 1 && step > 1e-4 && Math.hypot(m.x, m.z) < step * ROUND.stopped) {
      const dx = _d.x / step;
      const dz = _d.z / step;
      const side = this.wayRound(dx, dz);
      if (side !== 0) {
        const r = roundStep(dx, dz, side, step);
        _d.x = r.x;
        _d.z = r.z;
        this.ctrl.computeColliderMovement(this.collider, _d, undefined, GROUPS_PLAYER, this.notFloor);
        m = this.ctrl.computedMovement();
        this.yaw = wrap(this.yaw - side * Math.min(1, dt * 3)); // (yaw grows toward +x; side +1 is toward (-dz, dx))
        rounding = true;
      }
    }
    const was = this.grounded;
    this.grounded = this.ctrl.computedGrounded() && this.vy <= 0.5;
    this.pos.x += m.x;
    this.pos.y += m.y;
    this.pos.z += m.z;
    if (this.vy > 0 && m.y < _d.y * 0.5) this.vy = 0;
    const inv = 1 / Math.max(dt, 1e-4);
    this.moved = dt > 0 ? Math.hypot(m.x, m.z) * inv : 0;
    // ran into something
    const along = (m.x * fx + m.z * fz) * inv;
    if (dt > 0 && this.grounded && was && this.speed > 3 && !rounding && along < this.speed * 0.45) this.bump(Math.max(0, along), ridden);
    // falls and landings
    if (!this.grounded) this.fall = Math.max(this.fall, -this.vy);
    else if (!was) {
      this.land(this.fall, ridden);
      this.fall = 0;
    }
    this.syncBody();
    this.pose(dt, rise);
  }

  private roundSide: -1 | 0 | 1 = 0;
  private roundAt = -1;

  /** Which way round what stopped her (travelling along unit (dx, dz)), or 0 for a wall. */
  private wayRound(dx: number, dz: number): -1 | 0 | 1 {
    const ph = this.g.physics;
    const r = RADIUS * 0.9;
    const room = (s: 1 | -1): SideRoom => {
      _w.set(this.pos.x, this.pos.y + RADIUS + HALF + 0.05, this.pos.z);
      _v.set(-dz * s, 0, dx * s);
      // (the world only: the rider's boot-plate rides on her back)
      const side = ph.sphereCast(_w, _v, r, ROUND.lateral, QUERY_WORLD_ONLY);
      if (side < ROUND.sideNeed) return { side, ahead: 0 };
      _w.addScaledVector(_v, ROUND.sideNeed);
      _v.set(dx, 0, dz);
      return { side, ahead: ph.sphereCast(_w, _v, r, ROUND.ahead, QUERY_WORLD_ONLY) };
    };
    const t = this.g.time;
    const s = pickRound(room(1), room(-1), t - this.roundAt < 0.5 ? this.roundSide : 0);
    if (s !== 0) {
      this.roundSide = s;
      this.roundAt = t;
    }
    return s;
  }

  /** Ground height ahead, probing from high enough to see over a climbable rise. */
  private probe(x: number, z: number, dist: number): number {
    const top = this.pos.y + 2 + dist * 1.1;
    return this.g.physics.groundY(x, top, z, top - this.pos.y + HORSE.cliff + 1.5);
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
        } else if (dust > 0 && !this.coveredHere) g.vfx.dust(_v, dust);
      }
    }
    if (this.skidding && this.grounded) {
      this.skidFx -= dt;
      if (this.skidFx <= 0) {
        this.skidFx = 0.05;
        const i = Math.random() < 0.5 ? 2 : 3;
        g.vfx.dust(this.hoofAt(i, _v), this.depth > 0.12 ? 0.2 : 0.55);
        if (Math.random() < 0.4) this.hoof(i, 0.5, 0.8);
      }
    }
  }

  private hoof(i: number, vol: number, pitch: number): void {
    audio.play('hoof', { pos: this.hoofAt(i, _w), vol, pitch: pitch * (0.96 + Math.random() * 0.08) });
  }

  private hoofAt(i: number, out: THREE.Vector3): THREE.Vector3 {
    const [lx, lz] = HOOVES[i]!;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    return out.set(this.pos.x + lx * c + lz * s, this.pos.y + 0.05, this.pos.z - lx * s + lz * c);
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
