// Which scene is played in which set. A scene that has none is shot where the
// player stands, by its marks alone.
import type { Game } from '../../game/game';
import type { SceneDef } from '../scene-def';
import type { Story } from '../story';
import { AboardSet } from './aboard';
import { BellSet } from './bell';
import { BessSet } from './bess';
import { CatchSet, DeedSet } from './catch';
import { CountSet } from './count';
import { CreditsSet } from './credits';
import { CroweSet } from './crowe';
import { DaylightSet } from './daylight';
import { DeaconSet } from './deacon';
import { DollarSet } from './dollar';
import { EmptySet } from './empty';
import { HandSet } from './hand';
import { HatSet } from './hat';
import { HobbSet } from './hobb';
import { HomecomingSet } from './homecoming';
import { KnockSet } from './knock';
import { LiftSet } from './lift';
import { RimSet } from './rim';
import { RiverSet } from './river';
import { ScalesSet } from './scales';
import { FallsSet } from './falls';
import { TrestleSet } from './trestle';
import { WakesSet } from './wakes';
import type { SceneSet } from './set';

const SETS: Record<string, new (g: Game, st: Story, def: SceneDef) => SceneSet> = {
  catch: CatchSet,
  deed: DeedSet,
  scales: ScalesSet,
  crowe: CroweSet,
  wakes: WakesSet,
  aboard: AboardSet,
  rises: TrestleSet,
  falls: FallsSet,
  hand: HandSet,
  river: RiverSet,
  lift: LiftSet,
  hat: HatSet,
  rim: RimSet,
  dollar: DollarSet,
  deacon: DeaconSet,
  ledger: BellSet,
  daylight: DaylightSet,
  bess: BessSet,
  cord: EmptySet,
  hobb: HobbSet,
  knock: KnockSet,
  count: CountSet,
  homecoming: HomecomingSet,
  credits: CreditsSet,
};

export const makeSet = (def: SceneDef, g: Game, st: Story): SceneSet | null => (SETS[def.id] ? new SETS[def.id]!(g, st, def) : null);
