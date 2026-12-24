// Before each picture three works out where every thing in the scene stands: its matrix from its place, turn and
// size, then that times its parent's, for each of several thousand things, though nearly all of them have never
// moved. Here a thing remembers the ten numbers its matrix was made of, and while they are the same, and nothing
// above it moved, both products are left alone.
//
// Only the walk before a picture is changed. Code that asks for a matrix itself (`updateWorldMatrix`,
// `updateMatrixWorld`) gets three's own answer, and whatever was asked for that way is worked out again in the
// next walk: something may have been moved, measured and put back.
//
// Of a walk in which hardly anything has moved, nearly all the time went on asking: things of some fifty makes, each
// asked for ten of its properties by name. What is asked every time is kept in a `Place`, all of one make.
import { Object3D } from 'three';
import { sorted, walks } from './standing';

/* eslint-disable @typescript-eslint/no-explicit-any */

const base = Object3D.prototype.updateMatrixWorld;
const make = Object3D.prototype.updateMatrix;
let patched = false;

/** What the walk keeps of a thing, `o.keptPlace`: where it asks, the ten numbers its matrix was made of, and what hangs on it. */
class Place {
  readonly p: any;
  readonly q: any;
  readonly s: any;
  /** three's own walk does for it (a camera, a body with bones: not) */
  readonly plain: boolean;
  /** its matrix is made of its place, turn and size, and nothing else */
  readonly simple: boolean;
  /** NaN: not to be trusted, make it again */
  px = NaN;
  py = 0;
  pz = 0;
  qx = 0;
  qy = 0;
  qz = 0;
  qw = 0;
  sx = 0;
  sy = 0;
  sz = 0;
  /** the list `kids` was made from, and how long it was; -1: make it again */
  list: any[] | null = null;
  count = -1;
  kids: Place[] = [];
  /** of a group with standing things (standing.ts), the others */
  loose: Place[] | null = null;

  constructor(readonly o: any) {
    this.p = o.position;
    this.q = o.quaternion;
    this.s = o.scale;
    this.plain = o.updateMatrixWorld === base;
    this.simple = o.updateMatrix === ours() && o.pivot === null;
  }

  same(): boolean {
    const { p, q, s } = this;
    return this.px === p.x && this.py === p.y && this.pz === p.z && this.qx === q._x && this.qy === q._y && this.qz === q._z && this.qw === q._w && this.sx === s.x && this.sy === s.y && this.sz === s.z;
  }

  keep(): void {
    const { p, q, s } = this;
    this.px = p.x;
    this.py = p.y;
    this.pz = p.z;
    this.qx = q._x;
    this.qy = q._y;
    this.qz = q._z;
    this.qw = q._w;
    this.sx = s.x;
    this.sy = s.y;
    this.sz = s.z;
  }
}

/** What was hung on anything since `newcomers` was last asked; more than so many, and it is quicker to look at everything. */
let hung: Object3D[] = [];
const MANY = 4000;
/** Whatever has been hung on something since this was last asked, in the scene or not; null: nobody kept count, look at everything. */
export function newcomers(): Object3D[] | null {
  const all = hung;
  hung = [];
  return patched && all.length < MANY ? all : null;
}

const placeOf = (o: any): Place => (o.keptPlace ??= new Place(o));

/**
 * Keep the matrices of `scene` by the walk above; `three`'s own runs for whatever has a way of its own (a camera, a body with bones).
 * With `renderer`, a pass drawn in the middle of another over the scene (a shadow map) does not walk it again: nothing runs
 * between the two that moves anything.
 */
