// The whole of the Queen by a person's hands (person.node.ts), from the last coupler out of Underhalt to her death: how
// long, how often she hurts them, and how near it comes. Written with LENGTHS=1.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { arena, DT } from './arena.node';
import { BossStage } from './boss-stage';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';
import { newGame, PlayerState } from './rules/player-state';
import { TrainFight } from './trainfight';
import { hasBake, loadHeightField } from '../world/heightfield.node';
import { LIFT } from './queen-lift';
import { kitIds, tonicOf, wellGeared } from './data/kit';
import type { QueenFoe } from './mobs/queen-foe';
import { person } from './person.node';

vi.mock('../world/props/rolling-view', () => ({ RollingView: class { update() {} } }));

/** On the train, out of Underhalt, geared for it, with six bottles. */
async function hunt(o: { heightAt: (x: number, z: number) => number }) {
  bus.clear();
  const a = await arena({ level: 18, heightAt: o.heightAt });
  const { Train } = await import('./train');
  const { QueenHunt } = await import('./queen');
  const save = newGame();
  save.quests.mq13 = { state: 'active', objective: 3, count: 0 };
  Object.assign(save.flags, { 'script:queen:hunt': 1, train_owned: 1 });
  const g = a.g;
  g.state = new PlayerState(JSON.parse(JSON.stringify(save)));
  g.state.save.level = 17;
  for (const id of kitIds(wellGeared(17))) { g.state.giveItem(id, 1); g.state.equip(id); }
  g.state.giveItem(tonicOf(17), 6);
  g.state.revive(1);
  g.rpg.quests = new QuestLog(g.state);
  g.rpg.interact = new Interactions();
  g.hud.messages = { unsay() {}, hush() {} };
  g.rpg.props = { travelSpot: () => null };
  g.world = { rail: { spans: [], portals: [], kindAt: () => 'open' } };
  const tr = (g.train = new Train(a.game));
  tr.quiet = true;
  const stage = (g.bossStage = new BossStage(a.game));
  const fight = (g.trainFight = new TrainFight(a.game));
  const q = (g.queen = new QueenHunt(a.game));
  const pl = a.player;
  const step = (): void => {
    input.beginFrame(DT);
    g.time += DT;
    tr.pre(DT);
    q.pre(DT);
    fight.pre(DT);
    g.cam.look(DT);
    pl.update(DT, g.cam.yaw);
    a.combat.update(DT);
    a.mobs.update(DT);
    tr.update(DT);
    fight.update(DT);
    q.update(DT);
    stage.update(DT);
    a.physics.step();
    g.cam.update(DT, pl);
    g.gfx.camera.updateMatrixWorld();
    g.gfx.scene.updateMatrixWorld();
    input.endFrame();
  };
  const until = (ok: () => boolean, most: number, each?: () => void): number => {
    for (let t = 0; t < most; t += DT) {
      if (ok()) return t;
      each?.();
      step();
    }
    throw new Error(`not in ${most} s: ${ok}: ${JSON.stringify({ lift: q.lift.state, grips: q.lift.grips, s: tr.s, v: tr.speed, stage: stage.playing, hp: q.mob && q.mob.hp / q.mob.maxHp, dead: g.state.dead, on: !!tr.riding })}`);
  };
  const aboard = (): void => {
    const v = tr.vehicles[LIFT.stand]!;
    const p = tr.toWorld(v, new THREE.Vector3(0, v.model.decks[0]!.y + 0.04, 0), new THREE.Vector3());
    pl.teleport(p.x, p.y, p.z, v.yaw, false);
    tr.riding = v;
  };
  tr.jump(900);
  step();
  aboard();
  return { a, g, tr, q, stage, step, until, aboard };
}

describe.runIf(hasBake())("the Queen by a person's hands", () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => bus.clear());

  it('frightens three people: six to nine blows in three minutes and a half, each a second in the coming; one of them may die once, and all of them win', async () => {
    const field = loadHeightField()!;
    const all = { blows: 0, deaths: 0, worst: [] as number[] };
    for (const seed of [1, 2, 3]) {
      const h = await hunt({ heightAt: (x, z) => field.heightAt(x, z) });
      const { g } = h;
      h.a.state = g.state;
      const p = person(h.a, { seed, tonic: tonicOf(17), boss: () => (h.q.mob?.dead ? undefined : (h.q.mob ?? undefined)) });
      const blows: { at: string; left: number }[] = [];
      let [next, last, off, deaths, was] = [0, 0, 0, 0, g.state.hp as number];
      const shortest: number[] = [];
      let act: unknown = null;
      let down = false;
      const secs = h.until(() => !!h.q.mob?.dead, 300, () => {
        const { lift } = h.q;
        const foe = h.q.mob?.body as QueenFoe | undefined;
        if (foe?.act && foe.act !== act) shortest.push(foe.act.windup);
        act = foe?.act ?? null;
        if (g.state.hp < was - 1) blows.push({ at: `${g.time.toFixed(0)} s, ${foe?.act?.kind}`, left: +(g.state.hp / g.state.maxHp).toFixed(2) });
        was = g.state.hp;
        if (g.state.dead) {
          // (they wake by themselves, on the roof, a little before it: combat.ts `respawn`)
          if (!down) deaths++;
          down = true;
          return;
        }
        down = false;
        if (!h.tr.riding) {
          if ((off += DT) > 2.5) h.aboard();
        } else off = 0;
        if (h.stage.playing) {
          if (h.stage.playing.phase === 'hold') input.inject.tap('attack');
          return;
        }
        p.tick();
        was = g.state.hp;
        if ((next -= DT) < 0 && lift.target) {
          next = 1.1;
          for (const x of [...h.a.combat.gongs.values()] as { struck?: () => void; pos: THREE.Vector3 }[]) if (x.pos === lift.target?.pos) x.struck?.();
        }
        if (lift.state === 'last' && (last += DT) > 9) lift.ring();
      });
      if (process.env.LENGTHS) process.stderr.write(`QUEEN ${seed}: ${secs.toFixed(0)} s, ${deaths} deaths, ${blows.length} blows: ${blows.map((b) => `${b.at} (${b.left})`).join('; ')}\n`);
      all.blows += blows.length;
      all.deaths += deaths;
      all.worst.push(Math.min(...blows.map((b) => b.left)));
      expect(deaths).toBeLessThanOrEqual(1);
      expect(Math.min(...blows.map((b) => b.left))).toBeLessThan(0.67);
      expect(Math.min(...shortest)).toBeGreaterThanOrEqual(1);
      expect(secs).toBeGreaterThan(170);
      expect(secs).toBeLessThan(deaths ? 300 : 240);
      h.a.physics.world.free();
    }
    expect(all.blows).toBeGreaterThanOrEqual(15);
    expect(all.blows).toBeLessThanOrEqual(33);
    expect(all.deaths).toBeLessThanOrEqual(2);
    expect(all.worst.filter((w) => w < 0.4).length).toBeGreaterThanOrEqual(2);
  }, 240_000);
});
