// June Kessler's ride in the race round the rim, as plain numbers: her own line, how hard she pushes, and how she keeps
// off the drifter. She goes by the mare's own rules (horse-logic.ts: the same gallop, the same turns) and by seconds, so
// the race is the same at any frame rate. No three.js and no physics here (june-logic.test.ts); june.ts draws her.
import { approach, clamp, HORSE, lerp, smooth, turnRate, wrap } from '../horse-logic';

/**
 * Once round, from the chalk line: x, z, and how far to the left and to the right of there a horse has open, level
 * ground (m). June's yard is hers: up past Pa's fence, back between the barn's lean-to and the rock, down to the
 * Sisters, up the dry wash, home. (Measured on the built world: june.world.test.ts.)
 */
export const LOOP: readonly (readonly [x: number, z: number, left: number, right: number])[] = [
  [413, 262, 2.6, 2.6],
  [419, 256.8, 2.5, 2.6],
  [426, 250.4, 2.5, 4],
  [432, 244.4, 2.5, 4],
  [436.6, 240, 0.75, 4],
  [440.4, 238.7, 0.75, 3],
  [442.8, 240.7, 0.75, 3],
  [442.4, 244.4, 1, 3],
  [440.6, 248.6, 1, 4],
  [437.4, 253.6, 4, 0.5],
  [434.4, 258.4, 0.25, 0.5],
  [432, 262.6, 0.25, 1],
  [431.7, 266.6, 0.25, 0.5],
  [432.1, 271, 2.25, 0.5],
  [432.2, 276.5, 0.25, 0.5],
  [432, 282, 0.25, 0.25],
  [430.2, 288, 0.25, 0.25],
  [428.4, 297, 2.5, 4],
  [429, 308, 4, 4],
  [430.6, 317, 4, 4],
  [431.2, 326, 4, 4],
  [429.6, 330.6, 4, 4],
  [425.6, 331, 4, 4],
  [419.4, 325, 1, 4],
  [411.8, 314.8, 1, 4],
  [405.4, 308.4, 4, 4],
  [403.2, 303.4, 3.5, 4],
  [404.6, 298.6, 0.75, 4],
  [406.6, 293.4, 0.75, 1.25],
  [408.2, 287, 0.75, 1.25],
  [409.8, 280, 0.75, 3],
  [410.6, 274, 1, 3.25],
  [411.2, 268, 3.25, 3.75],
];
export const LAPS = 2;

/** Metres between two points of the line as it is worked out. */
const STEP = 0.5;

/** The loop as a smooth line that closes on itself, `s` metres from the start. */
export class Loop {
  /** Once round, m. */
  readonly long: number;
  readonly n: number;
  private readonly d: Float64Array; // x, z, yaw, bend, left, right, pace: seven to a point

  constructor(knots: readonly (readonly [number, number, number, number])[] = LOOP) {
    const k = knots.length;
    const fine: number[][] = [];
    // (through every knot, by the chord between its neighbours: Catmull and Rom, a tenth of the way at a time)
    for (let i = 0; i < k; i++) {
      const [a, b, c, e] = [knots[(i + k - 1) % k]!, knots[i]!, knots[(i + 1) % k]!, knots[(i + 2) % k]!];
      for (let j = 0; j < 40; j++) {
        const t = j / 40;
        const at = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t * t * t);
        fine.push([at(0), at(1), b[2] + (c[2] - b[2]) * t, b[3] + (c[3] - b[3]) * t]);
      }
    }
    const cum = [0];
    for (let i = 0; i < fine.length; i++) {
      const [p, q] = [fine[i]!, fine[(i + 1) % fine.length]!];
      cum.push(cum[i]! + Math.hypot(q[0]! - p[0]!, q[1]! - p[1]!));
    }
    this.long = cum[fine.length]!;
    this.n = Math.round(this.long / STEP);
    const n = this.n;
    const d = (this.d = new Float64Array(n * 7));
    for (let i = 0, f = 0; i < n; i++) {
      const s = (i / n) * this.long;
      while (cum[f + 1]! <= s) f++;
      const u = (s - cum[f]!) / (cum[f + 1]! - cum[f]!);
      const [p, q] = [fine[f]!, fine[(f + 1) % fine.length]!];
      for (const [to, from] of [[0, 0], [1, 1], [4, 2], [5, 3]] as const) d[i * 7 + to] = p[from]! + (q[from]! - p[from]!) * u;
    }
    const step = this.long / n;
    const get = (i: number, q: number) => d[(((i % n) + n) % n) * 7 + q]!;
    for (let i = 0; i < n; i++) d[i * 7 + 2] = Math.atan2(get(i + 2, 0) - get(i - 2, 0), get(i + 2, 1) - get(i - 2, 1));
    // how sharply it bends, over a horse's length or two, and what she can carry round it: all that a horse can turn
    for (let i = 0; i < n; i++) {
      const bend = wrap(get(i + 3, 2) - get(i - 3, 2)) / (6 * step);
      d[i * 7 + 3] = bend;
      let v: number = HORSE.gallop;
      while (v > 3 && Math.abs(bend) * v > turnRate(v)) v -= 0.1;
      d[i * 7 + 6] = v;
    }
    // (and she eases for a bend before she is in it)
    for (let i = 2 * n; i-- > 0; ) {
      const a = (i % n) * 7 + 6;
      d[a] = Math.min(d[a]!, Math.sqrt(get(i + 1, 6) ** 2 + 2 * HORSE.ease * 0.9 * step));
    }
  }

  private read(s: number, q: number): number {
    const f = ((((s / this.long) % 1) + 1) % 1) * this.n;
    const i = Math.floor(f) % this.n;
    const a = this.d[i * 7 + q]!;
    const b = this.d[((i + 1) % this.n) * 7 + q]!;
    return q === 2 ? a + wrap(b - a) * (f - Math.floor(f)) : a + (b - a) * (f - Math.floor(f));
  }

  /** Where that is, `lat` metres to the right of the line, and the way it goes there. */
  at(s: number, lat: number, out: { x: number; z: number; yaw: number }): typeof out {
    const yaw = this.read(s, 2);
    out.x = this.read(s, 0) - Math.cos(yaw) * lat;
    out.z = this.read(s, 1) + Math.sin(yaw) * lat;
    out.yaw = yaw;
    return out;
  }
  /** Radians a metre, + to the left. */
  bend(s: number): number {
    return this.read(s, 3);
  }
  left(s: number): number {
    return this.read(s, 4);
  }
  right(s: number): number {
    return this.read(s, 5);
  }
  /** The most she can carry there, m/s. */
  pace(s: number): number {
    return this.read(s, 6);
  }

  /** The nearest place on the line to (x, z), looked for between two others. */
  near(x: number, z: number, from: number, to: number): number {
    let best = from;
    let bd = Infinity;
    for (let s = from; s <= to; s += STEP) {
      const d = (this.read(s, 0) - x) ** 2 + (this.read(s, 1) - z) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }
}

