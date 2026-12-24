// What people say with nothing else to say: over their heads as you pass, and in a talk with somebody who has no work for
// you. Numbered from 71 on, and part of the script (script.ts), so that each is recorded like the rest. The town's own
// lists (game/data/npcs.ts, game/extras/town-lines.ts, game/rpg/townlife-logic.ts, game/extras/trails.ts) take their
// words from here, and `numberOf` finds the recording again by who says it and what is said.
//
// Nothing here imports anything: the lists above are read by the pure half of the game.

/** number, who, how, words. */
type Said = readonly [id: string, who: string, mood: string, text: string];

const by = (n: number, who: string, lines: readonly (readonly [mood: string, text: string])[]): Said[] =>
  lines.map(([mood, text], i) => [`${n}.${String(i + 1).padStart(2, '0')}`, who, mood, text]);
const street = (n: number, lines: readonly (readonly [who: string, mood: string, text: string])[]): Said[] =>
  lines.map(([who, mood, text], i) => [`${n}.${String(i + 1).padStart(2, '0')}`, who, mood, text]);

const PEOPLE: readonly Said[][] = [
  by(71, 'larkin', [
    ['dry, level, tired', 'A dollar a day and all the trouble you can carry. Pay is the same either way.'],
    ['low, level, warning', 'Every badge on that board is a man who thought the law ended at the rim.'],
    ['dry, rueful', "Crowe's got the railroad, the mines and half the canyon. I've got you."],
    ['quiet, firm', 'Keep your iron holstered on Main Street. Folks here have seen enough.'],
  ]),
  by(72, 'amos', [
    ['warm, chatty', "Coffee's on at six. It's on at seven as well. I don't sleep."],
    ['wry, cheerful', 'Eleven days a deputy. Thirty years a cook. Nobody ever saluted a stew.'],
    ['shy, pleased', "She lets me polish the star. It isn't dirty. It's just nice."],
  ]),
  by(73, 'sam', [
    ['teasing, warm', 'Still got my coin?'],
    ['easy, amused', "I whistle in my sleep now. Ask Kenji. He's started answering."],
    ['quiet, a little amazed', 'A year of coal. I keep looking up to check that the sky kept going.'],
  ]),
  by(74, 'fitch', [
    ['fussy, sure', 'Clean it, oil it, and it will outlive you. That is the idea, anyhow.'],
    ['dry, grave', 'A gun is a promise. Make sure it is one you can keep.'],
    ['grumbling, proud', 'The Tin Hand buy rifles by the crate. I sell them one at a time, to the right sort.'],
    ['grudging, practical', 'Bring me what they drop. Some of it is good steel in bad company.'],
  ]),
  by(75, 'odalys', [
    ['dry, brisk', 'Pelts, scrap, teeth. I buy what the canyon gives up. No questions.'],
    ['level, businesslike', 'Dynamite is behind the counter. You sign the book.'],
    ['dry, displeased', 'The freight comes up on the lift now, when Crowe lets it.'],
    ['dry, plain', 'Credit died with my husband. Cash on the counter.'],
  ]),
  by(76, 'mags', [
    ['brassy, amused', 'Whiskey, beans, or the news. The first two cost money.'],
    ['low, sour', 'Dandy Jim drinks on the house. He decided that, not me.'],
    ['big, flat, easy', 'Break a glass, buy a glass. Break a man, take it outside.'],
    ['warm, sly', "There's rye under the bar for folks I like. Keep at it."],
    ['dry, resigned', 'The piano player quit. Tin Hand shot the piano.'],
  ]),
  by(77, 'tobias', [
    ['easy, dry', 'A good horse will carry you anywhere but out of your own mistakes.'],
    ['easy, helpful', 'Saddlebags hold more than men think. Pack them proper.'],
    ['easy, amused', 'Lazy K stock is the best on the mesa. Kessler would tell you so himself.'],
    ['low, warning, dry', "Don't run her down the Devil's Staircase. She'll do it, mind. She just won't forgive you."],
  ]),
  by(78, 'wicks', [
    ['fussy, uneasy', 'Line went quiet past the Needles. Somebody cut it, or something ate it.'],
    ['prim, weary', 'I hear everything that comes over the wire. Most of it I wish I did not.'],
    ['dry, mournful', 'Dot, dash, dot. That is the sound of nobody coming to help.'],
    ['confiding, doubtful', 'Telegraph wire runs clean down to the halt. Strong enough to ride, some say.'],
  ]),
  by(79, 'pruitt', [
    ['flat, hard', 'Bottles on the fence. Shoot them or leave them, but do not shoot the fence.'],
    ['tart, tired', 'Coyotes took three hens this week. The rustlers took the rest.'],
    ['plain, stubborn', 'My husband proved up this claim. I am proving I can keep it.'],
    ['brisk, watchful', 'You can see the whole mesa from Telegraph Hill. You can see them coming, too.'],
  ]),
  by(80, 'kessler', [
    ['gruff, scornful', 'Forty years on this range. Crowe thinks a piece of paper makes it his.'],
    ['gruff, low', 'My hands rode off or got buried. June and me are what is left of the Lazy K.'],
    ['gruff, proud', 'You pay for a horse in sweat on this ranch, not silver.'],
  ]),
  by(81, 'june', [
    ['bright, cocky', 'Round the rim and back. Beat my time and I will stand you a drink.'],
    ['bright, impatient', 'Pa thinks I am too young to ride the canyon. Pa is wrong about most things lately.'],
    ['airy, a little bored', 'Nobody has beaten me since the spring. Nobody tries much anymore.'],
  ]),
  by(82, 'ignacio', [
    ['soft, slow', 'Every cross on this hill has a name. I know most of them.'],
    ['soft, sorrowful', 'The bell has not rung for mass in three years. It rings for him now.'],
    ['quiet, sad', 'Silas Mourn was a deacon once. Then he learned what men would pay for.'],
    ['hushed, gentle', 'Walk softly among the graves, friend. Some are not as quiet as they look.'],
  ]),
  by(83, 'jubal', [
    ['cracked, listening', 'Feel that? Ground hums when they move. Getting louder every year.'],
    ['cracked, wistful', 'Perdition had six hundred souls once. Now it has me and the wind.'],
    ['cracked, knowing', 'A wyrm does not hunt you. It hunts the shake of your boots.'],
    ['cracked, stubborn', 'Silver does not grow in a vein that shape. I have said it for twenty years.'],
    ['cracked, gleeful', 'Keep a stick of powder dry and a mule close. That is all the advice I have got.'],
  ]),
  by(84, 'rosa', [
    ['dry, amused', 'The rope is not a weapon. It is an argument you win before it starts.'],
    ['scornful, light', 'The Tin Hand ride like men who bought their horses yesterday.'],
    ['proud, dry', 'My father roped grizzlies in Sonora. I only rope outlaws. They are slower.'],
  ]),
  by(85, 'sato', [
    ['exact, bitter', 'I laid every tie between the portals. Crowe runs his train on my rails.'],
    ['exact, dry', 'The handcar is faster than it looks. Pump in rhythm, not in anger.'],
    ['quiet, level', 'All those years, she never once stopped at the Halt.'],
    ['very level, low', 'My crew went down the Consolidated shaft and did not come up. I would like to know why.'],
  ]),
  by(86, 'wen', [
    ['exact, dry', 'Crowe needed someone who could read rock. He did not need me to like it.'],
    ['exact, short', 'The pumps are the only thing keeping the lower galleries dry. Mind them.'],
    ['exact, uneasy', 'Every shaft I surveyed for him leads to the same place.'],
  ]),
  by(87, 'agnes', [
    ['flat, wry', 'Company store, company prices. The company is me, now.'],
    ['brisk, plain', 'Lamp lit, cap on, eyes open. That is the whole of the safety talk.'],
    ['dry, tired', 'We used to mine silver. Now we mostly mine trouble.'],
    ['low, plain', 'Twelve men on my shift last spring. Count us now.'],
  ]),
  by(88, 'pim', [
    ['bright, quick', 'Buttercup is singing. That means we are alive. Probably.'],
    ['proud, excited', 'I can run to the Pump House and back before a fuse burns down. Agnes timed me.'],
    ['awed, eager', 'Are you a real gunfighter? Like in the books?'],
  ]),
  by(89, 'doc', [
    ['dry, kind', 'Sit down before you fall down. It saves us both trouble.'],
    ['dry, patient', 'Tonics close the holes. They do not stop you collecting new ones.'],
    ['weary, dry', 'I have dug more lead out of this town than the Consolidated has dug silver.'],
    ['confiding, amused', 'The snake oils are honest. Mostly. The labels lie a little.'],
  ]),
];

