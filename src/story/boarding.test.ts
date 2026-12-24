// Rehearse with the real coach, scene, grip and crowd. Only the rail
// physics and streamed costumes stay outside this test.
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { lookFor } from '../chars/looks';
import { B } from '../chars/skeleton';
import type { Game } from '../game/game';
import { UNDERHALT_STRIP } from '../game/rpg/logic';
import { PlayerState } from '../game/rules/player-state';
import { MemoryStorage, readSave, writeSave } from '../game/rules/save';
import { POINTS } from '../world/underhalt-points';
import { buildCoach } from '../world/props/rolling';
import { Actor, Cast } from './actors';
import { Boarding } from './boarding';
import { SceneDirector } from './director';
import { getScene } from './scenes';
import { AboardSet } from './sets/aboard';
import { Story } from './story';
import { RETURN, station } from './underhalt';

vi.mock('../chars/folk/cast', () => ({ bodyOf: () => null }));

function stationGame(state = new PlayerState()) {
  const scene = new Scene(), camera = new PerspectiveCamera();
  const points = new Map<string, number>();
  const holds = new Map<string, number>([['underhalt', 0]]);
  const coach = buildCoach();
  const vehicles = Array.from({ length: 8 }, (_, i) => {
    const node = new Group();
    scene.add(node);
    return { node, model: i === 4 ? coach : {} };
  });
  const train = {
    vehicles, underhaltA: 787.5, underhaltB: 820.5, speed: 0, s: 820.5, quiet: false, scripted: false,
    jump(s: number) { this.s = s; },
    hold(id: string, speed: number | null) { if (speed === null) holds.delete(id); else holds.set(id, speed); },
  };
  const you = new Actor(lookFor('miner'), 34, new Group());
  const pos = new Vector3().copy(UNDERHALT_STRIP);
  const player = {
    human: you.human, anim: you.anim, pos, yaw: 0, platformVel: new Vector3(),
    placeUnchecked(x: number, y: number, z: number) { pos.set(x, y, z); },
    teleport(x: number, y: number, z: number, yaw: number) { pos.set(x, y, z); this.yaw = yaw; },
  };
  const hinges = { set: (key: string, t: number) => points.set(key, t), hands: () => [station([18.77, 3.6, 1])] };
  const g = {
    train, player, state, mobs: { list: [] }, rpg: { npcs: { list: [] } }, world: { dresser: { hinges } },
    gfx: { camera, scene, fx: { exposure: 1 }, heldEye: null }, cam: { shake: vi.fn() }, vfx: { burst: vi.fn() },
  } as unknown as Game;
  const cast = new Cast(), boarding = new Boarding(g);
  const story: Story = Object.assign(Object.create(Story.prototype), { g, cast, boarding, still: [] });
  return { state, g, train, vehicles, holds, cast, boarding, points, story, pos, player, scene };
}

it('wakes on the same boards as a save, even without a set', () => {
  const { story, pos, player } = stationGame();
  pos.set(392, 6.1, 424);
  story['after']('wakes');
  expect(pos.distanceTo(new Vector3().copy(UNDERHALT_STRIP))).toBe(0);
  expect(player.yaw).toBe(UNDERHALT_STRIP.yaw);
});

it('loads the crowd once per stop and keeps it off the fighting decks after a fall', () => {
  const { state, boarding, scene, vehicles, pos, points } = stationGame();
  const opening = scene.children.length;
  const q = state.save.quests.mq13 = { state: 'active', objective: 0, count: 0 };
  for (const objective of [0, 1, 2, 3, 4, 5]) {
    q.objective = objective;
    for (let tick = 0; tick < 2; tick++) boarding.update(0.1);
    expect(scene.children.length).toBe(opening + Number(objective < 2));
    expect(points.get(POINTS.signal)).toBe(Number(objective >= 2));
    const cars = objective < 2 || objective === 5 ? [] : [2, 4, 5];
    expect(vehicles.flatMap((v, i) => v.node.children.length ? [i] : [])).toEqual(cars);
    if (objective === 3) {
      pos.setScalar(0);
      boarding.update(0.1);
      pos.copy(UNDERHALT_STRIP);
      boarding.update(0.1);
      expect(boarding['platform']).toBeUndefined();
    }
    const disk = new MemoryStorage();
    writeSave(disk, state.save, 'test');
    const loaded = stationGame(new PlayerState(readSave(disk).data!));
    loaded.boarding.update(0);
    expect(loaded.boarding.pending).toBe(false);
    expect(loaded.boarding['passengers']?.travelling).toBe(boarding['passengers']?.travelling);
    expect(loaded.scene.children.length).toBe(scene.children.length);
    expect(loaded.vehicles.map(v => v.node.children.length)).toEqual(vehicles.map(v => v.node.children.length));
  }
});

