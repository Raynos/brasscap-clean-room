import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AWAY, DEEP, checkDetached, WorldKeep } from './letgo';

function fake() {
  const up = new Set<object>();
  return {
    up,
    renderer: { _attributes: { get: (a: object) => (up.has(a) ? { version: 0 } : {}) }, _geometries: { has: () => true } },
  };
}

it('warns once about forgotten draws, skipping hidden, briefly detached and kept props', () => {
  const scene = new THREE.Scene();
  const hand = new THREE.Group();
  const gun = new THREE.Mesh();
  gun.name = 'discarded pistol';
  hand.add(gun);
  const hidden = new THREE.Mesh();
  hidden.visible = false;
  const kept = new THREE.Mesh();
  kept.userData.kept = true;
  scene.add(hand, hidden, kept);
  const draws = new Set([gun, hidden, kept].map(object => ({ object, scene })));
  const renderer = { _objects: { _renderObjects: draws } };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    hand.removeFromParent();
    kept.removeFromParent();
    checkDetached(renderer, scene, 1000);
    checkDetached(renderer, scene, 1000 + AWAY - 2);
    scene.add(hand);
    checkDetached(renderer, scene, 1000 + AWAY + 2);
    hand.removeFromParent();
    checkDetached(renderer, scene, 1000 + AWAY + 6);
    expect(warn).not.toHaveBeenCalled();
    checkDetached(renderer, scene, 1010 + 2 * AWAY);
    checkDetached(renderer, scene, 1020 + 3 * AWAY);
    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('discarded pistol'));
    expect(draws.size).toBe(3);
  } finally {
    warn.mockRestore();
  }
});

describe('the world is held once', () => {
  const box = (color = true) => {
    const g = new THREE.BoxGeometry();
    if (color) g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(24 * 4), 4, true));
    return new THREE.Mesh(g);
  };
  it('drops the colours once they are on the chip, keeps the places, and leaves the mines theirs', () => {
    const f = fake();
    const a = box();
    const mine = box();
    mine.userData.deep = true;
    const shared = new THREE.Mesh(mine.geometry);
    const root = new THREE.Group().add(a, mine, shared);
    const keep = new WorldKeep(root);
    keep.update(f.renderer, 10);
    expect(a.geometry.attributes.color!.array.length).toBe(96);
    for (const m of [a, mine]) f.up.add(m.geometry.attributes.color!);
    keep.update(f.renderer, 20);
    expect(a.geometry.attributes.color!.array).toBeInstanceOf(Uint8Array);
    expect(a.geometry.attributes.color!.array.length).toBe(0);
    expect(a.geometry.attributes.color!.count).toBe(24);
    expect(a.geometry.attributes.position!.array.length).toBe(72);
    expect(mine.geometry.attributes.color!.array.length).toBe(96);
    expect(keep.dropped).toBe(96);
  });
  it('gives the mines\' graphics memory back once they have been out of sight a while', () => {
    const f = fake();
    const mine = box();
    mine.userData.deep = true;
    let gone = 0;
    mine.geometry.addEventListener('dispose', () => gone++);
    const keep = new WorldKeep(new THREE.Group().add(mine));
    keep.update(f.renderer, 10);
    mine.visible = false;
    keep.update(f.renderer, 20);
    expect(gone).toBe(0);
    keep.update(f.renderer, 11 + DEEP);
    expect(gone).toBe(1);
    keep.update(f.renderer, 90 + DEEP);
    expect(gone).toBe(1);
    // and again after another visit
    mine.visible = true;
    keep.update(f.renderer, 100 + DEEP);
    mine.visible = false;
    keep.update(f.renderer, 105 + 2 * DEEP);
    expect(gone).toBe(2);
  });
});
