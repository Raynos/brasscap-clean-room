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
