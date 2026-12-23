// The roster: every enemy id in docs/DESIGN.md plus the rares and elites
// that fill out each band. Stats are multipliers on the level baseline in
// src/game/rules/leveling.ts (1 = a standard enemy of that level).

import type { Brain, EnemyDef, LevelBand, Rig, WeaponClass } from '../defs';

type Base = Omit<EnemyDef, 'id' | 'name' | 'rig' | 'brain' | 'band' | 'look' | 'loot'> & { loot?: string };

const DEFAULTS: Record<Brain, Omit<Base, 'loot'>> = {
  melee: { scale: 1, hpMult: 1, dmgMult: 1, speed: 5.2, sight: 20, leash: 40, range: 2, attackEvery: 1.6, poise: 0.2, xpMult: 1 },
  gunner: { scale: 1, hpMult: 0.85, dmgMult: 0.8, speed: 4.5, sight: 32, leash: 45, range: 16, attackEvery: 1.6, poise: 0.15, xpMult: 1 },
  thrower: { scale: 1, hpMult: 0.9, dmgMult: 1.6, speed: 4.2, sight: 28, leash: 40, range: 18, attackEvery: 3.5, poise: 0.15, xpMult: 1.1 },
  rider: { scale: 1, hpMult: 1.1, dmgMult: 0.9, speed: 12, sight: 40, leash: 90, range: 22, attackEvery: 1.8, poise: 0.3, xpMult: 1.2 },
  beast: { scale: 1, hpMult: 0.8, dmgMult: 0.85, speed: 7.5, sight: 22, leash: 45, range: 1.8, attackEvery: 1.4, poise: 0.1, xpMult: 0.9 },
  snake: { scale: 1, hpMult: 0.6, dmgMult: 1.1, speed: 3, sight: 8, leash: 15, range: 2.2, attackEvery: 1.8, poise: 0.05, xpMult: 0.8 },
  wyrm: { scale: 1, hpMult: 1.2, dmgMult: 1.15, speed: 6, sight: 18, leash: 30, range: 2.6, attackEvery: 2.4, poise: 0.4, xpMult: 1.15 },
  flyer: { scale: 1, hpMult: 0.6, dmgMult: 0.7, speed: 9, sight: 30, leash: 60, range: 2, attackEvery: 2.2, poise: 0.05, xpMult: 0.7 },
  crawler: { scale: 1, hpMult: 0.9, dmgMult: 0.95, speed: 6, sight: 16, leash: 30, range: 1.8, attackEvery: 1.5, poise: 0.2, xpMult: 0.95 },
  boss: { scale: 1.2, hpMult: 40, dmgMult: 1.8, speed: 5, sight: 45, leash: 80, range: 3, attackEvery: 1.5, poise: 0.85, xpMult: 10 },
};

const FAMILY: Record<Rig, string> = {
  humanoid: 'outlaw',
  quadruped: 'beast',
  serpent: 'wyrm',
  flyer: 'flyer',
  crawler: 'crawler',
};

/**
 * How much health a band's roster carries over the level baseline, so a fight
 * with a common lasts a few seconds with the kit a player really has by then
 * (data/kit.ts; measured in data/balance.test.ts). The steps follow the
 * upgrades: little to buy in 7-9 and late in the game, a lot in 10-12.
 */
const BAND_HP: Record<LevelBand, number> = { '1-3': 1.25, '4-6': 1.3, '7-9': 1.45, '10-12': 1, '13-15': 1.35, '16-18': 1.2, '20': 1 };

function common(
  id: string,
  name: string,
  rig: Rig,
  brain: Brain,
  band: LevelBand,
  o: Partial<Base> & { weapon?: WeaponClass; title?: string } = {},
): EnemyDef {
  const fam = brain === 'snake' ? 'snake' : FAMILY[rig];
  const d: EnemyDef = { ...DEFAULTS[brain], id, name, rig, brain, band, look: id, loot: `${fam}_${band}`, ...o };
  d.hpMult = Math.round(d.hpMult * BAND_HP[band] * 100) / 100;
  return d;
}

