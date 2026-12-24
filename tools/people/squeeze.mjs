// What ships of a person that person.py put together: node squeeze.mjs <work/out> <public/people> <name>
// <name>.bin (the far and middle levels, and what is known of the face) and <name>.near.bin (the level for talk).
// Points are put in the order a card likes, the ones a face moves first; each run is packed by meshopt, the whole by gzip.
// Pictures become KTX2 files that hold ASTC as it is, so nothing has to be transcoded on the phone.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer';

const [from, to, name] = process.argv.slice(2);
await Promise.all([E.ready, S.ready]);
const raw = readFileSync(`${from}/${name}.bin`);
const len = raw.readUInt32LE(0);
const info = JSON.parse(raw.subarray(4, 4 + len).toString('utf8'));
const data = new Uint8Array(raw.subarray(4 + len));
const WIDE = { f32: 4, i16: 2, u16: 2, u32: 4, i8: 1, u8: 1 };
const bytes = (r) => data.slice(r.at, r.at + r.n * r.size * WIDE[r.kind]);
const u16 = (b) => new Uint16Array(b.buffer, b.byteOffset, b.byteLength / 2);

/** Pupils and irises are smaller than what a shorter list may be off by, and an eye without them is white. So they stay as
 * they are: the triangles of a head that hang together in a patch smaller than this (metres), and all the others. */
