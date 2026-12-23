// Jim and the hat (sets/hat.ts): the player keeps the reins, and the hat comes back as it was.
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { lookFor } from '../chars/looks';
import { B } from '../chars/skeleton';
import type { Game } from '../game/game';
import { Actor } from './actors';
import { getScene } from './scenes';
import { untie } from './sets/dollar';
import { HatSet } from './sets/hat';
import type { Story } from './story';

function stage() {
  const scene = new THREE.Scene();
  const body = new Actor(lookFor('drifter'), 1, scene);
  const jim = new Actor(lookFor('dandy_jim'), 2, scene).at(0, 0, 9, Math.PI);
  let asked: object | null = null;
  const director = {
    ask: vi.fn((_: string, s: object) => void (asked = s)),
    drop: vi.fn(() => void (asked = null)),
    asked: () => asked,
    follow: vi.fn(),
  };
  const player = { pos: new THREE.Vector3(), yaw: 0, speed: 0, mode: 'move', human: body.human, anim: body.anim };
  const g = {
    player, cam: { director }, gfx: { scene },
    physics: { groundY: () => 0 }, sound: { cue: vi.fn() }, vfx: { muzzle: vi.fn() },
  };
  const def = getScene('hat')!;
  const set = new HatSet(g as unknown as Game, { cast: { get: () => jim } } as unknown as Story, def);
  set.enter();
  let t = 0;
  /** Play on to `to`; `each` before every frame. */
  const play = (to: number, each: (dt: number) => void = () => {}): void => {
    const fires = def.events![0]!.t;
    while (t < to) {
      const was = t;
      t = set.t = t + 1 / 30;
      each(1 / 30);
      if (was < fires && t >= fires) set.act('hat');
      set.update(t, 1 / 30);
    }
  };
  return { set, def, player, jim, director, play };
}

it('shows Jim over the shoulder until the player moves, and never turns the view under a walk', () => {
  const s = stage();
  s.play(1);
  expect(s.director.asked()).toMatchObject({ yields: true });
  s.director.follow.mockClear();
  s.player.speed = 5.4;
  s.play(9, (dt) => (s.player.pos.z += 5.4 * dt));
  expect(s.director.follow).not.toHaveBeenCalled();
  expect(s.director.asked()).toBeNull();
  // (straight at him: he steps aside, and is not pushed up the street before them)
  expect(s.jim.root.position.length()).toBeLessThan(9);
  // far up the street they stop: nobody turns them round to him
  s.player.speed = 0;
  s.play(9.6);
  expect(s.director.follow).not.toHaveBeenCalled();
});

it('gives the view back for good at a touch of it', () => {
  const s = stage();
  s.play(1);
  s.director.drop();
  s.play(3);
  expect(s.director.asked()).not.toMatchObject({ yields: true });
});

it('has Jim come on to talking distance, stop, and go home when Mags has spoken', () => {
  const s = stage();
  s.play(s.def.events![0]!.t);
  const near = s.jim.root.position.length();
  expect(near).toBeGreaterThan(5);
  expect(near).toBeLessThan(7);
  s.play(s.def.lines![2]!.t);
  expect(s.jim.root.position.length()).toBeCloseTo(near, 1);
  const home = new THREE.Vector3(235, 0, 77.5);
  const before = s.jim.root.position.distanceTo(home);
  s.play(s.def.length);
  expect(s.jim.root.position.distanceTo(home)).toBeLessThan(before - 1);
});

it('folds away only what ties the hat to the head, and puts it back', () => {
  const bones = Array.from({ length: Math.max(B.hat, B.head) + 1 }, () => new THREE.Bone());
  const [H, K] = [B.hat, B.head];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
  // two corners of the hat's cord, one of the jaw's; then a whole triangle of the hat, and one of the head
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array([H, 0, 0, 0, H, 0, 0, 0, K, 0, 0, 0, H, 0, 0, 0, K, 0, 0, 0, K, 0, 0, 0]), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
  const whole = [0, 1, 2, 0, 1, 3, 2, 4, 5];
  geo.setIndex([...whole]);
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
  mesh.bind(new THREE.Skeleton(bones));
  const root = new THREE.Group().add(mesh);
  const back = untie({ root, rig: { bones } } as unknown as Parameters<typeof untie>[0]);
  expect([...geo.index!.array]).toEqual([0, 0, 0, 0, 1, 3, 2, 4, 5]);
  back();
  expect([...geo.index!.array]).toEqual(whole);
});