/**
 * Rare variant: tougher (5x health: a fight of a quarter minute, not a common
 * that takes a few more hits), meaner, bigger, better paid. Replaces its
 * common at `rareChance`.
 */
function rare(id: string, name: string, of: EnemyDef, o: Partial<EnemyDef> = {}): EnemyDef {
  return {
    ...of,
    id,
    name,
    look: of.look,
    scale: Math.round(of.scale * 1.12 * 100) / 100,
    hpMult: Math.round(of.hpMult * 5 * 100) / 100,
    dmgMult: Math.round(of.dmgMult * 1.25 * 100) / 100,
    xpMult: Math.round(of.xpMult * 3 * 100) / 100,
    poise: Math.min(0.9, of.poise + 0.15),
    sight: of.sight * 1.2,
    loot: `rare_${of.band}`,
    rareOf: of.id,
    rareChance: 0.06,
    ...o,
  };
}

/**
 * Elite: a named one-off, `tough` x its base's HP (5: a fight of 12-25 s with
 * the kit of its level), 1.5x damage, 4x XP, spawned 2 levels over its band.
 */
function elite(id: string, name: string, base: EnemyDef, o: Partial<EnemyDef> = {}, tough = 5): EnemyDef {
  return {
    ...base,
    id,
    name,
    look: base.look,
    scale: Math.round(base.scale * 1.2 * 100) / 100,
    hpMult: Math.round(base.hpMult * tough * 100) / 100,
    dmgMult: Math.round(base.dmgMult * 1.5 * 100) / 100,
    xpMult: Math.round(base.xpMult * 4 * 100) / 100,
    poise: Math.min(0.9, base.poise + 0.3),
    sight: base.sight * 1.25,
    leash: base.leash * 1.5,
    loot: `elite_${base.band}`,
    elite: true,
    rareOf: undefined,
    rareChance: undefined,
    ...o,
  };
}

function boss(
  id: string,
  name: string,
  rig: Rig,
  band: LevelBand,
  o: Partial<Base> & { weapon?: WeaponClass; title?: string },
): EnemyDef {
  return { ...DEFAULTS.boss, id, name, rig, brain: 'boss', band, look: id, loot: id, boss: true, ...o };
}

// ------------------------------------------------------------ 1-3 Stage Road / Telegraph Hill
const coyote = common('coyote', 'Coyote', 'quadruped', 'beast', '1-3', { scale: 0.9 });
const rattler = common('rattler', 'Rattlesnake', 'serpent', 'snake', '1-3');
const rustler = common('rustler', 'Rustler', 'humanoid', 'melee', '1-3', { weapon: 'knife', title: 'Rustler', speed: 5.4, attackEvery: 1.4 });
// (a pistol man does not pick a fight at rifle range: Pruitt's porch is 31 m from the nearest of them)
const rustlerGun = common('rustler_gun', 'Rustler Gunman', 'humanoid', 'gunner', '1-3', { weapon: 'revolvers', title: 'Rustler', range: 14, sight: 24 });

// ------------------------------------------------------------ 4-6 Lazy K / Boot Hill / Needles
const tinCutthroat = common('tin_cutthroat', 'Tin Hand Cutthroat', 'humanoid', 'melee', '4-6', {
  weapon: 'sabre', title: 'Tin Hand', hpMult: 1.15, poise: 0.3, range: 2.4,
});
const tinGunhand = common('tin_gunhand', 'Tin Hand Gunhand', 'humanoid', 'gunner', '4-6', { weapon: 'revolvers', title: 'Tin Hand' });
const vulture = common('vulture', 'Vulture', 'flyer', 'flyer', '4-6', { scale: 1.1 });
const wyrmling = common('wyrmling', 'Wyrmling', 'serpent', 'wyrm', '4-6', { scale: 0.7, hpMult: 1.05, dmgMult: 1.05, xpMult: 1.05 });
const graveRobber = common('grave_robber', 'Grave Robber', 'humanoid', 'melee', '4-6', { weapon: 'pick', title: 'Boot Hill', attackEvery: 1.9, dmgMult: 1.15 });

