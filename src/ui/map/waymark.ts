import { windowHeight, windowWidth } from '../window-size';
import { Vector3, type Camera } from 'three';
import type { Aim, Sign } from './marker';

// A pin floats over the next foothold. Keep its silhouette different from
// a quest-giver's pin. The upright stroke on the door is its jamb.
const signs: Record<Sign, string> = {
  up: 'M5 15 12 8 19 15 M12 8V21',
  down: 'M5 11 12 18 19 11 M12 18V5',
  door: 'M5 20H3 M6 20V4H18V20H21 M14 12h.5',
};

export class Waymark {
  private readonly screen = new Vector3();
  private el?: HTMLElement;
  private path?: SVGPathElement;
  private sign?: Sign;

  project(root: HTMLElement, camera: Camera, aim?: Aim): void {
    const target = aim?.pin ?? aim;
    const at = target && this.screen.set(target.x,target.y+(aim?.pin || aim?.last ? 2.15 : 1.55),target.z).project(camera);
    if (!aim || !at || at.z < -1 || at.z > 1 || Math.abs(at.x)>.9 || at.y > .62 || at.y < -.57 ||
        aim.remaining < 2.5 || (root.classList.contains('fp') && aim.remaining < 10 && !aim.sign)) {
      if (this.el) this.el.hidden = true;
      return;
    }
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.className = 'waymark';
      this.el.innerHTML = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      root.appendChild(this.el);
      this.path = this.el.querySelector('path')!;
    }
    const el = this.el;
    el.hidden = false;
    // (moved, not laid out afresh)
    el.style.transform = `translate3d(${((1+at.x)/2*windowWidth()).toFixed(1)}px,${((1-at.y)/2*windowHeight()).toFixed(1)}px,0) translate(-50%,-100%)`;
    if (this.sign !== aim.sign) {
      this.sign = aim.sign;
      el.dataset.sign = this.sign ?? '';
      this.path!.setAttribute('d', this.sign ? signs[this.sign] : '');
    }
  }
}
