#!/usr/bin/env node
// The model importer: turns the GLB files of a pack into what the game draws.
//
//   node tools/packs/make.mjs [pack ...]      (every pack with a pack.json, if none is named)
//
// Reads art/<pack>/pack.json and art/<pack>/glb/<piece>.glb (made by art/lib/run.py in Blender). A
// piece's levels of detail are its nodes `<piece>.L0`, `.L1`, `.L2`; a model that comes with one
// level gets the others from the simplifier. Writes public/packs/<pack>.pack (all shapes, packed)
// and src/world/props/packs/<pack>.json (names, sizes, colliders, lamps: what the game and the tests
// need without the shapes). A pack with a piece that breaks a rule in `check` is not written.
//
// pack.json: { "place", "licence", "pieces": { "<name>": {
//    "why"     where it stands and what it is for
//    "size"    [w, h, d] metres of level 0, kept to 2 cm
//    "max"     [L0, L1, L2] triangles
//    "solids"  [[cx, cy, cz, hx, hy, hz], ...] boxes; "posts" [[x, z, r, h, y0?], ...] round ones;
//              at most three in all, never worked out from the shape
//    "hangs"   true when its foot is not at 0
//    "near"    how far level 0 and level 1 reach, metres, in place of the rule by size
//    "far"     past this it is not drawn at all } } }
//
// A corner is 16 bytes: place 3 x 16 bits in the piece's box, normal 3 x 8, which grain (an entry of
// the piece's own table) 8, colour 3 x 8 (its root), gloss 8 (252 up: it glows, 2 to the g - 252
// times over), two spare. The file holds the same numbers as steps (src/world/props/pack-bytes.ts).
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { pack as wire } from '../../src/world/props/pack-bytes.ts';
import { readGlb } from './glb.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ART = join(ROOT, 'art');
const asked = process.argv.slice(2);
const names = asked.length ? asked : readdirSync(ART).filter((d) => existsSync(join(ART, d, 'pack.json')));
await MeshoptSimplifier.ready;

const blank = () => ({ pos: [], nrm: [], col: [], grain: [], idx: [] });

/** A lighter level of a model that comes with only one. */
function thinned(l, share) {
  const want = Math.floor((l.idx.length * share) / 3) * 3;
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(l.idx), new Float32Array(l.pos), 3, new Float32Array(l.col), 4, [0.4, 0.4, 0.4, 0], null, want, 0.08, []);
  const seen = new Map();
  const o = blank();
  for (const i of idx) {
    if (!seen.has(i)) {
      seen.set(i, o.pos.length / 3);
      o.pos.push(...l.pos.slice(i * 3, i * 3 + 3));
      o.nrm.push(...l.nrm.slice(i * 3, i * 3 + 3));
      o.col.push(...l.col.slice(i * 4, i * 4 + 4));
      o.grain.push(...l.grain.slice(i * 4, i * 4 + 4));
    }
    o.idx.push(seen.get(i));
  }
  return o;
}

/** All the nodes of a model as one level. */
const joined = (nodes) => {
  const o = blank();
  for (const n of nodes) {
    const base = o.pos.length / 3;
    for (const k of ['pos', 'nrm', 'col', 'grain']) for (const x of n[k]) o[k].push(x);
    for (const i of n.idx) o.idx.push(base + i);
  }
  return o;
};

const boxOf = (levels) => {
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (const l of levels)
    for (let i = 0; i < l.pos.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], l.pos[i]);
      hi[i % 3] = Math.max(hi[i % 3], l.pos[i]);
    }
  return [lo, hi];
};

