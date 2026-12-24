import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import type { Game } from '../game';
import { newGame, PlayerState } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { CREW } from '../trainfight';
import type { ExtrasHud } from './hud';
import { carsHidden, PAYROLL, Payroll } from './payroll';

afterEach(() => bus.clear());
const car = (z: number) => ({ node: new THREE.Group(), pos: new THREE.Vector3(0, 0, z), front: 6, rear: -6 });
function fixture() {
  const state = new PlayerState(newGame());
  state.setFlag('train_owned', 1);
  const vehicles = Array.from({ length: 9 }, () => car(100));
  const camera = new THREE.PerspectiveCamera(65, 0.5, 0.1, 500);
  const guards: { wpos: THREE.Vector3; dead: boolean; blind: boolean; alerted: boolean; immune: boolean; gone: boolean }[] = [];
  const train = { vehicles, riding: null as null | typeof vehicles[number], speed: 12, scripted: false };
  const game = {
    state, player: { pos: new THREE.Vector3() }, train, gfx: { camera },
    trainFight: { crew: CREW.map(spot => ({ spot, frame: { node: vehicles[spot.car]!.node, y: 3 } })) },
    mobs: { spawn: (_: string, x: number, y: number, z: number, yaw: number, options: object) => {
      const m = { ...options, wpos: new THREE.Vector3(x, y, z), blind: false, immune: false,
        alerted: false, gone: false, dead: false, setInvulnerable(on: boolean) { this.immune = on; }, setAggro() {} };
      guards.push(m);
      return m;
    } },
    hud: { number() {} }, vfx: { glitter() {} },
    extras: { activities: {}, happenings: {}, talk: { record: vi.fn() } },
  } as unknown as Game;
  const hud = { showCard() {}, setLine() {}, setValue() {}, setUrgent() {}, countdown() {}, hideResult() {}, hideCard() {}, showResult() {} };
  const payroll = new Payroll(game, hud as unknown as ExtrasHud);
  return { state, train, guards, payroll, camera };
}

it('waits for the whole car to be out of view, then waits for the swap and checks again', () => {
  const { train, payroll, guards, camera } = fixture();
  const v = train.vehicles[5]!;
  v.pos.z = -100;
  expect(carsHidden(camera, [v])).toBe(false);
  expect(payroll.start(0)).toBe(true);
  payroll.update(1);
  expect(payroll.busy).toBe(false);
  v.pos.z = 100;
  payroll.update(1);
  expect(payroll.busy).toBe(true);
  expect(guards).toHaveLength(0);
  v.pos.z = -100;
  payroll.update(1);
  expect(guards).toHaveLength(0);
  v.pos.z = 100;
  payroll.update(1);
  expect(guards).toHaveLength(1);
});

it.each([0, 1, 2])('tier %i warns for over one second, pays once and keeps the ten-minute clock through saves', tier => {
  const { state, train, payroll, guards } = fixture();
  const money = state.save.money;
  const heard: string[] = [];
  bus.on('sfx', (e) => heard.push(e.name));
  expect(payroll.start(tier)).toBe(true);
  expect(payroll.start(tier)).toBe(false);
  payroll.update(0.1);
  payroll.update(0.1);
  expect(guards).toHaveLength(PAYROLL[tier]!.spots.length);
  expect(guards[0]!.wpos.z + 2.4).toBeGreaterThanOrEqual(5);
  train.riding = train.vehicles.at(-1)!;
  payroll.update(0.05);
  payroll.update(1.01);
  expect(guards.every(g => g.immune && g.blind && !g.alerted)).toBe(true);
  payroll.update(0.5);
  expect(guards.every(g => !g.immune && !g.blind && g.alerted)).toBe(true);
  guards.forEach(g => g.dead = true);
  payroll.update(0.05);
  payroll.update(0.05);
  expect(state.save.money).toBe(money + PAYROLL[tier]!.pay);
  expect(heard).toEqual(['quest_progress']);
  expect(payroll.busy).toBe(false);
  const reloaded = normalizeSave(JSON.parse(JSON.stringify(state.save)));
  expect(reloaded.flags['rail:payroll:next']).toBe(600);
  train.riding = null;
  state.save.playSeconds = 599;
  expect(payroll.start(tier)).toBe(false);
  state.save.playSeconds = 600;
  expect(payroll.start(tier)).toBe(true);
});

it.each(['death', 'abandonment', 'escape'])('cannot occupy the story train or pay for %s', cause => {
  const { state, train, payroll, guards } = fixture();
  const money = state.save.money;
  train.scripted = true;
  expect(payroll.start(0)).toBe(false);
  train.scripted = false;
  expect(payroll.start(0)).toBe(true);
  payroll.update(0.1);
  payroll.update(0.1);
  train.riding = train.vehicles.at(-1)!;
  payroll.update(0.05);
  if (cause === 'death') state.save.hp = 0;
  if (cause === 'escape') guards[0]!.gone = true;
  if (cause === 'abandonment') payroll.stop();
  payroll.update(1.6);
  expect(guards.every(m => m.gone)).toBe(true);
  expect(state.save.money).toBe(money);
  expect(payroll.busy).toBe(false);
});
