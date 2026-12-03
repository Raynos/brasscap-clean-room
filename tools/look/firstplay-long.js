// Minutes two to six, played on from where firstplay.js stops: the coyotes
// finished, the job handed in, the first gun from Fitch and a look at his
// shop, the gun fired, the bounty board read and a poster taken, a fight with
// the rustlers by the Long Drop that hurts (a tonic) and then kills, the
// wake at the hitching post, Save & Quit to the title and Continue. Through
// the game's own input and the buttons a player clicks; no warps, no cheats.
// firstplay.sh -l loads it once firstplay.js is done.
(() => {
  const g = __bc.game;
  const fp = window.__fp;
  const { sleep, note, walk, tap, step, here, aim } = fp.h;
  fp.h.restart();
  const P = g.rpg.panels;
  const click = (sel) => {
    const el = document.querySelector(sel);
    if (el) el.click();
    return !!el;
  };
  const quest = (id) => g.rpg.quests.stateOf(id);
  const hp = () => `${Math.round(g.state.hp)}/${Math.round(g.state.maxHp)}`;
  let healed = false;
  let now = '';
  /** Below 40%: drink a tonic, once, as a player would in a fight. */
  async function tonicIfLow() {
    if (healed || g.state.dead || g.state.hp >= g.state.maxHp * 0.4) return;
    healed = true;
    step('hurt: a tonic');
    note(`hurt to ${hp()}, best tonic ${g.state.bestTonic() ?? 'none'}: drinking it`);
    __bc.input.inject.tap('heal');
    await sleep(1.6);
    note(`after the tonic ${hp()}`);
    step(now);
  }

  /** Walk up to someone and talk: confirm through every line, take what is offered. */
  async function talkTo(id, what) {
    const a = g.rpg.npcs.get(id);
    if (!a) return note(`${id} is not in the world`);
    await walk(a.pos.x + 2.6, a.pos.z, 30, 1.2);
    await walk(a.pos.x + 1.5, a.pos.z, 5, 0.6);
    // a townsman walks on while the drifter comes up (and a walker can hold him off), so
    // a second try goes again to where they stand now
    for (let t = 0; t < 2 && !P.isOpen; t++) {
      if (t) {
        // straight at them from where he stands (a trough or a walker can hold the far side)
        const p = g.player.pos;
        const d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z) || 1;
        await walk(a.pos.x + ((p.x - a.pos.x) / d) * 1.2, a.pos.z + ((p.z - a.pos.z) / d) * 1.2, 5, 0.5);
      }
      await tap('interact', 0.4);
      for (let i = 0; i < 12 && !P.isOpen; i++) await sleep(0.25);
    }
    if (!P.isOpen) {
      note(`interact opened nothing beside ${id} (${what}) at ${here()}`);
      return false;
    }
    for (let i = 0; i < 16 && P.isOpen && !P.current; i++) {
      // a reward with a choice needs its card clicked first, as a player does
      click('.pn-dlg [data-act=choose]');
      await tap('confirm', 1.1);
    }
    if (P.isOpen && !P.current) {
      note(`the talk with ${id} was still up after sixteen confirms`);
      click('.pn-dlg [data-act=bye]');
    }
    return true;
  }

  /** Fight what is near for `secs`: close in, swing, roll now and then; `each` runs every beat. */
  async function fight(x, z, secs, each) {
    const t0 = performance.now();
    let swings = 0;
    while (performance.now() - t0 < secs * 1000) {
      if (each && (await each()) === 'stop') break;
      const p = g.player.pos;
      const m = g.mobs.list
        .filter((o) => !o.dead && Math.hypot(o.wpos.x - p.x, o.wpos.z - p.z) < 45)
        .sort((a, b) => Math.hypot(a.wpos.x - p.x, a.wpos.z - p.z) - Math.hypot(b.wpos.x - p.x, b.wpos.z - p.z))[0];
      if (!m) {
        aim({ x, z, near: 3 });
        await sleep(0.4);
        continue;
      }
      aim({ x: m.wpos.x, z: m.wpos.z, near: 1.7 });
      if (Math.hypot(m.wpos.x - p.x, m.wpos.z - p.z) < 2.6) {
        __bc.input.inject.tap('attack');
        swings++;
        if (swings % 7 === 0) __bc.input.inject.tap('dodge');
      }
      await sleep(0.4);
    }
    aim(null);
    __bc.input.inject.move(0, 0);
  }

  (async () => {
    // ---- the coyotes, if the short run left some
    if (quest('mq01') === 'active') {
      step((now = 'finish the coyotes'));
      await fight(250, 14, 90, async () => {
        await tonicIfLow();
        return quest('mq01') !== 'active' || g.rpg.quests.waypoints().every((w) => w.npc) ? 'stop' : null;
      });
    }
    await tonicIfLow();
    note(`mq01 is ${quest('mq01')}, level ${g.state.level}, hp ${hp()}, $${g.state.money}`);

    // whatever is still after him (a happening's pack turns up on the stage road) is seen off first,
    // as a player does: else it chases him back to town and bites the whole way
    const hunted = () => g.mobs.list.some((o) => !o.dead && o.aggro && Math.hypot(o.wpos.x - g.player.pos.x, o.wpos.z - g.player.pos.z) < 25);
    if (hunted()) {
      step((now = 'see off what is still after him'));
      await fight(g.player.pos.x, g.player.pos.z, 45, async () => {
        await tonicIfLow();
        return hunted() ? null : 'stop';
      });
      note(`saw them off: hp ${hp()}, still hunted: ${hunted()}`);
    }

    step('hand in to the sheriff');
    const run = __bc.input.inject;
    run.hold('sprint', true);
    // back by the stage road, as a player steers (a beeline from the east runs into the backs of Main Street)
    if (g.player.pos.x > 246 || g.player.pos.z < 30) {
      await walk(250, 10, 25, 4);
      await walk(245, 24, 10, 3);
      await walk(234, 38, 10, 3);
    }
    await walk(229, 50, 15, 3);
    await walk(229, 64, 15, 3);
    run.hold('sprint', false);
    await talkTo('larkin', 'hand in');
    note(`mq01 is ${quest('mq01')}, $${g.state.money}, level ${g.state.level}`);

    step('the first gun at Fitch');
    await talkTo('fitch', 'the gun');
    note(`mq02 is ${quest('mq02')}; the gun in hand: ${g.state.weapon('ranged')?.id ?? 'none'}`);
    // and his shop: talk again and take the Trade button
    step('Fitch\'s shop');
    const f = g.rpg.npcs.get('fitch');
    const opened = async () => {
      await tap('interact', 0.4);
      for (let i = 0; i < 20 && !P.isOpen; i++) await sleep(0.25);
      return P.isOpen;
    };
    if (!(await opened())) {
      await walk(f.pos.x + 1.5, f.pos.z, 4, 0.6);
      await opened();
    }
    if (click('.pn-dlg [data-act=trade]')) {
      await sleep(1.6);
      const rows = [...document.querySelectorAll('[data-act=stock]')];
      const can = rows.filter((r) => !r.classList.contains('locked') && !r.classList.contains('cant'));
      note(`Fitch's shop: ${rows.length} rows, ${can.length} he can afford; $${g.state.money}`);
      if (can.length) {
        can[0].click();
        await sleep(1.2);
        const before = g.state.money;
        if (click('[data-act=buy]:not([disabled])')) {
          await sleep(1.2);
          note(`bought ${can[0].dataset.arg} for $${before - g.state.money}`);
        } else note('the buy button was off');
      }
      await sleep(1.2);
      await tap('cancel', 0.8);
      if (P.isOpen) P.close();
    } else {
      note('no Trade button in the talk with Fitch');
      if (P.isOpen) P.close();
    }

    step('fire the new gun');
    await walk(228, 80, 8, 1.5);
    await tap('ranged', 1.0);
    run.hold('aim', true);
    await sleep(0.7);
    for (let i = 0; i < 6; i++) await tap('attack', 0.5);
    await tap('reload', 1.8);
    run.hold('aim', false);
    await tap('holster', 0.8);

    step('read the bounty board');
    // right up to it: the board answers within 2.8 m; further off, the sheriff beside it is who answers
    await walk(222.6, 64.2, 20, 0.4);
    await tap('interact', 1.6);
    if (!P.isOpen) note(`the bounty board opened nothing at ${here()}`);
    const active = () => g.rpg.quests.list('active').map((q) => q.id);
    const had = active();
    for (let i = 0; i < 12 && P.isOpen && !P.current; i++) await tap('confirm', 1.2);
    note(`after the board: active ${active().join(',')} (was ${had.join(',')})`);

    step('take a side job');
    // follow the newest waypoint that is not a person a little way, as a player sets off
    const wp = g.rpg.quests.waypoints().find((w) => !w.npc);
    if (wp) {
      run.hold('sprint', true);
      await walk(wp.x, wp.z, 10, 4);
      run.hold('sprint', false);
      note(`set off for the job at ${Math.round(wp.x)},${Math.round(wp.z)}, now at ${here()}`);
    } else note('no waypoint to follow after the board');

    step('the rustlers by the Long Drop');
    run.hold('sprint', true);
    // back by the roads, as a player goes (a beeline from the west yards runs into walls and fences):
    // the draw road, the cross street, Main Street, the coach road
    if (g.player.pos.x < 175) await walk(160, 60, 20, 4);
    if (g.player.pos.x < 215) await walk(186, 68, 20, 3);
    if (g.player.pos.x < 222) await walk(228, 68, 20, 4);
    // or in from the stage road to the south
    if (g.player.pos.z < 46) {
      await walk(245, 24, 15, 3);
      await walk(234, 38, 10, 3);
      await walk(229, 50, 10, 3);
    }
    await walk(228, 126, 30, 4);
    await walk(214, 137, 15, 3);
    await walk(212, 150, 15, 4);
    run.hold('sprint', false);
    let died = false;
    const onDie = () => (died = true);
    __bc.bus.on('player:died', onDie);
    now = 'the rustlers by the Long Drop';
    note(`rustlers within 45 m of their camp: ${g.mobs.list.filter((o) => !o.dead && Math.hypot(o.wpos.x - 206, o.wpos.z - 160) < 45).length}`);
    await fight(206, 160, 30, async () => {
      if (died || g.state.dead) return 'stop';
      await tonicIfLow();
      return null;
    });
    if (!died) {
      // the quick way down: off the canyon rim, north of the camp
      step('off the rim');
      note(`walking off the rim at ${here()}, hp ${hp()}`);
      aim({ x: 206, z: 230, near: 0.5 });
      const t0 = performance.now();
      while (!died && !g.state.dead && performance.now() - t0 < 25000) await sleep(0.4);
      aim(null);
      __bc.input.inject.move(0, 0);
    }
    note(died || g.state.dead ? `died at ${here()}` : `still alive after the fight: ${hp()}`);

    step('dead and back');
    for (let i = 0; i < 30 && (g.state.dead || g.player.mode === 'dead'); i++) await sleep(0.5);
    await sleep(2);
    note(`woke at ${here()}, hp ${hp()}`);

    step('save and quit');
    const at = here();
    await tap('pause', 1.2);
    if (!click('[data-act=quit]')) note('no Save & Quit button in the pause menu');
    await sleep(1.0);
    click('[data-act=mok]');
    await sleep(3);
    if (!document.querySelector('[data-front=continue]')) note('no Continue on the title after Save & Quit');
    step('the title, then Continue');
    await sleep(2);
    click('[data-front=continue]');
    await sleep(3);
    note(`continued at ${here()} (quit at ${at}), mq01 ${quest('mq01')}, mq02 ${quest('mq02')}, $${g.state.money}`);
    step('walk on after Continue');
    // a few steps on from wherever the save put him: the game answers the stick again
    const p0 = g.player.pos.clone();
    await walk(p0.x + 8 * Math.sin(g.cam.yaw + Math.PI), p0.z + 8 * Math.cos(g.cam.yaw + Math.PI), 5, 1.5);
    note(`moved ${Math.hypot(g.player.pos.x - p0.x, g.player.pos.z - p0.z).toFixed(1)} m after Continue`);
    step('done');
    fp.done = true;
  })().catch((e) => {
    fp.notes.push('long script error: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
    fp.done = true;
  });
  return 'playing on';
})();
