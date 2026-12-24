// The spoken script, as data. The subtitles, the talk window and the voice
// maker all read these same lines, so a word changed here changes in all three
// (tools/story/lines.ts prints them for the voice maker and the clock).
//
// All thirteen quests are here, then the side quests, the activities and the
// shouts in a fight and the small talk. `keep` marks a line of V2's that stays word
// for word. `mood` is the direction for whoever says it: close, tired, amused;
// nobody plays the joke, and nobody puts on an accent. `secs` is the timed read
// (tools/story/clock.py, macOS `say` at 165 words a minute, plus a breath).
//
// The rules of the writing: dry, short, human. Say a thing once. The drifter
// stops before the feeling. Nobody ever says what the drifter is: "drifter",
// "friend", "you".
import { DOOR_TALK } from './door-talk';
import { WANT_TALK } from './want-talk';
import { GROWN_TALK, HOME_TALK, SMALL_TALK } from './small-talk';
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
  // (whoever is in the rooms off Main Street: door-talk.ts)
  ivey: 'Constance Ivey',
  pike: 'Lemuel Pike',
  quill: 'Dorothea Quill',
  lottie: 'Lottie Bass',
  ned: 'Ned Oakes',
  ansel: 'Ansel Rudd',
  joss: 'Joss Lamb',
  harriet: 'Harriet Coyle',
  hand: 'Tin Hand lookout',
  nettie: 'A voice in the coach',
  bess: 'Boiler Bess',
  jim: 'Dandy Jim',
  foreman: 'Tin Hand foreman',
  deacon: 'The Deacon',
  hobb: 'Ma Hobb',
  crowe: 'Tinplate Crowe',
  judge: 'The Hanged Judge',
  ash: 'Gentleman Ash',
  lou: 'Lariat Lou',
  // (two voices for each kind of common foe, and one for the flock)
  hand2: 'Tin Hand',
  outlaw: 'An outlaw',
  outlaw2: 'An outlaw',
  flock: "The Deacon's flock",
  // (the street: a voice for each of its five looks)
  man: 'A townsman',
  man2: 'A townsman',
  miner: 'A miner',
  woman: 'A townswoman',
  woman2: 'A townswoman',
  // (met on the road: 102)
  mapman: 'A man with a map',
  novice: 'One of the flock',
  // (those the mine bought, who answer to their names: roster.ts. here13 calls them too)
  here1: 'Nettie Boone',
  here2: 'Old Pete Lasker',
  here3: 'Clara Voss',
  here4: 'Patrick Shea',
  here5: 'Will Sorley',
  here6: 'Ruth Ann Tully',
  here7: 'Annie Mackay',
  here8: 'Big Otto Kranz',
  here9: 'Mateo Vega',
  here10: 'Lupe Arriaga',
  here11: 'Kit Yarrow',
  here12: 'Bridget Noonan',
  here13: 'Josiah Pell',
  here14: 'Wilhelmina Fry',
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
  L('1.10', 'sato', 'exact, quiet, wringing out a sleeve', 'First one off that train alive. Sit. Breathe.'),
  L('1.11', 'player', 'getting breath back', "There's people on it. Chained."),
  L('1.12', 'sato', 'level; he has had nobody to say this to', "Nine in the coach tonight. Wire's cut. The lift man works for Crowe. I count them and I tell the kettle."),
  L('1.13', 'player', 'careful', "Sam's in the cab. That's our whistle."),
  L('1.14', 'sato', 'a small new thought', 'Long, short, short, long. Every night since spring. I thought it was a fault in the valve.'),
  L('1.15', 'sato', 'practical', 'I paid the lift man four dollars. One ride up. Tell the sheriff nine in the coach.'),
  // the top of the lift
  L('1.20', 'amos', 'warm, chatty, holding out a cup', "You're wet through. Here. Don't thank me till you've tasted it."),
  L('1.21', 'amos', 'pleased with the word deputy', "Amos Clay. Deputy, eleven days. Thirty years a camp cook before that, so I've been shot at more than you'd think."),
  L('1.22', 'amos', 'kind, brisk', "That coat's finished. Have mine, I run warm. Yours had a name inked in the lining, so I've put you in my book."),
  L('1.23', 'amos', 'idle, curious, meaning no harm', "You're wearing that coin smooth. Somebody win?"),
  L('1.24', 'player', 'shutting the subject', 'Somebody lost.'),
  L('1.25', 'amos', 'letting it go at once', "Well. Sheriff's up the street. She pays a dollar a day, and she'll say it like a threat."),
  // Main Street
  L('1.30', 'jim', 'pretty, bored, playing to the porch', "Now that is a tired hat. Hold still. It won't feel a thing."),
  L('1.31', 'jim', 'to the street, disappointed in it', 'Nobody? Not a hand? I despair of this town.'),
  L('1.32', 'mags', 'big, flat, from the doorway', "Jim. That's a customer."),
  // the sheriff
  L('1.40', 'larkin', 'low, level, not looking up yet', 'Ada Larkin. Sheriff, jailer, and with Amos, the whole of the law on this mesa.'),
  L('1.41', 'player', 'plain', "Sato counted nine in the coach. My partner Sam's chained in the cab."),
  L('1.42', 'larkin', 'tired of knowing it', 'Crowe pays a dollar a day. Takes it back for board. Judge says the notes stand. I need proof.'),
  K('1.43', 'player', 'dry', 'I heard you were paying.'),
  L('1.44', 'larkin', 'as if it were a warning', "A dollar a day. What's it for?"),
  L('1.45', 'player', 'stops before the rest of it', 'I owe somebody forty dollars.'),
  K('1.46', 'larkin', 'businesslike, nearly warm', "You'll want a gun for what comes next. Gideon Fitch, across the street. Tell him I sent you; he'll grumble and do it anyway."),

  // ------------------------------------------------------------ 2. A Dollar a Day
  K('2.01', 'fitch', 'fussy, resigned', 'Larkin sent you. Of course she did. She sends me all the strays with good teeth.'),
  K('2.02', 'fitch', 'hushed, fond of the guns', 'Navy pair. Cap-and-ball, converted. They pull left. Everything out here pulls left.'),
  L('2.03', 'fitch', 'pained', "Try them on the coyotes north of town. Then Hester Pruitt's bottles. Amos is waiting."),
  L('2.04', 'fitch', 'correct', 'Miss a bottle and it waits for you. A rustler will not.'),
  K('2.10', 'pruitt', 'flat, hard, no spare words', 'Fitch sent you. Fine. Bottles are on the fence, the fence is mine. Hit one and not the other.'),
  L('2.11', 'pruitt', 'the same, moving off', 'I would do it myself, but I need both hands for the next forty years.'),
  L('2.12', 'amos', 'eager, rubbing his hands', "Dollar says I break 'em faster. I should tell you, I've been practising."),
  L('2.13', 'player', 'dry', 'How long?'),
  L('2.14', 'amos', 'honest', 'Eleven days.'),
  L('2.20', 'amos', 'cheerful in defeat', "There goes my dollar. Don't tell Ada I bet on duty."),
  L('2.21', 'amos', 'amazed', "I won. I never won anything. Give it here, I want to look at it."),
  L('2.22', 'pruitt', 'a shout with no fear in it', 'Riders! Back for the horses! MIND MY FENCE!'),
  L('2.23', 'amos', 'shouting, flat on his face', "Keep low! I'm told that's the trick of it!"),
  L('2.24', 'amos', 'out of breath, checking himself for holes', "You all right? I'm all right. I believe I shot my own hat."),
  // the rim
  // walking home by the rim with him
  L('2.25', 'amos', 'easy, walking', "Come by the rim. It's longer. Nobody's ever shot at me on the long way."),
  L('2.26', 'amos', 'walking, a little shy of it', "I put folk's names down as they come through. Somebody ought to. I'm on my second book."),
  L('2.27', 'amos', 'walking, comfortable', "Thirty years a cook, you learn who's hungry and who's only quiet. I'll do you eggs."),
  L('2.28', 'amos', 'calling after, not put out', "You go on and look. I'll wait. I'm good at it."),
  L('2.30', 'amos', 'quiet for once', 'I stop here most nights. Rest my feet. Look at her.'),
  L('2.31', 'amos', 'puzzled, listening', 'Huh. She usually has more to say than that.'),
  L('2.32', 'amos', 'gently', 'Somebody you know, down there?'),
  L('2.33', 'player', 'after a moment', 'Used to be.'),
  L('2.34', 'amos', 'not pushing', "Well. Coffee's on at six. I'll do the talking."),
  K('2.40', 'larkin', 'approving, hiding it', 'Pruitt sent word by her boy. Said you shot well and swore worse. Both are useful.'),
  K('2.41', 'larkin', 'dry', "Week's pay in advance. Don't spend it on Mags's whiskey; it'll strip the bluing off those Navies."),

  // ------------------------------------------------------------ 3. The Lazy K
  K('3.01', 'larkin', 'thinking aloud', "Rider came in off the east road with an arrow in his hat. Tin Hand don't use arrows. They want us to think it's somebody else."),
  K('3.02', 'larkin', 'level', "Walt Kessler's holed up at the Lazy K with his girl and a scattergun. Crowe wants his deed."),
  L('3.03', 'larkin', 'she has seen what this is about', "You keep looking down that canyon. You'll need a horse for it, and a friend with a rifle. Walt has both."),
  L('3.04', 'amos', 'proud', "I'd come, only somebody has to mind the jail. There's nobody in it. That's how I know I'm good at it."),
  L('3.05', 'larkin', 'short', 'East past the Needles. Cross the Longrope to the Lazy K.'),
  L('3.10', 'kessler', 'gravel, proud, reloading', "Still standing, by God. That foreman's got my deed. He held a gun on June till I signed it."),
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
  L('4.05', 'amos', 'happy, cards held all wrong', 'There you are. I saved you a chair.'),
  // the porch
  L('4.10', 'jim', 'raking it in without looking', 'House takes the dollar.'),
  L('4.11', 'player', 'quiet, starting to stand', 'That came off the bottom.'),
  L('4.12', 'amos', 'easy, kind; a hand on your sleeve', "Let it go. It's only a dollar."),
  L('4.13', 'amos', 'over his shoulder, going', "Come on. I'll get my hat. Ada's burning supper."),
  L('4.14', 'jim', 'the same voice as before; the next card', 'Bets, please.'),
  // after
  // over his hat in the street, before 4.14, and two seconds of nothing after it (skipped: over the two men standing there)
  L('4.19', 'larkin', 'hardly a voice', 'Amos.'),
  L('4.20', 'larkin', 'very level', "The county pays forty for him. It's on the poster."),
  L('4.21', 'player', 'looking at it', 'Forty.'),
  L('4.22', 'larkin', 'not understanding', "It's not enough?"),
  L('4.23', 'player', 'flat', "It's exactly enough."),
  L('4.24', 'larkin', 'putting a small book in her coat', 'Amos had four dollars, a coffee pot and this book. You can have the pot. The book stays with me.'),
  K('4.25', 'larkin', 'cold', 'Jim had friends with tin on their chests. They know your face now. Good. Let them come up the street one at a time.'),

  // ------------------------------------------------------------ 5. The Brass Bell
  K('5.01', 'larkin', 'dry, disbelieving; reading it twice', 'Jim had a letter on him. Paid out of the mission. Signed with a cross and a dollar sign, if you can credit that.'),
  L('5.02', 'larkin', 'level, disgusted', 'Silas Mourn. Calls himself the Deacon. Sells drifters and debtors to the Tin Hand mines and rings the bell to count them.'),
  L('5.03', 'player', 'slowly', 'Fort Mercy. Last year. He promised forty days.'),
  L('5.04', 'larkin', 'level, certain; filing that away', 'Bring me his book. If it shows he sold those people, I can hang him.'),
  L('5.05', 'larkin', 'short', 'Boot Hill, southwest across the mesa. Brother Ignacio will be among the crosses. He usually is.'),
  K('5.10', 'ignacio', 'soft, slow', 'You have come about the bell. Everyone who comes up this hill alive has come about the bell.'),
  K('5.11', 'ignacio', 'ashamed', 'The gate key is under the altar stone in the little chapel. I hid it from him. God forgive me, I hid it from everyone.'),
  K('5.12', 'player', 'plain', 'And past the gate?'),
  L('5.13', 'ignacio', 'the hardest thing he has to say', 'His flock. They were my flock first. Be quick with them. It is the only mercy left.'),
  // the tower
  L('5.20', 'deacon', 'warm, a real preacher, counting', 'Fifty-nine. Sixty.'),
  L('5.21', 'deacon', 'delighted, as to an old parishioner', 'Fort Mercy. Forty dollars. I never forget a signature.'),
  L('5.22', 'player', 'very quiet', 'You said it was a work note.'),
  L('5.23', 'deacon', 'kindly', "I said you should read it, friend. They never do."),
  // the office
  L('5.30', 'larkin', 'quiet, nearly wondering', 'The bell stopped. I keep listening for it.'),
  L('5.31', 'player', 'low, set on it; putting money on the desk', "Here's the forty. Get Sam out."),
  L('5.32', 'larkin', 'gently, for her', "Put it away. It says sold. It doesn't say owed."),
  L('5.33', 'larkin', 'level; the pause is the line', "I read the whole line. Both ends of it. You can tell me about it, or you can go to work."),
  L('5.34', 'larkin', 'decided, back to business; after no answer', "Everything goes down the Long Drop. Emmett Wicks has been sitting on a key to the lift house. Go and see him."),

  // ------------------------------------------------------------ 6. The Long Drop
  L('6.01', 'wicks', 'nervous, fussy, caught out', 'The lift key? They changed the locks after your ride. Sent me one in case of fire. Nobody asked.'),
  L('6.02', 'wicks', 'reading a wire, careful of every word', 'From Crowe, at six. Count is short. Stop. Keep them below.'),
  L('6.03', 'wicks', 'fond of it, worried by it', 'And Old Jubal in Perdition, every day for a month. Wyrms rising, stop. Send powder. Mind the winding man.'),
  K('6.04', 'wicks', 'exact', 'Down the Long Drop, then up to the bench. Perdition is the town with no one in it. Jubal is the no one.'),
  L('6.10', 'sato', 'dry; glad to see you, and hiding it', 'You again. Dry, this time. The winding man gave me my four dollars back. He was crying. I kept two.'),
  K('6.11', 'sato', 'practical', 'Perdition is up the bench trail, north side of the river. Walk on the ties, not between. The wyrms listen to the gravel.'),
  L('6.20', 'jubal', 'cracked, gleeful, listening with his feet', "Feel that? No. You got boots on. They're circling the town. Get me three, and get me spoor where they come up."),
  K('6.21', 'jubal', 'an expert at last', 'Spoor is glass. Sand melted where a wyrm came up. Warm is fresh. Fresh is bad news, but it reads good.'),
  L('6.22', 'jubal', 'urgent, a hoarse call; after you', "When she's under you, stand still! She can't see. She counts feet!"),
  K('6.30', 'jubal', 'awed, delighted', 'Warm. Warm as a biscuit. Twenty years I been saying it and nobody listens to a man with no teeth.'),
  K('6.31', 'jubal', 'the glee gone out of it', "They ain't rising. They're running. Something down below is waking up, and every wyrm in this canyon is getting out of its road."),
  L('6.32', 'jubal', 'quick, pointing', "And Crowe's digging toward it, with every soul he could buy. You want to stop him, see Rosa Vega on the river. You'll need a rope."),

  // ------------------------------------------------------------ 7. Rope and Iron
  K('7.01', 'rosa', 'dry, amused, coiling a rope', 'Jubal sent you. He sends me everyone who cannot get onto a moving train. Which is everyone.'),
  K('7.02', 'rosa', 'proud of it; half a threat', "This is my father's reata. Sixty feet of rawhide. You will not lose it, or I will rope you and drag you to Sonora."),
  L('7.03', 'rosa', 'lightly, and not lightly', "You read the preacher's book. Was there a Vega in it?"),
  L('7.04', 'player', 'plain', 'Mateo Vega.'),
  L('7.05', 'rosa', 'a breath first, then brisk; back to work', 'My cousin. He owed for a mule. So. Posts first, then the bluff, then a man on a horse.'),
  K('7.10', 'rosa', 'teaching', 'Throw where it will be, not where it is. The post will not move. It is still good practice for patience.'),
  K('7.11', 'player', 'plain', 'And the riders?'),
  L('7.12', 'rosa', 'flat, looking downriver', "Widow's Bend. They ride in threes and look at the river. Take one from the saddle and the others will forget how to ride."),
  K('7.20', 'rosa', 'delighted', 'He came off like a sack of beans. Bueno. My father would have laughed for a week.'),
  K('7.21', 'rosa', 'warm, brisk', 'Keep the reata. Kenji Sato at the halt wants his train back, and now you have a way onto it.'),

  // ------------------------------------------------------------ 8. Running the Gauntlet
  K('8.01', 'sato', 'exact, bitter', 'Every ninety seconds she comes out of the east tunnel. Every ninety seconds I count the cars and think about my rails.'),
  K('8.02', 'sato', 'level', 'Boiler Bess Maddox drives. She stokes with a maul and she will hit you with it. Get the throttle key off her and the engine is ours.'),
  L('8.03', 'sato', 'quietly; he knows who is in the cab', "She's never stopped at the Halt. Board at Widow's Needle. She slows on the bend."),
  K('8.04', 'sato', 'exact', "Widow's Needle. Ride parallel, match her speed, then the rope or the jump. Guards ride the roofs with coach guns."),
  K('8.05', 'player', 'plain', 'And once Bess is down?'),
  K('8.06', 'sato', 'dry', 'Open the throttle and do not stop for the camps. They will shoot. Trains are bigger than bullets.'),
  L('8.10', 'bess', 'bellowing, truly pleased', "You again! You still haven't got a ticket!"),
  L('8.11', 'bess', 'bellowing over steam, enjoying it', 'Feel that? Ninety pounds of steam! I built that up for you!'),
  L('8.12', 'bess', 'winded, not enjoying it now', "All right. All right! Now I'm working!"),
  L('8.20', 'sato', 'quiet, something let go', 'I heard you call him. Did he answer?'),
  L('8.21', 'player', 'flat', 'The cuff was open. There was nobody in it.'),
  L('8.22', 'sato', 'careful; giving what he can', "Somebody knows where he went. I'll keep her rolling. A train standing still is a building. They can take a building."),

  // ------------------------------------------------------------ 9. The Hanging Houses
  L('9.01', 'rosa', 'dry, thoughtful; turning a tin pail over', 'There was a lunch pail in the coal tender. A name in Chinese, and a mine company number.'),
  L('9.02', 'rosa', 'level', "Crowe's engineer. Wen Li. Ma Hobb keeps her in the Hanging Houses, up in the west wall."),
  L('9.03', 'rosa', 'fond, light; unfolding a map', 'Mateo hauled powder for Ma one summer, before the mule. He drew this. Do not trust the third ladder.'),
  K('9.04', 'rosa', 'brisk', 'In from the rim and down. Lookouts on every ledge. They see the river, not the sky above them.'),
  K('9.05', 'player', 'plain', 'And Ma Hobb?'),
  K('9.06', 'rosa', 'dry', 'She has buried three husbands and blown up a fourth. She will not run. Stand where her kegs are not.'),
  L('9.10', 'hobb', 'sweet, a hostess', "Wipe your feet. This is somebody's home."),
  L('9.11', 'hobb', 'a sharp shout over her shoulder', 'Junior! Company! Bring the big sticks!'),
  L('9.12', 'hobb', 'cheerful, done with housekeeping', 'Oh, well. I never liked this house.'),
  L('9.15', 'wen', 'hoarse, precise, blinking', 'Ma took my spectacles. Is that rifle spoken for?'),
  K('9.20', 'rosa', 'amused, impressed', 'Wen Li walked past me with a rifle on her shoulder and said thank you in three languages. She is going home to the mines.'),
  L('9.21', 'rosa', 'careful with it', 'Wen saw them bring the stoker down. Morning after somebody tried for the cab. Was that you?'),
  K('9.22', 'player', 'quiet, after a moment', 'Yes.'),
  L('9.23', 'rosa', 'gently', 'They took Wen out by train a week later. Go see Larkin.'),

  // ------------------------------------------------------------ 10. Going Down
  L('10.01', 'larkin', 'dry, reading aloud; a scrap of paper', 'A token came up the Consolidated shaft in a lunch pail, with a note. Tell the drifter Candlewick. Signed, Agnes.'),
  L('10.02', 'larkin', 'uneasy, dry about it', "Wen Li made it home. Home's four hundred feet under my boots, apparently. I never liked to think about it."),
  L('10.03', 'larkin', 'dry', 'Take this token to Number One Shaft. Bring Wen her spectacles.'),
  L('10.04', 'larkin', 'short', 'The Number One Shaft, by the livery. Candlewick is the lamps at the bottom.'),
  L('10.10', 'crowe', 'calm, close, pleasant, down a speaking tube', "That you, drifter? Forty dollars, wasn't it? I'd have gone to fifty."),
  L('10.11', 'crowe', 'calm, close, paying a compliment, down a speaking tube', "I've nothing against you. You sold me a good stoker."),
  L('10.12', 'crowe', 'calm, close, helpful, down a speaking tube', 'Mind the lamp. It goes out about there.'),
  K('10.20', 'agnes', 'flat, warm under it, sizing you up', "So you're the drifter. You're bigger in Wen's story. Everyone is."),
  L('10.21', 'player', 'low, still in the dark of it', 'Five knocks. In between, long, short, short, long.'),
  L('10.22', 'agnes', 'plain; she has never thought it was remarkable', "That's the deep crew, asking who's alive. They've knocked it that way since spring. Somebody taught them."),
  L('10.23', 'agnes', 'plain, firm; it is a rule of the house', "You knock back, whoever you are. Everybody counts. That's how."),
  K('10.24', 'agnes', 'brisk', "She's at the far lamp, squinting. Ma Hobb took her eyes. Tell me you've got them."),
  K('10.30', 'wen', 'precise, then not', 'Hold still. I can see you. Oh. You look more tired than you sounded.'),
  L('10.31', 'player', 'low, getting it out', 'We tossed a coin. Loser worked off my debt. I lost. It came down tails. I said heads.'),
  L('10.32', 'wen', 'no comfort, no cruelty', 'I am an engineer. I have work. Do you want it?'),
  L('10.33', 'wen', 'exact, fast; this is what she is good at', 'Every shaft I surveyed bends to one point under the south mesa, and he has them all digging there. Your friend too.'),
  L('10.34', 'wen', 'exact, graver', 'And the pumps have stopped. If the lower galleries flood, there is no way down at all.'),

  // ------------------------------------------------------------ 11. Ore and Thunder
  K('11.01', 'wen', 'exasperated, exact', 'The Pump House is east, on the ore line. The sappers took the valve wheel and dropped it somewhere in the Sump, because they are idiots.'),
  L('11.02', 'wen', 'exact', 'Fit the wheel, open the main. The water goes down. What lives in the lower galleries comes up.'),
  K('11.03', 'player', 'dry', 'So I ride a cart into a flooding mine full of dynamite men.'),
  K('11.04', 'wen', 'perfectly serious', 'Yes. Agnes says the brakes work. Agnes says a lot of things.'),
  K('11.05', 'wen', 'short', 'Ore cart to the Pump House. Lean into the curves or you will be part of the curve.'),
  K('11.06', 'agnes', 'low, listening', "Pumps running yet? I can hear the water from here. I don't like what it's saying."),
  L('11.10', 'player', 'under the breath, counting tags', 'Nine. Ten. Eleven.'),
  K('11.20', 'agnes', 'quiet pride', 'Hear that? Every pump on the Consolidated, thumping like a drum. First time since spring.'),
  L('11.21', 'player', 'plain', 'Eleven tags. They were on a ledge, laid out in a row.'),
  L('11.22', 'agnes', 'flat; she is holding it down', 'The section crew. Crowe stopped these pumps with them still under. He was told. He said water was cheaper than wages.'),
  L('11.23', 'agnes', 'gently', 'Take them to Kenji Sato. He punched those numbers himself.'),
  L('11.24', 'agnes', 'puzzled, not liking it', "Pim's been down behind the water. Came back white as his canary. Says the rock there has scales."),

  // ------------------------------------------------------------ 12. The Mother Lode
  K('12.01', 'wen', 'exact', 'With the pumps on, the deep line is dry. It runs from the south tunnel to Underhalt, and from Underhalt down to where Crowe is digging.'),
  K('12.02', 'wen', 'slower; the numbers frighten her', 'He is not mining. He is excavating. The vein is shaped like a body, coiled. It is warm. Rock is not warm.'),
  K('12.03', 'wen', 'short', 'Take the train. Sato says she is yours. Stop him before he finishes the cut.'),
  L('12.10', 'sato', 'reading each number with a thumb', 'Four. Nine. Twelve. Thirteen. Yes. All eleven.'),
  L('12.11', 'sato', 'very level; it costs him', "I told them the work was safe. Give me a minute. I'll show you the line to Underhalt."),
  K('12.12', 'wen', 'exact', 'Underhalt, then the Deep Workings, then the cavern. His own men guard it, the tinplate ones. They will not break.'),
  K('12.13', 'player', 'plain', 'And Crowe?'),
  L('12.14', 'wen', 'exact; almost pity', 'Steam armour. See the pipes on his back? Aim there.'),
  L('12.30', 'crowe', 'calm, close, through a pipe', 'First shaft in this rock came down on me. They stopped the count on the sixth day. I was under it nineteen.'),
  L('12.31', 'crowe', 'soft; the only tenderness he has', 'Something breathed, back of the rock. Warm. She was the only one that stayed.'),
  L('12.32', 'crowe', 'pleasant again, working', 'What are they to you, up there? I can tell you to the dollar. Every one.'),
  L('12.33', 'player', 'flat', 'I sold Sam.'),
  L('12.34', 'crowe', 'breath and steam, no pleasantness left', "I never wanted the silver! I'm digging her out!"),
  L('12.35', 'crowe', 'going, puzzled, small', 'Is anybody keeping count?'),
  // (the first time he shuts his plate and the lamps go out; Sato is up at the Halt, and could not say it)
  L('12.36', 'crowe', 'pleasant, close, through a pipe, in the dark', "Come away from my lamp posts. I can't see them, with the plate shut."),
  L('12.40', 'sam', 'hoarse; not surprised, a little amused', "You're late."),
  L('12.41', 'player', 'at once, before it can be put off', 'The coin. It came down tails. I said heads.'),
  L('12.42', 'sam', 'easy; it has been easy for a year', 'I know. I was looking right at it.'),
  L('12.43', 'player', 'barely', 'Then why did you go?'),
  L('12.44', 'sam', 'teasing, warm, out of breath', "You'd have been dead in a week, down here. You never could keep time."),
  L('12.45', 'sam', 'brisk; there are people waiting', "Help me with the gate. I'll count."),
  L('12.50', 'sam', 'out of breath, sure', 'Wen! There you are. Forty-nine, counting me.'),
  L('12.51', 'sato', 'very quiet', 'Nobody move your feet.'),
  L('12.52', 'sam', 'low', "The whole rock's breathing. She's awake, and she's between us and the road out."),

  // ------------------------------------------------------------ 13. The Silver Queen
  L('13.01', 'sato', 'exact', 'The two rear cars are empty. I walked them myself. She may have those.'),
  L('13.02', 'sato', 'exact, faster', "She's under the whole loop. Stop on dirt and we're dead. Use Crowe's key. Throw the points for the high trestle."),
  K('13.03', 'sato', 'a small, terrible joy', 'Ride the roofs. Rifle, dynamite, whatever you have. I will drive. I have always wanted to drive.'),
  L('13.04', 'sato', 'short', 'Points first, then aboard. She feels the rails.'),
  K('13.05', 'player', 'plain', 'And if she catches the train?'),
  K('13.06', 'sato', 'dry, kind', 'Then you will be the first person to see the Silver Queen up close. Do not let that be the last thing you are.'),
  L('13.07', 'sam', 'quick, sure', "Hit the brass on the empty side! She'll follow the blow!"),
  L('13.10', 'sam', 'shouting along the roofs', "She's gone under! Other side! Get to the other side!"),
  L('13.11', 'sam', 'shouting, hoarse, nearly laughing', "She's right under us! Hold on to something!"),
  L('13.12', 'sato', 'shouting, and it does not suit him', 'The trestle! I am going to stop on the trestle!'),
  L('13.13', 'sato', 'loud, sure, exact', 'There is no ground here. She has to come up. Finish it!'),
  L('13.20', 'larkin', 'reading a name, giving it room', 'Nettie Boone.'),
  L('13.21', 'larkin', 'reading a name, giving it room', 'Lupe Arriaga.'),
  L('13.22', 'larkin', 'reading a name, giving it room', 'Josiah Pell.'),
  L('13.23', 'larkin', 'reading a name, giving it room', 'Mateo Vega.'),
  K('13.24', 'larkin', 'reading a name, giving it room', 'Wen Li.'),
  L('13.25', 'larkin', 'reading a name, giving it room', 'Silvester Crane.'),
  L('13.26', 'larkin', 'reading a name, giving it room', 'Clara Voss.'),
  L('13.27', 'larkin', 'reading a name, giving it room', 'Wilhelmina Fry.'),
  L('13.28', 'larkin', 'reading a name, giving it room', 'Solomon Weiss.'),
  L('13.30', 'sato', 'his own crew; he does not hurry', 'Goro Tanaka.'),
  L('13.31', 'sato', 'his own crew; he does not hurry', 'Michael Keane.'),
  L('13.32', 'sato', 'his own crew; he does not hurry', 'Lee Sing.'),
  L('13.33', 'sato', 'his own crew; he does not hurry', 'Hugh Carrick.'),
  L('13.34', 'sato', 'his own crew; he does not hurry', 'Eusebio Rey.'),
  L('13.35', 'sato', 'his own crew; he does not hurry', 'Kenta Mori.'),
  L('13.36', 'sato', 'his own crew; he does not hurry', 'Asa Birdsong.'),
  L('13.37', 'sato', 'his own crew; he does not hurry', 'John Tallman.'),
  L('13.38', 'sato', 'his own crew; he does not hurry', 'Wong Yat.'),
  L('13.39', 'sato', 'his own crew; he does not hurry', 'Piet de Haan.'),
  L('13.40', 'sato', 'his own crew; he does not hurry', 'Caleb Strong.'),
  L('13.45', 'larkin', 'reading a name she knows by now', 'Samuel Reddick.'),
  K('13.46', 'sam', 'quiet', 'Here.'),
  L('13.50', 'larkin', 'looking up from the page', "There's one more name in this book."),
  K('13.51', 'player', 'the first time it has been said out loud', 'Here.'),
  K('13.60', 'larkin', 'low, level, getting used to it', 'Heard the whistle from Main Street. Then the trestle. Then nothing, for a long time. Then the whistle again.'),
  K('13.61', 'larkin', 'dry, nearly warm', 'A dollar a day. I owe you for a few months, by my count. Stay on, drifter. The mesa could stand a little more law.'),

  // ------------------------------------------------------------ 14. In town, whenever it happens
  // (the raid, extras/happenings.ts: which end of Main Street to face, before anybody is in it)
  L('14.01', 'mags', 'a shout from her own door', 'Here they come! Depot end!'),
  L('14.02', 'mags', 'a shout, faster', "More of 'em! Top of the street!"),
  L('14.03', 'mags', 'a shout, nearly enjoying it', "That's their sergeant! Both ends, drifter!"),

  // ------------------------------------------------------------ 21 to 35. The side quests, 41 to 44. The activities
  // (offer from .01, asked again .10, hand-in from .20; the mood is all direction, in three words)
  // 21. Dead Air
  L('21.01', 'wicks', 'precise, wounded, fussy', 'The west wire went dead at four minutes past six. Dead, not quiet. There is a difference.'),
  L('21.02', 'wicks', 'dry, confiding, prim', 'Somebody cut it on Telegraph Hill. Rustlers, most like. They hate the wire. It talks about them.'),
  L('21.03', 'wicks', 'brisk, exact, fussy', 'Here is a splice. Twist, wrap, solder if you have any. You do not. Twist harder.'),
  L('21.10', 'wicks', 'mournful, exact, dry', 'Top of Telegraph Hill. Follow the poles up. A dead line makes no sound at all. I can hear it from here.'),
  L('21.20', 'wicks', 'soft, relieved, listening', 'Dot dash dot. There. It is talking again. Mostly about cattle prices, but it is talking.'),
  L('21.21', 'wicks', 'stiff, embarrassed, quiet', 'Do not tell Larkin I cried. It was the solder fumes.'),
  // 22. Old Scratch
  L('22.01', 'tobias', 'level, grave, wary', "There's a coyote on the stage road the size of a yearling. Grey in the muzzle. Smart."),
  L('22.02', 'tobias', 'low, plain, angry', 'Folks call him Old Scratch. He runs the teams till they bolt, and a horse with a broken leg is a dead horse.'),
  L('22.03', 'tobias', 'tired, quiet, plain', "I'm tired of burying them."),
  L('22.10', 'tobias', 'low, warning, steady', "He hunts by the north trailhead. Don't let him get behind you. He'll try."),
  L('22.20', 'tobias', 'hushed, awed, plain', "That's him. Lord. He was bigger alive."),
  L('22.21', 'tobias', 'warm, easy, proud', "Spurs. Jinglebobs. A horse hears you coming and knows it's a friend."),
  // 23. Stampede!
  L('23.01', 'kessler', 'gruff, watchful, slow', "Cattle know weather before the sky does. They don't like this weather. Ground's humming."),
  L('23.02', 'kessler', 'gruff, short, practical', "They'll run. Ride the lead steer's shoulder and turn them off the rim. Then find what's under my grass."),
  L('23.03', 'player', 'short, puzzled, plain', 'Under?'),
  L('23.04', 'kessler', 'low, slow, listening', 'Under. Feel it?'),
  L('23.10', 'kessler', 'gruff, dry, short', "Lead steer has one horn. Ride on his left. Go over the rim and I'm keeping the horse."),
  L('23.20', 'kessler', 'grim, low, disgusted', 'Wyrms. On my range. Little ones, but little ones grow.'),
  L('23.21', 'kessler', 'gruff, grudging, warm', "June says you sat that horse like you were born on it. She doesn't say that. Don't let it go to your head."),
  // 24. Unquiet Graves
  L('24.01', 'ignacio', 'soft, sorrowful, slow', 'They come with picks and lanterns. They take the gold from the teeth and the lockets from the necks.'),
  L('24.02', 'ignacio', 'gentle, rueful, plain', 'I cannot stop them. I can only pray, and they are not listening to prayer. Perhaps they will listen to you.'),
  L('24.10', 'ignacio', 'quiet, gentle, watchful', 'The vultures follow them, friend. Where the birds circle, the digging is fresh.'),
  L('24.20', 'ignacio', 'soft, tender, certain', 'I will put the lockets back. I know which grave each one came from. I know all of them.'),
  L('24.21', 'ignacio', 'dry, gentle, smiling', 'Take these. Medicine is a kind of prayer that works more often.'),
  // 25. Something Ate the Wire
  L('25.01', 'wicks', 'precise, baffled, fussy', 'The Needles line. Dead again. Not cut. The lineman says the poles are chewed.'),
  L('25.02', 'wicks', 'prim, doubtful, dry', 'He also says you can ride that wire, on a pulley, down to the flats. He says it every time he is drunk.'),
  L('25.03', 'wicks', 'polite, curious, prim', 'Splice it, please. Then try the wire. I would like to know if he is lying. For the record.'),
  L('25.10', 'wicks', 'exact, uneasy, short', 'The tallest spire. Vultures on the poles, and something that chews.'),
  L('25.20', 'wicks', 'startled, prim, troubled', 'You rode it? It holds? Then the lineman was telling the truth. That troubles me deeply.'),
  L('25.21', 'wicks', 'resigned, exact, dry', 'Wyrmlings, chewing poles. I shall wire that to the Territory. They will think I am drunk too.'),
  // 26. The Hollis Place
  L('26.01', 'pruitt', 'tart, fond, worried', 'My sister married a Hollis. Fool thing to do. She was always the romantic. They live up on the High Rim.'),
  L('26.02', 'pruitt', 'tight, plain, worried', "They come down for flour every month. Not this month. And there's Tin Hand riflemen on the south road."),
  L('26.03', 'pruitt', 'stern, braced, plain', 'Go up. If it is bad, tell me plain. I do not need it softened.'),
  L('26.10', 'pruitt', 'tart, fond, short', 'South Mesa, past the trailhead. The house with the blue door. Ruth painted it. Of course she did.'),
  L('26.20', 'pruitt', 'shaken, relieved, low', "In the cellar. All of them. Ruth had the children singing hymns so they wouldn't hear the shooting."),
  L('26.21', 'pruitt', 'gruff, moved, stern', 'I have nothing worth giving you for that. Take this anyway, and do not argue with me.'),
  // 27. Powder Keg
  L('27.01', 'mags', 'level, grim, brisk', "Deacon's dead and the Tin Hand are sore about it. They're coming up Main Street with powder tonight."),
  L('27.02', 'mags', 'stubborn, dry, proud', "This saloon burned twice and I built it twice. I'm too old for a third time and too stubborn to leave."),
  L('27.03', 'mags', 'brisk, wry, bossy', "Stand on my porch. Shoot anything with a lit fuse. I'll be at the door, shouting which end."),
  L('27.10', 'mags', 'brisk, dry, sure', 'Depot end first. After that, listen for me. Any that run will run for Stagecoach Draw.'),
  L('27.20', 'mags', 'winded, dry, proud', "Windows, piano, roof. All still here. In this business, that's a win."),
  L('27.21', 'mags', 'loud, warm, tired', 'Drinks on the house. Somebody get me a broom.'),
  // 28. Old Thunder
  L('28.01', 'jubal', 'cracked, thrilled, low', "Old Thunder's up. On the High Rim, in the open, sunning hisself like a lizard on a woodpile."),
  L('28.02', 'jubal', 'cracked, bitter, dry', 'Took my partner first, then my mule. I liked the mule better. Forty years I been waiting.'),
  L('28.03', 'jubal', 'fierce, quiet, cracked', 'He never did scare easy. Go kill him. Bring me back a tooth to look at.'),
  L('28.10', 'jubal', 'low, warning, cracked', "When the rim shakes, that ain't you. Keep your powder dry and your feet moving."),
  L('28.20', 'jubal', 'hushed, slow, cracked', "That's his. Big as my arm. Forty years."),
  L('28.21', 'jubal', 'quiet, puzzled, plain', "I thought I'd feel better. I feel old."),
  L('28.22', 'jubal', 'gruff, wry, kind', "Here, take the money. I was saving it for his funeral, and he don't need one now."),
  // 29. The Devil's Staircase
  L('29.01', 'tobias', 'low, angry, plain', "They took my string. Six good horses, driven down the Devil's Staircase into the Draw."),
  L('29.02', 'tobias', 'worried, level, plain', "There's cougars on that trail now, and riflemen on the switchbacks. I can't get down to my own horses."),
  L('29.03', 'tobias', 'steady, dry, asking', "Clear it for me, all the way to the bench. Then I'll go down for them. I'll walk, thank you."),
  L('29.10', 'tobias', 'steady, plain, helpful', "Head of the Draw is out west, past Telegraph Hill. Follow it down till you're on the bench."),
  L('29.20', 'tobias', 'delighted, warm, relieved', "All six, stood on the bench like they'd paid for it. Even the grey, and the grey hates everybody."),
  L('29.21', 'tobias', 'warm, generous, insistent', 'Pick something. No, pick the better one. I insist.'),
  // 30. The First Survey
  L('30.01', 'wicks', 'proud, precise, quiet', 'My father carried the chain on the first survey. Twenty brass caps, from the High Rim down into the mines.'),
  L('30.02', 'wicks', 'prim, indignant, exact', "Crowe's men have been prying them up. They think they mark silver. They mark distance."),
  L('30.03', 'wicks', 'hopeful, exact, prim', 'Find ten, and the survey stands. Find twenty, and I will put your name on the map.'),
  L('30.10', 'wicks', 'dry, rueful, exact', 'High places and deep ones. My father did not set them anywhere easy. He was not an easy man.'),
  L('30.20', 'wicks', 'thrilled, breathless, counting', 'Ten. Ten! The survey stands.'),
  L('30.21', 'wicks', 'quiet, wistful, wry', 'This was his. The brass for the plumb line. It always pointed true. I never needed it. I never go anywhere.'),
  // 31. Wyrm Weather
  L('31.01', 'jubal', 'cracked, gleeful, sniffing', "Smell that? Dust storm coming up the Sorrow. Can't see your hand in it. Wyrms love it."),
  L('31.02', 'jubal', 'eager, cracked, quick', "Big ones come up in the dust. I want teeth. Three. I'm learning their age by the rings."),
  L('31.03', 'player', 'flat, dry, doubtful', 'In a dust storm.'),
  L('31.04', 'jubal', 'gleeful, impatient, cracked', "That's when they're up, ain't it? Tie a bandana on. Tie two."),
  L('31.10', 'jubal', 'low, knowing, cracked', "Widow's Needle, down on the canyon floor. Stand on rock, not sand. Sand talks to them."),
  L('31.20', 'jubal', 'hushed, uneasy, slow', "Rings like a tree. This one's eighty. This one's a hundred. The old ones are coming up. Running from deeper."),
  L('31.21', 'jubal', 'wry, kind, cracked', 'Here. Made a charm from one, years back. Wyrms smell it and think twice. Mostly once.'),
  // 32. Gate Rock
  L('32.01', 'rosa', 'flat, exact, watchful', 'Gate Rock. The camp at the west ford. Bruisers in full tin, and lookouts on the cliff with buffalo guns.'),
  L('32.02', 'rosa', 'dry, serious, level', 'They keep the trestle powder there. If the trestles go, the canyon belongs to whoever has wings.'),
  L('32.03', 'rosa', 'light, dry, pointed', 'Light it. Then leave quickly. Quickly is very important in this plan.'),
  L('32.10', 'rosa', 'brisk, exact, practical', 'Lookouts first, or they pin you on the ford. Then the big ones. Then the powder, and run.'),
  L('32.20', 'rosa', 'delighted, laughing, warm', 'I heard it from here. The river jumped. The fish will be talking about it for years.'),
  L('32.21', 'rosa', 'quiet, wry, confiding', "Here. It was my father's. It is too heavy for me, and I have never told anyone that."),
  // 33. The Hanged Judge
  L('33.01', 'ignacio', 'soft, grave, slow', 'Judge Whitcomb hanged forty men in Perdition. Then the town hanged him. Then the town died.'),
  L('33.02', 'ignacio', 'low, grave, uneasy', 'Now he stands at the gallows at dusk and calls the living out to draw. None has won.'),
  L('33.03', 'ignacio', 'gentle, grave, plain', 'I do not know what he is. I know he should rest. Go to Perdition, friend.'),
  L('33.10', 'ignacio', 'quiet, exact, warning', 'He keeps the old rules. Ten paces, the bell, the draw. Do not look at the rope.'),
  L('33.20', 'ignacio', 'soft, rueful, relieved', 'He rests. I said a Mass for him. Someone should have, the first time.'),
  L('33.21', 'ignacio', 'dry, gentle, smiling', 'The Bible says nothing about whiskey. I asked Mags. She says this is the good kind.'),
  // 34. Where Buttercup Sings
  L('34.01', 'pim', 'excited, quick, bright', "There's a cave past the Sump that sings back when Buttercup does! Agnes says I'm not allowed to go."),
  L('34.02', 'pim', 'sly, hopeful, bright', "You could go. You're a real gunfighter. Agnes didn't say anything about real gunfighters."),
  L('34.03', 'pim', 'torn, quick, earnest', "Take Buttercup. No, wait. I'll hold Buttercup. You go. Tell me everything."),
  L('34.10', 'pim', 'hushed, excited, listening', "Down past the Sump. Listen! There! That's not an echo. Echoes don't sing in a different key."),
  L('34.20', 'pim', 'amazed, breathless, bright', 'Silver? Growing on the walls, like a plant? And bats bigger than Buttercup?'),
  L('34.21', 'pim', 'solemn, proud, earnest', "Here. Buttercup dropped this feather. It's lucky. She has never once died."),
  // 35. The Widowmaker
  L('35.01', 'wen', 'exact, grave, level', 'The miners call it the Widowmaker. A silverback, but older. It has learned the shift bells.'),
  L('35.02', 'wen', 'exact, cold, certain', 'It comes when the cage comes down. Three men last week. I have worked out where it surfaces next.'),
  L('35.03', 'wen', 'short, level, serious', 'Be there first.'),
  L('35.10', 'wen', 'exact, dry, calm', "Deep Workings, lower gallery. It hunts by vibration. Stand still until you shouldn't."),
  L('35.20', 'wen', 'plain, satisfied, exact', 'I was right. I am rarely wrong.'),
  L('35.21', 'wen', 'exact, dry, kind', 'Agnes paid the bounty out of the payroll. She says not to mention it. I am mentioning it.'),
  // 41. Fitch's Gallery
  L('41.01', 'fitch', 'dry, easy, proud', 'Tin ducks, tin outlaws, and one tin deacon. The Methodists complain about him. He scores highest.'),
  L('41.02', 'fitch', 'dry, patient, sure', 'Shoot a full round. Then shoot it again and beat yourself. That is the whole of the art.'),
  L('41.10', 'fitch', 'dry, easy, short', 'Gallery is round the side. Forty seconds a round. Do not hurry, and do not dawdle.'),
  L('41.20', 'fitch', 'dry, grudging, amused', 'Not bad. Not good. But not bad. Come back when it is good.'),
  // 42. Round the Rim
  L('42.01', 'june', 'cocky, bright, quick', "Round the rim and back. Pa's fence, the Sisters, the dry wash, home. Nobody's beaten me since spring."),
  L('42.02', 'june', 'teasing, dry, bright', "You got a horse off Pa. Let's see if you know which end goes first."),
  L('42.10', 'june', 'brisk, easy, sure', 'Start is under the big sign. Lean into the turns. The horse does the rest.'),
  L('42.20', 'june', 'surprised, grudging, dry', "Huh. You can ride. Don't tell Pa. He'll want you breaking colts."),
  L('42.21', 'june', 'airy, proud, teasing', 'Same time tomorrow. I was going easy.'),
  // 43. Pump in Rhythm
  L('43.01', 'sato', 'exact, dry, quiet', 'To the east portal and back, before the train comes round. The handcar does not care how strong you are.'),
  L('43.02', 'sato', 'rhythmic, patient, exact', 'Down, up. Down, up. In rhythm, not in anger. Anger stalls it. And then the train arrives.'),
  L('43.10', 'sato', 'exact, short, calm', 'The handcar is at the Halt. The train comes every ninety seconds. Count.'),
  L('43.20', 'sato', 'dry, pleased, quiet', 'Good. You only shouted at it twice. My first crew shouted the whole way.'),
  // 44. Faster Than a Fuse
  L('44.01', 'pim', 'proud, excited, quick', 'Agnes timed me! Candlewick to the Pump House before a fuse burns down. Nobody has beaten me.'),
  L('44.02', 'pim', 'excited, earnest, quick', "You have to lean on the curves or the wheels come up! Lean the way it's turning. Agnes says that's science."),
  L('44.10', 'pim', 'bold, quick, bright', "The cart's at the top of the line. Climb in, push off, and don't touch the brake. The brake is for cowards."),
  L('44.20', 'pim', 'a delighted yell, breathless', 'WHOA. You were so fast your hat came off. Did your hat come off? It should have.'),

  // ------------------------------------------------------------ 51 to 57. The bosses, 61 to 63. Common foes
  // (from .10 on a boss is only passing the time: not said while anybody else is speaking, heard.ts idleTalk.
  //  The common ones are over the head and in no subtitle: game/mobs/shouts.ts)
  // 51. The Deacon
  L('51.01', 'deacon', 'a ringing, joyful shout', 'The bell calls my flock home!'),
  L('51.02', 'deacon', 'shouting, fervent, merciless', 'Ashes to ashes, drifter!'),
  L('51.04', 'deacon', 'shaken, small, lost', 'Who... who stopped the bell?'),
  L('51.05', 'deacon', 'shouting, breaking, wild', 'Let it come down. Let it ALL come down!'),
  L('51.10', 'deacon', 'warm, sorry, fatherly', 'Another lost lamb.'),
  L('51.11', 'deacon', 'warm, preaching, sure', 'The silver hungers, and the Lord provides.'),
  L('51.12', 'deacon', 'gentle, preaching, slow', 'Every bell tolls for somebody.'),
  L('51.13', 'deacon', 'kind, patient, chilling', 'Repent, and I will make it quick.'),
  L('51.14', 'deacon', 'warm, amused, preaching', 'Blessed are the meek. You are not meek, friend.'),
  // 52. Boiler Bess
  L('52.01', 'bess', 'bellowing, pleased, ready', 'Just you and me now, drifter.'),
  L('52.10', 'bess', 'bellowing, outraged, big', 'Who let YOU aboard?'),
  L('52.11', 'bess', 'bellowing, taunting, big', 'Get past my boys first!'),
  L('52.12', 'bess', 'bellowing, proud, fierce', "You ain't touchin' my footplate!"),
  L('52.13', 'bess', 'bellowing, bossy, impatient', 'Boys! Earn your pay!'),
  L('52.14', 'bess', 'roaring with laughter, pulling away', 'This half is mine!'),
  L('52.15', 'bess', 'shouting, dismayed, further and further off', "No! No, no! That's MY trick!"),
  // 53. Ma Hobb
  L('53.01', 'hobb', 'sweet, false, certain', 'Honey, you come to the wrong house.'),
  L('53.10', 'hobb', 'a bright, bossy shout', 'Company, boys!'),
  L('53.11', 'hobb', 'a cheerful, careless shout', 'Mind the powder, sugar!'),
  L('53.12', 'hobb', 'a sharp, gleeful shout', 'Kegs!'),
  // 54. Tinplate Crowe
  L('54.01', 'crowe', 'a hard, urgent order', 'Vent the boilers!'),
  L('54.10', 'crowe', 'pleasant, close, weighing', "So. The sheriff's dollar."),
  // 55. The Hanged Judge
  L('55.01', 'judge', 'dry, hollow, formal', 'Court is in session.'),
  L('55.02', 'judge', 'hollow, level, final', 'The sentence is death.'),
  L('55.03', 'judge', 'a hollow, furious shout', "Hang 'em HIGH!"),
  L('55.10', 'judge', 'dry, hollow, formal', 'The accused will rise.'),
  // 56. Gentleman Ash
  L('56.01', 'ash', 'smooth, polite, bored', "A pleasure, I'm sure."),
  L('56.02', 'ash', 'smooth, interested, quiet', 'Ah. Quicker than the rest.'),
  L('56.03', 'ash', 'smooth, cold, polite', 'Let us finish this politely.'),
  L('56.10', 'ash', 'smooth, courteous, light', 'Shall we?'),
  // 57. Lariat Lou
  L('57.01', 'lou', 'shouting, startled, falling', 'Whoa! WHOA!'),
  L('57.02', 'lou', 'shouting, outraged, winded', 'You put me in the DIRT?'),
  L('57.03', 'lou', 'shouting, urgent, bossy', "Tully! Get a rope on 'em!"),
  // 58. What the drifter says to themselves, up again after a third fall to one of the great ones (game/boss-again.ts)
  L('58.01', 'player', 'low, working it out', 'She runs with the front half. Rope over to her, then shoot.'),
  L('58.02', 'player', 'low, working it out', 'That rope on his horn. Catch it, and steer him into his own stones.'),
  L('58.03', 'player', 'low, working it out', 'Keep off her rings, and shoot the kegs while they are beside her.'),
  L('58.04', 'player', 'low, working it out', 'It is the bells. Stop the last one, and he stands and listens.'),
  L('58.05', 'player', 'low, working it out', 'When he ropes me: shoot him, or let his fire burn it through.'),
  L('58.06', 'player', 'low, working it out', 'Keep something solid between us. A lamp post, or his own fallen silver.'),
  L('58.07', 'player', 'low, working it out', 'Ring the brass on the far side. Shoot while her teeth are stuck.'),
  // 61. The Tin Hand
  L('61.01', 'hand', 'a rough, rousing shout', "Tin Hand! Up and at 'em!"),
  L('61.02', 'hand', 'shouting, greedy, glad', 'Double pay for this one!'),
  L('61.03', 'hand', 'shouting, sharp, warning', "Look sharp! We've got one!"),
  L('61.05', 'hand', 'loud, bored, spitting', "Ain't worth it. Back to camp."),
  L('61.06', 'hand', 'a gleeful, rough yell', 'Fire in the hole!'),
  L('61.07', 'hand', 'a quick, urgent yell', 'Heads down, boys!'),
  L('61.11', 'hand2', 'shouting, scornful, harsh', "It's the sheriff's dog!"),
  L('61.12', 'hand2', 'loud, mocking, slow', 'You lost, stranger?'),
  L('61.13', 'hand2', 'shouting, hoarse, eager', 'Over here, boys!'),
  L('61.14', 'hand2', 'shouting, hard, short', 'Drop it where you stand!'),
  L('61.16', 'hand2', 'loud, sour, promising', 'Next time, drifter.'),
  L('61.17', 'hand2', 'a wild, whooping yell', "Ride 'em down!"),
  // 62. Rustlers, grave robbers and claim jumpers
  L('62.01', 'outlaw', 'shouting, wary, quick', 'Company! Spread out!'),
  L('62.02', 'outlaw', 'shouting, hungry, glad', 'Fresh meat!'),
  L('62.03', 'outlaw', 'shouting, greedy, first', 'I get the boots!'),
  L('62.04', 'outlaw', 'loud, tired, spitting', 'Let it go, boys.'),
  L('62.11', 'outlaw2', 'shouting, cold, short', 'Draw!'),
  L('62.12', 'outlaw2', 'loud, drawling, amused', 'Wrong road, friend.'),
  L('62.13', 'outlaw2', 'shouting, hostile, rough', "You ain't from here!"),
  L('62.14', 'outlaw2', 'loud, mocking, lazy', 'Run along, then.'),
  // 63. The Deacon's flock
  L('63.01', 'flock', 'calling out, glad, feverish', 'Come and be counted!'),
  L('63.02', 'flock', 'calling out, glad, feverish', 'Another name for the book!'),
  L('63.03', 'flock', 'calling, mild, blessing', 'Go in peace.'),
  // ------------------------------------------------------------ 71 to 94. Small talk: small-talk.ts
  ...SMALL_TALK.map((s) => L(...s)),
  // ------------------------------------------------------------ 95 to 98. The rooms off Main Street: door-talk.ts
  ...DOOR_TALK.map((s) => L(...s)),
  // ------------------------------------------------------------ 99. The ending (docs/v3/build/ending.md)
  // the answers, in the coach and at the Halt: nobody acts them
  L('99.01', 'here1', 'plain, tired, after a breath', 'Here.'),
  L('99.02', 'here2', 'plain, thin, after a breath', 'Here.'),
  L('99.03', 'here3', 'plain, shy', 'Here.'),
  L('99.04', 'here4', 'plain, rough, deep', 'Here.'),
  L('99.05', 'here5', 'plain, close to tears', 'Here.'),
  L('99.06', 'here6', 'plain, dry, steady', 'Here.'),
  L('99.07', 'here7', 'plain, a breath of a laugh', 'Here.'),
  L('99.08', 'here8', 'plain, very low, gentle', 'Here.'),
  L('99.09', 'here9', 'plain, hoarse, nearly gone', 'Here.'),
  L('99.10', 'here10', 'plain, level, clear', 'Here.'),
  L('99.11', 'here11', 'plain, trying to be steady', 'Here.'),
  L('99.12', 'here12', 'plain, warm, short of breath', 'Here.'),
  L('99.13', 'here13', 'plain, dry, careful', 'Here.'),
  L('99.14', 'here14', 'plain, very quiet, slow', 'Here.'),
  // on the train: she passes beneath, and the coach goes up
  L('99.20', 'sam', 'calling along the roofs, low, listening', "Hear the brass? She's going by underneath."),
  L('99.21', 'nettie', 'up through a window, quick, practical', "Take these. I've no gun to put them in."),
  L('99.22', 'sato', 'loud, exact, not believing it', 'She is lying on my track.'),
  L('99.23', 'here13', 'a teacher over a noise, quite steady', "Not at the window. Look at me. Answer to your names."),
  L('99.24', 'here13', 'calling a name, a teacher', 'Nettie Boone!'),
  L('99.25', 'here13', 'calling a name, a teacher', 'Lupe Arriaga!'),
  L('99.26', 'here13', 'calling a name, a teacher', 'Ruth Ann Tully!'),
  L('99.27', 'here13', 'calling a name, a teacher', 'Clara Voss!'),
  L('99.28', 'here13', 'calling a name, a teacher', 'Patrick Shea!'),
  L('99.29', 'here13', 'calling a name, a teacher', 'Mateo Vega!'),
  L('99.30', 'sam', 'shouting, hoarse, sure of it', 'Knock! Every car! She comes to a knock!'),
  L('99.31', 'sam', 'shouting, fast', "Ring the caboose! There's nobody in it!"),
  // the count: names she has not said before, for those who answer now
  L('99.40', 'larkin', 'reading a name, giving it room', 'Ruth Ann Tully.'),
  L('99.41', 'larkin', 'reading a name, giving it room', 'Patrick Shea.'),
  L('99.42', 'larkin', 'reading a name, giving it room', 'Annie Mackay.'),
  L('99.43', 'larkin', 'reading a name, giving it room', 'Big Otto Kranz.'),
  L('99.44', 'larkin', 'reading a name, giving it room', 'Kit Yarrow.'),
  L('99.45', 'larkin', 'reading a name, giving it room', 'Old Pete Lasker.'),
  L('99.46', 'larkin', 'reading a name, giving it room', 'Bridget Noonan.'),
  L('99.47', 'larkin', 'reading a name, the last of them, softer', 'Will Sorley.'),
  L('99.48', 'wen', 'exact, dry, pleased', 'Here.'),
  // ------------------------------------------------------------ 100. What money buys: want-talk.ts
  ...WANT_TALK.map((s) => L(...s)),
  // ------------------------------------------------------------ 101. What the town says once it has grown: small-talk.ts
  ...GROWN_TALK.map((s) => L(...s)),
  // ------------------------------------------------------------ 102. What is met on the road (game/data/roadside.ts)
  L('102.01', 'amos', 'stopping to watch, pleased', "Look at 'em go. Not a brand on the lot."),
  L('102.02', 'amos', 'slowing, troubled', "That's Tapley's cart. Pins and thread. He never missed my eggs."),
  L('102.03', 'amos', 'quiet, reaching for the book', "I'll put him down. Tapley. One P."),
  L('102.04', 'amos', 'standing easy, looking out', "There's the Mission. Folk used to walk up there singing."),
  L('102.05', 'amos', 'diving flat, indignant', 'Oh, now. Not on the LONG way!'),
  L('102.06', 'amos', 'getting up, brushing his knees', "Well. That's a first. Don't tell Mags."),
  L('102.11', 'mapman', 'calling over, too friendly', 'Friend! You look like somebody who can read a map.'),
  L('102.12', 'mapman', 'low, quick, selling', "Money in the ground, south of here. Ten dollars. I'd dig it myself, but my back."),
  L('102.13', 'mapman', 'pleased, already leaving', 'Two standing stones. Dig between.'),
  L('102.14', 'mapman', 'frightened, backing off', 'I found it! On the ground! Near him. Take it, take it.'),
  L('102.15', 'mapman', 'shrugging, not hurt', "Suit yourself. It'll keep."),
  L('102.21', 'novice', 'a frightened whisper', "Don't shout. Please. I only carried the candles."),
  L('102.22', 'novice', 'whispering, close to tears', 'He wrote me down for a bowl of soup, and gave me the alms key to mind. Is the stair clear?'),
  L('102.23', 'novice', 'breathing out, getting up', "Then I'm going. Before he counts again."),
  L('102.24', 'novice', 'flat, giving it up', 'Here. Take it. I never wanted it.'),
  L('102.31', 'novice', 'glad, still surprised', "It's you! I walked right out. Nobody stopped me."),
  L('102.32', 'novice', 'cool, level', 'You got your key. I got myself out.'),
  L('102.33', 'novice', 'shy, tired', "I was one of his. I ain't now."),
  L('102.34', 'novice', 'proud of it', 'The alms box. All of it. You take half, and I take the rest home.'),
  L('102.35', 'novice', 'moved, brief', "That's a coach fare. Thank you."),
  L('102.41', 'outlaw', 'getting up, gleeful', 'Folk always stop for a dead man!'),
  // ------------------------------------------------------------ 103. The first minute
  L('103.01', 'player', 'low, to nobody, under the wind', "Eight cars. My partner Sam's chained in the first."),
  L('103.02', 'nettie', 'calling up through a window, urgent, hoarse', "You on the roof! The engine's up front! Move!"),
  L('103.03', 'hand', 'shouting over wind, eager', "Froze stiff, that one! I'm coming over!"),
  // ------------------------------------------------------------ 104. Those the train brought home, in town
  ...HOME_TALK.map((s) => L(...s)),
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
