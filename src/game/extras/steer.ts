// The stampede's cattle: the ranch's own longhorn (chars/creaturesHerd.ts) as one plain shape, in the
// material every happening's prop is drawn with, and its four legs swung here. (They were eight boxes on
// sticks beside a pen of real ones. A skin with bones of its own would be a program of its own, compiled
// as the bell rings: this is a few hundred numbers written, and only while they are out.)
import * as THREE from 'three';
import { MeshBuilder, type Col } from '../../chars/build';
import { steer, type Stock } from '../../chars/creaturesHerd';

const HIP = 0.88;
const KNEE = 0.56;
/** Where in the stride each leg is (left fore, left hind, right fore, right hind): the fores nearly together, the hinds after. */
const BEAT = [0, 2.7, 0.7, 3.4];
const BRASS: Col = [2.4, 1.7, 0.6];

export class Steer {
  readonly geometry: THREE.BufferGeometry;
  /** The vertices of each leg, first and past the last. */
  readonly legs: [number, number][] = [];
  private readonly rest: Float32Array;
  private readonly feet: number[] = [];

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
  }

  /** The legs at `phase` of the stride, radians; `reach` is how far they swing, radians (0 stands). */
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
    p.needsUpdate = true;
  }
}
