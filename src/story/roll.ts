// The count at the Halt, as a clock: which name is up, when, and who says it.
// Most names roll by in half a second. Ada says ten aloud; Sato says his own
// eleven, and each is given a silence. Yours is last, and it waits.
import { ROSTER, rollOrder, type Bought } from './roster';
import { lineSecs, SCRIPT } from './script';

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
/** After a name nobody answers to: this much quiet, however long the name was. */
const QUIET = 1.35;
/** His name, and "Here." */
const SAM = 3.4;
const SAID = new Map(SCRIPT.filter((l) => l.id.startsWith('13.')).map((l) => [l.text, l.id]));

export const CALLS: readonly Call[] = (() => {
  let t = 2.5;
  return rollOrder().map((who): Call => {
    const sam = who.lamp === 212;
    const say = who.dead || who.aloud ? (SAID.get(`${who.name}.`) ?? null) : null;
    const secs = who.dead ? (say ? lineSecs(say) : 1.1) + QUIET : sam ? SAM : who.aloud ? ALOUD : ROLLS;
    const c: Call = { t, secs, who, by: who.dead ? 'sato' : who.aloud ? 'larkin' : null, say };
    t += secs;
    return c;
  });
})();

const end = CALLS.at(-1)!;
/** "There's one more name in this book." */
const more = end.t + end.secs + 0.6;
const you = more + 3.4;
/** The moments the shots cut on. `length` is when it asks for the one tap. */
const crew = CALLS.filter((c) => c.who.dead);
export const COUNT = {
  dead: crew[0]!.t,
  /** The seventh of the eleven, and the ninth: the hats, and the row of tags. */
  hats: crew[6]!.t,
  row: crew[8]!.t,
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
