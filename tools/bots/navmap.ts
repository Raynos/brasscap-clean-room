// The walking map (src/world/walk.node.ts) written out for the honest bot (player.js).
//   npx tsx tools/bots/navmap.ts        writes .shots/nav.json and .shots/nav.bin
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { headlessWorld } from '../../src/world/headless.node.ts';
import { LIFTS } from '../../src/game/ride-solids.ts';
import { CLIMBABLE } from '../../src/world/bank-ladders.ts';
import { borne } from '../../src/game/wade-logic.ts';
import { RIVER_Y } from '../../src/world/layout.ts';
import { POIS } from '../../src/world/pois.ts';
import { walkMap } from '../../src/world/walk.node.ts';

const w = await headlessWorld();
const t0 = Date.now();
const { xs, ys, zs, walk, hop, to, near } = walkMap(w);
const N = xs.length;
const buf = new ArrayBuffer(N * (4 + 32 + 2));
const f32 = new Float32Array(buf, 0, N);
// (in the river his feet are where it bears him, not on its bed: planning from the bed, he began again every time from the
// shallow behind him, and stood in it for a quarter of an hour)
f32.set(ys.map((y, n) => {
  const bed = w.heightAt(xs[n]!, zs[n]!);
  return Math.abs(y - bed) < 1 ? borne(y, bed, RIVER_Y) : y;
}));
const i32 = new Int32Array(buf, N * 4, N * 8);
to.forEach((row, n) => i32.set(row, n * 8));
const u8 = new Uint8Array(buf, N * 36, N * 2);
u8.set(walk);
u8.set(hop, N);
const root = join(import.meta.dirname, '../..');
mkdirSync(join(root, '.shots'), { recursive: true });
writeFileSync(join(root, '.shots/nav.bin'), new Uint8Array(buf));
writeFileSync(join(root, '.shots/nav.json'), JSON.stringify({ n: N, xs, zs, lifts: LIFTS.map((l) => ({ id: l.id, x: l.x, z: l.z, stops: l.stops, sides: l.sides, lock: l.lock, lockDown: l.lockDown })), ladders: CLIMBABLE.map((l) => ({ id: l.id, top: l.top, bottom: l.bottom })) }));

// which places are joined on foot?
const comp = new Int32Array(N).fill(-1);
let c = 0;
for (let s = 0; s < N; s++) {
  if (comp[s]! >= 0) continue;
  const st = [s];
  comp[s] = c;
  while (st.length) for (const m of to[st.pop()!]!) if (m >= 0 && comp[m]! < 0) (comp[m] = c), st.push(m);
  c++;
}
console.log(`${N} spots, ${c} pieces, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const by = new Map<number, string[]>();
for (const p of POIS) {
  const k = comp[near(p.x, p.y ?? w.heightAt(p.x, p.z), p.z).n] ?? -1;
  by.set(k, [...(by.get(k) ?? []), p.id]);
}
for (const [k, ids] of by) console.log(k, ids.join(' '));
