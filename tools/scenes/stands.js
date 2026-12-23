// How to set up each scene for the camera (film.mjs) and for the skip test
// (skips.mjs). Run in the page: `g` is the game. A stand puts the drifter, the
// quest and the world where the scene begins, and starts it.
const wait = (secs) => new Promise((ok) => setTimeout(ok, secs * 1000));
const until = async (ok, secs = 30) => { for (let i = 0; i < secs * 20; i++) { if (ok()) return true; await wait(0.05); } throw new Error('stand timed out: ' + ok); };
const playing = (g, id) => until(() => g.story.director.scene?.id === id);
/** A quest on its `step`, everything before it done, and the world as those steps leave it. */
const quest = (g, id, step) => {
  const q = g.rpg.quests;
  for (let i = 1; i < Number(id.slice(2)); i++) g.state.save.quests[`mq${String(i).padStart(2, '0')}`] = { state: 'done', objective: 0, count: 0 };
  g.state.save.quests[id] = { state: 'active', objective: step, count: 0 };
  // (three quests done in a breath would print the town's paper over what comes next)
  g.state.save.flags['bugle:printed'] = 99;
  const def = q.def(id);
  q.scripts(def.onAccept);
  for (let i = 1; i <= step; i++) q.scripts(def.onStep?.[i]);
};

// These stands hand control back to a live boss. Start a fresh fight at the
// level of the quest, with the same loadout as the new save.
const fight = (g, id, step) => {
  g.state.save.level = g.rpg.quests.def(id).level;
  g.state.revive();
  quest(g, id, step);
};

// Start at the middle of the hunt's own surveyed span. For the last shot
// take the real kill, so both the quest and the dead body's clock are running.
const trestle = async (g, kill) => {
  const q = g.queen, tr = g.train, car = tr.vehicles[4];
  if (kill) g.state.setFlag('script:scene:rises', 1);
  q.survey();
  const near = tr.path.nearestXZ(232, 317).s;
  const mid = q.trestles.map(t => (t.s0 + t.s1) / 2).sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0];
  tr.speed = 0;
  q.along = car.off;
  tr.jump(mid + car.off);
  g.story.opening.put(car, g.player.pos.clone().set(0, car.model.decks[0].y + 0.06, 0));
  // Taking the free lens starts the fight immediately. Match the level
  // of a drifter who made it this far, with the fresh save's equipment.
  fight(g, 'mq13', 4);
  if (kill) {
    await until(() => q.atStand && !q.mob.burrowed && q.mob.body.p.raised > 0.95);
    g.mobs.damage(q.mob, q.mob.maxHp * 4, { dir: g.player.pos.clone().set(1, 0, 0), kind: 'bullet' });
  }
  await playing(g, kill ? 'falls' : 'rises');
};

