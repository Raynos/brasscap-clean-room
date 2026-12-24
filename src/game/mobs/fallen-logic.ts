// Who stays dead, and until when. The first of the siege's two camps stood
// again 78 seconds after it fell, in the middle of the fight for the second,
// and three of them shot the drifter while Walt was thanking them. So:
//  - whoever a quest has counted stays down until that quest is handed in and
//    the drifter has left that country;
//  - anybody else, ten minutes, and only once the drifter has been far off;
//  - but a step that still needs somebody never waits on a graveyard: if too
//    few of them are standing, the rest come back soon, out of sight.
// Kept in the save as one flag (a string), so an older save has none down and
// an older build carries it along unread. Pure.
import type { ObjectiveDef } from '../defs';
import { quarry, wonGround, type UnderWay } from './won-logic';

export const BACK = {
  /** Seconds before anybody comes back, and how far off the drifter must have been since. */
  after: 600,
  far: 120,
  /** The same for one a step is short of. */
  short: 90,
  unseen: 60,
  /** And how near they may stand up behind his back: a step's own marker can hold him nearer than `unseen` for good. */
  behind: 28,
} as const;

/** Is (x, z) well out of the picture, seen from (px, pz) with the lens at `yaw`? (Half a wide screen is 50 degrees.) */
export function behindHim(px: number, pz: number, yaw: number, x: number, z: number): boolean {
  const d = Math.hypot(x - px, z - pz);
  return d > 0 && ((x - px) * Math.sin(yaw) + (z - pz) * Math.cos(yaw)) / d < 0.25;
}

/** The save's flag: `id~due` parted by `|`, a `!` before the id of one a quest has counted. */
export const FALLEN = 'fallen';

export interface Fallen {
  /** When its time is up, in the save's own play seconds. */
  due: number;
  counted: boolean;
}

export function writeFallen(f: ReadonlyMap<string, Fallen>): string {
  return [...f].map(([id, x]) => `${x.counted ? '!' : ''}${id}~${Math.round(x.due)}`).join('|');
}

export function readFallen(v: unknown): Map<string, Fallen> {
  const out = new Map<string, Fallen>();
  if (typeof v !== 'string') return out;
  for (const part of v.split('|')) {
    const m = /^(!?)([^~|]+)~(\d+)$/.exec(part);
    if (m) out.set(m[2]!, { due: Number(m[3]), counted: !!m[1] });
  }
  return out;
}

/** A quest under way, with how many of its present step are done. */
export interface Counting extends UnderWay {
  count: number;
}

/** Of those who are down: whom a quest keeps down, and whom a step is short of; and all a step under way asks for, up or down. `up`: one who could be met now. */
export function counted(quests: readonly Counting[], down: ReadonlySet<string>, up: (id: string) => boolean): { held: Set<string>; wanted: Set<string>; asked: Set<string> } {
  const held = new Set([...wonGround(quests)].filter((id) => down.has(id)));
  const wanted = new Set<string>();
  const asked = new Set<string>();
  for (const q of quests) {
    const o: ObjectiveDef | undefined = q.objectives[q.at];
    if (!o) continue;
    const ids = quarry(o).map((s) => s.id);
    for (const id of ids) asked.add(id);
    // (what is carried does not always fall: those are never held, and come back soon)
    const enough = o.type !== 'collect' && ids.filter(up).length >= ('count' in o ? o.count ?? 1 : 1) - q.count;
    for (const id of ids) if (down.has(id)) (enough ? held : wanted).add(id);
  }
  for (const id of wanted) held.delete(id);
  return { held, wanted, asked };
}

/** May one who is down stand again (out of sight, for the next time they are near)? */
export function mayRise(w: { held: boolean; wanted: boolean; counted: boolean; since: number; after: number; far: number; sameCountry: boolean; behind?: boolean }): boolean {
  if (w.held) return false;
  if (w.wanted) return w.since >= Math.min(w.after, BACK.short) && w.far >= (w.behind ? BACK.behind : BACK.unseen);
  return w.since >= w.after && w.far >= BACK.far && !(w.counted && w.sameCountry);
}
