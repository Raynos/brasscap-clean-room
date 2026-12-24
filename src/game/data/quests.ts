// Every quest in the zone: the main story (mq01-mq13), side work across all
// three worlds, the bounty board and the activity intros. The engine is
// src/game/quests/questlog.ts; docs/DESIGN.md is the source for the story.
//
// Conventions the world relies on:
// - `progress` lines are split into beats by speaker: each NPC says the
//   beats they speak in (giver, turn-in, or the target of a talk objective).
// - Script keys `give:`, `take:`, `flag:` and `accept:` are acted on by the
//   engine; every other key is for the world (see the report / README of
//   the quest engine for the list).
// - A 'collect' objective with `where` on an item no loot table drops is a
//   world pickup placed at that POI while the objective is current.

import type { DialogLine, ObjectiveDef, QuestDef } from '../defs';
import { questXp } from '../rules/leveling';
import { getEnemy } from './enemies';
import { FIRST_REVOLVER } from './weapons';
import { scriptLine } from '../../story/script';

/** Quest items the content needs that items.ts does not have yet (none right now). */
export const MISSING_ITEMS: readonly { id: string; name: string; desc: string }[] = [];

// ------------------------------------------------------------------ helpers

type Line = [who: string, text: string];
const d = (...lines: Line[]): DialogLine[] => lines.map(([who, text]) => ({ who, text }));
/** Lines of the spoken script (src/story/script.ts), by number: the voice maker reads the same ones. */
const say = (...ids: string[]): DialogLine[] => ids.map((id) => ({ who: scriptLine(id).who, text: scriptLine(id).text, id }));
/** A story scene as an objective: the director plays it, and its outcome is what completes this. */
const scene = (id: string, text: string, where?: string): ObjectiveDef => event('script', `scene:${id}`, text, where ? { where } : {});

type Where = { region?: string; where?: string };
const kill = (enemy: string | string[], count: number, text: string, o: Where = {}): ObjectiveDef => ({ type: 'kill', enemy, count, text, ...o });
const collect = (item: string, count: number, text: string, where?: string): ObjectiveDef =>
  where ? { type: 'collect', item, count, text, where } : { type: 'collect', item, count, text };
const talk = (npc: string, text: string): ObjectiveDef => ({ type: 'talk', npc, text });
const reach = (poi: string, text: string, radius?: number): ObjectiveDef =>
  radius ? { type: 'reach', poi, text, radius } : { type: 'reach', poi, text };
const interact = (id: string, text: string, where?: string): ObjectiveDef =>
  where ? { type: 'interact', id, text, where } : { type: 'interact', id, text };
const event = (name: string, key: string | undefined, text: string, o: { count?: number; where?: string } = {}): ObjectiveDef => ({
  type: 'event',
  event: name,
  text,
  ...(key !== undefined ? { key } : {}),
  ...o,
});
const items = (...list: [string, number][]) => list.map(([id, count]) => ({ id, count }));

/** XP kickers as a fraction of the quest level's bar. */
const SIDE = 0.15;
const BOUNTY = 0.1;
const ACTIVITY = 0.05;
/** The hunts after the Queen: the climb from her level to the cap. */
const HUNT = 0.29;
const xp = (level: number, f: number) => questXp(level, f);

/**
 * What each step of the main quest pays, as a fraction of its level's bar:
 * enough that a player who does about half the side work open along the way
 * stands at the next step's level, and one who does all of it is not far over
 * (data/pacing.test.ts). A step whose own fighting already pays a level (the
 * Hanging Houses, the train) pays little; one before a two-level climb (mq02,
 * mq06, mq10) or the four up to the Queen (mq12) pays more than a bar.
 */
const STORY: Readonly<Record<string, number>> = {
  mq01: 1,
  mq02: 1.67,
  mq03: 0.5,
  mq04: 0.3,
  mq05: 0.25,
  mq06: 1.5,
  mq07: 0.25,
  mq08: 0.46,
  mq09: 0.1,
  mq10: 1.27,
  mq11: 0.38,
  mq12: 0.34,
  mq13: 1.2,
};
const story = (id: string, level: number) => questXp(level, STORY[id]!);

// Enemy groups (commons with their rares).
const COYOTES = ['coyote', 'ghost_coyote'];
const RATTLERS = ['rattler', 'diamondback_king'];
const RUSTLERS = ['rustler', 'rustler_gun', 'rustler_foreman', 'rustler_pistolero'];
const TIN_46 = ['tin_cutthroat', 'tin_gunhand', 'tin_sergeant', 'tin_deadeye'];
const VULTURES = ['vulture', 'bone_picker'];
const WYRMLINGS = ['wyrmling', 'albino_wyrmling'];
const ROBBERS = ['grave_robber', 'body_snatcher'];
const TIN_79 = ['tin_rifleman', 'tin_sharpshooter', 'tin_dynamiter', 'tin_powderman'];
const DYNAMITERS = ['tin_dynamiter', 'tin_powderman'];
const COUGARS = ['cougar', 'painted_cougar'];
const DUST_WYRMS = ['dust_wyrm', 'red_wyrm'];
const SCORPIONS = ['scorpion', 'emperor_scorpion'];
const FLOCK = ['acolyte', 'bell_ringer'];
const RIDERS = ['tin_rider', 'roughrider_captain'];
const GUARDS = ['tin_shotgunner', 'tin_breacher'];
const HOUSE_GANG = ['tin_lookout', 'tin_eagle_eye', 'tin_bruiser', 'ironmonger'];
const BRUISERS = ['tin_bruiser', 'ironmonger'];
const LOOKOUTS = ['tin_lookout', 'tin_eagle_eye'];
const CANYON_WYRMS = ['canyon_wyrm', 'river_wyrm'];
const DRIFT = ['cave_bat', 'ghost_bat', 'claim_jumper', 'claim_boss'];
const BATS = ['cave_bat', 'ghost_bat'];
const JUMPERS = ['claim_jumper', 'claim_boss'];
const SAPPERS = ['blast_sapper', 'master_sapper'];
const GALLERY = ['lode_crawler', 'gilded_crawler', 'tunnel_wyrm', 'blind_wyrm'];
const CROWES_OWN = ['tinplate_guard', 'tinplate_captain', 'tinplate_marksman', 'tinplate_sniper'];
const DEEP = ['silverback_wyrm', 'mirror_wyrm', 'deep_crawler', 'queensguard_crawler'];
const DEEP_CRAWLERS = ['deep_crawler', 'queensguard_crawler'];
const TINPLATE_MELEE = ['tinplate_guard', 'tinplate_captain'];

