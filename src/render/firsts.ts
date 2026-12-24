// The first time a thing is drawn costs far more than every time after: three writes its shader, the graphics
// chip compiles it, and its points and pictures are sent over. Done in the frame that first sees it, arriving on
// Main Street held the picture for two seconds. Here no frame pays more than a little of that:
//   - of what is new to a pass, the small and far gets a share of each frame, and may come a frame or two late;
//   - nor does it wait for its program: that is compiled beside the game, and it is drawn from the frame it is ready;
//   - what the player looks at or fights is never held back (`mustDraw`): it is drawn at once, whatever that costs, and so
//     its program has to be there before it (`missed` tells of each that was not);
//   - a program once made is kept, so the next of a kind that had died out does not make it again;
//   - and what stands near but has not been seen is made ready ahead, a few a frame (`ahead`), and one of each kind
//     wherever it is, its shader written a stage a frame (`write`).
//
// Reaches into three's inside, so it holds for the one release it was read against (as render/lean.ts does).
import * as THREE from 'three';
import { tier as numbers } from '../base/tier';
import { quickSpheres } from './spheres';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** What a frame may spend on things it has not drawn before, ms; and after a cut, when half the picture is new. */
export const SHARE = 4;
const AFTER_CUT = 8;
const CUT = 60;
/** How far round the lens things are made ready ahead, m: on a desktop, and where memory is short. */
const ROUND = [160, 80] as const;
/** Never held back: anything this close to the lens, m, or this large in the picture (its radius over how far it is). */
const CLOSE = 25;
const LARGE = 0.02;
/** Before anything by distance: the first of its kind. */
const KIND = -1e6;
/** What the lens has come near to is asked again when it has gone this far, m. */
const STEP = 12;
/** After everything by distance: the first of a kind that only a scene to come has (`userData.later`, game/samples.ts). Made in idle moments. */
const LATER = 1e7;
/** After what stands near: the first of a kind that nobody can see from here, where a frame has little to spare (base/tier.ts `stageEvery`). */
const ASIDE = 9e6;
/** Programs kept after the last thing that used them has gone. */
const KEPT = 600;

/** The order three writes a shader in (nodes/core/NodeBuilder.js, `build`). */
const STAGES = ['setup', 'analyze', 'generate'] as const;
const SIDES = ['fragment', 'vertex'] as const;

const _p = new THREE.Vector3();
const _q = new THREE.Vector3();
/** How far the nearest of it is from the lens, and how large it is there. */
function size(o: any, eye: THREE.Vector3): { d: number; k: number } {
  const s = o.boundingSphere ?? o.geometry?.boundingSphere;
  if (!s || !(s.radius >= 0)) return { d: _p.setFromMatrixPosition(o.matrixWorld).distanceTo(eye), k: 0 };
  const e = o.matrixWorld.elements;
  const r = s.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
  const d = _p.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(eye);
  return { d: d - r, k: r / Math.max(d, 1e-3) };
}

/**
 * What a player would see come late: every body (the drifter, the mare, a foe, whoever speaks), whatever is near the lens
 * (the gun, its flash, the wall), whatever is large in the picture (the ground, a house, a mesa), many things drawn
 * as one (render/bunch.ts), and what is marked `userData.now`.
 */
export function mustDraw(o: any, eye: THREE.Vector3): boolean {
  if (o.isSkinnedMesh || o.runs || !o.isMesh || o.userData.now) return true;
  const { d, k } = size(o, eye);
  return d < CLOSE || k > LARGE;
}

/** Which thing this is, for the list of what was missed: its own name or that of what it hangs on, and what it is made of. */
function nameOf(o: any, m: any): string {
  let at = o;
  while (at && !at.name) at = at.parent;
  const own = o.name || `${o.type}${at ? ' in ' + at.name : ''}`;
  return `${own} ${m.name || m.type} [${Object.keys(o.geometry?.attributes ?? {}).join(' ')}${m.transparent ? ', clear' : ''}]`;
}

