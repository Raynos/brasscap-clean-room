// One camera, two views. Third person: an orbit boom that never clips rock.
// First person: the drifter's eyes, the moment a gun clears leather. The
// change between them is a single smooth push-in, never a cut.
import * as THREE from 'three';
import { noise2 } from '../core/noise';
import { input } from '../input';
import { QUERY_LENS, type Physics } from '../physics/physics';
import { atmo } from '../render/atmosphere';
import { thinLit } from '../render/lit';
import { aimThird, ARM, armPlan, DEATH, deathEl, deathWeight, heroAlpha, keepPitch, OVER, pickShoulder, POST, postHold, segDist, SHOULDER, THROUGH, TALL_ARM, TALL_TIGHT, tallShort, tightness, walkFar } from './camera-logic';
import type { BodyLens } from './bodies';
import { BASE, Director, type Pose } from './director';
import { partSwing, SWING, type P3, PAIR, pairTurn } from './director-logic';
import { armFor, foeTop, placeCost, ROUND, TILT, tiltFor, type Place } from './fightview-logic';
import type { PlantLens } from './lens';
import type { Player } from './player';
import { RIVER_Y } from '../world/layout';
import { overWater } from './wade-logic';

const _pivot = new THREE.Vector3();
const _root = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _tp = new THREE.Vector3();
const _fp = new THREE.Vector3();
const _back = new THREE.Vector3();
const _look = new THREE.Vector3();
const _arm = new THREE.Vector3();
const _try = new THREE.Vector3();
const _sdir = new THREE.Vector3();
const _body = new THREE.Vector3();
const _head = new THREE.Vector3();
const _hips = new THREE.Vector3();
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _UP = new THREE.Vector3(0, 1, 0);
const _o2 = new THREE.Vector3();
const _side = new THREE.Vector3();

/** The lens's sphere: wider than the near plane's corners, so a wall it touches is never cut open. */
const ARM_R = 0.24;
/** Kept between the sphere and what it touched. */
const ARM_SKIN = 0.03;
/** The arm starts in the middle of the drifter's capsule (player.ts: RADIUS + HALF), which is always clear. */
const ARM_FROM = 0.86;
/** Crane angles tried, radians up from the straight arm. */
const CRANES = [0.45, 0.8, 1.15];
/** A wall nearer the lens's side than this, metres, hems it in; and how far the arm then rises, radians. */
const HEM_AT = 0.55;
const HEM_CRANE = 0.4;
/** Stepping away from a wall at its elbow, the lens leaves him no further out than this share of half the picture's width. */
const ASIDE = 0.35;
/** How fast the look goes down on him when a train's line takes the arm in, and back, per second. */
const KEPT = { in: 6, out: 1.2 } as const;
/** How far round him the slope he stands on is felt for, metres, and the steepest that is a slope, a metre a metre (Main Street's roofs are 0.39, a stair 0.6 and more). */
const FOOTING = { off: 0.6, most: 0.5 } as const;
/** How far the arm's root is moved out of a wall his head has gone into, metres. */
const ROOT_OUT = 1;
/** The drifter's body as the lens keeps off it: a capsule round hips to head, this thick. */
const BODY_R = 0.3;

/** A low crane held at an edge: up to `most` radians, tried `step` lower, kept if that costs `cost` metres of arm. */
const EDGE = { most: 0.5, step: 0.05, cost: 0.4 } as const;
/**
 * Looking up at a vulture in a fight, the arm swung down behind him until the lens lay in the sage. Its root is 1.7 m up:
 * it goes no lower than `over` his boots, and the look goes on up alone, as far as keeps him in the picture (`him`, of
 * half its height under the middle).
 */
const FLOOR = { over: 0.6, him: 0.8, rate: 5 } as const;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** The arm's direction: straight back from the look (`dir`), raised `a` radians toward the sky on the same heading. */
export function craneArm(out: THREE.Vector3, dir: THREE.Vector3, a: number): THREE.Vector3 {
  const hx = -dir.x;
  const hz = -dir.z;
  const hl = Math.hypot(hx, hz) || 1;
  const el = Math.min(1.35, Math.asin(THREE.MathUtils.clamp(-dir.y, -1, 1)) + a);
  const c = Math.cos(el);
  return out.set((hx / hl) * c, Math.sin(el), (hz / hl) * c);
}

