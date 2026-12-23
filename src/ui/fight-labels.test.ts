import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { HeadAnchor, clearDamage, placeFoes, type FightPlate } from './fight-labels';
import type { Rect } from './spread-logic';
import { LAYOUTS } from './thumbs-logic';

const foe = (d: number, x: number, y: number, marked = false): FightPlate => ({ d, x, y, w: marked ? 14 : 124, h: marked ? 14 : 21, hidden: false, marked });
const overlaps = (a: Rect, b: Rect) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
describe('fight labels on a 402 x 874 screen', () => {
  it('follows a falling and rising head in 0.2 seconds without lag from the train', () => {
    const a = new HeadAnchor();
    const feet = new Vector3(), head = new Vector3(0, 1.6, 0);
    const origin = a.update(feet, head, 0);
    for (const y of [0.25, 1.6]) {
      head.y = y;
      const initial = origin.y - y - 0.32;
      for (let i = 0; i < 12; i++) {
        head.x = feet.x += 0.2;
        a.update(feet, head, 1 / 60);
        expect(origin.x).toBe(feet.x);
        expect(origin.y - y - 0.32).toBeCloseTo(initial * Math.exp(-(i + 1) / 4), 6);
      }
      expect(Math.abs(origin.y - y - 0.32)).toBeLessThan(0.07);
    }
  });
  it('lets damage fly past a moving name, bar and focus mark', () => {
    const keep: Rect[] = [];
    for (let n = 0; n < 40; n++) {
      placeFoes([foe(2, 191, 439, true), foe(4, 268 - n, 418 - n), foe(6, 128, 390)], null, 402, 874, false, keep);
      const pos = clearDamage(222 + n, 414 - 2 * n, 61, 32, 402, 874, false, keep);
      expect(pos).not.toBeNull();
      for (const item of keep) expect(overlaps({ ...pos!, w: 61, h: 32 }, item)).toBe(false);
    }
  });
  it('keeps the closest three names and a small focus mark, clear of the player', () => {
    const keep: Rect[] = [];
    const foes = [foe(17, 100, 530), foe(4, 210, 502), foe(3, 209, 499), foe(2, 141, 508), foe(8, 140, 514, true)];
    placeFoes(foes, { l: 129, r: 250, t: 410, b: 665 }, 402, 874, false, keep);
    expect(foes.filter(f => !f.hidden && !f.marked).map(f => f.d)).toEqual([2, 3, 4]);
    expect(foes.find(f => f.marked)?.hidden).toBe(false);
    for (const [i, box] of keep.entries()) {
      expect(box.y + box.h / 2).toBeLessThan(410);
      for (const other of keep.slice(0, i)) expect(overlaps(box, other)).toBe(false);
    }
  });
  it('clears every left and right button in all three portrait layouts', () => {
    const keep: Rect[] = [];
    placeFoes([foe(1, 25, 805), foe(3, 364, 823), foe(2, 211, 607)], null, 402, 874, false, keep);
    expect(keep).toHaveLength(3);
    for (const layout of Object.values(LAYOUTS)) {
      for (const p of Object.values(layout.tall.at)) {
        const button = { x: p.l ?? 402 - p.r!, y: 874 - p.b, w: p.w, h: p.h ?? p.w };
        for (const name of keep) expect(overlaps(name, button)).toBe(false);
      }
    }
  });
});
