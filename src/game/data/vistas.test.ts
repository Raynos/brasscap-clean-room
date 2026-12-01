import { describe, expect, it } from 'vitest';
import { VISTAS } from './vistas';

describe('first sights', () => {
  it('have unique ids, a place to stand inside the cube and something far enough off to look at', () => {
    expect(new Set(VISTAS.map((v) => v.id)).size).toBe(VISTAS.length);
    for (const v of VISTAS) {
      for (const p of [v.stand, v.look]) {
        for (const c of p) {
          expect(c, v.id).toBeGreaterThanOrEqual(-20);
          expect(c, v.id).toBeLessThanOrEqual(520);
        }
      }
      expect(v.r, v.id).toBeGreaterThanOrEqual(2);
      expect(v.r, v.id).toBeLessThanOrEqual(14);
      const d = Math.hypot(v.look[0] - v.stand[0], v.look[1] - v.stand[1], v.look[2] - v.stand[2]);
      expect(d, `${v.id}: the view is a long look, not a prop at arm's length`).toBeGreaterThan(15);
      expect(v.hold ?? 3.4, v.id).toBeLessThanOrEqual(6);
    }
  });

  it('never fire one inside another (the second would be swallowed)', () => {
    for (const a of VISTAS) {
      for (const b of VISTAS) {
        if (a === b) continue;
        const d = Math.hypot(a.stand[0] - b.stand[0], a.stand[2] - b.stand[2]);
        if (Math.abs(a.stand[1] - b.stand[1]) < 4) expect(d, `${a.id} / ${b.id}`).toBeGreaterThan(a.r + b.r);
      }
    }
  });
});
