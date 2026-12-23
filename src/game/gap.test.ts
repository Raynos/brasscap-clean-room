// When dodge is jump: an edge ahead, a ledge only a jump would reach, or
// something low in his way.
import { describe, expect, it } from 'vitest';
import { GAP, gapAhead, LOW, lowAhead } from './gap';

/** Ground whose height is `h(z)`; he stands at z = 0 on 0 and faces +z. */
const on = (h: (z: number) => number) =>
  gapAhead({ groundY: (_x: number, y: number, z: number, max: number) => (h(z) <= y && h(z) >= y - max ? h(z) : -Infinity) } as never, 0, 0, 0, 0, 1);

describe('gapAhead', () => {
  it('flat ground, slopes and stairs are not a gap', () => {
    expect(on(() => 0)).toBe(false);
    expect(on((z) => -z * 0.9)).toBe(false);
    expect(on((z) => z * 0.9)).toBe(false);
    expect(on((z) => -Math.floor(z / 0.3) * 0.18)).toBe(false);
  });

  it('a roof edge, a cliff and a canyon are', () => {
    expect(on((z) => (z > 1 ? -3 : 0))).toBe(true);
    expect(on((z) => (z > 1.4 ? -1.2 : 0))).toBe(true);
    expect(on((z) => (z > 0.6 ? -400 : 0))).toBe(true);
  });

  it('a drop too far off, or only a step down, is not', () => {
    expect(on((z) => (z > 1.6 ? -3 : 0))).toBe(false);
    expect(on((z) => (z > 0.6 ? -0.5 : 0))).toBe(false);
  });

  it('a ledge he cannot vault but could jump is; one he vaults or cannot reach is not', () => {
    expect(on((z) => (z > 0.6 ? 1.4 : 0))).toBe(true);
    expect(on((z) => (z > 0.6 ? 1.1 : 0))).toBe(false);
    expect(on((z) => (z > 0.6 ? 1.9 : 0))).toBe(false);
    expect(GAP.ledge[0]).toBeGreaterThan(1.2);
  });
});

describe('lowAhead', () => {
  /** As the solid world answers: a ray begun inside something ends where it began. */
  const low = (h: (z: number) => number) =>
    lowAhead({ groundY: (_x: number, y: number, z: number, max: number) => (h(z) > y ? y : h(z) >= y - max ? h(z) : -Infinity) } as never, 0, 0, 0, 0, 1);
  const crate = (at: number, top: number, deep = 1.1) => (z: number) => (z > at && z < at + deep ? top : 0);

  it('a crate, a barrel and a bench within two metres are something to jump', () => {
    expect(low(crate(0.5, 1.2))).toBe(true);
    expect(low(crate(1.7, 0.9, 0.6))).toBe(true);
    expect(low(crate(1.2, 0.5, 0.4))).toBe(true);
  });

  it('one farther off, a step, stairs, a bank, a wall and a boxcar are not', () => {
    expect(low(crate(LOW.far + 0.1, 1))).toBe(false);
    expect(low(crate(0.5, 0.3))).toBe(false);
    expect(low((z) => Math.floor(z / 0.3) * 0.18)).toBe(false);
    expect(low((z) => z * 0.9)).toBe(false);
    expect(low(crate(0.7, 1.7))).toBe(false);
    expect(low(crate(0.7, 3.2))).toBe(false);
  });

  it('nor is what stands past a drop', () => {
    expect(low((z) => (z < 0.7 ? 0 : z < 1.3 ? -3 : 0.9))).toBe(false);
  });

  it('counts from the ground before it, up a bank too', () => {
    expect(low((z) => z * 0.4 + (z > 1.5 ? 1 : 0))).toBe(true);
  });
});
