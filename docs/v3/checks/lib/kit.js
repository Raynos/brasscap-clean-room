// Put in the page by the live checks: measuring by what is drawn, and a plain
// fighter who uses only the game's inputs. (Checks may set a scene up; the
// playing in the logs never uses this file.)
(() => {
  const { game: g, input, THREE: T, bus } = __bc;
  const R = g.gfx.renderer, cam = g.gfx.camera;
  const tall = innerWidth < innerHeight;
  const W = tall ? 100 : 218, H = tall ? 218 : 136;
  const rt = new T.RenderTarget(W, H, { samples: 4 }) /* as the game draws: what is fading fades by coverage */;
  const c = new T.PerspectiveCamera();
  const v = new T.Vector3();
  const K = (window.__k = { rows: [], hits: [], seen: new WeakMap(), t: 0, log: [] });
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  K.at = (x, y, z, yaw = 0) => { g.player.teleport(x, y, z, yaw, true); g.cam.yaw = yaw; g.cam.pitch = -0.12; };
  K.ground = (x, z, from) => (g.physics.ensureTerrain({ x, y: from ?? g.terrain.heightAt(x, z), z }), from == null ? g.terrain.heightAt(x, z) : Math.max(-50, g.physics.groundY(x, from + 3, z, 14)));
  K.level = (n) => { g.state.save.level = n; };
  K.clear = () => { for (const m of [...g.mobs.list]) g.mobs.despawn(m); };

  // -------------------------------------------------------------- by the picture
  const grab = async (hide) => {
    const off = [];
    if (hide) hide.traverse((o) => { if (o.layers.isEnabled(0)) { off.push(o); o.layers.disable(0); } });
    const was = R.getRenderTarget();
    R.setRenderTarget(rt);
    R.render(g.gfx.scene, c);
    R.setRenderTarget(was);
    for (const o of off) o.layers.enable(0);
    return R.readRenderTargetPixelsAsync(rt, 0, 0, W, H);
  };
  const diff = (a, b) => { let n = 0; for (let i = 0; i < W * H * 4; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++; return n; };
  /** the pixels a body of height h and half-width r would fill at its distance */
  const size = (p, h, r) => {
    const z = v.set(p.x, p.y + h / 2, p.z).project(c).z;
    const d = c.position.distanceTo(v.set(p.x, p.y + h / 2, p.z));
    const m = H / 2 / Math.tan((c.fov * Math.PI) / 360) / d;
    return z > 1 ? 0 : h * m * r * 2 * m * 0.45;
  };
  const foeOf = (near = 9) => {
    let foe = null, best = 1e9;
    for (const m of g.mobs.list) {
      if (m.dead || !m.aggro || m.burrowed) continue;
      const d = Math.hypot(m.wpos.x - g.player.pos.x, m.wpos.z - g.player.pos.z);
      if (d < near && d * (m.busy ? 0.7 : 1) < best) { best = d * (m.busy ? 0.7 : 1); foe = m; }
    }

    return foe;
  };
  K.eng = { m: null, t: -9 };
  /** how much of him and of the foe the picture shows, against what their size would give */
  K.look = async (near) => {
    const foe = foeOf(near);
    if (!foe) return null;
    c.copy(cam); c.updateMatrixWorld(true);
    const pl = g.player;
    const a = await grab(null), b = await grab(pl.human.root), d = await grab(foe.body.root);
    const he = diff(a, b) / Math.max(4, size(pl.pos, 1.8, 0.28));
    const it = diff(a, d) / Math.max(4, size(foe.wpos, Math.max(0.8, foe.height), Math.max(0.28, foe.radius * 0.8)));
    // (a foe who was somebody else's a moment ago, the last one dead at his feet, is not yet one the
    // picture owes him: a second to turn to the next)
    if (foe !== K.eng.m) K.eng = { m: foe, t: g.time };
    const row = { fresh: g.time - K.eng.t < 1, t: +g.time.toFixed(2), he: +he.toFixed(2), it: +it.toFixed(2), d: +Math.hypot(foe.wpos.x - pl.pos.x, foe.wpos.z - pl.pos.z).toFixed(1), id: foe.def.id };
    K.rows.push(row);
    return row;
  };
  /** the share of the picture filled by anything drawn within a metre of the lens (the drifter and what he holds left out) */
  K.near = async (reach = 1) => {
    c.copy(cam); c.near = 0.05; c.far = reach; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    const s = g.gfx.scene, bn = s.backgroundNode, bg = s.background, fg = s.fogNode;
    const col = new T.Color(), al = R.getClearAlpha();
    R.getClearColor(col);
    // (the far land places itself on the glass and pays no heed to this lens's reach)
    const far = s.children.filter((o) => o.name === 'farland' && o.visible);
    for (const o of far) o.visible = false;
    s.backgroundNode = null; s.background = null;
    R.setClearColor(0xff00ff, 1);
    const a = await grab(g.player.human.root).finally(() => { for (const o of far) o.visible = true; s.backgroundNode = bn; s.background = bg; s.fogNode = fg; R.setClearColor(col, al); });
    let n = 0;
    for (let i = 0; i < W * H * 4; i += 4) if (!(a[i] > 200 && a[i + 1] < 60 && a[i + 2] > 200)) n++;
    return +(n / (W * H)).toFixed(3);
  };

  // -------------------------------------------------------------- blows, and could they be seen coming
  const inView = (m) => { v.set(m.wpos.x, m.wpos.y + m.height * 0.6, m.wpos.z); const clear = g.physics.lineOfSight(cam.position.clone(), v.clone()); v.project(cam); return clear && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; };
  const hurt = g.mobs.hurtPlayer.bind(g.mobs);
  let by = null;
  g.mobs.hurtPlayer = (m, k, o) => { by = m; const r = hurt(m, k, o); by = null; if (r) { const w = (K.seen.get(m) ?? []).filter((e) => g.time - e.t < 1.5); const sum = (q) => +w.filter((e) => e[q]).reduce((a, e) => a + e.dt, 0).toFixed(2); K.hits.push({ t: +g.time.toFixed(1), id: m.def.id, inPicture: sum('see'), warned: Math.max(sum('any'), +(o?.stood ?? 0).toFixed(2)), kind: o?.stood === undefined ? o?.kind : 'fire', mult: k, me: [+g.player.pos.x.toFixed(1), +g.player.pos.z.toFixed(1)] }); } return r; };
  K.watch = (dt) => {
    const marked = new Set(g.mobs.incoming.map((i) => i.uid));
    for (const m of g.mobs.list) {
      if (m.dead || !m.aggro) continue;
      const see = !m.burrowed && inView(m);
      // (one under the ground warns by the ring it draws under his feet, and he is always in the picture)
      const ring = m.burrowed && !!g.mobs.underBlow;
      let l = K.seen.get(m);
      if (!l) K.seen.set(m, (l = []));
      l.push({ t: g.time, dt, see, any: see || ring || marked.has(m.uid) || m.invulnerable });
      if (l.length > 240) l.splice(0, 120);
    }
  };

  // -------------------------------------------------------------- a plain fighter
  /**
   * One frame of a fight. how.blade: closes and cuts, else shoots; how.thumb:
   * turns the view to the foe as a hand would; how.roll: the share of blows he
   * rolls from (0..1); how.keep: health put back to full each frame.
   */
  const B = { was: 0, side: 1, rolled: new Set(), swings: 0, shots: 0, rolls: 0 };
  K.B = B;
  let rnd = 7;
  const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  K.fight = (how = {}) => {
    const p = g.player.pos;
    if (how.keep) g.state.save.hp = g.state.maxHp;
    if (g.state.dead) { input.inject.move(0, 0); return null; }
    let foe = null, best = 1e9;
    for (const m of g.mobs.list) {
      if (m.dead || m.burrowed || m.invulnerable) continue;
      if (!m.aggro && m.def.id !== how.boss) continue;
      const d = m.wpos.distanceTo(p) + (m.def.id === how.boss ? (how.first ? -100 : 3) : 0);
      if (d < best && d < (how.far ?? 45)) { best = d; foe = m; }
    }
    // (how.gong: something that is shot at and is nobody, the Queen's grips on the coach, comes before anybody)
    const { gong } = how;
    if (gong) foe = { uid: 'gong', wpos: gong.pos, radius: gong.radius ?? 1, center: (v) => v.copy(gong.pos) };
    const push = (wx, wz, k = 1) => { const y = g.cam.yaw, n = Math.hypot(wx, wz) || 1; input.inject.move((-(wx * Math.cos(y) - wz * Math.sin(y)) / n) * k, ((wx * Math.sin(y) + wz * Math.cos(y)) / n) * k); };
    if (g.state.hp < g.state.maxHp * 0.5) input.inject.tap('heal');
    // a ring under his feet: out of it
    if (g.mobs.underBlow && how.roll) { const a = g.cam.yaw + 1.57 * B.side; push(Math.sin(a), Math.cos(a)); if (g.time - (B.rt ?? -9) > 0.7) { B.rt = g.time; input.inject.tap('dodge'); B.rolls++; } return foe; }
    // a place to run to, with nothing in his hand
    if (how.run) { push(how.run.x - p.x, how.run.z - p.z); return foe; }
    if (!foe) { input.inject.move(0, 0); return null; }
    const dx = foe.wpos.x - p.x, dz = foe.wpos.z - p.z, d = Math.hypot(dx, dz);
    if (how.roll) for (const x of g.mobs.list) {
      if (x.dead || !x.aggro) continue;
      const t = x.landsIn();
      if (!(t > 0.05 && t < 0.3)) continue;
      const key = x.uid + ':' + Math.round((g.time + t) * 2);
      if (B.rolled.has(key)) break;
      B.rolled.add(key);
      if (rand() > how.roll) break;
      B.side = -B.side;
      push(dz * B.side, -dx * B.side);
      input.inject.tap('dodge');
      B.rolls++;
      return foe;
    }
    if (how.thumb || !how.blade) {
      let m = how.aim?.clone() ?? foe.center(new T.Vector3());
      const e = cam.position;
      if (how.person) { // (a person's hands, as tools/bots/fight.js has them: at where he was 0.4 s ago, and two shots in five go wide)
        if (B.whom !== foe.uid) { B.whom = foe.uid; B.seen = []; }
        // (on the train he follows them on the train: the place in the world is 5 m behind by then, and one shot in 1,351 landed)
        const car = g.train?.riding;
        if (B.car !== car) { B.car = car; B.seen = []; }
        B.seen.push([g.time, car ? g.train.toLocal(car, m, new T.Vector3()) : m]);
        while (B.seen.length > 1 && B.seen[1][0] <= g.time - 0.4) B.seen.shift();
        m = car ? g.train.toWorld(car, B.seen[0][1], new T.Vector3()) : B.seen[0][1];
      }
      const wide = how.person ? (B.wide ?? 0) * Math.atan2((foe.radius ?? 0.5) * 1.5 + 0.5, Math.max(3, d)) : 0;
      const yaw = Math.atan2(m.x - e.x, m.z - e.z) + wide, pitch = Math.atan2(m.y - e.y, Math.hypot(m.x - e.x, m.z - e.z));
      const lim = 0.12;
      input.inject.look(-Math.max(-lim, Math.min(lim, wrap(yaw - g.cam.yaw))), Math.max(-lim, Math.min(lim, pitch - g.cam.pitch)));
      B.off = Math.abs(wrap(yaw - g.cam.yaw));
    }
    if (how.blade) {
      if (g.combat.stance === 'gun') input.inject.tap('melee');
      if (d > 1.7) push(dx, dz); else input.inject.move(0, 0);
      if (d < 2.4 && g.time - B.was > 0.45) { B.was = g.time; B.swings++; input.inject.tap('attack'); }
    } else {
      if (g.combat.stance !== 'gun') input.inject.tap('ranged');
      const k = d > (how.stand ?? 20) ? 1 : d < 6 ? -1 : 0;
      if (rand() < 0.008) B.side = -B.side;
      if (how.stay) input.inject.move(0, 0); else push(dz * B.side * 0.6 + dx * k, -dx * B.side * 0.6 + dz * k, 0.8);
      // no shooting at a name seen through a wall: he goes round for a clear line
      const e = cam.position, open = !how.sight || g.physics.lineOfSight(new T.Vector3(e.x, e.y, e.z), foe.center(new T.Vector3()));
      if (!open) push(dz * B.side + dx, -dx * B.side + dz);
      if (open && B.off < 0.1 && g.time - B.was > 0.12) { B.was = g.time; B.shots++; input.inject.tap('attack'); B.wide = rand() < 0.4 ? (rand() < 0.5 ? -1 : 1) : 0; }
    }
    return foe;
  };
  K.run = (secs, f) => __jc.step(Math.round(secs * 60), { draw: 4, each: () => { K.watch(1 / 60); f?.(); } });
  for (const e of ['toast', 'banner']) bus.on(e, (m) => K.log.push(`${g.time.toFixed(1)} ${m.text ?? m.title}`));
  bus.on('player:died', (m) => { K.deaths = (K.deaths ?? 0) + 1; K.log.push(`${g.time.toFixed(1)} DIED ${m?.source ?? ''}`); });
  return 'kit';
})();
