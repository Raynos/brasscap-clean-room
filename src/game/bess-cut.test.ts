// Bess tears the train in two, for real: the real train on the real line, the
// real drifter and Bess, the shots she does it in and the last blow. Won back
// by the rope and by a leap, left by a fall and by a death, saved and loaded in
// the middle; and nobody goes through a floor.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { arena, DT, type Arena } from './arena.node';
import { BESS_AT, CUT, DROPS, draw, FIRE, fireAt, gapAt, overDrop, PLACE, SIDE } from './bess-logic';
import { BessCut } from './bess-cut';
import { BossStage } from './boss-stage';
import { outlivesFire } from './fired-at.node';
import type { Mob } from './mobs/mob';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';
import { newGame, PlayerState } from './rules/player-state';
import type { Train } from './train';
import { CAR, TrainFight } from './trainfight';

vi.mock('../world/props/rolling-view', () => ({ RollingView: class { update() {} } }));

const files = vi.hoisted(() => ({ late: false }));
vi.mock('../chars/folk/leaders', async (own) => ({ ...(await own<typeof import('../chars/folk/leaders')>()), awaited: ({ id }: { id: string }) => files.late && id === 'boss_bess' }));

const FWD = new THREE.Vector3(0, 0, 1);

interface Ride {
  a: Arena;
  tr: Train;
  fight: TrainFight;
  stage: BossStage;
  run(seconds: number, each?: () => void): void;
  /** Until `ok`, or it fails after `most` seconds. Seconds it took. */
  until(ok: () => boolean, most: number, each?: () => void): number;
  bess(): Mob;
  stand(car: number, z: number): void;
  hurtTo(frac: number): void;
  heard: string[];
  safe: boolean;
}

async function ride(from?: unknown, more = false, car: number = CAR.tender): Promise<Ride> {
  bus.clear();
  const a = await arena({ level: 11 });
  const { Train } = await import('./train');
  const save = (from as ReturnType<typeof newGame>) ?? newGame();
  if (!from) save.quests.mq08 = { state: 'active', objective: 3, count: 0 };
  const g = a.g;
  g.state = new PlayerState(JSON.parse(JSON.stringify(save)));
  g.state.save.level = 11;
  g.state.revive(1);
  g.rpg.quests = new QuestLog(g.state);
  g.rpg.interact = new Interactions();
  g.rpg.props = { travelSpot: () => null };
  g.world = { rail: { spans: [], portals: [], kindAt: () => 'open' } };
  const heard: string[] = [];
  bus.on('script', ({ key }) => heard.push(key));
  bus.on('music:hit', ({ id, on }) => heard.push(`${id}${on === false ? ' off' : ''}`));
  const tr: Train = (g.train = new Train(a.game));
  tr.quiet = true;
  const stage: BossStage = (g.bossStage = new BossStage(a.game));
  const fight: TrainFight = (g.trainFight = new TrainFight(a.game));
  fight.cut = new BessCut(a.game, fight.deckOf, () => fight.aboard, more);
  const pl = a.player;
  const step = () => {
    a.real += DT;
    input.beginFrame(DT);
    if (R.safe && !g.state.dead) g.state.save.hp = g.state.maxHp;
    g.time += DT;
    tr.pre(DT);
    fight.pre(DT);
    g.cam.look(DT);
    pl.update(DT, g.cam.yaw);
    a.combat.update(DT);
    a.mobs.update(DT);
    tr.update(DT);
    fight.update(DT);
    stage.update(DT);
    a.physics.step();
    g.cam.update(DT, pl);
    g.gfx.camera.updateMatrixWorld();
    g.gfx.scene.updateMatrixWorld();
    input.endFrame();
  };
  const R: Ride = {
    a, tr, fight, stage, heard, safe: true,
    run(seconds, each) {
      for (let t = 0; t < seconds; t += DT) {
        each?.();
        step();
      }
    },
    until(ok, most, each) {
      for (let t = 0; t < most; t += DT) {
        if (ok()) return t;
        each?.();
        step();
      }
      const b = R.bess();
      const now = {
        cut: fight.cut!.state, t: fight.cut!.t, gap: fight.cut!.gap, stage: stage.playing, on: tr.riding ? tr.vehicles.indexOf(tr.riding) : null, aboard: fight.aboard, mode: pl.mode, down: pl.grounded, dead: g.state.dead, speed: tr.speed,
        bess: b && { hp: b.hp / b.maxHp, aggro: b.aggro, busy: b.busy, shut: b.invulnerable, mem: b.mem, least: b.least },
      };
      throw new Error(`not in ${most} s: ${ok}: ${JSON.stringify(now)}`);
    },
    bess: () => a.mobs.list.find((m) => m.def.id === 'boss_bess')!,
    stand(car, z) {
      const v = tr.vehicles[car]!;
      const p = tr.toWorld(v, new THREE.Vector3(0, v.model.decks[0]!.y + 0.04, z), new THREE.Vector3());
      pl.teleport(p.x, p.y, p.z, v.yaw, false);
      g.cam.yaw = v.yaw;
      tr.riding = v;
    },
    hurtTo(frac) {
      const b = R.bess();
      for (let i = 0; i < 30 && b.hp > Math.max(b.least, frac * b.maxHp) + 1; i++) a.mobs.damage(b, b.hp - frac * b.maxHp, { kind: 'bullet', dir: FWD, flat: true });
    },
  };
  a.physics.step();
  R.run(0.05);
  R.stand(car, -2);
  R.run(0.7);
  // (her alone: the others have their own tests)
  for (const m of [...a.mobs.list]) if (m.def.id !== 'boss_bess') a.mobs.despawn(m);
  R.stand(car, -2);
  R.bess().setAggro(true);
  R.run(0.5);
  return R;
}