// ------------------------------------------------------------ 7-9 Mission / Draw / Gulch / Perdition / High Rim
const tinRifleman = common('tin_rifleman', 'Tin Hand Rifleman', 'humanoid', 'gunner', '7-9', {
  weapon: 'lever', title: 'Tin Hand', range: 28, sight: 40, attackEvery: 2, dmgMult: 0.95,
});
const tinDynamiter = common('tin_dynamiter', 'Tin Hand Dynamiter', 'humanoid', 'thrower', '7-9', { weapon: 'dynamite', title: 'Tin Hand' });
const cougar = common('cougar', 'Cougar', 'quadruped', 'beast', '7-9', { scale: 1.15, hpMult: 1, dmgMult: 1.15, speed: 8.5, attackEvery: 1.6, sight: 26, xpMult: 1.05 });
const dustWyrm = common('dust_wyrm', 'Dust Wyrm', 'serpent', 'wyrm', '7-9', { scale: 1.2, hpMult: 1.3, dmgMult: 1.2 });
const scorpion = common('scorpion', 'Giant Scorpion', 'crawler', 'crawler', '7-9', { scale: 1.1 });
const acolyte = common('acolyte', 'Acolyte', 'humanoid', 'melee', '7-9', {
  weapon: 'hatchet', title: "The Deacon's Flock", hpMult: 0.9, speed: 5.8, attackEvery: 1.3,
});

// ------------------------------------------------------------ 10-12 The Sorrow / camps / train / Hanging Houses
const tinBruiser = common('tin_bruiser', 'Tin Hand Bruiser', 'humanoid', 'melee', '10-12', {
  weapon: 'maul', title: 'Tin Hand', scale: 1.15, hpMult: 1.6, dmgMult: 1.2, speed: 4, attackEvery: 2.4, poise: 0.6, range: 2.6, xpMult: 1.3,
});
const tinRider = common('tin_rider', 'Tin Hand Rider', 'humanoid', 'rider', '10-12', { weapon: 'lever', title: 'Tin Hand' });
const tinShotgunner = common('tin_shotgunner', 'Tin Hand Shotgunner', 'humanoid', 'gunner', '10-12', {
  weapon: 'coachgun', title: 'Train Guard', range: 8, attackEvery: 2.2, dmgMult: 1.25, hpMult: 1, speed: 4.8,
});
const canyonWyrm = common('canyon_wyrm', 'Canyon Wyrm', 'serpent', 'wyrm', '10-12', { scale: 1.6, hpMult: 1.4, dmgMult: 1.25, xpMult: 1.25 });
const tinLookout = common('tin_lookout', 'Tin Hand Lookout', 'humanoid', 'gunner', '10-12', {
  weapon: 'buffalo', title: 'Tin Hand', range: 60, sight: 70, leash: 20, attackEvery: 4, dmgMult: 1.8, speed: 3, hpMult: 0.8,
});

// ------------------------------------------------------------ 13-15 Consolidated / The Hollow
const claimJumper = common('claim_jumper', 'Claim Jumper', 'humanoid', 'melee', '13-15', { weapon: 'pick', title: 'Claim Jumper', dmgMult: 1.1, attackEvery: 1.8 });
const caveBat = common('cave_bat', 'Cave Bat', 'flyer', 'flyer', '13-15', { scale: 0.6, hpMult: 0.4, dmgMult: 0.5, xpMult: 0.45, attackEvery: 1.6, speed: 10 });
const lodeCrawler = common('lode_crawler', 'Lode Crawler', 'crawler', 'crawler', '13-15', { scale: 1.2, hpMult: 1.2, poise: 0.4, xpMult: 1.1 });
const tunnelWyrm = common('tunnel_wyrm', 'Tunnel Wyrm', 'serpent', 'wyrm', '13-15', { scale: 1.3 });
const blastSapper = common('blast_sapper', 'Blast Sapper', 'humanoid', 'thrower', '13-15', { weapon: 'dynamite', title: 'Tin Hand' });

