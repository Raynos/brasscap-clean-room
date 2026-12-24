// The camera director: the one place that decides what the lens does. Systems
// ask for a shot by name and drop it when they are done; the highest rank has
// the lens, and whoever goes away leaves nothing behind. The rules are in
// director-logic.ts, the arm behind the drifter in camera.ts.
//
//   cam.director.ask('talk', { rank: 'talk', subject: face, side: 0.2, dist: 1.7 });
//   cam.director.ask('horse', { rank: 'ride', arm: 6 });
//   cam.director.drop('talk');
//
// A shot names what it is of, never a heading. Set shots are judged by what is
// drawn (24 rays, drawn.ts): one with a surface filling the lens or a face
// hidden is moved to the next best spot, and if there is none, whatever is in
// the way fades (render/atmosphere.ts `uLensFade`). The thumb always wins: it
// ends a set shot of a low rank, leans the lens in a talk or a scene, and
// nothing turns the view while it moves.
import * as THREE from 'three';
import { tier } from '../base/tier';
import { QUERY_SOLID, type Physics } from '../physics/physics';
import { atmo } from '../render/atmosphere';
import { besideMe, covers, FACES, isSet, JUDGE, judgeRays, passes, rankOf, shotSpot, TALKS, THUMB, topShot, TRIES, worth, type P3, type Rank, type Seen, type Shot } from './director-logic';
import { clear, type DrawnNear } from './drawn';

interface Ask {
  who: string;
  shot: Shot;
  n: number;
}

/** A set shot as the rig plays it. */
export interface Pose {
  from: THREE.Vector3;
  at: THREE.Vector3;
  fov: number;
  shot?: Shot;
  /** A talk: the drifter is out of the picture (the lens stands where he does, or there is no other place for it), or in it, whole. */
  alone?: boolean;
  /** Only in a shot set the old way (camera.ts `cine =`). */
  blend?: number;
  out?: number;
  cut?: boolean;
}

/** The arm as nobody asks for it. */
export const BASE = { arm: 4.3, lift: 0 } as const;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _d = new THREE.Vector3();
const _was = new THREE.Vector3();
const _s = { x: 0, y: 0, z: 0 };
const _up = new THREE.Vector3(0, 1, 0);

export class Director {
  private asks = new Map<string, Ask>();
  private n = 0;
  /** The view's heading and pitch: the rig's own, which only this and the thumb turn. */
  constructor(
    private rig: { yaw: number; pitch: number },
    private physics: Physics,
    private camera: THREE.PerspectiveCamera,
  ) {}
  /** What is drawn near the lens; set once the world is built. */
  drawn: DrawnNear | null = null;
  /** People who may stand between (bodies.ts), or null. */
  people: { between(eye: P3, p: P3, hero: P3): boolean; beasts?(eye: P3, p: P3): boolean } | null = null;
  /** The drifter, whom shots look past by default; set by the rig each frame. */
  hero: P3 = { x: 0, y: 0, z: 0 };
  dead = false;

  // ---- asking

  /** Ask for a shot, or change what `who` asked for. Call once, or every frame with the same object. */
  ask(who: string, shot: Shot): void {
    const a = this.asks.get(who);
    if (a) {
      if (a.shot !== shot && (isSet(a.shot) !== isSet(shot) || a.shot.rank !== shot.rank)) a.n = ++this.n;
      a.shot = shot;
    } else this.asks.set(who, { who, shot, n: ++this.n });
  }

  drop(who: string): void {
    this.asks.delete(who);
  }

  /** What `who` is asking for, live or waiting. */
  asked(who: string): Shot | null {
    return this.asks.get(who)?.shot ?? null;
  }

  /** The rank that has the lens now. */
  get top(): Rank {
    const t = topShot(this.asks.values());
    const r = t ? t.shot.rank : 'play';
    return this.dead && rankOf(r) < rankOf('death') ? 'death' : r;
  }

