import { Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { nearestTrackS } from '../world/rail';
import { arena } from './arena.node';
import { QuestLog } from './quests/questlog';
import { newGame, PlayerState } from './rules/player-state';
import { CAR } from './trainfight';

vi.mock('../world/props/rolling-view', () => ({ RollingView: class { update() {} } }));
afterEach(() => bus.clear());

it.each([
  [2, 0, 1],
  [3, 0, 1],
  [3, 1, 2],
  [4, 0, 3],
])('mq13 step %i, count %i — waits for the last coupler, then starts phase %i', async (objective, count, phase) => {
  const a = await arena({ level: 18 });
  const { Train } = await import('./train');
  const { QueenHunt } = await import('./queen');
  const save = newGame();
  save.quests.mq13 = { state: 'active', objective, count };
  save.flags['script:queen:hunt'] = 1;
  save.flags.train_owned = 1;
  const g = a.g;
  g.state = new PlayerState(JSON.parse(JSON.stringify(save)));
  const quests = g.rpg.quests = new QuestLog(g.state);
  g.rpg.interact.add = () => {};
  g.world = { rail: { spans: [], portals: [] } };
  const train = g.train = new Train(a.game);
  const hunt = new QueenHunt(a.game);
  const hold = vi.spyOn(train, 'hold');
  const centre = nearestTrackS(317, 478);
  train.jump(centre + 45.5); // mark B, coach against the platform
  train.speed = 0;
  hunt.pre(1 / 30);
  expect(hunt.mob).toBeNull();
  const coach = train.vehicles[CAR.coach]!;
  const p = train.toWorld(coach, new Vector3(0, 1.25, 5.6), new Vector3());
  a.player.teleport(p.x, p.y, p.z, coach.yaw, false);
  train.riding = coach;
  bus.emit('train:boarded', { car: CAR.coach });
  expect(quests.objectiveIndex('mq13')).toBe(Math.max(3, objective));
  const rear = train.vehicles[CAR.caboose]!;
  const release = centre + 7.5 + 40 + rear.off - rear.rear;
  for (const s of [train.s, train.s + 40, release - 0.01]) {
    train.jump(s);
    hunt.pre(1 / 30);
    expect(hunt.mob).toBeNull();
    expect(hold).not.toHaveBeenCalledWith('queen', expect.anything());
    expect(a.combat.gongs.size).toBe(0);
  }
  train.jump(release + 0.01);
  hunt.pre(1 / 30);
  expect(hunt.mob?.mem.phase).toBe(phase);
  expect(a.combat.gongs.size).toBeGreaterThan(0);
  expect(hold).toHaveBeenCalledWith('queen', expect.any(Number));
  a.physics.world.free();
}, 120_000);
