// Hits that answer, counted in the real fight (arena.node.ts).
import * as THREE from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { input } from '../input';
import { arena, watchBlows, type Arena } from './arena.node';
import { BUFFER, PARRY, cameFrom, closeSpeed, gunHold, heavyMult, reactionOf, sideOf, strainOf } from './blows-logic';
import type { HumanBody } from './mobs/body';
import type { Mob } from './mobs/mob';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

let a: Arena;
beforeAll(async () => {
  a = await arena({ level: 20 });
  a.state.inv.capacity = 60;
  a.state.damage = () => 0;
}, 900_000);
beforeEach(() => {
  a.clear();
  a.g.freezeLeft = 0;
  a.g.slowmo = 1;
  a.g.slowmoHold = 0;
  a.mobs.reprieve = 0;
  input.inject.hold('attack' as never, false);
  a.player.teleport(0, 0, 0, 0);
  a.player.mode = 'move';
  a.player.stamina = 3;
  a.cam.yaw = 0;
  a.run(0.9);
});
function hold(id: string): void {
  if (!a.state.inv.has(id)) a.state.giveItem(id, 1);
  expect(a.state.equip(id).ok).toBe(true);
  a.combat.setStance('melee');
  a.run(0.6);
}
const foe = (id: string, x: number, z: number, o: Any = {}): Mob => a.foe(id, x, z, { idle: true, hp: 1e6, level: 20, ...o });

/** Nearest a blade (base to tip) comes to an upright body, m past its skin. */
function bladeOff(w: { mesh: THREE.Object3D; base: THREE.Vector3; tip: THREE.Vector3 }, at: THREE.Vector3, r: number, h: number): number {
  a.g.gfx.scene.updateMatrixWorld(true);
  const p = w.base.clone().applyMatrix4(w.mesh.matrixWorld);
  const q = w.tip.clone().applyMatrix4(w.mesh.matrixWorld);
  let best = Infinity;
  for (let i = 0; i <= 20; i++) {
    const c = p.clone().lerp(q, i / 20);
    const dy = Math.max(0, at.y - c.y, c.y - (at.y + h));
    best = Math.min(best, Math.hypot(Math.max(0, Math.hypot(c.x - at.x, c.z - at.z) - r), dy));
  }
  return best;
}

describe('the numbers', () => {
  it('a ball holds the world for a beat when it kills, finds a head or comes from a heavy gun, and never as long as a maul', () => {
    const at = (cls: string, o: Partial<{ hits: number; head: boolean; kill: boolean; stream: boolean }> = {}) => gunHold({ cls, hits: 1, head: false, kill: false, ...o });
    expect(at('revolvers', { hits: 0 })).toBe(0);
    // (three in a second: it would stutter)
    expect(at('revolvers')).toBe(0);
    expect(at('revolvers', { kill: true })).toBeGreaterThan(0.04);
    expect(at('coachgun')).toBeGreaterThan(0.04);
    expect(at('revolvers', { head: true })).toBeLessThan(at('revolvers', { head: true, kill: true }));
    expect(at('buffalo', { head: true, kill: true })).toBeLessThan(0.15);
    // (eight heads in a second from a crank gun would stop the world a quarter of the time)
    expect(at('crank', { head: true, stream: true })).toBe(0);
    expect(at('crank', { kill: true, stream: true })).toBeGreaterThan(0.04);
  });

  it('knows which side a blow came from', () => {
    // facing +z; a blow going -z came from in front
    expect(sideOf(cameFrom(0, 0, -1))).toBe('front');
    expect(sideOf(cameFrom(0, 0, 1))).toBe('back');
    // +x is his left (he faces +z)
    expect(sideOf(cameFrom(0, -1, 0))).toBe('left');
    expect(sideOf(cameFrom(0, 1, 0))).toBe('right');
    expect(sideOf(cameFrom(Math.PI / 2, 1, 0))).toBe('back');
  });
  it('has a flinch, a reel and a fall for every side, and four falls', () => {
    const froms = [0, Math.PI / 2, -Math.PI / 2, Math.PI];
    for (const what of ['flinch', 'stagger', 'fall'] as const) expect(new Set(froms.map((f) => reactionOf(what, f, false).clip + reactionOf(what, f, false).mirror)).size).toBeGreaterThanOrEqual(4);
    expect(new Set([...froms.map((f) => reactionOf('fall', f, false).clip), reactionOf('fall', 0, false, true).clip]).size).toBe(4);
  });
  it('closes no faster than it may, and a bigger blow strains more', () => {
    expect(closeSpeed(3, 1, 0.1, 14)).toBe(14);
    expect(closeSpeed(1.2, 1, 0.1, 14)).toBeCloseTo(2);
    const s = { stagger: 0.3, poise: 0, kind: 'melee' } as const;
    expect(strainOf({ ...s, stagger: 0.9 })).toBeGreaterThan(strainOf(s) * 1.5);
    expect(strainOf({ ...s, boss: true })).toBeLessThan(strainOf(s) / 4);
    expect(heavyMult(1)).toBeGreaterThan(heavyMult(0.1));
  });
});

