// Which scene is played in which set. A scene that has none is shot where the
// player stands, by its marks alone.
import type { Game } from '../../game/game';
import type { SceneDef } from '../scene-def';
import type { Story } from '../story';
import { BellSet } from './bell';
import { CountSet } from './count';
import { DaylightSet } from './daylight';
import { DollarSet } from './dollar';
import { EmptySet } from './empty';
import { HandSet } from './hand';
import { LiftSet } from './lift';
import { RimSet } from './rim';
import { RiverSet } from './river';
import type { SceneSet } from './set';

const SETS: Record<string, new (g: Game, st: Story, def: SceneDef) => SceneSet> = {
  hand: HandSet,
  river: RiverSet,
  lift: LiftSet,
  rim: RimSet,
  dollar: DollarSet,
  ledger: BellSet,
  daylight: DaylightSet,
  cord: EmptySet,
  count: CountSet,
};

export const makeSet = (def: SceneDef, g: Game, st: Story): SceneSet | null => (SETS[def.id] ? new SETS[def.id]!(g, st, def) : null);
