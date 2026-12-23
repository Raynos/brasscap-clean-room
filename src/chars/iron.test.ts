import { describe, expect, it } from 'vitest';
import { MeshBuilder } from './build';
import { addFittings } from './fittings';
import { navy } from './iron';

describe('the three finishes on the Navy', () => {
  it.each(['a', 'b', 'c'] as const)('keeps the bore, origin and budget with every fit on %s', style => {
    const m = new MeshBuilder();
    expect(navy(m, 0xc9973a, style).tip).toBe(0.28);
    const bare = m.idx.length / 3;
    addFittings(m, 'revolvers', 7);
    const g = m.geometry();
    expect(g.boundingBox!.max.z).toBeCloseTo(0.28, 5);
    expect(g.boundingBox!.min.y).toBeLessThan(-0.09);
    expect(g.index!.count / 3).toBeLessThanOrEqual(2500);
    expect(g.index!.count / 3).toBeGreaterThan(bare);
    expect(m.pos.every(Number.isFinite)).toBe(true);
    g.dispose();
  });
});
