// What the Queen's teeth leave on a car: the roof stove in with its boards
// standing up round the holes, and the car thrown about on its springs.
import * as THREE from 'three';
import { retire } from '../render/dispose';
import { MeshBuilder, shade } from '../chars/build';
import { makeLit } from '../render/lit';
import type { Vehicle } from './train';

const MOST = 6;
/** Seconds a jolted car takes to stand still. */
const STILL = 1.1;

/** A roof falls away to its sides, and what is on it lies along it. */
const lie = (x: number): number => 0.035 - 0.19 * Math.max(0, Math.abs(x) - 0.25);

/** A stove-in middle, two rows of holes where the teeth went through, and the boards standing up round them. */
export function dentGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const star = (cx: number, cz: number, r: number, n: number, seed: number, col: number, up: number): void => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = -(i / n) * Math.PI * 2;
      const q = r * (i % 2 ? 1 : 0.55 + 0.25 * Math.abs(Math.sin(i * 3.1 + seed)));
      const x = cx + Math.cos(a) * q;
      pts.push([x, lie(x) + up, cz + Math.sin(a) * q * 1.15]);
    }
    m.poly(pts, col, 0, undefined, true);
  };
  // (in strips each side of the ridge, so that it follows the roof)
  for (const x of [-0.62, -0.3, 0, 0.3, 0.62]) star(x, 0.1 * Math.sin(x * 9), 0.62, 14, x * 7, 0x2a1b14, 0);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = s * (0.72 - Math.abs(i - 2) * 0.06);
      const z = (i - 2) * 0.4;
      const r = i === 3 ? 0.2 : 0.14;
      star(x, z, r, 10, i + s, 0x050304, 0.012);
      // splinters prised up round the hole, leaning out of it
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + i + s;
        const h = 0.12 + 0.13 * Math.abs(Math.sin(i * 3.7 + k * 2.1));
        m.push().translate(x + Math.cos(a) * r, lie(x), z + Math.sin(a) * r).rotate(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
        m.taper(0, h * 0.45, 0, 0.09, h, 0.025, 0.25, 0.6, shade(k ? 0x5e4231 : 0x77706c, 0.7 + 0.3 * Math.abs(Math.sin(k * 2.3 + i))), 0.05);
        m.pop();
      }
    }
  return m.geometry();
}

export class QueenMarks {
  private dents: THREE.Mesh[] = [];
  private next = 0;
  private geo: THREE.BufferGeometry | null = null;
  private mat: THREE.ShaderMaterial | null = null;
  private jolts: { v: Vehicle; t: number; k: number }[] = [];

  /** A bite at `at` (the car's own frame). */
  bite(v: Vehicle, at: THREE.Vector3, turn: number): void {
    this.geo ??= dentGeometry();
    this.mat ??= makeLit({ side: THREE.DoubleSide });
    let d = this.dents[this.next];
    if (!d) {
      d = new THREE.Mesh(this.geo, this.mat);
      d.name = 'queen bite';
      this.dents[this.next] = d;
    }
    this.next = (this.next + 1) % MOST;
    v.model.mesh.add(d);
    d.position.copy(at);
    // (all of it on the roof, not over the edge)
    d.position.x = THREE.MathUtils.clamp(at.x, -0.35, 0.35);
    d.rotation.y = turn;
    this.jolt(v, 1);
  }

  jolt(v: Vehicle, k: number): void {
    const j = this.jolts.find((o) => o.v === v);
    if (j) Object.assign(j, { t: 0, k });
    else this.jolts.push({ v, t: 0, k });
  }

  update(dt: number): void {
    for (let i = this.jolts.length - 1; i >= 0; i--) {
      const j = this.jolts[i]!;
      j.t += dt;
      const m = j.v.model.mesh;
      const left = Math.max(0, 1 - j.t / STILL);
      const k = j.k * left * left;
      m.rotation.z = 0.045 * k * Math.sin(j.t * 31);
      m.position.y = -0.09 * k * Math.abs(Math.cos(j.t * 23));
      if (left <= 0) {
        m.rotation.z = 0;
        m.position.y = 0;
        this.jolts.splice(i, 1);
      }
    }
  }

  /** The dents go with the hunt. */
  clear(): void {
    for (const d of this.dents) if (d) retire(d);
    this.dents.length = 0;
    this.next = 0;
  }
}
