// What holds memory: typed arrays reachable from the game object and the scene, by owner; textures by size.
(() => {
  const g = __bc.game;
  const MB = (v) => +(v / 1048576).toFixed(1);
  const mem = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1);
  if (window.gc) { gc(); gc(); }
  const now = mem();
  const before = mem();
  window.__pad = new Float32Array(100 * 262144).fill(1); // 100 MB: does the counter see array buffers?
  const pad = mem() - before;
  window.__pad = null;
  if (window.gc) gc();
  // ---- geometry reachable from the scene
  const seen = new Set();
  const geo = new Map();
  let meshes = 0, inst = 0, tris = 0, geos = new Set();
  const nameOf = (o) => { const p = []; for (; o && o !== g.gfx.scene; o = o.parent) p.push(o.name || o.type); return p.reverse().slice(0, 2).join('/'); };
  const addArr = (k, a) => { if (!a || !a.buffer || seen.has(a.buffer)) return; seen.add(a.buffer); geo.set(k, (geo.get(k) || 0) + a.buffer.byteLength); };
  const tex = new Map();
  const addTex = (t, k) => { if (!t || !t.isTexture || tex.has(t.uuid)) return; const im = t.image; const w = im?.width ?? 0, h = im?.height ?? 0, d = im?.depth ?? 1; tex.set(t.uuid, { k: t.name || k, w, h, d, mb: MB(w * h * d * 4 * (t.generateMipmaps ? 1.33 : 1)), data: im?.data ? MB(im.data.byteLength ?? 0) : 0 }); };
  g.gfx.scene.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isLine) {
      meshes++;
      const n = nameOf(o);
      const G = o.geometry;
      if (G && !geos.has(G.uuid)) {
        geos.add(G.uuid);
        for (const a of Object.values(G.attributes)) addArr(n, a.isInterleavedBufferAttribute ? a.data.array : a.array);
        if (G.index) { addArr(n, G.index.array); tris += G.index.count / 3; }
      }
      if (o.isInstancedMesh) { inst += o.count; addArr(n + ' (instances)', o.instanceMatrix.array); if (o.instanceColor) addArr(n + ' (instances)', o.instanceColor.array); }
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) for (const [k, v] of Object.entries(m)) { if (v?.isTexture) addTex(v, k); }
    }
  });
  // ---- everything else reachable from the game: typed arrays by the field that holds them
  const rest = new Map();
  const vis = new WeakSet();
  let objs = 0;
  const q = [[g, 'game']];
  while (q.length && objs < 3e6) {
    const [o, path] = q.pop();
    if (!o || typeof o !== 'object' || vis.has(o)) continue;
    vis.add(o); objs++;
    if (ArrayBuffer.isView(o)) { if (!seen.has(o.buffer)) { seen.add(o.buffer); const k = path.split('.').slice(0, 4).join('.'); rest.set(k, (rest.get(k) || 0) + o.buffer.byteLength); } continue; }
    if (o instanceof ArrayBuffer) continue;
    if (o instanceof Node || o === window) continue;
    if (o.isTexture) addTex(o, path);
    if (o instanceof Map) { let i = 0; for (const [k, v] of o) { if (typeof v === 'object') q.push([v, path + '.m']); if (typeof k === 'object') q.push([k, path + '.k']); if (++i > 400000) break; } continue; }
    if (o instanceof Set) { for (const v of o) q.push([v, path + '.s']); continue; }
    if (Array.isArray(o)) { for (const v of o) if (v && typeof v === 'object') q.push([v, path + '[]']); continue; }
    for (const k of Object.keys(o)) { let v; try { v = o[k]; } catch { continue; } if (v && typeof v === 'object') q.push([v, path.length < 90 ? path + '.' + k : path]); }
  }
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ' ' + MB(v));
  const sum = (m) => MB([...m.values()].reduce((a, b) => a + b, 0));
  const T = [...tex.values()].sort((a, b) => b.mb - a.mb);
  const info = g.gfx.renderer?.info ?? {};
  return JSON.stringify({
    heapAfterGc: now, padSeen: pad, geometryMB: sum(geo), geometryTop: top(geo, 22), otherMB: sum(rest), otherTop: top(rest, 25),
    meshes, geometries: geos.size, instances: inst, trisUnique: Math.round(tris), objectsWalked: objs,
    textures: T.length, texMB: +T.reduce((a, t) => a + t.mb, 0).toFixed(1), texTop: T.slice(0, 16).map((t) => `${t.k} ${t.w}x${t.h}${t.d > 1 ? 'x' + t.d : ''} ${t.mb} (data ${t.data})`),
    infoMem: info.memory ? JSON.parse(JSON.stringify(info.memory)) : null,
    wasm: g.physics?.world ? { bodies: g.physics.world.bodies.len(), colliders: g.physics.world.colliders.len() } : null,
  });
})()
