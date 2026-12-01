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