  /** Is the shot `who` asked for the one on the screen? */
  live(who: string): boolean {
    return !!this.liveAsk && this.liveAsk.who === who;
  }

  // ---- the arm: each part from the highest rank that names it

  private named<K extends 'arm' | 'lift' | 'second' | 'round' | 'tall' | 'broad'>(k: K): Shot[K] | undefined {
    return topShot(this.asks.values(), (s) => !isSet(s) && s[k] !== undefined)?.shot[k];
  }
  get arm(): number {
    return this.named('arm') ?? BASE.arm;
  }
  get lift(): number {
    return this.named('lift') ?? BASE.lift;
  }
  /** Who is kept beside him in the picture. */
  get second(): P3 | null {
    return this.named('second') ?? null;
  }
  /** How far round from the line to them the arm stands at least, signed by the side they are on; 0 as far as it needs. */
  get round(): number {
    return this.named('round') ?? 0;
  }
  /** And how tall, metres (a man, unless told). */
  get tall(): number {
    return this.named('tall') ?? 1.8;
  }
  /** And how wide, metres either side of their middle (0: as a man). */
  get broad(): number {
    return this.named('broad') ?? 0;
  }

  // ---- turning the view

  /** Seconds since the thumb last moved the view. */
  idle = 9;
  /** How far the thumb has leaned the lens round a talk or a scene. */
  private lean = 0;
  private leanUp = 0;

  /** The thumb's look this frame. True when it turned something other than the player's own view. */
  thumb(dt: number, x: number, y: number): boolean {
    const moved = Math.abs(x) + Math.abs(y) > THUMB.still;
    this.idle = moved ? 0 : this.idle + dt;
    const a = this.liveAsk;
    if (!moved || !a) return false;
    if (a.shot.yields || rankOf(a.shot.rank) < rankOf('talk')) {
      this.drop(a.who);
      this.liveAsk = null;
      return false;
    }
    this.lean = Math.max(-THUMB.lean, Math.min(THUMB.lean, this.lean - x));
    this.leanUp = Math.max(-THUMB.leanUp, Math.min(THUMB.leanUp, this.leanUp - y));
    return true;
  }

  /**
   * Turn the view toward the way `who` is going (a ride down a line, the wire,
   * a ladder). Only while they have the lens and the thumb has been still for
   * `after` seconds. `rate` is per second; `pitch` likewise if given.
   */
  follow(rank: Rank, heading: number, rate: number, dt: number, o: { pitch?: number; pitchRate?: number; after?: number } = {}): void {
    if (rankOf(rank) < rankOf(this.top) || this.idle < (o.after ?? THUMB.quiet)) return;
    this.rig.yaw = wrap(this.rig.yaw + wrap(heading - this.rig.yaw) * (1 - Math.exp(-rate * dt)));
    if (o.pitch !== undefined) this.rig.pitch += (o.pitch - this.rig.pitch) * (1 - Math.exp(-(o.pitchRate ?? rate) * dt));
  }

  /** The gun drawn a little toward what it is nearly on: never against the thumb. */
  assist(dyaw: number, dpitch: number, thumbX: number, thumbY: number): void {
    if (dyaw * -thumbX >= 0) this.rig.yaw = wrap(this.rig.yaw + dyaw);
    if (dpitch * thumbY >= 0) this.rig.pitch += dpitch;
  }

  /** What he stands on turned under him (a train on a bend): the view turns with it. */
  carry(dyaw: number): void {
    this.rig.yaw = wrap(this.rig.yaw + dyaw);
  }

  /** The picture is cut (a ride in, a waking, the end of a duel): it opens looking this way. */
  cutTo(heading: number, pitch?: number): void {
    this.rig.yaw = wrap(heading);
    if (pitch !== undefined) this.rig.pitch = pitch;
  }

  // ---- set shots

