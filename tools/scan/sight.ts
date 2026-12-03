// Sight lines and dead ground, from the world scan (run.sh) and two dumps from
// the game (occ.js: what stands on the ground; things.js: lamps and the boxes
// of buildings). Four measures, each a list of places with a reason:
//   view   a look-out blocked within 15 m: the 19 golden lenses and the
//          vistas from where the drifter stands, the roads ahead at eye
//          height, the rail loop to each side from a car
//   flat   walkable top-surface ground flat enough to cross at a run, more
//          than 25 m across with nothing on it a metre high, no road, no track
//   back   the back of a building (no door, no window) that a road, a path or
//          the track passes within 30 m of, in plain sight
//   dark   a mine gallery or rail tunnel run of more than 30 m with no lamp,
//          no chamber and no shaft along it
//   npx tsx tools/scan/sight.ts .shots/scan src/world/design-notes.ts
// Writes <dir>/sight.json (everything), the notes file, and prints the counts.
import { readFileSync, writeFileSync } from 'node:fs';
// @ts-ignore: plain JS, shared with drops.ts
import { load, idx, iOf, N } from './grid.mjs';
import { POIS } from '../../src/world/pois';
import { ROADS } from '../../src/world/roads';
import { VISTAS } from '../../src/game/data/vistas';
import { CHAMBERS, GALLERIES, galleryPath, SHAFTS } from '../../src/world/mines';
import { RIVER_Y, trackPath } from '../../src/world/layout';
import { loadHeightField } from '../../src/world/heightfield.node.ts';

const DIR = process.argv[2]!;
const hf = loadHeightField()!;
const { cols, props } = load(DIR) as { cols: number[][][]; props: { h: number; x: number; y: number; z: number; kind: number }[] };
const propBy = new Map(props.map((p) => [p.h, p]));
const occJ = JSON.parse(JSON.parse(readFileSync(DIR + '/occ.json', 'utf8'))) as { occ: number[] };
const things = JSON.parse(JSON.parse(readFileSync(DIR + '/things.json', 'utf8'))) as { lamps: number[][]; boxes: number[][] };
const reach = new Float32Array(readFileSync(DIR + '/reach.bin').buffer.slice(0));
type V3 = [number, number, number];
const r1 = (v: number) => Math.round(v * 10) / 10;

