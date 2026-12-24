// The points, a save on the ground, and another chance if Sato loses the
// rider. Real quest log, rolling stock, collisions and TrainFight board watch.
import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { Physics } from '../physics/physics';
import { UNDERHALT_Y } from '../world/mines';
import { poi } from '../world/pois';
import { nearestTrackS } from '../world/rail';
import type { SaveData } from './defs';
import type { Game } from './game';
import { Player } from './player';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';
import { questPostAt } from './rpg/posts';
import { newGame, PlayerState } from './rules/player-state';
import { Train } from './train';
import { CAR, TrainFight } from './trainfight';

vi.mock('../world/props/rolling-view', () => ({ RollingView: class { update() {} } }));

const worlds: Physics[] = [];
afterEach(() => {
  bus.clear();
  for (const ph of worlds.splice(0)) ph.world.free();
  vi.unstubAllGlobals();
});

function saveAt(objective: number, id = 'mq13'): SaveData {
  const save = newGame();
  save.quests[id] = { state: 'active', objective, count: objective === 3 ? 1 : 0 };
  save.flags.train_owned = 1;
  return save;
}

async function load(save: SaveData) {
  bus.clear();
  vi.stubGlobal('location', { search: '' });
  const ph = await Physics.create();
  worlds.push(ph);
  const scene = new THREE.Scene();
  const pl = new Player(ph, scene);
  pl.teleport(330, UNDERHALT_Y, 470, 0, false);
  const state = new PlayerState(JSON.parse(JSON.stringify(save)));
  const quests = new QuestLog(state);
  const interact = new Interactions();
  const noop = () => {};
  const g = {
    state, physics: ph, player: pl, time: 0, mobs: { list: [], spawn: () => null },
    terrain: { heightAt: () => UNDERHALT_Y },
    gfx: { scene, camera: new THREE.PerspectiveCamera() },
    world: { rail: { spans: [], portals: [], kindAt: () => 'tunnel' } },
    rpg: { quests, interact },
    cam: { shake: noop, fovPunch: 0, director: { carry: noop } },
    sound: { cue: noop }, vfx: { burst: noop, dust: noop },
  } as unknown as Game;
  const tr = g.train = new Train(g);
  tr.quiet = true;
  const fight = g.trainFight = new TrainFight(g);
  const coach = tr.vehicles[CAR.coach]!;
  ph.step();

  function tick(dt = 1 / 30, move = false) {
    tr.pre(dt);
    if (move) {
      input.beginFrame(dt);
      pl.update(dt, 0);
      input.endFrame();
    }
    tr.update(dt);
    fight.update(dt);
    ph.step();
    g.time += dt;
  }
  function board() {
    const p = tr.toWorld(coach, new THREE.Vector3(0, 1.25, -5.6), new THREE.Vector3());
    pl.teleport(p.x, p.y, p.z, coach.yaw, false);
    tick();
    expect(tr.riding).toBe(coach);
    expect(fight.aboard).toBe(true);
  }
  return { tr, coach, state, quests, pl, tick, board, fight, interact };
}

function checkStop({ tr, coach, tick }: Awaited<ReturnType<typeof load>>) {
  const sm = nearestTrackS(317, 478);
  expect(tr.speed).toBe(0);
  expect(tr.riding).toBeNull();
  expect(tr.passengerDoorsOpen).toBe(true);
  expect(tr.s).toBe(sm + 45.5);
  for (let i = 0; i < 300; i++) tick();
  expect(tr.s).toBe(tr.underhaltB);
  for (const [z, offset] of [[-5.6, -5.75], [5.6, 5.45]]) {
    const p = tr.toWorld(coach, new THREE.Vector3(0, 1.25, z), new THREE.Vector3());
    const [x, , worldZ] = tr.path.at(sm + offset);
    expect(Math.hypot(p.x - x, p.z - worldZ)).toBeLessThan(0.1);
    expect(tr.under(p)).toBe(coach);
  }
}

