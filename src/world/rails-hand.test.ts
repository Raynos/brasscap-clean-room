// The hand-set guards obey the rules the scanned ones do: short straight
// pieces a drifter cannot walk up, with their own ids, clear of every way
// down that is meant.
import { describe, expect, it } from 'vitest';
import { RAIL_GAPS, RAILS } from './rails-data';
import { HAND_RAILS } from './rails-hand';
import { segDistance, segLength } from './rails-logic';

const MAX_SLOPE = 54;

describe('hand-set rail segments', () => {
  it('are short straight pieces with ids of their own', () => {
    const ids = new Set(RAILS.map((s) => s.id));
    for (const s of HAND_RAILS) {
      expect(ids.has(s.id), s.id).toBe(false);
      ids.add(s.id);
      const L = segLength(s);
      expect(L, s.id).toBeGreaterThan(0.2);
      expect(L, s.id).toBeLessThanOrEqual(6.05);
      expect(Math.abs(s.b[1] - s.a[1]) / L, `${s.id} too steep`).toBeLessThan(Math.tan((MAX_SLOPE * Math.PI) / 180));
    }
  });

  it('leave the meant ways down open', () => {
    for (const g of RAIL_GAPS)
      for (const s of HAND_RAILS) {
        if (Math.abs((s.a[1] + s.b[1]) / 2 - g.at[1]) > 4) continue;
        expect(segDistance(s, g.at[0], g.at[2]), `${s.id} shuts ${g.id}`).toBeGreaterThan(g.r);
      }
  });
});