/** The rules every piece keeps. */
function check(name, def, levels) {
  const bad = [];
  const [lo, hi] = boxOf([levels[0]]);
  const size = hi.map((h, i) => h - lo[i]);
  if (!def.why) bad.push('no place: say in "why" where it stands (a piece with no place is not made)');
  if (levels.some((l) => ['pos', 'nrm', 'col'].some((k) => l[k].some((x) => !Number.isFinite(x))))) bad.push('broken numbers');
  levels.forEach((l, i) => {
    const t = l.idx.length / 3;
    if (def.max?.[i] && t > def.max[i]) bad.push(`level ${i}: ${t} triangles, over ${def.max[i]}`);
    if (i && l.idx.length > levels[i - 1].idx.length) bad.push(`level ${i} is heavier than level ${i - 1}`);
    if (l.pos.length / 3 > 65535) bad.push(`level ${i}: ${l.pos.length / 3} corners`);
  });
  if (!def.size) bad.push(`no size (it is [${size.map((s) => s.toFixed(2)).join(', ')}])`);
  else size.forEach((s, i) => Math.abs(s - def.size[i]) > 0.02 && bad.push(`${['wide', 'high', 'deep'][i]} ${s.toFixed(3)} m, not ${def.size[i]}`));
  if (!def.hangs && (lo[1] > 0.02 || lo[1] < -0.35)) bad.push(`its foot is at ${lo[1].toFixed(3)} m, not 0`);
  if ((def.solids?.length ?? 0) + (def.posts?.length ?? 0) > 3) bad.push('more than three colliders');
  return bad.map((b) => `${name}: ${b}`);
}

/**
 * Where a piece touches the ground, as rectangles [x0, z0, x1, z1], the largest first: the shade laid
 * under it goes there. All of it under 10 cm is marked on a grid, and marks a hand apart are one foot
 * (so a crate has one, a wagon one for each wheel).
 */
function feet(l, lo) {
  const S = 0.06;
  const on = new Map();
  const mark = (x, z) => on.set(`${Math.floor(x / S)},${Math.floor(z / S)}`, [Math.floor(x / S), Math.floor(z / S), x, z]);
  for (let t = 0; t < l.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((e) => l.pos.slice(l.idx[t + e] * 3, l.idx[t + e] * 3 + 3));
    if (Math.min(a[1], b[1], c[1]) > lo[1] + 0.1) continue;
    const n = Math.min(60, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(a[0] - c[0], a[2] - c[2]), Math.hypot(b[0] - c[0], b[2] - c[2])) / S) + 1);
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const [u, v] = [i / n, j / n];
        const p = [0, 1, 2].map((e) => a[e] + (b[e] - a[e]) * u + (c[e] - a[e]) * v);
        if (p[1] < lo[1] + 0.1) mark(p[0], p[2]);
      }
  }
  const out = [];
  while (on.size) {
    const [k0, first] = on.entries().next().value;
    on.delete(k0);
    const todo = [first];
    const r = [1e9, 1e9, -1e9, -1e9];
    while (todo.length) {
      const [i, j, x, z] = todo.pop();
      r[0] = Math.min(r[0], x);
      r[1] = Math.min(r[1], z);
      r[2] = Math.max(r[2], x);
      r[3] = Math.max(r[3], z);
      for (let di = -2; di <= 2; di++)
        for (let dj = -2; dj <= 2; dj++) {
          const k = `${i + di},${j + dj}`;
          if (on.has(k)) {
            todo.push(on.get(k));
            on.delete(k);
          }
        }
    }
    out.push(r.map((x) => Math.round(x * 1000) / 1000));
  }
  const area = (r) => (r[2] - r[0] + 0.05) * (r[3] - r[1] + 0.05);
  // (one inside another is already dark)
  const big = out.sort((a, b) => area(b) - area(a)).filter((r) => area(r) > 0.008);
  return big.filter((r, i) => !big.slice(0, i).some((q) => q[0] <= r[0] && q[1] <= r[1] && q[2] >= r[2] && q[3] >= r[3])).slice(0, 6);
}

/** One level's corners, packed; `grains` is the piece's table of grains, added to as needed. */
function pack(l, lo, hi, grains, known) {
  const n = l.pos.length / 3;
  const b = Buffer.alloc(n * 16);
  for (let i = 0; i < n; i++) {
    const o = i * 16;
    for (let j = 0; j < 3; j++) {
      b.writeUInt16LE(Math.round(((l.pos[i * 3 + j] - lo[j]) / (hi[j] - lo[j] || 1)) * 65535), o + j * 2);
      b.writeInt8(Math.max(-127, Math.min(127, Math.round(l.nrm[i * 3 + j] * 127))), o + 6 + j);
    }
    const g = l.grain.slice(i * 4, i * 4 + 4).map((x) => Math.round(x * 24));
    const key = g.join(',');
    let q = known.get(key);
    if (q === undefined) {
      if (grains.length < 255) {
        q = grains.length;
        grains.push(g);
      } else {
        const off = grains.map((h) => h.reduce((s, x, e) => s + (x - g[e]) ** 2, 0));
        q = off.indexOf(Math.min(...off));
      }
      known.set(key, q);
    }
    b.writeUInt8(q, o + 9);
    const c = l.col.slice(i * 4, i * 4 + 4);
    const top = Math.max(c[0], c[1], c[2]);
    const glow = top > 1.001 ? Math.min(3, Math.ceil(Math.log2(top))) : -1;
    const div = glow >= 0 ? 1 << glow : 1;
    for (let j = 0; j < 3; j++) b.writeUInt8(Math.round(Math.sqrt(Math.max(0, Math.min(1, c[j] / div))) * 255), o + 10 + j);
    b.writeUInt8(glow >= 0 ? 252 + glow : Math.round(Math.max(0, Math.min(1, c[3])) * 250), o + 13);
  }
  return b;
}

