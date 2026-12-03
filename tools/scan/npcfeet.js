// In the game: does everyone in a town keep their feet on the floor, at home
// and all along their round? The drifter is parked out of their way (past
// ATTEND and BECKON, inside BUILD_RANGE); each named person in reach is built
// and settled, then walked through their whole round twice at speed (the
// dwell at each station is cut short) while every frame their feet are
// measured against the first solid surface under them, their own body left out.
//
//   __npcfeet.start({ x: 228, z: 88, r: 70, park: [228, 140], seconds: 80 })
//   __npcfeet.poll()  ->  { done, rows: [{ id, stations, seen, frames, worst, at, offFor, home }] }
//
// worst: the furthest the feet were from the floor (m) and where; offFor: the
// longest they stayed more than 0.15 m off it (s). tools/scan/npcfeet.sh runs
// it and fails if anyone is off the floor at home or for half a second on the way.
(() => {
  const g = __bc.game;
  const THREE = __bc.THREE;
  const DOWN = new THREE.Vector3(0, -1, 0);
  const o = new THREE.Vector3();
  const st = { done: false, rows: [] };
  const floorOf = (a) => {
    o.set(a.pos.x, a.pos.y + 2.5, a.pos.z);
    const h = g.physics.raycast(o, DOWN, 8, undefined, a.collider ?? undefined);
    return h ? h.point.y : NaN;
  };
  async function start(opt = {}) {
    const { x = 228, z = 88, r = 70, park = [228, 140], seconds = 80 } = opt;
    const sleep = (s) => new Promise((res) => setTimeout(res, s * 1000));
    g.player.teleport(park[0], g.terrain.heightAt(park[0], park[1]) + 0.4, park[1], 0);
    const who = g.rpg.npcs.list.filter((a) => Math.hypot(a.pos.x - x, a.pos.z - z) < r);
    for (let i = 0; i < 40 && who.some((a) => !a.built || !a.isSettled); i++) await sleep(0.25);
    const rec = new Map(who.map((a) => [a, { id: a.def.id, stations: a.round.length, seen: new Set(), worst: 0, at: '', home: +(a.pos.y - floorOf(a)).toFixed(2), n: 0, run: 0, longest: 0 }]));
    const t0 = performance.now();
    await new Promise((res) => {
      let last = performance.now();
      const tick = () => {
        const now = performance.now();
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        for (const [a, q] of rec) {
          const rs = a.roundSt;
          // cut the dwell short: the next station at once
          if (rs && rs.mode === 'dwell' && rs.t > 0.3) rs.t = 0.3;
          if (rs) q.seen.add(rs.i);
          const f = floorOf(a);
          if (Number.isNaN(f)) continue;
          q.n++;
          const dy = a.pos.y - f;
          // (a step on or off a boardwalk is eased over a few frames: that is not standing in the air; half a second of it is)
          q.run = Math.abs(dy) > 0.15 ? q.run + dt : 0;
          q.longest = Math.max(q.longest, q.run);
          if (Math.abs(dy) > Math.abs(q.worst)) {
            q.worst = dy;
            q.at = `${a.pos.x.toFixed(1)},${a.pos.z.toFixed(1)}`;
          }
        }
        if (performance.now() - t0 < seconds * 1000) requestAnimationFrame(tick);
        else res();
      };
      requestAnimationFrame(tick);
    });
    st.rows = [...rec.values()].map((q) => ({ id: q.id, stations: q.stations, seen: q.seen.size, frames: q.n, worst: +q.worst.toFixed(2), at: q.at, offFor: +q.longest.toFixed(2), home: q.home }));
    st.done = true;
  }
  window.__npcfeet = { start: (o) => (start(o).catch((e) => ((st.err = String(e)), (st.done = true))), 'started'), poll: () => st };
  return 'npcfeet ready';
})();
