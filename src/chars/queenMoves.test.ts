import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { count, pitch } from './queenShell';
import { BY_TAIL, jointsOf, QUEEN_MOVES, shapeOf, swellAt, TAIL, tailAngle, tailCrosses } from './queenMoves';

const HALF = 6;
/** The side of a car from the line, m, and her flesh at a joint. */
const CAR = 1.47;
const flesh = (i: number): number => 2.9 * Math.min(1, (27.02 - i) / 11);
const joints = Array.from({ length: count }, () => new T.Vector3());
const lay = (move: (typeof QUEEN_MOVES)[number], warn: number, act: number): T.Vector3[] => {
  jointsOf(shapeOf(move, warn, act, HALF), BY_TAIL.has(move), joints);
  return joints;
};

describe('the six moves, as shapes', () => {
  it('never stretches her or tears her: every joint is a bone from the next, all through each move', () => {
    for (const move of QUEEN_MOVES)
      for (let i = 0; i <= 20; i++) {
        const j = lay(move, Math.min(1, i / 10), Math.max(0, i / 10 - 1));
        for (let n = 1; n < count; n++) {
          const d = j[n]!.distanceTo(j[n - 1]!);
          expect(Number.isFinite(d), move).toBe(true);
          expect(d, `${move} ${i} bone ${n}`).toBeGreaterThan(pitch * 0.9);
          expect(d, `${move} ${i} bone ${n}`).toBeLessThan(pitch * 1.12);
        }
      }
  });

  it('is not through the car or the drifter while it is only a warning', () => {
    for (const move of QUEEN_MOVES)
      for (const warn of [0.3, 0.5, 0.8, 1]) {
        const j = lay(move, warn, 0);
        for (let i = 0; i < count; i++) {
          const p = j[i]!;
          // (the sides of a car, and a man's height over the whole of the roof but the end her breath comes from)
          const o = Math.max(0, Math.abs(p.z) - CAR);
          const h = p.y > 1.8 ? p.y - 1.8 : p.y < -3.4 ? -3.4 - p.y : 0;
          const a = Math.max(0, Math.abs(p.x) - (move === 'breath' ? HALF : HALF + 1));
          expect(Math.hypot(o, h, a), `${move} at ${warn}, bone ${i}: ${p.toArray().map((v) => v.toFixed(1))}`).toBeGreaterThan(flesh(i) * (move === 'coil' ? 0.6 : 0.85));
        }
      }
  });

  it('tells each by its outline: where the highest of her is, and which end of her it is, differ', () => {
    const seen = QUEEN_MOVES.map((move) => {
      const j = lay(move, 0.8, 0);
      const up = j.filter((p) => p.y > -3);
      const top = Math.max(...up.map((p) => p.y));
      const head = j[0]!;
      return { move, top, head: head.y > -8, along: Math.abs(head.x), high: head.y };
    });
    const of = (m: string) => seen.find((s) => s.move === m)!;
    expect(of('slam').top).toBeGreaterThan(16);
    for (const m of ['spit', 'sweep', 'coil', 'breath', 'below']) expect(of(m).top, m).toBeLessThan(8);
    // no head to be seen in the two done with her tail
    expect(of('sweep').head).toBe(false);
    expect(of('coil').head).toBe(false);
    // off to one side, at the end of the car, or straight up beside them
    expect(of('spit').along).toBeGreaterThan(4);
    expect(of('breath').along).toBeGreaterThan(HALF + 4);
    expect(of('below').along).toBeLessThan(1);
    expect(of('below').high).toBeLessThan(0);
  });

  it('swells her throat for her breath and nothing else', () => {
    for (const move of QUEEN_MOVES) expect(shapeOf(move, 0.8, 0).swell > 1.4, move).toBe(move === 'breath');
    expect(swellAt(2, 1.6)).toBeGreaterThan(1.5);
    expect(swellAt(8, 1.6)).toBe(1);
  });
});

describe('her tail over the roofs', () => {
  it('goes by the middle of the mark when the warning is up, and by everybody it reaches once', () => {
    expect(tailAngle(0.5)).toBeCloseTo(0);
    const reach = Math.sqrt(TAIL.long ** 2 - TAIL.root ** 2);
    for (let a = -reach; a <= reach; a += 0.5) {
      let n = 0;
      for (let i = 1; i <= 37; i++) if (tailCrosses(a, 0, (i - 1) / 37, i / 37)) n++;
      expect(n, String(a)).toBe(1);
    }
    expect(tailCrosses(12, 0, 0, 1)).toBe(false);
  });
  it('is low enough to jump', () => {
    const j = lay('sweep', 1, 0.5);
    for (let i = count - 1; i > count - 4; i--) expect(j[i]!.y).toBeLessThan(1.2);
  });
});
