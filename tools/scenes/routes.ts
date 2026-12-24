// The walk map of the whole zone, thinned to what the map's dotted line needs
// (src/ui/map/route.ts). Run after `npm run bake` when the ground, the houses or
// the lifts have moved; it takes a few minutes, and the file is committed.
//   npx tsx tools/scenes/routes.ts        writes public/map/routes.bin
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { LONGROPE, PRUITT_LINE } from '../../src/world/places/crossings.ts';
import { LIFTS } from '../../src/game/ride-solids.ts';
import { encode, RouteMap, type Link } from '../../src/ui/map/route.ts';
import { headlessWorld } from '../../src/world/headless.node.ts';
import { CLIMBABLE } from '../../src/world/bank-ladders.ts';
import { HATCH_Z, hatchX, HOUSES } from '../../src/world/houses.ts';
import { LARIAT_ANCHORS } from '../../src/world/lariat.ts';
import { RIVER_Y } from '../../src/world/layout.ts';
import { borne } from '../../src/game/wade-logic.ts';
import { POIS } from '../../src/world/pois.ts';
import { roadEdge } from '../../src/world/roads.ts';
import { walkMap } from '../../src/world/walk.node.ts';

const CELL = 5;
const t0 = Date.now();
const secs = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
const world = await headlessWorld();
const map = walkMap(world);
const { xs, ys, zs, walk, to } = map;
const N = xs.length;
console.log(`${N} spots (${secs()})`);

// ---- steps that can be taken both ways, on foot
const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const back = (k: number) => (k + 4) % 8;
const side = new Int32Array(N * 8).fill(-1);
// (the open hatches of the cliff walk lie between the spots: a straight line over one is a fall to the next deck)
const HATCHES = [HOUSES.floor, ...HOUSES.walk.ys].slice(0, -1).map((y, i) => ({ x: hatchX(i), y, z: HATCH_Z }));
const HOLE = 0.56 + 0.25;
function overHatch(n: number, m: number): boolean {
  return HATCHES.some((h) => {
    if (Math.abs(ys[n]! - h.y) > 1) return false;
    for (let u = 0; u <= 1; u += 0.1) if (Math.abs(xs[n]! + (xs[m]! - xs[n]!) * u - h.x) < HOLE && Math.abs(zs[n]! + (zs[m]! - zs[n]!) * u - h.z) < HOLE) return true;
    return false;
  });
}
for (let n = 0; n < N; n++)
  for (const k of ALL) {
    const m = to[n]![k]!;
    if (m >= 0 && walk[n]! & (1 << k) && to[m]![back(k)] === n && walk[m]! & (1 << back(k)) && !overHatch(n, m)) side[n * 8 + k] = m;
  }

// ---- room about each spot: rings until something is in the way, 0 to 4
const room = new Uint8Array(N);
for (let n = 0; n < N; n++) room[n] = ALL.every((k) => side[n * 8 + k]! >= 0) ? 1 : 0;
for (let r = 1; r < 4; r++) {
  const was = room.slice();
  for (let n = 0; n < N; n++) if (was[n] === r && ALL.every((k) => was[side[n * 8 + k]!]! >= r)) room[n] = r + 1;
}
/** How much worse than the middle of a road: 0 to 2. */
const rough = (n: number): number => {
  // (the river is a way out for whoever is in it, no road: the arrow led from Perdition to the Halt by swimming)
  if (ys[n]! < RIVER_Y - 1 && Math.abs(world.heightAt(xs[n]!, zs[n]!) - ys[n]!) < 1) return 2;
  const road = Math.abs(world.heightAt(xs[n]!, zs[n]!) - ys[n]!) < 1.5 && roadEdge(xs[n]!, zs[n]!) <= 0;
  return (road ? 0 : 0.5) + [1.4, 0.7, 0.25, 0.08, 0][room[n]!]!;
};

