// The drifter: a kinematic capsule driven by Rapier's character controller,
// with run / sprint / jump / dodge-roll and the body that shows it.
import * as THREE from 'three';
import { coast, fall } from './frames';
import { buildHumanoid, type Humanoid } from '../chars/humanoid';
import type { HumanLook } from '../chars/humanoid';
import { clipDuration, HumanAnim } from '../chars/humanAnim';
import { lookFor } from '../chars/looks';
import { input } from '../input';
import { GROUP, GROUPS_PLAYER, RAPIER, type Physics } from '../physics/physics';

/** The player's capsule against rock and props only. */
const GROUPS_PLAYER_GHOST = (GROUP.PLAYER << 16) | GROUP.WORLD;
import { castsDynamic } from '../render/shadows';
import { bus } from '../core/events';
import { Stride, type VaultPath } from '../physics/stride';
import { RIVER_Y } from '../world/layout';
import { vaultTime, vaultX, vaultY } from './stride-logic';
import { borne, wadePace } from './wade-logic';

const RADIUS = 0.3;
const HALF = 0.56;
const CENTER = RADIUS + HALF;

export const MOVE = {
  walk: 2.1,
  run: 5.4,
  sprint: 7.9,
  accel: 46,
  decel: 38,
  airAccel: 13,
  gravity: 26,
  jump: 8.9,
  terminal: 58,
  coyote: 0.12,
  jumpBuffer: 0.14,
  rollTime: 0.62,
  rollDist: 6.4,
  rollCooldown: 0.25,
  turnRate: 13,
  /** The highest thing he vaults, metres (a jump clears 1.5: a vault takes him nowhere a jump would not). */
  vault: 1.3,
  /** Walking up to something he looks at it this long, seconds, before he climbs it. */
  vaultSlow: 0.4,
  /** ...and this long with a prompt up. */
  vaultMindful: 0.9,
};

export type PlayerMode = 'move' | 'roll' | 'action' | 'dead' | 'ride' | 'leap';

const _delta = new THREE.Vector3();
const _want = new THREE.Vector3();
const _v = { x: 0, y: 0, z: 0 };
const _ask = { dt: 0, groups: GROUPS_PLAYER, push: false, vaultAfter: 0 };

export class Player {
  /** Feet. */
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  /** Body facing: 0 = +z (south), forward = (sin yaw, 0, cos yaw). */
  yaw = 0;
  grounded = true;
  /** The height of the land under a place, for the river (set by the game; wade-logic.ts). */
  bed: ((x: number, z: number) => number) | null = null;
  mode: PlayerMode = 'move';
  /** Seconds left of invulnerability (dodge roll, respawn). */
  iframes = 0;
  /** Seconds left flat on his back and getting up: the stick, a jump and a roll wait for it (setback.ts), and so do his hands (combat.ts). */
  rising = 0;
  /** Dodge charges, 0..3, refilling. */
  stamina = 3;
  /** Set by combat: face the camera's heading instead of the direction of travel. */
  strafe = false;
  /** A view is being shown with him out of the picture (vistas.ts): he stands, though the stick is still held. */
  looking = false;
  /** Set by combat while an attack owns the body: scales movement input. */
  moveScale = 1;
  /** Forward push (m/s) from attacks; decays. */
  lunge = 0;
  /** What it had died away to by itself: any other, and somebody has set it since. */
  private lungeLeft = 0;
  /** Extra velocity from knock-backs and blasts; decays. */
  readonly impulse = new THREE.Vector3();
  /** While set, platforms (train cars, lifts) do not stop the capsule: a boarding leap passes through a car's side. */
  ghost = false;
  /** The platform (train car, lift) carrying us this frame, if any. */
  platformVel = new THREE.Vector3();
  /** Seconds since something last carried us (carry(): a lift, a car, a horse): the unstuck watch leaves a carried body be. */
  sinceCarried = Infinity;
  /** Called after every teleport (the unstuck facility: every spot he is put on goes through open ground, docs/SAVES.md). */
  onPlaced: (() => void) | null = null;
  human: Humanoid;
  anim: HumanAnim;
  /** Horizontal speed after collision, m/s. */
  speed = 0;
  /** Worst downward speed of the current fall. */
  private fallSpeed = 0;
  private airTime = 0;
  private sinceGround = 0;
  private jumpQueued = 0;
  private rollT = 0;
  private rollDir = new THREE.Vector3();
  private rollCd = 0;
  private stepDist = 0;
  private leapT = 0;
  private leapV = new THREE.Vector3();
  private leapPath?: (dt: number) => THREE.Vector3;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  private ctrl: RAPIER.KinematicCharacterController;
  private physics: Physics;

