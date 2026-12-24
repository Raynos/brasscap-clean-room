import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { still } from './still';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** As much of three's renderer as still.ts reaches into; `ready`: whether the program is compiled. */
function fake() {
  const log = { whole: 0, short: 0, ready: true, frame: 0 };
  const state = { updateNodes: [] as any[], updateBeforeNodes: [], updateAfterNodes: [] };
  const ros = new Map<any, any>();
  const renderer: any = {
    _nodes: { nodeFrame: { renderId: 0 }, needsRefresh: () => 1, getNodeFrameForRender: () => ({ updateNode() {}, updateBeforeNode() {} }), getCacheKey: () => 1 },
    _pipelines: { isReady: () => log.ready },
    _bindings: { _update() {} },
    _textures: { updateTexture() {} },
    _attributes: { update() {}, disposeVersion: 0 },
    backend: { draw: () => void log.short++, get: () => ({}) },
    _currentRenderBundle: null,
    _currentRenderContext: {},
    _currentSourceMaterial: null,
    _renderObjectDirect(o: any, material: any) {
      let ro = ros.get(o);
      if (!ro) {
        const buffers = Object.values(o.geometry.attributes);
        ros.set(o, (ro = { object: o, material, getNodeBuilderState: () => state, getBindings: () => [], getVertexBuffers: () => buffers }));
      }
      this._nodes.needsRefresh(ro);
      log.whole++;
    },
  };
  const S = still(renderer, THREE.REVISION)!;
  const lights = {};
  const draw = (o: THREE.Mesh, times = 1) => {
    for (let i = 0; i < times; i++) {
      renderer._nodes.nodeFrame.renderId++;
      renderer._renderObjectDirect(o, o.material, {}, {}, lights, null, null, undefined);
    }
  };
  return { S, log, draw, state };
}
const box = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());

describe('what has not changed', () => {
  it('is only drawn, once it has been drawn the same a few times', () => {
    const { log, draw } = fake();
    draw(box(), 10);
    expect(log.whole).toBeLessThan(6);
    expect(log.whole + log.short).toBe(10);
  });

  it.each([
    ['moves', (o: THREE.Mesh) => void (o.position.x++, o.updateMatrixWorld())],
    ['is another shape', (o: THREE.Mesh) => void (o.geometry.attributes.position!.needsUpdate = true)],
    ['is another colour', (o: THREE.Mesh) => void (o.material as THREE.MeshStandardMaterial).color.setRGB(0.3, 0.2, 0.1)],
    ['takes no more shade', (o: THREE.Mesh) => void (o.receiveShadow = !o.receiveShadow)],
  ])('goes the whole way in the very frame it %s', (_, change) => {
    const { log, draw } = fake();
    const o = box();
    draw(o, 10);
    const { whole } = log;
    change(o);
    draw(o);
    expect(log.whole).toBe(whole + 1);
  });

  it('is not counted as drawn while its program is still being compiled', () => {
    const { log, draw } = fake();
    log.ready = false;
    const o = box();
    draw(o, 20);
    expect(log.short).toBe(0);
    log.ready = true;
    draw(o, 3);
    expect(log.short).toBe(0);
    draw(o, 5);
    expect(log.short).toBeGreaterThan(0);
  });

  it('is never still when its shader asks something of the thing drawn that is not known here', () => {
    const { S, log, draw, state } = fake();
    class Handle { static type = 'UniformNode'; updateType = 'object'; value = 1; name = 'uFlash'; }
    state.updateNodes.push(new Handle());
    draw(box(), 20);
    expect(log.short).toBe(0);
    S.ask = true;
    draw(box(), 3);
    expect([...S.why.keys()].some((k) => k.includes('uFlash'))).toBe(true);
  });
});

describe('the camera, when a shadow map is drawn inside the picture', () => {
  /** Three's own keeping up of what a pass shares: a number is worked out again when the pass is another than the last it was worked out in. */
  function game() {
    let id = 0;
    let calls = 0;
    const last = new Map<object, number>();
    class Camera { static type = 'UniformNode'; updateType = 'render'; value = ''; }
    class Shade { static type = 'ShadowNode'; updateBeforeType = 'render'; }
    const camera = new Camera();
    const shade = new Shade();
    const now = { camera: 'picture' };
    const sent: string[] = [];
    const update = (n: any) => {
      if (last.get(n) === id) return;
      last.set(n, id);
      n.value = now.camera;
    };
    /** What the map holds is drawn: here nothing three would let go the short way (a body). */
    const map = () => {
      const was = { id, camera: now.camera };
      id = nodeFrame.renderId = ++calls;
      now.camera = 'sun';
      const body = Object.assign(new THREE.Mesh(), { isSkinnedMesh: true });
      renderer._renderObjectDirect(body, body.material, {}, {}, lights, null, null, undefined);
      id = nodeFrame.renderId = was.id;
      now.camera = was.camera;
    };
    let mapped = -1;
    const before = () => {
      if (mapped === id) return;
      mapped = id;
      map();
    };
    const frame = { updateNode: update, updateBeforeNode: before };
    const nodeFrame = { renderId: 0 };
    const group = [{ bindings: [{ groupNode: { shared: true } }] }];
    const ros = new Map<any, any>();
    const shaders = new Map<any, any>();
    const lights = {};
    const renderer: any = {
      _nodes: { nodeFrame, needsRefresh: () => 1, getNodeFrameForRender: () => frame, getCacheKey: () => 1 },
      _pipelines: { isReady: () => true },
      _bindings: { _update: () => void sent.push(camera.value) },
      _textures: { updateTexture() {} },
      _attributes: { update() {}, disposeVersion: 0 },
      backend: { draw: () => {}, get: () => ({}) },
      _currentRenderBundle: null,
      _currentRenderContext: {},
      _currentSourceMaterial: null,
      _renderObjectDirect(o: any, material: any) {
        if (o.isSkinnedMesh) return update(camera);
        let ro = ros.get(o);
        if (!ro) ros.set(o, (ro = { object: o, material, getNodeBuilderState: () => shaders.get(o), getBindings: () => group, getVertexBuffers: () => [] }));
        // (the whole way three sees to all of it itself)
        if (shaders.get(o).updateBeforeNodes.length) before();
        update(camera);
        this._nodes.needsRefresh(ro);
        sent.push(camera.value);
      },
    };
    const S = still(renderer, THREE.REVISION)!;
    const thing = (shaded: boolean) => {
      const o = box();
      shaders.set(o, { updateNodes: [camera], updateBeforeNodes: shaded ? [shade] : [], updateAfterNodes: [] });
      return o;
    };
    const picture = (list: THREE.Mesh[]): string[] => {
      sent.length = 0;
      id = nodeFrame.renderId = ++calls;
      for (const o of list) renderer._renderObjectDirect(o, o.material, {}, {}, lights, null, null, undefined);
      return [...sent];
    };
    return { S, thing, picture };
  }

  it('is the picture\'s own again for what is drawn after the map, though what came before had it already', () => {
    const { S, thing, picture } = game();
    const country = thing(false); // (takes no shade, so the map is not drawn yet)
    const rock = thing(true);
    const wall = thing(false);
    for (let i = 0; i < 12; i++) expect([i, ...new Set(picture([country, rock, wall]))]).toEqual([i, 'picture']);
    expect(S.drawn).toBeGreaterThan(0);
  });
});

