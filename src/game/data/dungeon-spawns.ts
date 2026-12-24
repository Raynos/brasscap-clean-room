// Who stands inside the dungeons. Unlike the outdoor camps (spawns.ts) these
// are under rock or on top of a butte, so every point carries its own feet
// height; places come from the dungeon's plan (world/mission.ts and friends).
//
// Yaw: 0 faces south (+z), PI/2 east (+x).
import type { SpawnDef } from '../mobs/mobs';

type P = [x: number, y: number, z: number, yaw: number];

function band(camp: string, def: string, at: P[], extra: Partial<SpawnDef> = {}): SpawnDef[] {
  return at.map(([x, y, z, yaw], i) => ({ id: `${camp}.${i}`, def, x, z, y, yaw, camp, ...extra }));
}

/** Camps on a deck hung over a drop: nobody of theirs steps off it (those called in to them too). */
export const isDeck = (camp: string): boolean => /^hanging_houses\.(deck|landing)/.test(camp);

const ACO = 'acolyte';
/** The flock are gone for good once the bell is silenced. */
const FLOCK = { unlessFlag: 'script:mission:bell_silenced' };

/** The Mission of the Brass Bell: up the Penitents' Stair, room by room, to the Deacon in the nave. */
export const MISSION_SPAWNS: SpawnDef[] = [
  // two on the first flight, where the stair turns south
  ...band('mission.stair_low', ACO, [[114.0, 269.1, 242.6, 2.8], [112.4, 269.9, 246.6, 2.6]], FLOCK),
  // the landing under the south slit
  ...band('mission.south_slit', ACO, [[95.5, 278.91, 258.0, 1.6], [91.9, 281.4, 259.9, 1.5]], FLOCK),
  // the Ossuary: four at their devotions under the candle wheel
  ...band('mission.ossuary', ACO, [[75.6, 291.0, 238.2, -1.6], [72.0, 291.0, 239.2, 1.6], [75.2, 291.0, 244.4, -1.6], [71.4, 291.0, 244.0, 1.2]], FLOCK),
  // the north flight
  ...band('mission.north_flight', ACO, [[80.7, 300.5, 216.0, -1.1], [84.9, 302.4, 214.2, -1.3]], FLOCK),
  // the Cistern: where they sleep
  ...band('mission.cistern', ACO, [[87.6, 325.6, 247.4, 1.2], [96.6, 324.43, 247.2, -1.2], [92.0, 325.6, 249.8, 3.1]], FLOCK),
  // on top: round the cloister brazier, and round the fire in the atrium
  ...band('mission.cloister', ACO, [[95.6, 336.1, 242.6, -1.9], [93.2, 336.1, 245.0, 2.4]], FLOCK),
  ...band('mission.atrium', ACO, [[70.6, 336.1, 228.2, 2.0], [74.0, 336.1, 228.8, -2.2]], FLOCK),
  // the nave: the Deacon before the altar, two of his own in the pews
  ...band('mission.nave', ACO, [[94.0, 336.1, 216.4, -1.57], [94.0, 336.1, 222.0, -1.57]], FLOCK),
  { id: 'mission.deacon', def: 'boss_deacon', x: 96.8, z: 219.2, y: 336.1, yaw: -Math.PI / 2, camp: 'mission.nave', respawn: 0, unlessFlag: 'script:mission:bell_silenced' },
];

// ======================================================================= the mines
// Ids are <region>.<camp>.<i>, the region being the one the spot resolves to
// (rpg/logic.ts RegionMap) so kills count for the quest that sends you there.
// Every spot is open floor in the density field (feet within 0.6 m of it,
// 2.2 m of air), off the dressing's solids, 12 m or more from a cage stop,
// the ore-line ends and the Underhalt platform, and 20 m from Candlewick's
// people; packs on one route are 14 m or more apart along it.
// dungeon-spawns.test.ts holds all of that.

type M = [def: string, x: number, y: number, z: number, yaw: number];

/** Named elites in the mines come back as slowly as the ones outdoors. */
const ELITE_RESPAWN = 900;

/** A mixed pack: commons keep the default respawn, a named elite the slow one. */
function pack(camp: string, members: M[], extra: Partial<SpawnDef> = {}): SpawnDef[] {
  return members.map(([def, x, y, z, yaw], i) => ({
    id: `${camp}.${i}`,
    def,
    x,
    z,
    y,
    yaw,
    camp,
    ...(def.startsWith('elite_') ? { respawn: ELITE_RESPAWN } : {}),
    ...extra,
  }));
}

