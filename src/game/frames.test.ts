// The game goes at whatever rate the screen does: 20 frames a second on an old
// phone, 60 where it was made, 140 on a desk. The main things are played here at
// five rates by the real buttons, and must come to the same at each. (Amos stood
// for good at 60 because his walk was only ever tried at 30: the followers'
// walk has its own five rates in src/story/walk.test.ts.)
// Not fixed steps: the game steps once a frame, by the frame (game.ts `advance`,
// at most 0.05 s: under 20 a second it goes slower instead). Rapier is stepped
// once a frame too, always by 1/60, but moves nothing by itself: every body in
// it is still, or put where the game says.
import * as THREE from 'three';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { roofArc } from '../../tools/look/roof';
import { input } from '../input';
import { arena, type Arena } from './arena.node';
import { Physics } from '../physics/physics';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const RATES = [20, 30, 60, 120, 240] as const;
const Y = 20;
const [X, Z] = [0.3, 0.7];
const got: Record<string, number[]> = {};
/** `what` at each rate, all within `give` of the one at 60 (a share of it, or `abs`: as it is). */
function same(what: string, v: number[], give: number, abs = false): void {
  got[what] = v;
  if (process.env.FRAMES) return;
  const at60 = v[2]!;
  expect(Math.abs(at60), `${what}: nothing came of it at any rate`).toBeGreaterThan(0.001);
  v.forEach((x, i) => expect(Math.abs(x - at60), `${what} at ${RATES[i]} frames a second: ${x.toFixed(3)}, and ${at60.toFixed(3)} at 60`).toBeLessThanOrEqual(abs ? give : Math.abs(at60) * give));
}
const each = async (f: (fps: number) => Promise<number> | number): Promise<number[]> => {
  const out: number[] = [];
  for (const fps of RATES) out.push(await f(fps));
  return out;
};
const fields = new Map<number, Arena>();
async function field(fps: number): Promise<Arena> {
  let a = fields.get(fps);
  if (!a) {
    a = await arena({ fps, level: 20, floor: Y });
    a.state.damage = () => 0;
    a.state.inv.capacity = 60;
    fields.set(fps, a);
  }
  a.clear();
  for (const k of ['jump', 'sprint', 'attack', 'dynamite'] as const) input.inject.hold(k as never, false);
  a.player.mode = 'move';
  // (not on the seam of two triangles: a body set down right on one can lose its first step)
  a.player.teleport(X, Y, Z, 0);
  a.cam.yaw = 0;
  a.cam.pitch = 0;
  a.run(1);
  return a;
}
const hold = (a: Arena, id: string): void => {
  if (!a.state.inv.has(id)) a.state.giveItem(id, 1);
  a.state.equip(id);
  a.run(1);
};
afterAll(() => {
  if (process.env.FRAMES) for (const [k, v] of Object.entries(got)) console.log('FRAMES', k.padEnd(34), v.map((x) => x.toFixed(3).padStart(8)).join(' '));
});

