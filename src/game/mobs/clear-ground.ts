// Is there room here for a wyrm to come up? Asked of the solid world: nothing
// built within `clear` metres, no wall of rock, no ledge, and nothing hanging
// over it. (They came up at the drifter's exact feet, whatever stood there: at
// Perdition 72 times in 100 that was within 2 m of a wall.)
import * as THREE from 'three';
import { RAPIER, QUERY_SOLID, type Physics } from '../../physics/physics';

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const LEVEL = { x: 0, y: 0, z: 0, w: 1 };
/** A thing lower than this is stepped over: a kerb, a rail, a low stone. */
const LOW = 0.35;
/** How far the ground may rise or fall across the clear ring. */
const TILT = 0.65;

let drum: RAPIER.Cylinder | null = null;

/**
 * The height of the ground at (x, z) if a circle of `clear` metres round it is
 * free and `head` metres over it are open; null if not. `y` is about where the
 * ground is expected (the drifter's feet): a floor above or below is not it.
 */
export function clearGround(ph: Physics, x: number, y: number, z: number, clear: number, head: number): number | null {
  const gy = ph.groundY(x, y + 1.4, z, 4);
  if (gy === -Infinity || Math.abs(gy - y) > 1.8) return null;
  // the sky
  if (ph.raycast(_o.set(x, gy + 0.3, z), UP, head)) return null;
  // the lie of the land round it, and walls of rock (a trimesh is hollow: rays find its faces)
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    _d.set(Math.sin(a), 0, Math.cos(a));
    for (const h of [0.6, 1.5]) {
      const hit = ph.raycast(_o.set(x, gy + h, z), _d, clear);
      if (hit && Math.abs(hit.normal.y) < 0.75) return null;
    }
    if (i % 2) continue;
    const g = ph.groundY(x + _d.x * clear, gy + clear * TILT + 0.2, z + _d.z * clear, clear * TILT * 2 + 0.6);
    if (g === -Infinity) return null;
  }
  // anything built, however thin: a drum of the ring's size over the ground meets no box and no post
  drum ??= new RAPIER.Cylinder(1, clear);
  drum.radius = clear;
  drum.halfHeight = 0.9;
  let built = false;
  ph.world.intersectionsWithShape(
    _o.set(x, gy + LOW + clear * 0.2 + 0.9, z),
    LEVEL,
    drum,
    () => {
      built = true;
      return false;
    },
    undefined,
    QUERY_SOLID,
    undefined,
    undefined,
    (c) => c.shapeType() !== RAPIER.ShapeType.TriMesh,
  );
  return built ? null : gy;
}
