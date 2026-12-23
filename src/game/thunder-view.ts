import { Vector3, type Vector4, MathUtils } from 'three';
import { QUERY_LENS } from '../physics/physics';
import type { Shot } from './director-logic';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import { wrap } from './fightcam-logic';

// The elder's collision radius stops at his lower coils. The plated neck
// leans another metre towards the drifter when he winds up for the slam.
const sideAngle = 1.04;
const reach = 8;
const extra = 5;

export class ThunderView {
  private side = 0;
  private next = 0;
  private from = new Vector3();
  private back = new Vector3();

  private target?: Vector4;

  release() {
    if (this.target) this.target.w = 0;
    this.target = undefined;
    this.side = 0;
  }

  frame(g: Game, foe: Mob, dist: number, shot: Shot) {
    // Shots are reused when the player changes target.
    shot.round = undefined;
    if (dist >= reach + extra || foe.burrowed) {
      this.release();
      return;
    }
    // CameraRig redirects the scenery mask to the boss's face during a
    // swing. The animal's own mask must stay on the player throughout.
    const human = g.player.human;
    human.rig.bones[0]!.getWorldPosition(this.from);
    human.sockets.head.getWorldPosition(this.back);
    const centre = this.from.lerp(this.back, 0.5);
    this.target = foe.body.materials[0]!.uniforms.uThunderChest!.value;
    this.target!.set(centre.x, centre.y, centre.z, 1);
    const p = g.player.pos;
    const near = 1 - MathUtils.smoothstep(dist, reach, reach + extra);
    const heading = Math.atan2(foe.wpos.x - p.x, foe.wpos.z - p.z);
    const off = wrap(heading - g.cam.yaw);
    // Prefer the side already in view. Check once a third of a second
    // for a wall that takes the arm in there but not on the other side.
    if (!this.side || g.time >= this.next) {
      this.next = g.time + 0.33;
      this.from.copy(p).y += 2.3;
      const room = (side: number) => {
        const yaw = heading - side * sideAngle;
        this.back.set(-Math.sin(yaw), 0.1, -Math.cos(yaw)).normalize();
        return g.physics.sphereCast(this.from, this.back, 0.25, 10, QUERY_LENS, true);
      };
      const preferred = this.side && Math.abs(off) < 0.35 ? this.side : off < 0 ? -1 : 1;
      const here = room(preferred);
      this.side = here < 7 && room(-preferred) > here + 2 ? -preferred : preferred;
    }
    // Use the normal swept arm and swing. Beyond ten metres the drifter
    // would be smaller than a tenth of the portrait frame at 76 degrees.
    shot.arm = MathUtils.lerp(shot.arm!, 9.95, near);
    shot.lift = MathUtils.lerp(shot.lift!, 0.78, near);
    shot.broad = MathUtils.lerp(foe.radius, 2.85, near);
    shot.round = this.side * sideAngle * near * (1 - MathUtils.smoothstep(dist, 6, 11));
  }
}
