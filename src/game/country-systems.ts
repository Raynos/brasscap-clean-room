// What is only ever met once the train has been left: the people in the street, what turns up on the roads, the bosses' rooms, the duels, the ways to ride that are not the
// train, the sets of the scenes there and what is said in them. A first ride sets out without the code of any of it
// (late-world.ts brings it with the country they are in, before anybody can be there); every other start has it at once.
//
// Made one at a time, for between frames. The order is the order they are updated in.
import './mobs/wild-all';
import '../story/sets/rest';
import '../story/voiced-rest';
import { Spur } from '../world/props/railway-spur';
import type { Slices } from '../world/slices';
import { BessCut } from './bess-cut';
import { BossAgain } from './boss-again';
import { BOSS_ON } from './boss-on';
import { Carts } from './carts';
import { CroweRoom } from './crowe-room';
import { DeaconBells } from './deacon-bells';
import { DeaconFall } from './deacon-fall';
import { Duels } from './duels';
import { Extras } from './extras';
import type { Game, System } from './game';
import { Handcar } from './handcar';
import { HobbWharf } from './hobb-wharf';
import { Lariat } from './lariat';
import { LouRope } from './lou';
import { LouRing } from './lou-ring';
import { Mission } from './mission';
import { TownLife } from './rpg/townlife';
import { QueenHunt } from './queen';
import { ThunderRide } from './thunder';
import { Ziplines } from './zipline';

export function* countrySystems(g: Game): Slices<System[]> {
  const all: System[] = [];
  g.rpg.settle((tags) => new TownLife(g, tags));
  yield;
  g.train.rolling.spur = new Spur(g, g.train.vehicles);
  yield;
  all.push((g.extras = new Extras(g)));
  yield;
  const { trainFight } = g;
  trainFight.cut = new BessCut(g, trainFight.deckOf, () => trainFight.aboard);
  yield;
  all.push((g.carts = new Carts(g)));
  yield;
  all.push((g.duels = new Duels(g)));
  yield;
  all.push((g.mission = new Mission(g)));
  yield;
  all.push((g.lariat = new Lariat(g)));
  yield;
  all.push((g.zipline = new Ziplines(g)));
  yield;
  all.push((g.queen = new QueenHunt(g)));
  yield;
  // (after the mission's own: each asks the one before it who is barred)
  all.push(new CroweRoom(g), new LouRope(g));
  const again = (g.bossAgain = new BossAgain(g));
  const bells = new DeaconBells(g);
  all.push(bells, new DeaconFall(g, bells));
  yield;
  if (BOSS_ON.thunder) all.push(new ThunderRide(g));
  if (BOSS_ON.hobb) {
    const wharf = new HobbWharf(g);
    again.also('boss_ma_hobb', (s) => wharf.again(s.from));
    all.push(wharf);
  }
  all.push(again);
  if (BOSS_ON.lou) all.push(new LouRing(g));
  yield;
  all.push((g.handcar = new Handcar(g)));
  return all;
}
