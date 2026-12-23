// What is said while you play: nobody stops for it, and nothing waits on it.
// Three ways in: a quest step begins (`mq06.5` is step 5 of quest 6, counted
// from 0), something is used, or a fight says so (a boss's words in
// mobs/brains.ts and the Queen's in queen.ts are script numbers).
export interface Heard {
  /** `mq06.5`: that step has just begun. `use:<id>`: that thing was used. `script:<key>`: a fight says it is time. */
  on: string;
  say: readonly string[];
  /** Seconds before the first word. */
  wait: number;
  /** Not said here once there is a scene of this name: it says them. */
  unless?: string;
}

export const HEARD: readonly Heard[] = [
  // at the fence, Hester's back turned: the bet
  { on: 'mq02.3', say: ['2.12', '2.13', '2.14'], wait: 1 },
  // the fence: riders, and after them (who won the dollar is for story.ts to say, first)
  { on: 'mq02.4', say: ['2.22', '2.23'], wait: 4.5 },
  { on: 'mq02.5', say: ['2.24'], wait: 1.5 },
  // Amos, walking you home (walk.ts says how far along)
  { on: 'script:home:1', say: ['2.25'], wait: 0 },
  { on: 'script:home:2', say: ['2.26'], wait: 0 },
  { on: 'script:home:3', say: ['2.27'], wait: 0 },
  // Jubal, after you
  { on: 'mq06.5', say: ['6.22'], wait: 2 },
  // Rosa, from beside her posts, and as you come up over the bluff
  { on: 'mq07.0', say: ['7.10'], wait: 2.5 },
  { on: 'mq07.2', say: ['7.11', '7.12'], wait: 1.5 },
  // Wen Li, out of the cage
  { on: 'use:wen_cage', say: ['9.15'], wait: 0.8 },
  // Crowe, down the speaking tube by the cage (10.12 is his last word as it drops: story.ts)
  { on: 'mq10.1', say: ['10.10', '10.11'], wait: 0.8 },
  { on: 'use:section_crew_tags', say: ['11.10'], wait: 0.6 },
  // Crowe, down the last of the ladders, and when his armour is a wreck
  { on: 'mq12.6', say: ['12.30', '12.31'], wait: 2.5 },
  // (his plate shut for the first time in a fight, and the lamps out: crowe-room.ts)
  { on: 'script:crowe:posts', say: ['12.36'], wait: 0.6 },
  { on: 'mq12.8', say: ['12.35'], wait: 1 },
  // the platform at Underhalt (13.01 to 13.03 follow straight on from 12.52)
  { on: 'mq13.1', say: ['13.04'], wait: 1 },
  { on: 'mq13.2', say: ['13.05', '13.06'], wait: 1, unless: 'aboard' },
  // the Queen quiet for the first time, and nobody has rung the brass (queen.ts)
  { on: 'script:queen:brass', say: ['13.07'], wait: 0 },
];

/**
 * Lines a player can finish the story without hearing, and why. Everything
 * else in the script is on the required path (heard.test.ts plays it).
 */
export const MAY_MISS: Readonly<Record<string, string>> = {
  '2.04': 'Fitch, asked again',
  '3.05': 'Ada, asked again: the way to the Lazy K',
  '5.05': 'Ada, asked again: where Ignacio is',
  '6.04': 'Wicks, asked again: the way to Perdition',
  '8.04': 'Sato, asked again',
  '8.05': 'Sato, asked again',
  '8.06': 'Sato, asked again',
  '9.04': 'Rosa, asked again',
  '9.05': 'Rosa, asked again',
  '9.06': 'Rosa, asked again',
  '10.04': 'Ada, asked again: which shaft',
  '11.05': 'Wen, asked again',
  '11.06': 'Agnes, asked before the pumps run',
  '12.12': 'Wen, asked again',
  '12.13': 'Wen, asked again',
  '12.14': 'Wen, asked again',
  '2.20': 'you won the bottles (or 2.21)',
  '2.21': 'Amos won the bottles (or 2.20)',
  '2.28': 'Amos, if you wander off on the way home',
  '14.01': 'the raid on Main Street, if you are in town for it',
  '14.02': 'the raid',
  '14.03': 'the raid',
};

/** What a boss says to pass the time (51.10 and on): never over anybody else, nor late, after them. */
export const idleTalk = (id: string): boolean => /^5\d\.[1-9]\d$/.test(id);

/** Script numbers in place of words: '5.21 5.22' is two lines of the script, in order. */
export function scriptIds(text: string): string[] | null {
  return /^\d+\.\d\d( \d+\.\d\d)*$/.test(text) ? text.split(' ') : null;
}
