// Everything that is not a weapon or gear: tonics and grub, dynamite sticks,
// skins and scrap to sell, quest items, collectibles and saddlebag upgrades.

import type { ItemDef } from '../defs';
import { latePrice } from './late-tier';

type C = Omit<ItemDef, 'kind'>;
const consumable = (d: C): ItemDef => ({ ...d, kind: 'consumable' });
const material = (d: C): ItemDef => ({ ...d, kind: 'material' });
const junk = (d: C): ItemDef => ({ ...d, kind: 'junk' });
const quest = (id: string, name: string, desc: string, icon: string): ItemDef => ({
  id,
  name,
  desc,
  kind: 'quest',
  rarity: 'fine',
  stack: 1,
  price: 0,
  value: 0,
  icon,
});
const collectible = (d: Omit<C, 'price'>): ItemDef => ({ ...d, kind: 'collectible', price: 0 });

/** Shared use-cooldowns, so two tonics can't be chugged back to back. */
export const COOLDOWN_GROUP = {
  tonic: 'tonic',
  food: 'food',
  stamina: 'stamina',
  oil: 'oil',
} as const;

export const ITEMS: ItemDef[] = [
  // ------------------------------------------------------------ tonics
  consumable({
    id: 'tonic_small', name: "Halloran's Bitters", rarity: 'common', stack: 10, price: 8, value: 2, icon: 'tonic_small',
    desc: 'Gentian, cheap brandy and a promise. Closes the small holes.', heal: 50, cooldown: 12,
  }),
  consumable({
    id: 'tonic', name: 'Healing Tonic', rarity: 'common', stack: 10, price: 24, value: 6, icon: 'tonic',
    desc: "Doc Halloran's own receipt, sealed with red wax. Tastes of iron and bad decisions.", heal: 130, cooldown: 12,
  }),
  consumable({
    id: 'tonic_strong', name: 'Strong Restorative', rarity: 'fine', stack: 10, price: 60, value: 15, icon: 'tonic_strong',
    desc: 'Laudanum, quinine and something from the Hollow. Puts a man back on his feet, mostly upright.', heal: 280, cooldown: 12,
  }),
  consumable({
    id: 'tonic_great', name: 'Miracle Elixir', rarity: 'rare', stack: 10, price: 120, value: 30, icon: 'tonic_great',
    desc: 'Halloran will not say what is in it. Halloran will not drink it either.', heal: 520, cooldown: 12,
  }),
  // ------------------------------------------------------------ food & drink
  consumable({
    id: 'whiskey', name: 'Rotgut Whiskey', rarity: 'common', stack: 10, price: 4, value: 1, icon: 'whiskey',
    desc: 'Brewed behind the saloon in a copper pot. Warms the blood and dulls the rest.',
    healOverTime: { amount: 80, seconds: 10 }, cooldown: 20,
  }),
  consumable({
    id: 'whiskey_rye', name: 'Kentucky Rye', rarity: 'fine', stack: 10, price: 18, value: 4, icon: 'whiskey_rye',
    desc: 'Real whiskey, come west by rail. Big Mags keeps it under the bar for friends.',
    healOverTime: { amount: 240, seconds: 10 }, cooldown: 20,
  }),
  consumable({
    id: 'jerky', name: 'Beef Jerky', rarity: 'common', stack: 20, price: 3, value: 1, icon: 'jerky',
    desc: 'Salted strips of Lazy K beef. Chew slow.',
    healOverTime: { amount: 60, seconds: 15 }, cooldown: 20,
  }),
  consumable({
    id: 'beans', name: 'Tin of Beans', rarity: 'common', stack: 20, price: 12, value: 3, icon: 'beans',
    desc: 'Opened with a knife, heated on a shovel. Supper for a whole night of riding.',
    healOverTime: { amount: 200, seconds: 15 }, cooldown: 20,
  }),
  consumable({
    id: 'canned_peaches', name: 'Canned Peaches', rarity: 'fine', stack: 20, price: 30, value: 8, icon: 'peaches',
    desc: 'Sweet as Sunday down in the dark. Miners trade a day of wages for a tin.',
    healOverTime: { amount: 420, seconds: 15 }, cooldown: 20,
  }),
  consumable({
    id: 'coffee', name: 'Trail Coffee', rarity: 'common', stack: 10, price: 5, value: 1, icon: 'coffee',
    desc: 'Boiled grounds and eggshell. It will keep a horse awake.', stamina: 60, cooldown: 15,
  }),
  consumable({
    id: 'coffee_strong', name: 'Cowboy Coffee', rarity: 'fine', stack: 10, price: 14, value: 3, icon: 'coffee_strong',
    desc: 'Thick enough to float a horseshoe. One cup and you could run to Underhalt.', stamina: 120, cooldown: 15,
  }),
  // ------------------------------------------------------------ snake oil
  consumable({
    id: 'oil_vigor', name: "Pettigrew's Vigor Oil", rarity: 'fine', stack: 5, price: 30, value: 7, icon: 'oil_red',
    desc: 'Guaranteed to restore the strength of youth. The bottle is the only guarantee.',
    buff: { stat: 'power', amount: 0.12, seconds: 120 }, cooldown: 30,
  }),
  consumable({
    id: 'oil_ironhide', name: 'Ironhide Liniment', rarity: 'fine', stack: 5, price: 30, value: 7, icon: 'oil_grey',
    desc: 'Rub it in and the skin goes stiff as saddle leather. Smells like it, too.',
    buff: { stat: 'armor', amount: 25, seconds: 120 }, cooldown: 30,
  }),
  consumable({
    id: 'oil_ironhide_strong', name: 'Ironhide Double Strength', rarity: 'rare', stack: 5, price: 90, value: 22, icon: 'oil_grey',
    desc: 'Twice the stink, twice the hide. Not for use on horses.',
    buff: { stat: 'armor', amount: 80, seconds: 120 }, cooldown: 30,
  }),
  consumable({
    id: 'oil_jackrabbit', name: 'Jackrabbit Tonic', rarity: 'fine', stack: 5, price: 25, value: 6, icon: 'oil_green',
    desc: 'Mostly pepper and coca leaf. Your feet stop asking questions.',
    buff: { stat: 'moveSpeed', amount: 0.12, seconds: 90 }, cooldown: 30,
  }),
  consumable({
    id: 'oil_hawkeye', name: 'Hawkeye Drops', rarity: 'fine', stack: 5, price: 35, value: 8, icon: 'oil_blue',
    desc: 'Two drops in each eye. It burns like sin, and then you can see the flies on a man at fifty yards.',
    buff: { stat: 'crit', amount: 0.08, seconds: 120 }, cooldown: 30,
  }),
  // ------------------------------------------------------------ ammo
  {
    id: 'dynamite_stick', name: 'Stick of Dynamite', kind: 'ammo', rarity: 'common', stack: 20, price: 6, value: 1,
    icon: 'dynamite', desc: 'Eight inches of trouble with a two-second temper. Keep it dry.',
  },
  // ------------------------------------------------------------ materials
  material({
    id: 'coyote_pelt', name: 'Coyote Pelt', rarity: 'common', stack: 20, price: 0, value: 3, icon: 'pelt',
    desc: 'Thin summer fur. Quint pays a little for them; the hatters back east pay more.',
  }),
  material({
    id: 'rattler_skin', name: 'Rattler Skin', rarity: 'common', stack: 20, price: 0, value: 4, icon: 'snakeskin',
    desc: 'Diamond-backed and supple. Hatbands, boot inlays, and luck.',
  }),
  material({
    id: 'vulture_feather', name: 'Vulture Quill', rarity: 'common', stack: 20, price: 0, value: 5, icon: 'feather',
    desc: 'Long and black. Telegraph clerks cut pens from them.',
  }),
  material({
    id: 'wyrm_scale', name: 'Wyrm Scale', rarity: 'common', stack: 20, price: 0, value: 9, icon: 'scale',
    desc: 'Shed plate from a dust wyrm, gritty as a millstone on one side, smooth as glass on the other.',
  }),
  material({
    id: 'cougar_pelt', name: 'Cougar Pelt', rarity: 'fine', stack: 20, price: 0, value: 14, icon: 'pelt_large',
    desc: 'A tawny hide as long as a man. Bring it in before it turns.',
  }),
  material({
    id: 'scorpion_stinger', name: 'Scorpion Stinger', rarity: 'common', stack: 20, price: 0, value: 12, icon: 'stinger',
    desc: 'Still full of venom. Doc Halloran buys them and does not say why.',
  }),
  material({
    id: 'tin_scrap', name: 'Tin Scrap', rarity: 'common', stack: 50, price: 0, value: 3, icon: 'tin',
    desc: 'Hammered plate off a Tin Hand outlaw. Dented where it worked, holed where it did not.',
  }),
  material({
    id: 'blasting_cap', name: 'Blasting Cap', rarity: 'common', stack: 50, price: 0, value: 10, icon: 'cap_blast',
    desc: 'Copper and fulminate. Do not drop it, and do not keep it in a back pocket.',
  }),
  material({
    id: 'wyrm_tooth', name: 'Wyrm Tooth', rarity: 'fine', stack: 20, price: 0, value: 32, icon: 'tooth',
    desc: 'Hollow and curved as a hay hook. Jubal counts them like scalps.',
  }),
  material({
    id: 'bat_wing', name: 'Cave Bat Wing', rarity: 'common', stack: 20, price: 0, value: 18, icon: 'wing',
    desc: 'Leathery and veined. The Candlewick cook says they are good in a stew. Nobody believes the cook.',
  }),
  material({
    id: 'crawler_plate', name: 'Crawler Plate', rarity: 'fine', stack: 20, price: 0, value: 30, icon: 'carapace',
    desc: 'Shell off a lode crawler, crusted with silver where it fed.',
  }),
  material({
    id: 'silver_nugget', name: 'Silver Nugget', rarity: 'fine', stack: 50, price: 0, value: 25, icon: 'nugget',
    desc: 'A thumbnail of native silver. Every man in the canyon would kill for a hatful.',
  }),
  material({
    id: 'silver_ore', name: 'Raw Silver Ore', rarity: 'rare', stack: 50, price: 0, value: 60, icon: 'ore',
    desc: 'Heavy, dark and shot through with white. The reason for all of this.',
  }),
  material({
    id: 'queen_scale', name: "Silver Queen's Scale", rarity: 'epic', stack: 20, price: 0, value: 250, icon: 'scale_silver',
    desc: 'A plate of solid silver the size of a skillet, grown not mined.',
  }),
  // ------------------------------------------------------------ junk
  junk({
    id: 'playing_cards', name: 'Marked Deck', rarity: 'common', stack: 20, price: 0, value: 2, icon: 'cards',
    desc: 'Pinpricks on every ace. That explains the rustler.',
  }),
  junk({
    id: 'tin_badge', name: 'Tin Hand Badge', rarity: 'common', stack: 50, price: 0, value: 6, icon: 'badge',
    desc: 'A crude open hand punched from a can lid. Sheriff Larkin pays for every one.',
  }),
  junk({
    id: 'pocket_watch', name: 'Stopped Pocket Watch', rarity: 'common', stack: 20, price: 0, value: 15, icon: 'watch',
    desc: 'Stopped at ten past four. Somebody\'s, once.',
  }),
  junk({
    id: 'gold_tooth', name: 'Gold Tooth', rarity: 'common', stack: 50, price: 0, value: 10, icon: 'tooth_gold',
    desc: 'Do not ask how it came loose.',
  }),
  junk({
    id: 'burial_locket', name: 'Burial Locket', rarity: 'fine', stack: 20, price: 0, value: 12, icon: 'locket',
    desc: 'Dug out of Boot Hill. Brother Ignacio would want it back where it was.',
  }),
  // ------------------------------------------------------------ quest items
  quest('lazy_k_deed', 'Lazy K Deed', "Walt Kessler's deed to the Lazy K, signed over at gunpoint. Crowe wanted it badly.", 'deed'),
  quest('mission_key', 'Mission Gate Key', 'Black iron, long as your hand. Brother Ignacio kept it under the altar stone.', 'key_iron'),
  quest('deacons_ledger', "The Deacon's Ledger", 'Every soul the Deacon sold to the Tin Hand, written in a neat clerk\'s hand. The last page names Crowe.', 'ledger'),
  quest('lift_key', 'Cliff Lift Key', 'Brass key to the Long Drop winding house. Emmett Wicks had it all along.', 'key_brass'),
  quest('wyrm_spoor', 'Wyrm Spoor', 'A glassy lump fused from sand where a wyrm surfaced. Jubal reads them like a newspaper.', 'spoor'),
  quest('throttle_key', 'Throttle Key', 'The locomotive\'s reverser pin, taken from Boiler Bess. The train is yours to drive.', 'key_steel'),
  quest('hideout_map', 'Hideout Map', 'Charcoal on butcher paper: the Hanging Houses, ladder by ladder, rim to river.', 'map'),
  quest('engineers_spectacles', "Wen Li's Spectacles", 'Wire-rimmed, one lens cracked. She will want them back.', 'spectacles'),
  quest('lift_token', 'Consolidated Lift Token', 'A brass token stamped No. 1 SHAFT. The cage goes down a long way.', 'token'),
  quest('pump_valve', 'Pump Valve Wheel', 'Iron wheel off the main pump. Without it the lower galleries flood.', 'valve'),
  quest('switch_key', 'Underhalt Switch Key', 'Opens the points on the deep line. Crowe kept it on a chain around his neck.', 'key_iron'),
  quest('crowe_survey', "Crowe's Survey", 'A survey of the Mother Lode drawn by a madman. The vein is shaped like a coiled serpent.', 'map'),
  // ------------------------------------------------------------ collectibles
  collectible({
    id: 'brass_cap', name: 'Brass Survey Cap', rarity: 'rare', stack: 20, value: 0, icon: 'brass_cap',
    desc: 'A stamped brass benchmark from the first survey of the mesa. Twenty were set. Find them all.',
  }),
  collectible({
    id: 'dime_novel', name: 'Dime Novel', rarity: 'fine', stack: 50, value: 0, icon: 'novel',
    desc: 'Lurid yellow covers and lies about men you have met.',
  }),
  collectible({
    id: 'wanted_scrap', name: 'Wanted Poster Scrap', rarity: 'common', stack: 50, value: 0, icon: 'poster',
    desc: 'A torn corner of a wanted poster. Put enough together and a face appears.',
  }),
  // ------------------------------------------------------------ saddlebag upgrades
  consumable({
    id: 'saddlebag_strap', name: 'Extra Saddlebag Straps', rarity: 'common', stack: 1, price: 40, value: 0, icon: 'saddlebag',
    desc: 'Buckle them on and carry four more bundles. Use to fit.',
  }),
  consumable({
    id: 'saddlebag_pouch', name: 'Pommel Pouches', rarity: 'fine', stack: 1, price: 180, value: 0, icon: 'saddlebag',
    desc: 'A pair of pouches for the saddle horn. Four more slots. Use to fit.',
  }),
  consumable({
    id: 'saddlebag_tooled', name: 'Tooled Saddlebags', rarity: 'rare', stack: 1, price: 600, value: 0, icon: 'saddlebag',
    desc: 'Mexican leather, hand-tooled and deep. Six more slots. Use to fit.',
  }),
  consumable({
    // late tier (late-tier.ts): Reed sells a set to a drifter with daily money
    id: 'saddlebag_cavalry', name: 'Cavalry Saddlebags', rarity: 'epic', stack: 1, price: latePrice('saddlebag_cavalry'), value: 0, icon: 'saddlebag',
    desc: 'Army issue, double-buckled and deep, found where the army left them or bought off Reed. Eight more slots. Use to fit.',
  }),
  // ------------------------------------------------------------ what the mare wears (tack.ts)
  consumable({
    id: 'tack_red', name: 'Red Trade Blanket', rarity: 'fine', stack: 1, price: 650, value: 0, icon: 'saddlebag',
    desc: 'Red wool, a green hem and an oiled saddle to go over it. The first thing Reed has hung out in a year. Use to fit.',
  }),
  consumable({
    id: 'tack_line', name: 'Silver-Mounted Rig', rarity: 'rare', stack: 1, price: 2400, value: 0, icon: 'saddlebag',
    desc: 'Black leather, silver on every buckle, a railroad-green blanket. It came up on the first freight. Use to fit.',
  }),
  consumable({
    id: 'tack_home', name: 'Homecoming Rig', rarity: 'epic', stack: 1, price: 5500, value: 0, icon: 'saddlebag',
    desc: 'White leather, gold wool and scarlet, sewn by nine pairs of hands on Main Street. Use to fit.',
  }),
];

/** Bag slots each saddlebag upgrade adds when used. */
export const BAG_UPGRADE_SLOTS: Readonly<Record<string, number>> = {
  saddlebag_strap: 4,
  saddlebag_pouch: 4,
  saddlebag_tooled: 6,
  saddlebag_cavalry: 8,
};

export const ITEM_BY_ID: ReadonlyMap<string, ItemDef> = new Map(ITEMS.map((x) => [x.id, x]));

export function getItem(id: string): ItemDef | undefined {
  return ITEM_BY_ID.get(id);
}

/** Cooldown group of a consumable (items in one group share a timer). */
export function cooldownGroup(def: ItemDef): string {
  if (def.heal) return COOLDOWN_GROUP.tonic;
  if (def.healOverTime) return COOLDOWN_GROUP.food;
  if (def.stamina) return COOLDOWN_GROUP.stamina;
  if (def.buff) return `${COOLDOWN_GROUP.oil}:${def.buff.stat}`;
  return def.id;
}
