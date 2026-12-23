// A kill pays once, however it is come by; and what cannot be hurt cannot be
// cut. (A knife in shielded Bess at one health paid four times over and left
// her standing at -27: the wound took its health past the shield.)
import * as THREE from 'three';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { arena, type Arena } from './arena.node';
import type { Mob } from './mobs/mob';

let a: Arena;
const kills: number[] = [];
const pay: number[] = [];

beforeAll(async () => {
  a = await arena({ level: 20, gear: ['knife_toothpick'] });
  a.state.damage = () => 0;
  bus.on('enemy:killed', (e) => kills.push(e.uid));
  a.mobs.onDrops = (m) => void pay.push(m.uid);
}, 900_000);

beforeEach(() => {
  a.clear();
  a.player.teleport(0, 0, 0, 0);
  a.cam.yaw = 0;
  a.cam.pitch = 0;
  a.combat.setStance('melee');
  a.run(12); // (the knife is back in the hand)
  kills.length = pay.length = 0;
});

const times = (m: Mob): [number, number] => [kills.filter((u) => u === m.uid).length, pay.filter((u) => u === m.uid).length];
const north = new THREE.Vector3(0, 0, 1);

describe('an open wound', () => {
  it('is not opened by a throw that was turned: shielded Bess loses nothing and pays nothing', () => {
    const b = a.foe('boss_bess', 0, 8, { idle: true, level: 11 });
    b.setInvulnerable(true);
    b.hp = 1;
    // (that it reached her at all: iron rings and sparks fly, for no word says so)
    const vfx = (a.mobs as unknown as { vfx: { clang: (...x: unknown[]) => void } }).vfx;
    const rang = vi.fn();
    vfx.clang = rang;
    a.tap('skill2');
    a.run(8);
    expect(rang).toHaveBeenCalled();
    expect(a.said.map((s) => s.text)).not.toContain('IMMUNE');
    expect(b.bleeding).toBe(false);
    expect(b.hp).toBe(1);
    expect(b.dead).toBe(false);
    expect(times(b)).toEqual([0, 0]);
  });

  it('waits behind a shield raised after it, and kills once when the shield is down', () => {
    const b = a.foe('boss_bess', 0, 8, { idle: true, level: 11 });
    b.hp = 5;
    b.cut(400, 4);
    b.setInvulnerable(true);
    a.run(6);
    expect(b.hp).toBe(5);
    expect(times(b)).toEqual([0, 0]);
    b.setInvulnerable(false);
    a.run(6);
    expect(b.dead).toBe(true);
    expect(b.hp).toBe(0);
    expect(times(b)).toEqual([1, 1]);
  });
});

describe('a kill pays exactly once', () => {
  const ways: [string, (m: Mob) => void][] = [
    ['a blade', (m) => void a.mobs.damage(m, 1e5, { dir: north, kind: 'melee' })],
    ['a bullet', (m) => void a.mobs.damage(m, 1e5, { dir: north, kind: 'bullet' })],
    ['a blast', (m) => void a.mobs.damage(m, 1e5, { dir: north, kind: 'blast' })],
    ['a wound', (m) => m.cut(1e5, 2)],
    [
      'a wound and a bullet in the same moment, and more after',
      (m) => {
        m.cut(1e5, 4);
        a.run(1);
        for (let i = 0; i < 3; i++) a.mobs.damage(m, 1e5, { dir: north, kind: 'bullet' });
        m.cut(1e5, 4);
      },
    ],
  ];
  for (const [name, kill] of ways)
    it(`by ${name}`, () => {
      for (const id of ['tin_cutthroat', 'boss_bess', 'vulture']) {
        const m = a.foe(id, 0, 9, { idle: true, level: 11 });
        kill(m);
        a.run(6);
        expect(m.dead, id).toBe(true);
        expect(m.hp, id).toBe(0);
        expect(times(m), id).toEqual([1, 1]);
      }
    });
});
