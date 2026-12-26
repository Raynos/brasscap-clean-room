// Every weapon in the zone. Each class shares a handling template; a piece
// sets its name, tier and level, and may override any number.
//
// `damage` is the class's base hit scaled by rarity. The combat rules scale
// it again by the weapon's level (src/game/rules/combat.ts), so a level-2 gun
// falls behind as the enemies grow. No reserve ammo: magazines reload for
// free. Dynamite throws spend `dynamite_stick` items from the saddlebags.

import type { Rarity, WeaponClass, WeaponDef, WeaponSlot } from '../defs';
import { latePrice } from './late-tier';
import { DEAR, equipWorth, RARITY_DMG, RARITY_RANK } from './rarity';
import { CLASS_SKILLS } from './skills';

type Template = Omit<WeaponDef, 'id' | 'name' | 'desc' | 'cls' | 'rarity' | 'reqLevel' | 'price' | 'skills' | 'slot'> & {
  slot: WeaponSlot;
  /** Price multiplier on equipWorth. */
  priceMult: number;
  /** Every tier gets both skills (else commons get only the first). */
  allSkills?: boolean;
};

const TEMPLATES: Record<WeaponClass, Template> = {
  // ---- melee
  knife: {
    slot: 'melee',
    priceMult: 0.8,
    damage: 11,
    critChance: 0.12,
    critMult: 2,
    stagger: 0.15,
    swingTimes: [0.32, 0.32, 0.45],
    swingMults: [1, 1, 1.6],
    reach: 1.8,
    arc: 70,
  },
  sabre: {
    slot: 'melee',
    priceMult: 1,
    damage: 13.5,
    critChance: 0.08,
    critMult: 1.8,
    stagger: 0.3,
    swingTimes: [0.5, 0.5, 0.75],
    swingMults: [1, 1.1, 1.6],
    reach: 2.4,
    arc: 150,
  },
  pick: {
    slot: 'melee',
    priceMult: 0.9,
    damage: 15,
    critChance: 0.08,
    critMult: 1.8,
    stagger: 0.4,
    swingTimes: [0.7, 0.85],
    swingMults: [1, 1.5],
    reach: 2.1,
    arc: 100,
  },
  maul: {
    slot: 'melee',
    priceMult: 1,
    damage: 21,
    critChance: 0.05,
    critMult: 1.7,
    stagger: 0.8,
    swingTimes: [1.1, 1.3],
    swingMults: [1, 1.6],
    reach: 2.6,
    arc: 120,
  },
  hatchet: {
    slot: 'melee',
    priceMult: 0.85,
    damage: 12.5,
    critChance: 0.1,
    critMult: 1.9,
    stagger: 0.25,
    swingTimes: [0.42, 0.42, 0.6],
    swingMults: [1, 1, 1.5],
    reach: 1.9,
    arc: 80,
  },
  // ---- ranged
  // Rates and reloads are set so a gun class over a whole fight is within a
  // quarter of the blades at the same tier (data/balance.test.ts); per-hit
  // damage is pinned by rules/combat.test.ts.
  revolvers: {
    slot: 'ranged',
    priceMult: 1.1,
    damage: 11,
    critChance: 0.1,
    critMult: 2,
    stagger: 0.15,
    rpm: 150,
    mag: 12,
    reload: 1.8,
    pellets: 1,
    spread: 2.5,
    spreadAimed: 0.6,
    falloff: [18, 55],
    recoil: 1.2,
    zoom: 0.85,
    pierce: 0,
  },
  lever: {
    slot: 'ranged',
    priceMult: 1.1,
    damage: 12.5,
    critChance: 0.08,
    critMult: 2.2,
    stagger: 0.3,
    rpm: 130,
    mag: 14,
    reload: 1.8,
    pellets: 1,
    spread: 2,
    spreadAimed: 0.15,
    falloff: [45, 140],
    recoil: 2,
    zoom: 0.7,
    pierce: 0,
  },
  coachgun: {
    slot: 'ranged',
    priceMult: 1,
    damage: 5.5,
    critChance: 0.04,
    critMult: 1.5,
    stagger: 0.12,
    rpm: 150,
    mag: 2,
    reload: 1.45,
    pellets: 8,
    spread: 8,
    spreadAimed: 6,
    falloff: [8, 30],
    recoil: 7,
    zoom: 0.92,
    pierce: 0,
  },
  buffalo: {
    slot: 'ranged',
    priceMult: 1.2,
    damage: 32,
    critChance: 0.1,
    critMult: 2.5,
    stagger: 0.8,
    rpm: 46,
    mag: 1,
    reload: 1.3,
    pellets: 1,
    spread: 4,
    spreadAimed: 0.05,
    falloff: [150, 450],
    recoil: 8,
    zoom: 0.35,
    pierce: 1,
  },
  // A drum of small rounds and a cluster of barrels to put them through. Alone
  // against one man it is level with the rest; its cone and its short reach are
  // what it pays for never having to stop between two of them.
  crank: {
    slot: 'ranged',
    priceMult: 1.2,
    damage: 5.2,
    critChance: 0.05,
    critMult: 1.8,
    // (a stream that made a man flinch at every round would never let him up: only Reap does that)
    stagger: 0.08,
    rpm: 500,
    mag: 48,
    reload: 2.6,
    pellets: 1,
    spread: 2.6,
    spreadAimed: 1.1,
    falloff: [16, 55],
    recoil: 0.5,
    zoom: 0.88,
    pierce: 0,
    loads: 48,
    auto: { up: 0.33, down: 0.6, from: 0.35, opens: 2, run: 26, pace: 0.72 },
  },
  // ---- thrown / tool
  dynamite: {
    slot: 'thrown',
    priceMult: 0.7,
    damage: 34,
    critChance: 0,
    critMult: 1,
    stagger: 1,
    rpm: 40,
    fuse: 3,
    radius: 5,
    falloff: [1.5, 5],
    allSkills: false,
  },
  lariat: {
    slot: 'tool',
    priceMult: 0.8,
    damage: 3,
    critChance: 0,
    critMult: 1,
    stagger: 0.7,
    rpm: 40,
    reach: 20,
    allSkills: true,
  },
};

