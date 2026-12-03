import { describe, expect, it } from 'vitest';
import { BUILT_FLOOR, FADE_FLOOR, fitShape, holdAt, inShape, placeShape, ShapeGrid, sweepShape, type LensShape } from './lens-logic';

/** A bush: a thin trunk to 0.5 m, then a ring of leaves 1 m round from 0.6 to 2 m. */
function bush(): number[] {
  const p: number[] = [];
  for (let y = 0; y <= 0.5; y += 0.1) p.push(0.05, y, 0, -0.05, y, 0);
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    for (const y of [0.6, 1.3, 2]) p.push(Math.cos(a), y, Math.sin(a));
  }
  return p;
}

describe('fitShape', () => {
  it('takes the crown, not the trunk', () => {
    const s = fitShape(bush())!;
    expect(s.x).toBeCloseTo(0, 5);
    expect(s.z).toBeCloseTo(0, 5);
    expect(s.r).toBeCloseTo(1, 2);
    expect(s.lo).toBeCloseTo(0.6, 5);
    expect(s.hi).toBeCloseTo(2, 5);
  });

  it('reads only what was added after `from`', () => {
    const p = [50, 0, 50, 50, 9, 50, ...bush()];
    const s = fitShape(p, 2)!;
    expect(s.hi).toBeCloseTo(2, 5);
    expect(s.x).toBeCloseTo(0, 5);
  });

  it('is nothing for nothing', () => {
    expect(fitShape([])).toBeNull();
  });
});

describe('placeShape', () => {
  it('moves, turns and scales the cylinder with the instance', () => {
    const s: LensShape = { x: 1, z: 0, r: 1, lo: 0.5, hi: 2 };
    // turned a quarter (x -> -z), scaled 2, at (10, 3, 20)
    const e = [0, 0, -2, 0, 0, 2, 0, 0, 2, 0, 0, 0, 10, 3, 20, 1];
    const w = placeShape(s, e);
    expect(w.x).toBeCloseTo(10, 5);
    expect(w.z).toBeCloseTo(18, 5);
    expect(w.r).toBeCloseTo(2, 5);
    expect(w.lo).toBeCloseTo(4, 5);
    expect(w.hi).toBeCloseTo(7, 5);
  });
});

describe('sweepShape', () => {
  const s: LensShape = { x: 0, z: 0, r: 1, lo: 0, hi: 3 };

  it('stops a level arm at the side of the crown, short by the ball', () => {
    expect(sweepShape(s, -5, 1.5, 0, 1, 0, 0, 10, 0.25)).toBeCloseTo(3.75, 5);
  });

  it('misses beside it and over it', () => {
    expect(sweepShape(s, -5, 1.5, 2, 1, 0, 0, 10, 0.25)).toBe(10);
    expect(sweepShape(s, -5, 4, 0, 1, 0, 0, 10, 0.25)).toBe(10);
  });

  it('stops short of it when it lies past the end', () => {
    expect(sweepShape(s, -5, 1.5, 0, 1, 0, 0, 3, 0.25)).toBe(3);
  });

  it('meets the top of a low plant from above', () => {
    const low: LensShape = { x: 0, z: 0, r: 1, lo: 0, hi: 1 };
    const d = Math.SQRT1_2;
    // down at 45 degrees from (-2, 3): the top (grown to 1.25) is reached at x = -0.25
    expect(sweepShape(low, -2, 3, 0, d, -d, 0, 10, 0.25)).toBeCloseTo(1.75 / d, 5);
  });

  it('passes a plant it starts in (the drifter in its leaves)', () => {
    expect(sweepShape(s, 0.5, 1.5, 0, 1, 0, 0, 4, 0.25)).toBe(4);
  });

  it('goes straight up a trunk line without dividing by zero', () => {
    expect(sweepShape(s, 3, 0, 0, 0, 1, 0, 5, 0.25)).toBe(5);
  });
});

describe('inShape', () => {
  it('is inside, near, or out', () => {
    const s: LensShape = { x: 0, z: 0, r: 1, lo: 0, hi: 3 };
    expect(inShape(s, 0.5, 1, 0)).toBe(true);
    expect(inShape(s, 1.2, 1, 0)).toBe(false);
    expect(inShape(s, 1.2, 1, 0, 0.3)).toBe(true);
    expect(inShape(s, 0, 3.2, 0)).toBe(false);
  });
});

describe('ShapeGrid', () => {
  it('finds a plant from every square it covers, once', () => {
    const g = new ShapeGrid(8);
    g.add({ x: 7.5, z: 7.5, r: 2, lo: 0, hi: 3 });
    g.add({ x: 100, z: 100, r: 1, lo: 0, hi: 3 });
    expect(g.near(8.5, 8.5, 9, 9)).toEqual([0]);
    expect(g.near(0, 0, 20, 20)).toEqual([0]);
    expect(g.near(-30, -30, -20, -20)).toEqual([]);
  });

  it('sweeps against the nearest plant on the way, either way along x', () => {
    const g = new ShapeGrid(8);
    g.add({ x: 0, z: 0, r: 1, lo: 0, hi: 3 });
    g.add({ x: -3, z: 0, r: 0.5, lo: 0, hi: 3 });
    expect(g.sweep(-10, 1.5, 0, 1, 0, 0, 20, 0.25)).toBeCloseTo(6.25, 5);
    expect(g.sweep(10, 1.5, 0, -1, 0, 0, 20, 0.25)).toBeCloseTo(8.75, 5);
  });
});

describe('holdAt', () => {
  it('holds the arm at each plant, but a crown no nearer than its floor and a cactus no nearer than its own', () => {
    expect(holdAt(4.3, 4.3, 4.3)).toBe(4.3);
    expect(holdAt(4.3, 2.5, 4.3)).toBe(2.5);
    expect(holdAt(4.3, 0.4, 4.3)).toBe(BUILT_FLOOR);
    expect(holdAt(4.3, 4.3, 0.6)).toBe(FADE_FLOOR);
    expect(holdAt(4.3, 4.3, 2.5)).toBe(2.5);
    expect(holdAt(4.3, 0.4, 0.6)).toBe(BUILT_FLOOR);
    // (never past the arm's own length: a wall nearer still is the wall's business)
    expect(holdAt(0.9, 0.4, 0.6)).toBe(0.9);
  });
});
