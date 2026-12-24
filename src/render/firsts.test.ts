import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { spread } from './firsts';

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
    getForRender(o: { material: { uuid: string } }, promises: Promise<void>[] | null = null) {
      asked.push(promises);
      if (this.caches.has(o.material.uuid)) return;
      this.caches.set(o.material.uuid, { cacheKey: o.material.uuid });
      promises?.push(Promise.resolve());
    },
    updateForRender(o: never) { this.getForRender(o); },
  };
  const r = {
    _pipelines: pipelines,
    _nodes: { nodeFrame: { frameId: 1 }, nodeBuilderCache: new Map() },
    _currentRenderContext: {},
    _renderTarget: null, _mrt: null, contextNode: null, outputColorSpace: '', _callDepth: 1,
    _renderObjectDirect(object: THREE.Object3D, material: { uuid: string }) {
      hook.before?.(); // (what three does in `updateBefore`)
      if (owner.get(object) !== material.uuid) {
        owner.set(object, material.uuid);
        for (const t = performance.now(); performance.now() - t < cost;);
        this._pipelines.updateForRender({ material } as never);
      }
      drawn.push(object.name);
    },
  };
  const F = spread(r);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const draw = (o: THREE.Mesh, m: object = o.material as THREE.Material, c: THREE.Camera = camera) =>
    (r._renderObjectDirect as (...a: unknown[]) => void)(o, m, scene, c, null, null, null, null);
  const mesh = (name: string) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    o.name = name;
    scene.add(o);
    return o;
  };
  return Object.assign(hook, { r, F, drawn, asked, draw, mesh, scene, pipelines });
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
    const all = ['a', 'b', 'c'].map(s.mesh);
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
});
