// Every box in the data is in the game: five down the mines once waited for a
// `game.mines` that nothing ever made, and nobody ever saw them.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CONTAINERS } from '../data/containers';
import type { Game } from '../game';
import { Containers } from './containers';

describe('the boxes', () => {
  it('all stand in the world, but for those a flag brings', () => {
    const flags: Record<string, unknown> = {};
    const there = new Set<string>();
    const g = {
      gfx: { scene: new THREE.Scene() }, terrain: { heightAt: () => 0 }, physics: { groundY: () => 0 },
      player: { pos: new THREE.Vector3(0, 900, 0) },
      state: { getFlag: (k: string) => flags[k], save: { playSeconds: 1 } },
      rpg: { interact: { add: (i: { id: string }) => there.add(i.id.replace('extras:box:', '')) } },
    };
    const boxes = new Containers(g as unknown as Game);
    boxes.update(2);
    expect(CONTAINERS.filter((c) => !c.ifFlag && !there.has(c.id)).map((c) => c.id)).toEqual([]);
    expect(CONTAINERS.filter((c) => c.ifFlag && there.has(c.id)).map((c) => c.id)).toEqual([]);
    for (const c of CONTAINERS) if (c.ifFlag) flags[c.ifFlag] = 1;
    boxes.update(2);
    expect(CONTAINERS.filter((c) => !there.has(c.id)).map((c) => c.id)).toEqual([]);
    boxes.dispose();
  });
});
