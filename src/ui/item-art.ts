import { allItemIds, mustDef } from '../game/data';
import type { AnyItemDef, WeaponClass } from '../game/defs';

// C-locale order in tools/screens/pack-items.sh. Some paintings are for
// objects that have no inventory entry yet. Leave unrelated glyphs alone.
export const SHEET = [
  'beans', 'boots', 'brass-key', 'coat', 'coin-purse', 'dynamite',
  'gloves', 'hat', 'knife', 'lariat', 'letter', 'long-rifle',
  'mail-tag', 'neckerchief', 'pick', 'repeater', 'revolver', 'sabre',
  'satchel', 'shotgun', 'silver', 'spike-maul', 'star', 'tonic',
  'vest', 'watch',
] as const;
type Art = typeof SHEET[number];
const arms: Partial<Record<WeaponClass, Art>> = {
  knife: 'knife', sabre: 'sabre', pick: 'pick', maul: 'spike-maul', revolvers: 'revolver',
  lever: 'repeater', coachgun: 'shotgun', buffalo: 'long-rifle', dynamite: 'dynamite', lariat: 'lariat',
};
const goods = new Map<string, Art>([
  ['silver_nugget', 'silver'], ['silver_ore', 'silver'], ['tin_badge', 'star'],
  ['dynamite_stick', 'dynamite'], ['pocket_watch', 'watch'], ['beans', 'beans'],
  ['lift_key', 'brass-key'], ['lazy_k_deed', 'letter'], ['crowe_survey', 'letter'],
]);

export function artFor(d: AnyItemDef): Art | undefined {
  if (d.type === 'weapon') return arms[d.cls];
  if (d.type === 'gear') {
    if (d.slot === 'charm') return d.id === 'charm_watch_fob' ? 'watch' : undefined;
    if (d.slot === 'coat' && d.id.includes('vest')) return 'vest';
    return d.slot;
  }
  if (d.icon === 'saddlebag') return 'satchel';
  if (d.icon.startsWith('tonic')) return 'tonic';
  return goods.get(d.id);
}

// Pickup receipts already contain the catalogue name and an optional count.
// Other ledger messages (e.g. opened chests) stay plain.
let names: Map<string, AnyItemDef> | undefined;
export function receipt(text: string): AnyItemDef | undefined {
  names ??= new Map(allItemIds().map(id => [mustDef(id).name, mustDef(id)]));
  return names.get(text.replace(/ ×\d+$/, ''));
}

export function painting(art?: Art): string {
  if (!art) return '';
  const i = SHEET.indexOf(art);
  return `<span class="painting" aria-hidden="true" style="background-position:${i % 6 * 20}% ${Math.floor(i / 6) * 25}%"></span>`;
}

export function loadItemArt(root: HTMLElement): void {
  if (root.dataset.items) return;
  root.dataset.items = 'loading';
  const image = new Image();
  image.src = import.meta.env.BASE_URL + 'items.webp';
  void image.decode().then(() => {
    root.style.setProperty('--item-sheet', `url("${image.src}")`);
    root.dataset.items = 'ready';
  }, () => { delete root.dataset.items; });
}
