// Where he is this moment, kept in the tab itself (the browser's history entry
// for this page, which lives through a reload, a lost graphics card and a tab
// the browser put to sleep, and dies with the tab). The save stays what it was:
// the progress, and the last ground known to be safe (docs/SAVES.md). This is
// what a page needs to go on as if nothing had happened: the very spot, the way
// he faced, the car he rode on. A page with none of it begins at the title.
//
// This file is read before the game is there: it may import nothing of it.

export type At = [number, number, number];

export interface Here {
  /** Which save it goes with (rules/save.ts SaveMark): with any other it says nothing. */
  run: string;
  rev: number;
  drifter: number;
  /** Feet, his heading, and the lens. */
  at: At;
  yaw: number;
  look: number;
  pitch: number;
  /** On the train: which car, where on it, and where the train was. */
  car?: { i: number; at: At; s: number; speed: number };
  /** That was on the roofs of the opening, where the story has the train. */
  opening?: true;
  mounted?: true;
  /** Progress the browser would not store (full, or forbidden), with the stamp of its world. */
  kept?: { world: string; save: unknown };
}

const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const at = (x: unknown): x is At => Array.isArray(x) && x.length === 3 && x.every(num);

/** What is in the history entry, if it can be used at all. */
export function readHere(state: unknown): Here | null {
  const h = (state as { here?: Partial<Here> } | null | undefined)?.here;
  if (!h || typeof h !== 'object') return null;
  if (typeof h.run !== 'string' || !num(h.rev) || !num(h.drifter) || !at(h.at) || !num(h.yaw) || !num(h.look) || !num(h.pitch)) return null;
  const { run, rev, drifter, yaw, look, pitch } = h;
  const out: Here = { run, rev, drifter, at: h.at, yaw, look, pitch };
  const c = h.car;
  if (c && num(c.i) && at(c.at) && num(c.s) && num(c.speed)) out.car = { i: c.i, at: c.at, s: c.s, speed: c.speed };
  if (h.opening === true) out.opening = true;
  if (h.mounted === true) out.mounted = true;
  if (h.kept && typeof h.kept.world === 'string' && h.kept.save && typeof h.kept.save === 'object') out.kept = h.kept;
  return out;
}

/** Does it belong to the save in the slot? (Another tab may have played on, or a new game begun.) */
export const goesWith = (h: Here, mark: { run: string; rev: number }): boolean => h.run === mark.run && h.rev === mark.rev;

/**
 * The progress it carries, if that is newer than what the slot holds: the slot
 * stayed behind (full), or there is none (forbidden: each page then has only
 * its own memory).
 */
export function carries(h: Here | null, mark: { run: string; rev: number }): Here['kept'] {
  if (!h?.kept) return undefined;
  return (h.run === mark.run && h.rev >= mark.rev) || (!mark.run && !mark.rev) ? h.kept : undefined;
}

/**
 * A page opened with a bare address (or one that only forces the touch layout):
 * where it goes if he was in play in this tab. Null: to the title, as ever, or
 * wherever a tool's address says.
 */
export function goesOn(path: string, search: string, here: Here | null, hasSave: boolean): string | null {
  const q = new URLSearchParams(search);
  for (const k of q.keys()) if (k !== 'touch') return null;
  if (!here) return null;
  const touch = q.has('touch') ? '&touch' : '';
  if (hasSave || here.kept) return `${path}?back=1${touch}`;
  // (gone in the first seconds of a new game, before there was a save: the same drifter, from the top)
  return `${path}?ride&drifter=${here.drifter}${touch}`;
}
