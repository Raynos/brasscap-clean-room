import { Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { Folk } from '../../chars/folk/folk';
import type { Game } from '../game';
import { NpcActors } from './npcs';

it('ages out every hidden speaker’s close mesh without posing the skeleton', () => {
  const g = { player: { pos: new Vector3() }, gfx: { camera: new PerspectiveCamera() } };
  const people = new NpcActors(g as Game);
  const dispose = vi.fn();
  for (const [i, a] of people.list.entries()) {
    const root = new Group();
    const mesh = new Mesh();
    mesh.geometry.addEventListener('dispose', dispose);
    root.add(mesh);
    // Either a distant post or a story exit, like Amos after Main Street.
    a.pos.set(i % 2 ? 200 : 0, i % 2 ? 0 : -500, 0);
    a.human = Object.assign(Object.create(Folk.prototype), {
      root, face: {}, near: 'here', away: 0, levels: { near: [mesh] }, softs: { near: [] },
    });
  }
  for (let n = 0; n < 3; n++) people.update(1);
  expect(dispose).not.toHaveBeenCalled();
  for (let n = 0; n < 5; n++) people.update(1);
  expect(dispose).toHaveBeenCalledTimes(people.list.length);
  for (const a of people.list) expect(a.human!.root.children).toHaveLength(0);
});
