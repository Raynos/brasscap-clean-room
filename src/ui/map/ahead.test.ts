// The arrow at the picture's edge on a run (a newcomer, 24 Dec: metres falling evenly, the arrow left, right, down, down, up).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { bearing } from '../gun-guide';
import { leadOn } from './marker';
import { RouteMap, type Step } from './route';

const line = (n: number, step = 3): Step[] => Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, z: i * step }) as Step);

it.each([0, 0.9, 2, 4])('keeps pointing the way of a straight run %f m beside the walk', (off) => {
  const path = line(30);
  for (let z = 0; z < 60; z += 0.25) {
    // the marker may still wait for a foothold passed by up to 13 m ago
    for (const late of [0, 2, 4]) {
      const at = Math.max(0, Math.ceil(z / 3) - late);
      const to = leadOn(path, at, { x: off, y: 0, z })!;
      const b = bearing(to.x - off, to.z - z, 0, 50)!;
      expect(Math.abs(b.turn), `at ${z}, foothold ${at}`).toBeLessThan(off > 2 ? 0.8 : 0.6);
    }
  }
});

it.each([7, 10, 12.5])('never points back to a foothold passed by, %f m beside the walk', (off) => {
  const path = line(30);
  for (let z = 3; z < 60; z += 0.25) {
    const to = leadOn(path, Math.max(0, Math.ceil(z / 3) - 1), { x: off, y: 0, z })!;
    expect(to.z, `at ${z}`).toBeGreaterThanOrEqual(z);
  }
});

it('shows a bend when it is near, and does not cut the corner from far', () => {
  // north for 12 m, then east
  const path = [...line(5), ...Array.from({ length: 6 }, (_, i) => ({ x: (i + 1) * 3, y: 0, z: 12 }) as Step)];
  expect(leadOn(path, 0, { x: 0, y: 0, z: 0 })).toMatchObject({ x: 0, z: 9 });
  expect(leadOn(path, 3, { x: 0, y: 0, z: 7 })!.x).toBeLessThan(3.1);
  expect(leadOn(path, 4, { x: 0, y: 0, z: 11.6 })!.x).toBeGreaterThan(5);
});

it('stops at a ladder or a lift, and says nothing far from the walk', () => {
  const path = [...line(3), { x: 0, y: 9, z: 6, by: 'ladder' } as Step, { x: 0, y: 9, z: 30 } as Step];
  expect(leadOn(path, 0, { x: 0, y: 0, z: 0 })).toMatchObject({ y: 0, z: 6 });
  expect(leadOn(path, 0, { x: 40, y: 0, z: 0 })).toBeUndefined();
});

// (it was two ways along the river, which nobody could walk: the arrow goes by the ladders there now)
it.each([[240, 60, 160, 126], [160, 126, 300, 82]])('leads a runner a metre beside the walk through town, %i %i to %i %i', (fx, fz, tx, tz) => {
  const map = new RouteMap(Uint8Array.from(gunzipSync(readFileSync(new URL('../../../public/map/routes.bin', import.meta.url)))).buffer);
  let route = null;
  for (let y = 245; y < 262 && !route; y += 0.5) route = map.path({ x: fx, y, z: fz }, { x: tx, z: tz });
  const pts = route!.pts;
  let all = 0;
  let wrong = 0;
  let at = 0;
  for (let i = 0; i + 1 < pts.length && !pts[i]!.by && !pts[i + 1]!.by; i++) {
    const p = pts[i]!;
    const q = pts[i + 1]!;
    const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const dx = (q.x - p.x) / len;
    const dz = (q.z - p.z) / len;
    for (let s = 0; s < len; s += 0.1) {
      const from = { x: p.x + dx * s + dz, y: p.y + ((q.y - p.y) * s) / len, z: p.z + dz * s - dx };
      // the marker counts a foothold as reached within 0.48 m, and finds a new way 13 m from it
      while (at < pts.length - 1 && Math.hypot(pts[at]!.x - from.x, pts[at]!.z - from.z) < 0.48) at++;
      if (Math.hypot(pts[at]!.x - from.x, pts[at]!.z - from.z) > 13) at = i + 1;
      const to = leadOn(pts, at, from) ?? pts[at]!;
      all++;
      if (Math.abs(bearing(to.x - from.x, to.z - from.z, Math.atan2(dx, dz), 50)!.turn) > 1.3) wrong++;
    }
  }
  expect(all).toBeGreaterThan(900);
  // (aiming at the next foothold itself it was 80 and 88 of a hundred)
  expect(wrong / all).toBeLessThan(0.05);
});