function regionAt(x: number, y: number, z: number): string {
  let best = '', bd = 1e9;
  for (const p of POIS) {
    const d = Math.hypot(p.x - x, p.z - z) + 1.5 * Math.abs((p.y ?? hf.heightAt(p.x, p.z)) - y);
    if (d < bd) { bd = d; best = p.region; }
  }
  return best || 'wild';
}
const solidAt = (x: number, y: number, z: number): number[] | null => {
  const i = iOf(x), j = iOf(z);
  if (i < 0 || j < 0 || i >= N || j >= N) return null;
  for (const s of cols[idx(i, j)]!) if (s[1]! > y && s[0]! < y) return s;
  return null;
};
/** First solid along a ray from o (unit d), up to len: distance and whether it is rock (-1) or a prop. */
function march(o: V3, d: V3, len: number): { t: number; rock: boolean; by?: V3 } | null {
  for (let t = 0.5; t <= len; t += 0.25) {
    const s = solidAt(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    if (s) { const pr = propBy.get(s[3]!);
      if (pr && (pr.x < 3 || pr.z < 3 || pr.x > 497 || pr.z > 497)) return null;
      return { t, rock: s[3] === -1, by: pr ? [r1(pr.x), r1(pr.y), r1(pr.z)] : undefined }; }
  }
  return null;
}
const unit = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const floorAt = (x: number, z: number, near: number): number => {
  const i = iOf(x), j = iOf(z);
  if (i < 0 || j < 0 || i >= N || j >= N) return near;
  let best = near, bd = 1e9;
  for (const s of cols[idx(i, j)]!) { const d = Math.abs(s[1]! - near); if (d < bd) { bd = d; best = s[1]!; } }
  return best;
};

// ---------------------------------------------------------------- views
interface View { id: string; place: string; at: V3; toward: V3; t: number; rock: boolean; by?: V3; share: number; what: string }
const views: View[] = [];
/** A fan of rays over `half` either side of the heading to `look`: the nearest block and how many of the rays it stops short of 15 m. */
function fan(id: string, what: string, eye: V3, look: V3, half: number, n = 9): void {
  const yaw = Math.atan2(look[0] - eye[0], look[2] - eye[2]);
  if (eye[0] < -4 || eye[2] < -4 || eye[0] > 504 || eye[2] > 504) return;
  const pitch = Math.max(-0.35, Math.min(0.17, Math.atan2(look[1] - eye[1], Math.hypot(look[0] - eye[0], look[2] - eye[2]))));
  // what is looked at is no block: a ray counts only short of the subject (and of 15 m)
  const far = Math.hypot(look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]);
  const reachT = Math.min(15, far - 4);
  if (reachT < 3) return;
  let near: { t: number; rock: boolean; by?: V3 } | null = null, short = 0;
  for (let k = 0; k < n; k++) {
    const a = yaw + half * ((2 * k) / (n - 1) - 1);
    const dir: V3 = [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch)];
    let h = march(eye, dir, reachT);
    // the ground ahead on a look down is the floor, not a block
    if (h && h.rock && eye[1] + dir[1] * h.t < eye[1] - 1.3) h = null;
    if (h) { short++; if (!near || h.t < near.t) near = h; }
  }
  if (near && short / n >= 0.34) views.push({ id, place: regionAt(...eye), at: eye.map(r1) as V3, toward: look.map(r1) as V3, t: near.t, rock: near.rock, by: near.by, share: short / n, what });
}
// the golden lenses, read from tools/media/shots.js: [id, title, from, at, fov, park]
const shots = readFileSync(new URL('../media/shots.js', import.meta.url), 'utf8');
const LENS = /\['([\w-]+)', '(?:[^'\\]|\\.)*', \[([^\]]+)\], \[([^\]]+)\], (\d+), \[([^\]]+)\]/g;
const nums = (s: string) => s.split(',').map(Number) as V3;
let lenses = 0;
for (const m of shots.matchAll(LENS)) {
  if (m[1] === 'storm') continue; // the twin of widows-needle
  lenses++;
  const park = nums(m[5]!), at = nums(m[3]!);
  fan(`lens:${m[1]}`, `golden lens ${m[1]}, from where the drifter is parked`, [park[0], floorAt(park[0], park[2], park[1]) + 1.6, park[2]], at, 0.6);
}
for (const v of VISTAS) fan(`vista:${v.id}`, `vista ${v.id.replace(/_/g, ' ')}, from its stand`, [v.stand[0], floorAt(v.stand[0], v.stand[2], v.stand[1]) + 1.6, v.stand[2]], v.look, 0.45);
// the roads ahead, both ways, at eye height: only a prop counts (the rock is the land's own bend)
for (const r of ROADS) {
  const pts = r.pts;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k]!, [bx, bz] = pts[k + 1]!;
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < L; s += 6) {
      const x = ax + ((bx - ax) * s) / L, z = az + ((bz - az) * s) / L;
      if (x < -4 || z < -4 || x > 504 || z > 504) continue;
      const y = floorAt(x, z, hf.heightAt(x, z)) + 1.6;
      for (const sg of [1, -1]) {
        const d = unit((bx - ax) * sg, 0, (bz - az) * sg);
        const left = sg > 0 ? L - s : s;
        if (left < 2) continue;
        const h = march([x, y, z], d, Math.min(12, left));
        if (h && !h.rock) views.push({ id: `road:${r.id}`, place: regionAt(x, y, z), at: [r1(x), r1(y), r1(z)], toward: [r1(x + d[0] * 12), r1(y), r1(z + d[2] * 12)], t: h.t, rock: false, by: h.by, share: 1, what: `the ${r.id.replace(/_/g, ' ')} ahead` });
      }
    }
  }
}
// the rail loop from a car, out to each side (not in the tunnels): a prop within 15 m hides the view
const track = trackPath();
const P: V3 = [0, 0, 0], T: V3 = [0, 0, 0];
for (let s = 0; s < track.length; s += 5) {
  track.at(s, P);
  track.tangent(s, T);
  if (hf.heightAt(P[0], P[2]) > P[1] + 6) continue; // in the rock
  const eye: V3 = [P[0], P[1] + 2.9, P[2]];
  for (const sg of [1, -1]) {
    const d = unit(-T[2] * sg, 0, T[0] * sg);
    const h = march([eye[0] + d[0] * 2, eye[1], eye[2] + d[2] * 2], d, 13);
    if (h && !h.rock) views.push({ id: 'rail:loop', place: regionAt(...eye), at: eye.map(r1) as V3, toward: [r1(eye[0] + d[0] * 15), r1(eye[1]), r1(eye[2] + d[2] * 15)], t: h.t + 2, rock: false, by: h.by, share: 1, what: 'the view from a car of the train' });
  }
}