// ------------------------------------------------------------------ main quest

const MAIN_QUESTS: QuestDef[] = [
  {
    id: 'mq01',
    name: 'End of the Line',
    kind: 'main',
    level: 1,
    requires: [],
    giver: 'auto',
    turnIn: 'larkin',
    summary: 'Sam is on the mine train, in chains, and you are on its roof. Get to the engine.',
    offer: d(['player', 'Eight cars. Sam is on the first one.']),
    progress: [
      // (1.10 and 1.11 are said on the bank, in the scene before)
      ...say('1.12', '1.13', '1.14', '1.15'),
      ...say('1.20', '1.21', '1.22', '1.23', '1.24', '1.25'),
    ],
    complete: say('1.40', '1.41', '1.42', '1.43', '1.44', '1.45', '1.46'),
    objectives: [
      event('script', 'opening:hand', 'Reach Sam on the engine'),
      talk('sato', 'Talk to Kenji Sato'),
      event('ride:ended', 'long_drop', 'Ride the lift behind the station', { where: 'brasscap_halt' }),
      talk('amos', 'Speak to Deputy Amos Clay'),
      reach('saloon', 'Go up Main Street to the sheriff', 16),
      talk('larkin', 'Tell the sheriff what Sato counted'),
    ],
    // (a dollar a day: the first three jobs pay in dollars you can count, and the rest in goods)
    rewards: { xp: story('mq01', 1), money: 1, items: items(['tonic_small', 3], ['coffee', 2]) },
    onComplete: ['flag:deputized'],
  },
  {
    id: 'mq02',
    name: 'A Dollar a Day',
    kind: 'main',
    level: 2,
    requires: ['mq01'],
    giver: 'fitch',
    // (the sheriff says "across the street" and means along it: his shop is on her own side, past the Mesa House)
    giverAt: 'two doors down from the jail',
    turnIn: 'larkin',
    summary: 'Fitch loaned you a pair of old Navies. Learn them on Hester Pruitt\'s fence, against Amos, for a dollar. Then use them.',
    offer: say('2.01', '2.02', '2.03'),
    // (2.12 to 2.14 are said at the fence: heard.ts)
    progress: say('2.04', '2.10', '2.11'),
    complete: say('2.40', '2.41'),
    objectives: [
      kill(COYOTES, 3, 'Try the Navies on the coyotes north of town', { region: 'stage_road', where: 'north_trailhead' }),
      reach('pruitt_homestead', 'Walk out to the Pruitt farm, west of town', 20),
      talk('pruitt', 'Ask Hester Pruitt for the use of her fence'),
      event('activity:finished', 'act_bottles', 'Shoot bottles with Amos for a dollar', { where: 'pruitt_homestead' }),
      kill(RUSTLERS, 6, 'Rustlers! Keep them off the Pruitt place', { region: 'telegraph_hill', where: 'pruitt_homestead' }),
      scene('rim', 'Walk home by the rim with Amos', 'cliff_lift_top'),
    ],
    // (the week in advance: 2.41)
    rewards: { xp: story('mq02', 2), money: 7, items: items(['tonic_small', 3], ['jerky', 3]) },
    onAccept: [`give:${FIRST_REVOLVER}`, 'npc:amos:amos_fence'],
    onStep: { 5: ['npc:amos:amos_home'] },
    onComplete: ['npc:amos:amos_office'],
  },
  {
    id: 'mq03',
    name: 'The Lazy K',
    kind: 'main',
    level: 4,
    requires: ['mq02'],
    giver: 'larkin',
    turnIn: 'kessler',
    summary: 'The Tin Hand have Walt Kessler penned in his own ranch house. Cross the Longrope past the Needles and break the siege.',
    offer: say('3.01', '3.02', '3.03', '3.04'),
    // (3.10 is Walt's, over the reins: chase.ts)
    progress: say('3.05'),
    complete: say('3.20', '3.21', '3.22', '3.23'),
    objectives: [
      reach('longrope_north', 'Head east past the Needles to the Longrope', 18),
      reach('lazy_k', 'Cross the Longrope to the Lazy K', 30),
      kill(TIN_46, 8, 'Break the Tin Hand siege on the ranch house', { region: 'lazy_k', where: 'lazy_k' }),
      event('script', 'foreman:caught', 'Take the bay and run the foreman down', { where: 'lazy_k' }),
      collect('lazy_k_deed', 1, "Take Kessler's deed out of the foreman's saddlebag", 'lazy_k'),
    ],
    rewards: { xp: story('mq03', 4), money: 9, items: items(['tonic_small', 2]), choice: ['sabre_cavalry', 'lever_brass'] },
    // the bay is thrown to you for the chase; the hand-in only makes her yours
    onStep: { 3: ['flag:has_horse', 'horse:granted'] },
    onComplete: ['flag:has_horse', 'horse:granted'],
  },
  {
    id: 'mq04',
    name: 'Sundown on Main Street',
    kind: 'main',
    level: 5,
    requires: ['mq03'],
    giver: 'larkin',
    turnIn: 'larkin',
    summary: "Dandy Jim Pettibone deals faro on Mags's porch and never loses. Amos wants to watch his hands. Sit in, and lose politely.",
    turned: { step: 2, summary: 'Amos Clay is dead. Dandy Jim shot him over a dollar, and went on dealing.' },
    offer: say('4.01', '4.02', '4.03'),
    // (4.05 is Amos's, as you come up to the porch: story.ts)
    progress: say('4.04'),
    complete: say('4.20', '4.21', '4.22', '4.23', '4.24', '4.25'),
    objectives: [
      talk('mags', 'Ask Big Mags where Dandy Jim is dealing'),
      scene('dollar', 'Sit in at the porch table', 'saloon'),
      event('duel:finished', 'act_duel_dandy_jim', 'Dandy Jim shot Amos dead. Face him', { where: 'saloon' }),
    ],
    rewards: { xp: story('mq04', 5), money: 78, choice: ['rev_peacemaker', 'coach_sawn_off'] },
    onAccept: ['npc:amos:amos_porch'],
    // the poster goes up after the shot, not when the job is taken
    onStep: { 2: ['npc:amos:gone', 'accept:bounty_dandy_jim', 'duel:open:act_duel_dandy_jim'] },
  },
  {
    id: 'mq05',
    name: 'The Brass Bell',
    kind: 'main',
    level: 6,
    requires: ['mq04'],
    giver: 'larkin',
    turnIn: 'larkin',
    summary: 'The mission bell rings once for every soul the Deacon sells. He keeps a book. Bring Ada the book.',
    offer: say('5.01', '5.02', '5.03', '5.04'),
    progress: say('5.05', '5.10', '5.11', '5.12', '5.13'),
    complete: say('5.30', '5.31', '5.32', '5.33', '5.34'),
    objectives: [
      talk('ignacio', 'Find Brother Ignacio on Boot Hill'),
      collect('mission_key', 1, 'Lift the gate key from under the altar stone in the Boot Hill chapel', 'boot_hill'),
      kill(ROBBERS, 6, 'Clear the grave robbers off the path up Mission Butte', { region: 'boot_hill', where: 'boot_hill' }),
      interact('mission_gate', 'Unlock the Mission Gate', 'mission_gate'),
      kill(FLOCK, 8, "Fight through the Deacon's flock", { region: 'mission', where: 'mission' }),
      kill('boss_deacon', 1, 'Silence the Deacon', { where: 'mission' }),
      collect('deacons_ledger', 1, "Take the Deacon's ledger", 'mission'),
      scene('ledger', 'Read the page', 'mission'),
    ],
    rewards: { xp: story('mq05', 6), money: 170, items: items(['dynamite_stick', 6]), choice: ['maul_spike', 'dyn_blasting'] },
    onAccept: ['accept:bounty_deacon'],
    onComplete: ['mission:bell_silenced'],
  },
  {
    id: 'mq06',
    name: 'The Long Drop',
    kind: 'main',
    level: 8,
    requires: ['mq05'],
    giver: 'wicks',
    turnIn: 'jubal',
    summary: 'Everything Crowe buys goes down the Long Drop. Get below the rim, and find Old Jubal in Perdition, who has wired for powder every day for a month.',
    offer: say('6.01', '6.02', '6.03'),
    progress: say('6.04', '6.10', '6.11', '6.20', '6.21'),
    complete: say('6.30', '6.31', '6.32'),
    objectives: [
      reach('cliff_lift_top', 'Take the lift key to the Long Drop winding house', 15),
      event('ride:ended', 'long_drop', 'Ride the cliff lift down to Brasscap Halt', { where: 'cliff_lift_top' }),
      talk('sato', 'Ask the section boss at Brasscap Halt the way to Perdition'),
      reach('perdition', 'Climb the bench trail to Perdition', 30),
      talk('jubal', 'Find Old Jubal among the empty houses'),
      // (three: as many as work the street by the gallows, so the hunt is where the waypoint says it is)
      kill(DUST_WYRMS, 3, 'Hunt the dust wyrms circling Perdition', { where: 'gallows' }),
      collect('wyrm_spoor', 1, 'Pick up fresh wyrm spoor where one broke ground', 'perdition'),
    ],
    rewards: { xp: story('mq06', 8), money: 250, choice: ['buffalo_big_fifty', 'pick_hard_rock'] },
    onAccept: ['give:lift_key', 'flag:lift_long_drop'],
    onComplete: ['take:lift_key'],
  },
  {
    id: 'mq07',
    name: 'Rope and Iron',
    kind: 'main',
    level: 10,
    requires: ['mq06'],
    giver: 'rosa',
    turnIn: 'rosa',
    summary: 'Rosa Vega teaches the lariat: posts, the bluff, then a Tin Hand rider pulled from the saddle at Widow\'s Bend.',
    offer: say('7.01', '7.02', '7.03', '7.04', '7.05'),
    // (7.10 to 7.12 are said as you work: heard.ts)
    progress: [],
    complete: say('7.20', '7.21'),
    objectives: [
      event('script', 'lariat:post', "Throw a loop over Rosa's snubbing posts", { count: 3, where: 'rosa_camp' }),
      event('script', 'lariat:anchor', 'Haul yourself up the bluff on the lariat', { where: 'rosa_camp' }),
      event('script', 'lariat:unhorse', "Rope a Tin Hand rider out of the saddle at Widow's Bend", { where: 'tin_camp_basin' }),
      kill(RIDERS, 5, 'Kill five Tin Hand riders', { region: 'sorrow', where: 'tin_camp_basin' }),
    ],
    rewards: { xp: story('mq07', 10), money: 260, choice: ['hat_vaquero', 'boots_vaquera'] },
    onAccept: ['give:lariat_reata'],
  },
  {
    id: 'mq08',
    name: 'Running the Gauntlet',
    kind: 'main',
    level: 11,
    requires: ['mq07'],
    giver: 'sato',
    turnIn: 'sato',
    summary: 'The same roofs, the same gap, the same tunnel. This time you have a gun, a horse and a rope. Take the engine from Boiler Bess, and Sam out of the cab.',
    offer: say('8.01', '8.02', '8.03'),
    progress: say('8.04', '8.05', '8.06'),
    complete: say('8.20', '8.21', '8.22'),
    objectives: [
      reach('widow', "Wait for the train at the Widow's Needle", 25),
      event('train:boarded', undefined, 'Gallop alongside the train and leap aboard', { where: 'widow' }),
      event('script', 'train:engine', 'Fight car to car to the engine'),
      kill('boss_bess', 1, 'Take the locomotive from Boiler Bess'),
      collect('throttle_key', 1, "Take the throttle key from Bess's belt"),
      event('train:captured', undefined, 'Open the throttle and run the gauntlet past the Tin camps'),
      scene('cord', 'Pull the whistle cord'),
    ],
    rewards: { xp: story('mq08', 11), money: 290, choice: ['lever_tin_repeater', 'coat_tin_cuirass'] },
    onAccept: ['accept:bounty_bess'],
    onComplete: ['flag:train_owned', 'train:player_owned'],
  },
  {
    id: 'mq09',
    name: 'The Hanging Houses',
    kind: 'main',
    level: 12,
    requires: ['mq08'],
    giver: 'rosa',
    turnIn: 'rosa',
    summary: "Ma Hobb holds Crowe's mine engineer in the cliff dwellings of the west wall. Go down from the rim, ladder by ladder, and bring Wen Li out.",
    offer: say('9.01', '9.02', '9.03'),
    progress: say('9.04', '9.05', '9.06'),
    complete: say('9.20', '9.21', '9.22', '9.23'),
    objectives: [
      reach('houses_rim', 'Find the way in at the rim above the Hanging Houses', 18),
      kill(HOUSE_GANG, 8, 'Fight down the cliff dwelling, ladder by ladder', { region: 'hanging_houses', where: 'houses_rim' }),
      reach('houses_river', 'Reach the river landing at the foot of the houses', 20),
      kill('boss_ma_hobb', 1, 'Put down Black-Powder Ma Hobb', { where: 'houses_river' }),
      interact('wen_cage', 'Cut Wen Li loose', 'houses_river'),
    ],
    rewards: { xp: story('mq09', 12), money: 330, choice: ['coat_brocade_vest', 'rev_schofield'] },
    onAccept: ['give:hideout_map', 'accept:bounty_ma_hobb', 'npc:wen:captive'],
    onComplete: ['take:hideout_map', 'npc:wen:candlewick', 'houses:cleared'],
  },
  {
    id: 'mq10',
    name: 'Going Down',
    kind: 'main',
    level: 13,
    requires: ['mq09'],
    giver: 'larkin',
    turnIn: 'wen',
    summary: 'Wen Li has reached Candlewick, the last miners\' camp in the Hollow. Take the Consolidated cage down and bring her spectacles.',
    offer: say('10.01', '10.02', '10.03'),
    progress: say('10.04', '10.20', '10.21', '10.22', '10.23', '10.24'),
    complete: say('10.30', '10.31', '10.32', '10.33', '10.34'),
    objectives: [
      reach('consolidated_head', 'Go to the Consolidated No. 1 Shaft at the edge of town', 15),
      event('ride:ended', 'consolidated_cage', 'Ride the cage down into the dark', { where: 'consolidated_head' }),
      scene('knock', 'Something is knocking on the rail. Knock back', 'consolidated_head'),
      kill(DRIFT, 8, 'Fight through the drift into the Hollow', { region: 'hollow', where: 'hollow' }),
      reach('candlewick', 'Find the lamps of Candlewick', 20),
      talk('agnes', 'Report to Agnes Thorne, shift boss'),
      collect('engineers_spectacles', 1, "Give Wen Li back her spectacles (Ma Hobb had them)"),
    ],
    rewards: { xp: story('mq10', 13), money: 370, choice: ['coat_oilskin', 'boots_hobnail'] },
    onAccept: ['give:lift_token', 'flag:lift_consolidated'],
    onComplete: ['take:lift_token', 'flag:hollow_open'],
  },
  {
    id: 'mq11',
    name: 'Ore and Thunder',
    kind: 'main',
    level: 15,
    requires: ['mq10'],
    giver: 'wen',
    turnIn: 'agnes',
    summary: 'Ride the ore railway to the Pump House, find the stolen valve wheel, restart the pumps and clear the galleries the water gives back.',
    offer: say('11.01', '11.02', '11.03', '11.04'),
    progress: say('11.05', '11.06'),
    complete: say('11.20', '11.21', '11.22', '11.23', '11.24'),
    objectives: [
      event('ride:ended', 'ore_cart', 'Ride the ore railway to the Pump House', { where: 'candlewick' }),
      reach('pump_house', 'Get inside the Pump House', 20),
      kill(SAPPERS, 6, 'Drive the sappers off the pump floor', { region: 'consolidated', where: 'pump_house' }),
      collect('pump_valve', 1, 'Fish the valve wheel out of the Sump', 'sump'),
      interact('main_pump', 'Fit the wheel and restart the main pump', 'pump_house'),
      kill(GALLERY, 8, 'Clear the galleries as the water drops', { region: 'hollow', where: 'sump' }),
      interact('section_crew_tags', 'See what the water left on the ledge', 'sump'),
    ],
    rewards: { xp: story('mq11', 15), money: 450, choice: ['lever_express', 'maul_trestle'] },
    // The wheel starts the drain. Repeat on hand-in for older saves already past the wheel.
    onStep: { 5: ['pumps:running'] },
    onComplete: ['flag:pumps_running', 'pumps:running'],
  },
  {
    id: 'mq12',
    name: 'The Mother Lode',
    kind: 'main',
    level: 16,
    requires: ['mq11'],
    giver: 'wen',
    turnIn: 'sam',
    summary: "Give Sato his eleven tags. Then drive the train to Underhalt, go down to where Crowe is digging, and stop him before he finishes the cut.",
    offer: say('12.01', '12.02', '12.03'),
    progress: say('12.10', '12.11', '12.12', '12.13', '12.14', '12.40', '12.41', '12.42', '12.43', '12.44', '12.45'),
    // (and straight on into 13, which begins by itself: nobody would say its first words otherwise)
    complete: say('12.50', '12.51', '12.52', '13.01', '13.02', '13.03'),
    objectives: [
      talk('sato', 'Put the eleven tags in Sato\'s hand'),
      event('train:boarded', undefined, 'Board your train at Brasscap Halt', { where: 'brasscap_halt' }),
      reach('underhalt', 'Drive her through the south tunnel to Underhalt', 25),
      kill(CROWES_OWN, 8, "Take the Underhalt platforms from Crowe's Own", { region: 'underhalt', where: 'underhalt' }),
      reach('deep_workings', 'Go down shaft by shaft into the Deep Workings', 25),
      kill(DEEP, 6, 'Fight through what is crawling up from below', { region: 'deep_workings', where: 'deep_workings' }),
      reach('mother_lode', 'Reach the cavern walled in raw silver', 25),
      kill('boss_crowe', 1, 'End Tinplate Crowe', { where: 'mother_lode' }),
      collect('crowe_survey', 1, "Take Crowe's survey from the wreck of his armour", 'mother_lode'),
      talk('sam', 'Sam is at the winch'),
      reach('underhalt', 'She is awake. Get everyone up to the platform', 25),
    ],
    rewards: { xp: story('mq12', 16), money: 600, items: items(['pick_silvertooth', 1]), choice: ['rev_engraved', 'coach_howdah'] },
    onAccept: ['accept:bounty_crowe'],
    onStep: { 9: ['npc:sam:sam_winch'], 10: ['npc:sam:sam_platform', 'npc:sato:sato_platform', 'npc:wen:wen_platform'] },
    onComplete: ['queen:wakes', 'happening:hap_wyrm_sign'],
  },
  {
    id: 'mq13',
    name: 'The Silver Queen',
    kind: 'main',
    level: 17,
    requires: ['mq12'],
    giver: 'auto',
    turnIn: 'larkin',
    summary: 'Every seat on the train is full, and the Silver Queen is under the whole of the loop. Take them out over the high trestle, where there is no ground for her to hide in.',
    offer: [],
    // (13.01 to 13.03 end quest 12; 13.04 to 13.06 are said at the points: heard.ts)
    progress: [],
    complete: say('13.60', '13.61'),
    objectives: [
      collect('switch_key', 1, "Bring Crowe's switch key"),
      interact('deep_line_points', 'Throw the points at Underhalt onto the high loop', 'underhalt'),
      event('train:boarded', undefined, 'Get aboard with everybody', { where: 'underhalt' }),
      event('script', 'queen:driven_off', 'Drive her off the cars from the roofs with rifle and dynamite', { count: 2 }),
      kill('boss_silver_queen', 1, 'Finish the Silver Queen on the high trestle'),
      scene('count', 'Take them home to the Halt', 'brasscap_halt'),
    ],
    rewards: { xp: story('mq13', 17), money: 1000, choice: ['coat_silver_serape', 'sabre_lightning'] },
    onAccept: ['queen:hunt'],
    onStep: { 5: ['npc:larkin:larkin_halt', 'npc:sam:sam_halt', 'npc:sato:brasscap_halt', 'npc:wen:candlewick'] },
    onComplete: ['flag:queen_dead', 'npc:larkin:sheriff_office'],
  },
];

