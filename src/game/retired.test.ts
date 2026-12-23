import { Group, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { BodyLens } from './bodies';
import { Combat } from './combat';

it('a quieter frame recycles the camera row without holding the previous foe or its materials', () => {
  const scene = new Scene();
  const root = new Group();
  scene.add(root);
  const body = { root, materials: [new MeshBasicMaterial()] };
  const at = new Vector3();
  const foe = { body, wpos: at, height: 1, radius: 0.3 };
  const g = { frames: 1, gfx: { scene }, mobs: { list: [foe] } };
  const lens = new BodyLens(g as never);
  lens.between(at, at, at);
  const row = lens['list'][0]!;
  expect(row.body).toBe(body);
  g.mobs.list.pop();
  g.frames++;
  lens.between(at, at, at);
  expect(row.root).not.toBe(root);
  expect(row.body).toBeNull();
  expect(row.mats).toHaveLength(0);
  g.mobs.list.push(foe);
  g.frames++;
  lens.between(at, at, at);
  expect(lens['list'][0]).toBe(row);
  expect(row.body).toBe(body);
});

it('a cancelled or landed swing lets go of its mark and cannot reacquire it', () => {
  const nearest = vi.fn();
  const combat = Object.assign(Object.create(Combat.prototype), {
    mark: {}, drawn: -1, game: { player: {}, mobs: { nearest } },
  });
  combat.endSwing();
  expect(combat.mark).toBeNull();
  combat.didHit = true;
  combat.stepIn();
  expect(nearest).not.toHaveBeenCalled();
});

it('releases aim on holster and on a frame that skips gun updates', () => {
  const combat = Object.assign(Object.create(Combat.prototype), {
    assist: {}, stance: 'gun', deadT: 0, game: { slowmo: 1, state: { weapon() {} }, player: { anim: { loading: { weight: 0 } } } }, climb: { clear() {} },
    vm: { cancelReload() {}, update() {} }, endEye() {}, endSwing() {}, refreshHands() {}, drawBody() {},
  });
  combat.setStance('melee');
  expect(combat.assist).toBeNull();
  combat.assist = {};
  combat.update(0.016);
  expect(combat.assist).toBeNull();
});