/** How hard she rides by the share of the race behind her: away first, a breather, a surge past the well, and all of it at the end. */
const PLAN: readonly (readonly [share: number, pace: number])[] = [
  [0, 11.6],
  [0.12, 11.6],
  [0.2, 9.2],
  [0.4, 8.2],
  [0.5, 8.8],
  [0.58, 10.5],
  [0.7, 9],
  [0.82, 8.4],
  [0.9, 10],
  [1, 11.4],
];
export const RIDE = {
  /** She is off this long after the word, s: a rider, not a clock. */
  wake: 0.18,
  /** Out in front by more than this she sits up and looks round (m)... */
  easy: 7,
  /** ...and at this far she only canters: so much of her pace is left. */
  far: 30,
  slack: 0.82,
  /** Behind by this much she has asked for all there is: so much more. */
  chase: 18,
  press: 1.04,
  /** Room she leaves between the two horses, middle to middle, m; and the least there ever is. */
  berth: 2,
  least: 1.3,
  /** Sideways, m/s, at a run. */
  aside: 2.6,
  /** A horse from nose to tail, and what she keeps behind another, m. */
  length: 2.5,
  behind: 3.1,
} as const;

/** What she would ride there with nobody else in the race, m/s, before the bends. */
export function plan(share: number): number {
  let i = 1;
  while (i < PLAN.length - 1 && PLAN[i]![0] < share) i++;
  const [a, b] = [PLAN[i - 1]!, PLAN[i]!];
  return lerp(a[1], b[1], clamp((share - a[0]) / (b[0] - a[0]), 0, 1));
}

/** How the race stands with her: `gap` metres ahead of the drifter (less than nothing: behind). */
export function temper(gap: number): number {
  return gap > 0 ? lerp(1, RIDE.slack, smooth(RIDE.easy, RIDE.far, gap)) : lerp(1, RIDE.press, smooth(0, RIDE.chase, -gap));
}

/** The other horse: where it is, how fast, and how far round (m of the line since the start). */
export interface Rival {
  x: number;
  z: number;
  v: number;
  far: number;
}

/** The ride itself. `s` is metres since the start and goes on past the finish while she pulls up. */
export class JuneRide {
  s = 0;
  lat: number;
  /** Sideways speed, m/s, + to the right. */
  lv = 0;
  v = 0;
  /** Seconds since the word. */
  t = 0;
  x = 0;
  z = 0;
  yaw = 0;
  readonly whole: number;
  private side: 0 | -1 | 1 = 0;
  private readonly here = { x: 0, z: 0, yaw: 0 };

  constructor(readonly loop: Loop, lat: number, laps = LAPS) {
    this.lat = lat;
    this.whole = loop.long * laps;
    this.place();
  }

  get done(): boolean {
    return this.s >= this.whole;
  }

