// Ma Hobb's wharf goes up under the drifter, a row at a time, and her last keg
// comes back to her: with the real drifter and Ma on a floor as high as hers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bus } from '../core/events';
import { input } from '../input';
import { arena, DT, type Arena } from './arena.node';
import { BossStage } from './boss-stage';
import { outlivesFire } from './fired-at.node';
import { CAGE, BUTTS, CHAIN, DECK, HOBB_AT, inStrip, MATCH, offFire, ROLL, ROLLS_FROM, ROWS } from './hobb-logic';
import { BANGS, CLIMBS, HE, LAST, pieces } from './hobb-last';
import { RAILS } from './hobb-shapes';
import { HobbWharf } from './hobb-wharf';
import type { Mob } from './mobs/mob';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';

const FWD = new THREE.Vector3(0, 0, 1);

describe("Ma Hobb's wharf", () => {
  let a: Arena;
  let w: HobbWharf;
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
    throw new Error(`not in ${most} s: ${ok}`);
  };
  /** Past the kegs she rolls, clear of them. */
  const rolled = (each?: () => void) => {
    hurt();
    until(() => w.tricks.now === 'rolls', 3, each);
    until(() => w.tricks.now === 'none', 14, each);
  };
  const toWater = () => {
    const [p, to, y] = [a.player.pos, w.tricks.butt, a.g.cam.yaw];
    const [dx, dz] = [to.x - p.x, to.z - p.z];
    const n = Math.hypot(dx, dz) || 1;
    input.inject.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n);
  };
  const hurt = () => {
    for (let i = 0; i < 40 && m.hp > m.least + 1; i++) a.mobs.damage(m, m.hp, { kind: 'bullet', dir: FWD, flat: true });
  };

  beforeEach(async () => {
    bus.clear();
    safe = true;
    blows = 0;
    a = await arena({ level: 12, floor: DECK.y, at: { x: 87, z: 335 } });
    a.g.rpg.interact = new Interactions();
    a.g.bossStage = stage = new BossStage(a.game);
    w = new HobbWharf(a.game);
    // (after the foes, inside the frame, as Game.frame has it: a press is only there between its start and its end)
    const foes = a.mobs.update.bind(a.mobs);
    a.mobs.update = (dt: number) => {
      foes(dt);
      w.update(dt);
      stage.update(dt);
    };
    a.g.rpg.quests = new QuestLog(a.state);
    a.g.rpg.props = { travelSpot: () => null };
    a.player.teleport(85, DECK.y, 337, 0);
    m = a.foe('boss_ma_hobb', 84.6, 332.4, { idle: true });
    m.setAggro(true);
    step(0.2);
  }, 60_000);
  afterEach(() => {
    bus.clear();
    input.inject.move(0, 0);
    a.physics.world.free();
  });

  it('goes up in two rows, the second with more than two seconds of spark to see, and then the keg goes back', () => {
    hurt();
    expect(m.hp / m.maxHp).toBeCloseTo(HOBB_AT.first, 1);
    until(() => w.gone === 1, 5);
    until(() => !stage.active, 5);
    rolled();
    hurt();
    expect(m.hp / m.maxHp).toBeCloseTo(HOBB_AT.second, 1);
    until(() => w.lit >= 0, 6);
    a.player.teleport(84, DECK.y, 336, 0);
    blows = 0;
    expect(until(() => w.gone === 2, 6)).toBeGreaterThan(MATCH.slow);
    expect(blows).toBe(0);
    step(0.1);
    hurt();
    expect(m.hp / m.maxHp).toBeCloseTo(HOBB_AT.chain, 1);
    until(() => stage.playing?.phase === 'intro', 2);
    until(() => !stage.active, 5);
    until(() => w.tricks.now === 'none', CHAIN.fuse, toWater);
    input.inject.move(0, 0);
    hurt();
    until(() => stage.playing?.phase === 'hold', 6);
    step(15);
    outlivesFire(m, stage, a.mobs, step);
    until(() => !stage.active, 5);
    expect(a.player.mode).toBe('move');
    expect(a.player.pos.y).toBeCloseTo(DECK.y, 0);
    // what burnt stays burnt, and the back of the deck with it; she is not there, and her hat is
    expect(w.gone).toBe(2);
    const seen = (name: string) => a.g.gfx.scene.getObjectByName(name)!.visible;
    step(6);
    expect(['the back of the wharf', 'her hat', 'all she had left'].map(seen)).toEqual([true, true, true]);
    expect(seen('her last keg')).toBe(false);
    // and with the next of her, a save loaded, all of it stands as it did
    a.mobs.despawn(m);
    m = a.foe('boss_ma_hobb', 84.6, 332.4, { idle: true });
    step(0.3);
    expect(['the back of the wharf', 'her hat', 'all she had left'].map(seen)).toEqual([false, false, false]);
  });

  it('whoever fell with her nearly down finds both strips burnt, and the keg on the ankle comes next', () => {
    m.setAggro(true);
    m.hp = Math.ceil(m.maxHp * 0.26);
    w.again(0.26);
    a.player.teleport(84, DECK.y, 336, 0);
    step(0.5);
    expect(w.gone).toBe(2);
    expect(stage.active).toBe(false);
    until(() => w.tricks.now === 'chained', 20, hurt);
    expect(m.hp / m.maxHp).toBeGreaterThan(HOBB_AT.last);
    expect(a.player.pos.y).toBeCloseTo(DECK.y, 0);
  });

  it('and it is burnt too if she was met before the wharf was laid; the next time it is whole', () => {
    const [x, z] = [a.player.pos.x, a.player.pos.z];
    a.player.teleport(x + 120, DECK.y, z, 0);
    step(0.2);
    expect(w.state).toBe('none');
    w.again(0.26);
    a.player.teleport(x, DECK.y, z, 0);
    m.setAggro(true);
    step(0.2);
    expect(w.state).toBe('set');
    expect(w.gone).toBe(2);
    a.player.teleport(x + 120, DECK.y, z, 0);
    step(0.2);
    a.player.teleport(x, DECK.y, z, 0);
    step(0.2);
    expect(w.gone).toBe(0);
  });

  it('is not laid for somebody who rides by on the train, till they step off or she has seen them', () => {
    const [x, z] = [a.player.pos.x, a.player.pos.z];
    a.player.teleport(x + 120, DECK.y, z, 0);
    step(0.2);
    expect(w.state).toBe('none');
    a.g.train = { ...(a.g.train ?? {}), riding: {} };
    a.player.teleport(x, DECK.y, z, 0);
    m.setAggro(false);
    w.update(DT);
    expect(w.state).toBe('none');
    m.setAggro(true);
    w.update(DT);
    expect(w.state).toBe('set');
    a.player.teleport(x + 120, DECK.y, z, 0);
    w.update(DT);
    m.setAggro(false);
    a.g.train.riding = null;
    a.player.teleport(x, DECK.y, z, 0);
    w.update(DT);
    expect(w.state).toBe('set');
  });

  it('nobody walks into the cage while she fights: nothing of hers reaches them in there, and shots go in and out of its door as before', () => {
    const p = a.player.pos;
    const push = (x: number, z: number) => {
      const y = a.g.cam.yaw;
      input.inject.move(-(x * Math.cos(y) - z * Math.sin(y)), x * Math.sin(y) + z * Math.cos(y));
    };
    // (its walls and its open door, as world/places/houses.ts builds them)
    for (const [x, z, hx, hz] of [[0, -0.95, 1, 0.06], [0, 0.95, 1, 0.06], [-0.95, 0, 0.06, 1], [0.95, -0.68, 0.06, 0.28], [0.95, 0.72, 0.06, 0.24]] as const)
      a.g.physics.addBox(new THREE.Vector3(CAGE.x + x, DECK.y + 1.2, CAGE.z + z), new THREE.Vector3(hx, 1.2, hz));
    step(DT);
    for (const z of [-0.25, 0.04, 0.3]) {
      a.player.teleport(90.5, DECK.y, CAGE.z + z, 0);
      let least = 99;
      for (let i = 0; i < 120; i++) {
        m.held = true;
        push(-1, 0);
        step(DT);
        if (Math.abs(p.z - CAGE.z) < 0.9) least = Math.min(least, p.x);
      }
      expect(least).toBeLessThan(90);
      expect(least, 'in at the door').toBeGreaterThan(CAGE.x + 1);
    }
    const eye = new THREE.Vector3(90.5, DECK.y + 1.4, CAGE.z);
    expect(a.g.physics.lineOfSight(eye, new THREE.Vector3(CAGE.x, DECK.y + 1.4, CAGE.z))).toBe(true);
    input.inject.move(0, 0);
  });

  it('and whoever stands in it when the wharf is laid is put out at the door, not shut in', () => {
    const w2 = new HobbWharf(a.game);
    a.player.teleport(CAGE.x, DECK.y, CAGE.z, 0);
    w2.update(DT);
    expect(a.player.pos.x).toBeGreaterThan(CAGE.x + 1.4);
  });

  it('the burning deck gives a second to step off before it hurts, each time, and then it does hurt', () => {
    m.setAggro(true);
    m.held = true;
    w.gone = 1;
    for (let i = 0; i < 2; i++) {
      a.player.teleport(84, DECK.y, 334, 0);
      step(1.5);
      a.player.teleport(93.6, DECK.y, 334, 0);
      a.player.iframes = 0;
      blows = 0;
      let first = 0;
      until(() => blows > 0, 4, () => void (first += DT));
      expect(first).toBeGreaterThan(0.8);
      expect(first).toBeLessThan(2);
    }
  });

  it('whoever of hers stands by is off their feet when it goes up, and nobody begins a blow for three seconds after', () => {
    const big = a.foe('tin_bruiser', 81, 337);
    const late = a.foe('tin_bruiser', 60, 337);
    late.setAggro(true);
    late.held = true;
    w.again(0.4);
    w.gone = 2;
    (w as unknown as { chained: boolean }).chained = true;
    until(() => stage.playing?.phase === 'hold', 8, () => {
      big.hp = big.maxHp;
      hurt();
    });
    step(1);
    input.inject.tap('attack');
    until(() => stage.playing?.phase === 'blow', 2);
    until(() => w.last.since > 0.3, 4);
    expect(big.down).toBe(true);
    until(() => !stage.active, 9);
    // (and one who was not there to be thrown: only the rule holds his hand)
    a.mobs.despawn(big);
    late.held = false;
    late.pos.set(81, DECK.y, 337);
    a.player.teleport(82.2, DECK.y, 337, 0);
    let first = 0;
    const before = late.attacks;
    until(() => late.attacks > before, 12, () => void (first += DT));
    expect(first, `${first} s`).toBeGreaterThan(2.9);
    expect(a.mobs.incoming.length).toBe(0);
  });

  it('nobody walks or rolls off it where there is a drop; from the bank side it is open', () => {
    for (const [x, z, yaw] of [[80, 338, -Math.PI / 2], [94, 336, Math.PI / 2], [86, 340, 0], [94, 330, Math.PI]] as const) {
      a.player.teleport(x, DECK.y, z, yaw);
      a.g.cam.yaw = yaw + Math.PI;
      const go = [Math.sin(yaw), Math.cos(yaw)] as const;
      let n = 0;
      step(2.5, () => {
        a.player.impulse.set(go[0] * (n++ % 40 === 0 ? 9 : 0), 0, go[1] * (n % 40 === 1 ? 9 : 0));
        const y = a.g.cam.yaw;
        input.inject.move(-(go[0] * Math.cos(y) - go[1] * Math.sin(y)), go[0] * Math.sin(y) + go[1] * Math.cos(y));
      });
      input.inject.move(0, 0);
      const p = a.player.pos;
      expect(p.x > DECK.x0 - 0.1 && p.x < DECK.x1 + 0.1 && p.z > DECK.z0 - 0.1 && p.z < DECK.z1 + 0.1, `from ${x}, ${z} to ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
    }
    for (const r of RAILS) expect(Math.max(r.x0, r.x1) < 91 && Math.max(r.z0, r.z1) < 333).toBe(false);
  });

  it('she rolls them from her own boards, wherever she was: none goes up as it leaves her hands', () => {
    hurt();
    until(() => w.gone === 1 && !stage.active, 9);
    a.player.teleport(81, DECK.y, 337.5, 0);
    m.put(99, DECK.y, 325, 0);
    hurt();
    until(() => w.tricks.now === 'rolls', 3);
    until(() => a.combat.gongs.size > 0, 4);
    expect(m.wpos.x).toBeLessThan(DECK.x1);
    expect(m.wpos.z).toBeGreaterThan(DECK.z0);
    const keg = [...a.combat.gongs.values()][0]!;
    const from = keg.pos.clone();
    step(0.7);
    expect(keg.pos.distanceTo(from)).toBeGreaterThan(3);
    expect(m.openT).toBeLessThanOrEqual(0);
    step(0.4);
    // (and she has not hurt herself with it)
    expect(m.hp / m.maxHp).toBeCloseTo(HOBB_AT.rolls, 1);
  });

  it('no keg of hers hurts anybody who has not had its mark on the boards for a second: standing, crossing or running at them', () => {
    safe = false;
    const marks: { x: number; z: number; r: number; at: number }[] = [];
    let now = 0;
    const warn = a.mobs.warn.bind(a.mobs);
    a.mobs.warn = (x, y, z, r, ...rest) => {
      marks.push({ x, z, r, at: now });
      warn(x, y, z, r, ...rest);
    };
    let hits = 0;
    const hurts = a.mobs.hurtPlayer.bind(a.mobs);
    a.mobs.hurtPlayer = (who, k, o) => {
      const p = a.player.pos;
      if (w.tricks.now === 'rolls' && k === 1.2) {
        hits++;
        const had = marks.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.4 && now - q.at < 1.6).map((q) => now - q.at);
        expect(Math.max(0, ...had), `at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(1);
      }
      return hurts(who, k, o);
    };
    hurt();
    until(() => w.gone === 1 && !stage.active, 9);
    for (const way of ['stands', 'at them', 'across'] as const) {
      w.again(0.4);
      w.tricks.off();
      a.player.teleport(84, DECK.y, 337, 0);
      m.put(84, DECK.y, 329.5, 0);
      w.tricks.roll(m);
      until(() => w.tricks.now === 'none', 14, () => {
        now += DT;
        a.state.save.hp = a.state.maxHp;
        const p = a.player.pos;
        const k = [...a.mobs.coming][0]?.pos;
        const [dx, dz] = way === 'at them' && k ? [k.x - p.x, k.z - p.z] : way === 'across' ? [Math.sin(now * 1.3), 0] : [0, 0];
        const y = a.g.cam.yaw;
        const n = Math.hypot(dx, dz) || 1;
        input.inject.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n);
      });
      expect(a.mobs.coming.size).toBe(0);
    }
    expect(hits).toBeGreaterThan(2);
  });

  it('no blast of hers without 0.7 s to see it: a mark on the boards under them, a fire that burns there, or a match in plain sight', () => {
    let now = 0;
    const marks: { x: number; z: number; r: number; at: number }[] = [];
    const warn = a.mobs.warn.bind(a.mobs);
    a.mobs.warn = (x, y, z, r, ...rest) => {
      marks.push({ x, z, r, at: now });
      warn(x, y, z, r, ...rest);
    };
    const seen = new Set<number>();
    const late: string[] = [];
    const hurts = a.mobs.hurtPlayer.bind(a.mobs);
    a.mobs.hurtPlayer = (who, k, o) => {
      const p = a.player.pos;
      const marked = marks.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.1 && now - q.at < 1.6).map((q) => now - q.at);
      const had = Math.max(o?.stood ?? 0, 0, ...marked);
      seen.add(k);
      if (had < 0.7) late.push(`${k} at ${p.x.toFixed(1)} ${p.z.toFixed(1)}: ${had.toFixed(2)} s`);
      return hurts(who, k, o);
    };
    const each = () => void (now += DT);
    // the row in the open fight and the floor it leaves, with somebody who stays where they are
    hurt();
    until(() => w.gone === 1 && !stage.active, 9, each);
    rolled(each);
    hurt();
    a.player.teleport(84, DECK.y, 340.5, 0);
    until(() => w.gone === 2, 14, () => {
      each();
      hurt();
    });
    a.player.teleport(84, DECK.y, 340.5, 0);
    step(2, each);
    // the kegs she rolls, from each of her corners at somebody who stands anywhere on what is left of the deck
    for (const from of ROLLS_FROM)
      for (const x of [78.6, 81, 84, 90.6])
        for (const z of [328.6, 332, 338]) {
          if (Math.hypot(x - from.x, z - from.z) < 6 || inStrip(ROWS[1]!, from.x, from.z)) continue;
          w.tricks.off();
          a.player.teleport(x, DECK.y, z, 0);
          m.put(from.x, DECK.y, from.z, 0);
          w.tricks.roll(m);
          until(() => w.tricks.now === 'none', 14, each);
        }
    // and the one on their ankle
    a.player.teleport(84, DECK.y, 336, 0);
    until(() => w.tricks.now === 'chained' && !stage.active, 20, () => {
      each();
      hurt();
    });
    until(() => w.tricks.now === 'none', 16, each);
    expect(late).toEqual([]);
    expect([...seen].sort()).toEqual([0.35, 1.1, 1.2, 1.5]);
  });

  it('a keg shot beside her knocks her open; one met at arm\'s length goes back to her', () => {
    for (const back of [false, true]) {
      if (back) {
        a.mobs.despawn(m);
        a.player.teleport(85, DECK.y, 337, 0);
        m = a.foe('boss_ma_hobb', 84.6, 332.4, { idle: true });
        m.setAggro(true);
        step(0.2);
      }
      hurt();
      until(() => w.gone === 1 && !stage.active, 9);
      a.player.teleport(84, DECK.y, 337.5, 0);
      m.put(84, DECK.y, back ? 329.5 : 331, 0);
      hurt();
      until(() => w.tricks.now === 'rolls', 3);
      const rolling = () => [...a.combat.gongs.values()][0];
      until(() => !!rolling(), 4);
      if (back) until(() => Math.hypot(rolling()!.pos.x - a.player.pos.x, rolling()!.pos.z - a.player.pos.z) < ROLL.kick - 0.4, 3);
      rolling()!.struck();
      until(() => m.openT > 2, 3);
      expect(m.held).toBe(false);
      until(() => w.tricks.now === 'none', 6);
      expect(a.combat.gongs.size).toBe(0);
    }
  });

  it('the chain: slow going, but there is time to drag it to the water from anywhere, and it does not kill who fails', () => {
    hurt();
    until(() => w.gone === 1 && !stage.active, 9);
    rolled();
    a.player.teleport(84, DECK.y, 336, 0);
    hurt();
    until(() => w.gone === 2, 12);
    step(0.1);
    hurt();
    until(() => w.tricks.now === 'chained', 6);
    until(() => !stage.active, 5);
    const far = Math.hypot(w.tricks.butt.x - a.player.pos.x, w.tricks.butt.z - a.player.pos.z);
    expect(far).toBeGreaterThan(6);
    const t = until(() => w.tricks.now === 'none', CHAIN.fuse, toWater);
    expect(t).toBeGreaterThan(1.5);
    expect(t).toBeLessThan(CHAIN.fuse - 3);
  });

  it('nobody drags it anywhere: it goes off, it hurts, and the fight goes on to its end', () => {
    hurt();
    until(() => w.gone === 1 && !stage.active, 9);
    rolled();
    a.player.teleport(84, DECK.y, 336, 0);
    hurt();
    until(() => w.gone === 2, 12);
    step(0.1);
    hurt();
    until(() => w.tricks.now === 'chained' && !stage.active, 9);
    m.put(80, DECK.y, 329.5, 0);
    safe = false;
    let least = a.state.maxHp;
    until(() => w.tricks.now === 'none', CHAIN.fuse + 1, () => {
      // (what else she throws is not what this is about)
      if (w.tricks.fuse > 0.1) a.state.save.hp = a.state.maxHp;
      least = Math.min(least, a.state.save.hp);
    });
    step(0.1);
    expect(a.state.save.hp).toBeLessThan(a.state.maxHp);
    expect(a.state.dead).toBe(false);
    safe = true;
    step(0.5);
    hurt();
    until(() => stage.playing?.phase === 'hold', 8);
  });

  it('dead with the chain on, or a save loaded: it is off', () => {
    hurt();
    until(() => w.gone === 1 && !stage.active, 9);
    rolled();
    a.player.teleport(84, DECK.y, 336, 0);
    hurt();
    until(() => w.gone === 2, 12);
    step(0.1);
    hurt();
    until(() => w.tricks.now === 'chained' && !stage.active, 9);
    a.mobs.despawn(m);
    step(0.3);
    expect(w.tricks.now).toBe('none');
    expect(w.state).toBe('none');
  });

  it('one who stays on the strip is hurt, thrown toward what is left, and never through the floor', () => {
    hurt();
    until(() => w.gone === 1 && !stage.active, 9);
    step(1.2);
    blows = 0;
    a.player.teleport(94, DECK.y, 335, 0);
    step(2.5);
    expect(blows).toBeGreaterThan(0);
    expect(inStrip(ROWS[0]!, a.player.pos.x, a.player.pos.z, -0.35)).toBe(false);
    expect(a.player.pos.y).toBeGreaterThan(DECK.y - 0.1);
  });

  it('shot from the bank, she is no safer: the rows go, and in the end any ball will do', () => {
    a.player.teleport(85, DECK.y, 316, 0);
    m.setAggro(true);
    until(() => w.gone === 1, 12, () => {
      m.setAggro(true);
      hurt();
    });
    until(() => w.gone === 2, 12, () => {
      m.setAggro(true);
      hurt();
    });
    until(() => m.dead, 25, () => {
      m.setAggro(true);
      hurt();
      if (!stage.active) a.mobs.damage(m, 40, { kind: 'bullet', dir: FWD, flat: true });
    });
    expect(stage.active).toBe(false);
  });

  it('skipped, the first row has gone all the same', () => {
    hurt();
    until(() => stage.active, 1);
    step(0.5);
    input.inject.tap('attack');
    step(0.1);
    expect(stage.active).toBe(false);
    expect(w.gone).toBe(1);
  });

  it('a death puts the wharf back as it was, and she does it again', () => {
    hurt();
    until(() => w.gone === 1 && !stage.active, 9);
    safe = false;
    a.state.save.hp = 1;
    a.state.damage(1e6, 'boss_ma_hobb');
    a.player.mode = 'dead';
    step(6);
    expect(w.gone).toBe(0);
    a.state.revive(1);
    a.player.mode = 'move';
    safe = true;
    a.player.teleport(85, DECK.y, 337, 0);
    m.setAggro(true);
    step(0.1);
    hurt();
    until(() => w.gone === 1, 6);
  });

  it('a save loaded in the middle, in either half: she comes back whole, and so does her wharf', () => {
    for (const rows of [1, 2]) {
      while (w.gone < rows) {
        hurt();
        const n = w.gone;
        until(() => w.gone > n && !stage.active, 30, hurt);
      }
      a.mobs.despawn(m);
      step(0.3);
      expect(a.player.mode).toBe('move');
      expect(stage.active).toBe(false);
      m = a.foe('boss_ma_hobb', 84.6, 332.4, { idle: true });
      m.setAggro(true);
      step(0.2);
      expect(w.gone).toBe(0);
      expect(w.state).toBe('set');
    }
    hurt();
    until(() => w.gone === 1, 6);
    // gone in the middle of the shot itself
    a.mobs.despawn(m);
    step(0.3);
    expect(stage.active).toBe(false);
    expect(a.player.mode).toBe('move');
  });
});

