import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import type { Game } from '../../game/game';
import type { Vehicle } from '../../game/train';
import { tier } from '../../base/tier';
import { LAYER_SHADOW_MOVE } from '../../render/shadows';
import { disposeTree } from '../../render/dispose';
import { lights } from '../../render/lit';
import { rollingMaterial, type VehicleKind } from './rolling';
import { movingParts } from './rolling-batch';
import { CarExchange, ROAD_CAR } from './railway-exchange';
import { homeSilhouette } from './railway-car';
import { RailwaySiding } from './railway-siding';
import { Suspension } from './rolling-motion';

const _view = new THREE.Frustum();
const _vp = new THREE.Matrix4();
const _car = new THREE.Sphere(new THREE.Vector3(), 16);
/** Whether any of these places has a car in the picture. (The lens is where it was a frame ago: hence a ball wider than a car.) */
export function anyInView(cars: readonly { pos: THREE.Vector3 }[], camera: THREE.Camera): boolean {
  _view.setFromProjectionMatrix(_vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, (camera as THREE.PerspectiveCamera).reversedDepth);
  for (const { pos } of cars) {
    _car.center.copy(pos);
    if (_view.intersectsSphere(_car)) return true;
  }
  return false;
}

/** Scenes that stand their own close-up boiler in the cab (story/sets/cab.ts). */
const CLOSE_CAB: ReadonlySet<string> = new Set(['hand', 'river', 'bess', 'cord']);
const paint = { loco: 0x1b322b, tender: 0x253830, boxcar: 0x883726, coach: 0x28493b, caboose: 0x962c22, flatcar: 0x795336 };
const iron = 0x27252a;
const glass: [number, number, number] = [1.75, 1.04, 0.42];

/** The same silhouettes cast the near moving shadow and cross the far rim. */
export function silhouette(kind: VehicleKind, length: number, index: number) {
  const m = new MeshBuilder();
  const color = index === 5 ? 0x8a6a30 : paint[kind];
  const half = length / 2;
  const mid = kind === 'loco' ? 1.55 : 0;
  m.box(0, 1, mid, 2.7, 0.32, length - 0.35, 0x493126);
  for (const s of [-1, 1]) m.box(0, 0.49, mid + s * (half - 1.9), 1.9, 0.88, 2.42, iron);
  if (kind === 'loco') {
    m.rod([0, 2.26, -0.7], [0, 2.26, 5.2], 1, 0.94, 8, iron);
    m.cyl(0, 3, 4.9, 4.55, 0.2, 0.55, 7, iron);
    m.box(0, 2.47, -1.85, 2.87, 2.45, 2.4, color);
    m.box(0, 3.78, -1.85, 3.22, 0.24, 2.9, iron);
    m.box(0, 3.65, 5.1, 0.6, 0.65, 0.6, glass);
    m.taper(0, 0.18, 5.8, 2.55, 0.9, 1.95, 0.92, 0.3, color);
    for (const z of [1.2, 3]) m.cyl(0, 3, 3.85, z, 0.43, 0.26, 6, 0xc58d43);
  } else if (kind === 'tender') {
    m.box(0, 1.91, 0, 2.8, 1.68, 5.9, color);
    m.box(0, 2.68, 0, 2.95, 0.1, 6, 0xc69145);
  } else if (kind === 'flatcar') {
    for (const z of [-2.7, 0, 2.5]) m.box(0, 1.68, z, z ? 2.1 : 1.3, z ? 1.09 : 0.85, 1.7, z ? 0xb88d5a : color);
  } else {
    const coach = kind === 'coach';
    const caboose = kind === 'caboose';
    const len = length - (coach ? 2.6 : caboose ? 2.4 : 0.7);
    const roof = coach || caboose ? 3.4 : 3.77;
    m.box(0, (1.1 + roof) / 2, 0, 2.85, roof - 1.1, len, color);
    m.box(0, roof, 0, 3.1, 0.23, length - 0.6, iron);
    if (coach) m.box(0, 3.77, 0, 1.72, 0.48, len, iron);
    if (caboose) {
      m.box(0, 3.86, 0.2, 1.9, 0.84, 1.9, color);
      m.box(0, 4.34, 0.2, 2.18, 0.13, 2.18, iron);
      m.box(0, 3.91, 0.2, 1.97, 0.42, 1.94, [4.1, 2.1, 0.67]);
      for (const s of [-1, 1]) m.box(s * 1.46, 2.71, -3.17, 0.29, 0.33, 0.31, [8, 0.51, 0.22]);
    }
    if (coach || caboose) {
      const n = coach ? 8 : 2;
      for (let i = 0; i < n; i++) m.box(0, 2.53, len * ((i + 0.5) / n - 0.5), 2.89, 0.86, 0.84, glass);
    } else m.box(0, 2.36, 0, 3, 2.35, 2.18, 0x592e22);
  }
  return m;
}

