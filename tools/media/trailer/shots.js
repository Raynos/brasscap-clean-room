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
  /** the Silver Queen in tarnished silver: her plates are near white in the game's own light, which a wide lens burns to blank */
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
  /**
   * The Queen's hide for a close lens: each big flat facet cut into small ones, pushed in and out by a steady noise and
   * marked with dark seams and bright flecks, so she reads as a thing of silver ore. The recording's page only.
   */
  const ore = (mesh, cut = 3) => {
    const g0 = mesh.geometry; if (g0._ore) return; const G = g0.index ? g0.toNonIndexed() : g0, at = G.attributes, n = at.position.count, N = 2 ** cut;
    const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
    const noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = ease(x - X), v = ease(y - Y), w = ease(z - Z); let r = 0; for (let i = 0; i < 8; i++) { const a = i & 1, b = (i >> 1) & 1, c = i >> 2; r += hash(X + a, Y + b, Z + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); } return r; };
    const T3 = g0.constructor, out = { position: [], color: [], skinIndex: [], skinWeight: [] }, cs = at.color.itemSize;
    for (let t = 0; t < n; t += 3) {
      const bones = [], w = [0, 1, 2].map((c) => { const m = {}; for (let k = 0; k < 4; k++) { const wt = at.skinWeight.getComponent(t + c, k), b = at.skinIndex.getComponent(t + c, k); if (wt > 0) { m[b] = (m[b] || 0) + wt; if (!bones.includes(b)) bones.push(b); } } return m; });
      while (bones.length < 4) bones.push(0);
      const P3 = [0, 1, 2].map((c) => [0, 1, 2].map((k) => at.position.getComponent(t + c, k))), C3 = [0, 1, 2].map((c) => Array.from({ length: cs }, (_, k) => at.color.getComponent(t + c, k)));
      const glow = Math.max(...C3[0].slice(0, 3)) > 1.2;
      const vert = (i, j) => { const b = i / N, c = j / N, a = 1 - b - c, mix = (Q, k) => Q[0][k] * a + Q[1][k] * b + Q[2][k] * c; const p = [0, 1, 2].map((k) => mix(P3, k)); const d = glow ? 0 : (noise(p[0] * 16, p[1] * 16, p[2] * 16) - 0.5) * 0.045 + (noise(p[0] * 40 + 9, p[1] * 40, p[2] * 40) - 0.5) * 0.016; const r = Math.hypot(p[0], p[2]) || 1; return { p: [p[0] + p[0] / r * d, p[1], p[2] + p[2] / r * d], c: Array.from({ length: cs }, (_, k) => mix(C3, k)), w: bones.map((q, k) => (bones.indexOf(q) === k ? (w[0][q] || 0) * a + (w[1][q] || 0) * b + (w[2][q] || 0) * c : 0)), q: p }; };
      const tri = (va, vb, vc) => {
        const m = va.q.map((v, k) => (v + vb.q[k] + vc.q[k]) / 3), seam = Math.abs(noise(m[0] * 9 + 3, m[1] * 9, m[2] * 9) - 0.5), fl = hash(m[0] * 3.1, m[1] * 2.7, m[2] * 3.3), s = glow ? 1 : (seam < 0.015 ? 0.72 : 0.92 + noise(m[0] * 14, m[1] * 14, m[2] * 14) * 0.16) * (fl > 0.98 ? 1.35 : 1);
        for (const v of [va, vb, vc]) { out.position.push(...v.p); v.c.forEach((q, k) => out.color.push(k < 3 ? q * s : q)); out.skinIndex.push(...bones); out.skinWeight.push(...v.w); }
      };
      for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { tri(vert(i, j), vert(i + 1, j), vert(i, j + 1)); if (i + j < N - 1) tri(vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)); }
    }
    const g = new T3(), mk = (arr, size, Ty) => { const q = at.position.clone(); q.array = new Ty(arr); q.itemSize = size; q.count = arr.length / size; q.normalized = false; return q; };
    g.setAttribute('position', mk(out.position, 3, Float32Array)); g.setAttribute('color', mk(out.color, cs, Float32Array)); g.setAttribute('skinIndex', mk(out.skinIndex, 4, Uint32Array)); g.setAttribute('skinWeight', mk(out.skinWeight, 4, Float32Array));
    for (const k of Object.keys(at)) if (!g.attributes[k]) T.note('ore: no ' + k);
    g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox; g._ore = true; mesh.geometry = g;
  };
  const silver = (A) => A.after(() => { const q = A.g.queen.mob, u = q && q.body.c.material.uniforms; if (u) { q.body.root.traverse((o) => { if (o.isSkinnedMesh) ore(o); }); u.uTint.value.setRGB(0.21, 0.27, 0.42); u.uGloss.value = 0.25; } });
  /** foe m thrown by a blast or a bullet from (x, z): off his feet in an arc `far` metres out and `up` high, over `secs` */
  const toss = (A, m, x, z, far, up, secs = 0.7, fall = 0) => {
    const r = m.body.root, w = m.wpos, dx = w.x - x, dz = w.z - z, l = Math.hypot(dx, dz) || 1, n = secs * 60; let f = 0;
    A.after(() => { f++; const k = Math.min(1, f / n), e = k * (2 - k); r.position.x += dx / l * far * e; r.position.z += dz / l * far * e; r.position.y += up * 4 * k * (1 - k) - fall * k * k; r.updateMatrixWorld(true); });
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
    // Mission Butte, the bell tower on its top, against the low sun: a crane up
    { name: 't30-butte', dur: 3.5, async setup(M, A) {
      save(A); await A.put(M, 236, 110, Math.PI, 250.4);
      move(M, [204, 260, 209], [190, 280, 215], [92, 312, 236], [92, 322, 236], 3.6, 52);
      await M.secs(0.3); A.hideClutter();
    } },
    // the Mother Lode: the silver cavern inside the rock, the drifter running out of it at the lens, a key light on his face
    { name: 't30-lode', dur: 4, async setup(M, A) {
      save(A); A.key(true, 1.5); await A.put(M, 393, 428, Math.PI, 7.7); const yaw = face(A, 396, 410);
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
      move(M, [183.5, gy + 1.7, 282.3], [182.9, gy + 1.5, 281.9], [178, gy + 0.7, 282.6], [178, gy + 0.7, 282.6], 2.6, 54);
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
    // the Silver Queen bursting up beside the line as the train runs, the drifter's fire streaming into her from the roof
    { name: 't30-queen', dur: 4.5, async setup(M, A, T2, c) {
      A.story('mq13', 20, { take: true }); dress(A); A.marks(false); A._noHorse = true;
      const Q = A.g.rpg.quests; Q.advance('mq13'); Q.advance('mq13'); A.god(); A.third();
      A.trainAt(60); await M.frames(3); await A.onRoof(M, 3, 0, 0); await M.secs(1.6);
      A.g.combat.setStance('gun');
      c.q = () => A.g.queen.mob; silver(A);
      move(M, [266, 30, 322], [263, 27, 314], [250, 26, 276], [249, 26, 288], 4.6, 55);
      A.hideClutter(); T.note('queen ' + (c.q() ? 'up' : 'none'));
    }, async action(M, A, T2, c) {
      for (let i = 0; i < 12; i++) { const q = c.q(), p = A.g.player.pos; if (q) A.g.cam.yaw = Math.atan2(q.wpos.x - p.x, q.wpos.z - p.z); A.tap('attack'); await M.secs(0.6); }
    } },
    // the Queen fought from the train, in profile: the drifter on the roof at the left, her neck arched over him from the right, spines lit;
    // two bullets spark off her, then she comes down at him with her mouth open
    { name: 't30-queen-fight', dur: 4, async setup(M, A, T2, c) {
      A.story('mq13', 20, { take: true }); dress(A); A.marks(false); A._noHorse = true;
      const Q = A.g.rpg.quests; Q.advance('mq13'); Q.advance('mq13'); A.god(); A.third(); A.key();
      A.trainAt(44); await M.frames(3); await A.onRoof(M, 2, 0, 0); await M.secs(1.5);
      A.g.combat.setStance('gun');
      const q = A.g.queen.mob, C = q.body.c, root = q.body.root, g = A.g; c.q = q; c.C = C; silver(A); q.attack = () => false;
      const bone = (i, out) => out.setFromMatrixPosition(C.rig.bones[i].matrixWorld), n = C.rig.rot.length / 3;
      // nearer and smaller than she hunts, so one lens holds her whole: 4.6 of her 8, 13.5 m out; her neck posed by hand
      c.t = 0; c.lunge = Infinity; c.kick = 0; c.hit = new A.THREE.Vector3();
      A.after(() => {
        const p = g.player.pos, w = q.wpos, dx = p.x - w.x, dz = p.z - w.z, l = Math.hypot(dx, dz), D = 13.5;
        root.position.set(dx / l * (l - D), p.y - 7.8 - w.y, dz / l * (l - D)); root.scale.setScalar(4.6); C.material.uniforms.uRim.value = 1; C.sunk = 0; C.sunkNow = 0; C.rig.off[4] = 0; c.t++; c.kick *= 0.86;
        const u = Math.min(1, Math.max(0, (c.t - c.lunge) / 80)), back = ease(Math.min(1, u / 0.4)), down = ease(Math.min(1, Math.max(0, (u - 0.4) / 0.6)));
        const b = 0.06 - 0.01 * back + 0.03 * down - c.kick * 0.03, t = 0.26 - 0.05 * back + 0.12 * down - c.kick * 0.05, R = C.rig.rot;
        for (let i = 1; i < n; i++) { const k = i / (n - 1); R[i * 3] = b * (1 - k) + t * k + Math.sin(c.t * 0.05 + i * 0.7) * 0.012; R[i * 3 + 2] = Math.sin(c.t * 0.04 + i * 0.5) * 0.02; }
        C.rig.apply(); root.updateMatrixWorld(true);
        bone(n - 1, c.hit); const yaw = Math.atan2(c.hit.x - p.x, c.hit.z - p.z); const sy0 = Math.sin(yaw), cy0 = Math.cos(yaw); c.hit.x += -sy0 * 0.5 - cy0 * 0.95; c.hit.z += -cy0 * 0.5 + sy0 * 0.95; c.hit.y -= 0.2;
        g.cam.yaw = yaw; g.cam.pitch = Math.min(0.6, Math.atan2(c.hit.y - p.y - 1.55, Math.hypot(c.hit.x - p.x, c.hit.z - p.z))); A._tracerTo = c.hit;
      });
      let at = -1, cache = null, f0 = null, sy = null;
      const step = (fr) => {
        if (fr === at) return cache; at = fr; if (f0 === null) f0 = fr;
        const p = g.player.pos, w = q.wpos, y = Math.atan2(w.x - p.x, w.z - p.z); sy = sy === null ? y : sy + (y - sy) * 0.1;
        const e = ease(Math.min(1, (fr - f0) / 200)), u = [Math.sin(sy), Math.cos(sy)], f = lerp(2.4, 2.6, e), d = lerp(-5.0, -4.1, e);
        cache = { pos: [p.x + u[0] * f + u[1] * d, p.y + 1.2, p.z + u[1] * f - u[0] * d], at: [p.x + u[0] * 2.6, p.y + lerp(3.2, 2.5, e), p.z + u[1] * 2.6] };
        return cache;
      };
      M.cam({ pos: (fr) => step(fr).pos, at: (fr) => step(fr).at, fov: 62 });
      await M.secs(0.5); A.hideClutter();
    }, async action(M, A, T2, c) {
      const V = A.g.vfx;
      const tip = new A.THREE.Vector3(), dir = new A.THREE.Vector3();
      const struck = () => { c.kick = 1; if (A.gunTip(tip)) A.flash(tip, dir.copy(c.hit).sub(tip).normalize(), 0.5); V.star(c.hit, { n: 7, r: 1.3, w: 0.09, life: 0.12, hole: 0.15, core: 0.3, tip: 0, add: true, c0: [5, 6, 9], c1: [3, 4, 7] }); V.burst(c.hit, { n: 40, speed: [3, 12], life: [0.3, 0.8], size: [0.06, 0.16], color: [5, 6, 9], add: true, gravity: 11 }); };
      await M.secs(0.4);
      for (let i = 0; i < 3; i++) { A.tap('attack'); await M.frames(2); struck(); T.note('shot'); if (i === 1) c.lunge = c.t; await M.frames(22); }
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
})();
