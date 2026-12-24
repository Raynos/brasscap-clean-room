import * as THREE from 'three';
import Pipeline from 'three/src/renderers/common/StandardDrawingPipeline.js';
import { expect, it } from 'vitest';
import { keepPlaces } from './places';
import { holdsStanding, shortLists, stands, walks } from './standing';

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

/** Three's own gathering of a pass, what it hands on written down, and how many things its own way was asked of. */
function real(scene: THREE.Scene) {
  const line = Object.assign(new Pipeline(), { renderer: { sortObjects: true } }) as any;
  const out: string[] = [];
  let asked = 0;
  const own = line.project;
  line.project = function (...a: unknown[]) {
    asked++;
    return own.apply(this, a);
  };
  line.pushRenderItem = (_l: unknown, o: THREE.Object3D, _g: unknown, m: THREE.Material, order: number, z: number, part: { start: number } | null) => out.push([o.name, m.name, order, z.toFixed(5), part?.start].join(' '));
  const list = { begin() {}, finish() {}, pushLight: (o: THREE.Object3D) => out.push(`light ${o.name}`) };
  shortLists({ drawingPipeline: line }, scene);
  return (camera: THREE.Camera, on = true): { out: string[]; asked: number } => {
    walks.on = on;
    out.length = asked = 0;
    line.begin(camera, {});
    line.beginRenderList(list);
    line.project(scene, camera, 0, list, { shadowPass: false });
    line.finishRenderList(list);
    walks.on = true;
    return { out: [...out], asked };
  };
}

it('asks a body for what hangs on its bones, and not every bone', () => {
  const scene = new THREE.Scene();
  const go = real(scene);
  const camera = new THREE.OrthographicCamera(-9, 9, 9, -9, -9, 9);
  const pass = () => go(camera).out.map((s) => s.split(' ')[0]).sort();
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

it('hands on what three does, in its order, whatever the scene is made of and however it is changed', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
  const mats = ['a', 'b', 'c'].map((name, i) => Object.assign(new THREE.MeshBasicMaterial(), { name, visible: i < 2 }));
  const box = new THREE.BoxGeometry(1, 1, 1);
  let n = 0;
  const made: THREE.Object3D[] = [];
  const make = (): THREE.Object3D => {
    const o = pick([
      () => new THREE.Object3D(), () => new THREE.Group(), () => new THREE.Mesh(box.clone(), pick(mats)), () => new THREE.Mesh(box, [mats[0]!, mats[2]!, mats[1]!, mats[0]!, mats[1]!, mats[1]!]),
      () => new THREE.Points(box, pick(mats) as never), () => new THREE.PointLight(), () => new THREE.Bone(), () => new THREE.Mesh(box, pick(mats)),
      () => new THREE.Sprite(Object.assign(new THREE.SpriteMaterial(), { name: 's' })),
      () => { const l = new THREE.LOD(); for (const d of [0, 6, 14]) l.addLevel(Object.assign(new THREE.Mesh(box, mats[0]), { name: `lod${d}` }), d); return l; },
    ])();
    o.name = `${o.type}${n++}`;
    o.position.set(rnd() * 16 - 8, rnd() * 16 - 8, rnd() * 16 - 8);
    o.renderOrder = Math.floor(rnd() * 4);
    o.visible = rnd() > 0.15;
    if (rnd() < 0.2) o.layers.set(pick([1, 2]));
    if (rnd() < 0.2) o.frustumCulled = false;
    made.push(o);
    return o;
  };
  const scene = new THREE.Scene();
  for (let i = 0; i < 260; i++) {
    const o = make();
    pick([scene, ...made.filter((m) => m !== o)]).add(o);
  }
  const go = real(scene);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 40);
  let most = 0;
  for (let round = 0; round < 60; round++) {
    for (let k = 0; k < 8; k++) {
      const o = pick(made);
      const to = pick([scene, ...made]);
      let loop = false;
      for (let p: THREE.Object3D | null = to; p; p = p.parent) loop ||= p === o;
      if (rnd() < 0.4) o.visible = !o.visible;
      else if (rnd() < 0.3) o.removeFromParent();
      else if (!loop) rnd() < 0.5 ? to.add(o) : to.attach(o);
    }
    camera.position.set(rnd() * 20 - 10, rnd() * 20 - 10, 12);
    camera.lookAt(0, 0, 0);
    camera.layers.set(0);
    if (round % 3 === 0) camera.layers.enable(1);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    const ours = go(camera);
    const theirs = go(camera, false);
    expect(ours.out, `round ${round}`).toEqual(theirs.out);
    most = Math.max(most, ours.out.length);
    expect(ours.asked).toBeLessThan(theirs.asked);
  }
  expect(most).toBeGreaterThan(20);
});
