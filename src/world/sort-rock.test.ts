// What stands in the open is not filed with the mines (dress.ts `sortRock`), however it was modelled.
import './props/prints';
import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Dresser } from './dress';

const solids = { addBox() {}, addCylinder() {}, addTrimesh() {}, addHull() {} };
/** A tableland at 250, with no sky under it. */
const ground = { heightAt: () => 250, skyAt: (_x: number, y: number) => (y > 249 ? 1 : 0) };

/** Every triangle of the finished cells, by its corners; and by cell, how low and how high it reaches. */
function cells(d: Dresser): { tris: string[]; span: Record<string, [number, number]> } {
  const tris: string[] = [];
  const span: Record<string, [number, number]> = {};
  const all = (d as unknown as { cells: Map<string, { pos: number[]; idx: number[] }>; tails: Map<string, Map<number, number[]>> });
  for (const [key, m] of all.cells) {
    const s: [number, number] = [Infinity, -Infinity];
    for (const idx of [m.idx, ...(all.tails.get(key)?.values() ?? [])])
      for (let t = 0; t < idx.length; t += 3)
        tris.push([0, 1, 2].map((k) => m.pos.slice(idx[t + k]! * 3, idx[t + k]! * 3 + 3).map((v) => v.toFixed(3)).join()).join(' '));
    for (const v of new Set([m.idx, ...(all.tails.get(key)?.values() ?? [])].flat())) (s[0] = Math.min(s[0], m.pos[v * 3 + 1]!)), (s[1] = Math.max(s[1], m.pos[v * 3 + 1]!));
    if (s[0] < Infinity) span[key] = s;
  }
  return { tris: tris.sort(), span };
}
const sort = (d: Dresser): void => (d as unknown as { sortRock(): void }).sortRock();

describe('the rock\'s own cells', () => {
  it('keep what is in the rock, and give up what is modelled from height 0 but stands in the open', () => {
    const d = new Dresser(solids as never, ground);
    d.place(0, 0, 0, (m) => m.box(120, 251, 130, 1, 2, 1, 0xffffff), 0); // a fence post, in the world's own coordinates
    d.place(20, 20, 0, (m) => (m.box(0, 0.5, 0, 1, 1, 1, 0xffffff), m.box(0, 191, 0, 1, 2, 1, 0xffffff)), 60); // a mine's foot, and its head frame
    d.far(60, () => d.place(0, 0, 0, (m) => m.box(130, 251, 130, 0.1, 1, 0.1, 0xffffff), 0)); // not drawn far
    const was = cells(d);
    sort(d);
    const now = cells(d);
    expect(now.tris).toEqual(was.tris);
    expect(now.span['2,2']).toEqual([250, 252]);
    expect(now.span['0,0']).toEqual([250, 252]);
    expect(Object.entries(now.span).filter(([k]) => k.endsWith(',r'))).toEqual([['0,0,b0,r', [60, 61]]]);
  });

  it('leave a cell alone that holds a thing that is taken away', () => {
    const d = new Dresser(solids as never, ground);
    d.place(20, 20, 0, (m) => m.box(0, 191, 0, 1, 2, 1, 0xffffff), 60);
    (d.retire as unknown as { spans: () => unknown }).spans = () => [{}];
    const was = cells(d);
    sort(d);
    expect(cells(d)).toEqual(was);
  });

  it('keep every vertex of a part that moves where it is, and still give up what stands in the open', () => {
    const d = new Dresser(solids as never, ground);
    d.place(20, 20, 0, (m) => {
      m.box(0, 191, 0, 1, 2, 1, 0xffffff); // a head frame, before the part and after it
      d.hinges.part('arm', m, { by: [0, 1, 0] }, () => m.box(5, 0.5, 0, 1, 1, 1, 0xffffff));
      m.box(0, 193, 0, 1, 2, 1, 0xffffff);
      m.box(0, 0.5, 0, 1, 1, 1, 0xffffff);
    }, 60);
    const m = (d as unknown as { cells: Map<string, Parameters<Dresser['hinges']['spans']>[0]> }).cells.get('0,0,b0,r')!;
    const [arm] = d.hinges.spans(m)!;
    const its = m.pos.slice(arm!.start * 3, arm!.end * 3);
    const was = cells(d);
    sort(d);
    const now = cells(d);
    expect(now.tris).toEqual(was.tris);
    expect(now.span).toEqual({ '0,0,b0,r': [60, 61], '0,0': [250, 254] });
    expect(m.pos.slice(arm!.start * 3, arm!.end * 3)).toEqual(its);
    // (the box a cell is culled by is made of all its vertices, drawn or not)
    expect(m.geometry().boundingBox!.max.y).toBeCloseTo(61, 3);
    const mesh = new Mesh(m.geometry());
    d.hinges.bindSpans(d.hinges.spans(m), mesh);
    d.hinges.set('arm', 1);
    const p = mesh.geometry.getAttribute('position');
    expect(p.getY(arm!.start) - its[1]!).toBeCloseTo(1, 4);
    // and nothing else in the cell has moved
    for (let v = 0; v < p.count; v++) if (v < arm!.start || v >= arm!.end) expect(p.getY(v)).toBeCloseTo(m.pos[v * 3 + 1]!, 4);
  });
});
