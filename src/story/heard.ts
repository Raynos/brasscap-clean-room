// What is said while you play: nobody stops for it, and nothing waits on it.
// Three ways in: a quest step begins (`mq06.5` is step 5 of quest 6, counted
// from 0), something is used, or a fight says so (a boss's words in
// mobs/brains.ts and the Queen's in queen.ts are script numbers).
export interface Heard {
  /** `mq06.5`: that step has just begun. `use:<id>`: that thing was used. */
  on: string;
  say: readonly string[];
  /** Seconds before the first word. */
  wait: number;
}

export const HEARD: readonly Heard[] = [
  // the fence: riders, and after them (who won the dollar is for story.ts to say, first)
  { on: 'mq02.4', say: ['2.22', '2.23'], wait: 4.5 },
  { on: 'mq02.5', say: ['2.24'], wait: 1.5 },
  // the Deacon, counting his flock up in the tower
  { on: 'mq05.5', say: ['5.20'], wait: 0.6 },
  // Jubal, after you
  { on: 'mq06.5', say: ['6.22'], wait: 2 },
  // Ma Hobb hears you on her ladders; Wen Li, out of the cage
  { on: 'mq09.3', say: ['9.10'], wait: 0.5 },
  { on: 'use:wen_cage', say: ['9.15'], wait: 0.8 },
  // Crowe, down the speaking tube by the cage (10.12 is his last word as it drops: story.ts)
  { on: 'mq10.1', say: ['10.10', '10.11'], wait: 0.8 },
  { on: 'use:section_crew_tags', say: ['11.10'], wait: 0.6 },
  // Crowe, down the last of the ladders, and when his armour is a wreck
  { on: 'mq12.6', say: ['12.30', '12.31'], wait: 2.5 },
  { on: 'mq12.8', say: ['12.35'], wait: 1 },
];

/** Script numbers in place of words: '5.21 5.22' is two lines of the script, in order. */
export function scriptIds(text: string): string[] | null {
  return /^\d+\.\d\d( \d+\.\d\d)*$/.test(text) ? text.split(' ') : null;
}