  /** `dt` seconds of it, in steps small enough that the race does not know how many frames there were. */
  ride(dt: number, him: Rival): void {
    const n = Math.max(1, Math.ceil(dt * 120 - 1e-6));
    for (let i = 0; i < n; i++) this.step(dt / n, him);
    this.place();
  }

  private step(dt: number, him: Rival): void {
    this.t += dt;
    if (this.t < RIDE.wake) return;
    const { loop } = this;
    const gap = this.s - him.far;
    let want = this.done ? 0 : Math.min(loop.pace(this.s), plan(this.s / this.whole) * temper(gap));
    // where the other horse is, seen along her line and across it
    const at = loop.at(this.s, 0, this.here);
    const dx = him.x - at.x;
    const dz = him.z - at.z;
    const along = dx * Math.sin(at.yaw) + dz * Math.cos(at.yaw);
    const across = -dx * Math.cos(at.yaw) + dz * Math.sin(at.yaw);
    const off = across - this.lat;
    const left = -this.least(true, 6);
    const right = this.least(false, 6);
    let to = clamp(0, left, right);
    let hard = false;
    // Beside, or soon to be: she gives a berth on the side she is on, or on the other if there is no room there.
    const reach = RIDE.length + 1.5 + Math.max(0, this.v - him.v) * 1.1;
    const back = RIDE.length + 1.5 + Math.max(0, him.v - this.v) * 1.1;
    if (along > -back && along < reach) {
      // (room there now, and for as long as it takes to be past)
      const on = 6 + this.v;
      const open = (side: number) => {
        const l = across + side * RIDE.berth;
        return side > 0 ? l <= this.least(false, on) + 0.1 : l >= -this.least(true, on) - 0.1;
      };
      if (!this.side) this.side = off > 0 ? -1 : 1;
      let clear = open(this.side);
      // (once they are level nobody changes sides)
      if (!clear && Math.abs(along) > RIDE.length && open(-this.side)) {
        this.side = this.side > 0 ? -1 : 1;
        clear = true;
      }
      const l = across + this.side * RIDE.berth;
      to = this.side > 0 ? clamp(Math.max(0, l), left, right) : clamp(Math.min(0, l), left, right);
      const apart = (l - this.lat) * this.side < 0.35; // she has her berth already
      if (!clear || !apart) {
        if (along > (clear ? RIDE.length : -1.2)) {
          // Not past there: she sits in behind until she may.
          want = Math.min(want, along < RIDE.behind ? him.v * 0.75 : him.v + (along - RIDE.behind) * 0.9);
          hard = along < RIDE.behind + 1.5;
        } else if (along < 0 && !clear && !this.done) want = Math.max(want, Math.min(loop.pace(this.s), him.v + 1.5)); // her nose in front, and the gap is hers
      }
    } else this.side = 0;
    // (nose to tail with somebody who pulls up: she sits back hard)
    this.v = hard && want < this.v ? Math.max(want, this.v - HORSE.refuse * dt) : approach(this.v, want, dt, false).speed;
    const most = RIDE.aside * smooth(0, 5, this.v);
    const lv = clamp((to - this.lat) * 2.4, -most, most);
    this.lv += (lv - this.lv) * (1 - Math.exp(-dt * 6));
    this.lat += this.lv * dt;
    this.s += this.v * dt;
    // And whatever anybody does, never through him: too near, she is shouldered aside, or drops back.
    const [a, o] = [along - this.v * dt, across - this.lat];
    if (Math.abs(a) < RIDE.length && Math.abs(o) < RIDE.least + 0.2) {
      const push = Math.min(3 * dt, RIDE.least + 0.2 - Math.abs(o));
      const lat = clamp(this.lat - (o > 0 || (o === 0 && this.side < 0) ? push : -push), left, right);
      if (lat === this.lat && a > 0.4) this.v = Math.min(this.v, Math.max(0, him.v - 1));
      this.lat = lat;
    }
  }

  /** The least room on that side from here to `on` metres further. */
  private least(left: boolean, on: number): number {
    const { loop, s } = this;
    let m = 9;
    for (let d = 0; d <= on; d += 2) m = Math.min(m, left ? loop.left(s + d) : loop.right(s + d));
    return m;
  }

  private place(): void {
    const at = this.loop.at(this.s, this.lat, this.here);
    this.x = at.x;
    this.z = at.z;
    this.yaw = wrap(at.yaw - Math.atan2(this.lv, Math.max(2, this.v)));
  }
}

/** Where along the race the drifter is: the gates taken say which stretch, and the nearest place on the line how far down it. */
export function farOf(loop: Loop, x: number, z: number, from: number, to: number): number {
  return clamp(loop.near(x, z, from, to), from, to);
}

/** The gates as places on the line, one after another round every lap. */
export function gateMarks(loop: Loop, gates: readonly { x: number; z: number }[], laps = LAPS): number[] {
  const one = gates.map((g, i) => (i === gates.length - 1 ? loop.long : loop.near(g.x, g.z, 0, loop.long)));
  return Array.from({ length: laps }, (_, l) => one.map((s) => s + l * loop.long)).flat();
}
