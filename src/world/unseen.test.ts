import { describe, expect, it } from 'vitest';
import { bySize, BANDS } from './small';
import { blockedAt, clear, cornersOf, standFor, underRock } from './unseen';

/** A tableland at 100 with a canyon 100 m wide, 80 deep, along x = 200..300. */
const land = (x: number): number => (x > 200 && x < 300 ? 20 : 100);

describe('what the land hides', () => {
  it('hides the canyon floor from the tableland, and not from the rim', () => {
    expect(clear(land, 50, 102, 0, 250, 22, 0)).toBe(false);
    expect(clear(land, 198, 102, 0, 290, 22, 0)).toBe(true);
  });
  it('sees across the canyon and along the floor', () => {
    expect(clear(land, 50, 102, 0, 400, 104, 0)).toBe(true);
    expect(clear(land, 250, 24, 0, 250, 22, 400)).toBe(true);
  });
  it('sees a thing on the ground, and one just under an overhang', () => {
    expect(clear(land, 50, 102, 0, 180, 100, 0)).toBe(true);
    expect(clear(land, 250, 60, -200, 308, 40, 0)).toBe(true);
  });
  it('does not lose a thing to a bump lower than the margin', () => {
    const bump = (x: number): number => (Math.abs(x - 100) < 4 ? 101.5 : 100);
    expect(clear(bump, 0, 101, 0, 200, 100.6, 0)).toBe(true);
  });
  it('knows when the eye is under rock', () => {
    expect(underRock(land, 50, 40, 0)).toBe(true);
    expect(underRock(land, 50, 101, 0)).toBe(false);
  });
  it('picks points that reach the ends of a thing, its top first', () => {
    const P = Array.from({ length: 200 }, (_, i) => [i, i === 120 ? 9 : 0, 0]);
    const q = standFor(P.length, (i, out) => out.set(P[i]!), 3);
    expect(q[1]).toBe(9);
    expect(Math.min(q[3]!, q[6]!)).toBeLessThan(2);
    expect(Math.max(q[3]!, q[6]!)).toBeGreaterThan(197);
  });
});

describe('small things leave first', () => {
  const pos: number[] = [];
  const idx: number[] = [];
  const box = (x: number, y: number, w: number, h: number, d: number): void => {
    const b = pos.length / 3;
    for (let i = 0; i < 8; i++) pos.push(x + (i & 1 ? w : 0), y + (i & 2 ? h : 0), i & 4 ? d : 0);
    for (const [a, c, e, f] of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [2, 6, 7, 3], [0, 1, 5, 4]] as const)
      idx.push(b + a, b + c, b + e, b + a, b + e, b + f);
  };
  it('keeps every triangle once', () => {
    pos.length = idx.length = 0;
    for (let i = 0; i < 40; i++) box(i * 3, 0, 0.02 + i * 0.05, 0.05 + i * 0.1, 0.05);
    const r = bySize(pos, idx);
    const all = [...r.base, ...[...r.bands.values()].flat()];
    expect(all.length).toBe(idx.length);
    const key = (a: number[]): string[] => Array.from({ length: a.length / 3 }, (_, t) => a.slice(t * 3, t * 3 + 3).join()).sort();
    expect(key(all)).toEqual(key(idx));
    for (const far of r.bands.keys()) expect(BANDS).toContain(far);
  });
  it('lets a lone bottle go and keeps a shed', () => {
    pos.length = idx.length = 0;
    box(0, 0, 0.08, 0.25, 0.08);
    box(10, 0, 4, 3, 4);
    const r = bySize(pos, idx);
    expect(r.base.length).toBe(36);
    expect(Math.max(...r.bands.keys())).toBeLessThanOrEqual(75);
  });
  it('keeps the boards of a wall as long as the wall', () => {
    pos.length = idx.length = 0;
    box(50, 0, 0.2, 3, 0.03);
    const alone = [...bySize(pos, idx).bands.keys()];
    pos.length = idx.length = 0;
    for (let i = 0; i < 24; i++) box(i * 0.2, 0, 0.2, 3, 0.03);
    const r = bySize(pos, idx);
    // the faces of the boards outlast one board's; only their edges leave early
    expect(alone.length).toBeGreaterThan(0);
    expect(r.base.length).toBeGreaterThanOrEqual(24 * 12);
  });
});

it('the near corners of a slice of far country are among the points that stand for it', () => {
  // a wedge from 250 m to 20 km, 22.5 degrees wide, as the plain's slices are
  const P: number[][] = [];
  for (let r = 250; r < 20000; r *= 1.25) for (let k = 0; k <= 14; k++) P.push([r * Math.cos((k / 14) * 0.39), 0, r * Math.sin((k / 14) * 0.39)]);
  const q = cornersOf(P.length, (i, out) => out.set(P[i]!));
  const near = (x: number, z: number) => Math.min(...Array.from({ length: q.length / 3 }, (_, i) => Math.hypot(q[i * 3]! - x, q[i * 3 + 2]! - z)));
  expect(near(250, 0)).toBeLessThan(1);
  expect(near(250 * Math.cos(0.39), 250 * Math.sin(0.39))).toBeLessThan(1);
});

describe('asking again after a step', () => {
  it('gives the answer the whole line gives, from where the rock was the last time', () => {
    let looks = 0;
    const land = (x: number, z: number): number => (looks++, 30 * Math.sin(x / 37) * Math.cos(z / 51) + 14 * Math.sin((x + z) / 19));
    let slow = 0;
    let quick = 0;
    let odd = 0;
    let hid = 0;
    for (let k = 0; k < 60; k++) {
      const [x, z] = [Math.cos(k * 2.4) * (90 + k * 6), Math.sin(k * 2.4) * (90 + k * 6)];
      const y = land(x, z) + 3;
      let by = 0;
      for (let step = 0; step < 40; step++) {
        const [ex, ez] = [step * 0.5, step * 0.2];
        const ey = land(ex, ez) + 2;
        looks = 0;
        const whole = clear(land, ex, ey, ez, x, y, z);
        const all = looks;
        looks = 0;
        by = blockedAt(land, ex, ey, ez, x, y, z, by);
        if (whole !== (by === 0)) odd++;
        if (whole) continue;
        hid++;
        slow += all;
        quick += looks;
      }
    }
    expect(hid).toBeGreaterThan(500);
    expect(odd).toBeLessThan(12); // (rock that just touches the line: the samples fall a little otherwise)
    expect(quick).toBeLessThan(slow * 0.3);
  });
});