/** Waiting to be made ready: how far off, and which kind it would be the first of. */
interface Next {
  o: any;
  d: number;
  kind?: string;
}

export interface Firsts {
  /** Off while the first picture is made behind the title: there everything is wanted at once. */
  on: boolean;
  /** Ready ahead of being seen: call between frames, with the ms it may take: 0 in a frame with none to spare, which still makes a new body or a thing near by ready. Returns what it took. */
  ahead(ms: number): number;
  /** What `ahead` may take now, ms: the game says (much in an idle moment, nothing in a frame that is late already). */
  room: () => number;
  /** Behind the title, after the first picture: one of each kind that stands anywhere made ready, many at a time, for at most `ms`. */
  settle(ms: number): Promise<void>;
  /** One like this can be drawn without holding a frame. */
  ready(o: THREE.Object3D): boolean;
  /** These are wanted now, whatever they were marked. */
  first(some: readonly THREE.Object3D[]): void;
  /** All of these, wherever they are and whatever hides them, made ready to be drawn, for about `ms`. True once they are. */
  prime(some: readonly THREE.Object3D[], ms: number): boolean;
  /** For checks: what was new, when it was drawn first and what it took. */
  log: ((what: { name: string; kind: string; pass: string; ms: number; /** programs compiled for it */ programs: number }) => void) | null;
  /** Things put off to a later frame, in all. */
  putOff: number;
  /** Things still to be made ready ahead. */
  waiting: number;
  /** What draws this thing in the picture, if not it itself (render/bunch.ts): that is made ready in its place. */
  drawnAs: ((o: THREE.Object3D) => THREE.Object3D | null) | null;
  /** Things are being made ready: whoever leaves out what is not in the picture must not (render/bunch.ts). */
  making: boolean;
  /** What had to be drawn at once in play and had no program yet: each of these held a frame. */
  missed: string[];
}

