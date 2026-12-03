// From the measured brinks (drops.json) to src/world/rails-data.ts: the brinks
// a player meets on a route, a deck, in a place or underground, less the gaps
// left for the ways down that are meant, as straight segments of at most 6 m.
//   npx tsx tools/scan/rails.ts <dir> <out.ts>
// Run twice (tools/scan/run.sh does): the first pass writes <dir>/segs.json,
// each piece with the set-backs from the lip the rock field allows; check.js
// in the game picks one that stands on the game's own collision
// (<dir>/chosen.json); the second pass writes the data from that choice.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import RAPIER from '@dimforge/rapier3d-compat';
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
import { POIS } from '../../src/world/pois';
import { ROADS, PADS_WORN, roadEdge } from '../../src/world/roads';
import { VISTAS } from '../../src/game/data/vistas';
import { LADDERS } from '../../src/world/houses';
import { SHAFTS } from '../../src/world/mines';
import { LARIAT_ANCHORS } from '../../src/world/lariat';
import { loadHeightField } from '../../src/world/heightfield.node.ts';
import { floorUnder } from '../../src/world/footing';
import { RIVER_Y, RISERS } from '../../src/world/layout';
import { ACTIVITIES } from '../../src/game/data/activities';

const DIR = process.argv[2]!;
const OUT = process.argv[3]!;
const hf = loadHeightField()!;
type E = [number, number, number, number, number, number, number, number, number];
const E0: E[] = JSON.parse(readFileSync(DIR + '/drops.json', 'utf8'));

// ---------------------------------------------------------------- gaps
type V3 = [number, number, number];
interface Gap { id: string; at: V3; r: number; why: string }
const gaps: Gap[] = [];
gaps.push({ id: 'long_drop_cage', at: [258, 250.4, 185.6], r: 2.6, why: 'the Long Drop: the cage door at the end of the pier' });
for (const s of SHAFTS) {
  s.stops.forEach((y, i) => {
    const side = s.sides[i]!;
    gaps.push({ id: `${s.id}_${i}`, at: [s.x, y, s.z + side * (s.r + 0.2)], r: 1.5, why: `${s.name}: the cage door at the stop at ${Math.round(y)} m` });
  });
}
for (const l of LADDERS) {
  gaps.push({ id: `ladder_${l.id}_top`, at: l.top as V3, r: 1.4, why: `Hanging Houses: the head of the ${l.id.replace('_', ' ')} ladder` });
  gaps.push({ id: `ladder_${l.id}_foot`, at: l.bottom as V3, r: 1.2, why: `Hanging Houses: the foot of the ${l.id.replace('_', ' ')} ladder` });
}
for (const a of LARIAT_ANCHORS) gaps.push({ id: `lariat_${a.id}`, at: a.top, r: 2.5, why: 'a lariat snag: the rope down the bluff' });
// the wire rides: the launch off each tower deck, toward the far end of the wire
const launch = (top: V3, bottom: V3, id: string, why: string) => {
  const dx = bottom[0] - top[0], dz = bottom[2] - top[2], L = Math.hypot(dx, dz);
  gaps.push({ id, at: [top[0] + (dx / L) * 1.2, top[1] - 1.7, top[2] + (dz / L) * 1.2], r: 1.8, why });
};
launch([376.02, 263.85, 77.87], [436.29, 253.5, 225.66], 'longrope_launch', 'the Longrope: where the rider leaves the tower deck on the wire');
launch([106.4, 260.1, 59.3], [150, 254.24, 80], 'old_wire_launch', 'the Old Wire: where the rider leaves the relay tower on the wire');
const inGap = (x: number, y: number, z: number) => gaps.find((g) => Math.hypot(g.at[0] - x, g.at[2] - z) < g.r && Math.abs(g.at[1] - y) < 4);

