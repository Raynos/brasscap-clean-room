import { allItemIds, mustDef, RARITY_COLOR } from '../game/data';
import type { AnyItemDef, WeaponClass } from '../game/defs';

// Cell order for tools/screens/pack-items.sh. Some paintings are for
// objects that have no inventory entry yet. Leave unrelated glyphs alone.
export const SHEET = [
  'beans', 'boots', 'brass-key', 'coat', 'coin-purse', 'dynamite',
  'gloves', 'hat', 'knife', 'lariat', 'letter', 'long-rifle',
  'mail-tag', 'neckerchief', 'pick', 'repeater', 'revolver', 'sabre',
  'satchel', 'shotgun', 'silver', 'spike-maul', 'star', 'tonic',
  'vest', 'watch', 'mug', 'food-tin', 'whiskey', 'dropper',
  'hatchet', 'hide', 'tooth', 'feather', 'scale', 'tin-scrap',
  'bat-wing', 'blasting-cap', 'brass-disc', 'cards', 'iron-key', 'ledger',
  'map', 'pendant', 'spectacles', 'stinger', 'poster', 'valve-wheel',
  'railway-spike', 'rattle', 'bell-clapper', 'breastplate', 'serape', 'spoor',
  'crank-gun',
] as const;
const rows = Math.ceil(SHEET.length / 6);
type Art = typeof SHEET[number] | 'sombrero';
const arms: Record<WeaponClass, Art> = {
  hatchet: 'hatchet', knife: 'knife', sabre: 'sabre', pick: 'pick', maul: 'spike-maul', revolvers: 'revolver',
  lever: 'repeater', coachgun: 'shotgun', buffalo: 'long-rifle', crank: 'crank-gun', dynamite: 'dynamite', lariat: 'lariat',
};
const goods = new Map<string, Art>([
  ['jerky', 'food-tin'],
  ['canned_peaches', 'food-tin'],
  ['coyote_pelt', 'hide'],
  ['cougar_pelt', 'hide'],
  ['rattler_skin', 'hide'],
  ['wyrm_tooth', 'tooth'],
  ['gold_tooth', 'tooth'],
  ['charm_wyrm_tooth', 'tooth'],
  ['charm_canary_feather', 'feather'],
  ['vulture_feather', 'feather'],
  ['wyrm_scale', 'scale'],
  ['crawler_plate', 'scale'],
  ['queen_scale', 'scale'],
  ['tin_scrap', 'tin-scrap'],
  ['bat_wing', 'bat-wing'],
  ['blasting_cap', 'blasting-cap'],
  ['brass_cap', 'brass-disc'],
  ['lift_token', 'brass-disc'],
  ['charm_surveyor_brass', 'brass-disc'],
  ['playing_cards', 'cards'],
  ['mission_key', 'iron-key'],
  ['switch_key', 'iron-key'],
  ['throttle_key', 'iron-key'],
  ['deacons_ledger', 'ledger'],
  ['dime_novel', 'ledger'],
  ['hideout_map', 'map'],
  ['burial_locket', 'pendant'],
  ['charm_st_christopher', 'pendant'],
  ['charm_queen_heart', 'pendant'],
  ['engineers_spectacles', 'spectacles'],
  ['scorpion_stinger', 'stinger'],
  ['wanted_scrap', 'poster'],
  ['pump_valve', 'valve-wheel'],
  ['charm_horseshoe_nail', 'railway-spike'],
  ['charm_golden_spike', 'railway-spike'],
  ['charm_rattle', 'rattle'],
  ['charm_bell_clapper', 'bell-clapper'],
  ['coat_tin_cuirass', 'breastplate'],
  ['coat_boiler_plate', 'breastplate'],
  ['coat_serape', 'serape'],
  ['coat_silver_serape', 'serape'],
  ['wyrm_spoor', 'spoor'],
  ['silver_nugget', 'silver'], ['silver_ore', 'silver'], ['tin_badge', 'star'],
  ['dynamite_stick', 'dynamite'], ['pocket_watch', 'watch'], ['beans', 'beans'],
  ['lift_key', 'brass-key'], ['lazy_k_deed', 'letter'], ['crowe_survey', 'letter'],
]);

export function artFor(d: AnyItemDef): Art | undefined {
  if (d.type === 'weapon') return arms[d.cls];
  const art = goods.get(d.id);
  if (art) return art;
  if (d.type === 'gear') {
    if (d.look === 'hat_sombrero') return 'sombrero';
    if (d.slot === 'charm') return d.id === 'charm_watch_fob' ? 'watch' : undefined;
    if (d.slot === 'coat' && d.id.includes('vest')) return 'vest';
    return d.slot;
  }
  if (d.icon === 'saddlebag') return 'satchel';
  if (d.icon.startsWith('tonic')) return 'tonic';
  if (d.icon.startsWith('coffee')) return 'mug';
  if (d.icon.startsWith('whiskey')) return 'whiskey';
  if (d.icon.startsWith('oil_')) return 'dropper';
  return undefined;
}

// Pickup receipts already contain the catalogue name and an optional count.
// Other ledger messages (e.g. opened chests) stay plain.
let names: Map<string, AnyItemDef> | undefined;
export function receipt(text: string, color?: string): AnyItemDef | undefined {
  if (!names) {
    names = new Map();
    for (const id of allItemIds()) {
      const def = mustDef(id);
      // Wyrm Tooth can be either a material or a charm.
      names.set(def.name + RARITY_COLOR[def.rarity], def);
      names.set(def.name, def);
    }
  }
  const name = text.replace(/ ×\d+$/, '');
  return names.get(name + (color ?? '')) ?? names.get(name);
}

export function painting(art?: Art): string {
  if (!art) return '';
  if (art === 'sombrero') return '<span class="painting sombrero" aria-hidden="true"></span>';
  const i = SHEET.indexOf(art);
  return `<span class="painting" aria-hidden="true" style="background-position:${i % 6 * 20}% ${Math.floor(i / 6) * 100 / (rows - 1)}%"></span>`;
}

export function loadItemArt(root: HTMLElement): void {
  if (root.dataset.items) return;
  root.dataset.items = 'loading';
  const image = new Image();
  image.src = import.meta.env.BASE_URL + 'items.webp';
  void image.decode().then(() => {
    root.style.setProperty('--item-sheet', `url("${image.src}")`);
    root.style.setProperty('--item-height', rows * 100 + '%');
    root.dataset.items = 'ready';
  }, () => { delete root.dataset.items; });
}
