// The way there. The map's dotted line used to be a ruler laid from the drifter
// to the mark, through houses and off cliffs. This follows ground a person can
// walk: a graph of the whole zone, thinned from the walk map (world/walk.node.ts)
// by tools/scenes/routes.ts and shipped as one file, so a phone only follows it.
//
// Nodes are open ground a few metres apart, on every level (the mesa, the canyon
// floor, the mines, the decks). Two are joined when a person can walk straight
// from one to the other, both ways, without a hop or a drop. Lifts and ladders
// are links of their own, and some are shut until the story opens them.

export interface Link {
  /** Lifts and ladders go both ways from lower a to upper b. Other crossings go a to b only. */
  a: number;
  b: number;
  kind: 'lift' | 'ladder' | 'hop' | 'step' | 'wire' | 'rope';
  id: string;
}

export interface Step {
  x: number;
  y: number;
  z: number;
  /** The way to this point is not walked: it is ridden or climbed. */
  by?: Link['kind'];
}

export interface Route {
  pts: Step[];
  /** Metres on foot. */
  walk: number;
}

export interface GraphData {
  /** x, y, z of each node. */
  nodes: number[];
  /** a, b, and how much worse than a road it is (0..255 for 0..2). */
  edges: number[];
  links: Link[];
}

const MAGIC = 0x31545242; // "BRT1"
const FINE = 16; // a sixteenth of a metre
const BIN = 10;
const BINS = 60;
const EDGE0 = -40;

/** Little-endian: magic, counts, node positions as int16, edges, then the links as JSON. */
export function encode(d: GraphData): Uint8Array {
  const n = d.nodes.length / 3;
  const e = d.edges.length / 3;
  if (n > 65535) throw new Error(`${n} nodes: too many for the file`);
  const json = new TextEncoder().encode(JSON.stringify(d.links));
  const out = new Uint8Array(16 + n * 6 + e * 5 + json.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, MAGIC, true);
  v.setUint32(4, n, true);
  v.setUint32(8, e, true);
  v.setUint32(12, json.length, true);
  let at = 16;
  // (each kind together: it packs smaller)
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++, at += 2) v.setInt16(at, Math.round(d.nodes[i * 3 + k]! * FINE), true);
  for (let k = 0; k < 2; k++) for (let i = 0; i < e; i++, at += 2) v.setUint16(at, d.edges[i * 3 + k]!, true);
  for (let i = 0; i < e; i++) v.setUint8(at++, d.edges[i * 3 + 2]!);
  out.set(json, at);
  return out;
}

/** What it costs to ride or climb, in metres of walking. */
const linkCost = (l: Link, dy: number): number => l.kind === 'lift' ? 25 : 8 + dy * 2;

export class RouteMap {
  readonly count: number;
  readonly links: readonly Link[];
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly z: Float32Array;
  /** Neighbours of node i: next[first[i]] to next[first[i + 1] - 1]. */
  private readonly first: Uint32Array;
  private readonly next: Uint16Array;
  private readonly cost: Float32Array;
  private readonly via = new Map<number, Link[]>();
  private readonly bins: number[][] = [];
  // ---- a search's own marks, kept between searches
  private readonly g: Float64Array;
  private readonly from: Int32Array;
  private readonly seen: Uint32Array;
  private round = 0;

