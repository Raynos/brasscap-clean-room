// The stair down the canyon wall from the drain level to the river (mines-north.ts `drainMouth`): six flights in two
// lanes. Quests 11 to 13 go over it. Its rails were only drawn along the inner flights, and a drifter who cut the
// corner slid off the upper end of one and fell five metres. Needs the bake.
import { beforeAll, describe, expect, it } from 'vitest';
import { footRunner } from '../../game/footrunner.node';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';

// (as mines-north.ts has them: the mouth, the stair head, the two lanes)
const O = { x: 355.7, z: 123.5, y: 42.75, yaw: 0.75 };
const HEAD = -2.45;
const LANES = [3.0, 1.6];
const FLIGHTS = 6;
const at = (lx: number, lz: number): [number, number] => [O.x + lx * Math.cos(O.yaw) + lz * Math.sin(O.yaw), O.z - lx * Math.sin(O.yaw) + lz * Math.cos(O.yaw)];

describe.skipIf(!hasBake())('the stair to the drain level', () => {
  let w: HeadlessWorld;
  let rise = 0;
  let turn = 0;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    rise = (O.y - w.heightAt(...at(HEAD, LANES[1]!))) / FLIGHTS;
    turn = HEAD - Math.ceil(rise / 0.25) * 0.32;
  }, 900_000);

  /** A place on flight `i` (0 the top one), `t` of the way down it. */
  const on = (i: number, t: number): { x: number; y: number; z: number } => {
    const [from, to] = i % 2 ? [turn, HEAD] : [HEAD, turn];
    const [x, z] = at(from + (to - from) * t, LANES[i % 2]!);
    return { x, y: O.y - (i + t) * rise, z };
  };

  it('nobody who runs at the side of a flight goes over it', () => {
    const body = footRunner(w.physics);
    const fell: string[] = [];
    // (whoever is stuck where he is put falls off nothing: from every start he got somewhere)
    const went = new Map<string, number>();
    for (let i = 0; i < FLIGHTS; i++)
      for (const t of [0.06, 0.2, 0.4, 0.6, 0.8, 0.94])
        for (const lean of [-0.6, 0, 0.6])
          for (const side of [0, Math.PI]) {
            const p = on(i, t);
            const yaw = O.yaw + side + lean;
            w.physics.ensureTerrain(p);
            body.place(p.x, p.y, p.z, yaw);
            const y0 = body.pos.y;
            let last = y0;
            let drop = 0;
            for (let f = 0; f < 90; f++) {
              body.frame(1 / 60, yaw, true);
              // (down the steps is no fall: they go 0.75 m down for each metre along)
              drop = Math.max(drop, last - body.pos.y);
              if (f % 10 === 9) last = body.pos.y;
            }
            const from = `flight ${i} at ${t}`;
            went.set(from, Math.max(went.get(from) ?? 0, Math.hypot(body.pos.x - p.x, body.pos.z - p.z)));
            if (drop > 1.3) fell.push(`flight ${i} at ${t}, yaw ${yaw.toFixed(2)}: from ${y0.toFixed(1)} to ${body.pos.y.toFixed(1)}`);
          }
    expect(fell).toEqual([]);
    expect([...went].filter(([, d]) => d < 0.5)).toEqual([]);
  }, 300_000);

  it('one can walk it from the river to the top, and down again', () => {
    const way = [on(5, 1)];
    for (let i = FLIGHTS - 1; i >= 0; i--) {
      way.push(on(i, 0.5), on(i, 0));
      // round the turn, on its landing
      if (i > 0) {
        const lx = (i % 2 ? turn : HEAD) + (i % 2 ? -0.7 : 0.7);
        for (const lane of [LANES[i % 2]!, LANES[(i - 1) % 2]!]) {
          const [x, z] = at(lx, lane);
          way.push({ x, y: O.y - i * rise, z });
        }
      }
    }
    const [tx, tz] = at(HEAD + 1.2, LANES[0]!);
    way.push({ x: tx, y: O.y, z: tz });

    const go = (points: typeof way): string => {
      const body = footRunner(w.physics);
      w.physics.ensureTerrain(points[0]!);
      body.place(points[0]!.x, points[0]!.y, points[0]!.z, 0);
      for (const [n, p] of points.entries()) {
        let f = 0;
        for (; f < 480 && Math.hypot(p.x - body.pos.x, p.z - body.pos.z) > 0.35; f++) body.frame(1 / 60, Math.atan2(p.x - body.pos.x, p.z - body.pos.z), true);
        if (f >= 480 || Math.abs(body.pos.y - p.y) > 0.9) return `stopped short of point ${n} of ${points.length}: at ${body.pos.x.toFixed(1)}, ${body.pos.y.toFixed(1)}, ${body.pos.z.toFixed(1)}, wanted ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
      }
      return 'there';
    };
    expect(go(way)).toBe('there');
    expect(go([...way].reverse())).toBe('there');
  }, 300_000);
});
