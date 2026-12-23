import { Group, Mesh, MeshBasicMaterial, BoxGeometry, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import { Actor } from './actors';
import { SceneSet } from './sets/set';
import { lookFor } from '../chars/looks';
import { getEnemy } from '../game/data';
import { HumanBody } from '../game/mobs/body';
import type { Game } from '../game/game';
import type { Story } from './story';

it('releases each owned skin, including a scene actor’s attached prop, but keeps weapon materials', () => {
  const actor = new Actor(lookFor('drifter'), 42, new Scene());
  const enemy = new HumanBody(getEnemy('tin_cutthroat')!, 42);
  const prop = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  actor.human.sockets.handR.add(prop);
  const free = [actor.human.material, actor.human.rig.skeleton, enemy.human.rig.skeleton, prop.geometry]
    .map(resource => vi.spyOn(resource, 'dispose'));
  const released = [prop, actor.human.mesh, enemy.human.mesh, enemy.weapon!.mesh].map(mesh => {
    const free = vi.fn();
    mesh.addEventListener('dispose', free);
    return free;
  });
  const shared = vi.spyOn(prop.material, 'dispose');
  actor.dispose();
  enemy.dispose();
  for (const dispose of free) expect(dispose).toHaveBeenCalledOnce();
  for (const release of released) expect(release).toHaveBeenCalledOnce();
  expect(shared).not.toHaveBeenCalled();
});

it('strikes reused scene props once and leaves cached resources alone', () => {
  class SetPiece extends SceneSet { enter() {} }
  const set = new SetPiece({ gfx: { scene: new Scene() } } as Game, {} as Story, { id: 'any', length: 1, shots: [] });
  const root = set.add(new Group());
  const m = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  const kept = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  kept.geometry.userData.kept = kept.material.userData.kept = true;
  root.add(m, m.clone(), kept);
  const free = [m.material, m.geometry].map(resource => vi.spyOn(resource, 'dispose'));
  const cached = [kept.material, kept.geometry].map(resource => vi.spyOn(resource, 'dispose'));
  set.strike();
  set.strike();
  for (const dispose of free) expect(dispose).toHaveBeenCalledOnce();
  for (const dispose of cached) expect(dispose).not.toHaveBeenCalled();
});
