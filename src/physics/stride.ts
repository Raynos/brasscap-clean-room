// How a body on legs gets along in a world full of things: the drifter and
// the mare both move through here. Rapier's character controller stops a body
// dead at whatever it meets near square on. A person does not stop: they go
// along a wall that is off square, round the end of one that has an end near,
// and over what comes to the thigh. Only a wall met square on, too high to
// vault and with no way round near, stops them.
//
//   const got = stride.step(feet, delta, { push, dt, ... });
//   feet += got.(x, y, z)
//   got.vault   something to go over: the caller plays it (Player: a vault; Horse: a jump)
//
// The rules and their numbers are in game/stride-logic.ts, without physics.
import * as THREE from 'three';
import { goRound, pickWay, slideGain, SLIDE, VAULT, vaultFits, type Way } from '../game/stride-logic';
import { GROUP, RAPIER, type Physics } from './physics';

export interface StrideBody {
  ctrl: RAPIER.KinematicCharacterController;
  collider: RAPIER.Collider;
  /** The capsule: its radius, half its straight part, and its middle over the feet. */
  radius: number;
  half: number;
  centre: number;
  /** What it steps up without lifting a hand to it (the controller's autostep). */
  stepUp: number;
  /** The highest thing it goes over, metres over the feet. */
  over: number;
  /** Colliders it does not meet (the plate under a rider's boots). */
  skip?: (c: RAPIER.Collider) => boolean;
}

export interface StrideAsk {
  dt: number;
  /** Interaction groups the body moves with. */
  groups: number;
  /** The body is trying to get somewhere (a stick held, reins given): only then does it find a way. */
  push: boolean;
  /** May it go over things now? 0 no, 1 at once, else after that many seconds of pushing. */
  vaultAfter: number;
}

/** Up, over and down: where the feet leave from, what they clear and where they land. */
export interface VaultPath {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  /** Height of the top that is cleared, and how far along (0..1) it begins and ends. */
  top: number;
  on: number;
  off: number;
}

export type StrideHow = 'free' | 'slide' | 'round' | 'wall';

export interface StrideGot {
  /** The step to take. */
  x: number;
  y: number;
  z: number;
  how: StrideHow;
  grounded: boolean;
  /** Heading of the step when it is not the one asked for (slide, round): a body turns that way. */
  heading: number;
  vault: VaultPath | null;
}

const IDENT = { x: 0, y: 0, z: 0, w: 1 };
const _d = { x: 0, y: 0, z: 0 };
const _o = { x: 0, y: 0, z: 0 };
const _v = { x: 0, y: 0, z: 0 };
const _m = { x: 0, y: 0, z: 0 };
const _q = { x: 0, y: 0, z: 0 };
const DOWN = { x: 0, y: -1, z: 0 };
const _from = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);
/** Where the top of a step is felt for, in radii ahead of the middle of the body. */
const EDGE = [0.6, 1.1];

/** Things a body goes over stand still and are nobody: the world and thin rails, not people or cars. */
const QUERY_OVER = (0xffff << 16) | (GROUP.WORLD | GROUP.RAIL);

const QUERY_RAIL = (0xffff << 16) | GROUP.RAIL;

export class Stride {
  readonly got: StrideGot = { x: 0, y: 0, z: 0, how: 'free', grounded: false, heading: 0, vault: null };
  /** The side taken along or round what is in the way (+1 toward (-dz, dx)), and how long it still holds. */
  private side: -1 | 0 | 1 = 0;
  private sideT = 0;
  /** The side found shut a moment ago (a corner): not tried again until it runs out. */
  private shut: -1 | 0 | 1 = 0;
  private shutT = 0;
  private shutN = 0;
  /** Speed made along the wall, m/s: taken up, not jumped to. */
  private along = 0;
  /** Seconds pushed against something with nothing given. */
  private pushed = 0;
  /** What the last look round found, and when to look again. */
  private left: Way = { side: 0, ahead: 0 };
  private right: Way = { side: 0, ahead: 0 };
  private lookT = 0;
  /** The wall's normal as met (eased: rock is all small faces). */
  private nx = 0;
  private nz = 0;
  private lane: RAPIER.Capsule;
  /** The lane from his boots to a step's height, for guard rails alone: one is never stepped up on, however low its top. */
  private low: RAPIER.Capsule;
  private hip: RAPIER.Capsule;
  private foot: RAPIER.Ball;
  private stand: RAPIER.Capsule;
  private whole: RAPIER.Capsule;
  private laneUp: number;
  private lowUp: number;
  /** What the last `walk` made: how far on, how far up, and the flat normal of what stopped it (0, 0 nothing). */
  private wGot = 0;
  private wUp = 0;
  private wx = 0;
  private wz = 0;