// ------------------------------------------------------------------ side quests

const SIDE_QUESTS: QuestDef[] = [
  // ---- mesa tops
  {
    id: 'sq_dead_air',
    name: 'Dead Air',
    kind: 'side',
    level: 3,
    requires: ['mq02'],
    giver: 'wicks',
    turnIn: 'wicks',
    summary: 'The wire to the west went dead at Telegraph Hill. Splice it and run off whoever cut it.',
    offer: say('21.01', '21.02', '21.03'),
    progress: say('21.10'),
    complete: say('21.20', '21.21'),
    objectives: [
      reach('telegraph_hill', 'Climb to the top of Telegraph Hill', 15),
      interact('wire_splice_hill', 'Splice the cut telegraph wire', 'telegraph_hill'),
      kill(RUSTLERS, 5, 'Run off the wire-cutters', { region: 'telegraph_hill', where: 'telegraph_hill' }),
    ],
    rewards: { xp: xp(3, SIDE), money: 15, choice: ['hat_drummer_bowler', 'coat_canvas_duster'] },
  },
  {
    id: 'sq_old_scratch',
    name: 'Old Scratch',
    kind: 'side',
    level: 4,
    requires: ['mq03'],
    giver: 'tobias',
    turnIn: 'tobias',
    summary: 'A coyote the size of a yearling has been running the stage teams. Tobias Reed wants it dead before it kills a horse.',
    offer: say('22.01', '22.02', '22.03'),
    progress: say('22.10'),
    complete: say('22.20', '22.21'),
    objectives: [kill('elite_old_scratch', 1, 'Hunt down Old Scratch on the stage road', { where: 'north_trailhead' })],
    rewards: { xp: xp(4, SIDE), money: 25, items: items(['boots_jinglebob', 1]) },
  },
  {
    id: 'sq_stampede',
    name: 'Stampede!',
    kind: 'side',
    level: 5,
    requires: ['mq04'],
    giver: 'kessler',
    turnIn: 'kessler',
    summary: "Something under the Lazy K range has the herd spooked. Turn the stampede before it goes over the rim, then find what spooked it.",
    offer: say('23.01', '23.02', '23.03', '23.04'),
    progress: say('23.10'),
    complete: say('23.20', '23.21'),
    objectives: [
      event('happening:ended', 'hap_stampede', 'Turn the stampede before it goes over the rim', { where: 'lazy_k' }),
      kill(WYRMLINGS, 5, 'Kill the wyrmlings that spooked the herd', { region: 'lazy_k', where: 'sisters' }),
    ],
    rewards: { xp: xp(5, SIDE), money: 35, choice: ['coat_serape', 'knife_skinner'] },
    onAccept: ['happening:hap_stampede'],
  },
  {
    id: 'sq_unquiet_graves',
    name: 'Unquiet Graves',
    kind: 'side',
    level: 5,
    requires: ['mq04'],
    giver: 'ignacio',
    turnIn: 'ignacio',
    summary: "Grave robbers are digging up Boot Hill for gold teeth and lockets. Brother Ignacio would have the dead left in peace.",
    offer: say('24.01', '24.02'),
    progress: say('24.10'),
    complete: say('24.20', '24.21'),
    objectives: [
      kill(ROBBERS, 6, 'Drive the grave robbers off Boot Hill', { region: 'boot_hill', where: 'boot_hill' }),
      kill(VULTURES, 4, 'Shoot the vultures circling the fresh graves', { region: 'boot_hill', where: 'boot_hill' }),
      interact('boot_hill_ossuary', 'Lay the stolen lockets in the ossuary', 'boot_hill'),
    ],
    rewards: { xp: xp(5, SIDE), money: 30, items: items(['tonic', 3], ['oil_ironhide', 2]) },
  },
  {
    id: 'sq_needles_wire',
    name: 'Something Ate the Wire',
    kind: 'side',
    level: 6,
    requires: ['sq_dead_air', 'mq05'],
    giver: 'wicks',
    turnIn: 'wicks',
    summary: 'The line past the Needles has gone dead again, and this time the poles are chewed. Splice it, then ride the wire back down.',
    offer: say('25.01', '25.02', '25.03'),
    progress: say('25.10'),
    complete: say('25.20', '25.21'),
    objectives: [
      reach('needles', 'Climb up into the Needles', 25),
      kill(VULTURES, 4, 'Clear the vultures off the line', { region: 'needles', where: 'needles' }),
      kill(WYRMLINGS, 4, 'Kill the wyrmlings gnawing the poles', { region: 'needles', where: 'needles' }),
      interact('wire_splice_needles', 'Splice the line at the tallest spire', 'needles'),
      event('ride:ended', 'zipline', 'Ride the telegraph wire down off the Needles', { where: 'needles' }),
    ],
    rewards: { xp: xp(6, SIDE), money: 45, choice: ['hat_riverboat', 'hatchet_woodsman'] },
  },
  {
    id: 'sq_hollis',
    name: 'The Hollis Place',
    kind: 'side',
    level: 9,
    requires: ['mq06'],
    giver: 'pruitt',
    turnIn: 'pruitt',
    summary: "Hester's sister's family on the High Rim has not come down for supplies. The Tin Hand have been seen up there.",
    offer: say('26.01', '26.02', '26.03'),
    progress: say('26.10'),
    complete: say('26.20', '26.21'),
    objectives: [
      reach('hollis_homestead', 'Ride up to the Hollis homestead on the South Mesa', 20),
      kill(TIN_79, 8, 'Clear the Tin Hand off the homestead', { region: 'high_rim', where: 'hollis_homestead' }),
      interact('hollis_cellar_door', 'Let the Hollis family out of the storm cellar', 'hollis_homestead'),
    ],
    rewards: { xp: xp(9, SIDE), money: 60, choice: ['hat_campaign', 'boots_tracker'] },
  },
  {
    id: 'sq_raid',
    name: 'Powder Keg',
    kind: 'side',
    level: 9,
    requires: ['mq06'],
    giver: 'mags',
    turnIn: 'mags',
    summary: "The Tin Hand are coming for Brasscap to pay back the Deacon. Big Mags would like her saloon to be standing afterwards.",
    offer: say('27.01', '27.02', '27.03'),
    progress: say('27.10'),
    complete: say('27.20', '27.21'),
    // the raid only breaks once every raider is down and leaves no one in town (and is only forced while its
    // objective is current, extras/happenings.ts), so the powder men are hunted where their own camps are
    objectives: [
      event('happening:ended', 'hap_raid', 'Hold Main Street until the Tin Hand raid breaks', { where: 'saloon' }),
      kill(DYNAMITERS, 3, 'Hunt down the powder men who fled down Stagecoach Draw', { region: 'draw', where: 'draw_mouth' }),
    ],
    rewards: { xp: xp(9, SIDE), money: 70, items: items(['whiskey_rye', 3]), choice: ['coach_messenger', 'dyn_railroad'] },
    onAccept: ['happening:hap_raid'],
  },
  {
    id: 'sq_old_thunder',
    name: 'Old Thunder',
    kind: 'side',
    level: 19,
    requires: ['mq12', 'mq13'],
    giver: 'jubal',
    turnIn: 'jubal',
    summary: "The oldest wyrm on the mesa has come up on the High Rim. Jubal has been waiting forty years for somebody to kill it.",
    offer: say('28.01', '28.02', '28.03'),
    progress: say('28.10'),
    complete: say('28.20', '28.21', '28.22'),
    objectives: [kill('boss_old_thunder', 1, 'Kill Old Thunder on the High Rim', { where: 'hollis_homestead' })],
    rewards: { xp: xp(19, HUNT), money: 300, items: items(['tonic_great', 3]) },
    // he lies on the rim from the Queen's waking (mq12) until this is handed in (dungeon-spawns.ts RIM_SPAWNS)
    onComplete: ['thunder:slain'],
  },
  // ---- the canyon
  {
    id: 'sq_devils_staircase',
    name: "The Devil's Staircase",
    kind: 'side',
    level: 8,
    requires: ['mq06'],
    giver: 'tobias',
    turnIn: 'tobias',
    summary: "Tin Hand rustlers drove Reed Livery's best string down Stagecoach Draw. Clear the trail, so Tobias can fetch them.",
    offer: say('29.01', '29.02', '29.03'),
    progress: say('29.10'),
    complete: say('29.20', '29.21'),
    objectives: [
      reach('draw_head', "Find the head of the Devil's Staircase", 20),
      kill(COUGARS, 5, 'Kill the cougars stalking the string', { region: 'draw', where: 'draw_head' }),
      kill(TIN_79, 5, 'Shoot the riflemen off the switchbacks', { region: 'draw', where: 'draw_bridge' }),
      reach('draw_mouth', 'Follow the Draw down to the bench', 25),
    ],
    rewards: { xp: xp(8, SIDE), money: 55, choice: ['coat_shell_jacket', 'lever_saddle_carbine'] },
  },
  {
    id: 'sq_first_survey',
    name: 'The First Survey',
    kind: 'side',
    level: 10,
    requires: ['mq07'],
    giver: 'wicks',
    turnIn: 'wicks',
    summary: 'Twenty brass benchmarks were set in the first survey of the mesa, from the High Rim to the deepest drift. Wicks wants to know they are still there.',
    offer: say('30.01', '30.02', '30.03'),
    progress: say('30.10'),
    complete: say('30.20', '30.21'),
    objectives: [collect('brass_cap', 10, 'Find ten brass survey caps anywhere on the mesa')],
    rewards: { xp: xp(10, SIDE), money: 50, items: items(['charm_surveyor_brass', 1]) },
  },
  {
    id: 'sq_wyrm_weather',
    name: 'Wyrm Weather',
    kind: 'side',
    level: 12,
    requires: ['mq09'],
    giver: 'jubal',
    turnIn: 'jubal',
    summary: 'A dust storm is rolling up the Sorrow and the canyon wyrms surface in it. Ride it out on the canyon floor and bring Jubal their teeth.',
    offer: say('31.01', '31.02', '31.03', '31.04'),
    progress: say('31.10'),
    complete: say('31.20', '31.21'),
    objectives: [
      event('happening:ended', 'hap_dust_storm', 'Ride out the dust storm on the canyon floor', { where: 'widow' }),
      kill(CANYON_WYRMS, 5, 'Kill canyon wyrms that surface in the dust', { region: 'sorrow', where: 'widow' }),
      collect('wyrm_tooth', 3, 'Bring Jubal three wyrm teeth'),
    ],
    rewards: { xp: xp(12, SIDE), money: 80, items: items(['charm_wyrm_tooth', 1]) },
    onAccept: ['happening:hap_dust_storm'],
    onComplete: ['take:wyrm_tooth:3'],
  },
  {
    id: 'sq_gate_rock',
    name: 'Gate Rock',
    kind: 'side',
    level: 12,
    requires: ['mq09'],
    giver: 'rosa',
    turnIn: 'rosa',
    summary: "The Tin Hand camp at Gate Rock holds the river ford and the powder that blows the trestles. Break it.",
    offer: say('32.01', '32.02', '32.03'),
    progress: say('32.10'),
    complete: say('32.20', '32.21'),
    objectives: [
      kill(LOOKOUTS, 4, 'Shoot the lookouts off the cliff', { region: 'sorrow', where: 'tin_camp_west' }),
      kill(BRUISERS, 6, 'Break the bruisers holding the ford', { region: 'sorrow', where: 'tin_camp_west' }),
      interact('gate_rock_powder', 'Light the powder store at Gate Rock, then run', 'tin_camp_west'),
    ],
    rewards: { xp: xp(12, SIDE), money: 85, choice: ['maul_double_jack', 'hatchet_penitent'] },
  },
  {
    id: 'sq_hanged_judge',
    name: 'The Hanged Judge',
    kind: 'side',
    level: 19,
    requires: ['mq12', 'mq13'],
    giver: 'ignacio',
    turnIn: 'ignacio',
    summary: "A judge who hanged half of Perdition was hanged himself. Now he stands at the gallows at dusk and calls the living out to draw.",
    offer: say('33.01', '33.02', '33.03'),
    progress: say('33.10'),
    complete: say('33.20', '33.21'),
    objectives: [
      reach('gallows', 'Go to the Perdition gallows at dusk', 15),
      kill('boss_hanged_judge', 1, 'Outdraw the Hanged Judge', { where: 'gallows' }),
    ],
    rewards: { xp: xp(19, HUNT), money: 300, items: items(['whiskey_rye', 3]) },
    onAccept: ['duel:open:act_duel_hanged_judge'],
  },
  // ---- the mines
  {
    id: 'sq_buttercup',
    name: 'Where Buttercup Sings',
    kind: 'side',
    level: 13,
    requires: ['mq10'],
    giver: 'pim',
    turnIn: 'pim',
    summary: "Pim's canary sings to a cave past the Sump, and something in the cave sings back. Pim wants to know what.",
    offer: say('34.01', '34.02', '34.03'),
    progress: say('34.10'),
    complete: say('34.20', '34.21'),
    objectives: [
      reach('sump', 'Go down past the Sump', 20),
      kill(BATS, 8, 'Get through the bat flocks in the singing cave', { region: 'hollow', where: 'sump' }),
      interact('singing_cave', 'Find what is singing back', 'sump'),
    ],
    rewards: { xp: xp(13, SIDE), money: 60, items: items(['charm_canary_feather', 1]) },
  },
  {
    id: 'sq_widowmaker',
    name: 'The Widowmaker',
    kind: 'side',
    level: 18,
    requires: ['mq12', 'mq13'],
    giver: 'wen',
    turnIn: 'wen',
    summary: 'A silverback wyrm the miners call the Widowmaker hunts the Deep Workings. Wen wants it dead before the next shift goes down.',
    offer: say('35.01', '35.02', '35.03'),
    progress: say('35.10'),
    complete: say('35.20', '35.21'),
    objectives: [kill('elite_widowmaker', 1, 'Kill the Widowmaker in the Deep Workings', { where: 'deep_workings' })],
    rewards: { xp: xp(18, HUNT), money: 250, choice: ['lariat_silver_honda', 'boots_gallows'] },
  },
];