// ------------------------------------------------------------ 16-18 Underhalt / Deep Workings / Mother Lode
const tinplateGuard = common('tinplate_guard', 'Tinplate Guard', 'humanoid', 'melee', '16-18', {
  weapon: 'maul', title: "Crowe's Own", scale: 1.2, hpMult: 1.7, dmgMult: 1.2, speed: 4.2, attackEvery: 2.3, poise: 0.7, range: 2.6, xpMult: 1.35,
});
const tinplateMarksman = common('tinplate_marksman', 'Tinplate Marksman', 'humanoid', 'gunner', '16-18', {
  weapon: 'buffalo', title: "Crowe's Own", range: 45, sight: 55, leash: 30, attackEvery: 3.5, dmgMult: 1.7, hpMult: 0.9,
});
const silverbackWyrm = common('silverback_wyrm', 'Silverback Wyrm', 'serpent', 'wyrm', '16-18', {
  scale: 2.2, hpMult: 1.6, dmgMult: 1.4, xpMult: 2, range: 3.5, poise: 0.7,
});
const deepCrawler = common('deep_crawler', 'Deep Crawler', 'crawler', 'crawler', '16-18', { scale: 1.3, hpMult: 1.1 });

const COMMONS: EnemyDef[] = [
  coyote, rattler, rustler, rustlerGun,
  tinCutthroat, tinGunhand, vulture, wyrmling, graveRobber,
  tinRifleman, tinDynamiter, cougar, dustWyrm, scorpion, acolyte,
  tinBruiser, tinRider, tinShotgunner, canyonWyrm, tinLookout,
  claimJumper, caveBat, lodeCrawler, tunnelWyrm, blastSapper,
  tinplateGuard, tinplateMarksman, silverbackWyrm, deepCrawler,
];

const RARES: EnemyDef[] = [
  // named in DESIGN.md
  rare('ghost_coyote', 'Ghost Coyote', coyote),
  rare('diamondback_king', 'Diamondback King', rattler),
  rare('rustler_foreman', 'Rustler Foreman', rustler),
  rare('tin_sergeant', 'Tin Hand Sergeant', tinCutthroat),
  rare('tin_deadeye', 'Tin Hand Deadeye', tinGunhand),
  rare('bone_picker', 'Bone Picker', vulture),
  rare('albino_wyrmling', 'Albino Wyrmling', wyrmling),
  rare('tin_sharpshooter', 'Tin Hand Sharpshooter', tinRifleman),
  rare('tin_powderman', 'Tin Hand Powderman', tinDynamiter),
  rare('painted_cougar', 'Painted Cougar', cougar),
  rare('red_wyrm', 'Red Wyrm', dustWyrm),
  rare('emperor_scorpion', 'Emperor Scorpion', scorpion),
  rare('ironmonger', 'Ironmonger', tinBruiser),
  rare('roughrider_captain', 'Roughrider Captain', tinRider),
  rare('river_wyrm', 'River Wyrm', canyonWyrm),
  rare('claim_boss', 'Claim Boss', claimJumper),
  rare('ghost_bat', 'Ghost Bat', caveBat),
  rare('gilded_crawler', 'Gilded Crawler', lodeCrawler),
  rare('tinplate_captain', 'Tinplate Captain', tinplateGuard),
  rare('mirror_wyrm', 'Mirror Wyrm', silverbackWyrm),
  rare('queensguard_crawler', 'Queensguard Crawler', deepCrawler),
  // invented so every common has a rare (DESIGN rule)
  rare('rustler_pistolero', 'Rustler Pistolero', rustlerGun),
  rare('body_snatcher', 'Body Snatcher', graveRobber),
  rare('bell_ringer', 'Bell Ringer', acolyte),
  rare('tin_breacher', 'Tin Hand Breacher', tinShotgunner),
  rare('tin_eagle_eye', 'Tin Hand Eagle-Eye', tinLookout),
  rare('blind_wyrm', 'Blind Wyrm', tunnelWyrm),
  rare('master_sapper', 'Master Sapper', blastSapper),
  rare('tinplate_sniper', 'Tinplate Sniper', tinplateMarksman),
];

