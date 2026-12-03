// In the game: what is drawn solid at body height and has no collider there,
// and the reverse. Over a square of the world (default Brasscap: x 180..275,
// z 0..150, a column every 0.2 m) every upward-facing triangle of the props'
// own meshes (the dresser's cells, not the scatter's instanced plants) is laid
// on the columns it covers; a column's drawn top is the highest of those
// between `low` and `top` above the floor there (the ground or a boardwalk).
// A column whose first collider down from `top` is more than `gap` below the
// drawn top is "drawn, not solid": something a body walks through. The
// columns are joined into blobs (8-neighbours) and listed biggest first with
// their middle, size and height. "Hidden" lists colliders standing well above
// anything drawn in their column.
//
//   __solids.run({ x0, x1, z0, z1, step, low, top, gap })  ->  { drawn: [...], hidden: [...] }
//
// tools/scan/solids.sh runs it on a no-reload server and prints the lists.
(() => {
  const g = __bc.game;
  const THREE = __bc.THREE;
  const ph = g.physics;
  const mat = g.world.dresser.propMat;
  const meshes = [];
  g.world.group.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && o.material === mat) meshes.push(o);
  });
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  function blobs(cells, step) {
    const key = (i, j) => i * 100000 + j;
    const left = new Map(cells.map((q) => [key(q.i, q.j), q]));
    const out = [];
    for (const q of cells) {
      if (!left.has(key(q.i, q.j))) continue;
      const stack = [q];
      left.delete(key(q.i, q.j));
      const got = [];
      while (stack.length) {
        const s = stack.pop();
        got.push(s);
        for (let di = -1; di <= 1; di++)
          for (let dj = -1; dj <= 1; dj++) {
            const k = key(s.i + di, s.j + dj);
            const n = left.get(k);
            if (n) {
              left.delete(k);
              stack.push(n);
            }
          }
      }
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, h = 0;
      for (const s of got) {
        x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x);
        z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z);
        h = Math.max(h, s.h);
      }
      out.push({ n: got.length, x: +((x0 + x1) / 2).toFixed(1), z: +((z0 + z1) / 2).toFixed(1), w: +(x1 - x0 + step).toFixed(1), d: +(z1 - z0 + step).toFixed(1), h: +h.toFixed(2) });
    }
    return out.sort((p, q) => q.n - p.n);
  }
  function run(opt = {}) {
    const { x0 = 180, x1 = 275, z0 = 0, z1 = 150, step = 0.2, low = 0.35, top = 1.7, gap = 0.3, min = 3 } = opt;
    const ni = Math.floor((x1 - x0) / step) + 1;
    const nj = Math.floor((z1 - z0) / step) + 1;
    // the floor a body stands on in each column (a boardwalk or the ground), found on demand
    const floor = new Float32Array(ni * nj).fill(NaN);
    const floorAt = (i, j) => {
      const k = i * nj + j;
      let f = floor[k];
      if (Number.isNaN(f)) {
        const x = x0 + i * step;
        const z = z0 + j * step;
        const gy = g.terrain.heightAt(x, z);
        const fy = ph.groundY(x, gy + 0.3, z, 2);
        f = floor[k] = fy > -Infinity ? fy : gy;
      }
      return f;
    };
    const drawnTop = new Float32Array(ni * nj).fill(-1);
    const box = new THREE.Box3();
    const area = new THREE.Box3(new THREE.Vector3(x0, -1e4, z0), new THREE.Vector3(x1, 1e4, z1));
    let tris = 0;
    for (const m of meshes) {
      const geo = m.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      box.copy(geo.boundingBox).applyMatrix4(m.matrixWorld);
      if (!box.intersectsBox(area)) continue;
      const pos = geo.attributes.position;
      const idx = geo.index;
      const n = idx ? idx.count : pos.count;
      for (let t = 0; t < n; t += 3) {
        const ia = idx ? idx.getX(t) : t;
        const ib = idx ? idx.getX(t + 1) : t + 1;
        const ic = idx ? idx.getX(t + 2) : t + 2;
        a.fromBufferAttribute(pos, ia).applyMatrix4(m.matrixWorld);
        b.fromBufferAttribute(pos, ib).applyMatrix4(m.matrixWorld);
        c.fromBufferAttribute(pos, ic).applyMatrix4(m.matrixWorld);
        // area on the ground plane (either winding: an underside is a surface too)
        const den = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (Math.abs(den) < 1e-6) continue;
        const ti0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - x0) / step));
        const ti1 = Math.min(ni - 1, Math.floor((Math.max(a.x, b.x, c.x) - x0) / step));
        const tj0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - z0) / step));
        const tj1 = Math.min(nj - 1, Math.floor((Math.max(a.z, b.z, c.z) - z0) / step));
        if (ti0 > ti1 || tj0 > tj1) continue;
        tris++;
        for (let i = ti0; i <= ti1; i++) {
          const x = x0 + i * step;
          for (let j = tj0; j <= tj1; j++) {
            const z = z0 + j * step;
            const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / den;
            const l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / den;
            const l3 = 1 - l1 - l2;
            if (l1 < 0 || l2 < 0 || l3 < 0) continue;
            const y = l1 * a.y + l2 * b.y + l3 * c.y;
            const h = y - floorAt(i, j);
            const k = i * nj + j;
            if (h >= low && h <= top && h > drawnTop[k]) drawnTop[k] = h;
          }
        }
      }
    }
    const drawn = [];
    const hidden = [];
    for (let i = 0; i < ni; i++) {
      for (let j = 0; j < nj; j++) {
        const k = i * nj + j;
        const x = x0 + i * step;
        const z = z0 + j * step;
        const mh = drawnTop[k];
        const base = floorAt(i, j);
        const s = ph.groundY(x, base + top, z, top + 1);
        const sh = s > -Infinity ? s - base : -1;
        if (mh >= 0 && sh < mh - gap) drawn.push({ i, j, x, z, h: mh });
        else if (mh < 0 && sh > low + gap && sh < top - 0.02) hidden.push({ i, j, x, z, h: sh });
      }
    }
    return { meshes: meshes.length, tris, drawn: blobs(drawn, step).filter((q) => q.n >= min), hidden: blobs(hidden, step).filter((q) => q.n >= min) };
  }
  window.__solids = { run };
  return `solids: ${meshes.length} prop meshes`;
})();
