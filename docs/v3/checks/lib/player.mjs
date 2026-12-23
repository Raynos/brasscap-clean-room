// A player's hands on a page of lib/chrome.mjs, on the frame clock: keys, mouse
// and thumbs as the browser itself would deliver them. Nothing here touches the
// game's own objects.
const KEYS = { Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], ShiftLeft: ['Shift', 16], AltLeft: ['Alt', 18], Tab: ['Tab', 9] };
const keyOf = (code) => KEYS[code] ?? (code.startsWith('Key') ? [code[3].toLowerCase(), code.charCodeAt(3)] : code.startsWith('Digit') ? [code[5], code.charCodeAt(5)] : [code, 0]);

// (as it stands on disk now, when the seat asks for these hands afresh)
const { way } = await import('./ways.mjs?' + (import.meta.url.split('?')[1] ?? ''));

export function hands(P, o = {}) {
  const st = o.st ?? { x: P.w / 2, y: P.h / 2, touches: new Map(), draw: o.draw ?? 2, secs: 0 };
  const s = P.send;
  const H = {
    st,
    /** game seconds go by */
    async run(secs) { await P.step(Math.max(1, Math.round(secs * 60)), st.draw); st.secs += secs; },
    // ---- keyboard and mouse
    async down(code) { const [key, vk] = keyOf(code); await s('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key, windowsVirtualKeyCode: vk }); },
    async up(code) { const [key, vk] = keyOf(code); await s('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); },
    async key(code, secs = 0.08) { await H.down(code); await H.run(secs); await H.up(code); await H.run(1 / 60); },
    /** the mouse, moved by pixels over a time, as a hand does it */
    async mouse(dx, dy, secs = 0.3) {
      const n = Math.max(1, Math.round(secs * 60));
      for (let i = 0; i < n; i++) {
        st.x += dx / n; st.y += dy / n;
        await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: st.x, y: st.y, button: 'none', pointerType: 'mouse' });
        await P.step(1, st.draw);
      }
      st.secs += n / 60;
    },
    async press(button = 'left', secs = 0.08) {
      await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: st.x, y: st.y, button, clickCount: 1 });
      await H.run(secs);
      await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: st.x, y: st.y, button, clickCount: 1 });
      await H.run(1 / 60);
    },
    async click(x, y) {
      st.x = x; st.y = y;
      await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
      await H.press('left', 0.05);
    },
    // ---- thumbs
    async touch(type) { await s('Input.dispatchTouchEvent', { type, touchPoints: [...st.touches].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 12, radiusY: 12, force: 0.6 })) }); },
    async put(id, x, y) { if (!Number.isFinite(x + y)) throw new Error('a finger needs a place: ' + x + ',' + y); const was = st.touches.has(id); st.touches.set(id, { x, y }); await H.touch(was ? 'touchMove' : 'touchStart'); },
    async lift(id) { if (!st.touches.has(id)) return; st.touches.delete(id); await H.touch(st.touches.size ? 'touchMove' : 'touchEnd'); },
    /** the left thumb: x right, y forward, -1..1; (0, 0) lifts it */
    async stick(x, y, R = 62) {
      // (on the ring the game draws, where a person would put it: lower down is the tonic, once there is a fight)
      const at = st.touches.has(1) ? st.base : await P.eval(`(() => { const e = document.querySelector('.stick-ring, .stick .ring, .stick'); const r = e?.getBoundingClientRect(); return r?.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
      const [bx, by] = (st.base = at ?? [P.w * 0.22, P.h * (P.h > P.w ? 0.67 : 0.68)]);
      if (!x && !y) return H.lift(1);
      if (!st.touches.has(1)) { await H.put(1, bx, by); await P.step(1, st.draw); }
      await H.put(1, bx + x * R, by - y * R);
    },
    /** the right thumb drags the view by pixels */
    async look(dx, dy, secs = 0.35) {
      let x = P.w * 0.66, y = P.h * 0.42;
      const n = Math.max(2, Math.round(secs * 60));
      await H.put(2, x, y);
      for (let i = 0; i < n; i++) { x += dx / n; y += dy / n; await H.put(2, x, y); await P.step(1, st.draw); }
      await H.lift(2);
      st.secs += n / 60;
    },
    async tap(x, y, secs = 0.07) { await H.put(3, x, y); await H.run(secs); await H.lift(3); await H.run(1 / 60); },
    // ---- eyes, in place of a judge who cannot look sixty times a second: where the
    // nearest foe and the quest's mark are, as the picture shows them; never written to
    eyes: () => P.eval(`(() => { const g = __bc.game, e = g.gfx.camera.position, p = g.player.pos, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let f = null, b = 1e9, blow = 9; for (const m of g.mobs.list) { if (m.dead || m.burrowed) continue; const d = m.wpos.distanceTo(p); if (d > 60) continue; const t = m.landsIn(); if (m.aggro && d < 8 && t > 0 && t < blow) blow = t; if (d < b && (m.aggro || d < 22)) { b = d; f = m; } } const at = (x, y, z) => ({ yaw: w(Math.atan2(x - e.x, z - e.z) - g.cam.yaw), pitch: Math.atan2(y - e.y, Math.hypot(x - e.x, z - e.z)) - g.cam.pitch, d: Math.hypot(x - p.x, z - p.z) }); const q = g.rpg.quests.waypoints()[0]; const c = f && f.center(new __bc.THREE.Vector3()); return JSON.stringify({ foe: f && { id: f.def.id, aggro: f.aggro, hp: +(f.hp / f.maxHp).toFixed(2), ...at(c.x, c.y, c.z) }, blow, way: q && { q: q.questId, x: q.x, y: q.y, z: q.z, ...at(q.x, q.y ?? p.y, q.z) }, at: p.toArray().map((v) => +v.toFixed(1)), hp: g.state.hp, max: g.state.maxHp, dead: g.state.dead, gun: g.combat.stance === 'gun', under: !!g.mobs.underBlow, menu: !!g.hud.panelOpen, mount: g.player.mode === 'ride', n: g.mobs.list.filter((m) => m.aggro && !m.dead).length }); })()`).then(JSON.parse),
    /** turn the view by angles, as mouse or thumb: a touch of the real gain, learnt as it goes */
    async turn(yaw, pitch = 0, secs = 0.25) {
      const k = (st.gain ??= 380);
      const px = Math.max(-420, Math.min(420, -yaw * k)), py = Math.max(-160, Math.min(160, -pitch * k));
      if (Math.abs(px) + Math.abs(py) < 3) return;
      const a = await P.eval('__bc.game.cam.yaw');
      if (P.touch) await H.look(px, py, secs); else await H.mouse(px, py, secs);
      const did = Math.atan2(Math.sin(await P.eval('__bc.game.cam.yaw') - a), Math.cos(await P.eval('__bc.game.cam.yaw') - a));
      if (Math.abs(px) > 40 && Math.sign(did) === Math.sign(-px) && Math.abs(did) > 0.02) st.gain = Math.max(60, Math.min(900, 0.5 * k + 0.5 * Math.abs(px / did)));
      else if (Math.abs(px) > 40 && Math.sign(did) === Math.sign(px) && Math.abs(did) > 0.05) st.flip = (st.flip ?? 0) + 1;
    },
    async fwd(on) { if (P.touch) await H.stick(0, on ? 1 : 0); else if (on !== !!st.fwd) { st.fwd = on; await (on ? H.down('KeyW') : H.up('KeyW')); } },
    async act(name) { // by its button on a phone, by its key on a desktop
      if (!P.touch) { const K = { attack: 0, dodge: 'KeyC', jump: 'Space', skill1: 'KeyQ', skill2: 'KeyE', heal: 'KeyH', reload: 'KeyR', interact: 'KeyF', melee: 'Digit1', ranged: 'Digit2' }; return K[name] ? H.key(K[name], 0.06) : H.press('left', 0.06); }
      const b = await P.eval(`(() => { const e = [...document.querySelectorAll('.btn.b-${name}')].find((b) => b.checkVisibility({ opacityProperty: true, visibilityProperty: true })); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
      if (b) await H.tap(...b, 0.06); else if (name === 'jump') return H.act('dodge'); else return 'no such button'; // (one button is both)
    },
    /** fights what is near for so long, a quarter second behind what he sees; o.roll: share of blows rolled from */
    async fight(secs, o = {}) {
      const end = st.secs + secs;
      let warned = false, quiet = 0;
      while (st.secs < end) {
        const e = await H.eyes(), gun = o.gun ?? e.gun;
        if (e.dead) { await H.fwd(false); return { ...e, over: 'dead' }; }
        if (!e.foe || (!e.foe.aggro && !o.start)) { await H.fwd(false); quiet++; if (quiet > 8) return { ...e, over: 'nobody' }; await H.run(0.25); continue; }
        quiet = 0;
        if (e.hp < e.max * 0.45) await H.act('heal');
        if (e.blow < 0.45 && !warned && Math.random() < (o.roll ?? 0.6)) { warned = true; await H.act('dodge'); await H.run(0.2); continue; }
        if (e.blow > 0.6) warned = false;
        if (Math.abs(e.foe.yaw) > 0.25 || (gun && (Math.abs(e.foe.yaw) > 0.03 || Math.abs(e.foe.pitch) > 0.03))) await H.turn(e.foe.yaw, gun ? e.foe.pitch : 0, 0.15);
        await H.fwd(gun ? e.foe.d > 16 : e.foe.d > 1.9);
        // (a foe on the move is followed: one more small turn before the shot)
        if (gun) { const f = (await H.eyes()).foe; if (f && Math.abs(f.yaw) < 0.3 && Math.abs(f.yaw) + Math.abs(f.pitch) > 0.02) await H.turn(f.yaw, f.pitch, 0.08); }
        if (gun ? e.foe.d < 30 : e.foe.d < 2.8) await H.act('attack');
        await H.run(gun ? 0.12 : 0.28);
      }
      await H.fwd(false);
      return { ...(await H.eyes()), over: 'time' };
    },
    /** forward along a train's roofs: faces the engine, runs, jumps at the ends, fights who comes */
    async roofs(secs, say = () => {}) {
      const end = st.secs + secs;
      let last = '', stuck = 0, side = 1, caught = 0;
      const here = async () => JSON.parse(await P.eval(`(() => { const g = __bc.game, c = g.train.riding; if (!c) return 'null'; const l = g.train.toLocal(c, g.player.pos, new __bc.THREE.Vector3()); const w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); return JSON.stringify({ i: g.train.vehicles.indexOf(c), x: l.x, z: l.z, end: Math.max(...c.model.decks.map((d) => d.maxZ)), off: w(c.yaw - g.cam.yaw) }); })()`));
      while (st.secs < end) {
        const e = await H.eyes();
        if (e.dead) { await H.fwd(false); return { ...e, over: 'dead' }; }
        // (a man on the roof above is not fought from below: up first, as the glass says)
        const over = e.foe?.aggro && e.foe.d < 3.6 ? await P.eval(`(() => { const g = __bc.game; let b = 9, y = 0; for (const m of g.mobs.list) { const d = m.dead ? 9 : m.wpos.distanceTo(g.player.pos); if (m.aggro && d < b) { b = d; y = m.wpos.y - g.player.pos.y; } } return y; })()`) : 0;
        if (e.foe?.aggro && e.foe.d < 3.6 && Math.abs(over) < 1.2) { await H.fight(3); continue; }
        const f = await here();
        if (!f) { await H.run(1.2); if (!(await here())) { caught++; if (caught > 6) { await H.fwd(false); return { ...e, over: 'off the train' }; } } continue; } // (in the air over a gap)
        if (last !== f.i) { say(`car ${f.i} at ${st.secs.toFixed(0)} s, hp ${e.hp}`); last = f.i; stuck = 0; }
        if (Math.abs(f.off) > 0.1) await H.turn(f.off, 0, 0.2);
        await H.fwd(true);
        if (f.end - f.z < 1.8 && f.i < (H.st.lastEnd ?? 99)) { H.st.lastEnd = f.i; }
        else if (f.end - f.z < 1.8) { await H.act('dodge'); await H.run(0.9); continue; }
        await H.run(Math.min(0.25, Math.max(0.08, (f.end - f.z - 0.8) / 8)));
        const g2 = await here();
        stuck = g2 && g2.i === f.i && Math.abs(g2.z - f.z) < 0.15 ? stuck + 1 : 0;
        // what a person does at a crate: the jump, if the glass offers one, then round it on one side, then the other
        if (stuck === 2) { await H.act('jump'); await H.run(0.6); }
        if (stuck > 3) {
          if (P.touch) await H.stick(side, 0.15); else await H.put(side > 0 ? 'KeyD' : 'KeyA', true);
          await H.run(0.45);
          if (P.touch) await H.stick(0, 1); else await H.put(side > 0 ? 'KeyD' : 'KeyA', false);
          if (stuck % 5 === 0) side = -side;
        }
      }
      await H.fwd(false);
      return { ...(await H.eyes()), over: 'time' };
    },
    /** says what stands on the glass and matches, pressed; false if nothing does */
    async tapOn(re) {
      const l = (await H.glass()).split('\n').find((x) => re.test(x)), m = l?.match(/@(-?\d+),(-?\d+)/);
      if (!m) return false;
      if (P.touch) await H.tap(+m[1], +m[2]); else await H.click(+m[1], +m[2]);
      return true;
    },
    /** along the way a person would see (lib/ways.mjs) to the quest's mark, or `to` [x, y, z]; stops when there, for a foe, or stuck */
    async walk(secs, o = {}) {
      const end = st.secs + secs, near = o.near ?? 2;
      let path = null, held = 0, was = null, fails = 0, goal = null, lost = 0;
      const stop = async (e, over) => { await H.fwd(false); return { ...e, over }; };
      while (st.secs < end) {
        const e = await H.eyes(), at = e.at;
        if (e.dead) return stop(e, 'dead');
        if (e.menu) return stop(e, 'menu');
        if (e.foe?.aggro && e.foe.d < (o.brave ?? 14) && !o.run) return stop(e, 'foe');
        const to = o.to ?? (e.way && [e.way.x, e.way.y ?? at[1], e.way.z]);
        if (!to) return stop(e, 'no mark');
        if (Math.hypot(to[0] - at[0], to[2] - at[2]) < near && Math.abs(to[1] - at[1]) < 2) return stop(e, 'there');
        if (!path || !goal || Math.hypot(goal[0] - to[0], goal[2] - to[2]) > 2) {
          goal = to;
          path = way(at, to, near * 0.7) ?? way(at, to, near * 0.7, 4) ?? way(at, to, near + 3, 4);
          if (!path) return stop(e, 'no way');
        }
        // the farthest spot of the way that lies ahead within a stride or two
        let i = 0, bd = 1e9;
        path.forEach((p, k) => { const d = Math.hypot(p[0] - at[0], p[2] - at[2]) + Math.abs(p[1] - at[1]); if (d < bd) { bd = d; i = k; } });
        // (the map has no spot by his feet: time goes by, and after a few tries he says so; it once turned here for ever)
        if (bd > 5) { path = null; if (++lost > 4) return stop(e, 'off the map'); await H.run(0.2); continue; }
        lost = 0;
        const reach = e.mount ? 5 : 2.2;
        let k = i;
        while (k < path.length - 1 && Math.hypot(path[k][0] - at[0], path[k][2] - at[2]) < reach) k++;
        // straight on for a while? then at a run, else at a jog; the thumb steers and the view follows
        const far = path[Math.min(path.length - 1, k + 8)];
        const aim = path[k];
        const [rel, off] = JSON.parse(await P.eval(`(() => { const g = __bc.game, p = g.player.pos, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)), t = (x, z) => Math.atan2(x - p.x, z - p.z); return JSON.stringify([w(t(${aim[0]}, ${aim[2]}) - g.cam.yaw), w(t(${far[0]}, ${far[2]}) - t(${aim[0]}, ${aim[2]}))]); })()`));
        const m = Math.abs(off) < 0.25 && path.length - k > 8 ? 1 : 0.7;
        if (P.touch) {
          await H.stick(-Math.sin(rel) * m, Math.cos(rel) * m);
          if (Math.abs(rel) > 0.3) await H.look(Math.max(-60, Math.min(60, -rel * 120)), 0, 0.1); else await H.run(0.1);
        } else {
          if (Math.abs(rel) > 0.12) await H.turn(rel, 0, 0.1);
          await H.fwd(Math.abs(rel) < 1.2);
          await H.run(0.1);
        }
        held = was && Math.hypot(at[0] - was[0], at[2] - was[2]) < 0.15 ? held + 1 : 0;
        was = at;
        if (held >= 5) {
          held = 0; fails++;
          if (fails > (o.patience ?? 7)) return stop(e, 'stuck');
          if (fails > 3) await H.act('jump'); // (a rail is there for a reason: over it only when nothing else has done)
          const side = fails % 4 < 2 ? 1 : -1;
          if (P.touch) { await H.stick(side, 0.3); await H.run(0.5); await H.stick(0, 1); } else { const c = side > 0 ? 'KeyD' : 'KeyA'; await H.down(c); await H.run(0.5); await H.up(c); }
          path = null;
        }
      }
      return stop(await H.eyes(), 'time');
    },
    /** walks at the quest's mark, or a place, straight as the picture shows it; stops when met, stuck or there */
    async go(secs, o = {}) {
      const end = st.secs + secs;
      let best = 1e9, since = st.secs, was = null, still = 0, tries = 0;
      while (st.secs < end) {
        const e = await H.eyes();
        if (e.menu) { await H.fwd(false); return { ...e, over: 'menu' }; }
        // blocked: a person steps aside, further each time and to the other side, before calling it stuck
        still = was && Math.hypot(e.at[0] - was[0], e.at[2] - was[2]) < 0.6 ? still + 1 : 0; was = e.at;
        if (still >= 1 && !o.straight) {
          const way = tries % 2 ? -1 : 1, long = 0.5 + 0.45 * Math.floor(tries / 2); tries++;
          if (P.touch) { await H.stick(way, 0.25); await H.run(long); await H.stick(0, 1); }
          else { const k = way > 0 ? 'KeyD' : 'KeyA'; await H.down(k); await H.run(long); await H.up(k); }
          still = 0; was = null; continue;
        }
        let w = e.way;
        if (o.to) { const [x, z] = o.to; const y = await P.eval(`(() => { const g = __bc.game, c = g.gfx.camera.position; return Math.atan2(${x} - c.x, ${z} - c.z) - g.cam.yaw; })()`); w = { yaw: Math.atan2(Math.sin(y), Math.cos(y)), d: Math.hypot(x - e.at[0], z - e.at[2]) }; }
        if (e.dead) { await H.fwd(false); return { ...e, over: 'dead' }; }
        if (e.foe?.aggro && e.foe.d < 16 && !o.run) { await H.fwd(false); return { ...e, over: 'foe' }; }
        if (!w) { await H.fwd(false); return { ...e, over: 'no mark' }; }
        if (w.d < (o.near ?? 3)) { await H.fwd(false); return { ...e, over: 'there' }; }
        if (w.d < best - 1) { best = w.d; since = st.secs; } else if (st.secs - since > (o.patience ?? 5)) { await H.fwd(false); return { ...e, over: 'stuck' }; }
        if (Math.abs(w.yaw) > 0.12) await H.turn(w.yaw, 0, 0.2);
        await H.fwd(true);
        await H.run(0.5);
      }
      await H.fwd(false);
      return { ...(await H.eyes()), over: 'time' };
    },
    /** reads a talk through at a reader's pace and takes what is offered; says every line */
    async talk(say = () => {}, o = {}) {
      const hit = (x, y) => (P.touch ? H.tap(x, y) : H.click(x, y));
      let was = '';
      for (let i = 0; i < 60; i++) {
        const g = JSON.parse(await P.eval(`(() => { const d = document.querySelector('.pn-dlg.on, .pn-dlg'); const see = (e) => e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 2; if (!see(d)) return 'null'; const b = [...document.querySelectorAll('.pn-dlg button, .pn-dlg .pb, .pn-dlg [role=button]')].filter(see).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute('aria-label') || '').trim(), c: String(e.className), x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); const r = d.getBoundingClientRect(); return JSON.stringify({ text: d.innerText.replace(/\\s+/g, ' ').slice(0, 420), b, typing: /typing/.test(d.className), x: r.left + r.width / 2, y: r.top + r.height * 0.45 }); })()`));
        if (!g) return 'shut';
        if (g.typing) { await H.run(0.5); continue; }
        if (g.text !== was) { say('  | ' + g.text); was = g.text; await H.run(Math.min(3, 0.6 + g.text.length / 40)); }
        const yes = g.b.find((b) => /accept|take the|take it|claim|collect|turn in|done|ride|yes|equip/i.test(b.t) && !/trade|leave|close/i.test(b.t)) ?? g.b.find((b) => /gold|primary|pri/.test(b.c));
        // (a reward to choose: one of the rows first, the last unless o.take says which)
        const rows = JSON.parse(await P.eval(`JSON.stringify([...document.querySelectorAll('.pn-dlg .row.ri')].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }))`));
        if (rows.length > 1 && !st.chose) { st.chose = true; const r = rows[o.take ?? rows.length - 1]; await hit(r[0], r[1]); await H.run(0.6); continue; }
        if (rows.length < 2) st.chose = false;
        if (yes) { say('  > ' + yes.t); await hit(yes.x, yes.y); await H.run(0.8); was = ''; continue; }
        const pick = g.b.filter((b) => !/trade|leave|close|ghost/i.test(b.t + b.c));
        if (pick.length) { say('  ? ' + pick.map((b) => b.t).join(' / ')); await hit(pick[0].x, pick[0].y); } else await hit(g.x, g.y);
        await H.run(0.5);
      }
      return 'long';
    },
    /** what is on the glass that can be read or pressed, with where it is: for somebody who cannot see the picture well enough to aim */
    glass: () => P.eval(`(() => { const out = []; const W = innerWidth, H = innerHeight; for (const e of document.querySelectorAll('#ui *, body > *')) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue; const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' '); const act = e.matches('button, .btn, .mb, [data-act], [role=button], input, .prompt'); if (!own && !act) continue; if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; let op = 1; for (let p = e; p; p = p.parentElement) op *= +getComputedStyle(p).opacity; if (op < 0.1) continue; out.push((act ? '*' : ' ') + (own || e.getAttribute('aria-label') || e.className).slice(0, 90) + ' @' + Math.round(r.left + r.width / 2) + ',' + Math.round(r.top + r.height / 2)); } return out.join('\\n'); })()`),
  };
  return H;
}
