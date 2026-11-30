// Builds everything that stands on the rock: towns, camps, tracks, plants.
import * as THREE from 'three';
import type { Physics } from '../physics/physics';
import { lights } from '../render/lit';
import { Dresser } from './dress';
import { buildBootHill } from './places/boothill';
import { buildBrasscap } from './places/brasscap';
import { buildCanyonCamps } from './places/camps';
import { buildHalt, buildLongDrop } from './places/canyon';
import { buildCrossings } from './places/crossings';
import { buildPerdition } from './places/perdition';
import { buildRanches } from './places/ranches';
import { buildHouses } from './places/houses';
import { buildLariat } from './places/lariat';
import { buildMission } from './places/mission';
import { buildWorkings } from './places/workings';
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
  update(dt: number, cam: THREE.Vector3): void;
}

export function buildWorld(terrain: Terrain, physics: Physics, onProgress: (f: number) => void): World {
  const d = new Dresser(physics, terrain);
  const keep: KeepOut[] = [];
  terrain.setRoadMask(buildRoadMask((x, z) => terrain.heightAt(x, z)));
  registerNature(d);
  buildBrasscap(d, keep);
  const rail = buildRailroad(d, keep);
  buildHalt(d, keep);
  buildLongDrop(d, keep);
  buildCanyonCamps(d, keep);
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
  const group = d.finish();
  group.add(buildRiver((x, z) => terrain.heightAt(x, z)));
  for (const l of d.lamps) lights.add(l.pos, l.color, l.radius, { flicker: l.flicker });
  onProgress(1);
  return {
    dresser: d,
    rail,
    group,
    update(_dt, cam) {
      d.cull(cam);
    },
  };
}
