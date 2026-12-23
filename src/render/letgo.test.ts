import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AWAY, DEEP, letGo, WorldKeep } from './letgo';

/** A renderer as far as letgo.ts reads one. */
function fake() {
  const list = new Set<{ object: THREE.Object3D; scene: THREE.Scene; dispose(): void }>();
  const pipe = new Map<unknown, { usedTimes: number }>();
  const up = new Set<object>();
  return {
    list,
    up,
    draw(object: THREE.Object3D, scene: THREE.Scene, pipeline: { usedTimes: number }) {
      const r = { object, scene, dispose: () => (list.delete(r), void pipeline.usedTimes--) };
      pipeline.usedTimes++;
      pipe.set(r, pipeline);
      list.add(r);
      return r;
    },
    renderer: { _objects: { _renderObjects: list }, _pipelines: { get: (o: unknown) => ({ pipeline: pipe.get(o) }) }, _nodes: { get: () => ({}) }, _attributes: { get: (a: object) => (up.has(a) ? { version: 0 } : {}) } },
  };
}

describe('what leaves the world is let go', () => {
  it('forgets a mesh out of the scene for a while, and nothing sooner, and nothing else', () => {
    const f = fake();
    const scene = new THREE.Scene();
    const other = new THREE.Scene();
    const shader = { usedTimes: 0 };
    const hand = new THREE.Group();
    const gun = new THREE.Mesh();
    hand.add(gun);
    const stays = new THREE.Mesh();
    scene.add(hand, stays);
    const apart = new THREE.Mesh();
    f.draw(gun, scene, shader);
    f.draw(stays, scene, shader);
    f.draw(apart, other, shader);
    letGo(f.renderer, scene, 1000);
    hand.removeFromParent();
    letGo(f.renderer, scene, 1010);
    letGo(f.renderer, scene, 1010 + AWAY - 2);
    expect(f.list.size).toBe(3);
    // back for a moment: the wait begins again
    scene.add(hand);
    letGo(f.renderer, scene, 1010 + AWAY + 2);
    hand.removeFromParent();
    letGo(f.renderer, scene, 1010 + AWAY + 6);
    letGo(f.renderer, scene, 1010 + AWAY + 12);
    expect(f.list.size).toBe(3);
    expect(letGo(f.renderer, scene, 1020 + 2 * AWAY)).toBe(1);
    expect([...f.list].map((r) => r.object)).toEqual([stays, apart]);
    // the shader they shared is held once more than it is used: the last one leaving does not throw it away
    expect(shader.usedTimes).toBe(3);
  });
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
