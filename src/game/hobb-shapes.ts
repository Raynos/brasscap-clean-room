// What stands on Ma Hobb's wharf, and what is left of it.
import type * as THREE from 'three';
import { MeshBuilder } from '../chars/build';

export function kegShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.cyl(0, 0, 0.2, 0, 0.25, 0.29, 12, 0x7a4a2a, 0.2);
  m.cyl(0, 0.2, 0.52, 0, 0.29, 0.29, 12, 0x8a5631, 0.2);
  m.cyl(0, 0.52, 0.72, 0, 0.29, 0.25, 12, 0x7a4a2a, 0.2);
  for (const y of [0.05, 0.2, 0.52, 0.67]) m.cyl(0, y - 0.025, y + 0.025, 0, y < 0.1 || y > 0.6 ? 0.27 : 0.3, y < 0.1 || y > 0.6 ? 0.27 : 0.3, 12, 0x2a2624, 0.5);
  // (her mark on it, red, so that nobody takes it for a barrel of nails)
  m.box(0, 0.36, 0.285, 0.26, 0.2, 0.04, 0xa8281c, 0.1);
  m.box(0, 0.36, -0.285, 0.26, 0.2, 0.04, 0xa8281c, 0.1);
  m.cyl(0, 0.7, 0.72, 0, 0.24, 0.24, 12, 0x5a3a24, 0.1);
  m.rod([0, 0.7, 0], [0.05, 0.84, 0.03], 0.016, 0.014, 5, 0xd8c8a0, 0);
  return m.geometry();
}

/** What is left of a strip: a black hole with the burnt ends of planks across it. */
export function ruinShape(r: { x0: number; x1: number; z0: number; z1: number }): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const [w, d] = [r.x1 - r.x0, r.z1 - r.z0];
  m.box(0, 0.012, 0, w - 0.1, 0.024, d - 0.1, 0x070404, 0);
  const h = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const n = Math.round(d / 0.42);
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + (i + 0.5) * (d / n);
    // (the planks run across the deck: stubs from both sides, some still whole, all of them charcoal)
    const left = w * (0.12 + 0.34 * h(i));
    const right = w * (0.08 + 0.3 * h(i + 50));
    for (const [x, len, s] of [[-w / 2 + left / 2, left, 1], [w / 2 - right / 2, right, -1]] as const) {
      m.push().translate(x, 0.05, z).rotate(0.12 * (h(i + 9) - 0.5), 0.1 * (h(i + 20) - 0.5), -s * 0.1 * h(i + 33));
      m.box(0, 0, 0, len, 0.07, (d / n) * 0.72, h(i + 70) > 0.6 ? 0x3a241c : 0x1c1412, 0.05);
      m.pop();
    }
  }
  return m.geometry();
}

/** A board, 1 m long, lying: one end of it burnt. */
export function boardShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.box(0.14, 0, 0, 0.72, 0.05, 0.2, 0x8a5631, 0.1);
  m.box(-0.36, 0, 0.01, 0.28, 0.045, 0.17, 0x1c1412, 0.05);
  return m.geometry();
}

/** Hers: small, brown and round, with a red band. */
export function hatShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.cyl(0, 0, 0.022, 0, 0.215, 0.2, 14, 0x3a2118, 0.1);
  m.cyl(0, 0.02, 0.06, 0, 0.135, 0.135, 14, 0xa8281c, 0.1);
  m.cyl(0, 0.06, 0.13, 0, 0.133, 0.115, 14, 0x4a2a1c, 0.1);
  m.cyl(0, 0.13, 0.16, 0, 0.115, 0.05, 14, 0x4a2a1c, 0.1);
  return m.geometry();
}

/** The rail round the three sides with a drop under them: from, to. The bank side (north, and the north-west corner) is open. */
export const RAILS = [
  { x0: 78.05, z0: 333.6, x1: 78.05, z1: 341.95 }, { x0: 78.05, z0: 341.95, x1: 95.95, z1: 341.95 },
  { x0: 95.95, z0: 341.95, x1: 95.95, z1: 328.05 }, { x0: 95.95, z0: 328.05, x1: 91.2, z1: 328.05 },
] as const;

/** Posts and two ropes, hanging a little between them. */
export function railShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (const r of RAILS) {
    const long = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    const n = Math.max(2, Math.round(long / 2.2));
    const at = (u: number) => [r.x0 + (r.x1 - r.x0) * u, r.z0 + (r.z1 - r.z0) * u] as const;
    for (let i = 0; i <= n; i++) {
      const [x, z] = at(i / n);
      m.cyl(x, 0, 1.08, z, 0.075, 0.06, 6, 0x5a3a24, 0);
      if (i === n) continue;
      const [a, b] = [at((i + 0.5) / n), at((i + 1) / n)];
      for (const y of [0.55, 0.98]) {
        m.rod([x, y, z], [a[0], y - 0.07, a[1]], 0.022, 0.022, 5, 0xb89a68, 0);
        m.rod([a[0], y - 0.07, a[1]], [b[0], y, b[1]], 0.022, 0.022, 5, 0xb89a68, 0);
      }
    }
  }
  return m.geometry();
}
