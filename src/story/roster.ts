// The Deacon's book: everyone the mine bought. Sixty names and yours.
//
// 49 are alive when Crowe falls; eleven are Sato's section crew, left under the
// water when he stopped the pumps. `lamp` is the hook a lamp hangs on, not a
// count (hooks run on from the old company's). `owed` is what each was sold
// for. It is shown once, on the page of the ledger, and after that nobody but
// Crowe talks about price. `line` is theirs: on the platform, at the Halt
// afterwards, or on the page. docs/v3/STORY.md section 7 has the rules.

export interface Bought {
  name: string;
  trade: string;
  owed: number;
  lamp: number;
  line: string;
  /** Sato's crew: read out, and nobody answers. */
  dead?: boolean;
  /** Ada reads this one aloud at the Halt; the rest roll by. */
  aloud?: boolean;
  /** In the coach on the first night. */
  coach?: boolean;
}

type Row = [name: string, trade: string, owed: number, line: string, tag?: 'aloud' | 'coach' | 'coach aloud'];

const LIVING: readonly Row[] = [
  ['Nettie Boone', 'laundress', 22, "I told you to get down, and you got down. That's more than my husband ever did.", 'coach aloud'],
  ['Ezekiel Marsh', 'cooper', 31, "Every barrel in that mine leaks. I made sure.", 'coach'],
  ['Lupe Arriaga', 'seamstress', 18, 'I sewed forty-one names into my hem. The other side of the hem was full.', 'coach aloud'],
  ['Tom Ballou', 'card player', 60, "I'd have bet against you. I'm out sixty dollars already, so it's no matter.", 'coach'],
  ['Hanna Lindqvist', 'dairymaid', 27, 'Is there a cow in this town? I would like to stand next to a cow.', 'coach'],
  ['Josiah Pell', 'schoolteacher', 35, 'I taught nine of them to read down there. First thing they read was the note.', 'coach aloud'],
  ['Chen Bao', 'cook', 40, "Three hundred suppers. Not one of them had salt. I'm going to buy salt.", 'coach'],
  ['Ruth Ann Tully', 'midwife', 15, "Nobody was born down there and I'd like it noted.", 'coach'],
  ['Walker Dunne', 'mule driver', 44, "They kept the mules better. I don't hold it against the mules.", 'coach'],
  ['Mateo Vega', 'drover', 35, 'It was a very good mule. My cousin will tell you it was not.', 'aloud'],
  ['Wen Li', 'engineer', 90, 'I drew every tunnel. I will enjoy forgetting them.', 'aloud'],
  ['Isaac Freeman', 'blacksmith', 52, "I made the chains. They stood over me while I did it. So I made them so I could unmake them."],
  ['Dolores Quintana', 'washerwoman', 12, 'Twelve dollars. I have had hats that cost more.'],
  ['Patrick Shea', 'navvy', 38, "I've dug two canals and a grave for a horse. This was the worst of the four."],
  ['Abel Greer', 'preacher', 20, "It was a preacher sold me. I'm thinking of changing trades."],
  ['Mercy Oduya', 'nurse', 26, 'Sit. Let me see that hand. No, the other one. You are hiding the other one.'],
  ['Silvester Crane', 'piano player', 48, 'Is it true they shot the piano?', 'aloud'],
  ['Joe Two Rivers', 'tracker', 33, "I knew which way was out the whole time. It was up."],
  ['Clara Voss', 'telegraph girl', 29, 'I taught them the letters. Sam taught them the knock. The knock was quicker.', 'aloud'],
  ['Jonah Whitlow', 'carpenter', 41, "Every prop in the east drift is mine. It'll stand. I'm sorry to say it'll stand."],
  ['Refugio Salas', 'shepherd', 16, 'I count sheep for a living. You are all much harder. You move.'],
  ['Annie Mackay', 'fiddler', 24, "They took the fiddle. I hummed. They couldn't work out how to take that."],
  ['Cyrus Tate', 'barber', 19, "Nobody look at me till I've found some scissors."],
  ['Lin Mei', 'herbalist', 30, 'There is nothing growing down there except the one thing, and I would not pick it.'],
  ['Big Otto Kranz', 'brewer', 55, 'I am told there is a saloon. I am told it is up a hill. Lead on.'],
  ['Hattie Rusk', 'cattle hand', 37, "I'm not crying. It's the sun. I'd forgot it does that."],
  ['Benito Cruz', 'mason', 28, 'Good stone. Bad reasons.'],
  ['Elias Good', 'peddler', 47, "I sold pencils. I had nine left. That's how come we've a list."],
  ['Fanny Dupree', 'actress', 65, 'I have died on eleven stages, darling, and none of them smelled like that.'],
  ['Samuel Reddick', 'stoker', 40, "You're late.", 'aloud'],
  ['Moses Abbott', 'ferryman', 23, 'Water I understand. Water goes down and stays there. I would like to go back to water.'],
  ['Kit Yarrow', 'stable hand', 14, 'Fourteen dollars. It was somebody else that ran off with the saddle.'],
  ['Sofia Petrakis', 'baker', 32, 'What time is it? No, tell me. I want to know when the bread should go in.'],
  ['Virgil Stokes', 'surveyor', 70, "Miss Li's lines were better than mine. I told them that. It didn't help either of us."],
  ['Amparo Leal', 'potter', 17, 'I brought some of the clay up. It ought to get something out of this.'],
  ['Daniel Osei', 'sailor', 45, "I was making for the sea. I believe I took a wrong turn at Fort Mercy."],
  ['Gus Hallam', 'well digger', 21, "Twenty years I've been paid to go down and find water. We found it."],
  ['Wilhelmina Fry', 'bookkeeper', 34, 'His sums were wrong. All of them. In his favour.', 'aloud'],
  ['Ramon Ibarra', 'horse breaker', 39, "Don't anybody run at me. I'll be all right. Just come up slow, from the left."],
  ['Tilda Horne', 'weaver', 25, 'Grey, grey, grey, grey. And would you look at that sky. Showing off.'],
  ['Old Pete Lasker', 'prospector', 50, "I found this silver. Thirty years back. I told nobody, for I'd heard it breathing."],
  ['Henry Little Elk', 'interpreter', 36, 'I have five languages. There was a word for that man in all of them.'],
  ['Bridget Noonan', 'innkeeper', 58, "Forty-nine for breakfast. I've done worse. I've done a wedding."],
  ['Solomon Weiss', 'watchmaker', 43, 'My watch stopped the first day. I kept it wound. You never know.', 'aloud'],
  ['Pearl Jessup', 'market gardener', 13, "I was born owned. I wasn't going to die it."],
  ['Lau Wing', 'laundryman', 31, 'Please write it the right way round. Lau first. Wing is what my mother calls me.'],
  ['Leander Cobb', 'teamster', 46, "I owe him nothing. I've worked it out. He owes me one hundred and four dollars."],
  ['Ysabel Montoya', 'guitar maker', 27, 'The big timbers sing before they go. I would tell them: now. Move now.'],
  ['Will Sorley', 'farm hand', 11, "Eleven dollars. I'd have come cheaper. I didn't know I was for sale."],
];