  private liveAsk: Ask | null = null;
  private pose: Pose = { from: new THREE.Vector3(), at: new THREE.Vector3(), fov: 40, shot: { rank: 'play' } };
  /** The try (director-logic.ts `TRIES`) the live shot stands on. */
  private at = 0;
  private bad = 0;
  private judgeT = 0;
  private fadeNear = 0;
  private fadeLine = 0;
  private wantNear = false;
  private wantLine = false;
  readonly seen: Seen = { built: 0, rock: 0, soon: 0, rockSoon: 0, sight: 1, inside: false };
  private raysTall = judgeRays(true);
  private raysWide = judgeRays(false);
  private dirs = new Float32Array(64 * 3);
  private out = new Float32Array(64);
  private pts: P3[] = [];

  /** The set shot on the screen now, or null: the arm has it. Call once a frame, after everyone has moved. */
  setShot(dt: number): Pose | null {
    const t = topShot(this.asks.values());
    const a = t && isSet(t.shot) && rankOf(t.shot.rank) >= rankOf(this.top) ? t : null;
    const fresh = a !== this.liveAsk || (a && a.shot !== this.pose.shot && (a.shot.blend ?? 0) === 0 && !a.shot.fixed);
    this.liveAsk = a;
    if (!a) {
      this.lean = this.leanUp = 0;
      this.held.set(0, 0);
      this.alone = false;
      this.edge = 0;
      this.talkOut = null;
      return null;
    }
    const s = a.shot;
    this.pose.shot = s;
    this.pose.fov = this.camera.aspect < 1 ? (s.fovTall ?? s.fov ?? 50) : (s.fov ?? 34);
    if (fresh) {
      this.bad = 0;
      this.judgeT = 0;
      this.at = this.pick(s);
    } else {
      this.judgeT -= dt;
      if (this.judgeT <= 0) {
        this.judgeT = JUDGE.every;
        this.place(s, this.at, this.pose);
        this.look(this.pose.from, this.pose.at, this.pose.fov, this.points(s));
        const ok = passes(this.seen);
        this.bad = ok ? Math.min(0, this.bad) : this.bad + JUDGE.every;
        if (this.bad > JUDGE.patience && !s.fixed) {
          this.bad = 0;
          const now = worth(this.seen);
          const was = this.at;
          const alone = this.alone;
          const edge = this.edge;
          const to = this.pick(s);
          // (moved only for a clearly better spot)
          if (worth(this.seen) < now + 0.3) {
            this.at = was;
            this.alone = alone;
            this.edge = edge;
            // (a talk tries many places: where none is good it is not asked for again at once)
            if (s.facing !== undefined) this.bad = -2;
          } else this.at = to;
        }
        this.want();
      }
    }
    this.place(s, this.at, this.pose);
    // the thumb leans it round what it looks at, and it comes back when he lets go
    if (this.idle > THUMB.hold) {
      const k = Math.exp(-dt * 3);
      this.lean *= k;
      this.leanUp *= k;
    }
    // (in a talk the drifter is in the picture or out of it from the cut to the end: a thumb cannot lean the lens to where
    // he would come before the face, or go)
    const talk = s.facing !== undefined;
    if (talk) this.talkEye.copy(this.pose.from);
    const out = talk && (this.alone || besideMe(this.hero, this.pose.from));
    if (Math.abs(this.lean) + Math.abs(this.leanUp) > 1e-3) {
      _was.copy(this.pose.from);
      this.leaned(this.pose);
      if (talk && !out && (besideMe(this.hero, this.pose.from) || this.mine(this.pose.from, s))) {
        this.lean = this.held.x;
        this.leanUp = this.held.y;
        this.pose.from.copy(_was);
        this.leaned(this.pose);
      }
    }
    this.held.set(this.lean, this.leanUp);
    this.pose.alone = out;
    this.talkOut = talk ? out : null;
    return this.pose;
  }

