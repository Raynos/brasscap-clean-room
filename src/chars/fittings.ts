import type { MeshBuilder } from './build';
import { GUN_NAMES } from '../game/data/wants';
import { collar, SHAFT, SIGHT } from './crank-parts';
import { write } from './strokes';
import type { WeaponClass } from '../game/defs';

// Contact points on the five models in weapons.ts, in grip space (+Z forward).
// [barrel axis, front sight z, top of sight, receiver half-width, lock z]
const points = {
  revolvers: [0.04, 0.262, 0.065, 0.015, -0.006],
  lever: [0.034, 0.8, 0.057, 0.017, 0.106],
  coachgun: [0.03, 0.59, 0.05, 0.026, 0.072],
  buffalo: [0.036, 0.975, 0.076, 0.02, 0.087],
  crank: [SHAFT, SIGHT.z, SIGHT.y, 0.042, 0.1],
} as const;

type Point = readonly [z: number, y: number, out: number];
interface Plate { front: Point; back: Point; h: number }
/** Where a plate lies on the side: at the front and the back end [z, y, out from the middle], and its height. */
const PLATES: Record<keyof typeof points, Plate> = {
  revolvers: { front: [0.252, 0.038, 0.0128], back: [0.112, 0.038, 0.0128], h: 0.021 },
  lever: { front: [-0.096, -0.0255, 0.0222], back: [-0.216, -0.0405, 0.024], h: 0.026 },
  coachgun: { front: [-0.096, -0.0255, 0.0222], back: [-0.216, -0.0535, 0.024], h: 0.026 },
  buffalo: { front: [-0.096, -0.0255, 0.0222], back: [-0.216, -0.0505, 0.024], h: 0.026 },
  crank: { front: [-0.096, -0.0255, 0.0222], back: [-0.216, -0.0535, 0.024], h: 0.026 },
};
/**
 * A long gun has a second one for the shooter, on the slope of the stock that faces the eye: [z, the height of the ridge there]. Along the
 * barrel a name is seen from its end and says nothing, and on the side it lies under the count of the rounds and the row of keys.
 */
const COMBS: Partial<Record<keyof typeof points, readonly [readonly [number, number], readonly [number, number]]>> = {
  lever: [[-0.14, 0.0164], [-0.232, 0.0045]],
  coachgun: [[-0.146, 0.0148], [-0.238, -0.0062]],
  buffalo: [[-0.143, 0.0155], [-0.235, -0.0046]],
  crank: [[-0.146, 0.0148], [-0.238, -0.0062]],
};
const silver = 0xd4d8dc, ink = 0x14121a;

/** A silver plate with a name cut in it. */
function named(m: MeshBuilder, cls: keyof typeof PLATES, name: string): void {
  const { front, back, h } = PLATES[cls];
  const [dz, dy, dx] = [front[0] - back[0], front[1] - back[1], front[2] - back[2]];
  const long = Math.hypot(dz, dy);
  const comb = COMBS[cls];
  for (const s of comb ? [-1] : [-1, 1]) {
    const tall = h * 0.6;
    m.push().translate((s * (front[2] + back[2])) / 2, (front[1] + back[1]) / 2, (front[0] + back[0]) / 2).rotate(-Math.atan2(dy, dz), s * Math.atan2(dx, dz), 0);
    m.box(0, 0, 0, 0.003, h, long, silver, 0.85);
    // (from the right hand's side the barrel points left, so there the word starts at the muzzle's end)
    write(m, name, { tall, col: ink, most: long - 0.016, thick: 0.066 }, (u, v) => [s * 0.0019, v - tall / 2, -s * u]);
    m.pop();
  }
  if (!comb) return;
  const [[z0, y0], [z1, y1]] = comb;
  const l = Math.hypot(z0 - z1, y0 - y1), w = 0.0205, tall = w * 0.62;
  m.push().translate(0.0142, (y0 + y1) / 2 - 0.0028, (z0 + z1) / 2).rotate(-Math.atan2(y0 - y1, z0 - z1), 0, 0).rotate(0, 0, -0.62);
  m.box(0, 0, 0, w, 0.004, l, silver, 0.85);
  write(m, name, { tall, col: ink, most: l - 0.012, thick: 0.066 }, (u, v) => [tall / 2 - v, 0.0024, -u]);
  m.pop();
}

export function addFittings(m: MeshBuilder, cls: WeaponClass, mask: number): void {
  if (cls !== 'revolvers' && cls !== 'lever' && cls !== 'coachgun' && cls !== 'buffalo' && cls !== 'crank') return;
  const [axis, z, y, lock, gate] = points[cls];
  const brass = 0xe7ac48, steel = 0xabb8b8, ebony = 0x29242a;
  const name = mask & 8 ? GUN_NAMES[mask >> 4] : undefined;
  if (name) named(m, cls, name);
  if (cls === 'crank') {
    // (its sights are off to the left, its barrels turn, and its reload is the drum's catch: none of the three is where the others have it)
    if (mask & 1) {
      m.rod([SIGHT.x, y, z - 0.007], [SIGHT.x, y, z + 0.007], 0.006, 0.005, 6, 0xffecba, 0.8);
      m.box(SIGHT.x, y - 0.008, z, 0.012, 0.005, 0.015, ebony, 0.6);
    }
    if (mask & 2) collar(m, 0.456, 0.479, 0.0415, 0.0505, 12, brass, brass);
    if (mask & 4) {
      m.box(0, 0.083, 0.143, 0.026, 0.012, 0.022, steel, 0.85);
      m.rod([-0.02, 0.091, 0.137], [0.02, 0.091, 0.137], 0.004, 0.004, 6, brass, 0.8);
      for (const s of [-1, 1]) m.box(s * (lock + 0.0005), 0.036, 0.13, 0.004, 0.026, 0.034, steel, 0.85);
    }
    return;
  }
  if ((mask & 1) && cls === 'coachgun') {
    // Tight collars on the two bores, below the existing bead.
    for (const x of [-0.014, 0.014]) {
      m.rod([x, axis, 0.582], [x, axis, 0.604], 0.016, 0.014, 8, steel, 0.9);
      m.rod([x, axis, 0.604], [x, axis, 0.605], 0.01, 0.01, 8, ebony, 0.1);
    }
  } else if (mask & 1) {
    // A pale bead set into a dark shoe over the original blade.
    m.box(0, y - 0.003, z, 0.015, 0.009, 0.018, ebony, 0.6);
    m.rod([0, y + 0.004, z - 0.01], [0, y + 0.004, z + 0.007], 0.006, 0.005, 6, 0xffecba, 0.8);
  }
  if (mask & 2) {
    // A short pair of brass barrel weights, one pair per tube.
    const r = cls === 'buffalo' ? 0.021 : cls === 'coachgun' ? 0.017 : 0.016;
    for (const x of cls === 'coachgun' ? [-0.014, 0.014] : [0]) {
      for (const dz of [0.031, 0.058]) {
        m.rod([x, axis, z - dz - 0.019], [x, axis, z - dz], r, r, 8, brass, 0.9);
      }
    }
  }
  if (mask & 4) {
    const length = cls === 'revolvers' ? 0.026 : 0.072;
    for (const s of [-1, 1]) {
      m.box(s * lock, 0.023, gate, 0.007, 0.038, length, steel, 0.85);
      m.box(s * (lock + 0.004), 0.024, gate, 0.003, 0.013, length * 0.7, brass, 0.8);
    }
  }
}