// ---- cells: the spots of a square that hang together in it
const cell = (n: number): number => Math.floor((xs[n]! + 40) / CELL) * 1000 + Math.floor((zs[n]! + 40) / CELL);
const group = new Int32Array(N).fill(-1);
const heart: number[] = [];
const size: number[] = [];
for (let s = 0; s < N; s++) {
  if (group[s]! >= 0) continue;
  const id = heart.length;
  const list = [s];
  group[s] = id;
  for (let i = 0; i < list.length; i++)
    for (const k of ALL) {
      const m = side[list[i]! * 8 + k]!;
      if (m >= 0 && group[m]! < 0 && cell(m) === cell(s)) {
        group[m] = id;
        list.push(m);
      }
    }
  const cx = list.reduce((a, n) => a + xs[n]!, 0) / list.length;
  const cz = list.reduce((a, n) => a + zs[n]!, 0) / list.length;
  let best = s;
  let low = Infinity;
  for (const n of list) {
    const q = Math.hypot(xs[n]! - cx, zs[n]! - cz) + rough(n) * 3;
    if (q < low) {
      low = q;
      best = n;
    }
  }
  heart.push(best);
  size.push(list.length);
}
console.log(`${heart.length} cells (${secs()})`);

const column = new Map<number, number[]>();
for (let n = 0; n < N; n++) {
  const k = Math.round(xs[n]!) * 4096 + Math.round(zs[n]!);
  const c = column.get(k);
  if (c) c.push(n);
  else column.set(k, [n]);
}
// (never down into a hole a body does not fit: the slot under a platform's edge or between two crates, a lone spot with no
// way on but up. One stood over it, and the arrow pointed at one's boots)
const lone = new Uint8Array(N);
for (let n = 0; n < N; n++)
  lone[n] = Number(ALL.every((k) => side[n * 8 + k]! < 0 && (to[n]![k]! < 0 || ys[to[n]![k]!]! > ys[n]! + 0.6)));
/** Is there such a hole within a step of here? A body cuts its corners, and drops in. */
function byHole(x: number, z: number, y: number): boolean {
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const n of column.get((Math.round(x) + i) * 4096 + Math.round(z) + j) ?? [])
        if (lone[n] && ys[n]! < y - 0.6 && ys[n]! > y - 3 && Math.hypot(xs[n]! - x, zs[n]! - z) < 1.1) return true;
  return false;
}

/** The spots under a straight line, if it can be walked. */
function straight(a: number, b: number): number[] | null {
  const out = [a];
  let n = a;
  const d = Math.max(Math.abs(xs[b]! - xs[a]!), Math.abs(zs[b]! - zs[a]!));
  for (let i = 1; i <= d * 2; i++) {
    const x = xs[a]! + ((xs[b]! - xs[a]!) * i) / (d * 2);
    const z = zs[a]! + ((zs[b]! - zs[a]!) * i) / (d * 2);
    let on = n;
    let q = Math.hypot(xs[n]! - x, zs[n]! - z);
    for (const k of ALL) {
      const m = side[n * 8 + k]!;
      if (m < 0) continue;
      const e = Math.hypot(xs[m]! - x, zs[m]! - z);
      if (e < q - 1e-6) {
        q = e;
        on = m;
      }
    }
    if (q > 0.8 || byHole(x, z, ys[on]!)) return null;
    if (on !== n) out.push((n = on));
  }
  return n === b ? out : null;
}

const node = new Map<number, number>();
const spots: number[] = [];
function nodeAt(n: number): number {
  let i = node.get(n);
  if (i === undefined) {
    i = spots.length;
    node.set(n, i);
    spots.push(n);
  }
  return i;
}
const edges = new Map<string, [number, number, number]>();
function edge(a: number, b: number, line: number[]): void {
  const p = nodeAt(a);
  const q = nodeAt(b);
  if (p === q) return;
  const w = line.reduce((s, n) => s + rough(n), 0) / line.length;
  edges.set(p < q ? `${p},${q}` : `${q},${p}`, [p, q, Math.min(255, Math.round(w * 127.5))]);
}

