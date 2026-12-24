import type { MeshBuilder } from './build';
import { GUN_NAMES } from '../game/data/wants';
import { write } from './strokes';
import type { WeaponClass } from '../game/defs';

// Contact points on the four models in weapons.ts, in grip space (+Z forward).
// [barrel axis, front sight z, top of sight, receiver half-width, lock z]
const points = {
  revolvers: [0.04, 0.262, 0.065, 0.015, -0.006],
  lever: [0.034, 0.8, 0.057, 0.017, 0.106],
  coachgun: [0.03, 0.59, 0.05, 0.026, 0.072],
  buffalo: [0.036, 0.975, 0.076, 0.02, 0.087],
} as const;

/** Where the plate lies: along the barrel, standing this far out from its middle. [y, from z, to z, out, height] */
const PLATES = { revolvers: [0.04, 0.112, 0.25, 0.0128, 0.0135], lever: [0.034, 0.4, 0.58, 0.0118, 0.0145], coachgun: [0.03, 0.27, 0.45, 0.0285, 0.0165], buffalo: [0.036, 0.42, 0.62, 0.0205, 0.017] } as const;

/** A silver plate let into both sides of the barrel, with a name cut in it that reads from either. */
function named(m: MeshBuilder, cls: keyof typeof PLATES, name: string): void {
  const [y, z0, z1, out, h] = PLATES[cls];
  const silver = 0xd4d8dc, ink = 0x14121a;
  const mid = (z0 + z1) / 2;
  const tall = h * 0.62;
  for (const s of [-1, 1]) {
    m.box(s * out, y, mid, 0.0016, h, z1 - z0, silver, 0.85);
    for (const z of [z0 + 0.003, z1 - 0.003]) m.box(s * (out + 0.0009), y, z, 0.0004, h * 0.8, 0.0009, ink, 0.2);
    const x = s * (out + 0.00115);
    // (from the right hand's side the barrel points left, so there the word starts at the muzzle's end)
    write(m, name, { tall, col: ink, most: z1 - z0 - 0.012, thick: 0.08 }, (u, v) => [x, y - tall / 2 + v, mid - s * u]);
  }
}

export function addFittings(m: MeshBuilder, cls: WeaponClass, mask: number): void {
  if (cls !== 'revolvers' && cls !== 'lever' && cls !== 'coachgun' && cls !== 'buffalo') return;
  const [axis, z, y, lock, gate] = points[cls];
  const brass = 0xe7ac48, steel = 0xabb8b8, ebony = 0x29242a;
  const name = mask & 8 ? GUN_NAMES[mask >> 4] : undefined;
  if (name) named(m, cls, name);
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
