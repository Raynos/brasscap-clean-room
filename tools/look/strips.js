// The motion strips: one named action each, shot by tools/look/strip.mjs as a
// row of consecutive frames. Runs in the page after the media kit's runner.js,
// adapter.js, shots.js (MS) and clips.js; node reads it too for the list, so
// nothing at the top level may touch the page.
//
// A strip:
//   id      the file name (.shots/strips/<id>.jpg)
//   title   what the strip shows, printed on the sheet
//   n       cells (8 to 12), `step` simulation frames apart on the fixed 60 Hz
//           clock (2 for a hit, 5 or 6 for a walk cycle)
//   lead    frames to run after act() starts and before the first cell
//   from    (A) => true on the frame the strip should start (after `lead`);
//           for a moment the script cannot time (a foe's swing, a combo's
//           third cut), stepped one frame at a time until it holds
//   who     (A) => { pos, human } the body the lens follows; the drifter if absent
//   lens    { span, mid, fov, side, ahead, track, followY } (see ST.lens)
//   fp      true: no side lens, the game's own camera (the first-person guns)
//   show    true: keep the drifter's body drawn while a gun is out (the game
//           hides it in first person) and the first-person arms out of the lens
//   setup, act   as in tools/media/clips.js; the drifter is played through
//           the game's own input (A.stick, A.tap, A.hold)
//   tag     (A) => a few characters printed under each cell's frame number
//
// Ground: Brasscap's main street, the one long stretch of the zone that is
// dead flat and bare (84 m of packed sand, every metre at the same height;
// the open range puts a cactus between the lens and the body within ten
// metres, and its ground falls a metre in forty). The mark is at the north
// end; the drifter faces south (yaw 0) down the street and the lens stands
// on his right, west of him, looking east with the low sun behind it: travel
// reads left to right and the lit side of the body faces the lens.

