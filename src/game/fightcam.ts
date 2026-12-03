// The fight camera: on foot in third person it gives a big foe room in the
// frame and, on a phone, turns to keep the fight in view while the right thumb
// is on the buttons. Rules in fightcam-logic.ts; this file only reads the
// world and nudges the camera.

import { input } from '../input';
import { BodyLens } from './bodies';
import { FC, frameFor, shoulder, turnBy, weigh, wrap } from './fightcam-logic';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';
import { QUEEN } from './queen-logic';

export class FightCam implements System {
  /** Who the camera is keeping in frame, if anybody. */
  foe: Mob | null = null;
  private quiet = 9;
  private g: Game;

  constructor(g: Game) {
    this.g = g;
    // (people fade out of the camera's way rather than hold its arm off: bodies.ts)
    g.cam.bodies = new BodyLens(g);
  }

  /** Bodies are solid: nobody stands inside a foe (a roll still goes through, that is what it is for). */
  pre(_dt: number): void {
    const pl = this.g.player;
    if (pl.mode === 'ride' || pl.mode === 'roll' || pl.mode === 'dead') return;
    for (const m of this.g.mobs.list) {
      if (m.dead || m.burrowed) continue;
      const dy = pl.pos.y - m.wpos.y;
      if (dy < -1.9 || dy > m.height) continue;
      let dx = pl.pos.x - m.wpos.x;
      let dz = pl.pos.z - m.wpos.z;
      const d = Math.hypot(dx, dz);
      const push = shoulder(m.radius, d);
      if (push <= 0) continue;
      if (d < 0.05) {
        // dead centre: out the way the drifter faces
        dx = Math.sin(pl.yaw);
        dz = Math.cos(pl.yaw);
      } else {
        dx /= d;
        dz /= d;
      }
      // top the shove up rather than stack it, frame on frame
      const have = pl.impulse.x * dx + pl.impulse.z * dz;
      if (have < push) {
        pl.impulse.x += dx * (push - have);
        pl.impulse.z += dz * (push - have);
      }
    }
  }

  update(dt: number): void {
    const g = this.g;
    const cam = g.cam;
    const pl = g.player;
    this.quiet = Math.abs(input.lookX) + Math.abs(input.lookY) > 0.002 ? 0 : this.quiet + dt;

    const afoot = pl.mode !== 'ride' && pl.mode !== 'dead';
    const on = afoot && g.combat.stance === 'melee' && !cam.cine && !g.state.dead;
    let foe: Mob | null = null;
    let dist = 0;
    if (on) {
      let best = Infinity;
      for (const m of g.mobs.list) {
        // the Queen's hunt frames itself (queen.ts)
        if (m.dead || !m.aggro || m.def.id === QUEEN) continue;
        const d = Math.hypot(m.wpos.x - pl.pos.x, m.wpos.z - pl.pos.z);
        if (d > (m.def.boss ? FC.bossReach : FC.reach) || Math.abs(m.wpos.y - pl.pos.y) > 12) continue;
        // the one already in frame keeps it unless another is clearly the better
        const w = weigh(d, !!m.def.boss, m.busy) * (m === this.foe ? 0.8 : 1);
        if (w < best) {
          best = w;
          foe = m;
          dist = d;
        }
      }
    }
    this.foe = foe;
    // the rig frames the fight from the side on this one (camera-logic.ts `SIDE`); a boss frames itself
    cam.foe = foe && !foe.def.boss && !foe.burrowed ? foe.wpos : null;

    let back = 0;
    let up = 0;
    if (foe) {
      ({ back, up } = frameFor(foe.height, foe.radius, dist));
      // a foe right underfoot has no bearing worth turning for
      if (input.device === 'touch' && dist > (foe.burrowed ? 2.5 : 0.6)) {
        const off = wrap(Math.atan2(foe.wpos.x - pl.pos.x, foe.wpos.z - pl.pos.z) - cam.yaw);
        cam.yaw = wrap(cam.yaw + turnBy(off, this.quiet, dt));
      }
    }
    const k = 1 - Math.exp(-dt * (back > cam.boomAdd ? 2.6 : 1.2));
    cam.boomAdd += (back - cam.boomAdd) * k;
    cam.pivotAdd += (up - cam.pivotAdd) * k;
  }
}