// ---------------------------------------------------------------- flats
const C = 2, X0 = -5, M = 256;
const occ = new Uint8Array(M * M);
for (let k = 0; k < occJ.occ.length; k += 3) occ[occJ.occ[k + 1]! * M + occJ.occ[k]!] = 1;
const roadDist = (x: number, z: number): number => {
  let best = 1e9;
  for (const r of ROADS) for (let k = 0; k + 1 < r.pts.length; k++) {
    const [ax, az] = r.pts[k]!, [bx, bz] = r.pts[k + 1]!;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - r.width / 2);
  }
  return best;
};
const trackPts: number[][] = [];
for (let s = 0; s < track.length; s += 2) { track.at(s, P); trackPts.push([P[0], P[2], P[1] + 1.5]); }
const trackDist = (x: number, z: number) => Math.min(...trackPts.map((p) => Math.hypot(p[0]! - x, p[1]! - z)));
// per 2 m cell: open (reached, top surface, flat, nothing on it) or not
const open = new Uint8Array(M * M);
const yOf = new Float32Array(M * M);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const x = X0 + (i + 0.5) * C, z = X0 + (j + 0.5) * C;
  const ys: number[] = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { if (iOf(x - 0.75 + a * 0.5) >= N || iOf(z - 0.75 + b * 0.5) >= N) continue; const y = reach[idx(iOf(x - 0.75 + a * 0.5), iOf(z - 0.75 + b * 0.5))]!; if (y === y) ys.push(y); }
  if (ys.length < 12) continue;
  ys.sort((p, q) => p - q);
  const y = ys[ys.length >> 1]!;
  yOf[j * M + i] = y;
  if (Math.abs(y - hf.heightAt(x, z)) > 2 || y < RIVER_Y + 0.5) continue;
  if (ys[ys.length - 1]! - ys[0]! > 0.9) continue; // more than ~25 degrees across the cell
  if (occ[j * M + i]) continue;
  open[j * M + i] = 1;
}
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  if (!open[j * M + i]) continue;
  const x = X0 + (i + 0.5) * C, z = X0 + (j + 0.5) * C;
  if (roadDist(x, z) < 1 || trackDist(x, z) < 3) open[j * M + i] = 0;
}
// distance (m) from each open cell to the nearest cell that is not open: the biggest empty circles
const dist = new Float32Array(M * M).fill(0);
for (let q = 0; q < M * M; q++) dist[q] = open[q] ? 1e9 : 0;
const D1 = C, D2 = C * Math.SQRT2;
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const q = j * M + i; if (!dist[q]) continue;
  const nb = (a: number, b: number, w: number) => (a < 0 || b < 0 || a >= M ? 0 : dist[b * M + a]! + w);
  dist[q] = Math.min(dist[q]!, nb(i - 1, j, D1), nb(i, j - 1, D1), nb(i - 1, j - 1, D2), nb(i + 1, j - 1, D2));
}
for (let j = M - 1; j >= 0; j--) for (let i = M - 1; i >= 0; i--) {
  const q = j * M + i; if (!dist[q]) continue;
  const nb = (a: number, b: number, w: number) => (a >= M || b >= M || a < 0 ? 0 : dist[b * M + a]! + w);
  dist[q] = Math.min(dist[q]!, nb(i + 1, j, D1), nb(i, j + 1, D1), nb(i + 1, j + 1, D2), nb(i - 1, j + 1, D2));
}
interface Flat { place: string; at: V3; across: number; road: number }
const flats: Flat[] = [];
const cand: number[] = [];
for (let q = 0; q < M * M; q++) if (dist[q]! >= 8) cand.push(q); // 16 m across and more: the bar is 25, these are the nearest to it
cand.sort((a, b) => dist[b]! - dist[a]!);
const taken: Flat[] = [];
for (const q of cand) {
  const i = q % M, j = (q / M) | 0;
  const x = X0 + (i + 0.5) * C, z = X0 + (j + 0.5) * C;
  if (taken.some((f) => Math.hypot(f.at[0] - x, f.at[2] - z) < f.across / 2 + 6)) continue;
  const f = { place: regionAt(x, yOf[q]!, z), at: [r1(x), r1(yOf[q]!), r1(z)] as V3, across: Math.round(dist[q]! * 2), road: Math.round(roadDist(x, z)) };
  taken.push(f);
  flats.push(f);
}

