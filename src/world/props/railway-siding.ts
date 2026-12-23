import * as THREE from 'three';
import type { Game } from '../../game/game';
import type { Dresser } from '../dress';
import { GAUGE, nearestTrackS, trackFrame } from '../rail';
import { buildRailwayCar } from './railway-car';

export function sidingFrame() {
  const halt = nearestTrackS(264, 206);
  const f = trackFrame(halt);
  return { ...f, halt, x: f.x + 5.8 * f.tz + 1.6 * f.tx, z: f.z - 5.8 * f.tx + 1.6 * f.tz };
}

/** A short spur off the far rail, carried by timbers across the wash. */
export function laySiding(d: Dresser) {
  const f = sidingFrame(), join = trackFrame(f.halt + 29);
  const end = new THREE.Vector2((join.x - f.x) * f.tz - (join.z - f.z) * f.tx,
    (join.x - f.x) * f.tx + (join.z - f.z) * f.tz);
  const curve = new THREE.CubicBezierCurve(new THREE.Vector2(0, 9), new THREE.Vector2(0, 17),
    end.clone().sub(new THREE.Vector2(Math.sin(join.yaw - f.yaw), Math.cos(join.yaw - f.yaw)).multiplyScalar(9)), end);
  d.place(f.x, f.z, f.yaw, m => {
    const wood = 0x513729;
    const bed = (length: number) => {
      for (const s of [-1, 1]) {
        m.box(s * GAUGE / 2, -0.076, 0, 0.094, 0.14, length + 0.015, 0x645757, 0.45);
        m.box(s * GAUGE / 2, -0.338, 0, 0.32, 0.19, length + 0.033, wood);
      }
      const n = Math.round(length / 0.6);
      for (let i = 0; i < n; i++) m.box(0, -0.198, length * ((i + 0.5) / n - 0.5), 2.34, 0.11, 0.214, wood);
    };
    m.push().translate(0, 0, -1.2);
    bed(20.4);
    m.pop();
    for (const z of [-6, -3, 0, 3, 6]) {
      for (const s of [-1, 1]) m.box(s * 0.78, -1.54, z, 0.24, 2.3, 0.24, wood);
      m.box(0, -0.526, z, 2.21, 0.22, 0.25, wood);
    }
    const points = curve.getSpacedPoints(10);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      m.push().translate((a.x + b.x) / 2, 0, (a.y + b.y) / 2).rotate(0, Math.atan2(b.x - a.x, b.y - a.y), 0);
      bed(a.distanceTo(b));
      m.pop();
    }
  }, f.y);
}

export class RailwaySiding {
  readonly frame = sidingFrame();
  car?: ReturnType<typeof buildRailwayCar>;
  constructor(private readonly g: Game) {}

  update() {
    const g = this.g, f = this.frame;
    const stage = g.state.getFlag('rail:car');
    if (typeof stage !== 'number' || stage < 0 || stage > 4 || !Number.isInteger(stage)) {
      if (this.car) this.car.mesh.visible = false;
      return;
    }
    if (!this.car) {
      this.car = buildRailwayCar(stage);
      this.car.mesh.position.set(f.x, f.y, f.z);
      this.car.mesh.rotation.y = f.yaw;
      g.gfx.scene.add(this.car.mesh);
    }
    this.car.setStage(stage);
    const d = g.gfx.camera.position.distanceToSquared(this.car.mesh.position);
    this.car.mesh.visible = d < 400 ** 2;
    this.car.setFar(d > (this.car.far.visible ? 64 : 72) ** 2);
  }
}
