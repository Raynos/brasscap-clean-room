// First sights: the first time the drifter steps onto a view worth having, the
// camera turns to it and holds a few seconds, then gives the view back. Any
// touch of the look thumb gives it back at once. Once per save (flag
// `vista:<id>`). The spots are data: data/vistas.ts.

import * as THREE from 'three';
import type { Shot } from './director-logic';
import { input } from '../input';
import { VISTAS, type Vista } from './data/vistas';
import { wrap } from './fightcam-logic';
import type { Game, System } from './game';

const HOLD = 3.4;
/** How fast the view comes round, per second of the angle left. */
const RATE = 1.7;
/** A view more than this far overhead (radians) is not one for a camera behind a hat: the eye goes to it instead. */
const STEEP = 0.5;

export class Vistas implements System {
  /** The view being shown, if any. */
  now: Vista | null = null;
  private t = 0;
  private checkT = 0;
  /** The shot for a view overhead, while it is up. */
  private shot: Shot | null = null;
  private g: Game;

  constructor(g: Game) {
    this.g = g;
  }

  private free(): boolean {
    const g = this.g;
    return g.player.mode === 'move' && (!g.cam.cine || g.cam.director.live('vista')) && !g.state.dead && !g.fightCam.foe && !g.rpg.panels.isOpen && g.combat.stance === 'melee';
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
        this.lookUp(v);
        break;
      }
      return;
    }
    const v = this.now;
    this.t += dt;
    const thumb = Math.abs(input.lookX) + Math.abs(input.lookY) > 0.002;
    if (thumb || this.t > (v.hold ?? HOLD) || !this.free()) {
      this.now = null;
      if (this.shot) g.cam.director.drop('vista');
      this.shot = null;
      return;
    }
    const cam = g.cam;
    const eye = g.gfx.camera.position;
    const dx = v.look[0] - eye.x;
    const dz = v.look[2] - eye.z;
    // with the eye shot up, the camera behind only comes round: tipped up as well, it would come back to a hat
    const pitch = this.shot ? Math.min(cam.pitch, 0.12) : Math.max(-0.9, Math.min(0.6, Math.atan2(v.look[1] - eye.y, Math.hypot(dx, dz))));
    cam.director.follow('play', Math.atan2(dx, dz), RATE, dt, { pitch, after: 0 });
  }

  /**
   * A view high overhead: the camera leaves the drifter's back and stands a
   * pace in front of them at eye height, looking up at it.
   */
  private lookUp(v: Vista): void {
    const g = this.g;
    const p = g.player.pos;
    const dx = v.look[0] - p.x;
    const dz = v.look[2] - p.z;
    const h = Math.hypot(dx, dz) || 1;
    if (!v.eye && !v.from && Math.atan2(v.look[1] - (p.y + 1.6), h) < STEEP) return;
    const from = v.from ? new THREE.Vector3(v.from[0], v.from[1], v.from[2]) : new THREE.Vector3(p.x + (dx / h) * 0.9, p.y + 1.7, p.z + (dz / h) * 0.9);
    this.shot = { rank: 'play', from, subject: { x: v.look[0], y: v.look[1], z: v.look[2] }, fov: 60, fovTall: 60, blend: 1.9, out: 1.25, fixed: true, yields: true };
    g.cam.director.ask('vista', this.shot);
  }
}
