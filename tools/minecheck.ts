// Walks every mine gallery in the density field and reports where the way is
// blocked (rock at head height) or has no floor: npx tsx tools/minecheck.ts
import { densityColumn } from '../src/world/density.ts';
import { GALLERIES, galleryPath } from '../src/world/mines.ts';
import { stairPath } from '../src/world/mission.ts';

const out = new Float32Array(8);
const mats = new Uint8Array(8);
const WAYS = [...GALLERIES.map((g) => ({ id: g.id, path: galleryPath(g.id) })), { id: 'mission_stair', path: stairPath() }];
for (const g of WAYS) {
  const path = g.path;
  const bad: string[] = [];
  let steep = 0;
  const p: [number, number, number] = [0, 0, 0];
  const q: [number, number, number] = [0, 0, 0];
  for (let s = 0; s <= path.length; s += 2) {
    path.at(s, p);
    path.at(Math.min(path.length, s + 2), q);
    const run = Math.hypot(q[0] - p[0], q[2] - p[2]);
    if (run > 0.2) steep = Math.max(steep, (Math.atan2(Math.abs(q[1] - p[1]), run) * 180) / Math.PI);
    // samples from 3 m under the floor to 4 m over it
    densityColumn(p[0], p[2], p[1] - 3, 1, 8, out, mats);
    const floor = out[1]! > 0; // 2 m under the path
    const head = out[4]! < 0 && out[5]! < 0; // 1 and 2 m over it
    if (!floor || !head) bad.push(`s=${s.toFixed(0)} (${p[0].toFixed(0)},${p[1].toFixed(0)},${p[2].toFixed(0)}) ${floor ? '' : 'NO FLOOR '}${head ? '' : 'BLOCKED'} [${Array.from(out).map((v) => v.toFixed(1)).join(' ')}]`);
  }
  console.log(`${g.id.padEnd(14)} ${path.length.toFixed(0).padStart(4)} m  steepest ${steep.toFixed(0)}°  ${bad.length ? bad.length + ' problems' : 'ok'}`);
  for (const b of bad.slice(0, 6)) console.log('    ' + b);
}