it('waits at the signal on the final climb and through the hand-in, including on reload', async () => {
  const r = await load(saveAt(9, 'mq12'));
  expect(r.tr.speed).toBeGreaterThan(0);
  bus.emit('npc:talked', { npcId: 'sam' });
  expect(r.quests.objectiveIndex('mq12')).toBe(10);
  expect(r.tr.s).toBe(787.5);
  const back = await load(r.state.save);
  back.quests.update(0, back.pl.pos);
  expect(back.quests.stateOf('mq12')).toBe('ready');
  const ready = await load(back.state.save);
  for (const at of [back, ready, await load(saveAt(0))]) {
    at.tick();
    expect(at.tr.s).toBe(at.tr.underhaltA);
    expect(at.tr.passengerDoorsOpen).toBe(false);
    expect(at.tr.speed).toBe(0);
  }
});

it('moves to the strip at the throw, clears the gauge and lets the rider take Sam’s hand', async () => {
  const r = await load(saveAt(1));
  const { tr, coach, pl, quests, tick } = r;
  const at = questPostAt('deep_line_points', poi('underhalt'));
  pl.teleport(at.x, UNDERHALT_Y, at.z, 0, false);
  expect(tr.s).toBe(tr.underhaltA);
  bus.emit('interact', { id: 'deep_line_points', kind: 'quest' });
  expect(quests.objectiveIndex('mq13')).toBe(2);
  expect(tr.toLocal(tr.vehicles[CAR.boxcar1]!, pl.pos, new THREE.Vector3()).x).toBeGreaterThan(1.8);
  checkStop(r);
  const p = tr.toWorld(coach, new THREE.Vector3(3.3, 1.15, 5.6), new THREE.Vector3());
  pl.teleport(p.x, p.y, p.z, coach.yaw, false);
  tick();
  const prompt = r.interact.get('train:4')!;
  expect(prompt.enabled!()).toBe(true);
  expect(prompt.label).toBe("Take Sam's hand");
  prompt.use();
  for (let i = 0; i < 90 && !tr.riding; i++) {
    expect(tr.speed).toBe(0);
    tick(1 / 60, true);
  }
  expect(tr.riding).toBe(coach);
  expect(quests.objectiveIndex('mq13')).toBe(3);
  tick();
  expect(tr.speed).toBeGreaterThan(0);
});

it('leaves the trip from the signal to the strip to the boarding insert', async () => {
  const r = await load(saveAt(1));
  const { tr, tick } = r;
  tr.scripted = true;
  tr.hold('boarding', 0);
  tr.jump(797);
  bus.emit('interact', { id: 'deep_line_points', kind: 'quest' });
  tick();
  expect(tr.s).toBe(797);
  tr.jump(tr.underhaltB);
  tr.hold('boarding', null);
  tr.scripted = false;
  checkStop(r);
});

it.each([2, 3, 4])('waits from the first frame on a reload at mq13 step %i', async (step) => {
  const save = saveAt(step);
  if (step === 2) {
    const first = await load(saveAt(1));
    bus.emit('interact', { id: 'deep_line_points', kind: 'quest' });
    first.tick();
    Object.assign(save, first.state.save);
  }
  const r = await load(save);
  checkStop(r);
  r.tr.hold('boarding', 0);
  r.board();
  r.tick();
  expect(r.tr.speed).toBe(0);
  r.tr.hold('boarding', null);
  r.tick();
  expect(r.tr.speed).toBeGreaterThan(0);
  expect(r.quests.objectiveIndex('mq13')).toBe(Math.max(3, step));
  expect(r.state.save.quests.mq13!.count).toBe(step === 3 ? 1 : 0);
});

it('cancels the return when Sato hauls the rider back before the hunt lets go', async () => {
  const { tr, board, tick, pl, fight } = await load(saveAt(3));
  board();
  tr.hold('queen', 12.8);
  tr.jump(tr.underhaltB - 32);
  tr.speed = 12.8;
  pl.teleport(330, UNDERHALT_Y, 470, 0, false);
  tick();
  expect(fight.aboard).toBe(false);
  for (let i = 0; i < 42; i++) tick();
  board();
  tr.hold('queen', null);
  for (let i = 0; i < 60; i++) tick();
  expect(tr.s).toBeGreaterThan(tr.underhaltB);
  expect(tr.speed).toBeGreaterThan(0);
});

