// Which scene is played in which set. A scene that has none is shot where the
// player stands, by its marks alone.
import type { Game } from '../../game/game';
import type { SceneDef } from '../scene-def';
import type { Story } from '../story';
import { BessSet } from './bess';
import { CatchSet, DeedSet } from './catch';
import { CroweSet } from './crowe';
import { DeaconSet } from './deacon';
import { DollarSet } from './dollar';
import { HandSet } from './hand';
import { HobbSet } from './hobb';
import { LiftSet } from './lift';
import { ScalesSet } from './scales';
import { TrestleSet } from './trestle';
import { WakesSet } from './wakes';
import { RiverSet } from './river';
import type { SceneSet } from './set';

const SETS: Record<string, new (g: Game, st: Story, def: SceneDef) => SceneSet> = {
  catch: CatchSet,
  deed: DeedSet,
  scales: ScalesSet,
  crowe: CroweSet,
  wakes: WakesSet,
  rises: TrestleSet,
  falls: TrestleSet,
  hand: HandSet,
  river: RiverSet,
  lift: LiftSet,
  dollar: DollarSet,
  deacon: DeaconSet,
  bess: BessSet,
  hobb: HobbSet,
};

export const makeSet = (def: SceneDef, g: Game, st: Story): SceneSet | null => (SETS[def.id] ? new SETS[def.id]!(g, st, def) : null);
