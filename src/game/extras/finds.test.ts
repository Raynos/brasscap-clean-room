// What there is to find and to open is all in the world, the mines' too: eight things waited for a `mines` that nothing in
// the game ever set, so the set of twenty survey caps could not be finished.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { newGame, PlayerState } from '../rules';
import { COLLECT_SETS, COLLECTIBLES } from '../data/collectibles';
import { CONTAINERS } from '../data/containers';
import { Collect } from './collect';
import { Containers } from './containers';
import type { Game } from '../game';

const noop = (): void => {};
function world() {
  const save = newGame();
  const g = {
    state: new PlayerState(save),
    gfx: { scene: new THREE.Scene() },
    terrain: { heightAt: () => 250 },
    player: { pos: new THREE.Vector3() },
    physics: { groundY: (_x: number, y: number) => y - 1 },
    rpg: { interact: { add: noop } },
    vfx: { glitter: noop, dust: noop },
    sound: { cue: noop },
    hud: { number: noop },
    pickups: { drop: noop },
    save: noop,
  } as unknown as Game;
  return { g, save };
}

it('every find of every set can be taken by walking up to it', () => {
  const { g, save } = world();
  const c = new Collect(g);
  for (const f of COLLECTIBLES) {
    g.player.pos.set(f.x, f.y ?? 250, f.z);
    c.update(1);
  }
  expect(COLLECTIBLES.map((f) => f.id).filter((id) => !c.has(id))).toEqual([]);
  for (const s of COLLECT_SETS) expect(c.progress(s.id).found, s.id).toBe(c.progress(s.id).total);
});

it('every chest stands there shut, to be opened', () => {
  const { g } = world();
  // (two are not there until a map is bought or the pumps run)
  for (const b of CONTAINERS) if (b.ifFlag) g.state.setFlag(b.ifFlag, 1);
  const c = new Containers(g);
  expect(CONTAINERS.map((b) => b.id).filter((id) => !c.isClosed(id))).toEqual([]);
  for (const b of CONTAINERS) expect(c.nearest(b.x, b.z)?.id).toBe(b.id);
});
