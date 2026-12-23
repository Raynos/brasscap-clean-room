import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { LiftLever } from '../../game/rides';
import { splitPack } from '../../../tools/ride-packs';
import type { Dresser } from '../dress';
import { PackField } from './field';
import { detailReady, finishPacks, levelOf, loadPacks, packShapes, PIECES } from './packs';
import { packFile } from './packs.node';
import { later, splitPacks } from './ride-detail';

const files = new Map<string, Uint8Array>();
beforeAll(() => {
  for (const name of splitPacks) {
    const { ride, detail } = splitPack('public', name);
    files.set(name + '.ride.pack', ride);
    files.set(name + '.detail.pack', detail);
  }
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function serve(bad = '') {
  const requests: string[] = [];
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('fetch', async (url: string) => {
    const name = url.split('/').pop()!;
    requests.push(name);
    return new Response(Uint8Array.from(name === bad ? gzipSync('short') : files.get(name) ?? readFileSync('public/packs/' + name)));
  });
  return requests;
}

it('keeps lighter levels byte exact, then restores every corner and index without fetching full packs', async () => {
  const requests = serve();
  await loadPacks('/packs/', true);
  const original = new Map(splitPacks.map(name => [name, gunzipSync(readFileSync(packFile(name)))]));
  expect(requests.some(s => s.endsWith('.detail.pack'))).toBe(false);
  for (const [name, def] of PIECES) {
    const full = original.get(def.pack);
    if (!full) continue;
    expect(detailReady(name), name).toBe(!later(name, def));
    for (let l = 0; l < def.levels.length; l++) {
      const [v, n, i, k] = def.levels[l === 0 && later(name, def) ? 1 : l];
      const shape = levelOf(name, l)!;
      expect(full.subarray(v, v + n * 16).equals(shape.u8), name).toBe(true);
      expect(full.subarray(i, i + k * 2).equals(new Uint8Array(shape.idx.buffer, shape.idx.byteOffset, shape.idx.byteLength)), name).toBe(true);
    }
  }
  const d = { ground: { heightAt: () => 10, skyAt: () => 1 }, lamps: [], fires: [] };
  const f = new PackField(d as unknown as Dresser);
  f.place('crate_low', 0, 0, 0, undefined, 1, { solid: false });
  const mesh = f.build().children.find(o => o.name === 'packs') as THREE.Mesh;
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 11, 1);
  mesh.onBeforeRender(null!, null!, cam, mesh.geometry, mesh.material as THREE.Material, null!);
  f.update(cam.position);
  expect(f.placed[0].lod).toBe(1);
  const lever = new LiftLever('up', 'lift_lever', 1, 0xabcdef);
  lever.part.see(1);
  const points = () => lever.part.geometry.getAttribute('position').count;
  expect(points()).toBe(PIECES.get('lift_lever')!.levels[1][1]);
  await finishPacks();
  lever.part.see(1);
  expect(points()).toBe(PIECES.get('lift_lever')!.levels[0][1]);
  f.update(cam.position);
  expect(f.placed[0].lod).toBe(0);
  for (const [name, full] of original) {
    expect(requests).not.toContain(name + '.pack');
    expect(full.equals(new Uint8Array(packShapes().get(name)!)), name).toBe(true);
  }
});

it('recovers a short ride pack and keeps a real middle shape when detail fails', async () => {
  const requests = serve('street.ride.pack');
  await loadPacks('/packs/', true);
  expect(requests).toContain('street.pack');
  expect(detailReady('crate_low')).toBe(true);
  serve('street.detail.pack');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await loadPacks('/packs/', true);
  await finishPacks();
  expect(detailReady('crate_low')).toBe(false);
  expect(levelOf('crate_low', 0)).toBe(levelOf('crate_low', 1));
  expect(levelOf('crate_low', 0)!.n).toBeGreaterThan(0);
});
