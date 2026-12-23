// The spoken script, as data. The subtitles, the talk window and the voice
// maker all read these same lines, so a word changed here changes in all three
// (tools/story/lines.ts prints them for the voice maker and the clock).
//
// All thirteen quests are here. `keep` marks a line of V2's that stays word
// for word. `mood` is the direction for whoever says it: close, tired, amused;
// nobody plays the joke, and nobody puts on an accent. `secs` is the timed read
// (tools/story/clock.py, macOS `say` at 165 words a minute, plus a breath).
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
  hobb: 'Ma Hobb',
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