const JUMPER = 'claim_jumper';
const BAT = 'cave_bat';
const SAPPER = 'blast_sapper';
const CRAWLER = 'lode_crawler';
const TWYRM = 'tunnel_wyrm';
const GUARD = 'tinplate_guard';
const MARKSMAN = 'tinplate_marksman';
const DEEP = 'deep_crawler';
const SILVER = 'silverback_wyrm';

/**
 * North, under Brasscap (13-15). mq10: down the Consolidated cage and along
 * the drift into the Hollow (bats and claim jumpers; Candlewick itself is
 * left in peace). mq11: sappers on the Pump House floor round Mule-Kick
 * Malone, then crawlers and tunnel wyrms all the way down the winze to the
 * Sump, where Sawbones McCready hides.
 */
export const MINE_NORTH_SPAWNS: SpawnDef[] = [
  // ---- the drift, 120 level: cage to the Hollow (about 11, 25 and 42 m along it)
  ...pack('hollow.drift_top', [[JUMPER, 170.82, 120, 96.76, 1.45], [BAT, 172.98, 120, 98.01, 1.57], [JUMPER, 168.77, 120, 95.33, 1.36]]),
  ...pack('hollow.drift_bend', [[BAT, 167.35, 120, 84.35, 0.22], [BAT, 166.36, 120, 86.1, 0.35], [BAT, 168.22, 120, 82.56, 0.13], [BAT, 165.51, 120, 87.91, 0.51]]),
  ...pack('hollow.drift_mouth', [[JUMPER, 163.6, 120, 70.91, 0.22], [BAT, 165.25, 120, 72.79, 0.13], [JUMPER, 166.8, 120, 74.75, 0.02]]),

  // ---- the long gallery, 60 level: claim jumpers squatting the upper workings on the way to the Pump House (sq_company_business)
  ...pack('consolidated.jumpers_west', [[JUMPER, 213.0, 60, 104.2, -1.5], [JUMPER, 215.2, 60, 106.0, -1.7], [JUMPER, 216.6, 60, 104.6, -1.4]]),
  ...pack('consolidated.jumpers_mid', [[JUMPER, 236.2, 60, 99.7, -1.2], [JUMPER, 238.4, 60, 100.0, -1.1], [JUMPER, 238.1, 60, 97.8, -1.0]]),
  ...pack('consolidated.jumpers_east', [[JUMPER, 260.9, 60, 82.7, 2.2], [JUMPER, 262.8, 60, 82.6, 2.1], [JUMPER, 262.9, 60, 80.6, 2.0]]),

  // ---- the Pump House, 60 level: the ore line comes in at the north end
  ...pack('consolidated.pump_west', [[SAPPER, 290, 60, 66, 2.19], [SAPPER, 287.5, 60, 66, 2.12], [SAPPER, 291.5, 60, 64, 2.14]]),
  ...pack('consolidated.pump_floor', [['elite_mule_kick_malone', 306, 60, 65.5, -2.99], [SAPPER, 303.5, 60, 65.5, 3.1], [SAPPER, 306, 60, 68, -3.02]]),
  ...pack('consolidated.pump_east', [[SAPPER, 318, 60, 55.5, -1.82], [SAPPER, 316, 60, 57, -1.97], [SAPPER, 316.5, 60, 53.5, -1.69]]),

  // ---- the winze from the 60 station down to the Sump, facing up it
  ...pack('hollow.winze_upper', [[CRAWLER, 142.06, 36, 106.09, 0.85], [TWYRM, 140.85, 33.37, 102.89, 0.74]]),
  ...pack('hollow.winze_turn', [[TWYRM, 140.29, 28.18, 92.39, 0.06], [CRAWLER, 139.93, 26.88, 89.76, 0.07], [CRAWLER, 140.37, 29.43, 95.05, 0.07]]),
  ...pack('hollow.winze_foot', [[CRAWLER, 135.94, 20, 76.9, 0.23], [TWYRM, 136.98, 18.69, 74.06, 0.15], [CRAWLER, 136.46, 22.19, 80.39, 0.25]]),
  // ---- the Sump: wyrms by the water, the Sawbones at the back
  ...pack('hollow.sump_pool', [[TWYRM, 171, 10.4, 74.5, -1.74], [CRAWLER, 168.5, 10.4, 74.5, -1.77], [TWYRM, 171, 10.4, 72, -1.57]]),
  ...pack('hollow.sawbones', [['elite_sawbones_mccready', 163.5, 10.4, 87, -2.59], [JUMPER, 161, 10.4, 87, -2.82]]),
  // ---- the way to the Singing Cave and the roost in it, under the hanging bats (sq_buttercup)
  ...pack('hollow.singing_way', [[BAT, 137.2, 11.8, 93.4, 2.2], [BAT, 135.4, 11.9, 96.4, 2.3], [BAT, 133.8, 12.1, 95.0, 2.1]]),
  ...pack('hollow.roost', [[BAT, 110.0, 13, 109.4, 1.9], [BAT, 113.6, 13, 109.6, 2.4], [BAT, 112.0, 13, 106.8, 2.0], [BAT, 114.8, 13, 111.0, 2.6]]),
];

