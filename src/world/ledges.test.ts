import { describe, expect, it } from 'vitest';
import { lighting } from '../render/lit';
import { headlessWorld } from './headless.node';
import { loadHeightField } from './heightfield.node';
import { RAIL_Y, trackPath } from './layout';
import { MOUTHS, inside, mouthRocks, normalOf, type V3 } from './ledges';

const hf = loadHeightField()!;
const blocks = mouthRocks((x, z) => hf.heightAt(x, z));
const path = trackPath();
const at = (s: number): V3 => {
  const p: V3 = [0, 0, 0];
  path.at(s, p);
  return p;
};

describe('the rock over the tunnel’s mouths', () => {
  it('stands where the railroad puts the stonework', async () => {
    await headlessWorld();
    const m = lighting.uMouths.value.toArray();
    for (const { id, s } of MOUTHS) {
      const [x, , z] = at(s);
      const off = Math.min(Math.hypot(m[0]! - x, m[1]! - z), Math.hypot(m[2]! - x, m[3]! - z));
      expect(off, `${id}: the arch has moved, ledges.ts MOUTHS has not`).toBeLessThan(0.4);
    }
  });

  it('faces the air on every side', () => {
    for (const b of blocks) {
      let out = 0;
      for (const f of b) {
        const n = normalOf(f);
        const c = [0, 1, 2].map((q) => (f.p[0][q]! + f.p[1][q]! + f.p[2][q]!) / 3) as V3;
        const e = 0.03;
        if (inside(b, c[0] - n[0] * e, c[1] - n[1] * e, c[2] - n[2] * e) && !inside(b, c[0] + n[0] * e, c[1] + n[1] * e, c[2] + n[2] * e)) out++;
      }
      // (a facet or two may graze the test's own ray)
      expect(out / b.length).toBeGreaterThan(0.94);
    }
  });

  it('leaves the line clear: the cars, whoever rides on their roofs, and the lens behind them', () => {
    const over: string[] = [];
    for (const { s } of MOUTHS)
      for (let d = -24; d <= 24; d += 1.5) {
        const [x, y, z] = at((s + d + path.length) % path.length);
        const [ax, , az] = at((s + d + 0.5 + path.length) % path.length);
        const l = Math.hypot(ax - x, az - z);
        for (let side = -3.2; side <= 3.2; side += 0.8)
          for (let up = 0; up <= 9.6; up += 0.8)
            if (blocks.some((b) => inside(b, x - ((az - z) / l) * side, y + up, z + ((ax - x) / l) * side))) over.push(`at ${s + d}, ${side.toFixed(1)} across, ${up.toFixed(1)} up`);
      }
    expect(over).toEqual([]);
  });

  it('is a cap that juts over the arch, in few planes', () => {
    expect(blocks.flat().length).toBeLessThan(2100);
    for (const { s, out } of MOUTHS) {
      const [x, , z] = at((s + out * 4 + path.length) % path.length);
      let roof = false;
      for (let up = 10; up < 18; up += 0.5) roof ||= blocks.some((b) => inside(b, x, RAIL_Y + up, z));
      expect(roof).toBe(true);
    }
  });
});
