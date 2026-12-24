// The baked rock as it travels: half of what mesh-pack.ts makes of it, which keeps every bit of every number.
//
// Its corners stand in the cells of a grid of two metres, one or (seldom) more to a cell, and its triangles come in
// pairs round the edges of that grid. So a corner is a cell and a place in the cell, to the nearest 256th of a metre
// (a corner moves by two millimetres at most, the same one in every chunk that has it, so no seam opens); and a
// triangle says which cells beside its first corner's the others are in, and the second of a pair finds its fourth
// corner from the first three. The order of corners and triangles is the bake's.
//
// Heights, by which things are placed and saves know their world, are not touched here: tools/ride-ground.ts.
import type { Buffers, Chunk } from './mesh-pack';

const PER_M = 256;
/** Units to a cell. */
const CELL = 2 * PER_M;
/** Not to be found by its cell: its number is written out. */
const FAR = 27;
/** A triangle with no second. */
const ALONE = 255;
const STREAMS = 11;

/** To the nearest 256th of a metre (and nought is plain nought, never minus nought: the same bytes by either road). */
export const settle = (metres: number): number => Math.round(metres * PER_M) / PER_M + 0;

/** Which corner a cell has first, chunk by chunk. */
class Cells {
  private at = new Int32Array(0);
  private lo = [0, 0, 0];
  private n = [0, 0, 0];
  constructor(private readonly c: Int32Array) {}
  /** Look at `v` corners, whose cells are written from the start of the list. */
  over(v: number): void {
    const { c, lo, n } = this;
    for (let k = 0; k < 3; k++) {
      let a = Infinity, b = -Infinity;
      for (let i = k; i < v * 3; i += 3) (a = Math.min(a, c[i]!)), (b = Math.max(b, c[i]!));
      (lo[k] = a), (n[k] = v ? b - a + 1 : 0);
    }
    const size = n[0]! * n[1]! * n[2]!;
    if (this.at.length < size) this.at = new Int32Array(size);
    else this.at.fill(0, 0, size);
    for (let i = v - 1; i >= 0; i--) this.at[this.place(c[i * 3]!, c[i * 3 + 1]!, c[i * 3 + 2]!)] = i + 1;
  }
  private place(x: number, y: number, z: number): number {
    const { lo, n } = this;
    return ((x - lo[0]!) * n[1]! + y - lo[1]!) * n[2]! + z - lo[2]!;
  }
  /** The first corner in a cell, or -1. */
  first(x: number, y: number, z: number): number {
    const { lo, n } = this;
    if (x < lo[0]! || y < lo[1]! || z < lo[2]! || x >= lo[0]! + n[0]! || y >= lo[1]! + n[1]! || z >= lo[2]! + n[2]!) return -1;
    return this.at[this.place(x, y, z)]! - 1;
  }
}

const zig = (v: number): number => (v >= 0 ? 2 * v : -2 * v - 1);
const zag = (v: number): number => (v & 1 ? -((v + 1) >> 1) : v >> 1);

