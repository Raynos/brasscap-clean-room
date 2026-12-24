// Most of what is on the screen has not moved since the last frame, nor changed in any way: a wall, a rock, a
// barrel. Three does not know. For every such thing, in every pass, it works out its matrices again, compares
// every number its shader is given with what was sent, walks its textures, and asks whether its pipeline still
// fits: some 5 to 10 millionths of a second each, 500 times a frame, the greatest part of the game's own work.
//
// Here a thing that was drawn the same three times over is remembered with everything that could change it. While
// none of that has changed it is only drawn. What could change it:
//   its own      its place, its shape (every buffer's version), its copies, whether it takes shade
//   its paint's  the material's version and its settings; every number and picture its shader reads for itself
//   the pass's   the lamps, the fog, the pass's own pictures and size, buffers thrown away
// The paint and the pass are looked at once a pass, not once a thing. What a shader reads for the whole pass (the
// camera, the lamps, the air) is still kept up as three keeps it, once a pass. A thing whose shader asks for
// anything not known here, every body with bones, and the sheets of the screen's own passes (they read and write by
// turns) go the whole way as before; so does everything, by turns, every so often, so that nothing missed here can
// stay wrong.
//
// Reaches into three's inside, so it holds for the one release it was read against (see lean.ts).
import * as THREE from 'three';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Drawn the same this many times before it counts as still: what it was a frame ago (for the anti-aliasing) has caught up too. */
const CALM = 3;
/** Goes the whole way again after so many passes, whatever is seen. */
const AGAIN = 90;

/** What three asks again for each thing, and gets the same answer while the thing's place, shape and copies are the same. */
const KNOWN = new Set(['UniformGroupNode', 'ModelNode', 'Object3DNode', 'VelocityNode', 'ReferenceAttributeNode', 'PreviousInstanceMatrixNode', 'EventNode']);

/** The handles (`material.uniforms`) that a shared shader reads from whatever is being drawn: watched as a material's settings are. */
const handles: string[] = [];
export function ofPaint<T>(node: T, handle: string): T {
  (node as any).ofPaint = handle;
  if (!handles.includes(handle)) handles.push(handle);
  return node;
}

/** One of three's nodes that is the same for everything in a pass: many shaders share it. */
interface Once {
  node: any;
  /** The stretch of a pass (`stretchOf`) it was last brought up to date in. */
  at: number;
  /** For one that goes before (a shadow map is drawn): the pass it last did so in. */
  ran: number;
}

/** What one shader (three's `NodeBuilderState`) reads, and whether that has changed. */
interface Reads {
  /** Goes up when a number or a picture of its own changed. */
  version: number;
  /** The stretch of a pass it was last looked at in. */
  at: number;
  /** Why its things are never still; empty when they can be. */
  why: string;
  values: { node: any; kept: number[] }[];
  pictures: { node: any; kept: any; version: number; held: any }[];
  stores: any[];
  /** To be kept up once a pass. */
  before: Once[];
  during: Once[];
  shared: number[];
}

/** One thing in one pass, as it was last drawn. */
interface Kept {
  ctx: any;
  material: any;
  source: any;
  lights: any;
  ro: any;
  reads: Reads;
  readsVersion: number;
  look: Look;
  lookVersion: number;
  epoch: number;
  geometry: THREE.BufferGeometry;
  names: string[];
  attributes: any[];
  index: any;
  buffers: any[];
  stamp: number;
  place: Float64Array;
  shaded: boolean;
  calm: number;
  full: number;
}

/** A material's settings, as last seen. */
interface Look {
  version: number;
  at: number;
  kept: unknown[];
  handles: number[][];
}
const SETTINGS = [
  'version', 'side', 'shadowSide', 'transparent', 'visible', 'blending', 'depthWrite', 'depthTest', 'depthFunc', 'colorWrite', 'alphaToCoverage',
  // (and what three asks of it by name for each thing: its `MaterialReferenceNode`s)
  'opacity', 'metalness', 'roughness', 'ior', 'emissiveIntensity', 'specularIntensity',
  'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'stencilWrite', 'wireframe', 'alphaTest', 'premultipliedAlpha',
] as const;

