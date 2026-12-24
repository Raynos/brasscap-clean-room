// First sights: the first time the drifter steps onto a view worth having, the
// camera turns to it and holds a few seconds, then gives the view back. Any
// touch of the look thumb gives it back at once. Where the lens leaves him
// for it he stands still until it is his again (at Perdition the stick, still
// held, walked him off an edge he could not see). A fresh push of the stick
// or any button of his ends it at once; the stick held right through ends it
// after HELD, and he walks on when the lens is behind him. Once per save (flag `vista:<id>`).
// Where the lens only turns behind him, "straight on" turns with it: at the top
// of the Long Drop it led whoever set out for town over the rim. So such a view
// waits until he stands, and a push ends it and gives him back the way he faced.
// The spots are data: data/vistas.ts.

import * as THREE from 'three';
import type { Shot } from './director-logic';
import { input } from '../input';
import { VISTAS, type Vista } from './data/vistas';
import { wrap } from './fightcam-logic';
import type { Game, System } from './game';

const HOLD = 3.4;
/** What he does when he would rather get on. */
const GO = ['jump', 'dodge', 'attack', 'interact'] as const;
/** The stick held on from before gives the view this long, seconds: he is on his way, and may not feel stuck. */
const HELD = 1.5;
/** The lens takes about this long to be behind him again, seconds. */
const BACK = 0.9;
/** How fast the view comes round, per second of the angle left. */
const RATE = 1.7;
/** And how fast it goes back to where he faced, when he walks on from it. */
const HOME = { rate: 9, secs: 0.6 } as const;
/** A view more than this far overhead (radians) is not one for a camera behind a hat: the eye goes to it instead. */
const STEEP = 0.5;

export class Vistas implements System {
  /** The view being shown, if any. */
  now: Vista | null = null;
  private t = 0;
  private checkT = 0;
  /** The shot for a view overhead, while it is up. */
  private shot: Shot | null = null;
  /** The stick has been let go since the view began: a push now is a new one. */
  private loose = false;
  private back = 0;
  /** Where he faced before a view that turned behind him, and how long the lens still goes back there. */
  private was = 0;
  private home = 0;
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
    const thumb = Math.abs(input.lookX) + Math.abs(input.lookY) > 0.002;
    const push = Math.hypot(input.moveX, input.moveY);
    if (push < 0.2) this.loose = true;
    const go = (this.loose && push > 0.5) || GO.some((a) => input.pressed(a));
    // (over: he stands until the lens is most of the way back to him, or he moves)
    if (!this.now && g.player.looking && ((this.back -= dt) <= 0 || thumb || go)) g.player.looking = false;
    if (!this.now) {
      if (thumb) this.home = 0;
      if (this.home > 0) {
        this.home -= dt;
        g.cam.director.follow('play', this.was, HOME.rate, dt, { after: 0 });
      }
      this.checkT -= dt;
      if (this.checkT > 0) return;
      this.checkT = 0.25;
      if (!this.free()) return;
      for (const v of VISTAS) {
        if (Math.abs(p.y - v.stand[1]) > 4 || Math.hypot(p.x - v.stand[0], p.z - v.stand[2]) > v.r) continue;
        if (g.state.getFlag(`vista:${v.id}`)) continue;
        if (push >= 0.2 && !this.leaves(v)) continue;
        g.state.setFlag(`vista:${v.id}`, 1);
        this.now = v;
        this.t = 0;
        this.was = g.cam.yaw;
        this.home = 0;
        this.lookUp(v);
        this.loose = false;
        g.player.looking = this.shot !== null;
        break;
      }
      return;
    }
    const v = this.now;
    this.t += dt;
    const held = this.shot !== null && !this.loose && this.t > HELD;
    if (thumb || go || held || this.t > (v.hold ?? HOLD) || !this.free()) {
      this.now = null;
      if (this.shot) g.cam.director.drop('vista');
      else if (go && !thumb) this.home = HOME.secs;
      this.back = this.shot && !thumb && !go && g.player.mode === 'move' ? BACK : 0;
      if (!this.back) g.player.looking = false;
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

  /** Is this one for which the camera leaves his back (and he stands still)? */
  private leaves(v: Vista): boolean {
    const p = this.g.player.pos;
    return !!v.eye || !!v.from || Math.atan2(v.look[1] - (p.y + 1.6), Math.hypot(v.look[0] - p.x, v.look[2] - p.z) || 1) >= STEEP;
  }

  /**
   * A view high overhead: the camera leaves the drifter's back and stands a
   * pace in front of them at eye height, looking up at it.
   */
  private lookUp(v: Vista): void {
    if (!this.leaves(v)) return;
    const g = this.g;
    const p = g.player.pos;
    const dx = v.look[0] - p.x;
    const dz = v.look[2] - p.z;
    const h = Math.hypot(dx, dz) || 1;
    const from = v.from ? new THREE.Vector3(v.from[0], v.from[1], v.from[2]) : new THREE.Vector3(p.x + (dx / h) * 0.9, p.y + 1.7, p.z + (dz / h) * 0.9);
    this.shot = { rank: 'play', from, subject: { x: v.look[0], y: v.look[1], z: v.look[2] }, fov: 60, fovTall: 60, blend: 1.9, out: 1.25, fixed: true, yields: true };
    g.cam.director.ask('vista', this.shot);
  }
}
