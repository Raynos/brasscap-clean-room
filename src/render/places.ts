// Before each picture three works out where every thing in the scene stands: its matrix from its place, turn and
// size, then that times its parent's, for each of several thousand things, though nearly all of them have never
// moved. Here a thing remembers the ten numbers its matrix was made of, and while they are the same, and nothing
// above it moved, both products are left alone.
//
// Only the walk before a picture is changed. Code that asks for a matrix itself (`updateWorldMatrix`,
// `updateMatrixWorld`) gets three's own answer, and whatever was asked for that way is worked out again in the
// next walk: something may have been moved, measured and put back.
import { Object3D } from 'three';
import { sorted, walks } from './standing';

/* eslint-disable @typescript-eslint/no-explicit-any */

const base = Object3D.prototype.updateMatrixWorld;
const make = Object3D.prototype.updateMatrix;
let patched = false;

/**
 * Keep the matrices of `scene` by the walk above; `three`'s own runs for whatever has a way of its own (a camera, a body with bones).
 * With `renderer`, a pass drawn in the middle of another over the scene (a shadow map) does not walk it again: nothing runs
 * between the two that moves anything.
 */
export function keepPlaces(scene: Object3D, renderer?: any): void {
  if (!patched) {
    patched = true;
    const { add } = Object3D.prototype;
    // (made afresh by somebody else while moved, or hung on another branch: not to be trusted at the next walk)
    Object3D.prototype.updateMatrix = function (this: any) {
      make.call(this);
      const k = this.keptPlace;
      if (k !== undefined && !same(k, this)) k[0] = NaN;
    };
    Object3D.prototype.add = function (this: any, ...many: any[]) {
      for (const o of many) if (o?.keptPlace !== undefined) o.keptPlace[0] = NaN;
      if (this.standing !== undefined) this.standing.count = -1;
      return add.apply(this, many as [Object3D]);
    };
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
    if (walks.on) walk(this, force === true);
    else base.call(this, force);
  };
}

const ours = (): typeof make => Object3D.prototype.updateMatrix;

const same = (k: Float64Array, o: any): boolean => {
  const p = o.position;
  const q = o.quaternion;
  const s = o.scale;
  return k[0] === p.x && k[1] === p.y && k[2] === p.z && k[3] === q._x && k[4] === q._y && k[5] === q._z && k[6] === q._w && k[7] === s.x && k[8] === s.y && k[9] === s.z;
};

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
  if (o.updateMatrixWorld === base) walk(o, true);
  else o.updateMatrixWorld(true);
}

/** Which walk this is, for what sleeps: several passes of one frame are one walk. */
let round = 2;

function walk(o: any, force: boolean): void {
  // (a body nobody sees, not posed since the last walk: chars/pace.ts says so afresh every frame)
  if (o.asleep) {
    if (o.asleep === 1) o.asleep = round;
    else if (o.asleep !== round) o.asleep = 0;
    if (o.asleep && !force) return;
  }
  if (o.matrixAutoUpdate === true) {
    let k: Float64Array | undefined = o.keptPlace;
    if (k === undefined) (k = o.keptPlace = new Float64Array(10))[0] = NaN;
    if (!same(k!, o) || o.pivot !== null || o.updateMatrix !== ours()) {
      if (o.updateMatrix === ours()) make.call(o);
      else o.updateMatrix();
      const p = o.position;
      const q = o.quaternion;
      const s = o.scale;
      k![0] = p.x;
      k![1] = p.y;
      k![2] = p.z;
      k![3] = q._x;
      k![4] = q._y;
      k![5] = q._z;
      k![6] = q._w;
      k![7] = s.x;
      k![8] = s.y;
      k![9] = s.z;
    }
  }
  if (o.matrixWorldAutoUpdate !== true) {
    // (its place in the world is set by hand: what hangs on it follows that, every time)
    if (o.keptPlace !== undefined) o.keptPlace[0] = NaN;
    o.matrixWorldNeedsUpdate = false;
    force = true;
  } else if (force || o.matrixWorldNeedsUpdate === true) {
    if (o.parent === null) o.matrixWorld.copy(o.matrix);
    else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  // (what stands is gone by when it came, and whenever the group itself moved)
  const kids = o.standing !== undefined && sorted(o.standing) && !force ? o.standing.loose : o.children;
  for (let i = 0, n = kids.length; i < n; i++) {
    const c = kids[i];
    if (c.updateMatrixWorld === base) walk(c, force);
    else c.updateMatrixWorld(force);
  }
}
