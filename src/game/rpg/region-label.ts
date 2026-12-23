import type { V3 } from '../../core/events';
import { chamberAt, GALLERIES, galleryPath, SHAFTS } from '../../world/mines';

/** Regions printed on the Below sheet. A mine head on the rim still belongs to town. */
export const MINE_REGIONS: ReadonlySet<string> = new Set(['hollow', 'consolidated', 'underhalt', 'deep_workings', 'mother_lode']);

/** A roof alone is no proof of a mine. The coach road and the Hanging
 * Houses run under rock too. Conversely, one can see sky up an open shaft. */
export function inWorkings(p: V3, surface: number): boolean {
  for (const shaft of SHAFTS) {
    if (Math.abs(p.x - shaft.x) > shaft.r || Math.abs(p.z - shaft.z) > shaft.r) continue;
    if (p.y >= shaft.stops[0]! - 1 && p.y < shaft.stops.at(-1)! + (shaft.open ? -3 : 3)) return true;
  }
  if (p.y >= surface - 9) return false;
  if (chamberAt(p.x, p.y + 1, p.z, 1.25)) return true;
  for (const g of GALLERIES) {
    const near = galleryPath(g.id).nearestXZ(p.x, p.z);
    if (near.dist <= g.w / 2 + 1 && Math.abs(near.y - p.y) <= g.h) return true;
  }
  return false;
}

/** Only the printed name and the matching announcement wait. Quest visits
 * and kills keep their own timing. Sampled by the world clock, not the UI. */
export class RegionLabel {
  id = '';
  private pending = '';
  private age = 0;
  private started = false;

  /** null means carried or airborne. No part of the ride counts as time at the destination. */
  sample(next: string | null, dt: number, now = false): string {
    if (next === null || next === this.id) {
      this.pending = '';
    } else if (now || !this.started) {
      this.id = next;
      this.pending = '';
    } else if (next !== this.pending) {
      // On leaving a cage in a mine, clear the surface name while settling, and vice versa.
      if (MINE_REGIONS.has(this.id) !== MINE_REGIONS.has(next)) this.id = '';
      this.pending = next;
      this.age = 0;
    } else if ((this.age += dt) >= 2) {
      this.id = next;
      this.pending = '';
    }
    this.started = true;
    return this.id;
  }
}
