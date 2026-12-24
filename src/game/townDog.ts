// Main Street, from the sunny gap by the bank to the hitching rails.
// A bystander only. No mob, combat target, hurt volume or physics body.
import * as T from 'three';
import { bus, type V3 } from '../core/events';
import { TownDogBody } from '../chars/townDog';
import type { Game, System } from './game';

type Stop = readonly [x: number, z: number, action?: 'sit' | 'sniff'];
const walk: Stop[] = [
  [232.6, 57.35],
  [230.05, 57.4, 'sniff'],
  [223.55, 59.1],
  [223.55, 82.2],
  [220.95, 82.25, 'sit'],
  [223.55, 82.2],
  [228.1, 82.45, 'sniff'],
  [225.2, 89.2],
  [229.2, 91.9, 'sniff'], // (the children at the well: game/data/town-people.ts)
  [225.2, 89.2],
  [228.1, 82.45],
  [232.7, 81.85],
  [235.15, 81.85, 'sit'],
  [232.7, 81.85],
];
const FIRST = 7;
const dens: Stop[][] = [
  [
    [223.55, 82.2],
    [220.95, 82.25],
    [220.87, 84.5],
  ],
  [
    [232.7, 81.85],
    [235.15, 81.85],
    [235.21, 79.32],
  ],
];
// Near the bank, take cover before the rails. On either side the
// first leg stays in the street until it reaches a gap in the posts.
const nearDens: Stop[][] = [
  [[223.55, 59.1], [220.95, 59.1], [220.95, 60.2]],
  [[232.6, 59.1], [235.15, 59.1], [235.15, 60.4]],
];
const ease = (v: number, target: number, dt: number) => T.MathUtils.damp(v, target, 9, dt);
export class TownDog implements System {
  readonly body = new TownDogBody();
  readonly pos = this.body.root.position;
  /** Off to the children first: the town is first seen from the head of the lift, and he is in the picture. */
  private next = FIRST + 1;
  private pause = 0;
  private affection = 0;
  private alarm = 0;
  private den: Stop[] | null = null;
  private leg = 0;
  private returning = false;
  private stopped: Stop[2];
  private readonly petStart = new T.Vector3();
  get petting() {
    return this.affection > 0;
  }
  /** The top of the blaze between the ears, following the live head pose. */
  headAt(out: T.Vector3) {
    return this.body.rig.bones[2]!.localToWorld(out.set(0, 0.121, 0.015));
  }
  private readonly prompt = new T.Vector3();
  constructor(private readonly g: Game) {
    const [x, z] = walk[FIRST]!;
    this.pos.set(x, g.terrain.heightAt(x, z), z);
    this.body.root.rotation.y = -Math.PI / 2;
    this.body.root.visible = false;
    g.gfx.scene.add(this.body.root);
    g.rpg.interact.add({
      id: 'town:dog',
      kind: 'pet',
      pos: this.prompt,
      radius: 1.95,
      label: 'Pet the dog',
      priority: -0.15,
      enabled: () => this.body.root.visible && !this.den && this.affection < 0.3 && !g.horse.mounted && g.mobs.inCombat <= 0,
      use: () => {
        if (this.den) return;
        g.combat.putAway();
        this.petStart.copy(g.player.pos);
        this.affection = 3.3;
      },
    });
    bus.on('sfx', ({ name, pos }) => {
      if (name.startsWith('shot_') || name === 'enemy_shot' || name === 'explosion') this.startle(pos ?? g.player.pos);
    });
  }
  startle(at: V3) {
    if (this.pos.distanceToSquared(at) > 42 ** 2) return;
    this.alarm = 8;
    this.affection = this.pause = 0;
    if (!this.den) {
      const west = this.pos.x < 228;
      const near = this.pos.z < 72;
      this.den = (near ? nearDens : dens)[west ? 0 : 1];
      // Already on the porch side of a rail? Stay on that side.
      this.leg = this.pos.x < 222 || this.pos.x > 234 ? 1 : 0;
      this.next = near ? (west ? 3 : 1) : (west ? 6 : 0);
    }
    this.returning = false;
  }
  update(dt: number) {
    const g = this.g,
      b = this.body,
      p = g.player.pos,
      r = this.pos.distanceToSquared(p);
    this.alarm = Math.max(0, this.alarm - dt);
    this.affection = Math.max(0, this.affection - dt);
    if (this.petting && (g.horse.mounted || p.distanceToSquared(this.petStart) > 0.45 ** 2)) this.affection = 0;
    b.root.visible = r < 58 ** 2;
    if (!b.root.visible) {
      g.player.anim.pet(this);
      return;
    }
    if (g.mobs.inCombat > 0 && r < 32 ** 2) this.startle(p);
    let dest = walk[this.next],
      wait = false;
    const pet = this.petting,
      look = !this.den && (pet || (!g.horse.mounted && r < 1.55 ** 2));
    if (this.den) {
      if (!this.alarm && this.leg === 2 && !this.returning) {
        this.returning = true;
        this.leg = 1;
      }
      dest = this.den[this.leg];
    } else {
      this.pause = Math.max(0, this.pause - dt);
      wait = this.pause > 0 || look;
    }
    // Step into reach during the kneel, backing up if the player is too close.
    // Keep the patrol waypoint intact for the return to the street.
    const range = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    const face = range > 0.001 ? Math.atan2(p.x - this.pos.x, p.z - this.pos.z) : b.root.rotation.y;
    const [x, z, stop] = dest,
      dx = pet ? (range - 1.05) * Math.sin(face) : x - this.pos.x,
      dz = pet ? (range - 1.05) * Math.cos(face) : z - this.pos.z;
    const dist = Math.hypot(dx, dz),
      arrived = dist < 0.035;
    if (!pet && arrived && !wait) {
      if (this.den) {
        if (this.returning) {
          if (this.leg === 0) this.den = null;
          else this.leg--;
        } else if (this.leg < 2) this.leg++;
      } else {
        this.stopped = stop;
        this.pause = stop === 'sit' ? 6 : stop === 'sniff' ? 3.25 : 0;
        this.next = (this.next + 1) % walk.length;
      }
    }
    const hiding = !!this.den && !this.returning;
    const resting = (!pet && wait) || arrived;
    const yaw = look ? face : wait && this.stopped === 'sit' ? (this.pos.x < 228 ? 1 : -1) * Math.PI * 0.5 : Math.atan2(dx, dz);
    const turn = yaw - b.root.rotation.y,
      delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    const turnStep = dt * (pet ? 12 : 6.4);
    if (look || !arrived) b.root.rotation.y += T.MathUtils.clamp(delta, -turnStep, turnStep);
    const canMove = !resting && Math.abs(delta) < 0.54;
    const step = canMove ? Math.min(dist, dt * (hiding ? 4.6 : pet ? 2.65 : 1.82)) : 0;
    if (step > 0) {
      this.pos.x += (dx * step) / dist;
      this.pos.z += (dz * step) / dist;
      this.pos.y = g.terrain.heightAt(this.pos.x, this.pos.z);
    }
    this.prompt.copy(this.pos).y += 0.39;
    b.speed = dt > 0 ? step / (dt * b.root.scale.x) : 0;
    b.wag = ease(b.wag, pet ? 1 : look ? 0.25 : 0, dt);
    b.tilt = ease(b.tilt, look && !pet && g.player.speed < 0.15 ? 1 : 0, dt);
    b.sit = ease(b.sit, !this.den && (pet ? arrived : this.stopped === 'sit' && this.pause > 0) ? 1 : 0, dt);
    b.sniff = ease(b.sniff, !look && !this.den && this.stopped === 'sniff' && this.pause > 0 ? 0.93 + 0.07 * Math.sin(this.pause * 9) : 0, dt);
    b.hide = ease(b.hide, hiding ? (arrived ? 1 : 0.35) : 0, dt);
    b.update(dt);
    g.player.anim.pet(this);
  }
}