/** Three's order of work for a picture whose rock draws the sun's map in the middle of it: the eye's place is one node, and each shader's list on the card holds what was last written there. */
function nested() {
  class Eye { static type = 'UniformNode'; updateType = 'render'; value = 0; }
  class Sun { static type = 'ShadowNode'; updateBeforeType = 'render'; }
  const eye = new Eye(), sun = new Sun();
  const nodeFrame = { renderId: 0 };
  let calls = 0;
  const seen = new Map<object, number>();
  const caster = box(), sky = box(), rock = box();
  /** What each thing's shader reads on the card. */
  const card = new Map<THREE.Mesh, number>();
  const frame = {
    camera: 0,
    updateNode(n: any) { if (seen.get(n) !== nodeFrame.renderId) seen.set(n, nodeFrame.renderId), (n.value = this.camera); },
    updateBeforeNode(n: any) { if (seen.get(n) !== nodeFrame.renderId) seen.set(n, nodeFrame.renderId), pass(-1, [caster]); },
  };
  const ros = new Map<any, any>();
  const update = (g: any) => void card.set(g.of, eye.value);
  const renderer: any = {
    _nodes: { nodeFrame, needsRefresh: () => 1, getCacheKey: () => 1, getNodeFrameForRender: (ro: any) => ((frame.camera = ro.camera.at), frame) },
    _pipelines: { isReady: () => true }, _bindings: { _update: update }, _textures: { updateTexture() {} }, _attributes: { update() {}, disposeVersion: 0 },
    backend: { draw() {}, get: () => ({}) }, _currentRenderBundle: null, _currentRenderContext: null, _currentSourceMaterial: null,
    _renderObjectDirect(o: any, material: any, _s: any, camera: any) {
      const state = { updateNodes: [eye], updateBeforeNodes: o === rock ? [sun] : [], updateAfterNodes: [] };
      const group = { of: o, bindings: [{ groupNode: { shared: true } }] };
      let ro = ros.get(o);
      if (!ro) ros.set(o, (ro = { object: o, material, getNodeBuilderState: () => state, getBindings: () => [group], getVertexBuffers: () => buffers }));
      const buffers = ro.buffers ?? (ro.buffers = Object.values(o.geometry.attributes));
      ro.camera = camera;
      if (o === rock) this._nodes.getNodeFrameForRender(ro).updateBeforeNode(sun);
      this._nodes.getNodeFrameForRender(ro).updateNode(eye);
      this._nodes.needsRefresh(ro);
      update(group);
    },
  };
  const S = still(renderer, THREE.REVISION)!;
  const lights = {}, contexts = new Map<number, object>(), cameras = new Map<number, object>();
  function pass(at: number, list: THREE.Mesh[]): void {
    const was = nodeFrame.renderId, ctx = renderer._currentRenderContext;
    nodeFrame.renderId = ++calls;
    renderer._currentRenderContext = contexts.get(at) ?? contexts.set(at, {}).get(at);
    const camera = cameras.get(at) ?? cameras.set(at, { at }).get(at);
    for (const o of list) renderer._renderObjectDirect(o, o.material, {}, camera, lights, null, null, undefined);
    nodeFrame.renderId = was;
    renderer._currentRenderContext = ctx;
  }
  return { S, card, caster, sky, rock, picture: () => pass(1, [sky, rock]) };
}

it('draws nothing through the sun\'s eye when the sun\'s map is drawn in the middle of the picture', () => {
  const { S, card, caster, sky, rock, picture } = nested();
  for (let i = 0; i < 40; i++) {
    if (i === 20) caster.position.x++, caster.updateMatrixWorld();
    const { drawn } = S;
    picture();
    if (i > 8 && i < 20) expect(S.drawn).toBeGreaterThan(drawn);
    expect([i, card.get(sky), card.get(rock)]).toEqual([i, 1, 1]);
  }
});