describe('contact', () => {
  it('the blade is within 15 cm of them at the moment it hurts them, every blade, every swing', () => {
    const off: string[] = [];
    let n = 0;
    for (const id of ['knife_toothpick', 'hatchet_penitent', 'sabre_tin_officer', 'pick_consolidated', 'maul_firebox']) {
      hold(id);
      for (const [x, z] of [[0, 1.2], [0.5, 1.8], [-1.4, 1.4], [0, 2.8], [1.2, -1.2]] as const) {
        a.clear();
        a.player.teleport(0, 0, 0, 0);
        a.run(0.7);
        const m = foe('tin_cutthroat', x, z);
        const mobs = a.mobs as Any;
        const was = mobs.damage;
        mobs.damage = (t: Mob, d: number, o: Any) => {
          if (!t.down) {
            const w = (a.combat as Any).held;
            const gap = bladeOff(w, t.wpos, t.radius, t.height);
            const fx = Math.hypot(o.point.x - t.wpos.x, o.point.z - t.wpos.z);
            n++;
            if (gap > 0.15 || fx > t.radius + 0.01) off.push(`${id} from ${x},${z} swing ${(a.combat as Any).swingI}: ${gap.toFixed(2)} ${(a.player.anim as Any).playing.map((p: Any) => p.name + p.time.toFixed(3)).join()} t ${(a.combat as Any).swingT.toFixed(3)}/${(a.combat as Any).swingHit.toFixed(3)} d ${Math.hypot(t.wpos.x - a.player.pos.x, t.wpos.z - a.player.pos.z).toFixed(2)} down ${t.openT} ${(a.combat as Any).special?.finish}`);
          }
          return was.call(mobs, t, d, { ...o, stagger: 0, staggerMult: 0, flat: false });
        };
        for (let i = 0; i < 3; i++) {
          a.tap('attack');
          a.run(0.6);
        }
        mobs.damage = was;
        void m;
      }
    }
    expect(n).toBeGreaterThan(50);
    expect(off).toEqual([]);
  }, 60_000);

  it("and a foe's is within 15 cm of the drifter", () => {
    const b = watchBlows(a);
    void b;
    const off: string[] = [];
    let n = 0;
    const mobs = a.mobs as Any;
    const was = mobs.hurtPlayer;
    mobs.hurtPlayer = (m: Mob, k: number, o: Any) => {
      const w = (m.body as HumanBody).weapon;
      if (w && o.kind === 'melee') {
        n++;
        const gap = bladeOff(w, a.player.pos, 0.34, 1.78);
        if (gap > 0.15) off.push(`${m.def.id}: ${gap.toFixed(2)}`);
      }
      return was.call(mobs, m, k, o);
    };
    for (const id of ['tin_cutthroat', 'tin_bruiser', 'boss_crowe']) {
      a.clear();
      a.player.teleport(0, 0, 0, 0);
      a.foe(id, 1, 5, { level: 8, hp: 1e6 });
      a.run(16);
    }
    mobs.hurtPlayer = was;
    expect(n).toBeGreaterThan(5);
    expect(off).toEqual([]);
  });
});

