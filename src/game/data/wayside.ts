// Small things off the road, one every fifty steps or so where somebody would wander: a cold fire, a mule's bones, a
// tin with two dollars in it, a bench where the view is. A kind is a shape (extras/wayside.ts), a word for the prompt and
// eight texts; PLACES puts one text of one kind on one spot. Some are worth a dollar, some a laugh, and some are what
// people in the Deacon's book (story/roster.ts) left behind them up here. They are alive, nearly all of them, and nobody
// up here knows where they went: so nothing here says so either, and no quest asks for any of it.
import type { Reward } from './collectibles';

export type WaysideKind = 'fire' | 'mule' | 'tin' | 'note' | 'grave' | 'nest' | 'bench' | 'boots' | 'wheel' | 'tonics' | 'stake' | 'saddle' | 'pack' | 'skull';

export interface WaysideText {
  lines: readonly string[];
  /** Something to take, or to leave where it is. */
  take?: { label: string; reward: Reward };
  /** What it says once the story is over. */
  after?: readonly string[];
  /** Only on the canyon floor, by the river; or only up on the mesas. */
  only?: 'low' | 'high';
}

export interface WaysideDef {
  title: string;
  label: string;
  /** It may be looked at again. */
  again?: boolean;
  /** Stands straight whatever the ground does. */
  upright?: boolean;
  texts: readonly WaysideText[];
}

const t = (...lines: string[]): WaysideText => ({ lines });
const take = (label: string, reward: Reward, ...lines: string[]): WaysideText => ({ lines, take: { label, reward } });
/** (paid to the dollar, as it says: `money` would grow with the level) */
const cash = (count: number): Reward => ({ items: [{ id: '$', count }], xp: 0.01 });
const goods = (id: string, count = 1): Reward => ({ items: [{ id, count }], xp: 0.01 });

