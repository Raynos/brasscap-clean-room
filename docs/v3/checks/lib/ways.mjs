// Eyes for walls and doors, in place of a judge who cannot look sixty times a
// second: the walking map of tools/bots/navmap.ts (one spot to a metre, with the
// spots each joins), searched for the way a person would see at a glance.
// Write it first, after each bake: node_modules/.bin/tsx tools/bots/navmap.ts
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../../../../.shots');
let M = null;

function load() {
  if (M || !existsSync(join(DIR, 'nav.bin'))) return M;
  const { n, xs, zs } = JSON.parse(readFileSync(join(DIR, 'nav.json'), 'utf8'));
  const b = readFileSync(join(DIR, 'nav.bin'));
  const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  const col = new Map();
  for (let i = 0; i < n; i++) { const k = xs[i] * 1000 + zs[i]; const c = col.get(k); if (c) c.push(i); else col.set(k, [i]); }
  M = { n, xs, zs, col, ys: new Float32Array(buf, 0, n), to: new Int32Array(buf, n * 4, n * 8), hop: new Uint8Array(buf, n * 37, n) };
  return M;
}

function near([x, y, z], r, dy) {
  let best = -1, bd = Infinity;
  for (let i = Math.round(x) - r; i <= Math.round(x) + r; i++) for (let k = Math.round(z) - r; k <= Math.round(z) + r; k++) for (const s of M.col.get(i * 1000 + k) ?? []) {
    const e = Math.abs(M.ys[s] - y);
    if (e > dy) continue;
    const d = Math.hypot(i - x, k - z) + e * 1.5;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

/** The way on foot from one place to within `r` of another, as [x, y, z] a metre or so apart; null if there is none. */
export function way(from, to, r = 1.5, dy = 1.6) {
  if (!load()) return null;
  const s = near(from, 3, 2.6);
  if (s < 0) return null;
  const h = (i) => Math.max(0, Math.hypot(M.xs[i] - to[0], M.zs[i] - to[2]) - r);
  const G = new Map([[s, 0]]), came = new Map(), shut = new Set(), heap = [[h(s), s]];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } }
    return top;
  };
  while (heap.length) {
    const i = pop()[1];
    if (shut.has(i)) continue;
    shut.add(i);
    if (h(i) <= 0 && Math.abs(M.ys[i] - to[1]) < dy) {
      const path = [];
      for (let k = i; k !== undefined; k = came.get(k)) path.unshift([M.xs[k], M.ys[k], M.zs[k]]);
      return path;
    }
    let sides = 0;
    for (let k = 0; k < 8; k++) if (M.to[i * 8 + k] >= 0) sides++;
    for (let k = 0; k < 8; k++) {
      const j = M.to[i * 8 + k];
      if (j < 0 || shut.has(j)) continue;
      const fall = M.ys[i] - M.ys[j];
      // (the middle of the way rather than its edge, and no drop where there is a slope)
      const g = G.get(i) + (k & 1 ? 1.414 : 1) * (sides < 8 ? 1.7 : 1) + (M.hop[i] & (1 << k) ? 4 : 0) + (fall > 1 ? 3 + fall * 2 : 0);
      if (g >= (G.get(j) ?? Infinity)) continue;
      G.set(j, g); came.set(j, i); push([g + h(j), j]);
    }
  }
  return null;
}
