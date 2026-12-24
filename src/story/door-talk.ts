// What is said and read in the rooms off Main Street (game/extras/rooms.ts): whoever is in each has something to say at
// each of the town's four stages, and something about what the drifter has done. Numbered from 95 on, where the small talk
// stops, and part of the script (script.ts): words on the screen until somebody records them.
//
// Nothing here imports anything of the running game.
import type { Stage } from '../game/data/town-stages';

export type Room = 'hotel' | 'bank' | 'assay' | 'saloon' | 'sheriff' | 'guns' | 'store' | 'telegraph';
export type Teller = 'ivey' | 'pike' | 'quill' | 'lottie' | 'ned' | 'ansel' | 'joss' | 'harriet';
/** What somebody in a room may have noticed: a quest done (by its id), or something done in the room itself. */
export type Noticed = 'bath' | 'bed' | 'letter' | 'note' | 'notes' | 'account' | 'sheet' | 'sample' | 'round' | 'raid' | 'mq04' | 'mq07' | 'mq13';

type Words = readonly [mood: string, text: string];
interface Part {
  who: Teller;
  name: string;
  /** What they have to say at each stage; none: nobody is there. */
  at: Readonly<Record<Stage, readonly Words[]>>;
  noticed?: readonly (readonly [Noticed, ...Words])[];
}