/** To where she has just torn it and the drifter has his feet back. */
function torn(r: Ride): void {
  r.hurtTo(0.58);
  r.until(() => r.bess().mem.phase === 2 && r.bess().frame !== null && r.bess().mem.perch === 1, 4);
  r.run(2);
  r.hurtTo(0);
  r.until(() => r.fight.cut!.state === 'turn', 4);
  r.until(() => r.fight.cut!.state === 'apart', 6);
}

const feet = (r: Ride, car: number) => r.tr.toLocal(r.tr.vehicles[car]!, r.a.player.pos, new THREE.Vector3());

describe('Bess tears the train in two', () => {
  let r: Ride;
  beforeEach(async () => {
    r = await ride();
  }, 60_000);
  afterEach(() => {
    bus.clear();
    input.inject.move(0, 0);
    r.a.physics.world.free();
  });

  it('goes no lower on the boxcar than the tear, plays it once, and leaves him on the wrong half with a floor under him', () => {
    torn(r);
    const b = r.bess();
    expect(b.hp / b.maxHp).toBeCloseTo(BESS_AT.waits, 1);
    expect(r.heard).toContain('bess_turn');
    expect(r.fight.cut!.gap).toBeCloseTo(CUT.least, 0);
    expect(r.tr.toLocal(r.tr.vehicles[CAR.tender]!, b.wpos, new THREE.Vector3()).y).toBeCloseTo(2.75, 0);
    // thirty seconds of it, standing still: the gap opens and shuts, the cars behind go, and he is still on the roof
    let [least, most] = [99, 0];
    const top = r.tr.vehicles[CAR.boxcar1]!.model.decks[0]!.y;
    r.run(30, () => {
      least = Math.min(least, r.fight.cut!.gap);
      most = Math.max(most, r.fight.cut!.gap);
      expect(feet(r, CAR.boxcar1).y).toBeGreaterThan(top - 0.4);
    });
    expect(least).toBeLessThan(CUT.leap);
    expect(most).toBeGreaterThan(11);
    expect(r.tr.riding).toBe(r.tr.vehicles[CAR.boxcar1]);
    for (const d of DROPS) for (const i of d.cars) expect(r.tr.vehicles[i]!.lag).toBeGreaterThan(60);
    // she cannot be shot dead from over there
    r.hurtTo(0);
    expect(b.dead).toBe(false);
    expect(b.hp / b.maxHp).toBeCloseTo(BESS_AT.apart, 1);
  });

  it('can be hurt from the boxcar roof as soon as he has fought his way to it', async () => {
    const save = newGame();
    save.quests.mq08 = { state: 'active', objective: 2, count: 0 };
    r = await ride(save, false, CAR.flatcar1);
    const b = r.bess();
    const shot = () => {
      const was = b.hp;
      r.a.mobs.damage(b, 100, { kind: 'bullet', dir: FWD, flat: true });
      return was - b.hp;
    };
    // (from further back her men are the job)
    expect(shot()).toBe(0);
    r.stand(CAR.boxcar1, -4);
    r.run(0.5);
    expect(shot()).toBeGreaterThan(50);
  });

  it('waits for the next trestle, hurrying to it, is not shot dead on the way, and the pin goes over the drop', () => {
    const s0 = (r.tr.s + 260) % r.tr.path.length;
    r.a.g.world.rail.spans = [{ kind: 'trestle', s0, s1: s0 + 60 }];
    r.hurtTo(0.58);
    r.until(() => r.bess().mem.phase === 2 && r.bess().mem.perch === 1, 4);
    r.run(2);
    r.hurtTo(0);
    const took = r.until(() => r.fight.cut!.state === 'turn', 30, () => r.hurtTo(0));
    expect(took).toBeGreaterThan(3);
    expect(r.bess().hp / r.bess().maxHp).toBeCloseTo(BESS_AT.waits, 1);
    r.run(PLACE.breaks);
    const hitch = r.tr.s - PLACE.hitch;
    expect(hitch).toBeGreaterThan(s0 - 4);
    expect(hitch).toBeLessThan(s0 + 14);
  });

  it('her own men go with the half she lets go: nobody stands in the gap or beside her', () => {
    const roof = (r.fight.cut as unknown as { frame(car: number): NonNullable<Mob['frame']> }).frame(CAR.boxcar1);
    const man = r.a.mobs.spawn('tin_lookout', 0, roof.y, 2, 0, { frame: roof, camp: 'train' })!;
    torn(r);
    expect(man.frame).not.toBe(roof);
    r.run(1);
    expect(r.tr.toLocal(r.tr.vehicles[CAR.flatcar1]!, man.wpos, new THREE.Vector3()).length()).toBeLessThan(8);
  });

  it('is won back by the rope, and the last blow is his own: no press, no end to it; one press, and she is down', () => {
    torn(r);
    const rope = r.a.g.rpg.interact.get('bess:rope');
    r.until(() => rope.enabled(), 5);
    rope.use();
    r.until(() => r.fight.cut!.state === 'won', 3);
    r.run(0.4);
    expect(r.tr.riding).toBe(r.tr.vehicles[CAR.tender]);
    expect(feet(r, CAR.tender).y).toBeCloseTo(2.77, 1);
    r.run(9);
    expect(r.tr.vehicles[CAR.boxcar1]!.lag).toBeGreaterThan(60);
    expect(r.fight.cut!.done).toBe(true);
    r.hurtTo(0);
    r.until(() => r.stage.playing?.phase === 'hold', 4);
    r.run(25);
    outlivesFire(r.bess(), r.stage, r.a.mobs, r.run);
    r.until(() => r.heard.includes('train:bess_down'), 5);
    expect(r.heard).toContain('bess_finish');
    r.until(() => !r.stage.active, 6);
    expect(r.a.player.mode).toBe('move');
    r.run(0.5);
    expect(r.tr.riding).toBe(r.tr.vehicles[CAR.loco]);
    // and the train is whole again behind him
    r.until(() => r.fight.cut!.state === 'whole', 25);
    expect(r.tr.vehicles.every((v) => v.lag === 0)).toBe(true);
    expect(r.tr.riding).toBe(r.tr.vehicles[CAR.loco]);
  });

  it('is won back at a run when the gap is small', () => {
    torn(r);
    r.stand(CAR.boxcar1, 1);
    r.until(() => r.fight.cut!.gap < 4.6 && r.fight.cut!.t > 7, 12);
    r.a.g.cam.yaw = r.tr.vehicles[CAR.boxcar1]!.yaw;
    input.inject.move(0, 1);
    r.until(() => r.fight.cut!.state === 'won', 3);
    input.inject.move(0, 0);
    r.run(0.5);
    expect(r.tr.riding).toBe(r.tr.vehicles[CAR.tender]);
  });

  it('a wide gap is not taken in stride', () => {
    torn(r);
    r.until(() => r.fight.cut!.gap > 9, 6);
    r.stand(CAR.boxcar1, 3);
    r.a.g.cam.yaw = r.tr.vehicles[CAR.boxcar1]!.yaw;
    input.inject.move(0, 1);
    r.run(1.2);
    expect(r.fight.cut!.state).toBe('apart');
    expect(r.tr.riding).toBe(r.tr.vehicles[CAR.boxcar1]);
  });

  it('thrown off, he can go after her: she slows for it, and jumping aboard the tender wins it', () => {
    torn(r);
    const p = r.tr.toWorld(r.tr.vehicles[CAR.tender]!, new THREE.Vector3(7, 0, 0), new THREE.Vector3());
    const floor = r.a.physics;
    // (a strip of ground beside the line: the bare floor is far below it)
    const y = p.y - 0.2;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= 40; j++) for (let i = 0; i <= 40; i++) pos.push(p.x + (i - 20) * 6, y, p.z + (j - 20) * 6);
    for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) {
      const k = j * 41 + i;
      idx.push(k, k + 41, k + 1, k + 1, k + 41, k + 42);
    }
    floor.addTrimesh(new Float32Array(pos), new Uint32Array(idx));
    r.a.player.teleport(p.x, p.y + 0.1, p.z, 0, false);
    r.tr.riding = null;
    r.run(4);
    expect(r.tr.riding).toBeNull();
    expect(r.fight.cut!.state).toBe('apart');
    expect(r.tr.speed).toBeLessThan(10);
    r.tr.hopAboard(r.tr.vehicles[CAR.tender]!);
    r.until(() => r.fight.cut!.state === 'won', 3);
  });

  it('a death in the middle of it: the train is whole, she is as hurt as she was, and she does it again', () => {
    torn(r);
    r.run(6);
    const hurt = r.bess().hp / r.bess().maxHp;
    r.safe = false;
    r.a.g.state.damage(1e6, 'boss_bess');
    expect(r.a.g.state.dead).toBe(true);
    r.a.player.mode = 'dead';
    r.until(() => r.fight.cut!.state === 'whole', 40);
    expect(r.tr.vehicles.every((v) => v.lag === 0)).toBe(true);
    r.a.g.state.revive(1);
    r.a.player.mode = 'move';
    r.safe = true;
    r.stand(CAR.tender, -2);
    r.run(0.2);
    r.bess().setAggro(true);
    r.until(() => r.fight.cut!.state === 'apart', 12);
    expect(r.bess().hp / r.bess().maxHp).toBeCloseTo(hurt, 1);
  });

  it('broken off at the last blow, everything is given back', () => {
    torn(r);
    r.fight.cut!.done = true;
    r.stand(CAR.tender, -1);
    r.until(() => r.fight.cut!.state === 'won', 2);
    r.run(1);
    r.hurtTo(0);
    r.until(() => r.stage.playing?.phase === 'hold', 4);
    // nothing can kill him while it waits for his hand
    r.safe = false;
    r.a.g.state.damage(1e6, 'x');
    expect(r.a.g.state.dead).toBe(false);
    // and if she is taken away from under it, he has the reins again
    r.a.mobs.despawn(r.bess());
    r.run(0.2);
    expect(r.stage.active).toBe(false);
    expect(r.a.player.mode).toBe('move');
    expect(r.a.g.state.sceneHeld).toBeFalsy();
    r.until(() => r.fight.cut!.state === 'whole', 30);
  });

  it('saved in either half, it loads as a whole train with her on it', async () => {
    torn(r);
    const save = JSON.parse(JSON.stringify(r.a.g.state.save));
    r.a.physics.world.free();
    r = await ride(save);
    expect(r.tr.vehicles.every((v) => v.lag === 0)).toBe(true);
    expect(r.bess().hp).toBe(r.bess().maxHp);
    expect(r.fight.cut!.state).toBe('whole');
  });
});

