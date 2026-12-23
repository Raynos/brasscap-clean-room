import { describe, expect, it } from 'vitest';
import { bootState } from './front-logic';
import { backTo, comesBack, LOST, lossesFrom, scaleAfter } from './lost-logic';

describe('a lost graphics device', () => {
  it('counts only the losses of the last minutes, whatever it finds written', () => {
    expect(lossesFrom(null, 1000)).toEqual([]);
    expect(lossesFrom('nonsense', 1000)).toEqual([]);
    expect(lossesFrom('{"a":1}', 1000)).toEqual([]);
    const now = 10 * LOST.memory;
    expect(lossesFrom(JSON.stringify([now - LOST.memory - 1, now - 1000, 'x', now + 5]), now)).toEqual([now - 1000]);
  });
  it('comes back of itself twice, and softer each time; then it asks', () => {
    expect(comesBack([1])).toBe(true);
    expect(comesBack([1, 2])).toBe(true);
    expect(comesBack([1, 2, 3])).toBe(false);
    expect(scaleAfter([])).toBe(1);
    expect(scaleAfter([1])).toBeLessThan(1);
    expect(scaleAfter([1, 2])).toBeLessThan(scaleAfter([1]));
    expect(scaleAfter([1, 2, 3, 4, 5, 6])).toBeGreaterThan(0.5);
  });
  it('comes back into play, not to the title and not to a new game', () => {
    for (const s of ['', '?ride&drifter=2&touch', '?new', '?touch&tier=phone', '?title']) {
      const to = backTo('/', s);
      expect(bootState(to.slice(1)), to).toBe('play');
      expect(to).not.toMatch(/ride|new|title|drifter/);
    }
    expect(backTo('/', '?touch&hud=2')).toBe('/?touch=&hud=2&back=1');
  });
});
