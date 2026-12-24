import './prints';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { LiftLever } from '../../game/rides';
import { splitPack } from '../../../tools/ride-packs';
import { Dresser } from '../dress';
import { Solids } from '../placement';
import { registerNature } from './nature';
import { PackField } from './field';
import { detailReady, finishPacks, giveShapes, levelOf, loadPacks, packShapes, PIECES, readPack } from './packs';
import { loadPacksFromDisk, packFile } from './packs.node';
import { firstLevel, splitPacks } from './ride-detail';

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
  const original = new Map(splitPacks.map(name => [name, Buffer.from(readPack(name, gunzipSync(readFileSync(packFile(name)))))]));
  expect(requests.some(s => s.endsWith('.detail.pack'))).toBe(false);
  for (const [name, def] of PIECES) {
    const full = original.get(def.pack);
    if (!full) continue;
    expect(detailReady(name), name).toBe(firstLevel(def.pack, name, def) === 0);
    for (let l = 0; l < def.levels.length; l++) {
      const [v, n, i, k] = def.levels[Math.max(l, firstLevel(def.pack, name, def))];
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
  expect(points()).toBe(PIECES.get('lift_lever')!.levels[2][1]);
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

it('builds the same permanent plant shapes from the worker’s early bytes', () => {
  function plants() {
    const d = new Dresser(new Solids(), { heightAt: () => 10 });
    registerNature(d);
    return new Map(d.batches().map(b => [b.name, b.shapes]));
  }
  loadPacksFromDisk();
  const full = plants();
  expect(full.get('tumble')?.[0]?.indices.length).toBe(PIECES.get('tumbleweed')!.levels[0]![3]);
  // A fresh placement worker gets the first files and never sees the rest.
  for (const name of splitPacks)
    giveShapes(name, readPack(name, gunzipSync(files.get(name + '.ride.pack')!), 'ride'));
  const early = plants();
  for (const [name, shapes] of full)
    expect(isDeepStrictEqual(early.get(name), shapes), name).toBe(true);
});

it('defers off-route props and keeps the saddle and permanent batches whole', async () => {
  serve();
  await loadPacks('/packs/', true);
  for (const name of ['saguaro_3', 'dung', 'bridle', 'ore_cart', 'bell_rope', 'seed_rack', 'dry_well', 'obelisk', 'mirror_bar', 'silver_seam']) {
    expect(PIECES.has(name), name).toBe(true);
    expect(detailReady(name), name).toBe(false);
  }
  for (const name of ['pear_1', 'pear_2', 'pear_3', 'skirt', 'skull', 'saddle', 'mine_set', 'grave_cross', 'grave_board', 'grave_stone', 'cairn'])
    expect(detailReady(name), name).toBe(true);
  await finishPacks();
});

it('upgrades the already drawn piano and plate without moving the camera', async () => {
  const requests = serve();
  await loadPacks('/packs/', true);
  const d = { ground: { heightAt: () => 10, skyAt: () => 1 }, lamps: [], fires: [] };
  const field = new PackField(d as unknown as Dresser);
  const piano = field.place('shot_piano', -0.6, 0, 0, 10, 1, { solid: false });
  const plate = field.place('bean_plate', 0.6, 0, 0, 10.8, 1, { solid: false });
  const mesh = field.build().children.find(o => o.name === 'packs') as THREE.Mesh;
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 11, 1.5);
  mesh.onBeforeRender(null!, null!, cam, mesh.geometry, mesh.material as THREE.Material, null!);
  const check = (lod: number) => {
    field.update(cam.position);
    const drawn = mesh.geometry.index!.array.slice(0, mesh.geometry.drawRange.count);
    for (const p of [piano, plate]) {
      expect(p.lod, p.name).toBe(lod);
      expect(p.n).toBe(p.def.levels[lod]![1]);
      expect(drawn.some(i => i >= p.at && i < p.at + p.n), p.name).toBe(true);
    }
  };
  check(2);
  await finishPacks();
  expect(requests).toContain('saloon.detail.pack');
  check(0);
});

it('can turn off staging and get all levels without requesting either part', async () => {
  const requests = serve();
  await loadPacks('/packs/', false);
  await finishPacks();
  expect(requests.filter(s => /\.(ride|detail)\.pack$/.test(s))).toEqual([]);
  for (const pack of splitPacks) expect(requests).toContain(pack + '.pack');
  for (const name of PIECES.keys()) expect(detailReady(name), name).toBe(true);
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
