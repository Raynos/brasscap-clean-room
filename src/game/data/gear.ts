// Hats, coats, boots and charms. Armour and hit points are set as weights on
// the level curves so a piece stays right if the curves are retuned: a full
// at-level set of common hat + coat + boots is about 0.45 × armorK (≈30%
// damage taken off).

import type { GearDef, GearSlot, Rarity } from '../defs';
import { armorK, playerBaseHp } from '../rules/leveling';
import { latePrice } from './late-tier';
import { DEAR, equipWorth, RARITY_STAT } from './rarity';

const ARMOR_W: Record<GearSlot, number> = { hat: 0.11, coat: 0.22, boots: 0.12, charm: 0 };
const PRICE_W: Record<GearSlot, number> = { hat: 0.8, coat: 1, boots: 0.8, charm: 1.1 };

interface Extra {
  /** Armour as a fraction of armorK at this level (default by slot). */
  armorW?: number;
  /** Max HP as a fraction of base HP at this level. */
  hpW?: number;
  maxStamina?: number;
  power?: number;
  crit?: number;
  moveSpeed?: number;
  reloadSpeed?: number;
  price?: number;
}

/** A dear epic's price: its worth with the shop's markup. */
const dear = (level: number, slot: GearSlot) => Math.round(equipWorth(level, 'epic', PRICE_W[slot]) * DEAR);

function g(
  id: string,
  name: string,
  slot: GearSlot,
  look: string,
  rarity: Rarity,
  reqLevel: number,
  desc: string,
  x: Extra = {},
): GearDef {
  const rs = RARITY_STAT[rarity];
  const def: GearDef = {
    id,
    name,
    desc,
    slot,
    rarity,
    reqLevel,
    price: x.price ?? (rarity === 'legendary' ? 0 : equipWorth(reqLevel, rarity, PRICE_W[slot])),
    look,
  };
  const armor = Math.round(armorK(reqLevel) * (x.armorW ?? ARMOR_W[slot]) * rs);
  if (armor > 0) def.armor = armor;
  if (x.hpW) def.maxHp = Math.round(playerBaseHp(reqLevel) * x.hpW * rs);
  if (x.maxStamina) def.maxStamina = x.maxStamina;
  if (x.power) def.power = x.power;
  if (x.crit) def.crit = x.crit;
  if (x.moveSpeed) def.moveSpeed = x.moveSpeed;
  if (x.reloadSpeed) def.reloadSpeed = x.reloadSpeed;
  return def;
}