export const TELLERS: Readonly<Record<Room, Part>> = {
  hotel: {
    who: 'ivey',
    name: 'Constance Ivey',
    at: {
      1: [
        ['hushed, sharp', "You're not the Company. Good. Shut that door."],
        ['low, dry', 'They nailed a notice to my house with me on the wrong side of it. So I came in by the back.'],
        ['quiet, stubborn', 'I keep the beds aired. Somebody will want one.'],
      ],
      2: [
        ['brisk, pleased', 'The boards are down. I burned them in my own stove.'],
        ['brisk, dry', 'Mind the paint. And the plank. And the painter.'],
        ['dry', "Rooms by Friday. I've said so three Fridays now."],
      ],
      3: [
        ['formal, enjoying it', 'Welcome to Mesa House. You may use the front.'],
        ['dry, proud', 'I have a bath that holds its heat and a bed that holds still.'],
        ['dry', 'Nine guests off the train. One of them wiped her boots.'],
      ],
      4: [
        ['worn out, happy', 'Every room is let. I have never been so cross or so happy.'],
        ['firm, warm', 'The best room is yours. I told a judge no.'],
        ['dry', "Bridget Noonan has my kitchen. I've asked for it back. Politely."],
      ],
    },
    noticed: [
      ['bath', 'dry, amused', "You've left half the canyon in my bath."],
      ['bed', 'dry, kind', 'You slept. I had them walk the mules round by the livery.'],
      ['raid', 'level, grateful', "You kept them off my porch. The paint wasn't even dry."],
      ['letter', 'soft, plain', "That one in seven? I dust it. It is somebody's."],
    ],
  },
  bank: {
    who: 'pike',
    name: 'Lemuel Pike',
    at: {
      1: [
        ['thin, frightened', "The bank is shut. I'm not here."],
        ['thin, exact', "I count the drawer every night. It's empty. It always comes out right."],
      ],
      2: [
        ['thin, wondering', "The Company's man went out by that window. He left the notes."],
        ['low, ashamed', 'Half this street is in that drawer. Signed, every one. I blotted them.'],
        ['uneasy, hopeful', "I'm to open when somebody trusts me. There's no date for it."],
      ],
      3: [
        ['careful, new at it', 'Open from nine. You should see how they look at a man who says so.'],
        ['level, meaning it', 'Crowe held paper on five doors on this street. It can be bought. It can be torn up.'],
        ['dry, relieved', "I used to write what I was told. Now I write what's true. It's slower."],
      ],
      4: [
        ['busy, moved', "They've come for their wages. Some of it's here. I'm finding the rest."],
        ['exact, quiet', 'A dollar a day, for every day of it. I have checked it twice.'],
        ['surprised', "Nobody's asked me for a loan. They ask how I am."],
      ],
    },
    noticed: [
      ['notes', 'light, astonished', "Five doors, and nobody holds them but the folk inside. I've nothing left to lock up."],
      ['note', 'soft, dry', 'One off the wall. I slept.'],
      ['account', 'low, plain', "I never read that account out. I'd have had to do the sum."],
    ],
  },
  assay: {
    who: 'quill',
    name: 'Dorothea Quill',
    at: {
      1: [],
      2: [
        ['dry, exact', "The scales still balance. It's everything else that's off."],
        ['low, level', "Crowe's ore came through here by night. I was told not to write down what it weighed."],
        ['level, pleased', 'I wrote it down.'],
      ],
      3: [
        ['dry', "Bring me a rock and I'll tell you the truth about it. It's rarely wanted."],
        ['brisk', "The survey left its sheets with me. I'll sell you what they saw."],
      ],
      4: [
        ['warm, dry', 'They bring me pebbles from below, to keep. I tell them all the same. Worth having.'],
        ['rueful', "Virgil Stokes came in to correct my maps. He's right, which is the worst of it."],
      ],
    },
    noticed: [
      ['sample', 'low, short', 'You opened the drawer that sticks. It sticks because I nailed it.'],
      ['mq13', 'low, puzzled', "I've weighed one of her scales. It came to nothing I have a number for."],
      ['sheet', 'dry, interested', "And was it there? Then it's a good sheet."],
    ],
  },
  saloon: {
    who: 'lottie',
    name: 'Lottie Bass',
    at: {
      1: [['low, dry', 'Keep your voice down. They count who laughs.'], ['dry', "Don't lean on the piano. It's had a hard year."]],
      2: [['rueful, light', 'First night without that bell I dropped a tray. It was the quiet did it.']],
      3: [['easy, amused', "Train folk drink slow, and tip in coins I've never seen."]],
      4: [['loud, happy', "Standing room, and they're singing in it. I've one clean glass. Guess whose."], ['fond, dry', "Silvester plays it with the holes in. He says it's about right."]],
    },
    noticed: [['round', 'warm, sly', "They're still telling people about that round. It was bigger every time."]],
  },
  sheriff: {
    who: 'ned',
    name: 'Ned Oakes',
    at: {
      1: [['slow, dry', "Cells are empty. It's the ones outside want locking."]],
      2: [['slow, patient', 'She had me take the bars down to paint. Then she had me put them back.']],
      3: [['slow, amused', 'First prisoner off the train asked for a receipt.']],
      4: [['slow, content', 'Nobody in the cells but a hen. She came in by herself.']],
    },
    noticed: [['mq04', 'quiet, plain', "Amos's cup is still on the hook. I dust it. I don't move it."]],
  },
  guns: {
    who: 'ansel',
    name: 'Ansel Rudd',
    at: {
      1: [['low, sour', "Crowe's men don't ask the price. They ask who else is buying."]],
      2: [['dry, tired', 'Eleven bent barrels this week. All bent over the same sort of head.']],
      3: [['pleased, plain', 'Parts come up by rail now. I have a spring here from Ohio.']],
      4: [['wondering, dry', "Folk bring in rifles to be made into gates. I've done four."]],
    },
  },
  store: {
    who: 'joss',
    name: 'Joss Lamb',
    at: {
      1: [['low, wry', "Shelves look full if you stand there. Don't stand here."]],
      2: [['low, thrilled', "We've sugar. Don't shout it."]],
      3: [['breathless, dry', 'Forty crates off the train, and thirty-nine of them ours.']],
      4: [['happy, worn out', 'Sold out of boots, bread and ribbon. They all came home in the one shirt.']],
    },
  },
  telegraph: {
    who: 'harriet',
    name: 'Harriet Coyle',
    at: {
      1: [['level, careful', "I write down what comes in. I don't write down what I think."]],
      2: [['dry, light', "Wire's up as far as the rim. First thing over it was a man asking if it worked."]],
      3: [['brisk, pleased', "Nine to Boston today, and all the one message. Come and see."]],
      4: [['unsteady, brisk', "Forty-nine wires home in one night. My hand's gone. Don't you dare look at me."]],
    },
    noticed: [['mq07', 'dry, impressed', "You're in the wire, you know. They spelt you wrong."]],
  },
};

