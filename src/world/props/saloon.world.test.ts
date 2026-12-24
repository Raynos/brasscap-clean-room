import './prints';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Dresser } from '../dress';
import { BAKE_DIR, hasBake } from '../heightfield.node';
import { stubDocument } from '../headless.node';
import { Solids } from '../placement';
import { Terrain } from '../terrain';
import { placeWorld } from '../world';
import { loadPacksFromDisk } from './packs.node';

// The same lenses as the phone close-ups. Starting at the piano with an
// empty buffer hid both failures. Approach it through the furnished room.
const path = [
  [228, 257, 28, 228, 250, 100, 55],
  [221, 254, 87, 242, 255, 74, 55],
  [232, 252.5, 75, 245, 252.3, 75, 62],
  [239.4, 252.56, 75.2, 249, 252.3, 75.5, 67],
  [244.6, 252.5, 73.6, 245, 252.35, 79.55, 67],
  [246.18, 252.51, 73.5, 247.24, 251.8, 73.86, 58],
  [248.68, 252.4, 72.3, 251.3, 251.82, 72.25, 60],
] as const;

it.skipIf(!hasBake())('keeps every close piece whole on ten returns from the street to the saloon', () => {
  stubDocument();
  loadPacksFromDisk();
  const read = (name: string) => readFileSync(join(BAKE_DIR, name));
  const ground = Terrain.fromFields({
    manifest: JSON.parse(read('manifest.json').toString()),
    heights: new Float32Array(Uint8Array.from(read('height.bin')).buffer),
    sky: Uint8Array.from(read('probe.bin')),
  });
  const d = new Dresser(new Solids(), ground);
  placeWorld(d, () => {});
  const field = d.packs;
  const mesh = field.build().children.find(o => o.name === 'packs') as THREE.Mesh;
  const cam = new THREE.PerspectiveCamera(55, 402 / 874);
  const close = new Set<string>();
  for (let lap = 0; lap < 10; lap++) {
    for (const [x, y, z, tx, ty, tz, fov] of [...path, ...path.slice(0, -1).reverse()]) {
      cam.position.set(x, y, z);
      cam.lookAt(tx, ty, tz);
      cam.fov = fov;
      mesh.onBeforeRender(null!, null!, cam, mesh.geometry, mesh.material as THREE.Material, null!);
      for (let frame = 0; frame < 12; frame++) {
        field.update(cam.position);
        const live = field.placed.filter(p => p.lod >= 0).sort((a, b) => a.at - b.at);
        for (let i = 1; i < live.length; i++) {
          const a = live[i - 1]!, b = live[i]!;
          if (a.at + a.n > b.at) throw Error(`${a.name} shares corners with ${b.name}`);
        }
      }
      const near = field.placed.filter(p => p.c.distanceTo(cam.position) < 5);
      for (const p of near) close.add(p.name);
      expect(near.filter(p => p.lod !== 0).map(p => p.name), `lap ${lap}, x=${x}`).toEqual([]);
      expect(field.stat.tris).toBeLessThanOrEqual(46000);
      expect(field.stat.squeeze, `lap ${lap}, x=${x}`).toBeGreaterThanOrEqual(0.6);
    }
  }
  expect(close.has('bean_plate') && close.has('shot_piano')).toBe(true);
});
