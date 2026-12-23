// Lariat Lou: his rope can be slipped, it drags whoever it finds, and he can be put out of the saddle and gets back into it.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';
import type { Mob } from './mob';
import { HAND, LouRope } from '../lou';

const ROPE = { kind: 'rope', windup: 1.1, fly: 0.45, drag: 1.8, pull: 6, recover: 0.8, mult: 0.35 } as const;

describe('Lariat Lou', () => {
  let a: Arena;
  let m: Mob;
  const heal = (): void => void (a.state.save.hp = a.state.maxHp);
  beforeAll(async () => {
    a = await arena({ level: 13 });
  });
  beforeEach(() => {
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    a.player.impulse.set(0, 0, 0);
    m = a.foe('elite_lariat_lou', 0, 12);
    m.setAggro(true);
    m.alerted = true;
  });
  /** Nothing of his own accord: only what the test asks for. */
  const still = (): void => {
    a.clear();
    m = a.foe('elite_lariat_lou', 0, 12, { idle: true });
    m.setAggro(true);
  };

  it('gives a full second of rope over his head, then hauls whoever stands still', () => {
    still();
    a.run(0.5, heal);
    expect(m.attack({ ...ROPE })).toBe(true);
    const tip = new THREE.Vector3();
    let whirl = 0;
    let held = 0;
    const z0 = a.player.pos.z;
    a.run(4.5, () => {
      heal();
      const dt = 1 / 60;
      const r = m.roping(tip);
      if (r === 'whirl') whirl += dt;
      if (r === 'held') held += dt;
    });
    expect(whirl).toBeGreaterThan(0.95);
    expect(held).toBeGreaterThan(1.4);
    expect(a.player.pos.z - z0).toBeGreaterThan(3);
    expect(m.busy).toBe(false);
  });

  it('misses whoever has walked out from under it', () => {
    still();
    a.run(0.5, heal);
    m.attack({ ...ROPE });
    const tip = new THREE.Vector3();
    let held = 0;
    let moved = false;
    a.run(4, () => {
      heal();
      const r = m.roping(tip);
      if (r === 'fly' && !moved) {
        moved = true;
        a.player.teleport(3, 0, 0, 0);
      }
      if (r === 'held') held++;
    });
    expect(moved).toBe(true);
    expect(held).toBe(0);
  });

  it('comes out of the saddle, stands up beside no horse, and is up again after he whistles', () => {
    a.run(1, heal);
    expect(m.afoot).toBe(false);
    const tall = m.body.height;
    m.unseat();
    expect(m.afoot).toBe(true);
    expect(m.staggered).toBe(true);
    let up = -1;
    let sink = 0;
    const t0 = a.real;
    a.run(26, () => {
      heal();
      m.hp = m.maxHp;
      sink = Math.min(sink, m.pos.y);
      if (up < 0 && !m.afoot) up = a.real - t0;
    });
    expect(m.body.height).toBeCloseTo(tall);
    expect(up).toBeGreaterThan(7);
    expect(up).toBeLessThan(20);
    expect(sink).toBeGreaterThan(-0.3);
  });

  it('is thrown twice by what he has taken, once at each third', () => {
    let falls = 0;
    let was = false;
    const watch = (): void => {
      heal();
      if (m.afoot && !was) falls++;
      was = m.afoot;
    };
    a.run(1, watch);
    m.hp = Math.floor(m.maxHp * 0.6);
    a.run(22, watch);
    expect(falls).toBe(1);
    m.hp = Math.floor(m.maxHp * 0.3);
    a.run(22, watch);
    expect(falls).toBe(2);
  });

  it('has one loose horse: it bolts and stands, comes round a wall to a whistle, and is under Lou again', () => {
    still();
    a.run(0.5, heal);
    const horse = (m.body as unknown as { horse: { root: THREE.Object3D } }).horse.root;
    const at = new THREE.Vector3();
    m.unseat();
    a.run(8, heal);
    horse.getWorldPosition(at);
    const away = Math.hypot(at.x - m.pos.x, at.z - m.pos.z);
    expect(away).toBeGreaterThan(12);
    expect(away).toBeLessThan(28);
    a.run(1, heal);
    expect(horse.getWorldPosition(new THREE.Vector3()).distanceTo(at)).toBeLessThan(0.05);
    // a wall five metres wide between them
    const mid = at.clone().add(m.pos).multiplyScalar(0.5);
    const wall = a.g.physics.addBox(new THREE.Vector3(mid.x, 1.5, mid.z), new THREE.Vector3(2.5, 1.5, 0.2));
    m.whistle();
    let back = -1;
    const t0 = a.real;
    a.run(14, () => {
      heal();
      if (back < 0 && m.remount()) back = a.real - t0;
    });
    a.g.physics.world.removeCollider(wall, false);
    expect(back).toBeGreaterThan(1);
    expect(back).toBeLessThan(10);
    expect(m.afoot).toBe(false);
    expect(horse.position.length()).toBeLessThan(0.01);
    expect(horse.quaternion.w).toBeCloseTo(1);
  });

  it('rides down whoever his loop has just let go of, and throws one more on foot', () => {
    const kinds: string[] = [];
    let was = false;
    const watch = (): void => {
      heal();
      m.hp = m.maxHp;
      const k = (m as unknown as { cur: { kind: string } | null }).cur?.kind;
      if (k && !was) kinds.push(k);
      was = !!k;
    };
    a.run(40, watch);
    const i = kinds.indexOf('rope');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(kinds.slice(i + 1, i + 4)).toContain('charge');
    kinds.length = 0;
    m.unseat();
    a.run(6, watch);
    expect(m.afoot).toBe(true);
    expect(kinds).toContain('rope');
  });

  it('dies on foot without taking the horse with him', () => {
    a.run(1, heal);
    m.unseat();
    a.run(3, heal);
    a.g.mobs.damage(m, m.maxHp * 4, { kind: 'shot', dir: new THREE.Vector3(0, 0, 1) });
    expect(m.dead).toBe(true);
    a.run(2, heal);
    expect((m.body as unknown as { horse: { dead: boolean } }).horse.dead).toBe(false);
  });

  it("dies in the saddle the way any rider does: thrown, and the horse runs on", () => {
    a.run(1, heal);
    a.g.mobs.damage(m, m.maxHp * 4, { kind: 'shot', dir: new THREE.Vector3(0, 0, 1) });
    expect(m.dead).toBe(true);
    const b = m.body as unknown as { thrown: boolean; loose?: unknown; horse: { dead: boolean } };
    expect([b.thrown, !!b.loose, b.horse.dead]).toEqual([true, true, false]);
  });

  it('calls one hand with a rope of his own when he is first thrown, and only one', () => {
    const ropes = new LouRope(a.g);
    const kinds: string[] = [];
    let was: unknown = null;
    let most = 0;
    let last = a.real;
    const seen = new Set<number>();
    const tully = (): Mob | undefined => a.mobs.list.find((o) => o !== m && !o.dead && o.def.id === HAND.def);
    const watch = (t: number): void => {
      heal();
      m.hp = Math.max(m.hp, Math.floor(m.maxHp * 0.5));
      ropes.update(t - last);
      last = t;
      const hands = a.mobs.list.filter((o) => o.def.id === HAND.def && !o.dead);
      for (const o of hands) seen.add(o.uid);
      most = Math.max(most, hands.length);
      const o = tully();
      const cur = (o as unknown as { cur: { kind: string } | null } | undefined)?.cur ?? null;
      if (cur && cur !== was) kinds.push(cur.kind);
      was = cur;
      // (whoever plays looks at whoever comes: nobody throws from where they cannot be seen)
      if (o) a.g.cam.yaw = Math.atan2(o.wpos.x - a.player.pos.x, o.wpos.z - a.player.pos.z);
    };
    a.run(3, watch);
    expect(tully()).toBeUndefined();
    m.unseat();
    a.run(1, watch);
    expect(tully()).toBeUndefined();
    a.run(30, watch);
    expect(most).toBe(1);
    expect(kinds).toContain('rope');
    a.g.mobs.damage(tully()!, 1e5, { kind: 'shot', dir: new THREE.Vector3(0, 0, 1) });
    if (!m.afoot) m.unseat();
    a.run(12, watch);
    expect(seen.size).toBe(1);
  });

  it('rides down whoever the other one has caught', () => {
    const ropes = new LouRope(a.g);
    m.mem.chargeAt = 1e9;
    m.unseat();
    let last = a.real;
    const watch = (t: number): void => {
      heal();
      m.hp = m.maxHp;
      ropes.update(t - last);
      last = t;
    };
    a.run(6, watch);
    const o = a.mobs.list.find((q) => q !== m && q.def.id === HAND.def)!;
    for (let i = 0; i < 40 && m.afoot; i++) a.run(0.5, watch);
    m.mem.chargeAt = m.mem.ropeAt = 1e9;
    let held = false;
    const tip = new THREE.Vector3();
    for (let i = 0; i < 300 && !held; i++) a.run(0.1, (t) => (watch(t), (held ||= o.roping(tip) === 'held')));
    expect(held).toBe(true);
    a.run(0.1, watch);
    expect(m.mem.chargeAt).toBeLessThan(1e9);
  });
});