export function keepPlaces(scene: Object3D, renderer?: any): void {
  if (!patched) {
    patched = true;
    const { add, attach } = Object3D.prototype;
    // (made afresh by somebody else while moved, or hung on another branch: not to be trusted at the next walk)
    Object3D.prototype.updateMatrix = function (this: any) {
      make.call(this);
      const k: Place | undefined = this.keptPlace;
      if (k !== undefined && !k.same()) k.px = NaN;
    };
    Object3D.prototype.add = function (this: any, ...many: any[]) {
      for (const o of many) {
        if (o?.keptPlace !== undefined) o.keptPlace.px = NaN;
        if (o && hung.length < MANY) hung.push(o);
      }
      if (this.standing !== undefined) this.standing.count = -1;
      if (this.keptPlace !== undefined) this.keptPlace.count = -1;
      return add.apply(this, many as [Object3D]);
    };
    // (one taken off and another hung on so: as many as before)
    Object3D.prototype.attach = function (this: any, o: any) {
      if (o?.keptPlace !== undefined) o.keptPlace.px = NaN;
      if (o && hung.length < MANY) hung.push(o);
      if (this.standing !== undefined) this.standing.count = -1;
      if (this.keptPlace !== undefined) this.keptPlace.count = -1;
      return attach.call(this, o);
    } as typeof attach;
  }
  let frame = -1;
  let depth = -1;
  scene.updateMatrixWorld = function (force?: boolean) {
    let again = false;
    const now = renderer?._nodes?.nodeFrame?.frameId;
    const at = renderer?._callDepth;
    if (walks.on && now !== undefined && at !== undefined) {
      if (now === frame && depth >= 0 && at > depth && force !== true) return;
      again = now === frame;
      frame = now;
      depth = at; // (below 0 when three only makes things ready: that counts for no pass)
    }
    if (!again) round++;
    if (walks.on) walk(placeOf(this), force === true);
    else base.call(this, force);
  };
}

const ours = (): typeof make => Object3D.prototype.updateMatrix;

/**
 * `o.updateWorldMatrix(true, true)` for a body posed this frame, kept: the walk before the picture then finds
 * every bone of it already where it is, and does not work it all out a second time.
 */
export function placeNow(o: Object3D): void {
  if (!patched) {
    o.updateWorldMatrix(true, true);
    return;
  }
  o.parent?.updateWorldMatrix(true, false);
  if (o.updateMatrixWorld === base) walk(placeOf(o), true);
  else o.updateMatrixWorld(true);
}

/**
 * `o.updateMatrixWorld(force)`, the quicker way: the train in the middle of a frame, a body whose hands are being put on something.
 * Same matrices; who sleeps in it still does at the walk before the picture.
 */
export function placeBelow(o: Object3D, force = false): void {
  if (!patched || o.updateMatrixWorld !== base) {
    o.updateMatrixWorld(force);
    return;
  }
  const was = early;
  early = true;
  try {
    walk(placeOf(o), force);
  } finally {
    early = was;
  }
}
let early = false;

/** Which walk this is, for what sleeps: several passes of one frame are one walk. */
let round = 2;

function walk(k: Place, force: boolean): void {
  const o = k.o;
  // (a body nobody sees, not posed since the last walk: chars/pace.ts says so afresh every frame)
  if (o.asleep && early) {
    if (o.asleep === 1 && !force) return;
  } else if (o.asleep) {
    if (o.asleep === 1) o.asleep = round;
    else if (o.asleep !== round) o.asleep = 0;
    if (o.asleep && !force) return;
  }
  if (o.matrixAutoUpdate === true && (!k.simple || !k.same())) {
    if (k.simple) make.call(o);
    else o.updateMatrix();
    k.keep();
  }
  if (o.matrixWorldAutoUpdate !== true) {
    // (its place in the world is set by hand: what hangs on it follows that, every time)
    k.px = NaN;
    o.matrixWorldNeedsUpdate = false;
    force = true;
  } else if (force || o.matrixWorldNeedsUpdate === true) {
    if (o.parent === null) o.matrixWorld.copy(o.matrix);
    else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const list = o.children;
  if (k.list !== list || k.count !== list.length) {
    k.list = list;
    k.count = list.length;
    k.kids = list.map(placeOf);
    k.loose = null;
  }
  // (what stands is gone by when it came, and whenever the group itself moved)
  let kids = k.kids;
  if (o.standing !== undefined) {
    if (!sorted(o.standing)) k.loose = null;
    else if (!force) kids = k.loose ??= o.standing.loose.map(placeOf);
  }
  for (let i = 0, n = kids.length; i < n; i++) {
    const c = kids[i]!;
    if (c.plain) walk(c, force);
    else c.o.updateMatrixWorld(force);
  }
}
