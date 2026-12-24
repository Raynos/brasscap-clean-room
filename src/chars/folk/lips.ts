// Mouths for lines that nobody has timed by hand: the words and how long they take go in, the moves of a face come out.
// Whoever has a new body and the speaker's name moves their mouth to it (Folk.who); nobody has to find them first.
import type { Line } from './face';

const MOVES = ['jaw', 'close', 'press', 'funnel', 'pucker', 'stretch', 'rollLow', 'upperUp', 'lowerDown'] as const;
type Shape = Partial<Record<(typeof MOVES)[number], number>>;

// (the same strengths as tools/people/say.py, which works from a recording)
const A: Shape = { jaw: 0.66, lowerDown: 0.42, upperUp: 0.28 };
const E: Shape = { jaw: 0.5, stretch: 0.18, lowerDown: 0.42, upperUp: 0.24 };
const I: Shape = { jaw: 0.3, stretch: 0.4, lowerDown: 0.42, upperUp: 0.16 };
const O: Shape = { jaw: 0.6, funnel: 0.7, lowerDown: 0.25 };
const U: Shape = { jaw: 0.24, funnel: 0.45, pucker: 0.6 };
const M: Shape = { jaw: 0.06, close: 1, press: 0.3 };
const F: Shape = { jaw: 0.12, rollLow: 1, upperUp: 0.4 };
const S: Shape = { jaw: 0.08, stretch: 0.32, lowerDown: 0.48, upperUp: 0.26 };
const T: Shape = { jaw: 0.16, stretch: 0.06, lowerDown: 0.3 };
const K: Shape = { jaw: 0.28, lowerDown: 0.22 };
const L: Shape = { jaw: 0.32, upperUp: 0.2, lowerDown: 0.3 };
const SHUT: Shape = {};

/** spelling to sound, near enough for a mouth: longest first; [letters, shape, how long it takes] */
const SOUNDS: [string, Shape, number][] = [
  ['igh', I, 1.5], ['ough', O, 1.5],
  ['th', F, 0.8], ['sh', U, 0.9], ['ch', U, 0.9], ['wh', U, 0.7], ['ph', F, 0.9], ['ck', K, 0.7], ['ng', K, 0.8],
  ['ee', I, 1.5], ['ea', I, 1.4], ['oo', U, 1.5], ['ou', O, 1.5], ['ow', O, 1.5], ['oa', O, 1.5], ['ai', E, 1.4], ['ay', E, 1.5], ['oy', O, 1.5], ['oi', O, 1.5],
  ['a', A, 1.2], ['e', E, 1], ['i', I, 1], ['o', O, 1.2], ['u', A, 1], ['y', I, 0.9],
  ['b', M, 0.8], ['m', M, 0.9], ['p', M, 0.8], ['f', F, 0.9], ['v', F, 0.8], ['w', U, 0.8], ['q', U, 0.8], ['r', U, 0.7], ['l', L, 0.8],
  ['s', S, 0.9], ['z', S, 0.9], ['x', S, 0.9], ['j', U, 0.9],
  ['c', K, 0.7], ['g', K, 0.7], ['k', K, 0.7], ['h', E, 0.4], ['d', T, 0.6], ['t', T, 0.6], ['n', T, 0.7],
];
const PAUSE: Record<string, number> = { ',': 3, ';': 4, ':': 4, '.': 6, '?': 6, '!': 5, '—': 4 };

/** The one word sixty people say, close by: by its letters the r made a duck's bill of it. A small open mouth, a little wide. */
const HERE: Shape = { jaw: 0.3, stretch: 0.3, lowerDown: 0.26, upperUp: 0.08 };

/** a spoken line out of its words */
export function mouth(text: string, seconds = Math.max(0.8, text.length / 15)): Line {
  const s = text.toLowerCase();
  const run: [Shape, number][] = [];
  for (let i = 0; i < s.length; ) {
    const c = s[i]!;
    if (/^here\b/.test(s.slice(i, i + 5)) && !/[a-z]/.test(s[i - 1] ?? ' ')) run.push([HERE, 3]), (i += 4);
    else if (PAUSE[c]) run.push([SHUT, PAUSE[c]!]), i++;
    else if (c === ' ') {
      // (words run on into one another: only a breath of a gap)
      const last = run[run.length - 1];
      if (last && last[0] !== SHUT) last[1] += 0.25;
      i++;
    } else {
      const hit = SOUNDS.find(([l]) => s.startsWith(l, i));
      i += hit ? hit[0].length : 1;
      // (a silent e, and a letter said twice)
      if (!hit || (hit[0] === 'e' && !/[a-z]/.test(s[i] ?? ' ') && run.length > 1) || (run.length && run[run.length - 1]![0] === hit[1])) continue;
      run.push([hit[1], hit[2]]);
    }
  }
  while (run.length && run[run.length - 1]![0] === SHUT) run.pop();
  const whole = run.reduce((n, r) => n + r[1], 0) || 1;
  const row = (t: number, x: Shape) => [t, ...MOVES.map((m) => x[m] ?? 0)];
  const keys = [row(0, SHUT)];
  let t = 0.05;
  const each = Math.max(0.1, seconds - 0.2) / whole;
  for (const [shape, n] of run) {
    if (shape === SHUT) keys.push(row(t + Math.min(0.12, n * each * 0.4), SHUT));
    // (at a run no mouth reaches the whole of every sound)
    const k = Math.min(1, 0.55 + (n * each) / 0.16);
    keys.push(row(t + n * each * (shape === SHUT ? 0.9 : 0.5), Object.fromEntries(Object.entries(shape).map(([m, v]) => [m, v * k]))));
    t += n * each;
  }
  keys.push(row(Math.max(t + 0.1, seconds), SHUT));
  return { moves: [...MOVES], keys, dur: seconds };
}

/** what is being said aloud now, and by whom; `n` counts, so that a line said twice is heard twice */
export const lips: { who: string; line: Line | null; n: number } = { who: '', line: null, n: 0 };

/** say this, or hush (null) */
export function aloud(who: string | null, text = '', seconds?: number): void {
  lips.who = who ?? '';
  lips.line = who && text ? mouth(text, seconds) : null;
  lips.n++;
}
