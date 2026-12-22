import './stub.ts';
import * as THREE from 'three';
import { input } from '../../../src/input/index.ts';
import { QUERY_WORLD_ONLY, RAPIER } from '../../../src/physics/physics.ts';
import { headlessWorld } from '../../../src/world/headless.node.ts';
import { Player } from '../../../src/game/player.ts';
import { POSTS, travelSpotAt } from '../../../src/game/rpg/posts.ts';

const DT = 1 / 60;
await RAPIER.init();
const w = await headlessWorld();
const ph = w.physics;
const pl = new Player(ph, new THREE.Scene());
pl.mode = 'move';
const o = new THREE.Vector3(), d = new THREE.Vector3();
const down = new THREE.Vector3(0, -1, 0);
function frame(yaw: number) {
  input.beginFrame(DT); pl.update(DT, yaw); ph.step(); input.endFrame();
}
interface Snag { post: string; deg: number; x: number; y: number; z: number; secs: number; h: number; ang: number; width: number; }
const snags: Snag[] = [];
let runs = 0, total = 0, stuckAll = 0;
const SECS = 7;
for (const p of POSTS as any[]) {
  for (let k = 0; k < 8; k++) {
    const yaw = (k * Math.PI) / 4 + 0.13;
    const at = travelSpotAt(p.id, w.heightAt)!;
    const x = at.x, z = at.z, y0 = at.y;
    ph.ensureTerrain({ x, y: y0, z });
    pl.teleport(x, y0 + 0.05, z, yaw, false);
    pl.vel.set(0, 0, 0); pl.mode = 'move';
    input.inject.move(0, 0);
    for (let i = 0; i < 20; i++) frame(yaw);
    if (!pl.grounded) continue;
    runs++;
    input.inject.move(0, 1);
    let stuck = 0, ended = false;
    for (let t = 0; t < SECS && !ended; t += DT) {
      const bx = pl.pos.x, bz = pl.pos.z;
      ph.ensureTerrain(pl.pos);
      frame(yaw);
      const fwd = ((pl.pos.x - bx) * Math.sin(yaw) + (pl.pos.z - bz) * Math.cos(yaw)) / DT;
      const moved = Math.hypot(pl.pos.x - bx, pl.pos.z - bz) / DT;
      total += DT;
      if (t > 0.3 && moved < 5.4 * 0.2 && pl.grounded) { stuck += DT; stuckAll += DT; } else stuck = Math.max(0, stuck - DT * 2);
      if (stuck > 0.5) {
        // what stopped them: height of it, the angle off square, how far to its nearest end
        const dx = Math.sin(yaw), dz = Math.cos(yaw);
        let h = 0;
        for (let hh = 0.1; hh < 4; hh += 0.1) {
          const hit = ph.raycast(o.set(pl.pos.x, pl.pos.y + hh, pl.pos.z), d.set(dx, 0, dz), 0.9, QUERY_WORLD_ONLY);
          if (hit) h = hh;
        }
        const hit = ph.raycast(o.set(pl.pos.x, pl.pos.y + 0.55, pl.pos.z), d.set(dx, 0, dz), 1.2, QUERY_WORLD_ONLY) as any;
        const n = hit?.normal;
        const ang = n ? (Math.acos(Math.min(1, Math.abs(n.x * dx + n.z * dz) / Math.max(1e-3, Math.hypot(n.x, n.z)))) * 180) / Math.PI : -1;
        let width = 9;
        for (let s = 0.4; s < 9; s += 0.2) {
          const free = [1, -1].some((sd) => {
            const sx = pl.pos.x - dz * s * sd, sz = pl.pos.z + dx * s * sd;
            return !ph.raycast(o.set(sx, pl.pos.y + 0.55, sz), d.set(dx, 0, dz), 1.6, QUERY_WORLD_ONLY);
          });
          if (free) { width = s; break; }
        }
        snags.push({ post: p.id ?? p.name, deg: Math.round((yaw * 180) / Math.PI), x: +pl.pos.x.toFixed(1), y: +pl.pos.y.toFixed(1), z: +pl.pos.z.toFixed(1), secs: +t.toFixed(1), h: +h.toFixed(1), ang: Math.round(ang), width: +width.toFixed(1) });
        ended = true;
      }
    }
  }
}
input.inject.move(0, 0);
console.log('posts', (POSTS as any[]).length, 'runs', runs, 'seconds', total.toFixed(0), 'ended stuck', snags.length);
const low = snags.filter((s) => s.h < 1.3), near = snags.filter((s) => s.width <= 2.5), skew = snags.filter((s) => s.ang >= 15);
console.log('stopped by something under 1.3 m', low.length, ' way round within 2.5 m', near.length, ' 15 deg or more off square', skew.length, ' any of these', snags.filter((s) => s.h < 1.3 || s.width <= 2.5 || s.ang >= 15).length);
for (const s of snags) console.log(JSON.stringify(s));
