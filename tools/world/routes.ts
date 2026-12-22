// The 80 routes: from every hitching post, eight straight runs of seven
// seconds through the real world with the real drifter, no browser. For a
// change to the rock: run it before and after, and compare.
//
//   npx tsx tools/world/routes.ts [--out file.json] [--against file.json] [--world dir]
//
// A route "stops" when he makes under a fifth of his pace for half a second.
// With --against it lists every route that stops now and did not then, that no
// longer starts, or that falls more than 3 m further than it did.
import '../../docs/v3/checks/stub.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { input } from '../../src/input/index.ts';
import { RAPIER } from '../../src/physics/physics.ts';
import { headlessWorld } from '../../src/world/headless.node.ts';
import { Player } from '../../src/game/player.ts';
import { POSTS, travelSpotAt } from '../../src/game/rpg/posts.ts';

const arg = (n: string) => { const i = process.argv.indexOf(n); return i < 0 ? undefined : process.argv[i + 1]; };
const DT = 1 / 60;
await RAPIER.init();
const w = await headlessWorld(arg('--world'));
const ph = w.physics;
const pl = new Player(ph, new THREE.Scene());
const frame = (yaw: number) => { input.beginFrame(DT); pl.update(DT, yaw); ph.step(); input.endFrame(); };

interface Route { id: string; started: boolean; dist: number; stopped: number | null; at: number[]; fell: number; trail: number[] }
const out: Route[] = [];
for (const p of POSTS as readonly { id: string }[]) {
  for (let k = 0; k < 8; k++) {
    const yaw = (k * Math.PI) / 4 + 0.13;
    const at = travelSpotAt(p.id, w.heightAt)!;
    ph.ensureTerrain({ x: at.x, y: at.y, z: at.z });
    pl.teleport(at.x, at.y, at.z, yaw);
    pl.vel.set(0, 0, 0);
    pl.mode = 'move';
    input.inject.move(0, 0);
    for (let i = 0; i < 150 && !(i > 20 && pl.grounded); i++) frame(yaw);
    const r: Route = { id: `${p.id}/${k}`, started: pl.grounded, dist: 0, stopped: null, at: [], fell: 0, trail: [] };
    out.push(r);
    if (!pl.grounded) continue;
    const x0 = pl.pos.x, z0 = pl.pos.z;
    let lo = pl.pos.y, stuck = 0;
    const y0 = lo;
    input.inject.move(0, 1);
    for (let t = 0; t < 7; t += DT) {
      const bx = pl.pos.x, bz = pl.pos.z;
      ph.ensureTerrain(pl.pos);
      frame(yaw);
      lo = Math.min(lo, pl.pos.y);
      // (where he set his feet, for tools/world/pins.ts)
      const n = r.trail.length;
      if (pl.grounded && (!n || Math.hypot(pl.pos.x - r.trail[n - 3]!, pl.pos.z - r.trail[n - 1]!) > 2)) r.trail.push(...[pl.pos.x, pl.pos.y, pl.pos.z].map((v) => +v.toFixed(1)));
      const moved = Math.hypot(pl.pos.x - bx, pl.pos.z - bz) / DT;
      if (t > 0.3 && moved < 5.4 * 0.2 && pl.grounded) stuck += DT;
      else stuck = Math.max(0, stuck - DT * 2);
      if (stuck > 0.5) { r.stopped = +t.toFixed(1); break; }
    }
    r.dist = +Math.hypot(pl.pos.x - x0, pl.pos.z - z0).toFixed(1);
    r.at = [pl.pos.x, pl.pos.y, pl.pos.z].map((v) => +v.toFixed(1));
    r.fell = +(y0 - lo).toFixed(1);
  }
}
input.inject.move(0, 0);
console.log(`routes ${out.length}, started ${out.filter((r) => r.started).length}, stopped ${out.filter((r) => r.stopped !== null).length}, metres ${out.reduce((s, r) => s + r.dist, 0).toFixed(0)}`);
const file = arg('--out');
if (file) writeFileSync(file, `[\n${out.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
const was = arg('--against');
if (was) {
  const old = new Map((JSON.parse(readFileSync(was, 'utf8')) as Route[]).map((r) => [r.id, r]));
  let worse = 0;
  for (const r of out) {
    const o = old.get(r.id);
    if (!o) continue;
    const why = [
      o.started && !r.started && 'never starts',
      o.stopped === null && r.stopped !== null && `stops at ${r.stopped} s`,
      r.fell > o.fell + 3 && `falls ${r.fell} m (was ${o.fell})`,
      r.stopped === null && r.dist < o.dist * 0.7 && `goes ${r.dist} m (was ${o.dist})`,
    ].filter(Boolean);
    if (why.length) { worse++; console.log(`  worse: ${r.id} ${why.join(', ')} at ${r.at}`); }
  }
  console.log(`${worse} routes worse than ${was}`);
}
process.exit(0);
