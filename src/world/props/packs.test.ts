import './prints';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
// @ts-expect-error Three's internal upload scheduler has no declarations.
import Attributes from 'three/src/renderers/common/Attributes.js';
import { AttributeType } from 'three/src/renderers/common/Constants.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Dresser } from '../dress';
import { PackField, Stretches, reachOf } from './field';
import { PACK_NAMES, PIECES, levelOf } from './packs';
import { loadPacksFromDisk, packFile } from './packs.node';

const ART = fileURLToPath(new URL('../../../art/', import.meta.url));
const lists = readdirSync(ART).filter((d) => existsSync(`${ART}${d}/pack.json`));

beforeAll(loadPacksFromDisk);

describe('the packs', () => {
  it('are the ones art/ lists, each with a place in the game and a licence', () => {
    expect([...PACK_NAMES].sort()).toEqual(lists.sort());
    for (const d of lists) {
      const p = JSON.parse(readFileSync(`${ART}${d}/pack.json`, 'utf8')) as { place: string; licence: string; pieces: Record<string, { why: string }> };
      expect(p.place, d).toBeTruthy();
      expect(p.licence, d).toMatch(/^ours/);
      for (const [n, q] of Object.entries(p.pieces)) {
        expect(q.why, n).toBeTruthy();
        expect(PIECES.get(n)?.pack, n).toBe(d);
      }
    }
  });

  it('come to under 3 MB to download', () => {
    expect(PACK_NAMES.reduce((s, n) => s + statSync(packFile(n)).size, 0)).toBeLessThan(3e6);
  });

  it('have whole shapes: every level lighter than the last, every triangle on a corner, inside the box', () => {
    for (const [name, def] of PIECES) {
      let last = Infinity;
      for (let l = 0; l < def.levels.length; l++) {
        const v = levelOf(name, l)!;
        expect(v, name).toBeTruthy();
        expect(v.idx.length, `${name}.${l}`).toBeLessThanOrEqual(last);
        last = v.idx.length;
        expect(Math.max(...v.idx), `${name}.${l}`).toBeLessThan(v.n);
        for (let i = 0; i < v.n; i++) expect(v.u8[i * 16 + 9]!).toBeLessThan(def.grains.length);
      }
      // (what hangs has no foot: a street sign's origin is its bracket)
      if (def.foot) expect(def.lo[1]!, name).toBeGreaterThan(-0.2);
    }
  });
});

describe('stretches of a buffer', () => {
  it('are handed out, given back and joined again', () => {
    const s = new Stretches(100);
    const a = s.take(40);
    const b = s.take(40);
    expect([a, b, s.take(40)]).toEqual([0, 40, -1]);
    s.give(a, 40);
    expect(s.left).toBe(60);
    s.give(b, 40);
    expect(s.take(100)).toBe(0);
  });
  it('come from the smallest hole that will do, so the big ones stay whole', () => {
    const s = new Stretches(100);
    const [a, , c] = [s.take(50), s.take(10), s.take(10), s.take(30)];
    s.give(a!, 50);
    s.give(c!, 10);
    expect(s.take(10)).toBe(c);
    expect(s.take(50)).toBe(a);
  });

  it('are claimed back exactly where they were, out of the middle of a hole too', () => {
    const s = new Stretches(100);
    s.take(100);
    s.give(20, 40);
    expect(s.claim(30, 10)).toBe(true);
    expect(s.claim(30, 10)).toBe(false);
    expect(s.left).toBe(30);
    expect([s.take(20), s.take(10), s.take(1)]).toEqual([40, 20, -1]);
  });
});

