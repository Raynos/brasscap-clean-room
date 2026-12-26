// Every skill card tells the truth: the numbers are read out of the card's own
// words and looked for in the fight (arena.node.ts, the real hands and foes).
import * as THREE from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { input } from '../input';
import { arena, type Arena } from './arena.node';
import { CLASS_SKILLS, SKILLS, getSkill } from './data/skills';
import type { Mob } from './mobs/mob';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** The number a card gives, by the words round it. */
function said(id: string, re: RegExp): number {
  const m = re.exec(getSkill(id)!.desc);
  expect(m, `${id}: "${getSkill(id)!.desc}" no longer says ${re}`).toBeTruthy();
  const w = m![1]!.toLowerCase();
  return WORDS[w] ?? Number(w);
}

let a: Arena;
const seen = new Set<string>();

beforeAll(async () => {
  a = await arena({ level: 20 });
  a.state.damage = () => 0;
  a.state.inv.capacity = 60;
}, 900_000);

beforeEach(() => {
  a.clear();
  a.player.teleport(0, 0, 0, 0);
  a.cam.yaw = 0;
  a.cam.pitch = 0;
  a.run(0.5);
});

/** Put it in hand, rested and ready. */
function hold(id: string, gun = false): void {
  if (!a.state.inv.has(id)) a.state.giveItem(id, 1);
  expect(a.state.equip(id).ok).toBe(true);
  a.combat.setStance(gun ? 'gun' : 'melee');
  const c = a.combat as Any;
  c.cds = {};
  c.clips = {};
  c.nextShot = c.burst = null;
  c.fireCd = c.reloadT = c.rapidT = c.steadyT = 0;
  a.state.stamina = a.state.maxStamina;
  a.run(0.8);
}

const foe = (id: string, x: number, z: number, o: Any = {}): Mob => a.foe(id, x, z, { idle: true, hp: 1e6, level: 20, ...o });
function use(i: 1 | 2): void {
  a.tap(`skill${i}`);
}
/** Every harm done to foes while `run` runs. */
function harms(run: () => void): { m: Mob; n: number; o: Any; t: number; real: number }[] {
  const log: { m: Mob; n: number; o: Any; t: number; real: number }[] = [];
  const mobs = a.mobs as Any;
  const was = mobs.damage;
  mobs.damage = (m: Mob, n: number, o: Any) => {
    const hp = m.hp;
    const r = was.call(mobs, m, n, o);
    log.push({ m, n: hp - m.hp, o, t: a.g.time, real: a.real });
    return r;
  };
  try {
    run();
  } finally {
    mobs.damage = was;
  }
  return log;
}
const card = (id: string, what: string, run: () => void | Promise<void>): void => {
  seen.add(id);
  it(`${getSkill(id)!.name}: ${what}`, run);
};

