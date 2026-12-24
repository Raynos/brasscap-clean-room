// The roadside at work, on a stand-in for the game: it begins only when the
// stage is free, brings nobody on in plain sight, leaves nobody behind, lets
// Amos go again, and keeps what was decided.
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bringTown } from '../../chars/folk/town';
import { bus } from '../../core/events';
import type { Game } from '../game';
import { Road } from './road';

vi.mock('../../audio', () => ({ audio: { loop: () => ({ setPos() {}, stop() {}, setVol() {}, setPitch() {} }) } }));
afterEach(() => bus.clear());
// (nobody is made before the town's clothes are in, or have failed to come)
beforeAll(() => bringTown(true));

interface Foe { def: { id: string }; pos: THREE.Vector3; wpos: THREE.Vector3; dead: boolean; gone: boolean; leaving: boolean; aggro: boolean; hp: number; maxHp: number; setAggro(on: boolean): void; body: { fall(): void }; [k: string]: unknown }

function game(step: [string, number], x: number, z: number, y = 250, ready = false) {
  const flags: Record<string, unknown> = {};
  const [id, objective] = step;
  const foes: Foe[] = [];
  const said: string[] = [];
  const amos = { dist: 4, pos: new THREE.Vector3(x + 2, y, z), led: null as unknown, anim: { play: vi.fn(), stop: vi.fn() } };
  const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500);
  const panels = { isOpen: false, openAside: vi.fn() };
  const story = { director: { scene: null as unknown }, bark: (l: string) => said.push(l), later: (_: number, f: () => void) => f() };
  const use = new Map<string, { enabled(): boolean; use(): void }>();
  const state = { dead: false, money: 20, level: 3, save: { flags, playSeconds: 1, quests: {} }, getFlag: (k: string) => flags[k], setFlag: (k: string, v: unknown) => (flags[k] = v), addMoney: (n: number) => (state.money + n < 0 ? false : ((state.money += n), true)), gainXp: vi.fn() };
  const g = {
    state, story, player: { pos: new THREE.Vector3(x, y, z) },
    terrain: { heightAt: () => y }, physics: { groundY: () => y, lineOfSight: () => true },
    gfx: { scene: new THREE.Scene(), camera: cam }, cam: { shake: vi.fn() }, vfx: { dust: vi.fn() }, sound: { cue: vi.fn() }, hud: { number: vi.fn() }, pickups: { drop: vi.fn() },
    extras: { happenings: { run: null }, containers: { settle: vi.fn() } },
    rpg: { panels, npcs: { get: () => amos }, interact: { add: (i: { id: string; enabled(): boolean; use(): void }) => use.set(i.id, i) }, quests: { stateOf: (q: string) => (q < id ? 'done' : q !== id ? 'locked' : ready ? 'ready' : 'active'), objectiveIndex: () => objective } },
    mobs: {
      list: foes, inCombat: false, campNear: () => false,
      spawn: (def: string, fx: number, fy: number, fz: number) => {
        const p = new THREE.Vector3(fx, fy, fz);
        const m: Foe = { def: { id: def }, pos: p, wpos: p, dead: false, gone: false, leaving: false, aggro: false, hp: 10, maxHp: 10, setAggro(on) { m.aggro = on; }, body: { fall() {} } };
        foes.push(m);
        return m;
      },
      dismiss: (m: Foe) => (m.leaving = true), despawn: (m: Foe) => (m.gone = true),
    },
  };
  /** The lens three metres behind the drifter, looking that way (0 = south). */
  const look = (yaw: number) => {
    const p = g.player.pos;
    cam.position.set(p.x - Math.sin(yaw) * 3, p.y + 2, p.z - Math.cos(yaw) * 3);
    cam.lookAt(p.x + Math.sin(yaw) * 10, p.y + 1, p.z + Math.cos(yaw) * 10);
    cam.updateMatrixWorld();
  };
  look(0.8);
  const road = new Road(g as unknown as Game);
  const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) road.update(0.1); };
  return { g, road, run, look, foes, said, flags, amos, use };
}
const RUSTLERS: [number, number] = [209, 142];

