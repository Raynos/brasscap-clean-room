// The second half of the Queen, played without a browser: she takes the coach, and it comes down whole by every way out.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { arena, DT } from './arena.node';
import { BossAgain } from './boss-again';
import { BossStage } from './boss-stage';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';
import { newGame, PlayerState } from './rules/player-state';
import { TrainFight } from './trainfight';
import { hasBake, loadHeightField } from '../world/heightfield.node';
import { LIFT } from './queen-lift';
import { QUEEN_LAST } from './queen-logic';

vi.mock('../world/props/rolling-view', () => ({ RollingView: class { update() {} } }));

/** On the train, by the trestle, with this much of quest 13 behind them. */
async function hunt(objective: number, count: number, o: { met?: boolean; from?: number; heightAt?: (x: number, z: number) => number } = {}) {
  bus.clear();
  const a = await arena({ level: 18, heightAt: o.heightAt });
  const { Train } = await import('./train');
  const { QueenHunt } = await import('./queen');
  const save = newGame();
  save.quests.mq13 = { state: 'active', objective, count };
  Object.assign(save.flags, { 'script:queen:hunt': 1, train_owned: 1 }, (o.met ?? true) && { 'boss:met:boss_silver_queen': 1 });
  const g = a.g;
  g.state = new PlayerState(JSON.parse(JSON.stringify(save)));
  g.state.save.level = 18;
  g.state.revive(1);
  g.rpg.quests = new QuestLog(g.state);
  g.rpg.interact = new Interactions();
  g.hud.messages = { unsay() {}, hush() {} };
  g.rpg.props = { travelSpot: () => null };
  g.world = { rail: { spans: [], portals: [], kindAt: () => 'open' } };
  const heard: string[] = [];
  bus.on('script', ({ key, value }) => heard.push(value === undefined ? key : `${key} ${value}`));
  const tr = (g.train = new Train(a.game));
  tr.quiet = true;
  const stage = (g.bossStage = new BossStage(a.game));
  const fight = (g.trainFight = new TrainFight(a.game));
  const q = (g.queen = new QueenHunt(a.game));
  const pl = a.player;
  const step = (): void => {
    input.beginFrame(DT);
    if (!g.state.dead) g.state.save.hp = g.state.maxHp;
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
  const v = tr.vehicles[LIFT.stand]!;
  tr.jump(o.from ?? q.lift.stopAt - 70);
  step();
  const p = tr.toWorld(v, new THREE.Vector3(0, v.model.decks[0]!.y + 0.04, 0), new THREE.Vector3());
  pl.teleport(p.x, p.y, p.z, v.yaw, false);
  tr.riding = v;
  return { a, g, tr, q, stage, step, until, heard, coach: () => tr.vehicles[LIFT.coach]!.aloft.up };
}

/** From the last coupler out of Underhalt to her death, s: they would need `need` seconds of hitting her to kill her by that alone. */
function whole(h: Awaited<ReturnType<typeof hunt>>, need: number): number {
  let last = 0;
  let next = 0;
  return h.until(() => !!h.q.mob?.dead, 420, () => {
    const m = h.q.mob;
    const L = h.q.lift;
    if (m && !m.burrowed && !m.invulnerable && !h.stage.playing) h.a.mobs.damage(m, (m.maxHp / need) * DT, { dir: new THREE.Vector3(0, 0, 1), kind: 'bullet' });
    if ((next -= DT) < 0 && L.target) {
      next = 0.75;
      shoot(h)();
    }
    if (L.state === 'last' && (last += DT) > 9) L.ring();
    if (h.stage.playing?.phase === 'hold') input.inject.tap('attack');
  });
}

/** Five hits on what is open, as fast as it opens. */
const shoot = (h: Awaited<ReturnType<typeof hunt>>) => () => {
  for (const x of [...h.a.combat.gongs.values()] as { struck?: () => void; pos: THREE.Vector3 }[]) if (x.pos === h.q.lift.target?.pos) x.struck?.();
};

describe('she takes the coach', () => {
  beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => bus.clear());

  it('lifts it, and lets it down for the empty car; the last shot is the player\'s', async () => {
    const h = await hunt(4, 0);
    h.until(() => h.q.lift.state === 'held', 60);
    expect(h.coach()).toBeGreaterThan(5);
    h.until(() => h.q.lift.state === 'last', 30, shoot(h));
    expect(h.heard.filter((k) => k.startsWith('queen:grip'))).toHaveLength(3);
    expect(h.coach()).toBeGreaterThan(1.5);
    // nothing else does it: she is worn right down, and stays
    const m = h.q.mob!;
    for (let i = 0; i < 60 * 14; i++) {
      h.a.mobs.damage(m, 500, { dir: new THREE.Vector3(0, 0, 1), kind: 'bullet' });
      h.step();
    }
    expect(m.dead).toBe(false);
    expect(m.hp).toBeGreaterThanOrEqual(Math.floor(QUEEN_LAST * m.maxHp));
    h.q.lift.ring();
    h.until(() => h.stage.playing?.phase === 'hold', 20);
    h.until(() => m.dead, 12, () => input.inject.tap('attack'));
    h.until(() => h.q.lift.state === 'off', 14);
    expect(h.coach()).toBe(0);
    h.a.physics.world.free();
  }, 120_000);

  it('a death in it puts the coach on its rails, and she has it again when they are back', async () => {
    const h = await hunt(4, 0);
    h.until(() => h.q.lift.state === 'held', 60);
    h.g.state.save.hp = 0;
    expect(h.g.state.dead).toBe(true);
    h.step();
    h.step();
    expect(h.q.lift.state).toBe('off');
    expect(h.coach()).toBe(0);
    expect(h.a.combat.gongs.size).toBe(0);
    h.g.state.revive(1);
    const v = h.tr.vehicles[LIFT.stand]!;
    h.tr.jump(h.q.lift.stopAt - 60);
    h.step();
    const p = h.tr.toWorld(v, new THREE.Vector3(0, v.model.decks[0]!.y + 0.04, 0), new THREE.Vector3());
    h.a.player.teleport(p.x, p.y, p.z, v.yaw, false);
    h.tr.riding = v;
    h.until(() => h.q.lift.state === 'held', 60);
    h.a.physics.world.free();
  }, 120_000);

  it('she does not fall before it, however well they shoot', async () => {
    const h = await hunt(4, 0);
    h.until(() => h.q.lift.state === 'held', 90, () => {
      const m = h.q.mob;
      if (m) h.a.mobs.damage(m, m.maxHp, { dir: new THREE.Vector3(0, 0, 1), kind: 'bullet' });
      expect(m?.dead ?? false).toBe(false);
    });
    h.a.physics.world.free();
  }, 180_000);

  it('whoever dies wakes on the roof a little before it, with the bottles they had, and not at the last coupler', async () => {
    for (const [from, met, away, most] of [[430, true, 'open', 25], [905, true, 'open', 25], [318, true, 'held', 30]] as const) {
      const h = await hunt(away === 'held' ? 4 : 3, 0, { met, from });
      h.g.state.giveItem('tonic_strong', 5);
      (h.q as unknown as { count(): void }).count();
      const busy = (): boolean => (away === 'held' ? h.q.lift.state === 'held' : !!h.q.mob?.body && !h.q.mob.burrowed);
      h.until(busy, 60);
      h.g.state.inv.remove('tonic_strong', 4);
      h.g.state.damage(1e6, 'boss_silver_queen');
      h.step();
      expect(h.g.state.dead).toBe(true);
      h.until(() => !h.g.state.dead, 9);
      h.step();
      expect(h.tr.riding).toBe(h.tr.vehicles[LIFT.stand]);
      expect(h.g.state.inv.count('tonic_strong')).toBe(5);
      expect(h.until(busy, most)).toBeGreaterThan(0);
      h.a.physics.world.free();
    }
  }, 240_000);

  it('whoever falls to her a third time finds a bottle in the bag, and says what they have learnt', async () => {
    const h = await hunt(3, 0, { met: true, from: 430 });
    h.g.state.giveItem('tonic_strong', 2);
    (h.q as unknown as { count(): void }).count();
    const again = new BossAgain(h.a.game);
    const bottles = (): number => h.g.state.inv.bags.reduce((n: number, b: { id: string; count: number }) => n + (b.id.startsWith('tonic') ? b.count : 0), 0);
    const had = bottles();
    const busy = (): boolean => !!h.q.mob?.aggro && !h.q.mob.unseen && !h.q.mob.burrowed;
    for (let fall = 1; fall <= 3; fall++) {
      h.until(busy, 60, () => again.update());
      again.update();
      h.g.state.damage(1e6, 'boss_silver_queen');
      h.until(() => !h.g.state.dead, 9, () => again.update());
      for (let t = 0; t < 2.5; t += DT) {
        h.step();
        again.update();
      }
      expect(again.falls('boss_silver_queen')).toBe(fall);
      expect(bottles()).toBe(fall < 3 ? had : had + 1);
      expect(h.heard.includes('shout 58.07')).toBe(fall === 3);
      expect(h.tr.riding).toBeTruthy();
    }
    h.a.physics.world.free();
  }, 240_000);

  it('no ball in the air kills her before the last shot, and the last shot is asked for after a death too', async () => {
    const h = await hunt(4, 0);
    h.until(() => h.q.lift.state === 'held', 60);
    h.g.state.save.hp = 0;
    h.step();
    h.step();
    h.g.state.revive(1);
    const v = h.tr.vehicles[LIFT.stand]!;
    const p = h.tr.toWorld(v, new THREE.Vector3(0, v.model.decks[0]!.y + 0.04, 0), new THREE.Vector3());
    h.a.player.teleport(p.x, p.y, p.z, v.yaw, false);
    h.tr.riding = v;
    // all of her health, every frame, through all of it
    const hail = (): void => {
      const m = h.q.mob;
      if (m) for (const kind of ['bullet', 'blast', 'melee'] as const) h.a.mobs.damage(m, m.maxHp, { dir: new THREE.Vector3(0, 0, 1), kind, flat: true, crit: true, pierceArmor: 1 });
      expect(m?.dead ?? false).toBe(false);
    };
    h.until(() => h.q.lift.state === 'held', 60, hail);
    h.until(() => h.q.lift.state === 'last', 30, () => { hail(); shoot(h)(); });
    for (let i = 0; i < 60 * 4; i++) { hail(); h.step(); }
    h.q.lift.ring();
    h.until(() => h.stage.playing?.phase === 'hold', 20);
    // (longer than the stage waits for a last blow that cannot be given)
    for (let i = 0; i < 60 * 13; i++) { hail(); h.step(); }
    expect(h.stage.playing?.phase).toBe('hold');
    h.until(() => !!h.q.mob?.dead, 12, () => input.inject.tap('attack'));
    expect(h.q.tune).toBe('silence');
    h.a.physics.world.free();
  }, 180_000);

  it('the last shot is asked for if nobody has hit her since the brass rang', async () => {
    const h = await hunt(4, 0);
    h.until(() => h.q.lift.state === 'held', 60);
    h.until(() => h.q.lift.state === 'last', 30, shoot(h));
    h.q.mob!.hp = Math.ceil(0.31 * h.q.mob!.maxHp);
    h.q.lift.ring();
    h.until(() => h.stage.playing?.phase === 'hold', 20);
    expect(h.stage.playing?.phase).toBe('hold');
    h.a.physics.world.free();
  }, 120_000);

  it('goes on if nobody shoots: they get themselves out', async () => {
    const h = await hunt(4, 0);
    h.until(() => h.q.lift.state === 'held', 60);
    h.until(() => h.q.lift.rung, LIFT.help * 4 + 20);
    expect(h.q.lift.rung).toBeTruthy();
    h.a.physics.world.free();
  }, 180_000);

  it.runIf(hasBake())('lasts as long as the way does, not as long as her health', async () => {
    const field = loadHeightField()!;
    const heightAt = (x: number, z: number): number => field.heightAt(x, z);
    const secs: number[] = [];
    for (const need of [45, 400]) {
      const h = await hunt(3, 0, { met: false, from: 900, heightAt });
      secs.push(whole(h, need));
      expect(h.g.rpg.quests.objectiveIndex('mq13')).toBeGreaterThan(3);
      h.a.physics.world.free();
    }
    const [strong, weak] = secs as [number, number];
    expect(strong).toBeGreaterThan(170);
    expect(weak).toBeLessThan(240);
    expect(weak - strong).toBeLessThan(25);
  }, 240_000);
});
