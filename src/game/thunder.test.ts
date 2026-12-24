// Old Thunder's ring of stones and the ride on his skull, with the real
// drifter and the real beast on a level floor: roped, steered, thrown, missed,
// died on, and finished by hand.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { arena, DT, type Arena } from './arena.node';
import { BossStage, introFlag } from './boss-stage';
import { outlivesFire } from './fired-at.node';
import type { Mob } from './mobs/mob';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';
import { ThunderRide, toothShape } from './thunder';
import { DRAW, gunSpot, holds, HUNT, rein, RIDE, risen, sheltered, struck, TEETH, THUNDER_AT, toothAt } from './thunder-logic';

const Y = 250;
const ID = 'boss_old_thunder';

describe('Old Thunder', () => {
  it('is never under for as long as six seconds, however fast they run from him', () => {
    until(() => !m.burrowed, 20);
    let under = 0;
    let most = 0;
    let way = 0;
    step(60, () => {
      under = m.burrowed ? under + DT : 0;
      most = Math.max(most, under);
      const p = a.player.pos;
      // (away from him, round the meadow, faster than he follows)
      way = m.burrowed ? Math.atan2(p.x - TEETH.x, p.z - TEETH.z) + DT * 1.1 : way;
      if (m.burrowed) a.player.teleport(TEETH.x + Math.sin(way) * 16, Y, TEETH.z + Math.cos(way) * 16, 0);
    });
    expect(most).toBeGreaterThan(2);
    expect(most).toBeLessThan(6);
  });

  let a: Arena;
  let ride: ThunderRide;
  let stage: BossStage;
  let m: Mob;
  let safe = true;
  const heard: string[] = [];
  const step = (seconds: number, each?: () => void) =>
    a.run(seconds, () => {
      each?.();
      if (safe && !a.state.dead) a.state.save.hp = a.state.maxHp;
    });
  const until = (ok: () => boolean, most: number, each?: () => void): number => {
    for (let t = 0; t < most; t += DT) {
      if (ok()) return t;
      step(DT, each);
    }
    throw new Error(`not in ${most} s: ${ok} (${ride.state}, ${m.hp / m.maxHp})`);
  };
  const hurt = (to: number) => {
    for (let i = 0; i < 40 && !m.burrowed && m.hp > Math.max(m.least, to * m.maxHp) + 1; i++) a.mobs.damage(m, m.hp - to * m.maxHp, { kind: 'bullet', dir: a.player.pos.clone().set(0, 0, 1), flat: true });
  };
  /** The stones are up and he is worn down as far as shot will take him. */
  const ringed = () => {
    until(() => !m.burrowed && !m.busy, 20);
    hurt(0);
    until(() => stage.playing?.phase === 'intro', 12);
    until(() => ride.state === 'ring', 8);
  };
  /** Three balls down his throat, as soon as his mouth is open. */
  const shoots = () => {
    if (ride.state === 'draw') a.combat.gongs.get(ride.hunt)?.struck();
  };
  /** As far as his taking the gun, and to the gun and past it, till it is theirs. */
  const disarmed = () => {
    until(() => ride.state === 'lost' && !stage.active, 40, () => {
      hurt(0);
      shoots();
    });
  };
  const runs = () => {
    const [p, to] = [a.player.pos, ride.hunt.gunAt];
    const y = a.g.cam.yaw;
    const [dx, dz] = [to.x - p.x, to.z - p.z];
    const n = Math.hypot(dx, dz) || 1;
    input.inject.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n);
  };
  const armed = () => {
    until(() => ride.state !== 'lost', 40, runs);
    input.inject.move(0, 0);
  };
  const bowed = () => {
    disarmed();
    armed();
    until(() => ride.state === 'bow', 30, () => {
      hurt(0);
      shoots();
    });
  };
  const roped = () => {
    bowed();
    const rope = a.g.rpg.interact.get('thunder:rope');
    until(() => rope.enabled(), 3);
    rope.use();
    until(() => ride.state === 'ride', 3);
  };

  beforeEach(async () => {
    bus.clear();
    heard.length = 0;
    bus.on('music:hit', ({ id }) => heard.push(id));
    safe = true;
    a = await arena({ level: 20, floor: Y, at: { x: TEETH.x, z: TEETH.z } });
    a.g.rpg.interact = new Interactions();
    a.g.bossStage = stage = new BossStage(a.game);
    ride = new ThunderRide(a.game);
    // (after the foes, inside the frame, as Game.frame has it: a press is only there between its start and its end)
    const foes = a.mobs.update.bind(a.mobs);
    a.mobs.update = (dt: number) => {
      foes(dt);
      ride.update(dt);
      stage.update(dt);
    };
    a.g.rpg.quests = new QuestLog(a.state);
    a.g.rpg.props = { travelSpot: () => null };
    a.state.setFlag(introFlag(ID), 1);
    a.player.teleport(TEETH.x, Y, TEETH.z - 6, 0);
    m = a.foe(ID, TEETH.x, TEETH.z + 5);
    step(0.2);
  }, 60_000);
  afterEach(() => {
    bus.clear();
    input.inject.move(0, 0);
    a.physics.world.free();
  });

  it('throws the stones up at six tenths, and nobody stands inside one', () => {
    ringed();
    expect(m.hp / m.maxHp).toBeCloseTo(THUNDER_AT.teeth, 1);
    expect(heard).toContain('thunder_turn');
    expect(ride.teeth.filter((t) => t.up && t.solid)).toHaveLength(TEETH.n);
    for (const t of ride.teeth) expect(Math.hypot(t.x - a.player.pos.x, t.z - a.player.pos.z)).toBeGreaterThan(TEETH.thick);
    expect(a.player.pos.y).toBeGreaterThan(Y - 0.1);
  });

  it('a stone is solid as wide as it is drawn: neither the drifter nor the lens is ever inside one', () => {
    ringed();
    step(0.1);
    let worst = 0;
    ride.teeth.forEach((t, i) => {
      const at = toothShape(i).getAttribute('position');
      for (let v = 0; v < at.count; v++) {
        // (chest and lens: under that it is thrown rubble, that boots go over)
        if (at.getY(v) < 1.3 || at.getY(v) > 2.4) continue;
        const p = { x: t.x + at.getX(v), y: t.y + at.getY(v), z: t.z + at.getZ(v) };
        const near = a.physics.world.projectPoint(p, true)!.point;
        worst = Math.max(worst, Math.hypot(near.x - p.x, near.z - p.z));
      }
    });
    expect(worst).toBeLessThan(0.65);
  });

  it('can be roped, ridden into three stones, and shot from the air: with no hand on the reins at all', () => {
    ringed();
    roped();
    let rides = 1;
    until(() => stage.playing?.phase === 'hold', 180, () => {
      const rope = a.g.rpg.interact.get('thunder:rope');
      if (rope.enabled()) {
        rides++;
        rope.use();
      }
    });
    expect(rides).toBeLessThan(4);
    expect(ride.crashes).toBe(3);
    expect(m.hp / m.maxHp).toBeCloseTo(THUNDER_AT.last, 1);
    // nothing runs out while he hangs there
    step(20);
    expect(a.player.pos.y).toBeGreaterThan(Y + 8);
    outlivesFire(m, stage, a.mobs, step);
    expect(heard).toContain('thunder_finish');
    until(() => !stage.active, 5);
    expect(a.player.mode).toBe('move');
    step(1);
    expect(a.player.pos.y).toBeCloseTo(Y, 0);
    step(4);
    expect(ride.state).toBe('none');
  });

  it('he draws twice, a little lower each time, and three balls down his throat stop him with his head hanging', () => {
    ringed();
    for (const at of THUNDER_AT.draws) {
      until(() => ride.state === 'draw', 30, () => hurt(0));
      expect(m.hp / m.maxHp).toBeCloseTo(at, 1);
      until(() => ride.state === 'ring', DRAW.long + 0.5, shoots);
      expect(m.openT).toBeGreaterThan(2);
      expect(a.combat.gongs.size).toBe(0);
    }
  });

  it('nobody is bitten in the first second and a half; whoever stands in the open is drawn in; behind a stone they are not', () => {
    ringed();
    until(() => ride.state === 'draw', 30, () => hurt(0));
    m.put(TEETH.x, Y, TEETH.z, 0);
    const spot = () => ({ x: a.player.pos.x, z: a.player.pos.z });
    a.player.teleport(TEETH.x + 1, Y, TEETH.z + 12, 0);
    let was = spot();
    step(DRAW.warns - 0.5);
    expect(Math.hypot(spot().x - was.x, spot().z - was.z)).toBeLessThan(0.2);
    const hurtAt = until(() => ride.state !== 'draw' || a.state.save.hp < a.state.maxHp, DRAW.long);
    expect(hurtAt).toBeGreaterThan(0.8);
    // the second time, behind one of them
    until(() => ride.state === 'draw', 30, () => hurt(0));
    m.put(TEETH.x, Y, TEETH.z, 0);
    const k = ride.teeth.find((x) => x.up)!;
    const r = Math.hypot(k.x - TEETH.x, k.z - TEETH.z);
    const out = (r + TEETH.thick * k.size + 1.2) / r;
    a.player.teleport(TEETH.x + (k.x - TEETH.x) * out, Y, TEETH.z + (k.z - TEETH.z) * out, 0);
    was = spot();
    until(() => ride.state !== 'draw', DRAW.long + 0.5);
    expect(Math.hypot(spot().x - was.x, spot().z - was.z)).toBeLessThan(1);
  });

  it('he takes the gun: it can always be got back, he throws it on once, and enough stones are left for the ride', () => {
    a.state.giveItem('rev_navy', 1);
    a.state.equip('rev_navy');
    ringed();
    disarmed();
    expect(ride.hunt.disarmed).toBe(true);
    const first = ride.hunt.gunAt.clone();
    expect(Math.hypot(first.x - a.player.pos.x, first.z - a.player.pos.z)).toBeGreaterThan(9);
    armed();
    expect(ride.hunt.gunAt.distanceTo(first)).toBeGreaterThan(5);
    expect(ride.hunt.disarmed).toBe(false);
    expect(a.combat.stance).toBe('gun');
    expect(ride.teeth.filter((k) => k.up).length).toBeGreaterThanOrEqual(THUNDER_AT.crash.length);
    // (up in front of them, not under them)
    expect(m.wpos.distanceTo(a.player.pos)).toBeGreaterThan(9);
  });

  it('somebody who never goes for it has it turned up at their feet, and the fight goes on', () => {
    ringed();
    disarmed();
    until(() => ride.state !== 'lost', HUNT.most * 2 + 8, () => {
      const p = a.player.pos;
      if (Math.hypot(ride.hunt.gunAt.x - p.x, ride.hunt.gunAt.z - p.z) < 5) runs();
      else input.inject.move(0, 0);
    });
    input.inject.move(0, 0);
    expect(ride.hunt.disarmed).toBe(false);
  });

  it('a stand in the open costs less than half of them a pass, and there is more than a second to see each one', () => {
    ringed();
    disarmed();
    safe = false;
    a.state.save.hp = a.state.maxHp;
    a.player.teleport(TEETH.x, Y, TEETH.z, 0);
    const t = until(() => a.state.save.hp < a.state.maxHp, 12);
    expect(t).toBeGreaterThan(1);
    expect(a.state.save.hp).toBeGreaterThan(a.state.maxHp * 0.5);
  });

  it('dead with no gun: it is in their hand again when they are up, and he starts over', () => {
    ringed();
    disarmed();
    safe = false;
    a.state.save.hp = 1;
    a.state.damage(1e6, ID);
    a.player.mode = 'dead';
    step(0.2);
    expect(ride.hunt.disarmed).toBe(false);
    expect(m.held).toBe(false);
    until(() => ride.state === 'none', 14);
  });

  it('a save loaded with no gun, or in the draught: nothing is left of it', () => {
    ringed();
    disarmed();
    a.mobs.despawn(m);
    step(0.3);
    expect(ride.hunt.disarmed).toBe(false);
    expect(a.combat.gongs.size).toBe(0);
    until(() => ride.state === 'none', 8);
  });

  it('missed, his head comes down again within a few seconds of fighting', () => {
    ringed();
    bowed();
    until(() => ride.state === 'ring', RIDE.bow + 1);
    expect(m.held).toBe(false);
    until(() => ride.state === 'bow', 30);
  });

  it('killed in the middle of the ride: the drifter is let go, the stones go down, and he can be fought again', () => {
    ringed();
    roped();
    step(0.6);
    safe = false;
    a.state.save.hp = 1;
    a.state.damage(1e6, ID);
    a.player.mode = 'dead';
    step(0.2);
    expect(ride.state).toBe('ring');
    expect(m.held).toBe(false);
    until(() => ride.state === 'none', 12);
    expect(ride.teeth).toHaveLength(0);
    a.state.revive(1);
    a.player.mode = 'move';
    safe = true;
    a.player.teleport(TEETH.x, Y, TEETH.z - 6, 0);
    m.setAggro(true);
    until(() => ride.state === 'ring', 30, () => hurt(0));
  });

  it('bucked off, from as high as his head is, the drifter lands whole', () => {
    ringed();
    roped();
    step(1);
    const fell: number[] = [];
    bus.on('player:land', () => fell.push(a.player.iframes));
    expect(a.player.pos.y).toBeGreaterThan(Y + 5);
    (ride as unknown as { thrown(m: Mob, hard: boolean): void }).thrown(m, true);
    until(() => a.player.mode === 'move' && a.player.grounded, 6);
    expect(fell.length).toBeGreaterThan(0);
    for (const left of fell) expect(left).toBeGreaterThan(0);
  });

  it('a rider who only holds the stick over still comes to every stone he needs', () => {
    for (const x of [-1, 1]) {
      let [px, pz, yaw, t] = [TEETH.x, TEETH.z, 0, 0];
      const teeth = Array.from({ length: TEETH.n }, (_, i) => ({ ...toothAt(i), up: true }));
      for (let n = 0; n < 3; n++) {
        for (t = 0; t < RIDE.long; t += DT) {
          yaw = rein({ x: px, z: pz, yaw, stick: x * holds(t), dt: DT, teeth: teeth.filter((k) => k.up) });
          px += Math.sin(yaw) * RIDE.speed * DT;
          pz += Math.cos(yaw) * RIDE.speed * DT;
          const i = struck(px, pz, teeth);
          if (i >= 0) {
            teeth[i]!.up = false;
            break;
          }
        }
        expect(t).toBeLessThan(RIDE.long - 1);
      }
    }
  });

  it('he is gone in the middle of it (a save loaded, a camp put away): nothing is left holding the drifter', () => {
    ringed();
    roped();
    a.mobs.despawn(m);
    step(0.3);
    expect(a.player.mode).toBe('move');
    step(1.5);
    expect(a.player.pos.y).toBeCloseTo(Y, 0);
    // he is back before the stones are down: they go all the same, and he throws up a ring of his own
    m = a.foe('boss_old_thunder', TEETH.x, TEETH.z + 8);
    m.setAggro(true);
    until(() => ride.state === 'none', 8);
    until(() => ride.state === 'ring', 30, () => hurt(0));
  });
});

