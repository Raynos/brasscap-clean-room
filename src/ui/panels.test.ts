import { describe, expect, it } from 'vitest';
import { allItemIds, getDef } from '../game/data';
import { RAIL_SITES, openFlag } from '../game/extras/rail-sites';
import { POIS } from '../world/pois';
import { icon } from './icons';
import { buildMarks, poiGlyph } from './minimap';
import { esc, itemGlyph } from './panels';

const STAR = icon('star');

it('shares the railway flag between maps without unlocking travel by hearsay', () => {
  const marks = buildMarks([]);
  const flags = Object.fromEntries(RAIL_SITES.map(s => [openFlag(s), 1]));
  buildMarks([], marks, flags);
  expect(marks.filter(m => m.reopened)).toHaveLength(RAIL_SITES.length);
  expect(marks.find(m => m.id === 'brasscap_halt')).toMatchObject({ named: true, travel: true, discovered: false });
  expect(buildMarks([], marks).some(m => m.reopened)).toBe(false);
});

describe('panel glyphs', () => {
  it('every bag-able item has a real icon (no silent star fallback)', () => {
    for (const id of allItemIds()) {
      const g = itemGlyph(getDef(id)!);
      if (g !== 'star') expect(icon(g), `${id} -> ${g}`).not.toBe(STAR);
    }
  });

  it('every POI kind has a real map glyph', () => {
    for (const p of POIS) expect(icon(poiGlyph({ kind: p.kind, travel: !!p.travel })), p.id).not.toBe(STAR);
  });
});

it('sets all daily jobs as illustrated notices and preserves other board messages', () => {
  for (const p of POSTER_POOL) {
    const bill = dailyNotice(`TODAY: ${p.text} 2/${p.need}. $45.`);
    expect(bill).toContain(`2 of ${p.need}`);
    expect(bill).toContain('$45');
    expect(bill).toContain('<svg');
    expect(bill).not.toContain('TODAY');
  }
  expect(dailyNotice('Fresh paper tomorrow.')).toBeNull();
});

describe('buildMarks', () => {
  it('names discovered and known places, and shops in a known town; the rest are "?"', () => {
    const marks = buildMarks(['perdition']);
    const by = new Map(marks.map((m) => [m.id, m]));
    expect(marks.length).toBe(POIS.length);
    expect(by.get('perdition')).toMatchObject({ named: true, discovered: true, travel: true });
    expect(by.get('brasscap')).toMatchObject({ named: true, discovered: false });
    expect(by.get('gunsmith')!.named).toBe(true);
    expect(by.get('rosa_camp')).toMatchObject({ named: false, discovered: false });
  });

  it('reuses the array it is given', () => {
    const out = buildMarks([]);
    expect(buildMarks(['needles'], out)).toBe(out);
    expect(out.find((m) => m.id === 'needles')!.named).toBe(true);
  });
});

describe('esc', () => {
  it('escapes markup and quotes', () => {
    expect(esc(`<b a="1">Fitch's & co</b>`)).toBe('&lt;b a=&quot;1&quot;&gt;Fitch&#39;s &amp; co&lt;/b&gt;');
  });
});
import { POSTER_POOL } from '../game/rpg/daily-logic';
import { dailyNotice } from './notices';
