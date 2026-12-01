// First sights: the first time the drifter steps onto a view worth having, the
// camera turns to it and holds a few seconds, then gives the view back. Any
// touch of the look thumb gives it back at once. Once per save (flag
// `vista:<id>`). The spots are data: data/vistas.ts.

import { input } from '../input';
import { VISTAS, type Vista } from './data/vistas';
import { wrap } from './fightcam-logic';
import type { Game, System } from './game';

const HOLD = 3.4;
/** How fast the view comes round, per second of the angle left. */
const RATE = 1.7;

export class Vistas implements System {
  /** The view being shown, if any. */
  now: Vista | null = null;
  private t = 0;
  private checkT = 0;
  private g: Game;

  constructor(g: Game) {
    this.g = g;
  }

  private free(): boolean {
    const g = this.g;
    return g.player.mode === 'move' && !g.cam.cine && !g.state.dead && !g.fightCam.foe && !g.rpg.panels.isOpen && g.combat.stance === 'melee';
  }

  update(dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    if (!this.now) {
      this.checkT -= dt;
      if (this.checkT > 0) return;
      this.checkT = 0.25;
      if (!this.free()) return;
      for (const v of VISTAS) {
        if (Math.abs(p.y - v.stand[1]) > 4 || Math.hypot(p.x - v.stand[0], p.z - v.stand[2]) > v.r) continue;
        if (g.state.getFlag(`vista:${v.id}`)) continue;
        g.state.setFlag(`vista:${v.id}`, 1);
        this.now = v;
        this.t = 0;
        break;
      }
      return;
    }
    const v = this.now;
    this.t += dt;
    const thumb = Math.abs(input.lookX) + Math.abs(input.lookY) > 0.002;
    if (thumb || this.t > (v.hold ?? HOLD) || !this.free()) {
      this.now = null;
      return;
    }
    const cam = g.cam;
    const eye = g.gfx.camera.position;
    const dx = v.look[0] - eye.x;
    const dz = v.look[2] - eye.z;
    const k = Math.min(1, dt * RATE);
    cam.yaw = wrap(cam.yaw + wrap(Math.atan2(dx, dz) - cam.yaw) * k);
    const pitch = Math.max(-0.9, Math.min(0.6, Math.atan2(v.look[1] - eye.y, Math.hypot(dx, dz))));
    cam.pitch += (pitch - cam.pitch) * k;
  }
}
