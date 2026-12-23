import * as THREE from 'three';
import type { Game } from '../../game/game';
import { SUN_DIR } from '../../render/atmosphere';

const litEdge = new THREE.Vector3();
const drift = new THREE.Vector3();

/** A loose core plus two shorter, sunward curls. All six go through the
 * existing particle pool, so the train adds no transparent pass. */
export function stackPuff(g: Game, mouth: THREE.Vector3, hard: number, bore: boolean) {
  const v = g.train.loco;
  drift.set(-Math.sin(v.yaw) * 0.17, 1, -Math.cos(v.yaw) * 0.17);
  const k = (0.21 + 0.09 * Math.random()) * (bore ? 0.39 : 1);
  g.vfx.burst(mouth, {
    n: 4, dir: drift, cone: 0.38, speed: [1.3, 2.4], up: 0.7 + hard,
    life: bore ? [0.46, 1.05] : [1.8, 3.3], size: [0.38, 0.82], grow: bore ? 2.8 : 4.8,
    color: [k * 1.07, k, k * 1.14], alpha: 0.164, gravity: -0.5, drag: 0.72, spread: 0.19,
  });
  if (bore) return;
  litEdge.copy(mouth).addScaledVector(SUN_DIR, 0.224);
  drift.addScaledVector(SUN_DIR, 0.24);
  g.vfx.burst(litEdge, {
    n: 2, dir: drift, cone: 0.41, speed: [1.2, 2.3], up: 0.72 + hard,
    life: [1.39, 2.41], size: [0.4, 0.74], grow: 4.4, color: [0.94, 0.66, 0.49],
    alpha: 0.119, gravity: -0.4, drag: 0.65, spread: 0.15,
  });
}
