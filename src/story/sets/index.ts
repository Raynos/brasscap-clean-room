// Which scene is played in which set. A scene that has none is shot where the
// player stands, by its marks alone.
import type { Game } from '../../game/game';
import type { SceneDef } from '../scene-def';
import type { Story } from '../story';
import { HandSet } from './hand';
import { LiftSet } from './lift';
import { RiverSet } from './river';
import type { SceneSet } from './set';

const SETS: Record<string, new (g: Game, st: Story, def: SceneDef) => SceneSet> = {
  hand: HandSet,
  river: RiverSet,
  lift: LiftSet,
};

export const makeSet = (def: SceneDef, g: Game, st: Story): SceneSet | null => (SETS[def.id] ? new SETS[def.id]!(g, st, def) : null);
