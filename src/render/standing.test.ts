import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { afterEach, expect, it } from 'vitest';
import { setTier } from '../base/tier';
import { keepPlaces } from './places';
import { holdsStanding, shortLists, stands } from './standing';

afterEach(() => setTier(false));

/** Three's own way through a scene, as far as it matters here: what it would draw, by name. */
function pipeline(scene: THREE.Scene) {
  const drawn: string[] = [];
  const line = {
    beginRenderList: () => void (drawn.length = 0),
    finishRenderList: () => {},
  };
  const project = (o: THREE.Object3D): void => {
    if (!o.visible) return;
    if ((o as THREE.Mesh).isMesh) drawn.push(o.name);
    for (const c of o.children) project(c);
  };
  const renderer = { drawingPipeline: line };
  return {
    renderer,
    pass(of: THREE.Object3D = scene, camera?: THREE.Camera): string[] {
      scene.updateMatrixWorld();
      if (of === scene) (scene.onBeforeRender as (...a: unknown[]) => void)(null, scene, camera);
      line.beginRenderList();
      project(of);
      line.finishRenderList();
      return [...drawn].sort();
    },
  };
}

it('draws what is seen of what stands, wherever it is hung, and leaves the group as it was', () => {
  const scene = new THREE.Scene();
  const town = new THREE.Group();
  scene.add(town);
  const thing = (name: string, still: boolean) => {
    const m = new THREE.Mesh();
    m.name = name;
    m.position.x = name.length;
    if (still) stands(m);
    town.add(m);
    return m;
  };
  const wall = thing('wall', true);
  const far = thing('far', true);
  const lift = thing('lift', false);
  far.visible = false;
  holdsStanding(town);
  keepPlaces(scene);
  const p = pipeline(scene);
  shortLists(p.renderer, scene);

  expect(p.pass()).toEqual(['lift', 'wall']);
  expect(town.children).toEqual([wall, far, lift]);
  expect(wall.matrixWorld.elements[12]).toBe(4);

  // a camera of another layer is not even handed what is not on it, unless something hangs on that
  const other = new THREE.Camera();
  other.layers.set(3);
  expect(p.pass(scene, other)).toEqual(['lift']);
  const vane = Object.assign(new THREE.Mesh(), { name: 'vane' });
  wall.add(vane);
  expect(p.pass(scene, other)).toEqual(['lift', 'vane', 'wall']);
  wall.remove(vane);

  // hidden and shown between passes
  wall.visible = false;
  far.visible = true;
  expect(p.pass()).toEqual(['far', 'lift']);

  // what does not stand still moves, and what stands goes with its group
  lift.position.y = 3;
  p.pass();
  expect(lift.matrixWorld.elements[13]).toBe(3);
  town.position.z = 2;
  p.pass();
  expect(far.matrixWorld.elements[14]).toBe(2);

  // one taken away and another brought in: as many as before, and not the same
  far.removeFromParent();
  const barn = thing('barnyard', true);
  expect(p.pass()).toEqual(['barnyard', 'lift']);
  expect(barn.matrixWorld.elements[12]).toBe(8);
  expect(barn.matrixWorld.elements[14]).toBe(2);

  // a pass over something else, and one that threw half way, leave nothing short
  const sheet = new THREE.Mesh();
  sheet.name = 'sheet';
  expect(p.pass(sheet)).toEqual(['sheet']);
  (scene.onBeforeRender as () => void)();
  p.renderer.drawingPipeline.beginRenderList();
  expect(town.children).toHaveLength(2);
  expect(p.pass()).toEqual(['barnyard', 'lift']);
  expect(town.children).toEqual([wall, lift, barn]);
});

it('asks a body for what hangs on its bones, and not every bone', () => {
  const scene = new THREE.Scene();
  let asked = 0;
  const drawn: string[] = [];
  const line = {
    beginRenderList() {},
    finishRenderList() {},
    project(o: THREE.Object3D): void {
      asked++;
      if (!o.visible) return;
      if ((o as THREE.Mesh).isMesh) drawn.push(o.name);
      for (const c of o.children) this.project(c);
    },
  };
  shortLists({ drawingPipeline: line }, scene);
  const pass = () => ((drawn.length = asked = 0), line.project(scene), [...drawn].sort());
  const mesh = (name: string) => Object.assign(new THREE.Mesh(), { name });
  const body = new THREE.Group();
  const bones = Array.from({ length: 40 }, () => new THREE.Bone());
  bones.forEach((b, i) => i && bones[i - 1]!.add(b));
  body.add(mesh('skin'), bones[0]!);
  scene.add(body);
  const gun = mesh('gun');
  const hat = new THREE.Group().add(mesh('hat'));
  bones[39]!.add(gun);
  bones[5]!.add(hat);
  expect(pass()).toEqual(['gun', 'hat', 'skin']);
  expect(asked).toBeLessThan(10);
  gun.visible = false;
  expect(pass()).toEqual(['hat', 'skin']);
  gun.visible = true;
  bones[20]!.visible = false; // (between the hat and the gun)
  expect(pass()).toEqual(['hat', 'skin']);
  bones[20]!.visible = true;
  hat.removeFromParent();
  bones[2]!.attach(mesh('badge'));
  expect(pass()).toEqual(['badge', 'gun', 'skin']);
  bones[39]!.clear();
  expect(pass()).toEqual(['badge', 'skin']);
  bones[0]!.visible = false;
  expect(pass()).toEqual(['skin']);
});

it('on a phone does not go into a group that is out of the view, and into any whose reach it cannot tell', () => {
  setTier(true);
  const scene = new THREE.Scene();
  const group = (name: string, x: number, o: THREE.Object3D = new THREE.Mesh(new THREE.BoxGeometry(), new MeshStandardNodeMaterial())) => {
    o.name = name;
    (o as THREE.Mesh).geometry?.computeBoundingSphere();
    const g = new THREE.Group().add(o);
    g.position.x = x;
    scene.add(g);
    return g;
  };
  const near = group('cart', 0);
  const far = group('lift', 300);
  // (it says it is not to be asked, and never changes its shape)
  (far.children[0] as THREE.Mesh).frustumCulled = false;
  group('rope', 300, Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), { frustumCulled: false }));
  const camera = new THREE.PerspectiveCamera();
  camera.position.z = 10;
  camera.updateMatrixWorld();
  const p = pipeline(scene);
  shortLists(p.renderer, scene);
  const all = [...scene.children];
  expect(p.pass(scene, camera)).toEqual(['cart', 'rope']);
  expect(scene.children).toEqual(all);
  // it comes into the view, and the other goes
  far.position.x = 2;
  near.position.x = -300;
  expect(p.pass(scene, camera)).toEqual(['lift', 'rope']);
  // something with a longer reach is hung in the one that went
  const pole = new THREE.Mesh(new THREE.BoxGeometry(), new MeshStandardNodeMaterial());
  pole.name = 'pole';
  pole.geometry.computeBoundingSphere();
  pole.position.x = 299;
  near.add(pole);
  expect(p.pass(scene, camera)).toEqual(['cart', 'lift', 'pole', 'rope']);
  // a still map's own list is left as it is
  scene.name = 'Shadow Map / still';
  far.position.x = 300;
  expect(p.pass(scene, camera)).toContain('lift');
});
