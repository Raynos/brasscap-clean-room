// While the forty-nine stand on the platform at Underhalt, nobody of Crowe's stands among them: not back from the dead, not one who was
// never killed, not a stray, and not after a reload.
import { afterEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { arena } from '../arena.node';
import { MINE_SOUTH_SPAWNS } from '../data/dungeon-spawns';
import { QUESTS } from '../data/quests';
import type { SaveData } from '../defs';
import { QuestLog } from '../quests/questlog';
import { keptNow, onKept } from './kept-ground';

afterEach(() => bus.clear());

const FLOOR = 20.36;
const GUARDS = MINE_SOUTH_SPAWNS.filter((s) => s.id.startsWith('underhalt.'));
type Quests = SaveData['quests'];
const at = (quest: string, objective: number, done: string[] = []): Quests =>
  ({ ...Object.fromEntries(done.map((d) => [d, { state: 'done', objective: 11, count: 0 }])), [quest]: { state: 'active', objective, count: 0 } }) as Quests;

/** Every moment of it, and those on either side. */
const DURING: [string, Quests][] = [
  ['mq12, everyone up', at('mq12', 10)],
  ['mq12, to be handed in', { mq12: { state: 'ready', objective: 11, count: 0 } }],
  ['mq12 done, mq13 not begun', { mq12: { state: 'done', objective: 11, count: 0 } }],
  ['mq13, the key', at('mq13', 0, ['mq12'])],
  ['mq13, the points', at('mq13', 1, ['mq12'])],
  ['mq13, get aboard', at('mq13', 2, ['mq12'])],
];
const OUTSIDE: [string, Quests][] = [
  ['mq12, the fight for the platforms', at('mq12', 3)],
  ['mq12, Sam at the winch', at('mq12', 9)],
  ['mq13, aboard', at('mq13', 3, ['mq12'])],
  ['after it all', { mq12: { state: 'done', objective: 11, count: 0 }, mq13: { state: 'done', objective: 6, count: 0 } }],
];

describe('the platform at Underhalt', () => {
  it('is the ground every one of its guards stands on, and nobody else in the workings', () => {
    expect(GUARDS.length).toBeGreaterThanOrEqual(12);
    const k = keptNow((q) => q === 'mq12');
    expect(k).toHaveLength(1);
    for (const s of MINE_SOUTH_SPAWNS) expect(onKept(k, s.x, s.y!, s.z), s.id).toBe(s.id.startsWith('underhalt.'));
  });

  it('is told by the right two steps', () => {
    const o = (id: string) => QUESTS.find((q) => q.id === id)!.objectives;
    expect(o('mq12')[10]!.text).toMatch(/up to the platform/);
    expect(o('mq13')[2]).toMatchObject({ type: 'event', event: 'train:boarded' });
  });

  const stand = async (quests: Quests) => {
    const a = await arena({ level: 17, floor: FLOOR, at: { x: 326, z: 460 } });
    a.state.save.quests = quests;
    const log = new QuestLog(a.state);
    Object.assign(a.g.rpg, { quests: log });
    a.mobs.addSpawns(GUARDS);
    a.player.teleport(330, FLOOR, 470, 0);
    const tick = (secs: number) => {
      for (let t = 0; t < secs; t += 1 / 30) {
        a.g.time += 1 / 30;
        a.state.save.playSeconds = (a.state.save.playSeconds ?? 0) + 1 / 30;
        a.state.save.hp = a.state.maxHp;
        a.mobs.update(1 / 30);
      }
    };
    return { a, tick, up: () => a.mobs.list.filter((m) => !m.dead && !m.gone && !m.leaving) };
  };

  // (each is a save as it is loaded: nothing is carried over from before)
  it.each(DURING)('is theirs: %s', async (_, quests) => {
    const { tick, up } = await stand(quests);
    tick(3);
    expect(up()).toEqual([]);
  });

  it.each(OUTSIDE)('is held by its guards otherwise: %s', async (_, quests) => {
    const { tick, up } = await stand(quests);
    tick(3);
    expect(up().length).toBe(GUARDS.length);
  });

  it('empties when they come up to it, of guards and strays alike, and stays empty with ten minutes gone by', async () => {
    const { a, tick, up } = await stand(at('mq12', 9));
    tick(2);
    expect(up().length).toBe(GUARDS.length);
    a.state.save.quests.mq12!.objective = 10;
    const stray = a.mobs.spawn('silverback_wyrm', 322, FLOOR, 470, 0, { camp: 'stray' }) ?? a.mobs.spawn('tinplate_guard', 322, FLOOR, 470, 0, { camp: 'stray' })!;
    stray.setAggro(true);
    tick(0.5);
    expect(up()).toEqual([]);
    expect(stray.aggro).toBe(false);
    tick(32);
    expect(a.mobs.list.filter((m) => !m.gone)).toEqual([]);
    a.state.save.playSeconds = (a.state.save.playSeconds ?? 0) + 700;
    a.player.teleport(330, FLOOR, 640, 0);
    tick(1);
    a.player.teleport(330, FLOOR, 470, 0);
    tick(3);
    expect(up()).toEqual([]);
  });
});
