import { MeshBuilder } from '../../chars/build';
import type { Game } from '../../game/game';
import type { Vehicle } from '../../game/train';
import { homeSilhouette } from './railway-car';
import { CarExchange, ROAD_CAR } from './railway-exchange';
import { RailwaySiding } from './railway-siding';

/**
 * The private car on its spur by the Halt, and in the train when it has been coupled in. Nobody owns one on their first ride,
 * so the train sets out without the code of it, and it comes with the country (game/country-systems.ts).
 */
export class Spur {
  private readonly siding: RailwaySiding;
  private readonly exchange: CarExchange;
  constructor(private readonly g: Game, cars: readonly Vehicle[]) {
    this.siding = new RailwaySiding(g);
    this.exchange = new CarExchange(cars[ROAD_CAR]!, this.siding);
  }

  /** True when the train's own cars are others than they were. */
  update(): boolean {
    const changed = this.exchange.update(this.g, this.siding.stage);
    this.siding.update(this.exchange.stage >= 0);
    return changed;
  }

  /** What stands far off for car `i`, if it is the private one. */
  silhouette(i: number, length: number): MeshBuilder | undefined {
    const { stage } = this.exchange;
    return i === ROAD_CAR && stage >= 0 ? new MeshBuilder().scale(1, 1, length / 12.8).merge(homeSilhouette(stage)) : undefined;
  }
}
