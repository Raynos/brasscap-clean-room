// How to set up each scene for the camera (film.mjs) and for the skip test
// (skips.mjs). Run in the page: `g` is the game. A stand puts the drifter, the
// quest and the world where the scene begins, and starts it.
const wait = (secs) => new Promise((ok) => setTimeout(ok, secs * 1000));
const until = async (ok, secs = 30) => { for (let i = 0; i < secs * 20; i++) { if (ok()) return true; await wait(0.05); } throw new Error('stand timed out: ' + ok); };
const playing = (g, id) => until(() => g.story.director.scene?.id === id);
/** A quest on its `step`, everything before it done. */
const quest = (g, id, step) => {
  const n = Number(id.slice(2));
  for (let i = 1; i < n; i++) g.state.save.quests[`mq${String(i).padStart(2, '0')}`] = { state: 'done', objective: 0, counts: [] };
  const def = g.rpg.quests.def(id);
  g.state.save.quests[id] = { state: 'active', objective: step, counts: def.objectives.map((o, i) => (i < step ? (o.count ?? 1) : 0)) };
};

const STANDS = {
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
};
