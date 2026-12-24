// The set pieces of the bosses who are met on the ground, for boss-strip.mjs:
// `film(label, seconds[])` takes pictures at those seconds from now.
const go = (P, js) => P.eval(`(async () => { const g = __bc.game, S = __s, inj = __bc.input.inject, sys = (n) => g.systems.find((s) => s.constructor?.name === n || s.boss_name === n); ${js}; return 1; })()`);

export const PLACES = {
  thunder: { id: 'boss_old_thunder', lvl: 20, at: [334, 251, 412, 1.57], flags: ['script:queen:wakes'] },
  deacon: { id: 'boss_deacon', lvl: 8, at: [90.4, 336.2, 219.2, 1.57], story: 'mq05', flags: ['scene:deacon'] },
  hobb: { id: 'boss_ma_hobb', lvl: 12, at: [84.6, 18.5, 340, 3.14], story: 'mq09' },
  crowe: { id: 'boss_crowe', lvl: 16, at: [384, 6.3, 422, 1.57], story: 'mq12' },
  lou: { id: 'elite_lariat_lou', lvl: 10, at: [309, 17.4, 233, 1.57], story: 'mq06' },
};

const wake = (P, F) => go(P, `await S.until(() => S.boss('${F.id}'), 8); const b = S.boss('${F.id}'); b.setAggro(true); b.alerted = true`);
const playing = (phase) => `g.bossStage.playing?.phase === '${phase}'`;
const last = async (P, film, at) => { await film('hold', [0.6, 1.6]); await go(P, `inj.tap('attack')`); await film('last', at); };

