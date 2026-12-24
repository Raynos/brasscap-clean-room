// What somebody in the street carries: one mesh in the world's own paint, hung on the body that has it.
import * as THREE from 'three';
import { MeshBuilder, shade } from '../../chars/build';
import { baulk } from '../../world/props/joinery';
import { WOOD, crate } from '../../world/props/town';
import { caseOf } from '../extras/reopened';
import type { Part } from '../data/street-people';

export type Load = NonNullable<Part['load']>;
const made = new Map<Load, THREE.BufferGeometry>();

function geometry(load: Load): THREE.BufferGeometry {
  const had = made.get(load);
  if (had) return had;
  const m = new MeshBuilder();
  if (load === 'crate') crate(m, 0, 0.44, 0.92, 0.46, 0, WOOD.tan);
  else if (load === 'trunk') caseOf(m, 0, 0.9, 0.4, 0, 0x7a3a2c);
  else for (const i of [0, 1]) baulk(m, [-0.2 - 0.02 * i, 1.53 + 0.055 * i, -1.5 - 0.15 * i], [-0.2, 1.56 + 0.055 * i, 1.75 + 0.1 * i], 0.22, 0.05, shade(0xd2a462, 1 - 0.08 * i), { caps: 3, seed: i });
  const g = m.geometry();
  made.set(load, g);
  return g;
}

export function inHand(load: Load, paint: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry(load), paint);
  mesh.name = load;
  return mesh;
}