/** The six who walk and ride the roads, two each, and what a rider says who spares a tonic in a raid. */
const ROAD = street(90, [
  ['woman', 'tired, plain', 'Long walk from Fort Mercy.'],
  ['woman', 'dry, resigned', 'Stage left without me. Again.'],
  ['man2', 'easy, plain', 'Rim road is quiet today.'],
  ['man2', 'dry, amused', 'Kessler pays in beef, mostly.'],
  ['miner', 'hopeful, cracked', 'Silver in them hills. Somewhere.'],
  ['miner', 'friendly, warning', 'Mind the drop past the hill.'],
  ['woman2', 'dry, careful', 'Bridge is sound. For now.'],
  ['woman2', 'low, wary', 'Seen the Tin Hand on the flats.'],
  ['man', 'warm, content', 'Hester makes a fine pie.'],
  ['man', 'plain, wary', 'Coyotes thick out west.'],
  ['man2', 'low, dry', 'Boot Hill keeps filling.'],
  ['man2', 'plain, warning', 'West trail is no place to walk.'],
  ['man2', 'quick, kind', 'Here. Half a bottle left.'],
  ['man2', 'quick, easy', 'Have mine. I’ve got another.'],
  ['man2', 'quick, dry', 'Drink up. I’ll hold the cork.'],
  ['woman2', 'quick, kind', 'Here. Half a bottle left.'],
  ['woman2', 'quick, easy', 'Have mine. I’ve got another.'],
  ['woman2', 'quick, dry', 'Drink up. I’ll hold the cork.'],
]);

