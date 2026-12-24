// Hands out of the coach's windows, up over the eaves, for whoever goes over the
// roof: sixteen of them, one draw. They come up as the drifter comes near, and
// go in again when she is there. One of them has a box of cartridges in it.
import * as THREE from 'three';
import { bus } from '../core/events';
import { MeshBuilder } from '../chars/build';
import { makeLit } from '../render/lit';
import type { Game } from './game';
import { LIFT } from './queen-lift';

export const HANDS = {
  /** Windows on a side, and metres from one to the next. */
  bays: 8,
  bay: 1.24,
  /** How near the drifter has to be along the roof for a hand to begin to come up, and for it to be all the way up. */
  far: 4.2,
  near: 1.6,
  /** The window with the box, on the train's left. */
  gift: 5,
  /** What is in it. */
  gives: [['tonic_small', 2], ['dynamite', 3]] as const,
  /** Kept in the save: it is given once. */
  flag: 'queen:cartridges',
} as const;

/** How far up a hand is (0 to 1) with the drifter `d` metres along the roof from it. */
export const reachOf = (d: number): number => 1 - THREE.MathUtils.smoothstep(Math.abs(d), HANDS.near, HANDS.far);

function arm(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // its elbow at nothing, up along y; the palm looks down the roof
  m.rod([0, -0.5, 0], [0, 0.34, 0], 0.082, 0.058, 7, 0xd9ccb2);
  m.cyl(0, 0.33, 0.39, 0, 0.072, 0.066, 7, 0xc4b494);
  m.rod([0, 0.38, 0], [0, 0.5, 0], 0.045, 0.037, 6, 0xa9714c);
  m.blob(0, 0.57, 0, 0.055, 0.075, 0.034, 7, 4, 0xa9714c);
  for (let i = 0; i < 4; i++) m.rod([-0.038 + i * 0.025, 0.61, 0], [-0.056 + i * 0.038, 0.71 - 0.015 * Math.abs(i - 1.5), 0.016], 0.013, 0.01, 5, 0xa9714c);
  m.rod([0.045, 0.55, 0], [0.102, 0.62, 0.02], 0.015, 0.011, 5, 0xa9714c);
  return m.geometry();
}

function box(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.box(0, 0.06, 0, 0.26, 0.12, 0.17, 0x7a5636);
  m.box(0, 0.06, 0, 0.264, 0.05, 0.174, 0xb9a27a);
  for (let i = 0; i < 12; i++) m.rod([-0.095 + (i % 6) * 0.038, 0.11, i < 6 ? -0.035 : 0.035], [-0.095 + (i % 6) * 0.038, 0.165, i < 6 ? -0.035 : 0.035], 0.014, 0.011, 6, 0xd9a441, 0.7);
  return m.geometry();
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

export class QueenHands {
  private arms: THREE.InstancedMesh | null = null;
  private box: THREE.Mesh | null = null;
  private readonly up = new Float32Array(HANDS.bays * 2);
  private readonly spot = { x: 0, y: -999, z: 0 };
  private t = 0;
  private on = false;

  constructor(private readonly g: Game) {
    g.rpg.interact?.add?.({
      id: 'queen:cartridges', pos: this.spot, radius: 2.6, label: 'Take the cartridges', icon: 'dynamite', priority: 3,
      enabled: () => this.on && !this.given,
      use: () => this.take(),
    });
  }

  private get given(): boolean {
    return !!this.g.state.getFlag(HANDS.flag);
  }

  private take(): void {
    const { g } = this;
    if (this.given) return;
    g.state.setFlag(HANDS.flag, 1);
    for (const [id, n] of HANDS.gives) g.state.giveItem(id, n);
    bus.emit('script', { key: 'say', value: '99.21' });
    g.sound.cue('knock_iron', g.player.pos, 0.3);
  }

  /** Every frame of the hunt. `calm`: nobody has seen her yet. */
  update(dt: number, calm: boolean): void {
    const { g } = this;
    const v = g.train.vehicles[LIFT.coach]!;
    this.on = calm;
    if (!calm && !this.arms?.visible) return;
    this.t += dt;
    if (!this.arms) {
      this.arms = new THREE.InstancedMesh(arm(), makeLit({ rim: 0.2 }), HANDS.bays * 2);
      this.arms.name = 'hands of the coach';
      this.arms.frustumCulled = false;
      this.box = new THREE.Mesh(box(), makeLit({}));
      this.box.name = 'cartridges';
      const c = new THREE.Color();
      for (let i = 0; i < HANDS.bays * 2; i++) this.arms.setColorAt(i, c.setHSL(0.07, 0.12 + 0.1 * (i % 3), 0.62 + 0.07 * ((i * 5) % 6)));
      v.node.add(this.arms, this.box);
    }
    const here = v.node.worldToLocal(_p.copy(g.player.pos));
    const onRoof = calm && g.train.riding === v && here.y > 2.6;
    const z0 = here.z;
    let any = false;
    for (let i = 0; i < HANDS.bays * 2; i++) {
      const side = i < HANDS.bays ? 1 : -1;
      const z = ((i % HANDS.bays) - (HANDS.bays - 1) / 2) * HANDS.bay;
      const gift = i === HANDS.gift && !this.given;
      const want = gift ? (calm ? 1 : 0) : onRoof ? reachOf(z - z0) : 0;
      this.up[i]! += (want - this.up[i]!) * Math.min(1, dt * 4.5);
      const u = this.up[i]!;
      if (u > 0.02) any = true;
      const sway = Math.sin(this.t * 2.1 + i * 1.9);
      // out over the sill, up past the eave, and in over the edge of the roof
      _p.set(side * (1.62 - 0.1 * u), 2.75 + 0.98 * u + 0.03 * sway * u, z + 0.05 * sway);
      _q.setFromEuler(_e.set(0.09 * sway + (gift ? 0 : THREE.MathUtils.clamp((z0 - z) * 0.16, -0.35, 0.35)) * u, side * 1.3, side * (0.1 + 0.2 * u)));
      this.arms.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(u > 0.02 ? 1 : 0)));
      if (i !== HANDS.gift) continue;
      this.box!.visible = gift && u > 0.02;
      this.box!.position.set(_p.x - side * 0.17, _p.y + 0.63, _p.z);
      this.box!.rotation.y = Math.PI / 2 + 0.1 * sway;
      v.node.localToWorld(_p.copy(this.box!.position));
      this.spot.x = _p.x;
      this.spot.y = _p.y;
      this.spot.z = _p.z;
    }
    this.arms.instanceMatrix.needsUpdate = true;
    this.arms.visible = any;
  }

  end(): void {
    this.on = false;
    for (const m of [this.arms, this.box]) {
      m?.removeFromParent();
      m?.geometry.dispose();
      (m?.material as THREE.Material | undefined)?.dispose();
    }
    this.arms = this.box = null;
    this.up.fill(0);
  }
}
