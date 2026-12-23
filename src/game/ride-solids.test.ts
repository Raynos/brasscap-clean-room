import { describe, expect, it } from 'vitest';
import { BLOCK_H, LIFTS, syncLiftSolids, type LiftSolids } from './ride-solids';

/** The colliders as switches. */
const fake = (stops: number) => {
  const c = () => ({ on: true, setEnabled(v: boolean) { this.on = v; } });
  return { gates: [c(), c()], blocks: Array.from({ length: stops }, c) };
};

describe('a landing block and the rider', () => {
  it('never stands in anybody riding the cage, all the way up and down', () => {
    for (const d of LIFTS) {
      const s = fake(d.stops.length);
      const [lo, hi] = [Math.min(...d.stops), Math.max(...d.stops)];
      for (let y = lo; y <= hi; y += 0.05) {
        syncLiftSolids(s as unknown as LiftSolids, d, -1, y);
        s.blocks.forEach((b, i) => {
          const apart = y > d.stops[i]! + BLOCK_H || y + 1.8 < d.stops[i]!;
          expect(b.on && !apart, `${d.id} stop ${i} at ${y.toFixed(2)}`).toBe(false);
        });
      }
    }
  });

  it('blocks every other landing while the cage stands at one', () => {
    for (const d of LIFTS)
      d.stops.forEach((_, at) => {
        const s = fake(d.stops.length);
        syncLiftSolids(s as unknown as LiftSolids, d, at);
        s.blocks.forEach((b, i) => expect(b.on).toBe(i !== at));
      });
  });
});
