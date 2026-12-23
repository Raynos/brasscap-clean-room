// The new people's budgets, read from the files that ship. (Their draw is the game's: game/body-draw.test.ts.)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FolkInfo } from './file';

const dir = 'public/people';
const info = (id: string): FolkInfo => {
  const b = readFileSync(`${dir}/${id}.bin`);
  return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString('utf8')) as FolkInfo;
};
const tris = (i: FolkInfo, level: string) => Object.entries(i.pieces).filter(([k]) => k.startsWith(level)).reduce((n, [, p]) => n + p.tris, 0);

describe('the people that ship', () => {
  const ids = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4)) : [];

  it('are there', () => expect(ids.length).toBeGreaterThan(0));

  it.each(ids)('%s keeps to its budget at every distance', (id) => {
    const i = info(id);
    // in talk (one at a time): 30,000 for the head with its hair and hat, and a body under it
    expect(tris(i, 'near')).toBeLessThanOrEqual(45000);
    expect(i.pieces['near.flesh']!.tris + i.pieces['near.hair']!.tris).toBeLessThanOrEqual(30500);
    expect(tris(i, 'mid')).toBeLessThanOrEqual(15000);
    expect(tris(i, 'far')).toBeLessThanOrEqual(3500);
    expect(Object.keys(i.pieces).filter((k) => k.startsWith('far'))).toEqual(['far.all']);
  });

  it.each(ids)('%s can blink, speak and close a hand', (id) => {
    const moves = Object.keys(info(id).pieces['near.flesh']!.moves ?? {});
    for (const m of ['blinkL', 'blinkR', 'jaw', 'close', 'smileL', 'browUp', 'gripR']) expect(moves).toContain(m);
  });
});
