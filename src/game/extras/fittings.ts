import { bus } from '../../core/events';
import type { WeaponClass, WeaponDef, SaveData } from '../defs';
import { GUN_NAMES, gunName } from '../data/wants';
import type { PlayerState } from '../rules/player-state';

export const FITS = [
  { bit: 1, stat: 'spreadAimed', label: 'Aimed spread', unit: '°', scale: 0.6, price: 90 },
  { bit: 2, stat: 'recoil', label: 'Kick', unit: '°', scale: 0.7, price: 125 },
  { bit: 4, stat: 'reload', label: 'Full reload', unit: 's', scale: 0.75, price: 165 },
] as const;

const bench = {
  revolvers: ['Ivory bead', 'Barrel weights', 'Polished loading gates'],
  lever: ['Barleycorn sight', 'Brass barrel bands', 'Smoothed carrier'],
  coachgun: ['Full choke', 'Weighted rib', 'Spring extractors'],
  buffalo: ['Globe sight', 'Heavy muzzle ring', 'Honed falling block'],
  crank: ['Offset bead', 'Weighted barrel band', 'Quick drum catch'],
};
export function fitName(cls: WeaponClass, fit: typeof FITS[number]): string {
  return bench[cls as keyof typeof bench]?.[FITS.indexOf(fit)] ?? fit.label;
}

/** Fitch's scroll and the name cut in the barrel (data/wants.ts), beside the three fits' bits: this one, and the name's number over it. */
export const NAMED = 8;
const FIT_BITS = 7;
export const nameOf = (mask: number): string => (mask & NAMED ? GUN_NAMES[mask >> 4] ?? '' : '');

const variants = new WeakMap<WeaponDef, Map<number, WeaponDef>>();
const masks = new WeakMap<WeaponDef, number>();
export function fittings(w?: WeaponDef): number { return w ? masks.get(w) ?? 0 : 0; }

// The same catalogue id may be equipped in either hand slot. Combat uses
// identity to distinguish the gun on the back from the one in hand.
export function fittedGun(w: WeaponDef | undefined, save: Pick<SaveData, 'flags'>): WeaponDef | undefined {
  if (!w || w.slot !== 'ranged') return w;
  const fits = save.flags['rail:fits:' + w.id];
  const cut = gunName(save.flags);
  let mask = typeof fits === 'number' && Number.isInteger(fits) && fits > 0 && fits <= FIT_BITS ? fits : 0;
  if (cut?.gun === w.id) mask |= NAMED | (GUN_NAMES.indexOf(cut.name as (typeof GUN_NAMES)[number]) << 4);
  if (!mask) return w;
  let cache = variants.get(w);
  if (!cache) variants.set(w, cache = new Map());
  let gun = cache.get(mask);
  if (!gun) {
    gun = { ...w };
    for (const fit of FITS) if (mask & fit.bit) gun[fit.stat] = w[fit.stat]! * fit.scale;
    if (mask & NAMED) gun.name = `“${nameOf(mask)}”`;
    masks.set(gun, mask);
    cache.set(mask, gun);
  }
  return gun;
}

export function buyFit(st: PlayerState, id: string, bit: number): boolean {
  const fit = FITS.find(f => f.bit === bit);
  const slot = (['ranged', 'ranged2'] as const).find(s => st.save.equipped[s] === id);
  const w = slot && st.weapon(slot);
  if (!fit || !slot || !w || w.slot !== 'ranged' || w[fit.stat] === undefined) return false;
  const old = fittings(w);
  if ((old & bit) || !st.addMoney(-fit.price)) return false;
  st.setFlag('rail:fits:' + id, (old & FIT_BITS) | bit);
  bus.emit('item:equipped', { itemId: id, slot });
  return true;
}