export function packRock(chunks: Chunk[], buffers: Buffers): Uint8Array {
  const pos = new Float32Array(buffers['terrain.pos.bin']!), idx = new Uint16Array(buffers['terrain.idx.bin']!);
  const att = new Uint8Array(buffers['terrain.att.bin']!), west = new Uint8Array(buffers['terrain.west.bin']!);
  const out: number[][] = Array.from({ length: STREAMS }, () => []);
  const [cells, low, high, paint, a, aLow, aHigh, bc, pairs, farLow, farHigh] = out as [number[], number[], number[], number[], number[], number[], number[], number[], number[], number[], number[]];
  const C = new Int32Array(Math.max(0, ...chunks.map((c) => c.v)) * 3);
  const map = new Cells(C);
  for (const c of chunks) {
    for (let k = 0; k < 3; k++) {
      let was = 0;
      for (let i = 0; i < c.v; i++) {
        const q = Math.round(pos[(c.vo + i) * 3 + k]! * PER_M);
        const cell = Math.floor(q / CELL);
        const step = i ? zig(cell - was) : cell + 256;
        if (step < 0 || step > (i ? 255 : 65535)) throw new Error('rock-pack: a corner too far from the one before it');
        cells.push(step & 255);
        if (!i) cells.push(step >> 8);
        low.push((q - cell * CELL) & 255);
        high.push((q - cell * CELL) >> 8);
        C[i * 3 + k] = was = cell;
      }
    }
    for (const [from, step, k] of [[att, 4, 0], [att, 4, 1], [att, 4, 2], [att, 4, 3], [west, 1, 0]] as const) {
      let was = 0;
      for (let i = 0; i < c.v; i++) {
        const v = from[(c.vo + i) * step + k]!;
        paint.push((v - was) & 255);
        was = v;
      }
    }
    map.over(c.v);
    const written = (v: number) => (farLow.push(v & 255), farHigh.push(v >> 8));
    /** Corner `v` seen from corner `u`: which cell round it, or its number written out. */
    const beside = (u: number, v: number): number => {
      const [x, y, z] = [0, 1, 2].map((k) => C[v * 3 + k]! - C[u * 3 + k]!) as [number, number, number];
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 1 && map.first(C[v * 3]!, C[v * 3 + 1]!, C[v * 3 + 2]!) === v) return (x + 1) * 9 + (y + 1) * 3 + z + 1;
      written(v);
      return FAR;
    };
    let last: number[] = [];
    let top = 0;
    for (let i = c.io; i < c.io + c.i; ) {
      const t = [idx[i]!, idx[i + 1]!, idx[i + 2]!] as [number, number, number];
      i += 3;
      const seen = last.indexOf(t[0]);
      a.push(seen < 0 ? 4 : seen);
      if (seen < 0) aLow.push((top - t[0]) & 255), aHigh.push(((top - t[0]) >> 8) & 255);
      bc.push(beside(t[0], t[1]), beside(t[0], t[2]));
      top = Math.max(top, t[0] + 1, t[1] + 1, t[2] + 1);
      last = t;
      if (i >= c.io + c.i) continue;
      const u = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
      const fresh = u.filter((v) => !t.includes(v));
      if (fresh.length !== 1) {
        pairs.push(ALONE);
        continue;
      }
      i += 3;
      const d = fresh[0]!;
      const code = u.reduce((p, v) => p * 4 + (v === d ? 3 : t.indexOf(v)), 0);
      const found = map.first(...fourth(C, t, code)) === d;
      pairs.push(code + (found ? 0 : 64));
      if (!found) written(d);
      top = Math.max(top, d + 1);
      last = [...t, d];
    }
  }
  const data = new Uint8Array(STREAMS * 4 + out.reduce((n, s) => n + s.length, 0));
  const sizes = new DataView(data.buffer);
  let at = STREAMS * 4;
  out.forEach((s, i) => {
    sizes.setUint32(i * 4, s.length, true);
    data.set(s, at);
    at += s.length;
  });
  return data;
}

const _d: [number, number, number] = [0, 0, 0];
/** The cell of a pair's fourth corner: over the edge the two share, from the corner of the first that is not in the second. */
function fourth(C: Int32Array, t: readonly number[], code: number): [number, number, number] {
  const e = [code >> 4, (code >> 2) & 3, code & 3];
  const alone = [0, 1, 2].find((k) => !e.includes(k)) ?? 0;
  for (let k = 0; k < 3; k++) {
    let sum = -2 * C[t[alone]! * 3 + k]!;
    for (let j = 0; j < 3; j++) sum += C[t[j]! * 3 + k]!;
    _d[k] = sum;
  }
  return _d;
}

