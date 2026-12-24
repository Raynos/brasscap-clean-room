import '../props/prints';
import { beforeAll, expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import type { MeshBuilder } from '../../chars/build';
import { Dresser } from '../dress';
import { shapeOf } from '../props/packs';
import { loadPacksFromDisk } from '../props/packs.node';
import { nearestTrackS, trackFrame } from '../rail';
import { buildHalt, buildLongDrop, LONG_DROP } from './canyon';
import { PLATFORM } from './halt';

const f = trackFrame(nearestTrackS(264, 206));
const at = (x: number, z: number, h = 1.61) =>
  new Vector3(f.x + f.tz * x + f.tx * z, f.y + PLATFORM.floor + h, f.z - f.tx * x + f.tz * z);
const d = new Dresser({ addBox() {}, addCylinder() {}, addHull() {}, addTrimesh() {} },
  { heightAt: (_x, z) => z < 175 ? 250 : f.y - 0.45 });
const meshes: Mesh[] = [];
const ray = new Raycaster();

beforeAll(() => {
  loadPacksFromDisk();
  const cells = new Set<MeshBuilder>();
  const original = d.at.bind(d);
  d.at = (...args) => {
    const m = original(...args);
    cells.add(m);
    return m;
  };
  buildHalt(d, []);
  const oldTop = LONG_DROP.top;
  try {
    buildLongDrop(d, []);
  } finally {
    LONG_DROP.top = oldTop;
  }
  const mat = new MeshBasicMaterial({ side: DoubleSide });
  for (const cell of cells) if (cell.idx.length) meshes.push(new Mesh(cell.geometry(), mat));
  for (const p of d.packs.placed) {
    const piece = new Mesh(shapeOf(p.name, 0)!, mat);
    piece.matrixWorld.copy(p.m);
    meshes.push(piece);
  }
});

function clear(a: Vector3, b: Vector3) {
  ray.set(a, b.clone().sub(a).normalize());
  ray.far = a.distanceTo(b) - 0.002;
  return !ray.intersectObjects(meshes, false).length;
}

it('shows both ends of each sign from the walk, backed with wood', () => {
  for (const [text, from] of [['LIFT', at(-3.05, 4.15)], ['THE LONG DROP', at(-4.18, -1.05)]] as const) {
    const face = d.packs.prints.faces.find(b => b.text === text)!;
    expect(face.out.dot(from.clone().sub(face.at))).toBeGreaterThan(0);
    for (const x of [-0.42, 0, 0.42]) {
      const p = face.at.clone().addScaledVector(face.across, face.w * x);
      expect(clear(from, p), text).toBe(true);
      expect(clear(p, p.clone().addScaledVector(face.out, -0.1)), text).toBe(false);
    }
  }
});

it('leaves a player width past the bench to the opening in the back rail', () => {
  // The real radius is 0.30 m. Check the centre and both shoulders along
  // the signed route, including things with no collision of their own.
  const path = [[-4.15, 2.45], [-4.15, -6.45], [-5.8, -7.66], [-13.65, -7.66],
    [-15.09, -7.19], [-15.09, -6.45], [-15.95, -6.02]];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], [u, v] = path[i];
    const length = Math.hypot(u - x, v - z);
    for (const r of [-0.3, 0, 0.3]) for (const h of [0.43, 0.93, 1.6, 1.85]) {
      const dx = r * (z - v) / length, dz = r * (u - x) / length;
      expect(clear(at(x + dx, z + dz, h), at(u + dx, v + dz, h)), `leg ${i}, offset ${r}, height ${h}`).toBe(true);
    }
  }
});

it('keeps the landing posts clear of the first and last letters on both faces', () => {
  const signs = d.packs.prints.faces.filter(b => b.text === 'THE LONG DROP' &&
    Math.hypot(b.at.x - LONG_DROP.x, b.at.z - LONG_DROP.z) < 4);
  expect(signs).toHaveLength(2);
  for (const sign of signs) for (const dx of [-1.2, 1.2]) {
    const p = sign.at.clone().addScaledVector(sign.across, dx);
    expect(clear(p.clone().addScaledVector(sign.out, 0.3), p)).toBe(true);
  }
});
