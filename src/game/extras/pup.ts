// The last of June's litter. Until it is paid for it sits on a sack by her at the Lazy K; from then on it is wherever its
// drifter is on foot and nothing is being shot. It never fights, is never hurt, and stands in nobody's way (no body).
import * as THREE from 'three';
import { TownDogBody } from '../../chars/townDog';
import { bus } from '../../core/events';
import { hasWant, getWant, shown } from '../data/wants';
import type { Game } from '../game';
import { groundAt } from './common';

/** Black and tan, white at the chest and the toes. */
const COAT = [0x2b211d, 0x1b1513, 0xf3dcb4, 0x120d0c] as const;
const SIZE = 0.44;
/** Its sack beside June (game/rpg/logic.ts has her at 412, 258.6), and which way it looks. */
export const LITTER = { x: 413.5, z: 259.5, yaw: 0.5 } as const;
/** Heel: so far behind and to the left. */
const HEEL = { back: 1.25, side: 0.95 } as const;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Pup {
  private body: TownDogBody | null = null;
  readonly pos = new THREE.Vector3();
  private readonly prompt = new THREE.Vector3(LITTER.x, 0, LITTER.z);
  private readonly to = new THREE.Vector3();
  private there = false;
  private fear = 0;
  private stood = 0;
  private y = 0;
  private love = 0;
  /** The next yip, seconds. */
  private yip = 9;

  constructor(private readonly g: Game, buy: () => void) {
    const it = g.rpg.interact;
    this.prompt.y = g.terrain.heightAt(LITTER.x, LITTER.z) + 0.3;
    it.add({
      id: 'want:pup', pos: this.prompt, radius: 1.8, label: 'The pup', icon: 'star', priority: -0.1,
      enabled: () => this.there && this.love <= 0 && !g.horse.mounted && g.mobs.inCombat <= 0,
      use: () => {
        if (!hasWant(g.state, 'pup')) return buy();
        this.love = 2.6;
        g.combat.putAway();
        this.call(1.25);
      },
    });
    bus.on('sfx', ({ name, pos }) => {
      if (!this.there || !(name.startsWith('shot_') || name === 'enemy_shot' || name === 'explosion')) return;
      if (!pos || this.pos.distanceToSquared(this.to.set(pos.x, pos.y, pos.z)) < 40 ** 2) this.fear = 7;
    });
  }

  private call(pitch: number): void {
    this.g.sound.cue('coyote_yip', this.pos, 0.22 * pitch);
  }

  /** Is it with its drifter now: on foot, out of the fight, on ground a small dog can stand on? */
  private free(): boolean {
    const g = this.g, pl = g.player;
    return pl.mode === 'move' && !g.horse.mounted && !g.train.riding && !g.rides.lifts.some((l) => l.riding) && !g.story?.director.scene && g.mobs.inCombat <= 0 && this.fear <= 0;
  }

  update(dt: number): void {
    const g = this.g, pl = g.player;
    const mine = hasWant(g.state, 'pup');
    this.fear = Math.max(0, this.fear - dt);
    this.love = Math.max(0, this.love - dt);
    const near = mine || (shown(g.state, getWant('pup')!) && pl.pos.distanceToSquared(this.prompt) < 60 ** 2);
    if (!near) return this.go();
    if (!this.body) {
      if (mine && !this.free()) return;
      this.body = new TownDogBody(COAT);
      this.body.root.name = 'pup';
      this.body.root.scale.setScalar(SIZE);
      // (a pup is mostly head and feet)
      this.body.rig.bones[2]!.scale.setScalar(1.28);
      this.body.root.visible = false;
      g.gfx.scene.add(this.body.root);
    }
    if (mine) this.heel(dt);
    else this.wait(dt);
  }

  private go(): void {
    this.there = false;
    if (this.body) this.body.root.visible = false;
  }

  /** On its sack, looking at whoever comes. */
  private wait(dt: number): void {
    const b = this.body!, pl = this.g.player;
    if (!this.there) {
      this.pos.set(LITTER.x, this.g.terrain.heightAt(LITTER.x, LITTER.z) + 0.1, LITTER.z);
      b.root.rotation.y = LITTER.yaw;
      this.there = b.root.visible = true;
    }
    const d = this.pos.distanceTo(pl.pos);
    const face = d < 7 ? Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) : LITTER.yaw;
    this.turn(face, 4, dt);
    this.pose(0, 1, d < 5 ? 1 : 0.2, d < 3 && pl.speed < 0.2 ? 1 : 0, dt);
  }

  private heel(dt: number): void {
    const g = this.g, pl = g.player, b = this.body!;
    if (!this.free()) {
      // (it is gone from the fight at once; it is not looked for by anybody)
      if (this.there && (this.fear > 0 || g.mobs.inCombat > 0) && this.stood > -1.2) return this.bolt(dt);
      return this.go();
    }
    this.stood = Math.max(0, this.stood);
    const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw);
    this.to.set(pl.pos.x - s * HEEL.back + c * HEEL.side, 0, pl.pos.z - c * HEEL.back - s * HEEL.side);
    const away = Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z);
    if (!this.there || away > 24 || Math.abs(this.pos.y - pl.pos.y) > 3.5) {
      // it comes up from behind, where nobody was looking
      if (!pl.grounded) return this.go();
      this.pos.set(pl.pos.x - s * 3.2, pl.pos.y, pl.pos.z - c * 3.2);
      if (!this.floor(pl.pos.y, true)) return this.go();
      b.root.rotation.y = pl.yaw;
      this.there = b.root.visible = true;
    }
    const still = pl.speed < 0.3;
    this.stood = still ? this.stood + dt : 0;
    const petted = this.love > 0;
    if (petted) this.to.set(pl.pos.x + s * 0.85, 0, pl.pos.z + c * 0.85);
    const dx = this.to.x - this.pos.x, dz = this.to.z - this.pos.z, d = Math.hypot(dx, dz);
    let go = 0;
    if (d > (still && !petted ? 0.9 : 0.2)) {
      // small legs: it trots to keep up with a walk and gallops after a run
      go = Math.min(8.4, Math.max(1.1, d * 2.6, pl.speed * (d > 1 ? 1.18 : 0.98)));
      this.turn(Math.atan2(dx, dz), 9, dt);
      const step = Math.min(d, go * dt);
      const [x, z] = [this.pos.x, this.pos.z];
      this.pos.x += (dx / d) * step;
      this.pos.z += (dz / d) * step;
      if (!this.floor(pl.pos.y, false)) {
        // (an edge or a wall's foot: it waits there, and is called up again when its drifter is far enough on)
        [this.pos.x, this.pos.z] = [x, z];
        go = 0;
      }
    } else this.turn(Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z), 5, dt);
    this.prompt.copy(this.pos).y += 0.3;
    this.pose(go, !petted && this.stood > 1.6 ? 1 : 0, petted ? 1 : still ? 0.55 : 0.25, this.stood > 4 && this.stood % 7 < 2 ? 1 : 0, dt);
    if ((this.yip -= dt) < 0) {
      this.yip = 25 + Math.random() * 40;
      if (this.stood > 2) this.call(1);
    }
  }

  /** Away from the noise as fast as it can, for a second, and then it is somewhere safe. */
  private bolt(dt: number): void {
    this.stood = Math.min(0, this.stood) - dt;
    const pl = this.g.player;
    const a = Math.atan2(this.pos.x - pl.pos.x, this.pos.z - pl.pos.z);
    this.turn(a, 14, dt);
    this.pos.x += Math.sin(a) * 7 * dt;
    this.pos.z += Math.cos(a) * 7 * dt;
    if (!this.floor(this.pos.y, false)) return this.go();
    this.pose(7, 0, 0, 0, dt);
  }

  /** The floor under it, no more than a step up or down from where it was; false where there is none. */
  private floor(hint: number, anew: boolean): boolean {
    const y = groundAt(this.g, this.pos.x, this.pos.z, Math.max(hint, this.pos.y));
    if (Math.abs(y - (anew ? hint : this.pos.y)) > (anew ? 1.2 : 0.75)) return false;
    this.pos.y = y;
    return true;
  }

  private turn(to: number, rate: number, dt: number): void {
    const r = this.body!.root.rotation;
    r.y += THREE.MathUtils.clamp(wrap(to - r.y), -rate * dt, rate * dt);
  }

  private pose(speed: number, sit: number, wag: number, tilt: number, dt: number): void {
    const b = this.body!;
    const ease = (v: number, to: number): number => THREE.MathUtils.damp(v, to, 9, dt);
    this.y = Math.abs(this.pos.y - this.y) > 1 ? this.pos.y : THREE.MathUtils.damp(this.y, this.pos.y, 18, dt);
    b.root.position.set(this.pos.x, this.y, this.pos.z);
    b.speed = speed / SIZE * 0.7;
    b.sit = ease(b.sit, sit);
    b.wag = ease(b.wag, wag);
    b.tilt = ease(b.tilt, tilt);
    b.update(dt);
  }
}
