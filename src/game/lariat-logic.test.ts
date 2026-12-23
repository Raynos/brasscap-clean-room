import { describe, expect, it } from 'vitest';
import { LARIAT_ANCHORS, LARIAT_POSTS } from '../world/lariat';
import { markSize, ROPE, angleBetween, choose, flyTime, haulEase, haulPoint, sag } from './lariat-logic';

describe('lariat: the throw', () => {
  it('takes longer the further it goes, within limits', () => {
    expect(flyTime(1)).toBe(ROPE.flyMin);
    expect(flyTime(12)).toBeGreaterThan(flyTime(8));
    expect(flyTime(500)).toBe(ROPE.flyMax);
  });

  it('measures the short way round between headings', () => {
    expect(angleBetween(3.1, -3.1)).toBeCloseTo(2 * Math.PI - 6.2, 5);
    expect(angleBetween(0.2, -0.2)).toBeCloseTo(0.4, 5);
  });

  it('goes for what is in the middle of the view', () => {
    const list = [
      { what: 'near, off to the side', dist: 6, heading: 0.8 },
      { what: 'further, dead ahead', dist: 9, heading: 0.02 },
      { what: 'behind', dist: 3, heading: 3 },
      { what: 'too far', dist: 40, heading: 0 },
    ];
    expect(choose(list, 0, 20, 1)?.what).toBe('further, dead ahead');
    expect(choose(list, 0.8, 20, 1)?.what).toBe('near, off to the side');
    expect(choose(list, -1.6, 20, 0.6)).toBeNull();
  });

  it('catches what is underfoot whatever the heading', () => {
    expect(choose([{ what: 'post', dist: 1, heading: 3 }], 0, 20, 0.6)?.what).toBe('post');
  });
});

describe('lariat: the haul', () => {
  it('starts at the thrower, ends under the lip and never dips below the start', () => {
    const from: [number, number, number] = [0, 20, 0];
    const lip: [number, number, number] = [4, 44, -1];
    const p: [number, number, number] = [0, 0, 0];
    expect(haulPoint(from, lip, 0, p)).toEqual([0, 20, 0]);
    expect(haulPoint(from, lip, 1, p)).toEqual([4, 44, -1]);
    let last = 20;
    for (let u = 0.05; u <= 1; u += 0.05) {
      haulPoint(from, lip, u, p);
      expect(p[1]).toBeGreaterThanOrEqual(last - 1e-9);
      last = p[1];
      // out from the wall: no further in than a straight line would be
      expect(p[0]).toBeLessThanOrEqual(4 * u + 1e-9);
    }
  });

  it('eases from 0 to 1 without going back', () => {
    expect(haulEase(0)).toBe(0);
    expect(haulEase(1)).toBe(1);
    let last = 0;
    for (let u = 0; u <= 1; u += 0.1) {
      expect(haulEase(u)).toBeGreaterThanOrEqual(last);
      last = haulEase(u);
    }
  });

  it('hangs a slack rope and pulls a taut one straight', () => {
    expect(sag(0.5, 10, 0)).toBe(0);
    expect(sag(0.5, 10, 1)).toBeGreaterThan(0.5);
    expect(sag(0, 10, 1)).toBeCloseTo(0, 6);
  });
});

describe('lariat: the plan', () => {
  it('gives every snag a foot below it within a throw and a top beside it', () => {
    for (const a of LARIAT_ANCHORS) {
      const rise = a.hook[1] - a.foot[1];
      expect(rise, a.id).toBeGreaterThan(6);
      expect(Math.hypot(a.hook[0] - a.foot[0], rise, a.hook[2] - a.foot[2]), a.id).toBeLessThan(30);
      expect(Math.hypot(a.top[0] - a.hook[0], a.top[2] - a.hook[2]), a.id).toBeLessThan(3);
      expect(Math.abs(a.top[1] - a.hook[1]), a.id).toBeLessThan(1.5);
    }
  });

  it('has three posts to practise on', () => {
    expect(LARIAT_POSTS.length).toBeGreaterThanOrEqual(3);
  });
});

it('the ring on a foe never takes more than a fifth of the picture, and at ten metres is as it was', () => {
  // a phone held upright: about 0.55 m of picture for every metre off
  for (const d of [1, 2, 3, 5]) expect(markSize('mob', d, d * 0.55) * 0.78).toBeLessThanOrEqual(d * 0.55 * 0.2 + 1e-9);
  expect(markSize('mob', 10, 10 * 1.8)).toBe(1.5);
  expect(markSize('anchor', 28, 28 * 1.8)).toBe(4.4);
});