  constructor(
    private ph: Physics,
    readonly body: StrideBody,
  ) {
    const b = body;
    // the lane a body needs to go round: its trunk over what it steps up anyway, a little slim
    const r = b.radius * 0.9;
    const tall = b.centre + b.half + b.radius - b.stepUp - 0.04;
    this.lane = new RAPIER.Capsule(Math.max(0.05, tall / 2 - r), r);
    this.laneUp = b.stepUp + 0.04 + tall / 2;
    this.low = new RAPIER.Capsule(b.stepUp / 2, r);
    this.lowUp = 0.1 + r + b.stepUp / 2;
    // going over, it is tucked up: a metre of it over the top
    this.hip = new RAPIER.Capsule(0.18, b.radius * 0.8);
    this.foot = new RAPIER.Ball(b.radius * 0.7);
    // where it comes down it wants room to turn round in, not a slot
    this.stand = new RAPIER.Capsule(b.half * 0.9, b.radius * 1.2);
    this.whole = new RAPIER.Capsule(b.half, b.radius);
  }

  reset(): void {
    this.side = 0;
    this.sideT = 0;
    this.along = 0;
    this.pushed = 0;
    this.lookT = 0;
    this.nx = this.nz = 0;
  }

  private move(p: { x: number; y: number; z: number }, x: number, y: number, z: number, groups: number): boolean {
    const b = this.body;
    const c = b.ctrl;
    _d.x = x;
    _d.y = y;
    _d.z = z;
    c.computeColliderMovement(b.collider, _d, undefined, groups, b.skip);
    c.computedMovement(_m);
    const high = c.autostepMaxHeight();
    if (_m.y > 0.02 && high !== null && this.ontoRail(p, x, z, Math.hypot(_m.x, _m.z))) {
      const wide = c.autostepMinWidth()!;
      const moving = c.autostepIncludesDynamicBodies()!;
      c.disableAutostep();
      c.computeColliderMovement(b.collider, _d, undefined, groups, b.skip);
      c.computedMovement(_m);
      c.enableAutostep(high, wide, moving);
    }
    return c.computedGrounded();
  }

  /**
   * Would a step put him up on a guard rail he does not stand on now? A rail is never a step, wherever the ground
   * lies: where it rose just inside one the top was 0.41 m over his boots, he stepped up onto it, and off the rim.
   */
  private ontoRail(p: { x: number; y: number; z: number }, dx: number, dz: number, on: number): boolean {
    const l = Math.hypot(dx, dz);
    if (l < 1e-6) return false;
    // (a hand further than the step goes: his round foot is up on its edge before it is over its top)
    const d = (on + 0.15) / l;
    const up = this.body.stepUp;
    return this.railUnder(p.x + dx * d, p.y + up, p.z + dz * d, up) > 0.05 && this.railUnder(p.x, p.y, p.z, 0.1) < 0.7;
  }

  /** How flat the rail is that a body let down there from `y` meets within `drop`, 0..1 (its edge under his round foot is less than its top); 0 none, or one that stands higher. */
  private railUnder(x: number, y: number, z: number, drop: number): number {
    const b = this.body;
    _o.x = x;
    _o.y = y + b.centre + 0.05;
    _o.z = z;
    const h = this.ph.world.castShape(_o, IDENT, DOWN, this.whole, 0, drop + 0.05, true, undefined, QUERY_RAIL, b.collider, undefined, b.skip);
    return h ? Math.abs(h.normal1.y) : 0;
  }

  /** What stands over a step's height within reach that way: its flat normal eased into nx, nz. False when nothing does. */
  private face(p: { x: number; y: number; z: number }, dx: number, dz: number, groups: number): boolean {
    _o.x = p.x;
    _o.y = p.y + this.laneUp;
    _o.z = p.z;
    _v.x = dx;
    _v.y = 0;
    _v.z = dz;
    const b = this.body;
    let h = this.ph.world.castShape(_o, IDENT, _v, this.lane, 0, SLIDE.ahead, true, undefined, groups, b.collider, undefined, b.skip);
    if (!h) {
      _o.y = p.y + this.lowUp;
      h = this.ph.world.castShape(_o, IDENT, _v, this.low, 0, SLIDE.ahead, true, undefined, QUERY_RAIL, b.collider, undefined, b.skip);
    }
    if (!h) return false;
    this.turnTo(h.normal1.x, h.normal1.z, dx, dz);
    return true;
  }

