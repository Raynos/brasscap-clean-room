// In the game: the world's lamps, and every fixed box collider the size of a
// building (both sides at least 3.5 m, at least 2.4 m tall), with its turn.
// Out: { lamps: [x, y, z, r][], boxes: [cx, cy, cz, hx, hy, hz, qx, qy, qz, qw][] }.
(() => {
  const g = __bc.game, ph = g.physics;
  const lamps = g.world.dresser.lamps.map((l) => [+l.pos.x.toFixed(1), +l.pos.y.toFixed(1), +l.pos.z.toFixed(1), l.radius]);
  const boxes = [];
  ph.world.colliders.forEach((c) => {
    if (c.shape.type !== 1 /* Cuboid */) return;
    const grp = c.collisionGroups() >>> 16;
    if (!(grp & 1)) return; // world only
    const p = c.parent();
    if (p && !p.isFixed()) return;
    const h = c.shape.halfExtents, t = c.translation(), q = c.rotation();
    if (Math.min(h.x, h.z) < 1.75 || h.y < 1.2) return;
    boxes.push([t.x, t.y, t.z, h.x, h.y, h.z, q.x, q.y, q.z, q.w].map((v) => +v.toFixed(3)));
  });
  return JSON.stringify({ lamps, boxes });
})()
