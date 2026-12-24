// Heads for the close looks of the count: everybody who is promised one has it, all of them together stay small, they are made of the
// named people's own kinds (or each would be a program of its own), and far off they are the wardrobe's.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type BufferGeometry, DataTexture, Matrix4, PerspectiveCamera } from 'three';
import { clothes, HELP, WAITING } from '../../story/passengers';
import { floats, geometry, unpack, view, type FolkFile } from './file';
import { Headed, headOf, HEAD_STEPS, hugging, WITH_HEADS } from './heads';
import { fleshMaterial, hairMaterial, handles, wearMaterial } from './mats';
import { dressed, bringTown } from './town';
import type { Gang } from './foe';

const bytes = (path: string) => {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const load = async (path: string): Promise<FolkFile> => {
  const t = new DataTexture(new Uint8Array(4), 1, 1);
  return { ...(await unpack(bytes(path))), color: t, detail: t, locks: t, base: '', astc: false };
};
const files = new Map<string, FolkFile>();
let gang: Gang;
beforeAll(async () => {
  for (const n of WITH_HEADS) files.set(n, await load(`public/people/heads/${headOf(n)}.bin`));
  vi.stubGlobal('fetch', async () => new Response(readFileSync('public/people/town.gang')));
  gang = (await bringTown())!;
});
afterAll(() => vi.unstubAllGlobals());
const lookOf = (name: string) => clothes([...WAITING, ...HELP].find((p) => p.name === name)!);

describe('a head of their own', () => {
  it('is there for everybody who is promised one, and all of them are 4 MB at most', () => {
    let sum = 0;
    for (const n of WITH_HEADS) for (const f of ['.bin', '-color.webp', '-detail.webp', '-color-close.webp', '-detail-close.webp']) {
      const path = `public/people/heads/${headOf(n)}${f}`;
      expect(existsSync(path), path).toBe(true);
      sum += statSync(path).size;
    }
    expect(sum).toBeLessThan(4 * 1048576);
    expect(sum / WITH_HEADS.length).toBeLessThan(300 * 1024);
  });

  it('is made of the kinds the named people are made of', async () => {
    const sam = await load('public/people/sam-h.bin');
    for (const [n, f] of files) for (const [k, p] of Object.entries(f.info.pieces)) {
      const own = geometry(f, k).attributes, theirs = geometry(sam, k).attributes;
      expect(Object.keys(own).sort(), `${n} ${k}`).toEqual(Object.keys(theirs).sort());
      for (const a in own) expect([own[a]!.array.constructor.name, own[a]!.itemSize, own[a]!.normalized], `${n} ${k} ${a}`).toEqual([theirs[a]!.array.constructor.name, theirs[a]!.itemSize, theirs[a]!.normalized]);
      expect(p.tris).toBeLessThan(9000);
    }
  });

  it('is drawn with the named people\'s own programs: one skin, one hair, one cloth for all of them', async () => {
    const sam = await load('public/people/sam-h.bin');
    const keys = (f: FolkFile) => {
      const h = handles(f.info);
      return [fleshMaterial(f, h), hairMaterial(f, h, 'high'), wearMaterial(f, h)].map((m: any) => m.customProgramCacheKey());
    };
    const theirs = keys(sam);
    for (const [n, f] of files) expect(keys(f), n).toEqual(theirs);
  });

  it('has a collar that lies on that neck', () => {
    // how far the edge of the collar stands off the neck, in the middle of what there is all the way round
    const off = (cloth: BufferGeometry, flesh: BufferGeometry) => {
      const near = (g: BufferGeometry, lo: number, hi: number, best: (a: number, b: number) => number, from: number) => {
        const v = new Array<number>(12).fill(from), P = g.attributes.position!;
        for (const i of new Set(g.index!.array)) {
          const x = P.getX(i), z = P.getZ(i) + 0.01, r = Math.hypot(x, z), k = Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 1) * 12) % 12;
          if (P.getY(i) > lo && P.getY(i) < hi && r < 0.1) v[k] = best(v[k]!, r);
        }
        return v;
      };
      const c = near(cloth, 1.55, 1.6, Math.min, 9), n = near(flesh, 1.55, 1.575, (a, b) => (b < 0.08 ? Math.max(a, b) : a), 0);
      const gaps = c.map((r, i) => r - n[i]!).filter((d) => d < 1).sort((a, b) => a - b);
      return gaps[gaps.length >> 1]!;
    };
    let seen = 0;
    for (const n of WITH_HEADS) {
      const spec = dressed(gang.info, lookOf(n), 60);
      if (!spec.wears.includes('bodice')) continue;
      const flesh = geometry(files.get(n)!, 'mid.flesh'), cloth = gang.geometry({ ...spec, wears: ['bodice'] }).mid;
      const own = hugging(cloth, flesh, true);
      expect(off(own, flesh), n).toBeLessThan(0.0095);
      expect(off(own, flesh), n).toBeLessThan(off(cloth, flesh) - 0.004);
      // (and the hole there would be between the dress and that collar has cloth over it: going up from the dress nothing is open)
      expect(own.index!.count).toBeGreaterThan(cloth.userData.cuts[0][1]);
      expect(Math.max(...own.index!.array)).toBe(own.attributes.position!.count - 1);
      for (const v of own.attributes.position!.array) expect(Number.isFinite(v)).toBe(true);
      for (const a in own.attributes) expect(own.attributes[a]!.array.constructor, a).toBe(cloth.attributes[a]!.array.constructor);
      seen++;
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('knows where its lids are, as everybody does', async () => {
    for (const f of [await load('public/people/larkin-h.bin'), await load('public/people/sam-h.bin'), ...files.values()]) for (const eye of f.info.lids) {
      expect(eye[0]![0] - eye[1]![0], f.info.name).toBeGreaterThan(0.004);
      expect(eye[0]![0] - eye[1]![0], f.info.name).toBeLessThan(0.013);
    }
  });

  it('can blink and say a word', () => {
    for (const [n, f] of files) {
      const p = f.info.pieces['mid.flesh']!;
      for (const m of ['blinkL', 'blinkR', 'jaw', 'close']) expect(p.moves?.[m]?.ids.n, `${n} ${m}`).toBeGreaterThan(20);
      // the chin goes down by a centimetre at least
      const by = floats(f.data, p.moves!.jaw!.by), size = p.moves!.jaw!.by.size;
      let low = 0;
      for (let i = 1; i < by.length; i += size) low = Math.min(low, by[i]!);
      expect(low, n).toBeLessThan(-0.01);
      expect(Math.max(...view(f.data, p.index)), n).toBeLessThan(p.points);
    }
  });

  it('is on when the lens is close, and the wardrobe\'s own is on when it is not', () => {
    const name = WITH_HEADS[0]!, look = lookOf(name);
    const h = new Headed(gang, files.get(name)!, look, 7, dressed(gang.info, look, 7));
    const cam = new PerspectiveCamera(30);
    const see = (d: number) => {
      cam.position.set(0, 1.6, d);
      h.update(1 / 60, cam);
      return [h.root.children.filter((m) => m.name.startsWith(`${files.get(name)!.info.name}.`) && m.visible).length, h.mesh.geometry.index!.count] as const;
    };
    const far = see(8), near = see(1.4), slack = see((HEAD_STEPS.on + HEAD_STEPS.off) / 2 - 0.1), gone = see(8);
    expect(far[0]).toBe(0);
    expect(near[0]).toBeGreaterThanOrEqual(2);
    expect(near[1]).toBeLessThan(far[1]);
    expect(slack[0]).toBe(near[0]);
    expect(gone).toEqual(far);
    // (their materials know where the head is)
    see(1.4);
    expect((h.h.toHead.value as Matrix4).elements[13]).toBeCloseTo(-1.61 , 1);
    h.dispose();
  });
});
