// The first two minutes, played the way a new player plays them: through the
// game's own input, in real time, no warps and no cheats. firstplay.sh loads
// this into a fresh game after the ride in and shoots a frame every half
// second, so the bugs a person meets by playing a bit are on a contact sheet.
//
// window.__fp.step names what the hands are doing; .done ends the recording.
(() => {
  const g = __bc.game;
  const I = __bc.input;
  const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const fp = (window.__fp = { step: 'start', done: false, notes: [] });
  const note = (s) => fp.notes.push(`${fp.step}: ${s}`);
  let goal = null; // { x, z, near } in the world
  let spin = 0; // camera turn, radians a second
  let last = performance.now();
  const turnTo = (x, z, rate, dt) => {
    const p = g.player.pos;
    const want = Math.atan2(x - p.x, z - p.z);
    let d = want - g.cam.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    g.cam.yaw += Math.max(-rate * dt, Math.min(rate * dt, d));
    return Math.hypot(x - p.x, z - p.z);
  };
  const tick = () => {
    if (fp.done) return I.inject.move(0, 0);
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (spin) g.cam.yaw += spin * dt;
    if (goal) {
      // a hand on the mouse turns the view toward where it is going, and the stick points there from
      // wherever the view has got to. (It was held straight forward: on a phone the fight camera turns
      // the view toward a foe while the right thumb is still, and the drifter ran wherever the view
      // pointed, round and round a happening's coyotes, and never went back to the sheriff.)
      const d = turnTo(goal.x, goal.z, 2.4, dt);
      const p = g.player.pos;
      const a = Math.atan2(goal.x - p.x, goal.z - p.z) - g.cam.yaw;
      if (d > (goal.near ?? 1.5)) I.inject.move(-Math.sin(a), Math.cos(a));
      else I.inject.move(0, 0);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const here = () => `${g.player.pos.x.toFixed(0)},${g.player.pos.y.toFixed(0)},${g.player.pos.z.toFixed(0)}`;
  /** Walk to a place; gives up after `secs` and says how far short it stopped. */
  const walk = async (x, z, secs, near = 1.5) => {
    goal = { x, z, near };
    const t0 = performance.now();
    let stuck = 0;
    let lx = g.player.pos.x;
    let lz = g.player.pos.z;
    while (performance.now() - t0 < secs * 1000) {
      await sleep(0.25);
      const p = g.player.pos;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d <= near) break;
      const moved = Math.hypot(p.x - lx, p.z - lz);
      lx = p.x;
      lz = p.z;
      stuck = moved < 0.15 ? stuck + 1 : 0;
      if (stuck === 6) {
        note(`stuck at ${here()} on the way to ${x},${z}`);
        I.inject.tap('jump');
      }
    }
    const p = g.player.pos;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > near + 1) note(`stopped ${d.toFixed(1)} m short of ${x},${z} at ${here()}`);
    goal = null;
    I.inject.move(0, 0);
  };
  const tap = async (a, wait = 0.5) => {
    I.inject.tap(a);
    await sleep(wait);
  };
  const step = (s) => (fp.step = s);
  // the hands, for a script that plays on after this one (firstplay-long.js)
  fp.h = {
    sleep,
    note,
    walk,
    tap,
    step,
    here,
    aim: (x) => (goal = x),
    spin: (r) => (spin = r),
    restart: () => {
      fp.done = false;
      last = performance.now();
      requestAnimationFrame(tick);
    },
  };

  (async () => {
    step('ride in');
    // (the HUD's log of what it said is timed from here: firstplay.sh counts the first minute's lines)
    fp.t0 = performance.now() / 1000;
    for (let i = 0; i < 40 && g.paused; i++) await sleep(0.25);
    await sleep(8.2);

    step('walk into town');
    await walk(232, 44, 9);
    step('sprint down main street');
    I.inject.hold('sprint', true);
    await walk(228, 78, 7);
    I.inject.hold('sprint', false);

    step('look around');
    spin = 1.6;
    await sleep(4);
    spin = 0;

    step('jump and dodge');
    goal = { x: 228, z: 96, near: 1 };
    await sleep(0.5);
    await tap('jump', 0.9);
    await tap('jump', 0.9);
    await tap('dodge', 0.9);
    await tap('dodge', 0.9);
    goal = null;
    I.inject.move(0, 0);

    step('swing the blade');
    for (let i = 0; i < 4; i++) await tap('attack', 0.45);
    await tap('skill1', 1.1);
    await tap('skill2', 1.3);

    step('draw and shoot');
    await tap('ranged', 0.9);
    I.inject.hold('aim', true);
    await sleep(0.6);
    for (let i = 0; i < 4; i++) await tap('attack', 0.45);
    await tap('reload', 1.6);
    I.inject.hold('aim', false);
    await tap('holster', 0.8);

    step('panels');
    for (const p of ['map', 'bags', 'quests', 'character', 'chat']) {
      await tap(p, 1.4);
      await tap('cancel', 0.5);
      if (g.rpg.panels.current) {
        note(`${p} did not close on cancel`);
        g.rpg.panels.close();
      }
    }

    step('whistle the horse');
    await tap('mount', 2.6);
    I.inject.hold('sprint', true);
    await walk(228, 128, 5);
    I.inject.hold('sprint', false);
    await tap('mount', 1.6);

    step('walk to the sheriff');
    const larkin = g.rpg.npcs.get('larkin');
    const lp = larkin ? larkin.pos : { x: 208.4, z: 58 };
    await walk(lp.x + 3.2, lp.z, 22, 1.2);
    await walk(lp.x + 1.6, lp.z, 4, 0.6);
    step('talk to the sheriff');
    await tap('interact', 0.4);
    // (a talk is not a panel: panels.current stays null while it is up; isOpen is true. The camera
    // comes round to the speaker first, so the talk can take a few seconds to open.)
    for (let i = 0; i < 20 && !g.rpg.panels.isOpen; i++) await sleep(0.25);
    if (!g.rpg.panels.isOpen) note('interact opened nothing beside the sheriff');
    await sleep(1.2);
    // read each line for a second, then confirm, as a player clicks through (confirm on an offer takes it)
    for (let i = 0; i < 12 && g.rpg.panels.isOpen; i++) await tap('confirm', 1.2);
    if (g.rpg.panels.isOpen) {
      note('the talk was still open after twelve confirms');
      g.rpg.panels.close();
    }
    if (!g.rpg.quests.waypoints().some((w) => !w.npc)) note('no coyote waypoint after the talk');

    step('ride out to the coyotes');
    const wp = g.rpg.quests.waypoints()[0] ?? { x: 250, z: 8 };
    I.inject.hold('sprint', true);
    // out by the street and the stage road, as a player steers (not a beeline through the telegraph office)
    await walk(229, 48, 14, 3);
    await walk(236, 36, 10, 3);
    await walk(245, 24, 10, 3);
    await walk(wp.x, wp.z + 26, 24, 4);
    I.inject.hold('sprint', false);

    step('fight the coyotes');
    const t0 = performance.now();
    let swings = 0;
    while (performance.now() - t0 < 34000) {
      const p = g.player.pos;
      const m = g.mobs.list
        .filter((o) => !o.dead && Math.hypot(o.wpos.x - p.x, o.wpos.z - p.z) < 70)
        .sort((a, b) => Math.hypot(a.wpos.x - p.x, a.wpos.z - p.z) - Math.hypot(b.wpos.x - p.x, b.wpos.z - p.z))[0];
      if (!m) {
        goal = { x: wp.x, z: wp.z, near: 3 };
        await sleep(0.4);
        continue;
      }
      goal = { x: m.wpos.x, z: m.wpos.z, near: 1.7 };
      const d = Math.hypot(m.wpos.x - p.x, m.wpos.z - p.z);
      if (d < 2.6) {
        I.inject.tap('attack');
        swings++;
        if (swings % 7 === 0) I.inject.tap('dodge');
        if (swings % 9 === 0) I.inject.tap('skill1');
      }
      await sleep(0.4);
    }
    goal = null;
    I.inject.move(0, 0);
    note(`level ${g.state.level}, hp ${Math.round(g.state.hp)}, at ${here()}`);
    step('done');
    fp.done = true;
  })().catch((e) => {
    fp.notes.push('script error: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
    fp.done = true;
  });
  return 'playing';
})();