// ---------------------------------------------------------------- why a brink matters
const topAt = (x: number, z: number) => hf.heightAt(x, z);
const levelOf = (p: { x: number; z: number; y?: number }) => p.y ?? topAt(p.x, p.z);
const RISER_PLACE = (n: string) =>
  n.startsWith('telegraph') || n === 'chimney' ? 'telegraph_hill' : n === 'mission-butte' ? 'mission' : n === 'preacher' ? 'boot_hill' : n.startsWith('needle') ? 'needles' : n.startsWith('anvil') || n.startsWith('sister') ? 'lazy_k' : n.startsWith('widow') || n === 'gate-rock' ? 'sorrow' : 'high_rim';
interface Tag { why: string; place: string; kind: 'fence' | 'rail' | 'rope' | 'rocks' }
const YARDS = [
  { x: 226, z: 80, r: 80, place: 'brasscap', name: 'Brasscap' },
  { x: 430, z: 250, r: 46, place: 'lazy_k', name: 'the Lazy K yard' },
];
function regionAt(x: number, y: number, z: number): string {
  let best = '', bd = 1e9;
  for (const p of POIS) {
    const d = Math.hypot(p.x - x, p.z - z) + 1.5 * Math.abs(levelOf(p) - y);
    if (d < bd) { bd = d; best = p.region; }
  }
  return best || 'wild';
}
function tag(e: E): Tag | null {
  const [x, y, z, drop, , , land, src, ceil] = e;
  const top = topAt(x, z);
  const onTop = Math.abs(y - top) < 3;
  const under = ceil < 1e4 && top > y + 20;
  const place = regionAt(x, y, z);
  // a riverbank: the fall is into the Sorrow and hurts, it does not kill
  if (land < RIVER_Y + 0.6 && drop < 15 && src === -1) return null;
  if (src >= 0) return { why: under ? 'timber deck edge in the workings' : 'deck edge', place, kind: place === 'hanging_houses' ? 'rope' : 'rail' };
  if (under) return { why: 'ledge in the workings', place, kind: 'rail' };
  for (const v of VISTAS) if (Math.hypot(v.stand[0] - x, v.stand[2] - z) < 22 && Math.abs(v.stand[1] - y) < 8) return { why: `lookout edge (${v.id.replace(/_/g, ' ')})`, place, kind: 'rail' };
  for (const yd of YARDS) if (onTop && Math.hypot(yd.x - x, yd.z - z) < yd.r) return { why: `rim of ${yd.name}`, place: yd.place, kind: 'fence' };
  for (const w of PADS_WORN) if (onTop && Math.hypot(w.x - x, w.z - z) < w.r + 10) return { why: 'rim beside a worked yard', place, kind: 'fence' };
  // the top of a butte or spire someone has climbed: a lookout all round
  let riser: (typeof RISERS)[number] | null = null;
  for (const r of RISERS) {
    if (y < r.top - 12 || y > r.top + 12) continue;
    let d = 1e9;
    for (const [sx, sz, sr] of r.spine) d = Math.min(d, Math.hypot(sx! - x, sz! - z) - sr!);
    if (d < 12 && (!riser || Math.abs(r.top - y) < Math.abs(riser.top - y))) riser = r;
  }
  if (riser) return { why: `rim of the top of ${riser.name.replace(/-/g, ' ')}`, place: RISER_PLACE(riser.name), kind: 'rocks' };
  // a race course run beside the rim
  for (const a of ACTIVITIES) {
    if (a.kind !== 'course' || !a.checkpoints?.length) continue;
    const pts = [a.start, ...a.checkpoints] as { x: number; z: number; y?: number }[];
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i]!, q = pts[i + 1]!;
      const py = p.y ?? topAt(p.x, p.z);
      if (Math.abs(py - y) > 15) continue;
      const dx = q.x - p.x, dz = q.z - p.z;
      const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(x - p.x - dx * t, z - p.z - dz * t) < 14) return { why: `rim beside the ${a.name} course`, place, kind: onTop ? 'rocks' : 'rail' };
    }
  }
  if (onTop && roadEdge(x, z) <= 8) {
    let road = '';
    let bd = 1e9;
    for (const r of ROADS) for (const [px, pz] of r.pts) { const d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; road = r.id; } }
    return { why: `rim beside the ${road.replace(/_/g, ' ')}`, place, kind: 'rocks' };
  }
  for (const p of POIS) {
    const py = levelOf(p);
    if (Math.abs(py - y) > 12) continue;
    if (Math.hypot(p.x - x, p.z - z) < 30) return { why: `edge by ${p.name}`, place: p.region, kind: onTop ? 'rocks' : 'rail' };
  }
  return null;
}

