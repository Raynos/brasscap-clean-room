// The hunt can stop on either crossing, on either side of the line. In span
// space +x is always the Queen's bank, +y is metres above the river.
import * as THREE from 'three';
import { QueenFoe } from '../../game/mobs/queen-foe';
import { HUNT } from '../../game/queen-logic';
import { RIVER_Y } from '../../world/layout';
import { Surge } from '../props/surge';
import { RISES } from './marks';
import { SceneSet } from './set';

const ease = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3(), jaw = new THREE.Vector3(), shadow = new THREE.Color();

export class TrestleSet extends SceneSet {
  private readonly surge = new Surge();
  private windows?: THREE.InstancedMesh;
  private foe?: QueenFoe;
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
    span.add(this.surge.root);
    {
      // The fight tracks whichever car the player chose. The cutaway
      // belongs to the coach even when the drifter is up by the engine.
      const coach = g.train.vehicles.find(c => c.model?.coach) ?? car;
      const sash = this.add(new THREE.Group(), coach.node);
      sash.rotation.y = side < 0 ? Math.PI : 0;
      this.spaces.set('sash', sash);
      const panes = this.windows = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 1.11, 1.09),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.05, 0.28), transparent: true, opacity: 0.64 }), 8);
      sash.add(panes);
      const m = new THREE.Matrix4();
      for (let i = 0; i < 8; i++) panes.setMatrixAt(i, m.makeTranslation(-1.32, 2.54, (i - 3.5) * 10.2 / 8 * 0.973));
    }
    if (mob?.body instanceof QueenFoe) {
      const foe = this.foe = mob.body;
      foe.body.soak(RIVER_Y);
      this.after(() => foe.body.pose(foe.p));
    }
  }

  override reins(): void {
    this.off = true;
    this.surge.root.visible = false;
    if (this.windows) this.windows.visible = false;
    if (this.foe) this.foe.body.pose(this.foe.p);
  }

  override update(t: number, dt: number): void {
    if (this.off) return;
    const age = t - RISES.breach;
    const h = (0.39 + 3.39 * ease(t, RISES.swell - 0.72, RISES.breach)) * (1 - ease(t, RISES.breach + 0.18, RISES.growl - 0.45));
    this.surge.update(t, h, undefined);
    if (this.windows && t < this.cut(2)) {
      // The broad shadow of the rising skull crosses each brass mullion.
      const leading = -2.7 + ease(t, RISES.breach, RISES.sheets) * 9.2;
      for (let i = 0; i < 8; i++) {
        // The neck still cuts off the light behind the head.
        const light = 0.009 + 0.991 * ease(i - leading, -0.56, 1.28);
        this.windows.setColorAt(i, shadow.setRGB(light, light, 0.11 + 0.89 * light));
      }
      this.windows.instanceColor!.needsUpdate = true;
    }
    if (!this.foe) return;
    const { body, p } = this.foe;
    if (t > RISES.sheets && !p.bore) {
      const watch = ease(t, 4.58, 5.84);
      body.pose({ ...p, raised: ease(p.raised, 0, 1), snap: 0.49 * watch, aim: v.set(0, 16, HUNT.lateral - 1.3),
        jaw: 0.34 * ease(t, 3.7, 4.43) - 0.27 * watch });
    }
    // The first pose after burrowing can advance the skin clock by many
    // seconds. Wet the newly exposed scales after that advance.
    if (age >= 0 && t <= RISES.sheets + 0.6) body.soak(RIVER_Y);
    this.puff -= dt;
    if (this.puff > 0 || !this.g.vfx) return;
    this.puff = 0.07;
    if (body.mesh.visible && body.wakeAt(v, RIVER_Y, t * 19)) {
      body.dripAt(jaw, Math.sin(t * 38));
      this.g.vfx.queenWake(v, true, 1, jaw.y > RIVER_Y ? jaw : undefined, body.breach);
      if (jaw.y > RIVER_Y) this.g.vfx.burst(jaw, {
        shape: 'drop', n: 7, spread: 0.53, speed: [0.18, 1.2], up: -2.8,
        life: [0.54, 1.1], size: [0.056, 0.15], color: [0.78, 1.52, 1.83], gravity: 13, alpha: 0.85,
      });
    }
  }
}