/** Tinplate Crowe and his cavern leave once he falls and the Queen wakes (mq12 complete). */
const CROWE_GONE = { respawn: 0, unlessFlag: 'script:queen:wakes' };

/**
 * South, under the High Rim (16-18). mq12: Crowe's Own hold Underhalt
 * (on the cavern floor round the platform, never on the line), Iron Sergeant
 * Voss between the redoubt and the cage; what crawls up from below fills the
 * Deep Workings level by level, the Widowmaker at the bottom; Crowe waits in
 * front of his dais in the Mother Lode with two of his guard.
 */
export const MINE_SOUTH_SPAWNS: SpawnDef[] = [
  // ---- Underhalt, on the floor (20.36)
  ...pack('underhalt.redoubt', [[GUARD, 318.5, 20.36, 460.5, -3.04], [MARKSMAN, 316, 20.36, 460.5, 3.12], [GUARD, 320.5, 20.36, 459, -2.98]]),
  // the redoubt watches the cage; the two ends of the strip watch the line
  ...pack('underhalt.west_end', [[MARKSMAN, 304.5, 20.36, 467, 0.85], [GUARD, 302, 20.97, 467, 0.94], [MARKSMAN, 304.5, 20.36, 464.5, 0.75]]),
  ...pack('underhalt.yard', [[GUARD, 342, 20.36, 459, -0.92], [MARKSMAN, 339.5, 20.36, 459, -0.87], [GUARD, 342, 20.36, 456.5, -0.86]]),
  ...pack('underhalt.voss', [['elite_iron_voss', 330, 20.36, 448, -2.19], [GUARD, 327.5, 20.36, 448, -2.29], [MARKSMAN, 330, 20.36, 445.5, -2.06]]),

  // ---- the Deep Workings, on the way down: 160 level, the winze to 120, 80, 40
  // the track gang's old camp in deep_1: Crowe's guard behind the barricade at the west door, round their fire (sq_lost_crew)
  ...pack('deep_workings.track_camp', [
    [GUARD, 362.8, 160, 435.8, -1.57], [GUARD, 363.6, 160, 433.4, -1.45], [GUARD, 364.2, 160, 437.8, -1.7],
    [MARKSMAN, 366.4, 160, 431.8, -1.3], [GUARD, 366.8, 160, 436.6, -1.6], [GUARD, 368.4, 160, 434.0, -1.5],
  ]),
  // what crawls in up the gulch adit
  ...pack('deep_workings.adit', [[DEEP, 380.3, 160, 416.0, -0.69], [DEEP, 381.9, 160, 415.5, -0.69], [SILVER, 381.4, 160, 413.3, -0.69]]),
  // (no silverback on the first winze: the gallery is 4 m high there and a silverback stands 5.8)
  ...pack('deep_workings.winze_one', [[DEEP, 359.68, 131.4, 467.05, 1.34], [DEEP, 362, 132.58, 468.48, 1.42], [DEEP, 357.51, 130.24, 465.38, 1.26]]),
  ...pack('deep_workings.third', [[DEEP, 366.5, 80, 444, -1.81], [SILVER, 367, 79.25, 441.5, -1.66]]),
  ...pack('deep_workings.widowmaker', [['elite_widowmaker', 355, 40, 439, -0.43], [DEEP, 352.5, 40, 439, -0.22], [DEEP, 355, 40, 436.5, -0.35]]),

  // ---- the Mother Lode: Crowe before the dais, a guard either side
  ...pack('mother_lode.crowe', [['boss_crowe', 399, 6, 422, -1.57], [GUARD, 397, 6, 418.5, -1.6], [GUARD, 397, 6, 425.5, -1.54]], CROWE_GONE),
];

export const MINE_SPAWNS: SpawnDef[] = [...MINE_NORTH_SPAWNS, ...MINE_SOUTH_SPAWNS];

const LOO = 'tin_lookout';
const BRU = 'tin_bruiser';
/** The Tin Hand are out of the Houses once the story has won them, and back with Ma Hobb for a day's run (rpg/daily-logic.ts). */
const GANG = { unlessFlag: 'script:houses:cleared' };