export class RollingView {
  readonly siding: RailwaySiding;
  private readonly suspension: Suspension;
  private readonly exchange: CarExchange;
  private distant: ReturnType<typeof movingParts>;
  private readonly coach;
  private readonly lamps;
  private lastState = '';
  private far = false;
  /** How many of the coach's lamps are out, from the front one back: something has gone over it. */
  out = 0;
  constructor(private readonly g: Game, private readonly cars: Vehicle[]) {
    this.siding = new RailwaySiding(g);
    this.exchange = new CarExchange(cars[ROAD_CAR], this.siding);
    this.suspension = new Suspension(cars);
    this.coach = cars.find(v => v.model.coach)!;
    // A finite life keeps travelling lights out of the stationary lamp bake.
    this.lamps = this.coach.model.coach!.lamps.map(() => lights.add(new THREE.Vector3(0, -9999, 0), 0xffc488, 4.1,
      { ttl: 60, life: 60, flicker: 0.14, priority: 0.45 }));
    this.distant = this.distanceModel();
  }

  private distanceModel() {
    const stage = this.exchange.stage;
    const model = movingParts(this.cars.map(({ model, node }, i) => ({
      shape: i === ROAD_CAR && stage >= 0
        ? new MeshBuilder().scale(1, 1, model.length / 12.8).merge(homeSilhouette(stage))
        : silhouette(model.kind, model.length, i),
      node,
    })), rollingMaterial());
    model.mesh.name = 'Distant train';
    model.mesh.layers.set(LAYER_SHADOW_MOVE);
    this.g.gfx.scene.add(model.mesh);
    return model;
  }

  update(dt: number) {
    if (this.exchange.update(this.g, this.siding.stage)) {
      disposeTree(this.distant.mesh, []);
      this.distant = this.distanceModel();
    }
    this.siding.update(this.exchange.stage >= 0);
    const eye = this.g.gfx.camera.position;
    let range = Infinity;
    for (const v of this.cars) range = Math.min(range, eye.distanceToSquared(v.pos));
    this.far = range > (this.far ? 64 : 72) ** 2;
    this.suspension.update(this.g, dt, this.far);
    for (const v of this.cars) v.model.mesh.visible = !this.far;
    if (this.far) this.distant.mesh.layers.enable(0);
    else this.distant.mesh.layers.disable(0);
    // (far off it throws no shadow a phone draws, so out of the picture nothing asks for it)
    const seen = !tier.trainRests || !this.far || anyInView(this.cars, this.g.gfx.camera);
    this.distant.mesh.visible = seen;
    if (seen) this.distant.pose();
    const interior = this.coach.model.coach!;
    const g = this.g;
    const state = g.story.opening.on ? 'bound' : g.state.save.quests.mq13 ? 'free' : 'empty';
    if (state !== this.lastState) {
      this.lastState = state;
      interior.setState(state);
    }
    if (!this.far) {
      this.cars[0].model.gear?.();
      const cab = this.cars[0].model.fittings!;
      cab.face.visible = !CLOSE_CAB.has(g.story.director.scene?.id ?? '');
      cab.cuff.rotation.x = Math.sin(g.time * 4.7) * Math.min(0.26, g.train.speed * 0.016);
      cab.pose();
      interior.swing(g.time, g.train.speed);
    }
    const dark = g.story.opening.on || g.world.rail.kindAt(g.train.s - this.coach.off) === 'tunnel';
    for (let i = 0; i < this.lamps.length; i++) {
      const p = this.lamps[i], lamp = interior.lamps[i];
      p.ttl = p.life;
      p.intensity = i < this.out ? 0 : dark ? 0.93 : 0.36;
      if (this.far) p.pos.y = -9999;
      else {
        p.pos.set(0, -0.35, 0).applyMatrix4(lamp.matrix);
        g.train.toWorld(this.coach, p.pos, p.pos);
      }
    }
  }
}
