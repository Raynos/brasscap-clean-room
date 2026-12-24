// What somebody in the street carries: one mesh in the world's own paint, hung on the body that has it.
import * as THREE from 'three';
import { MeshBuilder, shade } from '../../chars/build';
import { baulk } from '../../world/props/joinery';
import { WOOD, crate } from '../../world/props/town';
import { caseOf } from '../extras/reopened';
import type { Part } from '../data/town-people';

export type Load = NonNullable<Part['load']> | 'fiddle' | 'bow';
const made = new Map<Load, THREE.BufferGeometry>();

function geometry(load: Load): THREE.BufferGeometry {
  const had = made.get(load);
  if (had) return had;
  const m = new MeshBuilder();
  if (load === 'crate') crate(m, 0, 0.44, 0.92, 0.46, 0, WOOD.tan);
  else if (load === 'trunk') caseOf(m, 0, 0.9, 0.4, 0, 0x7a3a2c);
  else if (load === 'bow') baulk(m, [0, 0.02, -0.12], [0, 0.02, 0.56], 0.014, 0.02, 0xe6d3a4, { caps: 3, seed: 1 });
  else if (load === 'fiddle') {
    // from under the chin out to the left hand
    m.push().translate(0.13, 1.44, 0.14).rotate(0, 0.72, 0).rotate(-0.12, 0, 0.2);
    for (const [z, w] of [[0.06, 0.1], [0.24, 0.085]] as const) m.blob(0, 0, z, w, 0.035, 0.11, 8, 3, 0x9a4a22, 0.4);
    baulk(m, [0, 0.03, 0.3], [0, 0.04, 0.6], 0.03, 0.03, 0x2a1c14, { caps: 3, seed: 2 });
    m.pop();
  } else for (const i of [0, 1]) baulk(m, [-0.2 - 0.02 * i, 1.53 + 0.055 * i, -1.5 - 0.15 * i], [-0.2, 1.56 + 0.055 * i, 1.75 + 0.1 * i], 0.22, 0.05, shade(0xd2a462, 1 - 0.08 * i), { caps: 3, seed: i });
  const g = m.geometry();
  made.set(load, g);
  return g;
}

export function inHand(load: Load, paint: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry(load), paint);
  mesh.name = load;
  return mesh;
}
