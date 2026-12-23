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
import { LONG_DROP } from '../../world/places/canyon';
import { feel, handTo, lastWord, setPose } from './pose';
import { SceneSet } from './set';

/** Where a body stands to the lever (up, in the west rail). */
const STAND = { x: -0.42, z: 0.62, yaw: -1.95 } as const;
/** Main Street, by the lamp before the depot: the wagon, the pump and the water tower are all up the street from there. */
const STREET = { x: 222.5, z: 115.5, yaw: Math.PI - 0.15 } as const;
/** The lever, until the cage's own is in (lift.levers.up): one of its size in its place, thrown through 22 degrees either way. */
const LEVER = { at: [-1.04, 1.1, 0.25], grip: 0.18, long: 0.15, thick: 0.032, throw: 0.384 } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;

export class LiftSet extends SceneSet {
  private let = false;
  private lever = new THREE.Group();
  /** The middle of the handle, +y along it. */
  private handle = new THREE.Object3D();

  enter(): void {
    const g = this.g;
    const lift = g.rides.lift('long_drop')!;
    this.spaces.set('cage', lift.node);
    this.space('street', STREET.x, g.terrain.heightAt(STREET.x, STREET.z), STREET.z, 0);
    const pl = g.player;
    // (still on the cage's floor, at the height they were standing at)
    pl.placeUnchecked(LONG_DROP.x + STAND.x, pl.pos.y, LONG_DROP.z + STAND.z);
    pl.yaw = STAND.yaw;
    this.standIn(lift.node);
    // (something in the hand, though nobody can see it: the fingers close on that)
    const held = new THREE.Object3D();
    pl.human.sockets.handR.add(held);
    this.after(() => held.removeFromParent());
    this.after(lastWord(pl, () => this.grip()));
    // (the bonnet's bare tin underside outshone everybody: boards under it)
    const b = new MeshBuilder();
    for (let i = 0; i < 9; i++) b.box(-1.2 + i * 0.3, CAGE_H - 0.135, 0, 0.29, 0.03, 2.68, shade(0x2c1d15, 0.8 + 0.35 * ((i * 0.37) % 1)), 0);
    this.add(new THREE.Mesh(b.geometry(), rideMaterial()), lift.node);
    // the cage's own lantern lit the bonnet and not the rider: one at the south-west post, over the hat, and its kick
    const was = lift.lamp.intensity;
    lift.lamp.intensity = 0.25;
    this.after(() => (lift.lamp.intensity = was));
    this.lamp([-0.92, 2.05, 0.92], 0xffa246, 2.6, { on: lift.node, intensity: 2.6, flicker: 0.08 });
    this.lamp([0.9, 1.7, 1.0], 0xffb978, 2.6, { on: lift.node, intensity: 0.4 });
    feel(pl.human, {}, [0, 0.25]);
  }

  /** A red grip on an iron rod, and the old brass knob out of its way while it stands there. */
  private standIn(cage: THREE.Object3D): void {
    // (and a lantern at the south-west post, where the cage's own will hang)
    const l = new MeshBuilder();
    l.cyl(0, 0.16, 0.34, 0, 0.004, 0.004, 4, 0x2f2c2a, 0.3);
    l.cyl(0, 0.12, 0.17, 0, 0.075, 0.03, 8, 0x8a6430, 0.45);
    l.cyl(0, -0.08, 0.12, 0, 0.05, 0.06, 8, [4.2, 2.3, 0.7], 0);
    l.cyl(0, -0.13, -0.08, 0, 0.075, 0.07, 8, 0x8a6430, 0.45);
    const lantern = new THREE.Mesh(l.geometry(), rideMaterial());
    lantern.position.set(-0.92, 2.05, 0.92);
    this.add(lantern, cage);
    const b = new MeshBuilder();
    b.cyl(0, 0, LEVER.grip - LEVER.long / 2, 0, 0.012, 0.012, 6, 0x2f2c2a, 0.35);
    b.cyl(0, LEVER.grip - LEVER.long / 2, LEVER.grip + LEVER.long / 2, 0, LEVER.thick / 2, LEVER.thick / 2, 10, 0xa3231b, 0.35);
    this.lever.add(new THREE.Mesh(b.geometry(), rideMaterial()));
    this.lever.position.set(...LEVER.at);
    this.handle.position.y = LEVER.grip;
    this.lever.add(this.handle);
    this.add(this.lever, cage);
    const pos = ((cage.children[0] as THREE.Mesh).geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
    const kept = pos.array.slice();
    for (let i = 0; i < pos.count; i++) if (_v.fromBufferAttribute(pos, i).distanceTo(_w.set(-1, 1.3, 0.32)) < 0.1) pos.setXYZ(i, -1, 1.2, 0.32);
    pos.needsUpdate = true;
    this.after(() => {
      pos.array.set(kept);
      pos.needsUpdate = true;
    });
  }

  override update(t: number): void {
    this.lever.rotation.x = THREE.MathUtils.lerp(LEVER.throw, -LEVER.throw, ease(t, 0.15, 0.75));
    if (this.let) return;
    const pl = this.g.player;
    if (t >= this.cut(3)) return this.street();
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
  }

  /** The hand stays on the lever as it goes over (on the last word: the cage has moved since the set was asked). */
  private grip(): void {
    if (this.let) return;
    const h = this.g.player.human;
    setPose(h, { chest: [0.06, 0.12, 0.04], armL: [0.05, 0, 0.14], foreL: [-0.3, 0, 0] });
    this.handle.updateWorldMatrix(true, false);
    handTo(h, 'R', this.handle.localToWorld(_v.set(0.07, 0.02, 0.03)), _w.set(-0.6, -0.8, 0.1));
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