// ------------------------------------------------------------------ activity intros

const ACTIVITY_QUESTS: QuestDef[] = [
  {
    id: 'act_gallery_intro',
    name: "Fitch's Gallery",
    kind: 'activity',
    level: 2,
    requires: ['mq02'],
    giver: 'fitch',
    turnIn: 'fitch',
    summary: 'Fitch runs a shooting gallery behind the shop. Shoot a round and see where you stand.',
    offer: say('41.01', '41.02'),
    progress: say('41.10'),
    complete: say('41.20'),
    objectives: [event('activity:finished', 'act_gallery', 'Shoot a full round at the shooting gallery', { where: 'gallery' })],
    rewards: { xp: xp(2, ACTIVITY), money: 10, items: items(['coffee', 2]) },
  },
  {
    id: 'act_horse_race_intro',
    name: 'Round the Rim',
    kind: 'activity',
    level: 5,
    requires: ['mq04'],
    giver: 'june',
    turnIn: 'june',
    summary: 'June Kessler has not lost a race round the rim of the Lazy K since the spring. Beat her time.',
    offer: say('42.01', '42.02'),
    progress: say('42.10'),
    complete: say('42.20', '42.21'),
    objectives: [event('activity:finished', 'act_horse_race', "Beat June's time round the rim of the Lazy K", { where: 'race_start' })],
    rewards: { xp: xp(5, ACTIVITY), money: 25, items: items(['oil_jackrabbit', 2]) },
  },
  {
    id: 'act_handcar_intro',
    name: 'Pump in Rhythm',
    kind: 'activity',
    level: 10,
    requires: ['mq07'],
    giver: 'sato',
    turnIn: 'sato',
    summary: 'Sato keeps a handcar at the halt for inspecting the line. He times every run.',
    offer: say('43.01', '43.02'),
    progress: say('43.10'),
    complete: say('43.20'),
    objectives: [event('activity:finished', 'act_handcar', 'Run the handcar to the east portal and back', { where: 'brasscap_halt' })],
    rewards: { xp: xp(10, ACTIVITY), money: 50, items: items(['coffee_strong', 3]) },
  },
  {
    id: 'act_ore_cart_intro',
    name: 'Faster Than a Fuse',
    kind: 'activity',
    level: 13,
    requires: ['mq10'],
    giver: 'pim',
    turnIn: 'pim',
    summary: 'Pim swears he can beat a burning fuse to the Pump House on the ore carts. Ride the run and beat his time.',
    offer: say('44.01', '44.02'),
    progress: say('44.10'),
    complete: say('44.20'),
    objectives: [event('activity:finished', 'act_ore_cart', 'Ride the ore-cart run through the Hollow', { where: 'candlewick' })],
    rewards: { xp: xp(13, ACTIVITY), money: 60, items: items(['canned_peaches', 3]) },
  },
];

