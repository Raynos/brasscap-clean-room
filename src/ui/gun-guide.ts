import type { Aim } from './map/marker';
import type { Waypoint } from '../game/quests/types';

/** The train bends, so point along the car underfoot. At the Halt the
 * nearest bend in the walk can be hidden behind the station wall. */
export function openingTurn(yaw: number, carYaw?: number, step?: number, aim?: Aim, x = 0, z = 0): number | undefined {
  if (carYaw !== undefined) return yaw - carYaw;
  if (step !== 2 || !aim || aim.remaining < 2.5) return;
  return yaw - Math.atan2(aim.x - x, aim.z - z);
}

export function bearing(dx: number, dz: number, yaw: number, range = Math.hypot(dx, dz)) {
  if (range <= 10) return;
  const d = yaw - Math.atan2(dx, dz);
  const turn = Math.atan2(Math.sin(d), Math.cos(d));
  return { metres: Math.round(range), turn, side: Math.abs(turn) < 0.3 ? 'ahead' : turn < 0 ? 'left' : 'right' };
}

/** One light brass arrow, updated with the minimap. The sight line stays clear. */
export class GunGuide {
  private el?: HTMLElement;
  update(root: HTMLElement, points: readonly Waypoint[], pos: { x: number; z: number }, yaw: number, aim?: Aim): void {
    const id = root.classList.contains('fp') && !root.classList.contains('desktop')
      ? root.querySelector<HTMLElement>('.tracker [data-q]')?.dataset.q : undefined;
    const to = id && points.find(w => w.questId === id);
    const guide = to && bearing(to.x - pos.x, to.z - pos.z, yaw, to === points[0] ? aim?.remaining : undefined);
    if (!guide) {
      if (this.el) this.el.hidden = true;
      return;
    }
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.innerHTML = '<i></i><span></span>';
      root.appendChild(this.el);
    }
    const el = this.el;
    el.hidden = false;
    el.className = 'gun-guide ' + guide.side;
    (el.firstElementChild as HTMLElement).style.transform = 'rotate(' + guide.turn + 'rad)';
    const text = guide.metres + ' m';
    if (el.lastElementChild!.textContent !== text) el.lastElementChild!.textContent = text;
  }
}
