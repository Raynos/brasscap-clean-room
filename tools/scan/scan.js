// In-browser: a layered collision map of the whole zone at 0.5 m.
// window.__scan = { n, x0, step, terr: Float32Array runs, props: [...] }
// Call repeatedly; each call does a band of rows. Returns progress.
(() => {
  const g = __bc.game, ph = g.physics;
  if (!ph.__all) {
    ph.streamTerrain = () => {};
    for (const c of ph.chunks) if (!ph.chunkColliders.has(c)) ph.addChunk(c);
    ph.world.step();
    ph.__all = 1;
  }
  const X0 = -5, STEP = 0.5, N = 1021;
  let S = window.__scan;
  if (!S) {
    const terr = new Set([...ph.chunkColliders.values()].map((c) => c.handle));
    S = window.__scan = { X0, STEP, N, row: 0, terrRows: [], terr, propDone: 0, props: [] };
  }
  const R = ph.ray;
  const FILT = (0xffff << 16) | 0x11;
  const pred = (c) => S.terr.has(c.handle);
  const t0 = performance.now();
  while (S.row < N && performance.now() - t0 < 8000) {
    const z = X0 + S.row * STEP;
    const out = [];
    for (let i = 0; i < N; i++) {
      const x = X0 + i * STEP;
      let y = 540;
      const hs = [];
      for (let k = 0; k < 12; k++) {
        R.origin.x = x; R.origin.y = y; R.origin.z = z;
        R.dir.x = 0; R.dir.y = -1; R.dir.z = 0;
        const h = ph.world.castRayAndGetNormal(R, y + 60, false, undefined, FILT, undefined, undefined, pred);
        if (!h) break;
        const hy = y - h.timeOfImpact;
        hs.push(+hy.toFixed(2), +h.normal.y.toFixed(2));
        y = hy - 0.02;
      }
      out.push(hs.length / 2, ...hs);
    }
    S.terrRows.push(out);
    S.row++;
  }
  if (S.row >= N && !S.propDone) {
    // props: every fixed collider that is not rock, as exact top/bottom per column
    const cols = [];
    const SUB = [];
    for (const a of [-0.24, -0.12, 0, 0.12, 0.24]) for (const b of [-0.24, -0.12, 0, 0.12, 0.24]) SUB.push([a, b]);
    ph.world.colliders.forEach((c) => {
      if (S.terr.has(c.handle)) return;
      const body = c.parent();
      if (body && !body.isFixed()) return;
      const grp = c.collisionGroups() >>> 16;
      if (!(grp & 0x11)) return;
      if (c.isSensor()) return;
      const t = c.translation();
      const sh = c.shape;
      let r = 1;
      if (sh.halfExtents) r = Math.hypot(sh.halfExtents.x, sh.halfExtents.y, sh.halfExtents.z);
      else if (sh.radius !== undefined && sh.halfHeight !== undefined) r = Math.hypot(sh.radius, sh.halfHeight);
      else if (sh.radius !== undefined) r = sh.radius;
      let minx = t.x - r, maxx = t.x + r, minz = t.z - r, maxz = t.z + r, top = t.y + r + 1, bot = t.y - r - 1;
      if (sh.vertices) {
        minx = minz = top = Infinity; maxx = maxz = bot = -Infinity;
        const v = sh.vertices;
        for (let i = 0; i < v.length; i += 3) {
          minx = Math.min(minx, v[i] + t.x); maxx = Math.max(maxx, v[i] + t.x);
          minz = Math.min(minz, v[i + 2] + t.z); maxz = Math.max(maxz, v[i + 2] + t.z);
          top = Math.max(top, v[i + 1] + t.y + 1); bot = Math.min(bot, v[i + 1] + t.y - 1);
        }
      }
      const cells = [];
      const i0 = Math.max(0, Math.floor((minx - X0) / STEP)), i1 = Math.min(N - 1, Math.ceil((maxx - X0) / STEP));
      const j0 = Math.max(0, Math.floor((minz - X0) / STEP)), j1 = Math.min(N - 1, Math.ceil((maxz - X0) / STEP));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          // the whole 0.5 m square, not its centre: a thin rail must not slip between samples
          let hi = -Infinity, lo = Infinity;
          for (const [ox, oz] of SUB) {
            const x = X0 + i * STEP + ox, z = X0 + j * STEP + oz;
            R.origin.x = x; R.origin.y = top; R.origin.z = z; R.dir.x = 0; R.dir.y = -1; R.dir.z = 0;
            const a = c.castRay(R, top - bot, true);
            if (a < 0 || a === null || a === undefined) continue;
            R.origin.y = bot; R.dir.y = 1;
            const b = c.castRay(R, top - bot, true);
            hi = Math.max(hi, top - a); lo = Math.min(lo, bot + Math.max(0, b));
          }
          if (hi > -Infinity) cells.push(i, j, +hi.toFixed(2), +lo.toFixed(2));
        }
      if (cells.length) cols.push({ h: c.handle, rail: grp & 0x10 ? 1 : 0, kind: sh.type, x: +t.x.toFixed(2), y: +t.y.toFixed(2), z: +t.z.toFixed(2), cells });
    });
    S.props = cols;
    S.propDone = 1;
  }
  return S.row + '/' + N + ' props ' + S.propDone + ' ' + (S.props.length || '');
})()