// Both sets are safe to hear without meeting anybody. The first four lines
// in each are for the approach, the next four for the departing train.
const EARLY = street(91, [
  ['woman', 'brisk, listening', 'Hear that? Put the good cups away.'],
  ['man', 'dry, fond', 'There goes my dog to meet the mail.'],
  ['miner', 'gruff, amused', 'That whistle wakes the dead. I sleep through it.'],
  ['woman2', 'quick, bossy', 'Quick. The mail sack’s coming up.'],
  ['man2', 'rueful', 'There goes my letter. Forgot the stamp.'],
  ['woman', 'relieved, plain', 'Train’s gone. You can set the cups out.'],
  ['miner', 'puzzled, plain', 'Last car had a chicken on it.'],
  ['man', 'low, curious', 'Now we find out who got off.'],
  ['woman2', 'brisk, dry', 'Bread’s a nickel. Yesterday’s is two.'],
  ['man', 'dry, sure', 'I know that mule. He owes me a hat.'],
  ['man2', 'lazy, content', 'My watch runs slow. Suits the job.'],
  ['miner', 'gruff, helpful', 'Leave a boot outside. The other one dries quicker.'],
  ['man2', 'dry, pleased', 'Doc says walk. I walked to the bar.'],
  ['man', 'dry, plain', 'I mend fences. My brother sells wire.'],
  ['woman', 'dry, honest', 'Coffee’s fresh. The pot ain’t.'],
  ['man2', 'low, knowing', 'Four aces in town. I’ve seen six.'],
  ['woman2', 'flat, dry', 'Water’s free if you bring it.'],
  ['miner', 'gruff, wistful', 'I sleep over the piano. Used to play.'],
  ['man', 'cheerful, honest', 'Mind that step. I built it.'],
  ['miner', 'gruff, squinting', 'The well’s got my spectacles.'],
  ['woman', 'resigned, dry', 'Wind blew the washing clear to Sunday.'],
  ['man', 'low, dry', 'Boot Hill’s a poor name. No boots left.'],
  ['man2', 'hopeful, dry', 'First snow I see, I’m selling it.'],
  ['miner', 'sly, gruff', 'Got a dollar says the roof leaks first.'],
  ['woman2', 'dry, plain', 'Nobody here whistles for a cab.'],
  ['man', 'dry, tired', 'I can read. I just don’t like the news.'],
  ['man2', 'rueful, plain', 'This was a white shirt at breakfast.'],
  ['woman', 'tart, plain', 'That horse eats better than the mayor.'],
  ['man2', 'dry, short', 'We had a mayor once. Briefly.'],
  ['woman2', 'tired, dry', 'It’s a short street till you sweep it.'],
  ['woman', 'puzzled, amused', 'Somebody’s teaching the parrot prices.'],
  ['man', 'lazy, dry', 'I’d buy a clock if I had the time.'],
  ['miner', 'gruff, wise', 'Never loan a man your last nail.'],
  ['miner', 'gruff, looking up', 'If that’s rain, it missed.'],
  ['woman2', 'sly, amused', 'Mags waters the plants with better stuff.'],
  ['man', 'dry, plain', 'Pruitt wants a hand. I need both mine.'],
  ['man2', 'dry, let down', 'I sent east for socks. Got one.'],
  ['woman', 'firm, dry', 'No dogs in the store. Tell the dog.'],
  ['woman2', 'dry, confiding', 'Half the town’s on credit. The rest lend.'],
  ['woman', 'warm, content', 'You can smell a Sunday pie on Friday.'],
]);
const LATE = street(92, [
  ['woman', 'brisk, calling', 'That’s the whistle. Somebody get the mail cart.'],
  ['miner', 'gruff, amused', 'Feel the change in your pocket jump?'],
  ['man', 'steady, busy', 'Hold the ladder. Here she comes.'],
  ['woman2', 'quick, watching', 'There’s the train. Count the hats at the lift.'],
  ['woman', 'fond, resigned', 'Last car’s past. There goes the boy after it.'],
  ['man2', 'rueful, dry', 'They sent the wrong stove back again.'],
  ['miner', 'gruff, resigned', 'We’ll have the dust from that one till supper.'],
  ['man', 'dry, easy', 'No letter. Saved me writing one.'],
  ['man2', 'hopeful, dry', 'Bought a stove. Now I need a house.'],
  ['woman2', 'dry, warning', 'They mended that step. Mind the next one.'],
  ['man', 'fond, plain', 'The dog knows the timetable by heart.'],
  ['miner', 'gruff, pleased', 'I got my glasses back. Well’s filthy.'],
  ['man', 'puzzled, dry', 'Somebody stole the lock. Left the door.'],
  ['woman', 'dry, plain', 'Got a new bell. Same old school.'],
  ['man2', 'lazy, dry', 'I sell shade. Business falls off at night.'],
  ['woman2', 'amused, plain', 'Kessler’s cow walked in for a shave.'],
  ['man', 'surprised, lazy', 'Noon already? I just sat down.'],
  ['man2', 'low, sour', 'My good hat came back on a stranger.'],
  ['woman', 'dry, sipping', 'Coffee’s gone cold. That’s an improvement.'],
  ['man2', 'puzzled, dry', 'I’ve had this dollar twice this week.'],
  ['miner', 'gruff, rueful', 'I hired a boy to watch me work. He quit.'],
  ['woman', 'brisk, dry', 'Two rooms to let. Bring your own wall.'],
  ['woman2', 'tired, dry', 'They swept the street. Wind put it back.'],
  ['man', 'dry, generous', 'Keep the change. It’s a washer.'],
  ['woman2', 'surprised, plain', 'Three days without a fight over that chair.'],
  ['miner', 'gruff, scornful', 'They priced the new roof by the hole.'],
  ['man2', 'cheerful, lazy', 'I know a shortcut. Takes all afternoon.'],
  ['woman2', 'prim, amused', 'A telegram costs less if you’re polite.'],
  ['miner', 'gruff, mild', 'Found a spur in my supper. Just the one.'],
  ['woman', 'dry, plain', 'Even the flies come in on payday.'],
  ['man', 'dry, uneasy', 'I traded for a quiet rooster. Very quiet.'],
  ['man', 'dry, doubtful', 'My brother struck water. Swears it’s silver.'],
  ['woman2', 'wry, resigned', 'The postman knows my news before I do.'],
  ['man2', 'rueful, dry', 'That white shirt’s a brown one now.'],
  ['miner', 'gruff, proud', 'I own a share in a wagon. Left wheel.'],
  ['man', 'dry, plain', 'A fresh coat of paint. Same old jail.'],
  ['woman', 'firm, dry', 'That pie’s for the window. Don’t eat it.'],
  ['woman2', 'pleased, dry', 'Somebody finally bought the other sock.'],
  ['man2', 'puzzled, mild', 'I put a dollar by. Can’t recall where.'],
  ['miner', 'gruff, warning', 'Don’t sit on the keg. It’s rented.'],
]);

