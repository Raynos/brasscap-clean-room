import { Vector3 } from 'three';
import type { Game } from './game';
import { HORSE, arriveSpeed, waterDepth, tooDeep, wrap } from './horse-logic';
import { RIVER_Y } from '../world/layout';

// Work in camera space. A small turn of the camera shouldn't send her
// trotting round the whole fight. Reconsider only if she is in the way.
const bearings = [Math.PI / 2, -Math.PI / 2, 1, -1, 0.45, -0.45];
const from = new Vector3(),
  to = new Vector3();

export class HorseRefuge {
  private alarm = 0;
  private quiet = 0;
  private retry = 0;
  private away = false;
  private moving = false;
  private x = 0;
  private z = 0;
  heard: Vector3 | null = null;
  yaw = 0;
  speed = 0;
  reset(grace = 0) {
    this.away = this.moving = false;
    this.alarm = -grace;
    this.retry = this.quiet = 0;
  }
  step(g: Game, dt: number, pos: Vector3, yaw: number, dist: number, ground: (x: number, z: number) => number | null) {
    this.heard = null;
    const p = g.player.pos;
    const fighting = g.mobs.inCombat > 0;
    this.alarm = fighting ? Math.min(1, this.alarm + dt) : Math.min(0, this.alarm + dt);
    if (dist > 24 || (!this.away && dist > 15)) {
      this.reset();
      return false;
    }
    if (!fighting) {
      if (!this.away) return false;
      this.alarm = 0;
      this.quiet += dt;
      this.moving = false;
      if (this.quiet < 2.2) {
        this.yaw = yaw;
        this.speed = 0;
        return true;
      }
      if (dist < 3.5 || this.quiet > 12 || g.player.mode === 'dead') {
        this.reset();
        return false;
      }
      this.go(p.x - pos.x, p.z - pos.z, yaw, 3);
      return true;
    }
    this.quiet = 0;
    if (this.alarm < 0.4) return false;
    const fx = Math.sin(g.cam.yaw),
      fz = Math.cos(g.cam.yaw);
    const clear = (x: number, z: number) => {
      const dx = x - p.x,
        dz = z - p.z;
      const d = Math.hypot(dx, dz);
      return d >= 8 && d <= 15 && dx * fx + dz * fz > -0.48 * d;
    };
    this.retry -= dt;
    if (this.moving && (Math.hypot(this.x - pos.x, this.z - pos.z) < 1.2 || !clear(this.x, this.z))) this.moving = false;
    if (!this.moving && !clear(pos.x, pos.z) && this.retry <= 0) {
      this.retry = 0.55;
      // Prefer a short exit on the same side, away from attackers. Try
      // shorter routes too, in case the full run would lead off a bluff.
      let best = Infinity;
      let nearest = Infinity;
      for (const m of g.mobs.list) {
        if (!m.aggro || m.dead) continue;
        const d = m.wpos.distanceToSquared(pos);
        if (d < nearest) {
          this.heard = m.wpos;
          nearest = d;
        }
      }
      for (const radius of [13.6, 9.8]) {
        for (const a of bearings) {
          const x = p.x + radius * Math.sin(g.cam.yaw + a),
            z = p.z + radius * Math.cos(g.cam.yaw + a);
          const dx = x - pos.x,
            dz = z - pos.z,
            d = Math.hypot(dx, dz);
          let cost = d + 2 * Math.cos(a) + Math.abs(wrap(Math.atan2(dx, dz) - yaw)) * 0.6;
          for (const m of g.mobs.list) {
            if (!m.aggro || m.dead) continue;
            const t = Math.max(0, Math.min(1, ((m.wpos.x - pos.x) * dx + (m.wpos.z - pos.z) * dz) / (d * d)));
            cost += Math.max(0, 5 - Math.hypot(pos.x + t * dx - m.wpos.x, pos.z + t * dz - m.wpos.z)) * 2;
          }
          if (cost >= best) continue;
          const y = ground(x, z);
          if (y === null || !this.route(g, pos, x, y, z, d)) continue;
          best = cost;
          this.x = x;
          this.z = z;
          this.away = this.moving = true;
        }
        if (this.moving) break;
      }
    }
    if (!this.moving) {
      this.yaw = yaw;
      this.speed = 0;
    } else this.go(this.x - pos.x, this.z - pos.z, yaw, 1);
    return true;
  }
  private go(dx: number, dz: number, yaw: number, stop: number) {
    this.yaw = Math.atan2(dx, dz);
    this.speed = Math.min(Math.abs(wrap(this.yaw - yaw)) > 0.85 ? HORSE.walk : HORSE.trot, arriveSpeed(Math.hypot(dx, dz), stop));
  }
  private route(g: Game, pos: Vector3, x: number, y: number, z: number, d: number) {
    from.copy(pos).y += 1.1;
    to.set(x, y + 1.1, z);
    if (!g.physics.lineOfSight(from, to)) return false;
    let prev = pos.y;
    const steps = Math.ceil(d / 1.4);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const h = g.physics.groundY(pos.x + (x - pos.x) * t, prev + 2, pos.z + (z - pos.z) * t, 5);
      if (Math.abs(h - prev) > 1.25 || tooDeep(waterDepth(h, RIVER_Y, false))) return false;
      prev = h;
    }
    return true;
  }
}