// ---------------------------------------------------------------- backs
interface Back { place: string; at: V3; facing: number; seen: string; dist: number; w: number }
const backs: Back[] = [];
const rot = (q: number[], v: V3): V3 => {
  const [x, y, z, w] = q as [number, number, number, number];
  const ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
};
const paths: { id: string; pts: number[][] }[] = ROADS.map((r) => {
  const pts: number[][] = [];
  for (let k = 0; k + 1 < r.pts.length; k++) {
    const [ax, az] = r.pts[k]!, [bx, bz] = r.pts[k + 1]!;
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < L; s += 2) { const x = ax + ((bx - ax) * s) / L, z = az + ((bz - az) * s) / L; pts.push([x, z, hf.heightAt(x, z)]); }
  }
  return { id: r.id, pts };
});
paths.push({ id: 'the rail loop', pts: trackPts });
for (const b of things.boxes) {
  const q = b.slice(6, 10);
  const Z = rot(q, [0, 0, 1]);
  const hz = b[5]!, hx = b[3]!;
  const by = b[1]! - b[4]! + 1.6;
  const back: V3 = [b[0]! - Z[0] * hz, by, b[2]! - Z[2] * hz];
  const n: V3 = unit(-Z[0], 0, -Z[2]);
  let best: { id: string; d: number } | null = null;
  for (const p of paths) for (const [px, pz, py] of p.pts) {
    const dx = px! - back[0], dz = pz! - back[2];
    const d = Math.hypot(dx, dz);
    if (d > 30 || d < 2 || (dx * n[0] + dz * n[2]) / d < 0.5) continue;
    if (best && d >= best.d) continue;
    // in plain sight: nothing between the eye on the path and the wall (rock or another building)
    if (Math.abs(py! - (back[1] - 1.6)) > 12) continue; // another level
    const eyeY = floorAt(px!, pz!, py!) + 1.6;
    const dir = unit(back[0] - px!, back[1] - eyeY, back[2] - pz!);
    const L = Math.hypot(back[0] - px!, back[1] - eyeY, back[2] - pz!);
    const h = march([px!, eyeY, pz!], dir, L - 1.2);
    if (h) continue;
    best = { id: p.id, d };
  }
  if (best) backs.push({ place: regionAt(...back), at: back.map(r1) as V3, facing: Math.round((Math.atan2(n[0], n[2]) * 180) / Math.PI), seen: best.id, dist: Math.round(best.d), w: Math.round(hx * 2) });
}

