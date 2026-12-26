// A gun that goes on by itself while the trigger is held: how fast it is
// turning, which frame a round leaves on, and how far its cone has opened.
// Combat (combat.ts), the picture (iron-finish.ts) and the numbers
// (data/kit.ts) all read this one, so they cannot tell different stories. Pure.
import type { AutoWorks, WeaponDef } from './defs';

/** Share of a round already on its way when a rested gun is pulled: the first one is out in about a seventh of a second. */
const HEAD = 0.45;
/** Seconds for the cone to close again once it is let go. */
const COOL = 0.7;

export interface Trigger {
  held: boolean;
  /** Rounds left, and what the magazine takes. */
  rounds: number;
  mag: number;
  /** Rounds a minute at full rate. */
  rpm: number;
}

export class AutoFire {
  /** 0 still to 1 at its full rate. */
  spin = 0;
  /** 0 a tight cone to 1 as wide as it gets. */
  heat = 0;
  /** Rounds' worth of turning it has done, fired or not: the barrels and the crank stand where this says. */
  turn = 0;
  /** Is it firing? (Not: is it still turning.) */
  on = false;
  private fed: number;
  private owed = false;

  constructor(readonly works: AutoWorks) {
    this.fed = this.head;
  }

  private get head(): number {
    return this.works.up > 0 ? HEAD : 1;
  }

  /** The trigger went down: a round is owed for it, however short the press (a tap is over before the barrels are up). */
  pull(): void {
    this.owed = true;
  }

  /** Let go of everything at once (put away, struck down). */
  stop(): void {
    this.owed = this.on = false;
    this.spin = this.heat = 0;
    this.fed = this.head;
  }

  /** Driven from outside for a while, `rate` rounds a second (a skill has the trigger). */
  drive(dt: number, rate: number): void {
    this.on = true;
    this.owed = false;
    this.spin = 1;
    this.turn += rate * dt;
    this.heat = Math.min(1, this.heat + (rate * dt) / this.works.run);
  }

  /** `dt` seconds on. Returns the rounds that leave in them. */
  step(dt: number, t: Trigger): number {
    const { up, down, from, tired, run } = this.works;
    const full = t.rpm / 60;
    this.on = (t.held || this.owed) && t.rounds > 0;
    if (!this.on) {
      this.owed = false;
      this.spin = down > 0 ? Math.max(0, this.spin - dt / down) : 0;
      this.heat = Math.max(0, this.heat - dt / COOL);
      this.turn += full * this.spin * dt;
      // (never quicker by letting go and pulling again than by holding on)
      this.fed = Math.min(this.head, this.fed + full * from * dt);
      return 0;
    }
    this.spin = up > 0 ? Math.min(1, this.spin + dt / up) : 1;
    const wound = tired === undefined ? 1 : tired + (1 - tired) * (t.rounds / t.mag);
    const step = full * (from + (1 - from) * this.spin) * wound * dt;
    this.turn += step;
    this.fed += step;
    const n = Math.min(t.rounds, Math.floor(this.fed + 1e-9));
    if (!n) return 0;
    this.fed -= n;
    this.owed = false;
    this.heat = Math.min(1, this.heat + n / run);
    return n;
  }
}

const spent = new Map<string, number>();
/** Seconds from the pull to the last round of a full magazine, the trigger held. */
export function emptied(works: AutoWorks, rpm: number, mag: number): number {
  const key = `${works.up}/${works.from}/${works.tired}/${rpm}/${mag}`;
  let s = spent.get(key);
  if (s === undefined) {
    const a = new AutoFire(works);
    let rounds = mag;
    let n = 0;
    while (rounds > 0) {
      n++;
      rounds -= a.step(1 / 240, { held: true, rounds, mag, rpm });
    }
    spent.set(key, (s = n / 240));
  }
  return s;
}

/** How wide its cone stands over a whole magazine, degrees: half of it aimed, and most of the way open. */
export function runCone(w: WeaponDef): number {
  return ((w.spread ?? 2) + (w.spreadAimed ?? 0.5)) / 2 + (w.auto?.opens ?? 0) * 0.6;
}
/** What its every `nth` round adds to a magazine, as a share of it. */
export function nthWorth(w: WeaponDef): number {
  const mag = w.mag ?? 1;
  return w.nth ? (Math.floor(mag / w.nth.n) * (w.nth.mult - 1)) / mag : 0;
}

/** Half the width and half the height of a standing man, m. */
const MAN = [0.34, 0.85] as const;
/** Share of the rounds of a cone `deg` wide (half angle) that strike a man `far` metres off, held on his middle. */
export function coneLands(deg: number, far: number): number {
  const r = far * Math.tan((deg * Math.PI) / 180);
  if (r <= MAN[0]) return 1;
  // the part of the disc between his sides, below his hat and above his boots
  let area = 0;
  const N = 40;
  for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N) * MAN[0];
    area += Math.min(MAN[1], Math.sqrt(r * r - x * x)) * 4 * (MAN[0] / N);
  }
  return area / (Math.PI * r * r);
}
