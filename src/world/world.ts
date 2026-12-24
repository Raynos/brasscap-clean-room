// Builds everything that stands on the rock: towns, camps, tracks, plants.
import './props/prints';
import { Dresser, type StaticSolids } from './dress';
import { buildBootHill } from './places/boothill';
import { buildBrasscap } from './places/brasscap';
import { buildBankLadders } from './places/banks';
import { buildCanyonCamps } from './places/camps';
import { buildHalt, buildLongDrop } from './places/canyon';
import { buildLineLamps } from './places/line-lamps';
import { buildCrossings } from './places/crossings';
import { buildCanyonMouths } from './places/mouths';
import { buildPerdition } from './places/perdition';
import { buildRanches } from './places/ranches';
import { buildScree } from './places/scree';
import { buildHouses } from './places/houses';
import { buildLariat } from './places/lariat';
import { buildMission } from './places/mission';
import { buildWorkings } from './places/workings';
import { buildGuards } from './props/guards';
import { RAILS } from './rails-data';
import { registerNature } from './props/nature';
import { buildRailroad, type Railroad } from './rail';
import { buildRoadMask } from './roads';
import { scatterNature, type KeepOut } from './scatter';
import type { Terrain } from './terrain';
import { finishWorld, type World } from './world-view';

export { finishWorld, type World } from './world-view';

export function buildWorld(terrain: Terrain, physics: StaticSolids, onProgress: (f: number) => void): World {
  terrain.setRoadMask(buildRoadMask((x, z) => terrain.heightAt(x, z)));
  const d = new Dresser(physics, terrain);
  const rail = placeWorld(d, onProgress);
  return finishWorld(terrain, d, rail, d.finish(d.prepare(RAILS)), onProgress);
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
  buildBankLadders(d);
  buildCanyonCamps(d, keep);
  buildScree(d);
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
