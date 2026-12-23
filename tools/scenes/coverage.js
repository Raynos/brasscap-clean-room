// Installed by film --board before the stand starts. Follow the roots a set
// actually adds, including props attached to actors and late body swaps. The
// train and the Queen already belong to the world and are never charged twice.
async function cover(g) {
  const { SceneSet } = await import('/src/story/sets/set.ts');
  const p = SceneSet.prototype, add = p.add, bring = p.bring;
  const things = [], actors = [], costs = window.costs = {};
  p.add = function (...args) {
    const o = add.apply(this, args);
    things.push(o);
    return o;
  };
  p.bring = function (...args) {
    const a = bring.apply(this, args);
    actors.push(a);
    return a;
  };
  const render = g.gfx.render;
  g.gfx.render = function (...args) {
    const d = g.story.director;
    if (d.scene) {
      let draws = 0, tris = 0;
      const seen = new Set();
      function count(m) {
        if (!m.isMesh || seen.has(m)) return;
        seen.add(m);
        const geo = m.geometry;
        const n = Math.min(geo.drawRange.count, geo.index?.count ?? geo.attributes.position.count);
        for (const mat of [m.material].flat()) {
          const passes = mat.transparent && mat.side === 2 && !mat.forceSinglePass ? 2 : 1;
          draws += passes;
          tris += n / 3 * passes * (m.isInstancedMesh ? m.count : 1);
        }
      }
      for (const root of [...things, ...actors.map(a => a.root)]) {
        let up = root;
        while (up && up.visible && up !== g.gfx.scene) up = up.parent;
        if (up === g.gfx.scene) root.traverseVisible(count);
      }
      const key = d.scene.shots.findLast(s => s.t <= d.t)?.t;
      const peak = costs[key] ??= { tris: 0, draws: 0 };
      peak.tris = Math.max(peak.tris, tris);
      peak.draws = Math.max(peak.draws, draws);
    }
    // Simulate every tick. Draw the two ticks before the shutter, plus a
    // preview every 1/5 second so streaming, exposure and warm-up keep going.
    if (!__media.fast || __media.real > 0 || __media.frame % 12 === 0) return render.apply(this, args);
  };
}
