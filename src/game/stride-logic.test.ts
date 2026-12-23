import { describe, expect, it } from 'vitest';
import { goRound, pickSide, pickWay, ROUND, roundStep, SLIDE, slideGain, VAULT, vaultFits, vaultTime, vaultX, vaultY } from './stride-logic';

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

describe('along, round and over', () => {
  const none = { side: Infinity, ahead: 0 };
  const at = (side: number) => ({ side, ahead: 1 });

  it('takes the nearer end, and gives the way he is turned anyway a metre', () => {
    expect(goRound(none)).toBe(false);
    expect(pickWay(at(0.5), at(2), 0)).toBe(1);
    expect(pickWay(at(2), at(0.5), 0)).toBe(-1);
    expect(pickWay(at(1.4), at(0.6), 1)).toBe(1);
    expect(pickWay(at(2.5), at(0.6), 1)).toBe(-1);
    expect(pickWay(none, at(2.5), 1)).toBe(-1);
    // a wall with no end near: along it the way it turns him, and square on, neither
    expect(pickWay(none, none, -1)).toBe(-1);
    expect(pickWay(none, none, 0)).toBe(0);
  });

  it('keeps a walking pace along a wall ten degrees off square, and never slows a slide the controller makes faster', () => {
    expect(slideGain((2 * Math.PI) / 180)).toBe(0);
    expect(slideGain((10 * Math.PI) / 180)).toBeGreaterThan(0.5);
    for (let d = 5; d < 90; d++) {
      const off = (d * Math.PI) / 180;
      expect(slideGain(off)).toBeGreaterThanOrEqual(Math.sin(off));
      expect(slideGain(off)).toBeLessThanOrEqual(1);
      expect(slideGain(off + 0.01)).toBeGreaterThanOrEqual(slideGain(off) - 1e-9);
    }
    expect(slideGain(SLIDE.full, false)).toBe(0);
  });

  it('goes over what comes from the shin to the chest, and not over a mesa', () => {
    expect(vaultFits(0.3, 0.3, 1.3)).toBe(false);
    expect(vaultFits(0.5, 0.3, 1.3)).toBe(true);
    expect(vaultFits(1.2, 1, 1.3)).toBe(true);
    expect(vaultFits(1.4, 0.3, 1.3)).toBe(false);
    expect(vaultFits(0.9, VAULT.deep + 0.1, 1.3)).toBe(false);
  });

  it('clears the top all the way across, lands where it said, and is over in under a second', () => {
    for (const up of [0.5, 0.9, 1.2]) {
      const { rise, all } = vaultTime(up, 1.6);
      expect(all).toBeLessThan(0.75);
      const on = 0.15;
      const off = 0.6;
      let x = -1;
      for (let t = 0; t <= all; t += 1 / 120) {
        const u = vaultX(t, rise, all, on);
        expect(u).toBeGreaterThanOrEqual(x);
        x = u;
        if (u > on && u < off) expect(vaultY(t, rise, all, 10, 9.8, 10 + up, on, off)).toBeGreaterThanOrEqual(10 + up);
      }
      expect(vaultX(all, rise, all, on)).toBe(1);
      expect(vaultY(all, rise, all, 10, 9.8, 10 + up, on, off)).toBeCloseTo(9.8, 6);
    }
  });
});
