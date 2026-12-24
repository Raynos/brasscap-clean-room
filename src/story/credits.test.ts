// The credits: whose names, in what order, what the licences ask for, and when they come.
import { describe, expect, it } from 'vitest';
import { bookOf, BY, CREDITS, MADE_WITH, STROLL, strolled } from './credits';
import { ROSTER } from './roster';
import { getScene } from './scenes';

describe('the credits', () => {
  it('have the sixty-one of the book: those who came home, you the last of them, and then the eleven', () => {
    const { home, crew } = bookOf('Rio Calder');
    expect(home.length + crew.length).toBe(61);
    expect(new Set([...home, ...crew]).size).toBe(61);
    expect(home.at(-1)).toBe('Rio Calder');
    expect(crew).toEqual(ROSTER.filter((r) => r.dead).map((r) => r.name));
  });

  it('say what the licences ask for (docs/v3/build/licences.md)', () => {
    const all = MADE_WITH.join('\n');
    for (const words of ['Built with Fish Audio', 'VoxCPM2 by OpenBMB', 'Music made with an AI model, MiniMax-Music3.', 'MOSS-SoundEffect', 'MHR, Momentum Human Rig', 'Meta Platforms', 'three.js', 'Rapier', 'Made with Claude']) expect(all).toContain(words);
    // (the owner has not said yet)
    expect(BY).toBe('');
  });

  it('come after a walk through the town, and only in it', () => {
    const w = { m: 0, s: 0 };
    let t = 0;
    while (!strolled(w, 4 / 60, 1 / 60, 20)) t += 1 / 60;
    expect(t).toBeGreaterThan(9);
    expect(t).toBeLessThan(20);
    expect(strolled({ m: 99, s: 999 }, 1, 1, STROLL.street.r + 1)).toBe(false);
    // somebody who only stands and looks gets them too; a leap across the map is no walk
    expect(strolled({ m: 0, s: STROLL.secs }, 0, 1, 5)).toBe(true);
    expect(strolled({ m: 0, s: 0 }, 60, 1 / 60, 5)).toBe(false);
  });

  it('can be skipped, and leave the street alone again before they end', () => {
    const def = getScene('credits')!;
    expect(def.free).toBeFalsy();
    expect(def.length).toBeGreaterThan(CREDITS.down + 2);
  });
});
