// No sign in the zone says more than its board holds. The gate everyone walks
// in under read "TAGE ROAD NORTH - FORT MERCY 41 MIL": the small line was
// lettered at one size whatever it said. This asks every board of the world as
// built, in each face the lettering may fall back to, how wide its words come
// out. Needs the bake (npm run bake); skipped without it.
import { beforeAll, describe, expect, it } from 'vitest';
import { hasBake, headlessWorld, type HeadlessWorld } from './headless.node';
import { SIGN_ROOM, halves, letterSign } from './signs';

/**
 * Advance widths at 100 px, bold, measured in Chrome on macOS (2026-12-22): what
 * canvas `measureText` gives for each letter of each face in `signFont`.
 */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ·'.,&-!?:$/—’";
const FACES: Record<string, number[]> = {
  Copperplate: [72, 72, 72, 72, 67, 67, 72, 78, 39, 56, 72, 67, 83, 78, 72, 67, 72, 72, 67, 61, 78, 67, 94, 72, 67, 61, 61, 61, 61, 61, 61, 61, 61, 61, 61, 61, 31, 31, 22, 31, 31, 72, 33, 39, 50, 31, 61, 28, 100, 28],
  Rockwell: [76, 76, 85, 86, 72, 69, 92, 82, 44, 44, 85, 69, 113, 86, 93, 72, 93, 79, 58, 73, 73, 76, 107, 80, 76, 70, 63, 63, 63, 63, 63, 63, 63, 63, 63, 63, 27, 40, 29, 38, 38, 87, 37, 38, 61, 38, 58, 55, 108, 32],
  Georgia: [76, 76, 72, 83, 72, 67, 81, 91, 45, 60, 82, 69, 102, 84, 82, 70, 82, 80, 65, 68, 83, 76, 113, 81, 73, 69, 70, 49, 63, 62, 65, 60, 65, 55, 68, 65, 25, 34, 27, 33, 33, 80, 38, 38, 55, 37, 64, 47, 93, 27],
  serif: [72, 67, 72, 72, 67, 61, 78, 78, 39, 50, 78, 67, 94, 72, 78, 61, 78, 72, 56, 67, 72, 72, 100, 72, 72, 67, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 25, 25, 28, 25, 25, 83, 33, 33, 50, 33, 50, 28, 100, 33],
};
const widthIn = (face: string) => (text: string, px: number): number => {
  const w = FACES[face]!;
  let n = 0;
  // (a letter not in the table counts as the widest there is)
  for (const k of text) n += w[LETTERS.indexOf(k)] ?? Math.max(...w);
  return (n * px) / 100;
};

describe('lettering a board', () => {
  it('takes a short name at full size and shrinks a long one to its room', () => {
    const w = widthIn('Copperplate');
    expect(letterSign('Jail', undefined, w)[0]!.size).toBe(74);
    const [name, small] = letterSign('Brasscap Mesa', 'Stage road north · Fort Mercy 41 miles', w);
    expect(w(small!.text, small!.size)).toBeLessThanOrEqual(SIGN_ROOM);
    expect(small!.text).toBe('STAGE ROAD NORTH · FORT MERCY 41 MILES');
    expect(name!.size).toBeGreaterThan(small!.size);
  });
  it('breaks a line too long to read, at its dot', () => {
    expect(halves('BRASSCAP & SORROW R.R. · 750 FT BELOW THE RIM')).toEqual(['BRASSCAP & SORROW R.R.', '750 FT BELOW THE RIM']);
    expect(halves('SALOON')).toBeNull();
  });
});

describe.skipIf(!hasBake())('every sign in the zone', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    w = await headlessWorld();
  }, 300_000);

  it('has a cell of the atlas', () => {
    expect(w.boards.length).toBeGreaterThan(60);
    // (past 128 a board is dropped without a word: dress.ts `sign`)
    expect(w.boards.length).toBeLessThan(128);
  });
  for (const face of Object.keys(FACES))
    it(`keeps its words on its board in ${face}, at a size to be read`, () => {
      const width = widthIn(face);
      const bad: string[] = [];
      for (const b of w.boards)
        for (const l of letterSign(b.text, b.style.sub, width)) {
          const wide = width(l.text, l.size);
          if (wide > SIGN_ROOM || l.size < 14) bad.push(`"${l.text}" ${Math.round(wide)} wide of ${SIGN_ROOM}, lettered at ${l.size}`);
        }
      expect(bad).toEqual([]);
    });
  it('stands in a world nothing complained of', () => {
    expect(w.warnings).toEqual([]);
  });
});