describe('Bess knocks him over the side', () => {
  let r: Ride;
  beforeEach(async () => {
    r = await ride(undefined, true);
  }, 60_000);
  afterEach(() => {
    bus.clear();
    input.inject.move(0, 0);
    r.a.physics.world.free();
  });
  const side = () => r.fight.cut!.side!;
  /** Across, and over the side with both hands to the edge. */
  const over = () => {
    torn(r);
    r.fight.cut!.done = true;
    r.stand(CAR.tender, -1);
    r.until(() => r.fight.cut!.state === 'won', 2);
    r.until(() => side().state === 'knocked', 8, () => r.hurtTo(0));
    r.until(() => side().state === 'hangs', 5);
  };
  /** Out from under it, whichever way there is more edge. */
  const dodge = () => {
    const to = side().mark > -0.3 ? side().mark - 1.1 : side().mark + 1.1;
    input.inject.move(Math.max(-1, Math.min(1, (side().hands - to) * 5)), 0);
  };

  it('there is more of her left for it, and he hangs outside the tender with his boots clear of the ballast', () => {
    over();
    expect(r.bess().hp / r.bess().maxHp).toBeCloseTo(SIDE.at, 1);
    r.run(0.2);
    const f = feet(r, CAR.tender);
    expect(f.x).toBeGreaterThan(1.45);
    expect(f.y).toBeGreaterThan(0.5);
    expect(f.y).toBeLessThan(1);
    expect(r.tr.riding).toBe(r.tr.vehicles[CAR.tender]);
  });

  it('moved along, nothing touches him, her maul sticks, and he climbs up to find her open; then the last blow', () => {
    over();
    r.safe = false;
    const hp = r.a.g.state.save.hp;
    r.until(() => side().state === 'stuck', 12, dodge);
    expect(r.a.g.state.save.hp).toBeGreaterThanOrEqual(hp);
    input.inject.move(0, 0);
    const up = r.a.g.rpg.interact.get('bess:up');
    expect(up.enabled()).toBe(true);
    up.use();
    r.until(() => side().state === 'did', 2);
    r.safe = true;
    expect(r.a.player.mode).toBe('move');
    expect(r.bess().openT).toBeGreaterThan(2);
    r.run(0.6);
    expect(feet(r, CAR.tender).y).toBeCloseTo(2.77, 1);
    r.until(() => r.stage.playing?.phase === 'hold', 6, () => r.hurtTo(0));
    outlivesFire(r.bess(), r.stage, r.a.mobs, r.run);
  });

  it('every blow has more than a second of warning at the place it lands', () => {
    over();
    let [still, was, blows] = [0, side().mark, 0];
    const hp = () => r.a.g.state.save.hp;
    r.until(() => side().state === 'stuck', 20, () => {
      if (hp() < r.a.g.state.maxHp) {
        blows++;
        expect(still).toBeGreaterThan(1);
      }
      still = side().mark === was ? still + DT : 0;
      was = side().mark;
    });
    expect(blows).toBeGreaterThan(0);
  });

  it('one who does nothing is hurt, not killed, and one who does not climb is asked again', () => {
    over();
    r.safe = false;
    r.a.g.state.save.hp = r.a.g.state.maxHp;
    r.until(() => side().state === 'stuck', 20);
    expect(r.a.g.state.dead).toBe(false);
    expect(r.a.g.state.save.hp).toBeLessThan(r.a.g.state.maxHp);
    r.safe = true;
    r.until(() => side().state === 'hangs', SIDE.stuck + 1);
    r.until(() => side().state === 'stuck', 20);
    input.inject.tap('jump');
    r.until(() => side().state === 'did', 2);
  });

  it('killed at it, or she is gone: he has his hands and his feet back, and nothing is left of it', () => {
    over();
    r.safe = false;
    r.a.g.state.damage(1e6, 'boss_bess');
    r.a.player.mode = 'dead';
    r.run(0.2);
    expect(side().state).toBe('no');
    expect((r.a.combat as unknown as { lent: string | null }).lent).toBeNull();
    r.until(() => r.fight.cut!.state === 'whole', 40);
  });

  it('taken away from under it by a loaded save', () => {
    over();
    r.a.mobs.despawn(r.bess());
    r.run(0.2);
    expect(side().busy).toBe(false);
    expect(r.a.player.mode).toBe('move');
  });
});