describe('the drifter', () => {
  it('jumps as high, and is as long in the air', async () => {
    const air: number[] = [];
    const high = await each(async (fps) => {
      const a = await field(fps);
      let top = 0, up = 0, down = 0;
      input.inject.hold('jump', true);
      a.run(1.5, (t) => {
        top = Math.max(top, a.player.pos.y - Y);
        if (!up && !a.player.grounded) up = t;
        if (up && !down && a.player.grounded) down = t;
      });
      air.push(down - up);
      return top;
    });
    same('jump, m', high, 0.01);
    same('jump, s in the air', air, 0.055, true);
  });
  it('a jump let go early is as short', async () => {
    same('short hop, m', await each(async (fps) => {
      const a = await field(fps);
      let top = 0;
      input.inject.hold('jump', true);
      a.run(0.1);
      input.inject.hold('jump', false);
      a.run(1, () => (top = Math.max(top, a.player.pos.y - Y)));
      return top;
    }), 0.12);
  });
  it('sprints as far in three seconds', async () => {
    same('sprint 3 s, m', await each(async (fps) => {
      const a = await field(fps);
      input.inject.hold('sprint', true);
      input.inject.move(0, 1);
      a.run(3);
      input.inject.move(0, 0);
      return a.player.pos.z - Z;
    }), 0.02);
  });
  it('never sinks through the floor he came down on, not for a frame', async () => {
    // (on a floor that is a box, as a roof's is: there the controller let him through now and then)
    const low = await each(async (fps) => {
      let low = 0;
      for (const sprint of [false, true]) for (const high of [3.6, 3.67, 3.74]) {
        const { frames, strike } = await roofArc(fps, sprint, high, sprint ? 0.37 : 0);
        for (const f of frames.slice(strike)) low = Math.min(low, f.y);
      }
      return low;
    });
    got['lowest under the floor, m'] = low;
    for (const [i, y] of low.entries()) expect(y, `at ${RATES[i]} frames a second`).toBeGreaterThan(-0.005);
  });
  it('rolls as far', async () => {
    same('roll, m', await each(async (fps) => {
      const a = await field(fps);
      let sum = 0;
      for (let k = 0; k < 12; k++) {
        const yaw = (k * Math.PI) / 6 + 0.05;
        a.player.teleport(X + k * 0.37, Y, Z + k * 0.21, yaw);
        a.cam.yaw = yaw;
        a.run(1.5);
        const { x, z } = a.player.pos;
        a.tap('dodge');
        a.run(1.2);
        sum += Math.hypot(a.player.pos.x - x, a.player.pos.z - z);
      }
      return sum / 12;
    }), 0.03);
  });
  it('is knocked back as far, and lunges as far', async () => {
    // (the mean of twelve ways: on the seam of two triangles Rapier now and then keeps a body where it is for a step, at any rate alike)
    const sent = (fps: number, push: (a: Arena, yaw: number) => void) => field(fps).then((a) => {
      let sum = 0;
      for (let k = 0; k < 12; k++) {
        const yaw = (k * Math.PI) / 6 + 0.05;
        a.player.teleport(X + k * 0.37, Y, Z + k * 0.21, yaw);
        a.run(0.5);
        const { x, z } = a.player.pos;
        push(a, yaw);
        a.run(1.2);
        sum += Math.hypot(a.player.pos.x - x, a.player.pos.z - z);
      }
      return sum / 12;
    });
    same('knocked back at 9 m/s, m', await each((fps) => sent(fps, (a, yaw) => a.player.impulse.set(Math.sin(yaw) * 9, 0, Math.cos(yaw) * 9))), 0.05);
    same('a lunge at 12 m/s, m', await each((fps) => sent(fps, (a) => (a.player.lunge = 12))), 0.08);
  });
  it('a held trigger fires as often', async () => {
    for (const id of ['rev_navy', 'rev_peacemaker', 'lever_express']) {
      same(`${id}, shots in 10 s`, await each(async (fps) => {
        const a = await field(fps);
        hold(a, id);
        let shots = 0;
        const c = a.combat as Any;
        const shoot = c.shoot;
        c.shoot = (...x: unknown[]) => (shots++, shoot.apply(c, x));
        a.combat.setStance('gun');
        a.run(1);
        const mag = a.state.weapon('ranged')!.mag ?? 6;
        shots = 0;
        input.inject.hold('attack' as never, true);
        a.run(10, () => { c.clips[id] = mag; });
        input.inject.hold('attack' as never, false);
        delete c.shoot;
        return shots;
      }), 1, true);
    }
  });
  it('a stick of dynamite comes down in the same place', async () => {
    const T: number[] = [];
    same('thrown 15 m, lands at, m', await each(async (fps) => {
      const a = await field(fps);
      const m = a.mobs as Any;
      m.bomb(null, new THREE.Vector3(0, Y + 1.5, 0), new THREE.Vector3(0, Y, 15), 5, 4, 1, 1);
      const b = m.bombs.find((x: Any) => x.live);
      let first = 0, at = 0;
      let vz = b.vel.z;
      a.run(4, (t) => {
        if (!first && b.vel.z !== vz) (first = t), (at = b.pos.z);
        vz = b.vel.z;
      });
      T.push(b.pos.z);
      return at;
    }), 0.005);
    same('and lies at, m', T, 0.01);
  });
});

describe('the mare', () => {
  it('comes to the same speed, and jumps the same', async () => {
    const top: number[] = [], high: number[] = [], long: number[] = [];
    const far = await each(async (fps) => {
      vi.stubGlobal('location', { search: '?horse', href: 'http://localhost/', hash: '' });
      const a = await arena({ fps, level: 20, floor: Y });
      const { Horse } = await import('./horse');
      a.g.train = { riding: null, driving: false, vehicles: [] };
      a.g.rpg.interact.add = () => () => {};
      const h: Any = (a.g.horse = new Horse(a.g));
      const mobs = a.g.mobs.update.bind(a.g.mobs);
      a.g.mobs.update = (dt: number) => (mobs(dt), h.update(dt));
      h.warp(0, Y, -100, 0);
      h.sit();
      a.run(1);
      const z0 = h.pos.z;
      input.inject.hold('sprint', true);
      input.inject.move(0, 1);
      a.run(5);
      top.push(h.speed);
      const z1 = h.pos.z;
      let up = 0, was = h.pos.z, off = 0, on = 0;
      a.tap('jump');
      a.run(1.6, () => {
        up = Math.max(up, h.pos.y - Y);
        if (!off && !h.grounded) off = was;
        if (off && !on && h.grounded) on = h.pos.z;
        was = h.pos.z;
      });
      high.push(up);
      long.push(on - off);
      input.inject.hold('sprint', false);
      input.inject.move(0, 0);
      vi.unstubAllGlobals();
      return z1 - z0;
    });
    same('mare, 5 s flat out, m', far, 0.02);
    same('mare, top speed, m/s', top, 0.02);
    same('mare, jump, m', high, 0.01);
    same('mare, jump, long, m', long, 0.08);
  }, 900_000);
});