// ------------------------------------------------------------------ bounty board

interface Poster {
  id: string;
  name: string;
  level: number;
  requires: string[];
  target: string | string[];
  where: string;
  money: number;
  poster: string;
  text: string;
  onAccept?: string[];
  /** Paid in kind, where the money has been paid across a desk already. */
  items?: string[];
}

function bounty(p: Poster): QuestDef {
  const targets = Array.isArray(p.target) ? p.target : [p.target];
  return {
    id: p.id,
    name: `Wanted: ${p.name}`,
    kind: 'bounty',
    level: p.level,
    requires: p.requires,
    giver: 'board',
    turnIn: 'auto',
    summary: p.poster,
    offer: d(['board', p.poster]),
    progress: d(['board', p.poster]),
    complete: [],
    objectives: targets.map((t) => kill(t, 1, targets.length > 1 ? `Bring down ${getEnemy(t)?.name ?? t}` : p.text, { where: p.where })),
    rewards: { xp: xp(p.level, BOUNTY), money: p.money, ...(p.items ? { items: p.items.map((id) => ({ id, count: 1 })) } : {}) },
    ...(p.onAccept ? { onAccept: p.onAccept } : {}),
  };
}

const BOUNTIES: QuestDef[] = [
  bounty({
    id: 'bounty_dandy_jim', name: 'Dandy Jim Pettibone', level: 5, requires: ['mq03'], target: 'elite_dandy_jim', where: 'saloon', money: 0, items: ['hat_drummer_bowler'],
    poster: 'WANTED for the murder of Deputy Amos Clay. DANDY JIM PETTIBONE. Pearl buttons, quick hands. $40 by order of the County.',
    text: 'Bring down Dandy Jim Pettibone', onAccept: ['duel:open:act_duel_dandy_jim'],
  }),
  bounty({
    id: 'bounty_three_finger_hale', name: 'Three-Finger Hale', level: 7, requires: ['mq05'], target: 'elite_three_finger_hale', where: 'needles', money: 55,
    poster: 'WANTED: THREE-FINGER HALE, Tin Hand gunhand. Shoots with the left. Last seen in the Needles. $55.',
    text: 'Bring down Three-Finger Hale in the Needles',
  }),
  bounty({
    id: 'bounty_coyote_kate', name: 'Coyote Kate', level: 7, requires: ['mq05'], target: 'elite_coyote_kate', where: 'boot_hill', money: 55,
    poster: 'WANTED: COYOTE KATE, for grave robbing, horse theft and a knife in a Methodist. Works Boot Hill at night. $55.',
    text: 'Bring down Coyote Kate on Boot Hill',
  }),
  bounty({
    id: 'bounty_deacon', name: 'The Deacon', level: 6, requires: ['mq04'], target: 'boss_deacon', where: 'mission', money: 75,
    poster: 'WANTED: SILAS MOURN, called THE DEACON. Last seen at the Mission of the Brass Bell. $75.',
    text: 'Bring down the Deacon at the Mission',
  }),
  bounty({
    id: 'bounty_one_eyed_ezra', name: 'One-Eyed Ezra', level: 10, requires: ['mq07'], target: 'elite_one_eyed_ezra', where: 'draw_bridge', money: 90,
    poster: 'WANTED: ONE-EYED EZRA, Tin Hand rifleman. Has shot four stage drivers in Stagecoach Draw from out of sight. $90.',
    text: 'Bring down One-Eyed Ezra in Stagecoach Draw',
  }),
  bounty({
    id: 'bounty_whitlock_twins', name: 'The Whitlock Twins', level: 10, requires: ['mq07'], target: ['elite_whitlock_cain', 'elite_whitlock_abel'], where: 'gulch_mouth', money: 140,
    poster: 'WANTED: CAIN and ABEL WHITLOCK. Coach gun and hatchet. Hold Rattlesnake Gulch. $140 the pair, nothing for one.',
    text: 'Bring down the Whitlock twins in Rattlesnake Gulch',
  }),
  bounty({
    id: 'bounty_bess', name: 'Boiler Bess Maddox', level: 11, requires: ['mq07'], target: 'boss_bess', where: 'widow', money: 120,
    poster: 'WANTED: BOILER BESS MADDOX, engineer of the stolen Brasscap & Sorrow locomotive. Armed and dangerous. $120.',
    text: 'Bring down Boiler Bess on the train',
  }),
  bounty({
    id: 'bounty_ma_hobb', name: 'Black-Powder Ma Hobb', level: 12, requires: ['mq08'], target: 'boss_ma_hobb', where: 'houses_river', money: 150,
    poster: 'WANTED: BLACK-POWDER MA HOBB, for kidnapping and the dynamiting of the Coach Bridge. Approach downwind. $150.',
    text: 'Bring down Ma Hobb in the Hanging Houses',
  }),
  bounty({
    id: 'bounty_lariat_lou', name: 'Lariat Lou', level: 13, requires: ['mq10'], target: 'elite_lariat_lou', where: 'tin_camp_east', money: 160,
    poster: 'WANTED: LARIAT LOU, Tin Hand rider, for dragging a section hand two miles down the Sorrow. $160.',
    text: 'Bring down Lariat Lou on the Sorrow',
  }),
  bounty({
    id: 'bounty_sawbones_mccready', name: 'Sawbones McCready', level: 16, requires: ['mq12'], target: 'elite_sawbones_mccready', where: 'sump', money: 220,
    poster: 'WANTED: "DOCTOR" McCREADY, called SAWBONES, for operations nobody asked for. Hides in the Hollow. $220.',
    text: 'Bring down Sawbones McCready in the Hollow',
  }),
  bounty({
    id: 'bounty_crowe', name: 'Tinplate Crowe', level: 16, requires: ['mq11'], target: 'boss_crowe', where: 'mother_lode', money: 400,
    poster: 'WANTED: CORNELIUS "TINPLATE" CROWE, boss of the Tin Hand. Theft of a railroad. $400 by order of the Territory.',
    text: 'Bring down Tinplate Crowe in the Mother Lode',
  }),
  bounty({
    id: 'bounty_gentleman_ash', name: 'Gentleman Ash', level: 20, requires: ['mq13'], target: 'boss_gentleman_ash', where: 'saloon', money: 500,
    poster: "WANTED: GENTLEMAN ASH, the Tin Hand's last gun. Has never drawn second. Will meet any challenger on Main Street. $500.",
    text: 'Outdraw Gentleman Ash on Main Street', onAccept: ['duel:open:act_duel_gentleman_ash'],
  }),
];

// ------------------------------------------------------------------ catalogue

export const QUESTS: QuestDef[] = [...MAIN_QUESTS, ...SIDE_QUESTS, ...ACTIVITY_QUESTS, ...BOUNTIES];

export const QUESTS_BY_ID: ReadonlyMap<string, QuestDef> = new Map(QUESTS.map((q) => [q.id, q]));

export function getQuest(id: string): QuestDef | undefined {
  return QUESTS_BY_ID.get(id);
}

/** Every script key a quest fires, in order: taken, step by step, handed in. */
export function questScripts(q: QuestDef): string[] {
  return [...(q.onAccept ?? []), ...Object.values(q.onStep ?? {}).flat(), ...(q.onComplete ?? [])];
}
