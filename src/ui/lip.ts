// The mark at the lip of a ledge for the foe under it, where the camera finds
// no place that shows him (game/camera.ts `lostFoe`): a dart of the HUD's
// leather and brass, point down, and how far down he is.
import * as THREE from 'three';
import type { Game, System } from '../game/game';
import { lipOf, lipText } from './lip-logic';
import { windowHeight, windowWidth } from './window-size';

const _p = new THREE.Vector3();
/** Kept this far from the edges of the screen, shares of it: clear of the name plate over and the thumbs under. */
const IN = { x: 0.12, top: 0.2, bottom: 0.4 } as const;

export class LipMark implements System {
  private el: HTMLElement | null = null;
  private text: HTMLElement | null = null;
  private at = { x: 0, y: 0, z: 0 };
  private on = false;
  private askT = 0;
  private alpha = 0;
  private t = 0;

  constructor(private g: Game) {}

  private ground = (x: number, z: number): number => this.g.physics.groundY(x, this.g.player.pos.y + 2, z, 14);

  private make(): HTMLElement {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;opacity:0;will-change:transform,opacity;display:flex;flex-direction:column;align-items:center;gap:1px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))';
    el.innerHTML = '<b style="font-weight:700;font-size:13px;line-height:1.1;color:#f4e6c8;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap"></b><svg width="34" height="31" viewBox="0 0 40 36" style="transform:rotate(180deg)"><path d="M20 2 37 29 20 21.5 3 29Z" fill="#24140f" stroke="#d6a94e" stroke-width="1.5" stroke-linejoin="round"/><path d="M20 8.6 30.6 25 20 20.2 9.4 25Z" fill="#f4b93e"/></svg>';
    this.text = el.querySelector('b');
    this.g.hud.root.append(el);
    return el;
  }

  update(dt: number): void {
    const g = this.g;
    const foe = g.cam.lostFoe ? g.cam.director.second : null;
    this.askT -= dt;
    if (!foe) this.on = false;
    else if (this.askT <= 0) {
      this.askT = 0.2;
      this.on = lipOf(this.ground, g.player.pos, foe, this.at) !== null;
      if (this.on) {
        this.el ??= this.make();
        const s = lipText(g.player.pos, foe);
        if (this.text!.textContent !== s) this.text!.textContent = s;
      }
    }
    this.alpha = this.on ? Math.min(1, this.alpha + dt * 6) : Math.max(0, this.alpha - dt * 4);
    if (!this.el) return;
    if (this.alpha <= 0) {
      if (this.el.style.opacity !== '0') this.el.style.opacity = '0';
      return;
    }
    this.t += dt;
    _p.set(this.at.x, this.at.y + 0.1, this.at.z).project(g.gfx.camera);
    const w = windowWidth();
    const h = windowHeight();
    const x = THREE.MathUtils.clamp((_p.z < 1 ? _p.x : 0) * 0.5 + 0.5, IN.x, 1 - IN.x) * w;
    const y = THREE.MathUtils.clamp(_p.z < 1 ? 0.5 - _p.y * 0.5 : 0.5, IN.top, 1 - IN.bottom) * h + Math.sin(this.t * 5) * 3;
    this.el.style.opacity = this.alpha.toFixed(2);
    this.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`;
  }
}
