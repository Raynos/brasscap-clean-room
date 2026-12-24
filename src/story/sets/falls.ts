// She has gone under with the caboose, and there is nothing: the river closes,
// the train stands on the trestle with its lamps lit, and nobody makes a sound.
// Then the whistle, which is how they knew in town (Ada, 13.60).
import * as THREE from 'three';
import { LIFT } from '../../game/queen-lift';
import { RIVER_Y } from '../../world/layout';
import { trackFrame } from '../../world/rail';
import { FALLS } from './marks';
import { SceneSet } from './set';

const _v = new THREE.Vector3();
/** Where she went in, off the caboose's place on the line, and how wide the water is broken there. */
const HOLE = { x: -LIFT.side * 16, wide: 7 } as const;

export class FallsSet extends SceneSet {
  private ringT = 0;
  private dropT = 0;

  enter(): void {
    const tr = this.g.train;
    const last = tr.vehicles[LIFT.caboose];
    const f = trackFrame(tr.s - (last?.off ?? 0));
    this.space('close', f.x, RIVER_Y, f.z, f.yaw);
    const body = this.g.queen.mob?.body;
    if (body) body.root.visible = false;
  }

  update(t: number, dt: number): void {
    const vfx = this.g.vfx;
    if (!vfx || t > FALLS.notes) return;
    // the last of what was thrown up comes down
    this.dropT -= dt;
    if (t < 1.7 && this.dropT <= 0) {
      this.dropT = 0.08;
      this.place('close', [HOLE.x + (Math.random() - 0.5) * 2 * HOLE.wide, 5 * Math.random() * (1 - t / 1.7), (Math.random() - 0.5) * 2 * HOLE.wide], _v);
      vfx.burst(_v, { shape: 'drop', n: 7, spread: 1.6, speed: [0.3, 1.6], up: -2, life: [0.4, 0.9], size: [0.08, 0.24], color: [1.1, 1.6, 1.7], gravity: 13, alpha: 0.85 });
    }
    // and the rings go out, each weaker than the one before
    this.ringT -= dt;
    if (this.ringT <= 0) {
      this.ringT = 0.42 + 0.22 * t;
      const k = Math.exp(-t * 0.34);
      this.place('close', [HOLE.x, 0.06, 0], _v);
      vfx.ring(_v, 1.5, 9 + 7 * k, 2.6, [1.2 * k, 1.6 * k, 1.75 * k]);
    }
  }
}