const COLOURS = ['color', 'emissive', 'specularColor'] as const;
const ASKED = new Set<string>([...SETTINGS, ...COLOURS]);


/** A number, vector, colour or matrix as plain numbers. */
export function numbers(v: any, out: number[]): number[] {
  if (typeof v === 'number') out[0] = v;
  else if (typeof v === 'boolean') out[0] = v ? 1 : 0;
  else if (!v) out[0] = NaN;
  else if (v.isColor) (out[0] = v.r), (out[1] = v.g), (out[2] = v.b);
  else if (v.elements) for (let i = 0; i < v.elements.length; i++) out[i] = v.elements[i];
  else (out[0] = v.x), (out[1] = v.y), v.z !== undefined && (out[2] = v.z), v.w !== undefined && (out[3] = v.w);
  return out;
}

/** Whether `v` is still what `kept` says; brings `kept` up to it. */
export function sameNumbers(v: any, kept: number[]): boolean {
  if (typeof v === 'number') {
    if (kept[0] === v) return true;
    kept[0] = v;
    return false;
  }
  if (v?.isColor) {
    if (kept[0] === v.r && kept[1] === v.g && kept[2] === v.b) return true;
  } else if (v?.elements) {
    const e = v.elements;
    let same = kept.length === e.length;
    for (let i = 0; same && i < e.length; i++) if (kept[i] !== e[i]) same = false;
    if (same) return true;
  } else if (v && typeof v === 'object') {
    if (kept[0] === v.x && kept[1] === v.y && (v.z === undefined || kept[2] === v.z) && (v.w === undefined || kept[3] === v.w)) return true;
  }
  numbers(v, kept);
  return false;
}

