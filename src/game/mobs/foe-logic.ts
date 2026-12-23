// Numbers a foe's body answers with: what its plate stops, and what is left
// of a blow after it. Pure.
import type { EnemyDef } from '../defs';

/**
 * Share of a blow stopped by what it wears. Its health is cut by the same
 * share, so an ordinary weapon takes exactly as long as before; what goes
 * through plate (Spike Driver) or splits it (Sunder) is quicker.
 */
export function plateOf(d: Pick<EnemyDef, 'id' | 'rig' | 'scale'>, tin: boolean): number {
  if (d.id === 'boss_crowe') return 0.4;
  if (tin) return 0.25;
  if (d.rig === 'crawler') return 0.25;
  if (d.rig === 'serpent' && d.scale >= 1.5) return 0.2;
  return 0;
}

/** What gets through: `split` is armour broken off (it may go below nothing), `pierce` the share of the rest ignored. */
export function armourFactor(plate: number, split: number, pierce: number): number {
  return 1 - (plate > 0 ? plate * (1 - pierce) : 0) + split;
}
