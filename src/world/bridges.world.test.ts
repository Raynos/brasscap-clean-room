// No guard of the rims lies across a bridge or a road. hand-draw-13 and -14 (rails-hand.ts) stood over the planks at the
// Boot Hill end of the coach bridge: on foot and in the saddle one was stopped there, on the only road, and got by only
// with a jump. The walks need the bake.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { footRunner } from '../game/footrunner.node';
import { mareRunner } from '../game/marerunner.node';
import type { Runner } from '../game/runs.node';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from './headless.node';
import { RAILS } from './rails-data';
import { HAND_RAILS } from './rails-hand';
import { clearOfDecks, UNBUILT } from './rails-logic';
import { ROADS } from './roads';

const GUARDS = [...RAILS.filter((s) => !UNBUILT.has(s.id)), ...HAND_RAILS];

describe('the guards at the bridges', () => {
  it('leaves out what lies over a deck, and nothing else', () => {
    const cut = GUARDS.filter((s) => clearOfDecks(s) !== s).map((s) => s.id);
    expect(cut).toEqual(['hand-draw-13', 'hand-draw-14']);
    // what is left beside the deck still shuts the rim
    const left = clearOfDecks(HAND_RAILS.find((s) => s.id === 'hand-draw-13')!)!;
    expect(left.a).toEqual([102.4, 250.05, 174.2]);
    expect(Math.hypot(left.b[0]! - left.a[0]!, left.b[2]! - left.a[2]!)).toBeGreaterThan(0.5);
    expect(clearOfDecks(HAND_RAILS.find((s) => s.id === 'hand-draw-14')!)).toBeNull();
  });
});

/**
 * Rim rocks of the scan that lie over the painted line of the draw road's west end, where it goes along a steep bank:
 * looked at by numbers only. Not settled yet whether they shut it; no new one may join them.
 */
const OPEN_QUESTION = ['draw-19', 'draw-20', 'draw-38'];

describe.skipIf(!hasBake())('the coach bridge', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    vi.stubGlobal('location', { search: '' }); // (horse.ts reads its cheat switch there)
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  /** Along the bridge `side` metres off its middle, from the toll ramp to Boot Hill's end or back. */
  const cross = (r: Runner, side: number, back: boolean): string => {
    const [ux, uz] = [-Math.SQRT1_2, Math.SQRT1_2];
    const at = (l: number): [number, number] => [139 + ux * l - uz * side, 133 + uz * l + ux * side];
    const [from, to] = back ? [at(60.5), at(-2)] : [at(-2), at(60.5)];
    const yaw = Math.atan2(to[0] - from[0], to[1] - from[1]);
    w.physics.ensureTerrain({ x: from[0], y: 252, z: from[1] });
    r.place(from[0], 252, from[1], yaw);
    for (let f = 0; f < 2400; f++) {
      if (Math.hypot(to[0] - r.pos.x, to[1] - r.pos.z) < 1) return 'there';
      if (f % 30 === 0) w.physics.ensureTerrain(r.pos);
      r.frame(1 / 60, Math.atan2(to[0] - r.pos.x, to[1] - r.pos.z), true);
    }
    return `stopped at ${r.pos.x.toFixed(1)}, ${r.pos.y.toFixed(1)}, ${r.pos.z.toFixed(1)}`;
  };

  for (const [who, make] of [
    ['the drifter', () => footRunner(w.physics)],
    ['the mare', () => mareRunner(w.physics, w.heightAt)],
  ] as const)
    it(`${who} gets over it both ways without a jump`, () => {
      const r = make();
      const got: Record<string, string> = {};
      for (const side of [-1.2, 0, 1.2]) for (const back of [false, true]) got[`${side} ${back ? 'back' : 'out'}`] = cross(r, side, back);
      r.leave?.();
      expect(Object.entries(got).filter(([, v]) => v !== 'there')).toEqual([]);
    }, 600_000);

  it('no other guard crosses the middle of a marked road or trail', () => {
    const over: string[] = [];
    for (const g of GUARDS) {
      const s = clearOfDecks(g);
      if (!s || OPEN_QUESTION.includes(s.id)) continue;
      const [ax, az, bx, bz] = [s.a[0]!, s.a[2]!, s.b[0]!, s.b[2]!];
      for (const r of ROADS)
        for (let i = 0; i + 1 < r.pts.length; i++) {
          const [[cx, cz], [dx, dz]] = [r.pts[i]!, r.pts[i + 1]!];
          const den = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
          if (Math.abs(den) < 1e-9) continue;
          const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / den;
          const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den;
          if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const [x, z, y] = [ax + (bx - ax) * t, az + (bz - az) * t, s.a[1]! + (s.b[1]! - s.a[1]!) * t];
          // (the paint lies on the top of the ground: a guard of a storey under or over it is another place)
          if (Math.abs(w.heightAt(x, z) - y) < 2) over.push(`${g.id} over ${r.id} at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
        }
    }
    expect(over).toEqual([]);
  });
});
