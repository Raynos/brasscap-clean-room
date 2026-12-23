// These are the only parts of placement the main thread needs when its worker succeeds.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { lighting } from '../render/lit';
import { Dresser, type StaticSolids } from './dress';
import { BUILT_PLANTS } from './lens-logic';
import type { Placement } from './placement';
import { ROOM_BOXES } from './places/rooms';
import { WORK_SPOTS, type SpotPlace } from './places/spots';
import { packShapes, PIECES } from './props/packs';
import { trackKinds } from './rail';
import { smallBase } from './small';
import type { Terrain } from './terrain';
import { finishWorld } from './world-view';

export function survey(terrain: Terrain) {
  return { fields: terrain.fields(), packs: packShapes(), per: smallBase.per };
}

/** Called once, only after the worker has delivered the complete placement. */
export function assemble(p: Placement, terrain: Terrain, physics: StaticSolids, progress: (f: number) => void) {
  const d = new Dresser(physics, terrain);
  d.count = p.count;
  d.installBatches(p.batches);
  const pos = new THREE.Vector3(), half = new THREE.Vector3(), turn = new THREE.Quaternion();
  for (const s of p.solids) {
    pos.fromArray(s.at);
    if ('mesh' in s) physics.addTrimesh(s.mesh, s.index, s.group);
    else if ('half' in s) physics.addBox(pos, half.fromArray(s.half), s.turn ? turn.fromArray(s.turn) : undefined, s.group, s.fence);
    else if ('points' in s) physics.addHull(pos, s.points, s.turn ? turn.fromArray(s.turn) : undefined, s.group);
    else physics.addCylinder(pos, s.height, s.radius, s.group);
  }
  for (const l of p.lamps) d.lamps.push({ ...l, pos: new THREE.Vector3().copy(l.pos) });
  for (const v of p.fires) d.fires.push(new THREE.Vector3().copy(v));
  d.aprons.push(...p.aprons);
  d.stock.push(...p.stock);
  for (const a of p.placed) d.packs.placed.push({
    ...a, def: PIECES.get(a.name)!, m: new THREE.Matrix4().copy(a.m), c: new THREE.Vector3().copy(a.c),
  });
  const mat = new THREE.Matrix4(), board = new MeshBuilder();
  for (const s of p.signs) {
    mat.fromArray(s.matrix);
    if (s.kind === 'board') d.packs.prints.board(board.setMatrix(mat), ...s.args);
    else if (s.kind === 'hung') d.packs.prints.hung(mat, ...s.args);
    else d.packs.prints.print(mat, ...s.args);
  }
  for (const place of Object.keys(p.spots) as SpotPlace[]) WORK_SPOTS[place].splice(0, Infinity, ...p.spots[place]);
  ROOM_BOXES.splice(0, Infinity, ...p.rooms);
  BUILT_PLANTS.splice(0, Infinity, ...p.plants);
  lighting.uMouths.value.fromArray(p.mouths);
  const rail = { kinds: p.kinds, spans: p.spans, portals: p.portals, kindAt: trackKinds(p.kinds) };
  return finishWorld(terrain, d, rail, d.finish(p.meshes), progress);
}
