// Reads a plain GLB: every mesh node as one flat list of corners in the scene's space. Positions,
// normals, vertex colours, our own `_GRAIN` (which way timber runs) and the material's plain
// colour and roughness are taken; pictures are not: a model that needs them is told off.
import { readFileSync } from 'node:fs';

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READ = {
  5120: ['readInt8', 1, 127],
  5121: ['readUInt8', 1, 255],
  5122: ['readInt16LE', 2, 32767],
  5123: ['readUInt16LE', 2, 65535],
  5125: ['readUInt32LE', 4, 1],
  5126: ['readFloatLE', 4, 1],
};

/** a then b, both column by column. */
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};

const local = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
};

const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};

/** @returns {{ nodes: { name: string, pos: number[], nrm: number[], col: number[], grain: number[], idx: number[] }[], extras: any }} */
export function readGlb(file) {
  const raw = readFileSync(file);
  if (raw.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${file}: not a GLB`);
  const len = raw.readUInt32LE(12);
  const doc = JSON.parse(raw.toString('utf8', 20, 20 + len));
  const bin = raw.subarray(28 + len);
  if (doc.images?.length) throw new Error(`${file}: holds ${doc.images.length} picture(s); paint its corners instead`);

  const read = (i) => {
    const a = doc.accessors[i];
    if (a.sparse) throw new Error(`${file}: sparse accessor`);
    const v = doc.bufferViews[a.bufferView];
    const n = SIZE[a.type];
    const [fn, bytes, one] = READ[a.componentType];
    const step = v.byteStride ?? n * bytes;
    const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const out = new Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) out[k * n + j] = bin[fn](at + k * step + j * bytes) / (a.normalized ? one : 1);
    return { n, count: a.count, out };
  };

  const nodes = [];
  const walk = (i, up) => {
    const n = doc.nodes[i];
    const m = mul(up, local(n));
    if (n.mesh !== undefined) {
      const o = { name: n.name ?? doc.meshes[n.mesh].name ?? `node${i}`, pos: [], nrm: [], col: [], grain: [], idx: [] };
      for (const p of doc.meshes[n.mesh].primitives) {
        if ((p.mode ?? 4) !== 4) throw new Error(`${file}: ${o.name}: not triangles`);
        const has = p.attributes;
        const base = o.pos.length / 3;
        const P = read(has.POSITION);
        const N = has.NORMAL !== undefined ? read(has.NORMAL) : null;
        const C = has.COLOR_0 !== undefined ? read(has.COLOR_0) : null;
        const G = has._GRAIN !== undefined ? read(has._GRAIN) : null;
        const pbr = doc.materials?.[p.material]?.pbrMetallicRoughness ?? {};
        const tint = pbr.baseColorFactor ?? [1, 1, 1, 1];
        // a corner's alpha is its gloss; a model from elsewhere says it by its material's roughness
        const gloss = p.material === undefined ? null : Math.max(0, Math.min(1, (1 - (pbr.roughnessFactor ?? 1)) / 0.72));
        const idx = p.indices !== undefined ? read(p.indices).out : [...Array(P.count).keys()];
        for (let k = 0; k < P.count; k++) {
          const [x, y, z] = P.out.slice(k * 3, k * 3 + 3);
          o.pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
          if (N) {
            const [a, b, c] = N.out.slice(k * 3, k * 3 + 3);
            o.nrm.push(...unit([m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c]));
          }
          const c = C ? C.out.slice(k * C.n, k * C.n + 3) : [1, 1, 1];
          o.col.push(c[0] * tint[0], c[1] * tint[1], c[2] * tint[2], gloss ?? (C?.n === 4 ? C.out[k * 4 + 3] : 0));
          if (G) o.grain.push(...G.out.slice(k * 4, k * 4 + 4));
          else o.grain.push(0, 0, 0, 0);
        }
        for (const q of idx) o.idx.push(base + q);
        if (!N) o.nrm.push(...roundNormals(o.pos, idx, base, P.count));
      }
      nodes.push(o);
    }
    for (const c of n.children ?? []) walk(c, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const i of doc.scenes[doc.scene ?? 0].nodes) walk(i, I);
  return { nodes, extras: doc.extras ?? {} };
}

/** For a model with no normals: each corner takes its faces', weighed by their size. */
function roundNormals(pos, idx, base, count) {
  const s = new Array(count * 3).fill(0);
  for (let t = 0; t < idx.length; t += 3) {
    const q = [0, 1, 2].map((e) => (base + idx[t + e]) * 3);
    const u = [0, 1, 2].map((e) => pos[q[1] + e] - pos[q[0] + e]);
    const w = [0, 1, 2].map((e) => pos[q[2] + e] - pos[q[0] + e]);
    const c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (let e = 0; e < 3; e++) for (let j = 0; j < 3; j++) s[idx[t + e] * 3 + j] += c[j];
  }
  const out = [];
  for (let k = 0; k < count; k++) out.push(...unit(s.slice(k * 3, k * 3 + 3)));
  return out;
}