  /** `body`: somebody already built (the courier of V3), instead of the one `look` describes. */
  constructor(physics: Physics, scene: THREE.Scene, look: HumanLook = lookFor('drifter'), body?: Humanoid) {
    this.physics = physics;
    const w = physics.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.collider = w.createCollider(RAPIER.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(GROUPS_PLAYER), this.body);
    const c = w.createCharacterController(0.025);
    c.setUp({ x: 0, y: 1, z: 0 });
    c.setMaxSlopeClimbAngle((54 * Math.PI) / 180);
    c.setMinSlopeSlideAngle((44 * Math.PI) / 180);
    c.enableAutostep(0.46, 0.18, false);
    c.enableSnapToGround(0.4);
    c.setApplyImpulsesToDynamicBodies(false);
    this.ctrl = c;
    this.stride = new Stride(physics, { ctrl: c, collider: this.collider, radius: RADIUS, half: HALF, centre: CENTER, stepUp: 0.46, over: MOVE.vault });

    this.human = body ?? buildHumanoid(look, 1);
    this.anim = new HumanAnim(this.human);
    this.anim.seed = 0;
    if (body) this.anim.loose = 1;
    castsDynamic(this.human.root);
    scene.add(this.human.root);
  }

  get forward(): THREE.Vector3 {
    return _fwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  /** Centre of mass, for aiming at and for hit tests. */
  center(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.pos.x, this.pos.y + 1.05, this.pos.z);
  }

