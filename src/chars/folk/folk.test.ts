// The new people's budgets, read from the files that ship. (Their draw is the game's: game/body-draw.test.ts.)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BufferAttribute, DynamicDrawUsage, Vector3 } from 'three';
import { B } from '../skeleton';
import { Soft } from './face';
import { blocks, floats, geometry, unpack, view, type FolkFile, type FolkInfo, type PieceInfo } from './file';

const dir = 'public/people';
const bin = (f: string) => {
  const b = readFileSync(`${dir}/${f}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const info = async (id: string): Promise<FolkInfo & { bytes: number }> => {
  const [a, b] = [await unpack(bin(`${id}.bin`)), await unpack(bin(`${id}.near.bin`))];
  return { ...a.info, pieces: { ...a.info.pieces, ...b.info.pieces }, bytes: a.data.byteLength };
};
const tris = (i: FolkInfo, level: string) => Object.entries(i.pieces).filter(([k]) => k.startsWith(level)).reduce((n, [, p]) => n + p.tris, 0);

/** what thinning may leave behind: triangles of no size, slivers (under 0.6 mm high and 25 times as long), triangles that look
 *  away from their own normals, and normals that are not of length one */
function flaws(data: ArrayBuffer, p: PieceInfo): { nothing: number; thin: number; away: number; unlike: number } {
  const [P, N, I] = [floats(data, p.attributes.position!), floats(data, p.attributes.normal!), view(data, p.index)];
  const [sp, sn] = [p.attributes.position!.size, p.attributes.normal!.size];
  const out = { nothing: 0, thin: 0, away: 0, unlike: 0 };
  for (let i = 0; i < N.length; i += sn) if (Math.abs(Math.hypot(N[i]!, N[i + 1]!, N[i + 2]!) - 1) > 0.05) out.unlike++;
  const [a, b, c, n, u, v] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  for (let t = 0; t < I.length; t += 3) {
    a.fromArray(P, I[t]! * sp);
    b.fromArray(P, I[t + 1]! * sp);
    c.fromArray(P, I[t + 2]! * sp);
    n.crossVectors(u.subVectors(b, a), v.subVectors(c, a));
    const size = n.length();
    const long = Math.max(u.length(), v.length(), b.distanceTo(c));
    if (size < 1e-9) {
      out.nothing++;
      continue;
    }
    if (size / long < 0.0006 && long * long > 25 * size) out.thin++;
    n.divideScalar(size);
    if ([0, 1, 2].some((k) => n.dot(u.fromArray(N, I[t + k]! * sn)) < -0.2)) out.away++;
  }
  return out;
}

describe('the people that ship', () => {
  const ids = existsSync(dir) ? readdirSync(dir).filter((f) => /^[^.]+\.bin$/.test(f)).map((f) => f.slice(0, -4)) : [];

  it('are there', () => expect(ids.length).toBeGreaterThan(0));

  it('gives every speaker a small and close pair on cards without ASTC', () => {
    for (const id of ids) for (const layer of ['color', 'detail']) for (const [suffix, size] of [['', 512], ['-close', 1024]] as const) {
      const path = `${dir}/${id}-${layer}${suffix}.webp`;
      const bytes = readFileSync(path);
      // The workshop writes lossy VP8 in a simple WebP container.
      expect(bytes.toString('ascii', 12, 16), path).toBe('VP8 ');
      expect([bytes.readUInt16LE(26), bytes.readUInt16LE(28)], path).toEqual([size, size]);
    }
  });

  it('a moving face sends both changed spans and a resting face sends neither', async () => {
    const file = await unpack(bin(`${ids[0]}.near.bin`)) as FolkFile;
    file.info = await info(ids[0]!);
    const g = geometry(file, 'near.flesh');
    const face = new Soft(file, file.info.pieces['near.flesh']!, g);
    expect(face.set({ jaw: 1 }, [0, 0], 0)).toBe(true);
    expect(face.set({ jaw: 1 }, [0, 0], 0)).toBe(false);
    for (const key of ['position', 'normal']) {
      const a = g.attributes[key] as BufferAttribute;
      expect(a.usage).not.toBe(DynamicDrawUsage);
      expect(a.version).toBe(1);
      expect(a.updateRanges[0]!.count).toBeGreaterThan(0);
    }
  });

  it.each(ids)('%s keeps to its budget at every distance', async (id) => {
    const i = await info(id);
    // in talk (one at a time): 30,000 for the head with its hair and hat, and a body under it
    expect(tris(i, 'near')).toBeLessThanOrEqual(45000);
    expect(i.pieces['near.flesh']!.tris + i.pieces['near.hair']!.tris).toBeLessThanOrEqual(30500);
    expect(tris(i, 'mid')).toBeLessThanOrEqual(15000);
    expect(tris(i, 'far')).toBeLessThanOrEqual(2500);
    // (what a drifter can take off lies beside it, and is joined to it before it is drawn: gear.ts)
    expect(Object.keys(i.pieces).filter((k) => /^far\.[^.]+$/.test(k))).toEqual(['far.all']);
  });

  it.each(ids)('%s can blink, speak and close a hand', async (id) => {
    const moves = Object.keys((await info(id)).pieces['near.flesh']!.moves ?? {});
    for (const m of ['blinkL', 'blinkR', 'jaw', 'close', 'smileL', 'browUp', 'gripR']) expect(moves).toContain(m);
  });

  it.each(ids)('%s is a small download, and small when it stands in the street', async (id) => {
    // (a drifter's wardrobe is no part of it: it comes after the opening, or when something from it is worn. gear.test.ts has its size)
    const all = readdirSync(dir).filter((f) => (f.startsWith(`${id}.`) && !f.endsWith('.gear')) || (f.startsWith(`${id}-`) && f.endsWith('.ktx2') && !f.includes('close')));
    expect(all.reduce((n, f) => n + readFileSync(`${dir}/${f}`).length, 0)).toBeLessThan(1.2 * 1048576);
    expect((await info(id)).bytes).toBeLessThan(1.2 * 1048576);
  });

  // (heads F and M stand only on the review page, for the choice between the three; they were packed before this was asked)
  it.each(ids.filter((id) => id.endsWith('-h')))('%s has no slivers, and normals that look out of the cloth', async (id) => {
    for (const file of [`${id}.bin`, `${id}.near.bin`]) {
      const { info: i, data } = await unpack(bin(file));
      for (const [name, p] of Object.entries(i.pieces)) {
        const c = flaws(data, p);
        const at = `${file} ${name} ${JSON.stringify(c)}`;
        // a normal of no length is no number to the card, and one such point is a white or black spot
        expect(c.unlike, at).toBe(0);
        // (the lids and lips of a face at rest are shut on themselves; hair and lashes are made of slivers, round as the head is)
        if (name.endsWith('.wear') || name.startsWith('far')) {
          expect(c.nothing, at).toBe(0);
          // (what is left are laces, stitches and wires, thin on purpose)
          expect(c.thin, at).toBeLessThanOrEqual(p.tris * 0.003);
          expect(c.away, at).toBeLessThanOrEqual(p.tris * (name.startsWith('far') ? 0.03 : 0.003));
        }
      }
    }
  });

  it.each(ids)('%s, if a hat can come off, wears the whole of it on the hat bone at every distance', async (id) => {
    // (where the hat sits is written once, in the first file: the close one has none, and was passed over here for it)
    const { hat } = (await unpack(bin(`${id}.bin`))).info;
    for (const file of [`${id}.bin`, `${id}.near.bin`]) {
      const { info: i, data } = await unpack(bin(file));
      // (nobody has a hat in a piece of its own and no bone to take it off by)
      if (!hat) { expect(Object.keys(i.pieces).filter((k) => k.endsWith('.hat')), file).toEqual([]); continue; }
      for (const [name, p] of Object.entries(i.pieces)) {
        const [B4, W4, P] = [view(data, p.attributes.skinIndex!), view(data, p.attributes.skinWeight!), floats(data, p.attributes.position!)];
        const [b, w, q] = [p.attributes.skinIndex!.size, p.attributes.skinWeight!.size, p.attributes.position!.size];
        let [on, shared, low, high] = [0, 0, 9, -9];
        for (let k = 0; k < p.points; k++) {
          let [hat, all] = [0, 0];
          for (let c = 0; c < 4; c++) {
            all += W4[k * w + c]!;
            if (B4[k * b + c] === B.hat) hat += W4[k * w + c]!;
          }
          if (!hat) continue;
          on++;
          if (hat < all * 0.99) shared++;
          low = Math.min(low, P[k * q + 1]!);
          high = Math.max(high, P[k * q + 1]!);
        }
        const at = `${file} ${name}: ${on} points, ${low.toFixed(3)} to ${high.toFixed(3)} m, bone at ${hat[1]}`;
        // (hair and flesh stay on the head; whoever can change clothes has the hat apart from the rest)
        const apart = Object.keys(i.pieces).some((k) => k.endsWith('.hat'));
        if (/flesh|hair/.test(name) || (apart && !name.endsWith('.hat'))) expect(on, at).toBe(0);
        else {
          expect(on, at).toBeGreaterThan(20);
          expect(shared, at).toBe(0);
          expect(low, at).toBeLessThan(hat[1]);
          expect(high, at).toBeGreaterThan(hat[1]);
        }
      }
    }
  });

  it('have pictures a phone can take as they are', () => {
    const pictures = readdirSync(dir).filter((x) => x.endsWith('.ktx2'));
    expect(pictures.length).toBeGreaterThanOrEqual(ids.length);
    for (const f of pictures) {
      const b = gunzipSync(readFileSync(`${dir}/${f}`));
      const t = blocks(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, false);
      expect(t.mipmaps.length, f).toBeGreaterThan(8);
      // (a card refuses a picture whose size is not a whole number of blocks)
      expect(t.image.width % (f.includes('close') ? 8 : 6), f).toBe(0);
    }
  });
});
