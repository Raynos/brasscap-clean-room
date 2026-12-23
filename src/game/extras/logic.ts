// The pure parts of the optional content layer: set progress, scoring and
// medals, ray tests for targets, course gates, which happening may start and
// where, container refills, reward scaling. No three.js, no DOM (logic.test.ts).
import type { ActivityDef } from '../data/activities';
import type { ExtraSite } from '../data/extras-sites';
import type { HappeningDef } from '../data/happenings';
import type { LevelBand } from '../defs';

export interface RandomLike {
  next(): number;
}
export const mathRandom: RandomLike = { next: () => Math.random() };

export interface P3 {
  x: number;
  y: number;
  z: number;
}

// ------------------------------------------------------------------ sets

/** Found / total for a set, given the found ids and the set's row ids. */
export function setProgress(rowIds: readonly string[], found: ReadonlySet<string>): { found: number; total: number } {
  let n = 0;
  for (const id of rowIds) if (found.has(id)) n++;
  return { found: n, total: rowIds.length };
}

/** "Brass Survey Cap 3 / 20". */
export function collectToast(noun: string, found: number, total: number): string {
  return `${noun}  ${found} / ${total}`;
}

// ------------------------------------------------------------------ time & score

/** 0:42 (happening clocks). */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 12.3 s, 1:02.3 (run times). */
export function formatTime(sec: number): string {
  const t = Math.max(0, Math.floor(sec * 10) / 10);
  if (t < 60) return `${t.toFixed(1)} s`;
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`;
}

export function formatScore(def: Pick<ActivityDef, 'score'>, score: number): string {
  return def.score === 'time' ? formatTime(score) : String(Math.round(score));
}

export type Medal = 'gold' | 'silver' | 'bronze' | '';

export function medalFor(def: Pick<ActivityDef, 'medals' | 'higherIsBetter'>, score: number): Medal {
  const [b, s, g] = def.medals;
  const ok = (m: number) => (def.higherIsBetter ? score >= m : score <= m);
  return ok(g) ? 'gold' : ok(s) ? 'silver' : ok(b) ? 'bronze' : '';
}

/** Does a finished run count (pay, best, quests)? A points or count round must hit something; a clock only stops on a finish. */
export function earnsPay(def: Pick<ActivityDef, 'score'>, score: number): boolean {
  return def.score === 'time' || score > 0;
}

/** Would `score` beat `best` (no best yet = yes)? Same rule as PlayerState.setBest. */
export function beats(def: Pick<ActivityDef, 'higherIsBetter'>, score: number, best: number | undefined): boolean {
  return best === undefined || (def.higherIsBetter ? score > best : score < best);
}

// ------------------------------------------------------------------ targets

/** Distance along a unit ray to a sphere, or -1 if it misses (or is behind). */
export function rayHitSphere(o: P3, d: P3, c: P3, r: number): number {
  const ox = c.x - o.x;
  const oy = c.y - o.y;
  const oz = c.z - o.z;
  const t = ox * d.x + oy * d.y + oz * d.z;
  if (t < 0) return -1;
  const px = ox - d.x * t;
  const py = oy - d.y * t;
  const pz = oz - d.z * t;
  const d2 = px * px + py * py + pz * pz;
  if (d2 > r * r) return -1;
  return t - Math.sqrt(r * r - d2);
}

export type GalleryTarget = 'duck' | 'outlaw' | 'deacon';
export const GALLERY_POINTS: Record<GalleryTarget, number> = { duck: 10, outlaw: 20, deacon: 50 };

/** Which tin pops up next: mostly ducks, some outlaws, now and then the deacon. */
export function galleryPick(r: number): GalleryTarget {
  return r < 0.08 ? 'deacon' : r < 0.42 ? 'outlaw' : 'duck';
}

/** Powder range: points for a blast this far from a barrel. */
export function dynamitePoints(dist: number): number {
  return dist < 1.5 ? 100 : dist < 3 ? 60 : dist < 4.5 ? 30 : 0;
}

// ------------------------------------------------------------------ courses

/** Gates passed in order: within `radius` (horizontal) and `height` (vertical) of the next one. */
export class CourseRun {
  next = 0;
  constructor(
    readonly gates: readonly P3[],
    readonly radius = 4.5,
    readonly height = 6,
  ) {}

  get done(): boolean {
    return this.next >= this.gates.length;
  }

  /** True when this position passes the next gate. */
  step(px: number, py: number, pz: number): boolean {
    const g = this.gates[this.next];
    if (!g) return false;
    const dx = px - g.x;
    const dz = pz - g.z;
    if (dx * dx + dz * dz > this.radius * this.radius || Math.abs(py - g.y) > this.height) return false;
    this.next++;
    return true;
  }
}

// ------------------------------------------------------------------ happenings

export interface HappeningCtx {
  region: string;
  level: number;
  now: number;
  /** Game time each happening may start again. */
  readyAt: ReadonlyMap<string, number>;
}

/**
 * How far above or below the drifter a happening may be (m). Regions are read
 * off the map from above, so the foot of a cliff and the town on top of it are
 * one place to them; a clock must not start on something up a lift.
 */
export const SAME_LEVEL = 12;

/** Happenings that may start on their own here and now. */
export function eligibleHappenings(defs: readonly HappeningDef[], c: HappeningCtx): HappeningDef[] {
  return defs.filter((d) => d.auto && c.level >= d.minLevel && d.regions.includes(c.region) && (c.readyAt.get(d.id) ?? 0) <= c.now);
}

export function weightedPick<T extends { weight: number }>(list: readonly T[], rng: RandomLike): T | null {
  let total = 0;
  for (const x of list) total += Math.max(0, x.weight);
  if (total <= 0) return null;
  let r = rng.next() * total;
  for (const x of list) {
    r -= Math.max(0, x.weight);
    if (r < 0) return x;
  }
  return list[list.length - 1] ?? null;
}

/**
 * A site near the player but not on top of them: horizontal distance in
 * [minD, maxD], within `maxDy` metres of their height, and not where `avoid`
 * says (beside a living camp). Random among those.
 */
export function pickSite<T extends ExtraSite>(sites: readonly T[], p: P3, minD: number, maxD: number, rng: RandomLike, groundAt: (x: number, z: number) => number, maxDy = SAME_LEVEL, avoid?: (x: number, z: number) => boolean): T | null {
  const ok: T[] = [];
  for (const s of sites) {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < minD || d > maxD) continue;
    const y = s.y ?? groundAt(s.x, s.z);
    if (Math.abs(y - p.y) > maxDy || avoid?.(s.x, s.z)) continue;
    ok.push(s);
  }
  if (!ok.length) return null;
  return ok[Math.min(ok.length - 1, Math.floor(rng.next() * ok.length))]!;
}

/** Point `d` metres along a polyline, and its heading (unit x, z). */
export function alongRoute(route: readonly ExtraSite[], d: number, out: { x: number; z: number; dx: number; dz: number }): typeof out {
  let left = Math.max(0, d);
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]!;
    const b = route[i + 1]!;
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    if (left <= l || i === route.length - 2) {
      const t = Math.min(1, left / l);
      out.x = a.x + (b.x - a.x) * t;
      out.z = a.z + (b.z - a.z) * t;
      out.dx = (b.x - a.x) / l;
      out.dz = (b.z - a.z) / l;
      return out;
    }
    left -= l;
  }
  const a = route[0]!;
  out.x = a.x;
  out.z = a.z;
  out.dx = 0;
  out.dz = 1;
  return out;
}

export function routeLength(route: readonly ExtraSite[]): number {
  let l = 0;
  for (let i = 0; i < route.length - 1; i++) l += Math.hypot(route[i + 1]!.x - route[i]!.x, route[i + 1]!.z - route[i]!.z);
  return l;
}

// ------------------------------------------------------------------ levels & rewards

const BAND_RANGE: Record<LevelBand, [number, number]> = {
  '1-3': [1, 3],
  '4-6': [4, 6],
  '7-9': [7, 9],
  '10-12': [10, 12],
  '13-15': [13, 15],
  '16-18': [16, 18],
  '20': [20, 20],
};

export function bandRange(band: LevelBand): [number, number] {
  return BAND_RANGE[band];
}

/** Level loot rolls at: the player's, kept within the container's band (+1 for a little greed). */
export function lootLevel(band: LevelBand, playerLevel: number): number {
  const [lo, hi] = BAND_RANGE[band];
  return Math.max(lo, Math.min(hi + 1, playerLevel));
}

export function clampLevel(range: readonly [number, number], playerLevel: number): number {
  return Math.max(range[0], Math.min(range[1], playerLevel));
}

/** How long the drifter may come no nearer to a happening before it is taken that they have passed it by (s). */
export const PASSED_BY = 15;
/** Folded this long and still going away: it is over (s). */
export const FOLDED_FOR = 8;

/**
 * Has the drifter walked away from a happening? It folds to one line when they
 * are over 90 m off and going, or have come no nearer for a while; it opens
 * again if they turn back, and is over if they do not.
 */
export class PassedBy {
  private best = Infinity;
  private idle = 0;
  private gone = 0;
  /** `d` metres off; `busy`: they are fighting it, or at it. */
  step(d: number, busy: boolean, dt: number): 'open' | 'fold' | 'over' {
    if (busy || d < this.best - 2) {
      this.best = d;
      this.idle = this.gone = 0;
    }
    this.idle += dt;
    if (this.idle <= PASSED_BY && !(d > 90 && d > this.best + 15)) return 'open';
    this.gone += dt;
    // (turning back is measured from the furthest they went)
    this.best = Math.max(this.best, d);
    this.idle = Math.max(this.idle, PASSED_BY + dt);
    return this.gone > FOLDED_FOR ? 'over' : 'fold';
  }
}

/** Which way that is, said plainly, for somebody facing `yaw`. */
export function whereabouts(dx: number, dz: number, yaw: number): string {
  const ahead = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
  const right = Math.sin(yaw) * dz - Math.cos(yaw) * dx;
  const m = `${Math.max(1, Math.round(Math.hypot(dx, dz)))} m`;
  if (Math.abs(ahead) >= Math.abs(right)) return ahead >= 0 ? `${m} ahead` : `${m} behind you`;
  return `${m} to your ${right > 0 ? 'right' : 'left'}`;
}

/** Until the Lazy K is saved a dollar is a day's work: found work pays in single dollars, and the rest in goods. */
export function earlyMoney(money: number): number {
  return Math.min(9, Math.max(1, Math.round(money / 5)));
}

/** Money grows a little with level so a pay-out stays worth having. */
export function scaledMoney(base: number, level: number): number {
  return Math.round(base * (1 + (Math.max(1, level) - 1) * 0.12));
}

/** Is a container closed (never opened, or refilled since)? */
export function containerReady(openedAt: number | undefined, refill: number | undefined, now: number): boolean {
  if (openedAt === undefined) return true;
  return refill !== undefined && refill > 0 && now - openedAt >= refill;
}
