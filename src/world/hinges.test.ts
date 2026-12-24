import { Mesh, Vector3, type BufferAttribute } from 'three';
import { expect, it } from 'vitest';
import { MeshBuilder } from '../chars/build';
import { mergeShared } from './blocks';
import { Hinges } from './hinges';

/** A window 1.2 m wide in a wall that faces +z before `yaw` turns it, a leaf 0.7 m wide hung open either side of it. */
function pair(yaw: number) {
  const m = new MeshBuilder();
  const h = new Hinges();
  m.box(9, 1, 9, 1, 1, 1);
  m.push().translate(200, 250, 90).rotate(0, yaw, 0);
  for (const side of [-1, 1] as const)
    h.record('pair', m, { pin: [side * 0.72, 0.08], sweep: -side * Math.PI, hand: [side * 1.4, 1.5, 0.06], stand: { at: [0, 0.34, -0.6], facing: yaw } }, () => m.box(side * 1.07, 1.5, 0.06, 0.7, 1.4, 0.04));
  m.pop();
  const mesh = new Mesh(m.geometry());
  h.bindSpans(structuredClone(h.spans(m)), mesh);
  const spans = h.spans(m)!;
  /** The middle of a leaf, back in the wall's own frame. */
  const middle = (i: number): Vector3 => {
    const p = mesh.geometry.getAttribute('position');
    const v = new Vector3();
    for (let k = spans[i]!.start; k < spans[i]!.end; k++) v.add(new Vector3().fromBufferAttribute(p, k));
    return v.divideScalar(spans[i]!.end - spans[i]!.start).sub(new Vector3(200, 250, 90)).applyAxisAngle(new Vector3(0, 1, 0), -yaw);
  };
  return { h, mesh, middle };
}

it.each([0, Math.PI / 2, 2.2])('two leaves fold over the window from either side and back again, in a wall turned %f', (yaw) => {
  const { h, mesh, middle } = pair(yaw);
  const open = mesh.geometry.getAttribute('position').array.slice();
  expect([middle(0).x, middle(1).x].map((x) => +x.toFixed(3))).toEqual([-1.07, 1.07]);

  h.close('pair', 0.5);
  // half way they stand straight out into the street
  for (const i of [0, 1]) expect(middle(i).z).toBeCloseTo(0.43, 2);

  h.close('pair', 1);
  expect([middle(0).x, middle(1).x].map((x) => +x.toFixed(3))).toEqual([-0.37, 0.37]);
  // shut, they lie as far before the pin as they hung behind it
  for (const i of [0, 1]) expect(middle(i).z).toBeCloseTo(0.1, 3);
  const hands = h.hands('pair').map((v) => v.sub(new Vector3(200, 250, 90)).applyAxisAngle(new Vector3(0, 1, 0), -yaw));
  expect(hands.map((v) => +v.x.toFixed(2))).toEqual([-0.04, 0.04]);

  h.close('pair', 0);
  mesh.geometry.getAttribute('position').array.forEach((v, i) => expect(v).toBeCloseTo(open[i]!, 4));
});

it('moves nothing but its own leaves, and says which of the buffer to send', () => {
  const { h, mesh } = pair(1);
  const p = mesh.geometry.getAttribute('position') as BufferAttribute;
  // (the box that is no leaf comes first: eight corners)
  const before = p.array.slice(0, 24);
  h.close('pair', 0.7);
  expect([...p.array.slice(0, 24)]).toEqual([...before]);
  expect(p.updateRanges).toEqual([{ start: 24, count: 24 }, { start: 48, count: 24 }]);
  const v = p.version;
  h.close('pair', 0.7);
  expect(p.version).toBe(v);
});

it('a piece comes and goes, and comes up as it was left before the land was there', () => {
  const m = new MeshBuilder();
  const h = new Hinges();
  m.box(9, 1, 9, 1, 1, 1);
  h.piece('bell', m, false, () => m.box(5, 2, 5, 2, 2, 2));
  h.piece('ring', m, true, () => m.box(0, 4, 0, 2, 1, 2));
  h.show('ring', false);
  const mesh = new Mesh(m.geometry());
  h.bindSpans(structuredClone(h.spans(m)), mesh);
  const size = (from: number): number => {
    const p = mesh.geometry.getAttribute('position');
    const at = Array.from({ length: 8 }, (_, i) => new Vector3().fromBufferAttribute(p, from + i));
    return Math.max(...at.map((v) => v.distanceTo(at[0]!)));
  };
  expect([size(0) > 1, size(8), size(16)]).toEqual([true, 0, 0]);
  h.show('bell', true);
  h.show('ring', true);
  expect([size(8), size(16)].map((n) => +n.toFixed(3))).toEqual([3.464, 3]);
  h.show('bell', false);
  expect(size(8)).toBe(0);
  expect(h.keys()).toEqual([]);
});

it('says where to stand and how to face, and knows no pair it was not given', () => {
  const { h } = pair(Math.PI / 2);
  const s = h.stand('pair')!;
  expect([s.x, s.y, s.z].map((n) => +n.toFixed(2))).toEqual([199.4, 250.34, 90]);
  expect(s.facing).toBe(Math.PI / 2);
  expect(h.stand('none')).toBeUndefined();
  expect(h.hands('none')).toEqual([]);
  h.close('none', 1);
});