  /** The wall's normal follows what was met (rock is all small faces, so by a part each time). */
  private turnTo(x: number, z: number, dx: number, dz: number): void {
    const l = Math.hypot(x, z);
    // (met from under or on top: as if square on)
    const fx = l > 0.15 ? x / l : -dx;
    const fz = l > 0.15 ? z / l : -dz;
    if (this.nx === 0 && this.nz === 0) {
      this.nx = fx;
      this.nz = fz;
      return;
    }
    this.nx += (fx - this.nx) * SLIDE.ease;
    this.nz += (fz - this.nz) * SLIDE.ease;
    const n = Math.hypot(this.nx, this.nz) || 1;
    this.nx /= n;
    this.nz /= n;
  }

  private free(shape: RAPIER.Shape, x: number, y: number, z: number, vx: number, vz: number, len: number, groups: number): number {
    _o.x = x;
    _o.y = y;
    _o.z = z;
    _v.x = vx;
    _v.y = 0;
    _v.z = vz;
    const h = this.ph.world.castShape(_o, IDENT, _v, shape, 0, len, true, undefined, groups, this.body.collider, undefined, this.body.skip);
    return h ? h.time_of_impact : len;
  }

  /** How far the lane is clear that way: for his trunk over a step's height, and for his boots of any guard rail. */
  private clear(x: number, y: number, z: number, vx: number, vz: number, len: number, groups: number): number {
    const on = this.free(this.lane, x, y + this.laneUp, z, vx, vz, len, groups);
    return on > 0 ? this.free(this.low, x, y + this.lowUp, z, vx, vz, on, QUERY_RAIL) : 0;
  }

  /** Room to go round on side `s`: metres sideways to the first place with a clear lane on, or none. */
  private way(p: { x: number; y: number; z: number }, dx: number, dz: number, s: -1 | 1, groups: number, out: Way): void {
    const b = this.body;
    // (a hand back off the face)
    const ox = p.x - dx * 0.08;
    const oz = p.z - dz * 0.08;
    const need = b.radius * 2 + 0.4;
    out.side = this.clear(ox, p.y, oz, -dz * s, dx * s, SLIDE.way, groups);
    out.ahead = 0;
    for (let a = 0.3; a <= out.side + 1e-6; a += 0.22) {
      const on = this.clear(ox - dz * s * a, p.y, oz + dx * s * a, dx, dz, need, groups);
      if (on >= need - 1e-3) {
        out.side = a;
        out.ahead = on;
        return;
      }
    }
    out.side = Infinity;
  }

