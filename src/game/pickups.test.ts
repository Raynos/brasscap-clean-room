// What a foe leaves behind can be picked up where one stands. In the river a bag sank to the bed, four metres down:
// nobody saw it, and the drifter, whom the water bears, went by three metres over it.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RIVER_Y } from '../world/layout';
import type { Game } from './game';
import { Pickups } from './pickups';
import { WADE, borne } from './wade-logic';

/** A kill at `y` over a bed at `bed`, with solid ground at `lie`: what the drifter standing there holds after a few seconds, and where the bag lay. */
function kill(y: number, bed: number, lie = bed): { got: string[]; at: number } {
  const got: string[] = [];
  const feet = borne(lie, bed, RIVER_Y);
  const pos = new THREE.Vector3(1.2, feet, 0);
  const soft: unknown = new Proxy(() => soft, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : soft) });
  const g = {
    gfx: { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() },
    physics: { groundY: () => lie },
    terrain: { heightAt: () => bed },
    player: { pos, center: (v: THREE.Vector3) => v.copy(pos).setY(feet + 1) },
    state: { dead: false, giveItem: (id: string) => (got.push(id), 0), addMoney() {}, inv: { count: () => 0 }, getFlag: () => 0 },
    hud: soft, vfx: soft, sound: soft,
  };
  const p = new Pickups(g as unknown as Game);
  p.drop(new THREE.Vector3(0, y, 0), [{ id: 'tonic', count: 1 }]);
  const at = p.lying('tonic')!.y;
  for (let t = 0; t < 3; t += 1 / 60) p.update(1 / 60);
  return { got, at };
}

describe('what a foe drops', () => {
  it('floats where the river is deep, and is picked up by whoever wades there', () => {
    for (const bed of [2.5, 4, 5.5]) {
      const { got, at } = kill(RIVER_Y - WADE.deep, bed);
      expect(at).toBeCloseTo(RIVER_Y, 0);
      expect(got).toEqual(['tonic']);
    }
  });
  it('lies on the ground everywhere else: in the shallows, on the mesa, in a mine that runs under the river', () => {
    expect(kill(7.6, 7.6)).toEqual({ got: ['tonic'], at: 7.6 });
    expect(kill(250, 250)).toEqual({ got: ['tonic'], at: 250 });
    expect(kill(1, 4, 1)).toEqual({ got: ['tonic'], at: 1 });
  });
});
