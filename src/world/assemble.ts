// These are the only parts of placement the main thread needs when its worker succeeds.
import './props/prints';
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { lighting } from '../render/lit';
import { Dresser, type StaticSolids } from './dress';
import { BUILT_PLANTS } from './lens-logic';
import type { Placement } from './placement';
import { ROOM_BOXES } from './room-view';
import { ROOM_MARKS, WORK_SPOTS, type SpotPlace } from './places/spots';
import { packShapes, PIECES } from './props/packs';
import { trackKinds } from './rail';
import { smallBase } from './small';
import { atOnce, type Slices } from './slices';
import { standingSolids } from './solids';
import type { Terrain } from './terrain';
import { finishingWorld, type World } from './world-view';

export function survey(terrain: Terrain) {
  return { fields: terrain.fields(), packs: packShapes(), per: smallBase.per };
}

/** Called once, only after the worker has delivered the complete placement. */
export function assemble(p: Placement, terrain: Terrain, physics: StaticSolids, progress: (f: number) => void): World {
  return atOnce(assembling(p, terrain, physics, progress)).world;
}

/**
 * The same, in slices: the first ride is under way while its country is put up (game/late-world.ts). `solids`: what
 * the world's stamp is taken of. `like`: the stretch the ride set out with, whose materials it takes over, so that
 * nothing it draws needs a program made for it again.
 */
export function* assembling(p: Placement, terrain: Terrain, physics: StaticSolids, progress: (f: number) => void, like?: Dresser): Slices<{ world: World; solids: unknown[] }> {
  const d = new Dresser(physics, terrain, undefined, like);
  d.count = p.count;
  d.installBatches(p.batches);
  const stood = yield* standingSolids(p.solids, physics);
  for (const i of p.passing) d.passing.push(stood[i]);
  d.stagedSolids.push(...p.stagedSolids);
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
    d.packs.prints.when = s.when;
    if (s.kind === 'board') d.packs.prints.board(board.setMatrix(mat), ...s.args);
    else if (s.kind === 'hung') d.packs.prints.hung(mat, ...s.args);
    else d.packs.prints.print(mat, ...s.args);
  }
  d.packs.prints.when = null;
  yield;
  for (const place of Object.keys(p.spots) as SpotPlace[]) WORK_SPOTS[place].splice(0, Infinity, ...p.spots[place]);
  ROOM_MARKS.splice(0, Infinity, ...p.marks);
  ROOM_BOXES.splice(0, Infinity, ...p.rooms);
  BUILT_PLANTS.splice(0, Infinity, ...p.plants);
  lighting.uMouths.value.fromArray(p.mouths);
  const rail = { kinds: p.kinds, spans: p.spans, portals: p.portals, kindAt: trackKinds(p.kinds) };
  const group = yield* d.finishing(p.meshes);
  return { world: yield* finishingWorld(terrain, d, rail, group, progress), solids: stood };
}
