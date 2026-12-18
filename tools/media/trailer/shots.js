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
  // the combat range: open flat ground on the Lazy K, the drifter facing west, into the low sun
  const RX = 425, RZ = 300;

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
    // the Mother Lode: the silver cavern inside the rock, the drifter running out of it at the lens, a key light on his face
    { name: 't30-lode', dur: 4, async setup(M, A) {
      save(A); A.key(); await A.put(M, 393, 428, Math.PI, 7.7); const yaw = face(A, 396, 410);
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
    // the Lazy K: the drifter spins the lariat and ropes a bandit off his feet, the lens pushing in on the pair
    { name: 't30-lariat', dur: 4, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.key(); await A.put(M, 440, 240, Math.PI / 2);
      const gy = A.ground(443, 240);
      c.m = A.spawn('tin_cutthroat', 447, 240.4, { level: 16, aggro: true });
      face(A, 447, 240.4);
      two(M, [440, gy, 240], [447, gy, 240.4], { side: -1, d0: 6.2, d1: 4.6, s0: 0.2, s1: 0.8, lean: -0.8, h: 1.6, h1: 1.5, ah: 1.1, fov: 46, secs: 4.4 });
      await M.secs(0.2); A.hideClutter();
    }, async action(M, A) { await M.secs(0.2); A.tap('lariat'); } },
    // Pruitt's fence: over the drifter's shoulder as he fans Ash and Ember down the rail, the bottles bursting
    { name: 't30-bottles', dur: 5, async setup(M, A, T2, c) {
      save(A); A.god(); A.third(); A.calm(); await A.put(M, 150, 78, 0); arm(A, 'rev_ash_and_ember', 'ranged');
      A.g.extras.activities.start('act_bottles'); await M.secs(3.6);
      await A.put(M, 150, 84, 0); A.calm();
      A.g.combat.setStance('gun'); await M.secs(0.5);
      const gy = A.ground(150, 84), p = P(A);
      c.aim = (x, z) => { const y = A.ground(x, z) + 1.12, dx = x - p[0], dz = z - p[2]; A.g.cam.yaw = Math.atan2(dx, dz); A.g.cam.pitch = Math.atan2(y - (p[1] + 1.55), Math.hypot(dx, dz)); };
      c.aim(152, 90);
      move(M, [148.9, gy + 1.8, 81.9], [149.2, gy + 1.72, 82.8], [150.9, gy + 1.15, 90], [150.9, gy + 1.15, 90], 4.4, 40);
      A.hideClutter();
    }, async action(M, A, T2, c) {
      for (const x of [152, 150.5, 153.5, 149, 155, 147.5, 146, 144.5]) { c.aim(x, 90); await M.frames(2); A.tap('attack'); await M.secs(0.4 - 2 / 60); }
    } },
    // the maul's Quake Slam through a gang, the drifter three-quarter to the lens
    { name: 't30-maul', dur: 4.5, async setup(M, A) {
      // inside a Tin Hand camp down in the canyon
      const CX = 392, CZ = 186;
      save(A); A.god(); A.key(); await A.put(M, CX, CZ, -Math.PI / 2); arm(A, 'maul_trestle', 'melee'); A.g.combat.setStance('melee');
      const gy = A.ground(CX, CZ);
      for (const [k, x, z] of [['tin_cutthroat', 2.2, -0.4], ['tin_cutthroat', 2.6, -1.6]]) A.spawn(k, CX - x, CZ + z, { level: 16, aggro: true });
      face(A, CX - 3, CZ - 0.6);
      two(M, [CX, gy, CZ], [CX - 2.4, gy, CZ - 1.0], { side: -1, d0: 4.2, d1: 3.2, s0: 0.6, s1: 1.2, h: 2.0, h1: 1.8, ah: 1.0, fov: 54, secs: 4.8 });
      await M.secs(0.2); A.hideClutter();
    }, async action(M, A) { A.tap('attack'); await M.secs(0.55); A.tap('attack'); await M.secs(0.5); A.tap('skill1'); await M.secs(1.6); A.tap('skill2'); } },
    // Boot Hill: a gang comes at the drifter through the graves and he lobs a stick into them, the lens pushing in on the throw
    { name: 't30-dyn', dur: 4, async setup(M, A) {
      save(A); A.god(); A.key(); await A.put(M, 160, 226, -Math.PI / 2); A.g.cam.pitch = -0.1;
      const gy = A.ground(160, 226);
      for (const [k, x, z] of [['tin_cutthroat', 7.4, -0.8], ['tin_bruiser', 8.2, 0.6], ['tin_gunhand', 7.0, 1.6]]) A.spawn(k, 160 - x, 226 + z, { level: 16, aggro: true });
      face(A, 153, 226.3);
      two(M, [160, gy, 226], [154, gy, 226.3], { side: 1, d0: 5.6, d1: 4.0, s0: 0.6, s1: 1.0, lean: 0.2, h: 1.7, h1: 1.5, ah: 1.0, fov: 56, secs: 4.4 });
      await M.secs(0.3); A.hideClutter();
    }, async action(M, A) { await M.secs(0.3); A.throwAt(154.2, A.ground(154.2, 226.3), 226.3, { fuse: 1.3 }); } },
    // Boiler Bess and her crew on the runaway train, the drifter on the roof, guns out, from the side
    { name: 't30-bess', dur: 4.5, async setup(M, A, T2, c) {
      A.story('mq08', 11, { take: true }); dress(A); A.marks(false); A._noHorse = true; A.god(); A.third(); A.key();
      A.trainAt(95); await M.frames(3); await A.onRoof(M, 2, 2, 0);
      const t = A.g.train, v = t.vehicles[2]; A.g.cam.yaw = v.yaw; A.g.cam.pitch = -0.05; await M.secs(1.0);
      A.g.combat.setStance('gun');
      ride(M, () => ({ p: P(A), yaw: v.yaw }), [-2.6, 2.3, 3.4], [0, 1.1, 0.6], { off1: [-2.4, 2.1, 2.6], secs: 4.5, fov: 55, yawK: 0.05 });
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
    // the Queen fought from the train: the lens rides the roof at the drifter's side, his rifle on her, the Queen towering beyond
    { name: 't30-queen-fight', dur: 4.5, async setup(M, A, T2, c) {
      A.story('mq13', 20, { take: true }); dress(A); A.marks(false); A._noHorse = true;
      const Q = A.g.rpg.quests; Q.advance('mq13'); Q.advance('mq13'); A.god(); A.third(); A.key();
      A.trainAt(60); await M.frames(3); await A.onRoof(M, 3, 0, 0); await M.secs(1.6);
      A.g.combat.setStance('gun');
      c.q = () => A.g.queen.mob;
      let at = -1, u = null, cache = null, f0 = null;
      const step = (fr) => {
        if (fr === at) return cache;
        at = fr; if (f0 === null) f0 = fr; const e = ease(Math.min(1, (fr - f0) / 270));
        const q = c.q(), p = P(A), w = q ? [q.wpos.x - p[0], q.wpos.z - p[2]] : [1, 0], l = Math.hypot(w[0], w[1]) || 1, v = [w[0] / l, w[1] / l];
        u = u ? [u[0] + (v[0] - u[0]) * 0.05, u[1] + (v[1] - u[1]) * 0.05] : v;
        const ul = Math.hypot(u[0], u[1]), ux = u[0] / ul, uz = u[1] / ul, nx = -uz, nz = ux, s = lerp(3.4, 2.8, e);
        cache = { pos: [p[0] + nx * s - ux * 0.9, p[1] + 2.3, p[2] + nz * s - uz * 0.9], at: [p[0] + ux * 2.2, p[1] + 2.5, p[2] + uz * 2.2] };
        return cache;
      };
      M.cam({ pos: (fr) => step(fr).pos, at: (fr) => step(fr).at, fov: 64 });
      A.hideClutter(); T.note('queen ' + (c.q() ? 'up' : 'none'));
    }, async action(M, A, T2, c) {
      for (let i = 0; i < 12; i++) { const q = c.q(), p = A.g.player.pos; if (q) A.g.cam.yaw = Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z); A.tap('attack'); await M.secs(0.6); }
    } },
    // the draw: the drifter's face and his hand, the lens pushing in as he draws and fires
    { name: 't30-duel-draw', dur: 5, async setup(M, A, T2, c) {
      save(A); A.third(); A.key(); A.emptyStreet(); await A.put(M, 228, 76, Math.PI); A.cameraFree();
      const d = A.g.duels; d.start('act_duel_dandy_jim'); A.hideClutter();
      for (let i = 0; i < 900 && !(d.run && d.run.phase === 'steady'); i++) await M.frames(1);
      const p = P(A), j = d.run ? d.run.stand.pos : { x: 228, y: p[1], z: 60 };
      // down the street from behind Dandy Jim and off his shoulder: Jim whole in the near left, the drifter facing the lens beyond him
      const dx = p[0] - j.x, dz = p[2] - j.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl;
      move(M, [p[0] - ux * 3.4 + uz * 0.9, p[1] + 1.5, p[2] - uz * 3.4 - ux * 0.9], [p[0] - ux * 2.6 + uz * 0.7, p[1] + 1.45, p[2] - uz * 2.6 - ux * 0.7], [p[0], p[1] + 1.2, p[2]], [p[0], p[1] + 1.25, p[2]], 5.2, 34);
      c.bell = d.run ? d.run.bell : 2; await M.secs(Math.max(0, c.bell - 1.4));
      A.hideClutter();
    }, async action(M, A, T2, c) {
      const d = A.g.duels;
      for (let i = 0; i < 300 && !(d.run && d.run.phase === 'draw'); i++) await M.frames(1);
      await M.secs(0.12); A.tap('attack');
      for (let k = 0; k < 8 && d.run && d.run.phase === 'draw'; k++) { await M.secs(0.12); A.tap('attack'); }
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
      for (let i = 0; i < 300 && !(d.run && d.run.phase === 'draw'); i++) await M.frames(1);
      await M.secs(0.12); A.tap('attack');
      for (let k = 0; k < 8 && d.run && d.run.phase === 'draw'; k++) { await M.secs(0.12); A.tap('attack'); }
    } },
  );
})();