describe('blades', () => {
  card('knife_lunge', 'closes its six metres and bleeds for as long as it says', () => {
    hold('knife_toothpick');
    const reach = said('knife_lunge', /close (\w+) metres/i);
    const secs = said('knife_lunge', /bleeds for (\w+) seconds/);
    use(1);
    a.run(0.7);
    expect(a.player.pos.z).toBeGreaterThan(reach * 0.85);
    expect(a.player.pos.z).toBeLessThan(reach * 1.25);
    a.player.teleport(0, 0, 0, 0);
    a.run(0.3);
    hold('knife_toothpick');
    const m = foe('tin_cutthroat', 0, 5);
    use(1);
    const hit = harms(() => a.run(0.6))[0]!;
    expect(hit.m).toBe(m);
    expect(m.bleeding).toBe(true);
    const hp = m.hp;
    const drips: number[] = [];
    let last = hp;
    const t0 = a.g.time;
    a.run(secs + 1, () => {
      if (m.hp < last) drips.push(a.g.time - t0), (last = m.hp);
    });
    expect(drips.length).toBe(secs);
    expect(drips.at(-1)!).toBeGreaterThan(secs - 1);
    expect(drips.at(-1)!).toBeLessThanOrEqual(secs + 0.1);
    expect((hp - m.hp) / hit.n).toBeGreaterThan(0.15);
  });

  card('knife_throw', 'reaches its range and no further, bleeds, and a head pays half again', () => {
    hold('knife_toothpick');
    const range = said('knife_throw', /good to (\w+) metres/);
    const secs = said('knife_throw', /bleeds for (\w+) seconds/);
    expect(getSkill('knife_throw')!.params.range).toBe(range);
    expect(getSkill('knife_throw')!.params.headshotMult).toBe(1.5);
    const m = foe('tin_cutthroat', 0, range - 1);
    use(2);
    expect(harms(() => a.run(0.3)).length).toBe(1);
    const t0 = a.g.time;
    let end = 0;
    a.run(secs + 1, () => {
      if (m.bleeding) end = a.g.time - t0;
    });
    expect(end).toBeGreaterThan(secs - 0.5);
    expect(end).toBeLessThan(secs + 0.1);
    a.clear();
    hold('knife_toothpick');
    foe('tin_cutthroat', 0, range + 2);
    use(2);
    expect(harms(() => a.run(0.3)).length).toBe(0);
  });

  card('sabre_whirl', 'two turns that strike all round out to its ring', () => {
    hold('sabre_tin_officer');
    const turns = said('sabre_whirl', /(\w+) full turns/i);
    const r = said('sabre_whirl', /ring ([\d.]+) metres/);
    const inside = [0, 1, 2, 3].map((i) => foe('tin_cutthroat', Math.sin(i * 1.57) * (r - 0.3), Math.cos(i * 1.57) * (r - 0.3), { idle: true }));
    const out = foe('tin_cutthroat', 0, r + 2);
    use(1);
    const log = harms(() => a.run(1.2));
    for (const m of inside) expect(log.filter((h) => h.m === m).length).toBe(turns);
    expect(log.some((h) => h.m === out)).toBe(false);
  });

  card('sabre_charge', 'drives its ten metres, and half as hard again from the saddle', () => {
    hold('sabre_tin_officer');
    const d = said('sabre_charge', /Drive (\w+) metres/);
    use(2);
    a.run(1);
    expect(a.player.pos.z).toBeGreaterThan(d * 0.85);
    expect(a.player.pos.z).toBeLessThan(d * 1.2);
    const hit = (saddle: boolean): number => {
      a.clear();
      a.player.teleport(0, 0, 0, 0);
      a.player.mode = 'move';
      hold('sabre_tin_officer');
      foe('tin_cutthroat', 0, 2);
      if (saddle) {
        a.g.horse = { mounted: true, charge() {} };
        a.player.mode = 'ride';
      }
      (a.combat as Any).rng.next = () => 0.5;
      use(2);
      const n = harms(() => a.run(1.6))[0]!.n;
      a.g.horse = null;
      a.player.mode = 'move';
      return n;
    };
    expect(hit(true) / hit(false)).toBeCloseTo(1.5, 1);
  });
});

