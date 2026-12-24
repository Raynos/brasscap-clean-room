// The credits: whose names, in what order, what the licences ask for, and when they come.
import { describe, expect, it } from 'vitest';
import { bookOf, BY, CREDITS, MADE_WITH, STROLL, strolled } from './credits';
import { ROSTER } from './roster';
import { getScene } from './scenes';
import { HOMECOMING } from './sets/marks';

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
    // at a run, at a walk; and at a run straight down the street, which has an end
    const walk = (pace: number, away: (m: number) => number) => {
      const w = { m: 0, s: 0 };
      while (!strolled(w, pace / 60, 1 / 60, away(w.m)));
      return w;
    };
    const run = walk(6, () => 20);
    expect(run.s).toBeCloseTo(25, 0);
    expect(run.m).toBeGreaterThan(80);
    expect(walk(2, () => 20).m).toBeCloseTo(80, 0);
    const straight = walk(6, (m) => Math.abs(HOMECOMING.you.z - m - STROLL.street.z));
    expect(straight.m).toBeGreaterThan(79);
    expect(straight.m).toBeLessThan(90);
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

  it('begin from a street whose name can be read: no flags and no lanterns hang across the letters', () => {
    // (world/places/street-stages.ts `home`: the cloth at z 93.4, and between it and the lens a line of lanterns and one of flags)
    const [ground, sign] = [250, { z: 93.4, y: 4.2 }];
    const { from, to } = getScene('homecoming')!.shots[0]!.laid!;
    for (const [x, y, z] of [from, to!])
      for (const line of [{ z: 103, top: 4.5 }, { z: 109.2, top: 4.75 }]) {
        const k = (z - line.z) / (z - sign.z);
        expect(k).toBeGreaterThan(0);
        expect(y - ground + (sign.y - (y - ground)) * k, `over the line at ${line.z} from ${x}`).toBeGreaterThan(line.top);
      }
  });
});