  /** Where the lens of the talk on the screen stands, no thumb on it. */
  readonly talkEye = new THREE.Vector3();
  /** Is the drifter out of that picture? Null: there is no talk on the screen. */
  talkOut: boolean | null = null;
  /** The last lean there was room for. */
  private held = new THREE.Vector2();
  /** Turn the lens of `p` round what it looks at, as far as the thumb has it. */
  private leaned(p: Pose): void {
    _d.subVectors(p.from, p.at);
    const flat = Math.hypot(_d.x, _d.z);
    const el = Math.max(-0.5, Math.min(1.2, Math.atan2(_d.y, flat) + this.leanUp));
    const len = _d.length();
    const h = Math.atan2(_d.x, _d.z) + this.lean;
    p.from.set(p.at.x + Math.sin(h) * Math.cos(el) * len, p.at.y + Math.sin(el) * len, p.at.z + Math.cos(h) * Math.cos(el) * len);
  }

  /** In a talk: the drifter is not in the picture. */
  private alone = false;
  /** Does the drifter stand before the face (and a hand round it) shot `s` is of, seen from `eye`? */
  private mine(eye: THREE.Vector3, s: Shot): boolean {
    if (besideMe(this.hero, eye)) return false;
    const f = s.subject!;
    const flat = Math.hypot(f.x - eye.x, f.z - eye.z) || 1;
    for (let k = 0; k < 9; k++) {
      const o = ((k % 3) - 1) * 0.24;
      _d.set(f.x - ((f.z - eye.z) / flat) * o - eye.x, f.y + ((k / 3) | 0) * 0.22 - 0.2 - eye.y, f.z + ((f.x - eye.x) / flat) * o - eye.z);
      const far = _d.length();
      _d.divideScalar(far);
      if (covers(this.hero, eye, _d.x, _d.y, _d.z, far - 0.1)) return true;
    }
    return false;
  }
  /** How much of the picture the drifter fills, seen from `eye` (by the rays `look` has just cast). */
  private mySize(eye: THREE.Vector3): number {
    if (besideMe(this.hero, eye)) return 0;
    let n = 0;
    const all = JUDGE.long * JUDGE.short;
    for (let i = 0; i < all; i++) if (covers(this.hero, eye, this.rays[i * 3]!, this.rays[i * 3 + 1]!, this.rays[i * 3 + 2]!, 2.5)) n++;
    return n / all;
  }
  private rays = new Float32Array(JUDGE.long * JUDGE.short * 3);

  /**
   * The place for a talk. With the whole face free, before anything else; then the less of the picture something near
   * fills, the more from before the face, and the drifter in it, the better. From nowhere the whole face: the best there is.
   */
  private pickFace(s: Shot): number {
    const pose = this.tryPose;
    let best = 0;
    let bestCost = Infinity;
    this.edge = 0;
    // (those with the drifter off the face first: it is quickly told, and most often the first of them will do)
    for (let i = 0; i < FACES.length * 2; i++) {
      const t = i % FACES.length;
      this.place(s, t, pose);
      let crossed = this.mine(pose.from, s);
      if (crossed !== (i >= FACES.length)) continue;
      // (it could not be better than what there is)
      if (bestCost <= this.tried.turn * 3 + (crossed ? 2 : 0)) continue;
      const seen = this.look(pose.from, pose.at, this.pose.fov, this.points(s));
      crossed ||= this.mySize(pose.from) > TALKS.me;
      const before = Math.max(seen.soon, seen.built) + seen.rockSoon;
      const cost = (passes(seen) ? 0 : 100 - worth(seen) * 10) + before * 12 + (crossed ? 2 : 0) + this.tried.turn * 3 + i * 0.001;
      if (cost < bestCost) {
        bestCost = cost;
        best = t;
        this.alone = crossed;
      }
    }
    this.place(s, best, pose);
    this.look(pose.from, pose.at, this.pose.fov, this.points(s));
    if (s.beside && this.camera.aspect > 1) this.besides(s, best, pose);
    this.want();
    return best;
  }

