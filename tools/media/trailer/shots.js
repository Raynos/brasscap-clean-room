// The trailer's shots, as data, recorded in landscape and portrait. Runs in the
// page after runner.js, the adapter and trailer/capture.js (trailer/shoot.mjs).
// Each shot is staged in setup (not recorded), then action runs while `dur`
// seconds are recorded. Only the canvas is recorded, so the HUD is never in a
// frame. Staging is the same as the stills and clips (tools/media/shots.js,
// clips.js): the story set through the save and quest log, foes spawned,
// the drifter kept alive, held lenses.
//
// A shot: { name, hour, weather, seed, dur, setup(M, A, T, c), action(M, A, T, c), after(M, A, T, c) }.
// T.pick(l, p) picks the landscape or the portrait value.
(() => {
  const T = window.TRAILER;
  const ease = (k) => k * k * (3 - 2 * k);
  const lerp3 = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
  /** the late save: main quest done to the Mother Lode, level 16 */
  const late = (A) => A.story('mq12', 16, { take: true });
  /** a boom held at a heading, wider in portrait */
  const boom = (M, yaw, pitch, b, clip = true) => M.cam({ yaw, pitch, boom: T.pick(b, b * 1.3), clip });
  /** the drifter at `at` ([x, z] or [x, y, z]) facing `look` ([x, z]) */
  const spot = async (M, A, at, look, o = {}) => {
    const [x, y, z] = at.length === 3 ? at : [at[0], null, at[1]];
    const yaw = Math.atan2(look[0] - x, look[1] - z);
    await A.put(M, x, z, yaw, y);
    boom(M, yaw + (o.turn ?? 0), o.pitch ?? -0.1, o.boom ?? 7, o.clip ?? true);
    await M.secs(o.secs ?? 0.4);
    A.hideClutter();
    return yaw;
  };
  /** a held lens moving from p0 to p1 over secs, looking from a0 to a1 */
  const move = (M, p0, p1, a0, a1, secs, fov) => {
    const n = Math.max(1, Math.round(secs * 60));
    let f = 0, g = 0;
    M.cam({ pos: () => lerp3(p0, p1, ease(Math.min(1, f++ / n))), at: () => lerp3(a0, a1, ease(Math.min(1, g++ / n))), fov });
  };
  // the combat range: open flat ground on the Lazy K, the drifter facing west
  const RX = 425, RZ = 300;
  const arena = async (M, A, o = {}) => { late(A); A.god(); await spot(M, A, [RX, RZ], [RX - 40, RZ], { boom: o.boom ?? 5.5, pitch: o.pitch ?? -0.12, turn: o.turn ?? 0.35 }); };
  const arm = (A, id, slot) => { const st = A.g.state; st.giveItem(id, 1); st.equip(id, slot); if (slot === 'ranged') A.g.combat.gunSlot = 'ranged'; };
  const foes = (A, list, aggro = true) => list.map(([k, ahead, side, lv]) => A.spawn(k, RX - ahead, RZ + side, { level: lv ?? 16, aggro }));
  const noHorse = (A) => { A._noHorse = true; };

  T.shots.push(
    // ---------------------------------------------------------- the place
    { name: 'town', dur: 5, async setup(M, A) {
      late(A); noHorse(A); await A.put(M, 236, 110, Math.PI, 250.4);
      move(M, [292, 296, 176], [266, 284, 146], [224, 250, 82], [226, 251, 90], 5.2, T.pick(50, 62));
      await M.secs(0.2); A.hideClutter();
    } },
    { name: 'main-street', dur: 4.5, async setup(M, A) {
      late(A); noHorse(A); await spot(M, A, [228, 140], [228, 60], { boom: 6, pitch: -0.06, turn: 0.5 });
    }, async action(M, A) { A.stick({ x: 0, y: 1 }); } },
    { name: 'gallop', dur: 4.5, async setup(M, A) {
      late(A); await A.put(M, 455, 320, -Math.PI / 2); boom(M, -Math.PI / 2 + 0.6, -0.1, 7);
      const h = A.g.horse, p = A.g.player.pos; h.warp(p.x + 1.2, p.y, p.z, -Math.PI / 2); await M.frames(3); h.mount(); await M.secs(0.3);
      A.stick({ x: 0, y: 1 }); await M.secs(1.2); A.hideClutter();
    } },
    { name: 'train', dur: 4.5, async setup(M, A) {
      late(A); noHorse(A); A.trainAt(110); await M.frames(3); await A.onRoof(M, 4, 0, 0);
      const v = A.g.train.vehicles[4]; boom(M, v.yaw + 1.9, -0.12, 11); await M.secs(0.5); A.hideClutter();
    } },
    { name: 'longrope', dur: 4.5, async setup(M, A) {
      late(A); noHorse(A); const z = A.g.zipline.lines.find((l) => l.def.id === 'longrope');
      await A.put(M, z.stand.x, z.stand.z, z.heading(), z.stand.y); boom(M, z.heading(), -0.15, 7); await M.secs(0.3);
      A.g.zipline.take(z); await M.secs(1.2); A.hideClutter();
    } },
    { name: 'storm', dur: 4.5, async setup(M, A) {
      late(A); noHorse(A); await spot(M, A, [336, 16.8, 300], [292, 244], { pitch: 0.15, boom: 8 });
      A.happening('hap_dust_storm'); await M.secs(4); A.hideClutter();
    } },
    { name: 'mother-lode', dur: 4.5, async setup(M, A) {
      late(A); noHorse(A); await A.put(M, 395.5, 402.5, 0, 7.7);
      move(M, [396, 9.5, 390], [395.5, 10.2, 397], [391.4, 17, 452.8], [392, 15, 452], 4.8, T.pick(55, 66));
      await M.secs(0.2); A.hideClutter();
    } },
    // ---------------------------------------------------------- the fight
    { name: 'maul', dur: 4.5, async setup(M, A) {
      await arena(M, A); noHorse(A); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee');
      foes(A, [['tin_cutthroat', 3, -0.8], ['tin_bruiser', 3.4, 1.2], ['tin_cutthroat', 4, 2.2]]); await M.secs(0.3);
    }, async action(M, A) { A.tap('attack'); await M.secs(0.55); A.tap('attack'); await M.secs(0.55); A.tap('skill1'); await M.secs(1.6); A.tap('skill2'); } },
    { name: 'revolvers', dur: 4, async setup(M, A) {
      await arena(M, A, { pitch: -0.03, turn: 0 }); noHorse(A); arm(A, 'rev_ash_and_ember', 'ranged'); A.g.combat.setStance('gun');
      foes(A, [['tin_gunhand', 9, 0.5], ['tin_cutthroat', 10, -2], ['tin_bruiser', 8, 2.5]]); await M.secs(0.4);
    }, async action(M, A) { A.tap('attack'); await M.secs(0.45); A.tap('attack'); await M.secs(0.45); A.tap('skill1'); } },
    { name: 'dynamite', dur: 4, async setup(M, A) {
      await arena(M, A, { boom: 6, pitch: -0.2, turn: 0.2 }); noHorse(A);
      foes(A, [['tin_cutthroat', 9, -1], ['tin_bruiser', 10, 1.5], ['tin_gunhand', 8.5, 2.5]], false); await M.secs(0.3);
    }, async action(M, A) { await M.secs(0.3); A.tap('dynamite'); } },
    { name: 'bess', dur: 4.5, async setup(M, A) {
      A.story('mq08', 11, { take: true }); noHorse(A); A.god(); A.trainAt(60); await M.frames(3); await A.onRoof(M, 2, 2, 0);
      const v = A.g.train.vehicles[2]; boom(M, v.yaw, -0.12, 6); await M.secs(1.0); A.hideClutter();
    }, async action(M, A) { A.g.combat.setStance('gun'); for (let i = 0; i < 6; i++) { A.tap('attack'); await M.secs(0.6); } } },
    { name: 'queen', dur: 4.5, async setup(M, A) {
      A.story('mq13', 20, { take: true }); noHorse(A); const Q = A.g.rpg.quests; Q.advance('mq13'); Q.advance('mq13'); A.god();
      A.trainAt(60); await M.frames(3); await A.onRoof(M, 3, 0, 0); await M.secs(2.5);
      const q = A.g.queen.mob, p = A.g.player.pos; boom(M, q ? Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z) : A.g.train.vehicles[3].yaw, 0.05, 7);
      await M.secs(0.3); A.hideClutter();
    } },
    { name: 'duel', dur: 5, async setup(M, A, T, c) {
      late(A); noHorse(A); await spot(M, A, [228, 76], [228, 59], { boom: 8 }); A.cameraFree();
      // the stand-off is staged; the recording starts a beat before the bell
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      c.bell = d.run ? d.run.bell : 2; await M.secs(Math.max(0, c.bell - 1.5));
    }, async action(M, A, T, c) {
      const d = A.g.duels;
      for (let i = 0; i < 300 && !(d.run && d.run.phase === 'draw'); i++) await M.frames(1);
      await M.secs(0.12); A.tap('attack');
      for (let k = 0; k < 8 && d.run && d.run.phase === 'draw'; k++) { await M.secs(0.12); A.tap('attack'); }
    } },
  );
})();

