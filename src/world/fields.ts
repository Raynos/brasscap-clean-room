// What the worker that places the world is sent. By itself, so that sending it does not bring what puts the answer together.
import { packShapes } from './props/packs';
import { smallBase } from './small';
import type { Terrain } from './terrain';

export function survey(terrain: Terrain) {
  return { fields: terrain.fields(), packs: packShapes(), per: smallBase.per };
}