/** Call once the renderer is up, after `lean`. `place`: the nodes that are numbers of a thing's place, `matrixOf` the node of a picture's own matrix (three's node language is had only from its WebGPU build, which this file stays free of). Returns its counts, or null where three is not the release this was read against. */
export function still(renderer: any, release: string, place: object[] = [], matrixOf: (t: any) => object = () => place): { on: boolean; ask: boolean; drawn: number; whole: number; why: Map<string, number> } | null {
  const { _nodes: nodes, _pipelines: pipelines, _bindings: bindings, _textures: textures, _attributes: attributes, backend } = renderer;
  if (THREE.REVISION !== release || !renderer._renderObjectDirect || !nodes?.needsRefresh || !bindings?._update || !pipelines?.isReady || !attributes || !textures || !backend?.draw) {
    console.info(`three r${THREE.REVISION}: render/still.ts is off`);
    return null;
  }
  /** Things drawn the short way and the whole way since the start; with `ask`, why each went the whole way. */
  const note = (s: string): void => void stat.why.set(s, (stat.why.get(s) ?? 0) + 1);
  const stat = { on: true, ask: false, drawn: 0, whole: 0, why: new Map<string, number>() };

  /**
   * A shadow map is drawn inside the picture, when the first thing that takes shade asks for it, and what the shaders share (the
   * camera above all) is the sun's by then. Three tells by the pass's number that it has to be set again. Here what had been
   * brought up to date before the map was taken to be so still: the far country (no shade) had seen to the camera, the map held
   * nothing still, and the rock and the houses were drawn as the sun sees them, for one picture. So it is not the pass that
   * counts but a stretch of it: from one pass drawn inside it to the next.
   */
  let inside = -1;
  let stretch = 0;
  const stretchOf = (id: number): number => (id === inside ? stretch : ((inside = id), ++stretch));

  // ---- a shader's reads

  const readsOf = new WeakMap<object, Reads>();
  const onces = new WeakMap<object, Once>();
  const once = (node: any): Once => {
    let o = onces.get(node);
    if (!o) onces.set(node, (o = { node, at: -1, ran: -1 }));
    return o;
  };
  const read = (ro: any): Reads => {
    const state = ro.getNodeBuilderState();
    let r = readsOf.get(state);
    if (r) return r;
    r = { version: 0, at: -1, why: '', values: [], pictures: [], stores: [], before: [], during: [], shared: [] };
    readsOf.set(state, r);
    const groups = ro.getBindings();
    // (a picture's own matrix and which way up it is: asked for each thing, but the picture's)
    const ofPicture = new Set<object>();
    for (const g of groups)
      for (const b of g.bindings) {
        const t = b.textureNode?.getBase?.();
        if (!t) continue;
        ofPicture.add(matrixOf(t));
        if (t._flipYUniform) ofPicture.add(t._flipYUniform);
      }
    /** Brought up to date once a pass, and then compared like any number of the shader's own. */
    const kept = new Set<object>();
    /** Holds a number of whichever thing was drawn last: the thing's own, watched with it. */
    const things = new Set<object>();
    for (const n of state.updateNodes) {
      const type = n.updateType;
      if (type === 'object') {
        const t = n.constructor.type;
        // (it also hands on the camera of a frame ago, which is the pass's)
        if (t === 'VelocityNode') r.during.push(once(n));
        if (n.uniformNode) things.add(n.uniformNode);
        if (n.previousModelWorldMatrix) things.add(n.previousModelWorldMatrix);
        // (where a thing is as the camera sees it changes with the camera)
        if (n.scope === 'viewPosition') r.why ||= 'its place in the view';
        if (KNOWN.has(t) || ofPlace.has(n) || n.ofPaint) continue;
        if (ofPicture.has(n)) kept.add(n), r.during.push(once(n));
        else if (n.isMaterialReferenceNode && !n.material && ASKED.has(n.property)) things.add(n.node);
        // (a lamp's or a shadow's own setting: the same one whatever is drawn)
        else if ((t === 'ReferenceNode' && n.object) || (n.isMaterialReferenceNode && n.material)) kept.add(n.node), r.during.push(once(n));
        else r.why ||= `${t} ${n.name || n.property || ''} ${n.value?.constructor?.name} ${JSON.stringify(n.value)?.slice(0, 50)} in ${ro.material.name || ro.material.type} of ${ro.object.name}`;
      } else if (type !== 'none') r.during.push(once(n));
    }
    for (const n of state.updateBeforeNodes) {
      const type = n.updateBeforeType;
      if (type === 'object') r.why ||= `before: ${n.constructor.type}`;
      else r.before.push(once(n));
    }
    for (const n of state.updateAfterNodes) if (n.constructor.type !== 'EventNode') r.why ||= `after: ${n.constructor.type}`;
    for (let i = 0; i < groups.length; i++) {
      const list = groups[i].bindings;
      if (list[0]?.groupNode?.shared) {
        r.shared.push(i);
        continue;
      }
      for (const b of list) {
        if (b.isNodeUniformsGroup) {
          for (const u of b.uniforms) {
            const node = u.nodeUniform.node;
            if ((state.updateNodes.includes(node) && !kept.has(node)) || things.has(node) || !node.isUniformNode) continue;
            r.values.push({ node, kept: [] });
          }
        } else if (b.isSampledTexture || b.isSampler) {
          if (!b.textureNode) r.why ||= `picture ${b.name}`;
          else r.pictures.push({ node: b.textureNode, kept: null, version: -1, held: null });
        } else if (b.isStorageBuffer) r.stores.push(b);
        // (the copies of a thing drawn a few times over are a buffer of numbers; the thing's own version tells of them)
        else if (!(b.isUniformBuffer && ro.object.isInstancedMesh && b.nodeUniform?.node.constructor.type === 'BufferNode')) r.why ||= `binding ${b.name}`;
      }
    }
    return r;
  };
  /** Numbers three works out afresh for each thing from its place alone. */
  const ofPlace = new WeakSet<object>(place);

  /** Once a pass: keep up what the shader reads for the whole pass, and see whether anything of its own changed. */
  const tick = (r: Reads, ro: any, id: number): void => {
    r.at = stretchOf(id);
    const f = nodes.getNodeFrameForRender(ro);
    for (let i = 0; i < r.before.length; i++) {
      const o = r.before[i]!;
      if (o.ran === id) continue;
      o.ran = id;
      nodes.getNodeFrameForRender(ro).updateBeforeNode(o.node);
    }
    nodes.getNodeFrameForRender(ro);
    // (a map may have been drawn just now)
    const now = (r.at = stretchOf(id));
    for (let i = 0; i < r.during.length; i++) {
      const o = r.during[i]!;
      if (o.at === now) continue;
      o.at = now;
      f.updateNode(o.node);
    }
    const groups = ro.getBindings();
    for (let i = 0; i < r.shared.length; i++) bindings._update(groups[r.shared[i]!], groups);
    let same = true;
    for (let i = 0; i < r.values.length; i++) {
      const v = r.values[i]!;
      if (!sameNumbers(v.node.value, v.kept)) {
        same = false;
        if (stat.ask) note(`number ${v.node.name || v.node.value?.constructor?.name} = ${JSON.stringify(v.kept).slice(0, 60)} in ${ro.material.name || ro.material.type}`);
      }
    }
    for (let i = 0; i < r.pictures.length; i++) {
      const p = r.pictures[i]!;
      const t = p.node.value;
      // (drawn on afresh it is sent, but it is still the same picture to whatever shows it)
      if (p.version !== t.version && !t.isRenderTargetTexture && !t.isDepthTexture) textures.updateTexture(t);
      p.version = t.version;
      const held = backend.get(t).texture;
      if (p.kept === t && p.held === held) continue;
      p.kept = t;
      p.held = held;
      same = false;
      if (stat.ask) note(`picture ${t.name || t.constructor.name} ${t.image?.width} in ${ro.material.name || ro.material.type}`);
    }
    for (let i = 0; i < r.stores.length; i++) attributes.update(r.stores[i].attribute, 3);
    if (!same) r.version++;
  };

  // ---- a material's settings, and the pass's own

  const looks = new WeakMap<object, Look>();
  const lookAt = (m: any, id: number): Look => {
    let l = looks.get(m);
    if (!l) looks.set(m, (l = { version: 0, at: -1, kept: [], handles: [] }));
    if (l.at === id) return l;
    l.at = id;
    for (let i = 0; i < SETTINGS.length; i++) {
      const v = m[SETTINGS[i]!];
      if (l.kept[i] === v) continue;
      l.kept[i] = v;
      l.version++;
    }
    for (let i = 0, at: number = SETTINGS.length; i < COLOURS.length; i++, at += 3) {
      const c = m[COLOURS[i]!];
      if (!c?.isColor || (l.kept[at] === c.r && l.kept[at + 1] === c.g && l.kept[at + 2] === c.b)) continue;
      l.kept[at] = c.r;
      l.kept[at + 1] = c.g;
      l.kept[at + 2] = c.b;
      l.version++;
    }
    const own = m.uniforms;
    if (own) for (let i = 0; i < handles.length; i++) {
      const h = own[handles[i]!];
      if (h !== undefined && !sameNumbers(h.value, (l.handles[i] ??= []))) l.version++;
    }
    return l;
  };

  const passes = new WeakMap<object, { at: number; epoch: number; kept: unknown[] }>();
  const passAt = (ctx: any, scene: any, lights: any, clip: any, shadow: boolean, id: number): number => {
    let p = passes.get(ctx);
    if (!p) passes.set(ctx, (p = { at: -1, epoch: 0, kept: [] }));
    if (p.at === id) return p.epoch;
    p.at = id;
    const now = [
      shadow ? 0 : nodes.getCacheKey(scene, lights), renderer.contextNode?.id, renderer.contextNode?.version, clip?.cacheKey, attributes.disposeVersion,
      // (not what is drawn on, nor its size: three has one of these for every target of a kind, both shadow maps among them)
      ctx.sampleCount, ctx.depth, ctx.stencil,
    ];
    for (let i = 0; i < now.length; i++) {
      if (p.kept[i] === now[i]) continue;
      p.kept[i] = now[i];
      p.epoch++;
      if (stat.ask) note(`pass ${ctx.width} part ${i}`);
    }
    return p.epoch;
  };

  // ---- one thing

  const stampOf = (o: any, buffers: any[]): number => {
    let n = 0;
    for (let i = 0; i < buffers.length; i++) n += buffers[i].version;
    if (o.isInstancedMesh) n += o.instanceMatrix.version + (o.instanceColor ? o.instanceColor.version : 0);
    return n;
  };
  const sameShape = (k: Kept, o: any): boolean => {
    const g = o.geometry;
    if (g !== k.geometry || g.index !== k.index) return false;
    const a = g.attributes;
    for (let i = 0; i < k.names.length; i++) if (a[k.names[i]!] !== k.attributes[i]) return false;
    return stampOf(o, k.buffers) + (k.index ? k.index.version : 0) === k.stamp;
  };
  const samePlace = (k: Kept, o: any): boolean => {
    const e = o.matrixWorld.elements;
    const p = k.place;
    return p[12] === e[12] && p[13] === e[13] && p[14] === e[14] && p[0] === e[0] && p[1] === e[1] && p[2] === e[2] && p[4] === e[4] && p[5] === e[5] && p[6] === e[6] && p[8] === e[8] && p[9] === e[9] && p[10] === e[10];
  };

  let caught: any = null;
  const ownNeeds = nodes.needsRefresh;
  nodes.needsRefresh = function (ro: any) {
    caught ??= ro;
    return ownNeeds.call(this, ro);
  };

  /** Drawn the whole way: remember it as it was. */
  const keep = (o: any, k: Kept | undefined, ro: any, ctx: any, material: any, source: any, lights: any, epoch: number, look: Look, id: number): void => {
    const g = o.geometry as THREE.BufferGeometry;
    const same = !!k && k.ro === ro && k.readsVersion === k.reads.version && k.lookVersion === look.version && k.epoch === epoch && k.shaded === o.receiveShadow && samePlace(k, o) && sameShape(k, o);
    if (same) {
      k!.calm++;
      k!.full = id;
      return;
    }
    if (!k) {
      const reads = read(ro);
      k = {
        ctx, material, source, lights, ro, reads, readsVersion: 0, look, lookVersion: 0, epoch: 0, geometry: g, names: [], attributes: [], index: null, buffers: [],
        stamp: 0, place: new Float64Array(16), shaded: false, calm: 0, full: 0,
      };
      const list: Kept[] = (o.stillKept ??= []);
      if (list.length > 7) list.shift();
      list.push(k);
    }
    if (k.ro !== ro) {
      k.ro = ro;
      k.reads = read(ro);
      k.names.length = 0;
    }
    if (k.reads.at !== stretchOf(id)) tick(k.reads, ro, id);
    k.readsVersion = k.reads.version;
    k.look = look;
    k.lookVersion = look.version;
    k.epoch = epoch;
    k.shaded = o.receiveShadow;
    k.place.set(o.matrixWorld.elements);
    if (k.geometry !== g || k.names.length === 0 || k.buffers !== ro.getVertexBuffers()) {
      k.geometry = g;
      k.names = Object.keys(g.attributes);
      k.attributes = k.names.map((n) => g.attributes[n]);
      k.buffers = ro.getVertexBuffers();
      // (a buffer that is sent every frame, changed or not, is not a still thing's)
      if (!k.reads.why && k.buffers.some((b: any) => b.usage === THREE.DynamicDrawUsage || b.data?.usage === THREE.DynamicDrawUsage)) k.calm = -Infinity;
    }
    k.index = g.index;
    k.stamp = stampOf(o, k.buffers) + (g.index ? g.index.version : 0);
    // (by turns, so that the whole way does not fall to all of them in one frame)
    k.full = id;
    if (k.calm > 0) k.calm = 0;
  };

  const own = renderer._renderObjectDirect;
  renderer._renderObjectDirect = function (o: any, material: any, scene: any, camera: any, lights: any, group: any, clip: any, pass: any) {
    // (first of all, for a body too: a pass of nothing but bodies is a pass)
    const id: number = nodes.nodeFrame.renderId;
    stretchOf(id);
    if (!stat.on || this._currentRenderBundle !== null || o.isMesh !== true || o.isSkinnedMesh === true || o.isBatchedMesh === true || o.isQuadMesh === true || o.morphTargetInfluences || material.transparent === true || group !== null || pass || camera.isArrayCamera) {
      stat.whole++;
      if (stat.ask) stat.why.set(o.isSkinnedMesh ? 'a body' : material.transparent ? 'see-through' : 'another kind', (stat.why.get(o.isSkinnedMesh ? 'a body' : material.transparent ? 'see-through' : 'another kind') ?? 0) + 1);
      return own.call(this, o, material, scene, camera, lights, group, clip, pass);
    }
    const ctx = this._currentRenderContext;
    const source = this._currentSourceMaterial;
    const shadow = material.isShadowPassMaterial === true;
    const epoch = passAt(ctx, scene, lights, clip, shadow, id);
    const look = lookAt(source ?? material, id);
    let k: Kept | undefined;
    const list: Kept[] | undefined = o.stillKept;
    if (list) for (let i = 0; i < list.length; i++) {
      const e = list[i]!;
      if (e.ctx === ctx && e.material === material && e.source === source && e.lights === lights) {
        k = e;
        break;
      }
    }
    if (k !== undefined && k.calm >= CALM && k.epoch === epoch && k.look === look && k.lookVersion === look.version && k.shaded === o.receiveShadow && id - k.full < AGAIN * 8 + (o.id & 255) && samePlace(k, o) && sameShape(k, o)) {
      const ro = k.ro;
      ro.camera = camera;
      if (k.reads.at !== stretchOf(id)) tick(k.reads, ro, id);
      if (k.readsVersion === k.reads.version) {
        ro.drawRange = o.geometry.drawRange;
        ro.group = group;
        stat.drawn++;
        backend.draw(ro, this.info);
        return;
      }
    }
    stat.whole++;
    const held = caught;
    caught = null;
    own.call(this, o, material, scene, camera, lights, group, clip, pass);
    const ro = caught;
    caught = held;
    if (ro === null) return;
    // (its program is still being compiled beside the game, and nothing was drawn: there is nothing to go on yet)
    if (!pipelines.isReady(ro)) {
      if (k !== undefined) k.calm = 0;
      return;
    }
    if (k !== undefined && k.ro === ro && k.reads.why) {
      if (stat.ask) stat.why.set(k.reads.why, (stat.why.get(k.reads.why) ?? 0) + 1);
      return;
    }
    if (stat.ask) {
      const why = !k ? 'first seen' : k.ro !== ro ? 'another render object' : k.epoch !== epoch ? 'the pass changed' : k.lookVersion !== look.version ? 'its material changed' : k.readsVersion !== k.reads.version ? 'a number its shader reads changed' : !samePlace(k, o) ? 'it moved' : !sameShape(k, o) ? 'its shape changed' : 'not yet calm, or its turn';
      stat.why.set(why, (stat.why.get(why) ?? 0) + 1);
    }
    keep(o, k, ro, ctx, material, source, lights, epoch, look, id);
  };
  return stat;
}
