// No rock hangs in the air: every piece of the baked mesh holds on to the great one, or lies on it.
// (The carving once left 50 and more, some 30 m tall: tools/bake/bake.ts `dropLoose` takes them away.)
// Needs the bake (npm run bake); skipped without it.
import { describe, expect, it } from 'vitest';
import { hasBake, loadChunks } from './headless.node';
import { islands } from './islands.node';

/** A box of 12 triangles round a place, its faces to the outside; `flip` turns them to the inside. */
const box = (x: number, y: number, z: number, r: number, flip = false): { positions: number[]; indices: number[] } => {
  const positions: number[] = [];
  for (let c = 0; c < 8; c++) positions.push(x + (c & 1 ? r : -r), y + (c & 2 ? r : -r), z + (c & 4 ? r : -r));
  const q = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
  const indices = q.flatMap(([a, b, c, d]) => (flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d])) as number[];
  return { positions, indices };
};

/**
 * Still there after the bake of 23 December, past the south rim. Out with the next bake, and out of here: bake.ts drops
 * scraps past the zone's edge from place `fineTris * 3` of its list on, and by then the list has been shortened.
 */
const KNOWN = ['288, 319, 526: 1 x 7 x 1 m'];

describe('pieces of rock', () => {
  it('a chip in the air hangs; a block on the ground, one in the rock and a hollow do not', () => {
    // (the great piece is the one with the most triangles: two boxes that share a corner)
    const great = [box(200, 50, 200, 40), box(280, 130, 280, 40)];
    const { list } = islands([...great, box(210, 150.3, 190, 3), box(190, 92.5, 210, 3), box(205, 60, 195, 3), box(195, 30, 205, 3, true)]);
    expect(list.map((q) => q.kind).sort()).toEqual(['bubble', 'hangs', 'set in', 'set in']);
    expect(list.find((q) => q.kind === 'hangs')!.below).toBeCloseTo(57.3, 1);
  });

  it.skipIf(!hasBake())('none hangs in the baked country', () => {
    const { great, list } = islands(loadChunks());
    expect(great).toBeGreaterThan(500_000);
    const hang = list.filter((q) => q.kind === 'hangs').map((q) => `${q.mid.map((v) => v.toFixed(0)).join(', ')}: ${q.size.map((v) => v.toFixed(0)).join(' x ')} m`);
    expect(hang.filter((h) => !KNOWN.includes(h))).toEqual([]);
  }, 120_000);
});
