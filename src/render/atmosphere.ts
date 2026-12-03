// The look of the air: one long sunset. The sun and the air's settings the game
// changes (the time, a dust storm), read by the render base (src/base/air.ts).
import * as THREE from 'three';

/** Direction *to* the sun: low in the west-south-west, straight up the canyon. */
export const SUN_DIR = new THREE.Vector3(-0.8, 0.235, 0.45).normalize();

export const atmo = {
  uSunDir: { value: SUN_DIR.clone() },
  /** Direct sunlight (linear HDR). */
  uSunCol: { value: new THREE.Color(5.4, 3.0, 1.25) },
  /** Ambient from the sky dome above. */
  uSkyCol: { value: new THREE.Color(0.33, 0.35, 0.74) },
  /** Ambient bounced from the sunlit rock below. */
  uGroundCol: { value: new THREE.Color(0.7, 0.31, 0.23) },
  uTime: { value: 0 },
  /** 0 = clear evening, 1 = inside a dust storm. */
  uDust: { value: 0 },
  uFogDensity: { value: 0.00046 },
};
