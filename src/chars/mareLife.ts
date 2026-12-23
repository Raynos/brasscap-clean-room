// Positional cues are in world space. Keep the source fixed as she turns.
// No separate combat decision here, Horse.shy owns the retreat.
import type { V3 } from '../core/events';
import type { Steed } from './steed';

export class MareHearing {
  private x = 0;
  private z = 0;
  private time = 0;

  hear(mare: Steed, point: V3, seconds = 1.25) {
    const p = mare.root.position;
    const d = (point.x - p.x) ** 2 + (point.z - p.z) ** 2;
    if (d < 0.04 || d > 45 * 45) return;
    this.x = point.x;
    this.z = point.z;
    this.time = seconds;
  }

  update(dt: number, mare: Steed) {
    if (this.time <= 0) return;
    this.time -= dt;
    const p = mare.root.position;
    const a = Math.atan2(this.x - p.x, this.z - p.z) - mare.root.rotation.y;
    mare.listen(Math.atan2(Math.sin(a), Math.cos(a)), Math.min(1, Math.max(0, this.time * 4)));
  }
}
