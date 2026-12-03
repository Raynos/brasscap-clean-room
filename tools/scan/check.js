// In the game, for each piece of guard rails.ts proposes (window.__SEGS, each
// with its set-backs from the lip): the first set-back that stands on the
// game's own collision, or each half alone; none where the game sees no fall
// beside it (the scan missed a surface there), so no guard stands in the open.
;(async () => {
  const g = __bc.game, ph = g.physics;
  ph.streamTerrain = () => {};
  for (const c of ph.chunks) if (!ph.chunkColliders.has(c)) ph.addChunk(c);
  ph.world.step();
  const R = ph.ray;
  const SOLID = (0xffff << 16) | 0x01;
  // the ground under a point near feet height y: the first solid top within w of it
  const ground = (x, y, z, w = 0.6) => {
    R.origin.x = x; R.origin.y = y + w; R.origin.z = z; R.dir.x = 0; R.dir.y = -1; R.dir.z = 0;
    const h = ph.world.castRay(R, 2 * w, true, undefined, SOLID);
    return h ? y + w - h.timeOfImpact : null;
  };
  const lerp = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  const r2 = (v) => v.map((n) => Math.round(n * 100) / 100);
  // a piece stands if its ends sit on the ground (snapped to it) and the ground under it stays within 0.6 m of the line
  const stand = (A0, B0) => {
    const ya = ground(A0[0], A0[1], A0[2], 1.2), yb = ground(B0[0], B0[1], B0[2], 1.2);
    if (ya === null || yb === null) return null;
    const A = [A0[0], ya, A0[2]], B = [B0[0], yb, B0[2]];
    if (Math.abs(yb - ya) > Math.hypot(B[0] - A[0], B[2] - A[2]) * 1.19) return null; // steeper than 50 deg
    for (const t of [0.25, 0.5, 0.75]) {
      const p = lerp(A, B, t);
      if (ground(p[0], p[1], p[2]) === null) return null;
    }
    return [r2(A), r2(B)];
  };
  // the ground falls away beside it: more than 4 m down within 1.5-3.5 m, one side or the other
  const SOLIDS = (0xffff << 16) | 0x03;
  const deep = (x, y, z) => { R.origin.x = x; R.origin.y = y + 1.5; R.origin.z = z; R.dir.x = 0; R.dir.y = -1; R.dir.z = 0; const h = ph.world.castRay(R, 400, true, undefined, SOLIDS); return h ? y + 1.5 - h.timeOfImpact : -1e4; };
  const falls = (A, B) => {
    const m = lerp(A, B, 0.5), dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L;
    for (const sd of [1, -1]) for (const d of [1.5, 2.5, 3.5]) if (m[1] - deep(m[0] + nx * sd * d, m[1], m[2] + nz * sd * d) > 4) return true;
    return false;
  };
  const out = {};
  for (const s of window.__SEGS) {
    let got = null;
    for (const [A, B] of s.alts) { const p = stand(A, B); if (p) { got = [p]; break; } }
    if (!got) {
      // halves, each with whichever set-back stands
      const halves = [];
      for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) {
        let h = null;
        for (const [A, B] of s.alts) { h = stand(lerp(A, B, t0), lerp(A, B, t1)); if (h) break; }
        if (h) halves.push(h);
      }
      got = halves;
    }
    out[s.id] = got.filter((p) => falls(p[0], p[1]));
  }
  return JSON.stringify(out);
})()
