// The hunt can stop on either crossing, on either side of the line. In span
// space +x is always the Queen's bank, +y is metres above the river.
import * as THREE from 'three';
import { QueenFoe } from '../../game/mobs/queen-foe';
import { HUNT } from '../../game/queen-logic';
import { RIVER_Y } from '../../world/layout';
import { Surge } from '../props/surge';
import { Steam } from '../props/steam';
import { FALLS, RISES } from './marks';
import { SceneSet } from './set';

const ease = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3();

export class TrestleSet extends SceneSet {
  private readonly surge = new Surge();
  private readonly spray = new Steam();
  private foe?: QueenFoe;
  private falling = false;
  private base = 0;
  private off = false;
  private puff = 0;

  enter(): void {
    const g = this.g, mob = g.queen.mob;
    const car = g.train.riding ?? g.train.vehicles[2];
    const side = (mob?.mem.side ?? 1) < 0 ? -1 : 1;
    const yaw = (mob?.frame?.node.rotation.y ?? car.yaw) + (side < 0 ? Math.PI : 0);
    const p = mob?.frame?.node.position;
    const span = this.space('span', p ? p.x - Math.cos(yaw) * HUNT.lateral : car.pos.x, RIVER_Y,
      p ? p.z + Math.sin(yaw) * HUNT.lateral : car.pos.z, yaw);
    this.falling = this.def.id === 'falls';
    this.surge.root.position.x = this.falling ? 11 : 12.8;
    span.add(this.surge.root);
    this.spray.look.lit.value.setRGB(1.14, 1.22, 1.3);
    this.spray.look.dark.value.setRGB(0.14, 0.22, 0.28);
    this.spray.look.torn.value = 0.77;
    this.add(this.spray.mesh);
    if (this.falling && mob?.body instanceof QueenFoe) {
      // The kill already counted. Keep the same skin and bones through the
      // release, even though the normal death pose takes only 1.6 seconds.
      const foe = this.foe = mob.body;
      this.base = foe.body.mesh.position.y;
      this.after(() => {
        foe.body.mesh.position.y = this.base;
        foe.body.mesh.visible = true;
        foe.body.pose(foe.p);
      });
    }
  }

  override reins(): void {
    this.off = true;
    this.surge.root.visible = this.spray.mesh.visible = false;
  }

  override update(t: number, dt: number): void {
    if (this.off) return;
    const fall = this.falling;
    const age = t - (fall ? FALLS.head : RISES.breach);
    if (this.foe) {
      const { body, p } = this.foe;
      body.mesh.visible = t < FALLS.wave;
      if (t < FALLS.wave) {
        const loose = ease(t, FALLS.teeth, FALLS.wave);
        body.mesh.position.y = this.base - 9 * ease(t, FALLS.beams + 0.3, FALLS.wave);
        body.pose({ ...p, t, raised: 1, limp: loose, snap: (1 - ease(t, FALLS.hit, FALLS.beams)) * 0.92,
          aim: v.set(0, 16, HUNT.lateral - 1.3), jaw: 0.09 + 0.58 * ease(t, 0.14, 1.1), toss: 0.24 * Math.sin(loose * Math.PI) });
      }
    }
    const h = fall ? 2.47 * ease(age, -0.4, 0.84) * (1 - ease(t, FALLS.wave + 0.78, FALLS.wash))
      : (0.44 + 1.88 * ease(t, RISES.swell, RISES.breach)) * (1 - ease(t, RISES.breach + 0.18, RISES.growl - 0.45));
    const radius = fall ? 2.21 + 2.43 * Math.max(age, 0) : 1.9 + 1.69 * t;
    this.surge.update(t, radius, h);
    this.puff -= dt;
    if (age > 0 && age < 2 && this.puff <= 0) {
      this.puff = 0.045;
      for (let i = 0; i < 2; i++) {
        const a = 29 * age + i * 2.4;
        const at = this.place('span', [this.surge.root.position.x + radius * Math.cos(a), h * 0.92, radius * Math.sin(a)], v)!;
        this.spray.puff({ at, size: 0.74, grow: 3.6, life: 0.97, alpha: 0.59, vel: new THREE.Vector3(0, 3.4, 0), rise: -8.4 });
      }
    }
    this.spray.update(dt, this.g.gfx.camera.position);
  }
}
