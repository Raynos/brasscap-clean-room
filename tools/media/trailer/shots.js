// The trailer's shots, as data, recorded in landscape. Runs in the page after
// runner.js, the adapter and trailer/capture.js. Each shot is staged in setup
// (not recorded), then action runs while `dur` seconds are recorded. Only the
// canvas is recorded, so the HUD is never in a frame. Staging is the same as
// the stills and clips (tools/media/shots.js, clips.js): the story set through
// the save and quest log, foes spawned, the drifter kept alive, held lenses.
//
// A shot: { name, hour, weather, seed, dur, setup(M, A, T, c), action(M, A, T, c), after(M, A, T, c) }.
// The edits are `trailer-30` and `trailer-45` in cuts.json, the storyboards
// docs/media/trailer/TRAILER-30.md and TRAILER-45.md. A name starts with its
// film: `t30-` or `t45-`. Rules the shots keep: the drifter faces the lens (front or three-quarter) wherever he is the
// subject, and the lens leads or flanks him when he moves, never chases; no
// world-space marks (A.marks(false)); guns stay third person (A.third()) so the
// body is in the shot; every lens is a held, eased move.
(() => {
  const T = window.TRAILER;
  const ease = (k) => k * k * (3 - 2 * k);
  const lerp = (a, b, e) => a + (b - a) * e;
  const lerp3 = (a, b, e) => [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
  /** the drifter's trailer look: the trail stetson and the canvas duster, a Western's hero */
  const dress = (A) => { const st = A.g.state; A.room(); for (const id of ['hat_trail_stetson', 'coat_canvas_duster']) { st.giveItem(id, 1); st.equip(id); } st.giveItem('knife_bowie', 1); st.equip('knife_bowie', 'melee'); };
  /** a save at `q` (taken), level `lv`, dressed, no marks, the horse hidden unless asked */
  const save = (A, q = 'mq12', lv = 16, o = {}) => { A.story(q, lv, { take: true }); dress(A); A.marks(false); A._noHorse = !o.horse; };
  /** turn the drifter where he stands to face (x, z), `off` radians aside (three-quarter), his head with him */
  const face = (A, x, z, off = 0) => {
    const pl = A.g.player, p = pl.pos, yaw = Math.atan2(x - p.x, z - p.z) + off;
    pl.yaw = yaw; pl.human.root.rotation.y = yaw; A.g.cam.yaw = yaw;
    return yaw;
  };
  /** a held lens moving p0 -> p1, looking a0 -> a1, over secs, eased in and out */
  // (timed by the frame number the hold is given, since the hold is read more than once a frame)
  const move = (M, p0, p1, a0, a1, secs, fov = 50) => {
    const n = Math.max(1, Math.round(secs * 60));
    let f0 = null;
    const k = (fr) => { if (f0 === null) f0 = fr; return ease(Math.min(1, (fr - f0) / n)); };
    M.cam({ pos: (fr) => lerp3(p0, p1, k(fr)), at: (fr) => lerp3(a0, a1, k(fr)), fov });
  };
  /**
   * A lens riding with a moving subject. get() -> { p: [x, y, z], yaw }; the lens sits at
   * `off` = [side, up, ahead] metres in the subject's own frame (ahead along its heading, side
   * to its left), looking at `look` = [side, up, ahead] on it. `off1`, `look1` ease to over
   * `secs`. The subject's heading is smoothed, so a wobble never shakes the lens.
   */
  const ride = (M, get, off, look, o = {}) => {
    const off1 = o.off1 || off, look1 = o.look1 || look, n = Math.max(1, Math.round((o.secs || 4) * 60));
    let f0 = null, sy = null, cache = null, at = -1;
    const at3 = (p, yaw, v) => [p[0] + Math.sin(yaw) * v[2] + Math.cos(yaw) * v[0], p[1] + v[1], p[2] + Math.cos(yaw) * v[2] - Math.sin(yaw) * v[0]];
    const step = (frame) => {
      if (frame === at) return cache;
      at = frame;
      const s = get();
      if (sy === null) sy = s.yaw;
      sy += Math.atan2(Math.sin(s.yaw - sy), Math.cos(s.yaw - sy)) * (o.yawK ?? 0.08);
      if (f0 === null) f0 = frame;
      const e = ease(Math.min(1, (frame - f0) / n));
      cache = { pos: at3(s.p, sy, lerp3(off, off1, e)), at: at3(s.p, sy, lerp3(look, look1, e)) };
      return cache;
    };
    M.cam({ pos: (fr) => step(fr).pos, at: (fr) => step(fr).at, fov: o.fov ?? 50 });
  };
  const P = (A) => { const p = A.g.player.pos; return [p.x, p.y, p.z]; };
  const arm = (A, id, slot) => A.arm(id, slot);
  /**
   * A two-shot of the drifter at `a` and his mark at `b` ([x, y, z] each): the lens to one side
   * of the line between them (side +1 or -1), `d0` -> `d1` metres out (a push-in), slid `s0` -> `s1`
   * along the line toward b (toward b shows the drifter's face), `h` up, eased over `secs`.
   */
  const two = (M, a, b, o) => {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, sd = o.side ?? 1, nx = -uz * sd, nz = ux * sd;
    const m = [(a[0] + b[0]) / 2 + ux * (o.lean ?? 0), a[1], (a[2] + b[2]) / 2 + uz * (o.lean ?? 0)];
    const at = (d, sl, h) => [m[0] + nx * d + ux * sl, m[1] + h, m[2] + nz * d + uz * sl];
    move(M, at(o.d0, o.s0 ?? 0, o.h ?? 1.6), at(o.d1, o.s1 ?? o.s0 ?? 0, o.h1 ?? o.h ?? 1.6), [m[0], m[1] + (o.ah ?? 1.1), m[2]], [m[0], m[1] + (o.ah ?? 1.1), m[2]], o.secs ?? 4.4, o.fov ?? 48);
  };
  /** the locomotive's sand-dome lid hangs 0.39 m clear of its dome: set it down for a lens this close */
  const lid = (A) => A.g.gfx.scene.traverse((o) => {
    const p = o.isMesh && o.geometry.attributes.position; if (!p || p.count !== 1610 || o.geometry._lid) return;
    o.geometry._lid = true;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 4.0 && p.getY(i) < 4.2 && Math.abs(p.getZ(i) - 3) < 0.25 && Math.abs(p.getX(i)) < 0.25) p.setY(i, p.getY(i) - 0.39);
    p.needsUpdate = true;
  });
  /** one tree taken out of the background: its trunk is lost against the cliff and the crown reads as a blob */
  const fell = (A, x, y, z, r) => A.g.gfx.scene.traverse((o) => {
    const p = o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position; if (!p || p.count !== 141687) return;
    const v = new A.THREE.Vector3(); let n = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y > y && Math.hypot(v.x - x, v.z - z) < r) { p.setXYZ(i, 0, -500, 0); n++; } }
    p.needsUpdate = true; if (n) T.note('felled ' + n);
  });
  /** foe m thrown by a blast or a bullet from (x, z): off his feet in an arc `far` metres out and `up` high, over `secs` */
  const toss = (A, m, x, z, far, up, secs = 0.7, fall = 0) => {
    const r = m.body.root, w = m.wpos, dx = w.x - x, dz = w.z - z, l = Math.hypot(dx, dz) || 1, n = secs * 60; let f = 0;
    A.after(() => { f++; const k = Math.min(1, f / n), e = k * (2 - k); r.position.x += dx / l * far * e; r.position.z += dz / l * far * e; r.position.y += up * 4 * k * (1 - k) - fall * k * k; r.updateMatrixWorld(true); });
  };

  T.shots.push(
    // ------------------------------------------------------------ the world
    // the cover: Brasscap on the mesa top from high over the canyon, the Needles behind and the Sorrow far below: a crane in
    { name: 't30-rim', dur: 4, async setup(M, A) {
      save(A); await A.put(M, 236, 110, Math.PI, 250.4);
      move(M, [168, 287, 163], [184, 279, 148], [228, 250, 88], [230, 250, 86], 3.6, 50);
      await M.secs(0.3); A.hideClutter();
    } },
    // the train crossing the high trestle over the Sorrow, the lens tracking beside it
    { name: 't30-train', dur: 4, async setup(M, A, T2, c) {
      save(A); await A.put(M, 236, 110, Math.PI, 250.4);
      A.trainAt(70); await M.frames(3);
      const v = A.g.train.vehicles[0];
      ride(M, () => ({ p: [v.pos.x, v.pos.y, v.pos.z], yaw: v.yaw }), [26, 26, -4], [0, 0, 10], { off1: [20, 20, 6], look1: [0, 0, 12], secs: 4.4, fov: 50, yawK: 0.03 });
      await M.secs(0.3); A.hideClutter();
    } },
    // Perdition, the ghost town on the canyon bench: the steeple, the gallows and the empty street, a crane down into it
    { name: 't30-perdition', dur: 4, async setup(M, A) {
      save(A); await A.put(M, 178, 279, 0, 123.5);
      move(M, [157, 143, 309], [164, 134, 300], [180, 124, 276], [181, 125, 278], 3.6, 50);
      await M.secs(1.2); A.hideClutter();
    } },
    // Mission Butte, the bell tower on its top, against the low sun: a crane up
    { name: 't30-butte', dur: 3.5, async setup(M, A) {
      save(A); await A.put(M, 236, 110, Math.PI, 250.4);
      move(M, [204, 260, 209], [190, 280, 215], [92, 312, 236], [92, 322, 236], 3.6, 52);
      await M.secs(0.3); A.hideClutter();
    } },
    // the Mother Lode: the silver cavern inside the rock, the drifter running out of it at the lens, a key light on his face
    { name: 't30-lode', dur: 4, async setup(M, A) {
      save(A); A.key(true, 1.5); await A.put(M, 392.5, 431, Math.PI, 7.7); const yaw = face(A, 395.8, 411);
      A.stick({ x: 0, y: 1 }); await M.secs(0.5);
      ride(M, () => ({ p: P(A), yaw }), [1.0, 1.35, 3.6], [0, 1.3, 0], { off1: [1.8, 1.6, 4.8], look1: [0, 1.4, -1.5], secs: 4.2, fov: 52, yawK: 0 });
      A.hideClutter();
    }, async action(M, A) { A.stick({ x: 0, y: 1 }); } },
    // a gallop across the Lazy K into the sun, the lens leading at the mare's shoulder
    { name: 't30-gallop', dur: 5, async setup(M, A) {
      save(A, 'mq12', 16, { horse: true }); await A.put(M, 228.5, 128, Math.PI);
      const h = A.g.horse, p = A.g.player.pos; h.warp(p.x + 1.2, p.y, p.z, Math.PI); await M.frames(3); h.mount(); await M.secs(0.3);
      A.g.cam.yaw = Math.PI; A.stick({ x: 0, y: 1 }); await M.secs(1.6);
      ride(M, () => ({ p: P(A), yaw: h.yaw }), [3.6, 1.7, 7.5], [0, 1.5, 0], { off1: [4.2, 2.0, 5.0], secs: 4, fov: 50, yawK: 0.05 });
      A.hideClutter();
    }, async action(M, A) { A.g.cam.yaw = Math.PI; } },
    // down the Longrope wire over the canyon, the lens ahead of him on the line, looking back
    { name: 't30-zip', dur: 4, async setup(M, A) {
      save(A); const z = A.g.zipline.lines.find((l) => l.def.id === 'longrope');
      await A.put(M, z.stand.x, z.stand.z, z.heading(), z.stand.y); A.g.cam.yaw = z.heading(); await M.secs(0.3);
      A.g.zipline.take(z); await M.secs(1.6);
      ride(M, () => ({ p: P(A), yaw: z.heading() }), [2.6, -1.2, 6.5], [0, 0.2, 0], { off1: [3.4, -1.6, 5], secs: 4, fov: 55 });
      A.hideClutter();
    } },
    // the locomotive taken: the drifter at the throttle, the lens ahead of the engine looking back
    { name: 't30-drive', dur: 4, async setup(M, A) {
      save(A); A.key(); A._softSmoke = true; const t = A.g.train; lid(A); A.trainAt(66); await M.frames(3); await A.onRoof(M, 0, 0, 0); await M.frames(5);
      t.setDriving(true); A.g.cam.yaw = t.vehicles[0].yaw; A.stick({ x: 0, y: 1 }); await M.secs(1.5);
      const v = t.vehicles[0];
      ride(M, () => ({ p: [v.pos.x, v.pos.y, v.pos.z], yaw: v.yaw }), [-6.5, 4.6, 8.5], [0, 3.2, 0.5], { off1: [-3.9, 5.1, 4.2], look1: [0, 4.4, -1.2], secs: 3, fov: 50, yawK: 0.05 });
      A.hideClutter();
    }, async action(M, A) { A.g.cam.yaw = A.g.train.vehicles[0].yaw; await M.secs(0.4); A.g.train.pull(); await M.secs(3); A._softSmoke = false; } },
    // the Lazy K: the drifter spins the lariat and ropes a bandit off his feet, the lens pushing in on the pair
    { name: 't30-lariat', dur: 4, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(); await A.put(M, 440, 240, Math.PI / 2);
      const gy = A.ground(443, 240);
      c.m = A.spawn('tin_cutthroat', 447, 240.4, { level: 16, aggro: true });
      face(A, 447, 240.4);
      two(M, [440, gy, 240], [447, gy, 240.4], { side: -1, d0: 6.2, d1: 5.2, s0: 0.2, s1: 0.5, lean: 0.1, h: 1.6, h1: 1.5, ah: 1.1, fov: 46, secs: 4.4 });
      await M.secs(0.2); A.hideClutter();
    }, async action(M, A, T2, c) {
      await M.secs(0.4); A.tap('lariat');
      // the loop closes on him and he is hauled off his feet toward the drifter
      const m = c.m, hp = m.hp; for (let i = 0; i < 120 && m.hp >= hp; i++) await M.frames(1);
      await M.frames(3); A.g.mobs.damage(m, 1e7, { dir: new A.THREE.Vector3(1, 0, 0), kind: 'melee' }); toss(A, m, m.wpos.x + 3, m.wpos.z, 2.6, 0.12, 0.8); T.note('roped ' + m.dead);
    } },
    // Pruitt's fence: the drifter three-quarter to the lens, fanning his revolver down the rail, the bottles between them bursting one by one
    { name: 't30-bottles', dur: 4, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(); A.calm(); await A.put(M, 150, 78, 0); arm(A, 'rev_ash_and_ember', 'ranged');
      A.g.extras.activities.start('act_bottles'); A.g.extras.activities.run.def.stay = 20; await M.secs(3.8);
      await A.put(M, 150, 85.4, 0); A.calm();
      A.g.combat.setStance('gun'); await M.secs(0.4);
      const gy = A.ground(150, 85.4), p = P(A); c.ts = A.g.extras.activities.run.targets;
      c.aim = (t) => { const y = t.y + 0.2, dx = t.x - p[0], dz = t.z - p[2]; A.g.cam.yaw = Math.atan2(dx, dz); A.g.cam.pitch = Math.atan2(y - (p[1] + 1.55), Math.hypot(dx, dz)); };
      c.aim(c.ts[4]); A.g.mobs && c.ts[5] && A.g.extras.activities.props.get('act_bottles').forEach((q) => { if (q.t.x > 151) { q.t.hit = true; q.batch.show(q.i, false); } });
      move(M, [153.8, gy + 1.6, 88.8], [153.3, gy + 1.5, 88.6], [149.67, gy + 1.2, 87.9], [149.5, gy + 1.25, 87.9], 2.6, 49);
      A.hideClutter();
    }, async action(M, A, T2, c) {
      const G = { n: 40, speed: [1.5, 6], life: [0.45, 0.9], size: [0.06, 0.17], color: [0.6, 1.6, 0.7], gravity: 9, up: 1.5 };
      await M.secs(0.3);
      for (const i of [4, 3, 2, 1]) {
        const t = c.ts[i], at = new A.THREE.Vector3(t.x, t.y + 0.2, t.z);
        c.aim(t); await M.secs(0.2); c.aim(t); A._tracerTo = at;
        A.tap('attack'); for (let k = 0; k < 12 && !t.hit; k++) await M.frames(1);
        A.g.vfx.burst(at, G); T.note('bottle ' + i + ' ' + t.hit); A._tracerTo = null; await M.secs(0.2);
      }
    } },
    // the maul's Quake Slam through a gang, the drifter three-quarter to the lens
    { name: 't30-maul', dur: 4.5, async setup(M, A, T2, c) {
      // inside a Tin Hand camp down in the canyon
      const CX = 392, CZ = 186;
      save(A); A.god(); A.key(); await A.put(M, CX, CZ, -Math.PI / 2); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee');
      const gy = A.ground(CX, CZ);
      c.f = [['tin_cutthroat', 2.2, -0.4], ['tin_bruiser', 2.9, -1.5]].map(([k, x, z]) => A.spawn(k, CX - x, CZ + z, { level: 16, aggro: true }));
      // both held where the maul's head comes down, so the blow meets a body and neither man hides the other
      c.hold = true; A.after(() => { if (c.hold) { const p = A.g.player.pos; c.f.forEach((m, i) => { m.pos.x = p.x - (i ? 2.9 : 1.2); m.pos.z = p.z - (i ? 1.4 : 0.3); }); } });
      face(A, CX - 3, CZ - 0.6);
      two(M, [CX, gy, CZ], [CX - 2.4, gy, CZ - 1.0], { side: -1, d0: 4.2, d1: 3.2, s0: 0.6, s1: 1.2, h: 2.0, h1: 1.8, ah: 1.0, fov: 54, secs: 4.8 });
      await M.secs(0.2); A.hideClutter();
    }, async action(M, A, T2, c) {
      A.tap('attack'); await M.secs(0.55); A.tap('attack'); await M.secs(0.5); A.tap('skill1'); await M.frames(33);
      // the head is in him: down he goes, thrown back past his mate
      const m = c.f[0]; c.hold = false; A.g.mobs.damage(m, 1e7, { dir: new A.THREE.Vector3(-1, 0, 0), kind: 'melee' });
      toss(A, m, m.wpos.x + 3, m.wpos.z - 0.6, 2.2, 0.5); T.note('slam ' + m.dead); await M.secs(1.5);
    } },
    // Perdition's dead street: the drifter big in front, three-quarter, winds up and lobs a stick; it lands in the gang running at him
    { name: 't30-dyn', dur: 4, async setup(M, A, T2, c) {
      save(A); A.god(); A.key(); await A.put(M, 178, 279, 0, 123.5); A.g.cam.pitch = -0.1;
      const gy = A.g.player.pos.y;
      c.f = [['tin_cutthroat', -1.2, 8.6], ['tin_bruiser', 0.1, 9.0], ['tin_gunhand', 1.5, 8.4]].map(([k, x, z]) => A.spawn(k, 178 + x, 279 + z, { level: 16 }));
      face(A, 178, 285); A.g.player.human.sockets.handR.children.forEach((o) => { if (o.isMesh) o.visible = false; });
      move(M, [183.5, gy + 1.7, 282.3], [182.9, gy + 1.5, 281.9], [178, gy + 0.6, 282.75], [178, gy + 0.6, 282.75], 2.6, 66);
      for (const m of c.f) m.setAggro(true);
      await M.secs(0.5); A.hideClutter();
    }, async action(M, A, T2, c) {
      await M.secs(0.2); T.note('at throw ' + c.f.map((m) => m.wpos.z.toFixed(1)).join(' '));
      A.throwAt(178.2, A.ground(178.2, 284.6), 284.6, { speed: 1.2, hand: 16, fuse: 0.54, radius: 5 });
      for (let i = 0; i < 120 && !c.f.some((m) => m.dead); i++) await M.frames(1);
      T.note('blast ' + c.f.map((m) => [m.def.id, m.dead, m.wpos.x.toFixed(1), m.wpos.z.toFixed(1)].join(' ')).join(', '));
      c.f.forEach((m, i) => { if (!m.dead) A.g.mobs.damage(m, 1e5, { dir: new A.THREE.Vector3(0, 0, 1), kind: 'blast' }); toss(A, m, 178.2, 283.4, 2.6 + i * 0.5, 0.9 + i * 0.25); });
    } },
    // the train's roof at line speed: the drifter three-quarter to the lens, a bandit down the roof from him, the shot that takes him off the side
    { name: 't30-bess', dur: 4, async setup(M, A, T2, c) {
      A.story('mq08', 11, { take: true }); dress(A); A.marks(false); A._noHorse = true; A.god(); A.third(); A.key();
      A.trainAt(112); await M.frames(3); await A.onRoof(M, 2, -3.2, 0);
      const t = A.g.train, v = t.vehicles[2]; fell(A, 157, 22, 300.5, 8);
      const fr = [...A.g.systems.find((x) => x.slots && x.byCar).frames].find((f) => f.node === v.node && f.y > 3) ; A.g.systems.find((x) => x.slots && x.byCar).slots.length = 0; A.clear();
      c.m = A.g.mobs.spawn('tin_gunhand', 0, fr.y, 1.3, Math.PI, { frame: fr, camp: 'media', level: 11 });
      c.v = v; c.hold = true; A.after(() => { if (c.hold) { c.m.pos.set(0, fr.y, 1.3); c.m.vel && c.m.vel.set(0, 0, 0); } });
      A.g.cam.yaw = v.yaw; A.g.cam.pitch = -0.02; A.g.combat.setStance('gun'); await M.secs(1.0);
      ride(M, () => ({ p: A.onCar(2, 0, 4.1, 0).toArray(), yaw: v.yaw }), [4.3, 1.6, 0.4], [0, 1.0, -0.9], { off1: [3.8, 1.5, 0.0], look1: [0, 1.0, -0.8], secs: 3, fov: 54, yawK: 0.05 });
      A.hideClutter();
    }, async action(M, A, T2, c) {
      const aim = () => { const w = c.m.wpos, p = A.g.player.pos; A.g.cam.yaw = Math.atan2(w.x - p.x, w.z - p.z); A.g.cam.pitch = Math.atan2(w.y + 1.2 - p.y - 1.55, Math.hypot(w.x - p.x, w.z - p.z)); };
      A.every(aim); await M.secs(0.4); c.m.hp = c.m.maxHp *= 20; A.tap('attack'); await M.secs(0.4); A.tap('attack'); await M.frames(3); A.g.mobs.damage(c.m, 1e7, { dir: new A.THREE.Vector3(Math.sin(c.v.yaw), 0, Math.cos(c.v.yaw)), kind: 'bullet' });
      c.hold = false; const v = c.v, p = P(A); toss(A, c.m, c.m.wpos.x + Math.cos(v.yaw) * 3 - Math.sin(v.yaw) * 1.5, c.m.wpos.z - Math.sin(v.yaw) * 3 - Math.cos(v.yaw) * 1.5, 4.5, 0.9, 0.9, 3);
      T.note('dead ' + c.m.dead);
    } },
    // the Silver Queen whole, for the first time, coming over the running train: the game's own picture of it (src/game/queen-sight.ts)
    { name: 't30-queen', dur: 4.5, async setup(M, A, T2, c) {
      await A.hunt(M, 3, 400); dress(A); A.marks(false); await M.secs(5.2);
      A.hideClutter(); T.note('queen ' + (A.g.queen.mob ? 'up' : 'none'));
    } },
    // she has the coach, lifted off its rails in her coil with everybody in it (src/game/queen-lift.ts): the drifter on the roof
    // of the car behind, the lens on his flank, three shots into the coil, and she shudders
    { name: 't30-queen-fight', dur: 4, async setup(M, A, T2, c) {
      await A.hunt(M, 4, 340); dress(A); A.marks(false); const g = A.g, L = g.queen.lift; c.L = L;
      await M.until(() => L.state === 'held', 3600); A.third(); A.key();
      const d = g.train.vehicles[5].model.decks[0], at = (x, y, z) => A.onCar(5, x, d.y + y, d.maxZ + z), p = at(0, 0.2, -1.6);
      g.player.teleport(p.x, p.y, p.z, g.train.vehicles[5].yaw); g.combat.setStance('gun');
      // (the glowing disc on the coil is a mark, not a thing: off, like every mark)
      const hit = new A.THREE.Vector3(); c.hit = hit;
      A.after(() => { if (L.mark) L.mark.visible = false; const t = L.target; if (t) hit.copy(t.pos); const q = g.player.pos; g.cam.yaw = Math.atan2(hit.x - q.x, hit.z - q.z); g.cam.pitch = Math.atan2(hit.y - q.y - 1.55, Math.hypot(hit.x - q.x, hit.z - q.z)); A._tracerTo = hit; });
      const v = (x, y, z) => at(x, y, z).toArray();
      await M.secs(0.3); // (she strikes at the roof 3 s after the coach is up: the shot is over before)
      move(M, v(8.6, 1.0, 1.4), v(7.2, 1.1, 0.9), v(0, 3.3, 1.6), v(0, 2.9, 1.1), 3.6, 60);
      await M.secs(0.3); A.hideClutter();
    }, async action(M, A, T2, c) {
      const V = A.g.vfx, tip = new A.THREE.Vector3(), dir = new A.THREE.Vector3();
      await M.secs(0.4);
      for (let i = 0; i < 4; i++) {
        A.tap('attack'); await M.frames(2);
        if (A.gunTip(tip)) A.flash(tip, dir.copy(c.hit).sub(tip).normalize(), 0.4);
        V.burst(c.hit, { n: 40, speed: [3, 12], life: [0.3, 0.8], size: [0.06, 0.16], color: [5, 6, 9], add: true, gravity: 11 }); T.note('shot ' + c.L.grips + '/' + c.L.struck);
        await M.frames(22);
      }
    } },
    // the draw, in close: the hand at the holster, the gun up in one snap, the shot past the lens; staged on the duel's own street with
    // the duel's own gun and clips, held on the draw (the stand-off is t30-duel-two's)
    { name: 't30-duel-draw', dur: 3.5, async setup(M, A, T2, c) {
      save(A); A.third(); A.key(); A.emptyStreet(); await A.put(M, 228, 76, Math.PI); A.cameraFree();
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      const p = P(A), j = d.run.stand.pos, dx = j.x - p[0], dz = j.z - p[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      c.u = new A.THREE.Vector3(ux, 0, uz); d.update = () => { const pl = A.g.player; pl.vel.x = pl.vel.z = 0; pl.yaw = Math.atan2(ux, uz); };
      const at = (f, r, h) => [p[0] + ux * f + uz * r, p[1] + h, p[2] + uz * f - ux * r];
      c.cam = () => move(M, at(1.9, -1.0, 1.05), at(2.3, -0.85, 1.5), at(0, -0.1, 1.15), at(0, -0.05, 1.42), 0.8, 42);
      c.cam(); A.hideClutter();
    }, async action(M, A, T2, c) {
      const d = A.g.duels, a = A.g.player.anim; await M.secs(0.2); c.cam();
      a.play('draw', { speed: 0.75 }); await M.frames(8); d.arm(); a.aim = 0.5;
      let n = 0; A.every(() => { n++; a.aim = Math.min(1, 0.5 + n / 10); a.aimPitch = 0; }); await M.frames(16);
      const tip = new A.THREE.Vector3();
      for (let k = 0; k < 4; k++) { a.fire(1.3); A.gunTip(tip); A.flash(tip, c.u, 0.3, tip.clone().addScaledVector(c.u, 14)); T.note('fire'); await M.secs(0.4); }
    } },
    // the shot lands: over the drifter's shoulder down the street, his gun hand up, Dandy Jim taking it and going down
    { name: 't30-duel-two', dur: 5, async setup(M, A, T2, c) {
      save(A); A.third(); A.key(); A.emptyStreet(); await A.put(M, 228, 76, Math.PI); A.cameraFree();
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      const p = P(A), j = d.run ? d.run.stand.pos : { x: 228, y: p[1], z: 60 };
      // down the street from behind Dandy Jim and off his shoulder: Jim whole in the near left, the drifter facing the lens beyond him
      const dx = p[0] - j.x, dz = p[2] - j.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl;
      move(M, [p[0] + ux * 2.4 - uz * 1.0, p[1] + 1.75, p[2] + uz * 2.4 + ux * 1.0], [p[0] + ux * 2.0 - uz * 0.95, p[1] + 1.72, p[2] + uz * 2.0 + ux * 0.95], [j.x + uz * 0.3, j.y + 1.15, j.z - ux * 0.3], [j.x + uz * 0.3, j.y + 1.1, j.z - ux * 0.3], 5.2, 24);
      c.bell = d.run ? d.run.bell : 2; await M.secs(Math.max(0, c.bell - 1.4));
      A.hideClutter();
    }, async action(M, A, T2, c) {
      const d = A.g.duels;
      // the shot lands at full speed and he falls: no slow motion, no freeze, no slash mark across his chest, no white flash
      const g = A.g, was = [g.slow, g.hitstop, g.vfx.hit, g.vfx.smoke]; g.slow = g.hitstop = g.vfx.smoke = () => {};
      g.vfx.hit = (at, dir) => g.vfx.burst(at, { n: 14, speed: [1.5, 7], dir, cone: 0.6, life: [0.25, 0.55], size: [0.05, 0.11], color: [0.75, 0.3, 0.16], gravity: 12, drag: 1.4 });
      A.after(() => { const m = d.run && d.run.stand.mob; if (!m) return; for (const q of m.body.materials) q.uniforms.uFlash.value *= 0.12;
        // his chin down as he goes, or the hat brim swings up behind his face like a head of hair
        const r = m.body.human.rig, k = r.bones.findIndex((b) => b.name === 'head'); if (k < 0) return; r.bones[k].rotation.x = Math.max(r.bones[k].rotation.x, 0.15); r.bones[k - 1].rotation.x = Math.max(r.bones[k - 1].rotation.x, 0.1); r.bones[k - 1].updateMatrixWorld(true); });
      for (let i = 0; i < 300 && !(d.run && d.run.phase === 'draw'); i++) await M.frames(1);
      await M.secs(0.12); A.tap('attack');
      for (let k = 0; k < 8 && d.run && d.run.phase === 'draw'; k++) { await M.secs(0.12); A.tap('attack'); }
      await M.secs(1.8); [g.slow, g.hitstop, g.vfx.hit, g.vfx.smoke] = was;
    } },
  );
  // ===================================================================== the 45 s film
  // Its edit is `trailer-45` in cuts.json, its storyboard docs/media/trailer/TRAILER-45.md. Every name starts
  // `t45-`. The takes run longer than the edit shows, so a cut can be moved without a new take. `natural: true`
  // keeps the zone's own foes (the bosses are met where they live). Bosses in their own set pieces are filmed by
  // the game's own camera for that set piece; everything else has a lens of its own.

  /** the drifter's camera (and so his gun) put on the point v */
  const aimAt = (A, v) => { const p = A.g.player.pos; A.g.cam.yaw = Math.atan2(v.x - p.x, v.z - p.z); A.g.cam.pitch = Math.atan2(v.y - (p.y + 1.55), Math.hypot(v.x - p.x, v.z - p.z)); };
  const chest = (A, m) => new A.THREE.Vector3(m.wpos.x, m.wpos.y + 1.15 * (m.def.scale || 1), m.wpos.z);
  /** foe m killed and thrown away from the drifter */
  const kill = (A, m, far = 2.4, up = 0.45, kind = 'bullet', fall = 0) => {
    if (m.dead) return;
    const p = A.g.player.pos, x = p.x, z = p.z, d = new A.THREE.Vector3(m.wpos.x - x, 0, m.wpos.z - z).normalize();
    A.g.mobs.damage(m, 1e7, { dir: d, kind }); toss(A, m, x, z, far, up, 0.6, fall);
  };
  /** shot after shot into `list`, each man down on his own shot; o: pre, gap (s), far, up */
  const volley = async (M, A, list, o = {}) => {
    let cur = list[0], on = true;
    A.every(() => { if (on && cur) aimAt(A, chest(A, cur)); });
    for (const m of list) {
      cur = m; await M.secs(o.pre ?? 0.16); A._tracerTo = chest(A, m); A.tap('attack'); await M.frames(3);
      kill(A, m, o.far, o.up); T.note('down ' + m.def.id + ' ' + m.dead); A._tracerTo = null; await M.secs(o.gap ?? 0.18);
    }
    on = false;
  };
  /** in the saddle at (x, z) facing yaw */
  const mount = async (M, A, x, z, yaw, y = null) => {
    await A.put(M, x, z, yaw, y); const h = A.g.horse, p = A.g.player.pos;
    h.warp(p.x, p.y, p.z, yaw); await M.frames(3); h.mount(); await M.secs(0.4); A.g.cam.yaw = yaw; return h;
  };
  /** a point `lat` metres to the right of the line, `s` metres along it (from the east portal's end), and the line's heading there */
  const beside = (A, s, lat) => {
    const q = [0, 0, 0], r = [0, 0, 0], p = A.g.train.path; p.at(p.wrap ? p.wrap(s) : s, q); p.at(s + 1, r);
    const yaw = Math.atan2(r[0] - q[0], r[2] - q[2]);
    return { x: q[0] + Math.cos(yaw) * lat, y: q[1], z: q[2] - Math.sin(yaw) * lat, yaw };
  };
  /** the train's head `s` metres along the line, running at v */
  const trainTo = (A, s, v = 12.8) => { const t = A.g.train; A.trainAt(s - t.haltS); t.hold('media', v); t.speed = v; };
  /** a boss met and brought to the fight itself, out of his own entrance */
  const fight = async (M, A, who, o = {}) => { const b = await A.meet(M, who); dress(A); A.marks(false); if (o.intro !== true) await M.until(() => !A.g.bossStage.active && !A.g.state.sceneHeld, 1500); return b; };

  /** Ma Hobb brought to her last blow, as in play (tools/media/shots.js, MS.hobbHeld): the keg she chains to the drifter is dragged to the rain butt first */
  const hobbHeld = async (M, A) => {
    const g = A.g, K = g.systems.find((s) => s.tricks !== undefined).tricks; let on = true, was = false;
    A.after(() => {
      if (!on || K.now !== 'chained' || g.bossStage.active) return;
      const p = g.player.pos, t = K.butt, y = g.cam.yaw, dx = t.x - p.x, dz = t.z - p.z, n = Math.hypot(dx, dz) || 1;
      A.stick({ x: -(dx * Math.cos(y) - dz * Math.sin(y)) / n, y: (dx * Math.sin(y) + dz * Math.cos(y)) / n });
    });
    const ok = await M.until(() => { if (K.now === 'chained') was = true; else if (was) { was = false; A.stick(null); } if (K.now === 'none' && !g.bossStage.active) A.hurt('boss_ma_hobb', 0); return A.piece() === 'hold'; }, 6000);
    on = false; A.stick(null); if (!ok) T.note('hobb: not held');
  };

  T.shots.push(
    // the cover: a stampede for the rim across the Lazy K, the drifter at a gallop up the side of it, all of it coming at the lens
    { name: 't45-herd', dur: 4, async setup(M, A, T2, c) {
      save(A, 'mq12', 16, { horse: true }); A.key(); await A.put(M, 455, 243, Math.PI);
      const hp = A.g.extras.happenings; for (let i = 0; i < 12; i++) { A.happening('hap_stampede'); await M.frames(3); if (hp.run && hp.run.route[0].z > 300) break; hp.end(false); await M.frames(2); }
      const run = hp.run; c.run = run; T.note('route ' + run.route.map((p) => p.x + ',' + p.z).join(' '));
      const h = await mount(M, A, 434.5, 338, -2.4); run.left = run.def.duration - 15; run.phase = 1; run.pause = 0; run.d = 5;
      A.after(() => { run.beside = 0; if (c.fast) run.d += 0.045; }); // (the run they have in the last metres before the rim, from the start of the shot)
      const H = hp.herd; c.H = H; await M.secs(0.6); c.fast = true;
      // the drifter off the lead's shoulder, a length up
      const fwd = () => [Math.sin(H.yaw), Math.cos(H.yaw)];
      A.every(() => { const [x, z] = fwd(), p = A.g.player.pos, want = [H.head.x - x * 0.8 + z * 3.4, H.head.z - z * 0.8 - x * 3.4], dx = want[0] - p.x, dz = want[1] - p.z; A.g.cam.yaw = H.yaw + Math.max(-0.35, Math.min(0.35, -(dx * -z + dz * x) * -0.12)); h.speed = Math.max(5, Math.min(12, 8.2 + (dx * x + dz * z) * 1.8)); });
      A.stick({ x: 0, y: 0.72 }); await M.secs(0.7); { const [x, z] = fwd(), wx = H.head.x - x * 1.2 + z * 3.4, wz = H.head.z - z * 1.2 - x * 3.4; h.warp(wx, A.ground(wx, wz), wz, H.yaw); h.speed = 9; }
      ride(M, () => ({ p: [H.head.x, H.head.y, H.head.z], yaw: H.yaw }), [1.5, 0.85, 4.4], [1.2, 1.5, -2], { off1: [1.9, 0.7, 3.6], look1: [1.7, 1.5, -2], secs: 2.4, fov: 60, yawK: 0.05 });
      await M.secs(0.2); T.note('d ' + run.d.toFixed(1) + ' rider ' + A.g.player.pos.distanceTo(H.head).toFixed(1)); A.hideClutter();
    } },
    // a Tin Hand raid down Brasscap's main street: the drifter faces the lens between their backs and fans them down
    { name: 't45-raid', dur: 3, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(); A.emptyStreet(); await A.put(M, 228, 104, 0); arm(A, 'rev_ash_and_ember', 'ranged'); A.g.combat.setStance('gun');
      const gy = A.ground(228, 104);
      c.f = [['tin_cutthroat', 1.1, 2.0], ['tin_gunhand', -1.25, 2.5], ['tin_bruiser', 1.3, 3.1]].map(([k, x, z]) => A.spawn(k, 228 + x, 104 + z, { level: 16 }));
      move(M, [227.7, gy + 1.0, 109.2], [227.85, gy + 1.15, 107.6], [228, gy + 1.3, 104], [228, gy + 1.35, 104], 1.8, 52);
      for (const m of c.f) m.setAggro(true); await M.secs(0.2); A.hideClutter();
    }, async action(M, A, T2, c) { await M.secs(0.08); await volley(M, A, c.f, { pre: 0.12, gap: 0.14, far: 2.6, up: 0.5 }); } },
    // from the saddle at a gallop, up onto the roof of the moving train
    { name: 't45-leap', dur: 3.5, async setup(M, A, T2, c) {
      save(A, 'mq12', 16, { horse: true }); A.key(); const t = A.g.train; trainTo(A, 170, 12.4); const v = t.vehicles[2]; c.v = v;
      const spot = (al, lat) => { const y = v.yaw; return [v.pos.x + Math.sin(y) * al + Math.cos(y) * lat, v.pos.z + Math.cos(y) * al - Math.sin(y) * lat]; };
      const s0 = spot(-1, -4.4); await mount(M, A, s0[0], s0[1], v.yaw, 19.9); trainTo(A, 176, 12.4); await M.frames(1);
      const s1 = spot(0, -4.4), h = A.g.horse; h.warp(s1[0], 19.9, s1[1], v.yaw); h.speed = 12.4; A.stick({ x: 0, y: 1 }); c.on = true;
      A.every(() => { if (!c.on) return; const y = v.yaw, dx = h.pos.x - v.pos.x, dz = h.pos.z - v.pos.z, al = dx * Math.sin(y) + dz * Math.cos(y), lat = dx * Math.cos(y) - dz * Math.sin(y); A.g.cam.yaw = y + Math.max(-0.2, Math.min(0.2, (-4.4 - lat) * 0.12)); h.speed = 12.4 + (0.4 - al) * 2; });
      ride(M, () => ({ p: [v.pos.x, v.pos.y, v.pos.z], yaw: v.yaw }), [-7.6, 0.7, 2.2], [-3.4, 1.7, -2.6], { off1: [-7.0, 1.2, 2.0], look1: [-1.4, 3.8, -2.6], secs: 1.7, fov: 58, yawK: 0.1 });
      await M.secs(0.35); T.note('gap ' + A.g.player.pos.distanceTo(v.pos).toFixed(1)); A.hideClutter();
    }, async action(M, A, T2, c) { await M.secs(0.45); c.on = false; A.g.horse.leapFrom(); A.g.train.hopAboard(c.v); A.stick(null); } },
    // the ore cart flat out down the line from the Hollow, the lens on the rails ahead of it
    { name: 't45-cart', dur: 4, async setup(M, A, T2, c) {
      save(A); A.god(); A.key(true, 1.4); await A.put(M, 150, 47.6, Math.PI / 2, 120); await M.secs(0.3); A.g.carts.board(); await M.secs(0.3); A.g.extras.activities.start('act_ore_cart'); await M.secs(3.6);
      const k = A.g.carts; c.k = k; A.stick({ x: 0, y: 1 }); await M.secs(2.4);
      const q = [0, 0, 0], a = (d, up) => { k.path.at(Math.max(0, k.s + d), q); return [q[0], q[1] + up, q[2]]; };
      let f = -1, P0 = null, look = null; const st = (n) => { if (n !== f) { f = n; P0 = a(2.7, 1.95); look = a(-1.4, 1.5); const r = a(4.3, 0), dx = r[0] - P0[0], dz = r[2] - P0[2], l = Math.hypot(dx, dz) || 1; P0[0] += dz / l * 1.05; P0[2] -= dx / l * 1.05; } };
      M.cam({ pos: (n) => { st(n); return P0; }, at: (n) => { st(n); return look; }, fov: 74 }); await M.secs(0.2); A.hideClutter();
    }, async action(M, A, T2, c) {
      // (sparks off the wheels on the bends, as the game throws them when she leans)
      const v = new A.THREE.Vector3(), d = new A.THREE.Vector3(), q = [0, 0, 0]; let n = 0;
      A.after(() => { if (n++ % 3) return; c.k.path.at(Math.max(0, c.k.s + 0.5), q); for (const s of [-0.4, 0.4]) A.g.vfx.sparks(v.set(q[0], q[1] + 0.2, q[2] + s), d.set(-0.7, 0.5, s), 3); });
    } },
    // down the Old Wire off Telegraph Hill, the lens under the wire ahead of him
    { name: 't45-wire', dur: 5, async setup(M, A) {
      save(A); const z = A.g.zipline.lines.find((l) => l.def.id === 'pruitt_wire');
      await A.put(M, z.stand.x, z.stand.z, z.heading(), z.stand.y); A.g.cam.yaw = z.heading(); await M.secs(0.3);
      A.g.zipline.take(z); await M.secs(1.2);
      ride(M, () => ({ p: P(A), yaw: z.heading() }), [-2.9, 1.9, 4.6], [0.1, 0.5, 0], { off1: [-2.0, 1.5, 3.2], secs: 3, fov: 60 });
      A.hideClutter();
    } },
    // the handcar pumped for all it is worth with the train coming up behind
    { name: 't45-handcar', dur: 4, async setup(M, A, T2, c) {
      save(A); A.key(); A._softSmoke = true; lid(A); const hc = A.g.handcar; c.hc = hc;
      trainTo(A, 400, 0); await A.put(M, hc.anchor.x + 1.4, hc.anchor.z, 0, hc.anchor.y); hc.take(); await M.until(() => hc.state === 'ride', 200);
      hc.dir = 1; hc.lat = hc.latWant = 0; hc.s = 164; hc.heat = 1; hc.v = 11.6; A.stick({ x: 0, y: 1 }); trainTo(A, 154.5, 12);
      A.every(() => { hc.heat = 1; hc.v = 11.7; });
      ride(M, () => ({ p: [hc.node.position.x, hc.node.position.y, hc.node.position.z], yaw: hc.node.rotation.y }), [1.9, 0.9, 4.3], [-0.3, 1.75, 0], { off1: [1.5, 0.75, 3.3], look1: [-0.3, 1.9, -1], secs: 3, fov: 60, yawK: 0.12 });
      await M.secs(0.3); T.note('car ' + hc.state + ' gap ' + (hc.s - A.g.train.s).toFixed(1)); A.hideClutter();
    }, async action(M, A) { await M.secs(0.2); A.g.train.pull(); } },
    // the dust storm on the river flat: the drifter flat out on the mare with two of the gang's riders on his tail
    { name: 't45-chase', dur: 4, weather: 'storm', async setup(M, A, T2, c) {
      save(A, 'mq12', 16, { horse: true }); A.god(); A.key(); trainTo(A, 700, 0); const b = beside(A, 236, -4); const h = await mount(M, A, b.x, b.z, b.yaw, 20); c.h = h; c.s = 236;
      const near = () => { const p = A.g.player.pos; let bs = c.s, bd = 1e9; for (let d = -2; d < 4; d += 0.5) { const q = beside(A, c.s + d, -4), e = Math.hypot(q.x - p.x, q.z - p.z); if (e < bd) { bd = e; bs = c.s + d; } } c.s = bs; return beside(A, bs + 6, -4); };
      A.stick({ x: 0, y: 1 }); A.every(() => { const q = near(), p = A.g.player.pos; A.g.cam.yaw = Math.atan2(q.x - p.x, q.z - p.z); }); h.speed = 13; await M.secs(0.9);
      // two of the gang's riders held on his tail, a length and two lengths back
      const at = (back, lat) => { const q = beside(A, c.s - back, -4 + lat); return [q.x, q.z, q.yaw]; };
      c.f = [[2.6, 2.1], [4.4, -2.0], [6.6, 1.2]].map(([bk, lt]) => { const q = at(bk, lt), m = A.spawn('tin_rider', q[0], q[1], { y: 20, level: 16, aggro: true, yaw: q[2] }); return { m, bk, lt }; });
      let n = 0; A.after(() => { n++; for (const f of c.f) { if (!f.m || f.m.dead) continue; const q = at(f.bk - Math.min(1.4, n * 0.005), f.lt); f.m.pos.x += (q[0] - f.m.pos.x) * 0.35; f.m.pos.z += (q[1] - f.m.pos.z) * 0.35; f.m.yaw = q[2]; f.m.body.root.rotation.y = q[2]; if ((n + Math.round(f.bk * 7)) % 40 === 0) { const w = f.m.wpos, d = new A.THREE.Vector3(Math.sin(q[2]), 0, Math.cos(q[2])); A.flash(new A.THREE.Vector3(w.x + d.x * 0.9, w.y + 2.1, w.z + d.z * 0.9), d, 0.3); } } });
      ride(M, () => ({ p: P(A), yaw: h.yaw }), [2.2, 1.0, 5.2], [0, 1.7, -1.5], { off1: [-1.2, 1.2, 4.4], secs: 3, fov: 54, yawK: 0.08 });
      await M.secs(0.4); A.hideClutter();
    }, async action(M, A, T2, c) { T.note('riders ' + c.f.map((f) => f.m && f.m.wpos.distanceTo(A.g.player.pos).toFixed(1)).join(' ')); } },
    // Boot Hill: grave robbers among the crosses, and both barrels
    { name: 't45-boothill', dur: 3, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(true, 1.4); A.g.vfx.glint = () => {}; const y0 = 1.72; await A.put(M, 158, 226.5, y0); arm(A, 'coach_howdah', 'ranged'); A.g.combat.setStance('gun');
      const p = P(A), gy = p[1], at = (f, r, h) => [p[0] + Math.sin(y0) * f + Math.cos(y0) * r, gy + h, p[2] + Math.cos(y0) * f - Math.sin(y0) * r];
      c.f = [[2.3, 0.9], [2.7, -0.5], [3.5, 1.6]].map(([f, r]) => { const q = at(f, r, 0); return A.spawn('grave_robber', q[0], q[2], { level: 16 }); });
      move(M, at(5.4, -2.6, 2.5), at(4.7, -2.3, 2.2), at(1.3, 0.3, 1.15), at(1.0, 0.3, 1.15), 2.2, 58);
      for (const m of c.f) m.setAggro(true); await M.secs(0.15); A.hideClutter();
    }, async action(M, A, T2, c) {
      let on = true; A.every(() => { if (on) aimAt(A, chest(A, c.f[0])); });
      await M.secs(0.2); A.tap('attack'); await M.frames(3); kill(A, c.f[0], 1.7, 0.8, 'blast'); kill(A, c.f[1], 1.4, 0.7, 'blast'); on = false; await M.secs(0.3); await volley(M, A, [c.f[2]], { pre: 0.12, far: 1.8, up: 0.7 });
    } },
    // a canyon wyrm up out of the ground at the drifter's feet, down on the Sorrow
    { name: 't45-wyrm', dur: 7, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(true, 1.3); await A.put(M, 368.4, 431, 2.4, 160); arm(A, 'lever_queensbane', 'ranged'); A.g.combat.setStance('gun');
      const p = P(A); c.m = A.spawn('silverback_wyrm', p[0] + 4.2, p[2] - 4.6, { y: 160, level: 18, aggro: true });
      move(M, [366.0, p[1] + 0.7, 436.2], [366.4, p[1] + 0.7, 435.6], [368.4, p[1] + 2.3, 430.6], [368.4, p[1] + 2.9, 430.6], 4, 66); await M.secs(0.4); A.hideClutter();
    }, async action(M, A, T2, c) { let was = c.m.burrowed; A.after(() => { if (c.m.burrowed !== was) { was = c.m.burrowed; T.note((was ? 'down ' : 'up ') + (window.TRAILER.rec ? window.TRAILER.rec.n : '-') + ' at ' + c.m.wpos.x.toFixed(1) + ',' + c.m.wpos.z.toFixed(1)); } }); A.every(() => aimAt(A, chest(A, c.m))); for (let i = 0; i < 8; i++) { await M.secs(0.8); A.tap('attack'); } } },
    // the breath: the mare up on her hind legs at the end of the High Rim, the whole canyon behind them
    { name: 't45-drop', dur: 5, async setup(M, A, T2, c) {
      save(A); A.key(); const l = A.g.rides.lifts.find((q) => q.def.id === 'long_drop'); c.l = l; l.park(1); await M.frames(3); await A.put(M, l.def.x, l.def.z, Math.PI, 250.6); await M.secs(0.3); l.send(0); await M.secs(1.6);
      T.note('lift ' + Object.keys(l).join(',')); const p0 = P(A); T.note('at ' + p0.map((v) => v.toFixed(1)).join(','));
      let q = p0; M.cam({ pos: () => { q = P(A); return [q[0] - 6.2, q[1] + 5.4, q[2] + 4.6]; }, at: () => [q[0] + 1.2, q[1] - 1.6, q[2] + 1.0], fov: 62 }); await M.secs(0.2); A.hideClutter();
    } },
    // the wait before the bell, in close: the eyes under the hat brim, then the hand over the holster
    { name: 't45-stare', dur: 4, async setup(M, A, T2, c) {
      save(A); A.third(); A.key(true, 0.9); A.emptyStreet(); await A.put(M, 228, 76, Math.PI); A.cameraFree();
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      const p = P(A), j = d.run.stand.pos, dx = j.x - p[0], dz = j.z - p[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      d.update = () => { const pl = A.g.player; pl.vel.x = pl.vel.z = 0; pl.yaw = Math.atan2(ux, uz); };
      const at = (f, r, h) => [p[0] + ux * f + uz * r, p[1] + h, p[2] + uz * f - ux * r];
      move(M, at(1.75, 0.45, 1.56), at(1.15, 0.28, 1.6), at(0, 0.02, 1.6), at(0, 0.0, 1.62), 3.4, 34); await M.secs(0.2); A.hideClutter();
    } },
    // and the drop: the gun comes up into the lens and goes off
    { name: 't45-draw', dur: 3, async setup(M, A, T2, c) {
      save(A); A.third(); A.key(true, 0.9); A.emptyStreet(); await A.put(M, 228, 76, Math.PI); A.cameraFree();
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      const p = P(A), j = d.run.stand.pos, dx = j.x - p[0], dz = j.z - p[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      c.u = new A.THREE.Vector3(ux, 0, uz); d.update = () => { const pl = A.g.player; pl.vel.x = pl.vel.z = 0; pl.yaw = Math.atan2(ux, uz); };
      const at = (f, r, h) => [p[0] + ux * f + uz * r, p[1] + h, p[2] + uz * f - ux * r];
      move(M, at(2.3, 0.34, 1.32), at(2.0, 0.3, 1.38), at(0, 0.06, 1.48), at(0, 0.06, 1.52), 1.6, 46); await M.secs(0.2); A.hideClutter();
    }, async action(M, A, T2, c) {
      const d = A.g.duels, a = A.g.player.anim; a.play('draw', { speed: 1.0 }); await M.frames(6); d.arm(); a.aim = 0.5;
      let n = 0; A.every(() => { n++; a.aim = Math.min(1, 0.5 + n / 8); a.aimPitch = 0; }); await M.frames(12);
      const tip = new A.THREE.Vector3(); for (let k = 0; k < 3; k++) { a.fire(1.3); A.gunTip(tip); A.flash(tip, c.u, 0.34, tip.clone().addScaledVector(c.u, 14)); T.note('fire ' + window.TRAILER.rec.n); await M.secs(0.42); }
    } },
    // Lariat Lou: a ring of fire round the drifter, and his horse coming up through it
    { name: 't45-lou', dur: 5, natural: true, async setup(M, A, T2, c) {
      await fight(M, A, 'lou'); const R = A.g.systems.find((s) => s.lane && s.way !== undefined); c.R = R;
      await M.until(() => { A.hurt('elite_lariat_lou', 0); return R.state === 'over'; }, 5400); T.note('lou ' + R.state); A.hideClutter();
    } },
    // the Deacon has the great bell brought down out of the mission's tower
    { name: 't45-deacon', dur: 6, natural: true, async setup(M, A) {
      await fight(M, A, 'deacon'); await A.turn(M, 'boss_deacon', 0.3, 0); A.hideClutter();
    } },
    // the same moment from where the game itself watches it, down a longer lens: him on the wall, the bell falling behind him
    { name: 't45-deacon-bell', dur: 3, natural: true, async setup(M, A) {
      await fight(M, A, 'deacon'); await A.turn(M, 'boss_deacon', 0.3, 0); const q = [89.8, 336.5, 228.0], bell = A.g.gfx.scene.getObjectByName('the brass bell');
      M.cam({ pos: () => q, at: () => { const b = bell.position, up = Math.atan2(b.y - q[1], Math.hypot(b.x - q[0], b.z - q[2])), look = 0.16 + 0.34 * up; return [q[0] + 8.91, q[1] + 10 * Math.tan(look), q[2] - 4.54]; }, fov: 36 }); A.hideClutter();
    } },
    // and at the bottom of the well it comes down over him
    { name: 't45-deacon-last', dur: 5, natural: true, async setup(M, A) {
      await fight(M, A, 'deacon'); await A.turn(M, 'boss_deacon', 0.3, 2.5); const it = A.g.rpg.interact.get('deacon_well'); await M.until(() => it.enabled(), 900); it.use();
      await M.until(() => A.foe('boss_deacon').mem.met === 1, 900); await A.lastBlow(M, 'boss_deacon', 0); A.hideClutter();
    } },
    // Ma Hobb and her powder: the keg goes back to her and the wharf goes up
    { name: 't45-hobb', dur: 6, natural: true, async setup(M, A) { await fight(M, A, 'hobb'); await hobbHeld(M, A); await M.secs(1.2); A.hideClutter(); }, async action(M, A) { await M.secs(0.3); A.tap('attack'); } },
    // Tinplate Crowe's hammer in the Mother Lode, from where it lands: he comes down facing the lens, the drifter out from under it
    { name: 't45-crowe', dur: 5, natural: true, async setup(M, A, T2, c) {
      const b = await fight(M, A, 'crowe'); c.b = b; A.third(); A.key(true, 3.0); A.g.vfx.glint = () => {};
      c.gone = () => { for (const m of [...A.g.mobs.list]) if (m !== b && !m.dead && m.wpos.distanceTo(b.wpos) < 40) A.g.mobs.despawn(m); }; c.gone(); A.every(c.gone);
      const y0 = Math.PI / 2; await A.put(M, 394, 418.6, y0, 7.2); arm(A, 'coach_howdah', 'ranged'); A.g.combat.setStance('gun'); const p = P(A); b.place(p[0] + 6.4, p[1], p[2] + 0.2, -Math.PI / 2); await M.until(() => !b.busy, 300);
      A.every(() => { if (!c.roll) aimAt(A, chest(A, b)); }); T.note('at ' + p.map((v) => v.toFixed(1)).join(',') + ' b ' + b.wpos.x.toFixed(1) + ',' + b.wpos.z.toFixed(1));
      move(M, [p[0] - 3.2, p[1] + 0.6, p[2] + 1.2], [p[0] - 2.5, p[1] + 0.7, p[2] + 0.5], [p[0] + 3.0, p[1] + 2.1, p[2] - 0.1], [p[0] + 1.0, p[1] + 1.75, p[2] - 0.25], 1.3, 58);
      // the key light on him, not on the drifter: his mask is what the shot is for
      A.after(() => { const w = b.wpos; if (A._keyAt) A._keyAt.set(w.x - 0.4, w.y + 1.9, w.z); }); A.hideClutter();
      T.note('leap ' + b.attack({ kind: 'leap', windup: 0.8, recover: 1.0, air: 0.6, reach: 2.2, mult: 0, knockback: 0 })); await M.secs(0.3);
    }, async action(M, A, T2, c) {
      const b = c.b, y = b.wpos.y; let up = false; A.after(() => { const n = window.TRAILER.rec && window.TRAILER.rec.n, a = b.body.root.position.y - y; if (!up && a > 0.4) { up = true; T.note('up ' + n); } else if (up && a < 0.1) { up = false; T.note('down ' + n); } });
      await M.secs(0.15); A.tap('attack'); await M.until(() => up, 200); await M.secs(0.22); c.roll = true; A.g.cam.yaw = -2.5; A.stick({ x: 0, y: 1 }); A.tap('dodge'); await M.secs(0.5); A.stick(null); c.roll = false; await M.secs(0.25); A.tap('attack');
    } },
    // Boiler Bess tears the train in two under the drifter's boots
    { name: 't45-bess', dur: 5, natural: true, async setup(M, A) {
      const g = A.g; A.story('mq08', 11, { take: true }); dress(A); A.marks(false); A._noHorse = true; A.god(); for (let i = 0; i < 3; i++) g.rpg.quests.advance('mq08');
      g.state.setFlag('script:scene:bess', 1); A.cameraFree(); g.train.jump(120); await M.frames(3); await A.onRoof(M, 1, 0, 0); g.cam.yaw = g.train.vehicles[1].yaw;
      const B = 'boss_bess'; await M.until(() => A.foe(B), 600); for (const m of [...g.mobs.list]) if (m.def.id !== B && g.trainFight.isCrew(m)) g.mobs.despawn(m);
      A.foe(B).setAggro(true); await M.until(() => !g.state.sceneHeld, 900); A.hurt(B, 0.55); await M.until(() => A.foe(B).mem.perch === 1, 400); await M.secs(1.0);
      g.train.jump(255); await M.frames(3); await A.onRoof(M, 2, 0, 0); g.cam.yaw = g.train.vehicles[2].yaw; await M.secs(0.6); await M.until(() => { A.hurt(B, 0); return g.trainFight.cut.state === 'turn'; }, 800); A.hideClutter();
    } },
    // Old Thunder up over the drifter on the High Rim
    { name: 't45-thunder', dur: 8, natural: true, async setup(M, A, T2, c) {
      const b = await fight(M, A, 'thunder'); c.b = b; A.third(); A.key(); A.g.combat.setStance('gun'); await M.secs(3.4); await M.until(() => !b.burrowed && !A.g.bossStage.active, 1800);
      const p = A.g.player.pos, w = b.wpos, n = Math.hypot(p.x - w.x, p.z - w.z) || 1, ux = (p.x - w.x) / n, uz = (p.z - w.z) / n;
      A.g.vfx.glint = () => {}; { const off = () => A.g.gfx.scene.traverse((o) => { if (o.name === 'boss rope' || o.name === 'boss-rope') o.visible = false; }); off(); A.after(off); const rp = b.body.root.getObjectByName('rope0'); if (rp) A.after(() => rp.scale.setScalar(0.001)); }
      M.cam({ pos: [p.x + ux * 8.5 - uz * 6.4, p.y + 0.9, p.z + uz * 8.5 + ux * 6.4], at: [p.x - ux * 0.5, p.y + 4.0, p.z - uz * 0.5], fov: 68 }); await M.secs(0.2); A.hideClutter();
    }, async action(M, A, T2, c) { let was = c.b.burrowed; A.after(() => { if (c.b.burrowed !== was) { was = c.b.burrowed; T.note((was ? 'down ' : 'up ') + window.TRAILER.rec.n); } }); A.every(() => aimAt(A, chest(A, c.b))); for (let i = 0; i < 14; i++) { await M.secs(0.5); A.tap('attack'); } } },
    // the train out of the east tunnel into the lens
    { name: 't45-portal', dur: 4, async setup(M, A, T2, c) {
      save(A); A.key(); A._softSmoke = true; lid(A); const b = beside(A, 62, 3.6); await A.put(M, b.x + 6, b.z - 8, 0, 19);
      trainTo(A, 3, 22); await M.frames(3); await A.onRoof(M, 0, 0, 0); await M.frames(4); A.g.train.setDriving(true); A.g.train.throttle = 22; A.stick({ x: 0, y: 1 });
      const a = beside(A, 30, 0), e = beside(A, 58, 2.9), e2 = beside(A, 60, 3.3); move(M, [e.x, 20.9, e.z], [e2.x, 21.2, e2.z], [a.x, 22.8, a.z], [a.x, 23.2, a.z], 3, 46); await M.secs(0.2); A.hideClutter();
    }, async action(M, A) { await M.secs(0.4); A.g.train.pull(); } },
    // the jump: the mare over a rail fence and over the lens
    { name: 't45-jump', dur: 3, async setup(M, A, T2, c) {
      save(A, 'mq12', 16, { horse: true }); A.god(); A.key(); const y0 = -0.558, sn = Math.sin(y0), cs = Math.cos(y0), G = (f, r) => [413 + sn * f + cs * r, 262 + cs * f - sn * r];
      const s = G(-19, 0.3), h = await mount(M, A, s[0], s[1], y0); c.h = h; A.stick({ x: 0, y: 1 });
      c.along = () => { const p = A.g.player.pos; return (p.x - 413) * sn + (p.z - 262) * cs; };
      A.every(() => { const p = A.g.player.pos, lat = (p.x - 413) * cs - (p.z - 262) * sn; A.g.cam.yaw = y0 - Math.max(-0.2, Math.min(0.2, (lat - 0.3) * 0.1)); h.speed = 13; });
      const e = G(7.6, 1.9), e1 = G(7.2, 1.7), t = G(0, 0.4), gy = A.ground(e[0], e[1]), ty = A.ground(413, 262);
      move(M, [e[0], gy + 0.55, e[1]], [e1[0], gy + 0.6, e1[1]], [t[0], ty + 2.3, t[1]], [t[0], ty + 2.6, t[1]], 1.4, 58); await M.frames(8); A.hideClutter(); T.note('from ' + c.along().toFixed(1));
    }, async action(M, A, T2, c) { await M.until(() => c.along() > -3.2, 200); A.tap('jump'); T.note('jump ' + window.TRAILER.rec.n + ' at ' + c.along().toFixed(1)); } },
    // off the deck of the Hanging Houses: a man goes over the edge with a hundred and fifty metres under him
    { name: 't45-houses', dur: 3, async setup(M, A, T2, c) {
      save(A); A.god(); A.key(true, 2.0); A.g.vfx.glint = () => {}; await A.put(M, 104.7, 285.2, -0.1, 175.6); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee'); const p = P(A); T.note('deck ' + p.map((v) => v.toFixed(1)).join(','));
      c.f = [['tin_cutthroat', -0.2, 1.6]].map(([k, x, z]) => A.spawn(k, p[0] + x, p[2] + z, { y: 175.6, level: 16, aggro: true }));
      c.hold = true; A.after(() => { if (c.hold) { const q = A.g.player.pos, m = c.f[0]; m.pos.x = q.x - 0.2; m.pos.z = q.z + 1.55; } });
      face(A, p[0] - 0.2, p[2] + 1.5);
      move(M, [p[0] + 1.7, p[1] + 1.7, p[2] + 4.6], [p[0] + 1.4, p[1] + 1.65, p[2] + 4.3], [p[0] - 0.2, p[1] + 1.25, p[2] + 0.4], [p[0] - 0.3, p[1] + 1.25, p[2] + 0.6], 1.6, 58); await M.secs(0.15); A.hideClutter();
    }, async action(M, A, T2, c) {
      await M.secs(0.1); A.tap('attack'); await M.secs(0.52); const m = c.f[0]; c.hold = false; const p = A.g.player.pos;
      A.g.mobs.damage(m, 1e7, { dir: new A.THREE.Vector3(-0.3, 0, 1), kind: 'melee' }); toss(A, m, p.x - 0.15, p.z - 0.6, 5.6, 1.3, 1.2, 14); T.note('over ' + window.TRAILER.rec.n); await M.secs(0.5); A.tap('attack');
    } },
    // Underhalt, the station under the rock: the sabre's whirl through Crowe's tinplate guard
    { name: 't45-underhalt', dur: 3, async setup(M, A, T2, c) {
      save(A); A.god(); A.key(true, 1.4); A.g.vfx.glint = () => {}; await A.put(M, 336, 470, -Math.PI / 2, 20); const p = P(A);
      arm(A, 'sabre_dragoon', 'melee'); A.g.combat.setStance('melee');
      c.f = [['tinplate_guard', -1.5, 1.5], ['tinplate_guard', -1.3, -1.6], ['tinplate_guard', 1.7, 0.6]].map(([k, x, z]) => A.spawn(k, p[0] + x, p[2] + z, { y: 20, level: 16, aggro: true })); face(A, p[0] - 1.5, p[2] + 1.0);
      move(M, [p[0] - 5.4, p[1] + 1.0, p[2] + 0.8], [p[0] - 4.4, p[1] + 0.95, p[2] + 0.4], [p[0], p[1] + 1.3, p[2]], [p[0], p[1] + 1.3, p[2]], 1.6, 58); await M.secs(0.1); A.hideClutter();
    }, async action(M, A, T2, c) { A.tap('attack'); await M.secs(0.34); kill(A, c.f[0], 2.0, 0.6, 'melee'); A.tap('attack'); await M.secs(0.3); kill(A, c.f[1], 2.0, 0.6, 'melee'); await M.secs(0.2); A.tap('attack'); await M.secs(0.25); kill(A, c.f[2], 2.2, 0.5, 'melee'); } },
    // Perdition's dead street from the saddle: the drifter through it at a gallop, his gun going
    { name: 't45-perdition', dur: 3, async setup(M, A, T2, c) {
      save(A, 'mq12', 16, { horse: true }); A.god(); A.third(); A.key(); const h = await mount(M, A, 199, 278.6, -Math.PI / 2, 123); arm(A, 'rev_ash_and_ember', 'ranged'); c.h = h;
      c.f = [['tin_cutthroat', 181, 280.6], ['tin_gunhand', 176, 276.6], ['tin_cutthroat', 171, 280]].map(([k, x, z]) => A.spawn(k, x, z, { y: 123, level: 16 }));
      A.stick({ x: 0, y: 1 }); A.every(() => { A.g.cam.yaw = -Math.PI / 2; h.speed = Math.max(h.speed, 11); }); A.g.combat.setStance('gun'); await M.secs(0.15);
      ride(M, () => ({ p: P(A), yaw: -Math.PI / 2 }), [1.9, 0.8, 5.0], [0, 1.7, 0], { off1: [-0.6, 1.1, 4.2], secs: 2, fov: 58, yawK: 1 }); await M.frames(2); A.hideClutter();
    }, async action(M, A, T2, c) { await M.secs(1.0); for (const m of c.f) { await M.secs(0.22); A._tracerTo = chest(A, m); A.tap('attack'); await M.frames(3); kill(A, m, 2.4, 0.5); A._tracerTo = null; } T.note('to ' + P(A).map((v) => v.toFixed(1)).join(',')); } },
    // Widow's Bend: a Tin Hand camp rushes him and the rifle is worked as fast as it will go
    // Reap from behind his shoulder: six men in a row ahead, each down on his third round and away from the lens as the barrels come to him
    { name: 't45-reap', dur: 3.2, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(true, 0.5); A.g.vfx.glint = () => {}; const y0 = Math.PI / 2; await A.put(M, 255.6, 264.2, y0, 19); arm(A, 'crank_twelve', 'ranged'); A.g.combat.setStance('gun'); const p = P(A);
      const cb = A.g.combat; cb.aimFrom = () => A.g.player.pos.clone().setY(A.g.player.pos.y + 1.5);
      c.f = [['tin_cutthroat', 4.5, -1.3], ['tin_cutthroat', 5.2, -0.7], ['tin_cutthroat', 4.6, 0.0], ['tin_cutthroat', 5.4, 0.6], ['tin_cutthroat', 4.7, 1.2], ['tin_cutthroat', 5.3, 1.9]].map(([k, f, r]) => A.spawn(k, p[0] + f, p[2] + r, { y: 19, level: 1 }));
      for (const m of c.f) m.setAggro(true); c.hit = new Map(); let yaw = y0;
      A.every(() => { const b = cb.burst, r = b && b.row; if (r) { const up = r.foes.filter((m) => m.targetable), u = (r.of - b.n + 0.5) / r.of, m = up[Math.min(up.length - 1, Math.floor(u * up.length))]; if (m) yaw += (Math.atan2(m.wpos.x - A.g.player.pos.x, m.wpos.z - A.g.player.pos.z) - yaw) * 0.45; } A.g.cam.yaw = yaw; A.g.cam.pitch = -0.03; });
      c.gone = new Set(); A.after(() => { for (const m of c.f) { const h = m.hp; if (!m.dead && c.hit.has(m) && h < c.hit.get(m).hp) { const q = c.hit.get(m); q.n++; if (q.n === 2) m.hp = Math.min(m.hp, 1); } c.hit.set(m, { hp: m.hp, n: (c.hit.get(m) || { n: 0 }).n }); } for (const m of c.f) if (m.dead && !c.gone.has(m)) { c.gone.add(m); toss(A, m, A.g.player.pos.x, A.g.player.pos.z, 3.2, 1.0, 0.6); T.note('down ' + (window.TRAILER.rec ? window.TRAILER.rec.n : -1)); } });
      move(M, [p[0] - 2.1, p[1] + 1.55, p[2] + 1.7], [p[0] - 1.75, p[1] + 1.45, p[2] + 1.6], [p[0] + 4, p[1] + 1.25, p[2] + 0.1], [p[0] + 4, p[1] + 1.25, p[2] + 0.2], 2.2, 42); await M.secs(0.4); A.hideClutter();
    }, async action(M, A) { await M.secs(0.65); A.tap('skill1'); await M.secs(1.9); A.hold('attack', true); await M.secs(1.1); A.hold('attack', false); } },
    // and close on the works: the barrels going round, the fist on the crank, the cases flying
    { name: 't45-gun-close', dur: 3, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(true, 0.5); A.g.vfx.glint = () => {}; const y0 = Math.PI / 2; await A.put(M, 255.6, 264.2, y0, 19); arm(A, 'crank_twelve', 'ranged'); A.g.combat.setStance('gun'); const p = P(A);
      c.f = [['tin_bruiser', 7.5, 0.3], ['tin_bruiser', 8.5, -0.8]].map(([k, f, r]) => A.spawn(k, p[0] + f, p[2] + r, { y: 19, level: 20 })); A.every(() => { A.g.cam.yaw = y0; A.g.cam.pitch = 0; });
      move(M, [p[0] + 1.3, p[1] + 1.48, p[2] - 0.6], [p[0] + 1.12, p[1] + 1.47, p[2] - 0.51], [p[0] + 0.62, p[1] + 1.57, p[2] + 0.02], [p[0] + 0.57, p[1] + 1.57, p[2] + 0.02], 1.2, 35); A._flashK = 0.095; A._flashClose = true; await M.secs(0.2); A.hideClutter(); A.hold('attack', true); await M.secs(0.6);
    }, async action(M, A) { await M.secs(2.6); A.hold('attack', false); } },
    // from roof to roof with the canyon going by underneath
    { name: 't45-roof', dur: 4, async setup(M, A, T2, c) {
      save(A); A.key(); trainTo(A, 262, 12.8); await M.frames(3); await A.onRoof(M, 5, -3.4, 0); const t = A.g.train, v = t.vehicles[5]; c.v = v; A.g.cam.yaw = v.yaw; A.every(() => { A.g.cam.yaw = v.yaw; });
      ride(M, () => ({ p: A.onCar(5, 0, 0, v.model.decks[0].maxZ).toArray(), yaw: v.yaw }), [3.4, 2.7, 3.4], [0, 5.0, -0.4], { off1: [3.0, 2.9, 4.6], look1: [0, 5.0, 1.0], secs: 2.4, fov: 62, yawK: 0.1 });
      A.stick({ x: 0, y: 1 }); A.hold('sprint', true); await M.secs(0.2); T.note('car5 ' + v.model.kind + ' ' + t.vehicles.map((q) => q.model.kind).join(',')); A.hideClutter();
    }, async after(M, A) { A.hold('sprint', false); } },
    { name: 't45-bridge', dur: 3, async setup(M, A, T2, c) {
      save(A); A.god(); A.key(); A.g.vfx.glint = () => {}; const y0 = -0.816; await A.put(M, 142.6, 129.4, y0, 253); const p = P(A); T.note('at ' + p.map((v) => v.toFixed(1)).join(','));
      const at = (f, r, h) => [p[0] + Math.sin(y0) * f + Math.cos(y0) * r, p[1] + h, p[2] + Math.cos(y0) * f - Math.sin(y0) * r];
      c.f = [['tin_shotgunner', 5.0, -1.2], ['tin_bruiser', 5.6, 0.2], ['tin_gunhand', 4.8, 1.3], ['tin_dynamiter', 6.4, 0.9]].map(([k, f, r]) => { const q = at(f, r, 0); return A.spawn(k, q[0], q[2], { y: p[1], level: 16, aggro: true }); });
      c.at = at; const q = at(6, 0, 0); face(A, q[0], q[2]);
      // the lens on the planks behind them, the tollgate and its towers over the drifter
      move(M, at(10.6, -1.7, 0.9), at(10.0, -1.5, 1.0), at(0, 0.2, 2.2), at(0, 0.2, 2.5), 2, 50); await M.secs(0.1); A.hideClutter();
    }, async action(M, A, T2, c) {
      const q = c.at(5.2, 0.2, 0.1); A.throwAt(q[0], q[1], q[2], { speed: 1.4, hand: 10, fuse: 0.45, radius: 5 });
      for (let i = 0; i < 120 && !c.f.some((m) => m.dead); i++) await M.frames(1); T.note('blast ' + window.TRAILER.rec.n);
      c.f.forEach((m, i) => { if (!m.dead) A.g.mobs.damage(m, 1e5, { dir: new A.THREE.Vector3(0, 0, 1), kind: 'blast' }); const z = c.at(5.4, i % 2 ? 1.0 : -1.0, 0); toss(A, m, z[0], z[2], 2.6 + i * 0.5, 1.5 + i * 0.3, 0.95); });
    } },
    { name: 't45-lariat', dur: 3, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(); A._softSmoke = true; A.g.vfx.glint = () => {}; const h = beside(A, 258, -4), m = beside(A, 253, -4.4), y0 = Math.atan2(m.x - h.x, m.z - h.z);
      await A.put(M, h.x, h.z, y0, 20); trainTo(A, 262, 12.8); const p = P(A), at = (f, r, u) => [p[0] + Math.sin(y0) * f + Math.cos(y0) * r, p[1] + u, p[2] + Math.cos(y0) * f - Math.sin(y0) * r];
      c.m = A.spawn('tin_gunhand', m.x, m.z, { y: 20, level: 16, aggro: true }); face(A, m.x, m.z); c.hold = [m.x, m.z]; A.after(() => { if (c.hold) { c.m.pos.x = c.hold[0]; c.m.pos.z = c.hold[1]; } });
      move(M, at(7.4, 1.9, 1.35), at(6.9, 1.7, 1.25), at(0, -0.2, 1.5), at(0, -0.2, 1.4), 2, 50); await M.secs(0.15); A.hideClutter(); T.note('p ' + p.map((v) => v.toFixed(1)).join(','));
    }, async action(M, A, T2, c) {
      A.tap('lariat'); const m = c.m, hp = m.hp; for (let i = 0; i < 120 && m.hp >= hp; i++) await M.frames(1);
      T.note('caught ' + window.TRAILER.rec.n); c.hold = null; await M.frames(2); const p = A.g.player.pos, w = m.wpos, d = new A.THREE.Vector3(p.x - w.x, 0, p.z - w.z).normalize();
      A.g.mobs.damage(m, 1e7, { dir: d, kind: 'melee' }); toss(A, m, w.x - d.x, w.z - d.z, 3.2, 0.5, 0.6); T.note('roped ' + m.dead);
    } },
    { name: 't45-queen-run', dur: 4, natural: true, async setup(M, A) {
      await A.hunt(M, 3, 400); dress(A); A.marks(false); A.key(); A._softSmoke = true; await M.until(() => A.g.bossStage.active, 900); await M.secs(6.2);
      // the lens by the line ahead of the engine, on the river's side of it, looking back: she comes up the bank straight at it
      const e = beside(A, 482, -6.6), e1 = beside(A, 484, -6.0), a = beside(A, 452, -7.5), a1 = beside(A, 458, -7.0);
      move(M, [e.x, e.y + 0.9, e.z], [e1.x, e1.y + 0.8, e1.z], [a.x, a.y + 4.2, a.z], [a1.x, a1.y + 7.5, a1.z], 3.4, 62); await M.frames(2); A.hideClutter();
      T.note('train ' + A.g.train.s.toFixed(0));
    } },
    { name: 't45-queen-last', dur: 5, natural: true, async setup(M, A, T2, c) {
      // the game's own poster of her: from before the engine, the train on one side of the picture and all of her on the other
      await A.hunt(M, 3, 400); dress(A); A.marks(false); A._softSmoke = true; await M.until(() => A.g.bossStage.active, 900); await M.secs(9.2); A.hideClutter(); T.note('train ' + A.g.train.s.toFixed(0));
    } },
    // the Queen with the coach in her coil strikes at the drifter on the roof under it
    { name: 't45-strike', dur: 4, natural: true, async setup(M, A, T2, c) {
      A.g.vfx.glint = () => {}; await A.hunt(M, 4, 340); dress(A); A.marks(false); const g = A.g, L = g.queen.lift; c.L = L;
      await M.until(() => L.state === 'held', 3600); A.third(); A.key(true, 1.4);
      const d = g.train.vehicles[5].model.decks[0], at = (x, y, z) => A.onCar(5, x, d.y + y, d.maxZ + z), p = at(0, 0.2, -1.4);
      g.player.teleport(p.x, p.y, p.z, g.train.vehicles[5].yaw); arm(A, 'lever_queensbane', 'ranged'); g.combat.setStance('gun');
      const hit = new A.THREE.Vector3(); c.hit = hit;
      A.after(() => { if (L.mark) L.mark.visible = false; const t = L.target; if (t) hit.copy(t.pos); const q = g.player.pos; g.cam.yaw = Math.atan2(hit.x - q.x, hit.z - q.z); g.cam.pitch = Math.atan2(hit.y - q.y - 1.55, Math.hypot(hit.x - q.x, hit.z - q.z)); A._tracerTo = hit; });
      // from off the train's flank as she strikes: the drifter on the roof, the coach in her coil over him, her head coming down
      const e = at(10.5, 0.6, -7.5).toArray(), e1 = at(9.0, 0.9, -6.0).toArray(), a = at(0, 4.2, 2.0).toArray(), a1 = at(0, 3.4, 0.5).toArray();
      await M.secs(1.2); move(M, e, e1, a, a1, 3, 62); await M.secs(0.3); A.hideClutter(); T.note('held ' + g.train.s.toFixed(0));
    }, async action(M, A, T2, c) {
      const V = A.g.vfx, tip = new A.THREE.Vector3(), dir = new A.THREE.Vector3(); await M.secs(0.2);
      for (let i = 0; i < 7; i++) {
        A.tap('attack'); await M.frames(2);
        if (A.gunTip(tip)) A.flash(tip, dir.copy(c.hit).sub(tip).normalize(), 0.4);
        V.burst(c.hit, { n: 40, speed: [3, 12], life: [0.3, 0.8], size: [0.06, 0.16], color: [5, 6, 9], add: true, gravity: 11 }); await M.frames(18);
      }
    } },
  );
})();
