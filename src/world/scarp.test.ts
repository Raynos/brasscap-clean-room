import { expect, it } from 'vitest';
import { Scarp, type Field } from './scarp';

it('opens exactly the same joint on the first and subsequent visits to a column', () => {
  // Use a new field so a previous sample cannot have warmed any of its cells.
  const f: Field = {
    id: 601, raw: (x, z) => x - z, held: () => false,
    j1: 12, j2: 6, stand: 1, lead: 1, spire: 0, broken: 0,
  };
  const wall = new Scarp();
  for (let z = 0; z < 128; z += 7) for (let x = 0; x < 128; x += 7) {
    wall.set(f, x, z);
    const cold = wall.crack;
    wall.set(f, x, z);
    expect(cold, `joint at ${x},${z}`).toBe(wall.crack);
  }
});
