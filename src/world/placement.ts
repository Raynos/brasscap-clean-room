// Pure placement takes two sampled fields, the packs we actually received and
// the tier. It must not fetch, create a renderer or touch a live physics world.
import type * as THREE from 'three';
import type { MeshBuilder } from '../chars/build';
import { lighting } from '../render/lit';
import { Dresser } from './dress';
import type { When } from '../game/data/town-stages';
import { Solids, type Solid } from './solids';
import { BUILT_PLANTS } from './lens-logic';
import { ROOM_BOXES } from './places/rooms';
import { ROOM_MARKS, WORK_SPOTS } from './places/spots';
import { giveShapes } from './props/packs';
import { RAILS } from './rails-data';
import { PrintPage } from './props/prints';
import type { survey } from './fields';
import { smallBase } from './small';
import { Terrain } from './terrain';
import { placeWorld } from './world';

type Tail<T> = T extends [unknown, ...infer R] ? R : never;
type Sign = { matrix: number[]; when: When | null } & {
  [K in 'board' | 'hung' | 'print']: { kind: K; args: Tail<Parameters<PrintPage[K]>> }
}['board' | 'hung' | 'print'];

/** Keep the order of the atlas, including prints attached to individual pack pieces. */
class Signs extends PrintPage {
  commands: Sign[] = [];
  override board(m: MeshBuilder, ...args: Tail<Parameters<PrintPage['board']>>) {
    this.commands.push({ kind: 'board', matrix: m.matrix().elements, when: this.when, args });
  }
  override hung(m: THREE.Matrix4, ...args: Tail<Parameters<PrintPage['hung']>>) {
    this.commands.push({ kind: 'hung', matrix: m.toArray(), when: this.when, args });
  }
  override print(m: THREE.Matrix4, ...args: Tail<Parameters<PrintPage['print']>>) {
    this.commands.push({ kind: 'print', matrix: m.toArray(), when: this.when, args });
  }
}

export { Solids } from './solids';
export { assemble } from './assemble';
export { survey } from './fields';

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
  const meshes = d.prepare(RAILS);
  const batches = d.batches();
  return {
    meshes, batches, count: d.count, kinds, portals, spans, mouths: lighting.uMouths.value.toArray(),
    lamps: d.lamps, fires: d.fires, stagedFires: d.stagedFires, aprons: d.aprons, stock: d.stock, signs: signs.commands, solids: solids.list, stagedSolids: d.stagedSolids,
    // (which of the solids go at the first stage, by their place in the list: dress.ts `stampOnly`)
    passing: d.passing.map((s) => solids.list.indexOf(s as Solid)),
    placed: d.packs.placed.map(({ def, ...p }) => p),
    rooms: ROOM_BOXES, spots: WORK_SPOTS, marks: ROOM_MARKS, plants: BUILT_PLANTS,
  };
}
export type Placement = ReturnType<typeof construct> & { /** The roads as they are painted on the ground, where a worker can paint (roads.ts). */ roads?: Uint8Array };