let made: Firsts | null = null;
/** What hears of everything that is hung on anything. */
let added: ((some: THREE.Object3D[]) => void) | null = null;
let hooked = false;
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
  let frame = -1;
  let spent = 0;
  let share = SHARE;
  let late = 0;
  let coming = 0;
  let sun: any = null;
  /** how the scene itself is drawn, for `ahead` to make things ready the same way */
  let picture: any = null;

  const F: Firsts = (made = { on: false, ahead, settle, room: () => 2, ready: isMade, first, prime, log: null, putOff: 0, waiting: 0, drawnAs: null, making: false, missed: [] });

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
  const sums = renderer._nodes.nodeBuilderCache;
  const forget = sums.delete;
  sums.delete = function (key: any) {
    return this.size > KEPT && forget.call(this, key);
  };

  // ---- a new one is compiled beside the game, unless what wants it may not wait
  const create = pipelines._getRenderPipeline;
  pipelines._getRenderPipeline = function (o: any, vertex: any, fragment: any, key: string, promises: Promise<void>[] | null) {
    if (promises || !F.on || !o.scene.isScene) return create.call(this, o, vertex, fragment, key, promises);
    const shade = o.material.isShadowPassMaterial;
    const waits = shade ? !!tierOf(o.scene, o.camera)?.def.radius : !mustDraw(o.object, _q.setFromMatrixPosition(o.camera.matrixWorld));
    F.log?.({ name: o.object.name || o.object.type, kind: o.material.name || o.material.type, pass: shade ? 'shadow' : 'scene', ms: 0, programs: 1 });
    if (!waits) {
      if (!shade && F.missed.length < 60) F.missed.push(nameOf(o.object, o.material));
      return create.call(this, o, vertex, fragment, key, null);
    }
    const sink: Promise<void>[] = [];
    const made = create.call(this, o, vertex, fragment, key, sink);
    for (const p of sink) {
      coming++;
      void p.then(() => coming--);
    }
    return made;
  };

  // (one asked for ahead and not there yet, when what may not wait wants it: made again at once)
  const ready = pipelines.isReady;
  const again = new WeakSet<object>();
  pipelines.isReady = function (o: any): boolean {
    if (ready.call(this, o)) return true;
    if (!F.on || !o.scene.isScene || o.material.isShadowPassMaterial || !mustDraw(o.object, _q.setFromMatrixPosition(o.camera.matrixWorld))) return false;
    const p = this.get(o).pipeline;
    if (!p || again.has(p)) return false;
    again.add(p);
    if (F.missed.length < 60) F.missed.push(`${nameOf(o.object, o.material)} (still being made)`);
    this.backend.createRenderPipeline(o, null);
    return ready.call(this, o);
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
    if (!scene.isScene || known.has(object)) {
      own.call(this, object, material, scene, camera, lights, group, clip, pass);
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
    const waits = F.on && (material.isShadowPassMaterial ? !!tier?.def.radius : !mustDraw(object, _q.setFromMatrixPosition(camera.matrixWorld)));
    if (waits && spent > share) {
      late++;
      F.putOff++;
      if (tier) owed.add(tier);
      return;
    }
    known.add(object);
    const t = performance.now();
    own.call(this, object, material, scene, camera, lights, group, clip, pass);
    const ms = performance.now() - t;
    spent += ms;
    if (waits && tier && coming) owed.add(tier);
    F.log?.({ name: object.name || object.type, kind: material.name || material.type, pass: material.isShadowPassMaterial ? 'shadow' : 'scene', ms, programs: 0 });
  };

  // ---- what stands near, before it is seen
  // The scene is gone through once, behind the title. After that only what is put into it is looked at, when it is, and
  // what the drifter comes near to is found in a list of all that has not been drawn: with nothing new there is nothing to do.
  let near: Next[] = [];
  let calls = 0;
  let each = 0.4;
  const round = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 ? ROUND[1] : ROUND[0];
  /** one of each kind is made ready wherever it is, shown or not: a flash, a ring, the rope. The next of its kind is cheap. */
  const kinds = new Set<string>();
  /** (bodies of a kind have a material each and share its nodes: one program) */
  const written = new WeakMap<object, string>();
  const nodesOf = (m: any): string => {
    let k = written.get(m);
    if (k === undefined) written.set(m, (k = `${m.type} ${m.customProgramCacheKey?.() ?? m.id} ${m.side} ${m.transparent} ${m.flatShading} ${m.depthWrite} ${m.depthTest} ${m.blending} ${m.polygonOffset} ${m.vertexColors} ${m.forceSinglePass}`));
    return k;
  };
  const kindOf = (o: any): string => {
    let k = `${nodesOf(o.material)} ${o.isSkinnedMesh ? 's' : o.isInstancedMesh ? 'i' + (o.instanceColor ? 'c' : '') : ''}`;
    for (const n in o.geometry.attributes) k += ' ' + n;
    // (a large thing is drawn by itself, small ones of a stuff together: two programs. render/bunch.ts `looseOf`)
    if (!o.bunch && !o.isSkinnedMesh && !o.isInstancedMesh && (o.renderOrder || o.geometry.attributes.position.count > 1600 || !(o.geometry.index?.count <= 6400))) k += ' alone';
    return k;
  };
  /** Branches still to be gone through: the whole scene once, then what was added to it. */
  const walk: any[] = [];
  let gone = false;
  /** First of a kind, waiting to be made. */
  const met = new Set<string>();
  /** Taken from the list, and still being written or compiled. */
  const doing = new Set<string>();
  function isMade(o: any): boolean {
    if (!o.isMesh || Array.isArray(o.material)) return true;
    const kind = kindOf(o);
    return kinds.has(kind) && !doing.has(kind);
  }
  function first(some: readonly any[]): void {
    for (const o of some) for (let p = o; p; p = p.parent) if (p.userData.later) p.userData.later = false;
    for (const n of near)
      if (n.d === LATER && !isLater(n.o)) {
        n.d = KIND;
        sorted = false;
      }
  }
  /** All that has been found and not made, near or far, and where the lens was when it was last asked what of it is near. */
  let rest: { o: any; kind: string }[] = [];
  const from = new THREE.Vector3(Infinity, 0, 0);
  const eye = new THREE.Vector3();
  let asked = 0;
  let turn = 0;
  let beat = 0;
  /** What is being written now can wait: ASIDE or LATER, or 0. */
  let slow = 0;
  if (!hooked) {
    hooked = true;
    quickSpheres();
    const { add } = THREE.Object3D.prototype;
    THREE.Object3D.prototype.add = function (this: THREE.Object3D, ...some: THREE.Object3D[]) {
      added?.(some);
      return add.apply(this, some);
    };
  }
  added = (some) => {
    // (whatever comes may bring one with it)
    if (lamps) for (const o of some) if (o && ((o as any).isLight || o.children.length)) o.traverse((p) => void ((p as any).isLight && (lamps = null)));
    // (before the scene has been gone through, that finds them)
    if (gone) for (const o of some) if (o && !(o as any).isLight) walk.push(o);
  };
  const isLater = (o: any): boolean => {
    for (; o; o = o.parent) if (o.userData.later) return true;
    return false;
  };
  /** Nobody waits for it: one of the samples (game/samples.ts), or a thing hidden or far off. */
  const aside = (o: any): boolean => {
    if (numbers.stageEvery < 2) return false;
    for (let p = o; p; p = p.parent) if (p.name === 'samples') return true;
    return !o.isSkinnedMesh && (standing(o) !== 2 || size(o, eye).d > round);
  };
  /** In the scene, and nothing above it hidden: 2. In it: 1. */
  const standing = (o: any): 0 | 1 | 2 => {
    let on: 1 | 2 = 2;
    for (; o; o = o.parent) {
      if (o === picture.scene) return on;
      if (!o.visible) on = 1;
    }
    return 0;
  };
  const queue = (o: any, d: number, kind?: string): void => {
    near.push({ o, d, kind });
    sorted = false;
  };
  let sorted = true;
  const order = (): void => {
    near.sort((a, b) => b.d - a.d);
    sorted = true;
  };
  const look = (known: WeakSet<object>, until: number): void => {
    let n = 0;
    while (walk.length) {
      if (!(++n & 31) && performance.now() > until) return;
      const o = walk.pop();
      // (put together out of the scene, it comes again with what it is hung on)
      if (gone && !standing(o)) continue;
      // (what only casts a shadow is never in the picture: a body may come back to it)
      if (o.isMesh && (o.isSkinnedMesh || o.layers.test(picture.camera.layers)) && !Array.isArray(o.material) && o.material?.visible && o.geometry?.attributes.position) {
        const kind = kindOf(o);
        if (known.has(o)) kinds.add(kind);
        else if (!kinds.has(kind) && !met.has(kind)) {
          met.add(kind);
          queue(F.drawnAs?.(o) ?? o, isLater(o) ? LATER : aside(o) ? ASIDE : o.isSkinnedMesh ? 2 * KIND : KIND, kind); // (bodies first: they are never held back)
        } else {
          rest.push({ o, kind });
          if (gone && standing(o) === 2) close(o, known);
        }
      }
      for (const c of o.children) walk.push(c);
    }
    if (!gone) from.x = Infinity;
    gone = true;
  };
  /** Queued, if it is near enough to matter. */
  const close = (o: any, known: WeakSet<object>): boolean => {
    const { d, k } = size(o, eye);
    if (d >= round && k <= LARGE) return false;
    const as = F.drawnAs?.(o) ?? o;
    if (!known.has(as)) queue(as, d);
    return true;
  };
  /** What of the rest the lens has come near to, a piece of the list at a time. */
  const survey = (known: WeakSet<object>, until: number): void => {
    let n = 0;
    while (asked < rest.length) {
      if (!(++n & 31) && performance.now() > until) return;
      const { o } = rest[asked]!;
      const s = known.has(o) ? 0 : standing(o);
      if (!s || (s === 2 && close(o, known))) {
        rest[asked] = rest[rest.length - 1]!;
        rest.pop();
      } else asked++;
    }
    asked = 0;
    from.copy(eye);
    for (const n of near)
      if (n.d === ASIDE && !aside(n.o)) {
        n.d = KIND;
        sorted = false;
      }
  };
  function ahead(ms: number): number {
    F.waiting = near.length + walk.length + (writing ? 1 : 0) + coming;
    if (!coming && owed.size) {
      for (const t of owed) t.drawn = false;
      owed.clear();
    }
    turn++;
    // (what is written now, or comes next, nobody waits for: a stage of it every so often)
    beat++;
    if (writing) {
      const every = slow === LATER ? numbers.sceneStage : slow ? numbers.stageEvery : 1;
      return ms <= 0 && beat % every && !(near.length && near[near.length - 1]!.d < ASIDE) ? 0 : on(ms);
    }
    const idle = ms <= 0 && beat % numbers.stageEvery !== 0;
    if (!picture) return 0;
    eye.setFromMatrixPosition(picture.camera.matrixWorld);
    const moved = asked > 0 || (gone && !(from.distanceToSquared(eye) < STEP * STEP));
    if (gone && !walk.length && !near.length && !moved) return 0;
    // What a scene to come needs: one in each frame with time to spare, and one every so often without.
    // Its turn come, it waits for nothing but a body: walking, something new comes near in most frames.
    const waited = turn >= numbers.sceneEvery && near.some((n) => n.d === LATER);
    const isDue = (): boolean => {
      if (!(ms > 0 || waited) || !gone || walk.length || !near.length) return false;
      if (!sorted) order();
      return near[0]!.d === LATER;
    };
    let due = isDue();
    const late = !due && sorted && near.length > 0 && near[near.length - 1]!.d === LATER;
    if (late && !walk.length && !moved) return 0;
    // (a frame that had new things of its own has done its share)
    if (calls > (hurry ? 12 : waited ? 3 : 1) || (spent > 1 && !waited && renderer._nodes.nodeFrame.frameId === frame)) return 0;
    const t0 = performance.now();
    const known = knownIn(picture.context);
    if (!gone && !walk.length) walk.push(picture.scene);
    // (what has just come first: a body goes before all that stands about)
    if (walk.length) {
      look(known, t0 + ms);
      due = waited && isDue();
      if (!due) return performance.now() - t0;
    }
    if (moved && !due && !(near.length && near[near.length - 1]!.d <= KIND)) {
      survey(known, t0 + ms);
      return performance.now() - t0;
    }
    if (!sorted) order();
    if (!due && near.length && (near[near.length - 1]!.d === LATER || (idle && near[near.length - 1]!.d === ASIDE))) return 0;
    if (due && near[near.length - 1]!.d > KIND) turn = 0;
    const some: any[] = [];
    let own: string | undefined;
    const n = Math.min(24, Math.max(1, Math.floor(ms / each)));
    while (some.length < n && near.length) {
      // (the first of its kind among bodies and things that stand here goes before a scene's)
      const { o, d, kind } = due && near[near.length - 1]!.d > KIND ? near.shift()! : near.pop()!;
      if (kind) met.delete(kind);
      // (one that has left the scene meanwhile was not made: the next of its kind is)
      if (!o.parent && !o.runs) {
        const next = kind && rest.find((r) => r.kind === kind && standing(r.o));
        if (next) {
          met.add(kind);
          queue(F.drawnAs?.(next.o) ?? next.o, d, kind);
          break;
        }
        continue;
      }
      if (kind) kinds.add(kind);
      if (known.has(o)) continue;
      slow = d >= ASIDE ? d : 0;
      own = kind;
      known.add(o);
      o.receiveShadow = true;
      some.push(o);
      if (kind) break; // (a program to write: by itself)
    }
    if (some.length) {
      const programs = pipelines.caches.size;
      make(some, own);
      const took = performance.now() - t0;
      if (took > 8) F.log?.({ name: some[0].name || some[0].type, kind: some[0].material.name || some[0].material.type, pass: `ahead (${some.length})`, ms: took, programs: pipelines.caches.size - programs });
      each += (Math.max(0.02, took / some.length) - each) * 0.3;
      return took;
    }
    return 0;
  }
  /** nobody is looking yet: more at a time */
  let hurry = false;
  function prime(some: readonly any[], ms: number): boolean {
    if (!picture) return true;
    const t0 = performance.now();
    const known = knownIn(picture.context);
    const asked = new Set(near.map((n) => n.o));
    let left = 0;
    for (const root of some)
      root.traverse((o: any) => {
        if (!o.isMesh || Array.isArray(o.material) || !o.material?.visible || !o.geometry?.attributes.position) return;
        const as = F.drawnAs?.(o) ?? o;
        if (known.has(as)) return;
        left++;
        if (!asked.has(as)) queue(as, 2 * KIND);
        asked.add(as);
      });
    if (!left && !writing) return true;
    hurry = true;
    try {
      do {
        spent = 0;
        ahead(8);
      } while ((writing || (near.length && near[near.length - 1]!.d <= KIND)) && performance.now() - t0 < ms);
    } finally {
      hurry = false;
    }
    return false;
  }
  async function settle(ms: number): Promise<void> {
    const t0 = performance.now();
    const more = () => !!writing || !gone || walk.length > 0 || !sorted || (near.length > 0 && near[near.length - 1]!.d !== LATER);
    hurry = true;
    try {
      while (performance.now() - t0 < ms) {
        const t = performance.now();
        do {
          spent = 0;
          ahead(8);
        } while (more() && performance.now() - t < 12);
        if (!more() && !calls && !coming) break;
        await new Promise((r) => setTimeout(r));
      }
    } finally {
      hurry = false;
    }
  }
  /** Every light in the scene, in the order three comes to them; null: one was hung on something since. */
  let lamps: any[] | null = null;
  /** For whoever looks for lights: three goes through all that is in the scene for them each time that something is made, 4 ms on a phone. */
  const lit = function (this: any, see: (o: any) => void): void {
    if (!lamps) {
      const all: any[] = (lamps = []);
      this.traverse((o: any) => void (o.isLight && all.push(o)));
    }
    for (const l of lamps) if (standing(l) === 2) see(l);
  };
  const batch: any = new THREE.Object3D();
  batch.matrixWorldAutoUpdate = false;
  /** the same road as the picture's own first draw: its target, its depth of calls, its colour space */
  function make(some: any[], kind?: string): void {
    const r = renderer;
    const items: any[] = [];
    const queue = r._createObjectPipeline;
    // (all of it by `write`: of two of a kind three may still write both, 45 ms in one go)
    r._createObjectPipeline = function (...a: any[]) {
      queue.apply(this, a);
      items.push(this._compilationPromises.pop());
    };
    const was = { target: r._renderTarget, mrt: r._mrt, node: r.contextNode, space: r.outputColorSpace, depth: r._callDepth };
    // (a body's plainest level is off the lens's layer until it is far away)
    const culled = some.map((o) => [o.frustumCulled, o.visible, o.layers.mask]);
    for (const o of some) {
      o.frustumCulled = false;
      o.layers.mask = picture.camera.layers.mask;
      o.visible = true;
    }
    batch.children = some;
    calls++;
    F.making = true;
    // (that is the first thing three does, and all that it asks the scene in this way)
    picture.scene.traverseVisible = lit;
    try {
      r.outputColorSpace = picture.space;
      r.setRenderTarget(picture.target);
      r.setMRT(picture.mrt);
      r.contextNode = picture.node;
      r._callDepth = picture.depth - 1;
      r.compileAsync(batch, picture.camera, picture.scene).catch((e: unknown) => console.warn('firsts: made on first sight instead', e)).finally(() => calls--);
    } finally {
      F.making = false;
      delete picture.scene.traverseVisible;
      r._createObjectPipeline = queue;
      r._callDepth = was.depth;
      r.contextNode = was.node;
      r.setMRT(was.mrt);
      r.setRenderTarget(was.target);
      r.outputColorSpace = was.space;
      some.forEach((o, i) => ([o.frustumCulled, o.visible, o.layers.mask] = culled[i] as [boolean, boolean, number]));
      batch.children = [];
    }
    if (!items.length) return;
    writing = write(items, kind);
    if (kind) doing.add((wrote = kind));
  }

  /** A shader being written, a piece at a time: 20 to 60 ms in one go. */
  let writing: Generator<void, void> | null = null;
  let wrote = '';
  function on(ms: number): number {
    const t0 = performance.now();
    let last = t0;
    let end = false;
    // (another piece if the last was short)
    do {
      last = performance.now();
      try {
        end = writing!.next().done === true;
      } catch (e) {
        console.warn('firsts: made on first sight instead', e);
        end = true;
        doing.delete(wrote);
      }
    } while (!end && (performance.now() - t0 < ms - 2 || (performance.now() - last < 1.5 && performance.now() - t0 < 3)));
    if (end) writing = null;
    return performance.now() - t0;
  }
  /** What three's `compileAsync` does with each thing it was given (Renderer.js) and `NodeBuilder.build` with its shader, but
   *  stopping after each stage. What is written lies where three looks for it, and the rest goes its own way. */
  function* write(items: any[], kind = ''): Generator<void, void> {
    const sinks: Promise<void>[] = [];
    const r = renderer;
    const nodes = r._nodes;
    for (const it of items) {
      const state = it.precompilationState;
      state.item = it;
      const as = <T>(f: () => T): T => {
        r._beginPreCompile(state);
        try {
          return f();
        } finally {
          r._finishPreCompile();
        }
      };
      const get = () => {
        const o = r._objects.get(it.object, it.material, it.scene, it.camera, it.lightsNode, it.renderContext, it.clippingContext, it.passId);
        o.drawRange = it.object.geometry.drawRange;
        o.group = it.group;
        return o;
      };
      const o = as(get);
      const key = nodes.getForRenderCacheKey(o);
      if (!nodes.get(o).nodeBuilderState && !sums.has(key)) {
        const b = as(() => {
          const b = nodes._createNodeBuilder(o, o.material);
          b.prebuild();
          return b;
        });
        yield;
        for (const stage of STAGES) {
          for (const which of SIDES) {
            as(() => {
              b.setBuildStage(stage);
              if (which === SIDES[0] && b.context.position?.isNode) b.flowNodeFromShaderStage('vertex', b.context.position);
              b.setShaderStage(which);
              for (const n of b.flowNodes[which]) stage === 'generate' ? b.flowNode(n) : n.build(b);
            });
            yield;
          }
        }
        as(() => {
          b.setBuildStage(null);
          b.setShaderStage(null);
          b.buildCode();
          b.buildUpdateNodes();
        });
        // (one that is for this thing alone is not kept, and three writes it itself)
        if (!b.objectSpecific && !sums.has(key)) sums.set(key, nodes._createNodeBuilderState(b));
        yield;
      }
      if (!it.object.geometry.attributes.position) continue; // (gone meanwhile)
      as(() => {
        const o = get();
        const sink: Promise<void>[] = [];
        nodes.updateBefore(o);
        r._geometries.updateForRender(o);
        nodes.updateForRender(o);
        r._bindings.updateForRender(o);
        pipelines.getForRender(o, sink);
        nodes.updateAfter(o);
        for (const p of sink) sinks.push(p.catch(() => {}));
      });
      yield;
    }
    void Promise.all(sinks).then(() => doing.delete(kind));
  }
  renderer.firsts = F; // (for checks: docs/v3/checks/hitches.mjs)
  return F;
}
