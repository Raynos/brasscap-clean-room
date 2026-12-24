import * as THREE from 'three';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { setTier } from '../base/tier';
import { spread } from './firsts';

interface Drawn { object: THREE.Object3D; material: { uuid: string }; scene: THREE.Scene; camera: THREE.Camera }

/** As much of three's renderer as `spread` reaches into; each new thing takes `cost` ms and one program a material. */
function stand(cost = 0) {
  const drawn: string[] = [];
  const asked: unknown[] = [];
  const owner = new Map<object, string>();
  const hook: { before: (() => void) | null } = { before: null };
  const pipelines = {
    caches: new Map<string, object>(),
    _releasePipeline(p: { cacheKey: string }) { this.caches.delete(p.cacheKey); },
    _releaseProgram() {},
    getForRender(o: Drawn) {
      if (!this.caches.has(o.material.uuid)) this._getRenderPipeline(o, null, null, o.material.uuid, null);
    },
    _getRenderPipeline(o: Drawn, _v: null, _f: null, key: string, promises: Promise<void>[] | null) {
      asked.push(promises);
      this.caches.set(key, { cacheKey: key });
      promises?.push(Promise.resolve());
    },
    ready: true,
    isReady(_o: Drawn) { return this.ready; },
    get: () => ({ pipeline: {} }),
    backend: { createRenderPipeline: (_o: Drawn, promises: null) => void asked.push(promises) },
    updateForRender(o: Drawn) { this.getForRender(o); },
  };
  const r = {
    _pipelines: pipelines,
    _nodes: { nodeFrame: { frameId: 1 }, nodeBuilderCache: new Map() },
    _currentRenderContext: {},
    _renderTarget: null, _mrt: null, contextNode: null, outputColorSpace: '', _callDepth: 1,
    _renderObjectDirect(object: THREE.Object3D, material: { uuid: string }, scene: THREE.Scene, camera: THREE.Camera) {
      hook.before?.(); // (what three does in `updateBefore`)
      if (owner.get(object) !== material.uuid) {
        owner.set(object, material.uuid);
        for (const t = performance.now(); performance.now() - t < cost;);
        this._pipelines.updateForRender({ object, material, scene, camera });
      }
      drawn.push(object.name);
    },
  };
  const F = spread(r);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const draw = (o: THREE.Mesh, m: object = o.material as THREE.Material, c: THREE.Camera = camera) =>
    (r._renderObjectDirect as (...a: unknown[]) => void)(o, m, scene, c, null, null, null, null);
  /** small and far off unless told: what may come late */
  const mesh = (name: string, z = -300) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    o.name = name;
    o.position.z = z;
    o.updateMatrixWorld();
    o.geometry.computeBoundingSphere();
    scene.add(o);
    return o;
  };
  return Object.assign(hook, { r, F, drawn, asked, draw, mesh, scene, camera, pipelines });
}

