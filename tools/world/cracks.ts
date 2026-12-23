// Cracks: narrow, deep gaps with ground to stand on at both sides, over the
// whole zone. A gap a boot can drop into and a horse can wedge in is a fault
// however it looks; a gap wider than WIDE reads as a drop, and a shallow one
// is a step.
//
//   npx tsx tools/world/cracks.ts [--world dir] [--wide metres] [--all]
//
// Only a gap you can walk up to counts: a lip of it belongs to a stretch of at
// least YARD square metres of ground that a boot can cross. (Slots high on a
// cliff face are what a cliff looks like.)
//
// A ray falls every STEP metres on the collision of the rock as baked, props
// left out. Lists each crack: its middle, length, width, depth, and the height
// of the ground beside it. Ends with status 1 if there are any.
import '../../docs/v3/checks/stub.ts';
import { RAPIER } from '../../src/physics/physics.ts';
import { loadChunks } from '../../src/world/headless.node.ts';
import { ZONE } from '../../src/world/layout.ts';

const arg = (n: string) => { const i = process.argv.indexOf(n); return i < 0 ? undefined : process.argv[i + 1]; };
const STEP = 0.5;
/** Metres from lip to lip, at most: a boot's width to about a horse's. (Inlets of 2 to 3 m read as the drop they are.) */
const WIDE = Number(arg('--wide') ?? 1.6);
/** Metres down from the lower lip, at least. */
const DEEP = 1.6;
const YARD = 120;

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
for (const c of loadChunks(arg('--world'))) {
  if (c.interior) continue;
  world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(c.positions), new Uint32Array(c.indices)));
}
world.step();

const N = Math.floor(ZONE / STEP) + 1;
const H = new Float32Array(N * N).fill(NaN);
const flat = new Uint8Array(N * N);
const ray = new RAPIER.Ray({ x: 0, y: 420, z: 0 }, { x: 0, y: -1, z: 0 });
for (let j = 0; j < N; j++)
  for (let i = 0; i < N; i++) {
    ray.origin.x = i * STEP + 0.013;
    ray.origin.z = j * STEP + 0.017;
    const h = world.castRayAndGetNormal(ray, 430, true);
    if (!h) continue;
    H[j * N + i] = 420 - h.timeOfImpact;
    flat[j * N + i] = Math.abs(h.normal.y) > 0.72 ? 1 : 0;
  }

// stretches of ground: flat cells joined where a boot steps from one to the next
const yard = new Int32Array(N * N);
const sizes = [0];
for (let s = 0; s < N * N; s++) {
  if (!flat[s] || yard[s]) continue;
  const id = sizes.length;
  const all = [s];
  yard[s] = id;
  for (let q = 0; q < all.length; q++) {
    const c = all[q]!;
    const i = c % N;
    for (const at of [i ? c - 1 : -1, i < N - 1 ? c + 1 : -1, c - N, c + N])
      if (at >= 0 && at < N * N && flat[at] && !yard[at] && Math.abs(H[at]! - H[c]!) < 0.5) (yard[at] = id), all.push(at);
  }
  sizes.push(all.length * STEP * STEP);
}
const walked = (c: number): boolean => sizes[yard[c]!]! >= YARD;

// a cell is in a crack when, along one of four lines, there is ground to stand on at both sides of it, near level, close by
const reach = Math.ceil(WIDE / STEP);
const depth = new Float32Array(N * N);
const width = new Float32Array(N * N);
const lip = new Float32Array(N * N);
for (let j = reach; j < N - reach; j++)
  for (let i = reach; i < N - reach; i++) {
    const h = H[j * N + i]!;
    if (Number.isNaN(h)) continue;
    for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
      const unit = Math.hypot(dx, dz) * STEP;
      const side = (s: number): number => {
        for (let k = 1; k * unit <= WIDE; k++) {
          const at = (j + dz * k * s) * N + i + dx * k * s;
          if (H[at]! - h > DEEP && flat[at]) return k;
        }
        return 0;
      };
      const a = side(-1);
      const b = a && side(1);
      if (!a || !b || (a + b - 1) * unit > WIDE) continue;
      if (!walked((j - dz * a) * N + i - dx * a) && !walked((j + dz * b) * N + i + dx * b)) continue;
      const ha = H[(j - dz * a) * N + i - dx * a]!;
      const hb = H[(j + dz * b) * N + i + dx * b]!;
      if (Math.abs(ha - hb) > 2.5) continue;
      const d = Math.min(ha, hb) - h;
      if (d > depth[j * N + i]!) {
        depth[j * N + i] = d;
        width[j * N + i] = (a + b - 1) * unit;
        lip[j * N + i] = Math.min(ha, hb);
      }
    }
  }

const seen = new Uint8Array(N * N);
const found: { x: number; z: number; n: number; long: number; wide: number; deep: number; lip: number }[] = [];
for (let s = 0; s < N * N; s++) {
  if (!depth[s] || seen[s]) continue;
  const all = [s];
  seen[s] = 1;
  for (let q = 0; q < all.length; q++) {
    const i = all[q]! % N;
    const j = (all[q]! / N) | 0;
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const at = (j + dz) * N + i + dx;
        if (at >= 0 && at < N * N && depth[at] && !seen[at]) (seen[at] = 1), all.push(at);
      }
  }
  const xs = all.map((a) => (a % N) * STEP);
  const zs = all.map((a) => ((a / N) | 0) * STEP);
  const mean = (v: number[]) => v.reduce((p, q) => p + q, 0) / v.length;
  const top = all.reduce((p, q) => (depth[q]! > depth[p]! ? q : p));
  found.push({ x: mean(xs), z: mean(zs), n: all.length, long: Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) + STEP, wide: mean(all.map((a) => width[a]!)), deep: depth[top]!, lip: lip[top]! });
}
// (shorter than it is wide by much, it is the inside of a corner in the rim, not a slot)
const real = found.filter((f) => process.argv.includes('--all') || f.long >= Math.max(1.5, f.wide * 0.9)).sort((a, b) => b.deep * b.long - a.deep * a.long);
console.log(`${real.length} cracks`);
for (const f of real) console.log(`  (${f.x.toFixed(1)}, ${f.lip.toFixed(1)}, ${f.z.toFixed(1)})  long ${f.long.toFixed(1)}  wide ${f.wide.toFixed(1)}  deep ${f.deep.toFixed(1)}`);
process.exit(real.length ? 1 : 0);