/** The shortest way between two spots inside two cells, as straight pieces. */
function around(a: number, b: number): void {
  const ga = group[a]!;
  const gb = group[b]!;
  let from = new Map<number, number>();
  // (clear of the holes, if there is such a way)
  for (const clear of [true, false]) {
    if (from.has(b)) break;
    from = new Map([[a, -1]]);
    const list = [a];
    for (let i = 0; i < list.length && !from.has(b); i++)
      for (const k of ALL) {
        const m = side[list[i]! * 8 + k]!;
        if (m >= 0 && !from.has(m) && (group[m] === ga || group[m] === gb) && !(clear && m !== b && byHole(xs[m]!, zs[m]!, ys[m]!))) {
          from.set(m, list[i]!);
          list.push(m);
        }
      }
  }
  if (!from.has(b)) return;
  const way: number[] = [];
  for (let n = b; n >= 0; n = from.get(n)!) way.push(n);
  let i = 0;
  while (i < way.length - 1) {
    let j = way.length - 1;
    let line = straight(way[i]!, way[j]!);
    while (!line && j > i + 1) line = straight(way[i]!, way[--j]!);
    edge(way[i]!, way[j]!, line ?? [way[i]!, way[j]!]);
    i = j;
  }
}

const done = new Set<number>();
for (let n = 0; n < N; n++)
  for (let k = 0; k < 4; k++) {
    const m = side[n * 8 + k]!;
    if (m < 0 || group[m] === group[n]) continue;
    const p = Math.min(group[n]!, group[m]!);
    const q = Math.max(group[n]!, group[m]!);
    if (done.has(p * heart.length + q)) continue;
    done.add(p * heart.length + q);
    const a = heart[p]!;
    const b = heart[q]!;
    const line = straight(a, b);
    if (line) edge(a, b, line);
    else around(a, b);
  }
console.log(`${spots.length} nodes, ${edges.size} edges (${secs()})`);

