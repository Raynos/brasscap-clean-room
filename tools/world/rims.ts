// Open rims along the roads: every 15 m of road within 60 m of a hitching
// post, a run with the stick held at every tenth degree, seven seconds each,
// through the real world with the real drifter, no browser. It says where he
// went over an edge, and what guard stood by.
//
//   npx tsx tools/world/rims.ts [--step 15] [--by 60] [--every 10] [--at x,z[,top]/x,z[,top]...] [--out file.json] [--world dir]
//
// It takes minutes, so it is no test: run it after a change to the rock, the
// roads or the guards (src/world/rails-hand.ts). The test that runs with the
// suite is the 720 from the posts (src/physics/rails.world.test.ts).
// With --at it starts at those places only (`top`: look for the ground under this height).
// Ends with status 1 if anyone went over.
import '../../docs/v3/checks/stub.ts';
import { writeFileSync } from 'node:fs';
import { RAPIER } from '../../src/physics/physics.ts';
import { footRunner } from '../../src/game/footrunner.node.ts';
import { RUNS } from '../../src/game/runs.node.ts';
import { POSTS, travelSpotAt } from '../../src/game/rpg/posts.ts';
import { headlessWorld } from '../../src/world/headless.node.ts';
import { HAND_RAILS } from '../../src/world/rails-hand.ts';
import { RAILS } from '../../src/world/rails-data.ts';
import { SHAFTS } from '../../src/world/mines.ts';
import { ROADS } from '../../src/world/roads.ts';

const arg = (n: string) => { const i = process.argv.indexOf(n); return i < 0 ? undefined : process.argv[i + 1]; };
const STEP = Number(arg('--step') ?? 15);
const BY = Number(arg('--by') ?? 60);
const EVERY = Number(arg('--every') ?? 10);
const DT = 1 / 60;

await RAPIER.init();
const w = await headlessWorld(arg('--world'));
const ph = w.physics;
const body = footRunner(ph);

interface Start { id: string; x: number; y: number; z: number }
const starts: Start[] = [];
const at = arg('--at');
if (at) {
  for (const one of at.split('/')) {
    const [x, z, top] = one.split(',').map(Number) as [number, number, number?];
    ph.ensureTerrain({ x, y: top ?? w.heightAt(x, z), z });
    ph.step();
    starts.push({ id: `(${x}, ${z})`, x, y: top === undefined ? w.heightAt(x, z) : ph.groundY(x, top, z, 9), z });
  }
} else {
  const posts = POSTS.map((p) => travelSpotAt(p.id, w.heightAt)).filter((p) => !!p);
  for (const road of ROADS) {
    // (from its first point, by the length along it; its height is followed metre by metre, for the ground's map has
    // the top of whatever rock hangs over a road)
    let left = 0;
    let high = w.heightAt(...road.pts[0]!);
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1]!;
      const [bx, bz] = road.pts[i]!;
      const len = Math.hypot(bx - ax, bz - az);
      const heights: number[] = [];
      for (let s = 0; s <= Math.ceil(len); s++) {
        const [x, z] = [ax + ((bx - ax) * Math.min(s, len)) / len, az + ((bz - az) * Math.min(s, len)) / len];
        ph.ensureTerrain({ x, y: high, z });
        if (s % 20 === 0) ph.step();
        const y = ph.groundY(x, high + 2, z, 6);
        if (y > high - 5) high = y;
        heights.push(high);
      }
      for (; left < len; left += STEP) {
        const x = ax + ((bx - ax) * left) / len;
        const z = az + ((bz - az) * left) / len;
        const y = heights[Math.round(left)]!;
        // a post on the same level: the town over a mine is no neighbour of it
        if (!posts.some((p) => Math.hypot(p.x - x, p.z - z) < BY && Math.abs(p.y - y) < 25)) continue;
        if (starts.some((s) => Math.hypot(s.x - x, s.z - z) < STEP / 2)) continue;
        starts.push({ id: `${road.id} (${x.toFixed(0)}, ${z.toFixed(0)})`, x, y, z });
      }
      left -= len;
    }
  }
}

