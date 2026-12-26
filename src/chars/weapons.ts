// Iron, brass and hickory: every weapon in the zone, modelled in code.
// Convention: the grip sits at the origin and the weapon points down +z with
// +y up (sights on top). Melee weapons are pre-tilted so that, dropped into a
// hand socket, the blade leads forward of the fist instead of along the arm.
import * as THREE from 'three';
import { disposeTree } from '../render/dispose';
import type { WeaponClass } from '../game/defs';
import { makeLit } from '../render/lit';
import { MeshBuilder } from './build';
import type { Humanoid } from './humanoid';
import { ironLook, navy } from './iron';
import { finish, mechanism, type Finish, type Works } from './iron-finish';
import { ironFar } from './iron-far';
import { edgeTool, charge, coil } from './edge';
import { HOPPER, longGun } from './long-guns';
import { crankGun } from './crank-gun';
import { CRANK, RING, SHAFT } from './crank-parts';
import { addFittings } from './fittings';

export interface WeaponModel {
  fittings?: number;
  item?: string;
  action?: ReturnType<typeof mechanism>;
  near?: number;
  far?: number;
  cls: WeaponClass;
  mesh: THREE.Mesh;
  /** Where shots leave (guns) or the far end of the striking edge (melee). */
  tip: THREE.Vector3;
  /** Near end of the striking edge, for swing trails. */
  base: THREE.Vector3;
  /** Where shells are poured into it from above, if they are. */
  mouth?: THREE.Vector3;
  /** Where the off hand holds a long gun or a two-handed haft; on a crank it goes round with it. */
  support: THREE.Vector3;
  twoHanded: boolean;
  ranged: boolean;
}

const BRASS = 0xc9973a;
const TILT = -1.1;

let sharedMat: THREE.ShaderMaterial | null = null;
export function weaponMaterial(): THREE.ShaderMaterial {
  if (!sharedMat) {
    sharedMat = makeLit({ rim: 0.5 });
    sharedMat.uniforms.uTint!.value.setScalar(0.62);
  }
  return sharedMat;
}

function tilted(z: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(0, y, z).applyEuler(new THREE.Euler(TILT, 0, 0));
}

/** Build a weapon. `accent` recolours the brass (rarer guns wear silver or gold). */
export function buildWeapon(cls: WeaponClass, accent: number = BRASS, fittings = 0, item?: Finish): WeaponModel {
  const stock = finish(item, accent);
  const works: Works = {};
  const m = new MeshBuilder();
  let tip = new THREE.Vector3(0, 0.04, 0.3);
  let base = new THREE.Vector3();
  let support = new THREE.Vector3(0, 0, 0.3);
  let twoHanded = false;
  let ranged = false;
  const melee = (f: () => { tip: number; base: number; support?: number }, two: boolean) => {
    m.push().rotate(TILT, 0, 0);
    const r = f();
    m.pop();
    tip = tilted(r.tip);
    base = tilted(r.base);
    support = tilted(r.support ?? 0);
    twoHanded = two;
  };
  switch (cls) {
    case 'revolvers': {
      const r = navy(m, stock.trim, ironLook(stock.grade), stock, works);
      tip.set(0, 0.04, r.tip);
      ranged = true;
      break;
    }
    case 'lever':
    case 'coachgun':
    case 'buffalo': {
      const r = longGun(m, cls, stock, works, fittings);
      tip.set(0, cls === 'lever' ? 0.034 : cls === 'coachgun' ? 0.03 : 0.036, r.tip);
      support.set(0, -0.01, r.support);
      twoHanded = ranged = true;
      break;
    }
    case 'crank': {
      const r = crankGun(m, stock, works);
      // (the barrel at the top is the one that fires)
      tip.set(0, SHAFT + RING, r.tip);
      support.set(CRANK.x, CRANK.y - CRANK.r, CRANK.z);
      twoHanded = ranged = true;
      break;
    }
    case 'knife':
    case 'sabre':
    case 'hatchet':
    case 'pick':
    case 'maul':
      melee(() => edgeTool(m, cls, stock), cls === 'pick' || cls === 'maul');
      break;
    case 'dynamite': {
      const r = charge(m, stock);
      tip.set(0, 0.05, r.tip);
      break;
    }
    case 'lariat': {
      const r = coil(m, stock);
      tip.set(0, 0, r.tip);
      break;
    }
  }
  if (fittings) addFittings(m, cls, cls === 'coachgun' ? fittings & ~3 : fittings);
  const near = m.idx.length;
  m.push();
  if (!ranged && cls !== 'lariat' && cls !== 'dynamite') m.rotate(TILT, 0, 0);
  ironFar(m, cls, stock.wood, stock.steel, stock.trim);
  m.pop();
  const far = m.idx.length - near;
  const mesh = new THREE.Mesh(m.geometry(), weaponMaterial());
  mesh.frustumCulled = false;
  // Both levels share one vertex allocation, one material and one draw.
  mesh.geometry.setDrawRange(0, near);
  mesh.onBeforeRender = (_renderer, _scene, camera, geo) => {
    const distant = _eye.setFromMatrixPosition(camera.matrixWorld)
      .distanceToSquared(_at.setFromMatrixPosition(mesh.matrixWorld)) > 100;
    geo.setDrawRange(distant ? near : 0, distant ? far : near);
  };
  const action = ranged ? mechanism(mesh.geometry, works, support) : undefined;
  const mouth = item?.id === HOPPER.id ? new THREE.Vector3(HOPPER.x, HOPPER.y, HOPPER.z) : undefined;
  return { cls, mesh, action, mouth, tip, base, support, twoHanded, ranged, fittings, item: item?.id, near: near / 3, far: far / 3 };
}

const _eye = new THREE.Vector3(), _at = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _bx = new THREE.Vector3();
const _by = new THREE.Vector3();
const _bz = new THREE.Vector3();

/** Lay a long gun as it hangs in the `back` socket. */
export function slingPose(w: WeaponModel): void {
  const lean = 1.1; // radians up from level
  _bz.set(Math.cos(lean), Math.sin(lean), 0.07).normalize(); // the bore: the butt stands off the back, on the bedroll
  _by.set(-Math.sin(lean), Math.cos(lean), 0); // sights toward the spine
  _bx.crossVectors(_by, _bz).normalize();
  _by.crossVectors(_bz, _bx);
  w.mesh.quaternion.setFromRotationMatrix(_basis.makeBasis(_bx, _by, _bz));
  // hang it by its middle
  w.mesh.position.set(0, 0, 0).addScaledVector(_bz, -(w.tip.z - 0.35) / 2);
}

/**
 * Sling a long gun across a body's back: butt low by the right hip, muzzle up
 * past the left shoulder (null clears it). It is one more small mesh, so this
 * is for the player, not for a crowd.
 */
export function stowOnBack(h: Humanoid, cls: WeaponClass | null, fittings = 0, item?: Finish): void {
  const old = h.stowed;
  if (old) {
    if (old.cls === cls && old.fittings === fittings && old.item === item?.id) return;
    disposeTree(old.mesh, []);
    h.stowed = undefined;
  }
  if (!cls) return;
  const w = buildWeapon(cls, undefined, fittings, item);
  slingPose(w);
  w.mesh.layers.mask = h.root.layers.mask;
  h.sockets.back.add(w.mesh);
  h.stowed = w;
}