describe('the field', () => {
  const stand = () => {
    const solids: number[][] = [];
    const d = { ground: { heightAt: () => 10, skyAt: () => 1 }, lamps: [], fires: [], solid: (...a: number[]) => solids.push(a), post: (...a: number[]) => solids.push(a) };
    return { f: new PackField(d as unknown as Dresser), solids };
  };

  it('stands a piece on the ground with its colliders', () => {
    const { f, solids } = stand();
    f.place('crate_low', 5, 6, 0.5);
    expect(solids).toHaveLength(1);
    expect(solids[0]!.slice(0, 4)).toEqual([5, 6, 0.5, 10]);
    expect(f.placed[0]!.on).toBe(10);
  });

  it('draws near things close to and far things light, in one mesh', () => {
    const { f } = stand();
    for (let i = 0; i < 40; i++) f.place('crate', i * 4, 0, i, undefined, 0.8, { solid: false });
    const g = f.build();
    expect(g.children.filter((c) => c.name === 'packs')).toHaveLength(1);
    f.update(new THREE.Vector3(0, 11, 1));
    expect(f.placed[0]!.lod).toBe(0);
    expect(f.placed[4]!.lod).toBe(1);
    expect(f.placed[20]!.lod).toBe(2);
    const first = f.stat.tris;
    f.update(new THREE.Vector3(80, 11, 1));
    expect(f.placed[20]!.lod).toBe(0);
    expect(f.placed[0]!.lod).toBe(2);
    expect(f.stat.tris).toBeGreaterThan(first * 0.5);
  });

  it('uploads changed spans but sends nothing twice for the same view', () => {
    const { f } = stand();
    f.place('crate', 0, 0);
    const mesh = f.build().children.find(o => o.name === 'packs') as THREE.Mesh;
    const geo = mesh.geometry;
    let written = 0;
    const backend = {
      createAttribute() {}, createIndexAttribute() {},
      updateAttribute(a: THREE.BufferAttribute) {
        written += a.updateRanges.length ? a.updateRanges.reduce((sum, r) => sum + r.count, 0) : a.array.length;
        a.clearUpdateRanges();
      },
    };
    const gpu = new Attributes(backend, backend);
    const draw = () => {
      for (const a of Object.values(geo.attributes)) gpu.update(a, AttributeType.VERTEX);
      gpu.update(geo.index, AttributeType.INDEX);
    };
    draw();
    f.update(new THREE.Vector3(0, 11, 1));
    draw();
    expect(written).toBeGreaterThan(0);
    expect(written).toBeLessThan(geo.index!.count);
    written = 0;
    draw();
    expect(written).toBe(0);
  });

  it('keeps to its count of triangles however much is in view', () => {
    const { f } = stand();
    for (let i = 0; i < 400; i++) f.place('crate', (i % 20) * 1.1, Math.floor(i / 20) * 1.1, 0, undefined, 1, { solid: false });
    f.build();
    for (let i = 0; i < 40; i++) f.update(new THREE.Vector3(10, 11, 10));
    // (what one look could not write the next ones do: at last every piece is at the level it should be)
    expect(f.stat.written).toBe(0);
    expect(f.stat.tris).toBeLessThanOrEqual(46000);
    expect(f.stat.squeeze).toBeLessThan(1);
    // no two pieces hold the same corners
    const at = f.placed.filter((p) => p.lod >= 0).sort((a, b) => a.at - b.at);
    for (let i = 1; i < at.length; i++) expect(at[i]!.at).toBeGreaterThanOrEqual(at[i - 1]!.at + at[i - 1]!.n);
  });

  it('never gives two pieces the same corners on a long walk through a store that is nearly full', () => {
    const { f } = stand();
    const names = [...PIECES.keys()];
    for (let i = 0; i < 900; i++) f.place(names[(i * 7) % names.length]!, (i % 30) * 3, Math.floor(i / 30) * 3, i, undefined, 1, { solid: false });
    f.build();
    // (as broken up as it gets in play, only sooner: a third of the store is held by nobody we know)
    const room = (f as unknown as { room: Stretches }).room;
    room.take(Math.floor(room.left * 0.6));
    let refused = 0;
    for (let i = 0; i < 260; i++) {
      const a = i * 0.19;
      f.update(new THREE.Vector3(45 + Math.cos(a) * 38, 11, 45 + Math.sin(a * 0.63) * 38));
      const held = f.placed.filter((p) => p.lod >= 0).sort((p, q) => p.at - q.at);
      for (let j = 1; j < held.length; j++) expect(held[j]!.at, `look ${i}: ${held[j - 1]!.name} and ${held[j]!.name}`).toBeGreaterThanOrEqual(held[j - 1]!.at + held[j - 1]!.n);
      if (room.left < 4000) refused++;
    }
    expect(refused).toBeGreaterThan(0);
  });

  it('draws a near thing light when there is no room for it whole', () => {
    const { f } = stand();
    f.place('crate', 0, 0, 0, undefined, 1, { solid: false });
    f.build();
    // room for its lightest level and no more
    const [, , l2] = PIECES.get('crate')!.levels;
    (f as unknown as { room: Stretches }).room = new Stretches(l2![1]!);
    f.update(new THREE.Vector3(0, 11, 1));
    expect(f.placed[0]!.lod).toBe(2);
    expect(f.placed[0]!.n).toBe(l2![1]);
  });

  it('closes holes without losing a shape and retries even when the camera stands still', () => {
    const { f } = stand();
    const far = f.place('bean_plate', 0, 0);
    const close = f.place('bean_plate', 0, -14.7);
    const mesh = f.build().children.find(o => o.name === 'packs') as THREE.Mesh;
    const cam = new THREE.PerspectiveCamera();
    mesh.onBeforeRender(null!, null!, cam, mesh.geometry, mesh.material as THREE.Material, null!);
    const [whole, middle, small] = far.def.levels;
    // Two holes, each big enough for the middle shape but too small for
    // the close one. Only a live, light piece stands between them.
    const gap = Math.ceil(whole![1]! / 2);
    const room = new Stretches(2 * gap + small![1]!);
    (f as unknown as { room: Stretches }).room = room;
    room.take(gap);
    f.update(cam.position.set(0, 10, 14.7));
    expect(far.at).toBe(gap);
    const corners = () => Object.values(mesh.geometry.attributes).map(a =>
      a.array.slice(far.at * a.itemSize, (far.at + far.n) * a.itemSize));
    const before = corners();
    room.give(0, gap);
    f.update(cam.position.set(0, 10, -14.7));
    expect(close.n).toBe(middle![1]);
    expect(far.at).toBe(room.size - far.n);
    expect(corners()).toEqual(before);
    f.update(cam.position);
    expect(close.n).toBe(whole![1]);
    expect(close.at + close.n).toBeLessThanOrEqual(far.at);
    expect(corners()).toEqual(before);
    expect(room.left + close.n + far.n).toBe(room.size);
  });

  it('reaches further for a bigger thing', () => {
    const d = PIECES.get('crate')!;
    expect(reachOf(d, 0, 1.4)).toBeGreaterThan(reachOf(d, 0, 0.7));
    expect(reachOf(d, 0, 0.7)).toBeLessThan(reachOf(d, 1, 0.7));
  });
});