export const STRIPS = {
  async thunder(P, F, film, from) {
    await wake(P, F);
    if (from === 'turn') {
      await go(P, `await S.until(() => ${playing('intro')}, 25)`);
      await film('intro', [0.3, 1.2, 2.2, 3.2, 4.4]);
    }
    await go(P, `await S.until(() => !g.bossStage.active && !S.boss('${F.id}').burrowed, 25)`);
    await go(P, `await S.until(() => { S.hurt('${F.id}', 0.55); return ${playing('intro')}; }, 25)`);
    if (from === 'turn') { await film('teeth', [0.5, 1.3, 1.9, 2.5, 3.1, 3.9]); await go(P, `await S.until(() => !g.bossStage.active, 9)`); await film('ring', [0.4]); }
    const ring = `const Y = g.systems.find((s) => s.crashes !== undefined), gun = () => { const p = g.player.pos, t = Y.hunt.gunAt, y = g.cam.yaw, dx = t.x - p.x, dz = t.z - p.z, n = Math.hypot(dx, dz) || 1; inj.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n); }, shoots = () => { if (Y.state === 'draw') g.combat.gongs.get(Y.hunt)?.struck(); };`;
    await go(P, `${ring} await S.until(() => { S.hurt('${F.id}', 0); return Y.state === 'draw'; }, 40)`);
    await film('draw', [0.5, 1.6, 2.6]);
    await go(P, `${ring} await S.until(() => { if (Y.state !== 'lost' && !g.bossStage.active) S.hurt('${F.id}', 0); shoots(); return ${playing('intro')} && Y.state === 'lost'; }, 60)`);
    await film('knock', [0.4, 0.9, 1.4, 1.9, 2.4, 3]);
    await go(P, `await S.until(() => !g.bossStage.active, 6)`);
    await film('hunted', [0.3, 1.8, 2.7]);
    await go(P, `${ring} await S.until(() => { gun(); return Y.hunt.thrown === 1; }, 40)`);
    await film('further', [0.3]);
    await go(P, `${ring} await S.until(() => { gun(); return Y.state === 'draw'; }, 40); inj.move(0, 0)`);
    await film('deep', [0.3, 1.2]);
    await go(P, `${ring} await S.until(() => { shoots(); if (!g.bossStage.active && Y.state !== 'lost') S.hurt('${F.id}', 0); return g.rpg.interact.get('thunder:rope').enabled(); }, 60)`);
    await film('bow', [0.1]);
    await go(P, `g.rpg.interact.get('thunder:rope').use()`);
    await film('ride', [0.5, 1.1]);
    for (const n of [1, 2]) {
      await go(P, `await S.until(() => (g.systems.find((s) => s.crashes !== undefined)?.crashes ?? 9) >= ${n}, 30)`);
      await film(`crash${n}`, [0.1, 0.35, 0.7]);
    }
    await go(P, `await S.until(() => ${playing('hold')}, 60)`);
    await last(P, film, [0.2, 0.5, 0.9, 1.4, 2, 3, 4.5, 7]);
  },
  async deacon(P, F, film) {
    await wake(P, F);
    await go(P, `await S.until(() => !g.state.sceneHeld && !g.bossStage.active, 20); await S.until(() => { S.hurt('${F.id}', 0.3); return ${playing('intro')}; }, 20)`);
    await film('turn', [0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9, 3.4, 4, 4.5, 4.8, 5.6]);
    await go(P, `await S.until(() => g.rpg.interact.get('deacon_well').enabled(), 9)`);
    await film('well', [0.3]);
    await go(P, `g.rpg.interact.get('deacon_well').use(); await S.until(() => S.boss('${F.id}').mem.met === 1, 9)`);
    await film('below', [0.5, 8]);
    const N = `const S0 = g.rpg.interact.get('deacon_bell'), wade = () => { const p = g.player.pos, y = g.cam.yaw, dx = 92 - p.x, dz = 243.4 - p.z, n = Math.hypot(dx, dz) || 1; inj.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n); if (S0.enabled() && n < 3.9) S0.use(); };`;
    await go(P, `await S.until(() => { S.hurt('${F.id}', 0); return ${playing('intro')}; }, 20)`);
    await film('water', [0.6, 1.4, 2.4, 3.2]);
    await go(P, `await S.until(() => !g.bossStage.active, 6)`);
    await film('deep', [0.4]);
    await go(P, `${N} await S.run(4, wade)`);
    await film('toll', [0.1]);
    await go(P, `${N} await S.until(() => { wade(); return g.combat.lent === null; }, 40); inj.move(0, 0)`);
    await film('drained', [0.1]);
    await go(P, `await S.until(() => { S.hurt('${F.id}', 0); return ${playing('hold')}; }, 40)`);
    await last(P, film, [0.2, 0.8, 1.2, 1.5, 1.7, 2.3, 3.2, 3.8, 4.1, 4.4, 5, 6.5]);
    await film('after', [2]);
  },
  async hobb(P, F, film) {
    await wake(P, F);
    await go(P, `await S.until(() => !g.state.sceneHeld && !g.bossStage.active, 20); await S.until(() => { S.hurt('${F.id}', 0); return ${playing('intro')}; }, 20)`);
    await film('turn', [0.4, 1, 1.6, 2, 2.3, 2.6, 3.2]);
    await go(P, `await S.until(() => !g.bossStage.active, 9)`);
    const Y = `const W = g.systems.find((s) => s.tricks !== undefined), T = W.tricks, water = () => { const p = g.player.pos, t = T.butt, y = g.cam.yaw, dx = t.x - p.x, dz = t.z - p.z, n = Math.hypot(dx, dz) || 1; inj.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n); };`;
    await film('fire', [0.4, 1.5]);
    await go(P, `${Y} await S.until(() => { S.hurt('${F.id}', 0); return T.now === 'rolls'; }, 20)`);
    await film('rolls', [1.6, 2.6, 3.4]);
    await go(P, `${Y} await S.until(() => { if (T.now === 'none' && !g.bossStage.active) S.hurt('${F.id}', 0); return T.now === 'chained'; }, 50)`);
    await film('chain', [0.6, 1, 1.6, 2.3, 3]);
    await go(P, `${Y} await S.until(() => !g.bossStage.active, 6); await S.run(1.2, water)`);
    await film('drags', [0.1]);
    await go(P, `${Y} await S.until(() => { water(); return T.now === 'none'; }, 16); inj.move(0, 0)`);
    await film('drowned', [0.1]);
    await go(P, `await S.until(() => { S.hurt('${F.id}', 0); return ${playing('hold')}; }, 40)`);
    await last(P, film, [0.2, 0.5, 0.9, 1.4, 2, 3, 5]);
  },
  async crowe(P, F, film, from) {
    await wake(P, F);
    if (from === 'turn') {
      await go(P, `await S.until(() => ${playing('intro')}, 12)`);
      await film('meet', [0.3, 1.1, 2, 2.9]);
    }
    await go(P, `await S.until(() => !g.bossStage.active, 20)`);
    // (his steps one after another, each cut short)
    await go(P, `await S.until(() => { const b = S.boss('${F.id}'), k = b.mem; if ((k.phase ?? 1) >= 5) return ${playing('intro')}; k.vent = k.shut = k.men = 0; b.openT = 0; S.hurt('${F.id}', 0); return false; }, 60)`);
    if (from !== 'finish') {
      await film('boil', [0.4, 1.3, 1.9, 2.6, 3.05, 3.4, 3.8, 4.4, 5.1]);
      await go(P, `await S.until(() => !g.bossStage.active, 9)`);
      await film('dark', [0.6, 1.8, 3, 4.5]);
    } else await go(P, `await S.until(() => !g.bossStage.active, 9)`);
    await go(P, `await S.until(() => { const b = S.boss('${F.id}'), k = b.mem; k.pipes = k.shut = 0; if ((k.phase ?? 1) >= 6 && !${playing('hold')}) { k.round = (k.rounds ?? 3) - 1; k.spent = 1; } if (b.openT > 0 || (k.phase ?? 1) < 6) S.hurt('${F.id}', 0); return ${playing('hold')}; }, 60)`);
    await last(P, film, [0.12, 0.5, 0.9, 1.05, 1.3, 1.8, 2.4, 3.4, 4.8]);
  },
  async lou(P, F, film) {
    await wake(P, F);
    await go(P, `await S.until(() => ${playing('intro')}, 6)`);
    await film('meet', [0.3, 1, 1.8, 2.8]);
    await go(P, `await S.until(() => !g.bossStage.active, 6)`);
    await go(P, `await S.until(() => { S.hurt('${F.id}', 0); return ${playing('intro')}; }, 30)`);
    await film('turn', [0.4, 1, 1.7, 2.4]);
    await go(P, `await S.until(() => !g.bossStage.active, 9)`);
    await film('rides', [0.8, 2, 3.5, 5, 6.5]);
    await go(P, `await S.until(() => { S.hurt('${F.id}', 0); return ${playing('hold')}; }, 40)`);
    await last(P, film, [0.2, 0.6, 1, 1.6, 2.4, 3.4, 5]);
  },
};

/** To the boss's own ground, with the story as it stands then. */
export async function goTo(P, F) {
  await P.eval(`(() => { const g = __bc.game, Q = g.rpg.quests, st = g.state; const M = ['mq01','mq02','mq03','mq04','mq05','mq06','mq07','mq08','mq09','mq10','mq11','mq12','mq13']; const upTo = ${JSON.stringify(F.story ?? null)}; const xp = st.gainXp; st.gainXp = () => 0; try { if (upTo) { for (const id of M.slice(0, M.indexOf(upTo))) { const d = Q.def(id); if (Q.stateOf(id) === 'done') continue; if (Q.stateOf(id) !== 'active') Q.start(d); Q.complete(d, undefined, true); } const d = Q.def(upTo); if (Q.stateOf(upTo) !== 'active') Q.start(d); } } finally { st.gainXp = xp; } for (const f of ${JSON.stringify(F.flags ?? [])}) st.setFlag(f, 1); st.save.level = ${F.lvl}; st.revive(1); return 1; })()`);
  await P.eval(`(async () => { __bc.game.physics.ensureTerrain({ x: ${F.at[0]}, y: ${F.at[1]}, z: ${F.at[2]} }); __k.at(${F.at.join(',')}); await __s.run(1); return 1; })()`);
}
