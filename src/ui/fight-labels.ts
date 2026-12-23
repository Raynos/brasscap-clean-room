import { Vector3 } from 'three';
import { clampLabel, LABEL_GAP, type Rect } from './spread-logic';

/** Share a live origin between a mark and its flying numbers. Ease only the
 * pose, so riding a train does not drag the marker down the track. */
export class HeadAnchor {
  readonly point = new Vector3();
  private readonly offset = new Vector3();
  private fresh = true;

  update(feet: Vector3, head: Vector3, dt: number) {
    this.point.subVectors(head, feet);
    this.offset.lerp(this.point, this.fresh ? 1 : 1 - Math.exp(-15 * dt));
    this.fresh = false;
    this.point.addVectors(feet, this.offset);
    this.point.y += 0.32;
    return this.point;
  }
}

export interface FightPlate extends Rect {
  d: number;
  marked: boolean;
  hidden: boolean;
}
type Hero = { l: number; r: number; t: number; b: number };

/** Keep room for the target frame above and both banks of controls below.
 * These bounds include the highest button in all three portrait layouts. */
export function fightBand(w: number, h: number, desktop: boolean) {
  const tall = h > w;
  const top = Math.min(h * 0.3, desktop ? 155 : tall ? 220 : 98);
  const bottom = desktop ? h - 90 : h - Math.min(h * 0.4, tall ? 326 : 160);
  return { top, bottom };
}

/** Plate y is its foot. Output keep-outs use the centre like damage numbers. */
export function placeFoes(plates: FightPlate[], hero: Hero | null, w: number, h: number, desktop: boolean, keep: Rect[]) {
  const { top, bottom } = fightBand(w, h, desktop);
  keep.length = 0;
  plates.sort((a, b) => a.d - b.d);
  let names = 0;
  for (const p of plates) {
    p.hidden = true;
    if (!p.marked && names >= 3) continue;
    p.x = clampLabel(p.x, p.w, w);
    p.y = Math.min(p.y, bottom);
    // Each lift clears at least one earlier plate or the player's hat.
    for (let j = 0; j <= keep.length; j++) {
      const was = p.y;
      if (hero && p.x + p.w / 2 > hero.l && p.x - p.w / 2 < hero.r && p.y > hero.t && p.y - p.h < hero.b)
        p.y = hero.t - LABEL_GAP;
      for (const r of keep) {
        if (Math.abs(p.x - r.x) >= (p.w + r.w) / 2 + LABEL_GAP) continue;
        if (p.y > r.y - r.h / 2 - LABEL_GAP && p.y - p.h < r.y + r.h / 2 + LABEL_GAP)
          p.y = r.y - r.h / 2 - LABEL_GAP;
      }
      if (was === p.y) break;
    }
    if (p.y - p.h < top) continue;
    p.hidden = false;
    if (!p.marked) names++;
    keep.push({ x: p.x, y: p.y - p.h / 2, w: p.w, h: p.h });
  }
}

/** Recheck as the camera and enemies move. Try outward, inward, then
 * above or below the row. Never draw a number across a name or health bar. */
export function clearDamage(x: number, y: number, w: number, h: number, sw: number, sh: number, desktop: boolean, plates: readonly Rect[]) {
  const { top, bottom } = fightBand(sw, sh, desktop);
  const cx = clampLabel(x, w, sw), cy = Math.max(top + h / 2, Math.min(y, bottom - h / 2));
  const dir = x < sw / 2 ? -1 : 1;
  for (let row = 0; row <= plates.length * 2; row++) {
    const ty = cy + (row % 2 ? -1 : 1) * Math.ceil(row / 2) * (h + LABEL_GAP);
    if (ty < top + h / 2 || ty > bottom - h / 2) continue;
    for (let col = 0; col < 5; col++) {
      const tx = clampLabel(cx + (col % 2 ? dir : -dir) * Math.ceil(col / 2) * (w + LABEL_GAP), w, sw);
      let blocked = false;
      for (const p of plates) {
        if (Math.abs(tx - p.x) < (w + p.w) / 2 + LABEL_GAP && Math.abs(ty - p.y) < (h + p.h) / 2 + LABEL_GAP) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x: tx, y: ty };
    }
  }
  return null;
}
