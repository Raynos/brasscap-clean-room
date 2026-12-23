import type { Buff } from '../game/rules/player-state';
import type { Mob } from '../game/mobs/mob';

const labels = { armor: 'Armour', power: 'Power', crit: 'Crit', moveSpeed: 'Speed' };

export function riderEffects(buffs: readonly Buff[], desktop = false): string {
  return buffs.filter(b => b.remaining > 0).map(b => {
    const amount = b.stat === 'armor' ? Math.abs(b.amount) : Math.round(Math.abs(b.amount) * 100) + '%';
    const change = desktop ? (b.amount < 0 ? '−' : '+') + amount : b.amount < 0 ? '↓' : '↑';
    return `${labels[b.stat]} ${change} ${Math.ceil(b.remaining)}s`;
  }).join(' · ');
}

export function foeEffects(m?: Pick<Mob, 'dead' | 'bleeding' | 'sundered' | 'openT' | 'tiedUntil' | 'time' | 'staggered' | 'invulnerable'> | null): string {
  if (!m || m.dead) return '';
  return [m.invulnerable && 'Immune', m.tiedUntil > m.time && 'Bound',
    m.openT > 0 ? 'Exposed' : m.staggered && 'Staggered',
    m.bleeding && 'Bleeding', m.sundered && 'Sundered'].filter(Boolean).join(' · ');
}