const STANDS = {
  deed: {
    frames: [0.22, 0.48, 0.88, 1.16, 1.4, 1.67],
    title: '3  Kessler’s deed', query: 'new&opening=none&poi=lazy_k&peace',
    async setup(g) {
      g.state.setFlag('chase:s', 87.7);
      g.state.setFlag('script:foreman:caught', 1);
      fight(g, 'mq03', 4);
      g.rpg.props.refresh();
      const id = 'pickup:mq03:lazy_k_deed';
      await until(() => g.story.chase.at && g.rpg.interact.get(id)?.pos.distanceTo(g.story.chase.at) < 0.02);
      const p = g.story.chase.at;
      g.player.teleport(p.x + 1.1, p.y - 1.33, p.z, -Math.PI / 2);
      const it = g.rpg.interact.pick(g.player.pos.x, g.player.pos.y, g.player.pos.z, -1, 0);
      if (it?.id !== id || g.state.inv.has('lazy_k_deed')) throw Error('No manual take at the saddle');
      it.use();
      await playing(g, 'deed');
    },
    settle: 1,
    also(g) {
      return g.state.inv.count('lazy_k_deed') === 1 && g.state.save.quests.mq03.state === 'ready' ? [] : ['no deed for Walt'];
    },
  },
  catch: {
    frames: [0.24, 0.54, 0.92, 1.27, 1.48, 1.78, 2.21],
    title: '3  The foreman (quest 3)', query: 'new&opening=none&poi=lazy_k&peace',
    async setup(g) {
      // A save partway round the run. Meet him on the straight by the wash.
      g.state.setFlag('chase:s', 82);
      g.state.setFlag('chase:time', 12);
      g.state.setFlag('chase:shots', 1);
      g.player.teleport(428.2, g.terrain.heightAt(428.2, 321.9), 321.9, 0);
      fight(g, 'mq03', 3);
      // A stationary drifter no longer catches a passing foreman. Keep
      // running alongside on the straight until the real catch takes over.
      g.cam.yaw = 0;
      window.__bc.input.inject.move(0, 1);
      try { await playing(g, 'catch'); }
      finally { window.__bc.input.inject.move(0, 0); }
    },
    settle: 1.2,
    also(g) {
      const at = g.story.chase.at, it = g.rpg.interact.get('pickup:mq03:lazy_k_deed');
      const bad = [];
      if (g.story.step('mq03') !== 4 || g.state.inv.has('lazy_k_deed')) bad.push('skipped the saddlebag');
      if (!it || !at || at.distanceTo(it.pos) > 0.02 || !it.enabled()) bad.push('no prompt on the bag');
      return bad;
    },
  },
  rises: {
    car: true,
    frames: [1.93, 2.65, 3.32, 3.59, 4.08, 4.73, 5.72],
    title: '13  She rises (quest 13, free)', query: 'new&opening=none&peace', settle: 0.5,
    async setup(g) { await trestle(g, false); },
  },
  falls: {
    car: true,
    frames: [0.24, 1.14, 1.9, 2.62, 3.35, 4.05, 4.68, 6.94],
    title: '14  She falls (quest 13)', query: 'new&opening=none&peace', settle: 0.8,
    async setup(g) { await trestle(g, true); },
  },
  knock: {
    title: 'The knock', query: 'new&opening=none&poi=consolidated_head',
    frames: [0.55, 3.72, 6.94, 7.8, 9.45, 10.91, 13.56],
    async setup(g) {
      const lift = g.rides.lift('consolidated_cage');
      lift.park(2);
      g.player.teleport(lift.def.x, lift.y + 0.05, lift.def.z, 0);
      g.cam.yaw = 0;
      quest(g, 'mq10', 1);
      await wait(1.2);
      lift.lever(-1);
      await playing(g, 'knock');
    },
    also: g => g.rides.lift('consolidated_cage').stuck ? ['cage left hanging'] : [],
  },
  scales: {
    settle: 3.2,
    frames: [0.72, 2.76, 4.27, 6.5, 8.45, 9.53],
    title: '10  The wall has scales (quest 11)', query: 'new&opening=none&poi=pump_house&peace',
    async setup(g) {
      // The previous objective cleared the pump floor. Approach the actual
      // spindle and use its prompt, so the shot depends on the live event.
      quest(g, 'mq11', 4);
      g.rpg.props.refresh();
      const wheel = g.rpg.interact.get('main_pump'), p = wheel.pos;
      g.player.teleport(p.x - 1.45, p.y + 0.12, p.z, Math.PI / 2);
      await until(() => g.player.grounded);
      const { x, y, z } = g.player.pos;
      if (g.rpg.interact.pick(x, y, z, 1, 0) !== wheel) throw Error('wheel out of reach');
      wheel.use();
      await playing(g, 'scales');
    },
    also(g) { return g.state.getFlag('script:pumps:running') ? [] : ['the pumps are off']; },
  },
  crowe: {
    settle: 0.8,
    frames: [0.63, 1.48, 2.51, 3.58, 5.42, 7.72, 10.52, 11.59],
    title: '11  Tinplate Crowe (quest 12)', query: 'new&opening=none&poi=mother_lode',
    async setup(g) {
      g.player.teleport(386, 6.1, 422, Math.PI / 2);
      fight(g, 'mq12', 7);
      await playing(g, 'crowe');
    },
  },
  wakes: {
    // After the fight and Sam's conversation the chamber is clear. Give
    // the game's exposure time to adapt to the mine after the street cut.
    again: true, settle: 3.2,
    frames: [1.48, 5.46, 6.31, 7.44, 8.61, 9.47, 11.88, 14.85],
    title: '12  She wakes (quest 12)',
    query: 'new&opening=none&poi=mother_lode&peace',
    async setup(g) {
      g.player.teleport(392, 6.1, 424, 0);
      quest(g, 'mq12', 10);
      await playing(g, 'wakes');
    },
  },
  aboard: {
    title: '13  All aboard (quest 13)', query: 'new&opening=none&poi=underhalt&peace',
    frames: [0.65, 6.92, 10.27, 11.97, 14.21, 15.43],
    async setup(g) {
      quest(g, 'mq13', 1);
      g.rpg.props.refresh();
      const points = g.rpg.interact.get('deep_line_points'), p = points.pos;
      g.player.teleport(p.x - 0.89, p.y + 0.11, p.z, Math.PI / 2);
      await until(() => g.player.grounded);
      const { x, y, z } = g.player.pos;
      if (g.rpg.interact.pick(x, y, z, 1, 0) !== points) throw Error('points out of reach');
      points.use();
      await playing(g, 'aboard');
    },
    also(g) {
      const tr = g.train, bad = [];
      if (g.story.step('mq13') !== 2 || tr.riding) bad.push('boarded without the player');
      if (tr.scripted || tr.speed || Math.abs(tr.s - tr.underhaltB) > 0.04) bad.push('coach left the side stairs');
      if (g.story.boarding.platform || !g.story.boarding.passengers?.sam.root.visible) bad.push('nobody waiting on the step');
      return bad;
    },
  },
  hand: {
    title: '1  Thrown off the train (quest 1)',
    query: 'new&opening=roof',
    tail: 2.4,
    async setup(g) { await until(() => g.story.opening.t > 4.6); g.story.opening.hand(); },
  },
  river: {
    title: '1b The bank, and Sato (quest 1)',
    query: 'new&opening=river',
    async setup(g) { await playing(g, 'river'); },
  },
  lift: {
    title: '2  Up the wall (quest 1, free)',
    // (struck down in the cage, the ride goes on: it is over at the top)
    dieSettle: 15,
    // (taken over before the cut to the street, they are still in the cage, at the top; from the cut on, where watching leaves them)
    ends: { before: 17.6, pos: [257.4, 250.4, 187.5] },
    // the cage waits at the top for whoever rides it next
    also(g) { const l = g.rides.lift('long_drop'); return l.at === 1 && !l.v ? [] : ['the cage is at stop ' + l.at + ', moving ' + l.v]; },
    query: 'new&opening=none&poi=brasscap_halt',
    async setup(g) {
      quest(g, 'mq01', 2);
      const l = g.rides.lift('long_drop');
      l.park(0);
      g.player.teleport(258, l.y + 0.05, 187.2, 0);
      g.cam.yaw = 0;
      await wait(1.2);
      l.lever(1);
      await playing(g, 'lift');
    },
  },
  dollar: {
    title: '4  It is only a dollar, and what it cost (quest 4)',
    query: 'new&opening=none&poi=saloon',
    settle: 1.5,
    async setup(g) {
      quest(g, 'mq04', 1);
      await wait(1);
      g.story.beside('amos');
      await wait(0.4);
      g.story.play('dollar');
      await playing(g, 'dollar');
    },
  },
  deacon: {
    frames: [0.54, 1.65, 3.75, 5.42],
    title: '5  The Deacon (quest 5, yields)',
    query: 'new&opening=none&poi=mission',
    // (awake, he comes for you)
    settle: 1.5,
    async setup(g) {
      fight(g, 'mq05', 5);
      g.player.teleport(88.4, 336.2, 219.2, Math.PI / 2);
      g.cam.yaw = Math.PI / 2;
      await playing(g, 'deacon');
    },
  },
  bess: {
    car: true,
    frames: [0.98, 2.64, 3.62, 4.56],
    title: '8  Boiler Bess (quest 8, yields)',
    query: 'new&opening=none',
    settle: 1.5,
    async setup(g) {
      fight(g, 'mq08', 3);
      const tender = g.train.vehicles[1];
      const v = g.player.pos.clone();
      g.train.toWorld(tender, v.set(0, 2.8, -2.4), v);
      g.player.teleport(v.x, v.y, v.z, tender.node.rotation.y);
      await playing(g, 'bess');
    },
  },
  hobb: {
    frames: [0.6, 1.01, 2.23, 3.56, 5.48],
    title: '9  Ma Hobb (quest 9, yields)',
    query: 'new&opening=none&poi=houses_river',
    settle: 1.5,
    async setup(g) {
      fight(g, 'mq09', 3);
      g.player.teleport(90, 18.3, 331, -Math.PI / 2);
      g.cam.yaw = -Math.PI / 2;
      await playing(g, 'hobb');
    },
  },
  hat: {
    title: '1c Jim and the hat (quest 1, up Main Street)',
    // (it is play: the drifter stands in the street with the thumb off the stick, looking up it at the sheriff's)
    query: 'new&opening=none&poi=saloon',
    async setup(g) {
      const [x, z] = [230.5, 90];
      const yaw = Math.atan2(214 - x, 62 - z);
      g.player.teleport(x, g.terrain.heightAt(x, z) + 0.05, z, yaw);
      g.cam.yaw = yaw;
      quest(g, 'mq01', 5);
      await playing(g, 'hat');
    },
  },
  rim: {
    title: '2b The rim, on the way home (quest 2)',
    query: 'new&opening=none&poi=cliff_lift_top',
    async setup(g) {
      quest(g, 'mq02', 5);
      await wait(1);
      g.story.beside('amos');
      await playing(g, 'rim');
    },
  },
  ledger: {
    title: '5  The bell, and what it was for (quest 5)',
    query: 'new&opening=none&poi=mission',
    async setup(g) {
      quest(g, 'mq05', 7);
      for (const m of [...g.mobs.list]) if (m.def.id === 'boss_deacon' || m.wpos.distanceTo(g.player.pos) < 80) g.mobs.dismiss(m);
      await playing(g, 'ledger');
    },
  },
  // The same page, for one who beat him at the bottom of the well: they are put back beside what he dropped.
  well: {
    scene: 'ledger',
    title: '5  The bell, won in the Cistern (quest 5)',
    query: 'new&opening=none&poi=mission',
    async setup(g) {
      for (const m of [...g.mobs.list]) if (m.def.id === 'boss_deacon' || m.wpos.distanceTo(g.player.pos) < 80) g.mobs.dismiss(m);
      g.player.teleport(95.2, 326.4, 247, 2.4);
      await wait(0.3);
      await until(() => g.player.grounded);
      for (const m of [...g.mobs.list]) if (m.wpos.distanceTo(g.player.pos) < 40) g.mobs.dismiss(m);
      g.wonAt = g.player.pos.clone();
      quest(g, 'mq05', 7);
      await playing(g, 'ledger');
    },
    also(g) {
      const off = g.player.pos.distanceTo(g.wonAt);
      return off > 1 ? [`${off.toFixed(1)} m from where the fight was won`] : [];
    },
  },
  daylight: {
    title: '6  Daylight (quest 6, free)',
    // (looked at once the cage is down, whenever the scene ended: it runs on, and landing moves the quest on)
    settle: 10,
    dieSettle: 15,
    query: 'new&opening=none&poi=cliff_lift_top',
    async setup(g) {
      quest(g, 'mq06', 1);
      const l = g.rides.lift('long_drop');
      l.park(1);
      g.player.teleport(258, l.y + 0.05, 187.2, Math.PI);
      g.cam.yaw = Math.PI;
      await wait(1.2);
      l.lever(-1);
      await playing(g, 'daylight');
    },
  },
  cord: {
    title: '8  The empty chain, and the cord (quest 8)',
    // (the train runs on: where they stand is where they stand in the cab)
    car: true,
    query: 'new&opening=none',
    async setup(g) {
      quest(g, 'mq08', 6);
      const loco = g.train.loco;
      const v = g.player.pos.clone();
      g.train.toWorld(loco, v.set(0, 1.6, -2), v);
      g.player.teleport(v.x, v.y, v.z, loco.node.rotation.y);
      await wait(0.6);
      g.story.play('cord');
      await playing(g, 'cord');
    },
  },
  count: {
    title: '13 The count (quest 13)',
    query: 'new&opening=none&poi=brasscap_halt',
    // (it waits for the one tap; then the crane, and the Halt again)
    settle: 3,
    async setup(g) {
      quest(g, 'mq13', 5);
      await playing(g, 'count');
    },
  },
  // not a scene: a new game from the choice of drifter on, as the player gets it
  newgame: {
    title: '1  (play) the first seconds of a new game',
    query: 'new',
    length: 7,
    async setup() {},
  },
  // not a scene: on the bench at the Halt, and the talk with Sato there
  bench: {
    title: '1c (play) sit, breathe',
    query: 'new&opening=river',
    length: 9,
    async setup(g) {
      await playing(g, 'river');
      g.story.director.stop('skip');
      await until(() => !g.story.director.scene);
      setTimeout(() => g.rpg.talkTo(g.story.npcAt('sato')), 4500);
    },
  },
  // not a scene: spoken to from the saddle, and Amos's fence
  saddle: {
    title: '2  (play) down from the saddle to talk',
    query: 'new&opening=none&poi=brasscap&mount',
    length: 6,
    async setup(g) {
      quest(g, 'mq01', 6);
      await wait(1);
      g.story.beside('larkin');
      g.horse.mount();
      await until(() => g.horse.mounted);
      await wait(1);
      g.rpg.talkTo(g.story.npcAt('larkin'));
    },
  },
  bottles: {
    title: '2  (play) the bottles on the fence (quest 2)',
    query: 'new&opening=none&poi=pruitt_homestead',
    length: 8,
    async setup(g) {
      quest(g, 'mq02', 3);
      await wait(1);
      g.story.beside('amos');
      // (the quest hands them over at level 2)
      g.state.save.level = 3;
      g.state.giveItem('rev_navy');
      g.state.equip('rev_navy');
      await wait(0.5);
      g.extras.activities.start('act_bottles');
    },
  },
  // not a scene: the first fight, on a car's roof in the open, and the next in the tunnel
  roof: {
    title: '1  (play) the first lookout, in the open',
    query: 'new&opening=roof',
    length: 9,
    async setup(g) {
      const o = g.story.opening;
      await until(() => o.t > 4.6);
      const v = g.train.vehicles[5];
      const d = v.model.decks[0];
      o.put(v, g.player.pos.clone().set(0, d.y + 0.06, d.minZ + 0.9));
      g.player.yaw = g.cam.yaw = v.yaw;
    },
  },
  bore: {
    title: '1  (play) a fight in the tunnel',
    query: 'new&opening=roof',
    length: 9,
    async setup(g) {
      const o = g.story.opening;
      await until(() => o.t > 4.6);
      o.warned = o.through = true;
      const v = g.train.vehicles[5];
      const d = v.model.decks[0];
      g.train.jump(o.mouth + 130);
      o.put(v, g.player.pos.clone().set(0, d.y + 0.06, d.minZ + 0.9));
      g.player.yaw = g.cam.yaw = v.yaw;
      await wait(0.8);
    },
  },
};
