// The sets of every scene after the first ride. Imported for what it does: they join the two in index.ts. It must be here
// before the drifter can walk off the bank (game/country-systems.ts).
import { SETS, type SetOf } from '.';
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
import { FallsSet } from './falls';
import { HatSet } from './hat';
import { HobbSet } from './hobb';
import { HomecomingSet } from './homecoming';
import { KnockSet } from './knock';
import { LiftSet } from './lift';
import { RimSet } from './rim';
import { ScalesSet } from './scales';
import { TrestleSet } from './trestle';
import { WakesSet } from './wakes';

export const REST: Record<string, SetOf> = {
  catch: CatchSet,
  deed: DeedSet,
  scales: ScalesSet,
  crowe: CroweSet,
  wakes: WakesSet,
  aboard: AboardSet,
  rises: TrestleSet,
  falls: FallsSet,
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

Object.assign(SETS, REST);
