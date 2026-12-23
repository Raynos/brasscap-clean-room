import { describe, expect, it } from 'vitest';
import { LAYERS, pickLayers, sunLine } from './haze';

const SUN = { x: -0.844, y: 0.248, z: 0.475 };

describe('the line the sun reaches down to', () => {
  const N = 101;
  const flat = () => new Float32Array(N * N).fill(10);
  it('is under open ground, so all of it is lit', () => {
    const l = sunLine(flat(), N, N, 2, SUN);
    for (let j = 40; j < 60; j++) expect(l[j * N + 50]!).toBeLessThan(10);
  });
  it('is high behind a butte, comes down with the sun, and only on the side away from it', () => {
    const h = flat();
    for (let j = 40; j <= 60; j++) for (let i = 45; i <= 50; i++) h[j * N + i] = 60;
    const l = sunLine(h, N, N, 2, SUN);
    const tan = SUN.y / Math.hypot(SUN.x, SUN.z);
    // ten columns down-sun of the butte's edge, along the shadow
    const j = Math.round(50 - 10 * (0.475 / 0.844));
    const run = 20 * Math.hypot(1, 0.475 / 0.844);
    expect(l[j * N + 60]!).toBeGreaterThan(60 - run * tan - 3);
    expect(l[j * N + 60]!).toBeLessThan(60 - run * tan + 3);
    expect(l[50 * N + 30]!).toBeLessThan(10);
  });
});

describe('the layers of haze', () => {
  it('come and go without a jump as the eye moves', () => {
    let last = new Map<string, number>();
    for (let t = 0; t <= 4000; t++) {
      const now = new Map(pickLayers(40 + t * 0.1, 254, 60 + t * 0.09, 3).map((p) => [p.layer.id, p.k]));
      if (t) for (const id of new Set([...last.keys(), ...now.keys()])) expect(Math.abs((now.get(id) ?? 0) - (last.get(id) ?? 0)), `${id} at step ${t}`).toBeLessThan(0.04);
      last = now;
    }
  });
  it('are shallow', () => {
    for (const l of LAYERS) expect(l.r[1]).toBeLessThanOrEqual(Math.min(l.r[0], l.r[2]) / 2);
  });
});
