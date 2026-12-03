// In the game: what stands on the ground, everywhere, as a 2 m map. Every
// dressed thing of the world (props, buildings, plants, rocks) that is at
// least a metre high or a stride and a half across marks the 2 m cells its footprint
// covers, at the height it stands; instanced things mark each instance. The
// rock itself, the sky, people and the far blocks (copies of what is already
// counted) do not count. Out: [i, j, y] triples, cell 2 m from (-5, -5).
(() => {
  const g = __bc.game, THREE = __bc.THREE;
  const C = 2, X0 = -5, N = 256;
  const occ = new Map();
  const mark = (x, z, y) => {
    const i = Math.floor((x - X0) / C), j = Math.floor((z - X0) / C);
    if (i < 0 || j < 0 || i >= N || j >= N) return;
    const k = j * N + i;
    const o = occ.get(k);
    if (o === undefined || y > o) occ.set(k, y);
  };
  const box = new THREE.Box3(), m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  const foot = (b) => {
    const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
    if (sy < 1 && Math.max(sx, sz) < 1.5) return; // grass, pebbles and the ground's stones are not a landmark
    if (Math.max(sx, sz) > 14) return 'big';
    for (let x = b.min.x; x <= b.max.x + 1e-3; x += C) for (let z = b.min.z; z <= b.max.z + 1e-3; z += C) mark(Math.min(x, b.max.x), Math.min(z, b.max.z), b.min.y);
    mark(b.max.x, b.max.z, b.min.y);
  };
  const skip = new Set(g.terrain.chunks.map((c) => c.mesh));
  let meshes = 0, inst = 0, big = 0;
  const scene = g.gfx.scene;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || skip.has(o) || o.isSkinnedMesh) return;
    const geo = o.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    box.copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
    if (!o.isInstancedMesh && Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > 400) return; // sky, far ground
    if (o.isInstancedMesh) {
      for (let n = 0; n < o.count; n++) {
        o.getMatrixAt(n, m4);
        box.copy(geo.boundingBox).applyMatrix4(m4).applyMatrix4(o.matrixWorld);
        foot(box);
        inst++;
      }
      return;
    }
    box.copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
    meshes++;
    if (foot(box) === 'big') {
      // a merged batch: its own vertices, every few, where they stand
      big++;
      // (only where it stands a metre over the ground: a batch of the ground's stones and ruts does not)
      const p = geo.attributes.position;
      const step = Math.max(1, Math.floor(p.count / 60000));
      const hi = new Map();
      for (let n = 0; n < p.count; n += step) {
        v.fromBufferAttribute(p, n).applyMatrix4(o.matrixWorld);
        const k = Math.floor((v.z - X0) / C) * 100000 + Math.floor((v.x - X0) / C);
        const h = hi.get(k);
        if (h === undefined || v.y > h[1]) hi.set(k, [v.x, v.y, v.z]);
      }
      for (const [x, y, z] of hi.values()) {
        const gy = g.terrain.heightAt(x, z);
        if (y - gy >= 1 && y - gy < 40) mark(x, z, gy);
      }
    }
  });
  const out = [];
  for (const [k, y] of occ) out.push(k % N, Math.floor(k / N), +y.toFixed(1));
  return JSON.stringify({ meshes, inst, big, cells: occ.size, occ: out });
})()