/** The nearest guard to a footing, and how far off it is. */
function guardBy(x: number, y: number, z: number): string {
  let best = Infinity;
  let id = 'none';
  for (const s of [...RAILS, ...HAND_RAILS]) {
    if (Math.abs((s.a[1] + s.b[1]) / 2 - y) > 5) continue;
    const [dx, dz] = [s.b[0] - s.a[0], s.b[2] - s.a[2]];
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[2]) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(s.a[0] + dx * t - x, s.a[2] + dz * t - z);
    if (d < best) [best, id] = [d, s.id];
  }
  return best < 30 ? `${id} ${best.toFixed(1)} m` : 'none within 30 m';
}

interface Fall { from: string; deg: number; x: number; y: number; z: number; down: number }
const falls: Fall[] = [];
const missing: string[] = [];
const t0 = Date.now();
let runs = 0;
let shafts = 0;
for (const [i, s] of starts.entries()) {
  for (let deg = 0; deg < 360; deg += EVERY) {
    const yaw = (deg * Math.PI) / 180;
    ph.ensureTerrain(s);
    if (!body.place(s.x, s.y, s.z, yaw)) {
      missing.push(`${s.id}: could not stand at ${s.y.toFixed(1)}`);
      break;
    }
    runs++;
    const lip = body.pos.clone();
    let was = body.pos.y;
    let far: Fall | undefined;
    // on to the bottom, if he is in the air when the seven seconds are up
    for (let t = 0; t < RUNS.seconds + 3; t += DT) {
      const falling = was - body.pos.y >= RUNS.falling * DT;
      if (t >= RUNS.seconds && !falling) break;
      was = body.pos.y;
      ph.ensureTerrain(body.pos);
      body.frame(DT, yaw, true);
      if (was - body.pos.y < RUNS.falling * DT) lip.copy(body.pos);
      // (the first edge he goes over, and how deep it goes in the end: he may land on a ledge and go on)
      else if (!far && lip.y - body.pos.y > RUNS.fall) far = { from: s.id, deg, down: 0, x: +lip.x.toFixed(1), y: +lip.y.toFixed(1), z: +lip.z.toFixed(1) };
      if (far) far.down = Math.max(far.down, +(far.y - body.pos.y).toFixed(1));
    }
    body.frame(DT, yaw, false);
    if (!far) continue;
    // (no lift is built here, nor the gates that stand at a shaft's mouth in the game)
    if (SHAFTS.some((q) => Math.hypot(q.x - far!.x, q.z - far!.z) < q.r + 1.5)) shafts++;
    else falls.push(far);
  }
  if (i % 10 === 9) console.log(`${i + 1} of ${starts.length} starts, ${falls.length} falls, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// one opening, one line: the footings within four metres of each other
const groups: Fall[][] = [];
for (const f of falls) {
  const g = groups.find((q) => q.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < 4 && Math.abs(o.y - f.y) < 4));
  if (g) g.push(f);
  else groups.push([f]);
}
groups.sort((a, b) => b.length - a.length);
for (const m of missing) console.log(m);
for (const g of groups) {
  const [x0, x1, z0, z1] = [Math.min(...g.map((f) => f.x)), Math.max(...g.map((f) => f.x)), Math.min(...g.map((f) => f.z)), Math.max(...g.map((f) => f.z))];
  const mid = g[g.length >> 1]!;
  console.log(`${String(g.length).padStart(3)} over by (${x0}..${x1}, ${mid.y}, ${z0}..${z1}), down ${Math.max(...g.map((f) => f.down))} m; guard ${guardBy(mid.x, mid.y, mid.z)}; from ${[...new Set(g.map((f) => f.from))].slice(0, 3).join(', ')} at ${g.slice(0, 5).map((f) => f.deg).join(', ')} deg`);
}
console.log(`${starts.length} starts, ${missing.length} without footing, ${runs} runs, ${falls.length} went over at ${groups.length} places, ${shafts} into a shaft (gated in the game), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const out = arg('--out');
if (out) writeFileSync(out, `[\n${falls.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`);
process.exit(falls.length ? 1 : 0);