  /**
   * One step. `p` is the feet, (x, y, z) the step wanted. The returned object is reused.
   */
  step(p: { x: number; y: number; z: number }, x: number, y: number, z: number, ask: StrideAsk): StrideGot {
    const g = this.got;
    const b = this.body;
    const { dt, groups } = ask;
    g.vault = null;
    g.how = 'free';
    g.grounded = this.move(p, x, y, z, groups);
    g.x = _m.x;
    g.y = _m.y;
    g.z = _m.z;
    this.sideT = Math.max(0, this.sideT - dt);
    this.lookT -= dt;
    const want = Math.hypot(x, z);
    if (!ask.push || !g.grounded || want < 1e-4 || dt <= 0) {
      this.pushed = 0;
      return g;
    }
    const dx = x / want;
    const dz = z / want;
    const made = (g.x * dx + g.z * dz) / want;
    if (made > SLIDE.clear) {
      this.pushed = Math.max(0, this.pushed - dt * 4);
      this.along = want / dt;
      if (this.sideT <= 0) {
        this.side = 0;
        this.nx = this.nz = 0;
      }
      return g;
    }
    // (well off square, or still a hair from touching: the controller does well by itself)
    if (made > SLIDE.enough) return g;
    // Nothing over a step's height ahead: the controller is climbing it, or crossing a rough bit of ground,
    // and does well enough; but it sticks on seams and lips, and there he steps over it himself. A bank too
    // steep to walk up is a wall.
    let bank = false;
    if (!this.face(p, dx, dz, groups)) {
      if (made > SLIDE.stuck || this.squeeze(p, dx, dz, want, groups)) {
        this.pushed = 0;
        return g;
      }
      // (a kerb a hair too high to step up: a hop)
      const hop = ask.vaultAfter > 0 ? this.over(p, dx, dz) : null;
      if (hop) return this.go(hop);
      this.turnTo(this.wx, this.wz, dx, dz);
      bank = true;
    }
    // signed: + the wall runs away toward (-dz, dx)
    const cross = this.nx * -dz + this.nz * dx;
    const against = -(this.nx * dx + this.nz * dz);
    const off = Math.atan2(Math.abs(cross), Math.max(1e-6, against));

    // ---- over it
    this.pushed += dt;
    if (ask.vaultAfter > 0 && off < VAULT.off && this.pushed >= (ask.vaultAfter === 1 ? VAULT.touch : ask.vaultAfter)) {
      // (a post or a barrel is quicker gone round)
      this.look(p, dx, dz, groups);
      if (Math.min(this.left.side, this.right.side) > VAULT.narrow) {
        const v = this.over(p, dx, dz);
        if (v) return this.go(v);
      }
    }

    // ---- along it, or round its near end
    let lean: -1 | 0 | 1 = off >= SLIDE.square ? (cross > 0 ? 1 : -1) : 0;
    // (held to the side he took, unless the wall now turns him the other way and there is no end that side)
    const back = lean !== 0 && lean === -this.side && !goRound(this.side === 1 ? this.left : this.right);
    if (this.sideT > 0 && this.side !== 0 && !back) lean = this.side;
    else {
      if (off < SLIDE.sure) {
        this.look(p, dx, dz, groups);
        lean = pickWay(this.left, this.right, lean);
      }
      if (lean !== 0) {
        this.side = lean;
        this.sideT = SLIDE.hold;
      }
    }
    this.shutT -= dt;
    if (lean !== 0 && lean === this.shut && this.shutT > 0) lean = 0;
    const base = want / dt;
    const natural = Math.sin(off) * base;
    const round = lean !== 0 && goRound(lean === 1 ? this.left : this.right) && off < SLIDE.sure;
    const goal = lean === 0 ? 0 : base * Math.max(round ? SLIDE.round : 0, slideGain(off, cross === 0 || Math.sign(cross) === lean));
    if (goal <= 0) {
      this.along = Math.max(0, this.along - SLIDE.accel * dt);
      return this.stop(bank);
    }
    this.along = Math.min(Math.max(this.along, natural), goal);
    this.along = Math.min(goal, this.along + SLIDE.accel * dt);
    // the way the wall runs on that side
    let tx = -this.nz;
    let tz = this.nx;
    if (tx * -dz * lean + tz * dx * lean < 0) {
      tx = -tx;
      tz = -tz;
    }
    const len = this.along * dt;
    const bx = g.x;
    const bz = g.z;
    const bg = g.grounded;
    g.grounded = this.move(p, tx * len, y, tz * len, groups);
    const got = Math.hypot(_m.x, _m.z);
    if (got < len * SLIDE.stuck && (this.squeeze(p, tx, tz, len, groups) || this.aside(p, tx, tz, len, groups))) {
      // (a lip along the foot of it, or the next length of it standing a hand proud)
      this.shutN = 0;
      g.how = round ? 'round' : 'slide';
      g.heading = Math.atan2(tx, tz);
      return g;
    }
    if (got < len * 0.25) {
      // that way is shut too (a corner): over what shuts it, if it is low; else there he stays, or goes
      // what little the controller gave
      this.side = 0;
      this.sideT = 0;
      // (once is a seam; again and again is a corner)
      if (++this.shutN > 5) {
        this.shut = lean;
        this.shutT = SLIDE.hold;
      }
      const v = ask.vaultAfter > 0 ? this.over(p, tx, tz) : null;
      if (v) return this.go(v);
      const natural = bx * dx + bz * dz > want * 0.03;
      g.grounded = bg;
      if (!natural) return this.stop(bank);
      g.how = 'slide';
      g.heading = Math.atan2(bx, bz);
      return g;
    }
    this.shutN = 0;
    g.x = _m.x;
    g.y = _m.y;
    g.z = _m.z;
    g.how = round ? 'round' : 'slide';
    g.heading = Math.atan2(tx, tz);
    return g;
  }

  /** Stopped: he stands where he is (on a bank too: pushing up it he neither climbs nor slithers). */
  private stop(bank: boolean): StrideGot {
    const g = this.got;
    g.how = 'wall';
    g.x = g.z = 0;
    if (bank && g.y > -0.05) g.y = 0;
    return g;
  }

