// Puts each of the five daily dungeon rules on a daily dungeon in the running
// game and reads what it does, for docs/round-1. Paste into the page (the game
// handle is window.__bc), then:
//   __rules.start({ dungeon: 'mission' })   // or 'hanging_houses', 'mother_lode'
//   __rules.poll()                          // { done, out: [lines] }
// For each rule it marks the dungeon cleared by the story, rides out past the
// put-away distance, sets the day's rule, comes back in and reads the foes
// that stand again: their health against as built, the weight of their
// blows, the way-in toast, and blows that really land on the drifter (kept
// alive by a heal every frame: no damage cheat on the foes). Then the boss
// falls to one blow and the pay toast is read. Between rules the
// probe takes the dungeon's foes out and lets them stand again, as a new day does.
(() => {
  const g = __bc.game;
  const THREE = __bc.THREE;
  const bus = __bc.bus;
  const out = [];
  let done = false;
  const say = (s) => out.push(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const SPOT = {
    mission: { at: [94, 336.6, 224], camp: 'mission', story: 'script:mission:bell_silenced', boss: 'boss_deacon' },
    hanging_houses: { at: [84.6, 18.8, 328], camp: 'hanging_houses', story: 'script:houses:cleared', boss: 'boss_ma_hobb' },
    mother_lode: { at: [392, 6.5, 422], camp: 'mother_lode', story: 'script:queen:wakes', boss: 'boss_crowe' },
  };
  async function run(o) {
    const DL = await import('/src/game/rpg/daily-logic.ts');
    const R = await import('/src/game/rules/index.ts');
    const sp = SPOT[o.dungeon];
    const boss = DL.DAILY_DUNGEONS.find((d) => d.id === o.dungeon).boss;
    if (o.at) sp.at = o.at;
    const toasts = [];
    bus.on('toast', (t) => toasts.push(t.text));
    const daily = g.rpg.daily;
    const flags = g.state.save.flags;
    flags[sp.story] = 1;
    // a heal every frame: the drifter stands among them and takes blows
    const keep = setInterval(() => g.state.heal(99999), 50);
    // the blows that land: what the foe's kind would deal as built, and what it deals
    const blows = [];
    const host = g.mobs;
    const orig = host.hurtPlayer.bind(host);
    host.hurtPlayer = (m, mult, opt) => {
      const before = g.state.hp;
      const r = orig(m, mult, opt);
      const took = before - g.state.hp;
      if (took > 0) {
        const fix = { next: () => 0.5 };
        const a = R.enemyHit({ enemyLevel: m.level, dmgMult: m.def.dmgMult, playerLevel: g.state.level, armor: g.state.armor, attackMult: mult, rng: fix });
        const b = R.enemyHit({ enemyLevel: m.level, dmgMult: m.dmgMult, playerLevel: g.state.level, armor: g.state.armor, attackMult: mult, rng: fix });
        blows.push({ who: m.def.id, rule: m.rule, took, asBuilt: a, ruled: b });
      }
      return r;
    };
    const far = [sp.at[0] + 260, 0, sp.at[2] + 40];
    for (const rule of DL.DUNGEON_RULES) {
      // ride out: everything inside is put away (a foe still fighting would carry
      // yesterday's rule in with it, so the probe takes them all out)
      far[1] = g.terrain.heightAt(far[0], far[2]) + 1;
      g.player.teleport(far[0], far[1], far[2], 0);
      const inside = (c) => !!c && (c === sp.camp || c.startsWith(sp.camp + '.'));
      for (const m of [...g.mobs.list]) if (inside(m.camp)) g.mobs.despawn(m);
      for (const st of g.mobs.spawns) {
        if (!inside(st.s.camp)) continue;
        st.mob = null;
        st.away = true;
        if (st.nextAt === Infinity) st.nextAt = 0;
      }
      await wait(1500);
      delete flags[DL.dungeonPaidKey(o.dungeon)];
      daily.ruleFor = () => rule;
      toasts.length = 0;
      blows.length = 0;
      g.player.teleport(sp.at[0], sp.at[1], sp.at[2], 0);
      await wait(o.stand ?? 9000);
      const foes = g.mobs.list.filter((m) => !m.dead && (m.camp === sp.camp || m.camp.startsWith(sp.camp + '.')));
      const hp = foes.map((m) => m.maxHp / Math.max(1, Math.round(R.enemyBaseHp(m.level) * m.def.hpMult)));
      const dm = foes.map((m) => m.dmgMult / m.def.dmgMult);
      const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
      const took = blows.reduce((n, b) => n + b.took, 0);
      const built = blows.reduce((n, b) => n + b.asBuilt, 0);
      const ruled = blows.reduce((n, b) => n + b.ruled, 0);
      const way = toasts.find((t) => t.startsWith('Today:')) ?? '(no way-in toast)';
      // the boss falls to one blow: the pay toast
      const b = foes.find((m) => m.def.id === boss);
      let pay = '(no boss)';
      if (b) {
        toasts.length = 0;
        g.mobs.damage(b, b.hp + 1, { dir: new THREE.Vector3(0, 0, 1) });
        await wait(1500);
        pay = toasts.find((t) => t.includes('+$')) ?? '(no pay toast)';
      }
      say(
        `${rule.name}: ${foes.length} foes, health x${avg(hp).toFixed(2)}, blows x${avg(dm).toFixed(2)} | ` +
          `${blows.length} blows landed, took ${took} (as built ${built}, ruled ${ruled}, x${(ruled / Math.max(1, built)).toFixed(2)}) | ${way} | ${pay}`,
      );
    }
    clearInterval(keep);
    host.hurtPlayer = orig;
    done = true;
  }
  window.__rules = {
    start(o) {
      run(o).catch((e) => {
        say('ERROR ' + (e && e.stack ? e.stack : e));
        done = true;
      });
      return 'started';
    },
    poll() {
      return JSON.stringify({ done, out });
    },
  };
  return 'ok';
})();
