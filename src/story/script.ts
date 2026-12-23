// The spoken script, as data. The subtitles, the talk window and the voice
// maker all read these same lines, so a word changed here changes in all three
// (tools/story/lines.ts prints them for the voice maker and the clock).
//
// Quests 1 to 5 are here in full. `keep` marks a line of V2's that stays word
// for word. `mood` is the direction for whoever says it: close, tired, amused;
// nobody plays the joke, and nobody puts on an accent. `secs` is the timed read
// (tools/story/clock.sh, macOS `say` at 165 words a minute, plus a breath).
//
// The rules of the writing: dry, short, human. Say a thing once. The drifter
// stops before the feeling. Nobody ever says what the drifter is: "drifter",
// "friend", "you".
import SECS from './secs.json';

export interface ScriptLine {
  id: string;
  /** NPC id, 'player', or one of VOICES. */
  who: string;
  mood: string;
  text: string;
  /** A line of V2's, kept word for word. */
  keep?: boolean;
}

/** Speakers who are not in the NPC list: bosses and voices from the cars. */
export const VOICES: Readonly<Record<string, string>> = {
  hand: 'Tin Hand lookout',
  nettie: 'A voice in the coach',
  bess: 'Boiler Bess',
  jim: 'Dandy Jim',
  foreman: 'Tin Hand foreman',
  deacon: 'The Deacon',
  crowe: 'Tinplate Crowe',
};

const L = (id: string, who: string, mood: string, text: string): ScriptLine => ({ id, who, mood, text });
const K = (id: string, who: string, mood: string, text: string): ScriptLine => ({ id, who, mood, text, keep: true });

