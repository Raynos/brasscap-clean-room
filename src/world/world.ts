// Builds everything that stands on the rock: towns, camps, tracks, plants.
import * as THREE from 'three';
import { lights } from '../render/lit';
import { Dresser, type StaticSolids } from './dress';
import { buildBootHill } from './places/boothill';
import { buildBrasscap } from './places/brasscap';
import { buildCanyonCamps } from './places/camps';
import { buildHalt, buildLineLamps, buildLongDrop } from './places/canyon';
import { buildCrossings } from './places/crossings';
import { buildCanyonMouths } from './places/mouths';
import { buildPerdition } from './places/perdition';
import { buildRanches } from './places/ranches';
import { LonghornHerd } from '../chars/creaturesHerd';
import { widowsBend } from './places/scree';
import { apronMesh } from './places/talus';
import { buildHouses } from './places/houses';
import { buildLariat } from './places/lariat';
import { SUMP_DRAIN_S, SUMP_DROP, SUMP_MOVERS } from './places/mines-north';
import { buildMission } from './places/mission';
import { lightRooms } from './places/rooms';
import { buildWorkings } from './places/workings';
import { buildGuards } from './props/guards';
import { registerNature } from './props/nature';
import { buildRailroad, type Railroad } from './rail';
import { buildRoadMask } from './roads';
import { scatterNature, type KeepOut } from './scatter';
import type { Terrain } from './terrain';
import { buildRiver } from './water';

export interface World {
  dresser: Dresser;
  rail: Railroad;
  group: THREE.Group;
  /** `pumps`: the Consolidated's pumps are running, so the Sump stands dry. */
  update(dt: number, cam: THREE.Vector3, pumps?: boolean): void;
}

export function buildWorld(terrain: Terrain, physics: StaticSolids, onProgress: (f: number) => void): World {
  terrain.setRoadMask(buildRoadMask((x, z) => terrain.heightAt(x, z)));
  const d = new Dresser(physics, terrain);
  const rail = placeWorld(d, onProgress);
  return finishWorld(terrain, d, rail, d.finish(), onProgress);
}

/** Deterministic placement, also run by the one-shot construction worker. */
export function placeWorld(d: Dresser, onProgress: (f: number) => void): Railroad {
  const keep: KeepOut[] = [];
  registerNature(d);
  buildBrasscap(d, keep);
  const rail = buildRailroad(d, keep);
  buildHalt(d, keep);
  buildLongDrop(d, keep);
  buildLineLamps(d, rail);
  buildCanyonMouths(d, keep);
  buildCanyonCamps(d, keep);
  widowsBend(d);
  buildPerdition(d, keep);
  buildRanches(d, keep);
  buildBootHill(d, keep);
  buildCrossings(d, keep);
  buildWorkings(d, keep);
  buildMission(d, keep);
  buildHouses(d, keep);
  buildLariat(d, keep);
  onProgress(0.2);
  scatterNature(d, keep);
  onProgress(0.8);
  buildGuards(d);
  return rail;
}

export function finishWorld(terrain: Terrain, d: Dresser, rail: Railroad, group: THREE.Group, onProgress: (f: number) => void): World {
  group.add(buildRiver((x, z) => terrain.heightAt(x, z)));
  for (const a of d.aprons) group.add(apronMesh(a, terrain.material));
  if (d.stock.length) group.add(new LonghornHerd(d.stock, terrain));
  for (const l of d.lamps) lights.add(l.pos, l.color, l.radius, { flicker: l.flicker, intensity: l.intensity ?? 1, haloScale: l.haloScale });
  onProgress(1);
  // the Sump: 0 = flooded, 1 = pumped dry. Unknown until the first frame says which, so a save loads with it already down.
  let drained = -1;
  let shown = -1;
  return {
    dresser: d,
    rail,
    group,
    update(dt, cam, pumps = false) {
      d.cull(cam);
      lightRooms(cam);
      const want = pumps ? 1 : 0;
      if (drained < 0) drained = want;
      else if (drained < want) drained = Math.min(want, drained + dt / SUMP_DRAIN_S);
      else if (drained > want) drained = want;
      if (drained !== shown) {
        shown = drained;
        // ease out: fast at first, the last inch takes its time
        const fall = (1 - (1 - drained) * (1 - drained)) * SUMP_DROP;
        for (const p of SUMP_MOVERS) {
          const mesh = d.movers.get(p.name);
          if (mesh) mesh.position.y = -Math.min(p.drop, fall);
        }
        const water = d.movers.get('sump_water');
        if (water) water.visible = drained < 1;
      }
    },
  };
}