  /** Over it: the caller plays the vault, and this step stays where it is. */
  private go(v: VaultPath): StrideGot {
    const g = this.got;
    this.reset();
    g.vault = v;
    g.x = g.y = g.z = 0;
    g.how = 'free';
    return g;
  }

  /**
   * A step the controller will not take: up, on and down again with the whole body, into `got` if it
   * makes most of `len` and ends on ground he can stand on. False otherwise, with what stopped it.
   */
  private walk(p: { x: number; y: number; z: number }, dx: number, dz: number, len: number, groups: number): boolean {
    const b = this.body;
    const g = this.got;
    const y0 = p.y + b.centre + 0.02;
    this.wx = this.wz = 0;
    const up = this.sweep(p.x, y0, p.z, 0, 1, 0, b.stepUp, groups);
    const on = this.sweep(p.x, y0 + up, p.z, dx, 0, dz, len, groups);
    if (on < len * SLIDE.stuck) return false;
    const down = this.sweep(p.x + dx * on, y0 + up, p.z + dz * on, 0, -1, 0, up + 0.35, groups);
    // (higher than it was, and too steep to stand on: a bank, unless it is only the edge of something flat)
    if (up - down > 0.02 && this.ny < SLIDE.steep && this.ny > 0 && !this.flatPast(p.x + dx * on, p.y, p.z + dz * on, dx, dz)) return false;
    this.wx = this.wz = 0;
    if (up - down > 0.02 && this.ontoRail(p, dx, dz, on)) {
      // (what stopped him is the side of it)
      this.sweep(p.x, y0, p.z, dx, 0, dz, len + b.radius, QUERY_RAIL);
      return false;
    }
    g.x = dx * on;
    g.y = Math.max(-0.35, up - down);
    g.z = dz * on;
    g.grounded = true;
    return true;
  }
  /** Is there a flat top a boot's length on, no higher than a step? */
  private flatPast(x: number, y: number, z: number, dx: number, dz: number): boolean {
    const b = this.body;
    for (const d of EDGE) {
      const h = this.ph.raycast(_from.set(x + dx * b.radius * d, y + b.stepUp + 0.05, z + dz * b.radius * d), _down, b.stepUp + 0.05, QUERY_OVER);
      if (h && h.dist > 0.01 && h.normal.y >= SLIDE.steep) return true;
    }
    return false;
  }

  /** How upright the ground the last downward sweep met is. */
  private ny = 0;

  /** The whole body along a unit direction, kept the controller's own skin off everything. */
  private sweep(x: number, y: number, z: number, vx: number, vy: number, vz: number, far: number, groups: number): number {
    _o.x = x;
    _o.y = y;
    _o.z = z;
    _v.x = vx;
    _v.y = vy;
    _v.z = vz;
    const h = this.ph.world.castShape(_o, IDENT, _v, this.whole, this.skin, far, false, undefined, groups, this.body.collider, undefined, this.body.skip);
    if (!h) {
      if (vy < 0) this.ny = 0;
      return far;
    }
    if (vy <= 0) {
      this.wx = h.normal1.x;
      this.wz = h.normal1.z;
      this.ny = h.normal1.y;
    }
    return Math.max(0, h.time_of_impact);
  }

  /** `walk`, and failing that with hardly any room kept (a gap no wider than he is). */
  private squeeze(p: { x: number; y: number; z: number }, dx: number, dz: number, len: number, groups: number): boolean {
    if (this.walk(p, dx, dz, len, groups)) return true;
    this.skin = SLIDE.thin;
    const ok = this.walk(p, dx, dz, len, groups);
    this.skin = SLIDE.skin;
    return ok;
  }
  private skin: number = SLIDE.skin;

  /** The same from a hand further off the wall. */
  private aside(p: { x: number; y: number; z: number }, tx: number, tz: number, len: number, groups: number): boolean {
    const g = this.got;
    const out = this.sweep(p.x, p.y + this.body.centre + 0.02, p.z, this.nx, 0, this.nz, SLIDE.hand, groups);
    if (out < SLIDE.hand * 0.5) return false;
    const q = _q;
    q.x = p.x + this.nx * out;
    q.y = p.y;
    q.z = p.z + this.nz * out;
    if (!this.walk(q, tx, tz, len, groups)) return false;
    g.x += this.nx * out;
    g.z += this.nz * out;
    return true;
  }

