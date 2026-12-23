// Shoot from both banks with the player on another car. The hunt owns the
// live body, the set only borrows it. In particular a free camera must stop
// driving the pose as soon as the player takes the reins.
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import type { Game } from '../game/game';
import { QueenFoe } from '../game/mobs/queen-foe';
import { HUNT } from '../game/queen-logic';
import { RAIL_Y, RIVER_Y } from '../world/layout';
import { FALLS, RISES } from './second-half';
import { FALLS as beats } from './sets/marks';
import { TrestleSet } from './sets/trestle';
import type { Story } from './story';

function crossing(side: number, fall: boolean) {
  const scene = new THREE.Scene();
  const car = (z: number, coach = false) => {
    const node = new THREE.Group();
    node.position.set(220, RAIL_Y, z);
    scene.add(node);
    return { node, pos: node.position, yaw: 0, model: { coach } };
  };
  const riding = car(310), coach = car(348, true);
  const player = { pos: riding.pos.clone().add(new THREE.Vector3(0, 4, 0)) };
  const node = new THREE.Group();
  node.position.set(riding.pos.x + side * HUNT.lateral, RIVER_Y - 3, riding.pos.z);
  const foe = new QueenFoe();
  scene.add(node);
  node.add(foe.root);
  foe.root.rotation.y = -side * Math.PI / 2;
  foe.p.raised = 1;
  foe.p.t = 24;
  foe.body.mesh.visible = true;
  const mob = { mem: { side }, frame: { node }, body: foe };
  const vfx = { burst: vi.fn(), queenWake: vi.fn() };
  const game = { player, train: { vehicles: [riding, coach], riding }, queen: { mob }, gfx: { scene }, vfx };
  const set = new TrestleSet(game as unknown as Game, {} as Story, fall ? FALLS : RISES);
  set.begin();
  return { set, foe, riding, coach, vfx, node };
}

it.each([-1, 1])('the shadow passes over the coach and the live breach follows bank %s', side => {
  const { set, foe, coach, riding, vfx, node } = crossing(side, false);
  try {
    const at = new THREE.Vector3();
    set.place('span', [0, 0, 0], at);
    expect(at.distanceTo(riding.pos.clone().setY(RIVER_Y))).toBeLessThan(1e-6);
    set.place('sash', [-5.3, 2.82, -3.3], at);
    expect(at.x).toBeCloseTo(coach.pos.x - side * 5.3);
    expect(at.z).toBeCloseTo(coach.pos.z - side * 3.3);
    const panes = set.spaces.get('sash')!.children[0] as THREE.InstancedMesh;
    const tint = new THREE.Color();
    panes.getColorAt(4, tint);
    expect(tint.r).toBeCloseTo(1);
    set.tick(3.43, 0.1);
    panes.getColorAt(4, tint);
    expect(tint.r).toBeLessThan(0.05);
    set.tick(3.96, 0.1);
    expect(foe.body.wet.value).toBe(1);
    expect(foe.body.breach.centre.y).toBeCloseTo(RIVER_Y);
    expect(foe.body.breach.radius).toBeGreaterThan(0);
    expect(vfx.queenWake.mock.calls.at(-1)?.[4]).toBe(foe.body.breach);
    expect(foe.p.snap).toBe(0);
    set.reins();
    expect(panes.visible).toBe(false);
    const pose = vi.spyOn(foe.body, 'pose');
    set.tick(5.8, 0.1);
    expect(pose).not.toHaveBeenCalled();
    set.strike();
    expect(coach.node.children).toHaveLength(0);
    expect(foe.root.parent).toBe(node);
  } finally { set.strike(); foe.dispose(); }
});

it('the eye goes dark on the roof, the falling head reaches water and the river clears', () => {
  const { set, foe, vfx } = crossing(1, true);
  try {
    const y = foe.body.spine[0]!.position.y;
    expect(foe.body.eyeLight.value).toBe(1);
    set.tick(1.1, 0.1);
    expect(foe.body.eyeLight.value).toBe(0);
    expect(foe.body.mesh.visible).toBe(true);
    set.tick(beats.wave - 0.02, 0.1);
    expect(foe.body.spine[0]!.position.y).toBeLessThan(y - 10);
    set.tick(4, 0.1);
    expect(foe.body.mesh.visible).toBe(false);
    expect(vfx.burst).toHaveBeenCalled();
    set.tick(beats.river, 0.1);
    expect(set.spaces.get('span')!.children[0]!.visible).toBe(false);
    expect(foe.p.limp).toBe(0);
  } finally { set.strike(); foe.dispose(); }
});
