// The count at the Halt, as a clock: which name is up, when, and who says it.
// Most names roll by in half a second. Ada says ten aloud; Sato says his own
// eleven, and each is given a silence. Yours is last, and it waits.
import { ROSTER, rollOrder, type Bought } from './roster';

export interface Call {
  t: number;
  secs: number;
  who: Bought;
  /** Who reads it out; nobody for a name that only rolls. */
  by: 'larkin' | 'sato' | null;
}

const ROLLS = 0.5;
const ALOUD = 1.7;
/** A name nobody answers to: the name, and then the quiet. */
const DEAD = 2.0;
const SAM = 3.0;

export const CALLS: readonly Call[] = (() => {
  let t = 2.5;
  return rollOrder().map((who): Call => {
    const sam = who.lamp === 212;
    const secs = who.dead ? DEAD : sam ? SAM : who.aloud ? ALOUD : ROLLS;
    const c: Call = { t, secs, who, by: who.dead ? 'sato' : who.aloud ? 'larkin' : null };
    t += secs;
    return c;
  });
})();

const end = CALLS.at(-1)!;
const you = end.t + end.secs + 0.8;
/** The moments the shots cut on. `length` is when it asks for the one tap. */
export const COUNT = {
  dead: CALLS.find((c) => c.who.dead)!.t,
  sam: end.t,
  you,
  length: you + 2.2,
  names: ROSTER.length,
} as const;

/** How many names have been called by `t`, and the one that is up. */
export function callAt(t: number): { n: number; call: Call | null } {
  let n = 0;
  while (n < CALLS.length && CALLS[n]!.t <= t) n++;
  const call = n ? CALLS[n - 1]! : null;
  return { n, call: call && t < call.t + call.secs ? call : null };
}