export const WAYSIDE: Record<WaysideKind, WaysideDef> = {
  fire: {
    title: 'A cold fire', label: 'Stir the ashes',
    texts: [
      take('Take them', cash(2), 'Cold a month. Under the flat stone, where a careful man would put them: two silver dollars.'),
      take('Take the coffee', goods('coffee'), 'The pot still has a lid on it, and there is coffee in a twist of paper. Whoever it was left in a hurry, or in good spirits.'),
      { lines: ['Scratched on the hearth stone: P. LASKER. HEARD IT AGAIN. NOT CAMPING HERE.'], only: 'high' },
      t('Beans. Burnt. Somebody has buried the pan next to them, with a small cross.'),
      take('Take the jerky', goods('jerky', 2), 'Two strips of jerky hang on a stick, dried twice over. The ants have voted against it.'),
      t('Two cups, one plate. One of them did all the washing up. It is scratched on the plate, with dates.'),
      take('Take it', cash(3), 'A poker hand lies face down by the ashes, with three dollars on it. Four aces. And a fifth, a little way off.'),
      { lines: ['River stones, and a fish spine as long as your arm. Beside it, in charcoal: YOU SHOULD HAVE SEEN THE OTHER ONE.'], only: 'low' },
    ],
  },
  mule: {
    title: 'A mule’s bones', label: 'Look over the pack',
    texts: [
      t('A brass plate on the harness: W. DUNNE, DRIVER. The mule’s name is under it, in bigger letters. DUCHESS.'),
      take('Take the dollars', cash(4), 'The pack has split along the seam. Flour, long gone. Four dollars, still here.'),
      take('Take the bitters', goods('tonic_small'), 'One bottle in the straw has come through without a crack. The mule did not.'),
      t('A note is tied to the halter. HE WOULD NOT GO ON. HE WAS RIGHT. THE BRIDGE IS OUT.'),
      t('He lies facing home. You can tell which way it was: he had started without anybody.'),
      take('Take the nugget', goods('silver_nugget'), 'There is a hole in the pack, and a hole in the ground, and something shines in the second one.'),
      t('Somebody unbuckled him, folded the blanket, and scratched two words on the pack: GOOD MULE.'),
      take('Take it', cash(2), 'In the collar, sewn in tight: two dollars, and a paper that says FOR OATS. NOT WHISKEY. I MEAN IT.'),
    ],
  },
  tin: {
    title: 'A tin under a stone', label: 'Open the tin',
    texts: [
      take('Take them', cash(2), 'Two dollars and a slip of paper: MY SAVINGS. PLEASE DO NOT.'),
      t('Buttons. Forty-one of them, sorted by size. Somebody was going to come back for these.'),
      take('Take it', cash(5), 'Five dollars, folded very small, round a picture of a house that is not in this territory.'),
      t('Another tin. In it, another tin. In that one: GOT YOU.'),
      take('Take the coffee', goods('coffee', 2), 'Coffee, dry as the day it was ground. God bless a lid that shuts.'),
      t('A lock of red hair and a railway ticket to the coast. It has not been punched.'),
      take('Take one dollar', cash(1), 'IF YOU ARE SHORT, TAKE ONE. IF YOU ARE NOT, LEAVE ONE. There is one.'),
      take('Take it', cash(4), 'Teeth. Gold ones: four, from four different people. You decide not to wonder.'),
    ],
  },
  note: {
    title: 'A note on a stake', label: 'Read it', upright: true, again: true,
    texts: [
      { lines: ['GONE TO SIGN FOR A LOAN. NO MORE THAN A DAY. WATER IS IN THE CROCK. G. Hallam, Wells Dug.'], after: ['GONE TO SIGN FOR A LOAN. NO MORE THAN A DAY.', 'Somebody has added under it, in fresh pencil: BACK. IT WAS MORE THAN A DAY. WELLS STILL DUG. G.H.'] },
      t('LOST: ONE GOAT. ANSWERS TO NOTHING.'),
      t('FOUND: ONE GOAT. COME AND GET HIM. PLEASE COME AND GET HIM.'),
      t('To whoever keeps moving my stake: I have a dog now.'),
      { lines: ['EGGS, 2 CENTS. LEAVE MONEY IN THE BOOT.', 'There is no boot. There are no eggs. Only a fox’s tracks, going away, in no hurry.'], only: 'high' },
      { lines: ['I make this to be the sea. If it is not, tell nobody. D. Osei, Able Seaman.'], only: 'low', after: ['I make this to be the sea. If it is not, tell nobody. D. Osei, Able Seaman.', 'It has been crossed out, neatly, and a new arrow drawn: LEFT AT FORT MERCY.'] },
      t('DO NOT DRINK. DO NOT WASH. DO NOT LET THE HORSE. There is nothing here but sand. They must have meant it.'),
      t('Marry me, Lottie. I will be here every Sunday till you say.', 'And below: It is Lottie. I have been coming Saturdays.'),
    ],
  },
  grave: {
    title: 'A grave by itself', label: 'Read the name', upright: true, again: true,
    texts: [
      { lines: ['WILL SORLEY, 19. Went to find work and never wrote. We could not find him so we put this. Ma and Pa.', 'The ground in front of it has never been dug.'], after: ['WILL SORLEY, 19. Went to find work and never wrote. The last three words are chalked out, and there is one over them: WROTE.'] },
      { lines: ['HATTIE RUSK. Best rider on the Lazy K. We looked till the snow came.', 'There is no mound. Only the board, and a nail where a good rope hung.'], after: ['HATTIE RUSK. Best rider on the Lazy K. And under it, cut deep and lately: STILL AM. H.R.'] },
      t('ELMER. A GOOD DOG. AND WITH HIM, THE STICK.'),
      t('HERE LIES THE LEFT LEG OF CAPT. J. BOTTS. The rest of him is running for office.'),
      t('UNKNOWN WOMAN. She had a red dress and a full house. Somebody has kept the sand swept.'),
      take('Take the dollar', cash(1), 'He bet a dollar he could jump it.', 'The dollar is nailed to the board. The gully is just over there. It is a wide one.'),
      t('MY HUSBAND. He said it was only a rattle.'),
      t('THREE BROTHERS NAMED JOHN. Their mother was a woman of one idea.'),
    ],
  },
  nest: {
    title: 'A nest', label: 'Look in the nest',
    texts: [
      take('Take the coin', cash(1), 'Four eggs, and a dollar among them. The magpie has been sitting on it with some hope.'),
      t('Three eggs, blue as a china plate. You put your hands back in your pockets.'),
      take('Take the button', cash(2), 'Twigs, wool, and one brass button off a coat that cost more than your horse.'),
      t('Lined all through with red thread. Somewhere there is a shirt with no hem.'),
      t('One very young bird, with its mouth open. It thinks you are its mother. You back away with care.'),
      take('Take the nugget', goods('silver_nugget'), 'No eggs. One lump of raw silver, polished by a season of sitting.'),
      t('It is built of telegraph wire. That explains some of last month’s news.'),
      take('Take the spoon', cash(3), 'A silver spoon, and the bird’s opinion of you, given at length from the next bush.'),
    ],
  },
  bench: {
    title: 'A bench', label: 'Sit a while', again: true,
    texts: [
      t('Somebody carried two planks and a keg of nails all this way, only to look at that. You sit until you see why.'),
      t('Cut in the arm: E.M. + R.M. 1851. And lower down, in the same hand: 1861. And 1871. There is room for more.'),
      t('The wind goes round this spot, and not through it. Whoever built here sat on the ground for a year first.'),
      t('A plate on the back: FOR THOSE WHO SAID IT WAS TOO FAR TO WALK.'),
      t('From here everything you owe looks very small.'),
      t('Two hollows are worn in the plank, one large, one little. The little one is nearer the edge. It would be.'),
      t('You mean to sit for a minute. The shadow of the bench has moved when you get up.'),
      t('Somebody has scratched the outline of the far rock on the seat, and got it wrong, and tried again. Eleven times. The last is very good.'),
    ],
  },
  boots: {
    title: 'A pair of boots', label: 'Shake them out',
    texts: [
      t('A scorpion falls out of the left one. You look at the right one for some time, and leave it be.'),
      take('Take them', cash(3), 'Three dollars, in the toe, where the holes are.'),
      t('Side by side on a stone, polished, with the socks folded in. The tracks go on without them, barefoot, straight, and in no hurry.'),
      t('Two left boots. Somewhere out here is a man walking in a circle.'),
      take('Take the knife money', cash(2), 'In the shaft, a sheath with no knife in it, and two dollars with a hole through both.'),
      t('Something small has moved into the right one and hung up a web for a door. You leave it be. It keeps a tidier house than most.'),
      t('On the sole, in chalk: PROPERTY OF THE FORT MERCY PLAYERS. MISS DUPREE’S. ACT TWO.'),
      take('Take the whiskey', goods('whiskey'), 'The left one is full. It is stoppered. It is not, on the whole, a bad year.'),
    ],
  },
  wheel: {
    title: 'A broken wheel', label: 'Look it over',
    texts: [
      t('On the hub: L. COBB, HAULAGE. And on the rim, in chalk, a long sum. By his reckoning it is they who owe him, and he has underlined it.'),
      take('Take them', cash(3), 'The spokes are hollowed. Three of them still have a dollar rolled up inside.'),
      t('One wheel. No wagon, no tracks, nothing burnt. It must have come a long way to get here, and by itself.'),
      take('Take the bitters', goods('tonic_small', 2), 'A box under the rim, two bottles in it. The straw is packed the way a nurse does it.'),
      t('Someone sat against this and carved a whole train into the felloe, eight cars and an engine. The smoke goes right round.'),
      t('A snake has had the shade of it. She left her skin, all in one piece, to say she will be back.'),
      take('Take it', cash(4), 'Jammed in the iron: a purse, run over once lengthways. Four dollars, very flat.'),
      t('Nailed to a spoke: FOR SALE. THREE MORE LIKE IT, SOMEWHERE BACK THERE.'),
    ],
  },
  tonics: {
    title: 'A crate of tonic', label: 'Read the label',
    texts: [
      t('DR. PELLEW’S VEGETABLE NERVE FOOD. For Gout, Grief, Baldness, Wind and Debts. Shake well. Do not shake after.'),
      take('Take the last one', goods('tonic_small'), 'Eleven empty, and one not. All twelve have been shot at. This was the prize.'),
      t('ONE SPOON FOR A CHILD. TWO FOR A MAN. FOR A MULE, STAND BACK.'),
      t('Every bottle has a different name on the front. Every bottle has the same name on the bottom: RIVER.'),
      take('Take the whiskey', goods('whiskey', 2), 'LINIMENT, it says. It is not liniment. It never was. Two are left.'),
      t('BEFORE AND AFTER, says the picture. It is two different men. One of them is Dandy Jim.'),
      take('Take the coppers', cash(1), 'All empty. Somebody was saving them for the deposit, and saving the deposit too: a dollar in coppers, in a sock.'),
      t('GUARANTEED, OR YOUR MONEY. The rest has been torn off by somebody who came to talk about it.'),
    ],
  },
  stake: {
    title: 'A survey stake', label: 'Read the stake', upright: true, again: true,
    texts: [
      { lines: ['CONSOLIDATED SILVER. LOT 31. Below it, in pencil: whose?'], only: 'high' },
      t('V. STOKES, SURVEYOR. ELEVATION AS MARKED. ACCURATE TO AN INCH. Somebody has moved it. You can see the old hole, a yard off.'),
      t('THIS LINE IS STRAIGHT. IT IS THE HILL THAT IS WRONG. V.S.'),
      { lines: ['CONSOLIDATED SILVER. NO WATER. NO CAMPING. NO QUESTIONS.', 'Someone has written under it, very small: WHY?'], only: 'high' },
      t('PROPOSED SITE OF THE OPERA HOUSE. A lizard lives under it, waiting for the doors.'),
      { lines: ['HIGH WATER, SPRING. The mark is over your head. You look at the river, and then at the way up.'], only: 'low' },
      t('NORTH, with an arrow. NO, with another arrow. NORTH, with a third. Two hands, and in the end a bullet hole.'),
      take('Take the dollar', cash(1), 'Property of the railway. Tied to it, on a string: a dollar, and TO WHOEVER PUTS THIS BACK UP. It is standing. Good enough.'),
    ],
  },
  saddle: {
    title: 'A saddle in the brush', label: 'Look it over',
    texts: [
      t('The livery’s brand is on the skirt. They blamed the stable hand for this one. The boot prints round it are a grown man’s, and deep.'),
      take('Take them', cash(5), 'Nobody hides a saddle for nothing. In the bag: five dollars, and a map with the wrong end torn off.'),
      t('The cinch is cut. Not worn: cut. Somebody had a short ride and a long walk.'),
      take('Take the jerky', goods('jerky', 3), 'Jerky, wrapped in a page of hymns. Number 212. The tune is on it, and four notes ringed in pencil.'),
      t('A mouse has raised a family in the off-side bag. There are nine of them. They have eaten a letter from a bank.'),
      t('It is a side-saddle, silver on the horn, with a revolver’s holster let into the skirt. You would have liked to meet her.'),
      take('Take the coffee', goods('coffee'), 'Coffee, a tin cup, and a second tin cup, never used.'),
      t('SOLD TO R. IBARRA AS SEEN. Teeth marks all along the cantle. As seen.'),
    ],
  },
  pack: {
    title: 'A peddler’s pack', label: 'Look in the pack',
    texts: [
      t('ELIAS GOOD, PENCILS. Six dozen, less nine. Every one of them is sharp. Nobody walks away from this many pencils.'),
      take('Take the ribbon money', cash(3), 'Ribbon, by the yard, and an honest book: every sale put down. The last page says three dollars, and there they are.'),
      t('Spectacles. A hundred pairs. You try some. The canyon is a good deal closer than you thought.'),
      take('Take the bitters', goods('tonic_small'), 'Combs, needles, a rat trap that works, and one bottle of bitters. You find the rat trap first.'),
      t('S. WEISS, WATCHES MENDED. Forty of them, and all stopped at different times. Twice a day this pack is right forty times.'),
      t('Hymn sheets, one side. Turn them over: racing results.'),
      take('Take it', cash(2), 'A mouth organ with sand in it, and two dollars. You blow one note. Something far off answers. You put it down.'),
      t('Seeds, in paper twists, every one named in a round hand. Beans, squash, sweet pea. One says only: HOPE. DON’T KNOW WHAT THIS IS.'),
    ],
  },
  skull: {
    title: 'A steer’s skull', label: 'Look it in the eye', upright: true,
    texts: [
      t('Somebody has scratched a pair of spectacles round the eyes. They suit it.'),
      take('Take the coin', cash(1), 'There is a dollar in the left eye. The right one winks at you. It is a beetle.'),
      t('Across the brow, in good paint: I TOLD THEM THE WATER WAS THE OTHER WAY.'),
      t('Wasps. You find that you have looked long enough.'),
      take('Take the bet', cash(2), 'Six holes in it, close enough to cover with a hat. Under the post, the two dollars that were bet on it. Nobody wanted to come and count.'),
      t('There is a nail in the top, for a hat. From the road, by dusk, with the hat on, it must have cost somebody a year of sleep.'),
      t('Notches down the post, one for every spring. You run out of fingers, and then you run out of post.'),
      t('MAYOR, says the post. ELECTED UNOPPOSED.'),
    ],
  },
};

