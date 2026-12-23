// Pure placement takes two sampled fields, the packs we actually received and
// the tier. It must not fetch, create a renderer or touch a live physics world.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import type { Fence } from '../physics/fence';
import { lighting } from '../render/lit';
import { Dresser, type StaticSolids } from './dress';
import { BUILT_PLANTS } from './lens-logic';
import { ROOM_BOXES } from './places/rooms';
import { WORK_SPOTS, type SpotPlace } from './places/spots';
import { giveShapes, packShapes, PIECES } from './props/packs';
import { PrintPage } from './props/prints';
import { trackKinds } from './rail';
import { smallBase } from './small';
import { Terrain } from './terrain';
import { finishWorld, placeWorld } from './world';

type Tail<T> = T extends [unknown, ...infer R] ? R : never;
type Sign = { matrix: number[] } & {
  [K in 'board' | 'hung' | 'print']: { kind: K; args: Tail<Parameters<PrintPage[K]>> }
}['board' | 'hung' | 'print'];

/** Keep the order of the atlas, including prints attached to individual pack pieces. */
class Signs extends PrintPage {
  commands: Sign[] = [];
  override board(m: MeshBuilder, ...args: Tail<Parameters<PrintPage['board']>>) {
    this.commands.push({ kind: 'board', matrix: m.matrix().elements, args });
  }
  override hung(m: THREE.Matrix4, ...args: Tail<Parameters<PrintPage['hung']>>) {
    this.commands.push({ kind: 'hung', matrix: m.toArray(), args });
  }
  override print(m: THREE.Matrix4, ...args: Tail<Parameters<PrintPage['print']>>) {
    this.commands.push({ kind: 'print', matrix: m.toArray(), args });
  }
}

type Solid = { at: number[]; group?: number } & (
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

export function survey(terrain: Terrain) {
  return { fields: terrain.fields(), packs: packShapes(), per: smallBase.per };
}

export function construct(input: ReturnType<typeof survey>, progress: (f: number) => void) {
  for (const [name, raw] of input.packs) giveShapes(name, raw);
  smallBase.per = input.per;
  const terrain = Terrain.fromFields(input.fields);
  const solids = new Solids();
  const signs = new Signs();
  const d = new Dresser(solids, terrain, signs);
  // Only the packet crosses to the renderer. A builder attaching a draw
  // directly here would silently drop it from the worker's result.
  d.group.add = (...objects) => {
    const names = objects.map(o => o.name || o.type).join(', ');
    throw new Error(`d.group.add(${names}) in world worker: send placement data and assemble the draw on the main thread`);
  };
  const { kinds, portals, spans } = placeWorld(d, progress);
  const meshes = d.prepare();
  const batches = d.batches();
  return {
    meshes, batches, count: d.count, kinds, portals, spans, mouths: lighting.uMouths.value.toArray(),
    lamps: d.lamps, fires: d.fires, aprons: d.aprons, stock: d.stock, signs: signs.commands, solids: solids.list,
    placed: d.packs.placed.map(({ def, ...p }) => p),
    rooms: ROOM_BOXES, spots: WORK_SPOTS, plants: BUILT_PLANTS,
  };
}
export type Placement = ReturnType<typeof construct>;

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
