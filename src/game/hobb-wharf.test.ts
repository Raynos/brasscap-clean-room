// Ma Hobb's wharf goes up under the drifter, a row at a time, and her last keg
// comes back to her: with the real drifter and Ma on a floor as high as hers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bus } from '../core/events';
import { input } from '../input';
import { arena, DT, type Arena } from './arena.node';
import { BossStage } from './boss-stage';
import { DECK, HOBB_AT, inStrip, MATCH, offFire, ROWS } from './hobb-logic';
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
    hurt();
    expect(m.hp / m.maxHp).toBeCloseTo(HOBB_AT.second, 1);
    until(() => w.lit >= 0, 1);
    a.player.teleport(84, DECK.y, 336, 0);
    blows = 0;
    expect(until(() => w.gone === 2, 6)).toBeGreaterThan(MATCH.slow);
    expect(blows).toBe(0);
    step(0.1);
    hurt();
    until(() => stage.playing?.phase === 'hold', 2);
    step(15);
    expect(stage.playing?.phase).toBe('hold');
    input.inject.tap('attack');
    until(() => m.dead, 3);
    until(() => !stage.active, 5);
    expect(a.player.mode).toBe('move');
    expect(a.player.pos.y).toBeCloseTo(DECK.y, 0);
    // what burnt stays burnt
    expect(w.gone).toBe(2);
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
        until(() => w.gone > n && !stage.active, 12);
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

it('what is left holds her chair, the cage and both of them at the last', () => {
  for (const p of [{ x: 83.2, z: 330.6 }, { x: 87.5, z: 335.5 }, { x: 84.1, z: 332.3 }, { x: 84.1, z: 337.9 }]) {
    for (const r of ROWS) expect(inStrip(r, p.x, p.z, 0.4)).toBe(false);
    expect(offFire(2, p.x, p.z, 0.5)).toEqual(p);
  }
  for (const r of ROWS) for (const k of r.kegs) expect(inStrip(r, k.x, k.z)).toBe(true);
});