it.each([3, 4])('comes round to the same steps after a lost rider at mq13 step %i', async (step) => {
  const r = await load(saveAt(step));
  const { tr, pl, fight, tick, state } = r;
  const stop = tr.s;
  r.board();
  tr.hold('queen', 12.8);
  for (let i = 0; i < 300; i++) tick();
  const before = tr.s;
  if (step === 3) {
    pl.grounded = false;
    pl.vel.y = 4;
    tick();
    expect(fight.aboard).toBe(true);
  } else state.damage(state.maxHp, 'queen');
  pl.teleport(330, UNDERHALT_Y, 470, 0, false);
  if (step === 4) {
    state.revive();
    bus.emit('player:respawned', { pos: pl.pos });
  }
  tick();
  expect(fight.aboard).toBe(false);
  // (dead, he wakes on the platform: she comes from just out of sight, and he does not wait for a lap)
  if (step === 4) expect(stop - tr.s).toBeGreaterThan(120);
  if (step === 4) expect(stop - tr.s).toBeLessThan(175);
  else expect(tr.s).toBeGreaterThan(before);
  for (let i = 0; i < 250; i++) tick();
  tr.hold('queen', null);
  let wrapped = step === 4;
  for (let i = 0; i < 4500 && tr.speed > 0; i++) {
    const s = tr.s;
    tick();
    if (tr.s < s) wrapped = true;
  }
  expect(wrapped).toBe(true);
  expect(tr.s).toBe(stop);
  checkStop(r);
  r.board();
  tick();
  expect(tr.speed).toBeGreaterThan(0);
});

it.each([['mq08', 1], ['mq12', 1], ['mq12', 2], ['mq13', 5]] as const)('keeps rolling at %s step %i', async (id, step) => {
  const { tr } = await load(saveAt(step, id));
  expect(tr.speed).toBeGreaterThan(0);
  expect(tr.passengerDoorsOpen).toBe(false);
});

it.each([['with everybody, by Sam, at the end of the coach', 2, 1.2], ['into the hunt, on the roof she is fought from', 3, 4.01]] as const)('boards %s', async (_, step, floor) => {
  const { tr, coach, pl, tick } = await load(saveAt(step));
  const side = tr.toWorld(coach, new THREE.Vector3(2.4, 1.25, -4), new THREE.Vector3());
  pl.teleport(side.x, side.y, side.z, 0, false);
  tr.hopAboard(coach);
  for (let i = 0; i < 90 && !(tr.riding && pl.grounded); i++) tick(1 / 30, true);
  expect(tr.riding).toBe(coach);
  expect(tr.toLocal(coach, pl.pos, new THREE.Vector3()).y).toBeCloseTo(floor, 0);
});

// Quest 8: off the train in the middle of the fight with Bess, nobody stands at the Halt and watches it go by.
const HALT = poi('brasscap_halt')!;
const haltAt = nearestTrackS(HALT.x, HALT.z) + 45;
/** Seconds until the train stands still, or 200. */
function untilStill(r: Awaited<ReturnType<typeof load>>): number {
  let t = 0;
  for (; t < 200 && r.tr.speed > 0; t += 1 / 30) r.tick();
  return t;
}