/** What the street makes of your last deed (by its key), a day late. */
const DEEDS = street(93, [
  ['man', 'impressed, dry', 'They say you stopped a train with one red sock.'],
  ['woman', 'impressed, doubtful', 'Heard you carried the whole platform uphill.'],
  ['man2', 'awed, dry', 'You took a fort with a soup ladle, they say.'],
  ['woman2', 'amused, dry', 'Heard you ran the course carrying the horse.'],
  ['miner', 'gruff, amused', 'They say the poster turned itself in.'],
  ['man', 'low, impressed', 'Heard you ran off a gang with an empty holster.'],
  ['woman', 'dry, amused', 'They say you roped the wind. Send it back.'],
  ['man2', 'impressed, dry', 'Heard you counted the payroll at a gallop.'],
]);
const TALE_OF = ['signal', 'station', 'camp', 'race', 'bounty', 'raid', 'rope', 'payroll'] as const;

/** Two hints of something to find: whoever is near says them, so everybody has them. */
export const TOWN_VOICES = ['man', 'man2', 'miner', 'woman', 'woman2'] as const;
export type TownVoice = (typeof TOWN_VOICES)[number];
export const MIRRORS_HINT = 'Mirrors wink east of the Longrope. Both rims.';
export const GREY_HINT = 'A loose grey grazes north of the Lazy K.';
const HINTS = street(94, [MIRRORS_HINT, GREY_HINT].flatMap((t) => TOWN_VOICES.map((v) => [v, 'low, confiding', t] as const)));

