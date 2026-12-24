import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SCENES } from '../story/scenes';
import { QUESTS } from './data/quests';
import { bothWays, fadedThings, NEEDS, scenesDue } from './samples';

/** A material as the render base makes them: those are what small things are drawn together by. */
const stuff = () => Object.assign(new THREE.MeshStandardMaterial(), { isMeshStandardNodeMaterial: true });

describe('what is laid out ahead', () => {
  it('has a bit of each stuff drawn with others, and one drawn by itself', () => {
    const root = new THREE.Group();
    const iron = stuff();
    const wood = stuff();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), iron), new THREE.Mesh(new THREE.SphereGeometry(1, 60, 60), iron), new THREE.Mesh(new THREE.BoxGeometry(), wood));
    const bits = [...bothWays(root)] as THREE.Mesh[];
    expect(bits.map((b) => [b.material === iron ? 'iron' : 'wood', b.renderOrder])).toEqual([['iron', 0], ['iron', 1], ['wood', 0], ['wood', 1]]);
    for (const b of bits) {
      expect(b.geometry.index!.count).toBe(3);
      // (another layout is another program)
      expect(Object.keys(b.geometry.attributes)).toEqual(['position', 'normal', 'uv']);
    }
  });

  it('keeps how the numbers of a shape are stored', () => {
    const g = new THREE.BoxGeometry();
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(24 * 4), 4, true));
    const [one] = [...bothWays(new THREE.Group().add(new THREE.Mesh(g, stuff())))] as THREE.Mesh[];
    const c = one!.geometry.attributes.color as THREE.BufferAttribute;
    expect([c.array.constructor.name, c.itemSize, c.normalized, c.count]).toEqual(['Uint8Array', 4, true, 3]);
  });

  it('passes over bodies, what comes in copies, and a list the page has let go of', () => {
    const root = new THREE.Group();
    const gone = new THREE.BoxGeometry();
    (gone.attributes.position as THREE.BufferAttribute).array = new Float32Array(0);
    root.add(new THREE.SkinnedMesh(new THREE.BoxGeometry(), stuff()), new THREE.InstancedMesh(new THREE.BoxGeometry(), stuff(), 2), new THREE.Mesh(gone, stuff()));
    expect([...bothWays(root)]).toEqual([]);
  });

  it('has the iron a body carries as it is while its owner fades, and leaves the iron itself alone', () => {
    const iron = Object.assign(stuff(), { isNodeMaterial: true, uniforms: { uOpacity: { value: 1 } } });
    const root = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), iron), new THREE.Mesh(new THREE.SphereGeometry(), iron), new THREE.SkinnedMesh(new THREE.BoxGeometry(), iron));
    const { children } = fadedThings(root);
    expect(children).toHaveLength(1);
    const { material } = children[0] as THREE.Mesh<THREE.BufferGeometry, typeof iron>;
    expect(material).not.toBe(iron);
    expect(material.uniforms).toBe(iron.uniforms);
    expect([material.transparent, iron.transparent]).toEqual([true, false]);
  });
});

/** A save with one quest under way, at this step. */
const at = (quest: string, step: number) => (q: string) => (q === quest ? step : -1);

describe('what the scenes are made of', () => {
  it('is asked for two steps before the scene, and only then', () => {
    expect(scenesDue(at('mq01', 0), () => false)).toEqual(['hand', 'river', 'lift']);
    expect(scenesDue(at('mq11', 2), () => false)).toEqual([]);
    expect(scenesDue(at('mq11', 3), () => false)).toEqual(['scales']);
    expect(scenesDue(at('mq11', 5), () => false)).toEqual(['scales']);
    expect(scenesDue(at('mq11', 6), () => false)).toEqual([]);
    expect(scenesDue(at('mq11', 5), (id) => id === 'scales')).toEqual([]);
    expect(scenesDue(at('mq12', 4), () => false)).toEqual([]);
    expect(scenesDue(at('mq12', 5), () => false)).toEqual(['crowe', 'wakes']); // (on the way down to him)
    expect(scenesDue(() => -1, () => false)).toEqual([]);
  });
  it('names every scene there is, but the four that have nothing of their own', () => {
    expect(SCENES.map((s) => s.id).filter((id) => !NEEDS[id]).sort()).toEqual(['catch', 'credits', 'deed', 'homecoming']);
  });
  it('has each at the step its quest asks for it', () => {
    for (const q of QUESTS)
      q.objectives.forEach((o, i) => {
        const id = 'key' in o && o.key?.startsWith('scene:') ? o.key.slice(6) : null;
        if (!id) return;
        const [quest, from, to] = NEEDS[id]!;
        expect([id, quest]).toEqual([id, q.id]);
        expect(i, id).toBeGreaterThanOrEqual(from);
        expect(i, id).toBeLessThanOrEqual(to);
      });
  });
});
