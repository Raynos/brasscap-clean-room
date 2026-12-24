// Did what a bot's run was asked for happen? Said by the game's own quest log when the run ends, not by the bot having
// ended: until 24 Dec 2026 run.mjs ended 0 whatever came of it, and quests nobody finished were green on GitHub.
export const MAINS = Array.from({ length: 13 }, (_, i) => `mq${String(i + 1).padStart(2, '0')}`);
export type States = Record<string, string | null>;
export interface Run {
  /** One quest; without it all thirteen, and `also` after them. */
  until?: string;
  also?: string[];
  /** The step on which it goes over the side of the train once. */
  jump?: string;
  /** So many minutes of play are what is asked for: the clock has to have run out on a bot still playing. */
  soak?: boolean;
  /** Quest by quest as the page was entered, and as it was left. Null: the page did not answer. */
  first: States | null;
  last: States | null;
  jumped?: boolean;
  /** Stopped from outside. */
  cut?: boolean;
  timeUp?: boolean;
  /** Why the bot itself stopped. */
  done?: string | null;
}

/** The quests a run is for. */
export const asked = ({ until = '', also = [] }: Pick<Run, 'until' | 'also'> = {}): string[] => (until ? [until] : [...MAINS, ...also]);

/** Every reason why the run is not what it says. None: it is. */
export function wrongs(r: Run): string[] {
  const out: string[] = [], want = asked(r), last = r.last;
  const why = r.timeUp ? '; its time was up' : r.done ? `; the bot: ${r.done.split('\n')[0]}` : '';
  if (r.cut) out.push('stopped from outside');
  if (r.soak) {
    if (!r.timeUp) out.push(`it ended before its time was up${why}`);
  } else if (!last) out.push('the page could not be asked what was done');
  else {
    const not = want.filter((id) => last[id] !== 'done');
    if (not.length) out.push(`not done: ${not.map((id) => `${id} (${last[id] ?? 'no such quest'})`).join(', ')}${why}`);
    if (want.every((id) => r.first?.[id] === 'done')) out.push(`nothing was played: ${want.join(', ')} was done in the save it began from`);
  }
  if (r.jump && !r.jumped) out.push(`it never went over the side of the train on ${r.jump}`);
  return out;
}
