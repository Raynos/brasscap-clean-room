// The line's clearance, for the lens: with a train going by, or about to, the
// camera's arm stops short of the track as it would at a wall. Cars are solid
// to the lens too (physics.ts `hull`), but that alone let it hang out over the
// rails at the Halt, drop in for every car and spring out in every gap, with
// a crate across the bottom of the picture now and then.
import type { Vector3 } from 'three';

export const GAUGE = {
  /** Half the width the lens keeps out of, metres from the middle of the track: a car, its steps, and the lens's own air. */
  half: 2.1,
  /** The arm starts in this long before the engine is there, and is in this much later (seconds). */
  before: 3,
  ease: 2.2,
  /** The train is "here" this far up and down the line from him: the arm may lie along it. */
  along: 6,
  /** Never shorter than this for a train's sake: somebody at the very edge is looked at past the cars' own sides. */
  least: 1.5,
  /** Nobody farther from the line than this, or this far over or under it, has a lens that could reach it. */
  near: 9,
  level: 7,
} as const;

/** How far the line is shut to the lens at `at`, 0..1: the head of a train `long` metres is at `head`, going `speed`, round a loop of `loop`. */
export function gaugeShut(at: number, head: number, long: number, speed: number, loop: number): number {
  const wrap = (v: number) => ((v % loop) + loop) % loop;
  if (wrap(head + GAUGE.along - at) <= long + GAUGE.along * 2) return 1;
  if (speed <= 0.1) return 0;
  const secs = wrap(at - GAUGE.along - head) / speed;
  const k = Math.min(1, Math.max(0, (GAUGE.before - secs) / GAUGE.ease));
  return k * k * (3 - 2 * k);
}

interface P3 {
  x: number;
  y: number;
  z: number;
}

/** How far an arm from `o` along `d` may go of `len` before it is over a track that runs through (px, pz) along (tx, tz), shut `k`. */
export function gaugeRoom(o: P3, d: P3, len: number, px: number, pz: number, tx: number, tz: number, k: number): number {
  if (k <= 0) return len;
  const off = (o.x - px) * tz - (o.z - pz) * tx;
  const side = off < 0 ? -1 : 1;
  const from = off * side;
  // (on the line himself, with the train coming at him: the cars' sides are what stops the arm)
  if (from <= 1.2) return len;
  const toward = -(d.x * tz - d.z * tx) * side;
  if (toward < 1e-4) return len;
  const room = Math.max(GAUGE.least, (from - GAUGE.half) / toward);
  return room >= len ? len : len + (room - len) * k;
}

interface Line {
  path: { length: number; at(s: number, out: [number, number, number]): unknown };
  s: number;
  length: number;
  speed: number;
  riding: unknown;
}

const _p: [number, number, number] = [0, 0, 0];

/** Keeps where he is along the line, and answers the camera. */
export class Gauge {
  private at = 0;
  private lookT = 0;
  private px = 0;
  private pz = 0;
  private tx = 0;
  private tz = 1;
  /** How far the line beside him is shut to the lens now. */
  shut = 0;

  constructor(private readonly line: Line) {}

  /** Where the line is nearest to him, and is a train there? */
  update(dt: number, him: P3): void {
    const { path } = this.line;
    const near = (from: number, to: number, step: number): number => {
      let bd = Infinity;
      let best = this.at;
      for (let s = from; s <= to; s += step) {
        path.at(((s % path.length) + path.length) % path.length, _p);
        const d = (_p[0] - him.x) ** 2 + (_p[2] - him.z) ** 2 + ((_p[1] - him.y) * 0.5) ** 2;
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      this.at = ((best % path.length) + path.length) % path.length;
      return bd;
    };
    // (the whole loop looked over now and then, for somebody who came by another way)
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = 1;
      near(0, path.length, 4);
    }
    const d2 = near(this.at - 3, this.at + 3, 0.5);
    this.shut = 0;
    if (this.line.riding || d2 > GAUGE.near * GAUGE.near) return;
    path.at(this.at, _p);
    if (Math.abs(_p[1] - him.y) > GAUGE.level) return;
    this.shut = gaugeShut(this.at, this.line.s, this.line.length, this.line.speed, path.length);
    if (this.shut <= 0) return;
    this.px = _p[0];
    this.pz = _p[2];
    path.at((this.at + 1) % path.length, _p);
    this.tx = _p[0] - this.px;
    this.tz = _p[2] - this.pz;
    const l = Math.hypot(this.tx, this.tz) || 1;
    this.tx /= l;
    this.tz /= l;
  }

  /** How much of an arm `len` long from `o` along `d` the line leaves it (camera.ts `reach`). */
  readonly room = (o: Vector3, d: Vector3, len: number): number => (this.shut > 0 ? gaugeRoom(o, d, len, this.px, this.pz, this.tx, this.tz, this.shut) : len);
}
