// Crowe shuts his own valve: the turn, the five spears of silver, the dark half of the fight, the last blow, and that
// nothing of it is left standing for whoever dies in it or comes back.
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lodeLight } from '../base/lode';
import { bus } from '../core/events';
import { input } from '../input';
import { lights } from '../render/lit';
import { arena, DT, type Arena } from './arena.node';
import { BOSS_ON } from './boss-on';
import { BossStage } from './boss-stage';
import type { CroweBoil } from './crowe-boil';
import { beat, BOIL, HALL, HEART, POSTS, sheltered, SPEARS, STEP } from './crowe-logic';
import { CroweRoom } from './crowe-room';
import type { Mob } from './mobs/mob';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';

const FWD = new THREE.Vector3(0, 0, 1);

describe('the spears', () => {
  it('stand clear of the posts, of each other and of where the two of them are for the turn', () => {
    for (const [i, s] of SPEARS.entries()) {
      for (const p of POSTS) expect(Math.hypot(p.x - s.x, p.z - s.z), `spear ${i}`).toBeGreaterThan(2.2);
      for (const o of SPEARS) if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThan(4);
      const r = Math.hypot(s.x - HALL.x, s.z - HALL.z);
      expect(r).toBeGreaterThan(5);
      expect(r).toBeLessThan(10);
      // (he is stood on the line of a post)
      for (const p of POSTS) {
        const k = BOIL.stands / 7.2;
        expect(Math.hypot(HALL.x + (p.x - HALL.x) * k - s.x, HALL.z + (p.z - HALL.z) * k - s.z)).toBeGreaterThan(1.6);
      }
    }
  });
  it('the beat is up at once and gone by the next', () => {
    expect(beat(0)).toBe(1);
    expect(beat(0.95)).toBeLessThan(0.1);
    expect(beat(-0.05)).toBeLessThan(0.1);
  });
});

