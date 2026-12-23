// Fights a boss with a thumb: everything it does goes through the page's own
// touch controls (pointer events on the stick, the look zone and the drawn
// buttons, wherever they are and whatever covers them), a decision every tenth
// of a second and a quarter of a second to react. It reads the game to aim and
// to see a blow coming, as a player reads the screen; it never writes to it
// (but see `undying`). It does not check for a wall between it and its mark.
// Paste into the page, then:
//   __fight.begin('boss_deacon', { arms: 'mix', dodge: 0.75, leash: [x, z, r] })
//   __fight.tick()     // once a frame
//   __fight.report()   // how long, how much of it she could not be hit, every warning's length
(() => {
  const { game: g, bus, THREE } = window.__bc;
  const Q = { t0: g.time, met: -1, won: -1, died: -1, taken: 0, hits: 0, rolls: 0, shots: 0, swings: 0, tonics: 0, drunk: 0, hid: 0, up: 0, gap: 0, gapMax: 0, tells: {}, log: [], falls: 0, deaths: 0, off: 0, where: '' };
  let BOSS = '';
  let o = {};
  let n = 0;
  let last = g.state.hp;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const pe = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y }));
  const under = (x, y) => document.elementFromPoint(x, y) || document.body;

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
  const tap = (act, frames = 3) => {
    for (const b of document.querySelectorAll(`[data-act="${act}"]`)) {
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
  bus.on('enemy:killed', (e) => {
    if (e.defId === BOSS && Q.won < 0) Q.won = g.time;
  });

  const c = new THREE.Vector3();
  let side = 1;
  let warnT = 0;
  let rolled = 0;
  let healAt = 0;
  const seen = new Map();

  const tick = () => {
    n++;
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
      if (m !== boss && !m.aggro) continue;
      const d = m.wpos.distanceTo(pl.pos) + (m === boss ? 0 : 5);
      if (d < best && (m === boss || d < 40)) {
        best = d;
        foe = m;
      }
    }
    if (foe) {
      foe.center(c);
      const e = g.gfx.camera.position;
      look(Math.atan2(c.x - e.x, c.z - e.z), Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z)));
    }
    if (n % 6) return;

    // ---- a tenth of a second at a time: what to do about it
    const y = g.cam.yaw;
    const go = (wx, wz) => move(-(wx * Math.cos(y) - wz * Math.sin(y)), wx * Math.sin(y) + wz * Math.cos(y));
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
    let soon = g.mobs.underBlow ? 0.5 : 9;
    for (const m of g.mobs.list) {
      if (m.dead || !m.aggro) continue;
      const t = m.landsIn();
      const d = m.wpos.distanceTo(pl.pos);
      const far = m.cur && /spit|shot|throw|leap|swoop|charge/.test(m.cur.kind);
      if (t < 0.6 && (far || d < Math.max((m.def.range || 2) + 2.5, 4))) soon = Math.min(soon, t);
    }
    warnT = soon < 9 ? warnT + 0.1 : 0;
    if (soon < 9 && warnT > 0.25 && g.time > rolled + 0.7 && (soon < 0.45 || g.mobs.underBlow)) {
      rolled = g.time;
      if (Math.random() < (o.dodge ?? 0.75)) {
        if (rd) {
          // along the roofs, toward whichever end of the car is farther
          g.train.toLocal(rd, pl.pos, c);
          const k = c.z > (rd.front + rd.rear) / 2 ? -1 : 1;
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
    if (hp < g.state.maxHp * (o.drink ?? 0.5) && g.time > healAt) {
      healAt = g.time + 1.5;
      if (tap('heal')) Q.tonics++;
    }
    if (rd) {
      // stay on the middle of the roof
      g.train.toLocal(rd, pl.pos, c);
      if (Math.abs(c.x) > 0.5) go(-Math.sign(c.x) * Math.cos(rd.yaw) * 0.5, Math.sign(c.x) * Math.sin(rd.yaw) * 0.5);
      else move(0, 0);
    }
    if (!foe) {
      if (!rd) move(0, 0);
      return;
    }
    const d = foe.wpos.distanceTo(pl.pos);
    const gunOut = g.combat.stance === 'gun';
    const wantGun = o.arms === 'gun' || (o.arms !== 'blade' && (d > 6 || (gunOut && d > 3.2)));
    if (wantGun !== gunOut) {
      if (n % 30 === 0) tap('holster');
      return;
    }
    const home = o.leash;
    if (!rd) {
      const k = home ? Math.hypot(home[0] - pl.pos.x, home[1] - pl.pos.z) : 0;
      if (home && k > home[2]) go((home[0] - pl.pos.x) / k, (home[1] - pl.pos.z) / k);
      else if (wantGun) {
        if (Math.random() < 0.06) side = -side;
        move(side * 0.6, d > 18 ? 0.8 : d < 7 ? -0.8 : 0);
      } else move(0, d > 1.9 ? 0.95 : 0);
    }
    // (a press while she is loading fires what is home and drops the rest: with a finger tapping all the time she had
    // one round in the gun from the first empty to the last)
    if (wantGun && g.combat.loading) return;
    if (wantGun ? n % 12 === 0 : d < 3.2 + (foe.radius ?? 0)) {
      if (tap('attack')) {
        if (wantGun) Q.shots++;
        else Q.swings++;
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
      drunk: Q.drunk, tonics: Q.tonics,
      rolls: Q.rolls,
      shots: Q.shots,
      swings: Q.swings,
      offTrain: +(Q.falls / 10).toFixed(1),
      d: b ? Math.round(b.wpos.distanceTo(g.player.pos)) : -1,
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
