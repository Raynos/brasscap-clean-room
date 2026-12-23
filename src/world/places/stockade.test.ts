import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Physics } from '../../physics/physics';
import { Dresser } from '../dress';
import type { KeepOut } from '../scatter';
import { registerCampKinds, tinCamps } from './camps';

// Survey at a constant grade, independent of changes to the terrain bake.
// Hash the pre-dressing boxes, cylinders, keep-outs and full transforms
// of every log and outer spike. The gaps matter to both shots and sight.
const survey = [
  ['Narrows', 47, 159, 4, '4d9833bdaa1efaeb'],
  ['Widow’s Bend', 40, 116, 1, '89c0fd44c67beb6d'],
  ['Gate Rock', 49, 154, 2, '90c94dd65ccfe538'],
] as const;

describe('Tin Hand camps', () => {
  for (const [i, camp] of tinCamps.entries()) {
    const [name, solids, stakes, draws, signature] = survey[i];
    it(name + ' keeps its lines and fits the original cells', () => {
      const shapes: unknown[] = [], keep: KeepOut[] = [];
      // Dresser reuses the argument vectors. Copy them before they move.
      const record = (...args: unknown[]) => shapes.push(JSON.parse(JSON.stringify(args.slice(0, 4))));
      const d = new Dresser({ addBox: record, addCylinder: record } as unknown as Physics, { heightAt: () => 18 });
      registerCampKinds(d);
      camp(d, keep);
      const points: (number | string)[][] = [];
      for (const [kind, k] of d['kinds']) {
        expect(k.geo.getAttribute('grain').getW(0)).toBeGreaterThan(0);
        for (const c of k.cells.values()) {
          for (let j = 0; j < c.m.length; j += 16) points.push([kind, ...c.m.slice(j, j + 16)]);
        }
      }
      expect(shapes).toHaveLength(solids);
      expect(points).toHaveLength(stakes);
      const data = JSON.stringify([shapes, keep, points], (_, v) => typeof v === 'number' ? Math.round(v * 1e5) : v);
      expect(createHash('sha256').update(data).digest('hex').slice(0,16)).toBe(signature);
      d['bakeStill']();
      expect(d['cells'].size).toBe(draws);
      let tris = 0;
      for (const m of d['cells'].values()) {
        expect(m.pos.every(Number.isFinite)).toBe(true);
        tris += m.idx.length / 3;
      }
      expect(tris).toBeLessThanOrEqual(40_000);
    });
  }
});
