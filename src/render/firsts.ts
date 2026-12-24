// The first time a thing is drawn costs far more than every time after: three writes its shader, the graphics
// chip compiles it, and its points and pictures are sent over. Done in the frame that first sees it, arriving on
// Main Street held the picture for two seconds. Here no frame pays more than a little of that:
//   - what is new to a pass gets a share of each frame, nearest first; what does not fit is drawn a frame or two on;
//   - a new program is compiled beside the game, and its thing is drawn from the frame it is ready;
//   - a program once made is kept, so the next of a kind that had died out does not make it again;
//   - and what stands near but has not been seen is made ready ahead, a few a frame (`Ahead`).
//
// Reaches into three's inside, so it holds for the one release it was read against (as render/lean.ts does).
import * as THREE from 'three';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** What a frame may spend on things it has not drawn before, ms; and after a cut, when half the picture is new. */
export const SHARE = 4;
const AFTER_CUT = 8;
const CUT = 60;
/** How far round the lens things are made ready ahead, m: on a desktop, and where memory is short. */
const ROUND = [160, 80] as const;
/** Before anything by distance: the first of its kind. */
const KIND = -1e6;
/** Programs kept after the last thing that used them has gone. */
const KEPT = 600;

export interface Firsts {
  /** Off while the first picture is made behind the title: there everything is wanted at once. */
  on: boolean;
  /** Ready ahead of being seen: call between frames, with the ms it may take. Returns what it took. */
  ahead(ms: number): number;
  /** For checks: what was new, when it was drawn first and what it took. */
  log: ((what: { name: string; kind: string; pass: string; ms: number; /** programs compiled for it */ programs: number }) => void) | null;
  /** Things put off to a later frame, in all. */
  putOff: number;
}

let made: Firsts | null = null;
/** The one of the renderer in use, once `spread` has been called. */
export const firsts = (): Firsts | null => made;

