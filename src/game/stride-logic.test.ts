import { describe, expect, it } from 'vitest';
import { pickSide, ROUND, roundStep } from './stride-logic';

const open = { side: ROUND.lateral, ahead: ROUND.ahead };
const shut = { side: 0.1, ahead: 0 };
const blindAlley = { side: ROUND.lateral, ahead: 0.4 };

describe('going round small things', () => {
  it('goes the open way round, and treats a wall (both sides shut) as a wall', () => {
    expect(pickSide(open, shut)).toBe(1);
    expect(pickSide(shut, open)).toBe(-1);
    expect(pickSide(shut, shut)).toBe(0);
    // room to the side but nothing past it: still a wall
    expect(pickSide(blindAlley, blindAlley)).toBe(0);
  });

  it('keeps to the side it chose while both stay open', () => {
    expect(pickSide(open, open, -1)).toBe(-1);
    expect(pickSide(open, open, 1)).toBe(1);
    expect(pickSide({ side: ROUND.lateral, ahead: 1.1 }, open)).toBe(-1);
  });

  it('steps mostly sideways, a little on, at the wanted length', () => {
    const s = roundStep(0, 1, 1, 0.09);
    expect(Math.hypot(s.x, s.z)).toBeCloseTo(0.09, 6);
    expect(s.z).toBeGreaterThan(0);
    expect(Math.abs(s.x)).toBeGreaterThan(s.z);
    expect(roundStep(0, 1, -1, 1).x).toBeCloseTo(-roundStep(0, 1, 1, 1).x, 6);
  });
});
