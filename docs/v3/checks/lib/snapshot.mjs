// Takes a heap snapshot over the wire, reads it as it comes (it is far too long
// for one string), and answers one question: what chain of holders keeps this alive?
//   const S = await snapshot(P);  S.path(objectId's heap id)  -> ['window.x', '.y', ...]

export async function snapshot(P) {
  let mode = 'head', head = '', num = 0, inNum = false, n = 0, nodes = null, edges = null, strs = [], tail = '';
  const KEY = { nodes: '"nodes":[', edges: '"edges":[', strings: '"strings":[' };
  const eat = (text) => {
    let i = 0;
    while (i < text.length) {
      if (mode === 'head') {
        head += text.slice(i);
        const at = head.indexOf(KEY.nodes);
        if (at < 0) return;
        const meta = JSON.parse(head.slice(head.indexOf('{', 2), head.lastIndexOf('}', at) + 1));
        eat.meta = meta;
        nodes = new Uint32Array(meta.node_count * meta.meta.node_fields.length);
        edges = new Uint32Array(meta.edge_count * meta.meta.edge_fields.length);
        text = head.slice(at + KEY.nodes.length); i = 0; head = ''; mode = 'nodes'; n = 0; num = 0; inNum = false;
        continue;
      }
      if (mode === 'nodes' || mode === 'edges') {
        const into = mode === 'nodes' ? nodes : edges;
        for (; i < text.length; i++) {
          const c = text.charCodeAt(i);
          if (c >= 48 && c <= 57) { num = num * 10 + c - 48; inNum = true; } else {
            if (inNum) { into[n++] = num; num = 0; inNum = false; }
            if (c === 93) { i++; mode = mode === 'nodes' ? 'toEdges' : 'toStrings'; tail = ''; n = 0; break; }
          }
        }
        continue;
      }
      if (mode === 'toEdges' || mode === 'toStrings') {
        const key = mode === 'toEdges' ? KEY.edges : KEY.strings;
        tail += text.slice(i);
        const at = tail.indexOf(key);
        if (at < 0) { tail = tail.slice(-key.length); return; }
        text = tail.slice(at + key.length); i = 0; tail = '';
        mode = mode === 'toEdges' ? 'edges' : 'strings';
        continue;
      }
      strs.push(text.slice(i));
      return;
    }
  };
  const off = P.hear((m) => { if (m.method === 'HeapProfiler.addHeapSnapshotChunk') eat(m.params.chunk); });
  await P.send('HeapProfiler.enable');
  await P.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  off();
  const s = strs.join('');
  const strings = JSON.parse('[' + s.slice(0, s.lastIndexOf(']') + 1));
  strs = null;
  const { node_fields: nf, edge_fields: ef, edge_types: et, node_types: nt } = eat.meta.meta;
  const N = nf.length, E = ef.length, I = nf.indexOf('id'), NAME = nf.indexOf('name'), EC = nf.indexOf('edge_count'), T = nf.indexOf('type');
  const count = nodes.length / N;
  const first = new Uint32Array(count + 1);
  for (let k = 0, e = 0; k < count; k++) { first[k] = e; e += nodes[k * N + EC]; first[k + 1] = e; }
  const weak = et[0].indexOf('weak'), types = et[0];
  const name = (k) => `${strings[nodes[k * N + NAME]].slice(0, 60)}${nt[0][nodes[k * N + T]] === 'closure' ? '()' : ''}`;
  // breadth first from the root, so each chain is the shortest there is
  const from = new Int32Array(count).fill(-1), by = new Int32Array(count).fill(-1);
  const line = new Uint32Array(count);
  const half = new Map(), other = new Map(), names = new Map();
  const pairOf = (i) => { let p = names.get(i); if (p === undefined) { const s = strings[i], at = s.indexOf('part of key'); p = at < 0 || !s.includes('pair in WeakMap') ? null : s.slice(at); names.set(i, p); } return p; };
  const spread = () => {
    let a = 0, b = 0; line[b++] = 0; from[0] = 0;
    while (a < b) {
      const k = line[a++];
      for (let e = first[k]; e < first[k + 1]; e++) {
        const o = e * E, ty = edges[o];
        if (ty === weak) continue;
        const to = edges[o + 2] / N;
        if (from[to] >= 0) continue;
        // a WeakMap keeps a value only while its key and its table are both alive: go on at the second of the two
        if (types[ty] === 'internal') {
          const pair = pairOf(edges[o + 1]);
          if (pair) { const f = half.get(pair); if (f === undefined) { half.set(pair, k); continue; } if (f === k) continue; other.set(to, f); }
        }
        from[to] = k; by[to] = e; line[b++] = to;
      }
    }
  };
  spread();
  // by heap id, or by the name of a property only that object has
  const find = (id) => { for (let k = 0; k < count; k++) { if (nodes[k * N + I] === id) return k; if (typeof id === 'string') for (let e = first[k]; e < first[k + 1]; e++) if (types[edges[e * E]] === 'property' && strings[edges[e * E + 1]] === id) return k; } return -1; };
  const step = (k) => { const o = by[k] * E, ty = types[edges[o]]; return `${ty === 'element' || ty === 'hidden' ? `[${edges[o + 1]}]` : (ty === 'property' ? '.' : ty + ' ') + strings[edges[o + 1]].slice(0, 90)} : ${name(k)}`; };
  return {
    count,
    path(id) {
      let k = find(id);
      if (k < 0) return ['not in the snapshot'];
      if (from[k] < 0) return ['held by nothing strong'];
      const out = [];
      // a WeakMap step shows its second holder too, with the last few steps to it
      const few = (q) => { const a = []; while (q !== 0 && a.length < 9) { a.push(step(q)); q = from[q]; } return a.reverse(); };
      while (k !== 0) { out.push(step(k)); if (other.has(k)) out.push({ andAlso: few(other.get(k)) }); k = from[k]; }
      return out.reverse();
    },
    /** everything that points straight at it, strong or weak */
    holders(id) {
      const k = find(id), out = {};
      for (let q = 0; q < count; q++) for (let e = first[q]; e < first[q + 1]; e++) if (edges[e * E + 2] / N === k) { const ty = types[edges[e * E]]; const w = `${name(q)} ${ty} ${ty === 'element' || ty === 'hidden' ? '[n]' : strings[edges[e * E + 1]].slice(0, 80)}`; out[w] = (out[w] ?? 0) + 1; }
      return Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([w, c]) => `${c} x ${w}`);
    },
  };
}
