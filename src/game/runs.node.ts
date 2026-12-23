// Straight runs through the built world, for tests (runs.world.test.ts) and
// tools: from every hitching post, eight headings, seven seconds with the
// stick held forward and nobody steering. Each run that stops is judged by
// what stands there, not by what the mover thought of it: an intended barrier
// (too high to vault, no way round near, met square on or in a corner) or a
// snag (anything else, which a person on foot would have gone over or round).
import * as THREE from 'three';
import { GROUP, GROUPS_PLAYER, QUERY_WORLD_ONLY, RAPIER, type Physics } from '../physics/physics';
import { RAILS } from '../world/rails-data';
import { HAND_RAILS } from '../world/rails-hand';
import { segDistance } from '../world/rails-logic';
import { POSTS, travelSpotAt } from './rpg/posts';

export const RUNS = {
  headings: 8,
  /** Off the compass points: the town is built square to them, and a run dead along a wall proves nothing. */
  skew: 0.13,
  seconds: 7,
  /** Stopped: this far or less made good over `window` seconds, as a share of the body's own speed. */
  window: 0.6,
  share: 0.2,
  /** An intended barrier has no way round within this, metres, either side... */
  way: 2.5,
  /** ...stands higher than this... */
  high: 1.25,
  /** (or has nothing to land on past it: a drop deeper than this) */
  drop: 1.5,
  /** ...and was met this near square on, degrees (or in a corner). */
  square: 8,
  /** A drop in one go deeper than this is a fall, metres; and going down faster than this is falling, not a slope walked, m/s. */
  fall: 6,
  falling: 3.6,
} as const;

/** A body a run drives: the drifter, the mare. */
export interface Runner {
  radius: number;
  height: number;
  /** What it runs at, m/s. */
  speed: number;
  /** Set it down as the game sets it down after a ride to a post. False when it cannot stand there. */
  place(x: number, y: number, z: number, yaw: number): boolean;
  /** One frame with the stick held at heading `yaw` (`go` false: let go). */
  frame(dt: number, yaw: number, go: boolean): void;
  readonly pos: THREE.Vector3;
  /** Go out of the world: a runner left standing at the last post is a wall to whoever runs there next. */
  leave(): void;
}

export interface Stop {
  post: string;
  deg: number;
  secs: number;
  x: number;
  y: number;
  z: number;
  /** Top of what stands in front, metres over the feet (4 = higher than looked, -1 = a guard rail). */
  high: number;
  /** Degrees off square to it (-1 unknown). */
  off: number;
  /** Metres to the nearest way round, left and right (9 = none looked far enough for). */
  left: number;
  right: number;
  kind: 'snag' | 'barrier';
}

/** A run's deepest fall in one go, over `RUNS.fall` metres, and the last footing before it. */
export interface Fall {
  post: string;
  deg: number;
  down: number;
  x: number;
  y: number;
  z: number;
  /** The guard rail within a metre of that footing, if there is one: then he went over it, and it is no open rim. */
  rail: string | null;
}

/** The nearest guard within a metre of (x, z) at about this height. */
function railBy(x: number, y: number, z: number): string | null {
  let best = 1;
  let id: string | null = null;
  for (const s of [...RAILS, ...HAND_RAILS]) {
    if (Math.abs((s.a[1] + s.b[1]) / 2 - y) > 4) continue;
    const d = segDistance(s, x, z);
    if (d < best) {
      best = d;
      id = s.id;
    }
  }
  return id;
}

export interface RunsReport {
  asked: number;
  /** Posts and headings that never started, with why: a test must say so, not skip them. */
  missing: string[];
  stops: Stop[];
  /** Runs that went over an edge, one entry a run: a run that ends in the canyon never stops, and counted as free. */
  falls: Fall[];
  /** Metres made good over all runs, and in how many seconds. */
  metres: number;
  seconds: number;
}

const QUERY_RAIL = (0xffff << 16) | GROUP.RAIL;
const DT = 1 / 60;
const IDENT = { x: 0, y: 0, z: 0, w: 1 };
const _o = new THREE.Vector3();
const _d = new THREE.Vector3();

