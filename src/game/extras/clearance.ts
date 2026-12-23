import { SPAWNS } from '../data/spawns';
import type { SaveData } from '../defs';
import { guardFlag, openFlag, siteByCamp } from './rail-sites';

const guards = new Map(SPAWNS.filter(s => siteByCamp.has(s.camp!)).map(s => [s.id, s]));

// Count the roster, never the currently streamed enemies. A player can ride
// away or save between guards. Summons and kills of the same type do not count.
export function downGuard(flags: SaveData['flags'], spawnId: string) {
  const guard = guards.get(spawnId);
  if (!guard || flags[guardFlag(spawnId)]) return;
  const site = siteByCamp.get(guard.camp!)!;
  flags[guardFlag(spawnId)] = 1;
  for (const s of guards.values()) if (s.camp === site.camp && !flags[guardFlag(s.id)]) return { site, opened: false };
  const opened = !flags[openFlag(site)];
  flags[openFlag(site)] = 1;
  return { site, opened };
}