  private look(p: { x: number; y: number; z: number }, dx: number, dz: number, groups: number): void {
    if (this.lookT > 0) return;
    this.lookT = SLIDE.look;
    this.way(p, dx, dz, 1, groups, this.left);
    this.way(p, dx, dz, -1, groups, this.right);
  }

  /** Height of the first thing under (x, z), looking down from `from` as far as `drop` (or -Infinity). */
  private under(x: number, z: number, from: number, drop: number): number {
    const r = this.foot.radius;
    _o.x = x;
    _o.y = from + r;
    _o.z = z;
    const h = this.ph.world.castShape(_o, IDENT, DOWN, this.foot, 0, drop, true, undefined, QUERY_OVER, this.body.collider, undefined, this.body.skip);
    return h ? from - h.time_of_impact : -Infinity;
  }

  private stands(x: number, y: number, z: number): boolean {
    const b = this.body;
    _o.x = x;
    _o.y = y + b.centre + 0.06;
    _o.z = z;
    let hit = false;
    this.ph.world.intersectionsWithShape(_o, IDENT, this.stand, () => ((hit = true), false), undefined, QUERY_OVER, this.body.collider);
    return !hit && !this.ph.rock.inside(x, y + 0.4, z);
  }

  /** Something in front the body can go over, or up onto; null when there is not. */
  over(p: { x: number; y: number; z: number }, dx: number, dz: number): VaultPath | null {
    const b = this.body;
    const r = b.radius;
    const hi = p.y + b.over;
    // room for a tucked body over the top, all the way across
    const hipR = this.hip.radius;
    const hipY = hi + 0.06 + this.hip.halfHeight + hipR;
    const reach = r + VAULT.deep + r;
    // (a guard rail stands where there is a fall past it: nobody goes over one without meaning to)
    if (this.free(this.whole, p.x, p.y + b.centre + 0.1, p.z, dx, dz, r + 0.5, QUERY_RAIL) < r + 0.5) return null;
    // (straight up to there first: a low roof)
    _o.x = p.x;
    _o.y = p.y + b.centre;
    _o.z = p.z;
    _v.x = 0;
    _v.y = 1;
    _v.z = 0;
    const rise = hipY - _o.y;
    if (rise > 0 && this.ph.world.castShape(_o, IDENT, _v, this.hip, 0, rise, true, undefined, QUERY_OVER, b.collider, undefined, b.skip)) return null;
    const room = this.free(this.hip, p.x, hipY, p.z, dx, dz, reach, QUERY_OVER);
    if (room < r + 0.5) return null;
    // its top, and the first ground past it
    let top = -Infinity;
    let on = -1;
    let last = -1;
    for (let d = r * 0.6; d <= Math.min(reach, room + hipR); d += 0.12) {
      const gy = this.under(p.x + dx * d, p.z + dz * d, hi + 0.05, b.over + VAULT.drop + 0.05);
      if (gy > p.y + b.stepUp) {
        if (gy > hi) return null;
        if (on < 0) on = d;
        top = Math.max(top, gy);
        last = d;
        continue;
      }
      if (on < 0) {
        if (d > r + 0.35) return null;
        continue;
      }
      // past it: enough room to land clear of it, and ground that is not a cliff's foot
      const land = last + r + 0.12;
      if (d < land) continue;
      if (!vaultFits(top - p.y, last - on, b.over)) return null;
      if (gy < p.y - VAULT.drop) return null;
      const x1 = p.x + dx * d;
      const z1 = p.z + dz * d;
      if (!this.stands(x1, gy, z1)) continue;
      return { x0: p.x, y0: p.y, z0: p.z, x1, y1: gy + 0.02, z1, top, on: Math.max(0.02, (on - r) / d), off: Math.min(0.95, (last + r * 0.5) / d) };
    }
    // no far side near: up onto it, if there is standing room
    if (on < 0 || !vaultFits(top - p.y, 0, b.over)) return null;
    const d = on + r + 0.15;
    const x1 = p.x + dx * d;
    const z1 = p.z + dz * d;
    const gy = this.under(x1, z1, hi + 0.05, b.over);
    if (!(gy > p.y + b.stepUp) || !this.stands(x1, gy, z1)) return null;
    return { x0: p.x, y0: p.y, z0: p.z, x1, y1: gy + 0.02, z1, top: gy, on: Math.max(0.05, (on - r) / d), off: 1 };
  }
}
