// Fights a boss with a thumb: everything it does goes through the page's own
// touch controls (pointer events on the stick, the look zone and the drawn
// buttons, wherever they are and whatever covers them), a decision every tenth
// of a second and a quarter of a second to react. It reads the game to aim and
// to see a blow coming, as a player reads the screen; it never writes to it
// (but see `undying`). It does not check for a wall between it and its mark.
// { person: 1 } gives it a person's hands: it aims at where its mark was 0.35 to 0.5 s ago, two shots in five
// go wide, it reads a blow as late, one dodge in four fails, its finger is slower, and every ten seconds it looks away.
// Paste into the page, then:
//   __fight.begin('boss_deacon', { arms: 'mix', dodge: 0.75, leash: [x, z, r] })
//   __fight.tick()     // once a frame
//   __fight.report()   // how long, how much of it she could not be hit, every warning's length
(() => {
  const { game: g, bus, THREE } = window.__bc;
  const Q = { t0: g.time, met: -1, won: -1, died: -1, taken: 0, hits: 0, rolls: 0, shots: 0, landed: 0, onBody: 0, hitAt: -1, swings: 0, tonics: 0, drunk: 0, hid: 0, up: 0, gap: 0, gapMax: 0, tells: {}, immune: false, log: [], path: [], falls: 0, deaths: 0, off: 0, leaps: 0, where: '' };
  let bellT = 0, barrelT = 0, upT = 0, blindT = 0, leapt = -9, leaps = true;
  let BOSS = '';
  let o = {};
  let n = 0;
  let last = g.state.hp;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const pe = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y }));
  const under = (x, y) => document.elementFromPoint(x, y) || document.body;

  // (outside the nave and the Deacon in it: round by the great door, as anybody would. It walked at the wall between
  // them for a hundred seconds.) places/mission-top.ts has the measures.
  const toNave = (p, q) => {
    const inside = (v) => v.x > 85.8 && v.x < 102 && v.z > 215 && v.z < 223.6;
    if (inside(p) || !inside(q)) return null;
    const at = p.x < 84.6 ? (Math.abs(p.z - 219.2) < 0.9 ? [89, 219.2] : [83, 219.2]) : Math.abs(p.z - 219.2) < 1 && p.x < 87 ? [89, 219.2] : p.z < 219 ? (p.z > 212.6 ? [p.x - 0.5, 211.8] : [83.4, 212]) : p.z < 226.4 ? [p.x - 0.5, 227] : [83.4, 226.8];
    const x = at[0] - p.x, z = at[1] - p.z, k = Math.hypot(x, z) || 1;
    return [x / k, z / k];
  };

  // down the well after him, as the line on the glass says: out by the door, round to the garth, and the prompt at the ring
  const toWell = (p) => {
    if (p.y < 333) return null;
    const inside = p.x > 85.8 && p.x < 102 && p.z > 215 && p.z < 223.6;
    const at = inside ? (Math.abs(p.z - 219.2) < 1 ? [83, 219.2] : p.x < 88 ? [87.5, 219.2] : [p.x - 1, 219.2])
      : p.x < 88 && p.z < 226 ? [83.4, p.x < 84.4 ? 228 : p.z] : [91.6, 241];
    const x = at[0] - p.x, z = at[1] - p.z, k = Math.hypot(x, z) || 1;
    return [x / k, z / k];
  };

  // ---- the left thumb
  const stick = { on: false, x: 0, y: 0, el: null };
  const move = (sx, sy) => {
    const still = Math.hypot(sx, sy) < 0.1;
    if (!stick.on) {
      if (still) return;
      // (where the ring is drawn: lower down is the tonic's button, and a thumb resting on that held it
      // down from the first step, so that not one of her tonics was drunk)
      stick.x = 95;
      stick.y = innerHeight - 287;
      stick.el = under(stick.x, stick.y);
      if (stick.el.closest('[data-act]')) Q.log.push(`${at()} THE STICK IS ON A BUTTON: ${stick.el.closest('[data-act]').dataset.act}`);
      pe(stick.el, 'pointerdown', stick.x, stick.y, 11);
      stick.on = true;
    }
    if (still) {
      pe(stick.el, 'pointerup', stick.x, stick.y, 11);
      stick.on = false;
      return;
    }
    const R = document.querySelector('.stick-ring').getBoundingClientRect().width * 0.45;
    pe(stick.el, 'pointermove', stick.x + sx * R, stick.y - sy * R, 11);
  };

  // ---- the right: a drag, or a tap on a button
  const drag = { on: false, x: 0, y: 0, el: null };
  const look = (yaw, pitch) => {
    const dx = Math.max(-26, Math.min(26, -wrap(yaw - g.cam.yaw) * 75));
    const dy = Math.max(-20, Math.min(20, -(pitch - g.cam.pitch) * 75));
    if (Math.abs(dx) + Math.abs(dy) < 0.4) return;
    if (drag.on && (drag.x < 60 || drag.x > innerWidth - 90 || drag.y < 220 || drag.y > innerHeight - 420)) {
      pe(drag.el, 'pointerup', drag.x, drag.y, 12);
      drag.on = false;
    }
    if (!drag.on) {
      drag.x = innerWidth * 0.45;
      drag.y = innerHeight * 0.38;
      drag.el = under(drag.x, drag.y);
      pe(drag.el, 'pointerdown', drag.x, drag.y, 12);
      drag.on = true;
    }
    drag.x += dx;
    drag.y += dy;
    pe(drag.el, 'pointermove', drag.x, drag.y, 12);
  };
  const held = [];
  let nextId = 20;
  const tap = (act, frames = 3) => tapAny(document.querySelectorAll(`[data-act="${act}"]`), frames);
  const tapAny = (els, frames = 3) => {
    for (const b of els) {
      const r = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      if (r.width < 8 || cs.visibility === 'hidden' || cs.display === 'none') continue;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const el = under(x, y);
      if (el !== b && !b.contains(el)) continue; // covered: a thumb could not press it either
      const id = nextId++;
      pe(el, 'pointerdown', x, y, id);
      held.push({ el, x, y, id, n: frames });
      return true;
    }
    return false;
  };

  const at = () => `${(g.time - Q.t0).toFixed(0)}s`;
  bus.on('banner', (e) => Q.log.push(`${at()} ${e.title}`));
  bus.on('toast', (e) => Q.log.push(`${at()} "${e.text}"`));
  // (drunk, not only tapped for: the bottle has a wait on it)
  bus.on('sfx', (e) => {
    if (e.name === 'drink') Q.drunk++;
  });
  bus.on('enemy:damaged', (e) => {
    if (e.defId === BOSS) Q.landed++;
    // (a shotgun's pellets are one shot)
    if (g.time - Q.hitAt > 0.06) Q.onBody++;
    Q.hitAt = g.time;
  });
  bus.on('enemy:killed', (e) => {
    if (e.defId === BOSS && Q.won < 0) Q.won = g.time;
  });

  const c = new THREE.Vector3();
  const hand = { foe: null, trail: [], from: 0, slow: 0.42, wide: 0, away: false, next: 0 };
  let side = 1;
  let warnT = 0;
  let react = 0.25;
  let rolled = 0;
  let healAt = 0;
  let baitT = 0;
  const seen = new Map();

  const tick = () => {
    n++;
    if (n % 600 === 1) Q.path.push(`${g.player.pos.x.toFixed(0)},${g.player.pos.y.toFixed(0)},${g.player.pos.z.toFixed(0)}`);
    for (let i = held.length - 1; i >= 0; i--) {
      const h = held[i];
      if (--h.n > 0) continue;
      pe(h.el, 'pointerup', h.x, h.y, h.id);
      held.splice(i, 1);
    }
    const pl = g.player;
    const hp = g.state.hp;
    if (hp < last) {
      Q.taken += last - hp;
      Q.hits++;
    }
    last = hp;
    if (g.state.dead) {
      if (Q.died < 0) Q.died = g.time;
      move(0, 0);
      return;
    }
    const boss = BOSS === '*' ? nearest() : g.mobs.list.find((m) => m.def.id === BOSS && !m.dead);
    if (boss && Q.met < 0 && (boss.aggro || boss.camp === 'queen')) Q.met = g.time;
    if (Q.met >= 0 && Q.won < 0 && boss) {
      if (boss.burrowed || boss.invulnerable) {
        Q.hid++;
        Q.gap++;
        Q.gapMax = Math.max(Q.gapMax, Q.gap / 60);
      } else {
        Q.up++;
        Q.gap = 0;
      }
    }
    // the warning each kind of blow really gives: from the first sign of it to when it lands
    for (const m of g.mobs.list) {
      const cur = m.cur;
      if (m.dead || seen.get(m.uid) === cur) continue;
      seen.set(m.uid, cur);
      if (!cur) continue;
      const k = `${m.def.id.replace(/^(boss|tin|elite)_/, '')}.${cur.kind}${cur.anim ? '.' + cur.anim : ''}`;
      const w = m.landsIn();
      if (Number.isFinite(w)) Q.tells[k] = Math.min(Q.tells[k] ?? 9, w);
    }

    // ---- who to look at
    let foe = null;
    let best = 1e9;
    for (const m of g.mobs.list) {
      if (m.dead || m.burrowed || m.invulnerable) continue;
      if (m !== boss ? !m.aggro : boss.mem.below === 1 && pl.pos.y > 333) continue;
      const d = m.wpos.distanceTo(pl.pos) + (m === boss ? 0 : 5);
      if (d < best && (m === boss || d < 40)) {
        best = d;
        foe = m;
      }
    }
    // (the Deacon's bells: what the line on the glass says to shoot, once it has been read)
    const well = BOSS === 'boss_deacon' ? g.systems.find((s) => s.gong && s.follow) : null;
    const down = well?.state === 'below' && pl.pos.y < 333;
    const bells = BOSS !== 'boss_deacon' ? [] : down ? (well.rings <= 0 ? [{ pos: { x: well.gong.pos.x, y: well.gong.pos.y + 0.42, z: well.gong.pos.z } }] : []) : g.systems.find((s) => Array.isArray(s.bells))?.bells.filter((b) => b.tolling) ?? [];
    bellT = bells.length ? bellT + 1 / 60 : 0;
    const clear = (q) => g.physics.lineOfSight(g.gfx.camera.position, q);
    const bell = bellT > (o.person ? 2.5 : 0.5) ? bells.map((b) => new __bc.THREE.Vector3(b.pos.x, b.pos.y - 0.42, b.pos.z)).filter(clear).sort((a, b) => a.distanceTo(pl.pos) - b.distanceTo(pl.pos))[0] : null;
    if (bell) {
      const e = g.gfx.camera.position;
      hand.away = false;
      const w = o.person && Q.shots > 4 ? hand.wide * 0.08 : 0;
      look(Math.atan2(bell.x - e.x, bell.z - e.z) + w, Math.atan2(bell.y - e.y, Math.hypot(bell.x - e.x, bell.z - e.z)));
    } else if (foe) {
      foe.center(c);
      if (o.person) {
        // where they were when the eye last caught up, a wide one now and then, and a look about every ten seconds
        const h = hand;
        if (h.foe !== foe) Object.assign(h, { foe, trail: [], from: g.time });
        h.trail.push([g.time, c.x, c.y, c.z]);
        while (h.trail.length > 1 && h.trail[1][0] <= g.time - h.slow) h.trail.shift();
        // (the hand keeps going the way the eye last saw them go: it is late when they turn, not all the time.
        // Aimed at the bare old place, 5 shots in 48 were on the Deacon.)
        const [t0, x0, y0, z0] = h.trail[0];
        const [t1, x1, , z1] = h.trail[Math.min(6, h.trail.length - 1)];
        const on = t1 > t0 ? (g.time - t0) / (t1 - t0) : 0;
        c.x = x0 + (x1 - x0) * on;
        c.y = y0;
        c.z = z0 + (z1 - z0) * on;
        const away = g.time % 10 < 0.9;
        const d = Math.max(1, Math.hypot(c.x - pl.pos.x, c.z - pl.pos.z));
        const off = (h.wide ? (h.wide * ((foe.radius ?? 0.5) + 0.8)) / d : 0) + (away ? 1.2 : 0);
        const s = Math.sin(off), k = Math.cos(off), rx = c.x - pl.pos.x, rz = c.z - pl.pos.z;
        c.x = pl.pos.x + rx * k + rz * s;
        c.z = pl.pos.z + rz * k - rx * s;
        h.away = away || g.time < h.from + h.slow;
      }
      const e = g.gfx.camera.position;
      look(Math.atan2(c.x - e.x, c.z - e.z), Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z)));
    }
    if (n % 6) return;

    // ---- a tenth of a second at a time: what to do about it
    const y = g.cam.yaw;
    const go = (wx, wz) => move(-(wx * Math.cos(y) - wz * Math.sin(y)), wx * Math.sin(y) + wz * Math.cos(y));
    if (well?.state === 'below' && !down) {
      const p = g.hud.promptEl;
      if (p.classList.contains('on') && /down the well/.test(g.hud.promptText.textContent)) return void (n % 30 === 0 && tapAny([p.querySelector('.k') ?? p], 12));  // (the words cover no button: the hand beside them is the thing to press)
      const w = toWell(pl.pos);
      look(Math.atan2(w[0], w[1]), -0.1);
      return go(w[0], w[1]);
    }
    const rd = g.train.riding;
    if (o.train) {
      // how they left the train, if they do
      if (rd) {
        g.train.toLocal(rd, pl.pos, c);
        Q.where = `car ${g.train.vehicles.indexOf(rd)} x ${c.x.toFixed(1)} z ${c.z.toFixed(1)} (${rd.rear.toFixed(1)}..${rd.front.toFixed(1)}) ${pl.mode} shove ${pl.impulse.length().toFixed(1)} rolled ${(g.time - rolled).toFixed(1)}s ago`;
        Q.off = 0;
      } else {
        Q.falls++;
        if (++Q.off === 12) Q.log.push(`${at()} OFF THE TRAIN from ${Q.where}`);
      }
    }
    for (const m of g.mobs.list) if (m.def.id === BOSS && !m.dead) Q.left = m.hp / m.maxHp;
    if (boss && !boss.dead && boss.invulnerable !== Q.immune) {
      Q.immune = boss.invulnerable;
      const w = (v) => `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}`;
      Q.log.push(`${at()} ${Q.immune ? 'BOSS GOES HOME' : 'boss is back'} at ${w(boss.wpos)}, me ${w(g.player.pos)}, ${boss.wpos.distanceTo(boss.home).toFixed(1)} m from home of ${boss.def.leash}, last saw me ${(boss.time - (boss.mem.seen ?? boss.time)).toFixed(0)} s ago, health ${(boss.hp / boss.maxHp).toFixed(2)}`);
    }
    let soon = g.mobs.underBlow ? 0.5 : 9;
    for (const m of g.mobs.list) {
      if (m.dead || !m.aggro) continue;
      const t = m.landsIn();
      const d = m.wpos.distanceTo(pl.pos);
      const far = m.cur && /spit|shot|throw|leap|swoop|charge/.test(m.cur.kind);
      if (t < 0.6 && (far || d < Math.max((m.def.range || 2) + 2.5, 4))) soon = Math.min(soon, t);
    }
    warnT = soon < 9 ? warnT + 0.1 : 0;
    if (!warnT) react = o.person ? 0.35 + Math.random() * 0.15 : 0.25;
    if (soon < 9 && warnT > react && g.time > rolled + 0.7 && (soon < 0.45 || g.mobs.underBlow)) {
      rolled = g.time;
      if (Math.random() < (o.person ? 0.75 : (o.dodge ?? 0.75))) {
        if (rd) {
          // along the roofs, toward whichever end of the car is farther
          g.train.toLocal(rd, pl.pos, c);
          // (never forward off the engine's cab: that way is a round boiler, and the ground)
          const k = rd === g.train.vehicles[0] || c.z > (rd.front + rd.rear) / 2 ? -1 : 1;
          go(Math.sin(rd.yaw) * k, Math.cos(rd.yaw) * k);
        } else {
          side = -side;
          go(Math.sin(y + (side * Math.PI) / 2), Math.cos(y + (side * Math.PI) / 2));
        }
        if (tap('dodge')) Q.rolls++;
        return;
      }
    }
    if (pl.mode === 'roll') return;
    // Bess's barrels: over them, on the one button
    if (rd && g.trainFight?.barrels.coming(pl.pos)) {
      if (!barrelT) leaps = Math.random() < (o.person ? 0.75 : 1);
      barrelT += 0.1;
      if (leaps && barrelT > (o.person ? 0.55 : 0.4) && g.time > leapt + 1) {
        leapt = g.time;
        if (tap('jump') || tap('dodge')) Q.leaps++;
      }
    } else barrelT = 0;
    // Crowe behind his plate: what the line on the glass says to do (for a person, once it has been read)
    if (boss && boss.mem.vent > 0 && !(boss.openT > 0)) {
      baitT += 0.1;
      const posts = g.systems.find((s) => s.posts && s.stumps)?.posts.filter((p) => !p.down) ?? [];
      const p = posts.sort((a, b) => Math.hypot(a.x - pl.pos.x, a.z - pl.pos.z) - Math.hypot(b.x - pl.pos.x, b.z - pl.pos.z))[0];
      if (p && baitT > (o.person ? 2.5 : 0.5)) {
        const dx = p.x - boss.wpos.x, dz = p.z - boss.wpos.z, d = Math.hypot(dx, dz) || 1;
        const tx = p.x + (dx / d) * 2 - pl.pos.x, tz = p.z + (dz / d) * 2 - pl.pos.z, k = Math.hypot(tx, tz);
        if (k > 0.5) go(tx / k, tz / k);
        else move(0, 0);
        return;
      }
    } else baitT = 0;
    // she has gone up on a roof: up the ladder after her, when the glass offers it
    upT = rd && boss && boss.wpos.y - pl.pos.y > 1.6 ? upT + 0.1 : 0;
    if (upT > (o.person ? 1.5 : 0.5)) {
      const p = g.hud.promptEl;
      if (p.classList.contains('on') && /Climb up/.test(g.hud.promptText.textContent) && tapAny([p])) {
        Q.climbs = (Q.climbs ?? 0) + 1;
        upT = -1;
        return;
      }
    }
    if (hp < g.state.maxHp * (o.drink ?? 0.5) && g.time > healAt) {
      healAt = g.time + 1.5;
      if (tap('heal')) Q.tonics++;
    }
    if (rd) {
      // stay on the middle of the roof
      g.train.toLocal(rd, pl.pos, c);
      // along the cars to her when she is far or hidden: up the ladder where the glass offers it, over the gaps
      const me = c.z, mx = c.x;
      let walk = false;
      if (boss) {
        const e = g.gfx.camera.position, q = boss.center(new __bc.THREE.Vector3()), away = boss.wpos.distanceTo(pl.pos);
        const k = Math.max(0, 1 - (boss.radius + 0.5) / q.distanceTo(e));
        walk = away > 11 || (away > 4 && !clear(q.sub(e).multiplyScalar(k).add(e)));
        blindT = walk ? blindT + 0.1 : 0;
        walk = blindT > (o.person ? 1 : 0.4);
        if (walk) {
          g.train.toLocal(rd, boss.wpos, c);
          const w = c.z > me ? 1 : -1, end = w > 0 ? rd.front - me : me - rd.rear;
          const p = g.hud.promptEl;
          if (end < 1.4 && p.classList.contains('on') && /Climb up/.test(g.hud.promptText.textContent) && g.time > leapt + 1.5) {
            leapt = g.time;
            if (tapAny([p])) Q.climbs = (Q.climbs ?? 0) + 1;
          } else if (end < 0.8 && g.time > leapt + 1.5) {
            leapt = g.time;
            tap('jump') || tap('dodge');
          }
          const sx = Math.max(-0.6, Math.min(0.6, -mx)), sz = w * 0.9;
          go(Math.sin(rd.yaw) * sz + Math.cos(rd.yaw) * sx, Math.cos(rd.yaw) * sz - Math.sin(rd.yaw) * sx);
        }
        c.x = mx;
      }
      if (walk) void 0;
      else if (Math.abs(c.x) > 0.5) go(-Math.sign(c.x) * Math.cos(rd.yaw) * 0.5, Math.sign(c.x) * Math.sin(rd.yaw) * 0.5);
      else move(0, 0);
    }
    if (!foe) {
      if (!rd) move(0, 0);
      return;
    }
    const d = foe.wpos.distanceTo(pl.pos);
    const gunOut = g.combat.stance === 'gun';
    const wantGun = !!bell || o.arms === 'gun' || (o.arms !== 'blade' && (d > 6 || (gunOut && d > 3.2)));
    if (wantGun !== gunOut) {
      if (n % 30 === 0) tap('holster');
      return;
    }
    const home = down ? null : o.leash;
    if (!rd) {
      const k = home ? Math.hypot(home[0] - pl.pos.x, home[1] - pl.pos.z) : 0;
      const back = BOSS === 'boss_deacon' ? toNave(pl.pos, boss.wpos) : null;
      if (back) {
        look(Math.atan2(back[0], back[1]), -0.05);
        return go(back[0], back[1]);
      }
      if (home && k > home[2]) go((home[0] - pl.pos.x) / k, (home[1] - pl.pos.z) / k);
      else if (wantGun) {
        if (Math.random() < 0.06) side = -side;
        move(side * 0.6, d > 18 ? 0.8 : d < 7 ? -0.8 : 0);
      } else move(0, d > 1.9 ? 0.95 : 0);
    }
    // (a press while she is loading fires what is home and drops the rest: with a finger tapping all the time she had
    // one round in the gun from the first empty to the last)
    if (wantGun && g.combat.loading) return;
    // (nobody shoots at a wall because there is a man behind it: he goes to where he can see him)
    if (wantGun && !bell) {
      foe.center(c);
      const e = g.gfx.camera.position, k = Math.max(0, 1 - ((foe.radius ?? 0.5) + 0.5) / c.distanceTo(e));
      if (!clear(c.sub(e).multiplyScalar(k).add(e))) {
        if (!rd) move(side * 0.4, 0.8);
        return;
      }
    }
    if (o.person) {
      if (hand.away) return;
      if (wantGun && n % 24) return;
    }
    if (wantGun ? n % 12 === 0 : d < 3.2 + (foe.radius ?? 0)) {
      if (tap('attack')) {
        if (wantGun) Q.shots++;
        else Q.swings++;
        // (the next one: wide, if more than three in five have been on the body so far)
        if (o.person) Object.assign(hand, { wide: (Q.shots > 4 ? Q.onBody / Q.shots > 0.6 : Math.random() < 0.4) ? (Math.random() < 0.5 ? -1 : 1) : 0, slow: 0.35 + Math.random() * 0.15 });
      }
    }
    if (foe === boss && n % 60 === 0) tap(n % 120 ? 'skill1' : 'skill2');
  };

  const report = () => {
    const b = g.mobs.list.find((m) => m.def.id === BOSS);
    const end = Q.won >= 0 ? Q.won : Q.died >= 0 ? Q.died : g.time;
    return JSON.stringify({
      boss: BOSS,
      result: Q.won >= 0 ? 'won' : Q.died >= 0 ? 'died' : 'open',
      seconds: Q.met < 0 ? -1 : Math.round(end - Q.met),
      // (their health when last seen up: a boss put away after a death is not a boss beaten)
      left: Q.won >= 0 ? 0 : +(Q.left ?? 1).toFixed(3),
      hidden: +(Q.hid / (Q.hid + Q.up || 1)).toFixed(2),
      longestHidden: +Q.gapMax.toFixed(1),
      wouldHaveDied: Q.deaths,
      taken: Q.taken,
      hits: Q.hits,
      hp: `${g.state.hp}/${g.state.maxHp}`,
      leaps: Q.leaps, climbs: Q.climbs, drunk: Q.drunk, tonics: Q.tonics,
      rolls: Q.rolls,
      shots: Q.shots,
      landed: Q.landed,
      // (shots that hit anyone, of all shots: a person's hands should be near 0.6)
      share: +(Q.onBody / (Q.shots || 1)).toFixed(2),
      person: !!o.person,
      swings: Q.swings,
      offTrain: +(Q.falls / 10).toFixed(1),
      d: b ? Math.round(b.wpos.distanceTo(g.player.pos)) : -1,
      // (where it stood each ten seconds: a bot in a cleft is no measure of a boss)
      path: Q.path.join(' '),
      tells: Object.fromEntries(Object.entries(Q.tells).map(([k, v]) => [k, +v.toFixed(2)])),
      log: Q.log.splice(0),
    });
  };
  const begin = (id, opts) => {
    BOSS = id;
    o = opts || {};
    // The one thing it may write, and only when asked ({ undying: 1 }): a blow that would have killed fills
    // them up again and is counted, so a boss's length is learnt apart from how long the bot lasts.
    if (o.undying) {
      const hurt = g.state.damage.bind(g.state);
      g.state.damage = (k, ...r) => {
        if (k < g.state.hp - 1) return hurt(k, ...r);
        Q.deaths++;
        // (and what everybody was at: which move it was that killed)
        Q.log.push(`${at()} WOULD HAVE DIED of ${k}, boss ${(Q.left ?? 1).toFixed(2)}: ${g.mobs.list.filter((m) => m.aggro && !m.dead).map((m) => `${m.def.id} ${m.cur ? m.cur.kind + '.' + (m.cur.anim ?? '') : m.lastAttack ?? '-'}`).join(', ')}`);
        // (`state.hp` can only be read: written to, it says nothing and does nothing)
        g.state.save.hp = last = g.state.maxHp;
        return hurt(1, ...r);
      };
    }
    Q.t0 = g.time;
    return 'ready';
  };
  // ('*': whoever is after her and nearest, for a fight that is not one foe's)
  const nearest = () => g.mobs.list.filter((m) => m.aggro && !m.dead && m.targetable).sort((a, b) => a.wpos.distanceToSquared(g.player.pos) - b.wpos.distanceToSquared(g.player.pos))[0];
  window.__fight = { begin, tick, report, over: () => Q.won >= 0 || Q.died >= 0, Q };
  return 'ok';
})();
