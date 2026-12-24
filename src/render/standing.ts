// The town and the land are some 4,200 things in two groups. None of them ever moves, and at any time all but a few
// hundred are hidden (a far block is drawn as one, its pieces put away). Three asks each of them, before every
// picture, whether it moved, and then in every pass whether it is seen: twice as many as everything else there is.
//
// A thing marked here says it stands for good. The walk that places the scene (places.ts) goes by a group's standing
// things once, and in each pass three is handed only those of them that are not hidden, and that its camera asks for:
// the map of what moves went by the whole town, all of it on other layers.
//
// A body's bones are never drawn either, only what is held in a hand or worn on a head: of some seventy to a body three
// asks each one in every pass. Here a body's first bone knows what hangs on any of them.
import { Frustum, Matrix4, Object3D, Sphere, Vector3, type Camera, type Mesh, type Scene } from 'three';
import { tier } from '../base/tier';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** What a group with standing things in it keeps of them; `group.standing`. */
export interface Standing {
  group: Object3D;
  /** How many of its own it had when they were last told apart; -1: tell them apart again. */
  count: number;
  stand: Object3D[];
  /** All the others. */
  loose: Object3D[];
  /** All of its own, while three has the short list in their place. */
  full: Object3D[] | null;
  short: Object3D[];
}

/** `o` stays where it is now, in a group that stays too. (Its shape, its look and whether it is seen may change.) */
export function stands(o: Object3D): void {
  o.updateMatrix();
  o.matrixAutoUpdate = false;
  (o as any).stands = true;
}

const groups: Standing[] = [];
/** Goes up when something is hung on a bone or taken off one. */
let hung = 0;
let minded = false;
/** What hangs on a bone and those below it, and the bones it hangs by. */
interface Hung {
  at: number;
  things: { o: Object3D; by: Object3D[] }[];
}
const gather = (bone: Object3D, by: Object3D[], out: Hung['things']): void => {
  for (const c of bone.children) {
    if ((c as any).isBone) gather(c, [...by, c], out);
    else out.push({ o: c, by });
  }
};
function mindBones(): void {
  if (minded) return;
  minded = true;
  const all = Object3D.prototype as any;
  for (const way of ['add', 'remove', 'attach'] as const) {
    const own = all[way];
    all[way] = function (this: any, ...a: any[]) {
      if (this.isBone === true) hung++;
      if (tier.wholeGroups) changed(this);
      return own.apply(this, a);
    };
  }
}

// ---- whole groups out of the view (on a phone)
/**
 * How far from its own middle anything in `o` reaches, metres, with a step to spare; Infinity where that cannot be
 * told (a lamp, a rope, dust): such a group is always gone into. Measured again now and then, and when anything is
 * hung in it or taken out.
 */