/**
 * What the town makes of its third and fourth stages, and the two strongholds of being won (game/data/town-stages.ts), each somebody's own: the id is a
 * place in game/data/town-people.ts, in the voice of their look, or one of the cast.
 */
const GROWN: readonly (readonly [part: string, from: 2 | 3 | 4, name: string, who: string, mood: string, text: string])[] = [
  ['tobias', 3, 'Tobias Reed', 'tobias', 'easy, dry', 'The railway buys my oats now. The mares have stopped speaking to me.'],
  ['bank-second', 3, 'A woman at the bank', 'woman2', 'dry, quietly proud', 'Paid in full. The clerk had to hunt for the stamp.'],
  ['store-hand', 3, 'The store hand', 'man2', 'out of breath, cheerful', 'Eleven crates today. Last month it was one, and empty.'],
  ['off-the-train', 3, 'A woman off the train', 'woman', 'light, sure', 'I bought it one way. My sister thinks I’m visiting.'],
  ['freight-hand', 3, 'The freight hand', 'miner', 'gruff, easy', 'I hauled for Crowe six years. These crates weigh less.'],
  ['house-guest', 3, 'A guest of the house', 'woman2', 'pleased, dry', 'Clean sheets, and a key that’s mine. I may never leave.'],
  ['tobias', 4, 'Tobias Reed', 'tobias', 'easy, warm', 'Every stall is full, and nobody has asked me for a fast one.'],
  ['bread', 4, 'The baker', 'woman', 'brisk, warm', 'Whoever came up on that train eats free. So do you.'],
  ['teacher', 4, 'The schoolteacher', 'woman2', 'level, moved', 'I called the roll this morning. Every name answered.'],
  ['fiddler', 4, 'The fiddler', 'miner', 'gruff, happy', 'I know four tunes. They keep asking for the fifth.'],
  ['comes-him', 4, 'A man off the train', 'man2', 'low, amazed', 'They called my name at Underhalt. I’d half lost it.'],
  ['at-the-rail-too', 4, 'A man at the rail', 'man', 'dry, sheepish', 'I said you’d be dead by Tuesday. I owe Mags a dollar.'],
  ['rim-cook', 2, 'A cook on the rim', 'woman', 'dry, warm', 'You went down all six ladders shooting. I’ve done two, with a kettle.'],
  ['gate-keeper', 2, 'The gate’s new keeper', 'man2', 'low, pleased', 'The best sound that bell ever made was you stopping it.'],
];
/** (after the rooms off Main Street in the script, by their number) */
export const GROWN_TALK: readonly Said[] = street(101, GROWN.map(([, , , who, mood, text]) => [who, mood, text] as const));