describe('the foes', () => {
  it('walk as fast, are shoved as far, fall as fast', async () => {
    same('a rustler, 3 s, m', await each(async (fps) => {
      const a = await field(fps);
      const m = a.foe('rustler', 0, 40, { idle: true }) as Any;
      m.brain = { think: () => m.move(0, -1, 4) };
      a.run(3);
      return 40 - m.pos.z;
    }), 0.03);
    same('a rustler shoved at 9 m/s, m', await each(async (fps) => {
      const a = await field(fps);
      const m = a.foe('rustler', 0, 20, { idle: true }) as Any;
      a.run(0.3);
      const z = m.pos.z;
      m.push.set(0, 0, 9);
      a.run(1.5);
      return m.pos.z - z;
    }), 0.01);
    same('a rustler 5 m up, s to the ground', await each(async (fps) => {
      const a = await field(fps);
      const m = a.foe('rustler', 0, 20, { idle: true }) as Any;
      a.run(0.3);
      m.pos.y = Y + 5;
      m.vel.y = 0;
      const t0 = a.real;
      let down = 0;
      a.run(2, (t) => { if (!down && m.pos.y < Y + 0.05) down = t - t0; });
      return down;
    }), 0.055, true);
  });
  it('shoot, spit and bleed as much', async () => {
    same('a burst of 6, s', await each(async (fps) => {
      const a = await field(fps);
      const m = a.foe('rustler_gun', 0, 15, { idle: true }) as Any;
      const at: number[] = [];
      m.fireShot = () => at.push(a.real);
      m.attack({ kind: 'shot', windup: 0.5, recover: 0.5, shots: 6, interval: 0.12, spread: 2, mult: 1 });
      a.run(3);
      return at.length === 6 ? at[5]! - at[0]! : -at.length;
    }), 0.055, true);
    same('a gob spat 12 m, m', await each(async (fps) => {
      const a = await field(fps);
      const m = a.foe('rustler', 0, 60, { idle: true }) as Any;
      const M = a.mobs as Any;
      M.spit(m, new THREE.Vector3(-20, Y + 2, 0), new THREE.Vector3(0, 6, 12), 1, 1, 12);
      const s = M.spits.find((x: Any) => x.live);
      let z = 0;
      a.run(3, () => { if (s.live) z = s.pos.z; });
      return z;
    }), 0.05);
    same('bleeds 100 over 5 s', await each(async (fps) => {
      const a = await field(fps);
      const m = a.foe('rustler', 0, 20, { idle: true, hp: 1000 }) as Any;
      m.bleed = 100;
      m.bleedT = 5;
      m.dripT = 1;
      a.run(7);
      return 1000 - m.hp;
    }), 0.02);
  });
  it('two of them in earnest strike as often in a minute', async () => {
    same('blows begun in 60 s', await each(async (fps) => {
      const a = await field(fps);
      const two = [a.foe('rustler_gun', 0, 14, { hp: 1e6 }), a.foe('rustler', 3, 10, { hp: 1e6 })];
      a.run(60);
      return two.reduce((n, m) => n + m.attacks, 0);
    }), 0.25);
  }, 900_000);
});

describe('the train', () => {
  it('has come as far from a stand', async () => {
    same('train, 12 s from a stand, m', await each(async (fps) => {
      vi.stubGlobal('location', { search: '' });
      const ph = await Physics.create();
      const { Player } = await import('./player');
      const { Train } = await import('./train');
      const pl = new Player(ph, new THREE.Scene());
      const nop = () => {};
      const g = {
        physics: ph, player: pl, terrain: { heightAt: () => -50 }, gfx: { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() },
        world: { rail: { portals: [], spans: [], kindAt: () => 'open' } },
        cam: { yaw: 0, shake: nop, fovPunch: 0, director: { carry: nop } }, vfx: { burst: nop, dust: nop }, sound: { cue: nop },
        rpg: { interact: { add: nop, get: () => ({}) } }, state: { getFlag: () => 0 }, time: 0,
      };
      const tr = new Train(g as Any);
      tr.scripted = true;
      tr.quiet = true;
      tr.jump(300);
      tr.speed = 0;
      tr.hold('story', 12);
      const s0 = tr.s;
      (tr as Any).rolling.update = nop;
      for (let i = 0; i < 12 * fps; i++) (tr.pre(1 / fps), tr.update(1 / fps), ph.step());
      vi.unstubAllGlobals();
      return tr.s - s0;
    }), 0.02);
  }, 900_000);
});