interface Reach {
  r: number;
  due: number;
}
const _at = new Vector3();
const _sphere = new Sphere();
/** Room for what moves within a group (an arm, a gate), m. */
const SPARE = 1.5;
/** Passes between two measurings. */
const MEASURE = 120;
function reachOf(o: any): number {
  let r = 0;
  _at.setFromMatrixPosition(o.matrixWorld);
  o.traverse((c: any) => {
    if (r === Infinity || c.isBone) return;
    if (c.isLight || c.isPoints || c.isSprite || c.isLine) return void (r = Infinity);
    if (!c.isMesh) return;
    const m = c as Mesh & { boundingSphere?: Sphere | null; isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
    // (one that says it is not to be culled may still be measured if it is rigid and never changes its shape)
    const own = m.boundingSphere ?? (m.isSkinnedMesh || m.isInstancedMesh ? null : m.geometry.boundingSphere);
    const position = m.geometry.attributes.position as { version?: number } | undefined;
    if (!own || !(own.radius > 0) || (!m.frustumCulled && (m.isSkinnedMesh || m.isInstancedMesh || position?.version || !(m.material as any).isMeshStandardNodeMaterial))) return void (r = Infinity);
    _sphere.copy(own).applyMatrix4(m.matrixWorld);
    r = Math.max(r, _sphere.center.distanceTo(_at) + _sphere.radius);
  });
  return r + SPARE;
}
/** What is hung in a group, or taken from it, makes its reach another. */
function changed(o: any): void {
  for (let p = o; p; p = p.parent) if (p.reach) p.reach.due = 0;
}

/** Off: three walks everything itself, as it did (for checks: a running game is switched to and fro). */
export const walks = { on: true };

/** Say that `group` has things that stand. */
export function holdsStanding(group: Object3D): void {
  if ((group as any).standing) return;
  const s: Standing = { group, count: -1, stand: [], loose: [], full: null, short: [] };
  (group as any).standing = s;
  groups.push(s);
}

/** Tell a group's things apart, if it has others than it had. */
export function sorted(s: Standing): boolean {
  const kids = s.full ?? s.group.children;
  if (s.count === kids.length) return true;
  s.count = kids.length;
  s.stand.length = s.loose.length = 0;
  for (const o of kids) ((o as any).stands === true ? s.stand : s.loose).push(o);
  return false;
}

/**
 * From now on each pass over `scene` is handed the short lists. A pass gathers what it draws between `beginRenderList`
 * and `finishRenderList`, and nothing else runs between the two but three's own loop.
 */
export function shortLists(renderer: any, scene: Object3D): void {
  const line = renderer.drawingPipeline;
  if (!line?.beginRenderList || !line.finishRenderList) return;
  let ours = false;
  /** The layers this pass is of. */
  let layers = -1;
  let camera: Camera | null = null;
  const view = new Frustum();
  const vp = new Matrix4();
  /** All that hangs in the scene itself, while three has the short list in its place. */
  let all: Object3D[] | null = null;
  const some: Object3D[] = [];
  let pass = 0;
  const asked = scene.onBeforeRender;
  scene.onBeforeRender = function (this: any, ...a: any[]) {
    ours = true;
    camera = a[2] ?? null;
    layers = (a[2] as Object3D | undefined)?.layers.mask ?? -1;
    return (asked as any).apply(this, a);
  } as typeof scene.onBeforeRender;
  /** Of the scene's own children, those that reach into this pass's view. */
  const near = (cam: any): void => {
    pass++;
    view.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    const kids = scene.children;
    let n = 0;
    for (let i = 0; i < kids.length; i++) {
      const o = kids[i] as any;
      if (!o.visible) continue;
      if (o.children.length && !o.standing) {
        const k: Reach = (o.reach ??= { r: Infinity, due: 0 });
        // (in turn, by their numbers, so that no pass measures them all)
        if (pass >= k.due) {
          k.r = reachOf(o);
          k.due = pass + MEASURE + (o.id % MEASURE);
        }
        if (k.r < Infinity) {
          _sphere.center.setFromMatrixPosition(o.matrixWorld);
          _sphere.radius = k.r;
          if (!view.intersectsSphere(_sphere)) continue;
        }
      }
      some[n++] = o;
    }
    some.length = n;
    all = kids;
    scene.children = some;
  };
  const back = (): void => {
    if (all) {
      scene.children = all;
      all = null;
    }
    for (const s of groups) {
      if (s.full === null) continue;
      s.group.children = s.full;
      s.full = null;
    }
  };
  const begin = line.beginRenderList;
  line.beginRenderList = function (list: any) {
    // (left short by a pass that threw)
    back();
    if (ours) {
      ours = false;
      if (!walks.on) return begin.call(this, list);
      for (const s of groups) {
        sorted(s);
        const short = s.short;
        let n = 0;
        for (let i = 0; i < s.stand.length; i++) {
          const o = s.stand[i]!;
          // (what hangs on it may be on others)
          if (o.visible && (o.layers.mask & layers || o.children.length)) short[n++] = o;
        }
        for (let i = 0; i < s.loose.length; i++) short[n++] = s.loose[i]!;
        short.length = n;
        s.full = s.group.children;
        s.group.children = short;
      }
      // (the still maps are given lists of their own: base/light.ts)
      if (tier.wholeGroups && camera && (scene as Scene).name !== 'Shadow Map / still') near(camera);
    }
    return begin.call(this, list);
  };
  if (line.project) {
    mindBones();
    const project = line.project;
    line.project = function (o: any, camera: any, order: any, list: any, clip: any) {
      if (o.isBone !== true || !walks.on) return project.call(this, o, camera, order, list, clip);
      if (!o.visible) return;
      const h: Hung = (o.hung ??= { at: -1, things: [] });
      if (h.at !== hung) {
        h.at = hung;
        h.things.length = 0;
        gather(o, [], h.things);
      }
      next: for (let i = 0; i < h.things.length; i++) {
        const { o: thing, by } = h.things[i]!;
        for (let k = 0; k < by.length; k++) if (!by[k]!.visible) continue next;
        this.project(thing, camera, order, list, clip);
      }
    };
  }
  const finish = line.finishRenderList;
  line.finishRenderList = function (list: any) {
    back();
    return finish.call(this, list);
  };
}
