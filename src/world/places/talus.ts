// A sloping bed of gravel, from the fracture in the cliff to the level wash.
// Each cross-section runs down the fall line. Both the collision skin and the
// resting angles of the loose stones come from the same triangles as the dirt.
import { Matrix4, Vector3 } from 'three';
import { shade } from '../../chars/build';
import { Rng } from '../../core/noise';
import type { Dresser } from '../dress';
import { levelOf, shapeOf } from '../props/packs';
import type { V3 } from '../props/joinery';

type Section = [rim: V3, foot: V3];
type Seat = { p: Vector3; normal: Vector3; across: Vector3 };

export function bank(d: Dresser, sections: Section[], seed: number) {
  const r = new Rng(seed);
  const rows = 5;
  const n = sections.length;
  const points: Vector3[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (const [rim, foot] of sections) {
      const a = new Vector3(...rim), b = new Vector3(...foot);
      const t = j / rows;
      const p = a.lerp(b, t);
      // A shallow hollow across the middle, easing into the flatter toe.
      p.y -= Math.sin(t * Math.PI) * ((rim[1] - foot[1]) * 0.105 + 0.42 * r.next());
      p.z += Math.sin(t * Math.PI) * 1.15;
      const i = points.push(p) - 1;
      if (i >= n && i % n) faces.push(i - n - 1, i - 1, i - n, i, i - n, i - 1);
    }
  }
  const mid = points[Math.floor(points.length / 2)]!;
  d.place(mid.x, mid.z, 0, m => {
    const first = m.count;
    for (const [i, p] of points.entries()) {
      const base = Math.floor(i / n) < 2 ? 0x542f38 : 0x764039;
      m.vert(p.x - mid.x, p.y - mid.y, p.z - mid.z, shade(base, 0.58 + r.next() * 0.55));
    }
    for (let i = 0; i < faces.length; i += 3) m.tri(first + faces[i]!, first + faces[i + 1]!, first + faces[i + 2]!);
  }, mid.y);
  d.physics.addTrimesh(new Float32Array(points.flatMap(p => p.toArray())), new Uint32Array(faces));

  // u is a fractional section number, v runs from 0 at the rim to 1 in the wash.
  function seat(u: number, v: number): Seat {
    const x = Math.floor(u), z = Math.floor(v * rows);
    let s = u - x, t = v * rows - z;
    const i = x + z * n;
    const flip = s + t > 1;
    if (flip) { s = 1 - s; t = 1 - t; }
    const a = points[flip ? i + n + 1 : i]!;
    const across = points[flip ? i + n : i + 1]!.clone().sub(a);
    const down = points[flip ? i + 1 : i + n]!.clone().sub(a);
    const p = a.clone().addScaledVector(across, s).addScaledVector(down, t);
    const normal = down.cross(across).normalize();
    return { p, normal, across: across.normalize().multiplyScalar(flip ? -1 : 1) };
  }

  function stone(u: number, v: number, yaw: number, size: number, name = 'fall_chips'): void {
    if (!d.packs.ready || !levelOf(name, 2)) return;
    const { p, normal, across } = seat(u, v);
    const chip = name === 'fall_chips';
    const axis = across.clone().cross(normal);
    const xf = new Matrix4().makeBasis(across, normal, axis).multiply(new Matrix4().makeRotationY(yaw));
    if (!chip) xf.multiply(new Matrix4().makeRotationX(-0.62));
    xf.scale(new Vector3(size, chip ? size : size * 0.64, size));
    xf.setPosition(p.addScaledVector(normal, -(chip ? 0.045 : 0.32) * size));
    d.packs.add(name, xf, { bare: true, tint: chip ? 0.21 + 0.45 * r.next() : [0.52, 0.55, 0.86] });
    if (!chip) {
      // A tilted slab's stepped upright boxes would stand out of the slope.
      const g = shapeOf(name, 2)!.applyMatrix4(xf);
      d.physics.addTrimesh(new Float32Array(g.getAttribute('position').array), new Uint32Array(g.index!.array));
      g.dispose();
    }
  }

  // Short streams of chips separated by strips of bare soil.
  for (let i = 0; i < (n - 1) * 2; i++) {
    const u = 0.25 + r.next() * (n - 1.5);
    const start = 0.08 + r.next() * 0.47;
    for (let j = 0; j < 4; j++) {
      const v = start + j * 0.125;
      stone(u + r.next() * 0.35 - 0.175, v, r.next() * 2 - 1, (1.68 - 1.08 * v) * (0.68 + r.next() * 0.48));
    }
  }
  // Flecks smaller than the packed shards. Each sits flush in one of the
  // bank triangles. Let their spacing open out at the foot of the slope.
  d.far(78, () => d.place(mid.x, mid.z, 0, m => {
    for (let i = 0; i < (n - 1) * 45; i++) {
      const v = 0.08 + r.next() ** 1.3 * 0.86;
      const { p, normal, across } = seat(r.next() * (n - 1), v);
      const width = (0.055 + r.next() ** 2 * 0.25) * (1.2 - v * 0.6);
      const down = across.clone().cross(normal);
      const edge = (x: number, z: number, h: number, c: number) => {
        const q = p.clone().sub(mid).addScaledVector(across, width * x).addScaledVector(down, width * z);
        q.addScaledVector(normal, h * width);
        return m.vert(q.x, q.y, q.z, c);
      };
      const a = edge(-1, 0, -0.02, 0x552f30), b = edge(0.35, 0.56, -0.04, 0x38283a);
      const c = edge(0.92, -0.12, -0.02, 0x864030), tip = edge(-0.2, -0.25, 0.36, i % 3 ? 0xbe6941 : 0x743b35);
      m.tri(a, b, tip).tri(b, c, tip);
    }
  }, mid.y));
  return { seat, stone };
}
