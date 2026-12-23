import type { Buff } from '../game/rules/player-state';
import type { Mob } from '../game/mobs/mob';

const labels = { armor: 'Armour', power: 'Power', crit: 'Crit', moveSpeed: 'Speed' };

export function riderEffects(buffs: readonly Buff[]): string {
  return buffs.map(b => `${labels[b.stat]} ${b.amount < 0 ? '↓' : '↑'} ${Math.ceil(b.remaining)}s`).join(' · ');
}

export function foeEffects(m?: Pick<Mob, 'dead' | 'bleeding' | 'sundered' | 'openT' | 'tiedUntil' | 'time' | 'staggered' | 'invulnerable'> | null): string {
  if (!m || m.dead) return '';
  return [m.invulnerable && 'Immune', m.tiedUntil > m.time && 'Bound',
    m.openT > 0 ? 'Exposed' : m.staggered && 'Staggered',
    m.bleeding && 'Bleeding', m.sundered && 'Sundered'].filter(Boolean).join(' · ');
}