const PATCH = 0.0125;
function eyesApart(I, P) {
  const top = Int32Array.from({ length: P.length / 3 }, (_, i) => i);
  const find = (i) => {
    while (top[i] !== i) i = top[i] = top[top[i]];
    return i;
  };
  for (let t = 0; t < I.length; t += 3) for (const j of [1, 2]) top[find(I[t + j])] = find(I[t]);
  const box = new Map();
  for (const i of I) {
    const k = find(i);
    if (!box.has(k)) box.set(k, [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
    const b = box.get(k);
    for (let a = 0; a < 3; a++) {
      b[a] = Math.min(b[a], P[i * 3 + a]);
      b[a + 3] = Math.max(b[a + 3], P[i * 3 + a]);
    }
  }
  const eyes = [], rest = [];
  for (let t = 0; t < I.length; t += 3) {
    const b = box.get(find(I[t]));
    (Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < PATCH ? eyes : rest).push(I[t], I[t + 1], I[t + 2]);
  }
  return { eyes, rest };
}
const isHead = (part) => /^(head|(bare |rough |smooth )?face)(@|$)/.test(part);

/** the same body in fewer triangles: for each foe of a gang, a list that looks into the points its level has already */
function thinner(foes, made, lay) {
  const of = {};
  for (const level of ['mid', 'far']) {
    const mine = Object.entries(made).filter(([k]) => k.startsWith(`${level}.`));
    const P = new Float32Array(mine.reduce((n, [, m]) => n + m.P.length, 0));
    const from = {};
    let at = 0;
    for (const [k, m] of mine) {
      from[k] = at;
      P.set(m.P, at * 3);
      at += m.P.length / 3;
    }
    of[level] = { P, from };
  }
  return Object.fromEntries(Object.entries(foes).map(([id, foe]) => {
    const out = { ...foe }, said = [];
    // (never more than so many metres off)
    for (const [key, level, tris, off] of [['half', 'mid', 4000, 0.02], ['least', 'far', 1300, 0.04]]) {
      const { P, from } = of[level];
      const whole = Uint32Array.from(foe.wears.flatMap((w) => { const k = `${level}.${foe.body}.${w}`; return made[k] ? [...made[k].I].map((i) => i + from[k]) : []; }));
      const eyes = level === 'mid' ? foe.wears.filter(isHead).flatMap((w) => { const k = `${level}.${foe.body}.${w}`; return made[k] ? eyesApart(made[k].I, made[k].P).eyes.map((i) => i + from[k]) : []; }) : [];
      const own = new Set(eyes), body = eyes.length ? whole.filter((i) => !own.has(i)) : whole;
      const [J, e] = S.simplify(body, P, 3, Math.min(tris * 3, whole.length) - eyes.length, off, ['Sparse', 'ErrorAbsolute']);
      const I = [...J, ...eyes];
      said.push(`${key} ${whole.length / 3} to ${I.length / 3}, ${(e * 1000).toFixed(0)} mm off`);
      out[key] = lay(new Uint8Array(Uint16Array.from(I).buffer), I.length, 2, 'i', { size: 1, kind: 'u16' });
    }
    console.log(id, said.join(' | '));
    return [id, out];
  }));
}

/** a wardrobe is put together in the game, so each of its parts brings its own shorter list: its edges stay where the next part meets them */
function thinParts(out, made, lay) {
  let was = 0, now = 0;
  for (const [k, { I, P }] of Object.entries(made)) {
    const mid = k.startsWith('mid.');
    const { eyes, rest } = mid && isHead(k.split('.')[2]) ? eyesApart(I, P) : { eyes: [], rest: I };
    const [K] = S.simplify(Uint32Array.from(rest), P, 3, Math.ceil((rest.length / 3) * (mid ? 0.5 : 0.78)) * 3, mid ? 0.02 : 0.04, ['ErrorAbsolute']);
    const J = [...K, ...eyes];
    if (eyes.length) console.log(`${k}: ${eyes.length / 3} triangles of the eyes kept`);
    if (mid) [was, now] = [was + I.length, now + J.length];
    out[k].fewer = lay(new Uint8Array(Uint16Array.from(J).buffer), J.length, 2, 'i', { size: 1, kind: 'u16' });
  }
  console.log(`parts: half is ${((100 * now) / was).toFixed(0)}% of them`);
}

function pack(pieces, foes, kit) {
  const made = {};
  const head = [], body = [];
  let at = 0, put = 0;
  /** one run: where it will lie once unpacked, and how it is packed */
  const lay = (b, n, stride, mode, more) => {
    const enc = mode === 'v' ? E.encodeVertexBufferLevel(b, n, stride, 3, 1) : mode === 'i' ? E.encodeIndexBuffer(b, n, stride) : E.encodeIndexSequence(b, n, stride);
    head.push([at, n, stride, mode, enc.length]);
    body.push(enc);
    const run = { at, n, ...more };
    at += Math.ceil((n * stride) / 4) * 4;
    put += enc.length;
    return run;
  };
  const out = {};
  for (const [k, p] of Object.entries(pieces)) {
    const T = Uint32Array.from(p.index.kind === 'u16' ? u16(bytes(p.index)) : new Uint32Array(bytes(p.index).buffer));
    const [remap, used] = E.reorderMesh(T, true, true);
    if (used !== p.points) console.warn(`${name} ${k}: ${p.points - used} points are in no triangle`);
    const moved = new Uint8Array(used);
    const ids = {};
    for (const [m, r] of Object.entries(p.moves ?? {})) {
      ids[m] = [...u16(bytes(r.ids))].map((i, j) => [remap[i], j]).filter(([i]) => i < used);
      for (const [i] of ids[m]) moved[i] = 1;
    }
    // his eyes turn too
    const part = p.attributes.part && bytes(p.attributes.part);
    if (part) for (let i = 0; i < p.points; i++) if ((part[i * 4] === 1 || part[i * 4] === 2) && remap[i] < used) moved[remap[i]] = 1;
    const place = new Uint32Array(used);
    let n = 0;
    for (const want of [1, 0]) for (let i = 0; i < used; i++) if (moved[i] === want) place[i] = n++;
    const q = { tris: p.tris, points: used, attributes: {} };
    const I = T.map((i) => place[i]);
    q.index = lay(new Uint8Array((used < 65536 ? Uint16Array.from(I) : I).buffer), I.length, used < 65536 ? 2 : 4, 'i', { size: 1, kind: used < 65536 ? 'u16' : 'u32' });
    for (const [a, r] of Object.entries(p.attributes)) {
      const w = r.size * WIDE[r.kind], b = bytes(r), c = new Uint8Array(used * w);
      for (let i = 0; i < p.points; i++) if (remap[i] < used) c.set(b.subarray(i * w, i * w + w), place[remap[i]] * w);
      if (foes && a === 'position') {
        const v = r.kind === 'i16' ? new Int16Array(c.buffer) : new Float32Array(c.buffer), by = r.scale ?? (r.norm ? 1 / 32767 : 1);
        made[k] = { I, P: Float32Array.from({ length: used * 3 }, (_, i) => v[Math.floor(i / 3) * r.size + (i % 3)] * by) };
      }
      const { at: _a, n: _n, ...more } = r;
      q.attributes[a] = lay(c, used, w, 'v', more);
    }
    if (p.moves) {
      q.moves = {};
      for (const [m, r] of Object.entries(p.moves)) {
        const list = ids[m].map(([i, j]) => [place[i], j]).sort((a, b) => a[0] - b[0]);
        if (!list.length) continue;
        const take = (run) => {
          const w = run.size * WIDE[run.kind], b = bytes(run), c = new Uint8Array(list.length * w);
          list.forEach(([, j], i) => c.set(b.subarray(j * w, j * w + w), i * w));
          const { at: _a, n: _n, ...more } = run;
          return lay(c, list.length, w, 'v', more);
        };
        q.moves[m] = { ids: lay(new Uint8Array(Uint16Array.from(list.map((x) => x[0])).buffer), list.length, 2, 's', { size: 1, kind: 'u16' }), by: take(r.by), turn: take(r.turn) };
      }
    }
    out[k] = q;
  }
  if (kit) thinParts(out, made, lay);
  const thin = foes && thinner(foes, made, lay);
  return { pieces: out, foes: thin, packed: head, size: at, put, body: Buffer.concat(body) };
}

function ship(file, meta, pieces) {
  const p = pack(pieces, meta.foes, meta.kit);
  const h = Buffer.from(JSON.stringify({ ...meta, samples: undefined, ...(p.foes && { foes: p.foes }), pieces: p.pieces, packed: p.packed, size: p.size }));
  const n = Buffer.alloc(4);
  n.writeUInt32LE(h.length);
  const z = gzipSync(Buffer.concat([n, h, p.body]), { level: 9 });
  writeFileSync(file, z);
  return `${(z.length / 1024).toFixed(0)} KB, ${(p.size / 1048576).toFixed(2)} MB unpacked`;
}
if (info.gang || info.gear) { // (a gang or a wardrobe has no face, so no level for talk and no pictures)
  const { pieces, ...rest } = info;
  console.log(name, ship(info.gear ? `${to}/${name.replace('-gear', '.gear')}` : `${to}/${name}.gang`, rest, pieces));
  process.exit(0);
}
if (info.alone) { // (a head for a body of the wardrobe: one level, and its pictures as plain ones, a tenth of the card's own kind)
  const { pieces, ...rest } = info;
  console.log(name, 'head', ship(`${to}/${name}.bin`, rest, pieces));
  process.exit(0);
}
const { pieces, ...rest } = info;
const some = (near) => Object.fromEntries(Object.entries(pieces).filter(([k]) => k.startsWith('near') === near));
console.log(name, 'far and mid', ship(`${to}/${name}.bin`, rest, some(false)), '| near', ship(`${to}/${name}.near.bin`, { name: info.name }, some(true)));

/** a picture as ASTC in a KTX2 file, gzipped */
function picture(png, out, block, colour) {
  const tmp = `${out}.tmp.ktx2`;
  execFileSync('basisu', [`-ldr_${block}`, '-ktx2', '-ktx2_no_zstandard', colour ? '-srgb' : '-linear', '-mipmap', '-effort', '4', '-output_file', tmp, '-file', png], { stdio: ['ignore', 'ignore', 'inherit'] });
  const z = gzipSync(readFileSync(tmp), { level: 9 });
  rmSync(tmp);
  writeFileSync(out, z);
  return Math.round(z.length / 1024);
}
const kb = {};
for (const x of ['color', 'detail']) {
  kb[x] = picture(`${from}/${name}-${x}-510.png`, `${to}/${name}-${x}.ktx2`, '6x6', x === 'color');
  kb[`${x} close`] = picture(`${from}/${name}-${x}-1024.png`, `${to}/${name}-${x}-close.ktx2`, '8x8', x === 'color');
}
if (!existsSync(`${to}/locks.ktx2`) || process.env.LOCKS) kb.locks = picture(`${from}/locks-1020.png`, `${to}/locks.ktx2`, '6x6', false);
console.log(name, 'pictures, KB', JSON.stringify(kb));
