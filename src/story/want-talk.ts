// What is said over the things money buys (game/data/wants.ts), by whoever sold them: script numbers 100.01 on (script.ts),
// words on the screen until somebody records them. Nothing here imports anything of the running game.
type Line = readonly [id: string, who: string, mood: string, text: string];

/** Mags, handing over the drifter's own cup, one after another. */
export const CUP_WORDS: readonly Line[] = [
  ['100.01', 'mags', 'dry, sliding it over', 'Your cup, your coffee. Mind the chip.'],
  ['100.02', 'mags', 'flat', 'Nobody touched it. I looked at them.'],
  ['100.03', 'mags', 'dry', 'That one is on the house. The cup was not.'],
  ['100.04', 'mags', 'easy, tired', 'You drink it standing up. My mother did that.'],
];
/** By what was bought: said there and then, if it was bought of them and not off a card. */
export const SOLD_WORDS: Readonly<Record<string, Line>> = {
  pup: ['100.05', 'june', 'warm, letting go', 'She cries the first night. So did I. Go on, take her.'],
  room: ['100.06', 'ivey', 'brisk, pleased', 'Nine is yours. I took it out of the book in ink.'],
  bed: ['100.07', 'ivey', 'dry', "The trunk locks. I don't have the other key, and I'll say so if asked."],
  wall: ['100.08', 'ivey', 'dry, eyeing it', 'Walnut. Hang what you like on it. Nothing that drips.'],
  stake: ['100.09', 'pike', 'careful, moved', 'A tenth. The painter is doing the glass now. I asked him to spell it twice.'],
};
/** Mr Pike, counting out what the tenth has made. */
export const TENTH: Line = ['100.10', 'pike', 'counting, content', 'Your tenth, to the dollar. Sign here. Or make a mark, it is your bank.'];

export const WANT_TALK: readonly Line[] = [...CUP_WORDS, ...Object.values(SOLD_WORDS), TENTH];