const ELITES: EnemyDef[] = [
  // 1-3
  elite('elite_old_scratch', 'Old Scratch', coyote, { title: 'Pack Alpha' }),
  elite('elite_grandfather_rattler', 'Grandfather Rattler', rattler, { title: 'Elite', sight: 12 }, 6.5),
  // 4-6 (bounties)
  elite('elite_dandy_jim', 'Dandy Jim Pettibone', { ...tinGunhand, look: 'dandy_jim' }, { title: 'Wanted', speed: 5 }),
  elite('elite_coyote_kate', 'Coyote Kate', { ...rustler, band: '4-6' }, { title: 'Wanted' }),
  elite('elite_three_finger_hale', 'Three-Finger Hale', tinGunhand, { title: 'Wanted' }, 5.5),
  // 7-9
  elite('elite_one_eyed_ezra', 'One-Eyed Ezra', tinRifleman, { title: 'Wanted', range: 36 }),
  elite('elite_whitlock_cain', 'Cain Whitlock', { ...rustlerGun, band: '7-9' }, {
    title: 'Wanted: Whitlock Twins', weapon: 'coachgun', range: 9, attackEvery: 2.2,
  }),
  elite('elite_whitlock_abel', 'Abel Whitlock', { ...rustler, band: '7-9' }, { title: 'Wanted: Whitlock Twins', weapon: 'hatchet' }),
  // 10-12
  // (a boss's fight in all but the name: two or three minutes with his six about him)
  elite('elite_lariat_lou', 'Lariat Lou', tinRider, { title: 'Wanted' }, 13),
  elite('elite_tin_marshal', 'The Tin Marshal', tinBruiser, { title: 'Tin Hand', weapon: 'sabre', speed: 4.8, attackEvery: 1.9 }),
  // 13-15
  elite('elite_sawbones_mccready', 'Sawbones McCready', claimJumper, { title: 'Wanted', weapon: 'knife', attackEvery: 1.2 }, 6),
  elite('elite_mule_kick_malone', 'Mule-Kick Malone', blastSapper, { title: 'Powder Boss' }, 6),
  // 16-18
  elite('elite_iron_voss', 'Iron Sergeant Voss', tinplateGuard, { title: "Crowe's Own" }),
  elite('elite_widowmaker', 'The Widowmaker', silverbackWyrm, { title: 'Elite' }, 4),
];