// ---------------------------------------------------------------- pick, chain, cut
interface N { e: E; t: Tag }
const picked: N[] = [];
let open = 0, gapped = 0, bank = 0, holes = 0;
for (const e of E0) {
  // a fall to nothing at all is a hole in the scan, not in the world: the scan's rays slipped
  // through a seam of the rock there, and the game's own rays find the floor (checked)
  if (e[3] > 1000) { holes++; continue; }
  if (inGap(e[0], e[1], e[2])) { gapped++; continue; }
  const t = tag(e);
  if (!t) { if (e[6] < RIVER_Y + 0.6 && e[3] < 15 && e[7] === -1) bank++; else open++; continue; }
  picked.push({ e, t });
}
// connected runs of the same kind and height
const key = (x: number, z: number) => `${Math.floor(x)},${Math.floor(z)}`;
const grid = new Map<string, number[]>();
picked.forEach((n, i) => { const k = key(n.e[0], n.e[2]); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); });
const seen = new Int8Array(picked.length);
const runs: N[][] = [];
for (let s = 0; s < picked.length; s++) {
  if (seen[s]) continue;
  seen[s] = 1;
  const list = [s];
  for (let h = 0; h < list.length; h++) {
    const a = picked[list[h]!]!;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++)
      for (const n of grid.get(key(a.e[0] + dx, a.e[2] + dz)) ?? []) {
        if (seen[n]) continue;
        const b = picked[n]!;
        if (Math.hypot(a.e[0] - b.e[0], a.e[2] - b.e[2]) <= 1.05 && Math.abs(a.e[1] - b.e[1]) < 1.6 && a.t.kind === b.t.kind) { seen[n] = 1; list.push(n); }
      }
  }
  runs.push(list.map((i) => picked[i]!));
}
// a run's brinks as polylines: walk nearest-first, thinning to one point per 0.7 m
function chains(run: N[]): N[][] {
  const left = new Set(run);
  const out: N[][] = [];
  const far = (from: N) => { let b = from, bd = -1; for (const n of left) { const d = Math.hypot(n.e[0] - from.e[0], n.e[2] - from.e[2]); if (d > bd) { bd = d; b = n; } } return b; };
  while (left.size) {
    let cur = far(left.values().next().value!);
    const ch: N[] = [cur];
    left.delete(cur);
    for (;;) {
      // drop what sits within 0.7 m of where we are (the band is a few samples thick)
      for (const n of [...left]) if (Math.hypot(n.e[0] - cur.e[0], n.e[2] - cur.e[2]) < 0.7) left.delete(n);
      let nx: N | null = null, nd = 1e9;
      for (const n of left) { const d = Math.hypot(n.e[0] - cur.e[0], n.e[2] - cur.e[2]); if (d < nd) { nd = d; nx = n; } }
      if (!nx || nd > 2.2) break;
      ch.push(nx); left.delete(nx); cur = nx;
    }
    out.push(ch);
  }
  return out;
}
// set back from the lip, away from the fall
const at = (n: N, inset: number): V3 => {
  const L = Math.hypot(n.e[4], n.e[5]) || 1;
  return [+(n.e[0] - (n.e[4] / L) * inset).toFixed(2), +n.e[1].toFixed(2), +(n.e[2] - (n.e[5] / L) * inset).toFixed(2)];
};
// the same ground the test asks for: rock at the feet (as the bake cuts it), or a deck over a drop
const TAN = Math.tan((54 * Math.PI) / 180);
const rockAt = (x: number, y: number, z: number): number | null => {
  const f = floorUnder(x, z, y + 0.8, 1.6);
  return f !== null && Math.abs(f - y) <= 0.75 ? f : null;
};
const overDrop = (x: number, y: number, z: number) => {
  const f = floorUnder(x, z, y - 0.3, 60);
  return f === null || f < y - 1.5;
};
function sound(A: V3, B: V3): boolean {
  const L = Math.hypot(B[0] - A[0], B[2] - A[2]);
  if (L < 0.25 || Math.abs(B[1] - A[1]) / L > TAN * 0.9) return false;
  const P = (t: number): V3 => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  const ts = [0, 0.5, 1];
  const rock = ts.map((t) => { const p = P(t); return rockAt(p[0], p[1], p[2]); });
  if (rock.every((f) => f !== null)) {
    for (let i = 0; i + 1 < rock.length; i++) if (Math.abs(rock[i + 1]! - rock[i]!) / (L / 2) > TAN * 0.9) return false;
  } else if (!ts.every((t, i) => { const p = P(t); return rock[i] !== null || overDrop(p[0], p[1], p[2]); })) return false;
  for (const g of gaps) {
    if (Math.abs((A[1] + B[1]) / 2 - g.at[1]) > 4) continue;
    const dx = B[0] - A[0], dz = B[2] - A[2];
    const t = Math.max(0, Math.min(1, ((g.at[0] - A[0]) * dx + (g.at[2] - A[2]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(g.at[0] - A[0] - dx * t, g.at[2] - A[2] - dz * t) < g.r) return false;
  }
  return true;
}
// a chain as straight pieces: as long as they stay within 0.35 m of the brink,
// each with the set-backs from the lip whose ground is sound by the rock field
// (the game's own collision picks among them: tools/scan/check.js)
type Piece = { alts: [V3, V3][]; i0: number; i1: number };
function fit(ch: N[], i0: number, i1: number, out: Piece[]): void {
  const a = ch[i0]!, b = ch[i1]!;
  let wd = 0, wi = i0;
  const dx = b.e[0] - a.e[0], dz = b.e[2] - a.e[2], L = Math.hypot(dx, dz) || 1e-6;
  for (let i = i0 + 1; i < i1; i++) {
    const p = ch[i]!;
    const d = Math.abs((p.e[0] - a.e[0]) * dz - (p.e[2] - a.e[2]) * dx) / L;
    if (d > wd) { wd = d; wi = i; }
  }
  if (i1 - i0 > 1 && (wd > 0.35 || L > 4)) { fit(ch, i0, wi > i0 ? wi : (i0 + i1) >> 1, out); fit(ch, wi > i0 ? wi : (i0 + i1) >> 1, i1, out); return; }
  const alts: [V3, V3][] = [];
  for (const inset of [0.3, 0.6, 0.9]) {
    const A = at(a, inset), B = at(b, inset);
    if (sound(A, B)) alts.push([A, B]);
  }
  if (alts.length) { out.push({ alts, i0, i1 }); return; }
  if (i1 - i0 > 1) { const m = (i0 + i1) >> 1; fit(ch, i0, m, out); fit(ch, m, i1, out); return; }
  unsound++;
}
let unsound = 0;
interface Seg { id: string; place: string; a: V3; b: V3; kind: Tag['kind']; why: string; drop: number; alts: [V3, V3][] }
const segs: Seg[] = [];
for (const run of runs) {
  for (const ch of chains(run)) {
    const len = ch.reduce((s, n, i) => (i ? s + Math.hypot(n.e[0] - ch[i - 1]!.e[0], n.e[2] - ch[i - 1]!.e[2]) : 0), 0);
    if (len < 1.0) continue;
    const pieces: Piece[] = [];
    fit(ch, 0, ch.length - 1, pieces);
    for (const { alts, i0, i1 } of pieces) {
      const p = ch[i0]!;
      let drop = 0;
      for (let k = i0; k <= i1; k++) drop = Math.max(drop, ch[k]!.e[3]);
      segs.push({ id: '', place: p.t.place, a: alts[0]![0], b: alts[0]![1], kind: p.t.kind, why: `${p.t.why}, ${Math.round(drop)} m fall`, drop, alts });
    }
  }
}
// ids by place, west to east then north to south
segs.sort((s, t) => (s.place < t.place ? -1 : s.place > t.place ? 1 : s.a[0] - t.a[0] || s.a[2] - t.a[2]));
const count = new Map<string, number>();
for (const s of segs) { const n = (count.get(s.place) ?? 0) + 1; count.set(s.place, n); s.id = `${s.place}-${n}`; }
let total = segs.reduce((s, g) => s + Math.hypot(g.b[0] - g.a[0], g.b[2] - g.a[2]), 0);
console.error(`brinks ${E0.length}: ${holes} scan holes, railed ${picked.length}, in gaps ${gapped}, riverbank ${bank}, open ${open}; segments ${segs.length}, ${total.toFixed(0)} m; ${unsound} pieces on no sound ground`);
const byKind: Record<string, number> = {};
for (const s of segs) byKind[s.kind] = (byKind[s.kind] ?? 0) + 1;
console.error(JSON.stringify(byKind), JSON.stringify([...count]));
writeFileSync(DIR + '/segs.json', JSON.stringify({ segs: segs.map((s) => ({ id: s.id, alts: s.alts, why: s.why })) }));
// the game's own collision has the last word on which set-back stands on something (check.js)
let refused = 0;
if (existsSync(DIR + '/chosen.json')) {
  const chosen: Record<string, [V3, V3][]> = JSON.parse(readFileSync(DIR + '/chosen.json', 'utf8'));
  const kept: Seg[] = [];
  for (const s of segs) {
    const got = chosen[s.id] ?? [];
    if (!got.length) refused++;
    for (const [a, b] of got) kept.push({ ...s, a, b });
  }
  segs.length = 0;
  // and the baked rock, as the unit test reads it: never buried, never on a step steeper than a walk
  await RAPIER.init();
  const m = JSON.parse(readFileSync(REPO + '/public/world/manifest.json', 'utf8')) as { chunks: { v: number; i: number; vo: number; io: number }[] };
  const pb = readFileSync(REPO + '/public/world/terrain.pos.bin');
  const ib = readFileSync(REPO + '/public/world/terrain.idx.bin');
  const pos = new Float32Array(pb.buffer.slice(pb.byteOffset, pb.byteOffset + pb.byteLength));
  const idx = new Uint16Array(ib.buffer.slice(ib.byteOffset, ib.byteOffset + ib.byteLength));
  const w = new RAPIER.World({ x: 0, y: 0, z: 0 });
  for (const c of m.chunks) w.createCollider(RAPIER.ColliderDesc.trimesh(pos.slice(c.vo * 3, (c.vo + c.v) * 3), new Uint32Array(idx.subarray(c.io, c.io + c.i))));
  w.step();
  const down = (x: number, y0: number, z: number, len: number) => { const h = w.castRay(new RAPIER.Ray({ x, y: y0, z }, { x: 0, y: -1, z: 0 }), len, true); return h ? y0 - h.timeOfImpact : null; };
  const steepT = Math.tan((54 * Math.PI) / 180);
  let onRockBad = 0;
  for (const s of kept) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]);
    let prev: number | null = null, ok = L <= 6 && Math.abs(s.b[1] - s.a[1]) < steepT * L;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      if (!ok) break;
      const x = s.a[0] + (s.b[0] - s.a[0]) * t, y = s.a[1] + (s.b[1] - s.a[1]) * t, z = s.a[2] + (s.b[2] - s.a[2]) * t;
      const f = down(x, y + 1.5, z, 2.1);
      if (f !== null && f > y + 0.6) ok = false;
      if (f !== null && prev !== null && Math.abs(f - prev) > steepT * (L / 4) + 0.05) ok = false;
      prev = f;
    }
    if (ok) segs.push(s);
    else onRockBad++;
  }
  console.error(`the baked rock refuses ${onRockBad} more (buried, or on a step)`);
  refused += onRockBad;
  // ids again, now without holes
  count.clear();
  for (const s of segs) { const n = (count.get(s.place) ?? 0) + 1; count.set(s.place, n); s.id = `${s.place}-${n}`; }
  total = segs.reduce((t, g) => t + Math.hypot(g.b[0] - g.a[0], g.b[2] - g.a[2]), 0);
  console.error(`checked in the game: ${refused} pieces stand on nothing there, or by no fall, and are left out; ${segs.length} segments`);
}

