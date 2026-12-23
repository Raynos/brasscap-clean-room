// What ships of a person that person.py put together: node squeeze.mjs <work/out> <public/people> <name>
// <name>.bin (the far and middle levels, and what is known of the face) and <name>.near.bin (the level for talk).
// Points are put in the order a card likes, the ones a face moves first; each run is packed by meshopt, the whole by gzip.
// Pictures become KTX2 files that hold ASTC as it is, so nothing has to be transcoded on the phone.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder as E } from 'meshoptimizer';

const [from, to, name] = process.argv.slice(2);
await E.ready;
const raw = readFileSync(`${from}/${name}.bin`);
const len = raw.readUInt32LE(0);
const info = JSON.parse(raw.subarray(4, 4 + len).toString('utf8'));
const data = new Uint8Array(raw.subarray(4 + len));
const WIDE = { f32: 4, i16: 2, u16: 2, u32: 4, i8: 1, u8: 1 };
const bytes = (r) => data.slice(r.at, r.at + r.n * r.size * WIDE[r.kind]);
const u16 = (b) => new Uint16Array(b.buffer, b.byteOffset, b.byteLength / 2);

function pack(pieces) {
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
  return { pieces: out, packed: head, size: at, put, body: Buffer.concat(body) };
}

function ship(file, meta, pieces) {
  const p = pack(pieces);
  const h = Buffer.from(JSON.stringify({ ...meta, pieces: p.pieces, packed: p.packed, size: p.size }));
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