describe('his boiler with the valve shut', () => {
  const was = BOSS_ON.crowe;
  let a: Arena;
  let stage: BossStage;
  let boil: CroweBoil;
  let room: CroweRoom;
  let m: Mob;
  beforeAll(() => { BOSS_ON.crowe = true; });
  afterAll(() => { BOSS_ON.crowe = was; });
  const step = (seconds: number, each?: () => void): void =>
    void a.run(seconds, () => {
      each?.();
      if (!a.state.dead) a.state.save.hp = a.state.maxHp;
    });
  const until = (ok: () => boolean, most: number, each?: () => void): void => {
    for (let t = 0; t < most; t += DT) {
      if (ok()) return;
      step(DT, each);
    }
    throw new Error(`not in ${most} s: ${ok} ${JSON.stringify({ boil: boil.state, step: m.mem.phase, hp: m.hp / m.maxHp, least: m.least / m.maxHp, open: m.openT, stage: stage.playing })}`);
  };
  const hurt = (): void => {
    for (let i = 0; i < 40 && m.hp > m.least + 1; i++) a.mobs.damage(m, m.hp, { kind: 'bullet', dir: FWD, flat: true });
  };
  const cols = (): number => {
    let n = 0;
    a.physics.world.forEachCollider(() => n++);
    return n;
  };
  const back = (): void => a.player.teleport(HALL.x, HALL.y, HALL.z - 25, 0);
  /** At the edge of his fifth step, and over it. */
  const toTurn = (): void => {
    m.hp = m.maxHp * 0.27;
    m.mem.began = -999;
    until(() => boil.state === 'turn', 4);
  };
  const toDark = (): void => {
    toTurn();
    until(() => boil.state === 'dark', BOIL.turn + 1);
  };

  beforeEach(async () => {
    bus.clear();
    a = await arena({ level: 18, floor: HALL.y, at: HALL });
    a.g.rpg.interact = new Interactions();
    a.g.rpg.quests = new QuestLog(a.state);
    a.g.rpg.props = { travelSpot: () => null };
    a.g.bossStage = stage = new BossStage(a.game);
    a.state.setFlag('boss:met:boss_crowe', 1);
    room = new CroweRoom(a.game);
    boil = (room as unknown as { boil: CroweBoil }).boil;
    const foes = a.mobs.update.bind(a.mobs);
    a.mobs.update = (dt: number) => {
      foes(dt);
      room.update(dt);
      stage.update(dt);
    };
    a.player.teleport(HALL.x, HALL.y, HALL.z, 0);
    m = a.foe('boss_crowe', HALL.x, HALL.z + 6);
    m.home.set(HALL.x, HALL.y, HALL.z);
    step(0.3);
  }, 60_000);
  afterEach(() => {
    bus.clear();
    input.inject.move(0, 0);
    a.physics.world.free();
  });

  it('puts the lamps out for good, stands five spears in the floor, and gives him all his time afterwards', () => {
    const posts = cols();
    toTurn();
    expect(stage.playing?.phase).toBe('intro');
    until(() => boil.state === 'dark', BOIL.turn + 1);
    expect(stage.active).toBe(false);
    // (five posts down, five spears up)
    expect(cols()).toBe(posts);
    expect(m.mem.pipes).toBeGreaterThan(0);
    expect(m.mem.pipesEnd! - m.time).toBeGreaterThan(20);
    expect(a.player.mode).toBe('move');
    let [low, high] = [9, 0];
    step(3, () => { low = Math.min(low, lodeLight.value); high = Math.max(high, lodeLight.value); });
    expect(low).toBeLessThan(0.6);
    expect(high).toBeGreaterThan(1.2);
  });

  it('tapped away, it has all happened', () => {
    const posts = cols();
    toTurn();
    step(0.6);
    input.inject.tap('attack');
    until(() => boil.state === 'dark', 0.5);
    expect(cols()).toBe(posts);
  });

  it('one of the spears opens him at the last, when he runs into it', () => {
    toDark();
    m.mem.pipes = m.mem.shut = 0;
    m.hp = m.maxHp * 0.13;
    until(() => m.mem.phase === STEP.last, 3);
    (boil as unknown as { heartT: number }).heartT = Infinity;
    m.openT = 0;
    let runs = 0;
    const spent = (): boolean => m.openT > 0;
    let busy = false;
    until(spent, 25, () => {
      a.player.iframes = 1;
      const coming = m.landsIn() !== Infinity;
      if (coming && !busy) runs++;
      busy = coming;
      const s = [...SPEARS].sort((p, q) => Math.hypot(p.x - m.pos.x, p.z - m.pos.z) - Math.hypot(q.x - m.pos.x, q.z - m.pos.z))[1]!;
      const d = Math.hypot(s.x - m.pos.x, s.z - m.pos.z) || 1;
      a.player.teleport(s.x + ((s.x - m.pos.x) / d) * 1.6, HALL.y, s.z + ((s.z - m.pos.z) / d) * 1.6, 0);
    });
    expect(runs).toBeLessThanOrEqual(2);
  });

  /** At the last of him, the moment his heart begins. */
  const toHeart = (): void => {
    toDark();
    m.mem.pipes = m.mem.shut = 0;
    m.hp = m.maxHp * 0.13;
    until(() => m.mem.heart === 1, 3);
  };

  it('his heart: behind the silver nothing touches them, it costs a spear a beat, and he is spent by it', () => {
    toHeart();
    let hurtBy = 0;
    const seen = a.mobs.hurtPlayer.bind(a.mobs);
    a.mobs.hurtPlayer = (who, mult, o) => { if (mult === HEART.mult) hurtBy++; return seen(who, mult, o); };
    until(() => m.openT > 0, HEART.first + HEART.n * HEART.every + 2, () => {
      const s = boil.shelter.find((x) => !x.down)!;
      const d = Math.hypot(s.x - m.pos.x, s.z - m.pos.z) || 1;
      a.player.teleport(s.x + ((s.x - m.pos.x) / d) * 1.2, HALL.y, s.z + ((s.z - m.pos.z) / d) * 1.2, 0);
    });
    expect(hurtBy).toBe(0);
    expect(boil.shelter.filter((x) => !x.down).length).toBe(SPEARS.length - HEART.n);
    expect(m.mem.shut).toBe(0);
  });

  it('his heart: stood out in the open it is every beat, and it still ends', () => {
    toHeart();
    let hurtBy = 0;
    a.mobs.hurtPlayer = (_who, mult, o) => { if (mult === HEART.mult && o?.kind === 'blast') hurtBy++; return true; };
    until(() => m.openT > 0, HEART.first + HEART.n * HEART.every + 2, () => a.player.teleport(HALL.x + Math.sin(0.35) * 5, HALL.y, HALL.z + Math.cos(0.35) * 5, 0));
    expect(hurtBy).toBe(HEART.n);
    expect(boil.shelter.every((x) => !x.down)).toBe(true);
  });

  it('from one spear to the next is a run of less than a beat', () => {
    for (const s of SPEARS) {
      const near = Math.min(...SPEARS.filter((o) => o !== s).map((o) => Math.hypot(o.x - s.x, o.z - s.z)));
      expect(near / 5.5).toBeLessThan(HEART.every - 1);
    }
    expect(sheltered(0, 0, 0, 6, [{ x: 0, z: 4, down: false }])).toBe(0);
    expect(sheltered(0, 0, 0, 3, [{ x: 0, z: 4, down: false }])).toBe(-1);
    expect(sheltered(0, 0, 3, 6, [{ x: 0, z: 4, down: false }])).toBe(-1);
    expect(sheltered(0, 0, 0, 6, [{ x: 0, z: 4, down: true }])).toBe(-1);
  });

  it('nothing but the last blow takes the last of him, and it takes the silver with it', () => {
    toDark();
    m.mem.pipes = m.mem.shut = 0;
    m.hp = m.maxHp * 0.13;
    until(() => m.mem.phase === STEP.last, 3);
    until(() => stage.playing?.phase === 'hold', 60, () => {
      (boil as unknown as { heartT: number }).heartT = Infinity;
      m.mem.heart = 0;
      m.mem.round = (m.mem.rounds ?? 3) - 1;
      if (m.openT <= 0) m.mem.spent = 1;
      hurt();
    });
    expect(m.dead).toBe(false);
    step(1);
    const n = cols();
    input.inject.tap('attack');
    until(() => m.dead, 5);
    until(() => !stage.active, 5);
    expect(cols()).toBeLessThanOrEqual(n - 5);
    expect(boil.dark).toBe(false);
    step(3);
    expect(lodeLight.value).toBeCloseTo(1, 1);
  });

  it('a death in it leaves nothing of it for the next time', () => {
    const [posts, lamps] = [cols(), lights.lights.length];
    toDark();
    step(0.8);
    a.state.damage(1e9);
    expect(a.state.dead).toBe(true);
    step(1);
    a.state.revive(1);
    // (he wakes somewhere else, and comes back to it)
    step(5, back);
    expect(boil.state).toBe('none');
    expect(cols()).toBe(posts);
    expect(lights.lights.length).toBeLessThanOrEqual(lamps);
    expect(lodeLight.value).toBeCloseTo(1, 1);
  });

  it.each(['turn', 'dark'])('a save loaded in the middle of it (%s) does not find it standing', (where) => {
    const posts = cols();
    if (where === 'turn') {
      toTurn();
      step(1);
    } else toDark();
    a.clear();
    m = a.foe('boss_crowe', HALL.x, HALL.z + 6);
    m.setAggro(false);
    step(5, back);
    expect(boil.state).toBe('none');
    expect(cols()).toBe(posts);
  });
});