/** staging for the strips */
const ST = {
  X: 232, Z: 56, H: 0,
  s: null,
  /** the point `along` metres down the line of travel from the mark and `right` metres to its right */
  at(along, right = 0) {
    const fx = Math.sin(ST.H), fz = Math.cos(ST.H);
    return [ST.X + fx * along - fz * right, ST.Z + fz * along + fx * right];
  },
  /** the drifter as a subject */
  drifter(A) { const p = A.g.player; return { pos: p.pos, human: p.human, anim: p.anim }; },
  /** a mob as a subject (its body's own root carries the world position) */
  mob(m) { return { pos: m.wpos, human: m.body.human || null, anim: m.body.anim || null, root: m.body.root }; },
  /**
   * A side-on lens at body height on a subject.
   *   span    metres of world the frame is tall (the figure is 1.8)
   *   mid     height of the frame's centre above the subject's feet at the start
   *   side    'right' (default), 'left', 'back', 'front', or 'quarter' (behind and to the right)
   *   ahead   metres the frame's centre leads the subject along its heading
   *   track   false: the lens stays where the subject started
   *   followY true: the lens rises and falls with the subject (a horse on rough ground)
   *   heading the subject's line of travel (yaw); the drifter's own by default
   */
  lens(M, A, who, o = {}) {
    // 22 degrees keeps the lens on the street (7.7 m off for a 3 m frame), not inside the shop fronts
    const fov = o.fov ?? 22, span = o.span ?? 3.0, mid = o.mid ?? 1.0;
    const D = span / 2 / Math.tan((fov * Math.PI) / 360);
    const h = o.heading ?? ST.H;
    const fx = Math.sin(h), fz = Math.cos(h);
    // right of a body facing (sin h, cos h) is (-cos h, sin h)
    const rx = -fz, rz = fx;
    const side = o.side ?? 'right';
    let ox = rx * D, oz = rz * D, oy = 0;
    if (side === 'left') { ox = -rx * D; oz = -rz * D; }
    else if (side === 'back') { ox = -fx * D; oz = -fz * D; }
    else if (side === 'front') { ox = fx * D; oz = fz * D; }
    else if (side === 'quarter') { ox = (-fx * 0.8 + rx * 0.6) * D; oz = (-fz * 0.8 + rz * 0.6) * D; oy = D * 0.12; }
    const p0 = who.pos, y0 = p0.y, x0 = p0.x, z0 = p0.z, ahead = o.ahead ?? 0;
    const at = [0, 0, 0], pos = [0, 0, 0];
    const fn = () => {
      const p = o.track === false ? { x: x0, y: y0, z: z0 } : who.pos;
      at[0] = p.x + fx * ahead; at[1] = (o.followY ? p.y : y0) + mid; at[2] = p.z + fz * ahead;
      pos[0] = at[0] + ox; pos[1] = at[1] + oy; pos[2] = at[2] + oz;
    };
    M.cam({ pos: () => { fn(); return pos; }, at: () => at, fov, clip: false });
    ST.s = { who, h, slide: 0, planted: 0, dist: 0, frames: 0, low: -1, feet: null, v: null, lastP: null };
    if (o.tape !== false) ST.tape(A, x0, y0, z0, h, side);
  },
  /**
   * A tape on the ground behind the subject's line: a tick every half metre
   * and a post every two, so a foot that slides shows against them even when
   * the lens travels with the body.
   */
  tape(A, x0, y0, z0, h, side) {
    const T = A.THREE, g = A.g;
    const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx;
    const far = side === 'left' ? 0.7 : -0.7;
    const grp = new T.Group();
    const dark = new T.MeshBasicMaterial({ color: 0x1a1210 }), pale = new T.MeshBasicMaterial({ color: 0xf2e6c8 });
    const tick = new T.BoxGeometry(0.05, 0.03, 0.34), post = new T.BoxGeometry(0.05, 0.3, 0.05);
    for (let i = -16; i <= 80; i++) {
      const d = i * 0.5, x = x0 + fx * d + rx * far, z = z0 + fz * d + rz * far;
      const y = Math.abs(g.terrain.heightAt(x, z) - y0) < 1.5 ? g.terrain.heightAt(x, z) : y0;
      const m = new T.Mesh(i % 4 === 0 ? post : tick, i % 2 === 0 ? pale : dark);
      m.position.set(x, y + (i % 4 === 0 ? 0.15 : 0.015), z);
      m.rotation.y = h + Math.PI / 2;
      grp.add(m);
    }
    if (ST.tg) g.gfx.scene.remove(ST.tg);
    ST.tg = grp;
    g.gfx.scene.add(grp);
  },
  /**
   * Every frame of the action: how far the body went, and how far the part
   * of a sole that bore it travelled over the ground meanwhile.
   */
  tick(M, A) {
    const s = ST.s;
    if (!s || !M.acting) return;
    const who = s.who, hm = who.human;
    if (!s.lastP) s.lastP = { x: who.pos.x, z: who.pos.z };
    s.dist += Math.hypot(who.pos.x - s.lastP.x, who.pos.z - s.lastP.z);
    s.lastP.x = who.pos.x; s.lastP.z = who.pos.z;
    s.frames++;
    if (!hm) return;
    const T = A.THREE, b = hm.rig.bones, sc = hm.root.scale.y || 1;
    if (!s.feet) { s.feet = [0, 1, 2, 3].map(() => new T.Vector3()); s.v = [0, 1, 2, 3].map(() => new T.Vector3()); }
    // Four points of the soles: each foot's heel and the ball of it. The one
    // that bears the body is the lowest, if it is on the ground at all; while
    // the same one bears it, it should not move (a foot rolls from the heel to
    // the ball, so the ankle may), and what it travels is slide.
    let low = -1, lowY = 1e9;
    for (let i = 0; i < 4; i++) {
      b[i < 2 ? 13 : 16].localToWorld(s.v[i].set(0, -0.07, i % 2 ? 0.15 : -0.06));
      if (s.v[i].y < lowY) { lowY = s.v[i].y; low = i; }
    }
    if ((lowY - hm.root.position.y) / sc > 0.04) low = -1;
    if (low >= 0 && low === s.low) { s.slide += Math.hypot(s.v[low].x - s.feet[low].x, s.v[low].z - s.feet[low].z); s.planted++; }
    s.low = low;
    for (let i = 0; i < 4; i++) s.feet[i].copy(s.v[i]);
  },
  /** the numbers for the strip's log line */
  report() {
    const s = ST.s;
    if (!s || !s.frames) return '';
    const v = (s.dist / s.frames) * 60;
    const out = ['travel ' + s.dist.toFixed(2) + ' m at ' + v.toFixed(2) + ' m/s'];
    if (s.planted > 4) {
      const fv = (s.slide / s.planted) * 60;
      out.push('the sole on the ground slides ' + fv.toFixed(2) + ' m/s (' + (v > 0.2 ? Math.round((fv / v) * 100) + '% of body speed' : 'standing') + ')');
    }
    return out.join('; ');
  },
  /** the drifter on the range, facing south, kitted for `level`; enemies cleared */
  async stand(M, A, o = {}) {
    if (o.late) MS.late(A); else A.kit(o.level ?? 1);
    A.god();
    await A.put(M, ST.X, ST.Z, ST.H);
    A.g.cam.yaw = ST.H;
    await M.frames(20);
  },
  arm(A, id, slot) { const st = A.g.state; st.giveItem(id, 1); st.equip(id, slot); if (slot === 'ranged') A.g.combat.gunSlot = 'ranged'; },
  /** a foe `ahead` metres down the line from the mark and `side` to the right of it; o: level, aggro, yaw (default: facing up the line, at the drifter) */
  foe(A, kind, ahead, side = 0, o = {}) {
    const [x, z] = ST.at(ahead, side);
    return A.spawn(kind, x, z, { level: o.level ?? 16, aggro: o.aggro ?? false, yaw: o.yaw });
  },
  /** the bay standing `ahead` and `side` of the mark, turned `turn` from the line */
  bay(A, ahead, side, turn = 0) {
    const [x, z] = ST.at(ahead, side), h = A.g.horse;
    h.warp(x, A.ground(x, z), z, ST.H + turn);
  },
  /** the drifter in the saddle on the mark, facing down the line */
  async saddle(M, A) {
    await ST.stand(M, A, { late: true });
    ST.bay(A, 0, -1.2);
    await M.frames(6);
    A.g.horse.mount();
    await M.secs(1.6);
  },
  /**
   * Plain ground: the scrub, grass and cactus (the dresser's instanced
   * plants and clutter) are not drawn, so nothing stands between the lens and
   * the body. Rock, buildings and the ground itself stay.
   */
  bare(A) {
    const d = A.g.world && A.g.world.dresser;
    if (!d || !d.group) return;
    // (by layer: the dresser's own culling sets `visible` every frame)
    d.group.traverse((o) => { if (o.isInstancedMesh) o.layers.disable(0); });
  },
  /** keep the body drawn and the first-person arms out of a side lens while a gun is out */
  show(A) {
    const g = A.g;
    g.player.human.root.traverse((o) => o.layers.enable(0));
    const vm = g.combat.vm;
    if (vm && vm.root) vm.root.traverse((o) => o.layers.disable(0));
  },
};

