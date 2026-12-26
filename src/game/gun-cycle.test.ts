import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { Finish } from '../chars/iron-finish';
import { buildWeapon } from '../chars/weapons';
import { getWeapon } from './data';
import { GunCycle } from './gun-cycle';
import { planReload } from './hands-logic';
import { Vfx } from './vfx';
import { Viewmodel } from './viewmodel';

describe('the action in the same gun draw', () => {
  it.each(['lever', 'revolvers', 'coachgun', 'buffalo'] as const)('works %s and returns to its stops', cls => {
    const gun = buildWeapon(cls, undefined, 7);
    const action = gun.action!;
    const pos = gun.mesh.geometry.getAttribute('position');
    const before = pos.array.slice();
    action.fire();
    action.advance(0.025, 0, 0);
    expect(pos.array).not.toEqual(before);
    action.advance(0.26, 1, 1);
    expect(pos.array).not.toEqual(before);
    action.advance(0.9, 0, 0);
    if (cls === 'revolvers') {
      expect(pos.array).not.toEqual(before);
      for (let i = 0; i < 5; i++) { action.fire(); action.advance(1, 0, 0); }
    }
    expect(pos.array).toEqual(before);
    expect(gun.mesh.children).toHaveLength(0);
    gun.mesh.geometry.dispose();
  });
  it('the ladder is down at rest, then rises above the action', () => {
    const gun = buildWeapon('buffalo');
    const p = gun.mesh.geometry.getAttribute('position');
    const maxY = () => {
      let y = 0;
      for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i));
      return y;
    };
    expect(maxY()).toBeLessThan(0.11);
    gun.action!.advance(0.1, 0, 1);
    expect(maxY()).toBeGreaterThan(0.16);
    gun.mesh.geometry.dispose();
  });
});

describe('spent brass', () => {
  const gear = (cls: 'lever' | 'coachgun' | 'crank', item?: Finish) => {
    const camera = new THREE.PerspectiveCamera(68, 402/874);
    camera.position.y = 1.7;
    const vm = new Viewmodel(camera, 0xc8ab87, 0x5e3a24);
    vm.set(cls, 0, item);
    for (let i = 0; i < 42; i++) vm.update(1/60, {on:true,ads:0,speed:0,lookX:0,lookY:0,sprint:false,air:false});
    const fx = new Vfx(new THREE.Scene());
    const gun = buildWeapon(cls, undefined, 0, item);
    const cycle = new GunCycle();
    cycle.equip(gun);
    return { camera, vm, fx, gun, cycle };
  };
  it('ejects at the lever stroke, bounces and rests on the ground, then expires', () => {
    const { camera, vm, fx, gun, cycle } = gear('lever');
    fx.ground = () => 0;
    const step = () => cycle.update(1/60, vm, fx, camera, false, 0, null, null);
    cycle.fire(gun, false);
    for (let i = 0; i < 10; i++) step();
    const c = fx.spent.cases[0];
    expect(c.ttl).toBe(0);
    for (let i = 0; i < 5; i++) step();
    expect(c.ttl).toBeGreaterThan(2);
    let bounced = false;
    for (let i = 0; i < 100; i++) {
      const prev = c.v.y;
      fx.update(1/60, camera, 874);
      if (prev < 0 && c.v.y > 0) bounced = true;
    }
    expect(bounced && c.still).toBe(true);
    expect(c.pos.y).toBeCloseTo(0.011);
    fx.update(2, camera, 874);
    expect(c.ttl).toBeLessThanOrEqual(0);
    gun.mesh.geometry.dispose();
    vm.set(null);
  });
  it('opens once per reload and the smoke threshold needs a string of shots', () => {
    const { camera, vm, fx, gun, cycle } = gear('coachgun');
    const load = { plan: planReload('coachgun', 2, 2, 2.4), t: 0 };
    const smoke = vi.spyOn(fx, 'barrelSmoke');
    cycle.fire(gun, false);
    cycle.update(0.02,vm,fx,camera,false,0,null,null);
    expect(smoke).not.toHaveBeenCalled();
    cycle.fire(gun, false);
    cycle.fire(gun, false);
    cycle.update(0.02,vm,fx,camera,false,0,null,null);
    expect(smoke).toHaveBeenCalledOnce();
    for (let i = 0; i < 90; i++) {
      load.t += 1/60;
      cycle.update(1/60,vm,fx,camera,false,0,null,load);
    }
    expect(fx.spent.cases.filter(c => c.ttl > 0 && c.shell)).toHaveLength(2);
    const resumed = { plan: planReload('coachgun', 1, 2, 2.4), t: 0.55 };
    cycle.update(1/60, vm, fx, camera, false, 0, null, resumed);
    expect(fx.spent.cases.filter(c => c.ttl > 0)).toHaveLength(2);
    gun.mesh.geometry.dispose();
    vm.set(null);
  });
  it.each([['crank', 'crank_organ', 48], ['coachgun', 'coach_hopper', 4]] as const)('a gun that runs by itself throws a case a shot, and none when it is loaded: %s', (cls, id, at) => {
    const { camera, vm, fx, gun, cycle } = gear(cls, getWeapon(id)!);
    const live = () => fx.spent.cases.filter((c) => c.ttl > 0).length;
    for (let i = 1; i <= 5; i++) {
      cycle.fire(gun, false);
      cycle.update(1/60, vm, fx, camera, false, 0, null, null);
      expect(live()).toBe(i);
    }
    const load = { plan: planReload(cls, at, at, 2.6, at), t: 0 };
    for (let i = 0; i < 120; i++) {
      load.t += 1/60;
      cycle.update(1/60, vm, fx, camera, false, 0, null, load);
    }
    expect(live()).toBe(5);
    gun.mesh.geometry.dispose();
    vm.set(null);
  });
});
