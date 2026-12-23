import { expect, it } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import { Rng } from '../../core/noise';
import { rock } from '../props/nature';
import { fracture } from './fracture';

for (const style of ['block', 'slab', 'boulder'] as const) {
  it('keeps a tilted ' + style + ' closed along its chips and bed', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const src = new MeshBuilder().translate(282, 231, 157).rotate(0.25, seed, 0.3);
      rock(src, new Rng(seed), 1.28, style === 'slab' ? 0.63 : 1.2, 0.83, 0xac6734, { style, sink: 0.55 });
      const m = fracture(src, seed + 712, 1.28, 0xac6734);
      expect(m.idx.length).toBeGreaterThan(src.idx.length);
      expect(m.idx.length / 3).toBeLessThan(300);
      // Faces own their vertices for flat shading. Match edges by position,
      // including those along the inward step between beds.
      const edges = new Map<string, number>();
      const point = (i: number) => m.pos.slice(3 * i, 3 * i + 3).map(v => v.toFixed(6)).join(',');
      for (let i = 0; i < m.idx.length; i += 3) {
        let a = point(m.idx[i + 2]!);
        for (let j = i; j < i + 3; j++) {
          const b = point(m.idx[j]!);
          const key = [a, b].sort().join('/');
          edges.set(key, (edges.get(key) ?? 0) + 1);
          a = b;
        }
      }
      expect(new Set(edges.values())).toEqual(new Set([2]));
    }
  });
}
