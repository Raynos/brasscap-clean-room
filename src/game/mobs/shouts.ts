// What the common foes call out, by number (src/story/script.ts, 61 to 63).
// Each man has one of the two voices of his kind and keeps it: .01 to .09 are
// the first voice's lines, .11 to .19 the second's. Nobody says what has been
// said already in the same fight (mobs.ts bark): when the lines are used up,
// they fight without a word.
import type { EnemyDef } from '../defs';

interface Kind {
  /** On first sight of the drifter. */
  spot: readonly string[];
  /** Giving up the chase. */
  leave: readonly string[];
}

const TIN: Kind = { spot: ['61.01', '61.02', '61.03', '61.11', '61.12', '61.13', '61.14'], leave: ['61.05', '61.16'] };
const OUTLAW: Kind = { spot: ['62.01', '62.02', '62.03', '62.11', '62.12', '62.13'], leave: ['62.04', '62.14'] };
const FLOCK: Kind = { spot: ['63.01', '63.02'], leave: ['63.03'] };
/** With a stick of dynamite in his hand, and from the saddle. */
const POWDER = ['61.06', '61.07'];
const SADDLE = ['61.17'];

/** Said by Beasts' set pieces: the Deacon as his bell comes down, and to whoever comes down the well after him; Lou calling for a rope. */
export const DEACON_FALL = '51.05';
export const DEACON_BELOW = '51.02';
export const LOU_ROPE = '57.03';

/** Dandy Jim and Lariat Lou are heard in voices of their own, and do not borrow another's. */
export const OWN_VOICE: ReadonlySet<string> = new Set(['elite_dandy_jim', 'elite_lariat_lou']);

const kindOf = (d: EnemyDef): Kind => (d.look === 'acolyte' ? FLOCK : d.title && /Tin|Crowe|Train Guard/.test(d.title) ? TIN : OUTLAW);

export function spotLines(d: EnemyDef): readonly string[] {
  if (OWN_VOICE.has(d.id)) return [];
  const k = kindOf(d);
  if (k !== TIN) return k.spot;
  if (d.brain === 'thrower') return [...k.spot, ...POWDER];
  return d.brain === 'rider' ? [...k.spot, ...SADDLE] : k.spot;
}

export const leaveLines = (d: EnemyDef): readonly string[] => (OWN_VOICE.has(d.id) ? [] : kindOf(d).leave);

/** A line any of a kind may call, rather than one person's own. */
export const isCommon = (line: string): boolean => /^6\d\.\d\d$/.test(line);

/** Those of `lines` in this man's voice. Anything that is not a common shout is anybody's. */
export function inVoice(lines: readonly string[], m: { def: EnemyDef; homeX: number; homeZ: number }): readonly string[] {
  if (!lines.some(isCommon)) return lines;
  const { def: d } = m;
  // (dynamite and the saddle have lines in one voice only)
  const second = kindOf(d) !== FLOCK && d.brain !== 'thrower' && (d.brain === 'rider' || Math.abs(Math.floor(m.homeX * 7 + m.homeZ * 13)) % 2 === 1);
  return lines.filter((l) => !isCommon(l) || (l.charAt(3) === '1') === second);
}