  /** How far to one side of whoever speaks the lens looks, + with them on the right of the picture: a share of its distance to them. */
  private edge = 0;
  /** What stands beside them, a post of the porch, no nearer than they are, goes out at the edge of a wide picture: they stand at a third of it. */
  private besides(s: Shot, i: number, pose: { from: THREE.Vector3; at: THREE.Vector3 }): void {
    const far = Math.fround(pose.from.distanceTo(pose.at));
    // the upper half of it, the left and the right of that
    const { long, short } = JUDGE;
    const n = (long * short) / 2;
    this.some.set(this.rays.subarray(n * 3, n * 6));
    this.drawn?.cast(pose.from, this.some, n, far, this.out);
    let side = 0;
    for (let k = 0; this.drawn && k < n; k++) if (this.out[k]! < far) side += k % long < long / 2 ? -1 : 1;
    if (!side) return;
    this.edge = Math.sign(side) * TALKS.edge;
    this.place(s, i, pose);
    this.look(pose.from, pose.at, this.pose.fov, this.points(s));
    // (not if that brings the drifter's back in, or something nearer)
    if ((!this.alone && this.mySize(pose.from) > TALKS.me / 2) || !passes(this.seen)) {
      this.edge = 0;
      this.place(s, i, pose);
      this.look(pose.from, pose.at, this.pose.fov, this.points(s));
    }
  }

  /** The place of a talk last tried (`FACES`, no further round than is good). */
  private tried = { turn: 0, mirror: false, k: 1, up: 0 };
  /** Where the lens stands and looks for shot `s` on try `i`. */
  private place(s: Shot, i: number, p: { from: THREE.Vector3; at: THREE.Vector3 }): void {
    const subject = s.subject ?? s.from!;
    const to = s.toward ?? this.hero;
    p.at.set(subject.x, subject.y, subject.z);
    if (s.facing !== undefined) {
      _d.set(subject.x + Math.sin(s.facing), subject.y, subject.z + Math.cos(s.facing));
      const f = FACES[i]!;
      const side = s.side ?? 0.2;
      // (never so far round that it is a picture of an ear)
      this.tried.mirror = f.mirror;
      this.tried.turn = Math.min(f.turn, TALKS.round - Math.abs(side) * (Math.PI / 2));
      this.tried.k = f.k;
      this.tried.up = f.up;
      shotSpot(subject, _d, s.dist ?? 1.7, s.height ?? 0.1, side, this.tried, _s);
      p.from.set(_s.x, _s.y, _s.z);
      p.at.y += this.camera.aspect < 1 ? (s.aimTall ?? s.aim ?? 0) : (s.aim ?? 0);
      // (to one side of them: `edge`)
      p.at.x -= (p.from.z - subject.z) * this.edge;
      p.at.z += (p.from.x - subject.x) * this.edge;
      return;
    }
    const t = TRIES[i]!;
    if (s.from) {
      if (i === 0) p.from.set(s.from.x, s.from.y, s.from.z);
      else {
        // (a spot laid out by hand, moved round what it looks at)
        const dx = s.from.x - subject.x;
        const dz = s.from.z - subject.z;
        const d = Math.hypot(dx, dz) || 1;
        const a = Math.atan2(dx, dz) + (t.mirror ? -1 : 1) * (t.turn || 0.35);
        p.from.set(subject.x + Math.sin(a) * d * t.k, s.from.y + t.up, subject.z + Math.cos(a) * d * t.k);
      }
    } else {
      shotSpot(subject, to, s.dist ?? 2.2, s.height ?? 0.1, s.side ?? 0.2, t, _s);
      p.from.set(_s.x, _s.y, _s.z);
    }
    p.at.y += this.camera.aspect < 1 ? (s.aimTall ?? s.aim ?? 0) : (s.aim ?? 0);
    if (s.share) p.at.lerp(_d.set(to.x, s.toward ? to.y : subject.y, to.z), s.share);
  }

