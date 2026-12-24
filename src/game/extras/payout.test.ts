import { roomless } from '../rules/inventory';
import { Scene, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import { ACTIVITIES, activityPaidFlag, type ActivityDef } from '../data/activities';
import { COLLECT_SETS, collectiblesOf } from '../data/collectibles';
import { CONTAINERS } from '../data/containers';
import { MemoryStorage, newGame, PlayerState, readSave, writeSave } from '../rules';
import { Activities } from './activities';
import { Collect, setDoneFlag } from './collect';
import { Containers } from './containers';
import { payEnemyLoot } from '../payout';
import { DUELS } from '../duel-logic';
import { DUNGEON_SPAWNS, HOUSES_SPAWNS } from '../data/dungeon-spawns';
import { SPAWNS } from '../data/spawns';

afterEach(() => bus.clear());

function world(state = new PlayerState(newGame())) {
  return {
    state, player: { pos: new Vector3() }, gfx: { scene: new Scene() }, terrain: { heightAt: () => 0 },
    rpg: { interact: { add() {} } }, pickups: { drop: vi.fn() },
    vfx: { glitter: vi.fn(), dust() {} }, sound: { cue() {} }, hud: { number() {} },
  };
}

function reload(st: PlayerState) {
  const storage = new MemoryStorage();
  writeSave(storage, st.save, 'v3');
  return new PlayerState(readSave(storage).data!);
}

function finish(g: ReturnType<typeof world>, def: ActivityDef) {
  const activity = Object.assign(Object.create(Activities.prototype), {
    g, run: { def }, clearRun() {}, hud: { showResult() {} }, relabel() {}, june: { finish: () => null },
  });
  activity.finish(100);
}

it.each(COLLECT_SETS)('pays $id before leaving, even if the last find fills the bags', set => {
  const g = world();
  const st = g.state;
  const money = st.money;
  const ids = collectiblesOf(set.id).map(c => c.id);
  const last = ids.pop()!;
  st.save.collected = ids;
  st.inv.capacity = st.inv.used;
  const collect = new Collect(g as never);
  expect(collect.take(last)).toBe(true);
  expect(collect.take(last)).toBe(false);
  expect(g.pickups.drop).not.toHaveBeenCalled();
  const loaded = reload(st);
  expect(loaded.getFlag(setDoneFlag(set.id))).toBe(1);
  expect(loaded.money).toBeGreaterThan(money);
  for (const item of set.reward.items ?? []) {
    // (a saddlebag and what is only there to be sold need no room: they are there at once)
    if (roomless(item.id)) expect(loaded.owed()).toEqual([]);
    else expect(loaded.owed()).toContainEqual(item);
    loaded.deliverOwed();
    loaded.deliverOwed();
    expect(loaded.inv.count(item.id)).toBe(item.count);
  }
});

it.each(ACTIVITIES)('credits $id on the first finish only', def => {
  const g = world();
  const before = g.state.money;
  finish(g, def);
  expect(g.pickups.drop).not.toHaveBeenCalled();
  expect(g.state.money).toBeGreaterThan(before);
  const next = world(reload(g.state));
  finish(next, def);
  expect(next.state.money).toBe(g.state.money);
  expect(next.pickups.drop).not.toHaveBeenCalled();
});

it('never puts a nonrefilling chest on the ground, including behind a locked lid', () => {
  const g = world();
  g.state.inv.capacity = g.state.inv.used;
  // (some are not there until a map is bought or the pumps run)
  for (const c of CONTAINERS) if (c.ifFlag) g.state.setFlag(c.ifFlag, 1);
  const boxes = new Containers(g as never);
  const once = CONTAINERS.filter(c => !c.refill);
  expect(once.length).toBeGreaterThan(0);
  for (const box of once) expect(boxes.open(box.id), box.id).toBe(true);
  expect(g.pickups.drop).not.toHaveBeenCalled();
  const loaded = reload(g.state);
  expect(loaded.owed().length).toBeGreaterThan(0);
  const reopened = new Containers(world(loaded) as never);
  for (const box of once) expect(reopened.open(box.id), box.id).toBe(false);
});

it('does not replay old cash or replace gear that could have been sold or discarded', () => {
  const st = new PlayerState(newGame());
  for (const set of COLLECT_SETS) {
    st.setFlag(setDoneFlag(set.id), 1);
    st.save.collected.push(...collectiblesOf(set.id).map(c => c.id));
  }
  for (const def of ACTIVITIES) st.setFlag(activityPaidFlag(def.id), 1);
  const g = world(reload(st));
  new Collect(g as never);
  for (const def of ACTIVITIES) finish(g, def);
  expect(g.state.money).toBe(st.money);
  expect(g.state.save.bags).toEqual(st.save.bags);
  expect(g.state.owed()).toEqual([]);
  expect(g.pickups.drop).not.toHaveBeenCalled();
});

it('saves one-shot and train loot, with the coin and pickup cues, but lets repeatable foes drop it', () => {
  const sounds: string[] = [];
  bus.on('sfx', ({ name }) => sounds.push(name));
  const g = Object.assign(world(), { trainFight: { isCrew: (m: { aboard?: boolean }) => m.aboard } });
  g.state.inv.capacity = g.state.inv.used;
  const money = g.state.money;
  const drops = [{ id: '$', count: 10 }, { id: 'hat_silverbelly', count: 1 }];
  const at = new Vector3();
  const once = [
    { def: { boss: true } }, { def: {}, aboard: true },
    ...DUELS.map(d => ({ def: { id: d.enemy } })),
    ...[...SPAWNS, ...DUNGEON_SPAWNS].filter(s => (s.respawn === 0 || s.unlessFlag) && !HOUSES_SPAWNS.includes(s)).map(s => ({ def: {}, spawnId: s.id })),
  ];
  for (const m of once) payEnemyLoot(g as never, { ...m, wpos: at } as never, drops);
  expect(g.pickups.drop).not.toHaveBeenCalled();
  const loaded = reload(g.state);
  expect(loaded.money).toBe(money + once.length * 10);
  expect(loaded.owed()).toEqual([{ id: 'hat_silverbelly', count: once.length }]);
  expect(sounds).toContain('coin');
  expect(sounds).toContain('pickup');
  expect(g.vfx.glitter).toHaveBeenCalledWith(at, 16);
  for (const m of [{ def: {} }, { def: { boss: true }, rule: 'daily' }]) {
    payEnemyLoot(g as never, { ...m, wpos: at } as never, drops);
  }
  expect(g.pickups.drop).toHaveBeenCalledTimes(2);
  expect(g.state.money).toBe(loaded.money);
});

it('lets the gang in the Houses drop what they carry: a flag sends them away, but until then they come back', () => {
  expect(HOUSES_SPAWNS.filter(s => s.respawn === 0)).toEqual([]);
  const g = world();
  for (const s of HOUSES_SPAWNS) payEnemyLoot(g as never, { def: {}, spawnId: s.id, wpos: new Vector3() } as never, [{ id: '$', count: 10 }]);
  expect(g.pickups.drop).toHaveBeenCalledTimes(HOUSES_SPAWNS.length);
});