/** Room for the body's trunk (over what it steps up) from `p`, `s` metres to the side, then on ahead. */
function lane(ph: Physics, p: THREE.Vector3, dx: number, dz: number, s: number, body: Runner, ahead: number): { side: number; on: number } {
  const r = body.radius * 0.85;
  const lift = 0.52;
  const half = Math.max(0.05, (body.height - lift) / 2 - r);
  const cap = new RAPIER.Capsule(half, r);
  // (a hand back from the face, or the sideways cast starts against it)
  const o = { x: p.x - dx * 0.12, y: p.y + lift + r + half, z: p.z - dz * 0.12 };
  // (a guard rail is never stepped over, however low it stands on the slope inside it: that one is felt for from the feet)
  const low = new RAPIER.Capsule(lift / 2, r);
  const cast = (v: { x: number; y: number; z: number }, len: number) => {
    if (len <= 0) return 0;
    const h = ph.world.castShape(o, IDENT, v, cap, 0, len, true, undefined, GROUPS_PLAYER);
    const g = ph.world.castShape({ x: o.x, y: p.y + 0.1 + r + lift / 2, z: o.z }, IDENT, v, low, 0, len, true, undefined, QUERY_RAIL);
    return Math.min(h ? h.time_of_impact : len, g ? g.time_of_impact : len);
  };
  const a = Math.abs(s);
  const sg = Math.sign(s);
  const side = cast({ x: -dz * sg, y: 0, z: dx * sg }, a);
  if (side < a - 1e-3) return { side, on: 0 };
  o.x += -dz * s;
  o.z += dx * s;
  return { side, on: cast({ x: dx, y: 0, z: dz }, ahead + 0.12) - 0.12 };
}

/** Height of the ground under (x, z), looked for from `from` down `drop` metres. */
function under(ph: Physics, x: number, z: number, from: number, drop: number): number {
  _o.set(x, from, z);
  const h = ph.raycast(_o, _d.set(0, -1, 0), drop, QUERY_WORLD_ONLY);
  return h ? h.point.y : -Infinity;
}

/**
 * What stopped a body at `p` heading (dx, dz): measured from the world alone.
 * A person could have gone over it (`high` or lower, with ground to land on),
 * round it (`way` or nearer), or along it (off square, with the way along
 * open): then it is a snag. Else it is a barrier somebody built or the rock is.
 */
export function judgeStop(ph: Physics, p: THREE.Vector3, dx: number, dz: number, body: Runner): Pick<Stop, 'high' | 'off' | 'left' | 'right' | 'kind'> {
  const need = body.radius * 2 + 0.8;
  // how high it stands: the highest ground or thing in the next metre and a half, on any of three lines
  let high = 0;
  let rail = false;
  for (let h = 0.1; h <= 4; h += 0.05) {
    for (const s of [-0.7, 0, 0.7]) {
      _o.set(p.x - dz * s * body.radius, p.y + h, p.z + dx * s * body.radius);
      if (ph.raycast(_o, _d.set(dx, 0, dz), body.radius + 1.4, QUERY_WORLD_ONLY)) high = h;
      else if (h < 1.5 && ph.raycast(_o, _d, body.radius + 0.6, QUERY_RAIL)) rail = true;
    }
  }
  // and what is past it to land on
  let land = false;
  for (let d = body.radius + 0.5; d < body.radius + 2.4 && !land; d += 0.2) {
    const y = under(ph, p.x + dx * d, p.z + dz * d, p.y + RUNS.high + 0.3, RUNS.high + 0.3 + RUNS.drop);
    land = y > p.y - RUNS.drop && y <= p.y + RUNS.high;
  }
  const over = high <= RUNS.high && land && !rail;
  const way = (sg: number): number => {
    for (let s = 0.3; s <= 4; s += 0.2) {
      const l = lane(ph, p, dx, dz, s * sg, body, need);
      if (l.side < s - 1e-3) return 9;
      // (the sweep is level: where a rim falls away beside him it passes over the guard's top, and that is no way round)
      if (l.on >= need - 1e-3) return under(ph, p.x + dx * need - dz * s * sg, p.z + dz * need + dx * s * sg, p.y + 0.5, 0.5 + RUNS.drop) > -Infinity ? s : 9;
    }
    return 9;
  };
  const left = way(1);
  const right = way(-1);
  const e = 0.35;
  const l = lane(ph, p, dx, dz, e, body, 2).on;
  const r = lane(ph, p, dx, dz, -e, body, 2).on;
  const off = l < 1.9 || r < 1.9 ? Math.atan((l - r) / (2 * e)) : NaN;
  // along it, the way it turns him: shut within a stride is a corner
  let corner = false;
  if (Number.isFinite(off)) {
    const c = Math.cos(off);
    const n = Math.sin(off);
    const sg = off >= 0 ? 1 : -1;
    const tx = -dz * c * sg + dx * n * sg;
    const tz = dx * c * sg + dz * n * sg;
    corner = lane(ph, p, tx, tz, 0, body, 1.1).on < 1.0;
  }
  const deg = (Math.abs(off) * 180) / Math.PI;
  const kind = !over && Math.min(left, right) > RUNS.way && (corner || deg < RUNS.square) ? 'barrier' : 'snag';
  return { high: rail ? -1 : +high.toFixed(2), off: Number.isFinite(deg) ? Math.round(deg) : -1, left: +left.toFixed(1), right: +right.toFixed(1), kind };
}

