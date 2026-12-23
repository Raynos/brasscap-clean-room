import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ROLE } from '../render/key';
import { giveRoles, threat } from './roles';

const mat = () => ({ uniforms: { uRole: { value: -1 } } }) as unknown as THREE.ShaderMaterial;
const foe = (dist: number, aggro = true, more: object = {}) => ({ dist, aggro, dead: false, def: {}, body: { materials: [mat()] }, ...more });
const role = (m: THREE.Material) => (m as THREE.ShaderMaterial).uniforms.uRole!.value;

describe('who has the bright edge', () => {
  it('is the drifter, his horse while he rides, and one foe', () => {
    const hero = mat(), horse = mat();
    const near = foe(4), far = foe(9), calm = foe(2, false);
    giveRoles(hero, horse, false, [far, near, calm], null);
    expect([hero, horse, near.body.materials[0]!, far.body.materials[0]!, calm.body.materials[0]!].map(role)).toEqual([ROLE.hero, ROLE.other, ROLE.foe, ROLE.fray, ROLE.other]);
    giveRoles(hero, horse, true, [far, near, calm], far);
    expect([horse, near.body.materials[0]!, far.body.materials[0]!].map(role)).toEqual([ROLE.hero, ROLE.fray, ROLE.foe]);
  });

  it('forgets a foe that is dead or has lost interest, and never a boss', () => {
    const dead = foe(1, true, { dead: true }), idle = foe(2, false), boss = foe(30, true, { def: { boss: true } }), near = foe(5);
    expect(threat([dead, idle], idle)).toBe(null);
    expect(threat([dead, idle, boss, near], dead)).toBe(near);
    giveRoles(mat(), undefined, false, [dead, idle, boss, near], null);
    expect([dead, boss, near].map((m) => role(m.body.materials[0]!))).toEqual([ROLE.other, ROLE.foe, ROLE.foe]);
  });

  it('leaves a material without the handle alone', () => {
    expect(() => giveRoles({} as THREE.Material, undefined, false, [], null)).not.toThrow();
  });
});
