// Sprints the drifter at a guard on a deadly drop (src/world/rails-data.ts)
// and reads where he stops, for docs/ROUND-1.md. Paste into the page (the
// game handle is window.__bc), then:
//   __brink.start({ a: [x, y, z], b: [x, y, z] })   // a guard segment's ends
//   __brink.poll()   // { done, out }
// He is set down 7 m back from the middle of the segment, on the high side,
// faces the drop, and sprints at it for 4 s with the real move and sprint
// inputs. Reported: the closest he came to the guard's line, how far past
// it he got, and the lowest his feet went.
(() => {
  const g = __bc.game;
  const I = __bc.input;
  const out = [];
  let done = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function run(o) {
    const [ax, , az] = o.a;
    const [bx, by, bz] = o.b;
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    let nx = -(bz - az);
    let nz = bx - ax;
    const l = Math.hypot(nx, nz);
    nx /= l;
    nz /= l;
    // the drop is on the side where the ground is lower
    const h = (s) => g.terrain.heightAt(mx + nx * s, mz + nz * s);
    if (h(4) > h(-4)) {
      nx = -nx;
      nz = -nz;
    }
    const sx = mx - nx * 7;
    const sz = mz - nz * 7;
    const yaw = Math.atan2(nx, nz);
    g.player.teleport(sx, by + 1, sz, yaw);
    g.cam.yaw = yaw;
    await wait(1200);
    const y0 = g.player.pos.y;
    let past = -Infinity;
    let low = y0;
    I.inject.hold('sprint', true);
    const t0 = performance.now();
    while (performance.now() - t0 < (o.ms ?? 4000)) {
      I.inject.move(0, 1);
      g.cam.yaw = yaw;
      const p = g.player.pos;
      past = Math.max(past, (p.x - mx) * nx + (p.z - mz) * nz);
      low = Math.min(low, p.y);
      await wait(50);
    }
    I.inject.move(0, 0);
    I.inject.hold('sprint', false);
    out.push(
      `from 7 m back: ${past < 0 ? `stopped ${(-past).toFixed(2)} m short of the guard line` : `got ${past.toFixed(2)} m past the guard line`}, ` +
        `feet ${y0.toFixed(1)} -> lowest ${low.toFixed(1)} (ground 4 m past the guard: ${h(4).toFixed(1)}, 4 m behind it: ${h(-4).toFixed(1)})`,
    );
    done = true;
  }
  window.__brink = {
    start(o) {
      run(o).catch((e) => {
        out.push('ERROR ' + (e && e.stack ? e.stack : e));
        done = true;
      });
      return 'started';
    },
    poll() {
      return JSON.stringify({ done, out });
    },
  };
  return 'ok';
})();