it.each(['falls', 'dies'] as const)('comes round and waits at the Halt for whoever %s in the fight with Bess', async (how) => {
  const r = await load(saveAt(3, 'mq08'));
  const { tr, pl, tick, state, fight } = r;
  const told: string[] = [];
  bus.on('toast', (t) => told.push(t.text));
  r.board();
  for (let i = 0; i < 60; i++) tick();
  tr.jump(haltAt + 300);
  tick();
  expect(tr.riding).not.toBeNull();
  if (how === 'dies') state.damage(state.maxHp, 'boss_bess');
  pl.teleport(HALT.x - 4, UNDERHALT_Y, HALT.z, 0, false);
  if (how === 'dies') {
    state.revive();
    bus.emit('player:respawned', { pos: pl.pos });
  }
  tick();
  expect(fight.aboard).toBe(false);
  expect(told.some((t) => t.includes('waits at the Halt'))).toBe(how === 'falls');
  // (from the tunnel, not from a lap of the canyon)
  expect(untilStill(r)).toBeLessThan(35);
  expect(tr.s).toBeCloseTo(haltAt, 3);
  for (let i = 0; i < 900; i++) tick();
  expect(tr.s).toBeCloseTo(haltAt, 3);
  // (Sato stands on that platform too: the train is what is offered)
  const side = tr.toWorld(r.coach, new THREE.Vector3(-1.9, 1, 1), new THREE.Vector3());
  pl.teleport(side.x, side.y, side.z, 0, false);
  pl.grounded = true;
  const jump = r.interact.get(`train:${CAR.coach}`)!;
  expect(jump.enabled!()).toBe(true);
  expect(jump.label).toBe('Jump aboard');
  expect(jump.priority).toBeGreaterThan(2);
  r.board();
  for (let i = 0; i < 60; i++) tick();
  expect(tr.speed).toBeGreaterThan(0);
});

it.each(['told by Sato', 'on a save'] as const)('comes to the Halt and waits for whoever is to drive her to Underhalt, %s', async (how) => {
  const r = await load(saveAt(how === 'told by Sato' ? 0 : 1, 'mq12'));
  const { tr, pl, tick, state } = r;
  pl.teleport(HALT.x - 4, UNDERHALT_Y, HALT.z, 0, false);
  if (how === 'told by Sato') {
    for (let i = 0; i < 300; i++) tick();
    expect(tr.speed).toBeGreaterThan(0);
    state.save.quests.mq12!.objective = 1;
    bus.emit('quest:objective', { questId: 'mq12', objective: 0 } as never);
  }
  expect(untilStill(r)).toBeLessThan(35);
  expect(tr.s).toBeCloseTo(haltAt, 3);
  for (let i = 0; i < 3000; i++) tick();
  expect(tr.s).toBeCloseTo(haltAt, 3);
  r.board();
  state.save.quests.mq12!.objective = 2;
  for (let i = 0; i < 60; i++) tick();
  expect(tr.speed).toBeGreaterThan(0);
  // (and off it on the way: it comes round again)
  pl.teleport(HALT.x - 4, UNDERHALT_Y, HALT.z, 0, false);
  tick();
  untilStill(r);
  expect(tr.s).toBeCloseTo(haltAt, 3);
  // there, on foot: she is let go
  state.save.quests.mq12!.objective = 3;
  for (let i = 0; i < 60; i++) tick();
  expect(tr.speed).toBeGreaterThan(0);
});

it('is coming to the Halt when a save in the fight with Bess is loaded, and goes on once she is dealt with', async () => {
  const r = await load(saveAt(3, 'mq08'));
  expect(untilStill(r)).toBeLessThan(35);
  expect(r.tr.s).toBeCloseTo(haltAt, 3);
  r.state.save.quests.mq08 = { state: 'done', objective: 0, count: 0 };
  for (let i = 0; i < 60; i++) r.tick();
  expect(r.tr.speed).toBeGreaterThan(0);
});

it('a page begun again in the middle of the hunt has him on the same car, and the train goes on from there', async () => {
  const r = await load(saveAt(3));
  const { tr, pl, tick, fight, coach } = r;
  const roof = coach.model.decks[0]!;
  const on = new THREE.Vector3(0.3, roof.y + 0.02, (roof.minZ + roof.maxZ) / 2);
  tr.seat(coach, on, 300, 16);
  for (let i = 0; i < 150; i++) {
    tick();
    expect(tr.riding).toBe(coach);
  }
  expect(fight.aboard).toBe(true);
  expect(tr.speed).toBeGreaterThan(5);
  expect(tr.s).toBeGreaterThan(330);
  // (he is carried at the top of the next frame)
  tr.pre(0);
  expect(tr.toLocal(coach, pl.pos, new THREE.Vector3()).distanceTo(on)).toBeLessThan(0.3);
});