/** What is there to be found in each room, and read once it is: its title, the words, and those it has instead at the end. */
export const FINDS: Readonly<Record<Room, { title: string; text: string; from?: Stage; then?: { text: string; after: 'mq12' | 'mq13' } }>> = {
  hotel: {
    title: 'Pigeonhole seven',
    text: 'A letter for V. Stokes, surveyor. Never opened. On the tag of the key, in pencil: “Back by Friday.”',
    then: { text: 'The letter is gone, and so is key seven. Somebody has written on the tag: “Friday.”', after: 'mq13' },
  },
  bank: {
    title: 'An account, thirty years old',
    text: '“Mucker, shaft one. Nineteen days claimed. Six paid.” The thirteen are struck out in red, and the red has run over the name.',
    from: 3,
    then: { text: '“Mucker, shaft one. Nineteen days claimed. Six paid.” Held to the light, the name under the red is Crowe.', after: 'mq12' },
  },
  assay: {
    title: 'The drawer that sticks',
    text: 'Silver, grown in a curve, like the paring of a nail. The slip says: “Not cast. Not cut. Do not enter in the book. D. Q.”',
  },
  saloon: {
    title: 'A photograph by the stair',
    text: 'The Brass Bell, opening night. Mags is at the front and already not amused. Somebody beside her has been cut out, very neatly.',
  },
  sheriff: {
    title: 'A card behind the coffee pot',
    text: 'In Amos’s hand: “Six spoons. One for the pot. Look at it. One more.”',
  },
  guns: {
    title: 'A ticket on the rack',
    text: 'Tied to a pocket pistol nobody called for: “Mended. No charge. Please don’t come back.”',
  },
  store: {
    title: 'The back of the ledger',
    text: '“Quint, his burying. Two hundred and twelve dollars.” Under it, a dollar at a time, his widow has paid herself back.',
  },
  telegraph: {
    title: 'The bottom of the spike',
    text: 'Forty-odd wires, all stamped HELD. The last says only: “Is he eating?”',
  },
};

/** What is read on the counter of the assay office while nobody is there. */
export const GONE = { title: 'A card on the counter', text: '“Closed by order of the Company. Gone to see how long that lasts. D. Quill.”' } as const;

/** What each of the five sends round when its paper is torn up. */
export const THANKS: Readonly<Record<'livery' | 'doctor' | 'telegraph' | 'store' | 'saloon', string>> = {
  livery: 'Tobias has chalked something over the best stall. It is your name.',
  doctor: 'Doc Halloran says you are not to get hurt. He says it as if it were a bill.',
  telegraph: 'Mr. Wicks sent a wire across the street to say thank you. He paid for it.',
  store: 'Odalys has opened a new page in the ledger. It says: “Not owed.”',
  saloon: 'Mags has hung your glass over the bar. Nobody else is to touch it.',
};

/** Every line that somebody says here, numbered: 95 the hotel, 96 the bank, 97 the assay office, 98 the five that were open before. */
export const DOOR_TALK: readonly (readonly [id: string, who: Teller, mood: string, text: string])[] = (() => {
  const out: [string, Teller, string, string][] = [];
  const count = new Map<number, number>();
  (Object.keys(TELLERS) as Room[]).forEach((room, i) => {
    const { who, at, noticed = [] } = TELLERS[room];
    const n = Math.min(95 + i, 98);
    for (const [mood, text] of [...([1, 2, 3, 4] as const).flatMap((s) => at[s]), ...noticed.map(([, m, t]): Words => [m, t])]) {
      count.set(n, (count.get(n) ?? 0) + 1);
      out.push([`${n}.${String(count.get(n)).padStart(2, '0')}`, who, mood, text]);
    }
  });
  return out;
})();

/** The script's number for these words in this mouth. */
export const doorLine = (who: Teller, text: string): string => DOOR_TALK.find((l) => l[1] === who && l[3] === text)![0];
