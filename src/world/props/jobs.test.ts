import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sheet from './cuts.json';
import { CUTS, EDGE, JOBS, JOB_LIST, layOut, type CutName } from './jobs';
import { glyph } from './letters';
import { DENSE } from './prints';

const names = Object.keys(CUTS) as CutName[];

describe('the job prints', () => {
  it('are twenty, a job to every cut, and no two cuts share any of the sheet', () => {
    expect(names).toHaveLength(20);
    expect(Object.keys(JOB_LIST).sort()).toEqual([...names].sort());
    names.forEach((n, i) => {
      const { at: [x, y], size: [w, h], room } = CUTS[n]!;
      expect(x! >= 0 && y! >= 0 && x! + w! <= sheet.w && y! + h! <= sheet.h, n).toBe(true);
      for (const [rx, ry, rw, rh] of room) expect(rx! >= 0 && ry! >= 0 && rx! + rw! <= w! * 2 && ry! + rh! <= h! * 2, n).toBe(true);
      for (const o of names.slice(i + 1)) {
        const { at: [a, b], size: [c, d] } = CUTS[o]!;
        expect(x! + w! <= a! || a! + c! <= x! || y! + h! <= b! || b! + d! <= y!, `${n} and ${o}`).toBe(true);
      }
      expect(JOB_LIST[n].rows.length, n).toBeLessThanOrEqual(room.length);
    });
  });

  it('come in under 120 KB', () => {
    expect(existsSync('public/cuts.webp')).toBe(true);
    const b = readFileSync('public/cuts.webp');
    expect(b.length).toBeLessThan(120 * 1024);
    // (a lossless WebP: 14 bits of width less one, then 14 of height)
    expect(b.toString('latin1', 12, 16)).toBe('VP8L');
    const bits = b.readUInt32LE(21);
    expect([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]).toEqual([sheet.w, sheet.h]);
  });

  it.each(names)('%s: every word whole, inside its room, clear of the next, and there is a letter for each', (n) => {
    const p = JOBS[`job-${n}`]!;
    for (const tier of ['phone', 'desktop'] as const) {
      const W = Math.round(p.w * DENSE[tier].paper * (p.fine ?? 1));
      const H = Math.round(W / p.shape);
      const edge = JOB_LIST[n].stock === 'bill' ? EDGE : 0;
      const m = W * edge;
      const [kx, ky] = [(W - 2 * m) / (CUTS[n]!.size[0]! * 2), (H - 2 * m) / (CUTS[n]!.size[1]! * 2)];
      const lines = layOut(n, W, H, edge);
      expect(lines.length, n).toBeGreaterThan(0);
      for (const l of lines) {
        const [rx, ry, rw, rh] = CUTS[n]!.room[l.room]!;
        expect(l.x - l.w / 2, l.text).toBeGreaterThanOrEqual(m + rx! * kx - 0.01);
        expect(l.x + l.w / 2, l.text).toBeLessThanOrEqual(m + (rx! + rw!) * kx + 0.01);
        expect(l.y, l.text).toBeGreaterThanOrEqual(m + ry! * ky - 0.01);
        expect(l.y + l.h, l.text).toBeLessThanOrEqual(m + (ry! + rh!) * ky + 0.01);
        for (const ch of l.text.toUpperCase()) if (ch !== ' ') expect(glyph(ch, l.face).d.length, `${ch} in ${l.text}`).toBeGreaterThan(0);
        for (const o of lines) {
          if (o === l) continue;
          const apart = Math.abs(o.x - l.x) >= (o.w + l.w) / 2 || o.y >= l.y + l.h || l.y >= o.y + o.h;
          expect(apart, `${l.text} over ${o.text}`).toBe(true);
        }
      }
      if (process.env.JOBS) console.log(tier, n, `${W}x${H}`, lines.map((l) => `${l.text} ${l.h.toFixed(1)}/${l.q.toFixed(2)}`).join(' | '));
    }
  });
});