const LOOK_STRIPS = (() => {
  const S = (id, title, o) => ({
    id: 'strip/' + id, name: id, title, horse: false, hud: false, n: 10, step: 4, lead: 0, views: ['l'], secs: 1, ...o,
    each(M, A) { if (o.each) o.each.call(this, M, A); if (this.show) ST.show(A); if (this.bare && window.__media.frame % 20 === 0) ST.bare(A); ST.tick(M, A); },
  });
  const pl = (A) => A.g.player;
  const v = (A) => 'v' + pl(A).speed.toFixed(1);
  // a setup: the drifter on the mark and the side lens on him
  const range = (lens = {}, o = {}) => async function (M, A) {
    // a blade or a gun of the late game needs the level to wear it
    await ST.stand(M, A, o.arm || o.foe ? { level: 16, ...o } : o);
    if (o.arm) for (const [id, slot] of o.arm) ST.arm(A, id, slot);
    if (o.stance) A.g.combat.setStance(o.stance);
    if (o.foe) this.foe = ST.foe(A, ...o.foe);
    await M.frames(o.wait ?? 30);
    if (!this.fp) ST.lens(M, A, o.who ? o.who.call(this, A) : ST.drifter(A), lens);
    await M.frames(4);
  };
  // a foe on the line north of the mark, the lens on it; it is set on the drifter when the strip starts
  const foeAt = (kind, back, lens, o = {}) => async function (M, A) {
    await ST.stand(M, A, { level: o.level ?? 16 });
    this.foe = ST.foe(A, kind, -back, 0, { level: o.level ?? 16, yaw: ST.H });
    await M.frames(20);
    this.M = M; this.lensO = lens;
    ST.lens(M, A, ST.mob(this.foe), lens);
    await M.frames(4);
  };
  const sic = async function (M, A) { this.foe.setAggro(true); await M.secs(9); };
  const foeState = function (A) { return this.foe ? this.foe.state : ''; };
  // A foe circles before it comes in, so its line at the drifter is not the
  // street's: on the frame `when` first holds the lens is swung side-on to
  // that line, and the strip starts on the next frame.
  const foeFrom = (when) => function (A) {
    const m = this.foe;
    if (!m) return false;
    if (this.turned) return true;
    if (!when(m)) return false;
    const p = A.g.player.pos;
    ST.lens(this.M, A, ST.mob(m), { ...this.lensO, heading: Math.atan2(p.x - m.wpos.x, p.z - m.wpos.z) });
    this.turned = true;
    return false;
  };
  const foeStrikes = foeFrom((m) => !!m.cur);
  const swingI = (A) => A.g.combat.swingI, swinging = (A) => A.g.combat.swinging;
  const swingTag = (A) => (swinging(A) ? 'swing' : '') + (A.g.freezeLeft > 0 ? ' stop' : '');
  // a passive target two metres off, too tough to fall: it takes the cut, flinches and stands
  const DUMMY = ['tin_cutthroat', 2.1, 0, { level: 20 }];
  const SABRE = [['sabre_presentation', 'melee']], KNIFE = [['knife_silver_bowie', 'melee']];
  const REV = [['rev_schofield', 'ranged']], LEVER = [['lever_express', 'ranged']];
  const fight = { span: 3.4, mid: 1.05, ahead: 0.9 };
  const sprint = async (M, A) => { A.hold('sprint', true); A.stick({ x: 0, y: 1 }); await M.secs(6); A.hold('sprint', false); };
  return [
    // ------------------------------------------------------------ on foot
    S('idle', 'Idle: five seconds standing', { n: 10, step: 30,
      setup: range({ span: 2.6, mid: 0.95 }), async act(M, A) { await M.secs(6); } }),
    S('walk', 'Walk: one stride at a half stick', { n: 12, step: 5, lead: 90, tag: v,
      setup: range(), async act(M, A) { A.stick({ x: 0, y: 0.46 }); await M.secs(6); } }),
    S('walk-start-stop', 'Walk: a start from rest and a stop', { n: 12, step: 6, tag: v,
      setup: range({ span: 3.2 }), async act(M, A) { A.stick({ x: 0, y: 0.46 }); await M.frames(40); A.stick(null); await M.secs(2); } }),
    S('run', 'Run: one stride at a full stick', { n: 12, step: 3, lead: 90, tag: v,
      setup: range(), async act(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(6); } }),
    S('run-start-stop', 'Run: a start from rest and a stop', { n: 12, step: 5, tag: v,
      setup: range({ span: 3.2 }), async act(M, A) { A.stick({ x: 0, y: 1 }); await M.frames(34); A.stick(null); await M.secs(2); } }),
    S('sprint', 'Sprint: one stride', { n: 12, step: 3, lead: 80, tag: v, setup: range(), act: sprint }),
    S('sprint-back', 'Sprint from behind: the coat tails', { n: 10, step: 3, lead: 80, tag: v,
      setup: range({ side: 'back', span: 2.8, mid: 1.0 }), act: sprint }),
    S('run-back', 'Run from behind: the coat tails and the hips', { n: 10, step: 4, lead: 90, tag: v,
      setup: range({ side: 'back', span: 2.8, mid: 1.0 }), async act(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(6); } }),
    S('turn', 'Run, then a hard turn to the left', { n: 12, step: 4, lead: 50, tag: v,
      setup: range({ side: 'quarter', span: 3.6, mid: 1.0 }), async act(M, A) { A.stick({ x: 0, y: 1 }); await M.frames(62); A.stick({ x: -1, y: 0 }); await M.secs(2); } }),
    S('jump', 'Jump from a run, and the landing', { n: 12, step: 5, lead: 40, tag: (A) => (pl(A).grounded ? 'ground' : 'air'),
      setup: range({ span: 4.4, mid: 1.6, fov: 32 }), async act(M, A) { A.stick({ x: 0, y: 1 }); await M.frames(43); A.hold('jump', true); await M.frames(30); A.hold('jump', false); await M.secs(2); } }),
    S('jump-stand', 'Standing jump and the landing', { n: 12, step: 5, tag: (A) => (pl(A).grounded ? 'ground' : 'air'),
      setup: range({ span: 4.4, mid: 1.6, fov: 32 }), async act(M, A) { await M.frames(3); A.hold('jump', true); await M.frames(30); A.hold('jump', false); await M.secs(2); } }),
    S('roll', 'Dodge roll from a run', { n: 12, step: 4, lead: 44, tag: (A) => pl(A).mode,
      setup: range({ span: 3.0, mid: 0.9 }), async act(M, A) { A.stick({ x: 0, y: 1 }); await M.frames(46); A.tap('dodge'); await M.secs(2); } }),
    // ------------------------------------------------------------ the blade
    S('slash-1', 'Sabre, first cut, on a target', { n: 12, step: 3, tag: swingTag,
      setup: range(fight, { arm: SABRE, stance: 'melee', foe: DUMMY }), async act(M, A) { await M.frames(2); A.tap('attack'); await M.secs(2); } }),
    S('slash-2', 'Sabre, second cut (the back-hand), on a target', { n: 12, step: 3, from: (A) => swinging(A) && swingI(A) === 1, tag: swingTag,
      setup: range(fight, { arm: SABRE, stance: 'melee', foe: DUMMY }), async act(M, A) { A.tap('attack'); await M.frames(14); A.tap('attack'); await M.secs(3); } }),
    S('slash-3', 'Sabre, third cut (the overhead), on a target', { n: 12, step: 4, from: (A) => swinging(A) && swingI(A) === 2, tag: swingTag,
      setup: range(fight, { arm: SABRE, stance: 'melee', foe: DUMMY }), async act(M, A) { A.tap('attack'); await M.frames(14); A.tap('attack'); await M.until(() => swingI(A) === 1, 120); await M.frames(10); A.tap('attack'); await M.secs(3); } }),
    S('stab', 'Knife, the third blow (the stab), on a target', { n: 12, step: 3, from: (A) => swinging(A) && swingI(A) === 2, tag: swingTag,
      setup: range(fight, { arm: KNIFE, stance: 'melee', foe: ['tin_cutthroat', 1.7, 0, { level: 20 }] }), async act(M, A) { A.tap('attack'); await M.frames(9); A.tap('attack'); await M.until(() => swingI(A) === 1, 120); await M.frames(6); A.tap('attack'); await M.secs(3); } }),
    S('combo', 'Sabre: the three cuts chained, start to finish', { n: 12, step: 8, tag: swingTag,
      setup: range(fight, { arm: SABRE, stance: 'melee', foe: DUMMY }), async act(M, A) { for (let i = 0; i < 12; i++) { A.tap('attack'); await M.frames(10); } await M.secs(2); } }),
    S('slash-air', 'Sabre, first cut, at nothing', { n: 12, step: 3,
      setup: range(fight, { arm: SABRE, stance: 'melee' }), async act(M, A) { await M.frames(2); A.tap('attack'); await M.secs(2); } }),
    S('whirl', 'Sabre skill: Whirl', { n: 12, step: 4,
      setup: range(fight, { arm: SABRE, stance: 'melee', foe: DUMMY }), async act(M, A) { await M.frames(2); A.tap('skill1'); await M.secs(2); } }),
    S('charge', 'Sabre skill: Cavalry Charge', { n: 12, step: 3,
      setup: range({ span: 3.4, mid: 1.05, ahead: 0.6 }, { arm: SABRE, stance: 'melee', foe: ['tin_cutthroat', 7, 0, { level: 20 }] }), async act(M, A) { await M.frames(2); A.tap('skill2'); await M.secs(2); } }),
    // ------------------------------------------------------------ the guns: what the player sees
    S('revolver-draw', 'Revolvers: the draw, first person', { fp: true, n: 10, step: 3,
      setup: range({}, { arm: REV }), async act(M, A) { await M.frames(2); A.tap('holster'); await M.secs(2); } }),
    S('revolver-fire', 'Revolvers: sights up, two shots, first person', { fp: true, n: 12, step: 3, lead: 30,
      setup: range({}, { arm: REV, stance: 'gun', wait: 50 }), async act(M, A) { A.tap('aim'); await M.frames(32); A.tap('attack'); await M.frames(18); A.tap('attack'); await M.secs(2); } }),
    S('revolver-reload', 'Revolvers: the reload, first person', { fp: true, n: 12, step: 9, lead: 20,
      setup: range({}, { arm: REV, stance: 'gun', wait: 50 }), async act(M, A) { A.tap('attack'); await M.frames(20); A.tap('reload'); await M.secs(3); } }),
    S('rifle-draw', 'Lever rifle: the draw, first person', { fp: true, n: 10, step: 3,
      setup: range({}, { arm: LEVER }), async act(M, A) { await M.frames(2); A.tap('holster'); await M.secs(2); } }),
    S('rifle-fire', 'Lever rifle: sights up and a shot, first person', { fp: true, n: 12, step: 3, lead: 30,
      setup: range({}, { arm: LEVER, stance: 'gun', wait: 50 }), async act(M, A) { A.tap('aim'); await M.frames(32); A.tap('attack'); await M.secs(2); } }),
    S('rifle-reload', 'Lever rifle: the reload, first person', { fp: true, n: 12, step: 9, lead: 20,
      setup: range({}, { arm: LEVER, stance: 'gun', wait: 50 }), async act(M, A) { A.tap('attack'); await M.frames(20); A.tap('reload'); await M.secs(3); } }),
    // ------------------------------------------------------------ the guns: the body (what a foe, a rider or a shadow shows)
    S('revolver-body', 'Revolver: draw, aim and two shots, the body', { show: true, n: 12, step: 4,
      setup: range({ span: 2.8, mid: 1.1, ahead: 0.3 }, { arm: REV }), async act(M, A) { await M.frames(2); A.tap('holster'); await M.frames(26); A.tap('attack'); await M.frames(12); A.tap('attack'); await M.secs(2); } }),
    S('rifle-body', 'Lever rifle: draw, aim and a shot, the body', { show: true, n: 12, step: 4,
      setup: range({ span: 2.8, mid: 1.1, ahead: 0.3 }, { arm: LEVER }), async act(M, A) { await M.frames(2); A.tap('holster'); await M.frames(28); A.tap('attack'); await M.secs(2); } }),
    // ------------------------------------------------------------ hurt
    S('hit', 'A blow taken (a Tin Hand cutthroat)', { n: 12, step: 2, from: (A) => pl(A).human.material.uniforms.uFlash.value > 0.3, tag: (A) => (A.g.freezeLeft > 0 ? 'stop' : ''),
      setup: range({ span: 3.2, mid: 1.05, ahead: 0.8 }, { foe: ['tin_cutthroat', 2.6, 0, { aggro: true }] }), async act(M, A) { await M.secs(8); } }),
    S('death', 'Death (a Tin Hand bruiser lands the last blow)', { n: 12, step: 12, from: (A) => A.g.state.dead,
      setup: range({ span: 3.4, mid: 1.05, ahead: 0.2 }, { foe: ['tin_bruiser', 2.4, 0, { aggro: true, level: 20 }] }),
      async act(M, A) { A.god(false); A.g.state.save.hp = 1; await M.secs(12); } }),
    // ------------------------------------------------------------ the horse
    S('mount', 'Mount: the vault into the saddle', { horse: true, n: 12, step: 5,
      async setup(M, A) { await ST.stand(M, A, { late: true }); ST.bay(A, 2.6, -0.2, -Math.PI / 2); await M.frames(30); ST.lens(M, A, ST.drifter(A), { span: 4.4, mid: 1.4, ahead: 1.3, track: false, fov: 32 }); await M.frames(4); },
      async act(M, A) { await M.frames(2); A.g.horse.mount(); await M.secs(3); } }),
    S('dismount', 'Dismount: the step down', { horse: true, n: 12, step: 4,
      async setup(M, A) { await ST.saddle(M, A); ST.lens(M, A, ST.drifter(A), { span: 4.4, mid: 1.4, track: false, side: 'front', fov: 32 }); await M.frames(4); },
      async act(M, A) { await M.frames(2); A.tap('mount'); await M.secs(3); } }),
    S('trot', 'The bay at a trot, ridden', { horse: true, n: 12, step: 3, lead: 150, tag: (A) => 'v' + A.g.horse.speed.toFixed(1),
      async setup(M, A) { await ST.saddle(M, A); ST.lens(M, A, ST.drifter(A), { span: 4.6, mid: 1.3, fov: 32 }); await M.frames(4); },
      async act(M, A) { A.stick({ x: 0, y: 0.6 }); await M.secs(8); } }),
    S('gallop', 'The bay at a gallop, ridden', { horse: true, n: 12, step: 2, lead: 120, tag: (A) => 'v' + A.g.horse.speed.toFixed(1),
      async setup(M, A) { await ST.saddle(M, A); ST.lens(M, A, ST.drifter(A), { span: 4.6, mid: 1.3, fov: 32 }); await M.frames(4); },
      async act(M, A) { A.hold('sprint', true); A.stick({ x: 0, y: 1 }); await M.secs(9); A.hold('sprint', false); } }),
    // ------------------------------------------------------------ other bodies
    S('townsperson', 'A townsperson walking their round', { n: 12, step: 5, natural: true,
      from: function (A) { const n = this.npc; return !!n && n.anim.speed > 0.3; },
      async setup(M, A) {
        A.kit(1); A.god();
        await A.put(M, 228, 96, Math.PI);
        // wait for somebody on a round to set off, then stand the lens beside them
        const list = A.g.rpg.npcs.list;
        let who = null;
        for (let i = 0; i < 2400 && !who; i++) {
          await M.frames(1);
          // (out on the street for choice: a boardwalk's posts stand between the lens and its walker)
          who = list.find((n) => n.anim && n.human && n.anim.speed > 0.3 && Math.hypot(n.pos.x - 228, n.pos.z - 96) < 60 && (i > 900 || Math.abs(n.pos.x - 228) < 5.5)) || null;
        }
        if (!who) throw new Error('nobody walked within forty seconds');
        this.npc = who;
        M.note('walker: ' + who.def.id);
        // far enough off that they do not turn to face the drifter
        const hd = who.yaw;
        A.place(who.pos.x - Math.sin(hd) * 14 + Math.cos(hd) * 9, who.pos.z - Math.cos(hd) * 14 - Math.sin(hd) * 9, hd);
        // the lens on the street's side of them, so the porch posts are behind, not in front
        const right = who.pos.x - Math.cos(hd) * 6;
        const side = Math.abs(right - 228) < Math.abs(who.pos.x + Math.cos(hd) * 6 - 228) ? 'right' : 'left';
        ST.lens(M, A, { pos: who.pos, human: who.human, anim: who.anim }, { span: 3.0, mid: 1.0, heading: hd, side });
        await M.frames(2);
      },
      async act(M, A) { await M.secs(5); } }),
    S('coyote-run', 'A coyote running in', { n: 12, step: 2, lead: 30, from: foeFrom((m) => m.state === 'dart'), tag: foeState,
      setup: foeAt('coyote', 17, { span: 1.9, mid: 0.5 }, { level: 3 }), act: sic }),
    S('coyote-bite', 'A coyote\'s bite', { n: 12, step: 3, from: foeStrikes, tag: foeState,
      setup: foeAt('coyote', 5, { span: 2.2, mid: 0.6, ahead: 0.5 }, { level: 3 }), act: sic }),
    S('tin-walk', 'A Tin Hand cutthroat closing in', { n: 12, step: 4, lead: 24, tag: foeState,
      setup: foeAt('tin_cutthroat', 17, { span: 3.0, mid: 1.0 }), act: sic }),
    S('tin-swing', 'A Tin Hand cutthroat\'s swing', { n: 12, step: 3, from: foeStrikes, tag: foeState,
      setup: foeAt('tin_cutthroat', 2.6, { span: 3.2, mid: 1.05, ahead: 0.9 }), act: sic }),
    S('tin-shot', 'A Tin Hand gunhand\'s shot', { n: 12, step: 4, from: foeStrikes, tag: foeState,
      setup: foeAt('tin_gunhand', 9, { span: 2.8, mid: 1.1, ahead: 0.3 }), act: sic }),
    S('tin-flinch', 'A Tin Hand cutthroat cut down: flinch, stagger and fall', { n: 12, step: 6, tag: swingTag,
      setup: range({ span: 3.4, mid: 1.05, ahead: -0.9 }, { arm: SABRE, stance: 'melee', foe: ['tin_cutthroat', 2.1, 0, { level: 9 }], who: function (A) { return ST.mob(this.foe); } }),
      async act(M, A) { for (let i = 0; i < 12; i++) { A.tap('attack'); await M.frames(10); } await M.secs(2); } }),
  ];
})();
