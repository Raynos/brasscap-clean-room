// Lariat Lou's ring of fire and the two ropes: with the real drifter, the real
// rider and his horse on a level floor.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { arena, DT, type Arena } from './arena.node';
import { BossStage } from './boss-stage';
import { burnt, CLOSES, inRing, LOU, LOU_AT, MORE, PASS, PULL, RING, stood, width } from './lou-logic';
import { LouRing } from './lou-ring';
import type { Mob } from './mobs/mob';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';

const ID = 'elite_lariat_lou';
const FWD = new THREE.Vector3(0, 0, 1);

describe("Lariat Lou's ring", () => {
  let a: Arena;
  let ring: LouRing;
  let stage: BossStage;
  let m: Mob;
  let safe = true;
  let blows = 0;
  const step = (seconds: number, each?: () => void) =>
    a.run(seconds, () => {
      each?.();
      if (a.state.save.hp < a.state.maxHp) blows++;
      if (safe && !a.state.dead) a.state.save.hp = a.state.maxHp;
    });
  const until = (ok: () => boolean, most: number, each?: () => void): number => {
    for (let t = 0; t < most; t += DT) {
      if (ok()) return t;
      step(DT, each);
    }
    throw new Error(`not in ${most} s: ${ok} ${JSON.stringify({ ring: ring.state, t: ring.t, hp: m.hp / m.maxHp, least: m.least / m.maxHp, afoot: m.afoot, stage: stage.playing, dead: m.dead, step: ring.step, doing: ring.doing, at: a.player.pos.toArray(), mode: a.player.mode })}`);
  };
  const hurt = () => {
    for (let i = 0; i < 40 && m.hp > m.least + 1; i++) a.mobs.damage(m, m.hp, { kind: 'bullet', dir: FWD, flat: true });
  };

  beforeEach(async () => {
    bus.clear();
    safe = true;
    blows = 0;
    a = await arena({ level: 13 });
    a.g.rpg.interact = new Interactions();
    a.g.rpg.quests = new QuestLog(a.state);
    a.g.rpg.props = { travelSpot: () => null };
    a.g.bossStage = stage = new BossStage(a.game);
    ring = new LouRing(a.game);
    const foes = a.mobs.update.bind(a.mobs);
    a.mobs.update = (dt: number) => {
      foes(dt);
      ring.update(dt);
      stage.update(dt);
    };
    m = a.foe(ID, 0, 12);
    step(0.2);
  }, 60_000);
  afterEach(() => {
    bus.clear();
    input.inject.move(0, 0);
    a.physics.world.free();
  });

  it('is ridden shut in a few seconds, can be shot at meanwhile, and ends rope against rope, by hand', () => {
    until(() => ring.state === 'rides', 25, hurt);
    expect(m.held).toBe(true);
    expect(m.invulnerable).toBe(false);
    expect(until(() => ring.state === 'ring', 9)).toBeLessThan(6);
    expect(m.held).toBe(false);
    until(() => ring.state === 'pull', 70, hurt);
    until(() => ring.step === LOU.spent, 60, hurt);
    until(() => stage.playing?.phase === 'hold', 25, hurt);
    step(15);
    expect(stage.playing?.phase).toBe('hold');
    // (a ball that was in the air when it began)
    hurt();
    for (let i = 0; i < 5; i++) a.mobs.damage(m, m.maxHp, { kind: 'bullet', dir: FWD, flat: true });
    step(0.5);
    expect(m.dead).toBe(false);
    expect(stage.playing?.phase).toBe('hold');
    // his rope is shot through: out of the saddle, over the fire, and down at their boots, alive till it has burnt down
    input.inject.tap('attack');
    until(() => m.afoot, 1);
    until(() => stage.playing!.t > 1.8, 3);
    expect(Math.hypot(m.wpos.x - a.player.pos.x, m.wpos.z - a.player.pos.z)).toBeLessThan(2.3);
    expect(m.dead).toBe(false);
    until(() => m.dead, 3);
    until(() => !stage.active, 4);
    expect(a.player.mode).toBe('move');
    step(4);
    expect(ring.state).toBe('none');
  });

  it('a blow that would kill ten of him does not: the fire has shut on them, and closed in, before he can be brought any lower', () => {
    const ten = (): void => void a.mobs.damage(m, m.maxHp * 10, { kind: 'bullet', dir: new THREE.Vector3(0, 0, 1), flat: true });
    let least = Infinity;
    until(() => ring.state === 'ring', 35, ten);
    expect(m.hp).toBeGreaterThan(m.maxHp * 0.5);
    until(() => ((least = Math.min(least, ring.now)), ring.state === 'pass'), 6, ten);
    expect(least).toBeLessThanOrEqual(RING.least + 0.05);
    expect(m.hp).toBeGreaterThan(m.maxHp * 0.5);
  });

  it('is between him and them: a man of his who was in there with them is put out of it, and stays out', () => {
    const man = a.foe('tin_shotgunner', 2, 3);
    until(() => ring.state === 'ring', 60, hurt);
    for (let i = 0; i < 20; i++) {
      step(0.25);
      if (ring.state === 'none' || man.dead) break;
      expect(Math.hypot(man.wpos.x - ring.c.x, man.wpos.z - ring.c.z)).toBeGreaterThan(ring.now + 1);
    }
  });

  it('his last fall can be skipped, and he is as dead, at their boots, with the fire out', () => {
    until(() => stage.playing?.phase === 'hold', 200, hurt);
    step(1);
    // (whoever hammers the button from the fight on does not skip it)
    for (let i = 0; i < 8; i++) {
      input.inject.tap('attack');
      step(0.2);
    }
    expect(stage.playing?.t).toBeLessThan(1.7);
    expect(m.dead).toBe(false);
    step(0.7);
    expect(m.dead).toBe(false);
    input.inject.tap('attack');
    until(() => m.dead, 0.2);
    expect(Math.hypot(m.wpos.x - a.player.pos.x, m.wpos.z - a.player.pos.z)).toBeLessThan(2.3);
    until(() => !stage.active, 1.5);
    expect(ring.state).toBe('none');
    expect(a.player.mode).toBe('move');
  });

  it('the fire hurts whoever runs into it, and throws him back', () => {
    until(() => ring.state === 'ring', 35, hurt);
    step(1);
    blows = 0;
    const r = width(ring.t);
    a.player.teleport(ring.c.x, 0, ring.c.z + r, 0);
    // (it says of itself that it is a fire, and an old one: a judge counted one burn as a blow of his with no warning)
    const how: (number | undefined)[] = [];
    const was = a.mobs.hurtPlayer;
    a.mobs.hurtPlayer = (by, k, o) => (how.push(o?.stood), was.call(a.mobs, by, k, o));
    step(1.5);
    a.mobs.hurtPlayer = was;
    expect(blows).toBeGreaterThan(0);
    for (const x of how) expect(x).toBeGreaterThan(1);
    expect(Math.abs(Math.hypot(a.player.pos.x - ring.c.x, a.player.pos.z - ring.c.z) - width(ring.t))).toBeGreaterThan(0.6);
  });

  it('whoever runs at the shut ring for all they are worth stays in it, and is not burnt at every step', () => {
    until(() => ring.state === 'ring', 35, hurt);
    a.player.teleport(ring.c.x, 0, ring.c.z, 0);
    step(0.3);
    let out = 0;
    let burns = 0;
    let hp = a.state.save.hp;
    a.run(6, () => {
      const [dx, dz] = [a.player.pos.x - ring.c.x, a.player.pos.z - ring.c.z];
      const d = Math.hypot(dx, dz) || 1;
      const y = (a.cam as unknown as { yaw: number }).yaw;
      const [wx, wz] = d > 0.2 ? [dx / d, dz / d] : [0, 1];
      input.inject.move(-(wx * Math.cos(y) - wz * Math.sin(y)), wx * Math.sin(y) + wz * Math.cos(y));
      if (a.state.save.hp < hp) burns++;
      hp = a.state.save.hp = a.state.maxHp;
      out = d > width(ring.t) + 1 ? out + DT : 0;
      expect(out).toBeLessThan(0.3);
    });
    input.inject.move(0, 0);
    expect(burns).toBeGreaterThan(0);
    expect(burns).toBeLessThan(11);
  });

  it('he may not ride off from it either: strayed, or not hit for long, he comes in over the fire again', () => {
    until(() => ring.state === 'ring', 35, hurt);
    a.player.teleport(ring.c.x, 0, ring.c.z, 0);
    m.put(ring.c.x + 30, 0, ring.c.z, 0);
    const out = (): number => Math.hypot(m.pos.x - ring.c.x, m.pos.z - ring.c.z);
    // (whatever he has a mind to, he is out there)
    until(() => out() < width(ring.t) && !m.held, 9, () => { if (!m.held) m.put(ring.c.x + 30, 0, ring.c.z, 0); });
    expect(ring.state).toBe('ring');
    expect(m.invulnerable).toBe(false);
    // and killed in the middle of it, nobody holds him
    m.put(ring.c.x + 30, 0, ring.c.z, 0);
    until(() => m.held, 9, () => { if (!m.held) m.put(ring.c.x + 30, 0, ring.c.z, 0); });
    safe = false;
    a.state.save.hp = 0;
    step(6);
    expect(m.held).toBe(false);
  });

  /** On the rope, the next time he throws it. */
  const roped = (): void => void until(() => ring.doing === 'held', 8);

  it('over the fire he goes, and pulls them to it: three times, each with the fire nearer, and then he is out of rope', () => {
    until(() => ring.state === 'pull', 70, hurt);
    const wide: number[] = [];
    for (let i = 0; i < PULL.n + MORE.pull; i++) {
      until(() => ring.doing === 'held', 9);
      expect(ring.pulls).toBe(i);
      const out = (): number => Math.hypot(a.player.pos.x - ring.c.x, a.player.pos.z - ring.c.z);
      const was = Math.hypot(a.player.pos.x - m.pos.x, a.player.pos.z - m.pos.z);
      step(0.7);
      expect(Math.hypot(a.player.pos.x - m.pos.x, a.player.pos.z - m.pos.z)).toBeLessThan(was - 0.8);
      // (whoever does nothing at all is burnt once and let go)
      until(() => ring.pulls > i || ring.state !== 'pull', PULL.most + 1);
      wide.push(out());
    }
    expect(wide.at(-1)!).toBeLessThan(wide[0]!);
    expect(ring.step).toBe(LOU.again);
    until(() => ring.state === 'ring', 30);
    expect(ring.step).toBe(LOU.spent);
    expect(m.held).toBe(false);
  });

  it('he comes through where the fire has sunk, a second after it has, and a step to the side is enough', () => {
    until(() => ring.state === 'pass', 50, hurt);
    blows = 0;
    let gap = 0;
    let least = 9;
    until(() => ring.state !== 'pass', 45, () => {
      if (ring.doing === 'gap') gap += DT;
      else if (gap) { least = Math.min(least, gap); gap = 0; }
      if (ring.doing !== 'gap') return;
      // (off the line of him, by two metres)
      const L = (ring as unknown as { lane: { x: number; z: number; dx: number; dz: number } }).lane;
      if (gap > 0.6) a.player.teleport(ring.c.x + L.dz * 2.4, 0, ring.c.z - L.dx * 2.4, 0);
      else a.player.teleport(ring.c.x, 0, ring.c.z, 0);
    });
    expect(blows).toBe(0);
    expect(least).toBeGreaterThan(0.9);
    expect(ring.step).toBe(LOU.shut);
  });

  it('whoever stands still for him is ridden down, once each time', () => {
    until(() => ring.state === 'pass', 50, hurt);
    let n = 0;
    a.mobs.hurtPlayer = () => { n++; return false; };
    until(() => ring.state !== 'pass', 45, () => a.player.teleport(ring.c.x, 0, ring.c.z, 0));
    expect(n).toBe(PASS.n[0] + MORE.pass);
  });

  it('two rolls slip his rope, and so does a good shot', () => {
    until(() => ring.state === 'pull', 70, hurt);
    roped();
    let was = '';
    const rolls: number[] = [];
    until(() => ring.pulls === 1, 4, () => {
      a.player.mode = Math.floor(rolls.length / 20) % 2 ? 'roll' : 'move';
      rolls.push(0);
      if (a.player.mode === 'roll') was = 'roll';
    });
    expect(was).toBe('roll');
    a.player.mode = 'move';
    roped();
    step(0.2);
    a.mobs.damage(m, m.maxHp * 0.05, { kind: 'bullet', dir: FWD, flat: true });
    step(0.1);
    expect(ring.pulls).toBe(2);
    expect(m.dead).toBe(false);
  });

  it('a death on the rope, and a save loaded in it: nobody is held, nothing burns, everybody is to be seen', () => {
    until(() => ring.state === 'pull', 70, hurt);
    roped();
    a.mobs.despawn(m);
    step(6);
    expect(ring.state).toBe('none');
    m = a.foe(ID, a.player.pos.x, a.player.pos.z + 12);
    step(0.1);
    until(() => ring.state === 'pull', 70, hurt);
    roped();
    safe = false;
    a.state.save.hp = 1;
    a.state.damage(1e6, ID);
    a.player.mode = 'dead';
    step(8);
    expect(ring.state).toBe('none');
    expect(m.held).toBe(false);
    for (const o of a.mobs.list) expect(o.body.root.visible).toBe(true);
  }, 20_000);

  it('where there is no ground for a ring he fights on without one', () => {
    (ring as unknown as { level(): boolean }).level = () => false;
    until(() => m.hp < m.maxHp * (LOU_AT.ring - 0.05), 30, hurt);
    expect(ring.state).toBe('none');
  });

  it('a death puts the fire out, and nobody holds him', () => {
    until(() => ring.state === 'rides', 25, hurt);
    step(1);
    safe = false;
    a.state.save.hp = 1;
    a.state.damage(1e6, ID);
    a.player.mode = 'dead';
    step(8);
    expect(ring.state).toBe('none');
    expect(m.held).toBe(false);
  });

  it('a save loaded in the middle, in the shot, the ride and the ring: the fire goes out, and he can do it again', () => {
    for (const at of ['turn', 'rides', 'ring', 'pass', 'over', 'pull'] as const) {
      until(() => ring.state === at, 70, hurt);
      a.mobs.despawn(m);
      step(0.3);
      expect(stage.active).toBe(false);
      expect(a.player.mode).toBe('move');
      m = a.foe(ID, a.player.pos.x, a.player.pos.z + 12);
      step(8);
      expect(ring.state, at).toBe('none');
      expect(m.held).toBe(false);
    }
    until(() => ring.state === 'rides', 35, hurt);
  }, 20_000);
});

describe('the numbers of it', () => {
  it('burns behind the log, all the way round, and inward with room left', () => {
    expect(burnt(0)).toBe(0);
    expect(burnt(CLOSES + 1)).toBeCloseTo(Math.PI * 2);
    expect(CLOSES).toBeLessThan(6);
    expect(width(1e4)).toBe(RING.least);
    expect(LOU_AT.last).toBeLessThan(LOU_AT.ring);
  });
  it('is only hot where it has burnt', () => {
    expect(inRing(0, RING.r, RING.r, 1, 0, 1)).toBe(true);
    expect(inRing(0, -RING.r, RING.r, 1, 0, 1)).toBe(false);
    expect(inRing(0, RING.r - 3, RING.r, 1, 0, 1)).toBe(false);
  });
  it('says how long it has burnt at a place, which is all the warning a fire gives', () => {
    expect(stood(0, RING.r, 0, 0, 1)).toBe(0);
    expect(stood(0, RING.r, burnt(2), 0, 1)).toBeCloseTo(2 - (RING.behind * RING.r) / RING.pace);
    expect(stood(RING.r, 0, burnt(2), 0, -1)).toBe(0);
  });
});
