// What the drifter has tried, and whose name stands by its square: the logic
// half of the moves (moves.ts draws them). Ten squares in a row that differ by
// a sign say nothing to somebody new, so a move's name stands by it while it
// is new, and again the first three times it is used. Then it is known, and
// the square is enough. Kept in the save's flags, one for each move or skill
// that has ever been on the bar: `move:<id>`.

export type Flags = Record<string, number | string>;

/** A name stands for this many uses, and a move never used is named this many times the bar comes up. */
export const TELL = 3;
/** Seconds a name stands after a use. */
export const NAME_SECS = 2.8;
/** The bar up for less than this (one jump on the road) has not told anybody anything. */
export const READ_SECS = 5;

const KEY = 'move:';
/** Uses in the units, times shown in the tens. */
const read = (f: Flags, id: string): number => Number(f[KEY + id]) || 0;

/** Times used, up to TELL. */
export const uses = (f: Flags, id: string): number => read(f, id) % 10;
/** Times the bar came up, and went, with this on it and never used, up to TELL. */
export const shows = (f: Flags, id: string): number => Math.floor(read(f, id) / 10);
export const tried = (f: Flags, id: string): boolean => uses(f, id) > 0;

export function markUse(f: Flags, id: string): void {
  if (uses(f, id) < TELL) f[KEY + id] = read(f, id) + 1;
}
export function markShow(f: Flags, id: string): void {
  if (!tried(f, id) && shows(f, id) < TELL) f[KEY + id] = read(f, id) + 10;
}

/** Still learning: in the first quest, with something here that has never been tried. */
export function learning(f: Flags, firstQuestDone: boolean, on: readonly string[]): boolean {
  return !firstQuestDone && on.some((id) => !tried(f, id));
}

export class MoveNames {
  /** Seconds each name has left from its last counted use. */
  private readonly left = new Map<string, number>();
  private up = 0;

  /** A move's key went down. Pressed again under its own name it is the same time still. */
  use(f: Flags, id: string): void {
    if (this.left.has(id)) return;
    if (uses(f, id) < TELL) this.left.set(id, NAME_SECS);
    markUse(f, id);
  }

  /** `on`: what is on the bar now; `up`: whether the bar is on the glass. */
  tick(dt: number, f: Flags, on: readonly string[], up: boolean): void {
    for (const [id, t] of this.left) {
      if (t > dt) this.left.set(id, t - dt);
      else this.left.delete(id);
    }
    if (!up && this.up >= READ_SECS) for (const id of on) markShow(f, id);
    this.up = up ? this.up + dt : 0;
  }

  /** Does this move's name stand by it? */
  stands(f: Flags, id: string): boolean {
    return this.left.has(id) || (!tried(f, id) && shows(f, id) < TELL);
  }
}
