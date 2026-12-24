// Everything a drifter can wear maps to something that ships, in its own colours, inside the budget.
import { LONG_COAT } from '../../game/data/wants';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GEAR } from '../../game/data/gear';
import { unpack, view, type FolkFile } from './file';
import { changes, choice, GEAR_DYES, joined, needsGear, OUTFITS, sources, type GearFile } from './gear';

const dir = 'public/people';
const open = async (f: string) => {
  const b = readFileSync(`${dir}/${f}`);
  return { ...(await unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)), bytes: b.length };
};
const clothes = GEAR.filter((d) => d.slot !== 'charm');
const wardrobes = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.gear')).map((f) => f.slice(0, -5)) : [];

describe('worn gear', () => {
  it.each(clothes.map((d) => [d.id, d] as const))('%s has an outfit, and so has its look', (_id, d) => {
    expect(OUTFITS[d.id]).not.toBeUndefined();
    expect(OUTFITS[d.look]).toBeTruthy();
  });

  it('names nothing that is not in the catalogue', () => {
    const known = new Set([LONG_COAT, ...clothes.flatMap((d) => [d.id, d.look])]);
    expect(Object.keys(OUTFITS).filter((k) => !known.has(k))).toEqual([]);
  });

  it('needs no second file for what a drifter sets out in', () => {
    expect(needsGear({ hat: 'hat_trail_stetson', coat: 'coat_homespun_vest', boots: 'boots_cracked' })).toBe(false);
    expect(needsGear({ hat: null, coat: null, boots: null })).toBe(false);
  });

  it('is there for the courier', () => expect(wardrobes).toContain('drifter-h'));

  it.each(wardrobes)('%s: every outfit is whole, dyed and inside the budget', async (id) => {
    const g = await open(`${id}.gear`), a = await open(`${id}.bin`), n = await open(`${id}.near.bin`);
    expect(g.bytes).toBeLessThan(0.8 * 1048576);
    expect(g.data.byteLength).toBeLessThan(2.5 * 1048576);
    const gear: GearFile = { info: g.info, data: g.data };
    const own = { info: a.info, data: a.data } as FolkFile;
    const near = { info: { ...a.info, pieces: n.info.pieces }, data: n.data } as FolkFile;
    const by = (slot: string) => clothes.filter((d) => d.slot === slot).map((d) => d.id);
    // (each place is filled apart from the others, so the dearest of each together is the dearest there is)
    for (const [file, base, most] of [[near, 'near.wear', 45000], [own, 'mid.wear', 15000], [own, 'far.all', 2500]] as const) {
      expect(changes(file, base)).toBe(true);
      const level = base.split('.')[0]!;
      const rest = Object.entries(file.info.pieces).filter(([k]) => k.startsWith(level) && !k.startsWith(base)).reduce((s, [, p]) => s + p.tris, 0);
      const tris = (worn: Parameters<typeof choice>[0]) => sources(file, base, gear, choice(worn)).reduce((s, x) => s + x.piece.tris, 0);
      const dearest = Object.fromEntries((['hat', 'coat', 'boots'] as const).map((s) => [s, by(s).sort((x, y) => tris({ [s]: y }) - tris({ [s]: x }))[0]!]));
      expect(rest + tris(dearest), `${id} ${level} in ${JSON.stringify(dearest)}`).toBeLessThanOrEqual(most);
      for (const d of clothes) {
        const o = OUTFITS[d.id];
        if (!o) continue;
        for (const part of o.parts) if (level !== 'far' || part !== 'spurs') expect(gear.info.pieces[`${level}.${part}`], `${d.id}: ${level}.${part}`).toBeTruthy();
        const from = sources(file, base, gear, choice({ [d.slot]: d.id }));
        for (const s of from) if (s.dyes) {
          const S = view(s.data, s.piece.attributes.stuff!);
          for (let i = 0; i < S.length; i += 4) if (S[i]! >> 3) expect(s.dyes[GEAR_DYES[(S[i]! >> 3) - 1]!], `${d.id} has no colour for its ${GEAR_DYES[(S[i]! >> 3) - 1]}`).toBeTruthy();
        }
        const one = joined(from);
        const stuff = one.getAttribute('stuff').array, index = one.index!.array;
        // (no dye's mark is left on a point: the plain material would read it as painted scrollwork)
        let marked = 0, past = 0;
        const plain = from.filter((s) => s.dyes).reduce((s, x) => s + x.piece.points, 0);
        for (let i = (one.getAttribute('position').count - plain) * 4; i < stuff.length; i += 4) if (stuff[i]! > 7) marked++;
        for (let i = 0; i < index.length; i++) if (index[i]! >= one.getAttribute('position').count) past++;
        expect([marked, past], d.id).toEqual([0, 0]);
      }
    }
  });
});
