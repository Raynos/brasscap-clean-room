// Lines said over play, fetched while there is still time. A talk's lines are fetched as you walk up, and a scene's as it
// begins; but nobody walks up to a boss's words or to Amos's on the way home, and on a phone's network a file asked for as
// the subtitle comes up is heard a third of a second after it. So: when a quest's step begins, whatever that step and the
// next may call for.
import { HEARD } from './heard';

/** What a step may call for that heard.ts does not name by its step: a fight's words, a chase's, a walk's; and the lines
 *  that open a scene in its first half second. */
const OVER: Readonly<Record<string, readonly string[]>> = {
  'mq01.0': ['1.01', '1.02', '1.03'],
  'mq02.3': ['2.20', '2.21'],
  'mq02.5': ['2.25', '2.26', '2.27', '2.28'],
  'mq03.3': ['3.10', '3.11', '3.12', '3.13'],
  'mq04.1': ['4.05'],
  'mq08.3': ['8.10', '8.11', '8.12'],
  'mq10.1': ['10.12'],
  'mq12.7': ['12.34', '12.36'],
  'mq13.2': ['13.07', '13.10', '13.11', '13.12', '13.13'],
  // the raid on Main Street: its first shout is the first anybody knows of it, and the others follow from that
  'shout:14.01': ['14.02', '14.03'],
};

const nextOf = (step: string): string => {
  const [q, n] = step.split('.');
  return `${q}.${Number(n) + 1}`;
};

/** The lines to have at hand from the moment a step begins (`mq02.5`: step 5 of quest 2, from 0). */
export function linesAhead(step: string): string[] {
  const out = new Set<string>();
  for (const on of [step, nextOf(step)]) {
    for (const h of HEARD) if (h.on === on) h.say.forEach((id) => out.add(id));
    OVER[on]?.forEach((id) => out.add(id));
  }
  return [...out];
}