const BOSSES: EnemyDef[] = [
  boss('boss_deacon', 'The Deacon', 'humanoid', '7-9', {
    // he lets you come up the aisle: the fight starts in the nave, not at the top of the stair
    // (a moving drifter of his level, guns out, outlasts him on bitters: he was a wall at x1.15.
    // A person takes about 14 a second off him: 63 s in the nave, 16 on the way down the well, 33 in the Cistern)
    title: 'Silas Mourn', weapon: 'revolvers', hpMult: 11, dmgMult: 0.85, range: 18, attackEvery: 1.1, speed: 5, xpMult: 9, sight: 15,
  }),
  boss('boss_bess', 'Boiler Bess Maddox', 'humanoid', '10-12', {
    // fought on a deck three metres wide that a drifter cannot back away down: she hits as a
    // big hand, not a boss, and less often, so a moving drifter outlasts her on bitters
    title: 'Wanted', weapon: 'maul', scale: 1.3, hpMult: 25, dmgMult: 0.8, range: 3, attackEvery: 2.2, speed: 4.5, xpMult: 10,
  }),
  boss('boss_ma_hobb', 'Black-Powder Ma Hobb', 'humanoid', '10-12', {
    // she does not get out of her chair for anyone who is not on her wharf
    title: 'Wanted', weapon: 'dynamite', hpMult: 24, dmgMult: 2, range: 18, attackEvery: 2.6, speed: 4, xpMult: 10, sight: 19,
  }),
  boss('boss_crowe', 'Tinplate Crowe', 'humanoid', '16-18', {
    title: 'Boss of the Tin Hand', weapon: 'maul', scale: 1.5, hpMult: 25, dmgMult: 1.7, range: 3, attackEvery: 1.7, speed: 4.6, poise: 0.95, xpMult: 12,
  }),
  boss('boss_silver_queen', 'The Silver Queen', 'serpent', '20', {
    // she is fought from the roofs of a moving train, with guns, and in the tunnel as well as out of it
    title: 'Mother of Wyrms', scale: 8, hpMult: 72, dmgMult: 2.2, range: 30, attackEvery: 3, speed: 14, sight: 200, leash: 1000, poise: 1, xpMult: 15,
  }),
  boss('boss_old_thunder', 'Old Thunder', 'serpent', '20', {
    title: 'Elder Wyrm', scale: 4.5, hpMult: 72, dmgMult: 2.3, range: 8, attackEvery: 2.6, speed: 9, sight: 60, leash: 120, poise: 1, xpMult: 12,
  }),
  boss('boss_hanged_judge', 'The Hanged Judge', 'humanoid', '20', {
    title: 'Wanted: Dead', weapon: 'revolvers', hpMult: 30, dmgMult: 1.9, range: 20, attackEvery: 1.2, xpMult: 12,
  }),
  boss('boss_gentleman_ash', 'Gentleman Ash', 'humanoid', '20', {
    title: "The Tin Hand's Last Gun", weapon: 'revolvers', hpMult: 30, dmgMult: 2, range: 20, attackEvery: 1, speed: 5.5, xpMult: 12,
  }),
];

export const ENEMIES: EnemyDef[] = [...COMMONS, ...RARES, ...ELITES, ...BOSSES];

/** Fixed levels of bosses (others roll inside their band; see rules/enemy-level.ts). */
export const BOSS_LEVELS: Readonly<Record<string, number>> = {
  boss_deacon: 8,
  boss_bess: 11,
  boss_ma_hobb: 12,
  boss_crowe: 18,
  boss_silver_queen: 18, // the end of the main quest, met at 17 or 18
  boss_old_thunder: 20,
  boss_hanged_judge: 20,
  boss_gentleman_ash: 20,
};

/** Fixed levels of elites that are met in a story beat rather than on a roam. */
export const ELITE_LEVELS: Readonly<Record<string, number>> = {
  elite_dandy_jim: 5, // mq04 Sundown on Main Street
};

/** The region each elite haunts (one per region). */
export const ELITE_HOME: Readonly<Record<string, string>> = {
  elite_old_scratch: 'stage_road',
  elite_grandfather_rattler: 'telegraph_hill',
  elite_dandy_jim: 'brasscap',
  elite_coyote_kate: 'boot_hill',
  elite_three_finger_hale: 'needles',
  elite_one_eyed_ezra: 'draw',
  elite_whitlock_cain: 'gulch',
  elite_whitlock_abel: 'gulch',
  elite_lariat_lou: 'sorrow',
  elite_tin_marshal: 'hanging_houses',
  elite_sawbones_mccready: 'hollow',
  elite_mule_kick_malone: 'consolidated',
  elite_iron_voss: 'underhalt',
  elite_widowmaker: 'deep_workings',
};

export const ENEMY_BY_ID: ReadonlyMap<string, EnemyDef> = new Map(ENEMIES.map((e) => [e.id, e]));

export function getEnemy(id: string): EnemyDef | undefined {
  return ENEMY_BY_ID.get(id);
}

/** Rare variants of a common enemy. */
export function raresOf(commonId: string): EnemyDef[] {
  return ENEMIES.filter((e) => e.rareOf === commonId);
}