export const GEAR: GearDef[] = [
  // ------------------------------------------------------------ hats
  g('hat_trail_stetson', 'Trail-Worn Stetson', 'hat', 'hat_stetson', 'common', 1,
    'Sweat-stained and sun-bleached, shaped by every storm between here and Abilene.'),
  g('hat_drummer_bowler', "Drummer's Bowler", 'hat', 'hat_bowler', 'common', 3,
    'Left behind by a patent-medicine man in a hurry. Sits low and keeps its own counsel.',
    { crit: 0.01 }),
  g('hat_riverboat', 'Riverboat Gambler', 'hat', 'hat_gambler', 'fine', 6,
    'Flat crown, wide brim, a ribbon gone the colour of old wine. Good for reading a man across a table.',
    { crit: 0.03 }),
  g('hat_campaign', 'Cavalry Campaign Hat', 'hat', 'hat_cavalry', 'fine', 9,
    'Crossed sabres on the crown and a cord gone grey. The regiment marched on without it.',
    { hpW: 0.04 }),
  g('hat_vaquero', 'Vaquero Sombrero', 'hat', 'hat_sombrero', 'rare', 11,
    'Wide enough to shade a horse. Rosa says a vaquero is judged by the hat, then the rope.',
    { armorW: 0.13, maxStamina: 10 }),
  g('hat_lamp_cap', 'Candlewick Lamp Cap', 'hat', 'hat_miner', 'fine', 13,
    'Hard felt with a tin lamp bracket. Agnes Thorne hands them out and counts them back in.',
    { armorW: 0.14, hpW: 0.04 }),
  g('hat_silverbelly', "Marshal's Silverbelly", 'hat', 'hat_stetson', 'epic', 16,
    'Pale felt, silver band. A lawman wore it into the Hollow and it came out alone.',
    { crit: 0.04, hpW: 0.04 }),
  g('hat_cattle_baron', "Cattle Baron's Stetson", 'hat', 'hat_stetson', 'epic', 18,
    'Beaver felt, a band of hammered gold, and a price that keeps the riff-raff in bowlers.',
    { crit: 0.04, hpW: 0.05, price: dear(18, 'hat') }),
  g('hat_ash_flatbrim', "Gentleman's Flat-Brim", 'hat', 'hat_gambler', 'legendary', 20,
    "Gentleman Ash's black hat. Not a speck of dust on it, even now.",
    { crit: 0.06, power: 0.04 }),

  // ------------------------------------------------------------ coats
  g('coat_homespun_vest', 'Homespun Vest', 'coat', 'coat_vest', 'common', 1,
    'Wool, four buttons, one missing. Kept you warm on the stage.',
    { armorW: 0.18 }),
  g('coat_canvas_duster', 'Canvas Duster', 'coat', 'coat_duster', 'common', 3,
    'Ankle-length and waxed against the grit. The canyon wind finds its way in anyway.'),
  g('coat_serape', 'Serape Poncho', 'coat', 'coat_poncho', 'fine', 5,
    'Striped wool over the shoulders. Hides the draw until it is too late to matter.',
    { armorW: 0.18, moveSpeed: 0.03 }),
  g('coat_shell_jacket', 'Cavalry Shell Jacket', 'coat', 'coat_cavalry', 'fine', 8,
    'Short blue wool and brass buttons. Cut to ride, built to last a campaign.',
    { hpW: 0.05 }),
  g('coat_tin_cuirass', 'Hammered Tin Cuirass', 'coat', 'coat_tinplate', 'rare', 10,
    'Tin Hand plate, beaten out of roofing and lamp tins. It rings when hit and stops a fair bit.',
    { armorW: 0.32, moveSpeed: -0.04 }),
  g('coat_brocade_vest', "Brocade Gambler's Vest", 'coat', 'coat_vest', 'rare', 12,
    'Silk brocade and a watch pocket that never held a watch. The hands inside it learn to hurry.',
    { armorW: 0.16, reloadSpeed: 0.1, crit: 0.02 }),
  // late tier (late-tier.ts): what a drifter with daily money wears past the cuirass
  g('coat_drover', "Drover's Greatcoat", 'coat', 'coat_duster', 'epic', 12,
    'Heavy wool with a cape at the shoulders and leather at the seams. It has turned rain, hail and a Tin Hand knife.',
    { armorW: 0.28, hpW: 0.05, price: latePrice('coat_drover') }),
  g('coat_oilskin', 'Consolidated Oilskin', 'coat', 'coat_miner', 'fine', 13,
    'Company issue for the wet galleries. Smells of lamp oil and other men.',
    { hpW: 0.05, maxStamina: 10 }),
  g('coat_longrider', "Longrider's Duster", 'coat', 'coat_duster', 'epic', 15,
    'Split to the waist for the saddle, patched at both elbows, and lucky.',
    { hpW: 0.06, reloadSpeed: 0.05 }),
  g('coat_boiler_plate', "Crowe's Boiler Plate", 'coat', 'coat_tinplate', 'legendary', 18,
    'Riveted boiler iron and hammered tin, the pipes cut and capped. Tinplate Crowe walked through gunfire in it.',
    { armorW: 0.36, hpW: 0.08, moveSpeed: -0.03 }),
  g('coat_silver_serape', 'Silver-Scale Serape', 'coat', 'coat_poncho', 'epic', 19,
    'Wool woven through with shed wyrm scale. It turns a blade and shines like river water.',
    { hpW: 0.06, power: 0.04 }),

  // ------------------------------------------------------------ boots
  g('boots_cracked', 'Cracked Range Boots', 'boots', 'boots_plain', 'common', 1,
    'They have walked further than you have. The soles say so.'),
  g('boots_jinglebob', 'Jinglebob Spurs', 'boots', 'boots_spurs', 'fine', 4,
    'Spurs with little danglers that ring at every step. Folks hear you coming. Horses hurry.',
    { moveSpeed: 0.04 }),
  g('boots_stovepipe', 'Stovepipe Boots', 'boots', 'boots_plain', 'common', 7,
    'Tall, stiff and stitched in thirteen rows. Snakeproof, or close to it.',
    { maxStamina: 10 }),
  g('boots_tracker', "Tracker's Boots", 'boots', 'boots_plain', 'fine', 9,
    'Soft soles and a quiet heel. Old Jubal had them made by a man who never left a print.',
    { moveSpeed: 0.03 }),
  g('boots_vaquera', "Vaquera's Rowels", 'boots', 'boots_spurs', 'rare', 11,
    'Silver-starred rowels from Sonora. Rosa Vega does not sell many.',
    { moveSpeed: 0.05, maxStamina: 15 }),
  g('boots_hobnail', 'Hobnailed Mine Boots', 'boots', 'boots_plain', 'fine', 14,
    'Iron studs that bite into wet rock. Heavy, and worth it in the galleries.',
    { armorW: 0.15, maxStamina: 15 }),
  g('boots_cattle_baron', "Cattle Baron's Boots", 'boots', 'boots_spurs', 'epic', 19,
    'Calfskin to the knee and silver rowels. They have never stood in anything a cow left.',
    { moveSpeed: 0.05, hpW: 0.04, price: dear(19, 'boots') }),
  g('boots_gallows', 'Gallowsdancer Boots', 'boots', 'boots_spurs', 'epic', 17,
    'Taken from under the Perdition gallows. Whoever wore them danced a long while.',
    { moveSpeed: 0.06, crit: 0.02 }),

  // ------------------------------------------------------------ charms
  g('charm_horseshoe_nail', 'Lucky Horseshoe Nail', 'charm', 'charm', 'common', 2,
    'Bent into a ring. Pruitt swears it is the one that kept her husband alive. It did not.',
    { crit: 0.02 }),
  g('charm_rattle', "Rattler's Rattle", 'charm', 'charm', 'fine', 4,
    'Fourteen buttons long. Shake it and a man thinks twice.',
    { power: 0.03 }),
  g('charm_st_christopher', 'Saint Christopher Medal', 'charm', 'charm', 'fine', 7,
    'Patron of travellers, worn thin by a thumb. Brother Ignacio blessed it twice to be sure.',
    { hpW: 0.06 }),
  g('charm_bell_clapper', 'Brass Bell Clapper', 'charm', 'charm', 'rare', 8,
    'Cut from the mission bell after the Deacon fell. It has not rung since.',
    { power: 0.06, price: 0 }),
  g('charm_surveyor_brass', "Surveyor's Brass", 'charm', 'charm', 'epic', 10,
    'The twenty brass caps, melted into one. It still points true north.',
    { crit: 0.04, moveSpeed: 0.03, price: 0 }),
  g('charm_wyrm_tooth', 'Wyrm Tooth', 'charm', 'charm', 'rare', 12,
    'As long as a finger and hollow as a quill. Jubal says it hums when they are near.',
    { power: 0.05, crit: 0.03 }),
  g('charm_canary_feather', 'Canary Feather', 'charm', 'charm', 'fine', 13,
    'Pim gave it to you. The bird lived. That is the point.',
    { maxStamina: 20 }),
  g('charm_golden_spike', 'The Golden Spike', 'charm', 'charm', 'epic', 20,
    'A sliver off the last spike, set in a fob. The railroad would like it back.',
    { power: 0.05, crit: 0.03, price: dear(20, 'charm') }),
  g('charm_watch_fob', 'Silver Watch Fob', 'charm', 'charm', 'rare', 15,
    'A nugget on a chain and a dead man\'s watch that keeps perfect time.',
    { reloadSpeed: 0.1, crit: 0.02 }),
  g('charm_queen_heart', 'Heart of the Queen', 'charm', 'charm', 'legendary', 20,
    'A fist of raw silver from the Queen\'s breast. Warm as a living thing.',
    { power: 0.08, hpW: 0.08 }),
];

export const GEAR_BY_ID: ReadonlyMap<string, GearDef> = new Map(GEAR.map((x) => [x.id, x]));

export function getGear(id: string): GearDef | undefined {
  return GEAR_BY_ID.get(id);
}
