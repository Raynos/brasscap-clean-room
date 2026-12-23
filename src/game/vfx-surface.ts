import type { Physics, RayHit } from '../physics/physics';
import { RIVER_Y } from '../world/layout';

export type Surface = 'rock' | 'wood' | 'dirt' | 'water' | 'metal';

/** Read the hit before the next ray reuses it. Scenery boxes generally
 * represent timber, while moving machinery and cars use platform bodies. */
export function strikeSurface(ph: Physics, hit: RayHit): Surface {
  const col = hit.collider, tag = ph.userData.get(col.handle);
  if (tag === 'rock' || tag === 'wood' || tag === 'dirt' || tag === 'water' || tag === 'metal') return tag;
  if (ph.terrainHandles.has(col.handle)) {
    if (hit.point.y < RIVER_Y && hit.normal.y > 0) return 'water';
    return hit.normal.y > 0.82 ? 'dirt' : 'rock';
  }
  if (col.parent()) return 'metal';
  return 'wood';
}
