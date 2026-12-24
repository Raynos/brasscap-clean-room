// The count at the Halt, as a clock: which name is up, when, who says it, and
// who answers. Ada reads; whoever she says aloud is there and says so, and the
// rest go by on their feet. Then Sato says his own eleven, and each is given a
// silence. Yours is last, and it waits.
import { ROSTER, rollOrder, type Bought } from './roster';
import { lineSecs, SCRIPT } from './script';

export interface Call {
  t: number;
  secs: number;
  who: Bought;
  /** Who reads it out; nobody for a name that only goes by. */
  by: 'larkin' | 'sato' | null;
  /** The script's number for the name, if it is said. */
  say: string | null;
  /** They are there: the number of their "Here.", and seconds after the name is up. */
  answer?: { id: string; at: number };
}

const ROLLS = 0.44;
/** Between a name and its answer, and after the answer. */
const BREATH = 0.35;
const AFTER = 0.5;
/** After a name nobody answers to: this much quiet, however long the name was. */
const QUIET = 2.5;
/** After the last of the eleven: the train's four notes, alone, over the row of lamps (audio/stings.ts `ending_four_g`). */
export const FOUR = { wait: 0.4, secs: 6.6 } as const;
/** His name, and "Here." */
const SAM = 5.2;
/** The first name: Ada has opened the book, and looked up once. */
const FIRST = 7.6;

/** Who answers aloud, and in whose voice (script.ts, 99). */
const ANSWERS: Readonly<Record<string, string>> = {
  'Nettie Boone': '99.01', 'Old Pete Lasker': '99.02', 'Clara Voss': '99.03', 'Patrick Shea': '99.04', 'Will Sorley': '99.05', 'Ruth Ann Tully': '99.06', 'Annie Mackay': '99.07',
  'Big Otto Kranz': '99.08', 'Mateo Vega': '99.09', 'Lupe Arriaga': '99.10', 'Kit Yarrow': '99.11', 'Bridget Noonan': '99.12', 'Josiah Pell': '99.13', 'Wilhelmina Fry': '99.14', 'Wen Li': '99.48',
};
const SAID = new Map(SCRIPT.filter((l) => /^(13\.|99\.4)/.test(l.id) && (l.who === 'larkin' || l.who === 'sato')).map((l) => [l.text, l.id]));

export const CALLS: readonly Call[] = (() => {
  let t = FIRST;
  return rollOrder().map((who): Call => {
    const sam = who.lamp === 212;
    const own = ANSWERS[who.name];
    const aloud = !!own || who.aloud;
    const say = who.dead || aloud ? (SAID.get(`${who.name}.`) ?? null) : null;
    const name = say ? lineSecs(say) : 1.1;
    // (two who raise a hand to it: Silvester Crane, Solomon Weiss)
    const secs = who.dead ? name + QUIET : sam ? SAM : own ? name + BREATH + lineSecs(own) + AFTER : aloud ? name + BREATH + 0.9 : ROLLS;
    if (sam) t += FOUR.secs;
    const c: Call = { t, secs, who, by: who.dead ? 'sato' : aloud ? 'larkin' : null, say, ...(own ? { answer: { id: own, at: name + BREATH } } : {}) };
    t += secs;
    return c;
  });
})();

const end = CALLS.at(-1)!;
/** "There's one more name in this book." */
const more = end.t + end.secs + 0.6;
const you = more + 3.6;
const crew = CALLS.filter((c) => c.who.dead);
/** The moments the shots cut on. `length` is when it asks for the one tap. */
export const COUNT = {
  first: FIRST,
  /** She looks up at them, over the names that go by; and back to the row. */
  eyes: CALLS.find((c) => c.who.name === 'Hattie Rusk')!.t,
  back: CALLS.find((c) => c.who.name === 'Kit Yarrow')!.t,
  dead: crew[0]!.t,
  sam: end.t,
  /** All eleven have been called: the lamps, and the four notes. */
  four: end.t - FOUR.secs,
  /** Sam's own answer, after his name is up. */
  samHere: 2.6,
  more,
  you,
  length: you + 2.4,
  /** After it is said: the face, and then nothing at all, and then the morning. */
  face: 2.6,
  nothing: 3.2,
  /** Then the train answers, from below: the same four notes on its whistle, and the music comes in when they are done. */
  answer: 4.6,
  names: ROSTER.length,
} as const;

/** How many names have been called by `t`, and the one that is up. */
export function callAt(t: number): { n: number; call: Call | null } {
  let n = 0;
  while (n < CALLS.length && CALLS[n]!.t <= t) n++;
  const call = n ? CALLS[n - 1]! : null;
  return { n, call: call && t < call.t + call.secs ? call : null };
}

/** What is said at `t`: a name, or somebody's answer to it. */
export function saidAt(t: number): string | null {
  const { call } = callAt(t);
  if (!call) return null;
  return call.answer && t >= call.t + call.answer.at ? call.answer.id : call.say;
}

/** The count of people called by `t`, with the part of the one that is up: how far along the row the picture is. */
export function alongAt(t: number): number {
  const i = CALLS.findLastIndex((c) => c.t <= t);
  if (i < 0) return 0;
  const c = CALLS[i]!;
  return i + Math.min(1, (t - c.t) / c.secs);
}