describe('the numbers of it', () => {
  it('each stone is ground, as the slopes are: whole, upright, and its walls lie as broken rock', () => {
    for (let i = 0; i < TEETH.n; i++) {
      const g = toothShape(i);
      const { position, att, sn } = g.attributes;
      expect([att!.count, sn!.count]).toEqual([position!.count, position!.count]);
      expect(Array.from(position!.array).every(Number.isFinite)).toBe(true);
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(max.y).toBeGreaterThan(3.5);
      expect(max.y).toBeLessThan(TEETH.tall * 1.3);
      // (its foot is well under the grass, and it takes no more room than its place in the ring)
      expect(min.y).toBeLessThan(-0.5);
      expect(Math.max(max.x, -min.x, max.z, -min.z)).toBeLessThan(5.2);
      let walls = 0;
      for (let v = 0; v < sn!.count; v++) if (sn!.getY(v) > 0.3 && sn!.getY(v) < 0.6) walls++;
      expect(walls / sn!.count).toBeGreaterThan(0.6);
    }
  });

  it('the teeth stand apart, round a ring with room in it', () => {
    const T = Array.from({ length: TEETH.n }, (_, i) => toothAt(i));
    for (const [i, t] of T.entries()) {
      const n = T[(i + 1) % T.length]!;
      expect(Math.hypot(t.x - n.x, t.z - n.z)).toBeGreaterThan(7);
      expect(risen(i, 9)).toBe(1);
      expect(risen(i, 0)).toBeCloseTo(0);
    }
  });
  it('the gun comes down in the open, across from them, wherever they are', () => {
    const teeth = Array.from({ length: TEETH.n }, (_, i) => ({ ...toothAt(i), up: true }));
    for (let i = 0; i < 24; i++) for (const n of [0, 1]) {
      const a = (i / 24) * Math.PI * 2;
      const [x, z] = [TEETH.x + Math.sin(a) * 8, TEETH.z + Math.cos(a) * 8];
      const at = gunSpot(x, z, teeth, n);
      expect(Math.hypot(at.x - x, at.z - z)).toBeGreaterThan(9);
      for (const k of teeth) expect(Math.hypot(at.x - k.x, at.z - k.z)).toBeGreaterThan(TEETH.thick * k.size + 0.8);
    }
  });
  it('a stone shelters whoever is behind it, and nobody beside it', () => {
    const teeth = [{ x: 0, z: 0, size: 1, up: true }];
    expect(sheltered({ x: 0, z: 3 }, { x: 0, z: -12 }, teeth)).toBe(true);
    expect(sheltered({ x: 4, z: 3 }, { x: 4, z: -12 }, teeth)).toBe(false);
    expect(sheltered({ x: 0, z: 3 }, { x: 0, z: 12 }, teeth)).toBe(false);
    expect(sheltered({ x: 0, z: 3 }, { x: 0, z: -12 }, [{ ...teeth[0]!, up: false }])).toBe(false);
  });
  it('the reins turn him the way the stick is pushed, and past the edge he comes round by himself', () => {
    const at = { x: TEETH.x, z: TEETH.z, yaw: 0, dt: 0.1, teeth: [] };
    expect(rein({ ...at, stick: 1 })).toBeLessThan(0);
    expect(rein({ ...at, stick: -1 })).toBeGreaterThan(0);
    const out = rein({ ...at, z: TEETH.z + RIDE.edge + 1, yaw: 0.1, stick: 0 });
    expect(Math.abs(out)).toBeGreaterThan(0.1);
  });
});
