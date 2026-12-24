// A fall from a rim, without the game: where he last stood firm, the way he came there, and what the fall takes.

export interface At {
  x: number;
  y: number;
  z: number;
}

export const SETBACK = {
  /** A fall that ends more than this under his last firm footing is set back, metres, even one he would live through. */
  deep: 15,
  /** Back in from the edge by this much, metres. */
  from: 3,
  /** On his feet this long before it counts as standing: a bounce on a ledge on the way down does not, seconds. */
  firm: 0.25,
  /** The way he came: a spot every so many metres, and so many of them. */
  step: 0.7,
  keep: 24,
  /** Come down more than this at once, or down a wall of it, he cannot get back up: that was a fall, metres (he jumps 1.4). */
  fell: 1.5,
  /** Steeper than this is a wall: he slides down it, and does not walk up. Down for along. */
  wall: 1.2,
  /** This far from where he fell from, that fall is behind him, metres. */
  past: 40,
  /** What it takes of his full health. Never the last of it. */
  share: 0.25,
  /** Black before he is moved, and before it lifts once he is; and flat on his back and up again. Seconds. */
  black: 0.34,
  settle: 0.16,
  rise: 0.8,
} as const;

/** What a landing takes: nothing from under ~6 m, all he has and more from the height of a mesa wall. */
export function harm(impact: number, max: number): number {
  return impact > 18 ? Math.round(max * Math.min(1.5, (impact - 18) / 20)) : 0;
}

/** Does this landing go back to the rim? `hurt`: what it would take of `hp`; `drop`: how far under his last footing. */
export function setsBack(hurt: number, hp: number, drop: number): boolean {
  return hp > 0 && (hurt >= hp || drop > SETBACK.deep);
}

/** What it costs instead. */
export function price(hp: number, max: number): number {
  return Math.max(0, Math.min(Math.round(max * SETBACK.share), hp - 1));
}

/** Where he last stood firm, and the way he came. */
export class Footing {
  at: At | null = null;
  private way: At[] = [];
  private t = 0;
  /**
   * Where he first fell from, and the way he had come there: on a ledge he only fell to, that is where a second fall
   * goes back to. Put back on the ledge he could do nothing but go over again (Perdition's bench, 100 m up).
   */
  private above: { at: At; way: At[] } | null = null;
  /** Down a wall just now: so far, and since which spot. */
  private slid = 0;
  private top = 0;

  /** Put somewhere (a ride, a post, a load): that is where he stands, and he came from nowhere. */
  set(p: At): void {
    this.way = [];
    this.above = null;
    this.slid = 0;
    this.t = 0;
    this.at = { x: p.x, y: p.y, z: p.z };
    this.way.push(this.at);
  }

  /** One frame: `firm` while he is on his own feet on the world itself. */
  feed(p: At, firm: boolean, dt: number): void {
    if (!firm) {
      this.t = 0;
      return;
    }
    this.t += dt;
    if (this.t < SETBACK.firm) return;
    this.at = { x: p.x, y: p.y, z: p.z };
    const l = this.way.at(-1);
    if (l && Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z) < SETBACK.step) return;
    if (l) this.down(l, this.at);
    this.way.push(this.at);
    if (this.way.length > SETBACK.keep) this.way.shift(), this.top--;
  }

  /** One spot on from `l`: has he come down where there is no way back up? And is an old fall behind him? */
  private down(l: At, p: At): void {
    const a = this.above;
    if (a && (p.y > a.at.y - SETBACK.fell || Math.hypot(p.x - a.at.x, p.z - a.at.z) > SETBACK.past)) this.above = null;
    const dy = l.y - p.y;
    if (dy <= Math.hypot(p.x - l.x, p.z - l.z) * SETBACK.wall && dy <= SETBACK.fell) {
      this.slid = 0;
      return;
    }
    if (this.slid === 0) this.top = this.way.length - 1;
    this.slid += dy;
    // (the first of them: from ledge to ledge, he goes back to the top)
    if (this.slid <= SETBACK.fell || this.above || this.top < 0) return;
    const way = this.way.slice(0, this.top + 1);
    this.above = { at: way.at(-1)!, way };
  }

  /** The spot he is set back from: the edge he went over, or the one he first fell from. */
  get edge(): At | null {
    return this.above?.at ?? this.at;
  }

  /** Back along the way he came to the first spot far enough in that `ok` likes. */
  back(ok: (p: At) => boolean): At | null {
    const a = this.edge;
    if (!a) return null;
    const way = this.above?.way ?? this.way;
    for (let i = way.length - 1; i >= 0; i--) {
      const p = way[i]!;
      if (Math.hypot(p.x - a.x, p.z - a.z) >= SETBACK.from && ok(p)) return p;
    }
    return null;
  }
}

/** Facing away from `edge`, standing at `p`. */
export function awayFrom(edge: At, p: At): number {
  return Math.atan2(p.x - edge.x, p.z - edge.z);
}
