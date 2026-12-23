import { describe, expect, it } from 'vitest';
import { FC, MOUSE, frameFor, shoulder, turnBy, weigh, wrap } from './fightcam-logic';

describe('fight camera', () => {
  it('leaves the view alone while the foe is in frame or the thumb is busy', () => {
    expect(turnBy(0.3, 5, 1 / 60)).toBe(0);
    expect(turnBy(-FC.dead, 5, 1 / 60)).toBe(0);
    expect(turnBy(1.2, 0.2, 1 / 60)).toBe(0);
  });

  it('turns toward a foe that slips out of frame, and only as far as the edge', () => {
    let off = 1.2;
    for (let i = 0; i < 60 * 4; i++) off -= turnBy(off, 5, 1 / 60);
    expect(off).toBeGreaterThanOrEqual(FC.dead - 1e-6);
    expect(off).toBeLessThan(FC.dead + 0.02);
    expect(turnBy(-1.2, 5, 1 / 60)).toBeLessThan(0);
  });

  it('hurries for a foe behind the shoulder, and never overshoots on a long frame', () => {
    expect(Math.abs(turnBy(2.6, 5, 1 / 60))).toBeGreaterThan(Math.abs(turnBy(1.6, 5, 1 / 60)) * 1.5);
    expect(turnBy(2.6, 5, 2)).toBeCloseTo(2.6 - FC.dead, 6);
  });

  it('gives a man no extra room and a wyrm plenty, less of it far off', () => {
    expect(frameFor(1.8, 0.4, 3)).toEqual({ back: 0, up: 0 });
    const near = frameFor(7, 1.6, 5);
    expect(near.back).toBe(FC.maxBack);
    expect(near.up).toBeGreaterThan(0.8);
    expect(near.up).toBeLessThanOrEqual(FC.maxUp);
    const far = frameFor(7, 1.6, 22);
    expect(far.back).toBeLessThan(near.back * 0.5);
    expect(frameFor(7, 1.6, 40).back).toBe(0);
  });

  it('frames the boss over the coyote at its heels, and wraps angles', () => {
    expect(weigh(9, true, false)).toBeLessThan(weigh(5, false, false));
    expect(weigh(5, false, true)).toBeLessThan(weigh(5, false, false));
    expect(wrap(Math.PI * 2 + 0.3)).toBeCloseTo(0.3, 6);
    expect(wrap(-Math.PI - 0.2)).toBeCloseTo(Math.PI - 0.2, 6);
  });

  it('shoulders the drifter out of a body, harder the deeper in, and not at all outside it', () => {
    expect(shoulder(0.4, 0.7)).toBe(0);
    expect(shoulder(0.4, 0.3)).toBeGreaterThan(0);
    expect(shoulder(1.9, 0.8)).toBeGreaterThan(shoulder(1.9, 1.5));
    expect(shoulder(1.9, 1.85)).toBe(0);
    expect(shoulder(5, 0)).toBe(10);
  });
});

describe('with a mouse', () => {
  it('a hand that moved it lately has the view to itself, and a foe in the picture turns nothing', () => {
    expect(turnBy(2.6, MOUSE.rest - 0.05, 1 / 60, true)).toBe(0);
    expect(turnBy(0.55, 9, 1 / 60, true)).toBe(0);
  });
  it('a foe behind the lens is brought back into the picture', () => {
    let off = 2.9;
    for (let i = 0; i < 60 * 2; i++) off -= turnBy(off, 5, 1 / 60, true);
    expect(off).toBeLessThan(0.72);
  });
});
