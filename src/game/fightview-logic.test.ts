import { describe, expect, it } from 'vitest';
import { partAngle, partSwing, SWING } from './director-logic';
import { armFor, FOE, foeAlpha, foeTop, placeCost, ROUND, TILT, tiltFor, type Place } from './fightview-logic';

const rad = (d: number) => (d * Math.PI) / 180;

describe('the view tilts for a foe over his head or under his feet', () => {
  for (const [name, half, tall] of [['a phone', rad(38), true], ['a desktop', rad(28), false]] as const)
    it(`leaves it alone while both are in it, and gives the least that will do, on ${name}`, () => {
      // (a man two metres off on the level, seen from the arm)
      expect(tiltFor(-0.12, rad(-20), rad(-3), half, tall).pitch).toBe(-0.12);
      for (let low = -60; low < 20; low += 5)
        for (let high = low + 2; high < 60; high += 5) {
          const t = tiltFor(-0.12, rad(low), rad(high), half, tall);
          if (t.over > 0) continue;
          const y = (e: number) => Math.tan(rad(e) - t.pitch) / Math.tan(half);
          expect(y(high), `${low} to ${high}`).toBeLessThanOrEqual((tall ? TILT.topTall : TILT.top) + 1e-6);
          expect(y(low), `${low} to ${high}`).toBeGreaterThanOrEqual(-(tall ? TILT.bottomTall : TILT.bottom) - 1e-6);
        }
    });

  it('shares out what does not fit', () => {
    const t = tiltFor(0, rad(-50), rad(50), rad(28), false);
    expect(t.over).toBeGreaterThan(0);
    expect(Math.abs(t.pitch)).toBeLessThan(0.1);
  });

  it('gives no more arm for a man on the level, some for a vulture overhead, and never more than it may', () => {
    expect(armFor(4.3, 0.12, 1.7, 0, foeTop(1.8), 2, 0.5, rad(28), false)).toBe(4.3);
    const bird = armFor(4.3, 0.12, 1.7, 4.5, foeTop(1), 1, 0.4, rad(28), false);
    expect(bird).toBeGreaterThan(4.3);
    expect(armFor(4.3, 0.12, 1.7, 30, foeTop(1), 1, 0.4, rad(28), false)).toBeCloseTo(4.3 + TILT.longer, 5);
  });
});

describe('a foe at his back', () => {
  it('is swung clear of him and of the lens, not looked through', () => {
    for (const arm of [2.5, 4.3, 6])
      for (const dist of [0.8, 1.5, 2.5, 3.5])
        for (let off = Math.PI - 0.5; off < Math.PI + 0.3; off += 0.05)
          for (const side of [1, -1] as const) {
            const a = Math.atan2(Math.sin(off * side), Math.cos(off * side));
            const { swing } = partSwing(a, dist, arm, side);
            if (Math.abs(swing) >= SWING.most - 1e-9) continue; // (as far as it goes)
            const now = a - swing;
            const lens = Math.sqrt(arm * arm + dist * dist + 2 * arm * dist * Math.cos(now));
            expect(lens, `${dist} m behind, arm ${arm}`).toBeGreaterThan(Math.min(SWING.clear, arm) - 0.05);
            expect(Math.abs(partAngle(Math.abs(Math.atan2(Math.sin(now), Math.cos(now))), dist, arm)), `${dist} m behind, arm ${arm}`).toBeGreaterThan((SWING.body * 0.5) / lens);
          }
  });

  it('stays on the side he is held on when he steps across the line', () => {
    expect(partSwing(Math.PI - 0.05, 1.5, 4.3, 1).side).toBe(1);
    expect(partSwing(-Math.PI + 0.1, 1.5, 4.3, 1).side).toBe(1);
    expect(partSwing(-Math.PI + 0.6, 1.5, 4.3, 1).side).toBe(-1);
    // (and no jump as he does)
    const a = partSwing(Math.PI - 0.01, 1.5, 4.3, 1).swing;
    const b = partSwing(-Math.PI + 0.01, 1.5, 4.3, 1).swing;
    expect(Math.abs(a - b)).toBeLessThan(0.05);
  });

  it('is nobody\'s trouble behind the lens', () => {
    expect(partSwing(Math.PI, 8, 4.3, 1).swing).toBe(0);
  });

  it('never goes to a ghost, but for one against the lens', () => {
    expect(foeAlpha(FOE.whole)).toBe(1);
    expect(foeAlpha(2)).toBe(1);
    expect(foeAlpha(0.1)).toBe(0);
  });
});

describe('a foe behind rock', () => {
  const p = (o: Partial<Place>): Place => ({ turn: 0, crane: 0, arm: 4.3, seen: 1, part: 0.4, half: 0.4, ...o });
  it('takes no place that does not show him, nor one with no room', () => {
    expect(placeCost(p({ seen: 0 }), 0, 0, 4.3)).toBe(Infinity);
    expect(placeCost(p({ arm: ROUND.least - 0.1 }), 0, 0, 4.3)).toBe(Infinity);
  });
  it('likes the least change best, the whole of him, and both of them in the width of the picture', () => {
    const c = (o: Partial<Place>, turn = 0) => placeCost(p(o), turn, 0, 4.3);
    expect(c({ turn: 0.5 })).toBeLessThan(c({ turn: 1.5 }));
    expect(c({ crane: 0.45 })).toBeLessThan(c({ crane: 0.9 }));
    expect(c({ turn: 1 }, 1)).toBeLessThan(c({ turn: -1 }, 1));
    // (his head and shoulders over the ledge are worth a small turn to better, not a swing right round)
    expect(c({ turn: 0.5 })).toBeLessThan(c({ seen: 0.5 }));
    expect(c({ turn: 1 })).toBeGreaterThan(c({ seen: 0.5 }));
    // (past the rock, but off the edge of the picture: no place at all)
    expect(c({ part: 1.2 })).toBe(Infinity);
  });
});