  /** Whom shot `s` is of: they never fade. */
  of(s: Shot): readonly P3[] {
    this.cast.length = 0;
    if (s.subject) this.cast.push(s.subject);
    if (s.toward) this.cast.push(s.toward);
    return this.cast;
  }
  private cast: P3[] = [];

  /** What must be in plain sight in shot `s`. */
  private points(s: Shot): P3[] {
    const p = this.pts;
    p.length = 0;
    this.hand = s.facing === undefined ? 0.16 : 0.09;
    this.across = s.facing === undefined ? 3 : 5;
    this.soon = s.facing === undefined ? JUDGE.soon : Math.fround(Math.min(JUDGE.soon, (s.dist ?? 1.7) * this.tried.k - 0.35));
    if (s.subject) p.push(s.subject);
    if (s.subject && s.share && s.toward) p.push(s.toward);
    // (a face is more than its middle: the brow, and the chest under it)
    if (s.subject && s.facing !== undefined) {
      this.brow.x = this.chest.x = s.subject.x;
      this.brow.z = this.chest.z = s.subject.z;
      this.brow.y = s.subject.y + 0.22;
      this.chest.y = s.subject.y - 0.3;
      p.push(this.brow, this.chest);
    }
    return p;
  }

  /** How many places across a point must be free, and how far apart, metres (a face behind the bars of a bank asks for more). */
  private across = 3;
  private hand = 0.16;
  /** What is nearer the lens than this may be in the way, metres: in a talk only what is before the one who speaks, not the bench they sit on. */
  private soon: number = JUDGE.soon;
  private brow = { x: 0, y: 0, z: 0 };
  private chest = { x: 0, y: 0, z: 0 };

  /** The first try that passes, or the best of them; the picture it found is left in `seen`. */
  private pick(s: Shot): number {
    this.alone = false;
    if (s.facing !== undefined) return this.pickFace(s);
    const pose = this.tryPose;
    let best = 0;
    let bestW = -Infinity;
    const n = s.fixed ? 1 : TRIES.length;
    for (let i = 0; i < n; i++) {
      this.place(s, i, pose);
      this.look(pose.from, pose.at, this.pose.fov, this.points(s));
      if (passes(this.seen)) {
        best = i;
        bestW = Infinity;
        break;
      }
      const w = worth(this.seen);
      if (w > bestW) {
        bestW = w;
        best = i;
      }
    }
    if (bestW !== Infinity) {
      this.place(s, best, pose);
      this.look(pose.from, pose.at, this.pose.fov, this.points(s));
    }
    this.want();
    return best;
  }
  private tryPose = { from: new THREE.Vector3(), at: new THREE.Vector3() };

  private want(): void {
    const whole = !!this.liveAsk?.shot.whole;
    this.wantNear = !whole && this.seen.soon > JUDGE.soonMost;
    // (what crosses a big face need not cross the middle of it: the way to it is kept open)
    this.wantLine = !whole && (this.seen.sight < 0.99 || this.round !== 0);
  }

