(() => {
  const g = __bc.game, by = new Map(), n = new Map(), seen = new Set();
  const key = (o) => { for (let p = o; p; p = p.parent) if (p.userData?.cost) return p.userData.cost; for (let p = o; p; p = p.parent) if (p.name) return 'name:' + p.name; return 'unnamed ' + o.type; };
  const add = (k, a) => { if (!a?.buffer || seen.has(a.buffer)) return; seen.add(a.buffer); by.set(k, (by.get(k) || 0) + a.buffer.byteLength); };
  g.gfx.scene.traverse((o) => { if (!o.geometry) return; const k = key(o); n.set(k, (n.get(k) || 0) + 1); for (const a of Object.values(o.geometry.attributes)) add(k, a.isInterleavedBufferAttribute ? a.data.array : a.array); if (o.geometry.index) add(k, o.geometry.index.array); if (o.isInstancedMesh) { add(k + ' [instances]', o.instanceMatrix.array); if (o.instanceColor) add(k + ' [instances]', o.instanceColor.array); } });
  return [...by].sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, v]) => `${k}: ${(v / 1048576).toFixed(1)} MB, ${n.get(k.replace(' [instances]', '')) || 0} meshes`).join('\n');
})()