const f = (v: number) => (Math.round(v * 100) / 100).toString();
const v3 = (v: V3) => `[${v.map(f).join(', ')}]`;
const q = (t: string) => `'${t.replace(/'/g, "\\'")}'`;
const lines: string[] = [];
lines.push('// Where a walk ends in a fall of more than 8 m, and a guard belongs: GENERATED');
lines.push('// by tools/scan/run.sh from a scan of the game\'s own collision. Do not edit');
lines.push('// by hand; change the rules in tools/scan/rails.ts and run it again. The art');
lines.push('// lane dresses each segment by its kind; the collider is the same for all');
lines.push('// (rails-logic.ts, added by dress.ts).');
lines.push('//');
lines.push(`// ${segs.length} segments, ${Math.round(total)} m, from ${E0.length} measured brinks: ${picked.length} on a route, a`);
lines.push(`// deck, a lookout or underground; ${gapped} left open in the gaps below; ${bank} over the`);
lines.push(`// river (a fall that hurts, not one that kills); ${open} on open rim far from`);
lines.push('// any route, left as the land made them (docs/round-1/world.md).');
lines.push(`// ${refused + unsound} short pieces are left out: no footing in the game's collision or`);
lines.push('// the baked rock, or no fall beside them in the game (the scan missed a');
lines.push('// surface there). Those with a real fall are listed in world.md, to rail by hand.');
lines.push('');
lines.push("export type RailKind = 'fence' | 'rail' | 'rope' | 'rocks';");
lines.push('');
lines.push('export interface RailSegment {');
lines.push('  id: string;');
lines.push('  /** Region of the place it guards (as pois.ts names regions). */');
lines.push('  place: string;');
lines.push('  /** Ends, at the feet: on walkable ground (or a deck) set 0.3 m back from the lip. */');
lines.push('  a: [number, number, number];');
lines.push('  b: [number, number, number];');
lines.push('  /** What the art lane builds there: a ranch fence, a timber rail, a rope line or a row of rocks. */');
lines.push('  kind: RailKind;');
lines.push('  why: string;');
lines.push('}');
lines.push('');
lines.push('/** A way down that is meant: no guard within `r` of `at` (same level). */');
lines.push('export interface RailGap {');
lines.push('  id: string;');
lines.push('  at: [number, number, number];');
lines.push('  r: number;');
lines.push('  why: string;');
lines.push('}');
lines.push('');
lines.push('export const RAIL_GAPS: RailGap[] = [');
for (const g of gaps) lines.push(`  { id: ${q(g.id)}, at: ${v3(g.at)}, r: ${f(g.r)}, why: ${q(g.why)} },`);
lines.push('];');
lines.push('');
lines.push('export const RAILS: RailSegment[] = [');
for (const s of segs) lines.push(`  { id: ${q(s.id)}, place: ${q(s.place)}, a: ${v3(s.a)}, b: ${v3(s.b)}, kind: ${q(s.kind)}, why: ${q(s.why)} },`);
lines.push('];');
lines.push('');
writeFileSync(OUT, lines.join('\n'));
void REPO;
