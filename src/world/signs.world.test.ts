// No sign in the zone says more than its board holds. The gate everyone walks
// in under read "TAGE ROAD NORTH - FORT MERCY 41 MIL": the small line was
// lettered at one size whatever it said. This asks every board of the world as
// built, at its own shape and in the type it is painted in (props/letters.ts),
// how wide its words come out. Needs the bake (npm run bake); skipped without it.
import { beforeAll, describe, expect, it } from 'vitest';
import { hasBake, headlessWorld, type HeadlessWorld } from './headless.node';
import { boardLines, boardRoom } from './props/prints';
import { SIGN_ROOM, halves, letterSign } from './signs';

describe('lettering a board', () => {
  const plain = (text: string, px: number): number => text.length * px * 0.68;
  it('takes a short name at full size and shrinks a long one to its room', () => {
    expect(letterSign('Jail', undefined, plain)[0]!.size).toBe(74);
    const [name, small] = letterSign('Brasscap Mesa', 'Stage road north · Fort Mercy 41 miles', plain);
    expect(plain(small!.text, small!.size)).toBeLessThanOrEqual(SIGN_ROOM);
    expect(small!.text).toBe('STAGE ROAD NORTH · FORT MERCY 41 MILES');
    expect(name!.size).toBeGreaterThan(small!.size);
  });
  it('breaks a line too long to read, at its dot', () => {
    expect(halves('BRASSCAP & SORROW R.R. · 750 FT BELOW THE RIM')).toEqual(['BRASSCAP & SORROW R.R.', '750 FT BELOW THE RIM']);
    expect(halves('SALOON')).toBeNull();
  });
  it('sets the same words smaller on a narrower board', () => {
    const long = boardLines('Brasscap Mesa', 'Stage road north', 5);
    const square = boardLines('Brasscap Mesa', 'Stage road north', 1.6);
    expect(square[0]!.size).toBeLessThan(long[0]!.size);
    for (const l of square) expect(l.w).toBeLessThanOrEqual(boardRoom(1.6));
  });
});

describe.skipIf(!hasBake())('every sign in the zone', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    w = await headlessWorld();
  }, 900_000);

  it('is on the page', () => {
    expect(w.boards.length).toBeGreaterThan(60);
  });
  it('keeps its words on its board, in lines that do not touch, at a size to be read', () => {
    const bad: string[] = [];
    for (const b of w.boards) {
      const room = boardRoom(b.w / b.h);
      const lines = boardLines(b.text, b.style.sub, b.w / b.h);
      lines.forEach((l, i) => {
        const what = `"${l.text}" on ${b.w.toFixed(2)} x ${b.h.toFixed(2)} m`;
        if (l.w > room) bad.push(`${what}: ${l.w.toFixed(2)} wide of ${room.toFixed(2)}`);
        if (l.size < 14) bad.push(`${what}: lettered at ${l.size}`);
        const next = lines[i + 1];
        if (l.y + l.h / 2 > (next ? next.y - next.h / 2 : 1)) bad.push(`${what}: runs into ${next ? 'the line under it' : 'the edge'}`);
      });
    }
    expect(bad).toEqual([]);
  });
  it('stands in a world nothing complained of', () => {
    expect(w.warnings).toEqual([]);
  });
});