export const SCRIPT: readonly ScriptLine[] = [
  // ------------------------------------------------------------ 1. End of the Line
  // the roof, in the storm: shouts over wind
  L('1.01', 'hand', 'shouting over wind, half blind', "Hey! There's one on the roof!"),
  L('1.02', 'nettie', 'shouting up through a window, urgent', 'Tunnel! Get DOWN!'),
  L('1.03', 'nettie', 'hoarse, fast, wanting it to work', "Don't stop for us. Go on. Go on!"),
  L('1.04', 'player', 'shouting a name for the first time in a year', 'Sam!'),
  L('1.05', 'sam', 'hoarse with coal; not surprised, a little amused', "You're late."),
  L('1.06', 'bess', 'bellowing, cheerful, already swinging', 'TICKET!'),
  // the river bank
  L('1.10', 'sato', 'exact, quiet, wringing out a sleeve', 'First to come off that train alive. Sit. Breathe. In that order, if you can.'),
  L('1.11', 'player', 'getting breath back', "There's people on it. Chained."),
  L('1.12', 'sato', 'level; he has had nobody to say this to', 'Nine, tonight. I count them. The wire is cut and the lift man works for Crowe, so I count them and I tell the kettle.'),
  L('1.13', 'player', 'careful', "One of them's on the engine. The whistle."),
  L('1.14', 'sato', 'a small new thought', 'Long, short, short, long. Every night since spring. I thought it was a fault in the valve.'),
  L('1.15', 'sato', 'practical', 'For four dollars the lift man will look at his boots. I have paid him. Go up. Tell the sheriff nine.'),
  // the top of the lift
  L('1.20', 'amos', 'warm, chatty, holding out a cup', "You're wet through. Here. Don't thank me till you've tasted it."),
  L('1.21', 'amos', 'pleased with the word deputy', "Amos Clay. Deputy, eleven days. Thirty years a camp cook before that, so I've been shot at more than you'd think."),
  L('1.22', 'amos', 'kind, brisk', "That coat's finished. Have mine, I run warm. Yours had a name inked in the lining, so I've put you in my book."),
  L('1.23', 'amos', 'idle, curious, meaning no harm', "That's a coin you're holding on to. Somebody win?"),
  L('1.24', 'player', 'shutting the subject', 'Somebody lost.'),
  L('1.25', 'amos', 'letting it go at once', "Well. Sheriff's up the street. She pays a dollar a day, and she'll say it like a threat."),
  // Main Street
  L('1.30', 'jim', 'pretty, bored, playing to the porch', "Now that is a tired hat. Hold still. It won't feel a thing."),
  L('1.31', 'jim', 'to the street, disappointed in it', 'Nobody? Not a hand? I despair of this town.'),
  L('1.32', 'mags', 'big, flat, from the doorway', "Jim. That's a customer."),
  // the sheriff
  L('1.40', 'larkin', 'low, level, not looking up yet', 'Ada Larkin. Sheriff, jailer, and with Amos, the whole of the law on this mesa.'),
  L('1.41', 'player', 'plain', 'Sato says nine.'),
  L('1.42', 'larkin', 'tired of knowing it', "He always says how many. But they all signed, and a judge says paper's paper. Bring me something better than paper."),
  K('1.43', 'player', 'dry', 'I heard you were paying.'),
  L('1.44', 'larkin', 'as if it were a warning', "A dollar a day. What's it for?"),
  L('1.45', 'player', 'stops before the rest of it', 'I owe somebody forty dollars.'),
  K('1.46', 'larkin', 'businesslike, nearly warm', "You'll want a gun for what comes next. Gideon Fitch, across the street. Tell him I sent you; he'll grumble and do it anyway."),

  // ------------------------------------------------------------ 2. A Dollar a Day
  K('2.01', 'fitch', 'fussy, resigned', 'Larkin sent you. Of course she did. She sends me all the strays with good teeth.'),
  K('2.02', 'fitch', 'hushed, fond of the guns', 'Navy pair. Cap-and-ball, converted. They pull left. Everything out here pulls left.'),
  L('2.03', 'fitch', 'pained', "Go and shoot Hester Pruitt's bottles until they stop. Amos is there already. He asked me what the little bit at the end is for."),
  L('2.04', 'fitch', 'correct', 'Miss a bottle and it waits for you. A rustler will not.'),
  K('2.10', 'pruitt', 'flat, hard, no spare words', 'Fitch sent you. Fine. Bottles are on the fence, the fence is mine. Hit one and not the other.'),
  L('2.11', 'pruitt', 'the same, moving off', 'I would do it myself, but I need both hands for the next forty years.'),
  L('2.12', 'amos', 'eager, rubbing his hands', "Six bottles each, dollar to the better shot. I should tell you, I've been practising."),
  L('2.13', 'player', 'dry', 'How long?'),
  L('2.14', 'amos', 'honest', 'Eleven days.'),
  L('2.20', 'amos', 'cheerful in defeat', "There goes my dollar. Don't tell Ada I bet on duty."),
  L('2.21', 'amos', 'amazed', "I won. I never won anything. Give it here, I want to look at it."),
  L('2.22', 'pruitt', 'a shout with no fear in it', 'Riders! Back for the horses! MIND MY FENCE!'),
  L('2.23', 'amos', 'shouting, flat on his face', "Keep low! I'm told that's the trick of it!"),
  L('2.24', 'amos', 'out of breath, checking himself for holes', "You all right? I'm all right. I believe I shot my own hat."),
  // the rim
  L('2.30', 'amos', 'quiet for once', "I stop here, going home. Best view on the mesa, and nobody's found a way to charge for it."),
  L('2.31', 'amos', 'puzzled, listening', 'Huh. She usually has more to say than that.'),
  L('2.32', 'amos', 'gently', 'Somebody you know, down there?'),
  L('2.33', 'player', 'after a moment', 'Used to be.'),
  L('2.34', 'amos', 'not pushing', "Well. Coffee's on at six, if you want to not talk about it."),
  K('2.40', 'larkin', 'approving, hiding it', 'Pruitt sent word by her boy. Said you shot well and swore worse. Both are useful.'),
  K('2.41', 'larkin', 'dry', "Week's pay in advance. Don't spend it on Mags's whiskey; it'll strip the bluing off those Navies."),

  // ------------------------------------------------------------ 3. The Lazy K
  K('3.01', 'larkin', 'thinking aloud', "Rider came in off the east road with an arrow in his hat. Tin Hand don't use arrows. They want us to think it's somebody else."),
  K('3.02', 'larkin', 'level', "Walt Kessler's holed up at the Lazy K with his girl and a scattergun. Crowe wants his deed."),
  L('3.03', 'larkin', 'she has seen what this is about', "You keep looking down that canyon. You'll need a horse for it, and a friend with a rifle. Walt has both."),
  L('3.04', 'amos', 'proud', "I'd come, only somebody has to mind the jail. There's nobody in it. That's how I know I'm good at it."),
  L('3.05', 'larkin', 'short', 'Past the Needles, over the Longrope. The ranch is the roof with smoke coming out the right hole.'),
  L('3.10', 'kessler', 'gravel, proud, reloading', "Still standing, by God. That foreman took my deed off my own table, with a gun at June's head."),
  L('3.11', 'june', 'bright, yelling, throwing the reins', "He's running! Take the bay! She bites!"),
  L('3.12', 'june', 'whooping', "Cut him off! He can't ride and look back!"),
  L('3.13', 'foreman', 'shouting over his shoulder, scared', "It's only paper, friend!"),
  K('3.20', 'kessler', 'hates saying thank you', 'Forty years on this range and I never asked a stranger for nothing. Not asking now, either. Paying.'),
  L('3.21', 'kessler', 'gruff, looking at the horse', 'The bay. Steady as a church and twice as stubborn. She is yours.'),
  K('3.22', 'player', 'plain', 'I can work for her.'),
  K('3.23', 'kessler', 'turning away', 'You did. Now get off my porch before June sees I got sentimental.'),

  // ------------------------------------------------------------ 4. Sundown on Main Street
  L('4.01', 'larkin', 'level, disliking it', "Dandy Jim sits on Mags's porch and takes people's wages at faro. That's not a crime. I've looked."),
  L('4.02', 'larkin', 'half a smile', 'Amos wants to sit in and watch his hands. I told him to lose politely. Go and lose politely with him.'),
  L('4.03', 'larkin', 'the smile gone', "And if Jim ever stands up: eyes on his shoulders, not his gun."),
  L('4.04', 'mags', 'brassy, fond', "Jim's at the corner table, admiring himself in the brass. Amos is four dollars down and having a lovely time."),
  L('4.05', 'amos', 'happy, cards held all wrong', "Sit in! I've nearly got the hang of it. You lose, and then he's pleased."),
  // the porch
  L('4.10', 'jim', 'raking it in without looking', 'House takes the dollar.'),
  L('4.11', 'player', 'quiet, starting to stand', 'That came off the bottom.'),
  L('4.12', 'amos', 'easy, kind; a hand on your sleeve', "Let it go. It's only a dollar."),
  L('4.13', 'amos', 'over his shoulder, going', "Come on. I'll get my hat. Ada's burning supper."),
  L('4.14', 'jim', 'the same voice as before; the next card', 'Whose deal?'),
  // after
  L('4.20', 'larkin', 'very level', "The county pays forty for him. It's on the poster."),
  L('4.21', 'player', 'looking at it', 'Forty.'),
  L('4.22', 'larkin', 'not understanding', "It's not enough?"),
  L('4.23', 'player', 'flat', "It's exactly enough."),
  L('4.24', 'larkin', 'putting a small book in her coat', 'He had four dollars, a coffee pot and this book. You can have the pot. The book stays with me.'),
  K('4.25', 'larkin', 'cold', 'Jim had friends with tin on their chests. They know your face now. Good. Let them come up the street one at a time.'),

  // ------------------------------------------------------------ 5. The Brass Bell
  K('5.01', 'larkin', 'reading it twice', 'Jim had a letter on him. Paid out of the mission. Signed with a cross and a dollar sign, if you can credit that.'),
  K('5.02', 'larkin', 'level, disgusted', 'Silas Mourn. Called himself the Deacon. Sells drifters and debtors to the Tin Hand mines and rings the bell to count them.'),
  L('5.03', 'player', 'slowly', 'Preacher. Had a wagon, in Fort Mercy. Nice handwriting.'),
  L('5.04', 'larkin', 'filing that away', "He keeps a book. Bring it here and it isn't debt any more, it's selling people. I can hang that."),
  L('5.05', 'larkin', 'short', 'Boot Hill, west across the mesa. Brother Ignacio will be among the crosses. He usually is.'),
  K('5.10', 'ignacio', 'soft, slow', 'You have come about the bell. Everyone who comes up this hill alive has come about the bell.'),
  K('5.11', 'ignacio', 'ashamed', 'The gate key is under the altar stone in the little chapel. I hid it from him. God forgive me, I hid it from everyone.'),
  K('5.12', 'player', 'plain', 'And past the gate?'),
  L('5.13', 'ignacio', 'the hardest thing he has to say', 'His flock. They were my flock first. Be quick with them. It is the only mercy left.'),
  // the tower
  L('5.20', 'deacon', 'warm, a real preacher, counting', 'Fifty-eight. Fifty-nine.'),
  L('5.21', 'deacon', 'delighted, as to an old parishioner', 'Fort Mercy. Forty dollars. I never forget a signature.'),
  L('5.22', 'player', 'very quiet', 'You said it was a work note.'),
  L('5.23', 'deacon', 'kindly', "I said you should read it, friend. They never do."),
  // the office
  K('5.30', 'larkin', 'nearly wondering', 'Bell stopped at noon. Folks in town took their hats off and did not know why.'),
  L('5.31', 'player', 'putting money on the desk', "That's forty dollars. I want to buy one back."),
  L('5.32', 'larkin', 'gently, for her', "Put it away. It says sold. It doesn't say owed."),
  L('5.33', 'larkin', 'level; the pause is the line', "I read the whole line. Both ends of it. You can tell me about it, or you can go to work."),
  L('5.34', 'larkin', 'after no answer; decided', "Everything goes down the Long Drop. Emmett Wicks has been sitting on a key to the lift house. Go and see him."),
];

const BY_ID: ReadonlyMap<string, ScriptLine> = new Map(SCRIPT.map((l) => [l.id, l]));

export function scriptLine(id: string): ScriptLine {
  const l = BY_ID.get(id);
  if (!l) throw new Error(`no script line ${id}`);
  return l;
}

/** Seconds a line takes to say (the timed read; an estimate from its length for one not timed yet). */
export function lineSecs(id: string): number {
  return (SECS as Record<string, number>)[id] ?? Math.max(0.8, scriptLine(id).text.split(/\s+/).length / 2.6 + 0.4);
}