for (const name of names) {
  const dir = join(ART, name);
  const list = JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8'));
  const wrong = list.licence ? [] : [`${name}: no licence`];
  const out = { pack: name, pieces: {} };
  const chunks = [];
  let at = 0;
  const push = (buf) => {
    const pad = -buf.length & 3;
    const o = at;
    chunks.push(buf, Buffer.alloc(pad));
    at += buf.length + pad;
    return o;
  };
  for (const [piece, def] of Object.entries(list.pieces)) {
    const file = join(dir, 'glb', piece + '.glb');
    if (!existsSync(file)) {
      wrong.push(`${piece}: not built: blender -b --factory-startup -P art/lib/run.py -- ${name} ${piece}`);
      continue;
    }
    const { nodes, extras } = readGlb(file);
    let levels = [0, 1, 2].map((i) => nodes.find((n) => new RegExp(`(\\.L|_LOD)${i}$`, 'i').test(n.name))).filter(Boolean);
    if (!levels.length) levels = [joined(nodes)];
    if (levels.length === 1) levels.push(thinned(levels[0], 0.3), thinned(levels[0], 0.08));
    const bad = check(piece, def, levels);
    if (bad.length) {
      wrong.push(...bad);
      continue;
    }
    const [lo, hi] = boxOf(levels);
    const grains = [[0, 0, 0, 0]];
    const known = new Map([['0,0,0,0', 0]]);
    const L = levels.map((l) => [push(pack(l, lo, hi, grains, known)), l.pos.length / 3, push(Buffer.from(new Uint16Array(l.idx).buffer)), l.idx.length]);
    const round = (x) => Math.round(x * 1e4) / 1e4;
    const p = (out.pieces[piece] = { lo: lo.map(round), hi: hi.map(round), levels: L, grains: grains.map((g) => g.map((x) => Math.round((x / 24) * 127))) });
    for (const k of ['solids', 'posts', 'near', 'far']) if (def[k] !== undefined) p[k] = def[k];
    if (!def.hangs) p.foot = feet(levels[0], boxOf([levels[0]])[0]);
    if (extras.lamps?.length) p.lamps = extras.lamps;
    if (extras.prints?.length) p.prints = extras.prints;
  }
  if (wrong.length) {
    console.error(wrong.join('\n') + `\n${name}: not written`);
    process.exitCode = 1;
    continue;
  }
  const raw = Buffer.concat(chunks);
  const zip = gzipSync(wire(raw, Object.values(out.pieces).flatMap((p) => p.levels), (b) => gzipSync(b).length), { level: 9 });
  mkdirSync(join(ROOT, 'public/packs'), { recursive: true });
  mkdirSync(join(ROOT, 'src/world/props/packs'), { recursive: true });
  writeFileSync(join(ROOT, 'public/packs', name + '.pack'), zip);
  writeFileSync(join(ROOT, 'src/world/props/packs', name + '.json'), JSON.stringify(out).replace(/"([a-z_0-9]+)":\{"lo"/g, '\n"$1":{"lo"') + '\n');
  console.log(`${name}: ${Object.keys(out.pieces).length} pieces, ${(raw.length / 1024).toFixed(0)} KB, ${(zip.length / 1024).toFixed(0)} KB to download`);
  for (const [n, p] of Object.entries(out.pieces)) console.log(`  ${n.padEnd(18)} ${p.levels.map((l) => l[3] / 3).join('/').padEnd(16)} ${p.hi.map((h, i) => (h - p.lo[i]).toFixed(2)).join(' x ')}`);
}
