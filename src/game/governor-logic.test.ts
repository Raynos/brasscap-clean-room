import { describe, expect, it } from 'vitest';
import { GOV, govStart, govern } from './governor-logic';

const feed = (ms: number[], s = govStart()) => ms.reduce((st, m) => govern(st, m), s);

describe('frame-rate governor', () => {
  it('leaves a phone that keeps up alone', () => {
    expect(feed(Array(40).fill(16.7)).scale).toBe(1);
    expect(feed(Array(40).fill(9)).scale).toBe(1);
  });

  it('steps down after two slow windows in a row, not one', () => {
    expect(feed([30]).scale).toBe(1);
    expect(feed([30, 16, 30, 16, 30]).scale).toBe(1);
    expect(feed([30, 30]).scale).toBe(0.9);
    expect(feed([30, 30, 30, 30]).scale).toBe(0.8);
  });

  it('never goes softer than the floor', () => {
    expect(feed(Array(60).fill(40)).scale).toBe(GOV.min);
  });

  it('climbs back slowly, and only with real room to spare', () => {
    const low = feed([30, 30, 30, 30]);
    expect(feed(Array(7).fill(10), low).scale).toBe(0.8);
    expect(feed(Array(8).fill(10), low).scale).toBe(0.9);
    expect(feed(Array(40).fill(16.7), low).scale).toBe(0.8);
    expect(feed(Array(40).fill(10), low).scale).toBe(1);
  });

  it('does not hunt: a scale that just fixed the frame rate stays put', () => {
    let s = feed([30, 30]);
    s = feed(Array(30).fill(17), s);
    expect(s.scale).toBe(0.9);
  });
});