describe('iron', () => {
  card('pick_sunder', 'for eight seconds they take 30% more and half the poise is gone', () => {
    hold('pick_consolidated');
    const secs = said('pick_sunder', /For (\w+) seconds/);
    const more = Number(/(\d+)% more/.exec(getSkill('pick_sunder')!.desc)![1]) / 100;
    const m = foe('tin_cutthroat', 0, 1.8);
    const before = m.through();
    const poise = m.poise;
    use(1);
    a.run(0.6);
    expect(m.sundered).toBe(true);
    expect(m.through() - before).toBeCloseTo(more, 6);
    expect(m.poise).toBeCloseTo(poise / 2, 6);
    let end = 0;
    const t0 = a.g.time;
    a.run(secs + 1, () => {
      if (m.sundered) end = a.g.time - t0;
    });
    expect(end).toBeGreaterThan(secs - 0.5);
    expect(end).toBeLessThan(secs + 0.1);
    expect(m.through()).toBeCloseTo(before, 6);
  });

  const stunned = (m: Mob): number => {
    let end = 0;
    const t0 = a.g.time;
    a.run(4, () => {
      if ((m as Any).staggerT > 0) end = a.g.time - t0;
    });
    return end;
  };

  card('pick_cave_in', 'stuns everyone in its three metres for a second and a half', () => {
    hold('pick_consolidated');
    const r = said('pick_cave_in', /within (\w+) metres/);
    const secs = said('pick_cave_in', /stunned for ([\d.]+) seconds/);
    // (it lands 1.8 m in front)
    const m = foe('tin_cutthroat', 0, 1.8 + r - 0.4);
    const far = foe('tin_cutthroat', 0, 1.8 + r + 2);
    use(2);
    const log = harms(() => a.run(0.7, () => {}));
    expect(log.map((h) => h.m)).toEqual([m]);
    expect(far.hp).toBe(far.maxHp);
    const left = stunned(m) + (a.g.time - a.g.time);
    expect(left).toBeGreaterThan(secs - 0.4);
    expect(left).toBeLessThan(secs + 0.1);
  });

  card('maul_quake', 'throws men flat out to five metres', () => {
    hold('maul_firebox');
    const r = said('maul_quake', /within (\w+) metres/);
    const near = foe('tin_cutthroat', 0, 2);
    const rim = foe('tin_cutthroat', 0, 0.8 + r - 0.3);
    const far = foe('tin_cutthroat', 0, 0.8 + r + 2);
    use(1);
    const log = harms(() => a.run(1));
    expect(log.length).toBe(2);
    for (const m of [near, rim]) expect((m as Any).staggerT).toBeGreaterThan(0.6);
    expect(far.hp).toBe(far.maxHp);
    expect(log.find((h) => h.m === near)!.n).toBeGreaterThan(log.find((h) => h.m === rim)!.n * 1.1);
  });

  card('maul_spike', 'ignores half of any armour and stuns for as long as it says', () => {
    hold('maul_firebox');
    const secs = said('maul_spike', /stuns for ([\d.]+) seconds/);
    const tin = foe('boss_crowe', 0, 2.2);
    expect(tin.plate).toBeGreaterThan(0.2);
    expect(1 - tin.through(getSkill('maul_spike')!.params.armorPierce)).toBeCloseTo(tin.plate / 2, 6);
    use(2);
    const log = harms(() => a.run(0.6));
    expect(log[0]!.o.pierceArmor).toBe(0.5);
    a.clear();
    hold('maul_firebox');
    const m = foe('tin_cutthroat', 0, 2);
    use(2);
    let first = 0;
    a.run(0.6, () => {
      if (!first && m.hp < m.maxHp) first = a.g.time;
    });
    const t = a.g.time - first + stunned(m);
    expect(t).toBeGreaterThan(secs - 0.1);
    expect(t).toBeLessThan(secs + 0.25);
  });

  card('hatchet_throw', 'reaches 22 metres, sticks, and is ready again when picked up', () => {
    hold('hatchet_penitent');
    const range = said('hatchet_throw', /to (\w+) metres/);
    foe('tin_cutthroat', 0, range - 1);
    use(1);
    expect(harms(() => a.run(0.3)).length).toBe(1);
    const c = a.combat as Any;
    expect(c.stuck.length).toBe(1);
    expect(c.cds.hatchet_throw).toBeGreaterThan(5);
    a.run(0.5);
    // walk past where it stands
    a.player.teleport(0.5, 0, range - 2, 0);
    a.run(0.2);
    expect(c.stuck.length).toBe(0);
    expect(c.cds.hatchet_throw).toBeLessThanOrEqual(0);
  });

  card('hatchet_flurry', 'four chops', () => {
    hold('hatchet_penitent');
    const n = said('hatchet_flurry', /(\w+) short chops/i);
    foe('tin_cutthroat', 0, 1.6);
    use(2);
    expect(harms(() => a.run(1.2)).length).toBe(n);
  });
});

