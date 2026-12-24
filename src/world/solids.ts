// Solids as a list: what a worker built, to be stood up on the main thread, and what of a changing
// place is solid only from one stage of the story to another (game/data/town-stages.ts).
import * as THREE from 'three';
import type { Fence } from '../physics/fence';
import type { StaticSolids } from './dress';

export type Solid = { at: number[]; group?: number } & (
  { half: number[]; turn?: number[]; fence?: Fence } | { points: Float32Array; turn?: number[] } | { height: number; radius: number } | { mesh: Float32Array; index: Uint32Array }
);

export class Solids implements StaticSolids {
  list: Solid[] = [];
  addBox(c: THREE.Vector3, h: THREE.Vector3, q?: THREE.Quaternion, group?: number, fence?: Fence) {
    this.list.push({ at: c.toArray(), half: h.toArray(), turn: q?.toArray(), group, fence });
  }
  addHull(c: THREE.Vector3, points: Float32Array, q?: THREE.Quaternion, group?: number) {
    this.list.push({ at: c.toArray(), points: points.slice(), turn: q?.toArray(), group });
  }
  addCylinder(c: THREE.Vector3, height: number, radius: number, group?: number) {
    this.list.push({ at: c.toArray(), height, radius, group });
  }
  addTrimesh(mesh: Float32Array, index: Uint32Array, group?: number) {
    this.list.push({ at: [0, 0, 0], mesh: mesh.slice(), index: index.slice(), group });
  }
}

/** Stand a list up. Returns what `to` made of each (the live physics gives its colliders). */
export function standSolids(list: readonly Solid[], to: StaticSolids): unknown[] {
  const pos = new THREE.Vector3(), half = new THREE.Vector3(), turn = new THREE.Quaternion();
  return list.map((s) => {
    pos.fromArray(s.at);
    if ('mesh' in s) return to.addTrimesh(s.mesh, s.index, s.group);
    if ('half' in s) return to.addBox(pos, half.fromArray(s.half), s.turn ? turn.fromArray(s.turn) : undefined, s.group, s.fence);
    if ('points' in s) return to.addHull(pos, s.points, s.turn ? turn.fromArray(s.turn) : undefined, s.group);
    return to.addCylinder(pos, s.height, s.radius, s.group);
  });
}
