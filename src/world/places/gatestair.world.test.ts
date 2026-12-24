// The stair between Boot Hill's yard and the Mission Gate (boothill.ts `buildMissionGate`): an upper flight east off the
// terrace, a landing, a lower flight south along the foot of the butte. Since crag.ts put rock where its courses were,
// a body has to go up and down it, in the middle and close along either side, and not catch on that rock. Needs the bake.
import { beforeAll, describe, expect, it } from 'vitest';
import { footRunner } from '../../game/footrunner.node';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';

// (as boothill.ts has them)
const [GX, GZ, TD, RUN, LY] = [126.5, 238, 3.1, 0.3, 260] as const;

describe.skipIf(!hasBake())('the stair to the Mission Gate', () => {
  let w: HeadlessWorld;
  let way: (side: number) => { x: number; y: number; z: number }[];
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    const T = w.heightAt(GX + 0.1, GZ) + 0.05;
    const n1 = Math.round((T - LY) / 0.25);
    const x0 = GX + TD;
    const x1 = x0 + n1 * RUN;
    const cx = x1 + 1.5;
    const z1 = GZ + 1.5;
    let n2 = 0;
    for (; n2 < 60; n2++) if (LY - (n2 + 1) * 0.25 <= w.heightAt(cx, z1 + (n2 + 0.5) * RUN) + 0.05) break;
    const foot = z1 + n2 * RUN;
    // `side`: how far off the middle, to the walker's left going down
    way = (side) => [
      { x: x0 - 1.4, y: T, z: GZ - side },
      { x: x0, y: T, z: GZ - side },
      { x: (x0 + x1) / 2, y: (T + LY) / 2, z: GZ - side },
      { x: x1 + 0.2, y: LY, z: GZ - side },
      { x: cx + side, y: LY, z: GZ - side * 0.5 },
      { x: cx + side, y: LY, z: z1 },
      { x: cx + side, y: (LY + w.heightAt(cx, foot)) / 2, z: (z1 + foot) / 2 },
      { x: cx + side, y: w.heightAt(cx, foot + 0.3), z: foot + 0.3 },
      { x: cx + side * 0.5, y: w.heightAt(cx, foot + 2.2), z: foot + 2.2 },
    ];
  }, 900_000);

  const go = (points: { x: number; y: number; z: number }[]): string => {
    const body = footRunner(w.physics);
    w.physics.ensureTerrain(points[0]!);
    body.place(points[0]!.x, points[0]!.y, points[0]!.z, 0);
    for (const [n, p] of points.entries()) {
      let f = 0;
      for (; f < 600 && Math.hypot(p.x - body.pos.x, p.z - body.pos.z) > 0.35; f++) body.frame(1 / 60, Math.atan2(p.x - body.pos.x, p.z - body.pos.z), true);
      if (f >= 600 || Math.abs(body.pos.y - p.y) > 0.9) return `stopped short of point ${n} of ${points.length}: at ${body.pos.x.toFixed(1)}, ${body.pos.y.toFixed(1)}, ${body.pos.z.toFixed(1)}, wanted ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
    }
    return 'there';
  };

  for (const side of [0, 0.8, -0.8])
    it(`one can go down it and up again, ${side ? `${Math.abs(side)} m to the ${side > 0 ? 'left' : 'right'}` : 'in the middle'}`, () => {
      expect(go(way(side)), 'down').toBe('there');
      expect(go([...way(side)].reverse()), 'up').toBe('there');
    }, 300_000);

  it('nobody walks off its open sides', () => {
    const fell: string[] = [];
    const body = footRunner(w.physics);
    const mid = way(0);
    // (whoever is stuck where he is put falls off nothing: from every start he got somewhere)
    const stuck: string[] = [];
    for (let n = 1; n < 7; n++)
      for (const t of [0.25, 0.75])
        for (const turn of [-1, 1]) {
          const [a, b] = [mid[n]!, mid[n + 1]!];
          const [x, y, z] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
          w.physics.ensureTerrain({ x, y, z });
          body.place(x, y + 0.2, z, 0);
          const yaw = Math.atan2(b.x - a.x, b.z - a.z) + (turn * Math.PI) / 2;
          for (let f = 0; f < 150; f++) body.frame(1 / 60, yaw, true);
          // (down its own steps, along a side or by the lower flight, is no fall)
          const q = body.pos;
          if (Math.hypot(q.x - x, q.z - z) < 0.3) stuck.push(`${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
          const on = (q.x > mid[1]!.x - 3.4 && q.x < mid[4]!.x + 1.8 && Math.abs(q.z - GZ) < 1.9) || (Math.abs(q.x - mid[4]!.x) < 1.7 && q.z > GZ) || q.z > mid[7]!.z;
          if (!on && q.y < y - 1.4) fell.push(`from ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)} to ${body.pos.x.toFixed(1)}, ${body.pos.y.toFixed(1)}, ${body.pos.z.toFixed(1)}`);
        }
    expect(fell).toEqual([]);
    expect(stuck).toEqual([]);
  }, 300_000);

  it('nobody walks off the trail up the butte, on to the ledge that has no way back', () => {
    const fell: string[] = [];
    const body = footRunner(w.physics);
    // (its corners, in the middle of the way)
    for (const [x, y, z] of [[77, 287.7, 253], [75, 288.9, 251], [73, 290.3, 248], [72, 290.9, 244], [70.5, 291.8, 231], [71, 293.7, 227], [71.5, 294.8, 224], [73, 296, 222], [98, 307.4, 213]] as const) {
      w.physics.ensureTerrain({ x, y, z });
      let went = 0;
      for (let a = 0; a < 16; a++) {
        body.place(x, y + 0.2, z, 0);
        // (down the trail itself is no fall: only what is under the last ground he stood on)
        let stood = body.pos.y;
        for (let f = 0; f < 120 && body.pos.y > stood - 3; f++) {
          body.frame(1 / 60, (a * Math.PI) / 8, true);
          if (body.player.grounded) stood = body.pos.y;
        }
        went = Math.max(went, Math.hypot(body.pos.x - x, body.pos.z - z));
        if (body.pos.y <= stood - 3) fell.push(`from ${x}, ${y}, ${z}, heading ${a} of 16, to ${body.pos.x.toFixed(1)}, ${body.pos.y.toFixed(1)}, ${body.pos.z.toFixed(1)}`);
      }
      expect(went, `from ${x}, ${y}, ${z} he gets nowhere`).toBeGreaterThan(1);
    }
    expect(fell).toEqual([]);
  }, 300_000);
});