// ======================================================= the 30 s polished cut
// The `t30-` shots, for the "trailer-30" edit only (docs/media/trailer/TRAILER-30.md
// has the storyboard). Rules they keep: the drifter faces the lens (front or
// three-quarter) wherever he is the subject, and the lens leads or flanks him when he
// moves, never chases; no world-space marks (A.marks(false)); guns stay third person
// (A.third()) so the body is in the shot; every lens is a held, eased move.
(() => {
  const T = window.TRAILER;
  const ease = (k) => k * k * (3 - 2 * k);
  const lerp = (a, b, e) => a + (b - a) * e;
  const lerp3 = (a, b, e) => [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
  /** the drifter's trailer look: the trail stetson and the canvas duster, a Western's hero */
  const dress = (A) => { const st = A.g.state; for (const id of ['hat_trail_stetson', 'coat_canvas_duster']) { st.giveItem(id, 1); st.equip(id); } st.giveItem('knife_bowie', 1); st.equip('knife_bowie', 'melee'); };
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
  /** a subject getter whose heading is its own motion (rails: carts, the handcar) */
  const moving = (A, yaw0) => { let py = yaw0, prev = P(A); return () => { const p = P(A), dx = p[0] - prev[0], dz = p[2] - prev[2]; if (Math.hypot(dx, dz) > 0.02) py = Math.atan2(dx, dz); prev = p; return { p, yaw: py }; }; };
  const arm = (A, id, slot) => { const st = A.g.state; st.giveItem(id, 1); st.equip(id, slot); if (slot === 'ranged') A.g.combat.gunSlot = 'ranged'; };
  // the combat range: open flat ground on the Lazy K, the drifter facing west, into the low sun
  const RX = 425, RZ = 300;

  T.shots.push(
    // ------------------------------------------------------------ the world
    // the cover: Brasscap on the mesa's rim, the canyon under it, the Long Drop's cables over the edge
    { name: 't30-rim', dur: 4, async setup(M, A) {
      save(A); await A.put(M, 236, 110, Math.PI, 250.4);
      move(M, [334, 257, 176], [306, 263, 148], [245.1, 250, 61.7], [249.1, 251, 71.7], 3.6, 45);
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
    // Mission Butte, the bell tower on its top, against the low sun: a crane up
    { name: 't30-butte', dur: 3.5, async setup(M, A) {
      save(A); await A.put(M, 236, 110, Math.PI, 250.4);
      move(M, [204, 260, 209], [190, 280, 215], [92, 312, 236], [92, 322, 236], 3.6, 52);
      await M.secs(0.3); A.hideClutter();
    } },
    // the Mother Lode: the silver cavern inside the rock, the drifter walking out of it toward the lens
    { name: 't30-lode', dur: 4, async setup(M, A) {
      save(A); await A.put(M, 393, 428, Math.PI, 7.7); const yaw = face(A, 396, 410);
      A.stick({ x: 0, y: 0.45 }); await M.secs(0.6);
      ride(M, () => ({ p: P(A), yaw }), [1.0, 1.25, 3.6], [0, 1.25, 0], { off1: [1.6, 1.7, 5.0], look1: [0, 1.6, -2], secs: 4.2, fov: 55, yawK: 0 });
      A.hideClutter();
    }, async action(M, A) { A.stick({ x: 0, y: 0.45 }); } },

    // ------------------------------------------------------------ the play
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
      save(A); const t = A.g.train; A.trainAt(330); await M.frames(3); await A.onRoof(M, 0, 0, 0); await M.frames(5);
      t.setDriving(true); A.g.cam.yaw = t.vehicles[0].yaw; A.stick({ x: 0, y: 1 }); await M.secs(1.5);
      const v = t.vehicles[0];
      ride(M, () => ({ p: [v.pos.x, v.pos.y, v.pos.z], yaw: v.yaw }), [-4, 2.5, 16], [0, 2, 0], { off1: [-5, 2.2, 11], secs: 4, fov: 50, yawK: 0.05 });
      A.hideClutter();
    }, async action(M, A) { A.g.cam.yaw = A.g.train.vehicles[0].yaw; await M.secs(0.4); A.g.train.pull(); } },
    // the handcar pumped down the canyon line, the lens ahead of it, the drifter at the bar facing it
    { name: 't30-handcar', dur: 8, async setup(M, A) {
      save(A); A.trainAt(520); await M.frames(3);
      await A.put(M, 262, 204, 0, 19); await M.secs(0.2);
      const hc = A.g.handcar; T.note('take ' + hc.take(true)); await M.secs(1.0);
      A.stick({ x: 0, y: 1 }); await M.secs(1.5);
      ride(M, moving(A, A.g.player.yaw), [1.6, 1.7, 5.5], [0, 1.1, 0], { off1: [2.4, 1.9, 4.5], secs: 6, fov: 52, yawK: 0.06 });
      A.hideClutter();
    }, async action(M, A) { A.stick({ x: 0, y: 1 }); } },
    // the Lazy K: the drifter spins the lariat and ropes a bandit off his feet
    { name: 't30-lariat', dur: 4, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); await A.put(M, 440, 240, Math.PI / 2);
      const gy = A.ground(443, 240);
      c.m = A.spawn('tin_cutthroat', 447, 240.4, { level: 16, aggro: true });
      face(A, 447, 240.4);
      move(M, [443.4, gy + 1.7, 233.4], [443.3, gy + 1.8, 234.0], [443.4, gy + 1.15, 240.2], [443.4, gy + 1.15, 240.2], 4.4, 48);
      await M.secs(0.2); A.hideClutter();
    }, async action(M, A) { await M.secs(0.2); A.tap('lariat'); } },
    // Pruitt's fence: the bottles on the rail in the near frame, the drifter beyond them fanning Ash and Ember at the lens
    { name: 't30-bottles', dur: 4, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); await A.put(M, 150, 78, 0); arm(A, 'rev_ash_and_ember', 'ranged');
      A.g.extras.activities.start('act_bottles'); await M.secs(3.6);
      A.g.combat.setStance('gun'); await M.secs(0.5);
      const gy = A.ground(150, 78), p = P(A);
      c.aim = (x, z) => { const y = A.ground(x, z) + 1.12, dx = x - p[0], dz = z - p[2]; A.g.cam.yaw = Math.atan2(dx, dz); A.g.cam.pitch = Math.atan2(y - (p[1] + 1.55), Math.hypot(dx, dz)); };
      c.aim(144.5, 90);
      move(M, [152.8, gy + 1.9, 99.2], [152.4, gy + 1.95, 98.6], [150.2, gy + 1.0, 82], [150.2, gy + 1.05, 82], 4.4, 28);
      A.hideClutter();
    }, async action(M, A, T2, c) {
      for (const x of [152, 150.5, 153.5, 149, 155, 147.5, 146, 144.5]) { c.aim(x, 90); await M.frames(2); A.tap('attack'); await M.secs(0.4 - 2 / 60); }
    } },
    // the ore-cart run through the Hollow's lanterns, the lens ahead of the cart
    { name: 't30-cart', dur: 9, async setup(M, A) {
      save(A); A.god(); await A.put(M, 150, 47.6, Math.PI / 2, 120); A.g.cam.yaw = Math.PI / 2; await M.secs(0.3);
      A.g.carts.board(); await M.secs(0.3); A.g.extras.activities.start('act_ore_cart'); await M.secs(3.6);
      A.stick({ x: 0, y: 1 }); await M.secs(1.2);
      ride(M, moving(A, A.g.player.yaw),
        [0.3, 1.35, 3.4], [0, 1.0, 0], { off1: [0.3, 1.35, 3.4], secs: 4, fov: 60, yawK: 0.1 });
      A.hideClutter();
    }, async action(M, A) { A.stick({ x: 0, y: 1 }); } },
    // the maul's Quake Slam through a gang, the drifter three-quarter to the lens
    { name: 't30-maul', dur: 4.5, async setup(M, A) {
      // inside a Tin Hand camp down in the canyon
      const CX = 392, CZ = 186;
      save(A); A.god(); await A.put(M, CX, CZ, -Math.PI / 2); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee');
      const gy = A.ground(CX, CZ);
      for (const [k, x, z] of [['tin_cutthroat', 2.4, -0.6], ['tin_cutthroat', 3.0, -2.0], ['tin_bruiser', 4.6, -3.4]]) A.spawn(k, CX - x, CZ + z, { level: 16, aggro: true });
      face(A, CX - 3, CZ - 0.6);
      move(M, [CX - 4.6, gy + 2.2, CZ + 3.0], [CX - 5.0, gy + 2.4, CZ + 3.6], [CX - 1.4, gy + 0.9, CZ - 0.8], [CX - 1.7, gy + 0.9, CZ - 0.9], 4.8, 55);
      await M.secs(0.2); A.hideClutter();
    }, async action(M, A) { A.tap('attack'); await M.secs(0.55); A.tap('attack'); await M.secs(0.5); A.tap('skill1'); await M.secs(1.6); A.tap('skill2'); } },
    // Ash and Ember fanned at a gang walking in, the drifter front-on, the guns at the lens's side
    { name: 't30-guns', dur: 4, async setup(M, A) {
      save(A); A.god(); A.third(); await A.put(M, RX, RZ, -Math.PI / 2); arm(A, 'rev_ash_and_ember', 'ranged'); A.g.combat.setStance('gun');
      A.g.cam.yaw = -Math.PI / 2; A.g.cam.pitch = 0;
      const gy = A.ground(RX, RZ);
      for (const [k, x, z] of [['tin_gunhand', 8, -0.5], ['tin_cutthroat', 9, -2.2], ['tin_bruiser', 7.5, 1.4]]) A.spawn(k, RX - x, RZ + z, { level: 16, aggro: true });
      move(M, [RX - 5.0, gy + 1.55, RZ + 6.4], [RX - 5.0, gy + 1.6, RZ + 5.6], [RX - 3.2, gy + 1.2, RZ - 0.4], [RX - 3.4, gy + 1.2, RZ - 0.4], 4.4, 52);
      await M.secs(0.3); A.hideClutter();
    }, async action(M, A) { A.tap('attack'); await M.secs(0.4); A.tap('attack'); await M.secs(0.4); A.tap('skill1'); } },
    // a stick of dynamite into a gang: the lens off his shoulder, low, the blast throwing them
    { name: 't30-dyn', dur: 4, async setup(M, A) {
      // a stick of dynamite lobbed into a gang at the Lazy K barn
      save(A); A.god(); await A.put(M, RX, RZ, -Math.PI / 2); A.g.cam.yaw = -Math.PI / 2; A.g.cam.pitch = -0.1;
      const gy = A.ground(RX, RZ);
      for (const [k, x, z] of [['tin_cutthroat', 8, -1.4], ['tin_bruiser', 8.8, 0.4], ['tin_gunhand', 7.6, -2.8]]) A.spawn(k, RX - x, RZ + z, { level: 16, aggro: true });
      move(M, [RX - 5.0, gy + 1.4, RZ + 6.6], [RX - 5.4, gy + 1.6, RZ + 7.0], [RX - 3.6, gy + 1.2, RZ - 0.8], [RX - 4.0, gy + 1.3, RZ - 0.8], 4.4, 45);
      await M.secs(0.3); A.hideClutter();
    }, async action(M, A) { await M.secs(0.3); A.throwAt(RX - 6.8, A.ground(RX - 6.8, RZ - 1.0), RZ - 1.0, { fuse: 1.3 }); } },
    // the dust storm through Perdition, the ghost town on the bench: the drifter walking up its street at the lens
    { name: 't30-storm', dur: 4, async setup(M, A) {
      save(A); await A.put(M, 174, 279, Math.PI / 2, 123.5); A.weather('storm'); await M.secs(3);
      face(A, 200, 279.5); A.g.cam.yaw = A.g.player.yaw;
      A.stick({ x: 0, y: 0.5 }); await M.secs(0.3);
      const p = P(A);
      move(M, [p[0] + 13, p[1] + 2.2, p[2] + 1.4], [p[0] + 14.5, p[1] + 2.3, p[2] + 1.6], [p[0] + 1, p[1] + 1.3, p[2]], [p[0] + 5, p[1] + 1.4, p[2]], 4.4, 30);
      A.hideClutter();
    }, async action(M, A) { A.stick({ x: 0, y: 0.5 }); } },

    // ------------------------------------------------------------ the spectacle
    // Boiler Bess and her crew on the runaway train, the drifter on the roof, guns out, from the side
    { name: 't30-bess', dur: 4.5, async setup(M, A, T2, c) {
      A.story('mq08', 11, { take: true }); dress(A); A.marks(false); A._noHorse = true; A.god(); A.third();
      A.trainAt(42); await M.frames(3); await A.onRoof(M, 2, 2, 0);
      const t = A.g.train, v = t.vehicles[2]; A.g.cam.yaw = v.yaw; A.g.cam.pitch = -0.05; await M.secs(1.0);
      A.g.combat.setStance('gun');
      ride(M, () => ({ p: P(A), yaw: v.yaw }), [2.4, 2.5, 2.6], [0, 1.1, 0.4], { off1: [2.6, 2.6, 3.0], secs: 4.5, fov: 55, yawK: 0.05 });
      A.hideClutter();
    }, async action(M, A) { const v = A.g.train.vehicles[2]; for (let i = 0; i < 10; i++) { A.g.cam.yaw = v.yaw; A.tap('attack'); await M.secs(0.4); } } },
    // the Silver Queen bursting up beside the line as the train runs, the drifter's fire streaming into her from the roof
    { name: 't30-queen', dur: 4.5, async setup(M, A, T2, c) {
      A.story('mq13', 20, { take: true }); dress(A); A.marks(false); A._noHorse = true;
      const Q = A.g.rpg.quests; Q.advance('mq13'); Q.advance('mq13'); A.god(); A.third();
      A.trainAt(60); await M.frames(3); await A.onRoof(M, 3, 0, 0); await M.secs(1.6);
      A.g.combat.setStance('gun');
      c.q = () => A.g.queen.mob;
      move(M, [266, 30, 322], [263, 27, 314], [250, 26, 276], [249, 26, 288], 4.6, 55);
      A.hideClutter(); T.note('queen ' + (c.q() ? 'up' : 'none'));
    }, async action(M, A, T2, c) {
      for (let i = 0; i < 12; i++) { const q = c.q(), p = A.g.player.pos; if (q) A.g.cam.yaw = Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z); A.tap('attack'); await M.secs(0.6); }
    } },
    // the duel with Dandy Jim on main street: the drifter's face, square on, as the stand-off holds
    { name: 't30-duel-face', dur: 3, async setup(M, A, T2, c) {
      save(A); A.third(); A.emptyStreet(); await A.put(M, 228, 76, Math.PI); A.cameraFree();
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      const p = P(A), yaw = A.g.player.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
      move(M, [p[0] + fx * 3.4 + sx * 0.7, p[1] + 1.5, p[2] + fz * 3.4 + sz * 0.7], [p[0] + fx * 2.7 + sx * 0.55, p[1] + 1.5, p[2] + fz * 2.7 + sz * 0.55],
        [p[0], p[1] + 1.35, p[2]], [p[0], p[1] + 1.42, p[2]], 3.2, 30);
      A.hideClutter();
    } },
    // the draw: the two of them down the street in profile, the drifter's shot first, Dandy Jim going down
    { name: 't30-duel', dur: 5, async setup(M, A, T2, c) {
      save(A); A.third(); A.emptyStreet(); await A.put(M, 228, 76, Math.PI); A.cameraFree();
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      const p = P(A), j = d.run ? d.run.stand.pos : { x: 228, y: p[1], z: 60 };
      // down the street from behind Dandy Jim and off his shoulder: Jim whole in the near left, the drifter facing the lens beyond him
      const dx = p[0] - j.x, dz = p[2] - j.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl;
      move(M, [j.x - ux * 3.8 + uz * 1.5, j.y + 1.6, j.z - uz * 3.8 - ux * 1.5], [j.x - ux * 3.3 + uz * 1.35, j.y + 1.6, j.z - uz * 3.3 - ux * 1.35],
        [p[0] - ux * 1 + uz * 0.4, p[1] + 1.15, p[2] - uz * 1 - ux * 0.4], [p[0] - ux * 1 + uz * 0.4, p[1] + 1.2, p[2] - uz * 1 - ux * 0.4], 5.2, 14);
      c.bell = d.run ? d.run.bell : 2; await M.secs(Math.max(0, c.bell - 1.4));
      A.hideClutter();
    }, async action(M, A, T2, c) {
      const d = A.g.duels;
      for (let i = 0; i < 300 && !(d.run && d.run.phase === 'draw'); i++) await M.frames(1);
      await M.secs(0.12); A.tap('attack');
      for (let k = 0; k < 8 && d.run && d.run.phase === 'draw'; k++) { await M.secs(0.12); A.tap('attack'); }
    } },
  );
})();
