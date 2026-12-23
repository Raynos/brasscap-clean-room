// The count at the Halt, as a clock: which name is up, when, and who says it.
// Most names roll by in half a second. Ada says ten aloud; Sato says his own
// eleven, and each is given a silence. Yours is last, and it waits.
import { ROSTER, rollOrder, type Bought } from './roster';
import { SCRIPT } from './script';

export interface Call {
  t: number;
  secs: number;
  who: Bought;
  /** Who reads it out; nobody for a name that only rolls. */
  by: 'larkin' | 'sato' | null;
  /** The script's number for the name, if it is said. */
  say: string | null;
}

const ROLLS = 0.5;
const ALOUD = 1.7;
/** A name nobody answers to: the name, and then the quiet. */
const DEAD = 2.0;
/** His name, and "Here." */
const SAM = 3.4;
const SAID = new Map(SCRIPT.filter((l) => l.id.startsWith('13.')).map((l) => [l.text, l.id]));

export const CALLS: readonly Call[] = (() => {
  let t = 2.5;
  return rollOrder().map((who): Call => {
    const sam = who.lamp === 212;
    const secs = who.dead ? DEAD : sam ? SAM : who.aloud ? ALOUD : ROLLS;
    const c: Call = { t, secs, who, by: who.dead ? 'sato' : who.aloud ? 'larkin' : null, say: who.dead || who.aloud ? (SAID.get(`${who.name}.`) ?? null) : null };
    t += secs;
    return c;
  });
})();

const end = CALLS.at(-1)!;
/** "There's one more name in this book." */
const more = end.t + end.secs + 0.6;
const you = more + 3.4;
/** The moments the shots cut on. `length` is when it asks for the one tap. */
export const COUNT = {
  dead: CALLS.find((c) => c.who.dead)!.t,
  sam: end.t,
  more,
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
