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
      event('script', 'opening:hand', 'Get along the roofs to the engine'),
      talk('sato', 'Sit with the one who pulled you out'),
      event('ride:ended', 'long_drop', 'Ride the lift up, while it is paid for', { where: 'brasscap_halt' }),
      talk('amos', 'Take the coffee'),
      reach('saloon', 'Go up Main Street to the sheriff', 16),
      talk('larkin', 'Tell the sheriff what Sato counted'),
    ],
    rewards: { xp: story('mq01', 1), money: 10, items: items(['tonic_small', 3]) },
    onComplete: ['flag:deputized'],
  },
  {
    id: 'mq02',
    name: 'A Dollar a Day',
    kind: 'main',
    level: 2,
    requires: ['mq01'],
    giver: 'fitch',
    turnIn: 'larkin',
    summary: 'Fitch loaned you a pair of old Navies. Learn them on Hester Pruitt\'s fence, against Amos, for a dollar. Then use them.',
    offer: say('2.01', '2.02', '2.03'),
    progress: say('2.04', '2.10', '2.11', '2.12', '2.13', '2.14'),
    complete: say('2.40', '2.41'),
    objectives: [
      kill(COYOTES, 3, 'Try the Navies on the coyotes north of town', { region: 'stage_road', where: 'north_trailhead' }),
      reach('pruitt_homestead', 'Walk out to the Pruitt place', 20),
      talk('pruitt', 'Ask Hester Pruitt for the use of her fence'),
      event('activity:finished', 'act_bottles', 'Outshoot Amos: the bottles on the fence', { where: 'pruitt_homestead' }),
      kill(RUSTLERS, 6, 'Rustlers! Keep them off the Pruitt place', { region: 'telegraph_hill', where: 'pruitt_homestead' }),
      scene('rim', 'Walk home by the rim with Amos', 'cliff_lift_top'),
    ],
    rewards: { xp: story('mq02', 2), money: 15, items: items(['tonic_small', 2]) },
    onAccept: [`give:${FIRST_REVOLVER}`, 'npc:amos:amos_fence'],
    onStep: { 5: ['npc:amos:amos_rim'] },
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
    progress: say('3.05', '3.10'),
    complete: say('3.20', '3.21', '3.22', '3.23'),
    objectives: [
      reach('longrope_north', 'Head east past the Needles to the Longrope', 18),
      reach('lazy_k', 'Cross the Longrope to the Lazy K', 30),
      kill(TIN_46, 8, 'Break the Tin Hand siege on the ranch house', { region: 'lazy_k', where: 'lazy_k' }),
      event('script', 'foreman:caught', 'Take the bay and run the foreman down', { where: 'lazy_k' }),
      collect('lazy_k_deed', 1, "Take Kessler's deed out of the foreman's saddlebag", 'lazy_k'),
    ],
    rewards: { xp: story('mq03', 4), money: 30, choice: ['sabre_cavalry', 'lever_brass'] },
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
    offer: say('4.01', '4.02', '4.03'),
    progress: say('4.04', '4.05'),
    complete: say('4.20', '4.21', '4.22', '4.23', '4.24', '4.25'),
    objectives: [
      talk('mags', 'Ask Big Mags where Dandy Jim is dealing'),
      scene('dollar', 'Sit in at the porch table', 'saloon'),
      event('duel:finished', 'act_duel_dandy_jim', 'Dandy Jim', { where: 'saloon' }),
    ],
    rewards: { xp: story('mq04', 5), money: 40, choice: ['rev_peacemaker', 'coach_sawn_off'] },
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
      kill(FLOCK, 8, "Fight through the Deacon's flock to the bell tower", { region: 'mission', where: 'mission' }),
      kill('boss_deacon', 1, 'Silence the Deacon in the bell tower', { where: 'mission' }),
      collect('deacons_ledger', 1, "Take the Deacon's ledger", 'mission'),
      scene('ledger', 'Read the page', 'mission'),
    ],
    rewards: { xp: story('mq05', 6), money: 130, items: items(['dynamite_stick', 6]), choice: ['maul_spike', 'dyn_blasting'] },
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
    summary: 'Everything Crowe buys goes down the Long Drop. Get below the rim, and find Old Jubal in Perdition, who knows what the wyrms are running from.',
    offer: d(
      ['wicks', 'The lift key? I, well. Yes. They changed the locks the morning after somebody came up. One key came here, in case of fire. Nobody asked.'],
      ['wicks', "The wire spoke at six. Crowe's own hand, to every camp: COUNT IS SHORT STOP KEEP THEM BELOW. He pays by the word, so he meant it."],
      ['wicks', 'And Old Jubal in Perdition, same as every day for a month: WYRMS RISING STOP SEND POWDER STOP. Here. Mind the winding man.'],
    ),
    progress: d(
      ['wicks', "Down the Long Drop, then up to the bench. Perdition is the town with no one in it. Jubal is the no one."],
      ['sato', 'You again. Dry, this time. The winding man gave me my four dollars back. He was crying. I kept two.'],
      ['sato', 'Perdition is up the bench trail, north side of the river. Walk on the ties, not between. The wyrms listen to the gravel.'],
      ['jubal', "Feel that? No, course you don't, you got boots on. They're circling the town. Get me three, and get me spoor where they come up."],
      ['jubal', 'Spoor is glass. Sand melted where a wyrm broke ground. Fresh is warm. Warm is bad news, but it reads good.'],
    ),
    complete: d(
      ['jubal', 'Warm. Warm as a biscuit. Twenty years I been saying it and nobody listens to a man with no teeth.'],
      ['jubal', "They ain't rising. They're running. Something down below is waking up, and every wyrm in this canyon is getting out of its road."],
      ['jubal', "And Crowe's digging toward it with a train and every soul he could buy. You want to stop him, go see Rosa Vega on the river. You'll need a rope."],
    ),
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
    offer: d(
      ['rosa', "Jubal sent you. He sends me everyone who cannot get onto a moving train. Which is everyone."],
      ['rosa', "This is my father's reata. Sixty feet of rawhide. You will not lose it, or I will rope you and drag you to Sonora."],
      ['rosa', 'You read the preacher\'s book. Was there a Vega in it?'],
      ['player', 'Mateo. Thirty-five dollars.'],
      ['rosa', 'My cousin. He owed it for a mule. So. Posts first, then the bluff, then a man on a horse.'],
    ),
    progress: d(
      ['rosa', 'Throw where it will be, not where it is. The post will not move. It is still good practice for patience.'],
      ['player', 'And the riders?'],
      ['rosa', "Widow's Bend. They patrol in fours and look at the river. Take one from the saddle and the others will forget how to ride."],
    ),
    complete: d(
      ['rosa', 'He came off like a sack of beans. Bueno. My father would have laughed for a week.'],
      ['rosa', 'Keep the reata. Kenji Sato at the halt wants his train back, and now you have a way onto it.'],
    ),
    objectives: [
      event('script', 'lariat:post', "Throw a loop over Rosa's snubbing posts", { count: 3, where: 'rosa_camp' }),
      event('script', 'lariat:anchor', 'Haul yourself up the bluff on the lariat', { where: 'rosa_camp' }),
      event('script', 'lariat:unhorse', "Rope a Tin Hand rider out of the saddle at Widow's Bend", { where: 'tin_camp_basin' }),
      kill(RIDERS, 5, 'Finish the rest of the patrol', { region: 'sorrow', where: 'tin_camp_basin' }),
    ],
    rewards: { xp: story('mq07', 10), money: 90, choice: ['hat_vaquero', 'boots_vaquera'] },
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
    offer: d(
      ['sato', 'Every ninety seconds she comes out of the east tunnel. Every ninety seconds I count the cars and think about my rails.'],
      ['sato', "Boiler Bess Maddox drives. She stokes with a maul and she will hit you with it. Get the throttle key off her and the engine is ours."],
      ['sato', 'Board her at the Widow\'s Needle where the line bends and she slows. Rhythm, not anger. You will want to be angry. Do not.'],
    ),
    progress: d(
      ['sato', "Widow's Needle. Ride parallel, match her speed, then the rope or the jump. Guards ride the roofs with coach guns."],
      ['player', 'And once Bess is down?'],
      ['sato', 'Open the throttle and do not stop for the camps. They will shoot. Trains are bigger than bullets.'],
    ),
    complete: d(
      ['sato', 'I heard it. Long, short, short, long. So that was you, and not the valve.'],
      ['player', 'The cuff was open. There was nobody in it.'],
      ['sato', 'Then somebody moved your friend, and somebody knows where. I will keep her rolling. A train standing still is a building. They can take a building.'],
    ),
    objectives: [
      reach('widow', "Wait for the train at the Widow's Needle", 25),
      event('train:boarded', undefined, 'Gallop alongside the train and leap aboard', { where: 'widow' }),
      event('script', 'train:engine', 'Fight car to car to the engine'),
      kill('boss_bess', 1, 'Take the locomotive from Boiler Bess'),
      collect('throttle_key', 1, "Take the throttle key from Bess's belt"),
      event('train:captured', undefined, 'Open the throttle and run the gauntlet past the Tin camps'),
      scene('cord', 'Pull the whistle cord'),
    ],
    rewards: { xp: story('mq08', 11), money: 120, choice: ['lever_tin_repeater', 'coat_tin_cuirass'] },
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
    offer: d(
      ['rosa', "There was a lunch pail in the coal tender. A name in Chinese, and a mine company number."],
      ['rosa', "Crowe's engineer. Wen Li. Ma Hobb keeps her in the Hanging Houses, in the west wall, where the old people built when the river was higher."],
      ['rosa', 'Mateo hauled powder for Ma one summer, before the mule. He drew this. Do not trust the third ladder.'],
    ),
    progress: d(
      ['rosa', 'In from the rim and down. Lookouts on every ledge. They see the river, not the sky above them.'],
      ['player', 'And Ma Hobb?'],
      ['rosa', 'She has buried three husbands and blown up a fourth. She will not run. Stand where her kegs are not.'],
    ),
    complete: d(
      ['rosa', 'Wen Li walked past me with a rifle on her shoulder and said thank you in three languages. She is going home to the mines.'],
      ['rosa', 'She said to ask you something. "They moved the stoker below, the day somebody tried for the cab. Was that you?"'],
      ['player', 'Yes.'],
      ['rosa', 'She thought so. She said: then he was alive to be moved. Go and see Larkin.'],
    ),
    objectives: [
      reach('houses_rim', 'Find the way in at the rim above the Hanging Houses', 18),
      kill(HOUSE_GANG, 8, 'Fight down the cliff dwelling, ladder by ladder', { region: 'hanging_houses', where: 'houses_rim' }),
      reach('houses_river', 'Reach the river landing at the foot of the houses', 20),
      kill('boss_ma_hobb', 1, 'Put down Black-Powder Ma Hobb', { where: 'houses_river' }),
      interact('wen_cage', 'Cut Wen Li loose', 'houses_river'),
    ],
    rewards: { xp: story('mq09', 12), money: 140, choice: ['coat_brocade_vest', 'rev_schofield'] },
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
    offer: d(
      ['larkin', "A token came up the Consolidated shaft in a lunch pail with a note: TELL THE DRIFTER CANDLEWICK. AGNES."],
      ['larkin', "Wen Li made it home. Home's two hundred feet under my boots, apparently. I never liked to think about it."],
      ['larkin', "No. 1 Shaft, edge of town. Don't look up in the cage. Look down, the miners say, so you see it coming."],
    ),
    progress: d(
      ['larkin', 'The No. 1 Shaft, by the livery. Candlewick is the lamps at the bottom.'],
      ['agnes', "So you're the drifter. You're bigger in Wen's story. Everyone is."],
      ['player', 'Somebody knocked. In the shaft. Long, short, short, long.'],
      ['agnes', "That's the deep crew, asking who's alive. Since spring they knock it that way. Somebody taught them. You knock back, whoever you are. Everybody counts. That's how."],
      ['agnes', "She's at the far lamp, squinting. Ma Hobb took her eyes. Tell me you've got them."],
    ),
    complete: d(
      ['wen', 'Hold still. I can see you. Oh. You look more tired than you sounded.'],
      ['player', "We tossed a coin for it, Sam and me. It came down tails. I said heads."],
      ['wen', 'I am an engineer. I do not have a word for that. I have work. Do you want the work?'],
      ['wen', 'Every shaft I surveyed bends to one point under the south mesa, and he has them all digging there. Your friend too. And the pumps have stopped. If the lower galleries flood, there is no way down at all.'],
    ),
    objectives: [
      reach('consolidated_head', 'Go to the Consolidated No. 1 Shaft at the edge of town', 15),
      event('ride:ended', 'consolidated_cage', 'Ride the cage down into the dark', { where: 'consolidated_head' }),
      scene('knock', 'Something is knocking on the rail. Knock back', 'consolidated_head'),
      kill(DRIFT, 8, 'Fight through the drift into the Hollow', { region: 'hollow', where: 'hollow' }),
      reach('candlewick', 'Find the lamps of Candlewick', 20),
      talk('agnes', 'Report to Agnes Thorne, shift boss'),
      collect('engineers_spectacles', 1, "Give Wen Li back her spectacles (Ma Hobb had them)"),
    ],
    rewards: { xp: story('mq10', 13), money: 200, choice: ['coat_oilskin', 'boots_hobnail'] },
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
    offer: d(
      ['wen', 'The Pump House is east, on the ore line. The sappers took the valve wheel and dropped it somewhere in the Sump, because they are idiots.'],
      ['wen', 'Fit the wheel, open the main. The water will go down a foot an hour. What lives in the lower galleries will come up a foot an hour.'],
      ['player', 'So I ride a cart into a flooding mine full of dynamite men.'],
      ['wen', 'Yes. Agnes says the brakes work. Agnes says a lot of things.'],
    ),
    progress: d(
      ['wen', 'Ore cart to the Pump House. Lean into the curves or you will be part of the curve.'],
      ['agnes', "Pumps running yet? I can hear the water from here. I don't like what it's saying."],
    ),
    complete: d(
      ['agnes', "Hear that? Every pump on the Consolidated, thumping like a drum. First time since spring."],
      ['player', 'Eleven tags. They were on a ledge, laid out in a row.'],
      ['agnes', "The section crew. Crowe stopped these pumps with them still under. He was told. He said water was cheaper than wages. Take them to Kenji Sato. He punched those numbers himself."],
      ['agnes', "Pim's been down behind the water. Came back white as his canary. Says the rock there has scales."],
    ),
    objectives: [
      event('ride:ended', 'ore_cart', 'Ride the ore railway to the Pump House', { where: 'candlewick' }),
      reach('pump_house', 'Get inside the Pump House', 20),
      kill(SAPPERS, 6, 'Drive the sappers off the pump floor', { region: 'consolidated', where: 'pump_house' }),
      collect('pump_valve', 1, 'Fish the valve wheel out of the Sump', 'sump'),
      interact('main_pump', 'Fit the wheel and restart the main pump', 'pump_house'),
      kill(GALLERY, 8, 'Clear the galleries as the water drops', { region: 'hollow', where: 'sump' }),
      interact('section_crew_tags', 'See what the water left on the ledge', 'sump'),
    ],
    rewards: { xp: story('mq11', 15), money: 180, choice: ['lever_express', 'maul_trestle'] },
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
    summary: "Give Sato his eleven tags. Then drive the train to Underhalt, go down shaft by shaft to the silver cavern, end Tinplate Crowe, and bring everybody up.",
    offer: d(
      ['wen', 'With the pumps on, the deep line is dry. It runs from the south tunnel to Underhalt, and from Underhalt down to where Crowe is digging.'],
      ['wen', "He is not mining. He is excavating. The vein is shaped like a body, coiled. It is warm. Rock is not warm."],
      ['wen', 'Take the train. Sato says she is yours. Stop him before he finishes the cut.'],
    ),
    progress: d(
      ['sato', 'Four. Nine. Twelve. Thirteen. Yes. All eleven. I know every number.'],
      ['sato', 'I told them the work was safe. I will drive you to Underhalt. I would like to be asked to do something difficult.'],
      ['wen', 'Underhalt, then the Deep Workings, then the cavern. His own men guard it, the tinplate ones. They will not break.'],
      ['player', 'And Crowe?'],
      ['wen', 'Steam armour. Boilers on his back. Hit the pipes, not the man; the man is mostly pipes now.'],
      ['sam', "You're late."],
      ['player', 'The coin. It came down tails. I said heads.'],
      ['sam', 'I know. I was looking right at it.'],
      ['player', 'Then why did you go?'],
      ['sam', "You'd have been dead in a week, down here. You never could keep time. Forty-nine of us. Help me with the gate."],
    ),
    complete: d(
      ['sam', "That's forty-nine. I counted them on, and I counted them again."],
      ['sato', 'Nobody move your feet.'],
      ['sam', "The whole rock's breathing. She's awake, and she's between us and the road out."],
    ),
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
    rewards: { xp: story('mq12', 16), money: 480, items: items(['pick_silvertooth', 1]), choice: ['rev_engraved', 'coach_howdah'] },
    onAccept: ['accept:bounty_crowe'],
    onStep: { 9: ['npc:sam:sam_winch'], 10: ['npc:sam:sam_platform', 'npc:sato:sato_platform'] },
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
    offer: d(
      ['sato', 'The two rear cars are empty. I walked them myself. She may have those.'],
      ['sato', "Crowe's switch key opens the points here. Throw them and the loop runs over the high trestle. Out in the open. In the light."],
      ['sato', 'Ride the roofs. Rifle, dynamite, whatever you have. I will drive. I have always wanted to drive.'],
    ),
    progress: d(
      ['sato', 'Points first, then aboard. She will come when she hears us.'],
      ['player', 'And if she catches the train?'],
      ['sato', 'Then you will be the first person to see the Silver Queen up close. Do not let that be the last thing you are.'],
      ['sam', 'She comes to iron. Hit the brass on the side you want her. Not the side with people on it.'],
    ),
    complete: d(
      ['larkin', "Heard the whistle from Main Street. Then the trestle. Then nothing, for a long time. Then the whistle again."],
      ['larkin', "A dollar a day. I owe you for a few months, by my count. Stay on, drifter. The mesa could stand a little more law."],
    ),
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
    onStep: { 5: ['npc:larkin:larkin_halt', 'npc:sam:sam_halt', 'npc:sato:brasscap_halt'] },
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
    offer: d(
      ['wicks', 'The west wire went dead at four minutes past six. Dead, not quiet. There is a difference, if you listen as long as I do.'],
      ['wicks', 'Somebody cut it on Telegraph Hill. Rustlers, most like; they hate the wire. It talks about them.'],
      ['wicks', 'Here is a splice. Twist, wrap, solder if you have one. You do not have one. Twist harder.'],
    ),
    progress: d(['wicks', 'Top of Telegraph Hill. The pole with the crows on it. Crows like a dead line. Nothing to startle them.']),
    complete: d(
      ['wicks', 'Dot dash dot. There. It is talking again. Mostly about cattle prices, but it is talking.'],
      ['wicks', 'Do not tell Larkin I cried. It was the solder fumes.'],
    ),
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
    offer: d(
      ['tobias', "There's a coyote on the stage road the size of a yearling. Grey in the muzzle. Smart. Runs the teams till they bolt."],
      ['tobias', 'Folks call him Old Scratch. I call him a problem. A horse with a broken leg is a dead horse, and I am tired of burying them.'],
    ),
    progress: d(['tobias', 'He hunts the trailhead at dusk. Do not let him get behind you. He will try.']),
    complete: d(
      ['tobias', 'That is him. Lord. He was bigger alive.'],
      ['tobias', "Spurs. Jinglebobs. A horse hears you coming and knows it's a friend. Wear them in good health."],
    ),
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
    offer: d(
      ['kessler', "Cattle know weather before the sky does, and they don't like this weather. Ground's humming."],
      ['kessler', "When they go, and they will, ride the lead steer's shoulder and turn them off the rim. Then find what's under my grass."],
      ['player', 'Under?'],
      ['kessler', 'Under. I said what I said.'],
    ),
    progress: d(['kessler', "Lead steer has one horn. Ride on her left. If you go over the rim, I'm keeping the horse."]),
    complete: d(
      ['kessler', 'Wyrms. On my range. Little ones, but little ones grow.'],
      ['kessler', 'June says you sat that horse like you were born on it. June does not say that about anybody, so do not let it go to your head.'],
    ),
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
    offer: d(
      ['ignacio', 'They come at night with picks and lanterns. They take the gold from the teeth and the lockets from the necks.'],
      ['ignacio', 'I cannot stop them. I can only pray, and they are not listening to prayer. Perhaps they will listen to you.'],
    ),
    progress: d(
      ['ignacio', 'The vultures follow them, friend. Where the birds circle, the digging is fresh.'],
    ),
    complete: d(
      ['ignacio', 'I will put the lockets back. I know which grave each one came from. I know all of them.'],
      ['ignacio', 'Take these. Medicine is a kind of prayer that works more often.'],
    ),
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
    offer: d(
      ['wicks', 'The Needles line. Dead again. Not cut. The lineman says the poles are... chewed.'],
      ['wicks', 'He also says the wire is strong enough to ride, top of the Needles down to the flats, on a pulley. He says this every time he is drunk.'],
      ['wicks', "Splice it, please. Then try the wire. I would like to know if he's lying. For the record."],
    ),
    progress: d(['wicks', 'The tallest spire. The vultures will be on the poles. Vultures and something that chews.']),
    complete: d(
      ['wicks', 'You rode the wire? It holds? Then the lineman was telling the truth, which troubles me deeply.'],
      ['wicks', 'Wyrmlings, chewing poles. I shall wire that to the Territory and they shall think I am drunk too.'],
    ),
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
    offer: d(
      ['pruitt', "My sister married a Hollis. Fool thing to do, but she was always the romantic. They're up on the High Rim."],
      ['pruitt', 'They come down for flour every month. They did not come down. Tin Hand riflemen were seen on the south road.'],
      ['pruitt', 'Go up. If it is bad, tell me plain. I do not need it softened.'],
    ),
    progress: d(['pruitt', 'South Mesa, past the trailhead. The house with the blue door. Ruth painted it. Of course she did.']),
    complete: d(
      ['pruitt', "In the cellar. All of them. Ruth had the children singing hymns so they wouldn't hear the shooting."],
      ['pruitt', 'I have nothing to give you that is worth it. Take this anyway, and do not argue with me.'],
    ),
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
    offer: d(
      ['mags', "Deacon's dead and the Tin Hand are sore about it. Word is they're coming up Main Street with powder tonight."],
      ['mags', "This saloon has been burned twice and I rebuilt it twice. I'm too old for a third time and too stubborn to leave."],
      ['mags', 'Stand on my porch. Shoot anything carrying a lit fuse. I will be behind the bar with the scattergun, crying into the receipts.'],
    ),
    progress: d(['mags', "They'll come from the depot end. They always do. The Tin Hand have no imagination."]),
    complete: d(
      ['mags', 'The windows are gone, the piano is gone, the roof is mostly there. That is a win, in this business.'],
      ['mags', 'Drinks on the house. Forever. Do not tell Dandy Jim... oh, right.'],
    ),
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
    offer: d(
      ['jubal', "Old Thunder's up. On the High Rim, in the open, sunning hisself like a lizard on a woodpile."],
      ['jubal', "He took my partner in 'fifty-nine and my mule in 'sixty-two, and I liked the mule better. Forty years I been waiting."],
      ['jubal', "He's too old to be scared of the Queen and too big to hide. Go kill him and bring me back a tooth to look at."],
    ),
    progress: d(['jubal', "When the rim shakes, that ain't you. Keep your powder dry and your feet moving."]),
    complete: d(
      ['jubal', "That's his. Big as my arm. Forty years."],
      ['jubal', "I thought I'd feel better. I feel old. Here, take the money. I was saving it for his funeral, and he don't need one now."],
    ),
    objectives: [kill('boss_old_thunder', 1, 'Kill Old Thunder on the High Rim', { where: 'high_rim' })],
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
    summary: "Tin Hand rustlers drove Reed Livery's best string down Stagecoach Draw. Get them back up, if the cougars have left any.",
    offer: d(
      ['tobias', "They took my string. Six good horses. Drove them down the Devil's Staircase into the Draw."],
      ['tobias', 'Cougars hunt that draw. Riflemen on the switchbacks. And six scared horses who never liked a steep trail.'],
      ['tobias', 'Bring them out the bottom, onto the bench. I will come down for them. I will walk, thank you.'],
    ),
    progress: d(['tobias', "Head of the Draw is out west, past Telegraph Hill. Talk soft to the horses. They're more scared than you are."]),
    complete: d(
      ['tobias', 'All six. Even the grey, and the grey hates everybody.'],
      ['tobias', 'Pick something. No, pick the better one. I insist.'],
    ),
    objectives: [
      reach('draw_head', "Find the head of the Devil's Staircase", 20),
      kill(COUGARS, 5, 'Kill the cougars stalking the string', { region: 'draw', where: 'draw_head' }),
      kill(TIN_79, 5, 'Shoot the riflemen off the switchbacks', { region: 'draw', where: 'draw_bridge' }),
      reach('draw_mouth', 'Bring the horses down the Draw to the bench', 25),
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
    offer: d(
      ['wicks', 'My father carried the chain on the first survey. Twenty brass caps, set in the rock, from the High Rim down into the mines.'],
      ['wicks', 'Crowe has been prying them up. He thinks they mark silver. They mark distance. Distance is more valuable, to me.'],
      ['wicks', "Find ten. That's enough to say the survey stands. Find twenty and I'll put your name on the map."],
    ),
    progress: d(['wicks', 'High places and deep ones. My father did not set them anywhere easy. He was not an easy man.']),
    complete: d(
      ['wicks', 'Ten. Ten! The survey stands.'],
      ['wicks', 'This was his. A surveyor\'s brass, for the plumb line. It always pointed true. I never knew where I was going, so I never needed it.'],
    ),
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
    offer: d(
      ['jubal', "Smell that? Dust storm coming up the Sorrow. Can't see your hand. Wyrms love it."],
      ['jubal', "Big ones come up in the dust. Canyon wyrms. I want teeth. Three. I'm learning their age by the rings."],
      ['player', 'In a dust storm.'],
      ['jubal', "That's when they're up, ain't it? Tie a bandana on. Tie two."],
    ),
    progress: d(['jubal', "The Widow's Needle, down on the floor. Stand on rock, not sand. Sand talks to them."]),
    complete: d(
      ['jubal', "Rings like a tree. This one's eighty years old. This one's a hundred. They're getting older, the ones coming up. Running from deeper."],
      ['jubal', 'Here. Made a charm from one, years back. Wyrms smell it and think twice. Mostly once.'],
    ),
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
    offer: d(
      ['rosa', 'Gate Rock. The camp at the west ford. Bruisers in full tin, lookouts on the cliff with buffalo guns.'],
      ['rosa', 'They keep the trestle powder there. If they blow the trestles, the canyon belongs to whoever has wings.'],
      ['rosa', 'Light it. Then leave quickly. Quickly is very important in this plan.'],
    ),
    progress: d(['rosa', 'Lookouts first, or they will pin you on the ford. Then the big ones. Then the powder, and run.']),
    complete: d(
      ['rosa', 'I heard it from here. The river jumped. Ay, the fish will be talking about it for years.'],
      ['rosa', 'Here. Spurs from my father. Vaquera rowels. They are too big for me, and I have never told anyone that.'],
    ),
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
    offer: d(
      ['ignacio', 'Judge Horace Whitcomb hanged forty men in Perdition. Then the town hanged him. Then the town died.'],
      ['ignacio', 'Now, at dusk, he stands at the gallows. He calls men out to draw. None has won.'],
      ['ignacio', 'I do not know what he is. I know he should rest. Go to Perdition, friend. Draw first.'],
    ),
    progress: d(['ignacio', 'He keeps the old rules. Ten paces, the bell, the draw. Do not look at the rope.']),
    complete: d(
      ['ignacio', 'He rests. I said a Mass for him. Someone should have, the first time.'],
      ['ignacio', 'The Bible says nothing about whiskey. I asked Mags, and she says this is the good kind.'],
    ),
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
    offer: d(
      ['pim', "There's a cave down past the Sump that sings back when Buttercup does! Agnes says I'm not allowed to go."],
      ['pim', 'You could go. You are a real gunfighter. Agnes did not say anything about real gunfighters.'],
      ['pim', 'Take Buttercup. No, wait. I will hold Buttercup. You go. Tell me everything.'],
    ),
    progress: d(['pim', 'Down past the Sump. Listen! There! That is not an echo, echoes do not sing in a different key.']),
    complete: d(
      ['pim', "Silver? Growing on the walls, like a plant? And bats bigger than Buttercup?"],
      ['pim', "Here. Buttercup dropped this feather. It's lucky. She has never once died."],
    ),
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
    summary: 'A silverback wyrm the miners call the Widowmaker hunts the Deep Workings now the Queen is awake. Wen wants it dead before the next shift goes down.',
    offer: d(
      ['wen', 'The miners call it the Widowmaker. A silverback, but older. It has learned the shift bells.'],
      ['wen', "It comes when the cage comes down. Three men last week. I calculated where it will surface next. I am rarely wrong."],
      ['wen', 'Be there first.'],
    ),
    progress: d(['wen', "Deep Workings, lower gallery. It hunts vibration. Stand still until you shouldn't."]),
    complete: d(
      ['wen', 'I was right. I am rarely wrong.'],
      ['wen', 'Agnes paid the bounty out of the payroll. She says not to mention it. I am mentioning it to you because I think she should be thanked.'],
    ),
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
    offer: d(
      ['fitch', 'Tin ducks, tin outlaws, one tin deacon that the Methodists complain about. A dime a round. First one is mine.'],
      ['fitch', 'Shoot a full round. Then shoot it again and beat yourself. That is the whole of the art.'],
    ),
    progress: d(['fitch', 'Gallery is round the side. Ring the bell when you are ready.']),
    complete: d(['fitch', 'Not bad. Not good. But not bad. Come back when it is good.']),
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
    summary: 'June Kessler has not lost a race round the rim of the Lazy K since the spring. Race her.',
    offer: d(
      ['june', "Round the rim and back. Pa's fence, the Sisters, the dry wash, home. Nobody's beaten me since spring."],
      ['june', 'You got a horse off Pa. Let us see if you know which end goes first.'],
    ),
    progress: d(['june', 'Start line is the gatepost with the boot on it. Lean into the turns. The horse does the rest.']),
    complete: d(
      ['june', "Huh. You can ride. Don't tell Pa. He'll want you to break colts."],
      ['june', 'Same time tomorrow. I was going easy.'],
    ),
    objectives: [event('activity:finished', 'act_horse_race', "Race June round the rim of the Lazy K", { where: 'race_start' })],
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
    offer: d(
      ['sato', 'Halt to the east portal and back, before the train comes round. The handcar does not care how strong you are.'],
      ['sato', 'Down, up. Down, up. In rhythm, not in anger. Anger stalls the handcar. And then the train arrives.'],
    ),
    progress: d(['sato', 'The handcar is on the siding. The train comes every ninety seconds. Count.']),
    complete: d(['sato', 'Good. You only shouted at it twice. My first crew shouted the whole way.']),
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
    offer: d(
      ['pim', 'Agnes timed me! Candlewick to the Pump House before a fuse burns down. Nobody has beaten me.'],
      ['pim', 'You have to duck at the low beam. And at the other low beam. And there is a third one, but it is mostly a surprise.'],
    ),
    progress: d(['pim', 'The carts are at the top of the incline. Push off, jump in, and do not touch the brake. The brake is for cowards.']),
    complete: d(['pim', 'WHOA. You were so fast your hat came off. Did your hat come off? It should have.']),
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
    rewards: { xp: xp(p.level, BOUNTY), money: p.money },
    ...(p.onAccept ? { onAccept: p.onAccept } : {}),
  };
}

const BOUNTIES: QuestDef[] = [
  bounty({
    id: 'bounty_dandy_jim', name: 'Dandy Jim Pettibone', level: 5, requires: ['mq03'], target: 'elite_dandy_jim', where: 'saloon', money: 40,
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
    poster: 'WANTED: SILAS MOURN, called THE DEACON, for trafficking in souls. Holds the Mission of the Brass Bell. $75.',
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
    poster: 'WANTED: BOILER BESS MADDOX, engineer of the stolen Brasscap & Sorrow locomotive. Armed with a firebox iron. $120.',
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
