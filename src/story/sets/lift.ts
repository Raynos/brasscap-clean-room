// 2. Up the wall (docs/v3/art/scenes/up-the-wall.jpg). Over the shoulder, the
// hand on the lever and the canyon going down past the rail; the cage from the
// side, with the drop behind the drifter; then the ride is the player's, until
// the top, where the lens goes up over their shoulder and there is the street.
//
// The player has the reins throughout: a step or a look round takes the lens
// back, and the hand off the lever.
import * as THREE from 'three';
import { MeshBuilder, shade } from '../../chars/build';
import { CAGE_H } from '../../game/ride-solids';
import { rideMaterial } from '../../game/rides';
import { LONG_DROP } from '../../world/place-data';
import { feel } from './pose';
import { input } from '../../input';
import { SceneSet } from './set';
import { TownAtDusk } from './street';

/** Where a body stands to the lever (up, in the west rail). */
const STAND = { x: -0.62, z: 0.465, yaw: -Math.PI / 2 } as const;
/** Main Street, by the lamp before the depot: the wagon, the pump and the water tower are all up the street from there. */
const STREET = { x: 222.5, z: 115.5, yaw: Math.PI - 0.15 } as const;

/** Amos, with the cup: before whoever is cut to the street, a step to the right. (He was left by the winding house, a hundred feet behind their back.) */
const AMOS = { x: 224.1, z: 111.6 } as const;

/** The middle of it, as seen from the lift. */
const TOWN = { x: 228, z: 92 } as const;

const ease = THREE.MathUtils.smoothstep;

export class LiftSet extends SceneSet {
  private let = false;

  enter(): void {
    const g = this.g;
    const lift = g.rides.lift('long_drop')!;
    this.spaces.set('cage', lift.node);
    this.space('pier', LONG_DROP.x, LONG_DROP.top, LONG_DROP.z, 0);
    this.space('street', STREET.x, g.terrain.heightAt(STREET.x, STREET.z), STREET.z, 0);
    const pl = g.player;
    // (still on the cage's floor, at the height they were standing at)
    pl.placeUnchecked(LONG_DROP.x + STAND.x, pl.pos.y, LONG_DROP.z + STAND.z);
    pl.yaw = STAND.yaw;
    // (the cage of Props' has its own roof boards and its own lantern: then these stay in the box)
    const furnished = !!lift.node.getObjectByName('lift-lantern');
    if (!furnished) this.lantern(lift.node);
    pl.anim.grip('R', lift.levers.up.grip);
    // (the bonnet's bare tin underside outshone everybody: boards under it)
    if (!furnished) {
      const b = new MeshBuilder();
      for (let i = 0; i < 9; i++) b.box(-1.2 + i * 0.3, CAGE_H - 0.135, 0, 0.29, 0.03, 2.68, shade(0x2c1d15, 0.8 + 0.35 * ((i * 0.37) % 1)), 0);
      this.add(new THREE.Mesh(b.geometry(), rideMaterial()), lift.node);
    }
    // the cage's own lantern lit the bonnet and not the rider: one at the south-west post, over the hat, and its kick
    const was = lift.lamp.intensity;
    lift.lamp.intensity = 0.25;
    this.after(() => (lift.lamp.intensity = was));
    this.lamp([-0.92, 2.05, 0.92], 0xffa246, 2.6, { on: lift.node, intensity: 2.6, flicker: 0.08 });
    this.lamp([0.9, 1.7, 1.0], 0xffb978, 2.6, { on: lift.node, intensity: 0.4 });
    feel(pl.human, {}, [0, 0.25]);
  }

  /** A lantern at the south-west post, until the cage's own hangs there. */
  private lantern(cage: THREE.Object3D): void {
    const l = new MeshBuilder();
    l.cyl(0, 0.16, 0.34, 0, 0.004, 0.004, 4, 0x2f2c2a, 0.3);
    l.cyl(0, 0.12, 0.17, 0, 0.075, 0.03, 8, 0x8a6430, 0.45);
    l.cyl(0, -0.08, 0.12, 0, 0.05, 0.06, 8, [4.2, 2.3, 0.7], 0);
    l.cyl(0, -0.13, -0.08, 0, 0.075, 0.07, 8, 0x8a6430, 0.45);
    const lantern = new THREE.Mesh(l.geometry(), rideMaterial());
    lantern.position.set(-0.92, 2.05, 0.92);
    this.add(lantern, cage);
  }

  override update(t: number, dt: number): void {
    if (this.let) return this.arrive(dt);
    const pl = this.g.player;
    if (t >= this.cut(4)) return this.street();
    pl.yaw = STAND.yaw;
    // down at the lever, then up to where it is going
    const up = ease(t, 1.1, 2.2);
    pl.anim.lookYaw = -0.1 + 0.35 * up;
    pl.anim.lookPitch = -0.12 + 0.6 * up;
  }

  /**
   * Whoever has watched to the top without touching anything is cut to the foot of Main Street, the walk
   * from the lift behind them. (With the reins taken on the way up they step out of the cage themselves.)
   */
  private street(): void {
    if (this.g.rides.lift('long_drop')!.at !== 1) return;
    this.reins();
    this.g.player.teleport(STREET.x, this.spaces.get('street')!.position.y + 0.05, STREET.z, STREET.yaw);
    this.g.cam.yaw = STREET.yaw;
    this.g.cam.pitch = 0.05;
    this.faced = true;
    if (this.st.step('mq01') === 3)
      this.st.npcAt('amos')?.moveTo(AMOS.x, this.g.physics.groundY(AMOS.x, this.g.player.pos.y + 2, AMOS.z, 5), AMOS.z, Math.atan2(STREET.x - AMOS.x, STREET.z - AMOS.z), this.g);
    this.town();
  }

  /** Ridden to the top with the reins in hand: the view comes round to the town, unless they are looking at something. */
  private faced = false;
  private arrive(dt: number): void {
    const g = this.g;
    if (this.faced || g.rides.lift('long_drop')!.at !== 1) return;
    this.town();
    const pl = g.player.pos;
    const off = THREE.MathUtils.euclideanModulo(Math.atan2(TOWN.x - pl.x, TOWN.z - pl.z) - g.cam.yaw + Math.PI, Math.PI * 2) - Math.PI;
    g.cam.yaw += off * Math.min(1, dt * 2.4);
    g.cam.pitch += (0.04 - g.cam.pitch) * Math.min(1, dt * 2.4);
    if (Math.abs(off) < 0.04 || Math.hypot(input.lookX, input.lookY) > 0.004) this.faced = true;
  }

  /** Smoke, the bell, somebody riding in: from now, and whoever has the lens. */
  private met = false;
  private town(): void {
    if (this.met) return;
    this.met = true;
    this.st.goOn(new TownAtDusk(this.g));
  }

  override reins(): void {
    this.let = true;
    this.g.player.anim.grip('R', null);
    this.g.player.anim.lookYaw = this.g.player.anim.lookPitch = 0;
  }

  override leave(): void {
    this.reins();
    feel(this.g.player.human, {}, [0, 0]);
  }
}
