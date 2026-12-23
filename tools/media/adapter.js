// The media adapter for Brasscap Mesa: the one file in tools/media that knows
// this game. shoot.mjs and trailer/shoot.mjs read its plain fields in node;
// the page gets it after runner.js.
//
// Conventions for shots.js and clips.js:
//   - Coordinates are game metres (docs/DESIGN.md, src/world/layout.ts): x
//     east, z south, y up, the zone cube [0, 500] on every axis. Mesa tops
//     are at y about 250, the bench about 123, the canyon floor about 18 and
//     the mines inside the rock between. A.ground(x, z) is the top surface;
//     inside a mine, pass the floor's y to A.place() and it settles there.
//   - Yaw: a body or a camera facing (dx, dz) has yaw atan2(dx, dz); yaw 0
//     faces south (+z). The drifter and the camera rig share it
//     (src/game/camera.ts, src/game/player.ts).
//   - M.cam(hold) takes one of two shapes:
//       { yaw, pitch, boom, fov }          the game's own third-person boom
//                                          (or first person when a gun is
//                                          out), held at that heading and
//                                          pitch (radians, up positive);
//                                          boom is metres (the game's 4.3);
//                                          fov (vertical degrees) replaces
//                                          the rig's own for the layout; dyaw
//                                          (radians) turns a held yaw, for
//                                          a shot's per-view `lens`
//       { pos: [x,y,z], at: [x,y,z], fov } a fixed lens through the rig's own
//                                          scripted shot (cam.cine, the one
//                                          duels, vistas and talk use); pos
//                                          and at may be functions of the
//                                          frame for moves
//     A still is shot in three views, so either shape may carry per-view
//     overrides under p, l and d (and a shot `lens: { l, d }`); camera()
//     gets the hold already resolved for the view (runner.js, M.lens).
//   - The query is empty: no URL flag at all. The game's own test flags
//     (?lvl, ?gear, ?peace, ?unlock, ?train, ?horse, ?queen) change play, so
//     the level, the kit and the story are staged from the page instead,
//     through the game's own save and quest log (A.kit, A.story).
//   - Time: the game takes its frame time from the rAF timestamp
//     (src/game/game.ts), so init.js's fixed 60 Hz clock steps it exactly.
//     performance.now() and Date.now() follow that clock too (duels and the
//     burrowing wyrms read them), and every game timer of 100 ms or more
//     (toasts, the slam skills' impact, the travel fade, the respawn camera)
//     is moved onto it. Shorter timers (the kit's own waits) stay real.
//   - The phone tier everywhere: init.js makes the page a touch phone, which
//     is what picks the game's phone quality (src/base/gfx.ts). For the
//     desktop view the HUD layout and the input device are switched live.
window.MEDIA_ADAPTER = {
  // ======================================================== node side (data)

  query(item, view) { return ''; },

  views: { p: [402, 874, 2], l: [874, 402, 2], d: [1440, 900, 1] },

  init: { touch: true, virtualNow: true },

  // staging frames pumped back to back (the kit README, "Faster takes"):
  // checked 2026-12-05 on 34 stills from every section, three views, against
  // two plain runs and the library: mean pixel difference max 36.3 (plain
  // against plain 37.2, features/stampede and raid, which move run to run);
  // staging 5.6 s to 1.8 s a take. Where fast takes differ from plain ones
  // (hud/train, hud/storm-card, features/horse-race) they match the library:
  // a browser capped at 30 fps runs the HUD's CSS fades on the wall clock.
  fastPump: true,

  inject: [],

  // ====================================================== page side (verbs)

  get g() { return window.__bc && window.__bc.game; },
  get I() { return window.__bc && window.__bc.input; },
  get bus() { return window.__bc && window.__bc.bus; },
  get THREE() { return window.__bc && window.__bc.THREE; },

  // fixed sunset (src/render/atmosphere.ts): no clock, so hour is not used
  defaults: { weather: 'clear' },

  // the main quest in order (src/game/data/quests.ts)
  MAINS: ['mq01', 'mq02', 'mq03', 'mq04', 'mq05', 'mq06', 'mq07', 'mq08', 'mq09', 'mq10', 'mq11', 'mq12', 'mq13'],
  // what a well-geared drifter carries on reaching a level (src/game/data/kit.ts, wellGeared + kitIds at this commit)
  KITS: {
    1: ['knife_bowie', 'hat_trail_stetson', 'coat_homespun_vest', 'boots_cracked'],
    3: ['knife_bowie', 'rev_navy', 'hat_trail_stetson', 'coat_homespun_vest', 'boots_cracked'],
    5: ['knife_bowie', 'rev_navy', 'hat_drummer_bowler', 'coat_canvas_duster', 'boots_cracked', 'charm_horseshoe_nail'],
    8: ['knife_skinner', 'rev_psalm_and_verse', 'hat_drummer_bowler', 'coat_canvas_duster', 'boots_cracked', 'charm_bell_clapper'],
    10: ['knife_skinner', 'rev_psalm_and_verse', 'coach_messenger', 'hat_riverboat', 'coat_shell_jacket', 'boots_stovepipe', 'charm_bell_clapper'],
    12: ['maul_firebox', 'rev_psalm_and_verse', 'coach_messenger', 'hat_campaign', 'coat_tin_cuirass', 'boots_vaquera', 'charm_bell_clapper', 'lariat_reata'],
    14: ['hatchet_penitent', 'rev_schofield', 'coach_messenger', 'hat_lamp_cap', 'coat_tin_cuirass', 'boots_hobnail', 'charm_bell_clapper', 'dyn_wedding_powder', 'lariat_reata'],
    16: ['maul_trestle', 'rev_schofield', 'coach_messenger', 'hat_lamp_cap', 'coat_tin_cuirass', 'boots_hobnail', 'charm_bell_clapper', 'dyn_wedding_powder', 'lariat_reata'],
    18: ['maul_last_spike', 'coach_howdah', 'rev_schofield', 'hat_lamp_cap', 'coat_tin_cuirass', 'boots_hobnail', 'charm_bell_clapper', 'dyn_wedding_powder', 'lariat_reata'],
    20: ['maul_last_spike', 'coach_howdah', 'rev_schofield', 'hat_silverbelly', 'coat_tin_cuirass', 'boots_hobnail', 'charm_bell_clapper', 'dyn_wedding_powder', 'lariat_reata'],
  },

  ready(item) {
    const g = this.g;
    return !!(g && g.rpg && g.hud && g.frames > 3 && g.horse);
  },

  _view: 'p',
  _god: false,
  _shake: false,
  _storm: false,
  _timers: [],
  _hold: null,
  _stick: null,
  _third: false,
  _noMarks: false,
  _every: [],
  _after: [],
  _tracerTo: null,

  async freshStart(item, view, M) {
    const g = this.g;
    this._shake = !!item.shake;
    // horse: false keeps the drifter's horse out of a fixed lens (she trails the drifter wherever it is put)
    this._noHorse = item.horse === false;
    this._god = false;
    this._storm = false;
    this._stick = null;
    this._hold = null;
    this._third = false;
    this._noMarks = false;
    this._emptyStreet = false;
    this._key = false;
    this._every = [];
    this._after = [];
    this._tracerTo = null; this._keyPower = 0; this._softSmoke = false;
    if (this.g.gfx.portrait === this._keyAt) this.g.gfx.portrait = null;
    this.patch();
    // the loading card leaves on a wall-clock timer: take it now
    for (const e of document.querySelectorAll('#ui > .boot')) e.remove();
    // no happening rolls up on its own in the middle of a shot
    g.extras.happenings.nextAuto = Infinity;
    // no coach lines, no first-sight camera turns, unless the item asks
    this._coachOn = !!item.coach;
    this._vistaOn = !!item.vista;
    // enemies stay out of the frame unless the item asks for the zone's own
    if (!item.natural) this.clear();
    await M.frames(10);
    this.hideClutter();
  },

  /** the game's own objects, patched from the page once per load */
  patch() {
    const g = this.g;
    if (g.__media) return;
    g.__media = true;
    const A = this, H = window.__media;
    // systems with no name on the game object: found by their shape
    for (const s of g.systems) {
      // the resolution governor (src/game/governor.ts) would judge stepped frames; keep it still
      if ('warm' in s && 'phone' in s && 'span' in s) s.update = () => {};
      // the coach (src/game/coach.ts)
      else if ('walked' in s && 'shotStill' in s) { const u = s.update.bind(s); s.update = (dt) => { if (A._coachOn) u(dt); }; A._coach = s; }
      // first sights (src/game/vistas.ts)
      else if ('checkT' in s && 'now' in s && 'shot' in s && !('foe' in s)) { const u = s.update.bind(s); s.update = (dt) => { if (A._vistaOn) u(dt); }; A._vistas = s; }
    }
    // god mode: the blow lands (number, flinch, red edge) but health never falls below 85%
    const st = g.state, dmg = st.damage.bind(st);
    st.damage = (amount, source) => {
      if (A._god && !st.dead) {
        const floor = Math.ceil(st.maxHp * 0.85);
        amount = Math.max(1, Math.min(amount, st.hp - floor));
        if (st.hp - amount < floor) { st.save.hp = Math.max(st.hp, floor + 1); amount = 1; }
      }
      return dmg(amount, source);
    };
    // horse: false hides her after her own update, which shows her every frame she is near
    const hu = g.horse.update.bind(g.horse);
    g.horse.update = (dt) => { hu(dt); if (A._noHorse) g.horse.body.root.visible = false; };
    // a rig hold's `fov` (degrees, vertical) stands in for the rig's own field of view for the layout
    const base = g.cam.baseFov.bind(g.cam);
    g.cam.baseFov = () => (A._hold && !A._hold.pos && A._hold.fov ? A._hold.fov : base());
    // shake only when the item keeps it
    const shake = g.cam.shake.bind(g.cam);
    g.cam.shake = (k) => { if (A._shake) shake(k); };
    // the camera hold is put back just before the rig places the camera, after the fight camera's nudge
    // a hold with `clip: false` keeps its full boom: walls and rock do not pull the camera in
    const up = g.cam.update.bind(g.cam), ph = g.physics, cast = ph.sphereCast.bind(ph);
    g.cam.update = (dt, p) => {
      A.applyHold(false);
      if (A._third) { g.cam.fpTarget = 0; g.cam.fp = 0; cb.vm.root.visible = false; }
      // a key light on the drifter's face (A.key()): the game's own portrait fill (src/base/light.ts),
      // which a talk's close-up holds to a speaker's head, held to his
      if (A._key) { const pp = g.player.pos; A._keyAt = A._keyAt || new A.THREE.Vector3(); g.gfx.portrait = A._keyAt.set(pp.x, pp.y + 1.62, pp.z); }
      // (free for the cast's own length, not for a million metres: the rig's shoulder and crane rules
      // read a cast's answer as room to move into, and the lens left the map)
      if (A._hold && A._hold.clip === false) { ph.sphereCast = (o, d, r, len) => len; try { up(dt, p); } finally { ph.sphereCast = cast; } }
      else up(dt, p);
    };
    // no world-space marks (A.marks(false)): the lariat's aim ring over a foe or an anchor is the
    // only HUD the game draws into the 3D scene (damage numbers and name plates are page markup)
    const lr = g.lariat, lu = lr.update.bind(lr);
    lr.update = (dt) => { lu(dt); if (A._noMarks) lr.reticle.visible = false; };
    // an empty street (A.emptyStreet()): the townsfolk walking Brasscap's boardwalks kept out of the frame
    // (src/game/rpg/townlife.ts), as a street clears for a duel
    const tw = g.rpg.town, tu = tw.update.bind(tw);
    tw.update = (dt) => { tu(dt); if (A._emptyStreet) for (const f of [...tw.folk, ...tw.drifters]) if (f.human) f.human.root.visible = false; };
    // and the danger rings a fuse or a heavy blow paints on the ground under it (src/game/mobs/mobs.ts warn)
    const mw = g.mobs.warn.bind(g.mobs);
    g.mobs.warn = (...w) => { if (!A._noMarks) mw(...w); };
    // third-person guns (A.third(true)): the gun stance keeps the body in view instead of going to the
    // eyes, the first-person hands are hidden, and each shot still leaves from the drifter's eyes
    // along the rig's heading (not from wherever a held lens is), its flash at the gun in his hand
    const cb = g.combat, shoot = cb.shoot.bind(cb), cg = g.gfx.camera;
    cb.shoot = (...a) => {
      if (!A._third) return shoot(...a);
      const T = A.THREE, pl = g.player, vm = cb.vm, mz = vm.muzzle;
      const p0 = cg.position.clone(), q0 = cg.quaternion.clone();
      const pitch = g.cam.pitch, yaw = g.cam.yaw;
      const dir = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      cg.position.set(pl.pos.x, pl.pos.y + 1.55, pl.pos.z);
      cg.lookAt(cg.position.clone().add(dir));
      cg.updateMatrixWorld(true);
      // (one gun is drawn in the third-person body, in the right hand, even of a pair: every shot leaves its barrel)
      vm.muzzle = (c, out) => A.gunTip(out) || pl.human.sockets.handR.getWorldPosition(out).addScaledVector(dir, 0.3);
      // (without the game's flash lamp: a lens an arm's length off sees it paint him yellow)
      const vmz = g.vfx.muzzle; g.vfx.muzzle = (at, d) => A.flash(at, d, 0.2);
      try { return shoot(...a); } finally {
        vm.muzzle = mz; g.vfx.muzzle = vmz;
        cg.position.copy(p0); cg.quaternion.copy(q0); cg.updateMatrixWorld(true);
      }
    };
    // a shot's own per-frame work after the enemies have moved (A.after(fn)), and a tracer drawn to the thing hit
    // rather than along the eye's line past it (A._tracerTo)
    const mu = g.mobs.update.bind(g.mobs);
    g.mobs.update = (...a) => { mu(...a); for (const f of A._after) f(); };
    // no loot chests spilling into a trailer's fight (A.marks(false))
    const od = g.mobs.onDrops; g.mobs.onDrops = (...a) => { if (!A._noMarks) od(...a); };
    // the key light at a given strength (A.key(true, 1.5) in the silver cave, where his face is black); the game's talk code clears
    // gfx.portrait on every frame, so a plain A.key() never lights: the fill is driven here instead
    const lm = g.gfx.lamps, pt = lm.portrait.bind(lm);
    lm.portrait = (head, ...a) => { const on = A._key && A._keyPower > 0; pt(on ? A._keyAt : head, ...a); if (on) lm.face.intensity *= A._keyPower; };
    // the locomotive's plume as one soft trail instead of a string of dark balls (A._softSmoke)
    const bu = g.vfx.burst.bind(g.vfx);
    g.vfx.burst = (at, o) => bu(at, A._softSmoke && o.grow === 4.2 && o.size[0] === 0.6 ? { ...o, n: 5, spread: 0.7, speed: [0.6, 2.2], grow: 5.5, alpha: 0.13, color: [0.5, 0.46, 0.5] } : o);
    const tr = g.vfx.tracer.bind(g.vfx);
    g.vfx.tracer = (from, to, ...o) => tr(from, A._tracerTo || to, ...o);
    // the game's own timers of 100 ms or more on the fixed clock
    const realST = window.setTimeout.bind(window), realCT = window.clearTimeout.bind(window);
    let tid = 1e7;
    window.setTimeout = (fn, ms, ...args) => {
      if (typeof fn !== 'function' || !(Number(ms) >= 100)) return realST(fn, ms, ...args);
      const id = ++tid;
      A._timers.push({ id, due: H.now() + Number(ms), fn, args });
      return id;
    };
    window.clearTimeout = (id) => {
      const i = A._timers.findIndex((t) => t.id === id);
      if (i >= 0) A._timers.splice(i, 1); else realCT(id);
    };
  },

  /**
   * p portrait touch, l landscape touch, d desktop mouse. The HUD picks its
   * layout from a coarse pointer (src/ui/hud.ts), which init.js fakes for
   * every view; the desktop view puts the desktop layout and the mouse back.
   * Safe-area insets are an iPhone's, as the game's own panel harness sets
   * them (src/ui/panels-harness.ts).
   */
  layout(view) {
    this._view = view;
    const g = this.g;
    if (!g) return;
    const hud = g.hud, A = this;
    if (!hud.__media) {
      hud.__media = true;
      const lay = hud.layout.bind(hud);
      hud.layout = () => {
        lay();
        if (A._view === 'd') {
          hud.layoutKind = 'desktop';
          hud.root.classList.remove('portrait', 'landscape');
          hud.root.classList.add('desktop');
          const k = Math.round(Math.max(0.85, Math.min(1.6, Math.min(innerWidth / 1600, innerHeight / 900))) * 100) / 100;
          hud.root.style.setProperty('--k', String(k));
        }
      };
    }
    this.I.setDevice(view === 'd' ? 'kbm' : 'touch');
    const r = hud.root.style;
    const ins = view === 'p' ? [59, 34, 0, 0] : view === 'l' ? [0, 21, 59, 59] : [0, 0, 0, 0];
    r.setProperty('--st', ins[0] + 'px'); r.setProperty('--sb', ins[1] + 'px');
    r.setProperty('--sl', ins[2] + 'px'); r.setProperty('--sr', ins[3] + 'px');
    window.dispatchEvent(new Event('resize'));
  },

  /** the sunset never moves (src/render/atmosphere.ts) */
  hour(h) {},

  /**
   * 'clear' or 'storm'. The dust storm is a happening on the canyon floor
   * (src/game/extras/happenings.ts): it eases the air's dust to 1. Held here
   * at full, without the happening's wyrms or its card; A.happening() starts
   * the real one.
   */
  weather(kind) { this._storm = kind === 'storm'; },

  async settle() { await window.MEDIA.frames(4); },

  // ----------------------------------------------------------- camera

  camera(hold, snap) {
    this._hold = hold;
    this.applyHold(snap);
  },

  applyHold(snap) {
    const h = this._hold, g = this.g;
    if (!h || !g) return;
    const cam = g.cam, T = this.THREE;
    if (h.pos) {
      const n = window.__media.frame;
      const p = typeof h.pos === 'function' ? h.pos(n) : h.pos, a = typeof h.at === 'function' ? h.at(n) : h.at;
      // (the rig hands an old cine to its director and gives it back only once it is live: keep our own)
      const c = this._cine || (this._cine = { from: new T.Vector3(), at: new T.Vector3(), fov: 50, blend: 1000, cut: true, __media: true });
      c.from.set(p[0], p[1], p[2]);
      c.at.set(a[0], a[1], a[2]);
      c.fov = h.fov ?? 50;
      cam.cine = c;
      cam.cineW = 1;
      return;
    }
    if (this._cine) cam.cine = this._cine = null;
    if (h.yaw !== undefined) cam.yaw = h.yaw + (h.dyaw ?? 0);
    if (h.pitch !== undefined) cam.pitch = h.pitch;
    if (h.boom !== undefined) cam.boom = h.boom;
    if (snap) { cam.cineW = 0; }
  },

  cameraFree() {
    const g = this.g;
    this._hold = null;
    if (g && this._cine) g.cam.cine = this._cine = null;
    if (g) g.cam.boom = 4.3;
  },

  pre(frame) {
    const g = this.g;
    if (!g) return;
    // the dust held at full while the storm is asked for
    if (this._storm) { const hp = g.extras.happenings; hp.storm = 1; }
    for (const f of this._every) f();
    // a held stick: { x, y } in the game's own move axes (y forward)
    if (this._stick) this.I.inject.move(this._stick.x, this._stick.y);
    // god mode tops the drifter back up between blows
    if (this._god && g.state.hp < g.state.maxHp * 0.85) g.state.save.hp = Math.ceil(g.state.maxHp * 0.85);
    // the game's timers that are due on the fixed clock
    const now = window.__media.now(), T = this._timers;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.due <= now) { T.splice(i--, 1); try { t.fn(...t.args); } catch (e) { /* the element is gone */ } }
    }
  },

  // ----------------------------------------------------------- the drifter

  god(on = true) { this._god = on; },

  /** guns drawn in third person: the body stays in a held lens's view (see patch) */
  third(on = true) { this._third = on; },

  /** run fn before (every) or after (after) the game's own frame, until the next shot */
  every(fn) { this._every.push(fn); },
  after(fn) { this._after.push(fn); },

  /** the end of the barrel in the drifter's hand, in the world; null with empty hands */
  gunTip(out) {
    const w = this.g.player.anim.weapon;
    if (!w || !w.mesh.parent) return null;
    w.mesh.updateWorldMatrix(true, false);
    return w.mesh.localToWorld(out.copy(w.tip));
  },

  /** a muzzle flash, smoke and a tracer without the game's flash lamp, which paints a man at arm's length yellow all over */
  flash(at, dir, k = 0.3, to = null) {
    const v = this.g.vfx;
    v.star(at, { n: 5, r: k, w: k * 0.16, life: 0.05, hole: 0.1, dir, tongue: k * 1.9, core: 0.28, c0: [4.2, 2.0, 0.55], c1: [5, 3.6, 1.6], add: true, tip: 0, near: true });
    v.smoke(at, dir, 3, 0.05, 0.22, 3.4, 0.36, 0.9);
    v.burst(at, { n: 4, speed: [3, 11], dir, cone: 0.7, life: [0.12, 0.3], size: [0.03, 0.06], color: [9, 5.2, 1.6], add: true, gravity: 16, drag: 1.2 });
    if (to) v.tracer(at, to, 0.035);
  },

  /** the townsfolk hidden (true) or back (false) */
  emptyStreet(on = true) { this._emptyStreet = on; },

  /** a soft key light on the drifter's face for the shot */
  key(on = true, power = 0) { this._key = on; this._keyPower = power; if (!on && this.g.gfx.portrait === this._keyAt) this.g.gfx.portrait = null; },

  /** the activity props without their stage glow: the bottles in plain bottle glass, the green start
   *  post hidden (src/game/extras/art.ts makes both bright enough to read at 12 m on a phone) */
  calm() {
    const ac = this.g.extras.activities, col = ac.bottles.mesh.geometry.getAttribute('color');
    if (col && !col._calm) {
      for (let i = 0; i < col.count; i++) { const r = col.getX(i), gg = col.getY(i), b = col.getZ(i), m = Math.max(r, gg, b); if (m > 0.75) col.setXYZ(i, r * 0.75 / m, gg * 0.75 / m, b * 0.75 / m); }
      col.needsUpdate = true; col._calm = true;
    }
    const pb = ac.postBatch;
    if (!pb._calm) { const pu = pb.update.bind(pb); pb.update = (...u) => { pu(...u); pb.mesh.visible = false; }; pb._calm = true; }
    pb.mesh.visible = false;
  },

  /** world-space marks on (true) or off (false): the lariat's aim ring, the danger rings on the ground */
  marks(on) { this._noMarks = !on; },

  /**
   * A stick of dynamite thrown at (x, y, z), the way the game throws one (src/game/combat.ts),
   * but aimed at a point instead of along the camera, so a held lens can stand anywhere.
   */
  throwAt(x, y, z, o = {}) {
    const g = this.g, pl = g.player, T = this.THREE, st = g.state;
    pl.yaw = Math.atan2(x - pl.pos.x, z - pl.pos.z); pl.human.root.rotation.y = pl.yaw; g.cam.yaw = pl.yaw;
    pl.anim.play('throw', { speed: o.speed ?? 1.5 });
    if (st.inv.has('dynamite_stick')) st.takeItem('dynamite_stick', 1);
    const go = (from) => { g.mobs.bomb(null, from, new T.Vector3(x, y, z), o.fuse ?? 1.4, o.radius ?? 5, 0, o.dmg ?? 900); window.__bc.bus.emit('sfx', { name: 'fuse' }); };
    if (!o.hand) { go(pl.center(new T.Vector3()).setY(pl.pos.y + 1.5)); return; }
    // o.hand: the stick is in his hand, fizzing, through the wind-up and leaves it as the arm comes over (frames of the 60 Hz clock)
    const big = o.big ?? 1.6, stick = new T.Mesh(new T.CylinderGeometry(0.035 * big, 0.035 * big, 0.26 * big, 6), new T.MeshBasicMaterial({ color: 0xc2301e }));
    stick.position.set(0, 0.02, 0.08); stick.rotation.x = Math.PI / 2.4; pl.human.sockets.handR.add(stick);
    stick.layers.mask = pl.human.mesh.layers.mask;
    let n = 0; const at = new T.Vector3();
    this.every(() => {
      if (n > o.hand) { for (const b of g.mobs.bombs) if (b.live) b.mesh.scale.setScalar(big); return; }
      stick.getWorldPosition(at);
      g.vfx.burst(at, { n: 2, speed: [0.5, 2.5], life: [0.12, 0.3], size: [0.03, 0.06], color: [9, 5, 1.6], add: true, gravity: 6 });
      if (n++ === o.hand) { stick.removeFromParent(); go(at.clone()); }
    });
  },

  /** the top surface's height at (x, z): the mesa, the bench or the canyon floor */
  ground(x, z) { return this.g.terrain.heightAt(x, z); },

  /** the floor under (x, y, z): for mines and decks under the top surface */
  floor(x, y, z) {
    const gy = this.g.physics.groundY(x, y + 2.5, z, 12);
    return gy > -Infinity ? gy : y;
  },

  /** the drifter at (x, z) facing yaw; on the top surface unless y is given (then the floor just under y) */
  place(x, z, yaw = 0, y = null) {
    const g = this.g;
    const yy = y === null || y === undefined ? this.ground(x, z) : y;
    g.player.teleport(x, yy + 0.4, z, yaw);
    g.player.vel.set(0, 0, 0);
    g.cam.yaw = yaw;
    g.rpg.lastSafe && g.rpg.lastSafe.copy(g.player.pos);
  },

  /** place, then again once the place's colliders have streamed in */
  async put(M, x, z, yaw = 0, y = null) {
    this.place(x, z, yaw, y);
    await M.frames(3);
    this.place(x, z, yaw, y);
    await M.frames(2);
  },

  /** hold the move stick ({ x, y }, y forward) or let it go (null) */
  stick(v) { this._stick = v; if (!v) this.I.inject.move(0, 0); },
  tap(a) { this.I.inject.tap(a); },
  hold(a, down) { this.I.inject.hold(a, down); },

  /** level and the well-geared kit for it (as the game's own ?gear test kit hands out, but from the page) */
  kit(level, extra = []) {
    const g = this.g, st = g.state;
    st.save.level = Math.max(1, Math.min(20, level));
    st.save.xp = 0;
    const keys = Object.keys(this.KITS).map(Number).filter((k) => k <= level);
    const ids = this.KITS[Math.max(...keys)] || this.KITS[1];
    for (const id of [...ids, ...extra]) { st.giveItem(id, 1); st.equip(id); }
    st.giveItem('dynamite_stick', 12);
    st.giveItem('tonic_small', 5);
    st.addMoney(Math.max(0, 40 * level * level - st.money));
    st.revive(1);
    return st.level;
  },

  /**
   * The main quest done up to (not including) `upTo`, as play would have
   * left it: each chapter taken and handed in through the quest log, so its
   * world scripts run (src/game/quests/questlog.ts). Then the level and kit.
   * o.take: also take `upTo` itself.
   */
  story(upTo, level, o = {}) {
    const g = this.g, Q = g.rpg.quests, st = g.state;
    const end = upTo === 'end' ? this.MAINS.length : this.MAINS.indexOf(upTo);
    // the level is set after, so the replay pays no XP (no level-up fireworks on the frame)
    const xp = st.gainXp;
    st.gainXp = () => 0;
    try {
      for (let i = 0; i < end; i++) {
        const def = Q.def(this.MAINS[i]);
        if (!def || Q.stateOf(def.id) === 'done') continue;
        if (Q.stateOf(def.id) !== 'active') Q.start(def);
        Q.complete(def, undefined, true);
        // the wanted poster a chapter took on with it was claimed in that chapter
        for (const k of def.onAccept ?? []) {
          const id = k.startsWith('accept:') ? k.slice(7) : null;
          const b = id && Q.def(id);
          if (b && Q.stateOf(id) !== 'done') { if (Q.stateOf(id) !== 'active') Q.start(b); Q.complete(b, undefined, true); }
        }
      }
      if (o.take && end < this.MAINS.length) { const def = Q.def(this.MAINS[end]); if (def && Q.stateOf(def.id) !== 'active') Q.start(def); }
    } finally { st.gainXp = xp; }
    if (level) this.kit(level, o.extra);
    // every place already found, so no 'Discovered' card lands on a staged frame
    if (o.discover !== false) this.discoverAll();
    this.hideClutter();
  },

  /** every place on the map found, quietly */
  discoverAll() {
    const g = this.g, R = g.rpg;
    const ids = [...R.poiY.keys()];
    for (const id of ids) { R.discovered.add(id); if (!g.state.save.discovered.includes(id)) g.state.save.discovered.push(id); }
  },

  // ----------------------------------------------------------- enemies

  /** spawn an enemy of `kind` at (x, z) (on the floor under y when given); o: { level, yaw, aggro, rare, y } */
  spawn(kind, x, z, o = {}) {
    const g = this.g;
    const y = o.y !== undefined ? this.floor(x, o.y, z) : this.ground(x, z);
    const p = g.player.pos;
    const yaw = o.yaw ?? Math.atan2(p.x - x, p.z - z);
    const m = g.mobs.spawn(kind, x, y, z, yaw, { camp: 'media', rare: o.rare ?? false, level: o.level });
    if (m && o.aggro) m.setAggro(true);
    return m;
  },

  /** every enemy gone, and no camp refills the scene */
  clear() {
    const g = this.g, mobs = g.mobs;
    if (mobs.spawns) mobs.spawns.length = 0;
    for (const m of [...mobs.list]) mobs.despawn(m);
  },

  /** a happening started now, the game's own way (src/game/extras/happenings.ts) */
  happening(id) { return this.g.extras.happenings.start(id, true); },

  // ----------------------------------------------------------- the train

  /**
   * The train's head `m` metres along the loop past Brasscap Halt, set the
   * way the game sets its start (src/game/train.ts). The loop is 1150 m: open
   * air from 22 to 527 (trestles at 92-150 and 305-383, the Halt at 220),
   * tunnel the rest.
   */
  trainAt(m) {
    const t = this.g.train;
    t.s = t.wrap(t.haltS + m);
    for (const v of t.vehicles) {
      t.place(v, t.s);
      v.pos.copy(v.tpos); v.ppos.copy(v.tpos);
      v.yaw = v.pyaw = v.tyaw;
      v.body.setTranslation({ x: v.pos.x, y: v.pos.y, z: v.pos.z }, true);
      v.body.setRotation(t.quat(v.yaw), true);
      v.node.position.copy(v.pos);
      v.node.rotation.y = v.yaw;
    }
  },

  /** a point on car i (0 the locomotive .. 7 the caboose) in the car's own space, in the world */
  onCar(i, lx, ly, lz) {
    const t = this.g.train, v = t.vehicles[i], T = this.THREE;
    return t.toWorld(v, new T.Vector3(lx, ly, lz), new T.Vector3());
  },

  /** the drifter on car i's roof (or top deck), dz metres along it, facing the way the train runs (+ dyaw) */
  async onRoof(M, i, dz = 0, dyaw = 0) {
    const t = this.g.train, v = t.vehicles[i], top = v.model.decks[0];
    const z = Math.max(top.minZ + 0.6, Math.min(top.maxZ - 0.6, (top.minZ + top.maxZ) / 2 + dz));
    for (let k = 0; k < 2; k++) {
      const p = this.onCar(i, 0, top.y + 0.3, z);
      this.g.player.teleport(p.x, p.y, p.z, v.yaw + dyaw);
      await M.frames(2);
    }
  },

  // ----------------------------------------------------------- HUD

  /** map, bags, quests, character, pause; 'shop:<shopId>:<npcId>' for a store */
  openPanel(name) {
    const P = this.g.rpg.panels;
    if (name.startsWith('shop:')) { const [, s, n] = name.split(':'); P.openShop(s, n); return; }
    P.open(name);
  },
  closePanels() { this.g.rpg.panels.close(); },

  hideClutter() {
    const g = this.g;
    if (!g) return;
    for (const t of document.querySelectorAll('#ui .feed > .t')) t.remove();
    const h = g.hud;
    // (the HUD's queue has had two shapes: an array of banners, then one Messages queue)
    if (h.bannerQueue) h.bannerQueue.length = 0;
    if (h.messages && h.messages.clear) h.messages.clear();
    h.bannerBusy = 0;
    h.bannerNow = null;
    h.banner.classList.remove('on', 'cut');
    h.root.classList.remove('bn');
    h.bannerUp = false;
    if (this._coach && this._coach.el) this._coach.el.classList.remove('on');
  },

  async afterSetup(item, view, M) {
    if (!item.keep) this.hideClutter();
    if (item.hud === false) this.trailer.hud(false);
  },

  // ============================================================== trailer
  trailer: {
    canvas() { return document.getElementById('game'); },
    hud(on) {
      const ui = document.getElementById('ui');
      if (ui) ui.style.visibility = on ? '' : 'hidden';
    },
    reset() {
      const A = window.MEDIA_ADAPTER;
      if (A.g) { A.cameraFree(); A.stick(null); }
    },
    card: { title: 'BRASSCAP', small: 'MESA', sub: 'A railroad town at the end of a long sunset', end: 'Take the sheriff’s dollar.' },
    // the High Rim, the widest view in the zone: the drifter at the edge looking out over the buttes and the
    // canyon, the lens easing in over his shoulder (the vista is the subject); the name sits in the sky
    async cardScene(M, A) {
      A.clear();
      A.story('mq12', 16, { take: true });
      const st = A.g.state;
      for (const id of ['hat_trail_stetson', 'coat_canvas_duster']) { st.giveItem(id, 1); st.equip(id); }
      st.giveItem('knife_bowie', 1); st.equip('knife_bowie', 'melee');
      A._noHorse = true; A.marks(false);
      await A.put(M, 378.1, 455.3, Math.atan2(336 - 378.1, 470 - 455.3), 372.3);
      let f0 = null;
      M.cam({ pos: (fr) => { if (f0 === null) f0 = fr; const t = Math.min(1, (fr - f0) / 330), e = t * (2 - t); return [384.5 - e * 0.8, 376.4 - e * 0.25, 458.5 - e * 1.1]; }, at: [334, 352, 386], fov: 58 });
      await M.secs(0.5);
      A.hideClutter();
    },
  },
};