export class CameraRig {
  /** Heading: forward = (sin yaw, ., cos yaw). Turning right lowers yaw. */
  yaw = 0;
  /** + looks up. */
  pitch = -0.1;
  /** 0 = third person, 1 = first person (eased). */
  fp = 0;
  /** 1 while the guns are out: the view through his eyes, or (`third`) over his shoulder. */
  fpTarget = 0;
  /** `?aim=third`: aimed over the shoulder and not through his eyes (camera-logic.ts `OVER`). */
  third = typeof location !== 'undefined' && aimThird(location.search);
  /** `?walk=far`: the longer arm on a tall phone (camera-logic.ts `TALL_ARM`). */
  private far = typeof location !== 'undefined' && walkFar(location.search);
  /** 0..1 over the shoulder (eased). */
  over = 0;
  /** 0..1 aim-down-sights zoom (eased). */
  ads = 0;
  adsTarget = 0;
  /** FOV multiplier at full ADS (per weapon). */
  adsZoom = 0.78;
  /** Who has the lens and what they asked for (director.ts). Everything that moves the camera goes through it. */
  readonly director: Director;
  /** Arm length and lift as asked for, eased. */
  private arm = BASE.arm as number;
  private pivotUpNow = 0;
  private curBoom = 4.3;
  /** A cut has no previous shot to ease out of. Still obey wall clearance on the first update. */
  cutArm(length: number, lift: number): void {
    this.curBoom = this.arm = length;
    this.pivotUpNow = lift;
  }
  /** How far the arm is craned up over the hat (radians, eased): a wall close behind. */
  crane = 0;
  /** How far behind the drifter the camera actually is right now (walls shorten it). */
  get boomNow(): number {
    return this.curBoom;
  }
  /**
   * The yaw nearest `yaw` from which there is room behind someone standing at
   * this spot: an arrival (a ride in, a waking at a post) must not open with the
   * camera pressed into a fence or a neighbour and the drifter out of the picture.
   * (Ask once the place's colliders are in: a frame or two after arriving.)
   */
  /** Settle an arrival: the camera where there is room, and the drifter's back to it if that is far off the way they faced. */
  arrive(player: { pos: THREE.Vector3; yaw: number }, yaw: number, avoid?: { x: number; z: number }): void {
    const a = this.clearYaw(player.pos.x, player.pos.y, player.pos.z, yaw, avoid);
    this.yaw = a;
    if (Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))) > 1) player.yaw = a;
  }

  clearYaw(x: number, y: number, z: number, yaw: number, avoid?: { x: number; z: number }): number {
    let best = yaw;
    let room = -1;
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
      const a = yaw + off;
      _tp.set(x, y + 1.7, z);
      _back.set(-Math.sin(a), 0.12, -Math.cos(a)).normalize();
      let free = this.physics.sphereCast(_tp, _back, 0.24, 4.8, QUERY_LENS, true);
      // (and nothing at the hip between them: a hitching rail across the bottom of the picture)
      _tp.set(x, y + 0.95, z);
      _back.set(-Math.sin(a), 0, -Math.cos(a));
      if (this.physics.sphereCast(_tp, _back, 0.12, 3, QUERY_LENS, true) < 2.9) free = Math.min(free, 3);
      if (avoid) {
        // (nor the post they arrived at, which has no collider: how near the line back to the camera passes it)
        const ax = avoid.x - x;
        const az = avoid.z - z;
        const along = Math.max(0, Math.min(4.6, ax * _back.x + az * _back.z));
        if (Math.hypot(ax - _back.x * along, az - _back.z * along) < 1.1) free = Math.min(free, 3.4);
      }
      // (and something to see past them: not a rock face at arm's length)
      _tp.set(x, y + 1.9, z);
      _back.set(Math.sin(a), 0.05, Math.cos(a)).normalize();
      const ahead = this.physics.sphereCast(_tp, _back, 0.3, 14, QUERY_LENS, true);
      if (free >= 4.2 && ahead >= 6) return a;
      const score = Math.min(free, 4.2) * 2 + ahead * 0.5;
      if (score > room) {
        room = score;
        best = a;
      }
    }
    return best;
  }

  /** 0..1, decays; shakes the view by trauma squared. */
  trauma = 0;
  /** Recoil: offsets that spring back to zero. */
  kickPitch = 0;
  kickYaw = 0;
  private kickPV = 0;
  private kickYV = 0;
  /** FOV punch (degrees), decays. */
  fovPunch = 0;
  /** Vertical dip from landings (metres), springs back. */
  dip = 0;
  private dipV = 0;
  /** The set shot on the screen (a talk, a scene, a view), or null: the arm has it. */
  get cine(): Pose | null {
    // (code that set one the old way asks whether it is still its own)
    return this.shot && this.oldCine && this.director.live('old:cine') ? this.oldCine : this.shot;
  }
  /** @deprecated the old way to set a shot: ask the director instead. */
  set cine(c: Pose | null) {
    this.oldCine = c;
    if (!c) this.director.drop('old:cine');
    else this.director.ask('old:cine', { rank: 'scene', from: c.from, subject: c.at, fov: c.fov, fovTall: c.fov, blend: c.cut ? 0 : 3 / (c.blend ?? 5), out: c.out ? 3 / c.out : 0, fixed: true });
  }
  private oldCine: Pose | null = null;
  private shot: Pose | null = null;
  // ---- the old names, for code that has not moved over yet: each is a request like any other
  /** @deprecated ask the director for an `arm`. */
  get boom(): number {
    return this.director.arm;
  }
  set boom(m: number) {
    if (Math.abs(m - BASE.arm) < 0.01) this.director.drop('old:boom');
    else this.director.ask('old:boom', { rank: 'ride', arm: m });
  }
  /** @deprecated ask the director for a `lift`. */
  get pivotUp(): number {
    return this.director.lift;
  }
  set pivotUp(m: number) {
    if (m === 0) this.director.drop('old:lift');
    else this.director.ask('old:lift', { rank: 'ride', lift: m });
  }

  /** Plants the arm stops short of and that fade round the lens (lens.ts); set once the world is built. */
  plants: PlantLens | null = null;
  /** People near the lens or between it and him, faded out of the way (bodies.ts); set once the game is built. */
  bodies: BodyLens | null = null;
  /** The arm's swing round the drifter for the fight, radians (eased), and the side it went to. */
  swing = 0;
  private swingSide: -1 | 1 = 1;
  private secondWas: P3 | null = null;
  /** The shoulder the eye rises over (1 right, -1 left), and where it is on the way across (eased). */
  private shoulderSide: -1 | 1 = 1;
  private shoulderNow = 1;
  /** The lens's step aside from a wall at its elbow, metres along the right (eased). */
  private aside = 0;
  /** 0..1 (eased): a wall a hand from the lens's side (between two tents, along a wagon): it rises a little. */
  private hem = 0;
  /** The drifter's opacity this frame: 1 whole, 0 hidden (camera-logic.ts `heroAlpha`). */
  heroAlpha = 1;
  /** Seconds since the drifter fell (0 alive). */
  private deathT = 0;
  private deathEl = DEATH.els[0]!;
  private heroHidden = false;
  private heroMats: THREE.Material[] | null = null;
  private heroSeeThrough = false;
  private readonly cranes = CRANES.map((a) => ({ a, free: 0 }));
  private readonly sides = ARM.sides.flatMap((a) => [-1, 1].map((turn) => ({ a, turn: turn as -1 | 1, free: 0 })));
  /** The last set shot, held while it is eased out of, and its weight over the arm's picture. */
  private shotLast = { from: new THREE.Vector3(), at: new THREE.Vector3(), fov: 40, out: 0, shot: null as object | null };
  private shotW = 0;
  /**
   * A scene has the lens, or a boss's own shot: whatever is played with bars asks for it with the rank `scene`. Then
   * nothing of play's own is in the picture: no hands, no guns, no trigger (combat.ts), and the drifter is seen, eyes
   * or no eyes. What they had drawn and aimed stays as it was under it, and is there again afterwards.
   */
  filmed = false;
  /** The hands and guns before the eye (combat.ts gives them; they hang on the lens). */
  hands: THREE.Object3D | null = null;
  /** And the empty cases out of them (spent.ts): in the air a hand from the lens they were as big as Lou's horse's head. */
  brass: { unseen: boolean } | null = null;
  private time = 0;
  private eyeY = 1.66;
  readonly forward = new THREE.Vector3(0, 0, 1);

  constructor(
    private camera: THREE.PerspectiveCamera,
    private physics: Physics,
  ) {
    this.director = new Director(this, physics, camera);
  }

  /** Vertical FOV that keeps both portrait phones and wide desktops comfortable. */
  baseFov(): number {
    const a = this.camera.aspect;
    const t = THREE.MathUtils.clamp((a - 0.6) / (1.7 - 0.6), 0, 1);
    return THREE.MathUtils.lerp(76, 56, t);
  }

  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Gun kick: pitch up and a little sideways, in radians. */
  kick(pitch: number, yaw = 0): void {
    this.kickPV += pitch * 38;
    this.kickYV += yaw * 38;
  }

  land(impact: number): void {
    this.dipV -= Math.min(4.2, impact * 0.2);
    if (impact > 9) this.shake(Math.min(0.5, (impact - 9) * 0.03));
  }

  /** Read the look input. Call before the player moves so the stick is relative to this frame's heading. */
  look(dt: number): void {
    // (in a talk or a scene the thumb leans the lens, and his own view stays where it was)
    if (this.director.thumb(dt, input.lookX, input.lookY)) return;
    const sens = 1 - this.ads * 0.42;
    this.yaw -= input.lookX * sens;
    this.pitch += input.lookY * sens;
    const lim = this.fp > 0.5 ? 1.48 : 1.25;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -lim, this.fp > 0.5 ? 1.48 : 1.1);
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    else if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
  }

  /** Place the camera. Call after the player and platforms have moved. */
  update(dt: number, player: Player): void {
    this.time += dt;
    const cam = this.camera;
    // eases
    const kf = 1 - Math.exp(-dt * 9);
    const eyes = this.third ? 0 : this.fpTarget;
    this.fp += (eyes - this.fp) * kf;
    if (Math.abs(eyes - this.fp) < 0.002) this.fp = eyes;
    this.over += ((this.third ? this.fpTarget : 0) - this.over) * (1 - Math.exp(-dt * OVER.rate));
    this.ads += (this.adsTarget - this.ads) * (1 - Math.exp(-dt * 14));
    // springs
    this.kickPV += (-this.kickPitch * 170 - this.kickPV * 19) * dt;
    this.kickPitch += this.kickPV * dt;
    this.kickYV += (-this.kickYaw * 170 - this.kickYV * 19) * dt;
    this.kickYaw += this.kickYV * dt;
    this.dipV += (-this.dip * 120 - this.dipV * 15) * dt;
    this.dip += this.dipV * dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.fovPunch *= Math.exp(-dt * 7);

    const pitch = THREE.MathUtils.clamp(this.pitch + this.kickPitch, -1.5, 1.5);
    const cp = Math.cos(pitch);
    this.forward.set(Math.sin(this.yaw + this.kickYaw) * cp, Math.sin(pitch), Math.cos(this.yaw + this.kickYaw) * cp);
    const dir = this.director;
    dir.hero = player.pos;
    dir.dead = player.mode === 'dead';
    this.shot = dir.setShot(dt);
    this.arm += (dir.arm - this.arm) * (1 - Math.exp(-dt * (dir.arm > this.arm ? 4 : 2.5)));
    // the fight from the side (director-logic.ts `partSwing`): the arm swings round him, the controls stay put
    let swingWant = 0;
    const foe = this.fp < 0.5 && !this.shot && player.mode !== 'dead' ? dir.second : null;
    const fighting = foe !== null && dir.top !== 'play';
    const portrait = cam.aspect < 1;
    const tall = dir.tall;
    let rate: number = SWING.rate;
    // (a place found for a foe behind rock turns with the thumb, and not with what the director turns)
    if (this.place && dir.idle > 0) this.place.turn -= wrap(this.yaw - this.yawWas);
    this.yawWas = this.yaw;
    this.floor += ((fighting ? 1 : 0) - this.floor) * (1 - Math.exp(-dt * FLOOR.rate));
    const lowest = Math.asin(Math.min(1, (1.7 * player.human.root.scale.y - FLOOR.over) / Math.max(2, (this.arm * (portrait ? TALL_ARM.near : 1) + this.longer) * dir.pull * (1 + Math.max(0, pitch) * 0.25))));
    const armPitch = pitch > lowest ? THREE.MathUtils.lerp(pitch, lowest, this.floor) : pitch;
    if (fighting) this.goRound(dt, player, foe, tall, armPitch, this.arm * (portrait ? TALL_ARM.near : 1));
    else {
      this.place = null;
      this.lost = this.found = 0;
      this.cramped = this.lostFoe = false;
    }
    if (foe) {
      const off = wrap(Math.atan2(foe.x - player.pos.x, foe.z - player.pos.z) - this.yaw);
      if (foe !== this.secondWas) {
        this.swingSide = off < 0 ? -1 : 1;
        // (somebody to talk to is not left behind a porch post when the other side shows them whole)
        if (!fighting && !this.sees(foe, off, this.swingSide) && this.sees(foe, off, -this.swingSide as -1 | 1)) this.swingSide = -this.swingSide as -1 | 1;
      }
      if (dir.round) this.swingSide = dir.round < 0 ? -1 : 1;
      const sw = partSwing(off, Math.hypot(foe.x - player.pos.x, foe.z - player.pos.z), Math.max(2.5, this.curBoom), this.swingSide, Math.abs(dir.round), dir.broad);
      swingWant = this.ownSwing = sw.swing;
      this.swingSide = sw.side;
      // (he stands between the lens and the drifter, who cannot be seen until the arm is past him)
      if (fighting && swingWant !== 0 && Math.abs(off) > Math.PI / 2) rate = SWING.hurry;
      if (this.place) swingWant = this.place.turn;
    }
    this.secondWas = foe;
    this.swing += (swingWant - this.swing) * (1 - Math.exp(-dt * rate));
    if (Math.abs(this.swing) < 1e-4) this.swing = 0;
    const yaw = this.yaw + this.kickYaw + this.swing;
    const ca = Math.cos(armPitch);
    _dir.set(Math.sin(yaw) * ca, Math.sin(armPitch), Math.cos(yaw) * ca);
    _right.set(-Math.cos(yaw), 0, Math.sin(yaw));

    const h = player.human.root.scale.y;
    // ---- third person boom: a spring arm. Every leg from the drifter's chest to the lens is
    // swept with the lens's own sphere, so the eye is never inside or behind anything solid.
    const over = this.over;
    const shoulder = THREE.MathUtils.lerp(portrait ? 0.2 : 0.42, portrait ? OVER.side : OVER.sideWide, over);
    this.pivotUpNow += (dir.lift - this.pivotUpNow) * (1 - Math.exp(-dt * 4));
    const head = 1.5 * h + this.dip * 0.5;
    // up from the middle of the capsule to the head: a beam or a low roof stops it
    _arm.set(player.pos.x, player.pos.y + ARM_FROM, player.pos.z);
    // (that middle is clear but for one thing: going up over an edge he passes through the wall under it. Then the arm
    // starts from the last free place behind him, and comes back to him by and by: by the nearest face alone it hopped
    // from the wall to the roof)
    _root.copy(_arm);
    _arm.add(this.rootOut.multiplyScalar(Math.exp(-dt * 10)).clampLength(0, ROOT_OUT));
    this.physics.clearOf(_arm, ARM_R + ARM_SKIN, ROOT_OUT);
    this.rootOut.subVectors(_arm, _root);
    const rise = Math.max(0, head - ARM_FROM);
    const upFree = rise > 0 ? this.physics.sphereCast(_arm, _UP, ARM_R, rise, QUERY_LENS, true) : 0;
    // (a lifted look point, as over the locomotive's cab, is placed, not swept)
    _pivot.set(_arm.x, _arm.y + Math.min(rise, Math.max(0, upFree - ARM_SKIN)) + this.pivotUpNow + OVER.lift * over, _arm.z);
    const far = this.far && portrait && dir.top === 'play';
    if (far) _pivot.y += Math.max(0, this.physics.sphereCast(_pivot, _UP, ARM_R, TALL_ARM.farUp, QUERY_LENS, true) - ARM_SKIN);
    // looking down pulls the pivot back so the body doesn't fill a tall screen
    const aimArm = THREE.MathUtils.lerp(portrait ? OVER.arm : OVER.armWide, OVER.armAim, this.ads);
    // (a foe high over him, or far under: the arm grows until both are in the picture)
    let longer = 0;
    if (fighting) {
      const len = this.place?.arm ?? this.arm * (portrait ? TALL_ARM.near : 1);
      const d = Math.hypot(foe.x - player.pos.x, foe.z - player.pos.z);
      const off = Math.atan2(foe.x - player.pos.x, foe.z - player.pos.z) - yaw;
      longer = armFor(len, THREE.MathUtils.clamp(this.crane - armPitch, -1, 1.35), 1.7 * h, foe.y - player.pos.y, foeTop(tall), d * Math.cos(off), d * Math.sin(off), THREE.MathUtils.degToRad(this.baseFov()) / 2, portrait) - this.arm * (portrait ? TALL_ARM.near : 1);
    }
    this.longer += (longer - this.longer) * (1 - Math.exp(-dt * (longer > this.longer ? 4 : 1.5)));
    const want = THREE.MathUtils.lerp((this.arm * (portrait ? (far ? TALL_ARM.far : TALL_ARM.near) : 1) + this.longer) * dir.pull * (1 + Math.max(0, armPitch) * 0.25), aimArm, over);
    // over the shoulder, then a hand up: each only as far as there is room
    this.shoulderNow += (this.shoulderSide - this.shoulderNow) * (1 - Math.exp(-dt * (this.curBoom < 1.2 ? SHOULDER.rate * 3 : SHOULDER.rate)));
    this.armRoot(_tp, shoulder * this.shoulderNow);
    // the arm back, stopped by walls and by plants alike (camera-logic.ts `armPlan`): shut in, it
    // cranes up over the hat and looks down, and with no room up either it turns along the wall
    _back.copy(_dir).multiplyScalar(-1);
    this.kept = false;
    let straight = this.reach(_tp, _back, want);
    // (nothing has been walked into: there is time to go up, or round, without a start)
    const calm = this.kept;
    // in a fight with no room behind him the arm goes through what is built, which fades, and stops at rock alone:
    // craned up over his hat there was nothing in the picture but the hat
    // (and so it does on a walk that is shut in every way there is)
    if (fighting ? straight < want * THROUGH.at : this.shutIn(straight, want, calm, yaw, armPitch)) this.throughT = THROUGH.hold;
    else this.throughT = Math.max(0, this.throughT - dt);
    const through = this.throughT > 0;
    if (through) {
      this.physics.rockOnly = true;
      // (never up through the roof of a porch, but in a fight: he was seen through a hole in its shingles)
      this.physics.roofs = !fighting;
      this.armRoot(_tp, shoulder * this.shoulderNow);
      straight = this.reach(_tp, _back, want);
    }
    // pressed against a well or a doorpost at his elbow, the eye crosses to the other shoulder if that has room
    if (straight < Math.min(want, ARM.craneAt) && this.fp < 0.5) {
      const there = this.reach(this.armRoot(_o2, -shoulder * this.shoulderSide), _back, want);
      const was = this.shoulderSide;
      this.shoulderSide = pickShoulder(this.shoulderSide, straight, there, want);
      // (from an arm already in his collar it crosses at once: easing across, he was out of the picture
      // for a fifth of a second)
      if (this.shoulderSide !== was && straight < SHOULDER.snap) {
        this.shoulderNow = this.shoulderSide;
        _tp.copy(_o2);
        straight = there;
      }
    }
    let craneWant = 0;
    if (straight < Math.min(want, ARM.craneAt) && this.fp < 0.5) {
      for (const c of this.cranes) c.free = this.reach(_tp, craneArm(_try, _dir, c.a), want);
      for (const sd of this.sides) sd.free = this.sideReach(yaw - sd.turn * sd.a, armPitch, want);
      const plan = armPlan({ want, straight, cranes: this.cranes, sides: this.sides });
      craneWant = plan.crane;
      // (from an arm already in his collar the turn hurries: he is out of the picture until it is done)
      // (in a fight that would turn it off the foe: a place that shows them both is looked for first)
      // and with none it turns only as far as the width of the picture has room for the foe)
      if (plan.turn && fighting && !this.place && this.lost >= 0) this.cramped = true;
      else if (plan.turn && !this.place && !this.shot && player.mode !== 'dead' && dir.idle > 0.2 && !(fighting && this.apart(_o2.set(player.pos.x - Math.sin(yaw) * want, 0, player.pos.z - Math.cos(yaw) * want), player.pos, foe) > 2 * this.halfWide() - 0.2)) this.yaw -= plan.turn * (this.curBoom < 1 ? ARM.turnHurry : ARM.turnRate) * (calm ? 0.5 : 1) * dt;
    }
    // hemmed in at the lens (a canvas wall a hand from it): up a little, to look over what stands round it,
    // while that costs the arm nothing
    if (this.hem > 0.01 && this.fp < 0.5 && craneWant < HEM_CRANE) {
      const up = this.reach(_tp, craneArm(_try, _dir, HEM_CRANE), want);
      if (up >= Math.min(want, straight) - 0.1) craneWant = Math.max(craneWant, HEM_CRANE * this.hem);
    }
    if (this.place) craneWant = Math.max(craneWant, this.place.crane);
    // looking over the edge of a roof or a wall, it is not let down where that would put the edge before the lens
    // again: up, over, down, against it and up, the picture pumped twice a second
    if (craneWant < this.crane - 0.01 && this.crane <= EDGE.most && this.crane > 0.03) {
      const now = Math.min(want, this.reach(_tp, craneArm(_try, _dir, this.crane), want));
      if (Math.min(want, this.reach(_tp, craneArm(_try, _dir, Math.max(craneWant, this.crane - EDGE.step)), want)) < now - EDGE.cost) craneWant = this.crane;
    }
    this.crane += (craneWant - this.crane) * (1 - Math.exp(-dt * (craneWant > this.crane ? (calm ? 2 : this.curBoom < 1.5 ? 24 : 12) : 2.5)));
    if (this.crane < 0.002) this.crane = 0;
    craneArm(_back, _dir, this.crane);
    const free = Math.max(0, this.reach(_tp, _back, want) - ARM_SKIN);
    // a post, a lamp post, a cactus trunk, on the arm or beside it: passed while it stays well in front
    // of the lens, else the lens stops short of it (camera-logic.ts `POST`)
    const arm = Math.min(want, free);
    const target = this.fp < 0.5 && !foe ? postHold(arm, this.physics.sphereCastPosts(_tp, _back, ARM_R + POST.pad, arm), portrait ? POST.clearTall : POST.clear) : arm;
    // pull in quickly, ease back out slowly; never past what the sweep found clear
    if (target < this.curBoom) this.curBoom += (target - this.curBoom) * (1 - Math.exp(-dt * 18));
    else this.curBoom += (target - this.curBoom) * (1 - Math.exp(-dt * 3.5));
    if (this.curBoom > free) this.curBoom = free;
    _tp.addScaledVector(_back, this.curBoom);
    // a wall at the lens's elbow fills that side of the picture: the lens steps away from it, as far as
    // the other side has room
    let asideWant = 0;
    if (this.fp < 0.5) {
      const R = 0.9;
      _side.copy(_right);
      const r = this.physics.sphereCast(_tp, _side, ARM_R, R, QUERY_LENS, true);
      _side.negate();
      const l = this.physics.sphereCast(_tp, _side, ARM_R, R, QUERY_LENS, true);
      if (r < R && l > r) asideWant = -Math.min(R - r, l - ARM_SKIN) * 0.5;
      else if (l < R && r > l) asideWant = Math.min(R - l, r - ARM_SKIN) * 0.5;
      const hemWant = Math.min(r, l) < HEM_AT ? 1 : 0;
      this.hem += (hemWant - this.hem) * (1 - Math.exp(-dt * (hemWant > this.hem ? 5 : 1.2)));
    } else this.hem = 0;
    this.aside += (asideWant - this.aside) * (1 - Math.exp(-dt * 6));
    if (this.aside !== 0) {
      const to = Math.sign(this.aside);
      // (on a short arm no further than keeps him well in the picture: under a porch, looking down, it stepped away
      // from the slope of the roof until he stood at the glass's edge)
      const off = ((_tp.x - _pivot.x) * _right.x + (_tp.z - _pivot.z) * _right.z) * to;
      const most = Math.min(Math.abs(this.aside), Math.max(0, ASIDE * Math.tan(this.halfWide()) * this.curBoom - off));
      // (and only as far as is clear from where the lens is)
      _side.copy(_right).multiplyScalar(to);
      const room = this.physics.sphereCast(_tp, _side, ARM_R, most + ARM_SKIN, QUERY_LENS, true) - ARM_SKIN;
      _tp.addScaledVector(_side, Math.max(0, Math.min(most, room)));
    }

    this.physics.rockOnly = false;

    // ---- first person eyes
    this.eyeY += ((player.mode === 'roll' ? 1.0 : 1.66) - this.eyeY) * (1 - Math.exp(-dt * 12));
    _fp.set(player.pos.x, player.pos.y + this.eyeY * h + this.dip, player.pos.z);
    _fp.x += Math.sin(player.yaw) * 0.06;
    _fp.z += Math.cos(player.yaw) * 0.06;

    const e = this.fp * this.fp * (3 - 2 * this.fp);
    cam.position.lerpVectors(_tp, _fp, e);
    if (player.bed && cam.position.y < RIVER_Y + 1) cam.position.y = overWater(cam.position.y, player.bed(cam.position.x, cam.position.z), RIVER_Y);

    // ---- shake
    const s = this.trauma * this.trauma;
    let sy = 0;
    let sp = 0;
    let sr = 0;
    if (s > 0.0001) {
      const t = this.time * 31;
      sy = (noise2(t, 1.3) - 0.5) * 0.09 * s;
      sp = (noise2(t, 7.7) - 0.5) * 0.07 * s;
      sr = (noise2(t, 13.1) - 0.5) * 0.08 * s;
    }
    let y2 = yaw + sy;
    this.pair += ((foe && e < 0.5 ? 1 : 0) - this.pair) * (1 - Math.exp(-dt * PAIR.rate));
    if (foe) {
      // the view turns so the two share the picture, one either side of the middle
      const hx = Math.atan2(player.pos.x - cam.position.x, player.pos.z - cam.position.z);
      const sep = Math.atan2(foe.x - cam.position.x, foe.z - cam.position.z) - hx;
      const to = hx + pairTurn(Math.atan2(Math.sin(sep), Math.cos(sep)), Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect));
      this.pairYaw = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
    }
    y2 += this.pairYaw * this.pair * (1 - e);
    // a craned arm looks down a little, to keep the drifter in the picture below it
    let p2 = pitch + sp - this.crane * 0.4 * (1 - e) * (1 - over);
    // and a craned or short arm looks down on him as far as it takes to keep him whole above the hotbar
    // (not after a body faded out of the picture: looking down on where he is hidden shows only the ground)
    // (that he stands higher still on a tall phone is for an arm a train's line holds in, and until it is out again: by a
    // rock the arm is as short, and looking down on him from there shows the rock under the lens)
    this.keptW += ((calm ? 1 : 0) - this.keptW) * (1 - Math.exp(-dt * (calm ? KEPT.in : KEPT.out)));
    const short = portrait ? tallShort(this.curBoom) * this.keptW * (1 - e) * (1 - over) * this.heroAlpha : 0;
    const tight = tightness(this.crane, this.curBoom) * (1 - e) * (1 - over) * this.heroAlpha;
    if (tight > 0 || short > 0) {
      const elev = Math.atan2(player.pos.y + 1.0 * h - cam.position.y, Math.hypot(player.pos.x - cam.position.x, player.pos.z - cam.position.z));
      const half = THREE.MathUtils.degToRad(this.baseFov()) / 2;
      p2 = THREE.MathUtils.lerp(p2, keepPitch(p2, elev, half), tight);
      // (and on a tall phone, his hands above the thumbs)
      p2 = THREE.MathUtils.lerp(p2, keepPitch(p2, elev, half, TALL_TIGHT.below), short);
    }
    // and in a fight it tilts to a foe over his head or under his feet, as little as will do (fightview-logic.ts)
    let tiltWant = 0;
    if (fighting) {
      const half = THREE.MathUtils.degToRad(cam.fov) / 2;
      const top = foeTop(tall);
      let low = Infinity;
      let high = -Infinity;
      let lowHim = 0;
      let highHim = 0;
      for (let i = 0; i < 5; i++) {
        const p = i < 3 ? player.pos : foe;
        const y = p.y + (i === 0 ? 1.0 * h : i === 1 ? 1.8 * h : i === 2 ? 0.5 : i === 3 ? top * 0.3 : top) - cam.position.y;
        const az = Math.atan2(p.x - cam.position.x, p.z - cam.position.z) - y2;
        // (off to the side a thing stands higher in the picture, or lower, than its angle says)
        const e2 = Math.atan2(y, Math.max(0.3, Math.hypot(p.x - cam.position.x, p.z - cam.position.z) * Math.max(0.3, Math.cos(az))));
        if (i === 0) lowHim = e2;
        if (i === 1) highHim = e2;
        low = Math.min(low, e2);
        high = Math.max(high, e2);
      }
      // (and whatever the foe asks for, the drifter from the belt up is in the picture)
      tiltWant = tiltFor(tiltFor(p2, low, high, half, portrait).pitch, lowHim, highHim, half, portrait).pitch - p2;
    }
    // (the thumb has the view while it moves: what was given stays, and no more is given)
    if (!fighting || dir.idle > TILT.rest) this.tilt += (tiltWant - this.tilt) * (1 - Math.exp(-dt * TILT.rate));
    p2 = THREE.MathUtils.clamp(p2 + this.tilt * (1 - e) * (1 - over), -1.45, 1.45);
    if (armPitch < pitch - 1e-3) {
      const elev = Math.atan2(player.pos.y + 1.0 * h - cam.position.y, Math.hypot(player.pos.x - cam.position.x, player.pos.z - cam.position.z));
      const most = elev + FLOOR.him * (THREE.MathUtils.degToRad(cam.fov) / 2);
      if (p2 > most) p2 = THREE.MathUtils.lerp(p2, most, this.floor * (1 - e) * (1 - over));
    }
    const c2 = Math.cos(p2);
    _look.set(cam.position.x + Math.sin(y2) * c2, cam.position.y + Math.sin(p2), cam.position.z + Math.cos(y2) * c2);
    cam.up.set(0, 1, 0);
    cam.lookAt(_look);
    if (sr !== 0) cam.rotateZ(sr);

    // ---- fallen: the body held in the middle of the picture from up and back (camera-logic.ts `DEATH`)
    player.human.rig.bones[0]!.getWorldPosition(_hips);
    if (player.mode === 'dead') this.deathT += dt;
    else this.deathT = 0;
    if (this.deathT > 0) {
      const len = portrait ? DEATH.lenPortrait : DEATH.len;
      // (swept from a hand above the body: from on the ground the ball starts in the sand)
      _body.copy(_hips);
      _body.y += 0.45;
      const arm = (el: number) => _sdir.set(-Math.sin(this.yaw) * Math.cos(el), Math.sin(el), -Math.cos(this.yaw) * Math.cos(el));
      let room = this.reach(_body, arm(this.deathEl), len);
      if (this.deathT <= dt || room < len * 0.5) {
        this.deathEl = deathEl(DEATH.els.map((el) => this.reach(_body, arm(el), len)), len);
        room = this.reach(_body, arm(this.deathEl), len);
      }
      const w = deathWeight(this.deathT);
      _tp.copy(cam.position);
      _q0.copy(cam.quaternion);
      cam.position.copy(_body).addScaledVector(arm(this.deathEl), Math.max(0.5, room - ARM_SKIN));
      cam.lookAt(_hips);
      cam.position.lerpVectors(_tp, cam.position, w);
      cam.quaternion.slerpQuaternions(_q0, _q1.copy(cam.quaternion), w);
    }

    // ---- lens
    let fov = this.baseFov() * THREE.MathUtils.lerp(1, 1.04, e);
    fov *= THREE.MathUtils.lerp(1, this.adsZoom, this.ads);
    fov += this.fovPunch;
    const sprintWide = player.speed > 6.4 && player.grounded ? 3.5 : 0;
    this.sprintFov += (sprintWide - this.sprintFov) * (1 - Math.exp(-dt * 4));
    fov += this.sprintFov * (1 - e);

    // ---- set shots (director.ts): the lens is placed, eased to and from or cut
    const live = this.shot;
    const last = this.shotLast;
    if (live) {
      const s2 = live.shot!;
      if (last.shot !== s2) {
        // a new shot opens on a cut unless it asked to be eased to; from one shot to the next the lens moves
        if (!(s2.blend! > 0)) this.shotW = this.shotFrom = 1;
        else if (this.shotW > 0.99) this.shotFrom = 0;
        last.shot = s2;
      }
      last.fov = live.fov;
      last.out = s2.out ?? 0;
      this.shotW += (1 - this.shotW) * (1 - Math.exp((-dt * 3) / Math.max(0.02, s2.blend ?? 0.02)));
      this.shotFrom += (1 - this.shotFrom) * (1 - Math.exp((-dt * 3) / Math.max(0.02, s2.blend ?? 0.02)));
      const k = s2.fixed ? this.shotFrom : 1 - (1 - this.shotFrom) * 0.5;
      if (k >= 0.999 || this.shotW < 0.05) {
        last.from.copy(live.from);
        last.at.copy(live.at);
      } else {
        last.from.lerp(live.from, 1 - Math.exp(-dt * 6));
        last.at.lerp(live.at, 1 - Math.exp(-dt * 6));
      }
    } else {
      last.shot = null;
      this.shotFrom = 1;
      if (last.out > 0) this.shotW += -this.shotW * (1 - Math.exp((-dt * 3) / last.out));
      else this.shotW = 0;
      if (this.shotW < 0.004) this.shotW = 0;
    }
    if (live) this.filmed = live.shot!.rank === 'scene';
    else if (this.shotW < 0.5) this.filmed = false;
    // (here, after the guns have had their turn: a shot begins on a cut, and they hung in its first pictures)
    if (this.filmed && this.hands) this.hands.visible = false;
    if (this.brass) this.brass.unseen = this.filmed;
    const inEyes = this.filmed ? 0 : e;
    const set = this.shotW > 0;
    if (set) {
      const w = this.shotW * this.shotW * (3 - 2 * this.shotW);
      _tp.copy(cam.position);
      _q0.copy(cam.quaternion);
      cam.position.copy(last.from);
      cam.lookAt(last.at);
      cam.position.lerpVectors(_tp, cam.position, w);
      cam.quaternion.slerpQuaternions(_q0, _q1.copy(cam.quaternion), w);
      fov = THREE.MathUtils.lerp(fov, last.fov, w);
    }

    // ---- the drifter, by how near the lens is to him; and the plants round the lens
    player.human.sockets.head.getWorldPosition(_head);
    const shot = this.shotW > 0.5;
    const dist = segDist(cam.position.x, cam.position.y, cam.position.z, _hips.x, _hips.y, _hips.z, _head.x, _head.y, _head.z) - BODY_R;
    const whole = shot && !!this.shot?.shot?.whole;
    /** A scene's shot: who fades in it is the scene's own to say. */
    const silent = shot && this.shot?.shot?.rank === 'scene' && !this.shot.shot.thin;
    this.heroAlpha = inEyes > 0.5 ? 0 : whole ? 1 : shot && this.shot?.shot?.facing !== undefined ? (this.shot.alone ? 0 : 1) : heroAlpha(dist, shot);
    this.showHero(player);
    this.plants?.update(dt, cam.position, _hips, _head, inEyes < 0.5);
    if (this.bodies) this.bodies.fight = fighting ? foe : null;
    this.bodies?.update(dt, cam.position, _hips, _head, whole || silent ? 'off' : inEyes < 0.5 ? 'arm' : 'eye', shot && this.shot ? dir.of(this.shot.shot!) : null);
    // what fills the lens or hides him, judged by what is drawn, fades (the arm's own picture; a set shot is judged as it is chosen)
    dir.through = !shot && this.throughT > 0;
    if (shot) atmo.uLensTo.value.copy(last.at);
    else {
      const p = this.armPoints;
      p.length = 0;
      p.push(_head, _hips);
      // (through a wall on a walk: the whole of him, hat to knee)
      dir.wideWant = dir.through ? 0.5 : 0;
      if (foe) {
        const fy = foe.y + (fighting ? foeTop(tall) * 0.6 : 1.1);
        p.push(this.foeAt.set(foe.x, fy, foe.z));
        // (what fades is on the line to the middle of the two, and wide enough for both)
        const d = Math.hypot(foe.x - player.pos.x, foe.z - player.pos.z);
        // (of a big one it is all of its face that is to be seen: the line goes to that)
        const big = dir.round !== 0;
        const w = big ? 1 : Math.min(0.5, 2 / Math.max(0.1, d));
        atmo.uLensTo.value.set(player.pos.x + (foe.x - player.pos.x) * w, big ? fy : player.pos.y + 1.1 + (fy - player.pos.y - 1.1) * w, player.pos.z + (foe.z - player.pos.z) * w);
        dir.wideWant = big ? 1.1 : Math.min(1.2, 0.3 + d * w * 0.5);
      }
      dir.judgeArm(dt, _look, fov, p, e < 0.5 && player.mode !== 'dead');
    }
    // (what he stands on stays in the picture; in a set shot, what whoever it is of stands on, or the lens if that is lower)
    // (laid out by hand it may look along a floor, lower than a chest is: over the lanterns of the dead the platform's own
    // boards were left out of the picture, a strip as wide as a body and as long as the look, and the dark under them seen)
    if (shot) atmo.uLensFoot.value.set(0, 0, Math.min(last.at.y, cam.position.y) - (whole ? 0.75 : 1.5));
    else this.footing(dt, player);
    dir.fades(dt);

    const near = inEyes > 0.5 || whole ? 0.04 : 0.12;
    if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== near) {
      cam.fov = fov;
      cam.near = near;
      cam.updateProjectionMatrix();
    }
  }
  private sprintFov = 0;
  /** Seconds left of the arm going through what is built. */
  private throughT = 0;
  /** 0..1: the view shared with a foe, and how far it is turned for them. */
  private pair = 0;
  private pairYaw = 0;
  private shotFrom = 1;
  private armPoints: P3[] = [];
  private foeAt = new THREE.Vector3();

  // ---- a foe over his head, under his feet or behind the rock (fightview-logic.ts)
  /** The tilt given to the view for the foe, radians, and the metres given to the arm (eased). */
  private tilt = 0;
  private longer = 0;
  /** 0..1, eased: a fight is on, and the arm keeps off the ground. */
  private floor = 0;
  /** Where the arm has gone to see past rock: turned from the player's own heading, craned, so long. Null: his own view does. */
  private place: { turn: number; crane: number; arm: number } | null = null;
  /** The foe is behind rock and no place on the arm shows him: ui/lip.ts marks him, if he is under a ledge. */
  lostFoe = false;
  private lost = 0;
  /** No room on the arm where it points: it would have turned along the wall. */
  private cramped = false;
  private found = 0;
  private roundT = 0;
  private yawWas = 0;
  /** The swing the arm would have but for `place`. */
  private ownSwing = 0;
  private try_: Place = { turn: 0, crane: 0, arm: 0, seen: 0, part: 0, half: 0 };

  /** How much of a foe the rock lets a lens at `eye` see: none, half or all. */
  private glimpse(eye: THREE.Vector3, foe: P3, tall: number): number {
    const top = foeTop(tall);
    return (this.physics.rockBetween(eye, foe.x, foe.y + top * 0.4, foe.z) ? 0 : 0.5) + (this.physics.rockBetween(eye, foe.x, foe.y + top * 0.9, foe.z) ? 0 : 0.5);
  }

  /** Half the width of the picture, radians. */
  private halfWide(): number {
    return Math.atan(Math.tan(THREE.MathUtils.degToRad(this.baseFov()) / 2) * this.camera.aspect);
  }

  /** The angle round from `eye` between two spots on the ground, radians. */
  private apart(eye: P3, a: P3, b: P3): number {
    return Math.abs(wrap(Math.atan2(b.x - eye.x, b.z - eye.z) - Math.atan2(a.x - eye.x, a.z - eye.z)));
  }

  /** Where the lens would be on an arm turned `turn` and craned `crane` with room to be `want` long; its length. */
  private armAt(out: THREE.Vector3, player: Player, turn: number, crane: number, pitch: number, want: number): number {
    const cp = Math.cos(pitch);
    const a = this.yaw + turn;
    _sdir.set(Math.sin(a) * cp, Math.sin(pitch), Math.cos(a) * cp);
    craneArm(_try, _sdir, crane);
    _arm.set(player.pos.x, player.pos.y + 1.7, player.pos.z);
    const len = Math.max(0, this.reach(_arm, _try, want) - ARM_SKIN);
    out.copy(_arm).addScaledVector(_try, len);
    return len;
  }

  /** Keep `place`: found when rock has stood before the foe a moment, given back when the player's own view sees him again. */
  private goRound(dt: number, player: Player, foe: P3, tall: number, pitch: number, want: number): void {
    this.roundT -= dt;
    if (this.roundT > 0) return;
    const step = ROUND.every / 2;
    this.roundT = step;
    const t = this.try_;
    t.half = this.halfWide();
    const eye = this.camera.position;
    // (ahead of him, off the edge of the picture is as lost as behind the rock; not while the thumb has the view)
    const ahead = this.place !== null || (this.director.idle > 1 && Math.abs(wrap(Math.atan2(foe.x - player.pos.x, foe.z - player.pos.z) - this.yaw)) < 1.4);
    const seen = !this.cramped && this.glimpse(eye, foe, tall) > 0 && !(ahead && this.apart(eye, player.pos, foe) > 2 * t.half - ROUND.edge);
    this.cramped = false;
    if (seen) this.lostFoe = false;
    this.lost = seen && this.lost >= 0 ? 0 : this.lost + step;
    if (this.place) {
      const room = this.armAt(_o2, player, this.ownSwing, 0, pitch, want) > ROUND.least;
      this.found = room && this.glimpse(_o2, foe, tall) === 1 && this.apart(_o2, player.pos, foe) < 2 * t.half - ROUND.edge ? this.found + step : 0;
      if (this.found >= ROUND.back) {
        this.place = null;
        this.found = this.lost = 0;
        return;
      }
    }
    if (this.lost < ROUND.patience) return;
    let best = Infinity;
    let bTurn = 0;
    let bCrane = 0;
    let bArm = 0;
    for (const longer of ROUND.longer)
      for (const turn of ROUND.turns)
        for (const crane of ROUND.cranes) {
          t.turn = turn;
          t.crane = crane;
          t.arm = this.armAt(_o2, player, turn, crane, pitch, want + longer);
          t.seen = t.arm < ROUND.least ? 0 : this.glimpse(_o2, foe, tall);
          t.part = this.apart(_o2, player.pos, foe);
          const c = placeCost(t, this.swing, this.crane, want);
          if (c < best) {
            best = c;
            bTurn = turn;
            bCrane = crane;
            bArm = want + longer;
          }
        }
    // (nowhere shows him: his own view, and a mark at the lip)
    this.lostFoe = best === Infinity && !seen;
    this.place = best < Infinity ? { turn: bTurn, crane: bCrane, arm: bArm } : null;
    this.lost = this.place ? 0 : -ROUND.rest;
  }

  /** What is no wall yet but no place for the lens: a line with a train due on it (gauge.ts). How far an arm `len` long may go. */
  keepOff: ((o: THREE.Vector3, d: THREE.Vector3, len: number) => number) | null = null;
  /** That, and not a wall, is what holds the arm in this frame. */
  private kept = false;
  /** 0..1, eased: it is, or was a moment ago. */
  private keptW = 0;

  /**
   * The plane he stands on, for the mask that keeps it in the picture: a roof's pitch or a ramp's. What is steeper to a
   * side is a stair, a step or a wall and does not count: the deck at a stair's head stands between them, and is to fade.
   */
  private footing(dt: number, player: Player): void {
    const p = player.pos;
    this.footT -= dt;
    const g = this.slope;
    if (this.footT <= 0 && player.grounded) {
      this.footT = 0.1;
      g.set(0, 0);
      for (let k = 0; k < 4; k++) {
        const dx = k === 0 ? 1 : k === 1 ? -1 : 0;
        const dz = k === 2 ? 1 : k === 3 ? -1 : 0;
        const by = (this.physics.groundY(p.x + dx * FOOTING.off, p.y + FOOTING.off, p.z + dz * FOOTING.off, FOOTING.off * 2) - p.y) / FOOTING.off;
        if (Math.abs(by) > FOOTING.most) continue;
        g.x += (by * dx) / 2;
        g.y += (by * dz) / 2;
      }
    }
    atmo.uLensFoot.value.set(g.x, g.y, p.y - g.x * p.x - g.y * p.z);
  }
  private slope = new THREE.Vector2();
  /** How far the arm's root stands from him just now, clear of a wall his head is in. */
  private readonly rootOut = new THREE.Vector3();
  private footT = 0;

  /** On a walk: no arm worth the name straight back or craned up, and it cannot turn aside: the view is in the player's hand, or (under a porch) no side has room. */
  private shutIn(straight: number, want: number, calm: boolean, yaw: number, pitch: number): boolean {
    if (straight >= THROUGH.walk || calm || this.fp >= 0.5 || this.shot) return false;
    for (const c of this.cranes) if (this.reach(_tp, craneArm(_try, _dir, c.a), want) >= THROUGH.walk) return false;
    if (this.director.idle > 0.2) for (const sd of this.sides) if (this.sideReach(yaw - sd.turn * sd.a, pitch, want) >= ARM.min) return false;
    return true;
  }

  /** How far the lens's ball goes from `o` along `d` before it meets anything solid or a plant. */
  private reach(o: THREE.Vector3, d: THREE.Vector3, len: number): number {
    const f = this.physics.sphereCast(o, d, ARM_R, len, QUERY_LENS, true);
    const clear = this.plants ? Math.min(f, this.plants.sweep(o, d, f, ARM_R)) : f;
    if (!this.keepOff) return clear;
    const room = this.keepOff(o, d, len);
    if (room >= clear) return clear;
    this.kept = true;
    return room;
  }

  /**
   * Where the arm starts: up from the pivot, over the shoulder `off` metres
   * along the right, a hand up; each only as far as there is room. A wall at
   * either elbow pushes it off (a ball that starts against a wall the arm runs
   * along is stopped by it at once, and he is seen from inside his collar).
   */
  private armRoot(out: THREE.Vector3, off: number): THREE.Vector3 {
    const reach = Math.abs(off) + SHOULDER.wall + 0.2;
    const r = this.physics.sphereCast(_pivot, _right, ARM_R, reach, QUERY_LENS, true);
    _side.copy(_right).negate();
    const l = this.physics.sphereCast(_pivot, _side, ARM_R, reach, QUERY_LENS, true);
    const hi = r - ARM_SKIN - (r < reach ? SHOULDER.wall : 0);
    const lo = -(l - ARM_SKIN - (l < reach ? SHOULDER.wall : 0));
    // (in a gap narrower than that, the middle of it)
    const o = lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, off));
    out.copy(_pivot).addScaledVector(_right, o);
    const lift = this.physics.sphereCast(out, _UP, ARM_R, 0.22, QUERY_LENS, true);
    out.y += Math.max(0, Math.min(0.22, lift - ARM_SKIN));
    return out;
  }

  /** With the arm swung to part him from `p` (`off` round from the view) on `side`, is `p` in sight of the lens? */
  private sees(p: { x: number; y: number; z: number }, off: number, side: -1 | 1): boolean {
    const at = this.director.hero;
    const L = this.arm;
    const a = this.yaw + partSwing(off, Math.hypot(p.x - at.x, p.z - at.z), L, side).swing;
    for (const up of [0.9, 1.5]) {
      _o2.set(at.x - Math.sin(a) * L, at.y + 1.8, at.z - Math.cos(a) * L);
      _side.set(p.x - _o2.x, p.y + up - _o2.y, p.z - _o2.z);
      const d = _side.length();
      if (this.physics.raycast(_o2, _side.divideScalar(d), d - 0.5)) return false;
    }
    return true;
  }

  /** Room on the arm with the view turned to heading `yaw` (the first crane up): is there room that side? */
  private sideReach(yaw: number, pitch: number, want: number): number {
    const cp = Math.cos(pitch);
    _sdir.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    return this.reach(_tp, craneArm(_try, _sdir, CRANES[0]!), want);
  }

  /**
   * Show the drifter as `heroAlpha` says: whole, see-through, or out of the
   * picture (he still casts his shadow). See-through is only while he fades:
   * his materials are opaque the rest of the time.
   */
  private showHero(player: Player): void {
    const a = this.heroAlpha;
    const hide = a < 0.02;
    const root = player.human.root;
    if (hide !== this.heroHidden) {
      this.heroHidden = hide;
      root.traverse((o) => {
        if (hide) o.layers.disable(0);
        else o.layers.enable(0);
      });
    }
    if (!this.heroMats) {
      const mats = new Set<THREE.Material>();
      root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m && !Array.isArray(m) && (m as THREE.ShaderMaterial).uniforms?.uOpacity && (m as { isNodeMaterial?: boolean }).isNodeMaterial) mats.add(m);
      });
      this.heroMats = [...mats];
    }
    const see = !hide && a < 0.98;
    if (see !== this.heroSeeThrough) {
      this.heroSeeThrough = see;
      for (const m of this.heroMats) thinLit(m, see);
    }
    if (see) for (const m of this.heroMats) (m as THREE.ShaderMaterial).uniforms.uOpacity!.value = a;
  }
}