function w(
  cls: WeaponClass,
  id: string,
  name: string,
  rarity: Rarity,
  reqLevel: number,
  desc: string,
  o: Partial<Omit<WeaponDef, 'id' | 'name' | 'cls' | 'rarity' | 'reqLevel' | 'desc'>> = {},
): WeaponDef {
  const { priceMult, allSkills, ...t } = TEMPLATES[cls];
  const rank = RARITY_RANK[rarity];
  const [s0, s1] = CLASS_SKILLS[cls];
  const def: WeaponDef = {
    ...structuredClone(t),
    id,
    name,
    desc,
    cls,
    rarity,
    reqLevel,
    price: rarity === 'legendary' ? 0 : equipWorth(reqLevel, rarity, priceMult),
    damage: Math.round(t.damage * RARITY_DMG[rarity] * 10) / 10,
    critChance: t.critChance > 0 ? Math.round((t.critChance + 0.01 * rank) * 100) / 100 : 0,
    skills: allSkills || rank > 0 ? [s0, s1] : [s0],
  };
  if (def.reload !== undefined) def.reload = Math.round(def.reload * (1 - 0.04 * rank) * 100) / 100;
  if (def.radius !== undefined) def.radius = Math.round((def.radius + 0.4 * rank) * 10) / 10;
  if (def.falloff && cls === 'dynamite') def.falloff = [1.5, def.radius!];
  return { ...def, ...o };
}