it('has nobody at the windows while the names are read, whatever the quest says', () => {
  const { state, boarding, vehicles } = stationGame();
  state.save.quests.mq13 = { state: 'active', objective: 3, count: 0 };
  const aboard = () => vehicles.reduce((n, v) => n + v.node.children.length, 0);
  boarding.update(0.1);
  expect(aboard()).toBeGreaterThan(0);
  boarding.ashore = true;
  boarding.update(0);
  expect(aboard()).toBe(0);
  boarding.ashore = false;
  boarding.update(0.1);
  expect(aboard()).toBeGreaterThan(0);
});

it.each([
  ['end', 16.4], ['skip', 0], ['skip', 0.44], ['skip', 4], ['skip', 8.35],
  ['skip', 11.9], ['skip', 14.15], ['skip', 16], ['dead', 7.7],
] as const)('aboard %s at %f returns to Sam with the train still waiting', (how, time) => {
  const { g, state, train, holds, story, cast, boarding, pos, points, player } = stationGame();
  state.save.quests.mq13 = { state: 'active', objective: 2, count: 0 };
  const def = getScene('aboard')!, set = new AboardSet(g, story, def);
  const noop = () => {};
  let dead = false, held = false, commits = 0;
  const director = new SceneDirector({ clear: () => true, release: noop, show(p) {
    expect(p.pos.distanceTo(p.look)).toBeGreaterThan(0.2);
  } }, {
    seen: () => !!commits, dead: () => dead, hold: on => { held = on; }, act: noop, say: noop,
    reins: () => false, taken: noop, yaw: () => 0, place: set.place.bind(set), mark: set.mark.bind(set),
    commit: id => { commits++; story['after'](id); },
  });
  Object.assign(story, { set, director });
  expect(director.play(def)).toBe(true);
  set.begin();
  expect(train.s).toBe(train.underhaltA);
  for (let i = 0; director.scene && i < Math.round(10 * time); i++) {
    cast.update(0.1);
    player.anim.update(0.1);
    set.tick(director.t, 0.1);
    director.update(0.1, 402 / 874);
    if (how === 'end' && director.t >= 11.1 && director.t < 12.99) {
      const sam = boarding['passengers']!.sam, will = cast.get('will')!;
      const bone = (a: Actor, i: number) => a.human.rig.bones[i]!.getWorldPosition(new Vector3());
      expect(bone(sam, B.handL).distanceTo(bone(will, B.handL))).toBeLessThan(0.05);
      expect(bone(sam, B.handR).distanceTo(new Vector3(0.93, 2.175, 6.19))).toBeLessThan(0.02);
      expect(Math.min(bone(will, B.footL).y, bone(will, B.footR).y)).toBeCloseTo(1.265, 2);
    }
  }
  if (how === 'dead') dead = true;
  if (how === 'skip') director.stop('skip');
  else director.update(0.1, 402 / 874);
  expect(director.last?.why).toBe(how);
  expect(commits).toBe(1);
  expect(held || train.quiet || train.scripted || player.anim.still).toBe(false);
  expect(train.s).toBe(train.underhaltB);
  expect(train.speed).toBe(0);
  expect([...holds]).toEqual([['underhalt', 0]]);
  for (const part of Object.values(POINTS)) expect(points.get(part)).toBe(1);
  expect(state.save.quests.mq13.objective).toBe(2);
  expect(pos.distanceTo(station(RETURN))).toBe(0);
  expect(player.human.root.visible).toBe(true);
  expect(cast.get('will') ?? cast.get('sato')).toBeUndefined();
  expect(boarding['platform']).toBeUndefined();
  expect(boarding['passengers']!.sam.root.visible).toBe(true);
  expect(boarding['passengers']!.pull).toBe(0);
  const sam = boarding['passengers']!.sam;
  const wrist = (i: number) => sam.human.rig.bones[i]!.getWorldPosition(new Vector3());
  expect(wrist(B.handR).distanceTo(new Vector3(0.93, 2.175, 6.19))).toBeLessThan(0.02);
  expect(wrist(B.handL).x).toBeGreaterThan(1.85);
  expect(g.gfx.heldEye).toBeNull();
});