/**
 * Those the train brought home, at work of their own (game/data/town-people.ts `who`): what each says to the drifter who
 * comes by, and nobody else would. By their name in the book, the most met first; Sam has a place and talk of his own.
 */
const HOME: readonly (readonly [name: string, who: string, mood: string, text: string])[] = [
  ['Nettie Boone', 'here1', 'firm, pleased', 'I wash nothing grey. I told them so.'],
  ['Clara Voss', 'here3', 'quick, light', 'My finger taps in my sleep. Good news.'],
  ['Will Sorley', 'here5', 'shy, proud', 'Eleven dollars. I weigh more than that now.'],
  ['Annie Mackay', 'here7', 'warm, out of breath', 'Same tune I hummed. It’s bigger up here.'],
  ['Big Otto Kranz', 'here8', 'booming, wounded', 'That stew fought back. I’ve had easier shifts.'],
  ['Josiah Pell', 'here13', 'low, moved', 'Ezekiel read me a whole label. Twice.'],
  ['Kit Yarrow', 'here11', 'quick, innocent', 'I’m walking this one. Walking. Ask anybody.'],
  ['Mateo Vega', 'here9', 'amused, sure', 'My cousin sold you that mule? My mule.'],
  ['Ruth Ann Tully', 'here6', 'brisk, proud', 'Born Tuesday. Seven pounds. Loud. Note that.'],
  ['Bridget Noonan', 'here12', 'dry, soft at the end', 'Forty-nine beds made. They all slept outside.'],
  ['Lupe Arriaga', 'here10', 'quiet, busy', 'The hem’s full. I’ve started on the sleeve.'],
  ['Hanna Lindqvist', 'woman2', 'plain, very happy', 'I found the cow. Her name is Astrid.'],
  ['Hattie Rusk', 'woman', 'soft, amazed', 'Four sunsets now. They don’t even charge.'],
  ['Old Pete Lasker', 'here2', 'sly, low', 'Found something shiny Monday. Buried it again.'],
  ['Patrick Shea', 'here4', 'firm, dry', 'Digging a cellar. Four foot. Not one more.'],
  ['Wilhelmina Fry', 'here14', 'crisp, content', 'Sixty dollars in. Sixty out. Beautiful.'],
  ['Isaac Freeman', 'miner', 'low, warm', 'Hinges, today. Things that open.'],
  ['Mercy Oduya', 'woman', 'kind, firm', 'You’re favouring the left. Sit down.'],
  ['Moses Abbott', 'man2', 'easy, low', 'River’s up two inches. It asked after you.'],
  ['Tilda Horne', 'woman', 'defiant, happy', 'Red, yellow, red. Let anybody stop me.'],
  ['Abel Greer', 'man', 'mild, rueful', 'I mend chairs now. People forgive a chair.'],
  ['Ezekiel Marsh', 'man', 'surprised, plain', 'This one’s watertight. It feels strange.'],
  ['Tom Ballou', 'man2', 'dry, rueful', 'Won the stew. Tried to lose it back.'],
  ['Chen Bao', 'man', 'eager, exact', 'Salt. Taste it. No, taste it again.'],
  ['Walker Dunne', 'miner', 'gruff, fond', 'Both mules got hats. I’m still waiting.'],
  ['Wen Li', 'wen', 'quiet, pleased', 'I drew a house. It is mostly windows.'],
  ['Silvester Crane', 'man2', 'cheerful, busy', 'Eleven keys gone. I play around them.'],
  ['Sofia Petrakis', 'woman', 'brisk, content', 'Four o’clock. I know without looking now.'],
  ['Dolores Quintana', 'woman2', 'soft, insisting', 'Lavender. Smell my hands. Go on.'],
  ['Joe Two Rivers', 'man', 'quiet, sure', 'Every morning I walk up. Just up.'],
  ['Solomon Weiss', 'man', 'small, moved', 'Ten past, it says. And it is.'],
  ['Cyrus Tate', 'man2', 'gleeful', 'I found scissors. Nobody’s been safe since.'],
  ['Ramon Ibarra', 'man2', 'very quiet', 'She lets me stand near her. Since noon.'],
  ['Pearl Jessup', 'woman', 'fierce, low', 'First bean’s up. I own that bean.'],
  ['Fanny Dupree', 'woman2', 'grand, delighted', 'They clapped, darling. I’d only bought an onion.'],
  ['Jonah Whitlow', 'miner', 'slow, relieved', 'It’s a porch. Nothing sits on top.'],
  ['Refugio Salas', 'mapman', 'under the breath, counting', 'Thirty-one. Thirty-one. Thirty-one. Good.'],
  ['Lin Mei', 'woman2', 'soft, surprised', 'Mint. It came up by itself.'],
  ['Benito Cruz', 'miner', 'low, fond', 'Feel this wall. It kept the sun.'],
  ['Elias Good', 'man', 'firm, gentle', 'One pencil left. It’s not for sale.'],
  ['Henry Little Elk', 'mapman', 'dry, warm', 'Five languages. Every one has breakfast in it.'],
  ['Lau Wing', 'novice', 'proud, careful', 'Read me the sign. Yes. Lau first.'],
  ['Ysabel Montoya', 'woman2', 'hushed', 'This was a mine prop. Now listen.'],
  ['Daniel Osei', 'man', 'wry', 'Fort Mercy was left. I’ll try right.'],
  ['Gus Hallam', 'miner', 'gruff, doubtful', 'Somebody wants a well. I’m thinking it over.'],
  ['Leander Cobb', 'miner', 'level, satisfied', 'I sent the bill. A hundred and four.'],
  ['Virgil Stokes', 'man', 'fussy, content', 'I measured the street. It’s long enough.'],
  ['Amparo Leal', 'woman2', 'dry, proud', 'That clay makes a good cup. Stubborn.'],
];
/** (the last of the script, by their number) */
export const HOME_TALK: readonly Said[] = street(104, HOME.map(([, who, mood, text]) => [who, mood, text] as const));
/** Theirs, by their name in the book: its number, and the words. */
export const homeTalk = (name: string): { id: string; text: string } | undefined => {
  const i = HOME.findIndex(([n]) => n === name);
  return i < 0 ? undefined : { id: HOME_TALK[i]![0], text: HOME[i]![3] };
};

