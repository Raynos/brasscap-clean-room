// The picture must not stop because one thing in the game has a fault. Every
// system's turn is taken in a net of its own: what it throws is named once on
// the console, and the frame goes on with the next one.
//
//  - One that throws for half a second is set aside, the game is saved, and it
//    is tried again after 3 s, then 6, 12 and so on. (It may have been
//    something passing: a body that had gone, a file on its way.)
//  - The third time in a row, a fresh page is asked for (lost.ts), which is
//    where most such faults end. Where that has not helped either, it stays
//    aside and the rest of the game goes on.
//  - What nobody can play without (the drifter's own step, the physics, the
//    drawing) is never set aside: two seconds of it and the page is asked for.
//
// While all is well this costs one empty look-up a frame, and keeps nothing.

export const NETS = {
  /** Throws in a row before a system is set aside. */
  row: 30,
  /** The first rest, s; each one after is twice as long, up to `most`. */
  rest: 3,
  most: 60,
  /** Set aside this many times running: a fresh page. */
  asides: 3,
  /** Well for this long after a rest, s, and the count of rests begins again. */
  healed: 10,
  /** What cannot be set aside may throw for this long, s, and at least this many times. */
  core: 2,
  coreRow: 20,
} as const;

interface Fault {
  /** Throws since it last went well. */
  row: number;
  /** When the first of them was, s. */
  since: number;
  /** When it last threw, s. */
  last: number;
  asides: number;
  /** Set aside until then, s; 0: it is not. */
  until: number;
  /** What has been said on the console already. */
  said: Set<string>;
}

export interface NetHooks {
  /** Real seconds. */
  now(): number;
  /** What to call it on the console (class names do not survive the build). */
  name(who: object): string;
  save(): void;
  /** Ask for a fresh page. `must`: there is no going on without one; else it may refuse, when the last few did not help. */
  back(why: string, must: boolean): void;
}

export interface Ticks {
  update(dt: number): void;
  pre?(dt: number): void;
}

const words = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export class Nets {
  /** Only what has thrown. Empty: nothing to look up. */
  private readonly faults = new Map<object, Fault>();
  private readonly told = new Set<string>();
  /** Every throw caught, for tests, bots and the two-hour count. */
  caught = 0;

  constructor(private readonly h: NetHooks) {}

  /** Everybody's turn, one after the other (the list may change under it: a gate takes itself out). */
  update(list: readonly Ticks[], dt: number): void {
    for (let i = 0; i < list.length; i++) this.one(list[i]!, dt);
  }

  pre(list: readonly Ticks[], dt: number): void {
    for (let i = 0; i < list.length; i++) {
      const s = list[i]!;
      if (!s.pre || (this.faults.size && this.rests(s))) continue;
      try {
        s.pre(dt);
      } catch (e) {
        this.threw(s, e);
      }
    }
  }

  one(s: Ticks, dt: number): void {
    if (this.faults.size && this.rests(s)) return;
    try {
      s.update(dt);
      if (this.faults.size) this.fine(s);
    } catch (e) {
      this.threw(s, e);
    }
  }

  /** The names of what is set aside now. */
  get aside(): string[] {
    const now = this.h.now();
    return [...this.faults].filter(([, f]) => f.until > now).map(([s]) => this.h.name(s));
  }

  private rests(s: object): boolean {
    const f = this.faults.get(s);
    return !!f && f.until > this.h.now();
  }

  /** It went well this time. */
  fine(s: object): void {
    const f = this.faults.get(s);
    if (!f) return;
    const now = this.h.now();
    // (its `pre` threw in this very frame: that is not well)
    if (f.last === now) return;
    f.row = 0;
    if (f.asides && now - f.last > NETS.healed && now > f.until + NETS.healed) f.asides = f.until = 0;
  }

  private count(s: object, e: unknown): Fault {
    const now = this.h.now();
    let f = this.faults.get(s);
    if (!f) this.faults.set(s, (f = { row: 0, since: now, last: now, asides: 0, until: 0, said: new Set() }));
    this.caught++;
    if (!f.row++) f.since = now;
    f.last = now;
    const w = words(e);
    if (!f.said.has(w) && f.said.size < 8) {
      f.said.add(w);
      console.error(`${this.h.name(s)} threw; the game goes on without its turn`, e);
    }
    return f;
  }

  private threw(s: object, e: unknown): void {
    const f = this.count(s, e);
    // (after a rest one throw is enough: it has had its half second)
    if (f.row < NETS.row && !f.asides) return;
    const rest = Math.min(NETS.most, NETS.rest * 2 ** f.asides);
    f.until = this.h.now() + rest;
    f.asides++;
    f.row = 0;
    console.warn(`${this.h.name(s)} is set aside for ${rest} s`);
    if (f.asides === 1) this.save();
    if (f.asides === NETS.asides) this.h.back(this.h.name(s), false);
  }

  /** Something nobody can play without threw. */
  core(who: object, e: unknown): void {
    const f = this.count(who, e);
    if (f.row < NETS.coreRow || this.h.now() - f.since < NETS.core) return;
    // (asked again after as long, if the page did not go)
    f.row = 0;
    this.h.back(this.h.name(who), true);
  }

  /** A listener of the bus threw: named once, and never set aside. */
  readonly heard = (type: string, e: unknown): void => {
    this.caught++;
    const w = `${type}: ${words(e)}`;
    if (this.told.has(w) || this.told.size > 40) return;
    this.told.add(w);
    console.error(`Something that hears "${type}" threw; the rest heard it`, e);
  };

  private save(): void {
    try {
      this.h.save();
    } catch (e) {
      console.error('The save threw as well', e);
    }
  }
}

// ------------------------------------------------------------------ the watch

export const WATCH = {
  /** How often it looks, ms. */
  every: 1000,
  /** This many looks in a row with no new picture, on a page that is being looked at: a fresh page. */
  still: 6,
  /** A look that comes this late, ms, says that the machine slept or one frame was very long: it counts for nothing. */
  late: 3000,
  /** The graphics card has not answered for this many looks. */
  card: 15,
  /** The card refuses what it is given, this many times a look for this many looks: nothing of it may reach the screen. */
  refused: 10,
  refusing: 5,
} as const;

/**
 * Is the picture still coming? Looked at by a clock and not by the frames,
 * since it is the frames that may have stopped. Told once a look: is the page
 * in front, how many pictures there have been, whether the card still owes an
 * answer, and how much it has refused since the last look. What it gives back
 * is what is wrong, or null.
 */
export class Watch {
  private at = -1;
  private seen = -1;
  private still = 0;
  private owed = 0;
  private refusing = 0;

  look(now: number, shown: boolean, pictures: number, owes: boolean, refused = 0): 'still' | 'card' | 'refused' | null {
    const gap = this.at < 0 ? 0 : now - this.at;
    this.at = now;
    // (nor does a clock that stands still, as the checks' own does)
    if (!shown || gap > WATCH.late || gap <= 0) {
      this.still = this.owed = this.refusing = 0;
      this.seen = pictures;
      return null;
    }
    this.still = pictures === this.seen ? this.still + 1 : 0;
    this.seen = pictures;
    this.owed = owes ? this.owed + 1 : 0;
    this.refusing = refused >= WATCH.refused ? this.refusing + 1 : 0;
    const wrong = this.still >= WATCH.still ? 'still' : this.owed >= WATCH.card ? 'card' : this.refusing >= WATCH.refusing ? 'refused' : null;
    if (wrong) this.still = this.owed = this.refusing = 0;
    return wrong;
  }
}
