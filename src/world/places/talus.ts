// A sloping bed of gravel, from the fracture in the cliff to the level wash.
// Each cross-section runs down the fall line. Both the collision skin and the
// resting angles of the loose stones come from the same triangles as the dirt.
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Vector3, type Material } from 'three';
import { castsStatic } from '../../render/shadows';
import { Rng } from '../../core/noise';
import type { Apron, Dresser } from '../dress';
import { levelOf, shapeOf } from '../props/packs';
import type { V3 } from '../props/joinery';

type Section = [rim: V3, foot: V3];
type Seat = { p: Vector3; normal: Vector3; across: Vector3 };

/** The drawn half of a bank. Apart from it, because the banks are laid by a worker with no renderer. */
export function apronMesh(a: Apron, material: Material): Mesh {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(a.pos, 3));
  geo.setAttribute('att', new BufferAttribute(a.att, 4, true));
  geo.setAttribute('sn', new BufferAttribute(a.sn, 4, true));
  geo.setIndex(new BufferAttribute(a.index, 1));
  geo.computeBoundingSphere();
  const mesh = new Mesh(geo, material);
  mesh.userData.cost = 'terrain';
  castsStatic(mesh, geo.boundingSphere!);
  return mesh;
}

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
      if (j === rows - 1) {
        p.y = foot[1] + (rim[1] - foot[1]) * 0.044;
        p.z += 0.26;
      }
      if (j === rows) p.z += 1.9;
      const i = points.push(p) - 1;
      if (i >= n && i % n) faces.push(i - n - 1, i - 1, i - n, i, i - n, i - 1);
    }
  }
  // Lay the floor's own sand map across the fan. The windblown surface
  // takes a soft normal, with less open sky up under the scarp. Match the
  // four baked attributes along the toe (ambient, shine, soil type, tone).
  const pos = new Float32Array(points.flatMap(p => p.toArray()));
  const att = new Uint8Array(points.length * 4), sn = new Int8Array(points.length * 4);
  for (let i = 0; i < points.length; i++) {
    const t = Math.floor(i / n) / rows;
    att.set([Math.round(174 + t * 61), 21, 0, 112], i * 4);
    sn.set([0, 127, Math.round((1 - t) * 21), 4], i * 4);
  }
  const index = new Uint32Array(faces);
  d.aprons.push({ pos, att, sn, index });
  d.physics.addTrimesh(pos, index);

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
    lay(d, seat(u, v), r, yaw, size, name, 0.62);
  }

  // Short streams of chips separated by strips of bare soil.
  for (let i = 0; i < n - 1; i++) {
    const u = 0.25 + r.next() * (n - 1.5);
    const start = 0.08 + r.next() * 0.47;
    for (let j = 0; j < 3; j++) {
      const v = start + j * 0.125;
      stone(u + r.next() * 0.35 - 0.175, v, r.next() * 2 - 1, (1.68 - 1.08 * v) * (0.68 + r.next() * 0.48));
    }
  }
  return { seat, stone };
}

/** Where a natural slope already meets the wall, bed the rock in that
 * surface. The cross-fall is measured over the footprint, not a point. */
export function onSlope(d: Dresser, x: number, z: number, r: Rng, yaw: number, size: number, name: string): void {
  const h = (x: number, z: number) => d.ground.heightAt(x, z);
  const w = Math.min(1.1, 0.95 * size);
  const normal = new Vector3(h(x - w, z) - h(x + w, z), 2 * w, h(x, z - w) - h(x, z + w)).normalize();
  // The top map jumps to the mesa above a vertical cliff. Skip that edge.
  if (normal.y < 0.24 || normal.y > 0.999) return;
  const across = new Vector3(normal.z, 0, -normal.x).normalize();
  const p = new Vector3(x, h(x, z), z);
  lay(d, { p, normal, across }, r, yaw, size, name, Math.acos(normal.y) * 0.46);
}

function lay(d: Dresser, bed: Seat, r: Rng, yaw: number, size: number, name: string, tilt: number): void {
  if (!d.packs.ready || !levelOf(name, 2)) return;
  const { p, normal, across } = bed;
  const chip = name === 'fall_chips';
  const axis = across.clone().cross(normal);
  const xf = new Matrix4().makeBasis(across, normal, axis).multiply(new Matrix4().makeRotationY(yaw));
  if (!chip) xf.multiply(new Matrix4().makeRotationX(-tilt));
  xf.scale(new Vector3(size, chip ? size : size * 0.64, size));
  xf.setPosition(p.addScaledVector(normal, -(chip ? 0.105 : 0.32) * size));
  d.packs.add(name, xf, { bare: true, tint: chip ? [0.29 + r.next() * 0.12, 0.32, 0.48] : [0.52, 0.55, 0.86] });
  if (!chip) {
    // A tilted slab's stepped upright boxes would stand out of the slope.
    const g = shapeOf(name, 2)!.applyMatrix4(xf);
    d.physics.addTrimesh(new Float32Array(g.getAttribute('position').array), new Uint32Array(g.index!.array));
    g.dispose();
  }
}