describe('the ambush on the way home', () => {
  it('waits while a scene, a talk or a fight has the stage', () => {
    for (const hold of [(w: ReturnType<typeof game>) => (w.g.story.director.scene = {}), (w: ReturnType<typeof game>) => (w.road.busy = () => true), (w: ReturnType<typeof game>) => (w.g.mobs.inCombat = true), (w: ReturnType<typeof game>) => (w.g.rpg.panels.isOpen = true)]) {
      const w = game(['mq02', 5], ...RUSTLERS);
      hold(w);
      w.run(1);
      expect(w.foes).toEqual([]);
      expect(w.flags['road:amos_rustlers']).toBeUndefined();
    }
  });
  it('lets a line of the story be said to its end', () => {
    const w = game(['mq02', 5], ...RUSTLERS);
    const barks: unknown[] = [{ id: '2.26' }];
    Object.assign(w.g.story, { barks });
    w.run(1);
    expect(w.foes).toEqual([]);
    barks.length = 0;
    w.run(0.5);
    expect(w.foes.length).toBe(2);
  });
  it('comes on no other step', () => {
    for (const step of [['mq02', 4], ['mq03', 3], ['mq04', 0]] as [string, number][]) {
      const w = game(step, ...RUSTLERS);
      w.run(1);
      expect(w.foes).toEqual([]);
    }
  });
  it('brings two from where nobody looks, Amos down and then let go, once', () => {
    const w = game(['mq02', 5], ...RUSTLERS);
    w.run(0.5);
    expect(w.foes.length).toBe(2);
    for (const m of w.foes) {
      const v = m.pos.clone().setY(251.2).project(w.g.gfx.camera);
      expect(v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1).toBe(true);
      expect(m.aggro).toBe(true);
    }
    expect(w.said).toEqual(['62.12', '102.05']);
    expect(w.amos.led).toBeTypeOf('function');
    w.foes.forEach((m) => (m.dead = true));
    w.run(0.3);
    expect(w.amos.led).toBeNull();
    expect(w.said.at(-1)).toBe('102.06');
    w.run(2);
    expect(w.foes.length).toBe(2);
  });
  it('sends home whoever is out of reach, and whoever is still about after a minute', () => {
    const w = game(['mq02', 5], ...RUSTLERS);
    w.run(0.5);
    w.foes[0]!.pos.x -= 60;
    w.run(0.3);
    expect(w.foes[0]!.leaving).toBe(true);
    expect(w.foes[1]!.leaving).toBe(false);
    w.run(75);
    expect(w.foes.every((m) => m.leaving)).toBe(true);
    expect(w.amos.led).toBeNull();
  });
});

describe('a choice by the road', () => {
  const seller = () => {
    const w = game(['mq03', 0], 285, 60);
    w.look(Math.PI); // (back to him while he is set down)
    w.run(0.5);
    w.g.player.pos.z = 77;
    w.run(0.5);
    const it = w.use.get('road:map_seller')!;
    expect(it.enabled()).toBe(true);
    it.use();
    const [, , choices] = w.g.rpg.panels.openAside.mock.calls[0]! as [string, unknown, { label: string; choose(): void }[]];
    return { w, it, choices };
  };
  it('offers what can be paid and what is known, and is made once', () => {
    const { w, it, choices } = seller();
    expect(choices.map((c) => c.label)).toEqual(['Pay $10', 'Not today']);
    choices[1]!.choose();
    expect(w.flags['road:map_seller']).toBeUndefined();
    expect(it.enabled()).toBe(true);
    choices[0]!.choose();
    expect([w.g.state.money, w.flags['road:map_seller'], w.flags['road:map']]).toEqual([10, 'bought', 1]);
    expect(it.enabled()).toBe(false);
  });
  it('knows whose map it is, for whoever read the cart', () => {
    const w = game(['mq03', 0], 285, 60);
    w.flags['road:amos_cart'] = 'took';
    w.look(Math.PI);
    w.run(0.5);
    w.use.get('road:map_seller')!.use();
    const choices = w.g.rpg.panels.openAside.mock.calls[0]![2] as { label: string; choose(): void }[];
    choices[1]!.choose();
    expect([w.g.state.money, w.flags['road:map_seller'], w.flags['road:map']]).toEqual([20, 'shamed', 1]);
  });
  it('nobody is made for a drifter down a mine under them', () => {
    const w = game(['mq03', 0], 285, 60);
    w.look(Math.PI);
    w.g.player.pos.y = 60;
    w.run(1);
    expect(w.use.get('road:map_seller')!.enabled()).toBe(false);
  });
  it('nobody is set down in plain sight', () => {
    const w = game(['mq03', 0], 285, 60);
    w.look(0);
    w.run(1);
    expect(w.use.get('road:map_seller')!.enabled()).toBe(false);
  });
});

describe('the dead man', () => {
  it('lies there, and gets up when somebody bends over him', () => {
    const w = game(['mq05', 9], 151, 165, 250, true);
    w.look(0);
    w.run(0.5);
    expect(w.foes.length).toBe(1);
    expect([w.foes[0]!.down, w.foes[0]!.blind, w.foes[0]!.aggro]).toEqual([true, true, false]);
    w.g.player.pos.z = 121.5;
    w.run(0.5);
    expect(w.foes[0]!.aggro).toBe(true);
    expect(w.foes[0]!.staggerT).toBeLessThan(1);
    expect(w.foes.length).toBeGreaterThan(1);
    expect(w.said).toContain('102.41');
  });
});