it('swings each moving grip with its own leaf and still accepts a single angle', () => {
  const { h, middle } = pair(1.13);
  const open = h.hands('pair');
  h.close('pair', .5, 0);
  expect(middle(0).z).toBeCloseTo(.43, 3);
  expect(middle(1).z).toBeCloseTo(.06, 3);
  const one = h.hands('pair');
  expect(one[0].distanceTo(open[0])).toBeGreaterThan(.94);
  expect(one[1].distanceTo(open[1])).toBe(0);
  h.close('pair', .5);
  expect(middle(1).z).toBeCloseTo(.43, 3);
  expect(h.hands('pair')[0].distanceTo(one[0])).toBe(0);
  expect(h.hands('pair')[1].distanceTo(open[1])).toBeGreaterThan(.94);
});

/** A signal's arm in a frame turned `yaw`: it drops an eighth of a turn, and its glass goes from red to green half way. */
function arm(yaw: number) {
  const m = new MeshBuilder();
  const h = new Hinges();
  m.box(9, 1, 9, 1, 1, 1);
  m.push().translate(200, 20, 90).rotate(0, yaw, 0);
  const turn = { at: [0, 5, 0], axis: [0, 0, 1], angle: -Math.PI / 4 } as const;
  h.part('arm', m, { turn, hand: [2, 5, 0] }, () => m.box(1, 5, 0, 2, 0.2, 0.1));
  h.part('arm', m, { turn, to: 0.5 }, () => m.box(-0.2, 5, 0.1, 0.2, 0.2, 0.02));
  h.part('arm', m, { turn, from: 0.5 }, () => m.box(-0.2, 5, 0.1, 0.2, 0.2, 0.02));
  h.part('blades', m, { by: [0.1, 0, 0] }, () => m.box(0, 0, 3, 0.1, 0.1, 5));
  m.pop();
  const mesh = new Mesh(m.geometry());
  const spans = structuredClone(h.spans(m)!);
  const p = () => mesh.geometry.getAttribute('position');
  const middle = (i: number): Vector3 => {
    const v = new Vector3();
    for (let k = spans[i]!.start; k < spans[i]!.end; k++) v.add(new Vector3().fromBufferAttribute(p(), k));
    return v.divideScalar(spans[i]!.end - spans[i]!.start).sub(new Vector3(200, 20, 90)).applyAxisAngle(new Vector3(0, 1, 0), -yaw);
  };
  const seen = (i: number): boolean => {
    const a = new Vector3().fromBufferAttribute(p(), spans[i]!.start);
    for (let k = spans[i]!.start; k < spans[i]!.end; k++) if (a.distanceTo(new Vector3().fromBufferAttribute(p(), k)) > 0.01) return true;
    return false;
  };
  return { h, mesh, spans, middle, seen, bind: () => h.bindSpans(spans, mesh) };
}

it.each([0, 1.2, -2.4])('a part goes over about its own line and back to where it was modelled, in a frame turned %f', (yaw) => {
  const { h, mesh, middle, seen, bind } = arm(yaw);
  const rest = mesh.geometry.getAttribute('position').array.slice();
  bind();
  expect([0, 1, 2, 3].map(seen)).toEqual([true, true, false, true]);

  h.set('arm', 1);
  const r = Math.SQRT1_2;
  expect(middle(0).x).toBeCloseTo(r, 3);
  expect(middle(0).y).toBeCloseTo(5 - r, 3);
  expect([1, 2].map(seen)).toEqual([false, true]);
  expect(middle(2).y).toBeGreaterThan(5.1);
  const [hand] = h.hands('arm').map((v) => v.sub(new Vector3(200, 20, 90)).applyAxisAngle(new Vector3(0, 1, 0), -yaw));
  expect(hand!.x).toBeCloseTo(2 * r, 3);
  expect(hand!.y).toBeCloseTo(5 - 2 * r, 3);

  // the blades slide along their own frame, and by themselves
  expect(middle(3).x).toBeCloseTo(0, 4);
  h.set('blades', 0.5);
  expect(middle(3).x).toBeCloseTo(0.05, 4);
  expect(middle(3).z).toBeCloseTo(3, 4);

  h.set('arm', 0);
  h.set('blades', 0);
  expect([1, 2].map(seen)).toEqual([true, false]);
  for (const s of [0, 1, 3]) expect(middle(s).distanceTo([new Vector3(1, 5, 0), new Vector3(-0.2, 5, 0.1), new Vector3(), new Vector3(0, 0, 3)][s]!)).toBeLessThan(1e-3);
  // (all but the green glass, which is folded away)
  mesh.geometry.getAttribute('position').array.slice(0, 24 * 3).forEach((v, i) => expect(v).toBeCloseTo(rest[i]!, 4));
});

it('a part asked for before the land is there comes up gone over', () => {
  const { h, seen, middle, bind } = arm(0.4);
  h.set('arm', 1);
  bind();
  expect([1, 2].map(seen)).toEqual([false, true]);
  expect(middle(0).y).toBeCloseTo(5 - Math.SQRT1_2, 3);
  // and no leaf of a window is counted among them
  expect(h.keys()).toEqual([]);
});

it('moves its own leaves also when the piece was last looked at by a band of it alone', () => {
  const { h, mesh } = pair(1);
  const own = mesh.geometry;
  mesh.geometry = mergeShared([own, own]).parts[1]!;
  const p = mesh.geometry.getAttribute('position') as BufferAttribute;
  // (blocks.ts `banded`: its last leaf is all of it that was in view)
  mesh.geometry.drawRange.start += 72;
  h.close('pair', 0.7);
  expect(p.updateRanges).toEqual([{ start: 96, count: 24 }, { start: 120, count: 24 }]);
  expect([...p.array.slice(0, 96)]).toEqual([...own.getAttribute('position').array, ...own.getAttribute('position').array.slice(0, 24)]);
});