  /**
   * Judge the picture from `eye` looking at `at`: how much of it something
   * near the lens fills, and whether `points` are in sight. Into `seen`.
   */
  look(eye: THREE.Vector3, at: THREE.Vector3, fov: number, points: readonly P3[], set = true): Seen {
    const seen = this.seen;
    const tall = this.camera.aspect < 1;
    const rays = tall ? this.raysTall : this.raysWide;
    _f.subVectors(at, eye).normalize();
    _r.crossVectors(_f, _up).normalize();
    _u.crossVectors(_r, _f);
    const v = Math.tan((fov * Math.PI) / 360);
    const h = v * this.camera.aspect;
    let n = 0;
    if (tall !== this.fan.tall) this.fan.near = NaN;
    this.fan.tall = tall;
    for (const q of rays) {
      _d.copy(_f).addScaledVector(_r, q.x * h).addScaledVector(_u, q.y * v).normalize().toArray(this.dirs, n * 3);
      n++;
    }
    if (set) this.rays.set(this.dirs.subarray(0, n * 3));
    // (every cast of this picture is from the one spot: what stands near it is found once)
    let most: number = JUDGE.soon;
    for (let k = 0; k < points.length; k++) most = Math.max(most, Math.hypot(points[k]!.x - eye.x, points[k]!.y - eye.y, points[k]!.z - eye.z) + 0.2);
    this.drawn?.hold(eye, most);
    // (he stands, and so does the lens and all that is near it: what fills the picture is what it was)
    const near = this.drawn ? this.drawn.standing() : NaN;
    const step = (set ? 1e-4 : tier.lensStep) ** 2;
    const same = near === this.fan.near && this.fan.eye.distanceToSquared(eye) < step && this.fan.way.distanceToSquared(_f) < step * 0.01 && this.fan.v === v && this.fan.h === h;
    // (on a phone the arm's picture is asked for by some of its rays at a time; a cut, or a jump of the lens, by all of them)
    const turns = set || this.fan.eye.distanceToSquared(eye) > 0.25 || this.fan.way.distanceToSquared(_f) > 0.1 ? 1 : tier.rayTurns;
    this.fan.turn++;
    if (!same) this.fan.left = turns;
    if (this.fan.left > 0) {
      this.fan.left--;
      this.fan.near = near;
      this.fan.eye.copy(eye);
      this.fan.way.copy(_f);
      this.fan.v = v;
      this.fan.h = h;
      this.fill(eye, n, turns);
    }
    // the points that matter, and a hand to either side of each, stopping short of the body they are in
    let open = 0;
    const many = this.across;
    const { sides } = this.fan;
    const whole = turns === 1 || sides.length !== points.length * many;
    sides.length = points.length * many;
    for (let k = 0; k < points.length * many; k++) {
      if (!whole && (k + this.fan.turn) % 3) {
        if (sides[k]) open++;
        continue;
      }
      const p = points[(k / many) | 0]!;
      const o = ((k % many) - (many - 1) / 2) * this.hand;
      _d.set(p.x + _r.x * o - eye.x, p.y - eye.y, p.z + _r.z * o - eye.z);
      const far = _d.length() - 0.45;
      _d.normalize();
      // (an animal only for a set shot, which goes round it: the arm has its solids to keep it off)
      let ok = !this.people || !(this.people.between(eye, p, this.hero) || (set && this.people.beasts?.(eye, p)));
      if (far > 0.05) {
        const hit = this.physics.raycast(eye, _d, far, QUERY_SOLID);
        if (hit && this.physics.terrainHandles.has(hit.collider.handle)) ok = false;
        if (ok && this.drawn) {
          _d.toArray(this.dirs, 0);
          this.drawn.cast(eye, this.dirs, 1, far, this.out);
          ok = clear(this.out[0]!, far);
        }
      }
      sides[k] = ok;
      if (ok) open++;
    }
    this.drawn?.letGo();
    seen.sight = points.length ? open / (points.length * this.across) : 1;
    seen.inside = this.physics.sphereCast(eye, _up, 0.1, 0.02, QUERY_SOLID, true) < 1e-3;
    return seen;
  }

  /** The picture last filled in, and from where. */
  private readonly fan = { near: NaN, eye: new THREE.Vector3(), way: new THREE.Vector3(), v: 0, h: 0, tall: false, turn: 0, left: 0, sides: [] as boolean[] };
  /** What each ray of it last met: built near, built soon, rock near, rock soon (1, 2, 4, 8). */
  private readonly met = new Uint8Array(64);
  private readonly some = new Float32Array(64 * 3);

