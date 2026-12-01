// The eye: exposure follows the drifter into the dark. Down a mine the picture
// opens up over a couple of seconds, as eyes do, so a phone held outdoors can
// still read the timbering; back in the sun it closes down fast.

import type { Game, System } from './game';

/** Exposure in daylight, and with a mesa overhead. */
const DAY = 1.0;
const DARK = 1.42;

export class Eye implements System {
  private under = false;
  private t = 0;
  private g: Game;

  constructor(g: Game) {
    this.g = g;
  }

  update(dt: number): void {
    const g = this.g;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.2;
      // rock overhead: the ground above is well over the head (the same test the sound uses)
      const p = g.cam.cine ? g.cam.cine.from : g.player.pos;
      const over = g.terrain.heightAt(p.x, p.z) - p.y;
      this.under = over > 12 || (this.under && over > 6);
    }
    const fx = g.gfx.fx;
    const want = this.under ? DARK : DAY;
    fx.exposure += (want - fx.exposure) * (1 - Math.exp(-dt * (want > fx.exposure ? 0.8 : 2.6)));
  }
}
