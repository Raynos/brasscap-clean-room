// The fight camera: on foot in third person it gives a big foe room in the
// frame and, on a phone, turns to keep the fight in view while the right thumb
// is on the buttons. Rules in fightcam-logic.ts; this file only reads the
// world and nudges the camera.

import { input } from '../input';
import { BodyLens } from './bodies';
import { CAR, FC, frameFor, HELD, leaving, otherFloor, ROOF, shoulder, turnBy, weigh, wrap } from './fightcam-logic';
import { BASE } from './director';
import type { Shot } from './director-logic';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';
import { QUEEN } from './queen-logic';
import { ThunderView } from './thunder-view';

export class FightCam implements System {
  /** Who the camera is keeping in frame, if anybody. */
  foe: Mob | null = null;
  private view: Shot | null = null;
  private thunder?: ThunderView;
  private pair: Shot = { rank: 'play' };
  private stood = 0;
  private g: Game;

  constructor(g: Game) {
    this.g = g;
    // (people fade out of the camera's way rather than hold its arm off: bodies.ts)
    g.cam.bodies = new BodyLens(g);
    g.cam.director.people = g.cam.bodies;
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
        const up = m.wpos.y - pl.pos.y;
        if (!m.def.boss && m.def.rig !== 'flyer' && (otherFloor(up, d) || (g.train?.riding && (Math.abs(up) > ROOF || (d > CAR && !m.busy))))) continue;
        // the one already in frame keeps it unless another is clearly the better
        // (nor one he is not facing: a swing turns him to the foe it will hit)
        // and of two alike the one already in the picture: the view does not swing off to one behind it)
        const at = Math.atan2(m.wpos.x - pl.pos.x, m.wpos.z - pl.pos.z);
        const w = weigh(d, !!m.def.boss, m.busy) * (m === this.foe ? 0.8 : 1) * (1.15 - 0.25 * Math.cos(at - pl.yaw)) * (1.2 - 0.3 * Math.cos(at - cam.yaw));
        if (w < best) {
          best = w;
          foe = m;
          dist = d;
        }
      }
    }
    if (this.foe !== foe) this.thunder?.release();
    this.foe = foe;
    // stopped in front of somebody to talk to: the arm swings round until the two stand side by side (from
    // straight behind him his hat was all there was to see of them)
    const with_ = afoot && !foe && g.combat.stance === 'melee' ? (g.rpg?.facing ?? null) : null;
    this.stood = with_ && pl.speed < 1 ? this.stood + dt : 0;
    if (with_ && (this.stood > 0.15 || (this.pair.second && pl.speed < 2.5))) {
      this.pair.second = with_;
      cam.director.ask('pair', this.pair);
    } else if (this.pair.second) {
      this.pair.second = undefined;
      cam.director.drop('pair');
    }
    if (!foe) {
      cam.director.drop('fight');
      this.view = null;
    } else {
      // kept beside him in the picture, bosses too, with room for a big one (director.ts eases it)
      const { back, up } = frameFor(foe.height, foe.radius, dist);
      const v = (this.view ??= { rank: 'fight' });
      v.rank = foe.def.boss ? 'boss' : 'fight';
      v.arm = BASE.arm + back;
      v.lift = up;
      v.second = foe.burrowed ? null : foe.wpos;
      v.tall = foe.height;
      v.broad = foe.radius;
      if (foe.def.id === 'boss_old_thunder') (this.thunder ??= new ThunderView()).frame(g, foe, dist, v);
      else v.round = undefined;
      cam.director.ask('fight', v);
      // a foe right underfoot has no bearing worth turning for
      if (dist > (foe.burrowed ? 2.5 : 0.6)) {
        const off = wrap(Math.atan2(foe.wpos.x - pl.pos.x, foe.wpos.z - pl.pos.z) - cam.yaw);
        if (!leaving(input.moveX, input.moveY, off, input.device !== 'touch' || g.train?.riding ? HELD : undefined)) cam.director.carry(turnBy(off, cam.director.idle, dt, input.device !== 'touch'));
      }
    }
  }
}
