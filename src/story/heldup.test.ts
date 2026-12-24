import { afterEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { bus } from '../core/events';
import { arena } from '../game/arena.node';
import { MISSION_SPAWNS } from '../game/data/dungeon-spawns';
import { QUESTS } from '../game/data/quests';
import { Mission } from '../game/mission';
import { QuestLog } from '../game/quests/questlog';
import { AT_YOUR_BACK, Fight, IN_THE_SADDLE, pressed } from './calm';
import { Story } from './story';

afterEach(() => bus.clear());
vi.mock('./sets', () => ({ makeSet: () => null }));
vi.mock('./voices', () => ({ readyLines: () => {}, speak: () => {} }));

// The Deacon was dead, and "Read the page" stood still for 52 seconds: three of
// his flock were still at the drifter, and nothing said that it waited for them.
describe('a scene that waits for a fight', () => {
  const setup = (step: string, foes: object[]) => {
    const [quest, objective] = step.split('.') as [string, string];
    const g = {
      state: { dead: false, save: { quests: { [quest]: { state: 'active', objective: +objective, count: 0 } } } },
      player: { pos: new Vector3() }, mobs: { list: foes }, horse: { mounted: false },
      rpg: { quests: { def: (id: string) => QUESTS.find((q) => q.id === id) } },
    };
    const st = Object.assign(Object.create(Story.prototype), { g, director: { scene: null }, fight: new Fight(), heldFor: 0, told: null, toldAt: 0 });
    st.step = (q: string) => (q === quest ? +objective : -1);
    const said: { title?: string; text: string | null }[] = [];
    let clock = 0;
    const off = bus.on('task', (t) => void said.push({ title: t.title, text: t.text }));
    return { g, st, said, off, run: (secs: number) => {
      for (let t = 0; t < secs; t += 1 / 30) {
        // (a real one: he hits you every ten seconds)
        if ((clock += 1 / 30) > 10) (clock = 0), bus.emit('player:damaged', { amount: 1, source: 'acolyte' });
        st.fight.update(foes, g.player.pos, 1 / 30);
        st.heldUp(1 / 30);
      }
    } };
  };
  const foe = (x = 5) => ({ dead: false, aggro: true, wpos: { x, y: 0, z: 0 } });

  it('says who is in the way under what you came to do, once, and takes it off again', () => {
    const f = foe();
    const s = setup('mq05.7', [f]);
    s.run(0.3);
    expect(s.said).toEqual([]);
    s.run(20);
    expect(s.said).toEqual([{ title: 'Read the page', text: AT_YOUR_BACK }]);
    s.run(50);
    expect(s.said).toHaveLength(2); // (again, before the card would drop it)
    f.dead = true;
    s.run(1);
    expect(s.said.at(-1)!.text).toBeNull();
    expect(s.said).toHaveLength(3);
    s.off();
  });

  it('tells you to get down, once the fight is over, if you are still in the saddle', () => {
    const f = foe();
    const s = setup('mq05.7', [f]);
    s.g.horse.mounted = true;
    s.run(3);
    f.dead = true;
    s.run(3);
    s.g.horse.mounted = false;
    s.run(1);
    expect(s.said.map((x) => x.text)).toEqual([AT_YOUR_BACK, IN_THE_SADDLE, null]);
    s.off();
  });

  it('says nothing with nobody near, or when no scene is waiting', () => {
    for (const s of [setup('mq05.7', [foe(40)]), setup('mq05.4', [foe()])]) {
      s.run(5);
      expect(s.said).toEqual([]);
      s.off();
    }
  });
});

// The real foes and the real quest log in the nave (its floor and nothing else).
describe('the Deacon falls', () => {
  const nave = async (count: number) => {
    const a = await arena({ level: 8, floor: 336.1 });
    a.physics.addTrimesh(new Float32Array([0, 336.1, 120, 200, 336.1, 120, 200, 336.1, 320, 0, 336.1, 320]), new Uint32Array([0, 2, 1, 0, 3, 2]));
    a.physics.step();
    const save = a.state.save;
    save.quests = { mq05: { state: 'active', objective: count < 8 ? 4 : 5, count: count < 8 ? count : 0 } };
    const log = new QuestLog(a.state);
    log.regionAt = () => 'mission';
    Object.assign(a.g.rpg, { quests: log });
    const m = Object.assign(Object.create(Mission.prototype), { g: a.g, isOpen: false, tollT: 1e9, bell: { x: 0, z: 0 } });
    a.mobs.barred = (s) => !!s.camp?.startsWith('mission.') && m.fallen();
    a.mobs.addSpawns(MISSION_SPAWNS.filter((s) => (s.y ?? 0) > 336));
    a.player.teleport(90, 336.11, 219.2, 0);
    const tick = (secs: number) => {
      for (let t = 0; t < secs; t += 1 / 30) {
        a.g.time += 1 / 30;
        a.state.save.hp = a.state.maxHp;
        a.mobs.update(1 / 30);
        log.update(1 / 30, a.player.pos);
        m.update(1 / 30);
      }
    };
    tick(1);
    const flock = () => a.mobs.list.filter((x) => x.def.id !== 'boss_deacon' && !x.dead && !x.gone);
    for (const x of a.mobs.list) x.setAggro(true);
    const kill = () => a.mobs.damage(a.mobs.list.find((x) => x.def.id === 'boss_deacon')!, 1e6, { dir: new Vector3(1, 0, 0), kind: 'bullet' });
    return { a, log, flock, tick, kill };
  };

  it('and his flock break off at once, run, and do not come back while Ada waits to hear', async () => {
    const { a, log, flock, tick, kill } = await nave(8);
    expect(flock().length).toBeGreaterThanOrEqual(4);
    expect(pressed(a.mobs.list, a.player.pos)).toBe(true);
    const was = new Map(flock().map((x) => [x, x.wpos.distanceTo(a.player.pos)]));
    kill();
    tick(0.1);
    expect(log.objectiveIndex('mq05')).toBe(6);
    expect(pressed(a.mobs.list, a.player.pos)).toBe(false);
    tick(2);
    for (const x of flock()) expect(x.wpos.distanceTo(a.player.pos)).toBeGreaterThan(was.get(x)! + 4);
    tick(35);
    expect(flock()).toEqual([]);
    a.player.teleport(40, 336.11, 219.2, 0);
    tick(3);
    expect(flock()).toEqual([]);
  }, 60000);

  it('but they stay while the quest still wants them', async () => {
    const { a, flock, tick, kill } = await nave(3);
    const n = flock().length;
    kill();
    tick(1);
    expect(flock()).toHaveLength(n);
    expect(a.mobs.list.some((x) => x.leaving)).toBe(false);
  }, 60000);
});