/** Fill the chunks' places in the bake's own buffers, a few ms at a time. */
export async function unpackRock(chunks: Chunk[], buffers: Buffers, data: Uint8Array): Promise<void> {
  const pos = new Float32Array(buffers['terrain.pos.bin']!), idx = new Uint16Array(buffers['terrain.idx.bin']!);
  const att = new Uint8Array(buffers['terrain.att.bin']!), west = new Uint8Array(buffers['terrain.west.bin']!);
  if (data.length < STREAMS * 4) throw new Error('Incomplete rock');
  const sizes = new DataView(data.buffer, data.byteOffset);
  let from = STREAMS * 4;
  const streams = Array.from({ length: STREAMS }, (_, i) => {
    const n = sizes.getUint32(i * 4, true);
    from += n;
    return data.subarray(from - n, from);
  });
  if (from !== data.length) throw new Error('Incomplete rock');
  const [cells, low, high, paint, a, aLow, aHigh, bc, pairs, farLow, farHigh] = streams as [Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array];
  let pc = 0, pq = 0, pp = 0, pa = 0, pl = 0, pb = 0, p2 = 0, pf = 0;
  const C = new Int32Array(Math.max(0, ...chunks.map((c) => c.v)) * 3);
  const map = new Cells(C);
  let start = performance.now();
  for (const c of chunks) {
    for (let k = 0; k < 3; k++) {
      let cell = 0;
      for (let i = 0; i < c.v; i++, pq++) {
        cell = i ? cell + zag(cells[pc++]!) : (cells[pc++]! | (cells[pc++]! << 8)) - 256;
        C[i * 3 + k] = cell;
        pos[(c.vo + i) * 3 + k] = (cell * CELL + low[pq]! + high[pq]! * 256) / PER_M;
      }
    }
    for (let k = 0; k < 5; k++) {
      const to = k < 4 ? att : west;
      const step = k < 4 ? 4 : 1;
      let v = 0;
      for (let i = 0, o = c.vo * step + (k & 3); i < c.v; i++, o += step) to[o] = v = (v + paint[pp++]!) & 255;
    }
    map.over(c.v);
    const written = (): number => farLow[pf]! | (farHigh[pf++]! << 8);
    const beside = (u: number): number => {
      const n = bc[pb++]!;
      if (n === FAR) return written();
      return map.first(C[u * 3]! + ((n / 9) | 0) - 1, C[u * 3 + 1]! + (((n / 3) | 0) % 3) - 1, C[u * 3 + 2]! + (n % 3) - 1);
    };
    const t = [0, 0, 0, 0];
    let top = 0;
    const end = c.io + c.i;
    for (let i = c.io; i < end; ) {
      const seen = a[pa++]!;
      const t0 = seen < 4 ? t[seen]! : top - ((aLow[pl]! | (aHigh[pl++]! << 8)) << 16 >> 16);
      const t1 = beside(t0), t2 = beside(t0);
      (t[0] = t0), (t[1] = t1), (t[2] = t2), (t[3] = -1);
      top = Math.max(top, t0 + 1, t1 + 1, t2 + 1);
      (idx[i] = t0), (idx[i + 1] = t1), (idx[i + 2] = t2);
      i += 3;
      if (i >= end) continue;
      const code = pairs[p2++]!;
      if (code === ALONE) continue;
      const d = code & 64 ? written() : map.first(...fourth(C, t, code & 63));
      t[3] = d;
      top = Math.max(top, d + 1);
      (idx[i] = t[(code >> 4) & 3]!), (idx[i + 1] = t[(code >> 2) & 3]!), (idx[i + 2] = t[code & 3]!);
      i += 3;
    }
    if (performance.now() - start >= 5) {
      performance.measure('terrain:decode', { start });
      await new Promise((resolve) => setTimeout(resolve, 0));
      start = performance.now();
    }
  }
  if (pc !== cells.length || pq !== low.length || pp !== paint.length || pa !== a.length || pb !== bc.length || p2 !== pairs.length || pf !== farLow.length) throw new Error('Incomplete rock');
  performance.measure('terrain:decode', { start });
}