// ---- lifts and ladders
const links: Link[] = [];
// A symmetric walk graph loses the whole of Stagecoach Draw. Retain one
// directed crossing per pair of islands, including half-metre grid seams.
// Walk each end back to its own cell centre, never straight across a wall.
const island = new Int32Array(N).fill(-1);
for (let n = 0; n < N; n++) {
  if (island[n]! >= 0) continue;
  const queue = [n];
  island[n] = n;
  for (const t of queue) for (const k of ALL) {
    const m = side[t * 8 + k]!;
    if (m >= 0 && island[m]! < 0) {
      island[m] = n;
      queue.push(m);
    }
  }
}
const crossing = new Map<number, [number, number, number]>();
for (let n = 0; n < N; n++) for (const k of ALL) {
  const m = to[n]![k]!;
  if (m < 0 || island[n] === island[m] || lone[m] || overHatch(n, m)) continue;
  const key = island[n]! * N + island[m]!;
  const cost = Math.abs(ys[n]! - ys[m]!) + (walk[n]! & (1 << k) ? 0 : 2);
  if (!crossing.has(key) || cost < crossing.get(key)![2]) crossing.set(key, [n, m, cost]);
}
for (const [n, m, cost] of crossing.values()) {
  for (const t of [n, m]) around(t, heart[group[t]!]!);
  links.push({ a: nodeAt(n), b: nodeAt(m), kind: cost >= 2 && ys[m]! > ys[n]! ? 'hop' : 'step', id: '' });
}
function join2(kind: Link['kind'], id: string, lo: readonly number[], hi: readonly number[], reach = 5): void {
  const ends = [lo, hi].map(([x, y, z]) => {
    let best = -1;
    // The wire is above the rider. Its foot is on the ground below it.
    const wire = kind === 'wire';
    let bd = reach;
    for (let i = 0; i < spots.length; i++) {
      const n = spots[i]!;
      const dy = y! - ys[n]!;
      if (wire && (dy < .6 || dy > 14)) continue;
      const d = Math.hypot(xs[n]! - x!, wire ? dy * .12 : dy * 2, zs[n]! - z!);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    // (a bench as steep as a roof has no spot of the walk map's: the end of the rope is one)
    if (best < 0 && kind === 'rope') {
      xs.push(x!), ys.push(y!), zs.push(z!);
      return nodeAt(xs.length - 1);
    }
    if (best < 0) console.log(`  ${kind} ${id}: nothing to stand on near ${x}, ${y}, ${z}`);
    return best;
  });
  if (ends[0]! >= 0 && ends[1]! >= 0) links.push({ a: ends[0]!, b: ends[1]!, kind, id });
}
for (const l of LIFTS) {
  const landing = (i: number) => [l.x, l.stops[i]!, l.z + (l.sides[i] ?? 0) * 2.6];
  for (let i = 0; i + 1 < l.stops.length; i++) join2('lift', l.id, landing(i), landing(i + 1));
}
// (a ladder in the river stands on its bed, and is stepped on from the water)
for (const l of CLIMBABLE) {
  const [x, y, z] = l.bottom;
  // (its foot is out in the stream, where the spots are far between)
  if (y < RIVER_Y) join2('ladder', l.id, [x, Math.min(y, world.heightAt(x, z)), z], l.top, 9);
  else join2('ladder', l.id, l.bottom, l.top);
}
// (hauled up one's own rope: down the same way, and that is the only way off the bench)
for (const a of LARIAT_ANCHORS) join2('rope', a.id, a.top, a.foot);

join2('wire', 'pruitt_wire', PRUITT_LINE.top, PRUITT_LINE.bottom);
join2('wire', 'longrope', LONGROPE.top, LONGROPE.bottom);

// ---- pieces nobody can get to, and which no place stands on, are left out
const root = spots.map((_, i) => i);
function find(i: number): number {
  while (root[i] !== i) {
    root[i] = root[root[i]!]!;
    i = root[i]!;
  }
  return i;
}
for (const [a, b] of edges.values()) root[find(a)] = find(b);
for (const l of links) root[find(l.a)] = find(l.b);
const weigh = new Map<number, number>();
spots.forEach((n, i) => weigh.set(find(i), (weigh.get(find(i)) ?? 0) + (size[group[n]!] ?? 0)));
const wanted = new Set([...weigh].filter(([, w]) => w > 400).map(([r]) => r));
for (const p of POIS) spots.forEach((n, i) => Math.hypot(xs[n]! - p.x, zs[n]! - p.z) < 5 && wanted.add(find(i)));
const keep = spots.map((_, i) => wanted.has(find(i)));
const now = new Int32Array(spots.length).fill(-1);
const nodes: number[] = [];
spots.forEach((n, i) => {
  if (!keep[i]) return;
  now[i] = nodes.length / 3;
  // (where the feet are: in the river that is the chest's depth under its face, not its bed)
  nodes.push(xs[n]!, borne(ys[n]!, world.heightAt(xs[n]!, zs[n]!), RIVER_Y), zs[n]!);
});
const flat = [...edges.values()].filter(([a]) => keep[a]).flatMap(([a, b, w]) => [now[a]!, now[b]!, w]);
const file = encode({ nodes, edges: flat, links: links.filter((l) => keep[l.a] && keep[l.b]).map((l) => ({ ...l, a: now[l.a]!, b: now[l.b]! })) });
const dir = join(import.meta.dirname, '../../public/map');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'routes.bin'), gzipSync(file));
console.log(`${nodes.length / 3} nodes, ${flat.length / 3} edges, ${links.length} links kept: ${(file.length / 1024).toFixed(0)} kB, ${(gzipSync(file).length / 1024).toFixed(0)} kB packed (${secs()})`);

// ---- and does it get anybody anywhere?
const r = new RouteMap(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const halt = POIS.find((p) => p.id === 'brasscap_halt')!;
const start = { x: halt.x, y: world.heightAt(halt.x, halt.z), z: halt.z };
for (const p of POIS) {
  const t = performance.now();
  const way = r.path(start, { ...p, y: p.y ?? world.heightAt(p.x,p.z) });
  const ms = performance.now() - t;
  if (!way) console.log(`  approach or lookout needed at ${p.id}`);
  else if (ms > 12) console.log(`  ${p.id}: ${way.walk.toFixed(0)} m in ${ms.toFixed(1)} ms`);
}
process.exit(0);