it('the end of her goes up in a row away from the lens, wider and wider, and comes down on nobody', () => {
  const row = BANGS.slice(0, 7);
  for (let i = 1; i < row.length; i++) {
    expect(row[i]!.at - row[i - 1]!.at).toBeGreaterThan(0.1);
    expect(row[i]!.z).toBeLessThan(i === 1 ? 0 : row[i - 2]!.z);
  }
  expect(row[6]!.r).toBeGreaterThan(1.8 * row[0]!.r);
  const down = pieces().filter((p) => p.down < Infinity);
  expect(down.length).toBeGreaterThan(20);
  for (const p of down) {
    const [x, z] = [p.x + p.vx * p.down, p.z + p.vz * p.down];
    expect(Math.hypot(x - HE.x, z - HE.z)).toBeGreaterThan(1.4);
    expect(Math.hypot(x - CAGE.x, z - CAGE.z)).toBeGreaterThan(CAGE.r + 0.6);
    // (and is seen to come down before the picture ends)
    expect(LAST.goes + p.at + p.down).toBeLessThan(LAST.end - 1);
  }
});

it('and the fire of it climbs out at the top of the picture at a desk, before the lens goes down to her hat', () => {
  // (the lens of that shot: 2 m up, 8.9 m from her, looking up 4.5 degrees, 50 high on a desk and 70 on a phone)
  const top = CLIMBS[CLIMBS.length - 1]!;
  const off = 341.3 - 332.3 - top.z;
  expect((top.y - 2) / off).toBeGreaterThan(Math.tan((25 + 4.5) * (Math.PI / 180)));
  expect(LAST.goes + top.at).toBeLessThan(LAST.falls);
  // a ball is a metre and a half and more to each side: no gap between two of them
  for (let i = 1; i < CLIMBS.length; i++) expect(CLIMBS[i]!.y - CLIMBS[i - 1]!.y).toBeLessThan(1.5);
});

it('what is left holds her chair, the cage and both of them at the last', () => {
  for (const p of [{ x: 83.2, z: 330.6 }, { x: 87.5, z: 335.5 }, { x: 84.1, z: 332.3 }, { x: 84.1, z: 337.9 }]) {
    for (const r of ROWS) expect(inStrip(r, p.x, p.z, 0.4)).toBe(false);
    expect(offFire(2, p.x, p.z, 0.5)).toEqual(p);
  }
  // and the water, wherever it stands
  for (const b of BUTTS) for (const r of ROWS) expect(inStrip(r, b.x, b.z, 0.5)).toBe(false);
  for (const r of ROWS) for (const k of r.kegs) expect(inStrip(r, k.x, k.z)).toBe(true);
});