  /** How much of the picture something near the lens fills: `n` rays along `dirs`. */
  private fill(eye: THREE.Vector3, all: number, turns: number): void {
    const seen = this.seen;
    const { met, some } = this;
    // one in `turns` of them, spread over the picture
    let n = 0;
    for (let i = this.fan.turn % turns; i < all; i += turns) {
      for (let k = 0; k < 3; k++) some[n * 3 + k] = this.dirs[i * 3 + k]!;
      n++;
    }
    if (this.drawn) this.drawn.cast(eye, some, n, this.soon, this.out);
    else this.out.fill(this.soon);
    let built = 0;
    let rock = 0;
    let soon = 0;
    let rockSoon = 0;
    // (a ray into the solid world costs a kilobyte of wrappers: none are cast where no rock is that near)
    const rocky = this.physics.rockWithin(eye, this.soon);
    for (let i = 0; i < n; i++) {
      const at = (this.fan.turn % turns) + i * turns;
      const hit = rocky ? this.physics.raycast(eye, _d.fromArray(some, i * 3), this.soon, QUERY_SOLID) : null;
      if (hit && this.physics.terrainHandles.has(hit.collider.handle) && hit.dist < this.out[i]!) met[at] = hit.dist < JUDGE.near ? 12 : 8;
      else met[at] = (this.out[i]! < Math.min(JUDGE.near, this.soon) ? 1 : 0) | (this.out[i]! < this.soon ? 2 : 0);
    }
    for (let i = 0; i < all; i++) {
      const m = met[i]!;
      if (m & 1) built++;
      if (m & 2) soon++;
      if (m & 4) rock++;
      if (m & 8) rockSoon++;
    }
    seen.built = built / all;
    seen.rock = rock / all;
    seen.soon = soon / all;
    seen.rockSoon = rockSoon / all;
  }

  // ---- fading what is in the way

  private armT = 0;
  /** Judge the arm's own picture (`points`: him, and the foe beside him). In first person nothing fades. */
  judgeArm(dt: number, at: THREE.Vector3, fov: number, points: readonly P3[], on: boolean): void {
    this.drawn?.ahead(this.camera.position);
    if (!on) {
      this.wantNear = this.wantLine = false;
      return;
    }
    this.armT -= dt;
    if (this.armT > 0) return;
    this.armT = JUDGE.every;
    this.hand = 0.16;
    this.across = 3;
    this.soon = JUDGE.soon;
    const s = this.look(this.camera.position, at, fov, points, false);
    this.want();
    const step = JUDGE.every;
    if (s.rockSoon > JUDGE.rockSoon) this.pull = Math.max(JUDGE.pull, this.pull - step * (s.rock > JUDGE.most * 0.6 ? 5 : 2.2));
    else if (s.rockSoon < JUDGE.rockGone) this.pull = Math.min(1, this.pull + step * 0.35);
  }
  /** The share of its length the arm keeps: under 1 with rock at the lens. */
  pull = 1;

  /** How much wider than a body what fades on the line is, metres: in a fight there are two to see. */
  wideWant = 0;
  private wide = 0;
  /** The arm goes through what is built (camera.ts `throughT`): the hole reaches right up to him, or the wall at his back stays whole. */
  through = false;

  /** Ease the fades and hand them to the materials. */
  fades(dt: number): void {
    const ease = (v: number, want: boolean) => (want ? Math.min(1, v + dt / 0.12) : Math.max(0, v - dt / 0.35));
    // (two of its rays within the metre: at once. A lens swinging past a porch post at 6 m/s had it whole at three)
    this.fadeNear = this.wantNear && this.seen.built > JUDGE.most * 0.5 ? 1 : ease(this.fadeNear, this.wantNear);
    // (more of him hidden than seen: twice as fast, he is out of the picture until it is done)
    this.fadeLine = this.wantLine && this.seen.sight < 0.5 ? Math.min(1, this.fadeLine + dt / 0.06) : ease(this.fadeLine, this.wantLine);
    this.wide += (this.wideWant - this.wide) * (1 - Math.exp(-dt * 6));
    atmo.uLensFade.value.set(this.fadeNear, this.fadeLine, this.wide, this.through ? 1 : 0);
  }
}
