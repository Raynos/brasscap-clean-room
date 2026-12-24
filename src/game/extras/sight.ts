import * as THREE from 'three';
import type { Game } from '../game';

/** Out of sight at this distance wherever the lens points: a speck. */
const SPECK = 62;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

/** Can nobody see it now? Behind the lens, behind something, or a speck. (`h`: how high it stands; `speck`: from how far on it is one.) */
export function unseen(g: Pick<Game, 'gfx' | 'physics'>, p: THREE.Vector3, h = 1.2, speck = SPECK): boolean {
  const cam = g.gfx.camera;
  if (p.distanceTo(cam.position) > speck) return true;
  _w.copy(p).setY(p.y + h);
  _v.copy(_w).project(cam);
  if (_v.z > 1 || Math.abs(_v.x) > 1.15 || Math.abs(_v.y) > 1.25) return true;
  return !g.physics.lineOfSight(cam.position, _w) && !g.physics.lineOfSight(cam.position, _v.copy(_w).setY(p.y + 0.3));
}