  constructor(buf: ArrayBuffer) {
    const v = new DataView(buf);
    if (v.getUint32(0, true) !== MAGIC) throw new Error('not a route map');
    const n = (this.count = v.getUint32(4, true));
    const e = v.getUint32(8, true);
    const text = v.getUint32(12, true);
    let at = 16;
    const read = (): Float32Array => {
      const a = new Float32Array(n);
      for (let i = 0; i < n; i++, at += 2) a[i] = v.getInt16(at, true) / FINE;
      return a;
    };
    this.x = read();
    this.y = read();
    this.z = read();
    const a = at;
    const b = a + e * 2;
    const w = b + e * 2;
    this.first = new Uint32Array(n + 1);
    for (let i = 0; i < e * 2; i++) this.first[v.getUint16(a + i * 2, true) + 1]!++;
    for (let i = 0; i < n; i++) this.first[i + 1]! += this.first[i]!;
    const fill = this.first.slice(0, n);
    this.next = new Uint16Array(e * 2);
    this.cost = new Float32Array(e * 2);
    for (let i = 0; i < e; i++) {
      const p = v.getUint16(a + i * 2, true);
      const q = v.getUint16(b + i * 2, true);
      const c = this.far(p, q) * (1 + v.getUint8(w + i) / 127.5);
      this.next[fill[p]!] = q;
      this.cost[fill[p]!++] = c;
      this.next[fill[q]!] = p;
      this.cost[fill[q]!++] = c;
    }
    this.links = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, w + e, text))) as Link[];
    for (const l of this.links) for (const k of l.kind === 'lift' || l.kind === 'ladder' ? [l.a, l.b] : [l.a]) this.via.set(k, [...(this.via.get(k) ?? []), l]);
    for (let i = 0; i < BINS * BINS; i++) this.bins.push([]);
    for (let i = 0; i < n; i++) this.bins[this.bin(this.x[i]!, this.z[i]!)]!.push(i);
    this.g = new Float64Array(n);
    this.from = new Int32Array(n);
    this.seen = new Uint32Array(n);
  }

  private far(p: number, q: number): number {
    return Math.hypot(this.x[p]! - this.x[q]!, this.y[p]! - this.y[q]!, this.z[p]! - this.z[q]!);
  }

  private bin(x: number, z: number): number {
    const c = (t: number) => Math.min(BINS - 1, Math.max(0, Math.floor((t - EDGE0) / BIN)));
    return c(z) * BINS + c(x);
  }

  /** The nodes about a place, nearest first; height counts double. Without a height: the nearest on each level. */
  near(x: number, y: number | undefined, z: number, reach = 14): { n: number; d: number }[] {
    const out: { n: number; d: number }[] = [];
    const r = Math.ceil(reach / BIN);
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const bx = x + i * BIN;
        const bz = z + j * BIN;
        if (bx < EDGE0 || bz < EDGE0 || bx >= EDGE0 + BINS * BIN || bz >= EDGE0 + BINS * BIN) continue;
        for (const n of this.bins[this.bin(bx, bz)]!) {
          const d = Math.hypot(this.x[n]! - x, this.z[n]! - z, y === undefined ? 0 : (this.y[n]! - y) * 2);
          if (d <= reach) out.push({ n, d });
        }
      }
    out.sort((a, b) => a.d - b.d);
    if (y !== undefined) return out.slice(0, 5);
    const levels: { n: number; d: number }[] = [];
    for (const o of out) if (!levels.some((l) => Math.abs(this.y[l.n]! - this.y[o.n]!) < 3.5)) levels.push(o);
    return [...new Set([...out.slice(0, 5), ...levels])];
  }

  /**
   * From one place to another, or null if nobody can walk there. `open` says which lifts and ladders can be
   * used now, and which way (`up`: from the lower end).
   */
  path(from: { x: number; y: number; z: number }, to: { x: number; y?: number; z: number }, open: (l: Link, up: boolean) => boolean = () => true): Route | null {
    const starts = this.near(from.x, from.y, from.z);
    const goals = this.near(to.x, to.y, to.z);
    if (!starts.length || !goals.length) return null;
    const round = ++this.round;
    const heap: number[] = [];
    const key: number[] = [];
    const push = (n: number, f: number): void => {
      let i = heap.length;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (key[p]! <= f) break;
        heap[i] = heap[p]!;
        key[i] = key[p]!;
        i = p;
      }
      heap[i] = n;
      key[i] = f;
    };
    const pop = (): number => {
      const top = heap[0]!;
      const n = heap.pop()!;
      const f = key.pop()!;
      const len = heap.length;
      if (len) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= len) break;
          if (c + 1 < len && key[c + 1]! < key[c]!) c++;
          if (key[c]! >= f) break;
          heap[i] = heap[c]!;
          key[i] = key[c]!;
          i = c;
        }
        heap[i] = n;
        key[i] = f;
      }
      return top;
    };
    const guess = (n: number): number => Math.max(0, Math.hypot(this.x[n]! - to.x, this.z[n]! - to.z) - 14);
    const reach = (n: number, g: number, by: number): void => {
      if (this.seen[n] === round && this.g[n]! <= g) return;
      this.seen[n] = round;
      this.g[n] = g;
      this.from[n] = by;
      push(n, g + guess(n));
    };
    // (the last few metres to the mark are not on the graph: a node nearer to it is worth a little more walking)
    const end = new Map(goals.map((o) => [o.n, o.d * 2]));
    let best = Infinity;
    let last = -1;
    for (const s of starts) reach(s.n, s.d * 2, -1);
    while (heap.length) {
      const f = key[0]!;
      const n = pop();
      if (f >= best) break;
      const g = this.g[n]!;
      if (f > g + guess(n) + 1e-3) continue;
      const tail = end.get(n);
      if (tail !== undefined && g + tail < best) {
        best = g + tail;
        last = n;
      }
      for (let i = this.first[n]!; i < this.first[n + 1]!; i++) reach(this.next[i]!, g + this.cost[i]!, n);
      for (const l of this.via.get(n) ?? []) {
        const up = l.a === n;
        if (open(l, up)) {
          const cost = linkCost(l, Math.abs(this.y[l.a]! - this.y[l.b]!));
          reach(up ? l.b : l.a, g + (l.kind === 'wire' ? this.far(l.a, l.b) : cost), n);
        }
      }
    }
    if (last < 0) return null;
    const pts: Step[] = [];
    let walk = 0;
    for (let n = last; n >= 0; n = this.from[n]!) {
      const p = this.from[n]!;
      const link = p >= 0 ? this.via.get(p)?.find((l) => (l.a === n && l.b === p) || (l.b === n && l.a === p)) : undefined;
      if (p >= 0 && (!link || link.kind === 'step' || link.kind === 'hop')) walk += this.far(n, p);
      pts.push({ x: this.x[n]!, y: this.y[n]!, z: this.z[n]!, ...(link && link.kind !== 'step' ? { by: link.kind } : {}) });
    }
    pts.reverse();
    const first = pts[0]!, final = pts[pts.length - 1]!;
    walk += Math.hypot(first.x - from.x, first.z - from.z);
    walk += Math.hypot(final.x - to.x, final.z - to.z);
    return { pts, walk };
  }
}
