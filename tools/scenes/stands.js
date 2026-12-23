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

const STANDS = {
  wakes: {
    title: '12  She wakes (quest 12)',
    query: 'new&opening=none&poi=mother_lode',
    async setup(g) {
      g.player.teleport(392, 6.1, 424, 0);
      quest(g, 'mq12', 10);
      await playing(g, 'wakes');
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