// ---------------------------------------------------------------- dark runs
// Two measures along each gallery and the rail loop's tunnels, a metre at a
// time: "light", no lamp within its reach (12 m at most); "landmark", no
// chamber, shaft, junction with another gallery, or portal in sight of the
// line (lamps not counted: a row of the same lamp is not a landmark).
interface Dark { place: string; id: string; lack: 'light' | 'landmark'; from: V3; to: V3; len: number }
const darks: Dark[] = [];
const lit = (x: number, y: number, z: number): boolean => things.lamps.some((l) => Math.hypot(l[0]! - x, l[1]! - y, l[2]! - z) < Math.min(l[3]!, 12));
const ends = GALLERIES.flatMap((g) => [g.pts[0]!, g.pts[g.pts.length - 1]!].map((p) => ({ g: g.id, p })));
const portals: V3[] = [];
{
  let inRock = false;
  for (let s = 0; s <= track.length; s += 1) { track.at(s, P); const r = hf.heightAt(P[0], P[2]) > P[1] + 6; if (r !== inRock) portals.push([P[0], P[1], P[2]]); inRock = r; }
}
const landmark = (id: string, x: number, y: number, z: number): boolean =>
  CHAMBERS.some((c) => Math.hypot((x - c.c[0]) / (c.r[0] + 8), (y - c.c[1]) / (c.r[1] + 8), (z - c.c[2]) / (c.r[2] + 8)) < 1) ||
  SHAFTS.some((s) => Math.hypot(s.x - x, s.z - z) < 10 && y > s.stops[0]! - 6) ||
  ends.some((e) => e.g !== id.slice(8) && Math.hypot(e.p[0] - x, e.p[1] - y, e.p[2] - z) < 10) ||
  GALLERIES.some((g) => g.id !== id.slice(8) && g.pts.some((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < 10)) ||
  portals.some((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < 15) ||
  POIS.some((p) => Math.hypot(p.x - x, (p.y ?? y) - y, p.z - z) < 15);
const longest = new Map<string, number>();
function runs(id: string, len: number, at: (s: number, o: V3) => void, inside: (p: V3) => boolean): void {
  for (const lack of ['light', 'landmark'] as const) {
    let start = -1;
    const p: V3 = [0, 0, 0], a: V3 = [0, 0, 0];
    for (let s = 0; s <= len + 0.5; s += 1) {
      const ss = Math.min(s, len);
      at(ss, p);
      const bare = inside(p) && !(lack === 'light' ? lit(p[0], p[1] + 1.5, p[2]) : landmark(id, p[0], p[1], p[2]));
      if (bare && start < 0) start = ss;
      if ((!bare || ss === len) && start >= 0) {
        const end = bare ? ss : ss - 1;
        longest.set(`${id} ${lack}`, Math.max(longest.get(`${id} ${lack}`) ?? 0, end - start));
        if (end - start > 30) { at(start, a); const b: V3 = [0, 0, 0]; at(end, b); darks.push({ place: regionAt(...a), id, lack, from: a.map(r1) as V3, to: b.map(r1) as V3, len: Math.round(end - start) }); }
        start = -1;
      }
    }
  }
}
for (const g of GALLERIES) { const gp = galleryPath(g.id); runs(`gallery:${g.id}`, gp.length, (s, o) => gp.at(s, o), () => true); }
runs('rail:tunnels', track.length, (s, o) => track.at(s, o), (p) => hf.heightAt(p[0], p[2]) > p[1] + 6);
console.error('longest runs', JSON.stringify([...longest].sort((x, y) => y[1] - x[1]).slice(0, 12)));

// ---------------------------------------------------------------- out
const blocked = views.filter((v) => v.id.startsWith('lens') || v.id.startsWith('vista'));
console.error(`views: ${lenses} lenses and ${VISTAS.length} vistas checked, ${blocked.length} blocked within 15 m; roads ahead ${views.filter((v) => v.id.startsWith('road')).length}, rail sides ${views.filter((v) => v.id.startsWith('rail')).length} sample points blocked by a prop`);
console.error(`flats: ${flats.filter((f) => f.across > 25).length} more than 25 m across (${flats.length} more than 16); backs: ${backs.length} of ${things.boxes.length} buildings; dark runs: ${darks.length}`);
writeFileSync(DIR + '/sight.json', JSON.stringify({ views, flats, backs, darks }, null, 1));

// ---------------------------------------------------------------- src/world/design-notes.ts
// One note per finding, with a fix that stays inside the layout (where things
// stand, which way they face, where a lane runs): the art lanes model.
// Findings that are the subject of the view, or that are meant, are left out
// here by the rules in SKIP, with the reason.
const SKIP: [RegExp, string][] = [
  [/^road:livery_lane@204,108/, 'the lane ends at the livery barn door'],
  [/^road:longrope_path/, 'the path ends at the Longrope top station'],
  [/^road:coach_west/, 'the coach road ends at the zone edge gate'],
  [/^lens:(saloon|pump-house)/, 'the subject of the lens itself stands in the first 15 m'],
];
const OUT = process.argv[3];
if (OUT) {
  type Note = { id: string; place: string; kind: 'view' | 'flat' | 'back' | 'dark'; at: V3; radius: number; note: string };
  const notes: Note[] = [];
  const f1 = (v: V3) => `(${v.map((n) => Math.round(n)).join(', ')})`;
  const skip = (key: string) => SKIP.some(([re]) => re.test(key));
  for (const v of views) {
    if (v.id.startsWith('rail')) continue;
    const key = `${v.id}@${Math.round(v.at[0])},${Math.round(v.at[2])}`;
    if (skip(key)) continue;
    const by = v.by ? f1(v.by) : 'the rock';
    let fix: string;
    if (v.id.startsWith('vista') && v.t <= 1) fix = `the stand is inside what stands at ${by}: move the stand 2-3 m clear of it, toward the look`;
    else if (v.id.startsWith('road')) fix = `the way runs into what stands at ${by}: bend the way's point round it, or move it off the way`;
    else fix = `${by} hides ${Math.round(v.share * 100)}% of the view at ${v.t} m: move it out of the line, or set the stand past it`;
    notes.push({ id: `${v.id}-${notes.length + 1}`, place: v.place, kind: 'view', at: v.at, radius: 15, note: `${v.what}: ${fix}.` });
  }
  for (const f of flats.slice(0, 9)) notes.push({ id: `flat-${f.place}-${Math.round(f.at[0])}-${Math.round(f.at[2])}`, place: f.place, kind: 'flat', at: f.at, radius: f.across / 2, note: `open ground ${f.across} m across with nothing a metre high on it (the nearest to the 25 m bar): set a landmark in the middle (a rock group, a dead tree, a wreck) so the eye has a stop.` });
  for (const b of backs) notes.push({ id: `back-${b.place}-${Math.round(b.at[0])}-${Math.round(b.at[2])}`, place: b.place, kind: 'back', at: b.at, radius: b.w / 2, note: `blank back wall, ${b.w} m wide, faces ${b.seen.replace(/_/g, ' ')} ${b.dist} m off in plain sight: a back door and steps, a lean-to, a woodpile, a privy or a stair, or swing the building so a side with a window takes the view.` });
  for (const d of darks) {
    const mid: V3 = [(d.from[0] + d.to[0]) / 2, (d.from[1] + d.to[1]) / 2, (d.from[2] + d.to[2]) / 2].map(r1) as V3;
    notes.push({ id: `dark-${d.id.replace(/^\w+:/, '')}-${Math.round(mid[0])}-${Math.round(mid[2])}`, place: d.place, kind: 'dark', at: mid, radius: d.len / 2, note: `${d.len} m of ${d.id.replace(/^gallery:/, 'the ').replace('rail:tunnels', 'rail tunnel').replace(/_/g, ' ')}, lit but with no landmark, ${f1(d.from)} to ${f1(d.to)}: a side stope, an ore chute, a cart on a siding, a cave-in or a painted sign at the middle.` });
  }
  const seen = new Set<string>();
  for (const n of notes) { let id = n.id, k = 2; while (seen.has(id)) id = `${n.id}-${k++}`; n.id = id; seen.add(id); }
  const q = (t: string) => `'${t.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  const L: string[] = [];
  L.push('// Where the world reads poorly from where the drifter is: views blocked');
  L.push('// near, open ground with nothing on it, blank backs of buildings facing a');
  L.push('// way, mine runs with nothing to tell one stretch from another. GENERATED by');
  L.push('// tools/scan/sight.ts from the world scan (tools/scan/run.sh); the reasons');
  L.push('// and the fixes are in docs/round-1/world.md. For the art and layout lanes:');
  L.push('// nothing reads this at run time.');
  L.push('');
  L.push("export type DesignNoteKind = 'view' | 'flat' | 'back' | 'dark';");
  L.push('');
  L.push('export interface DesignNote {');
  L.push('  id: string;');
  L.push('  /** Region, as pois.ts names them. */');
  L.push('  place: string;');
  L.push('  kind: DesignNoteKind;');
  L.push('  /** Where to stand (view), the middle (flat, dark), the wall at eye height (back). */');
  L.push('  at: [number, number, number];');
  L.push('  /** How far round `at` it reaches (m). */');
  L.push('  radius: number;');
  L.push('  note: string;');
  L.push('}');
  L.push('');
  L.push('export const DESIGN_NOTES: DesignNote[] = [');
  for (const n of notes) L.push(`  { id: ${q(n.id)}, place: ${q(n.place)}, kind: '${n.kind}', at: [${n.at.join(', ')}], radius: ${Math.round(n.radius * 10) / 10}, note: ${q(n.note)} },`);
  L.push('];');
  writeFileSync(OUT, L.join('\n') + '\n');
  console.error(`wrote ${notes.length} notes to ${OUT}`);
}