  /**
   * Put the drifter at (x, y, z). `settle` drops him onto the first ground
   * under a point 2 m over that; leave it off for a spot already checked as
   * open ground (unstuck.ts): under a low roof or a gallery's ceiling the
   * settle lands him on top of it, or in it.
   */
  teleport(x: number, y: number, z: number, yaw = this.yaw, settle = true): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.impulse.set(0, 0, 0);
    this.yaw = yaw;
    this.fallSpeed = 0;
    this.grounded = true;
    this.vaulting = null;
    this.stride.reset();
    this.syncBody();
    this.physics.streamTerrain(this.pos, true);
    this.physics.step();
    // settle onto whatever is below
    const gy = settle ? this.physics.groundY(x, y + 2, z, 80) : -Infinity;
    if (gy > -Infinity) this.pos.y = gy;
    this.syncBody();
    this.human.root.position.copy(this.pos);
    this.human.root.rotation.y = this.yaw;
    this.onPlaced?.();
  }

  /**
   * Put the feet at (x, y, z) as they are: no settle, no open-ground check.
   * What a solid growing round him, a platform carrying him into a block or an
   * old build's save does; the unstuck facility (after its own check) and tests.
   */
  placeUnchecked(x: number, y: number, z: number): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.impulse.set(0, 0, 0);
    this.fallSpeed = 0;
    this.syncBody();
    this.physics.world.propagateModifiedBodyPositionsToColliders();
    this.human.root.position.copy(this.pos);
  }

  /**
   * Move with whatever carries us (a train car, a lift): shift the feet and
   * heading, and tell the capsule now so this frame's collision starts there.
   */
  carry(x: number, y: number, z: number, dyaw: number): void {
    this.sinceCarried = 0;
    this.pos.set(x, y, z);
    this.yaw += dyaw;
    this.syncBody();
    this.physics.world.propagateModifiedBodyPositionsToColliders();
  }

  /**
   * A committed jump along a fixed arc (hopping aboard, leaving a zipline):
   * the stick has no say until we land or `seconds` run out.
   */
  launch(vx: number, vy: number, vz: number, seconds: number, path?: (dt: number) => THREE.Vector3): void {
    if (this.mode === 'dead') return;
    this.vaulting = null;
    this.mode = 'leap';
    this.leapT = seconds;
    this.leapPath = path;
    this.leapV.set(vx, 0, vz);
    this.vel.set(vx, vy, vz);
    this.grounded = false;
    this.sinceGround = 1;
    if (Math.hypot(vx, vz) > 0.5) this.yaw = Math.atan2(vx, vz);
    bus.emit('player:jump', {});
  }

  private syncBody(): void {
    _v.x = this.pos.x;
    _v.y = this.pos.y + CENTER + 0.02;
    _v.z = this.pos.z;
    this.body.setTranslation(_v, true);
  }

  /** Going along, round and over what is in the way (physics/stride.ts). */
  readonly stride: Stride;
  /** A prompt is up: he came here for that, so he leans a while on what is in the way before he goes over it (rpg.ts sets it). */
  hasPrompt = false;
  /** What the last step met: nothing, a slide along, a way round, or a wall that stopped him. */
  get met(): 'free' | 'slide' | 'round' | 'wall' {
    return this.stride.got.how;
  }
  /** Seconds since he was last at more than a walk: he goes over what he ran at, and thinks about what he walked up to. */
  private ranT = 9;
  private vaulting: VaultPath | null = null;
  private vaultT = 0;
  private vaultLen = 0;
  private vaultRise = 0;
  private vaultSpeed = 0;

  /** He is going over something now. */
  get vaultNow(): boolean {
    return this.vaulting !== null;
  }

  /** Over it: a committed move along a line already found clear. */
  private startVault(v: VaultPath): void {
    this.vaulting = v;
    this.vaultT = 0;
    const across = Math.hypot(v.x1 - v.x0, v.z1 - v.z0);
    const time = vaultTime(v.top - v.y0, across);
    this.vaultRise = time.rise;
    this.vaultLen = time.all;
    this.vaultSpeed = Math.min(MOVE.sprint, Math.hypot(this.vel.x, this.vel.z));
    this.mode = 'leap';
    this.jumpQueued = 0;
    this.yaw = Math.atan2(v.x1 - v.x0, v.z1 - v.z0);
    this.anim.play('vault', { speed: (clipDuration('vault') || 1) / this.vaultLen });
    bus.emit('player:jump', {});
  }

  private vaultStep(dt: number): void {
    const v = this.vaulting!;
    this.vaultT += dt;
    const u = vaultX(this.vaultT, this.vaultRise, this.vaultLen, v.on);
    const y = u >= 1 ? v.y1 : vaultY(this.vaultT, this.vaultRise, this.vaultLen, v.y0, v.y1, v.top, v.on, v.off);
    this.vel.y = dt > 0 ? (y - this.pos.y) / dt : 0;
    this.pos.set(v.x0 + (v.x1 - v.x0) * u, y, v.z0 + (v.z1 - v.z0) * u);
    this.speed = Math.hypot(v.x1 - v.x0, v.z1 - v.z0) / this.vaultLen;
    this.grounded = false;
    this.airTime += dt;
    if (u >= 1) {
      this.vaulting = null;
      this.mode = 'move';
      this.grounded = true;
      this.airTime = 0;
      this.fallSpeed = 0;
      this.sinceGround = 0;
      const l = Math.hypot(v.x1 - v.x0, v.z1 - v.z0) || 1;
      this.vel.set(((v.x1 - v.x0) / l) * this.vaultSpeed, -2, ((v.z1 - v.z0) / l) * this.vaultSpeed);
      this.anim.land(4);
      bus.emit('player:land', { impact: 2.5 });
    }
    this.syncBody();
  }

  /** Begin a dodge roll if able. Returns true if it started. */
  tryRoll(dirX: number, dirZ: number): boolean {
    if (this.mode === 'dead' || this.mode === 'ride' || this.mode === 'roll') return false;
    if (!this.grounded || this.rollCd > 0 || this.stamina < 1) return false;
    this.stamina -= 1;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.2) this.rollDir.set(dirX / len, 0, dirZ / len);
    else this.rollDir.copy(this.forward);
    this.yaw = Math.atan2(this.rollDir.x, this.rollDir.z);
    this.mode = 'roll';
    this.rollT = 0;
    this.iframes = Math.max(this.iframes, 0.42);
    this.anim.play('roll');
    bus.emit('player:roll', {});
    return true;
  }

  /**
   * @param camYaw heading the stick is relative to
   */
  update(dt: number, camYaw: number): void {
    const a = this.anim;
    this.sinceCarried += dt;
    this.iframes = Math.max(0, this.iframes - dt);
    this.rising = Math.max(0, this.rising - dt);
    this.rollCd = Math.max(0, this.rollCd - dt);
    this.stamina = Math.min(3, this.stamina + dt / 1.7);

    // ------------------------------------------------ what the stick wants
    let mx = input.moveX;
    let my = input.moveY;
    if (this.mode === 'dead' || this.mode === 'ride' || this.looking || this.rising > 0) mx = my = 0;
    const mag = Math.min(1, Math.hypot(mx, my));
    const fx = Math.sin(camYaw);
    const fz = Math.cos(camYaw);
    // right of the camera is (-cos, sin)
    let wx = fx * my - fz * mx;
    let wz = fz * my + fx * mx;
    const wl = Math.hypot(wx, wz);
    if (wl > 1e-4) {
      wx /= wl;
      wz /= wl;
    }
    const sprint = input.sprinting && my > 0.2 && this.mode === 'move' && !this.strafe;
    let top = mag < 0.5 ? MOVE.walk + (MOVE.run - MOVE.walk) * (mag / 0.5) * 0.6 : MOVE.run;
    if (sprint) top = MOVE.sprint;
    top *= this.moveScale;
    if (this.bed && this.grounded && this.pos.y < RIVER_Y) top *= wadePace(this.pos.y, this.bed(this.pos.x, this.pos.z), RIVER_Y);

    if (input.pressed('jump') && this.rising <= 0) this.jumpQueued = MOVE.jumpBuffer;
    else this.jumpQueued = Math.max(0, this.jumpQueued - dt);
    if (input.pressed('dodge') && this.rising <= 0) this.tryRoll(wl > 1e-4 && mag > 0.2 ? wx : 0, wl > 1e-4 && mag > 0.2 ? wz : 0);

    // ------------------------------------------------ horizontal velocity
    if (this.mode === 'roll') {
      this.rollT += dt;
      const u = this.rollT / MOVE.rollTime;
      // fast out of the blocks, coasting at the end: integrates to rollDist
      const sp = (MOVE.rollDist / MOVE.rollTime) * (1.55 - 1.1 * u);
      this.vel.x = this.rollDir.x * sp;
      this.vel.z = this.rollDir.z * sp;
      if (u >= 1) {
        this.mode = 'move';
        this.rollCd = MOVE.rollCooldown;
      }
    } else if (this.vaulting && this.mode === 'leap') {
      // (over something: vaultStep moves him)
    } else if (this.mode === 'leap') {
      this.leapT -= dt;
      this.vel.x = this.leapV.x;
      this.vel.z = this.leapV.z;
      if (this.leapT <= 0 || this.grounded) {
        this.mode = 'move';
        this.leapPath = undefined;
      } else if (this.leapPath && dt > 0) {
        // A guided leap supplies the next horizontal point in world space.
        // The ordinary capsule step below already adds the platform velocity.
        const next = this.leapPath(dt);
        this.vel.x = (next.x - this.pos.x) / dt - this.platformVel.x;
        this.vel.z = (next.z - this.pos.z) / dt - this.platformVel.z;
      }
    } else {
      _want.set(wx * top * mag, 0, wz * top * mag);
      if (mag < 0.05) _want.set(0, 0, 0);
      const rate = (this.grounded ? (_want.lengthSq() > 0.01 ? MOVE.accel : MOVE.decel) : MOVE.airAccel) * dt;
      const dx = _want.x - this.vel.x;
      const dz = _want.z - this.vel.z;
      const dl = Math.hypot(dx, dz);
      if (dl <= rate) {
        this.vel.x = _want.x;
        this.vel.z = _want.z;
      } else {
        this.vel.x += (dx / dl) * rate;
        this.vel.z += (dz / dl) * rate;
      }
      // facing
      let targetYaw = this.yaw;
      if (this.strafe) targetYaw = camYaw;
      else if (mag > 0.1 && this.mode === 'move') {
        targetYaw = Math.atan2(wx, wz);
        // going along a wall he looks where he goes, a little toward where he was sent
        const got = this.stride.got;
        if (this.speed > 1 && (got.how === 'slide' || got.how === 'round')) targetYaw = got.heading + 0.25 * wrapPi(targetYaw - got.heading);
      }
      let dy = targetYaw - this.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const turn = dy * Math.min(1, dt * (this.strafe ? 22 : MOVE.turnRate));
      this.yaw += turn;
      a.bank += ((this.grounded ? THREE.MathUtils.clamp((-turn / Math.max(dt, 1e-3)) * 0.035 * (this.speed / MOVE.run), -0.3, 0.3) : 0) - a.bank) * Math.min(1, dt * 8);
    }

    let hx = 0;
    let hz = 0;
    if (this.vaulting && this.mode !== 'leap') this.vaulting = null; // (killed or carried off half-way)
    if (this.vaulting) {
      this.vaultStep(dt);
      hx = Math.sin(this.yaw) * this.speed;
      hz = Math.cos(this.yaw) * this.speed;
    } else {
      // ------------------------------------------------ vertical
      this.sinceGround = this.grounded ? 0 : this.sinceGround + dt;
      if (this.jumpQueued > 0 && this.sinceGround < MOVE.coyote && this.mode === 'move') {
        this.vel.y = MOVE.jump;
        this.jumpQueued = 0;
        this.sinceGround = 1;
        this.grounded = false;
        bus.emit('player:jump', {});
      }
      // release early for a short hop
      let pull = MOVE.gravity;
      if (!this.grounded && this.mode !== 'leap' && this.vel.y > 3.2 && !input.down('jump')) pull += 30;
      this.vel.y = Math.max(-MOVE.terminal, this.vel.y - pull * dt);
      const drop = this.grounded || this.vel.y <= -MOVE.terminal ? 0 : fall(pull, dt);
      if (this.grounded && this.vel.y < 0) this.vel.y = -2;

      // ------------------------------------------------ move the capsule
      const f = this.forward;
      // (as far at any frame rate: frames.ts. A lunge somebody holds up every frame is a speed; let go, it dies away)
      const push = coast(6, dt);
      const lunge = this.lunge * (this.lunge === this.lungeLeft ? coast(9, dt) : dt);
      _delta.set(
        (this.vel.x + this.platformVel.x) * dt + this.impulse.x * push + f.x * lunge,
        (this.vel.y + this.platformVel.y) * dt + this.impulse.y * push + drop,
        (this.vel.z + this.platformVel.z) * dt + this.impulse.z * push + f.z * lunge,
      );
      const damp = Math.exp(-dt * 6);
      this.impulse.multiplyScalar(damp);
      this.lunge *= Math.exp(-dt * 9);
      this.lungeLeft = this.lunge;
      if (this.vel.y > 0.5) this.ctrl.disableSnapToGround();
      else this.ctrl.enableSnapToGround(0.4);
      const groups = this.ghost ? GROUPS_PLAYER_GHOST : GROUPS_PLAYER;
      // along it, round it or over it; stopped only by a wall square on (physics/stride.ts)
      this.ranT = this.speed > MOVE.walk + 0.6 ? 0 : this.ranT + dt;
      _ask.dt = dt;
      _ask.groups = groups;
      _ask.push = this.mode === 'move' && mag > 0.3 && this.platformVel.lengthSq() < 1e-4;
      _ask.vaultAfter = this.strafe || this.ghost || this.moveScale < 0.5 || mag < 0.5 ? 0 : this.hasPrompt ? MOVE.vaultMindful : this.ranT < 0.4 ? 1 : MOVE.vaultSlow;
      const m = this.stride.step(this.pos, _delta.x, _delta.y, _delta.z, _ask);
      const wasGrounded = this.grounded;
      this.grounded = m.grounded && this.vel.y <= 0.5;
      this.pos.x += m.x;
      this.pos.y += m.y;
      this.pos.z += m.z;
      // The controller now and then lets one who stands on a floor through it by the whole of the step down that keeps
      // him on it, for a frame: 3 cm at sixty a second, 6 at thirty, and his feet with it. Back on it.
      if (wasGrounded && this.grounded && !this.ghost && m.y < 0 && m.y <= _delta.y * 0.9) {
        const y = this.physics.groundY(this.pos.x, this.pos.y + 0.4, this.pos.z, 0.4);
        if (y > this.pos.y) this.pos.y = y;
      }
      // hit a ceiling
      if (this.vel.y > 0 && m.y < _delta.y * 0.5) this.vel.y = 0;
      // the river bears him at the chest
      if (this.bed && this.pos.y < RIVER_Y) {
        const y = borne(this.pos.y, this.bed(this.pos.x, this.pos.z), RIVER_Y);
        if (y > this.pos.y) {
          this.pos.y = y;
          this.grounded = this.vel.y <= 0.5;
        }
      }
      this.syncBody();
      if (m.vault) this.startVault(m.vault);
      hx = m.x / Math.max(dt, 1e-4) - this.platformVel.x;
      hz = m.z / Math.max(dt, 1e-4) - this.platformVel.z;
      this.speed = Math.hypot(hx, hz);

      // ------------------------------------------------ falls and landings
      if (!this.grounded) {
        this.airTime += dt;
        this.fallSpeed = Math.max(this.fallSpeed, -this.vel.y);
      } else if (!wasGrounded) {
        const impact = this.fallSpeed;
        a.land(impact);
        bus.emit('player:land', { impact });
        this.fallSpeed = 0;
        this.airTime = 0;
      }
    }

    // ------------------------------------------------ footsteps
    if (this.grounded && this.mode === 'move' && this.speed > 0.6) {
      this.stepDist += this.speed * dt;
    }

    // ------------------------------------------------ body
    a.speed = this.mode === 'roll' ? 0 : this.speed;
    a.grounded = this.grounded || this.airTime < 0.08;
    a.vy = this.vel.y;
    if (this.speed > 0.3) {
      const dir = Math.atan2(hx, hz);
      let rel = dir - this.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      a.moveAngle = rel;
    } else a.moveAngle = 0;
    // his head goes where the player is looking, as far as a neck turns (not over his own back)
    const look = Math.atan2(Math.sin(camYaw - this.yaw), Math.cos(camYaw - this.yaw));
    const turned = Math.abs(look);
    a.lookYaw = this.mode === 'move' && turned < 2.1 ? THREE.MathUtils.clamp(look, -1.1, 1.1) * Math.min(1, (2.1 - turned) / 0.8) : 0;
    const root = this.human.root;
    root.position.copy(this.pos);
    root.rotation.y = this.yaw;
    a.update(dt);
    if (a.stepped) bus.emit('player:step', { speed: this.speed });
  }
}

const _fwd = new THREE.Vector3();
const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
