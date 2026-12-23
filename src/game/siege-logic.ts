import type { SaveData } from './defs';
import type { MobView } from './mobs/types';

export type RanchQuest = SaveData['quests'][string];

/** The gunfire is already audible on the crossing. The eighth kill releases the household. */
export function besieged(q?: RanchQuest): boolean {
  return q?.state === 'active' && q.objective < 3;
}

// The Longrope's south gate and the slope of its centre line (crossings.ts).
// Walking straight at the player cuts across the bank below the hand cable.
const deckX = (z: number) => 436.29 + (z - 225.66) * (60.27 / 147.79);

export function throughLanding(m: MobView): boolean {
  const p = m.player;
  if (p.z > 226 || p.z < 204 || Math.abs(p.x - deckX(p.z)) > 1.25 || m.busy || m.staggered) return false;
  if (m.slot === false) {
    // There is no room on the planks to circle the player while waiting.
    if (m.z < 227.55) {
      const back = Math.min(227.55, m.z + 1.5);
      m.moveTo(deckX(back), back, m.def.speed * 0.55, 0.12);
    }
    m.facePlayer();
    return true;
  }
  if (m.dist < m.def.range * 0.9) {
    m.facePlayer();
    return true;
  }
  // Get in line on the apron before entering the narrow space between posts.
  const wide = Math.abs(m.x - deckX(m.z)) > 0.37;
  const z = wide && m.z > 225.66 ? 227.55 : Math.max(p.z, m.z - 1.65);
  m.moveTo(deckX(z), z, m.def.speed, 0.12);
  m.facePlayer();
  return true;
}
