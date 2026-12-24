// What a page holds, counted from outside it: the heap after a collection, and
// how many there are of what a long game could pile up. Used by run.mjs
// --count and by docs/v3/checks/hours.mjs. Nothing is put into the game.

/** Say it once a page is there; then `take()` every minute or so. */
export async function counter(P) {
  const nodes = new Map();
  await P.send('WebAudio.enable').catch(() => {});
  const off = P.hear((m) => {
    if (m.method === 'WebAudio.audioNodeCreated') nodes.set(m.params.node.nodeId, m.params.node);
    if (m.method === 'WebAudio.audioNodeWillBeDestroyed') nodes.delete(m.params.nodeId);
    if (m.method === 'WebAudio.contextWillBeDestroyed') for (const [id, n] of nodes) if (n.contextId === m.params.contextId) nodes.delete(id);
  });
  const take = async () => {
    await P.send('HeapProfiler.collectGarbage');
    const { usedSize } = await P.send('Runtime.getHeapUsage');
    const dom = await P.send('Memory.getDOMCounters');
    const g = JSON.parse(await P.eval(`JSON.stringify((() => {
      const g = __bc.game, i = g.gfx.renderer.info.memory, w = g.physics.world;
      let things = 0; const shapes = new Set(), looks = new Set();
      g.gfx.scene.traverse((o) => { things++; if (o.geometry) shapes.add(o.geometry); if (o.material) for (const m of [o.material].flat()) looks.add(m); });
      return { played: Math.round(g.state.save.playSeconds), bodies: w.bodies.len(), colliders: w.colliders.len(), things, shapes: shapes.size, looks: looks.size, mobs: g.mobs.list.length, systems: g.systems.length + g.uiSystems.length,
        geometries: i.geometries, textures: i.textures, buffers: i.attributes + i.uniformBuffers, targets: i.renderTargets, bytes: i.total ? +(i.total / 1048576).toFixed(1) : null, frames: g.frames, pictures: g.pictures, caught: g.nets?.caught ?? 0, aside: g.nets?.aside ?? [], unsent: g.gfx.renderer.unsent?.times ?? 0, playing: g.sound.stats?.() ?? null, born: Math.round(performance.timeOrigin) };
    })())`, 20000));
    const kinds = {};
    for (const { nodeType: k } of nodes.values()) kinds[k] = (kinds[k] ?? 0) + 1;
    return { kinds, heap: +(usedSize / 1048576).toFixed(1), dom: dom.nodes, hears: dom.jsEventListeners, sound: nodes.size, ...g };
  };
  return { take, off };
}
