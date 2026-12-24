import type { Aim } from './map/marker';
import type { Waypoint } from '../game/quests/types';

/** One chance to face the road again, as the last man on this roof
 * falls or the walk reaches a bend. Looking around cancels it for good. */
export class LegTurn {
  private leg?: number;
  private blocked = false;
  private left = 0;

  follow(leg: number | undefined, turn: number, fight: boolean, looking: boolean, dt: number): boolean {
    const ended = this.blocked || (this.leg !== undefined && leg !== this.leg);
    this.blocked = fight;
    this.leg = leg;
    const angle = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    if (ended && angle > .57) this.left = 1.2;
    if (leg === undefined || looking || fight || angle < .045) this.left = 0;
    this.left -= dt;
    return this.left > 0;
  }
}

/** The train bends, so point along the car underfoot. At the Halt the
 * nearest bend in the walk can be hidden behind the station wall. */
export function openingTurn(yaw: number, carYaw?: number, step?: number, aim?: Aim, x = 0, z = 0): number | undefined {
  if (carYaw !== undefined) return yaw - carYaw;
  // (the ride down to the lift, and the walk up Main Street to the sheriff, and to her)
  if ((step !== 2 && step !== 4 && step !== 5) || !aim || aim.remaining < 2.5) return;
  return yaw - Math.atan2(aim.x - x, aim.z - z);
}

/** How far round from the middle of the picture the way on lies; nothing when one stands at it. */
export function pointing(yaw: number, aim: Aim | undefined, x: number, z: number): number | undefined {
  if (!aim || aim.remaining < 2.5) return undefined;
  // (the next bend may be two steps off, and swings round as one walks up to it: the one after it is the way)
  const to = aim.ahead ?? aim;
  return yaw - Math.atan2(to.x - x, to.z - z);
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
  opening(root: HTMLElement, turn: number | undefined, range: number): void {
    const angle = turn == null ? 0 : Math.atan2(Math.sin(turn), Math.cos(turn));
    this.show(root, Math.abs(angle) > .57 && range > 2.5
      ? {turn:angle, side:angle < 0 ? 'left' : 'right', metres: Math.round(range)} : undefined, true);
  }
  update(root: HTMLElement, points: readonly Waypoint[], pos: { x: number; z: number }, yaw: number, aim?: Aim): void {
    const id = root.classList.contains('fp') && !root.classList.contains('desktop')
      ? root.querySelector<HTMLElement>('.tracker [data-q]')?.dataset.q : undefined;
    const to = id && points.find(w => w.questId === id);
    const on = to === points[0] ? aim?.ahead ?? to : to;
    const guide = on && bearing(on.x - pos.x, on.z - pos.z, yaw, to === points[0] ? aim?.remaining : undefined);
    this.show(root, guide || undefined, false);
  }

  private show(root: HTMLElement, guide: ReturnType<typeof bearing>, opening: boolean): void {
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
    const cls = 'gun-guide ' + guide.side + (opening ? ' opening-guide' : '');
    if (el.className !== cls) el.className = cls;
    (el.firstElementChild as HTMLElement).style.transform = 'rotate(' + guide.turn + 'rad)';
    const text = guide.metres + ' m';
    if (el.lastElementChild!.textContent !== text) el.lastElementChild!.textContent = text;
  }
}