/** All of it, in the order of its numbers. */
export const SMALL_TALK: readonly Said[] = [...PEOPLE.flat(), ...ROAD, ...EARLY, ...LATE, ...DEEDS, ...HINTS];

const words = (l: readonly Said[]): string[] => l.map((s) => s[3]);

/** Somebody of the cast: all they have to say to nobody in particular. */
export const talkOf = (who: string): string[] => words(PEOPLE.flat().filter((s) => s[1] === who));
/** What somebody with a place in the town says at a stage and nobody else does, and what the log calls them. */
export const ownTalk = (part: string, stage: number): { name: string; text: string } | undefined => {
  const said = GROWN.findLast(([id, from]) => id === part && from <= stage);
  return said && { name: said[2], text: said[5] };
};
/** The nth on the road (cass, eli, hoyt, mercy, dutch, silas), from 0. */
export const roadTalk = (n: number): string[] => words(ROAD.slice(2 * n, 2 * n + 2));
export const SPARES = words(ROAD.slice(12, 15));
export const BEFORE: readonly string[] = words(EARLY);
export const AFTER: readonly string[] = words(LATE);
export type Deed = (typeof TALE_OF)[number];
export const TALES = Object.fromEntries(TALE_OF.map((d, i) => [d, DEEDS[i]![3]])) as Readonly<Record<Deed, string>>;

const NUMBER: ReadonlyMap<string, string> = new Map([...SMALL_TALK, ...GROWN_TALK].map(([id, who, , text]) => [`${who}|${text}`, id]));
/** The number of these words in this mouth, or null: they are only written. */
export const numberOf = (who: string, text: string): string | null => NUMBER.get(`${who}|${text}`) ?? null;

/** Whose voice somebody in the street has: one for each look (rpg/townlife-logic.ts TOWNSFOLK_LOOKS). */
const LOOK: Readonly<Record<string, TownVoice>> = { townsman_a: 'man', townsman_b: 'man2', townswoman_a: 'woman', townswoman_b: 'woman2', miner: 'miner' };
export const voiceOfLook = (look: string): TownVoice => LOOK[look] ?? 'man';