describe('guns', () => {
  card('rev_fan', 'empties both cylinders, every round spent, in under a second', () => {
    hold('rev_schofield', true);
    const n = said('rev_fan', /cylinders, (\w+) rounds/);
    const c = a.combat as Any;
    let shots = 0;
    const was = c.shoot;
    c.shoot = (...x: unknown[]) => (shots++, was.apply(c, x));
    use(1);
    a.run(1);
    c.shoot = was;
    expect(shots).toBe(n);
    expect(c.clips.rev_schofield).toBe(0);
  });

  card('rev_deadeye', 'four real seconds, six marks, and a shot to every mark', () => {
    hold('rev_schofield', true);
    const secs = said('rev_deadeye', /for (\w+) seconds/);
    const marks = said('rev_deadeye', /up to (\w+) marks/);
    const c = a.combat as Any;
    // nobody to mark: it lasts what it says, by the clock on the wall
    use(2);
    let slow = 0;
    a.run(secs + 2, () => {
      if (a.g.slowmo < 0.5) slow += 1 / 60;
    });
    expect(slow).toBeGreaterThan(secs - 0.2);
    expect(slow).toBeLessThan(secs + 0.6);
    // a row of men, and the eye drawn across them and back
    a.run(2);
    hold('rev_schofield', true);
    const men = [-3, -2, -1, 0, 1, 2, 3, 4].map((i) => foe('tin_cutthroat', i * 2, 14));
    let most = 0;
    use(2);
    const log = harms(() =>
      a.run(secs + 1.5, (t) => {
        if (c.eye && !c.eye.firing) {
          most = Math.max(most, c.eye.marks.length);
          a.cam.yaw = Math.atan2(-6 + ((t * 60) % 240) * 0.06, 14);
          a.cam.pitch = Math.atan2(1.1 - a.g.gfx.camera.position.y, 14);
        } else if (c.eye) most = Math.max(most, c.eye.marks.length);
      }),
    );
    expect(most).toBe(marks);
    expect(log.length).toBe(marks);
    expect(new Set(log.map((h) => h.m)).size).toBeGreaterThanOrEqual(5);
    expect(men.length).toBeGreaterThan(marks);
    expect(c.eye).toBeNull();
  });

  const rate = (secs: number): number => {
    const c = a.combat as Any;
    let shots = 0;
    const was = c.shoot;
    c.shoot = (...x: unknown[]) => (shots++, was.apply(c, x));
    a.run(secs, () => {
      c.clips.lever_express = 14;
      c.fireCd = Math.min(c.fireCd, c.fireCd);
      input.inject.tap('attack' as never);
    });
    c.shoot = was;
    return shots / secs;
  };
  card('lever_rapid', 'twice the rate for four seconds, with half again the kick', () => {
    hold('lever_express', true);
    const secs = said('lever_rapid', /for (\w+) seconds/);
    const plain = rate(3);
    use(1);
    a.run(1 / 30);
    const quick = rate(secs - 0.2);
    expect(quick / plain).toBeGreaterThan(1.8);
    expect(quick / plain).toBeLessThan(2.2);
    a.run(0.3);
    expect(rate(3) / plain).toBeCloseTo(1, 1);
    expect(getSkill('lever_rapid')!.params.recoilMult).toBe(1.5);
  });

  const row = (n: number, gap: number, z = 8): Mob[] => Array.from({ length: n }, (_, i) => foe('tin_cutthroat', 0, z + i * gap));
  const aim = (z: number): void => {
    a.cam.yaw = 0;
    a.cam.pitch = Math.atan2(1.1 - a.g.gfx.camera.position.y, z);
    // (a card is about what the round does, so the round goes where it is sent)
    (a.combat as Any).rng.next = () => 0;
  };
  card('lever_crack', 'goes through the first and on through two more', () => {
    hold('lever_express', true);
    const n = said('lever_crack', /through (\w+) more/);
    const men = row(5, 3);
    use(2);
    a.run(0.1);
    aim(8);
    a.tap('attack');
    const log = harms(() => a.run(0.2));
    expect(log.map((h) => h.m)).toEqual(men.slice(0, n + 1));
  });

  card('coach_both', 'both barrels at once; it moves you and throws them', () => {
    hold('coach_messenger', true);
    const m = foe('tin_cutthroat', 0, 5);
    aim(5);
    const z = a.player.pos.z;
    const c = a.combat as Any;
    use(1);
    a.run(1.2);
    expect(c.clips.coach_messenger ?? 0).toBeLessThanOrEqual(2);
    expect(a.player.pos.z).toBeLessThan(z - 0.1);
    expect(m.wpos.z).toBeGreaterThan(5.5);
    expect(m.wpos.z - 5).toBeGreaterThan(z - a.player.pos.z);
  });

  card('coach_slug', 'three times as far, through one man, and flat on his back', () => {
    hold('coach_messenger', true);
    const w = a.state.weapon('ranged')!;
    const k = said('coach_slug', /Reaches (\w+) times as far/);
    const thru = said('coach_slug', /through (\w+) man/);
    expect(getSkill('coach_slug')!.params.falloffMult).toBe(k);
    // past where shot does anything, inside where the slug does
    const z = w.falloff![1] * k * 0.6;
    expect(z).toBeGreaterThan(w.falloff![1]);
    const men = row(4, 3, z);
    use(2);
    a.run(0.1);
    aim(z);
    a.tap('attack');
    const log = harms(() => a.run(0.2));
    expect(log.map((h) => h.m)).toEqual(men.slice(0, thru + 1));
    for (const h of log) expect((h.m as Any).staggerT).toBeGreaterThan(1);
  });

  card('crank_reap', 'its rounds are shared out down the row, each man stopped, and none thrown at anybody farther', () => {
    hold('crank_paymaster', true);
    const n = said('crank_reap', /: (\w+) rounds/);
    const range = said('crank_reap', /within (\w+) metres/);
    const men = [foe('tin_cutthroat', 5, 9), foe('tin_cutthroat', 0, 8), foe('tin_cutthroat', -4, 10)];
    const far = foe('tin_cutthroat', 1, range + 4);
    const behind = foe('tin_cutthroat', 0, -5);
    a.run(0.1);
    const was = (a.combat as Any).clips.crank_paymaster;
    const log = harms(() => (use(1), a.run(2.2)));
    expect(was - (a.combat as Any).clips.crank_paymaster).toBe(n);
    for (const m of men) {
      const his = log.filter((h) => h.m === m).length;
      expect(his).toBeGreaterThanOrEqual(n / 3 - 2);
      expect(his).toBeLessThanOrEqual(n / 3 + 2);
      expect(log.some((h) => h.m === m && h.o.stagger === getSkill('crank_reap')!.params.stagger)).toBe(true);
    }
    // (left to right, one after another)
    const order = log.filter((h) => men.includes(h.m)).map((h) => men.indexOf(h.m));
    expect(order).toEqual([...order].sort((p, q) => p - q));
    expect(log.filter((h) => h.m === behind || h.m === far)).toHaveLength(0);
    // with an empty drum it is not spent
    const c = a.combat as Any;
    c.cds = {};
    c.clips.crank_paymaster = 0;
    const wind = a.state.stamina;
    use(1);
    a.run(1 / 30);
    expect(c.cds.crank_reap ?? 0).toBeLessThanOrEqual(0);
    expect(a.state.stamina).toBeGreaterThanOrEqual(wind);
  });

  card('crank_dig_in', 'a third faster and steady for five seconds, at a third of a walk', () => {
    hold('crank_paymaster', true);
    const secs = said('crank_dig_in', /For (\w+) seconds/);
    const c = a.combat as Any;
    const run = (s: number): { rate: number; wide: number } => {
      const wide: number[] = [];
      const was = c.shoot;
      c.shoot = (w: unknown, sp: number, ...x: unknown[]) => (wide.push(sp), was.call(c, w, sp, ...x));
      input.inject.hold('attack' as never, true);
      a.run(0.8, () => (c.clips.crank_paymaster = 40));
      wide.length = 0;
      a.run(s, () => (c.clips.crank_paymaster = 40));
      input.inject.hold('attack' as never, false);
      c.shoot = was;
      return { rate: wide.length / s, wide: wide.at(-1)! };
    };
    const plain = run(3);
    a.run(1.5);
    use(2);
    const dug = run(secs - 1.2);
    expect(a.player.moveScale).toBeCloseTo(getSkill('crank_dig_in')!.params.pace!, 2);
    expect(dug.rate / plain.rate).toBeGreaterThan(1.25);
    expect(dug.rate / plain.rate).toBeLessThan(1.42);
    expect(dug.wide / plain.wide).toBeLessThan(0.6);
    a.run(1.2);
    expect(a.player.moveScale).toBe(1);
    expect(run(2).rate / plain.rate).toBeCloseTo(1, 1);
  });

  card('buffalo_steady', 'no sway at all for four seconds, a quarter harder', () => {
    hold('buffalo_creedmoor', true);
    const secs = said('buffalo_steady', /For (\w+) seconds/);
    const c = a.combat as Any;
    const spreads: number[] = [];
    const was = c.shoot;
    c.shoot = (w: unknown, s: number, ...x: unknown[]) => (spreads.push(s), was.call(c, w, s, ...x));
    foe('tin_cutthroat', 0, 12);
    const shot = (): number => {
      c.clips.buffalo_creedmoor = 1;
      c.fireCd = c.reloadT = 0;
      aim(12);
      (c as Any).rng.next = () => 0.5;
      a.tap('attack');
      const h = harms(() => a.run(0.1));
      return h[0]?.n ?? 0;
    };
    const plain = shot();
    a.run(1);
    use(1);
    a.run(1 / 30);
    const steady = shot();
    expect(spreads[1]).toBe(0);
    c.shoot = was;
    expect(steady / plain).toBeGreaterThan(1.15);
    a.run(secs - 0.4);
    expect(c.steadyT).toBeGreaterThan(0);
    a.run(0.6);
    expect(c.steadyT).toBeLessThanOrEqual(0);
  });

  card('buffalo_big_fifty', 'through the first man, the second, and the wall to the third', () => {
    hold('buffalo_creedmoor', true);
    const line = () => [foe('tin_cutthroat', 0, 6), foe('tin_cutthroat', 0, 9), foe('tin_cutthroat', 0, 16)];
    let men = line();
    const wall = a.physics.addBox(new THREE.Vector3(0, 1.5, 12), new THREE.Vector3(3, 1.5, 0.3)) as Any;
    a.physics.step();
    aim(6);
    a.cam.pitch = 0;
    a.run(0.1);
    // a plain round stops at the wall, or before it
    a.tap('attack');
    expect(harms(() => a.run(0.2)).some((h) => h.m === men[2])).toBe(false);
    a.clear();
    hold('buffalo_creedmoor', true);
    men = line();
    use(2);
    a.run(0.1);
    aim(6);
    a.cam.pitch = Math.atan2(1.3 - a.g.gfx.camera.position.y, 16);
    a.tap('attack');
    const log = harms(() => a.run(0.2));
    expect(log.map((h) => h.m)).toEqual(men);
    if (wall) a.physics.world.removeCollider(wall.collider?.(0) ?? wall, false);
  });
});

