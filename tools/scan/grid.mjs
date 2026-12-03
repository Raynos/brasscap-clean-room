// The layered collision map from scan.js, as solid intervals per column.
import { readFileSync } from 'node:fs';

export const X0 = -5, STEP = 0.5, N = 1021;
export const CLIMB_STEP = 0.46, BODY = 1.72, MAX_SLOPE_NY = Math.cos((54 * Math.PI) / 180);

export function load(dir) {
  const rows = [];
  for (const line of readFileSync(dir + '/terr.jsonl', 'utf8').split('\n')) {
    if (!line.trim()) continue;
    for (const r of JSON.parse(JSON.parse(line))) rows.push(r);
  }
  if (rows.length !== N) throw new Error('rows ' + rows.length);
  const props = JSON.parse(JSON.parse(readFileSync(dir + '/props.json', 'utf8')));
  // per column: intervals [bot, top, ny, src] sorted top-down after merge
  const cols = new Array(N * N);
  for (let j = 0; j < N; j++) {
    const r = rows[j];
    let p = 0;
    for (let i = 0; i < N; i++) {
      const n = r[p++];
      const hs = [];
      for (let k = 0; k < n; k++) { hs.push([r[p], r[p + 1]]); p += 2; }
      const iv = [];
      for (let k = 0; k < n; k += 2) {
        const top = hs[k][0], ny = hs[k][1];
        const bot = k + 1 < n ? hs[k + 1][0] : -1e4;
        iv.push([bot, top, ny, -1]);
      }
      cols[j * N + i] = iv;
    }
  }
  for (const pr of props) {
    const c = pr.cells;
    for (let k = 0; k < c.length; k += 4) {
      const i = c[k], j = c[k + 1];
      cols[j * N + i].push([c[k + 3], c[k + 2], 1, pr.h, pr.rail]);
    }
  }
  // merge overlapping intervals; keep ny and src of the one whose top wins
  for (let q = 0; q < cols.length; q++) {
    const iv = cols[q];
    if (iv.length < 2) continue;
    iv.sort((a, b) => b[1] - a[1]);
    const out = [iv[0].slice()];
    for (let k = 1; k < iv.length; k++) {
      const last = out[out.length - 1], cur = iv[k];
      if (cur[1] >= last[0] - 0.05) last[0] = Math.min(last[0], cur[0]);
      else out.push(cur.slice());
    }
    cols[q] = out;
  }
  return { cols, props };
}

export const idx = (i, j) => j * N + i;
export const xOf = (i) => X0 + i * STEP;
export const iOf = (x) => Math.round((x - X0) / STEP);

/** Floors of a column: tops with BODY of air over them. [y, ny, src, ceil] */
export function floors(iv) {
  const out = [];
  for (let k = 0; k < iv.length; k++) {
    const ceil = k === 0 ? 1e4 : iv[k - 1][0];
    if (ceil - iv[k][1] >= BODY) out.push([iv[k][1], iv[k][2], iv[k][3], ceil]);
  }
  return out;
}

/** Highest solid top at or under y in a column, with its interval, or null; and whether a solid blocks [lo, hi]. */
export function topUnder(iv, y) {
  for (const s of iv) if (s[1] <= y + 1e-3) return s;
  return null;
}
export function blocks(iv, lo, hi) {
  for (const s of iv) if (s[1] > lo && s[0] < hi) return s;
  return null;
}
