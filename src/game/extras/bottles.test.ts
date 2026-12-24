// Hester's bottles (quest 2): a shot at one is answered, and nobody shoots at them while the rustlers are there.
import { Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import { ACTIVITIES } from '../data/activities';
import { newGame, PlayerState } from '../rules';
import { Activities } from './activities';

afterEach(() => bus.clear());
const def = ACTIVITIES.find((a) => a.id === 'act_bottles')!;

function fence(objective = 3) {
  const state = new PlayerState(newGame());
  state.save.level = 3;
  state.giveItem('rev_navy', 1);
  state.equip('rev_navy');
  state.save.quests.mq02 = { state: 'active', objective, count: 0 };
  const pos = new Vector3(151, 0, 82);
  const g: any = {
    state, time: 0, terrain: { heightAt: () => 0 }, physics: { groundY: () => 0 },
    player: { pos, yaw: 0, teleport: vi.fn((x: number, y: number, z: number) => pos.set(x, y, z)) },
    cam: { director: { cutTo: vi.fn() } }, combat: { refill: vi.fn() }, mobs: { inCombat: 0 },
    sound: { cue: vi.fn() }, vfx: { burst: vi.fn() }, hud: {},
  };
  const props = new Map([[def.id, def.targets!.map((t, i) => ({ i, batch: { show() {}, set() {} }, t: { x: t.x, y: 1.08, z: t.z, hit: false, tin: null, up: 0 } }))]]);
  const a: any = Object.assign(Object.create(Activities.prototype), {
    g, run: null, props, tins: new Map(), busy: () => null, hud: { hideResult() {}, showCard: vi.fn() },
  });
  // from the drifter's eye at the third bottle, or a metre over it
  const shoot = (up = 0) => {
    const o = pos.clone().setY(1.6);
    a.shot({ o, d: new Vector3(150.5, 1.3 + up, 90).sub(o).normalize(), far: 60 });
  };
  return { g, a, shoot };
}

it('a bottle hit before anybody has said go starts the contest, from the line and with full guns', () => {
  const { g, a, shoot } = fence();
  shoot(1);
  expect(a.run).toBeNull();
  shoot();
  expect(a.run?.def.id).toBe('act_bottles');
  expect(g.sound.cue).toHaveBeenCalledWith('glass_break', expect.anything());
  expect(g.player.pos.toArray()).toEqual([def.start.x, expect.any(Number), def.start.z]);
  expect(g.combat.refill).toHaveBeenCalledTimes(1);
  // (and all six stand for it)
  expect(a.run.targets.filter((t: any) => t.hit)).toEqual([]);
});

it('not while the rustlers are in the yard, nor in a fight, nor from across the farm', () => {
  const raid = fence(4);
  raid.shoot();
  expect(raid.a.run).toBeNull();
  expect(raid.a.start('act_bottles')).toBe(false);
  const fight = fence();
  fight.g.mobs.inCombat = 1;
  fight.shoot();
  expect(fight.a.run).toBeNull();
  const far = fence();
  far.g.player.pos.set(151, 0, 58);
  far.shoot();
  expect(far.a.run).toBeNull();
});
