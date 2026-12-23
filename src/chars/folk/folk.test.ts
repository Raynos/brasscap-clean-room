// The new people's budgets, read from the files that ship. (Their draw is the game's: game/body-draw.test.ts.)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BufferAttribute, DynamicDrawUsage } from 'three';
import { Soft } from './face';
import { blocks, geometry, unpack, type FolkFile, type FolkInfo } from './file';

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

describe('the people that ship', () => {
  const ids = existsSync(dir) ? readdirSync(dir).filter((f) => /^[^.]+\.bin$/.test(f)).map((f) => f.slice(0, -4)) : [];

  it('are there', () => expect(ids.length).toBeGreaterThan(0));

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
    expect(Object.keys(i.pieces).filter((k) => k.startsWith('far'))).toEqual(['far.all']);
  });

  it.each(ids)('%s can blink, speak and close a hand', async (id) => {
    const moves = Object.keys((await info(id)).pieces['near.flesh']!.moves ?? {});
    for (const m of ['blinkL', 'blinkR', 'jaw', 'close', 'smileL', 'browUp', 'gripR']) expect(moves).toContain(m);
  });

  it.each(ids)('%s is a small download, and small when it stands in the street', async (id) => {
    const all = readdirSync(dir).filter((f) => f.startsWith(`${id}.`) || (f.startsWith(`${id}-`) && f.endsWith('.ktx2') && !f.includes('close')));
    expect(all.reduce((n, f) => n + readFileSync(`${dir}/${f}`).length, 0)).toBeLessThan(1.2 * 1048576);
    expect((await info(id)).bytes).toBeLessThan(1.2 * 1048576);
  });

  it('have pictures a phone can take as they are', () => {
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.ktx2'))) {
      const b = gunzipSync(readFileSync(`${dir}/${f}`));
      const t = blocks(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, false);
      expect(t.mipmaps.length, f).toBeGreaterThan(8);
      // (a card refuses a picture whose size is not a whole number of blocks)
      expect(t.image.width % (f.includes('close') ? 8 : 6), f).toBe(0);
    }
  });
});
