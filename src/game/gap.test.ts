// When dodge is jump: an edge ahead, or a ledge only a jump would reach.
import { describe, expect, it } from 'vitest';
import { GAP, gapAhead } from './gap';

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
