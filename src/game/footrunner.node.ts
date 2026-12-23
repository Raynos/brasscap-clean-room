// The drifter as runs.node.ts drives him: the real Player, the real input,
// set down the way travel sets him down (rpg.ts `travel`).
import * as THREE from 'three';
import { input } from '../input';
import type { Physics } from '../physics/physics';
import { MOVE, Player } from './player';
import type { Runner } from './runs.node';

export function footRunner(ph: Physics, pl = new Player(ph, new THREE.Scene())): Runner & { player: Player } {
  const frame = (dt: number, yaw: number, go: boolean) => {
    input.inject.move(0, go ? 1 : 0);
    input.beginFrame(dt);
    pl.update(dt, yaw);
    ph.step();
    input.endFrame();
  };
  return {
    player: pl,
    radius: 0.3,
    height: 1.72,
    speed: MOVE.run,
    pos: pl.pos,
    place(x, y, z, yaw) {
      pl.mode = 'move';
      pl.teleport(x, y + 0.5, z, yaw);
      for (let i = 0; i < 40; i++) frame(1 / 60, yaw, false);
      return pl.grounded && Math.hypot(pl.pos.x - x, pl.pos.z - z) < 1;
    },
    frame,
    leave() {
      pl.teleport(0, -900, 0, 0);
      ph.step();
    },
  };
}
