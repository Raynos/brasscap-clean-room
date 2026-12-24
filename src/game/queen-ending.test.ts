// The ending on the train: what she does to it, as numbers.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { thickAt } from '../chars/queenTail';
import { singing, DARK } from './queen-dark';
import { alongRow, coil, LIFT } from './queen-lift';
import { HANDS, reachOf } from './queen-hands';
import { headAt, SIGHT } from './queen-sight';

describe('the coach in her coils', () => {
  it('keeps clear of the windows the lens looks at, and lets them be seen', () => {
    const row: THREE.Vector3[] = [];
    const n = coil(row, 0, -14);
    const p = new THREE.Vector3();
    let clear = 0;
    for (let z = -4.2; z <= 4.2; z += 0.2) {
      let covered = false;
      for (let d = 0; d < 90; d += 0.25) {
        alongRow(row, n, d, p);
        const r = thickAt(d, LIFT.size);
        // (in front of the glass, on its side, at its height)
        if (-LIFT.side * p.x > 1.2 && Math.abs(p.z - z) < r && p.y - r < 2.5 && p.y + r > 2.5) covered = true;
      }
      if (!covered) clear++;
    }
    expect(clear / 43).toBeGreaterThan(0.6);
  });

  it('ends in the river', () => {
    const row: THREE.Vector3[] = [];
    const n = coil(row, 0, -14);
    expect(row[n - 1]!.y).toBeLessThan(-30);
  });
});

describe('before she is seen', () => {
  it('rings the brass from the last car to the first, once', () => {
    const heard: number[] = [];
    for (let t = 0; t < 40; t += 1 / 60) {
      const i = singing(t, 7);
      if (i >= 0 && heard.at(-1) !== i) heard.push(i);
    }
    expect(heard).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(singing(DARK.waits - 0.1, 7)).toBe(-1);
  });

  it('brings her head from behind the train to beside the engine by the hit', () => {
    expect(headAt(SIGHT.breaks)).toBeCloseTo(SIGHT.first);
    expect(headAt(SIGHT.hit)).toBeCloseTo(SIGHT.last);
    for (let t = SIGHT.breaks; t < SIGHT.long; t += 0.1) expect(headAt(t + 0.1)).toBeGreaterThan(headAt(t));
  });
});

describe('the hands out of the coach', () => {
  it('come up for whoever goes over, and only for them', () => {
    expect(reachOf(0)).toBe(1);
    expect(reachOf(HANDS.near)).toBe(1);
    expect(reachOf(-HANDS.far)).toBe(0);
    expect(HANDS.gift).toBeLessThan(HANDS.bays);
  });
});
