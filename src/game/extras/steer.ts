// The stampede's cattle: the ranch's own longhorn (chars/creaturesHerd.ts) as one plain shape, in the
// material every happening's prop is drawn with, and its four legs, its neck and its tail swung here. (They were eight boxes on
// sticks beside a pen of real ones. A skin with bones of its own would be a program of its own, compiled
// as the bell rings: this is a few hundred numbers written, and only while they are out.)
import * as THREE from 'three';
import { MeshBuilder, type Col } from '../../chars/build';
import { steer, type Stock } from '../../chars/creaturesHerd';

const HIP = 0.88;
const KNEE = 0.56;
/** Where in the stride each leg is (left fore, left hind, right fore, right hind): the fores nearly together, the hinds after. */
const BEAT = [0, 2.7, 0.7, 3.4];
/** What the neck and the tail turn about: height, and fore and aft. */
const NECK = [0.98, 0.5] as const;
const TAIL = [1.18, -0.63] as const;
const BRASS: Col = [2.4, 1.7, 0.6];

export class Steer {
  readonly geometry: THREE.BufferGeometry;
  /** The vertices of each leg, first and past the last. */
  readonly legs: [number, number][] = [];
  private readonly rest: Float32Array;
  private readonly feet: number[] = [];
  /** The points of the neck and head, and of the tail: which, and how much each goes with it (0..1). */
  private readonly neck: [number, number][] = [];
  private readonly tail: [number, number][] = [];

  /** The lead is dark, wears a brass bell, and has one horn: his left is the side to ride on (story/script.ts, 23.10). */
  constructor(lead: boolean, hide = 0xa65b34, pattern: Stock['pattern'] = 0) {
    const m = new MeshBuilder();
    steer(m, { x: 0, y: 0, z: 0, yaw: 0, scale: 1, pose: 'stand', old: false, hide: lead ? 0x743823 : hide, pattern: lead ? 3 : pattern }, 0, false, { legs: this.legs, hornless: lead ? 1 : undefined });
    if (lead) m.blob(0, 0.72, 1.02, 0.1, 0.12, 0.1, 6, 3, BRASS, 0.9);
    this.geometry = m.geometry();
    const p = this.geometry.attributes.position as THREE.BufferAttribute;
    p.setUsage(THREE.DynamicDrawUsage);
    this.rest = Float32Array.from(p.array);
    // (the middle of each foot, fore and aft: what its leg swings over)
    for (const [a, b] of this.legs) {
      let z = 0;
      let n = 0;
      for (let i = a; i < b; i++) {
        if (this.rest[i * 3 + 1]! > 0.4) continue;
        z += this.rest[i * 3 + 2]!;
        n++;
      }
      this.feet.push(z / Math.max(1, n));
    }
    // (the tail is what is made after the last leg, but for the lead's bell)
    const last = this.legs[this.legs.length - 1]![1];
    for (let i = 0; i < p.count; i++) {
      if (this.legs.some(([a, b]) => i >= a && i < b)) continue;
      const y = this.rest[i * 3 + 1]!;
      const z = this.rest[i * 3 + 2]!;
      if (i >= last && z < 0) this.tail.push([i, Math.min(1, Math.hypot(y - TAIL[0], z - TAIL[1]) / 0.3)]);
      else if (z > 0.62) this.neck.push([i, Math.min(1, (z - 0.62) / 0.36)]);
    }
  }

  /** The legs at `phase` of the stride, radians; `reach` is how far they swing, radians (0 stands). The head goes low and nods with them, and the tail is up. */
  stride(phase: number, reach: number): void {
    const p = this.geometry.attributes.position as THREE.BufferAttribute;
    const out = p.array as Float32Array;
    const rest = this.rest;
    for (let k = 0; k < this.legs.length; k++) {
      const a = this.legs[k]![0];
      const b = this.legs[k]![1];
      const at = phase + BEAT[k]!;
      // (forward is +z: a leg swung forward by `s` has its foot at z + sin s)
      const swing = Math.sin(at) * reach;
      // (folded back while it comes forward, straight while it bears)
      const fold = Math.max(0, Math.cos(at)) * reach * 1.5;
      const z0 = this.feet[k]!;
      for (let i = a; i < b; i++) {
        const ry = rest[i * 3 + 1]!;
        let y = ry;
        let z = rest[i * 3 + 2]!;
        const f = fold * Math.min(1, Math.max(0, (KNEE + 0.03 - ry) / 0.12));
        if (f > 0) {
          const dy = y - KNEE;
          const dz = z - z0;
          y = KNEE + dy * Math.cos(f) + dz * Math.sin(f);
          z = z0 + dz * Math.cos(f) + dy * Math.sin(f);
        }
        const s = swing * Math.min(1, Math.max(0, (HIP + 0.1 - ry) / 0.32));
        const dy = y - HIP;
        const dz = z - z0;
        out[i * 3 + 1] = HIP + dy * Math.cos(s) + dz * Math.sin(s);
        out[i * 3 + 2] = z0 + dz * Math.cos(s) - dy * Math.sin(s);
      }
    }
    const run = Math.min(1, reach / 0.62);
    this.turn(out, this.neck, NECK, run * (0.16 + 0.17 * Math.sin(phase + 0.9)));
    this.turn(out, this.tail, TAIL, run * (0.95 + 0.22 * Math.sin(phase * 2 + 0.4)));
    p.needsUpdate = true;
  }

  /** What hangs forward goes down by `by` radians about `at`, and what hangs down goes back. */
  private turn(out: Float32Array, points: readonly [number, number][], at: readonly [number, number], by: number): void {
    for (const [i, w] of points) {
      const dy = this.rest[i * 3 + 1]! - at[0];
      const dz = this.rest[i * 3 + 2]! - at[1];
      const c = Math.cos(by * w);
      const s = Math.sin(by * w);
      out[i * 3 + 1] = at[0] + dy * c - dz * s;
      out[i * 3 + 2] = at[1] + dz * c + dy * s;
    }
  }
}