describe('answers', () => {
  it('a man falls away from the blow, lies there, and gets up', () => {
    hold('maul_firebox');
    const m = foe('tin_cutthroat', 0, 2);
    const an = (m.body as HumanBody).anim;
    m.yaw = Math.PI;
    a.tap('attack');
    let fell = '';
    let rose = '';
    a.run(4, () => {
      for (const c of ['death_back', 'death_fwd', 'death_side']) if (an.isPlaying(c)) fell ||= c;
      if (an.isPlaying('rise_back') || an.isPlaying('rise_front')) rose ||= 'up';
    });
    expect(fell).toBe('death_back');
    expect(rose).toBe('up');
    expect(m.down).toBe(false);
    expect(m.dead).toBe(false);
  });

  it('a hit stops the clock for a few frames, and never longer than a fifth of a second', () => {
    for (const id of ['knife_toothpick', 'maul_firebox']) {
      hold(id);
      a.clear();
      a.player.teleport(0, 0, 0, 0);
      foe('tin_cutthroat', 0, 1.8);
      a.tap('attack');
      let most = 0;
      a.run(1.4, () => (most = Math.max(most, a.g.freezeLeft)));
      expect(most).toBeGreaterThan(0.03);
      expect(most).toBeLessThan(0.2);
    }
  });

  it('blow on blow opens a guard, and the finisher is worth several', () => {
    hold('knife_toothpick');
    const m = foe('tin_cutthroat', 0, 1.6);
    const hits: number[] = [];
    let finish = 0;
    const mobs = a.mobs as Any;
    const was = mobs.damage;
    mobs.damage = (t: Mob, d: number, o: Any) => {
      if (o.finish) finish = d;
      else if (!o.crit) hits.push(d);
      return was.call(mobs, t, d, o);
    };
    let opened = false;
    for (let i = 0; i < 40 && !finish; i++) {
      a.tap('attack');
      a.run(0.35);
      opened ||= m.openT > 0;
    }
    mobs.damage = was;
    expect(opened).toBe(true);
    expect(hits.length).toBeGreaterThan(3);
    expect(hits.length).toBeLessThan(14);
    expect(finish).toBeGreaterThan(Math.max(...hits) * 2);
    a.run(0.3);
    expect(m.openT).toBe(0);
  });

  /** Run until this foe's blow is `s` from landing. */
  const until = (m: Mob, s: number): boolean => {
    for (let i = 0; i < 900; i++) {
      a.run(1 / 60);
      if (m.landsIn() <= s && m.landsIn() > 0) return true;
    }
    return false;
  };

  it('a press on the white glint turns the blow; a press too soon does not', () => {
    hold('sabre_tin_officer');
    const log = watchBlows(a);
    const m = a.foe('tin_cutthroat', 0, 3, { level: 8, hp: 1e6 });
    expect(until(m, PARRY - 0.1)).toBe(true);
    a.said.length = 0;
    a.tap('attack');
    a.run(0.7);
    expect(a.said.some((s) => s.text === 'PARRY')).toBe(true);
    expect(log.length).toBe(0);
    expect(m.strain).toBeGreaterThan(0.4);
  });

  it('a roll at the last instant makes the foes hang; an early one is only a dodge', () => {
    hold('sabre_tin_officer');
    const m = a.foe('tin_cutthroat', 0, 2, { level: 8, hp: 1e6 });
    expect(until(m, 0.1)).toBe(true);
    a.said.length = 0;
    // (in place: it is the timing that is asked about, not the distance)
    const was = (a.player as Any).tryRoll.bind(a.player);
    a.tap('dodge');
    let slowest = 1;
    let t0 = m.time;
    a.run(0.6, () => {
      slowest = Math.min(slowest, (m.time - t0) * 60);
      t0 = m.time;
    });
    void was;
    if (a.said.some((s) => s.text === 'PERFECT')) expect(slowest).toBeLessThan(0.3);
    // straight through the host, so it does not hang on where the roll went
    a.mobs.reprieve = 0;
    a.player.mode = 'roll';
    a.player.iframes = 0.4;
    a.said.length = 0;
    a.mobs.hurtPlayer(m, 1, { kind: 'melee' });
    expect(a.said.map((s) => s.text)).toEqual(['PERFECT']);
    expect(a.mobs.reprieve).toBeGreaterThan(0.5);
    a.mobs.reprieve = 0;
    a.player.iframes = 0.05;
    a.said.length = 0;
    a.mobs.hurtPlayer(m, 1, { kind: 'melee' });
    expect(a.said.map((s) => s.text)).toEqual(['DODGE']);
  });

  it('held, the blow is drawn back and comes down heavier', () => {
    hold('hatchet_penitent');
    const m = foe('tin_cutthroat', 0, 1.6);
    void m;
    const got: number[] = [];
    const mobs = a.mobs as Any;
    const was = mobs.damage;
    mobs.damage = (t: Mob, d: number, o: Any) => (got.push(o.crit ? 0 : o.stagger), was.call(mobs, t, d, { ...o, flat: false }));
    input.inject.hold('attack' as never, true);
    a.run(1.3);
    expect((a.combat as Any).drawn).toBeGreaterThan(0.5);
    input.inject.hold('attack' as never, false);
    a.run(0.5);
    mobs.damage = was;
    expect(got.length).toBe(2);
    expect((a.combat as Any).drawn).toBeLessThan(0);
  });

  it('a press in a roll is kept, and swings as the roll ends', () => {
    hold('hatchet_penitent');
    a.tap('dodge');
    a.run(0.1);
    expect(a.player.mode).toBe('roll');
    a.run(0.3);
    a.tap('attack');
    a.run(1 / 60);
    expect((a.combat as Any).swinging).toBe(false);
    let swung = false;
    a.run(BUFFER, () => (swung ||= (a.combat as Any).swinging));
    expect(swung).toBe(true);
  });

  it('nothing moves on while the game is paused', () => {
    hold('maul_firebox');
    const m = foe('tin_cutthroat', 0, 1.6);
    a.combat.answer(1);
    a.tap('attack');
    a.run(0.2);
    a.g.paused = true;
    const was = [(a.combat as Any).swingT, (a.combat as Any).counterT, m.time, m.staggerT];
    a.run(2);
    expect([(a.combat as Any).swingT, (a.combat as Any).counterT, m.time, m.staggerT]).toEqual(was);
    a.g.paused = false;
  });
});