/** Sato's section crew: their tags lay in a row on a ledge. Lamps, and the numbers he punched. */
const CREW: readonly [name: string, trade: string, tag: number, line: string][] = [
  ['Goro Tanaka', 'track-layer', 4, 'He sang. Badly. The rails went down straighter for it.'],
  ['Michael Keane', 'spike driver', 9, 'He could drive a spike in three. He told you so in four.'],
  ['Lee Sing', 'track-layer', 12, 'He sent every dollar home. Every one.'],
  ['Hugh Carrick', 'tie cutter', 13, 'He was afraid of the dark. He went anyway.'],
  ['Eusebio Rey', 'spike driver', 15, 'He had a daughter with his ears. He was sorry about the ears.'],
  ['Kenta Mori', 'level man', 16, 'He was nineteen, and he said he was twenty-two.'],
  ['Asa Birdsong', 'grader', 18, 'He never once put his shovel down without wiping it.'],
  ['John Tallman', 'grader', 20, 'He carved a horse out of a tie. It is on my shelf.'],
  ['Wong Yat', 'cook', 21, 'He was the cook. He should not have been down there at all.'],
  ['Piet de Haan', 'tie cutter', 22, 'He laid out the tags. That is his way of putting things in a row.'],
  ['Caleb Strong', 'foreman', 24, 'He counted them all in. He would have counted them out.'],
];

/** Lamp hooks run on from the old company's 160. Sam's is 212, and it is on the ledger page. */
const lamps = (() => {
  const free = Array.from({ length: 120 }, (_, i) => 161 + i).filter((n) => n !== 212 && n % 3 !== 0);
  return LIVING.map(([name], i) => (name === 'Samuel Reddick' ? 212 : free[i]!));
})();

export const ROSTER: readonly Bought[] = [
  ...LIVING.map(([name, trade, owed, line, tag], i): Bought => ({ name, trade, owed, lamp: lamps[i]!, line, ...(tag?.includes('aloud') ? { aloud: true } : {}), ...(tag?.includes('coach') ? { coach: true } : {}) })),
  ...CREW.map(([name, trade, lamp, line]): Bought => ({ name, trade, owed: 30, lamp, line, dead: true })),
];

/** The order they roll in at the Halt: the living, then the eleven, and Sam last before you. */
export function rollOrder(): Bought[] {
  const sam = ROSTER.find((r) => r.lamp === 212)!;
  return [...ROSTER.filter((r) => !r.dead && r !== sam), ...ROSTER.filter((r) => r.dead), sam];
}

/** A name in the book: up to twelve letters, and never blank (what is inked in your coat is there already). */
export const COAT_NAME = 'Rio Calder';
export function cleanName(raw: string): string {
  const s = raw.replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
  return s || COAT_NAME;
}
