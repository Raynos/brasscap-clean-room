import { expect, it } from 'vitest';
import * as THREE from 'three';
import { particleTwin } from '../base/ports';
import { Vfx } from '../game/vfx';
import { Steam } from '../story/props/steam';

function prefix(g: THREE.BufferGeometry, names: string[], n: number, version: number) {
  for (const name of names) {
    const a = g.attributes[name] as THREE.BufferAttribute;
    expect(a.usage).not.toBe(THREE.DynamicDrawUsage);
    expect(a.version).toBe(version);
    expect(a.updateRanges).toEqual([{ start: 0, count: a.itemSize * n }]);
  }
}

it('sends only live particles, once per change, including their WebGPU quads', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const fx = new Vfx(scene);
  const points = scene.children.find(o => o instanceof THREE.Points) as THREE.Points;
  const twin = particleTwin(points);
  const draw = () => (twin.onBeforeRender as () => void)();
  for (const n of [1, 2]) {
    fx.burst(new THREE.Vector3(), { n: 1, speed: [0,0], life: [1,1], size: [1,1], color: [1,1,1] });
    fx.update(0.01, camera, 874);
    prefix(points.geometry, ['position','aCol','aSize'], n, n);
    draw();
    draw();
    prefix(twin.geometry, ['iposition','iaCol','iaSize'], n, n);
  }
  fx.update(2, camera, 874);
  draw();
  expect((twin.geometry as THREE.InstancedBufferGeometry).instanceCount).toBe(0);
  expect((twin.geometry.attributes.iposition as THREE.BufferAttribute).version).toBe(2);
});

it('updates only the visible triangles of a strike', () => {
  const scene = new THREE.Scene(), fx = new Vfx(scene);
  fx.impact(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 'rock');
  fx.update(0.04, new THREE.PerspectiveCamera(), 874);
  const g = (scene.children.find(o => o instanceof THREE.Mesh) as THREE.Mesh).geometry;
  expect(g.drawRange.count).toBeGreaterThan(0);
  prefix(g, ['position','color'], g.drawRange.count, 1);
});

it('sends steam while live, replacing unconsumed ranges and stopping at zero', () => {
  const steam = new Steam(), at = new THREE.Vector3();
  const g = steam.mesh.geometry;
  steam.puff({at, size: 1, life: 1});
  steam.update(0.1, at);
  steam.update(0.1, at);
  prefix(g, ['sPos','sHow'], 1, 2);
  steam.update(1, at);
  expect((g.attributes.sPos as THREE.BufferAttribute).version).toBe(2);
});
