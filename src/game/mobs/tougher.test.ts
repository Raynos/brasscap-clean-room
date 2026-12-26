// The foes themselves keep up with the drifter's arms (rules/toughness.ts): before a fight and never in one,
// and not those a boss calls in.
import { beforeAll, expect, it } from 'vitest';
import { arena, type Arena } from '../arena.node';
import type { EquipSlot } from '../rules';

let a: Arena;
beforeAll(async () => { a = await arena({ level: 13, gear: ['knife_bowie', 'rev_navy'] }); });
const take = (id: string, slot: EquipSlot = 'ranged') => { a.state.giveItem(id, 1); a.state.equip(id, slot); };

it('a better gun, and whoever is not in a fight has more health for it; whoever is in one has not', () => {
  const calm = a.foe('rustler', 30, 30, { idle: true, level: 9 });
  const hurt = a.foe('rustler', -30, 30, { idle: true, level: 9 });
  const roused = a.foe('rustler', 30, -30, { idle: true, level: 9 });
  a.run(0.5);
  const was = calm.maxHp;
  expect(hurt.maxHp).toBe(was);
  hurt.hp -= 5;
  roused.setAggro(true);
  take('rev_schofield');
  a.run(0.5);
  expect(calm.maxHp).toBeGreaterThan(was * 1.05);
  expect(calm.hp).toBe(calm.maxHp);
  expect(hurt.maxHp).toBe(was);
  expect(hurt.hp).toBe(was - 5);
  expect(roused.maxHp).toBe(was);
  // and back again with the old one
  take('rev_navy');
  a.run(0.5);
  expect(calm.maxHp).toBe(was);
  a.clear();
});

it('one met for the first time is as tough as the rest, and one a boss calls in is not', () => {
  take('rev_schofield');
  const met = a.foe('acolyte', 20, 20, { idle: true, level: 7 });
  const deacon = a.foe('boss_deacon', 10, 10, { idle: true, level: 8 });
  const called = a.mobs.spawnAdd(deacon, 'acolyte', 12, 12)!;
  expect(called.level).toBe(7);
  expect(met.maxHp).toBeGreaterThan(called.maxHp * 1.1);
  a.run(1);
  expect(called.tough).toBe(1);
  a.clear();
});

it("under a daily dungeon's rule both count", () => {
  const m = a.foe('rustler', 30, 30, { idle: true, level: 9 });
  const was = m.maxHp;
  m.underRule({ id: 'x', foeHp: 1.5, foeDamage: 1 });
  expect(m.maxHp / was).toBeCloseTo(1.5, 1);
  a.clear();
});
