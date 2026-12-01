// The main quest played in the live game, mq01 to mq13, by a bot that
// travels by teleport but talks, accepts, hands in, picks rewards and uses
// quest props through the real interact button and the real dialogue DOM.
// Kills and world events are checked against what is really standing near
// the waypoint first, then completed (by the real kill path where it can,
// else by the same bus event the walkthrough test sends). See storyrun.sh.
//
// Evaluated once in the page (it is an expression); then:
//   __sr.start({ from: 'mq01', to: 'mq13', budget: 420 })   run (seconds)
//   __sr.poll()        JSON: { out: [new log lines], shot, done }
//   __sr.shotDone()    the wrapper has taken the shot asked for
(() => {
  if (window.__sr && window.__sr.running) return 'already running';
  const g = __bc.game;
  const I = __bc.input;
  const bus = __bc.bus;
  const THREE = __bc.THREE;
  I._device = 'touch';
  const Q = g.rpg.quests;
  const MAINS = ['mq01', 'mq02', 'mq03', 'mq04', 'mq05', 'mq06', 'mq07', 'mq08', 'mq09', 'mq10', 'mq11', 'mq12', 'mq13'];
  const SR = (window.__sr = { out: [], shot: null, done: false, running: false, rows: {}, ev: [] });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const now = () => performance.now() / 1000;
  const f1 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toFixed(1));
  const log = (s) => {
    SR.out.push(s);
    console.log('[sr] ' + s);
  };
  const list = (e) => (Array.isArray(e) ? e : [e]);
  const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ---- what the game says while we play: banners and toasts per objective
  for (const k of ['toast', 'banner']) bus.on(k, (e) => SR.ev.push(`${k === 'banner' ? 'B' : 'T'}:${e.text ?? e.title}`));
  bus.on('quest:completed', (e) => SR.ev.push(`done:${e.questId}`));
  const takeEv = () => {
    const s = SR.ev.splice(0).filter((x) => !/^T:\+|^T:Saddlebags/.test(x));
    return s.length ? ` [${s.slice(0, 6).join(' | ').slice(0, 220)}]` : '';
  };

  // ---- god mode (a cheat: fights are not what this checks)
  setInterval(() => {
    if (g.state.dead) g.state.revive(1);
    if (g.state.save.hp < g.state.maxHp) g.state.save.hp = g.state.maxHp;
  }, 200);

  let data = null;
  const loadData = async () => {
    if (data) return data;
    const [sp, ds, loot, items] = await Promise.all([
      import('/src/game/data/spawns.ts'),
      import('/src/game/data/dungeon-spawns.ts'),
      import('/src/game/data/loot.ts'),
      import('/src/game/data/items.ts'),
    ]);
    data = { spawns: [...sp.SPAWNS, ...ds.DUNGEON_SPAWNS], loot: loot.LOOT, getItem: items.getItem };
    return data;
  };
  const dropsFrom = (item) => {
    const t = new Set(data.loot.filter((x) => [...x.rolls, ...(x.oneOf ?? [])].some((e) => e.id === item)).map((x) => x.id));
    return [...t];
  };

  // ---- moving and pressing
  const ground = (x, y, z) => {
    const gy = g.physics.groundY(x, y + 2.5, z, 8);
    return gy > -Infinity ? gy : y;
  };
  const tp = async (x, y, z, yaw, ms = 500) => {
    g.player.teleport(x, y + 0.2, z, yaw);
    g.cam.yaw = yaw;
    g.player.vel?.set?.(0, 0, 0);
    await sleep(ms);
  };
  /** Stand `dist` from p (on the side `side` points to) facing it. */
  const standBy = async (p, side, dist, ms = 500) => {
    const x = p.x + Math.sin(side) * dist;
    const z = p.z + Math.cos(side) * dist;
    const y = ground(x, p.y, z);
    await tp(x, y, z, Math.atan2(p.x - x, p.z - z), ms);
  };
  const picked = () => {
    const p = g.player.pos;
    const f = g.player.forward;
    return g.rpg.interact.pick(p.x, p.y, p.z, f.x, f.z);
  };
  /** Walk up to an interactable and press interact. */
  const useIt = async (id, o = {}) => {
    const it = g.rpg.interact.get(id);
    if (!it) return { ok: false, why: `no interactable ${id}` };
    let why = '';
    for (const side of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4]) {
      await standBy(it.pos, side, o.dist ?? Math.min(1.2, it.radius * 0.5), 600);
      if (o.settle) await standBy(it.pos, side, o.dist ?? Math.min(1.2, it.radius * 0.5), 300);
      const en = it.enabled ? it.enabled() : true;
      const pk = picked();
      if (pk?.id === id) {
        I.inject.tap('interact');
        await sleep(o.after ?? 600);
        return { ok: true, it };
      }
      why = `enabled=${en} picked=${pk ? pk.id : 'none'} dy=${f1(it.pos.y - g.player.pos.y)}`;
    }
    return { ok: false, why, it };
  };

  // ---- the dialogue panel, through its DOM
  const root = () => document.querySelector('#ui > .pn');
  const click = (sel) => {
    const el = root()?.querySelector(sel);
    if (!el) return false;
    el.click();
    return true;
  };
  /** Click through whatever conversation is up. want: { accept: id | 'mains', shot: name } */
  const converse = async (want = {}) => {
    const P = g.rpg.panels;
    const did = [];
    for (let i = 0; i < 120 && P.isOpen; i++) {
      const t = P.talk;
      if (!t) {
        did.push(`panel ${P.current}`);
        P.close();
        await sleep(200);
        continue;
      }
      const s = t.steps[t.i];
      if (s.k === 'line') {
        click('.pn-dlg');
        await sleep(40);
        if (P.talk === t && t.steps[t.i] === s) click('.pn-dlg');
        await sleep(60);
      } else if (s.k === 'offer') {
        const yes = want.accept === s.q.id || (want.accept === 'mains' && s.q.kind === 'main');
        const ok = click(yes ? '[data-act="accept"]' : '[data-act="later"]');
        did.push(`${yes ? 'accept' : 'later'} ${s.q.id}${ok ? '' : ' (no button)'}`);
        await sleep(250);
      } else if (s.k === 'reward') {
        if (s.q.rewards.choice.length && !t.choice) {
          const ok = click('[data-act="choose"]');
          did.push(`choose ${t.choice ?? '?'}${ok ? '' : ' (no button)'}`);
          await sleep(250);
        }
        if (want.shot && s.q.id === want.shotFor) {
          await sleep(500);
          SR.shot = want.shot;
          for (let w = 0; SR.shot && w < 200; w++) await sleep(200);
          if (SR.shot) did.push('shot timed out');
          SR.shot = null;
        }
        const ok = click('[data-act="collect"]');
        did.push(`collect ${s.q.id}${ok ? '' : ' (no button)'}`);
        await sleep(300);
      }
    }
    if (P.isOpen) {
      did.push('STALL panel would not close');
      P.close();
    }
    return did;
  };

  /** Walk up to an NPC, press interact, talk it through. */
  const talk = async (npc, want = {}, qid = '') => {
    const a = g.rpg.npcs.get(npc);
    if (!a) return { ok: false, why: `no NPC ${npc}` };
    const wp = Q.waypoints().find((w) => w.npc === npc && (!qid || w.questId === qid));
    const wy = wp ? (wp.y ?? g.terrain.heightAt(wp.x, wp.z)) : 0;
    const dWp = wp ? hyp(a.pos, wp) : null;
    const dWpY = wp ? Math.abs(a.pos.y - wy) : null;
    // go there first so they are built and settled
    await standBy(a.pos, a.homeYaw, 1.8, 900);
    for (let w = 0; w < 20 && !(a.built && a.isSettled); w++) await sleep(150);
    let res = null;
    for (const side of [a.homeYaw, a.homeYaw + Math.PI, a.homeYaw + Math.PI / 2, a.homeYaw - Math.PI / 2]) {
      await standBy(a.pos, side, 1.8, 500);
      const pk = picked();
      if (pk?.id !== `npc:${npc}`) {
        res = { why: `picked ${pk ? pk.id : 'none'} (built=${a.built} free=${a.free} dist=${f1(a.dist)} dy=${f1(a.pos.y - g.player.pos.y)})` };
        continue;
      }
      I.inject.tap('interact');
      for (let w = 0; w < 25 && !g.rpg.panels.isOpen; w++) await sleep(100);
      if (!g.rpg.panels.isOpen) {
        res = { why: 'interact pressed, no panel' };
        continue;
      }
      const did = await converse(want);
      return { ok: true, did, dWp, dWpY, place: a.place };
    }
    return { ok: false, why: res?.why ?? '?', dWp, dWpY, place: a.place };
  };

  // ---- quest state
  const entry = (id) => g.state.save.quests[id];
  const objIndex = (id) => entry(id)?.objective ?? -1;
  const waypoint = (id) => Q.waypoints().find((w) => w.questId === id);
  const wpPos = (wp) => (wp ? { x: wp.x, y: wp.y ?? g.terrain.heightAt(wp.x, wp.z), z: wp.z } : null);
  const moved = (id, oi) => Q.stateOf(id) !== 'active' || objIndex(id) !== oi;
  const waitMoved = async (id, oi, ms) => {
    for (let t = 0; t < ms && !moved(id, oi); t += 100) await sleep(100);
    return moved(id, oi);
  };

  // ---- kills
  const liveOf = (ids) => g.mobs.list.filter((m) => !m.dead && ids.includes(m.def.id));
  const hit = (m) => {
    const dir = new THREE.Vector3(m.wpos.x - g.player.pos.x, 0, m.wpos.z - g.player.pos.z).normalize();
    return g.mobs.damage(m, m.hp + 100000, { dir, kind: 'bullet' });
  };
  const emitKill = (defId, pos) => {
    bus.emit('enemy:killed', { uid: 0, defId, level: g.state.level, pos: { x: pos.x, y: pos.y, z: pos.z }, rare: false, elite: false, boss: false });
  };
  /** Find the wanted kinds near `at` (moving through their placed camps), kill them through the real kill path; emit the rest. */
  const killFor = async (id, oi, o, at, row) => {
    const ids = list(o.enemy);
    await loadData();
    const placed = data.spawns.filter((s) => ids.includes(s.def) && (!at || Math.hypot(s.x - at.x, s.z - at.z) < 120 && Math.abs((s.y ?? at.y) - at.y) < 60));
    const allPlaced = data.spawns.filter((s) => ids.includes(s.def));
    if (at) await tp(at.x, ground(at.x, at.y, at.z), at.z, 0, 2200);
    const first = liveOf(ids);
    const near = at ? first.filter((m) => hyp(m.wpos, at) < 80) : first;
    const nd = at && near.length ? Math.min(...near.map((m) => hyp(m.wpos, at))) : null;
    let found = `${near.length} live ${ids.join('/')} within 80m of wp (nearest ${f1(nd)}m), ${placed.length} placed spawns within 120m (${allPlaced.length} anywhere)`;
    let real = 0;
    let emitted = 0;
    let immune = 0;
    let lastPos = near[0]?.wpos.clone() ?? (at ? new THREE.Vector3(at.x, at.y, at.z) : null);
    const visited = new Set();
    const t0 = now();
    while (!moved(id, oi) && now() - t0 < 60) {
      const live = liveOf(ids).filter((m) => !at || hyp(m.wpos, at) < 160);
      live.sort((a, b) => hyp(a.wpos, g.player.pos) - hyp(b.wpos, g.player.pos));
      const m = live.find((x) => !x.invulnerable && !x.burrowed) ?? live[0];
      if (m) {
        if (hyp(m.wpos, g.player.pos) > 30) await standBy(m.wpos, 0, 6, 400);
        if (m.dead) continue;
        const ok = hit(m);
        if (ok) {
          real++;
          lastPos = m.wpos.clone();
        } else {
          immune++;
          if (immune > 30) break;
        }
        await sleep(250);
        continue;
      }
      // none up here: try the next placed camp
      const next = placed.find((s) => !visited.has(s.id));
      if (next) {
        visited.add(next.id);
        const y = next.y ?? g.terrain.heightAt(next.x, next.z);
        await tp(next.x + 8, ground(next.x + 8, y, next.z), next.z, 0, 1500);
        continue;
      }
      break;
    }
    // what is left: the same event the walkthrough sends, where the last one fell
    for (let n = 0; !moved(id, oi) && n < (o.count ?? 1) + 2; n++) {
      if (!lastPos) break;
      emitKill(ids[0], lastPos);
      emitted++;
      await sleep(80);
    }
    found += `; killed ${real} for real${immune ? `, ${immune} immune hits` : ''}`;
    if (emitted) row.cheats.push(`${oi}:emit ${emitted} kills`);
    if (real) row.cheats.push(`${oi}:hp-cheat ${real} kills`);
    return { found, how: `${real ? `damage-cheat x${real}` : ''}${emitted ? ` emit x${emitted}` : ''}`.trim() || 'none', stall: near.length === 0 && real === 0 };
  };

  // ---- one objective
  const doObjective = async (def, oi, o, row) => {
    const id = def.id;
    const wp = waypoint(id);
    const at = wpPos(wp);
    switch (o.type) {
      case 'reach': {
        const p = at;
        if (!p) return { found: 'no waypoint', how: 'none', stall: true };
        await tp(p.x, ground(p.x, p.y, p.z), p.z, 0, 1200);
        return { found: `poi ${wp.poi}`, how: 'teleport' };
      }
      case 'talk': {
        const r = await talk(o.npc, { accept: 'none' }, id);
        const found = `npc ${o.npc} at ${r.place ?? '?'} ${f1(r.dWp)}m from wp (dy ${f1(r.dWpY)})`;
        if (!r.ok) return { found, how: `interact failed: ${r.why}`, stall: true };
        return { found, how: `real talk (${r.did.join(', ') || 'lines'})`, stall: r.dWp > 6 ? `npc ${f1(r.dWp)}m from waypoint` : false };
      }
      case 'kill':
        return trainOrQueenKill(def, oi, o, row) ?? killFor(id, oi, o, at, row);
      case 'collect':
        return collectFor(def, oi, o, at, row);
      case 'interact':
        return interactFor(def, oi, o, at, row);
      case 'event':
        return eventFor(def, oi, o, at, row);
    }
    return { found: '?', how: 'unknown type', stall: true };
  };

  const collectFor = async (def, oi, o, at, row) => {
    await loadData();
    const id = def.id;
    const pk = Q.pickups().find((p) => p.questId === id && p.item === o.item);
    if (pk) {
      const key = `pickup:${id}:${o.item}`;
      g.rpg.props.refresh();
      const it = g.rpg.interact.get(key);
      if (!it) return { found: `pickup ${key} wanted at ${pk.poi} but no prop`, how: 'none', stall: true };
      // the prop settles on the ground once you are near
      await standBy(it.pos, 0, 3, 900);
      const dWp = at ? hyp(it.pos, at) : null;
      const r = await useIt(key, { settle: true });
      if (!r.ok) return { found: `satchel ${f1(dWp)}m from wp`, how: `interact failed: ${r.why}`, stall: true };
      return { found: `satchel ${f1(dWp)}m from wp`, how: 'real pickup' };
    }
    const it = data.getItem(o.item);
    const have = g.state.inv.count(o.item);
    if (have >= o.count) {
      // already carried: the objective should see it
      return { found: `${o.item} already in bags (${have})`, how: 'carried' };
    }
    // a drop: lying in a bag nearby, or kill what drops it
    const srcs = dropsFrom(o.item);
    const bags = (g.pickups.bags ?? []).filter((b) => b.live && b.items.some((x) => x.id === o.item));
    let found = `${o.item} (${it?.kind}) not in bags; dropped by loot tables ${srcs.join(',') || 'none'}; ${bags.length} loot bags holding it`;
    if (bags.length) {
      const b = bags[0];
      await standBy(b.group.position, 0, 0.5, 900);
      if (g.state.inv.count(o.item) >= o.count) return { found, how: 'real loot bag pickup' };
    }
    const enemies = (await import('/src/game/data/enemies.ts')).ENEMIES.filter((e) => srcs.includes(e.loot)).map((e) => e.id);
    if (enemies.length) {
      const r = await killFor(id, oi, { enemy: enemies, count: 6 }, at, row);
      found += `; farming ${enemies.join('/')}: ${r.found}`;
      if (g.state.inv.count(o.item) >= o.count || moved(id, oi)) return { found, how: 'farmed' };
    }
    g.state.giveItem(o.item, o.count - g.state.inv.count(o.item));
    row.cheats.push(`${oi}:giveItem ${o.item}`);
    return { found, how: 'giveItem cheat', stall: `${o.item} never arrived` };
  };

  const interactFor = async (def, oi, o, at, row) => {
    const it = g.rpg.interact.get(o.id);
    if (!it) {
      bus.emit('interact', { id: o.id, kind: 'quest' });
      row.cheats.push(`${oi}:emit interact`);
      return { found: `no interactable ${o.id}`, how: 'emit interact', stall: 'prop missing' };
    }
    // props settle when near
    await standBy(it.pos, 0, 3, 900);
    const dWp = at ? hyp(it.pos, at) : null;
    const r = await useIt(o.id, { settle: true, after: 1200 });
    if (r.ok) return { found: `${o.id} ${f1(dWp)}m from wp`, how: 'real interact' };
    bus.emit('interact', { id: o.id, kind: 'quest' });
    row.cheats.push(`${oi}:emit interact`);
    return { found: `${o.id} ${f1(dWp)}m from wp`, how: `interact failed (${r.why}); emitted`, stall: r.why };
  };

  // ---- the train, Bess and the Queen
  const train = () => g.train;
  const boardTrain = async () => {
    const tr = train();
    if (tr.riding) return 'already aboard';
    for (let tries = 0; tries < 6 && !tr.riding; tries++) {
      const vs = tr.vehicles;
      const v = vs[vs.length - 1];
      const i = vs.length - 1;
      const it = g.rpg.interact.get(`train:${i}`);
      // trackside, abreast of the caboose
      const side = v.yaw + Math.PI / 2;
      const x = v.pos.x + Math.sin(side) * 3;
      const z = v.pos.z + Math.cos(side) * 3;
      g.player.teleport(x, Math.max(v.pos.y, g.terrain.heightAt(x, z)) + 0.3, z, Math.atan2(v.pos.x - x, v.pos.z - z));
      await sleep(250);
      const pk = picked();
      if (pk?.id?.startsWith('train:')) I.inject.tap('interact');
      await sleep(1500);
      if (!tr.riding && it) {
        // a hop straight onto the roof of the last car
        g.player.teleport(v.pos.x, v.pos.y + 4.6, v.pos.z, v.yaw);
        await sleep(1200);
      }
    }
    return tr.riding ? 'aboard' : 'could not board';
  };
  const trainOrQueenKill = (def, oi, o, row) => {
    const ids = list(o.enemy);
    if (def.id === 'mq08') return trainCrewKill(def, oi, o, row);
    if (ids.includes('boss_silver_queen')) return queenKill(def, oi, o, row);
    return null;
  };
  const trainCrewKill = async (def, oi, o, row) => {
    const id = def.id;
    const ids = list(o.enemy);
    const crew = () => g.mobs.list.filter((m) => !m.dead && ids.includes(m.def.id) && g.trainFight.isCrew(m));
    const anyCrew = () => g.trainFight.crew.filter((s) => s.mob && !s.mob.dead).length;
    const dTrain = () => Math.min(...train().vehicles.map((v) => v.pos.distanceTo(g.player.pos)));
    const pre = `before boarding: ${anyCrew()} crew up, train ${f1(dTrain())}m away, riding=${!!train().riding}`;
    const b = await boardTrain();
    await sleep(1500);
    let c0 = crew();
    let found = `${pre}; ${b}; ${c0.length} live ${ids.join('/')} aboard (crew slots ${g.trainFight.crew.length})`;
    if (!c0.length) {
      // the crew is only brought aboard while you are off the train and 120-270 m from it: step off, out of sight, and wait
      const tr = train();
      let n = 0;
      for (let t = 0; t < 60 && !crew().length; t++) {
        const v = tr.vehicles[0];
        const p = g.player.pos;
        const d = dTrain();
        if (tr.riding || d < 140 || d > 260) {
          const a = Math.random() * Math.PI * 2;
          const x = v.pos.x + Math.sin(a) * 200;
          const z = v.pos.z + Math.cos(a) * 200;
          g.player.teleport(x, g.terrain.heightAt(x, z) + 0.3, z, a + Math.PI);
          n++;
        }
        void p;
        await sleep(500);
      }
      c0 = crew();
      found += `; stepped off ${n}x: ${c0.length} came aboard`;
      if (c0.length) found += `; ${await boardTrain()}`;
      await sleep(1000);
    }
    let real = 0;
    const t0 = now();
    while (!moved(id, oi) && now() - t0 < 45) {
      const live = crew().filter((m) => !m.invulnerable);
      if (!live.length) {
        await sleep(500);
        if (!crew().length && now() - t0 > 15) break;
        continue;
      }
      if (hit(live[0])) real++;
      await sleep(400);
    }
    let emitted = 0;
    const pos = train().vehicles[0].pos;
    for (let n = 0; !moved(id, oi) && n < (o.count ?? 1) + 2; n++) {
      emitKill(ids[0], pos);
      if (ids[0] === 'boss_bess') bus.emit('script', { key: 'train:bess_down' });
      emitted++;
      await sleep(80);
    }
    if (real) row.cheats.push(`${oi}:hp-cheat ${real}`);
    if (emitted) row.cheats.push(`${oi}:emit ${emitted}`);
    return { found, how: `${real ? `damage-cheat x${real}` : ''}${emitted ? ` emit x${emitted}` : ''}`.trim(), stall: !c0.length && !real ? 'no crew aboard' : false };
  };
  const queenKill = async (def, oi, o, row) => {
    const id = def.id;
    const b = await boardTrain();
    let m = null;
    for (let t = 0; t < 40 && !(m = g.queen.mob); t++) await sleep(250);
    const found = `${b}; queen mob ${m ? `up ${f1(hyp(m.wpos, g.player.pos))}m away hp ${m.hp}/${m.maxHp}` : 'absent'}`;
    const seen = new Set();
    if (m) {
      for (let t = 0; t < 360 && !moved(id, oi); t++) {
        seen.add(`${m.burrowed ? 'burrowed' : 'up'}${m.invulnerable ? '+invuln' : ''}`);
        if (!m.dead && !m.burrowed && !m.invulnerable && hit(m)) {
          row.cheats.push(`${oi}:hp-cheat queen after ${f1(t * 0.25)}s`);
          break;
        }
        await sleep(250);
      }
      if (await waitMoved(id, oi, 4000)) return { found: `${found}; seen ${[...seen].join('/')}`, how: 'damage-cheat' };
    }
    emitKill('boss_silver_queen', g.player.pos);
    row.cheats.push(`${oi}:emit queen kill`);
    return { found: `${found}; seen ${[...seen].join('/')}`, how: 'emit', stall: m ? 'queen never hittable' : 'no queen' };
  };

  // ---- world events
  const eventFor = async (def, oi, o, at, row) => {
    const id = def.id;
    const key = o.key ?? '';
    const stand = async () => {
      if (at) await tp(at.x, ground(at.x, at.y, at.z), at.z, 0, 1200);
    };
    switch (o.event) {
      case 'activity:finished': {
        await stand();
        const it = g.rpg.interact.get(`extras:act:${key}`);
        const found = it ? `activity post ${key} ${f1(at ? hyp(it.pos, at) : null)}m from wp, enabled=${it.enabled?.()}` : `no activity post ${key}`;
        bus.emit('activity:finished', { activityId: key, score: 1, best: true });
        row.cheats.push(`${oi}:emit activity`);
        return { found, how: 'emit activity:finished', stall: it ? false : 'no post' };
      }
      case 'duel:finished': {
        await stand();
        const it = g.rpg.interact.get(`duel:${key}`);
        const st = g.duels.stands.find((s) => s.def.id === key);
        if (st) await standBy(st.pos, 0, 3, 800);
        const en = it?.enabled?.();
        const found = `duel stand ${key} ${st ? `${f1(at ? hyp(st.pos, at) : null)}m from wp, shown=${st.shown}, enabled=${en}` : 'missing'}`;
        // the real draw: call him out, draw on the bell, fire when the sights are on him
        if (st && en) {
          let won = null;
          const off = bus.on('duel:finished', (e) => {
            if (e.duelId === key) won = e.won;
          });
          const r = await useIt(`duel:${key}`, { dist: 2, after: 200 });
          const ret = () => document.querySelector('.ret');
          for (let t = 0; r.ok && won === null && t < 600; t++) {
            const run = g.duels.run;
            if (run?.phase === 'draw') {
              if (run.drew < 0) I.inject.tap('attack');
              else if (run.t >= run.cock && ret()?.classList.contains('hot')) I.inject.tap('attack');
            }
            await sleep(30);
          }
          if (typeof off === 'function') off();
          if (won && (await waitMoved(id, oi, 6000))) return { found, how: 'real duel won' };
          row.cheats.push(`${oi}:duel ${r.ok ? `real draw ${won === false ? 'lost' : 'unfinished'}` : r.why}`);
        }
        // the walkthrough's won draw: the kill, the flag, the event
        const d = st?.def;
        if (d) {
          emitKill(d.enemy, st.pos);
          g.state.setFlag(`duel:done:${key}`, 1);
        }
        bus.emit('duel:finished', { duelId: key, won: true, reaction: 0.3 });
        row.cheats.push(`${oi}:emit duel`);
        return { found, how: 'emit duel win', stall: st ? false : 'no stand' };
      }
      case 'ride:ended': {
        if (key === 'ore_cart') {
          const it = g.rpg.interact.get('cart:ore_line');
          if (!it) break;
          const r = await useIt('cart:ore_line', { after: 800 });
          const found = `ore cart ${f1(at ? hyp(it.pos, at) : null)}m from wp`;
          if (r.ok && (await waitMoved(id, oi, 120000))) return { found, how: 'real cart ride' };
          bus.emit('ride:ended', { kind: 'cart', id: 'ore_cart' });
          row.cheats.push(`${oi}:emit ride`);
          return { found, how: `emit ride (${r.ok ? 'ride never ended' : r.why})`, stall: true };
        }
        // a lift: stand in the cage, pull the down lever
        const lever = g.rpg.interact.list.filter((x) => x.id.startsWith(`lift:${key}:`) && !x.id.includes(':call:'));
        const calls = g.rpg.interact.list.filter((x) => x.id.startsWith(`lift:${key}:call:`));
        const found = `lift ${key}: ${lever.length} levers, ${calls.length} landings; nearest landing ${f1(at && calls.length ? Math.min(...calls.map((c) => hyp(c.pos, at))) : null)}m from wp`;
        const lift = g.rides.lifts?.find?.((l) => l.def?.id === key);
        if (lift) {
          const ys = lift.def.stops;
          const topI = ys.indexOf(Math.max(...ys));
          if (lift.at !== topI) {
            await useIt(`lift:${key}:call:${topI}`, { after: 500 });
            for (let t = 0; t < 120 && lift.at !== topI; t++) await sleep(250);
          }
          await tp(lift.def.x, lift.y, lift.def.z, 0, 900);
          let res = 'no lever';
          for (const lv of lever) {
            if (lv.enabled?.() && lv.label.includes('down')) {
              const r = await useIt(lv.id, { dist: 0.4, after: 500 });
              res = r.ok ? 'pulled' : r.why;
              break;
            }
          }
          if (res === 'pulled' && (await waitMoved(id, oi, 60000))) return { found, how: 'real lift ride' };
          bus.emit('ride:ended', { kind: 'lift', id: key });
          row.cheats.push(`${oi}:emit ride`);
          return { found: `${found}; lever ${res}; lift at stop ${lift.at}`, how: 'emit ride:ended', stall: `lever ${res}` };
        }
        bus.emit('ride:ended', { kind: 'lift', id: key });
        row.cheats.push(`${oi}:emit ride`);
        return { found: `${found}; no Lift object`, how: 'emit ride:ended', stall: 'no lift' };
      }
      case 'train:boarded': {
        await stand();
        const b = await boardTrain();
        if (b !== 'could not board' && (await waitMoved(id, oi, 3000))) return { found: b, how: 'real boarding (teleport beside it)' };
        bus.emit('train:boarded', { car: train().vehicles.length - 1 });
        row.cheats.push(`${oi}:emit boarded`);
        return { found: b, how: 'emit train:boarded', stall: b };
      }
      case 'train:captured': {
        const tr = train();
        const b = await boardTrain();
        const it = g.rpg.interact.get('train:throttle');
        const loco = tr.vehicles[0];
        let how = '';
        // into the cab
        g.player.teleport(loco.pos.x, loco.pos.y + 1.5, loco.pos.z, loco.yaw);
        await sleep(800);
        if (it) {
          for (let t = 0; t < 8 && !moved(id, oi); t++) {
            g.player.teleport(it.pos.x, it.pos.y + 0.2, it.pos.z, loco.yaw);
            await sleep(300);
            if (picked()?.id === 'train:throttle') {
              I.inject.tap('interact');
              how = 'real throttle';
            }
            await sleep(500);
          }
        }
        const found = `${b}; throttle ${it ? `enabled=${it.enabled?.()}` : 'missing'}; owned=${tr.owned}; key=${g.state.inv.count('throttle_key')}`;
        if (await waitMoved(id, oi, 2000)) return { found, how: how || 'moved' };
        bus.emit('train:captured', {});
        bus.emit('script', { key: 'train:captured' });
        row.cheats.push(`${oi}:emit captured`);
        return { found, how: 'emit train:captured', stall: 'throttle did not take' };
      }
      case 'script': {
        if (key.startsWith('lariat:')) {
          await stand();
          if (!g.state.weapon('tool')) {
            const rope = g.state.save.bags.find((s) => s.id.startsWith('lariat_'));
            if (rope) g.state.equip(rope.id);
          }
          const tool = g.state.weapon('tool')?.id ?? 'none';
          const anchors = g.rpg.interact.list.filter((x) => x.id.startsWith('lariat:') && x.id.endsWith(':foot'));
          const near = at ? anchors.filter((x) => hyp(x.pos, at) < 60) : anchors;
          let found = `tool ${tool}; ${near.length} lariat anchors within 60m of wp`;
          if (key === 'lariat:anchor' && near.length) {
            near.sort((a, b) => hyp(a.pos, at) - hyp(b.pos, at));
            const r = await useIt(near[0].id, { after: 500 });
            if (r.ok && (await waitMoved(id, oi, 8000))) return { found, how: 'real lariat climb' };
            found += `; climb ${r.ok ? 'did not count' : r.why}`;
          }
          const throwAt = async (p, dist) => {
            for (let w = 0; w < 30 && g.lariat.phase !== 'idle'; w++) await sleep(100);
            await standBy(p, Math.atan2(g.player.pos.x - p.x, g.player.pos.z - p.z) || 0, dist, 500);
            I.inject.tap('lariat');
            await sleep(1600);
          };
          if (key === 'lariat:post') {
            const { LARIAT_POSTS } = await import('/src/world/lariat.ts');
            const posts = LARIAT_POSTS.filter((p) => !at || Math.hypot(p.x - at.x, p.z - at.z) < 60);
            found += `; ${posts.length} posts within 60m`;
            let n = 0;
            const c0 = entry(id).count;
            for (let k = 0; k < 9 && !moved(id, oi); k++) {
              const p = posts[k % posts.length];
              if (!p) break;
              await throwAt({ x: p.x, y: g.terrain.heightAt(p.x, p.z), z: p.z }, 6);
              n++;
            }
            if (moved(id, oi)) return { found: `${found}; ${n} throws`, how: 'real lariat throws' };
            found += `; ${n} throws counted ${(entry(id)?.count ?? 0) - c0}`;
          }
          if (key === 'lariat:unhorse') {
            const riders = () => g.mobs.list.filter((m) => !m.dead && m.def.id === 'tin_rider' && (!at || hyp(m.wpos, at) < 100));
            found += `; ${riders().length} tin riders within 100m`;
            let n = 0;
            for (let k = 0; k < 6 && !moved(id, oi); k++) {
              const m = riders().sort((a, b) => hyp(a.wpos, g.player.pos) - hyp(b.wpos, g.player.pos))[0];
              if (!m) break;
              await throwAt(m.wpos, 7);
              n++;
            }
            if (moved(id, oi)) return { found: `${found}; ${n} throws`, how: 'real lariat unhorse' };
            found += `; ${n} throws did not unhorse`;
          }
          for (let n = 0; !moved(id, oi) && n < (o.count ?? 1) + 2; n++) {
            bus.emit('script', { key });
            await sleep(100);
          }
          row.cheats.push(`${oi}:emit ${key}`);
          return { found, how: `emit script ${key}` };
        }
        if (key === 'queen:driven_off') {
          const b = await boardTrain();
          let m = null;
          for (let t = 0; t < 40 && !(m = g.queen.mob); t++) await sleep(250);
          const found = `${b}; queen ${m ? `up hp ${m.hp}/${m.maxHp}` : 'absent'}`;
          for (let n = 0; !moved(id, oi) && n < (o.count ?? 1) + 2; n++) {
            bus.emit('script', { key, value: n });
            await sleep(400);
          }
          row.cheats.push(`${oi}:emit queen:driven_off`);
          return { found, how: 'emit script', stall: m ? false : 'no queen aboard' };
        }
        break;
      }
      case 'happening:ended':
        bus.emit('happening:ended', { id: key, success: true });
        row.cheats.push(`${oi}:emit happening`);
        return { found: '-', how: 'emit happening' };
    }
    return { found: `unhandled ${o.event} ${key}`, how: 'none', stall: true };
  };

  // ---- one quest, start to hand-in
  const xpCheat = (lvl, row) => {
    const from = g.state.level;
    for (let i = 0; i < 400 && g.state.level < lvl; i++) g.state.gainXp(25);
    if (g.state.level !== from) row.cheats.push(`xp L${from}->L${g.state.level}`);
  };
  const runQuest = async (id) => {
    const def = Q.def(id);
    const row = (SR.rows[id] = { cheats: [], stalls: [], handIn: false, t: 0 });
    const t0 = now();
    if (Q.stateOf(id) === 'locked') {
      row.stalls.push('locked');
      log(`${id} STALL locked`);
      return row;
    }
    if (Q.stateOf(id) === 'available') {
      if (g.state.level < def.level) xpCheat(def.level, row);
      const ts = now();
      const r = await talk(def.giver, { accept: id }, id);
      const ok = Q.stateOf(id) === 'active' || Q.stateOf(id) === 'ready';
      log(`${id} accept from ${def.giver}: ${r.ok ? r.did.join(', ') : r.why}; npc ${f1(r.dWp)}m from wp; ${ok ? 'ACCEPTED' : 'STALL not accepted'} ${f1(now() - ts)}s${takeEv()}`);
      if (!ok) {
        row.stalls.push(`accept: ${r.why ?? r.did?.join(',')}`);
        return row;
      }
    }
    let last = -1;
    let same = 0;
    for (let guard = 0; Q.stateOf(id) === 'active' && guard < 30; guard++) {
      const oi = objIndex(id);
      same = oi === last ? same + 1 : 0;
      last = oi;
      if (same >= 2) {
        row.stalls.push(`#${oi} stuck`);
        log(`${id} #${oi} STALL gave up`);
        return row;
      }
      const o = def.objectives[oi];
      const ts = now();
      let r;
      try {
        r = await doObjective(def, oi, o, row);
      } catch (e) {
        r = { found: 'error', how: String(e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : e), stall: 'exception' };
      }
      const adv = await waitMoved(id, oi, 5000);
      const stall = r.stall || !adv ? `STALL${typeof r.stall === 'string' ? ` (${r.stall})` : ''}${adv ? '' : ' did not advance'} ` : '';
      if (stall) row.stalls.push(`#${oi} ${typeof r.stall === 'string' ? r.stall : ''}${adv ? '' : ' no advance'}`);
      log(`${id} #${oi} ${o.type} "${o.text}" | ${stall}found: ${r.found} | how: ${r.how} | ${f1(now() - ts)}s${takeEv()}`);
    }
    if (Q.stateOf(id) === 'ready') {
      // room for the rewards: what a player would sell at the store (a cheat, as the walkthrough's makeRoom)
      const sold = [];
      for (const s of [...g.state.save.bags]) {
        if (g.state.inv.free >= 4) break;
        if (data.getItem(s.id)?.kind === 'quest') continue;
        g.state.takeItem(s.id, s.count);
        sold.push(s.id);
      }
      if (sold.length) row.cheats.push(`sold ${sold.length} stacks for bag room`);
      const ts = now();
      const r = await talk(def.turnIn, { accept: 'none', shot: `sr_${id}`, shotFor: id }, id);
      row.handIn = Q.stateOf(id) === 'done';
      log(`${id} hand-in to ${def.turnIn}: ${r.ok ? r.did.join(', ') : r.why}; npc ${f1(r.dWp)}m from wp; ${row.handIn ? 'DONE' : 'STALL not handed in'} ${f1(now() - ts)}s${takeEv()}`);
      if (!row.handIn) row.stalls.push(`hand-in: ${r.why ?? r.did?.join(',')}`);
    } else if (Q.stateOf(id) !== 'done') {
      row.stalls.push(`state ${Q.stateOf(id)}`);
    } else row.handIn = true;
    row.t = now() - t0;
    log(`${id} END state=${Q.stateOf(id)} level=${g.state.level} ${f1(row.t)}s cheats=[${row.cheats.join('; ')}] stalls=[${row.stalls.join('; ')}]`);
    try {
      g.rpg.autosave?.flush(true);
    } catch {}
    return row;
  };

  SR.start = (o = {}) => {
    if (SR.running) return 'running';
    SR.running = true;
    SR.done = false;
    const from = MAINS.indexOf(o.from ?? 'mq01');
    const to = MAINS.indexOf(o.to ?? 'mq13');
    const budget = o.budget ?? 420;
    const t0 = now();
    (async () => {
      try {
        await loadData();
        log(`start level=${g.state.level} states=${MAINS.map((m) => `${m}:${Q.stateOf(m)[0]}`).join(' ')}`);
        for (let i = Math.max(0, from); i <= to; i++) {
          const id = MAINS[i];
          if (Q.stateOf(id) === 'done') continue;
          if (now() - t0 > budget) {
            log(`budget spent before ${id}`);
            break;
          }
          await runQuest(id);
          if (Q.stateOf(id) !== 'done') {
            log(`stopping: ${id} not done`);
            break;
          }
        }
      } catch (e) {
        log(`ERROR ${e && e.stack ? e.stack : e}`);
      }
      try {
        g.rpg.autosave?.flush(true);
      } catch {}
      SR.running = false;
      SR.done = true;
    })();
    return 'started';
  };
  SR.poll = () => JSON.stringify({ out: SR.out.splice(0), shot: SR.shot, done: SR.done });
  SR.shotDone = () => {
    SR.shot = null;
    return 1;
  };
  return 1;
})();