/** One thing on one spot: its kind, which of its texts, where, which way it faces, and its height where that is not the top of the mesa. */
export type WaysidePlace = readonly [kind: WaysideKind, text: number, x: number, z: number, yaw: number, y?: number];
export const waysideId = (p: WaysidePlace): string => `${p[0]}_${p[1]}`;
/** What became of it, in the save: 1 looked at, 2 taken. */
export const waysideFlag = (id: string): string => `way:${id}`;

export const PLACES: readonly WaysidePlace[] = [
  ['fire', 0, 281, 266.5, 2.5, 16.8], ['fire', 1, 385.5, 326, 2], ['fire', 2, 390, 75, 4.2], ['fire', 3, 474.5, 240.5, 2.7],
  ['fire', 4, 159.5, 37, 1.3], ['fire', 5, 355.5, 418, 1.9], ['fire', 6, 39.5, 435, 0.8, 18.0], ['fire', 7, 180.5, 377.5, 4.9, 18.0],
  ['mule', 0, 129.5, 189.5, 5.9, 171.2], ['mule', 1, 119, 436.5, 4], ['mule', 2, 455, 161.5, 2.3, 18.0], ['mule', 3, 452.5, 380, 1.6],
  ['mule', 4, 282, 140, 0.9], ['mule', 5, 372, 200.5, 2.9, 18.0], ['mule', 6, 288.5, 337.5, 4.7, 18.0], ['mule', 7, 172, 18, 0.6],
  ['tin', 0, 202, 474.5, 5.6], ['tin', 1, 58, 119, 1, 216.6], ['tin', 2, 386, 424.5, 4.2], ['tin', 3, 426, 110.5, 1.4, 18.0],
  ['tin', 4, 487.5, 214.5, 4.4], ['tin', 5, 370.5, 285, 6.2, 18.1], ['tin', 6, 221, 293.5, 2.5, 18.1], ['tin', 7, 326.5, 178.5, 2.6, 20.2],
  ['note', 0, 94.5, 25, 2.2], ['note', 1, 52.5, 407.5, 0.6, 18.0], ['note', 2, 492, 34, 2.3], ['note', 3, 192, 178.5, 2.1, 147.5],
  ['note', 4, 235.5, 408, 2.9], ['note', 5, 360.5, 136.5, 4.4, 18.0], ['note', 6, 420, 486.5, 2.4], ['note', 7, 481.5, 306.5, 3.2],
  ['grave', 0, 253.5, 429, 1.9], ['grave', 1, 481, 392.5, 6], ['grave', 2, 11, 438.5, 0.7, 18.0], ['grave', 3, 123, 28.5, 5.8],
  ['grave', 4, 338.5, 39.5, 1.4], ['grave', 5, 396, 214, 5.5, 18.0], ['grave', 6, 142.5, 383.5, 0.5, 18.0], ['grave', 7, 200, 223.5, 1.7, 135.1],
  ['nest', 0, 108, 89, 5.7], ['nest', 1, 246, 345, 1.1, 18.0], ['nest', 2, 378, 40, 4.7], ['nest', 3, 454, 221, 5.1],
  ['nest', 4, 355.5, 486, 5.3], ['nest', 5, 174, 437, 4.2], ['nest', 6, 356, 258.5, 5.9, 16.8], ['nest', 7, 74.5, 390, 2.5, 18.0],
  ['bench', 0, 38, 97, 0.79, 226.7], ['bench', 1, 490.5, 463, 0.79], ['bench', 2, 439, 63, 6.02], ['bench', 3, 24, 491.5, 4.45],
  ['bench', 4, 273.5, 394, 3.67], ['bench', 5, 489.5, 266.5, 3.4], ['bench', 6, 220, 168.5, 0.52], ['bench', 7, 146, 445, 3.93],
  ['boots', 0, 274.5, 483.5, 3.4], ['boots', 1, 464, 456, 3.2], ['boots', 2, 306, 27, 3.1], ['boots', 3, 489.5, 110, 2.1, 17.9],
  ['boots', 4, 313.5, 216, 1.8, 16.8], ['boots', 5, 420, 309, 5], ['boots', 6, 148, 342.5, 1.2, 18.0], ['boots', 7, 73, 9, 5.6],
  ['wheel', 0, 164.5, 158, 1.7, 164.2], ['wheel', 1, 457, 25, 0.1], ['wheel', 2, 145.5, 6, 0.6], ['wheel', 3, 444, 254, 1.6],
  ['wheel', 4, 261.5, 285, 3.8, 16.7], ['wheel', 5, 166.5, 493.5, 1.4], ['wheel', 6, 334, 315.5, 1.7, 18.0], ['wheel', 7, 315, 431.5, 0.8],
  ['tonics', 0, 113.5, 312.5, 0.1, 18.0], ['tonics', 1, 76.5, 486.5, 6.2], ['tonics', 2, 316, 486, 2.6], ['tonics', 3, 292.5, 115.5, 5.7],
  ['tonics', 4, 303, 312.5, 3.9, 16.7], ['tonics', 5, 57.5, 32.5, 0.3], ['tonics', 6, 417, 239.5, 4.5], ['tonics', 7, 492.5, 351.5, 5.9],
  ['stake', 0, 25.5, 25, 6.1], ['stake', 1, 462.5, 413, 1.6], ['stake', 2, 354, 352, 1.1, 132.3], ['stake', 3, 385, 6.5, 5.9],
  ['stake', 4, 276, 447, 3.9], ['stake', 5, 44, 363.5, 3.3, 18.4], ['stake', 6, 229.5, 244.5, 1.3, 18.0], ['stake', 7, 489, 173, 2.8, 18.0],
  ['saddle', 0, 80.5, 81.5, 4.2], ['saddle', 1, 300, 181.5, 1.7, 16.9], ['saddle', 2, 299, 465.5, 5], ['saddle', 3, 172, 302.5, 6.2, 18.3],
  ['saddle', 4, 411, 23, 0.2], ['saddle', 5, 460, 280.5, 0.1], ['saddle', 6, 99.5, 459.5, 3.2], ['saddle', 7, 408.5, 154.5, 6.1, 18.0],
  ['pack', 0, 364.5, 229.5, 3.2, 16.8], ['pack', 1, 444.5, 320.5, 1.5], ['pack', 2, 399, 292.5, 2.8], ['pack', 3, 329, 148, 4.1, 18.0],
  ['pack', 4, 457.5, 111, 4.1, 18.0], ['pack', 5, 169, 104.5, 4.1], ['pack', 6, 77, 444.5, 3.4], ['pack', 7, 316.5, 377.5, 5.6],
  ['skull', 0, 390.5, 360, 6.1, 142.7], ['skull', 1, 51, 473.5, 1.9], ['skull', 2, 338, 72.5, 1.4], ['skull', 3, 389.5, 492.5, 1.4],
  ['skull', 4, 428.5, 192.5, 1.2, 18.2], ['skull', 5, 435, 6.5, 5.5], ['skull', 6, 213.5, 370, 4.6, 18.0], ['skull', 7, 158.5, 201.5, 0.9, 155.8],
];
