// The Brass Bell comes down past the Deacon, the water comes up, and in the end the bell comes down over him.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bus } from '../core/events';
import { input } from '../input';
import { room } from '../world/mission';
import { arena, DT, type Arena } from './arena.node';
import { BossStage } from './boss-stage';
import { outlivesFire } from './fired-at.node';
import { DeaconFall, FALL } from './deacon-fall';
import { DEACON_LAST, DROWN, FLOOD, flooded, lampOver, LAST, lip, SHINE, tipping, waterShape } from './deacon-last';
import type { Mob } from './mobs/mob';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';

const FLOOR = 336;
const BELOW = room('cistern').floorY;
const FWD = new THREE.Vector3(0, 0, 1);

describe("the Deacon's bell", () => {
  let a: Arena;
  let stage: BossStage;
  let fall: DeaconFall;
  let m: Mob;
  const shown = new Map<string, boolean>();
  const hits: string[] = [];
  const step = (seconds: number, each?: () => void) =>
    a.run(seconds, () => {
      each?.();
      if (!a.state.dead) a.state.save.hp = a.state.maxHp;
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
  const shots = () => (fall as unknown as { shots: { depth: number; drowning: string } }).shots;
  const wade = (x: number, z: number) => {
    const [dx, dz, y] = [x - a.player.pos.x, z - a.player.pos.z, a.g.cam.yaw];
    const n = Math.hypot(dx, dz) || 1;
    input.inject.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n);
  };
  /** All of the water, and the bell rung by hand till it is gone. */
  const drowned = () => {
    until(() => shots().drowning === 'deep', 8, hurt);
    const bell = a.g.rpg.interact.get('deacon_bell');
    until(() => shots().drowning === 'gone', DROWN.most, () => {
      wade(92, 243.4);
      const p = a.player.pos;
      if (bell.enabled!() && Math.hypot(p.x - 92, p.z - 243.4) < DROWN.reach) bell.use();
    });
    input.inject.move(0, 0);
  };
  /** To the bottom, both of them on their feet there. */
  const below = () => {
    hurt();
    until(() => fall.state === 'below', 12);
    a.player.teleport(92, BELOW, 249, Math.PI, false);
    until(() => m.mem.met === 1, 4);
  };

  beforeEach(async () => {
    bus.clear();
    shown.clear();
    hits.length = 0;
    a = await arena({ level: 8, floor: FLOOR, at: { x: 92, z: 219 } });
    Object.assign(a.g, { world: { dresser: { hinges: { show: (k: string, on: boolean) => void shown.set(k, on) } } } });
    a.g.rpg.interact = new Interactions();
    a.g.rpg.quests = new QuestLog(a.state);
    a.g.rpg.props = { travelSpot: () => null };
    a.g.bossStage = stage = new BossStage(a.game);
    fall = new DeaconFall(a.game, { stop: () => undefined }, true);
    const foes = a.mobs.update.bind(a.mobs);
    a.mobs.update = (dt: number) => {
      foes(dt);
      fall.update(dt);
      stage.update(dt);
    };
    bus.on('music:hit', ({ id }) => void hits.push(id));
    a.physics.addBox(new THREE.Vector3(92, BELOW - 0.5, 246), new THREE.Vector3(9, 0.5, 9));
    a.physics.step();
    m = a.foe('boss_deacon', 97, 219, { idle: true });
    m.setAggro(true);
    step(0.2);
  }, 60_000);
  afterEach(() => {
    bus.clear();
    input.inject.move(0, 0);
    a.physics.world.free();
  });

  it('the whole of it: the turn, the well, the shot at the chain, and he falls out of his bell', () => {
    hurt();
    until(() => stage.playing?.phase === 'intro', 1);
    expect(hits).toContain('deacon_turn');
    until(() => !stage.active, 8);
    until(() => fall.state === 'below', 3);
    a.player.teleport(92, BELOW, 249, Math.PI, false);
    until(() => m.mem.met === 1, 4);
    drowned();
    hurt();
    expect(m.hp / m.maxHp).toBeCloseTo(DEACON_LAST, 1);
    until(() => stage.playing?.phase === 'hold', 8);
    expect(shown.get('cistern-bell')).toBe(false);
    // it waits as long as he likes
    step(15);
    expect(stage.playing?.phase).toBe('hold');
    expect(m.dead).toBe(false);
    input.inject.tap('attack');
    until(() => stage.playing?.phase === 'blow' && stage.playing.t > LAST.down + 0.1, 3);
    expect(hits).toContain('deacon_finish');
    expect(m.body.root.visible).toBe(false);
    until(() => m.dead, 4);
    expect(m.body.root.visible).toBe(true);
    until(() => !stage.active, 5);
    expect(shown.get('cistern-bell')).toBe(true);
    expect(a.player.mode).toBe('move');
    expect(a.player.pos.y).toBeCloseTo(BELOW, 0);
    expect(m.pos.y).toBeGreaterThan(BELOW - 0.6);
  });

  it('a tap ends the turn, and the bell and he go on down the well all the same', () => {
    hurt();
    until(() => stage.playing?.phase === 'intro', 1);
    step(0.8);
    input.inject.tap('attack');
    until(() => !stage.active, 0.5);
    expect(a.player.mode).toBe('move');
    expect(until(() => fall.state === 'below', 8)).toBeGreaterThan(3);
    expect(m.home.y).toBeLessThan(FLOOR - 9);
  });

  it('the water comes up while they fight, stays under the rim of the pool, and runs off when it is over', () => {
    below();
    const depth = () => (fall as unknown as { shots: { depth: number } }).shots.depth;
    step(10);
    expect(depth()).toBeGreaterThan(0.05);
    expect(FLOOD.most).toBeLessThan(0.6);
    expect(flooded(FLOOD.most, true, 5)).toBe(FLOOD.most);
    m.setAggro(false);
    a.player.teleport(92, FLOOR, 219, 0);
    step(6, () => m.setAggro(false));
    expect(depth()).toBe(0);
  });

  it('all of the water: to the chest, no gun, and the bell rung three times by hand lets it out', () => {
    below();
    until(() => shots().drowning === 'deep', 8, hurt);
    expect(shots().depth).toBeGreaterThan(0.9);
    expect(shots().depth).toBeLessThan(1.3);
    expect((a.combat as unknown as { lent: string | null }).lent).toBe('bare');
    drowned();
    expect((a.combat as unknown as { lent: string | null }).lent).toBeNull();
    expect(m.openT).toBeGreaterThan(2);
    step(6);
    expect(shots().depth).toBeLessThan(0.45);
  });

  it('nobody rings it: it runs out by itself in the end, and the fight goes on', () => {
    below();
    until(() => shots().drowning === 'deep', 8, hurt);
    until(() => shots().drowning === 'gone', DROWN.most + 1);
    until(() => stage.playing?.phase === 'hold', 12, hurt);
    outlivesFire(m, stage, a.mobs, step);
  });

  const lent = () => (a.combat as unknown as { lent: string | null }).lent;
  /** A step of the stair out of the room, 2.5 m up. */
  const STEP = { x: 82, y: BELOW + 2.5, z: 242 };
  const climb = () => {
    a.physics.addBox(new THREE.Vector3(STEP.x, STEP.y - 0.25, STEP.z), new THREE.Vector3(1.5, 0.25, 1.5));
    a.physics.step();
    a.player.teleport(STEP.x, STEP.y, STEP.z, 0, false);
    step(0.4);
  };

  it('they climb out of the water: the gun is theirs again, it never comes back, and he can be killed', () => {
    below();
    until(() => shots().drowning === 'deep', 8, hurt);
    step(0.1);
    // (the mark is on what is to be struck, not on him who cannot be hurt)
    const mark = a.mobs.markAt.get(m.spawnId ?? '')!;
    expect(Math.hypot(mark.x - m.wpos.x, mark.z - m.wpos.z)).toBeGreaterThan(0.5);
    climb();
    expect(lent()).toBeNull();
    expect(shots().drowning).toBe('gone');
    // up to the top and down again, as whoever looks for the way out does
    a.player.teleport(92, FLOOR, 219, 0);
    step(1);
    a.player.teleport(92, BELOW, 249, Math.PI, false);
    step(3, hurt);
    expect(shots().drowning).toBe('gone');
    // (his last blow lends a revolver, and that is all)
    expect(lent()).not.toBe('bare');
    until(() => stage.playing?.phase === 'hold', 12, hurt);
  });

  it('fought from the stair: nobody is carried back to the pool, and he dies there as anybody does', () => {
    below();
    climb();
    until(() => m.dead, 12, () => {
      hurt();
      if (m.hp <= m.least + 1) a.mobs.damage(m, 50, { kind: 'bullet', dir: FWD, flat: true });
      expect(Math.hypot(a.player.pos.x - 92, a.player.pos.z - 243.4)).toBeGreaterThan(8);
      expect(stage.active).toBe(false);
      expect(lent()).toBeNull();
    });
  });

  it('with nothing in hand, a blow at the bell rings it', () => {
    below();
    until(() => shots().drowning === 'deep', 8, hurt);
    let i = 0;
    until(() => shots().drowning === 'gone', DROWN.most - 8, () => {
      wade(92, 243.4);
      if (i++ % 30 === 0) input.inject.tap('attack');
    });
    input.inject.move(0, 0);
    expect(m.openT).toBeGreaterThan(2);
  });

  it('dead in the water: they have their gun again, and it can come again', () => {
    below();
    until(() => shots().drowning === 'deep', 8, hurt);
    a.state.save.hp = 0;
    a.player.mode = 'dead';
    a.run(0.2);
    expect((a.combat as unknown as { lent: string | null }).lent).toBeNull();
    expect(shots().drowning).toBe('no');
  });

  it('they die of it at the last: the bell is back in the pool, and he is there to be fought', () => {
    below();
    drowned();
    hurt();
    until(() => stage.playing?.phase === 'hold', 8);
    a.state.save.hp = 0;
    a.player.mode = 'dead';
    a.run(0.2);
    expect(stage.active).toBe(false);
    expect(shown.get('cistern-bell')).toBe(true);
    expect(m.dead).toBe(false);
    expect(m.body.root.visible).toBe(true);
    expect(m.pos.y).toBeCloseTo(BELOW, 0);
  });

  it.each(['the turn', 'below', 'the last'])('a save loaded in %s: the bell is in its tower, and whoever stands in the nave is fought from the first', (when) => {
    if (when === 'the turn') {
      hurt();
      until(() => stage.playing?.phase === 'intro', 1);
      step(1);
    } else below();
    if (when === 'the last') {
      drowned();
      hurt();
      until(() => stage.playing?.phase === 'hold', 8);
    }
    a.mobs.despawn(m);
    a.player.teleport(92, FLOOR, 219, 0);
    m = a.foe('boss_deacon', 97, 219, { idle: true });
    step(0.3);
    expect(stage.active).toBe(false);
    expect(fall.state).toBe('nave');
    expect(shown.get('tower-bell')).toBe(true);
    expect(shown.get('cistern-bell')).toBe(false);
    expect(a.combat.gongs.size).toBe(0);
    expect(m.invulnerable).toBe(false);
    m.setAggro(true);
    hurt();
    expect(m.hp / m.maxHp).toBeCloseTo(FALL.at, 1);
    until(() => fall.state === 'below', 12);
  });

  it('met again another day he dies where he stands, with no shot of it', () => {
    a.state.setFlag('script:mission:bell_silenced', 1);
    step(0.2);
    m.least = 0;
    hurt();
    a.mobs.damage(m, m.maxHp * 5, { kind: 'bullet', dir: FWD, flat: true });
    step(0.1);
    expect(m.dead).toBe(true);
    expect(stage.active).toBe(false);
  });
});

describe('the bell on its chain', () => {
  it('slips four times, then comes down whole on the beat', () => {
    expect(lip(0)).toBeGreaterThan(2.9);
    for (const at of LAST.slips) expect(lip(at)).toBeLessThan(lip(at - 0.01) - 0.1);
    // (it is still well over his hat when it parts)
    expect(lip(LAST.parts)).toBeGreaterThan(2.2);
    expect(lip(LAST.down)).toBe(0);
  });
  it('goes over from its lip to where it lies for good', () => {
    const [p, q] = [new THREE.Vector3(), new THREE.Quaternion()];
    tipping(0, p, q);
    expect(p.y).toBeCloseTo(0.95);
    expect(q.w).toBeCloseTo(1);
    tipping(1, p, q);
    expect(p.y).toBeCloseTo(0.8);
    // on its side, its mouth to where he is seen from
    const mouth = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
    expect(mouth.x).toBeGreaterThan(0.8);
  });
});

describe('the water and the lamps over it', () => {
  // (what a lamp gives the water right under it, against what it gave the floor: it burned to white at four times)
  it('is never lit more than the floor was, at any depth', () => {
    for (const high of [0.9, 1.6, 3.2]) {
      let was = 1;
      for (let level = 0; level <= DROWN.deep; level += 0.05) {
        const off = Math.max(0.3, high - level);
        const lit = lampOver(high, level) * (high / off) ** 2;
        expect(lit, `${high} m up, ${level.toFixed(2)} deep`).toBeLessThanOrEqual(1.001);
        expect(lampOver(high, level)).toBeLessThanOrEqual(was + 1e-9);
        was = lampOver(high, level);
      }
    }
    expect(lampOver(0.9, 0)).toBe(1);
  });

  // (the glow src/base/mat.ts gives a face underground that is seen edge on, as all still water is: it was over 4)
  it('does not glow white by itself, seen flat across the room', () => {
    const c = waterShape().getAttribute('color');
    for (let i = 0; i < c.count; i++) for (const k of [c.getX(i), c.getY(i), c.getZ(i)]) expect((k * 3 + 0.12) * c.getW(i) * 6).toBeLessThan(0.85);
    expect(SHINE).toBeGreaterThan(0);
  });
});