/** Call once the renderer is up, on the release `lean` holds for. */
export function spread(renderer: any): Firsts {
  const pipelines = renderer._pipelines;
  const own = renderer._renderObjectDirect;
  /** by pass: what has been drawn in it */
  const seen = new WeakMap<object, WeakSet<object>>();
  const knownIn = (context: object): WeakSet<object> => {
    let k = seen.get(context);
    if (!k) seen.set(context, (k = new WeakSet()));
    return k;
  };
  /** the sun's still maps that were drawn without something: drawn again when it is ready */
  const owed = new Set<any>();
  const sink: Promise<void>[] = [];
  let frame = -1;
  let spent = 0;
  let share = SHARE;
  let late = 0;
  let coming = 0;
  let beside = false;
  let sun: any = null;
  /** how the scene itself is drawn, for `ahead` to make things ready the same way */
  let picture: any = null;

  const F: Firsts = (made = { on: false, ahead, log: null, putOff: 0 });

  // ---- a program once made is kept
  const releasePipeline = pipelines._releasePipeline;
  const releaseProgram = pipelines._releaseProgram;
  pipelines._releasePipeline = function (p: any) {
    if (p.isComputePipeline || this.caches.size > KEPT) releasePipeline.call(this, p);
  };
  pipelines._releaseProgram = function (p: any) {
    if (p.stage === 'compute' || this.caches.size > KEPT) releaseProgram.call(this, p);
  };

  // (and what three wrote for it: 20 to 60 ms of script a kind)
  const written = renderer._nodes.nodeBuilderCache;
  const forget = written.delete;
  written.delete = function (key: any) {
    return this.size > KEPT && forget.call(this, key);
  };

  // ---- a new one is compiled beside the game
  pipelines.updateForRender = function (o: any) {
    if (!beside) {
      this.getForRender(o);
      return;
    }
    sink.length = 0;
    this.getForRender(o, sink);
    for (const p of sink) {
      coming++;
      void p.then(() => coming--);
    }
  };

  let ofCamera: any = null;
  let itsTier: any = null;
  const tierOf = (scene: any, camera: any): any => {
    if (camera !== ofCamera) {
      ofCamera = camera;
      itsTier = findTier(scene, camera);
    }
    return itsTier;
  };
  const findTier = (scene: any, camera: any): any => {
    sun ??= scene.children.find((l: any) => l.isDirectionalLight && l.shadow?.shadowNode?.tiers);
    for (const t of sun?.shadow.shadowNode.tiers ?? []) {
      if (t.lw.shadow.camera === camera) return t;
      if (t.live?.lw.shadow.camera === camera) return t.live;
    }
    return null;
  };

  // ---- a frame has only so much for what is new
  renderer._renderObjectDirect = function (object: any, material: any, scene: any, camera: any, lights: any, group: any, clip: any, pass: any) {
    const context = this._currentRenderContext;
    const known = knownIn(context);
    if (!scene.isScene) {
      own.call(this, object, material, scene, camera, lights, group, clip, pass);
      return;
    }
    if (known.has(object)) {
      // (it may still want a new program: a material that has changed, a body drawn thin before the lens)
      const programs = pipelines.caches.size;
      const outer = beside; // (the sun's maps are drawn in the middle of the picture's first draw)
      beside = F.on && !(material.isShadowPassMaterial && !tierOf(scene, camera)?.def.radius);
      try {
        own.call(this, object, material, scene, camera, lights, group, clip, pass);
      } finally {
        beside = outer;
      }
      if (pipelines.caches.size > programs) F.log?.({ name: `${object.name || object.type} again`, kind: material.name || material.type, pass: material.isShadowPassMaterial ? 'shadow' : 'scene', ms: 0, programs: pipelines.caches.size - programs });
      return;
    }
    // (the frame gives everything new this a third of a second later (base/gfx.ts `adopt`), and it was built twice for it)
    if (object.isMesh && !object.receiveShadow) object.receiveShadow = true;
    const now = this._nodes.nodeFrame.frameId;
    if (now !== frame) {
      frame = now;
      spent = 0;
      share = late > CUT ? AFTER_CUT : SHARE;
      late = 0;
    }
    const tier = material.isShadowPassMaterial ? tierOf(scene, camera) : null;
    if (!tier && !material.isShadowPassMaterial && camera.isPerspectiveCamera) picture = { target: this._renderTarget, mrt: this._mrt, node: this.contextNode, space: this.outputColorSpace, depth: this._callDepth, context, camera, scene };
    // (the map of the whole zone is drawn once, with everything in it)
    const waits = F.on && !(material.isShadowPassMaterial && !tier?.def.radius);
    if (waits && spent > share) {
      late++;
      F.putOff++;
      if (tier) owed.add(tier);
      return;
    }
    known.add(object);
    const t = performance.now();
    const programs = pipelines.caches.size;
    const outer = beside;
    beside = waits;
    try {
      own.call(this, object, material, scene, camera, lights, group, clip, pass);
    } finally {
      beside = outer;
    }
    const ms = performance.now() - t;
    spent += ms;
    if (waits && tier && coming) owed.add(tier);
    F.log?.({ name: object.name || object.type, kind: material.name || material.type, pass: material.isShadowPassMaterial ? 'shadow' : 'scene', ms, programs: pipelines.caches.size - programs });
  };

  // ---- what stands near, before it is seen
  let near: { o: any; d: number }[] = [];
  let looked = 0;
  let calls = 0;
  let each = 0.4;
  const round = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 ? ROUND[1] : ROUND[0];
  const _c = new THREE.Vector3();
  /** one of each kind is made ready wherever it is, shown or not: a flash, a ring, the rope. The next of its kind is cheap. */
  const kinds = new Set<string>();
  const kindOf = (o: any): string => {
    let k = `${o.material.id} ${o.isSkinnedMesh ? 's' : o.isInstancedMesh ? 'i' + (o.instanceColor ? 'c' : '') : ''}`;
    for (const n in o.geometry.attributes) k += ' ' + n;
    return k;
  };
  const look = (o: any, known: WeakSet<object>, eye: THREE.Vector3, shown: boolean): void => {
    shown &&= o.visible;
    if (o.isMesh && !Array.isArray(o.material) && o.material?.visible && o.geometry?.attributes.position) {
      const kind = kindOf(o);
      if (known.has(o)) kinds.add(kind);
      else if (!kinds.has(kind)) {
        kinds.add(kind);
        near.push({ o, d: KIND });
      } else if (shown) {
        const s = o.boundingSphere ?? o.geometry.boundingSphere;
        const d = s ? _c.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(eye) - s.radius : _c.setFromMatrixPosition(o.matrixWorld).distanceTo(eye);
        if (d < round) near.push({ o, d });
      }
    }
    for (const c of o.children) look(c, known, eye, shown);
  };
  function ahead(ms: number): number {
    if (!coming && owed.size) {
      for (const t of owed) t.drawn = false;
      owed.clear();
    }
    // (a frame that had new things of its own has done its share)
    if (!picture || calls > 1 || (spent > 1 && renderer._nodes.nodeFrame.frameId === frame)) return 0;
    const t0 = performance.now();
    const known = knownIn(picture.context);
    if (!near.length) {
      if (t0 - looked < 700) return 0;
      looked = t0;
      look(picture.scene, known, _c2.setFromMatrixPosition(picture.camera.matrixWorld), true);
      near.sort((a, b) => b.d - a.d);
      return performance.now() - t0;
    }
    const some: any[] = [];
    const n = Math.min(24, Math.max(1, Math.floor(ms / each)));
    while (some.length < n && near.length) {
      const { o, d } = near.pop()!;
      if (known.has(o) || !o.parent) continue;
      known.add(o);
      o.receiveShadow = true;
      some.push(o);
      if (d === KIND) break; // (a program to write: one a frame)
    }
    if (some.length) {
      make(some);
      const took = performance.now() - t0;
      each += (Math.max(0.02, took / some.length) - each) * 0.3;
      return took;
    }
    return 0;
  }
  const _c2 = new THREE.Vector3();
  const batch: any = new THREE.Object3D();
  batch.matrixWorldAutoUpdate = false;
  /** the same road as the picture's own first draw: its target, its depth of calls, its colour space */
  function make(some: any[]): void {
    const r = renderer;
    const was = { target: r._renderTarget, mrt: r._mrt, node: r.contextNode, space: r.outputColorSpace, depth: r._callDepth };
    const culled = some.map((o) => [o.frustumCulled, o.visible]);
    for (const o of some) {
      o.frustumCulled = false;
      o.visible = true;
    }
    batch.children = some;
    calls++;
    try {
      r.outputColorSpace = picture.space;
      r.setRenderTarget(picture.target);
      r.setMRT(picture.mrt);
      r.contextNode = picture.node;
      r._callDepth = picture.depth - 1;
      r.compileAsync(batch, picture.camera, picture.scene).catch((e: unknown) => console.warn('firsts: made on first sight instead', e)).finally(() => calls--);
    } finally {
      r._callDepth = was.depth;
      r.contextNode = was.node;
      r.setMRT(was.mrt);
      r.setRenderTarget(was.target);
      r.outputColorSpace = was.space;
      some.forEach((o, i) => ([o.frustumCulled, o.visible] = culled[i]!));
      batch.children = [];
    }
  }
  renderer.firsts = F; // (for checks: docs/v3/checks/hitches.mjs)
  return F;
}
