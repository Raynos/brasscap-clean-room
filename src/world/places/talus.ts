// A sloping bed of gravel, from the fracture in the cliff to the level wash.
// Each cross-section runs down the fall line. Both the collision skin and the
// resting angles of the loose stones come from the same triangles as the dirt.
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Vector3, type Material } from 'three';
import { castsStatic } from '../../render/shadows';
import { Rng } from '../../core/noise';
import { mixCol, shade, type Col } from '../../chars/build';
import { bedColour, rock } from '../props/nature';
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
    if (!d.packs.ready || !levelOf(name, 2)) return;
    const { p, normal, across } = seat(u, v);
    const chip = name === 'fall_chips';
    const axis = across.clone().cross(normal);
    const xf = new Matrix4().makeBasis(across, normal, axis).multiply(new Matrix4().makeRotationY(yaw));
    if (!chip) xf.multiply(new Matrix4().makeRotationX(-0.62));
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

type Fracture = [x: number, z: number, toeX: number, toeZ: number, strike: number, radius: number, style: 'block' | 'boulder' | 'slab', dustDepth?: number];

/** A fracture in an existing slope. The big blocks follow the bedding plane
 * with a little pitch; the smaller stones have rolled and turned in the wash. */
export function rubble(d: Dresser, seed: number, runs: Fracture[]): void {
  const rng = new Rng(seed);
  const h = (x: number, z: number) => d.ground.heightAt(x, z);
  for (const [x, z, tx, tz, strike, size, style, dustDepth = 0] of runs) {
    const dx = tx - x, dz = tz - z;
    const w = Math.hypot(dx, dz);
    const col = mixCol(bedColour(h(x, z) + rng.range(3, 18)), 0xb07d5c, 0.41);
    const stone = (px: number, pz: number, r: number, shape: Fracture[6], main = false): void => {
      // The height map rounds a steep corner across a whole two-metre
      // cell. Seat gravel on the lower of the two possible diagonals.
      const y = main ? h(px, pz) : gravelHeight(h, px, pz);
      if (y > h(tx, tz) + (main ? 4.5 : 1.14)) return;
      const high = r * (shape === 'slab' ? 0.52 : rng.range(0.64, 0.94));
      const dust = mixCol(col, 0xc08e62, main ? 0.06 : rng.range(0.29, 0.61));
      const tone = shade(dust, rng.range(0.86, 1.15));
      const colour: Col = [tone[0] * 0.72, tone[1] * 0.59, tone[2] * 0.68];
      const depth = r * rng.range(0.58, 0.87);
      // World's block has its own random turn. Leave it on the gravel,
      // but align a large broken face with the seam it came from.
      const piece = rng.int(1, 999999);
      const yaw = main && shape !== 'boulder' ? strike - new Rng(piece).range(0, 6.3) : rng.range(-3, 3);
      d.place(px, pz, 0, m => {
        const start = m.pos.length;
        m.rotate(0, strike, 0).rotate(main ? rng.range(0.12, 0.37) : rng.range(-0.36, 0.36), yaw - strike, rng.range(-0.38, 0.38));
        rock(m, new Rng(piece), r, high, depth, colour, { style: shape, cheap: r < 0.24, sink: 0.55 });
        // Pin the buried corners below the downhill side as well. These
        // same points form the collision hull, including the broken corner.
        for (let i = start; i < m.pos.length; i += 3) {
          if (m.pos[i + 1]! < y - high * 0.1) {
            m.pos[i + 1] = Math.min(m.pos[i + 1]!, h(m.pos[i]!, m.pos[i + 2]!) - 0.16 * r);
          }
        }
        if (main || r > 0.54) {
          const centre = new Vector3(px, y, pz);
          const hull = m.pos.slice(start).map((v, i) => v - centre.getComponent(i % 3));
          d.physics.addHull(centre, new Float32Array(hull));
        }
      }, y - high * (main ? 0.21 : 0.09) - (main ? 0 : dustDepth));
    };
    stone(x, z, size, style, true);
    d.far(75, () => {
      for (let i = 0; i < 40; i++) {
        const t = i < 8 ? rng.range(0.28, 0.64) : rng.range(0.41, 1.24);
        const spread = rng.range(-1, 1) * size * (0.84 + t * 0.7);
        const r = i < 8 ? rng.range(0.27, 0.56) : rng.range(0.11, 0.31);
        stone(x + dx * t - dz * spread / w, z + dz * t + dx * spread / w,
          r * (1.12 - 0.26 * t), rng.chance(0.26) ? 'block' : 'boulder');
      }
    });
  }
}

function gravelHeight(h: (x: number, z: number) => number, x: number, z: number): number {
  const a = 2 * Math.floor(x / 2), b = 2 * Math.floor(z / 2);
  const u = (x - a) / 2, v = (z - b) / 2;
  const aa = h(a, b), ab = h(a, b + 2), ba = h(a + 2, b), bb = h(a + 2, b + 2);
  const twist = aa - ab - ba + bb;
  return aa + u * (ba - aa) + v * (ab - aa) + twist * (twist > 0 ? Math.max(0, u + v - 1) : Math.min(u, v));
}