/**
 * The Hanging Houses: the Tin Hand's own, tier by tier (world/houses.ts). The
 * ladder down to each deck comes in at one end; they stand at the other.
 */
export const HOUSES_SPAWNS: SpawnDef[] = [
  // (the ledge lookout watches from the back roof, under the rim: up on the ledge his rifle
  // reached the Mission Gate and Boot Hill, where a level 6 drifter walks)
  ...band('hanging_houses.ledge', LOO, [[97.3, 218.6, 272.1, -1.57]], GANG),
  ...band('hanging_houses.back_roof', LOO, [[101.2, 218.6, 271.6, -1.57]], GANG),
  ...band('hanging_houses.back_roof_b', BRU, [[93.4, 218.6, 272.6, -1.57]], GANG),
  ...band('hanging_houses.front_roof_b', BRU, [[97.8, 215.1, 276.9, 1.57]], GANG),
  ...band('hanging_houses.yard', BRU, [[106.6, 211.6, 277.9, -1.57], [109.9, 211.6, 277.6, -1.57]], GANG),
  ...band('hanging_houses.yard_b', LOO, [[108.4, 211.6, 274.8, -1.57]], GANG),
  ...band('hanging_houses.deck_1', BRU, [[98.0, 199.6, 286.0, 1.57]], GANG),
  ...band('hanging_houses.deck_1b', LOO, [[100.4, 199.6, 287.4, 1.57]], GANG),
  ...band('hanging_houses.deck_2', LOO, [[105.3, 187.6, 286.9, -1.57]], GANG),
  ...band('hanging_houses.deck_2b', BRU, [[103.4, 187.6, 285.6, -1.57]], GANG),
  ...band('hanging_houses.deck_3', BRU, [[98.2, 175.6, 286.6, 1.57]], GANG),
  ...band('hanging_houses.deck_3b', LOO, [[99.4, 175.6, 285.4, 1.57]], GANG),
  // (clear of the ladder's hole: set down over it, he fell through to the deck below)
  ...band('hanging_houses.deck_4', LOO, [[102.9, 163.6, 286.1, -1.57]], GANG),
  ...band('hanging_houses.deck_4b', BRU, [[105.4, 163.6, 283.9, -1.57]], GANG),
  ...band('hanging_houses.deck_5', BRU, [[98.2, 151.6, 284.4, 1.57], [99.6, 151.6, 287.3, 1.57]], GANG),
  ...band('hanging_houses.deck_6', LOO, [[105.3, 139.6, 287.0, -1.57]], GANG),
  ...band('hanging_houses.deck_6b', BRU, [[103.2, 139.6, 284.6, -1.57]], GANG),
  // the Tin Marshal keeps the head of the powder hoist on the lowest deck: the last fight before the Landing
  ...band('hanging_houses.marshal', 'elite_tin_marshal', [[104.0, 139.6, 288.0, -1.57]], { respawn: ELITE_RESPAWN }),
];

/** The Landing: Ma Hobb in her chair, two of her own by the kegs.  */
export const LANDING_SPAWNS: SpawnDef[] = [
  { id: 'hanging_houses.landing.hobb', def: 'boss_ma_hobb', x: 84.6, z: 332.4, y: 18.3, yaw: Math.PI, camp: 'hanging_houses.landing', respawn: 0, unlessFlag: 'script:houses:cleared' },
  ...band('hanging_houses.landing', BRU, [[80.6, 18.3, 334.2, Math.PI]], { unlessFlag: 'script:houses:cleared' }),
  ...band('hanging_houses.landing_b', LOO, [[92.6, 18.3, 338.6, Math.PI]], { unlessFlag: 'script:houses:cleared' }),
];

/**
 * Old Thunder under the meadow at the foot of the High Rim, east of the Hollis
 * place: he comes up once the Queen wakes (mq12) and stays gone once Jubal
 * hears he is dead (sq_old_thunder). It is open and level for 15 m and more
 * round him. (He lay on the shelf under the Sentinels, y 372, and there is no
 * way up to it: reach.test.ts.)
 */
export const RIM_SPAWNS: SpawnDef[] = [
  {
    id: 'high_rim.old_thunder.0',
    def: 'boss_old_thunder',
    x: 350,
    z: 412,
    y: 250.7,
    yaw: -Math.PI / 2,
    camp: 'high_rim.old_thunder',
    respawn: 0,
    ifFlag: 'script:queen:wakes',
    unlessFlag: 'script:thunder:slain',
  },
];

export const DUNGEON_SPAWNS: SpawnDef[] = [...MISSION_SPAWNS, ...HOUSES_SPAWNS, ...LANDING_SPAWNS, ...MINE_SPAWNS, ...RIM_SPAWNS];