export const WEAPONS: WeaponDef[] = [
  // ------------------------------------------------------------ knife
  w('knife', 'knife_bowie', 'Bowie Knife', 'common', 1,
    'Eleven inches of Sheffield steel. Every drifter carries one; few keep it clean.', { price: 10 }),
  w('knife', 'knife_skinner', 'Buffalo Skinner', 'fine', 5,
    'Thin, wicked and patient. Made for hides. Works on men.'),
  w('knife', 'knife_toothpick', 'Arkansas Toothpick', 'rare', 9,
    'Double-edged and balanced for the throw. Gamblers keep one in the boot and the other in plain sight.'),
  w('knife', 'knife_silver_bowie', 'Silver-Guard Bowie', 'epic', 14,
    'Mexican silver on the guard, Texas steel in the blade. It catches the lamplight before it catches anything else.',
    { critMult: 2.2 }),
  w('knife', 'knife_last_rites', 'Last Rites', 'legendary', 19,
    'The Hanged Judge carved every sentence he passed into the handle. There is no room left.',
    { critChance: 0.2, critMult: 2.4 }),

  // ------------------------------------------------------------ sabre
  w('sabre', 'sabre_cavalry', 'Cavalry Sabre', 'common', 4,
    'Regulation issue, the regiment long disbanded. It still holds an edge.'),
  w('sabre', 'sabre_dragoon', 'Dragoon Sabre', 'fine', 8,
    'Heavier in the point. Built to open a man from the saddle.'),
  w('sabre', 'sabre_tin_officer', "Tin Officer's Sword", 'rare', 13,
    "Crowe's lieutenants carried these, hilts wrapped in hammered tin. Spoils, now."),
  // late tier (late-tier.ts): Fitch keeps one back for a drifter with daily money
  w('sabre', 'sabre_presentation', 'Presentation Sabre', 'epic', 14,
    'Given to a colonel by his town and sold by his widow. Gilt on the guard, and an edge nobody gilded.',
    { price: latePrice('sabre_presentation') }),
  w('sabre', 'sabre_lightning', 'Lightning Brigade', 'legendary', 18,
    'Carried in the last charge of a war nobody here remembers. The blade has not forgotten.',
    { arc: 170, swingMults: [1, 1.15, 1.8] }),

  // ------------------------------------------------------------ pick
  w('pick', 'pick_miners', "Miner's Pick", 'common', 3,
    'Hickory haft, forged head. It opens rock, and it opens tin.'),
  w('pick', 'pick_hard_rock', 'Hard-Rock Pick', 'fine', 7,
    'A single-jack point, ground needle sharp. Old Jubal swears by them.'),
  w('pick', 'pick_consolidated', 'Consolidated Company Pick', 'rare', 12,
    'Stamped with the company mark and numbered. The man it was numbered to is not coming back for it.'),
  w('pick', 'pick_silvertooth', 'Silvertooth', 'epic', 16,
    'Its point was rehammered from raw Mother Lode silver. It rings when it bites.',
    { stagger: 0.5 }),

  // ------------------------------------------------------------ maul
  w('maul', 'maul_spike', 'Spike Maul', 'common', 6,
    'Railroad issue. Eight pounds of iron on a long ash handle.'),
  w('maul', 'maul_double_jack', 'Double-Jack Sledge', 'fine', 10,
    'A two-man hammer for one man with something to prove.'),
  w('maul', 'maul_firebox', 'Firebox Iron', 'rare', 11,
    'Boiler Bess stoked the engine with it and settled arguments with it. Still warm.',
    { price: 0, stagger: 0.9 }),
  w('maul', 'maul_trestle', 'Trestle Breaker', 'epic', 15,
    'It drove ten thousand spikes across the Sorrow. Every one of them lives in the swing.'),
  w('maul', 'maul_last_spike', 'The Last Spike', 'legendary', 18,
    "Crowe's own. Steam-forged, tin-banded, and heavy as a debt.",
    { stagger: 1, swingTimes: [1.15, 1.35] }),

  // ------------------------------------------------------------ hatchet
  w('hatchet', 'hatchet_camp', 'Camp Hatchet', 'common', 2,
    'For kindling, mostly. Mostly is not always.'),
  w('hatchet', 'hatchet_woodsman', "Woodsman's Hatchet", 'fine', 6,
    'Hand-forged bit and a haft polished by a lifetime of winters.'),
  w('hatchet', 'hatchet_penitent', "Penitent's Hatchet", 'rare', 10,
    "The Deacon's flock carried these up the bell tower stairs. Their prayers did not go with them."),
  w('hatchet', 'hatchet_gallows', 'Gallows Hatchet', 'epic', 16,
    'It cut the rope at Perdition more than once. Too late, every time.'),

  // ------------------------------------------------------------ revolvers
  w('revolvers', 'rev_navy', 'Navy Pair', 'common', 2,
    'Two old cap-and-ball Navies, converted to cartridge. Fitch swears they shoot straight. Mostly.'),
  w('revolvers', 'rev_peacemaker', 'Peacemaker Pair', 'fine', 5,
    'Single-action, walnut grips, a click like a cocked eyebrow. The gun that settled the frontier, twice.'),
  w('revolvers', 'rev_psalm_and_verse', 'Psalm and Verse', 'rare', 8,
    "The Deacon's twin revolvers, scripture scratched down both barrels. They preach quick.",
    { price: 0, critChance: 0.14 }),
  w('revolvers', 'rev_schofield', 'Schofield Top-Breaks', 'rare', 12,
    'Break, dump, reload. Cavalry guns, quick as gossip.',
    { reload: 1.4 }),
  // clockwork: it goes on by itself, quick at first and slower as the spring runs down
  w('revolvers', 'rev_watchmaker', "Watchmaker's Pair", 'rare', 10,
    'A Denver watchmaker put a mainspring in each. They go off like an alarm clock and tire like one.',
    { damage: 8.8, rpm: 380, reload: 1.7, spread: 3, recoil: 0.9, critChance: 0.1, auto: { up: 0, down: 0, from: 1, tired: 0.5, opens: 1.6, run: 12 } }),
  // late tier (late-tier.ts)
  w('revolvers', 'rev_nickel', 'Nickel-Plated Pair', 'epic', 13,
    'Bright as two new dimes, so the other man sees them coming and has time to think again. Most do.',
    { reload: 1.4, price: latePrice('rev_nickel') }),
  w('revolvers', 'rev_engraved', 'Silver-Engraved Pair', 'epic', 16,
    'Scrollwork to the muzzle and a trigger like a held breath. Made for a governor; carried by better men.'),
  // sold dear in Brasscap: a late drifter's money has somewhere to go
  w('revolvers', 'rev_cattle_baron', "Cattle Baron's Pair", 'epic', 19,
    'Gold inlay, stag grips, and a gunsmith who would not take less. Fitch keeps them under glass.',
    { price: Math.round(equipWorth(19, 'epic', TEMPLATES.revolvers.priceMult) * DEAR) }),
  w('revolvers', 'rev_ash_and_ember', 'Ash and Ember', 'legendary', 20,
    'Gentleman Ash never drew second. Ivory grips, blued steel, and not one notch. He never kept count.',
    { rpm: 170, critChance: 0.16 }),

  // ------------------------------------------------------------ lever
  w('lever', 'lever_brass', 'Brass Lever-Action', 'common', 4,
    'The receiver has gone dark with handling. Accurate past where most men can see.'),
  w('lever', 'lever_saddle_carbine', 'Saddle Carbine', 'fine', 7,
    'Short barrel, ring on the side for the saddle. Made to be fired at a gallop.',
    { spread: 1.6 }),
  w('lever', 'lever_tin_repeater', 'Tin Hand Repeater', 'rare', 11,
    'Crowe buys his rifles by the crate. This one came off a rider who does not need it now.'),
  // late tier (late-tier.ts)
  w('lever', 'lever_high_rim', 'High Rim Repeater', 'epic', 14,
    'Octagon barrel, a tang sight and a case-hardened frame. Made to reach across the Rim and still land.',
    { falloff: [55, 160], critChance: 0.14, reload: 1.5, price: latePrice('lever_high_rim') }),
  w('lever', 'lever_express', 'Express Repeater', 'epic', 15,
    'A long barrel and a heavy load. Kicks like the rifle it wants to be.',
    { falloff: [60, 170], recoil: 2.6 }),
  w('lever', 'lever_centennial', 'Centennial Repeater', 'epic', 18,
    'Made for the Exposition and never shown. Fitch had it off a man who needed the money more than the rifle.',
    { falloff: [60, 170], recoil: 2.6, price: Math.round(equipWorth(18, 'epic', TEMPLATES.lever.priceMult) * DEAR) }),
  w('lever', 'lever_queensbane', 'Queensbane', 'legendary', 20,
    'Brass receiver, silver bore, and a measure of the Mother Lode in every round. Made for one job.',
    { pierce: 1, falloff: [60, 180] }),

  // ------------------------------------------------------------ coach gun
  w('coachgun', 'coach_sawn_off', 'Sawn-Off Coach Gun', 'common', 5,
    'Express company issue, barrels cut short with a hacksaw. Two arguments, settled loud.'),
  w('coachgun', 'coach_messenger', "Messenger's Double", 'fine', 9,
    'Rode shotgun on the Brasscap stage for eleven years. Never lost a strongbox.'),
  w('coachgun', 'coach_train_guard', "Train Guard's Scattergun", 'rare', 13,
    'Tin Hand guards keep these loaded with nails for the boarders. You know.'),
  w('coachgun', 'coach_howdah', 'Howdah Double', 'epic', 16,
    'English, heavy, and engraved with tigers. Meant for the far side of the world. It works here too.',
    { spread: 7, falloff: [10, 34] }),
  w('coachgun', 'coach_boiler_double', "Crowe's Boiler Double", 'legendary', 18,
    'Bores big enough to post a letter down. Crowe fired it from the hip with steam venting behind him.',
    { pellets: 10, recoil: 8 }),

  // fed from a hopper: it does not stop at two
  w('coachgun', 'coach_hopper', 'Hopper Gun', 'epic', 16,
    "Crowe's works built it to feed itself from the top, like a furnace. Nobody drew in the part that stops.",
    { damage: 5.8, rpm: 135, mag: 8, reload: 2.9, recoil: 4.5, loads: 4, auto: { up: 0, down: 0, from: 1, opens: 1.5, run: 8 } }),

  // ------------------------------------------------------------ buffalo rifle
  w('buffalo', 'buffalo_big_fifty', 'Buffalo Rifle', 'common', 8,
    'Single shot, big fifty. Knocks over what it hits and most of what is behind it.'),
  w('buffalo', 'buffalo_creedmoor', 'Long-Range Creedmoor', 'fine', 12,
    'Vernier sights and a set trigger. A thousand yards, on a still day.'),
  w('buffalo', 'buffalo_lookout', "Lookout's Sharps", 'rare', 15,
    'Taken off a Tin Hand lookout who kept it oiled better than himself.',
    { pierce: 2 }),
  w('buffalo', 'buffalo_thunderclap', 'Thunderclap', 'legendary', 20,
    'The rifle that finally put Old Thunder in the ground. You hear it from the other rim.',
    { pierce: 3, mag: 2, reload: 2.4 }),

  // ------------------------------------------------------------ crank gun
  w('crank', 'crank_organ', 'Organ Grinder', 'common', 6,
    'Built in the case of a street organ, by a man who had lost his monkey. It knows one tune and plays it fast.'),
  w('crank', 'crank_paymaster', "Paymaster's Crank Gun", 'fine', 10,
    'The Consolidated kept it on the pay wagon. The wagon was held up once, and they were still finding hats in the spring.'),
  w('crank', 'crank_safety_valve', 'Safety Valve', 'rare', 12,
    'Boiler Bess ran the barrels off her engine. Off the train you will have to turn it yourself.',
    { price: 0, reload: 2.2 }),
  w('crank', 'crank_threshing', 'Threshing Machine', 'epic', 15,
    'Patented in Ohio for the harvest of wheat. There is no wheat in the drawing.'),
  // sold dear in Brasscap
  w('crank', 'crank_undertaker', "Undertaker's Partner", 'epic', 17,
    "Silver plate, an ebony handle, and a cabinet-maker's card in the lid of the case. Fitch wants cash.",
    { spread: 2.2, price: Math.round(equipWorth(17, 'epic', TEMPLATES.crank.priceMult) * DEAR) }),
  w('crank', 'crank_twelve', 'Twelve Good Men', 'legendary', 19,
    'Twelve barrels, and the Hanged Judge named each one for a juror. The twelfth is the foreman, and what he says goes through two men.',
    { mag: 60, loads: 60, nth: { n: 12, mult: 3, pierce: 2 } }),

  // ------------------------------------------------------------ dynamite
  w('dynamite', 'dyn_blasting', 'Blasting Sticks', 'common', 5,
    'Consolidated Company dynamite, sweating a little. Light, count, throw.'),
  w('dynamite', 'dyn_railroad', 'Railroad Dynamite', 'fine', 9,
    'Cut for tunnel work. Shorter fuse, bigger shove.',
    { fuse: 2.6, skills: [CLASS_SKILLS.dynamite[0], CLASS_SKILLS.dynamite[1]] }),
  w('dynamite', 'dyn_wedding_powder', "Ma's Wedding Powder", 'rare', 12,
    'Ma Hobb packed it herself. She buried three husbands with the same recipe.',
    { price: 0, fuse: 2.4, skills: [CLASS_SKILLS.dynamite[0], CLASS_SKILLS.dynamite[1]] }),
  w('dynamite', 'dyn_giant_powder', 'Giant Powder', 'epic', 17,
    'The strongest grade the mines will sell, and some they will not.',
    { fuse: 2.4, skills: [CLASS_SKILLS.dynamite[0], CLASS_SKILLS.dynamite[1]] }),

  // ------------------------------------------------------------ lariat
  w('lariat', 'lariat_reata', "Vaquera's Reata", 'common', 10,
    "Rawhide braided by Rosa Vega's own hands. Sixty feet that do not lie."),
  w('lariat', 'lariat_maguey', 'Maguey Rope', 'fine', 14,
    'Stiff and quick. Throws a flat, fast loop that does not quit.',
    { reach: 24 }),
  w('lariat', 'lariat_silver_honda', 'Silver-Honda Reata', 'rare', 18,
    'The honda is Mother Lode silver. The loop closes before the target knows it opened.',
    { reach: 28, stagger: 0.9 }),
];

export const WEAPON_BY_ID: ReadonlyMap<string, WeaponDef> = new Map(WEAPONS.map((x) => [x.id, x]));

export function getWeapon(id: string): WeaponDef | undefined {
  return WEAPON_BY_ID.get(id);
}

/** The starter blade every new game begins with. */
export const STARTER_WEAPON = 'knife_bowie';
/** The gunsmith's first revolver (mq02, level 2). */
export const FIRST_REVOLVER = 'rev_navy';
/** Stack item each dynamite throw spends. */
export const DYNAMITE_ITEM = 'dynamite_stick';