describe('nothing new holds a frame up', () => {
  it('draws everything at once behind the title, and compiles it there and then', () => {
    const s = stand(3);
    for (let i = 0; i < 4; i++) s.draw(s.mesh('m' + i));
    expect(s.drawn).toHaveLength(4);
    expect(s.asked.every((p) => p === null)).toBe(true);
  });
  it('in play, puts off what does not fit in the frame, and draws it in the next', () => {
    const s = stand(5);
    s.F.on = true;
    const all = ['a', 'b', 'c'].map((n) => s.mesh(n));
    for (const o of all) s.draw(o);
    expect(s.drawn).toEqual(['a']);
    expect(s.F.putOff).toBe(2);
    s.r._nodes.nodeFrame.frameId++;
    for (const o of all) s.draw(o);
    expect(s.drawn).toEqual(['a', 'a', 'b']);
    // (and its program is asked for beside the game)
    expect(s.asked.every((p) => Array.isArray(p))).toBe(true);
  });
  it('never puts off what was drawn before', () => {
    const s = stand(5);
    const old = s.mesh('old');
    s.draw(old);
    s.F.on = true;
    s.r._nodes.nodeFrame.frameId++;
    s.draw(s.mesh('new'));
    s.draw(old);
    expect(s.drawn).toEqual(['old', 'new', 'old']);
  });
  it('gives a newcomer the shadow it will be given anyway, before its program is written', () => {
    const s = stand();
    const o = s.mesh('m');
    expect(o.receiveShadow).toBe(false);
    s.draw(o);
    expect(o.receiveShadow).toBe(true);
  });
  it('keeps a program when the last thing that used it is gone', () => {
    const s = stand();
    const o = s.mesh('m');
    s.draw(o);
    s.pipelines._releasePipeline(s.pipelines.caches.get((o.material as THREE.Material).uuid) as never);
    expect(s.pipelines.caches.size).toBe(1);
  });
  it("draws the sun's still map again when what it was drawn without is there", async () => {
    const s = stand(5);
    const sun = new THREE.DirectionalLight();
    const lens = new THREE.OrthographicCamera();
    const tier = { drawn: true, def: { radius: 24 }, lw: { shadow: { camera: lens } } };
    (sun.shadow as unknown as { shadowNode: object }).shadowNode = { tiers: [tier] };
    s.scene.add(sun);
    s.F.on = true;
    const cast = { uuid: 'cast', isShadowPassMaterial: true };
    s.draw(s.mesh('a'), cast, lens);
    s.draw(s.mesh('b'), cast, lens);
    await Promise.resolve();
    await Promise.resolve();
    s.F.ahead(2);
    expect(tier.drawn).toBe(false);
  });
  it('compiles beside the game although the shadow maps are drawn in the middle of it', () => {
    const s = stand();
    s.F.on = true;
    const shadow = s.mesh('its shadow');
    s.before = () => {
      s.before = null;
      s.draw(shadow);
    };
    s.draw(s.mesh('body'));
    expect(s.drawn).toEqual(['its shadow', 'body']);
    expect(s.asked.every((p) => p !== null)).toBe(true);
  });
  it('and when something drawn before wants another program', () => {
    const s = stand();
    const o = s.mesh('body');
    s.draw(o);
    s.F.on = true;
    s.draw(o, new THREE.MeshBasicMaterial());
    expect(s.asked.map((p) => p !== null)).toEqual([false, true]);
  });
  it('never holds back a body, what is near, what is large, or what is marked', () => {
    const s = stand(5);
    s.F.on = true;
    s.draw(s.mesh('far'));
    const skin = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    skin.name = 'foe';
    skin.position.z = -400;
    skin.updateMatrixWorld();
    const flash = s.mesh('flash');
    flash.userData.now = true;
    const mesa = s.mesh('mesa', -900);
    mesa.scale.setScalar(60);
    mesa.updateMatrixWorld();
    for (const o of [skin, s.mesh('gun', -1), flash, mesa]) s.draw(o);
    s.draw(s.mesh('pebble'));
    expect(s.drawn).toEqual(['far', 'foe', 'gun', 'flash', 'mesa']);
    // each had no program: said, for whoever makes them ready ahead
    expect(s.F.missed).toHaveLength(4);
    expect(s.asked.map((p) => p !== null)).toEqual([true, false, false, false, false]);
  });
  it('makes a program that is still coming at once for a body', () => {
    const s = stand();
    s.F.on = true;
    s.pipelines.ready = false;
    const material = { uuid: 'm' };
    const scene = s.scene, camera = new THREE.PerspectiveCamera();
    s.pipelines.isReady({ object: s.mesh('far'), material, scene, camera });
    expect(s.asked).toHaveLength(0);
    s.pipelines.isReady({ object: s.mesh('gun', -1), material, scene, camera });
    expect(s.asked).toEqual([null]);
  });
  it('makes a body that has just come ready before all that stands about', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    try {
      const s = stand();
      const made: string[] = [];
      Object.assign(s.r, {
        setRenderTarget() {}, setMRT() {}, _createObjectPipeline() {},
        compileAsync(lot: THREE.Object3D) {
          made.push(...lot.children.map((o) => o.name));
          return Promise.resolve();
        },
      });
      const paint = new THREE.MeshBasicMaterial();
      const rock = (i: number) => Object.assign(s.mesh('rock' + i, -30 - i), { material: paint });
      for (let i = 0; i < 40; i++) rock(i);
      s.F.on = true;
      s.draw(rock(99));
      const step = async () => {
        s.r._nodes.nodeFrame.frameId++;
        vi.advanceTimersByTime(20);
        s.F.ahead(0.01);
        for (let i = 0; i < 5; i++) await Promise.resolve();
      };
      for (let i = 0; i < 6; i++) await step();
      expect(made[0]).toBe('rock0'); // (the nearest of them)
      const foe = Object.assign(new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial()), { name: 'foe' });
      foe.position.z = -90;
      foe.visible = false;
      s.scene.add(foe);
      const before = made.length;
      vi.advanceTimersByTime(1500);
      for (let i = 0; i < 6; i++) await step();
      expect(made.slice(before, before + 2)).toContain('foe');
      expect(made.length).toBeLessThan(30);
    } finally {
      vi.useRealTimers();
    }
  });
  it('shows three the same lights as the scene has, without going through the scene for them each time', async () => {
    const s = stand();
    const seen: string[][] = [];
    Object.assign(s.r, {
      setRenderTarget() {}, setMRT() {}, _createObjectPipeline() {},
      compileAsync(_lot: THREE.Object3D, _c: THREE.Camera, scene: THREE.Scene) {
        const lights = (from: { traverseVisible: THREE.Object3D['traverseVisible'] }) => {
          const all: string[] = [];
          from.traverseVisible.call(scene, (o) => void ((o as THREE.Light).isLight && all.push(o.name)));
          return all;
        };
        expect(lights(scene)).toEqual(lights(THREE.Object3D.prototype));
        seen.push(lights(scene));
        return Promise.resolve();
      },
    });
    const lamp = (name: string) => Object.assign(new THREE.PointLight(), { name });
    const post = new THREE.Group();
    post.add(lamp('post'));
    s.scene.add(lamp('sun'), post);
    s.F.on = true;
    s.draw(s.mesh('one', -5));
    const more = async (name: string) => {
      s.mesh(name, -30);
      for (let i = 0; i < 6; i++) {
        s.r._nodes.nodeFrame.frameId++;
        s.F.ahead(2);
        for (let k = 0; k < 5; k++) await Promise.resolve();
      }
    };
    await more('two');
    expect(seen.at(-1)).toEqual(['sun', 'post']);
    post.visible = false;
    await more('three');
    expect(seen.at(-1)).toEqual(['sun']);
    post.visible = true;
    const cart = new THREE.Group();
    cart.add(new THREE.Group().add(lamp('cart')));
    s.scene.add(cart);
    await more('four');
    expect(seen.at(-1)).toEqual(['sun', 'post', 'cart']);
    s.scene.remove(post);
    await more('five');
    expect(seen.at(-1)).toEqual(['sun', 'cart']);
    expect(Object.hasOwn(s.scene, 'traverseVisible')).toBe(false);
  });
  it('has an end: with all made it asks nothing more of the scene, until something is put in or the lens has gone on', async () => {
    const s = stand();
    const made: string[] = [];
    Object.assign(s.r, {
      setRenderTarget() {}, setMRT() {}, _createObjectPipeline() {},
      compileAsync(lot: THREE.Object3D) {
        made.push(...lot.children.map((o) => o.name));
        return Promise.resolve();
      },
    });
    const paint = new THREE.MeshBasicMaterial();
    const rock = (i: number, z: number) => Object.assign(s.mesh('rock' + i, z), { material: paint });
    for (let i = 0; i < 10; i++) rock(i, -30 - i);
    rock(50, -400);
    s.F.on = true;
    s.draw(rock(99, -5));
    const run = async (n: number) => {
      for (let i = 0; i < n; i++) {
        s.r._nodes.nodeFrame.frameId++;
        s.F.ahead(2);
        for (let k = 0; k < 5; k++) await Promise.resolve();
      }
    };
    await run(30);
    expect(made).toHaveLength(10);
    expect(s.F.waiting).toBe(0);
    // (nothing of the scene is so much as looked at)
    let looked = 0;
    const kids = s.scene.children;
    Object.defineProperty(s.scene, 'children', { get: () => (looked++, kids), configurable: true });
    await run(200);
    expect(looked).toBe(0);
    Object.defineProperty(s.scene, 'children', { value: kids, writable: true, configurable: true });
    // somebody put together first and brought in whole, hidden
    const rider = new THREE.Group();
    const body = Object.assign(new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial()), { name: 'body' });
    rider.visible = false;
    rider.add(body);
    await run(4);
    expect(made).toHaveLength(10);
    s.scene.add(rider);
    await run(4);
    expect(made.slice(10)).toEqual(['body']);
    // and the far rock when the lens comes near it
    s.camera.position.z = -380;
    s.camera.updateMatrixWorld();
    await run(6);
    expect(made.slice(11)).toEqual(['rock50']);
  });
  it('leaves what only a scene to come has for a moment with time to spare', async () => {
    const s = stand();
    const made: string[] = [];
    Object.assign(s.r, {
      setRenderTarget() {}, setMRT() {}, _createObjectPipeline() {},
      compileAsync(lot: THREE.Object3D) {
        made.push(...lot.children.map((o) => o.name));
        return Promise.resolve();
      },
    });
    s.F.on = true;
    s.draw(s.mesh('seen', -5));
    const run = async (ms: number) => {
      for (let i = 0; i < 12; i++) {
        s.r._nodes.nodeFrame.frameId++;
        s.F.ahead(ms);
        for (let k = 0; k < 5; k++) await Promise.resolve();
      }
    };
    await run(2);
    const prop = Object.assign(s.mesh('prop', -900), { material: new THREE.MeshNormalMaterial() });
    prop.userData.later = true;
    Object.assign(s.mesh('barrel', -900), { material: new THREE.MeshLambertMaterial() });
    await run(0);
    expect(made).toEqual(['barrel']);
    // (without any it gets one in thirty frames)
    await run(0);
    expect(made).toEqual(['barrel', 'prop']);
    // (and one that is wanted now goes before the rest, spare time or not)
    const table = Object.assign(s.mesh('table', -900), { material: new THREE.MeshToonMaterial() });
    table.userData.later = true;
    await run(0);
    expect(s.F.ready(table)).toBe(false);
    s.F.first([table]);
    await run(0);
    expect(s.F.ready(table)).toBe(true);
    expect(made.at(-1)).toBe('table');
  });
  it.each([false, true])('writes the shader of what has not been met a stage a frame, and gives the renderer back in between (on a phone, what is out of sight: %s)', (phone) => {
    setTier(phone);
    onTestFinished(() => setTier(false));
    const s = stand();
    const r = s.r as unknown as Record<string, unknown> & { _nodes: Record<string, unknown> };
    const did: string[] = [];
    let inside = 0;
    const slow = () => { for (const t = performance.now(); performance.now() - t < 2;); };
    const say = (what: string) => () => { expect(inside).toBe(1); did.push(what); slow(); };
    Object.assign(r, {
      setRenderTarget() {}, setMRT() {},
      _beginPreCompile() { inside++; },
      _finishPreCompile() { inside--; },
      _compilationPromises: [] as unknown[],
      _createObjectPipeline(this: { _compilationPromises: unknown[] }, object: THREE.Mesh) { this._compilationPromises.push({ object, precompilationState: {} }); },
      compileAsync(this: { _createObjectPipeline(o: THREE.Object3D): void }, lot: THREE.Object3D) {
        for (const o of lot.children) if (o.visible && o.layers.test(new THREE.Layers())) this._createObjectPipeline(o);
        return Promise.resolve();
      },
      _objects: { get: (object: THREE.Mesh) => ({ object, material: object.material, scene: s.scene, camera: new THREE.PerspectiveCamera() }) },
      _geometries: { updateForRender() {} },
      _bindings: { updateForRender() {} },
    });
    const node = { build: () => say('build')() };
    Object.assign(r._nodes, {
      get: () => ({}),
      getForRenderCacheKey: () => 'k',
      _createNodeBuilder: () => ({ context: {}, flowNodes: { vertex: [node], fragment: [node] }, prebuild: say('prebuild'), setBuildStage() {}, setShaderStage() {}, flowNode: say('flow'), buildCode: say('code'), buildUpdateNodes() {} }),
      _createNodeBuilderState: () => 'written',
      updateBefore() {}, updateForRender() {}, updateAfter() {},
    });
    s.F.on = true;
    s.draw(s.mesh('seen')); // (how the picture is drawn is known from here)
    s.r._nodes.nodeFrame.frameId++;
    const hidden = s.mesh('hidden');
    hidden.material = new THREE.MeshNormalMaterial() as never;
    hidden.visible = false;
    // (as a body's plainest level is while it is near: off the lens's layer, casting its shadow)
    if (!phone) {
      Object.assign(hidden, { isSkinnedMesh: true });
      hidden.layers.disable(0);
    }
    const mask = hidden.layers.mask;
    let most = 0;
    let last = 0;
    for (let i = 0; i < 120 && s.asked.length < 2; i++) {
      const before = did.length;
      s.F.ahead(phone ? 0 : 2);
      most = Math.max(most, did.length - before);
      if (did.length === before) continue;
      if (phone && last) expect(i - last).toBeGreaterThanOrEqual(5);
      last = i;
    }
    expect(did).toEqual(['prebuild', 'build', 'build', 'build', 'build', 'flow', 'flow', 'code']);
    expect(most).toBe(1);
    expect(inside).toBe(0);
    expect(hidden.visible).toBe(false);
    expect(hidden.layers.mask).toBe(mask);
    expect(r._nodes.nodeBuilderCache).toEqual(new Map([['k', 'written']]));
  });
});
