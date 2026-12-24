// What stands in the credits: over the street when everybody is home (story.ts),
// and always under Settings, where the licences want theirs to be found
// (docs/v3/build/licences.md has where each of these words comes from).
import { MUSIC_CREDIT } from '../audio/score';
import { ROSTER } from './roster';
import { VOICE_SET } from './voice-set';

export const TITLE = 'Brasscap';

/** Whose game it is. Empty until the owner says what is to stand here; an empty line is not shown. */
export const BY: string = '';

/** What it is made with, a line each. */
export const MADE_WITH: readonly string[] = [
  VOICE_SET.credit,
  MUSIC_CREDIT,
  'Sound effects made with MOSS-SoundEffect v2 by OpenMOSS (Apache 2.0), mixed with sounds made in code.',
  'People shaped from MHR, Momentum Human Rig, by Meta Platforms (Apache 2.0). Changed.',
  'The beat of a galloping horse from animaJS (MIT).',
  'Drawn with three.js, © 2010–2026 three.js authors (MIT).',
  'What falls, falls by Rapier (Apache 2.0).',
  'Made with Claude.',
].filter(Boolean);

/** The sixty-one of the book: those who came home, in its own order and you at the end, and then the eleven. */
export function bookOf(you: string): { home: string[]; crew: string[] } {
  return { home: [...ROSTER.filter((r) => !r.dead).map((r) => r.name), you], crew: ROSTER.filter((r) => r.dead).map((r) => r.name) };
}

/** All of it as lines, for the title's page of them. */
export function creditLines(): { cls: string; words: string }[] {
  const { home, crew } = bookOf('You');
  const all = [{ cls: 'by', words: BY }, { cls: 'names', words: home.join(' · ') }, { cls: 'names gone', words: crew.join(' · ') }, ...MADE_WITH.map((words) => ({ cls: 'made', words }))];
  return all.filter((l) => l.words);
}

/**
 * The scene's clock, seconds: the street alone, the page goes up over it while the light goes and the lamps stay, and the
 * street alone again. Then from below Sam's four notes, the last that is heard; and black.
 */
export const CREDITS = { up: 2.2, down: 45, four: 46.6, black: 52, end: 54 } as const;
/**
 * They come once somebody has walked through the town: this far on foot, and not before `least` (what people say on the
 * way is the point of it, and at a run it was over in eight seconds); or, for who stands and looks, this long in it. At
 * the end of the street (`edge`) nobody is kept waiting.
 */
export const STROLL = { metres: 80, least: 25, secs: 80, street: { x: 228, z: 92, r: 75 }, edge: 58 } as const;

/** One step of that walk; true when it is time. */
export function strolled(w: { m: number; s: number }, moved: number, dt: number, away: number): boolean {
  if (away > STROLL.street.r) return false;
  // (a leap is not a walk)
  if (moved < 3) w.m += moved;
  w.s += dt;
  return (w.m >= STROLL.metres && (w.s >= STROLL.least || away > STROLL.edge)) || w.s >= STROLL.secs;
}
