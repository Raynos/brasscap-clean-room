// Which scene is played in which set. A scene that has none is shot where the
// player stands, by its marks alone.
//
// Here are the two of the first ride. The sets of every scene after it are in rest.ts, and come with the country.
import type { Game } from '../../game/game';
import type { SceneDef } from '../scene-def';
import type { Story } from '../story';
import { HandSet } from './hand';
import { RiverSet } from './river';
import type { SceneSet } from './set';

export type SetOf = new (g: Game, st: Story, def: SceneDef) => SceneSet;
export const SETS: Record<string, SetOf> = { hand: HandSet, river: RiverSet };

export const makeSet = (def: SceneDef, g: Game, st: Story): SceneSet | null => (SETS[def.id] ? new SETS[def.id]!(g, st, def) : null);
