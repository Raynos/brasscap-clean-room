// The ball round a shape, which three works out when it is first drawn, point by point through two objects each: 45 ms for a stretch of the
// town on a desk, 180 on a phone, in one frame. The same sum straight over the numbers takes a tenth of it.
import * as THREE from 'three';

const own = THREE.BufferGeometry.prototype.computeBoundingSphere;

function quick(this: THREE.BufferGeometry): void {
  const p = this.attributes.position as (THREE.BufferAttribute & { isInterleavedBufferAttribute?: boolean }) | undefined;
  const a = p?.array;
  if (!p || p.isInterleavedBufferAttribute || !(a instanceof Float32Array) || p.itemSize !== 3 || p.count === 0 || this.morphAttributes.position) return own.call(this);
  const n = p.count * 3;
  let [x0, y0, z0, x1, y1, z1] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i += 3) {
    const x = a[i]!;
    const y = a[i + 1]!;
    const z = a[i + 2]!;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  let far = 0;
  for (let i = 0; i < n; i += 3) {
    const x = cx - a[i]!;
    const y = cy - a[i + 1]!;
    const z = cz - a[i + 2]!;
    const d = x * x + y * y + z * z;
    if (d > far) far = d;
  }
  // (a number missing somewhere: three says so)
  if (!(far < Infinity) || !(cx - cx === 0)) return own.call(this);
  this.boundingSphere ??= new THREE.Sphere();
  this.boundingSphere.center.set(cx, cy, cz);
  this.boundingSphere.radius = Math.sqrt(far);
}

/** From now on. */
export function quickSpheres(): void {
  THREE.BufferGeometry.prototype.computeBoundingSphere = quick;
}