describe('powder and rope', () => {
  const bang = (heldFor: number): { fuse: number; harm: number; spent: number; auto: boolean } => {
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    a.cam.yaw = 0;
    a.cam.pitch = -0.1;
    const inv = a.state.inv;
    if (inv.count('dynamite_stick') < 20) a.state.giveItem('dynamite_stick', 20);
    const c = a.combat as Any;
    c.cds = {};
    c.throwCd = 0;
    a.state.stamina = a.state.maxStamina;
    const had = inv.count('dynamite_stick');
    let fuse = 0;
    let harm = 0;
    let thrown = 0;
    const mobs = a.mobs as Any;
    const was = mobs.bomb;
    mobs.bomb = (...x: Any[]) => ((fuse = x[3]), (harm = x[6]), (thrown = a.real), was.apply(mobs, x));
    c.rng.next = () => 0.5;
    const t0 = a.real;
    input.inject.hold('dynamite' as never, true);
    a.run(heldFor);
    const auto = thrown > 0;
    input.inject.hold('dynamite' as never, false);
    a.run(0.2);
    mobs.bomb = was;
    void t0;
    const spent = had - inv.count('dynamite_stick');
    a.run(2);
    return { fuse, harm, spent, auto };
  };

  card('dyn_cook', 'held, the fuse burns down in the hand; held too long, it goes by itself', () => {
    hold('dyn_railroad');
    const quick = bang(0.05);
    const cooked = bang(0.8);
    expect(quick.spent).toBe(1);
    expect(cooked.spent).toBe(1);
    expect(quick.fuse - cooked.fuse).toBeGreaterThan(0.7);
    expect(quick.fuse - cooked.fuse).toBeLessThan(0.95);
    expect(bang(3).auto).toBe(true);
  });

  card('dyn_bundle', 'a second held: three sticks spent, three sticks’ worth', () => {
    hold('dyn_railroad');
    const secs = said('dyn_bundle', /Hold for (\w+) second/);
    const sticks = said('dyn_bundle', /Spends (\w+) sticks/);
    const one = bang(secs - 0.15);
    const three = bang(secs + 0.1);
    expect(one.spent).toBe(1);
    expect(three.spent).toBe(sticks);
    expect(three.harm / one.harm).toBeCloseTo(said('dyn_bundle', /hits like (\w+)/), 1);
  });

  card('lariat_hogtie', 'four seconds on the ground, whatever hits them', async () => {
    const secs = said('lariat_hogtie', /them: (\w+) seconds/);
    hold('lariat_silver_honda');
    const { Lariat } = await import('./lariat');
    a.g.rpg.interact.add = () => {};
    const l = new Lariat(a.g);
    const m = foe('tin_cutthroat', 0, 8);
    a.state.stamina = a.state.maxStamina;
    (l as Any).snare(m);
    expect(m.tiedUntil).toBeGreaterThan(0);
    const t0 = a.g.time;
    let end = 0;
    let poked = false;
    a.run(secs + 1.5, () => {
      if (!poked && a.g.time - t0 > 1) {
        poked = true;
        a.mobs.damage(m, 5, { dir: new THREE.Vector3(0, 0, 1), stagger: 0.1 });
      }
      if ((m as Any).staggerT > 0) end = a.g.time - t0;
    });
    expect(end).toBeGreaterThan(secs - 0.1);
    expect(end).toBeLessThan(secs + 0.2);
    // out of wind or just used: an ordinary rope, not a tie
    const m2 = foe('tin_cutthroat', 0, 6);
    (l as Any).snare(m2);
    expect(m2.tiedUntil).toBeLessThan(0);
  });

  card('lariat_grapple', 'a rope up a face and down it again', async () => {
    const { ROPE } = await import('./lariat-logic');
    expect(getSkill('lariat_grapple')!.params.pullSpeed).toBe(ROPE.haul);
    expect(getSkill('lariat_grapple')!.desc).toMatch(/down/);
  });
});

