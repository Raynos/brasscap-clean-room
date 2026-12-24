import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Bunch, type Shared } from './bunch';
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

  // three sends a list's changed stretches with `writeBuffer`, which throws for a stretch that begins past the
  // list's end; the list is then never marked as sent, so it throws at every draw after it (r188 updateAttribute)
  const send = (a: THREE.BufferAttribute): void => {
    for (const { start } of a.updateRanges) if (start > a.array.length) throw new Error('Data offset is too large');
    a.clearUpdateRanges();
  };
  /** Two pieces in one set of buffers, on the card, the page's copy of their colours let go. */
  const bunched = () => {
    const pair = [box(), box()];
    const b = Bunch.of(pair.map((m) => m.geometry));
    const [one, two] = pair.map((m) => m.geometry.attributes.color as Shared);
    const sent = new Map<object, { version: number }>();
    const keep = new WorldKeep(new THREE.Group().add(...pair));
    const renderer = { _attributes: { get: (a: object) => sent.get(a) ?? {} } };
    const { shared } = two!;
    /** A draw of them. */
    const pass = (id: number) => {
      b.sync(id);
      send(shared!);
      sent.set(shared!, { version: shared!.version });
    };
    return { one: one!, two: two!, shared: shared!, keep, renderer, pass };
  };

  it('draws on after a change to what it has let go of', () => {
    const { two, keep, renderer, pass } = bunched();
    pass(1);
    keep.update(renderer, 10);
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      two.needsUpdate = true;
      for (const id of [2, 3, 4]) expect(() => pass(id)).not.toThrow();
    } finally {
      said.mockRestore();
    }
  });

  it('refuses such a change when it is made, once and by name', () => {
    const { two, shared, keep, renderer, pass } = bunched();
    pass(1);
    keep.update(renderer, 10);
    expect(shared.array.length).toBe(0);
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      two.needsUpdate = true;
      two.needsUpdate = true;
      shared.needsUpdate = true;
      expect(said).toHaveBeenCalledTimes(2);
      expect(said.mock.calls[0]!.join(' ')).toMatch(/let go.*color/);
      // (and whoever counts the version up by hand)
      two.version++;
      for (const id of [2, 3, 4]) expect(() => pass(id)).not.toThrow();
      expect(said).toHaveBeenCalledTimes(3);
    } finally {
      said.mockRestore();
    }
  });

  it('does not let go of a list while a change to it is still to be sent', () => {
    const { two, shared, keep, renderer, pass } = bunched();
    pass(1);
    two.array[0] = 9;
    two.needsUpdate = true;
    keep.update(renderer, 10);
    expect(shared.array.length).toBe(192);
    expect(two.array.length).toBe(96);
    pass(2);
    keep.update(renderer, 20);
    expect(shared.array.length).toBe(0);
    expect(two.array.length).toBe(0);
  });
});
