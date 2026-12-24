import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { lieOf, restingAt } from './talus';

/** A strip four metres long that climbs `rise` over a metre: its corners must say how it lies, or the ground's material paints it as sand. */
function strip(rise: number): Int8Array {
  const points = [new Vector3(0, rise, 0), new Vector3(4, rise, 0), new Vector3(0, 0, 1), new Vector3(4, 0, 1)];
  return lieOf(points, [0, 2, 1, 1, 2, 3]);
}

it('says a steep bank is steep, and which way it faces', () => {
  const sn = strip(3);
  for (let i = 0; i < 4; i++) {
    expect(sn[i * 4 + 1]! / 127).toBeCloseTo(1 / Math.hypot(1, 3), 1);
    expect(sn[i * 4 + 2]! / 127).toBeGreaterThan(0.9);
    expect(sn[i * 4 + 3]).toBe(4);
  }
});

it('says a level one is level', () => {
  const sn = strip(0);
  for (let i = 0; i < 4; i++) expect([sn[i * 4], sn[i * 4 + 1], sn[i * 4 + 2]].map(Math.abs as (v: number | undefined) => number)).toEqual([0, 127, 0]);
});

it('lets no stone cling to a steep face, and moves none that lies well', () => {
  const cliff = (v: number): number => (v < 0.8 ? 0.25 : 0.95);
  expect(restingAt(0.5, cliff)).toBeGreaterThanOrEqual(0.8);
  expect(restingAt(0.9, cliff)).toBe(0.9);
  expect(restingAt(0.5, () => 0.8)).toBe(0.5);
  expect(restingAt(0.5, () => 0.1)).toBeLessThan(0.85);
});
