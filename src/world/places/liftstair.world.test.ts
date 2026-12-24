// The first stairs in the game: down off the back of the Halt's platform, and up to the Long Drop's cage. A newcomer
// stepped through a hand rail that was only drawn, off the landing beside the head of the stair, and was half a
// minute under the platform finding the way up again. Rails there hold, and the way between them is open both ways.
import { beforeAll, describe, expect, it } from 'vitest';
import { footRunner } from '../../game/footrunner.node';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';
import { LONG_DROP, PLATFORM } from '../place-data';
import { nearestTrackS, trackFrame } from '../rail';

type P = { x: number; y: number; z: number };

describe.skipIf(!hasBake())('the way from the Halt to the lift', () => {
  let w: HeadlessWorld;
  const f = trackFrame(nearestTrackS(264, 206));
  const deck = f.y + PLATFORM.floor;
  const at = (x: number, z: number, y = deck): P => ({ x: f.x + x * f.tz + z * f.tx, z: f.z - x * f.tx + z * f.tz, y });
  const { x: X, z: Z, bottom: Y } = LONG_DROP;
  let up: P[];
  let way: P[];
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    const landing = { x: X, y: Y - 2.16, z: Z + 5.7 };
    way = [at(-12.9, -7.4), at(-15, -6.6), at(-15.6, -6), landing, { x: X, y: Y, z: Z + 2.3 }, { x: X, y: Y, z: Z + 0.6 }];
    // (and up from under the platform, where one is who went down there)
    up = [{ x: X - 1.15, y: w.heightAt(X - 1.15, Z + 11.4), z: Z + 11.4 }, { x: X - 1.15, y: Y - 2.16, z: Z + 6.3 }, landing, { x: X, y: Y, z: Z + 2.3 }, { x: X, y: Y, z: Z + 0.6 }];
  }, 900_000);

  const go = (points: P[]): string => {
    const body = footRunner(w.physics);
    w.physics.ensureTerrain(points[0]!);
    body.place(points[0]!.x, points[0]!.y, points[0]!.z, 0);
    for (const [n, p] of points.entries()) {
      let t = 0;
      for (; t < 600 && Math.hypot(p.x - body.pos.x, p.z - body.pos.z) > 0.35; t++) body.frame(1 / 60, Math.atan2(p.x - body.pos.x, p.z - body.pos.z), true);
      if (t >= 600 || Math.abs(body.pos.y - p.y) > 0.9) return `stopped short of point ${n}: at ${body.pos.x.toFixed(1)}, ${body.pos.y.toFixed(1)}, ${body.pos.z.toFixed(1)}, wanted ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
    }
    return 'there';
  };

  it('is open, there and back', () => {
    expect(go(way), 'to the cage').toBe('there');
    expect(go([...way].reverse()), 'back to the platform').toBe('there');
    expect(go(up), 'up from the ground').toBe('there');
    expect(go([...up].reverse()), 'down to the ground').toBe('there');
  }, 300_000);

  it('nobody runs off the side of any of it', () => {
    const fell: string[] = [];
    const body = footRunner(w.physics);
    // the three flights, the landing between them and the lift's own, as pieces of ground: is somebody over one of them?
    const s = Math.hypot(f.tx, f.tz);
    const over = (q: P): boolean => {
      const [x, z] = [q.x - X, q.z - Z];
      const u = -((q.x - f.x) * f.tz - (q.z - f.z) * f.tx) / s + PLATFORM.x0;
      const v = ((q.x - f.x) * f.tx + (q.z - f.z) * f.tz) / s;
      const [stage, lift, land, low, west] = [Math.abs(x) < 2.35 && Math.abs(z) < 2.35, Math.abs(x) < 1.3 && z > 2 && z < 5.2, x > -2 && x < 1.3 && z > 4.9 && z < 6.7, Math.abs(x + 1.15) < 0.9 && z > 6.5, u < 2 && Math.abs(v + 6) < 1.2];
      return stage || lift || land || low || west || u < 0 || z > 10.2; // (on the ground at the foot of it)
    };
    const starts: P[] = [];
    for (const x of [-1.6, 0, 1.6]) for (const z of [-1.2, 0.4, 1.7]) starts.push({ x: X + x, y: Y, z: Z + z });
    for (const z of [2.8, 3.8, 4.7]) starts.push({ x: X, y: Y - ((z - 2.3) / 0.34) * 0.24, z: Z + z });
    for (const x of [-1.4, 0]) for (const z of [5.4, 6]) starts.push({ x: X + x, y: Y - 2.16, z: Z + z });
    for (const z of [7.2, 8]) starts.push({ x: X - 1.15, y: Y - 2.16 - ((z - 6.62) / 0.34) * 0.24, z: Z + z });
    for (const u of [0.4, 1]) starts.push(at(PLATFORM.x0 - u, -6, deck - (u / 0.34) * 0.22));
    // (whoever is stuck where he is put falls off nothing: from every start he got somewhere)
    for (const p of starts) {
      let went = 0;
      for (let i = 0; i < 16; i++) {
        w.physics.ensureTerrain(p);
        body.place(p.x, p.y + 0.3, p.z, 0);
        for (let t = 0; t < 150; t++) {
          body.frame(1 / 60, (i * Math.PI) / 8, true);
          went = Math.max(went, Math.hypot(body.pos.x - p.x, body.pos.z - p.z));
          if (over(body.pos)) continue;
          fell.push(`from ${(p.x - X).toFixed(1)}, ${(p.z - Z).toFixed(1)} going ${i * 22.5} degrees: ${(body.pos.x - X).toFixed(1)}, ${(body.pos.y - Y).toFixed(1)}, ${(body.pos.z - Z).toFixed(1)}`);
          break;
        }
      }
      expect(went, `from ${(p.x - X).toFixed(1)}, ${(p.z - Z).toFixed(1)} he gets nowhere`).toBeGreaterThan(1);
    }
    expect(fell).toEqual([]);
  }, 300_000);
});
