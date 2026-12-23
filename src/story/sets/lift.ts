// 2. Up the wall. The hand on the lever and the canyon through the open side;
// the cage from underneath, climbing its cables to a square of daylight; then
// the ride is the player's, until the top, where the lens goes up a man's
// height more and there is the street.
//
// The player has the reins throughout: a step or a look round takes the lens
// back, and the hand off the lever.
import * as THREE from 'three';
import { MeshBuilder, shade } from '../../chars/build';
import { CAGE_H } from '../../game/ride-solids';
import { rideMaterial } from '../../game/rides';
import { LONG_DROP } from '../../world/places/canyon';
import { feel, handTo, lastWord, setPose } from './pose';
import { SceneSet } from './set';

/** The brass lever (up), in the cage: its knob. And where a body stands to it. */
const KNOB = [-1.0, 1.3, 0.32] as const;
const STAND = { x: -0.42, z: 0.62, yaw: -1.95 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;

export class LiftSet extends SceneSet {
  private at = 0;
  private let = false;

  enter(): void {
    const g = this.g;
    const lift = g.rides.lift('long_drop')!;
    this.spaces.set('cage', lift.node);
    this.space('top', LONG_DROP.x, LONG_DROP.top, LONG_DROP.z, 0);
    const pl = g.player;
    // (still on the cage's floor, at the height they were standing at)
    pl.placeUnchecked(LONG_DROP.x + STAND.x, pl.pos.y, LONG_DROP.z + STAND.z);
    pl.yaw = STAND.yaw;
    this.after(lastWord(pl, (dt) => this.grip(dt)));
    // (the bonnet's bare tin underside outshone everybody: boards under it)
    const b = new MeshBuilder();
    for (let i = 0; i < 9; i++) b.box(-1.2 + i * 0.3, CAGE_H - 0.135, 0, 0.29, 0.03, 2.68, shade(0x2c1d15, 0.8 + 0.35 * ((i * 0.37) % 1)), 0);
    this.add(new THREE.Mesh(b.geometry(), rideMaterial()), lift.node);
    // the cage's own lantern lit the bonnet and not the rider: one flagged from above, on the hat's edge, the hand, the knob
    const was = lift.lamp.intensity;
    lift.lamp.intensity = 0.25;
    this.after(() => (lift.lamp.intensity = was));
    this.lamp([-0.95, 2.15, -0.35], 0xffa246, 2.3, { on: lift.node, intensity: 1.5, flicker: 0.08 });
    this.lamp([0.7, 1.9, 1.3], 0xffb978, 2.6, { on: lift.node, intensity: 0.45 });
    feel(pl.human, {}, [0, 0.25]);
  }

  override update(t: number): void {
    const pl = this.g.player;
    this.at = t;
    if (this.let) return;
    pl.yaw = STAND.yaw;
    // down at the lever, then up to where it is going
    const up = ease(t, 1.5, 2.6);
    pl.anim.lookYaw = -0.1 + 0.55 * up;
    pl.anim.lookPitch = -0.12 + 0.55 * up;
  }

  /** The lever goes over as the cage starts, and the hand stays on it. */
  private grip(_dt: number): void {
    if (this.let) return;
    const h = this.g.player.human;
    setPose(h, { chest: [0.06, 0.12, 0.04], armL: [0.05, 0, 0.14], foreL: [-0.3, 0, 0] });
    const over = ease(this.at, 0, 0.5);
    this.spaces.get('cage')!.localToWorld(_v.set(KNOB[0] + 0.095, KNOB[1] + 0.075 - 0.02 * over, KNOB[2] + 0.06 - 0.04 * over));
    handTo(h, 'R', _v, _w.set(-0.6, -0.8, 0.1));
  }

  override reins(): void {
    this.let = true;
    this.g.player.anim.lookYaw = this.g.player.anim.lookPitch = 0;
  }

  override leave(): void {
    this.reins();
    feel(this.g.player.human, {}, [0, 0]);
  }
}
