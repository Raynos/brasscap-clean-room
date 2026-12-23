// Camps that stay dead: the siege's first camp does not stand again behind the drifter, before a load or after one.
import { beforeAll, describe, expect, it } from 'vitest';
import { arena, type Arena } from '../arena.node';
import { QUESTS } from '../data/quests';
import { SPAWNS } from '../data/spawns';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import type { Mob } from './mob';
import { BACK, FALLEN, behindHim, counted, mayRise, readFallen, writeFallen } from './fallen-logic';

const mq03 = QUESTS.find((q) => q.id === 'mq03')!;
const step = mq03.objectives.findIndex((o) => o.type === 'kill');
const siege = SPAWNS.filter((s) => s.id.startsWith('lazy_k.siege_')).map((s) => s.id);
const north = siege.filter((id) => id.includes('north'));

describe('who stays dead', () => {
  const at = (n: number, count: number) => [{ objectives: mq03.objectives, at: n, count }];

  it('the four of the first camp, while the second is still to do, and all eight till it is handed in', () => {
    const down = new Set(north);
    const some = counted(at(step, 4), down, (id) => !down.has(id));
    expect([...some.held].sort()).toEqual([...north].sort());
    expect(some.wanted.size).toBe(0);
    const all = new Set(siege);
    expect(counted(at(mq03.objectives.length, 0), all, () => false).held.size).toBe(8);
    expect(counted([], all, () => false).held.size).toBe(0);
  });

  it('but a step short of standing foes gets them back, so nobody is stuck', () => {
    const down = new Set(siege.slice(0, 6));
    const r = counted(at(step, 4), down, (id) => !down.has(id));
    expect(r.held.size).toBe(0);
    expect(r.wanted.size).toBe(6);
  });

  it('a rider shot instead of roped comes back for the lesson: the step asks for a rope, not a kill', () => {
    const mq07 = QUESTS.find((q) => q.id === 'mq07')!;
    const i = mq07.objectives.findIndex((o) => o.type === 'event' && o.key === 'lariat:unhorse');
    const riders = SPAWNS.filter((s) => s.def === 'tin_rider' && s.id.includes('bend_riders')).map((s) => s.id);
    expect(riders.length).toBe(3);
    const down = new Set(riders);
    const on = [{ objectives: mq07.objectives, at: i, count: 0 }];
    // nobody in the saddle anywhere near: they are wanted, and up again behind his back in a minute and a half
    expect([...counted(on, down, () => false).wanted].sort()).toEqual([...riders].sort());
    // one still rides: the others stay down
    expect(counted(on, down, (id) => id !== riders[0] && !down.has(id) && id.includes('rider')).wanted.size).toBe(0);
  });

  it('others come back after ten minutes and a hundred and twenty metres; counted ones only from another country', () => {
    const w = { held: false, wanted: false, counted: false, since: BACK.after, after: BACK.after, far: BACK.far, sameCountry: true };
    expect(mayRise(w)).toBe(true);
    expect(mayRise({ ...w, since: 599 })).toBe(false);
    expect(mayRise({ ...w, far: 119 })).toBe(false);
    expect(mayRise({ ...w, counted: true })).toBe(false);
    expect(mayRise({ ...w, counted: true, sameCountry: false })).toBe(true);
    expect(mayRise({ ...w, held: true, since: 9e9, far: 900 })).toBe(false);
    expect(mayRise({ ...w, wanted: true, since: 90, far: 61 })).toBe(true);
    expect(mayRise({ ...w, wanted: true, since: 90, far: 40 })).toBe(false);
  });

  // (quest 2: he shot the three by the Pruitt fence before the step that counts them. Its marker is 35 m from their
  // camp, so he never got the 60 m away that brings them back, and the count stood at 3 of 6 for good)
  it('one a step is short of comes back behind him, where its marker holds him near', () => {
    const w = { held: false, wanted: true, counted: false, since: 90, after: BACK.after, far: 35, sameCountry: true };
    expect(mayRise({ ...w, behind: true })).toBe(true);
    expect(mayRise({ ...w, behind: true, far: 27 })).toBe(false);
    expect(mayRise({ ...w, behind: true, since: 89 })).toBe(false);
    expect(mayRise({ ...w, wanted: false, since: 9e9, behind: true })).toBe(false);
    const camp = SPAWNS.find((s) => s.id === 'telegraph_hill.pruitt_rustlers.0')!;
    const [x, z] = [144, 72];
    const to = Math.atan2(camp.x - x, camp.z - z);
    expect(Math.hypot(camp.x - x, camp.z - z)).toBeGreaterThan(BACK.behind);
    expect(Math.hypot(camp.x - x, camp.z - z)).toBeLessThan(BACK.unseen);
    expect(behindHim(x, z, to, camp.x, camp.z)).toBe(false);
    expect(behindHim(x, z, to + 1, camp.x, camp.z)).toBe(false);
    expect(behindHim(x, z, to + Math.PI, camp.x, camp.z)).toBe(true);
  });

  it('goes into the save and out again; a save without it, or with rubbish, has nobody down', () => {
    const f = new Map([['lazy_k.siege_north.0', { due: 1490, counted: true }], ['needles.coyotes.1', { due: 77, counted: false }]]);
    expect(readFallen(writeFallen(f))).toEqual(f);
    expect(readFallen(undefined).size).toBe(0);
    expect(readFallen('').size).toBe(0);
    expect(readFallen(5).size).toBe(0);
    expect(readFallen('x~|~3|a~b').size).toBe(0);
  });
});

