// The points in the yard at Underhalt: three parts that go over (places/underhalt.ts `setPoints`).
import '../props/prints';
import { Mesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { Physics } from '../../physics/physics';
import { Dresser } from '../dress';
import { trackFrame } from '../rail';
import { buildMinesSouth } from './mines-south';
import { POINTS, setPoints } from './underhalt';

it('the points at Underhalt lie as they were modelled, go over together, and the lever comes to a hand', () => {
  const none = () => undefined;
  const physics = { addBox: none, addCylinder: none, addHull: none, addTrimesh: none } as unknown as Physics;
  const d = new Dresser(physics, { heightAt: () => 20 });
  // (what is strewn about is no part of this, and its kinds are named elsewhere)
  d.put = none;
  buildMinesSouth(d, []);
  // the yard's cell, where the lever stands (the platform's own signal drops with this one, from another cell:
  // props/rolling-stops.test.ts)
  const cells = [...(d as unknown as { cells: Map<string, Parameters<Dresser['hinges']['spans']>[0]> }).cells.values()];
  const yard = cells.filter((c) => d.hinges.spans(c)?.some((s) => s.key === POINTS.lever));
  expect(yard).toHaveLength(1);
  const m = yard[0]!;
  const spans = d.hinges.spans(m)!;
  expect(new Set(spans.map((s) => s.key))).toEqual(new Set(Object.values(POINTS)));
  d.hinges.bindSpans(spans, new Mesh(m.geometry()));
  // metres along the line, out from the rails, and over them, as the scene's page counts (docs/v3/build/underhalt.md)
  const stand = trackFrame(775 + 18.4);
  const hand = (): number[] => {
    const v = d.hinges.hands(POINTS.lever)[0]!.sub(new Vector3(stand.x, stand.y, stand.z)).applyAxisAngle(new Vector3(0, 1, 0), -stand.yaw);
    return [v.x, v.y, v.z].map((n) => +n.toFixed(2));
  };
  expect(hand()).toEqual([3.3, 1.42, 0.37]);
  setPoints(d.hinges, 1);
  expect(hand()).toEqual([3.77, 0.66, 0.37]);
  setPoints(d.hinges, 0);
  expect(hand()).toEqual([3.3, 1.42, 0.37]);
});
