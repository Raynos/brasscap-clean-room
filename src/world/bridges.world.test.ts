// No guard of the rims lies across a bridge or a road. hand-draw-13 and -14 (rails-hand.ts) stood over the planks at the
// Boot Hill end of the coach bridge: on foot and in the saddle one was stopped there, on the only road, and got by only
// with a jump. And the draw road's west end went along a bank nobody could stand on, with the scan's rocks over it: it
// has a timber shelf now (crossings.ts `drawShelf`). The walks need the bake.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { footRunner } from '../game/footrunner.node';
import { mareRunner } from '../game/marerunner.node';
import type { Runner } from '../game/runs.node';
import { RAPIER } from '../physics/physics';
import { RouteMap } from '../ui/map/route';
import { hasBake, headlessWorld, type HeadlessWorld } from './headless.node';
import { SHELF } from './places/crossings';
import { RAILS } from './rails-data';
import { HAND_RAILS } from './rails-hand';
import { clearOfDecks, DECKS, UNBUILT } from './rails-logic';
import { ROADS } from './roads';

/** No way for a horse: stairs, the footpath to the tower, the planks and wire of the Longrope and the gulch. */
const ON_FOOT = new Set(['longrope_path', 'bench_trail', 'hill_stair_path', 'longrope', 'gulch']);
const GUARDS = [...RAILS.filter((s) => !UNBUILT.has(s.id)), ...HAND_RAILS];

describe('the guards at the bridges', () => {
  it('leaves out what lies over a deck, and nothing else', () => {
    const cut = GUARDS.filter((s) => clearOfDecks(s) !== s).map((s) => s.id);
    expect(cut).toEqual(['hand-draw-13', 'hand-draw-14', 'hand-lazy_k-5']);
    // what is left beside the deck still shuts the rim
    const left = clearOfDecks(HAND_RAILS.find((s) => s.id === 'hand-draw-13')!)!;
    expect(left.a).toEqual([102.4, 250.05, 174.2]);
    expect(Math.hypot(left.b[0]! - left.a[0]!, left.b[2]! - left.a[2]!)).toBeGreaterThan(0.5);
    expect(clearOfDecks(HAND_RAILS.find((s) => s.id === 'hand-draw-14')!)).toBeNull();
  });
});

