// Loose cases use the same triangle stream as the muzzle flash. The
// ground query is bounded by the rack size and stops once a case settles.
import * as THREE from 'three';
import type { Facets } from './vfx';

const V = THREE.Vector3;
const along = new V(), across = new V(), p0 = new V(), p1 = new V(), p2 = new V(), p3 = new V();
const brass: [number, number, number] = [1.6, 0.83, 0.21];
const glint: [number, number, number] = [3.1, 2.03, 0.82];
const dark: [number, number, number] = [0.46, 0.2, 0.05];
const red: [number, number, number] = [0.84, 0.088, 0.045];

function strip(f: Facets, pos: THREE.Vector3, a: number, start: number, end: number, width: number, color: [number, number, number]) {
  p0.copy(pos).addScaledVector(along, start).addScaledVector(across, -width);
  p1.copy(pos).addScaledVector(along, end).addScaledVector(across, -width);
  p2.copy(pos).addScaledVector(along, end).addScaledVector(across, width);
  p3.copy(pos).addScaledVector(along, start).addScaledVector(across, width);
  f.tri(p0, p1, p2, color, a);
  f.tri(p0, p2, p3, color, a);
}

export class Spent {
  private at = 0;
  /** They fall and lie as ever, but are not drawn (camera.ts `filmed`). */
  unseen = false;
  readonly cases = Array.from({ length: 18 }, () => ({
    pos: new V(), v: new V(), spin: 0, speed: 0, ttl: 0, still: false, shell: false,
  }));

  toss(at: THREE.Vector3, right: THREE.Vector3, shell: boolean) {
    const c = this.cases[this.at++ % this.cases.length];
    c.pos.copy(at);
    c.v.copy(right).multiplyScalar(0.82 + Math.random() * 0.7);
    c.v.y += 1.42 + Math.random() * 0.62;
    c.spin = Math.random() * 6.28;
    c.speed = 17 + Math.random() * 8;
    c.ttl = 2.7;
    c.still = false;
    c.shell = shell;
  }

  draw(dt: number, f: Facets, eye: THREE.Vector3, forward: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3,
    ground: ((x: number, y: number, z: number) => number) | null) {
    for (const c of this.cases) {
      if (c.ttl <= 0 || (c.ttl -= dt) <= 0) continue;
      const { pos, v } = c;
      if (!c.still) {
        const from = pos.y;
        pos.addScaledVector(v, dt);
        pos.y -= 4.9 * dt * dt;
        v.y -= 9.8 * dt;
        c.spin += c.speed * dt;
        if (ground && v.y < 0) {
          const floor = ground(pos.x, from, pos.z) + 0.011;
          if (pos.y <= floor && floor <= from + 0.02) {
            pos.y = floor;
            v.y *= -0.28;
            v.x *= 0.49;
            v.z *= 0.49;
            c.speed *= 0.5;
            c.still = v.y < 0.57;
          }
        }
      }
      if (this.unseen) continue;
      if (along.subVectors(pos, eye).dot(forward) < 0.18) continue;
      const r = c.shell ? 0.033 : 0.024;
      const a = Math.min(1, c.ttl * 3);
      if (c.still) {
        along.set(Math.cos(c.spin), 0, Math.sin(c.spin)).multiplyScalar(r);
        across.set(-along.z, 0, along.x).multiplyScalar(0.34);
      } else {
        along.copy(right).multiplyScalar(r * Math.cos(c.spin)).addScaledVector(up, r * Math.sin(c.spin));
        across.copy(up).multiplyScalar(0.34 * r * Math.cos(c.spin)).addScaledVector(right, -0.34 * r * Math.sin(c.spin));
      }
      strip(f, pos, a, -1, -0.79, 1.22, glint);
      strip(f, pos, a, -0.79, -0.56, 1, brass);
      strip(f, pos, a, -0.56, 0.9, 1, c.shell ? red : brass);
      strip(f, pos, a, 0.9, 1, 0.95, dark);
    }
  }
}
