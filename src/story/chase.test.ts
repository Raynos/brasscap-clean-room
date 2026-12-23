import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../world/heightfield.node';
import { REACH, RUN, runAt, startFor } from './chase-logic';

const hf = loadHeightField();

describe('the foreman\'s run', () => {
  it.skipIf(!hf)('keeps to open, level ground, with room for a horse either side (baked rock)', () => {
    const bad: string[] = [];
    const round = RUN.reduce((a, p, i) => a + Math.hypot(RUN[(i + 1) % RUN.length]![0] - p[0], RUN[(i + 1) % RUN.length]![1] - p[1]), 0);
    for (let s = 0; s < round; s += 1) {
      const p = runAt(s);
      const y = hf!.heightAt(p.x, p.z);
      for (const [dx, dz] of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]] as const) {
        const e = hf!.heightAt(p.x + dx, p.z + dz);
        if (Math.abs(e - y) > 1.2) bad.push(`${p.x.toFixed(0)},${p.z.toFixed(0)}: ${(e - y).toFixed(1)} m`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('starts him well out of reach wherever the drifter stands, a reload at the gate included', () => {
    for (let x = 395; x <= 450; x += 5)
      for (let z = 235; z <= 340; z += 5) {
        const p = runAt(startFor(x, z));
        expect(Math.hypot(p.x - x, p.z - z), `${x},${z}`).toBeGreaterThan(REACH * 3);
      }
  });
});