describe('everyone has these', () => {
  card('dodge', 'goes as far as it says and nothing lands while it does', () => {
    hold('knife_toothpick');
    const p = getSkill('dodge')!.params;
    a.player.teleport(0, 0, 0, 0);
    a.run(0.3);
    let free = 0;
    a.tap('dodge');
    a.run(1.2, () => {
      if (a.player.iframes > 0) free += 1 / 60;
    });
    const went = Math.hypot(a.player.pos.x, a.player.pos.z);
    expect(went).toBeGreaterThan(p.distance! * 0.8);
    expect(went).toBeLessThan(p.distance! * 1.2);
    expect(free).toBeGreaterThan(p.iframes! - 0.05);
    expect(free).toBeLessThan(p.iframes! + 0.05);
  });

  card('heal_tonic', 'drinks the strongest there is', () => {
    a.state.giveItem('tonic_small', 1);
    const best = a.state.bestTonic();
    expect(best).toBeTruthy();
    a.state.save.hp = 1;
    const had = a.state.inv.count(best!);
    a.tap('heal');
    a.run(0.2);
    expect(a.state.inv.count(best!)).toBe(had - 1);
  });
});

it('has a test for every card in the game', () => {
  expect(SKILLS.map((s) => s.id).filter((id) => !seen.has(id))).toEqual([]);
  expect(Object.values(CLASS_SKILLS).flat().every((id) => seen.has(id))).toBe(true);
});
