import * as THREE from 'three';
import { atmo } from '../render/atmosphere';
import { lights } from '../render/lit';
import { SHAFTS } from '../world/mines';
import { OCULUS } from '../world/mission';
import type { Facets } from './vfx';

const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const amber: [number, number, number] = [1.8, 0.49, 0.072];
const mote: [number, number, number] = [3.6, 1.95, 0.62];
const sand: [number, number, number] = [0.42, 0.2, 0.095];
const shafts = SHAFTS.filter(s => s.open).map(s => new THREE.Vector3(s.x, s.stops[s.stops.length - 1], s.z));
shafts.push(new THREE.Vector3(OCULUS.x, OCULUS.y0, OCULUS.z));
const wrap = (v: number) => v - Math.floor(v + 0.5);

/** Local detail only. World supplies the fog, light shafts and light pools. */
export function airCuts(f: Facets, eye: THREE.Vector3, forward: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3): void {
  const time = atmo.uTime.value;
  const dust = atmo.uDust.value;
  if (dust > 0.18) {
    // Advect a tile of grit through the air. Wrap at the edges of a
    // 12 metre cell round the eye, fading before it crosses the seam.
    for (let i = 0; i < 84; i++) {
      const x = wrap(i * 0.7549 + time * (0.49 + 0.052 * (i % 5)) - eye.x / 12);
      const y = wrap(i * 0.5698 + Math.sin(time + i) * 0.02 - eye.y / 12);
      const z = wrap(i * 0.3837 + time * 0.04 - eye.z / 12);
      p.set(x, y, z).multiplyScalar(12);
      const d = p.dot(forward);
      if (d < 1.1 || Math.abs(p.dot(right)) > d || Math.abs(p.dot(up)) > d) continue;
      const fade = Math.min(1, 10 * (0.5 - Math.max(Math.abs(x), Math.abs(y), Math.abs(z))));
      p.add(eye);
      a.copy(p).addScaledVector(up, 0.012);
      b.copy(p).addScaledVector(up, -0.012);
      c.copy(p);
      c.x -= 0.09 + 0.044 * (i % 4);
      c.y -= 0.014;
      f.tri(a, b, c, sand, dust * fade * 0.81, dust * fade * 0.81, 0);
    }
  }
  for (const top of shafts) {
    if (eye.distanceToSquared(top) > 24 * 24) continue;
    for (let j = 0; j < 36; j++) {
      const t = (j * 0.618 + time / 2.4) % 1;
      const h = 6 * (0.5 + wrap(j * 0.4142));
      p.set(top.x + Math.sin(j * 5 + t) * 0.74 + 0.27 * h, top.y - h + 0.27 * t, top.z + Math.cos(j * 3.7 + t) * 0.72);
      if (a.subVectors(p, eye).dot(forward) < 0.84) continue;
      const size = 0.012 + (j % 3) * 0.008;
      a.copy(p).addScaledVector(right, size * 0.55);
      b.copy(p).addScaledVector(right, -size * 0.55);
      c.copy(p).addScaledVector(up, size * 1.8).addScaledVector(right, -size);
      f.tri(a, b, c, mote, -Math.sin(t * Math.PI));
    }
  }
  let count = 0;
  for (const l of lights.lights) {
    const halo = l.haloScale ?? 1;
    if (halo <= 0) continue;
    if (l.ttl !== Infinity || l.flicker < 0.08 || l.flicker > 0.24 || l.radius > 22 || l.intensity <= 0 || l.color.b > l.color.g) continue;
    p.subVectors(l.pos, eye);
    const d = p.dot(forward);
    if (d < 0.72 || d > 24 || Math.abs(p.dot(right)) > d || Math.abs(p.dot(up)) > d) continue;
    // Match the wick phase of the actual light in base/light.ts.
    const ph = l.pos.x * 3.1 + l.pos.z * 1.7;
    const power = 1 - l.flicker * (0.5 + 0.3 * Math.sin(time * 11 + ph) + 0.2 * Math.sin(time * 23.7 + ph * 2.3));
    const fade = Math.min(1, d - 0.72, (24 - d) / 8, l.intensity);
    p.copy(l.pos).addScaledVector(forward, -0.14 * halo);
    for (let layer = 0; layer < 2; layer++) {
      const radius = (layer ? 0.213 : 0.62) * power * halo;
      const alpha = -(layer ? 1.04 : 0.31) * power * fade;
      a.copy(p).addScaledVector(right, radius);
      for (let j = 1; j <= 8; j++) {
        const angle = Math.PI * j / 4;
        b.copy(p).addScaledVector(right, radius * Math.cos(angle)).addScaledVector(up, radius * Math.sin(angle));
        f.tri(p, a, b, amber, alpha, 0, 0);
        a.copy(b);
      }
    }
    if (++count >= 12) break;
  }
}