describe.skipIf(!hasBake())('the coach bridge and the draw road', () => {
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

  /** From point to point with the stick held; how it ended. */
  const along = (r: Runner, pts: readonly (readonly [number, number])[]): string => {
    const [x0, z0] = pts[0]!;
    w.physics.ensureTerrain({ x: x0, y: w.heightAt(x0, z0), z: z0 });
    r.place(x0, w.heightAt(x0, z0) + 0.2, z0, Math.atan2(pts[1]![0] - x0, pts[1]![1] - z0));
    for (const [x, z] of pts)
      // (at a canter she takes a corner wide)
      for (let f = 0; Math.hypot(x - r.pos.x, z - r.pos.z) > (r.radius > 0.45 ? 2.5 : 1.1); f++) {
        if (f % 30 === 0) w.physics.ensureTerrain(r.pos);
        r.frame(1 / 60, Math.atan2(x - r.pos.x, z - r.pos.z), true);
        if (f > 420 || r.pos.y < 249) return `${r.pos.y < 249 ? 'fell' : 'stopped'} on the way to ${x}, ${z}: at ${r.pos.x.toFixed(1)}, ${r.pos.y.toFixed(1)}, ${r.pos.z.toFixed(1)}`;
      }
    return 'there';
  };

  // hand-lazy_k-5 lay across its south landing: in quest 3 everybody ran into a fence at the end of the bridge, and only a jump helped
  it('the drifter gets over the Longrope both ways without a jump', () => {
    const r = footRunner(w.physics);
    const line: [number, number][] = [[375.6, 76.9], [391.5, 115.9], [406.6, 152.8], [421.7, 189.8], [432.9, 217.3], [437.6, 228.9]];
    const got: string[] = [];
    for (const way of [line, [...line].reverse()]) {
      const [x0, z0] = way[0]!;
      w.physics.ensureTerrain({ x: x0, y: 251, z: z0 }, 60);
      r.place(x0, w.physics.groundY(x0, 252.5, z0, 8), z0, 0);
      let at = 'there';
      for (const [x, z] of way.slice(1)) {
        for (let f = 0; Math.hypot(x - r.pos.x, z - r.pos.z) > 0.6; f++) {
          if (f % 30 === 0) w.physics.ensureTerrain(r.pos);
          r.frame(1 / 60, Math.atan2(x - r.pos.x, z - r.pos.z), true);
          if (f < 700 && r.pos.y > 235) continue;
          at = `stopped on the way to ${x}, ${z}: at ${r.pos.x.toFixed(1)}, ${r.pos.y.toFixed(1)}, ${r.pos.z.toFixed(1)}`;
          break;
        }
        if (at !== 'there') break;
      }
      got.push(at);
    }
    r.leave?.();
    expect(got).toEqual(['there', 'there']);
  }, 600_000);

  for (const [who, make] of [
    ['the drifter', () => footRunner(w.physics)],
    ['the mare', () => mareRunner(w.physics, w.heightAt)],
  ] as const)
    it(`${who} gets along the west end of the draw road both ways, by the paint and by the map's marker, and not over its edge`, () => {
      const r = make();
      const map = new RouteMap(Uint8Array.from(gunzipSync(readFileSync(new URL('../../public/map/routes.bin', import.meta.url)))).buffer);
      const at = (x: number, z: number) => ({ x, y: w.heightAt(x, z), z });
      const lines: Record<string, [number, number][]> = {
        paint: ROADS.find((q) => q.id === 'draw_road')!.pts.filter(([x]) => x < 90),
        marker: map.path(at(82, 67), at(35, 38), () => true)!.pts.map((p): [number, number] => [p.x, p.z]),
      };
      const got: Record<string, string> = {};
      for (const [k, pts] of Object.entries(lines)) {
        got[`${k}, west`] = along(r, pts);
        got[`${k}, east`] = along(r, [...pts].reverse());
      }
      // held against the outer edge for two seconds, straight out and slantwise
      for (let i = 0; i + 1 < SHELF.length; i++)
        for (const t of [0, 0.33, 0.66])
          for (const turn of [0, 0.7, -0.7]) {
            const [a, b] = [SHELF[i]!, SHELF[i + 1]!];
            const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            if (x > 60 || x < 38) continue;
            const yaw = Math.atan2(b[1] - a[1], a[0] - b[0]) + turn;
            r.place(x, w.physics.groundY(x, w.heightAt(x, z) + 7, z, 9) + 0.1, z, yaw);
            for (let f = 0; f < 120; f++) r.frame(1 / 60, yaw, true);
            if (r.pos.y < 249) got[`out at ${x.toFixed(1)}, ${z.toFixed(1)}, ${turn}`] = 'fell';
          }
      r.leave?.();
      expect(Object.entries(got).filter(([, v]) => v !== 'there')).toEqual([]);
    }, 600_000);

  // Every road and every bridge of the map, both ways, with the real body and no jump. Two fences lay across the only
  // road in one night, each found by hand. One goes down the middle, and where that is shut a quarter of the width to
  // either side, as somebody does who sees a trough in his way; where all three are shut, the road is.
  const WAYS: { id: string; pts: [number, number][]; w: number; mare: boolean }[] = [
    ...ROADS.map((r) => ({ id: r.id, pts: r.pts, w: r.width, mare: !ON_FOOT.has(r.id) })),
    ...DECKS.map((k) => {
      const len = Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1]);
      const [ux, uz] = [(k.b[0] - k.a[0]) / len, (k.b[1] - k.a[1]) / len];
      return { id: `${k.id} bridge`, pts: [[k.a[0] - ux, k.a[1] - uz], [k.b[0] + ux, k.b[1] + uz]] as [number, number][], w: k.half, mare: !ON_FOOT.has(k.id) };
    }),
  ];
  for (const [who, make] of [
    ['the drifter', () => footRunner(w.physics)],
    ['the mare', () => mareRunner(w.physics, w.heightAt)],
  ] as const)
    it(`${who} gets along every road and over every bridge of the map, both ways, without a jump`, () => {
      const r = make();
      const DT = 1 / 30;
      // (at a canter she takes a corner wide, and went round and round a mark she had to touch)
      const near = who === 'the mare' ? 3 : 1.6;
      const shut: string[] = [];
      let metres = 0;
      for (const way of WAYS) {
        if (who === 'the mare' && !way.mare) continue;
        for (const back of [false, true]) {
          const line = back ? [...way.pts].reverse() : way.pts;
          const at: number[] = [0];
          for (let i = 1; i < line.length; i++) at.push(at[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
          const len = at[at.length - 1]!;
          /** The point `m` metres along, `side` metres off. */
          const point = (m: number, side: number): [number, number] => {
            let i = 1;
            while (i < line.length - 1 && at[i]! < m) i++;
            const [[ax, az], [bx, bz]] = [line[i - 1]!, line[i]!];
            const l = at[i]! - at[i - 1]!;
            const t = Math.min(1, Math.max(0, (m - at[i - 1]!) / l));
            return [ax + (bx - ax) * t - ((bz - az) / l) * side, az + (bz - az) * t + ((bx - ax) / l) * side];
          };
          const inside = (m: number) => point(m, 0).every((v) => v > 8 && v < 492);
          let m = 0;
          while (m < len && !inside(m)) m += 0.5;
          let end = len;
          while (end > m && !inside(end)) end -= 0.5;
          const lanes = [0, way.w / 4, -way.w / 4];
          let lane = 0;
          let stuckAt = -9;
          const set = () => {
            const [x, z] = point(m, lanes[lane]!);
            const y = w.heightAt(x, z);
            w.physics.ensureTerrain({ x, y, z });
            const g = w.physics.groundY(x, y + 1.6, z, 6);
            const [tx, tz] = point(m + 2, lanes[lane]!);
            r.place(x, (g > -Infinity ? g : y) + 0.05, z, Math.atan2(tx - x, tz - z));
          };
          set();
          let best = m;
          let still = 0;
          for (let f = 0; m < end - 0.6; f++) {
            if (f % 15 === 0) w.physics.ensureTerrain(r.pos);
            const [x, z] = point(m + 1.6, lanes[lane]!);
            r.frame(DT, Math.atan2(x - r.pos.x, z - r.pos.z), true);
            while (m < end && Math.hypot(point(m + 1.6, lanes[lane]!)[0] - r.pos.x, point(m + 1.6, lanes[lane]!)[1] - r.pos.z) < near) (m += 0.1), (metres += 0.1);
            if (m > best + 0.3) (best = m), (still = 0);
            else if ((still += DT) > 1.2) {
              if (Math.abs(m - stuckAt) > 4) (stuckAt = m), (lane = -1);
              if (++lane < lanes.length) m = Math.max(0, stuckAt - 3);
              else {
                shut.push(`${way.id}${back ? ' back' : ''} at ${r.pos.x.toFixed(1)}, ${r.pos.y.toFixed(1)}, ${r.pos.z.toFixed(1)}`);
                lane = 0;
                m = Math.min(end, stuckAt + 5);
              }
              best = m;
              still = 0;
              set();
            }
          }
        }
      }
      r.leave?.();
      expect(shut).toEqual([]);
      expect(metres).toBeGreaterThan(2000);
    }, 600_000);

  it('no guard crosses the middle of a marked road or trail', () => {
    const over: string[] = [];
    for (const g of GUARDS) {
      const s = clearOfDecks(g);
      if (!s) continue;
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