describe('the numbers of it', () => {
  it('from any place on the edge there is time to get out from under the maul', () => {
    // (a third of a second to see it)
    for (let z = -SIDE.end; z <= SIDE.end - 0.6; z += 0.1) {
      const room = Math.max(SIDE.end - 0.6 - z, z + SIDE.end);
      expect(Math.min(room, SIDE.shimmy * (SIDE.warns - 0.35))).toBeGreaterThan(SIDE.wide);
    }
  });
  it('there is a leap in every breath of the gap, and a rope for the rest', () => {
    let can = 0;
    for (let t = 0; t < CUT.breath; t += 0.05) {
      expect(gapAt(t)).toBeLessThan(CUT.rope);
      if (gapAt(t) < CUT.leap) can += 0.05;
    }
    expect(can).toBeGreaterThan(1.8);
  });
  it('the fire leaves him room at the front of the roof, however long he takes', () => {
    expect(fireAt(0)).toBe(FIRE.back);
    expect(fireAt(1e4)).toBeLessThan(1);
  });
  it('the pin goes as the coupling comes on to a trestle, once on each, on any lap', () => {
    const spans = [{ kind: 'grade', s0: 22, s1: 92 }, { kind: 'trestle', s0: 92, s1: 150 }, { kind: 'tunnel', s0: 527, s1: 1172 }];
    const at = Array.from({ length: 1150 }, (_, s) => s).filter((s) => overDrop(s, spans, 1150));
    expect(at.length).toBe(10);
    // the hitch, a second of travel later, is over the drop
    for (const s of at) expect(s - PLACE.hitch + PLACE.tearing).toBeGreaterThan(90);
    expect(at.at(-1)! - at[0]!).toBe(9);
  });
  it('a car goes no further than it is sent, either way', () => {
    expect(draw(0, 5, 10, 1)).toBe(5);
    expect(draw(5, 0, 2, 1)).toBe(3);
    expect(draw(1, 0, 2, 1)).toBe(0);
  });
});

it('waits for a Bess whose body is still on its way: she is not down, and steps out though one looks at her place', async () => {
  const r = await ride();
  const { g } = r.a;
  files.late = true;
  r.a.mobs.despawn(r.bess());
  // (straight at the tender, which keeps anybody else from stepping out there)
  const seat = r.tr.vehicles[CAR.tender]!;
  const look = (): void => { g.gfx.camera.position.copy(seat.pos).add(new THREE.Vector3(0, 9, 14)); g.gfx.camera.lookAt(seat.pos.x, seat.pos.y + 2, seat.pos.z); g.gfx.camera.updateMatrixWorld(); };
  r.run(4, look);
  expect(r.bess()).toBeUndefined();
  expect(r.heard.join()).not.toContain('bess_down');
  expect(g.state.getFlag('script:train:bess_down')).toBeFalsy();
  files.late = false;
  r.run(1, look);
  expect(r.bess()?.def.id).toBe('boss_bess');
  expect(r.bess().dead).toBe(false);
});