describe('in the world', () => {
  let a: Arena;
  // The siege posts retire for good. Use a regular quest camp to exercise
  // the return after hand-in and travel to another region.
  const id = 'telegraph_hill.pruitt_rustlers.0';
  const mq02 = QUESTS.find((q) => q.id === 'mq02')!;
  const raid = mq02.objectives.findIndex((o) => o.type === 'kill' && o.region === 'telegraph_hill');
  const spawn = SPAWNS.find((s) => s.id === id)!;
  const log = { revision: 1, list: (s: string) => (s === 'active' && log.on ? [{ id: 'mq02', current: raid }] : []), def: () => mq02, past: () => false, on: true };
  let region = 'telegraph_hill';
  /** Seconds of play that nobody need sit through. */
  const later = (s: number): void => void (a.state.save.playSeconds += s);
  const up = () => a.g.mobs.list.find((m: Mob) => m.spawnId === id && !m.dead);
  const stand = (d: number): void => {
    a.player.teleport(d, 0, 0, 0);
    a.state.save.hp = a.state.maxHp;
    a.run(1);
  };
  beforeAll(async () => {
    a = await arena({ level: 5 });
    (a.g as unknown as { rpg: unknown }).rpg = { quests: log, regions: { at: () => region }, talkPartner: null };
    a.state.save.quests.mq02 = { state: 'active', objective: raid, count: 3 };
    a.g.mobs.addSpawns([{ ...spawn, x: 0, z: 0, y: 0 }]);
  });

  it('a rustler killed is still dead an hour on, after a load, and after the hand-in till they have left the country', () => {
    stand(40);
    const m = up()!;
    expect(m).toBeTruthy();
    m.takeHit(1e6, { flinch: false, knockdown: false, seconds: 0 } as never, a.player.pos.clone().set(0, 0, 1));
    a.run(12);
    expect(up()).toBeUndefined();
    expect(String(a.state.save.flags[FALLEN])).toContain(id);
    // (five others of the six are not in this world: held because the log still counts him, not by luck)
    a.state.save.quests.mq02!.count = 6;
    log.revision++;
    later(3600);
    stand(200);
    stand(40);
    expect(up()).toBeUndefined();
    // a load: the spawns are laid out afresh and read the save
    const inner = a.g.mobs as unknown as { fallen: Map<string, unknown>; spawns: unknown[] };
    inner.fallen.clear();
    inner.spawns.length = 0;
    a.g.mobs.addSpawns([{ ...spawn, x: 0, z: 0, y: 0 }]);
    stand(40);
    expect(up()).toBeUndefined();
    // handed in: still not while they are about
    log.on = false;
    log.revision++;
    stand(200);
    stand(40);
    expect(up()).toBeUndefined();
    region = 'needles';
    stand(200);
    region = 'telegraph_hill';
    stand(40);
    expect(up()).toBeTruthy();
    expect(String(a.state.save.flags[FALLEN])).not.toContain(id);
  });

  it('and nobody starts on a drifter who is talking', () => {
    const rpg = a.g.rpg as unknown as { talkPartner: unknown };
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    const foe = a.foe('tin_cutthroat', 0, 7);
    foe.setAggro(false);
    foe.alerted = false;
    rpg.talkPartner = {};
    a.run(5);
    expect(foe.aggro).toBe(false);
    rpg.talkPartner = null;
    a.run(3);
    expect(foe.aggro).toBe(true);
  });
});

describe('a boss a step has counted', () => {
  // every one the story puts away for good, and the step of the quest that is after them
  const bosses = DUNGEON_SPAWNS.filter((s) => s.respawn === 0 && s.def.startsWith('boss_')).flatMap((s) =>
    QUESTS.filter((q) => q.kind !== 'bounty').flatMap((q) => {
      const i = q.objectives.findIndex((o) => o.type === 'kill' && o.enemy === s.def);
      return i < 0 ? [] : [{ s, q, i }];
    }),
  );
  it('is every boss with a place of their own', () => {
    expect(bosses.map((b) => b.s.def).sort()).toEqual(['boss_crowe', 'boss_deacon', 'boss_ma_hobb', 'boss_old_thunder']);
  });
  it.each(bosses)('$s.def is there for the step, and gone from a save loaded before the hand-in', async ({ s, q, i }) => {
    const a = await arena({ level: 15 });
    let at = i;
    const log = { revision: 1, list: (w: string) => (w === (at < q.objectives.length ? 'active' : 'ready') ? [{ id: q.id, current: at }] : []), def: () => q, past: () => false };
    (a.g as unknown as { rpg: unknown }).rpg = { quests: log, regions: { at: () => s.id.split('.')[0] }, talkPartner: null };
    if (s.ifFlag) a.state.save.flags[s.ifFlag] = 1;
    const up = (): boolean => a.g.mobs.list.some((m: Mob) => m.spawnId === s.id && !m.dead);
    const load = (n: number): void => {
      at = n;
      log.revision++;
      a.clear();
      (a.g.mobs as unknown as { spawns: unknown[] }).spawns.length = 0;
      a.g.mobs.addSpawns([{ ...s, x: 0, z: 0, y: 0 }]);
      a.player.teleport(30, 0, 0, 0);
      a.run(1);
    };
    load(i);
    expect(up()).toBe(true);
    load(q.objectives.length);
    expect(up()).toBe(false);
  }, 60_000);
});