/** Every post, every heading. */
export function straightRuns(ph: Physics, heightAt: (x: number, z: number) => number, body: Runner, posts: readonly string[] = POSTS.map((p) => p.id), skew: number = RUNS.skew): RunsReport {
  const out: RunsReport = { asked: 0, missing: [], stops: [], falls: [], metres: 0, seconds: 0 };
  const back = Math.round(RUNS.window / DT);
  for (const id of posts) {
    const at = travelSpotAt(id, heightAt);
    for (let k = 0; k < RUNS.headings; k++) {
      out.asked++;
      const yaw = (k * 2 * Math.PI) / RUNS.headings + skew;
      const deg = Math.round((yaw * 180) / Math.PI);
      if (!at) {
        out.missing.push(`${id} ${deg}: no such post`);
        continue;
      }
      ph.ensureTerrain(at);
      if (!body.place(at.x, at.y, at.z, yaw)) {
        out.missing.push(`${id} ${deg}: could not stand at (${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)})`);
        continue;
      }
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      const xs: number[] = [];
      const zs: number[] = [];
      const x0 = body.pos.x;
      const z0 = body.pos.z;
      // the last footing, and the deepest fall from one
      const lip = body.pos.clone();
      let was = body.pos.y;
      let fall: Fall | null = null;
      for (let t = 0; t < RUNS.seconds; t += DT) {
        ph.ensureTerrain(body.pos);
        body.frame(DT, yaw, true);
        out.seconds += DT;
        if (was - body.pos.y < RUNS.falling * DT) lip.copy(body.pos);
        else if (lip.y - body.pos.y > (fall?.down ?? RUNS.fall)) fall = { post: id, deg, down: +(lip.y - body.pos.y).toFixed(1), x: +lip.x.toFixed(1), y: +lip.y.toFixed(1), z: +lip.z.toFixed(1), rail: null };
        was = body.pos.y;
        xs.push(body.pos.x);
        zs.push(body.pos.z);
        const n = xs.length;
        // (the first moments are the run-up)
        if (t < 0.4 + RUNS.window) continue;
        const made = Math.hypot(xs[n - 1]! - xs[n - 1 - back]!, zs[n - 1]! - zs[n - 1 - back]!);
        if (made < body.speed * RUNS.window * RUNS.share) {
          out.stops.push({ post: id, deg, secs: +t.toFixed(1), x: +body.pos.x.toFixed(1), y: +body.pos.y.toFixed(1), z: +body.pos.z.toFixed(1), ...judgeStop(ph, body.pos, dx, dz, body) });
          break;
        }
      }
      if (fall) out.falls.push({ ...fall, rail: railBy(fall.x, fall.y, fall.z) });
      out.metres += Math.hypot(body.pos.x - x0, body.pos.z - z0);
      body.frame(DT, yaw, false);
    }
  }
  body.leave();
  return out;
}

export const say = (s: Stop): string =>
  `${s.kind} ${s.post} ${s.deg} deg after ${s.secs} s at (${s.x}, ${s.y}, ${s.z}): ${s.high < 0 ? 'a guard rail' : s.high >= 3.9 ? 'high' : s.high + ' m high'}, ${s.off < 0 ? 'nothing to measure' : s.off + ' deg off square'}, way round ${s.left >= 9 ? 'none' : s.left + ' m'} left, ${s.right >= 9 ? 'none' : s.right + ' m'} right`;
